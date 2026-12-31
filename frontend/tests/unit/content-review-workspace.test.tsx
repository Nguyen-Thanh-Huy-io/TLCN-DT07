import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  DocumentPreviewKind,
  registerContentDocumentPreview,
} from '@/components/common/CmsFeatureSlots';
import { ContentReviewWorkspaceModal } from '@/features/revisions/ContentReviewWorkspaceModal';
import {
  ReviewPreviewSurface,
  extractPlainSummaryFromContent,
  resolveReviewPreviewModel,
} from '@/features/revisions/review-preview.registry';

describe('review-preview.registry', () => {
  it('extracts readable plain text from Block Builder JSON instead of leaking raw JSON', () => {
    const rawJson = JSON.stringify([
      {
        id: 'video_1',
        type: 'VIDEO',
        src: '/uploads/video.mp4',
        caption: 'Tư liệu chiến dịch Điện Biên Phủ',
      },
      {
        id: 'text_2',
        type: 'TEXT',
        content: '<p>Chiến thắng <strong>lịch sử</strong> năm 1954.</p>',
      },
    ]);

    const summary = extractPlainSummaryFromContent(rawJson, null);
    expect(summary).toContain('Tư liệu chiến dịch Điện Biên Phủ');
    expect(summary).toContain('Chiến thắng lịch sử năm 1954.');
    expect(summary).not.toContain('{"id"');
  });

  it('maps LESSON/ARTICLE to DOCUMENT, TIMELINE to TIMELINE, and TOPIC to ENTITY_CARD via registry', () => {
    const lessonModel = resolveReviewPreviewModel('LESSON', { title: 'Bài 1' });
    expect(lessonModel.surface).toBe(ReviewPreviewSurface.DOCUMENT);
    if (lessonModel.surface === ReviewPreviewSurface.DOCUMENT) {
      expect(lessonModel.documentKind).toBe(DocumentPreviewKind.LESSON);
    }

    const articleModel = resolveReviewPreviewModel('ARTICLE', { title: 'Ngô Quyền' });
    expect(articleModel.surface).toBe(ReviewPreviewSurface.DOCUMENT);
    if (articleModel.surface === ReviewPreviewSurface.DOCUMENT) {
      expect(articleModel.documentKind).toBe(DocumentPreviewKind.ARTICLE);
    }

    const timelineModel = resolveReviewPreviewModel(
      'TIMELINE',
      {
        title: 'Kháng chiến chống Pháp',
        topicId: 't-1',
        nodes: [{ year: 1945, title: 'Tuyên ngôn Độc lập' }],
      },
      { 't-1': 'Lịch sử Hiện đại' },
    );
    expect(timelineModel.surface).toBe(ReviewPreviewSurface.TIMELINE);
    if (timelineModel.surface === ReviewPreviewSurface.TIMELINE) {
      expect(timelineModel.topicName).toBe('Lịch sử Hiện đại');
      expect(timelineModel.nodes).toEqual([
        {
          dateLabel: '1945',
          title: 'Tuyên ngôn Độc lập',
          description: '',
          imageUrl: '',
          linkedArticles: [],
        },
      ]);
    }

    const topicModel = resolveReviewPreviewModel('TOPIC', { title: 'Thời Trần' });
    expect(topicModel.surface).toBe(ReviewPreviewSurface.ENTITY_CARD);

    const quizModel = resolveReviewPreviewModel('QUIZ', {
      title: 'Đề luyện tập Nhà Trần',
      description: 'Ôn tập kháng chiến chống Nguyên Mông',
      scope: 'PRACTICE',
      timeLimitMinutes: 20,
      passingScorePercent: 75,
      questionCount: 2,
      attemptsCount: 18,
      topics: [{ name: 'Nhà Trần' }],
      questions: [
        {
          id: 'q-1',
          type: 'SINGLE_CHOICE',
          prompt: 'Ai chỉ huy trận Bạch Đằng 1288?',
          points: 10,
          options: [
            { id: 'a', text: 'Trần Hưng Đạo', isCorrect: true },
            { id: 'b', text: 'Ngô Quyền', isCorrect: false },
          ],
          explanation: 'Trần Quốc Tuấn lãnh đạo quân dân nhà Trần.',
        },
        {
          id: 'q-2',
          type: 'TRUE_FALSE',
          prompt: 'Nhà Trần đánh bại quân Nguyên Mông 3 lần.',
          points: 10,
          correctAnswer: true,
        },
      ],
    });
    expect(quizModel.surface).toBe(ReviewPreviewSurface.ENTITY_CARD);
    if (quizModel.surface === ReviewPreviewSurface.ENTITY_CARD) {
      expect(quizModel.metaChips).toEqual([
        { label: 'Phạm vi', value: 'Luyện tập' },
        { label: 'Thời gian', value: '20 phút' },
        { label: 'Điểm đạt', value: '75%' },
        { label: 'Số câu hỏi', value: '2 câu' },
        { label: 'Lượt làm', value: '18 lượt' },
        { label: 'Chủ đề', value: 'Nhà Trần' },
      ]);
      expect(quizModel.childGroups).toHaveLength(2);
      expect(quizModel.childGroups?.[0].items).toContain('✓ Trần Hưng Đạo');
      expect(quizModel.childGroups?.[0].items).toContain('Giải thích: Trần Quốc Tuấn lãnh đạo quân dân nhà Trần.');
      expect(quizModel.childGroups?.[1].items).toContain('✓ Đúng');
    }
  });
});

