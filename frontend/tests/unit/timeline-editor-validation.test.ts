import { describe, expect, it } from 'vitest';
import {
  TIMELINE_VALIDATION_MESSAGES,
  validateTimelineEditor,
  type TimelineValidationNodeInput,
} from '@/features/timelines/utils/timeline-editor-validation.util';

const makeNode = (
  overrides: Partial<TimelineValidationNodeInput> & { key: string },
): TimelineValidationNodeInput => ({
  title: 'Mốc lịch sử',
  year: null,
  month: null,
  day: null,
  endYear: null,
  imageUrl: null,
  ...overrides,
});

describe('validateTimelineEditor', () => {
  it('báo lỗi khi năm kết thúc nhỏ hơn năm bắt đầu (cả SCN và TCN âm)', () => {
    const result = validateTimelineEditor({
      title: 'Lịch sử',
      slug: '',
      topic: { id: 't1', name: 'Thời kỳ' },
      nodes: [
        makeNode({ key: 'n1', year: 1288, endYear: 1200 }),
        makeNode({ key: 'n2', year: -100, endYear: -200 }),
      ],
    });

    expect(result.hasBlockingErrors).toBe(true);
    expect(result.nodesByKey.n1.errors.endYear).toContain('1200');
    expect(result.nodesByKey.n1.errors.endYear).toContain('1288');
    expect(result.nodesByKey.n2.errors.endYear).toContain('200 TCN');
    expect(result.nodesByKey.n2.errors.endYear).toContain('100 TCN');
  });

  it('báo lỗi khi nhập Đến năm nhưng thiếu Năm bắt đầu', () => {
    const result = validateTimelineEditor({
      title: 'Lịch sử',
      slug: '',
      topic: { id: 't1', name: 'Thời kỳ' },
      nodes: [makeNode({ key: 'n1', year: null, endYear: 1945 })],
    });

    expect(result.hasBlockingErrors).toBe(true);
    expect(result.nodesByKey.n1.errors.endYear).toBe(
      TIMELINE_VALIDATION_MESSAGES.END_YEAR_REQUIRES_START_YEAR,
    );
  });

  it('báo lỗi khi nhập ngày mà thiếu tháng hoặc nhập ngày 30/2', () => {
    const result = validateTimelineEditor({
      title: 'Lịch sử',
      slug: '',
      topic: { id: 't1', name: 'Thời kỳ' },
      nodes: [
        makeNode({ key: 'n1', year: 1945, month: null, day: 2 }),
        makeNode({ key: 'n2', year: 2024, month: 2, day: 30 }),
        makeNode({ key: 'n3', year: 2023, month: 2, day: 29 }),
        makeNode({ key: 'n4', year: 2024, month: 2, day: 29 }),
      ],
    });

    expect(result.nodesByKey.n1.errors.day).toBe(
      TIMELINE_VALIDATION_MESSAGES.DAY_REQUIRES_MONTH,
    );
    expect(result.nodesByKey.n2.errors.day).toBe('Tháng 2 không có ngày 30.');
    expect(result.nodesByKey.n3.errors.day).toBe('Tháng 2 không có ngày 29.');
    expect(result.nodesByKey.n4.hasErrors).toBe(false);
  });

  it('chỉ cảnh báo mềm (không chặn lưu) khi 2 mốc giao khoảng năm (1-9 và 3-10)', () => {
    const result = validateTimelineEditor({
      title: 'Sự kiện song song',
      slug: 'su-kien-song-song',
      topic: { id: 't1', name: 'Thời kỳ' },
      nodes: [
        makeNode({ key: 'n1', title: 'Mốc 1', year: 1, endYear: 9 }),
        makeNode({ key: 'n2', title: 'Mốc 2', year: 3, endYear: 10 }),
      ],
    });

    expect(result.hasBlockingErrors).toBe(false);
    expect(result.nodesByKey.n1.warnings[0]).toContain('Mốc #2');
    expect(result.nodesByKey.n2.warnings[0]).toContain('Mốc #1');
    expect(result.warningsCount).toBe(2);
  });

  it('cảnh báo ngược thứ tự thời gian nhưng vẫn cho lưu', () => {
    const result = validateTimelineEditor({
      title: 'Ngược thứ tự',
      slug: '',
      topic: { id: 't1', name: 'Thời kỳ' },
      nodes: [
        makeNode({ key: 'n1', title: 'Mốc sau', year: 1975 }),
        makeNode({ key: 'n2', title: 'Mốc trước', year: 1945 }),
      ],
    });

    expect(result.hasBlockingErrors).toBe(false);
    expect(result.nodesByKey.n2.hasOrderWarning).toBe(true);
    expect(result.nodesByKey.n2.warnings.some((w) => w.includes('Sắp theo năm'))).toBe(
      true,
    );
  });

  it('thiếu Chủ đề chỉ sinh publishTopicError, không chặn Lưu nháp', () => {
    const result = validateTimelineEditor({
      title: 'Bản nháp',
      slug: '',
      topic: null,
      nodes: [makeNode({ key: 'n1', title: 'Mốc hợp lệ', year: 938 })],
    });

    expect(result.hasBlockingErrors).toBe(false);
    expect(result.publishTopicError).toBe(
      TIMELINE_VALIDATION_MESSAGES.PUBLISH_TOPIC_REQUIRED,
    );
  });

  it('báo lỗi URL ảnh không hợp lệ và chấp nhận https:// hoặc đường dẫn /', () => {
    const result = validateTimelineEditor({
      title: 'Ảnh minh họa',
      slug: '',
      topic: { id: 't1', name: 'Thời kỳ' },
      nodes: [
        makeNode({ key: 'n1', year: 938, imageUrl: 'ftp://bad-url.com/a.jpg' }),
        makeNode({ key: 'n2', year: 939, imageUrl: '/uploads/demo.webp' }),
      ],
    });

    expect(result.nodesByKey.n1.errors.imageUrl).toBe(
      TIMELINE_VALIDATION_MESSAGES.IMAGE_URL_INVALID,
    );
    expect(result.nodesByKey.n2.errors.imageUrl).toBeUndefined();
  });

  it('lưu ý vàng (không chặn lưu) khi 2 mốc trùng cùng năm đơn mà chưa khác tháng/ngày', () => {
    const result = validateTimelineEditor({
      title: 'Năm 1945',
      slug: '',
      topic: { id: 't1', name: 'Hiện đại' },
      nodes: [
        makeNode({ key: 'n1', title: 'Mốc A', year: 1945 }),
        makeNode({ key: 'n2', title: 'Mốc B', year: 1945 }),
      ],
    });

    expect(result.hasBlockingErrors).toBe(false);
    expect(result.nodesByKey.n1.warnings[0]).toContain('Cùng mốc năm (1945) với Mốc #2');
    expect(result.nodesByKey.n2.warnings[0]).toContain('Cùng mốc năm (1945) với Mốc #1');
  });

  it('không báo trùng khi 2 mốc cùng năm nhưng có tháng/ngày khác nhau', () => {
    const result = validateTimelineEditor({
      title: 'Năm 1945',
      slug: '',
      topic: { id: 't1', name: 'Hiện đại' },
      nodes: [
        makeNode({ key: 'n1', title: 'Tổng khởi nghĩa', year: 1945, month: 8, day: 19 }),
        makeNode({ key: 'n2', title: 'Tuyên ngôn Độc lập', year: 1945, month: 9, day: 2 }),
      ],
    });

    expect(result.hasBlockingErrors).toBe(false);
    expect(result.warningsCount).toBe(0);
  });

  it('mốc thiếu cả year và dateText chỉ sinh publishDateError, không chặn Lưu nháp', () => {
    const result = validateTimelineEditor({
      title: 'Nháp mốc trống ngày',
      slug: '',
      topic: { id: 't1', name: 'Thời kỳ' },
      nodes: [
        makeNode({ key: 'n1', title: 'Mốc thiếu ngày', year: null, dateText: null }),
        makeNode({ key: 'n2', title: 'Mốc chỉ khoảng trắng', year: null, dateText: '   ' }),
      ],
    });

    expect(result.hasBlockingErrors).toBe(false);
    expect(result.nodesByKey.n1.publishDateError).toBe(
      TIMELINE_VALIDATION_MESSAGES.PUBLISH_NODE_DATE_REQUIRED,
    );
    expect(result.nodesByKey.n2.publishDateError).toBe(
      TIMELINE_VALIDATION_MESSAGES.PUBLISH_NODE_DATE_REQUIRED,
    );
    expect(result.publishNodeDateErrors).toEqual([
      `Mốc #1: ${TIMELINE_VALIDATION_MESSAGES.PUBLISH_NODE_DATE_REQUIRED}`,
      `Mốc #2: ${TIMELINE_VALIDATION_MESSAGES.PUBLISH_NODE_DATE_REQUIRED}`,
    ]);
  });

  it('chấp nhận mốc chỉ có dateText hoặc chỉ có year khi kiểm tra gửi duyệt', () => {
    const result = validateTimelineEditor({
      title: 'Đủ ngày',
      slug: '',
      topic: { id: 't1', name: 'Thời kỳ' },
      nodes: [
        makeNode({ key: 'n1', title: 'Mốc theo nhãn', year: null, dateText: 'Thế kỷ X' }),
        makeNode({ key: 'n2', title: 'Mốc theo năm', year: 938, dateText: null }),
      ],
    });

    expect(result.hasBlockingErrors).toBe(false);
    expect(result.nodesByKey.n1.publishDateError).toBeNull();
    expect(result.nodesByKey.n2.publishDateError).toBeNull();
    expect(result.publishNodeDateErrors).toEqual([]);
  });
});