const SAMPLE_LESSON_TITLE = 'Chiến thắng Bạch Đằng';
const REVIEW_MODE_DIFF_ID = 'review-mode-diff';

describe('ContentReviewWorkspaceModal', () => {
  it('renders 2-tab Thay đổi / Xem toàn bài bar (defaulting to Thay đổi when diffCount > 0) and clean rejection form', () => {
    registerContentDocumentPreview(({ record }) => (
      <div data-testid="mock-doc-preview">Xem trước: {String(record.title ?? '')}</div>
    ));

    const onApprove = vi.fn();
    const onReject = vi.fn();
    const onClose = vi.fn();

    render(
      <ContentReviewWorkspaceModal
        isOpen
        eyebrow="Bài học · Bản sửa v2"
        title={SAMPLE_LESSON_TITLE}
        previewModel={resolveReviewPreviewModel('LESSON', { title: SAMPLE_LESSON_TITLE })}
        diffSlot={<div data-testid="mock-diff-slot">Khác biệt 2 trường</div>}
        diffCount={2}
        onClose={onClose}
        onApprove={onApprove}
        onReject={onReject}
      />,
    );

    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Thay đổi (2)',
      'Xem toàn bài',
    ]);
    expect(screen.queryByText(/So sánh 2 bản/i)).not.toBeInTheDocument();
    expect(screen.getByTestId(REVIEW_MODE_DIFF_ID)).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('mock-diff-slot')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('review-mode-preview'));
    expect(screen.getByTestId('mock-doc-preview')).toHaveTextContent(SAMPLE_LESSON_TITLE);

    fireEvent.click(screen.getByTestId(REVIEW_MODE_DIFF_ID));
    expect(screen.getByTestId('mock-diff-slot')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('review-open-reject'));
    expect(screen.queryByText(/Lý do nhanh/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Nhập lý do từ chối cụ thể/i), {
      target: { value: 'Cần bổ sung trích dẫn sử liệu' },
    });
    fireEvent.click(screen.getByTestId('review-confirm-reject'));
    expect(onReject).toHaveBeenCalledWith('Cần bổ sung trích dẫn sử liệu');
  });

  it('disables approve button with clean copy when reviewer is the content owner', () => {
    render(
      <ContentReviewWorkspaceModal
        isOpen
        eyebrow="Kiểm duyệt bài học"
        title="Bài của tôi"
        previewModel={resolveReviewPreviewModel('TOPIC', { title: 'Bài của tôi' })}
        isOwn
        onClose={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    expect(screen.getByText('Đây là nội dung do bạn gửi — không thể tự phê duyệt.')).toBeInTheDocument();
    expect(screen.queryByText(/Quy trình duyệt 2 người/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('review-approve-btn')).toBeDisabled();
    expect(screen.queryByTestId(REVIEW_MODE_DIFF_ID)).not.toBeInTheDocument();
  });
});
