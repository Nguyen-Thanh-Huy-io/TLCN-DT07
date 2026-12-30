import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  DocumentPreviewKind,
  registerContentDocumentPreview,
} from '@/components/common/CmsFeatureSlots';
import { RevisionFieldKind } from '@/constants/enums';
import { RevisionDiff } from '@/features/revisions/RevisionDiff';
import {
  StructuredLinesDiff,
  TextDiff,
} from '@/features/revisions/RevisionDiffPrimitives';
import {
  LineDiffKind,
  getBlockHeadline,
  getStructuredBlockLines,
} from '@/features/revisions/revision-block-diff.util';

function buildAllBlocksV1() {
  return [
    { id: 'b-heading', type: 'HEADING', level: 2, text: 'Bối cảnh lịch sử 1285' },
    { id: 'b-text', type: 'TEXT', content: '<p>Quân dân nhà Trần chuẩn bị kháng chiến.</p>' },
    {
      id: 'b-image-single',
      type: 'IMAGE',
      src: '/uploads/v1-image.jpg',
      alt: 'Tranh minh họa cũ',
      caption: 'Chú thích cũ',
      credit: 'Lưu trữ Quốc gia',
      frameStyle: 'CLEAN',
      mediaLayout: 'SINGLE',
      interactionMode: 'HOTSPOTS',
      hotspots: [{ id: 'h1', xPercent: 20, yPercent: 30, title: 'Cọc gỗ', description: 'Vị trí cũ' }],
      beforeAfter: { compareSrc: '/uploads/old-compare.jpg', beforeLabel: 'Năm 1900', afterLabel: 'Năm 2020' },
    },
    {
      id: 'b-image-gallery',
      type: 'IMAGE',
      galleryTitle: 'Bộ ảnh cổ vật v1',
      mediaLayout: 'GRID',
      mediaKind: 'DOCUMENT',
      documentDisplayMode: 'CARD',
      fileName: 'co-vat-v1.pdf',
      mediaItems: [{ id: 'm1', kind: 'IMAGE', url: '/uploads/g1.jpg', title: 'Trống đồng cũ', caption: 'Nét chạm v1', credit: 'Bảo tàng A' }],
    },
    {
      id: 'b-video',
      type: 'VIDEO',
      src: 'https://youtube.com/watch?v=old1',
      caption: 'Phim tài liệu v1',
      posterUrl: '/uploads/poster-v1.jpg',
      startSeconds: 10,
      endSeconds: 120,
      chapters: [{ id: 'vc1', atSeconds: 15, title: 'Mở đầu v1' }],
      checkpoints: [{ id: 'cp1', atSeconds: 45, kind: 'NOTE', noteTitle: 'Ghi chú v1' }],
    },
    {
      id: 'b-timeline',
      type: 'TIMELINE',
      title: 'Tiến trình v1',
      subtitle: 'Tóm tắt v1',
      orientation: 'VERTICAL',
      displayConfig: { sceneStyle: 'MUSEUM_SPLIT' },
      nodes: [{ id: 'tn1', year: '1285', dateLabel: 'Xuân 1285', title: 'Vườn không nhà trống', locationName: 'Thăng Long', role: 'Chủ động', description: 'Rút lui chiến lược' }],
    },
    {
      id: 'b-map',
      type: 'MAP',
      locationName: 'Sông Bạch Đằng v1',
      description: 'Chiến trường thủy chiến cũ',
      mode: 'GEO_MAP',
      tilePreset: 'ANTIQUE_TERRAIN',
      eraText: 'Thế kỷ XIII',
      coordinatesText: '20.9°N, 106.7°E',
      centerLat: 20.9,
      centerLng: 106.7,
      zoom: 10,
      showRoute: true,
      pins: [{ id: 'p1', label: 'Bãi cọc v1', lat: 20.92, lng: 106.75, kind: 'BATTLE', yearText: '1288' }],
      territories: [{ id: 't1', name: 'Vùng kiểm soát v1', fillColor: '#e5b8a0' }],
      routeEdges: [{ id: 'r1', fromPinId: 'p1', toPinId: 'p1', style: 'ADVANCE', label: 'Hướng tiến cũ' }],
    },
    {
      id: 'b-character',
      type: 'CHARACTER',
      name: 'Trần Hưng Đạo',
      years: '1228 – 1300',
      role: 'Quốc công tiết chế',
      summary: 'Tóm tắt nhân vật v1',
      detailContent: '<p>Chi tiết cũ</p>',
      avatarUrl: '/uploads/thd-v1.jpg',
      sourceUrl: 'https://example.com/v1',
    },
    {
      id: 'b-table',
      type: 'COMPARISON_TABLE',
      title: 'So sánh 3 trận Bạch Đằng v1',
      colAName: 'Năm 938',
      colBName: 'Năm 1288',
      enableSelfCheck: false,
      highlightDifferences: false,
      rows: [{ criteria: 'Chủ tướng', colA: 'Ngô Quyền', colB: 'Trần Quốc Tuấn', emphasis: 'DIFFERENCE', note: 'Ghi chú v1' }],
    },
    {
      id: 'b-quiz',
      type: 'QUIZ',
      title: 'Ôn tập v1',
      questions: [{ id: 'q1', prompt: 'Ai chỉ huy năm 1288?', options: [{ id: 'o1', text: 'Ngô Quyền', isCorrect: false }, { id: 'o2', text: 'Trần Hưng Đạo', isCorrect: true }], explanation: 'Giải thích v1' }],
    },
    {
      id: 'b-faq',
      type: 'FAQ',
      title: 'Hỏi đáp v1',
      allowMultipleOpen: false,
      items: [{ id: 'f1', question: 'Vì sao thắng?', answer: 'Nhờ thủy triều v1' }],
    },
    {
      id: 'b-resource',
      type: 'RESOURCE_LINK',
      title: 'Tư liệu gốc v1',
      url: 'https://example.com/doc-v1',
      note: 'Ghi chú nguồn v1',
    },
    {
      id: 'b-callout',
      type: 'CALLOUT',
      variant: 'INFO',
      boxStyle: 'LEFT_ACCENT',
      collapsible: false,
      title: 'Lưu ý v1',
      content: 'Nội dung ghi chú v1',
      audioUrl: '/uploads/callout-v1.mp3',
      audioLabel: 'Thuyết minh v1',
    },
    {
      id: 'b-quote',
      type: 'QUOTE',
      quoteText: 'Ta thà làm ma nước Nam v1',
      author: 'Trần Bình Trọng',
      sourceContext: 'Đại Việt sử ký v1',
    },
    {
      id: 'b-row',
      type: 'SECTION_ROW',
      columnCount: 2,
      layoutPreset: 'SYMMETRIC_6_6',
      gapSize: 'MD',
      frameStyle: 'NONE',
      columns: [
        { id: 'c1', widthPercent: 50, blocks: [{ id: 'sub1', type: 'HEADING', level: 3, text: 'Cột trái v1' }] },
        { id: 'c2', widthPercent: 50, blocks: [{ id: 'sub2', type: 'TEXT', content: 'Cột phải v1' }] },
      ],
    },
    { id: 'b-divider', type: 'DIVIDER', width: 'FULL', showOnMobile: true },
    { id: 'b-removed', type: 'RESOURCE_LINK', title: 'Khối bị xóa', url: 'https://example.com/removed', note: 'Đã bỏ' },
  ];
}

function buildAllBlocksV2() {
  return [
    { id: 'b-heading', type: 'HEADING', level: 3, text: 'Bối cảnh lịch sử 1285–1288' },
    { id: 'b-text', type: 'TEXT', content: '<p>Quân dân nhà Trần tổng phản công toàn diện.</p>' },
    {
      id: 'b-image-single',
      type: 'IMAGE',
      src: '/uploads/v2-image.jpg',
      alt: 'Tranh minh họa mới',
      caption: 'Chú thích mới',
      credit: 'Trung tâm Lưu trữ Quốc gia I',
      frameStyle: 'MUSEUM',
      mediaLayout: 'CAROUSEL',
      interactionMode: 'BEFORE_AFTER',
      hotspots: [{ id: 'h1', xPercent: 45, yPercent: 60, title: 'Cọc gỗ lim', description: 'Vị trí mới' }],
      beforeAfter: { compareSrc: '/uploads/new-compare.jpg', beforeLabel: 'Thế kỷ XX', afterLabel: 'Năm 2026' },
    },
    {
      id: 'b-image-gallery',
      type: 'IMAGE',
      galleryTitle: 'Bộ ảnh cổ vật v2',
      mediaLayout: 'STRIP',
      mediaKind: 'IMAGE',
      documentDisplayMode: 'EMBED',
      fileName: 'co-vat-v2.pdf',
      mediaItems: [{ id: 'm1', kind: 'IMAGE', url: '/uploads/g2.jpg', title: 'Trống đồng Đông Sơn', caption: 'Nét chạm v2', credit: 'Bảo tàng Lịch sử Quốc gia' }],
    },
    {
      id: 'b-video',
      type: 'VIDEO',
      src: 'https://youtube.com/watch?v=new2',
      caption: 'Phim tài liệu v2',
      posterUrl: '/uploads/poster-v2.jpg',
      startSeconds: 20,
      endSeconds: 180,
      chapters: [{ id: 'vc1', atSeconds: 30, title: 'Mở đầu v2' }],
      checkpoints: [{ id: 'cp1', atSeconds: 60, kind: 'NOTE', noteTitle: 'Ghi chú v2' }],
    },
    {
      id: 'b-timeline',
      type: 'TIMELINE',
      title: 'Tiến trình v2',
      subtitle: 'Tóm tắt v2',
      orientation: 'HORIZONTAL',
      displayConfig: { sceneStyle: 'CINEMATIC_BACKDROP' },
      nodes: [{ id: 'tn1', year: '1288', dateLabel: 'Tháng 4/1288', title: 'Đại thắng Bạch Đằng', locationName: 'Quảng Yên', role: 'Tổng chỉ huy', description: 'Tiêu diệt thủy quân Ô Mã Nhi' }],
    },
    {
      id: 'b-map',
      type: 'MAP',
      locationName: 'Sông Bạch Đằng v2',
      description: 'Chiến trường thủy chiến mới',
      mode: 'IMAGE_MAP',
      tilePreset: 'ANTIQUE_LABELS',
      eraText: 'Thế kỷ XIII (1288)',
      coordinatesText: '20.93°N, 106.76°E',
      centerLat: 20.93,
      centerLng: 106.76,
      zoom: 12,
      showRoute: false,
      pins: [{ id: 'p1', label: 'Bãi cọc Yên Giang', lat: 20.94, lng: 106.77, kind: 'HERITAGE', yearText: '1288' }],
      territories: [{ id: 't1', name: 'Vùng mai phục v2', fillColor: '#7a1f24' }],
      routeEdges: [{ id: 'r1', fromPinId: 'p1', toPinId: 'p1', style: 'TRADE', label: 'Hướng phản công mới' }],
    },
    {
      id: 'b-character',
      type: 'CHARACTER',
      name: 'Hưng Đạo Đại Vương',
      years: '1228 – 1300 (mất tại Vạn Kiếp)',
      role: 'Đại nguyên soái',
      summary: 'Tóm tắt nhân vật v2',
      detailContent: '<p>Chi tiết mới đầy đủ</p>',
      avatarUrl: '/uploads/thd-v2.jpg',
      sourceUrl: 'https://example.com/v2',
    },
    {
      id: 'b-table',
      type: 'COMPARISON_TABLE',
      title: 'So sánh 3 trận Bạch Đằng v2',
      colAName: 'Năm 981',
      colBName: 'Năm 1288',
      enableSelfCheck: true,
      highlightDifferences: true,
      rows: [{ criteria: 'Chiến thuật', colA: 'Kết hợp bộ thủy', colB: 'Bãi cọc quy mô lớn', emphasis: 'SIMILARITY', note: 'Ghi chú v2' }],
    },
    {
      id: 'b-quiz',
      type: 'QUIZ',
      title: 'Ôn tập v2',
      questions: [{ id: 'q1', prompt: 'Trận Bạch Đằng lần 3 năm nào?', options: [{ id: 'o1', text: '1285', isCorrect: false }, { id: 'o2', text: '1288', isCorrect: true }], explanation: 'Giải thích v2' }],
    },
    {
      id: 'b-faq',
      type: 'FAQ',
      title: 'Hỏi đáp v2',
      allowMultipleOpen: true,
      items: [{ id: 'f1', question: 'Thủy triều đóng vai trò gì?', answer: 'Khóa đường rút quân Nguyên' }],
    },
    {
      id: 'b-callout',
      type: 'CALLOUT',
      variant: 'WARNING',
      boxStyle: 'HEADER_BAR',
      collapsible: true,
      title: 'Lưu ý v2',
      content: 'Nội dung ghi chú v2',
      audioUrl: '/uploads/callout-v2.mp3',
      audioLabel: 'Thuyết minh v2',
    },
    {
      id: 'b-resource',
      type: 'RESOURCE_LINK',
      title: 'Tư liệu gốc v2',
      url: 'https://example.com/doc-v2',
      note: 'Ghi chú nguồn v2',
    },
    {
      id: 'b-quote',
      type: 'QUOTE',
      quoteText: 'Chưa từng thấy bao giờ v2',
      author: 'Trần Hưng Đạo',
      sourceContext: 'Đại Việt sử ký toàn thư v2',
    },
    {
      id: 'b-row',
      type: 'SECTION_ROW',
      columnCount: 2,
      layoutPreset: 'MEDIA_LEAD_7_5',
      gapSize: 'LG',
      frameStyle: 'OUTLINED',
      columns: [
        { id: 'c1', widthPercent: 60, blocks: [{ id: 'sub1', type: 'HEADING', level: 2, text: 'Cột trái v2' }] },
        { id: 'c2', widthPercent: 40, blocks: [{ id: 'sub2', type: 'TEXT', content: 'Cột phải v2' }] },
      ],
    },
    { id: 'b-divider', type: 'DIVIDER', width: 'HALF', showOnMobile: false },
    { id: 'b-added', type: 'CALLOUT', variant: 'SUCCESS', title: 'Khối thêm mới', content: 'Mới bổ sung ở bản v2' },
  ];
}

describe('RevisionDiff all 15 block types supertest', () => {
  it('hiển thị trực quan 1:1 (A → B) trực tiếp cho mọi khối trực quan và ẩn dump kỹ thuật/URL nội bộ', () => {
    render(
      <RevisionDiff
        changes={[
          {
            key: 'contentBlocks',
            label: 'Nội dung',
            kind: RevisionFieldKind.BLOCKS,
            before: buildAllBlocksV1(),
            after: buildAllBlocksV2(),
          },
        ]}
      />,
    );

    expect(
      screen.queryByText(/Thuộc tính khác \(liên kết bài viết, ảnh hoặc thứ tự\) đã thay đổi\./i),
    ).toBeNull();

    // 13 khối trực quan (12 sửa + 1 thêm mới) render trực tiếp RevisionBlockVisualCompare, KHÔNG có nút dump text
    expect(screen.getAllByTestId('block-visual-compare')).toHaveLength(13);
    expect(screen.queryByRole('button', { name: 'Xem chi tiết thay đổi' })).toBeNull();

    // Không rò rỉ thông số kỹ thuật hay đường dẫn nội bộ
    expect(screen.queryByText(/Độ rộng:\s*(FULL|HALF)/i)).toBeNull();
    expect(screen.queryByText(/Hiện trên di động/i)).toBeNull();
    expect(screen.queryByText(/Tâm & thu phóng/i)).toBeNull();
    expect(screen.queryByText(/localhost:5000/i)).toBeNull();
    expect(screen.queryByText(/\/uploads\//i)).toBeNull();

    // Khối chữ thuần (HEADING, TEXT, RESOURCE_LINK, DIVIDER x1 + bị xóa RESOURCE_LINK) hiển thị sạch
    expect(screen.getByText(/Cấp tiêu đề: H2/i)).toBeInTheDocument();
    expect(screen.getByText(/Cấp tiêu đề: H3/i)).toBeInTheDocument();
    expect(screen.getByText(/tổng phản công toàn diện/i)).toBeInTheDocument();
    expect(screen.getByText(/https:\/\/example\.com\/doc-v2/i)).toBeInTheDocument();

    // Khối thêm mới & khối bị xóa đều hiển thị đúng
    expect(screen.getByText(/Khối thêm mới/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Khối bị xóa/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/https:\/\/example\.com\/removed/i)).toBeInTheDocument();
    expect(screen.getAllByText('Thêm').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Bỏ').length).toBeGreaterThanOrEqual(1);
  });

  it('lọc sạch URL nội bộ, bỏ metadata kỹ thuật và phân biệt loại media theo item.kind trong formatter', () => {
    expect(
      getBlockHeadline({ type: 'VIDEO', src: 'http://localhost:5000/uploads/clip-123.mp4' }),
    ).toBe('Tệp video đính kèm');
    expect(
      getBlockHeadline({ type: 'VIDEO', src: '/uploads/clip-123.mp4', caption: 'Trận Bạch Đằng' }),
    ).toBe('Trận Bạch Đằng');

    const mediaLines = getStructuredBlockLines({
      type: 'MEDIA_GALLERY',
      width: 'FULL',
      showOnMobile: true,
      mediaItems: [
        { id: 'm1', kind: 'IMAGE', url: 'http://localhost:5000/uploads/img.jpg' },
        { id: 'm2', kind: 'VIDEO', url: 'http://127.0.0.1:5000/uploads/vid.mp4' },
        { id: 'm3', kind: 'AUDIO', url: '/uploads/aud.mp3' },
        { id: 'm4', kind: 'DOCUMENT', url: '/uploads/doc.pdf' },
      ],
    }) ?? [];

    expect(mediaLines.join('\n')).not.toMatch(/localhost:5000|127\.0\.0\.1|\/uploads\/|Độ rộng|Hiện trên di động/i);
    expect(mediaLines).toContain('Ảnh #1: Ảnh đính kèm');
    expect(mediaLines).toContain('Video #2: Tệp video đính kèm');
    expect(mediaLines).toContain('Âm thanh #3: Tệp âm thanh đính kèm');
    expect(mediaLines).toContain('Tài liệu #4: Tài liệu đính kèm');
  });

  it('nhóm các khối giữ nguyên liên tiếp vào thanh thu gọn và bung ra khi bấm Xem', () => {
    render(
      <RevisionDiff
        changes={[
          {
            key: 'contentBlocks',
            label: 'Nội dung',
            kind: RevisionFieldKind.BLOCKS,
            before: [
              { id: 'u1', type: 'TEXT', content: '<p>Đoạn văn không đổi.</p>' },
              { id: 'u2', type: 'QUOTE', quoteText: 'Câu trích giữ nguyên.' },
              { id: 'e1', type: 'TEXT', content: '<p>Đoạn cũ.</p>' },
              { id: 'del1', type: 'HEADING', level: 2, text: 'Tiêu đề bị xóa' },
              { id: 'u3', type: 'TEXT', content: '<p>Đoạn cuối không đổi.</p>' },
            ],
            after: [
              { id: 'u1', type: 'TEXT', content: '<p>Đoạn văn không đổi.</p>' },
              { id: 'u2', type: 'QUOTE', quoteText: 'Câu trích giữ nguyên.' },
              { id: 'e1', type: 'TEXT', content: '<p>Đoạn mới.</p>' },
              { id: 'u3', type: 'TEXT', content: '<p>Đoạn cuối không đổi.</p>' },
            ],
          },
        ]}
      />,
    );

    const groups = screen.getAllByTestId('unchanged-blocks-group');
    expect(groups).toHaveLength(2);
    expect(screen.getByText(/2 khối giữ nguyên \(Văn bản, Trích dẫn\)/i)).toBeInTheDocument();
    expect(screen.getByText(/1 khối giữ nguyên \(Văn bản\)/i)).toBeInTheDocument();

    // Mặc định đang thu gọn
    expect(screen.queryByText('Đoạn văn không đổi.')).toBeNull();
    expect(screen.queryByText('Đoạn cuối không đổi.')).toBeNull();

    // Khối sửa & bị xóa vẫn hiện đúng thứ tự tài liệu
    expect(screen.getAllByText(/Tiêu đề bị xóa/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Đoạn mới\./)).toBeInTheDocument();

    // Bấm Xem để mở nhóm giữ nguyên đầu tiên
    fireEvent.click(groups[0].querySelector('button') as HTMLButtonElement);
    expect(screen.getByText('Đoạn văn không đổi.')).toBeInTheDocument();
    expect(screen.getAllByText('Giữ nguyên')).toHaveLength(2);
  });

  it('hiển thị StructuredLinesDiff dạng 2 cột Bản cũ (A) / Bản mới (B) và thu gọn dòng giữ nguyên mặc định', () => {
    render(
      <StructuredLinesDiff
        items={[
          { kind: LineDiffKind.DEL, text: 'Tiêu đề cũ: Sông Bạch Đằng' },
          { kind: LineDiffKind.ADD, text: 'Tiêu đề mới: Chiến thắng Bạch Đằng' },
          { kind: LineDiffKind.SAME, text: 'Mức thu phóng: 10' },
          { kind: LineDiffKind.SAME, text: 'Kiểu bản đồ: Địa lý' },
        ]}
      />,
    );

    expect(screen.getByTestId('structured-diff-side-by-side')).toBeInTheDocument();
    expect(screen.getByText('Bản cũ (A)')).toBeInTheDocument();
    expect(screen.getByText('Bản mới (B)')).toBeInTheDocument();
    expect(screen.getByText('Tiêu đề cũ: Sông Bạch Đằng')).toBeInTheDocument();
    expect(screen.getByText('Tiêu đề mới: Chiến thắng Bạch Đằng')).toBeInTheDocument();

    expect(screen.queryByText('Mức thu phóng: 10')).toBeNull();
    const expandBtn = screen.getByRole('button', { name: 'Hiện thêm 2 thuộc tính giữ nguyên' });
    fireEvent.click(expandBtn);
    expect(screen.getByText('Mức thu phóng: 10')).toBeInTheDocument();
    expect(screen.getByText('Kiểu bản đồ: Địa lý')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ẩn thuộc tính giữ nguyên' })).toBeInTheDocument();
  });

  it('tự động chuyển TextDiff sang 2 cột A → B khi độ tương đồng thấp hơn 40%', () => {
    const { rerender } = render(
      <TextDiff
        before="Chiến dịch biên giới thu đông năm 1950 mở màn thắng lợi."
        after="Tác phẩm văn học cổ điển ghi chép phong tục làng xã Bắc Bộ."
      />,
    );

    expect(screen.getByTestId('text-diff-side-by-side')).toBeInTheDocument();
    expect(screen.getByText('Bản cũ (A)')).toBeInTheDocument();
    expect(screen.getByText('Bản mới (B)')).toBeInTheDocument();

    rerender(
      <TextDiff
        before="Quân dân nhà Trần chuẩn bị kháng chiến chống ngoại xâm năm 1285."
        after="Quân dân nhà Trần chuẩn bị kháng chiến chống ngoại xâm năm 1288."
      />,
    );

    expect(screen.queryByTestId('text-diff-side-by-side')).toBeNull();
  });

  it('bật/tắt khung Xem trực quan (A → B) cho từng khối nội dung bài học qua DI slot', () => {
    registerContentDocumentPreview(({ kind, compact, blockOnly, record }) => {
      const blocks = Array.isArray(record.contentBlocks) ? record.contentBlocks : [];
      const first = (blocks[0] ?? {}) as Record<string, unknown>;
      return (
        <div data-testid="mock-visual-block">
          {kind}:{String(Boolean(compact))}:{String(Boolean(blockOnly))}:{String(first.text ?? '')}
        </div>
      );
    });

    render(
      <RevisionDiff
        changes={[
          {
            key: 'contentBlocks',
            label: 'Nội dung',
            kind: RevisionFieldKind.BLOCKS,
            before: [{ id: 'h1', type: 'HEADING', level: 2, text: 'Bối cảnh cũ' }],
            after: [{ id: 'h1', type: 'HEADING', level: 2, text: 'Bối cảnh mới' }],
          },
        ]}
      />,
    );

    expect(screen.queryByTestId('block-visual-compare')).toBeNull();
    const toggleBtn = screen.getByRole('button', { name: 'Xem trực quan (A → B)' });
    fireEvent.click(toggleBtn);

    expect(screen.getByTestId('block-visual-compare')).toBeInTheDocument();
    const previews = screen.getAllByTestId('mock-visual-block');
    expect(previews).toHaveLength(2);
    expect(previews[0]).toHaveTextContent(`${DocumentPreviewKind.ARTICLE}:true:true:Bối cảnh cũ`);
    expect(previews[1]).toHaveTextContent(`${DocumentPreviewKind.ARTICLE}:true:true:Bối cảnh mới`);

    fireEvent.click(screen.getByRole('button', { name: 'Ẩn xem trực quan' }));
    expect(screen.queryByTestId('block-visual-compare')).toBeNull();
  });

  it('mở sẵn so sánh trực quan A → B trực tiếp cho Map/Timeline/Image/Video mà không hiện chi tiết kỹ thuật', () => {
    registerContentDocumentPreview(({ record }) => {
      const blocks = Array.isArray(record.contentBlocks) ? record.contentBlocks : [];
      const first = (blocks[0] ?? {}) as Record<string, unknown>;
      return <div data-testid="visual-preview-type">{String(first.type ?? '')}</div>;
    });

    render(
      <RevisionDiff
        changes={[
          {
            key: 'contentBlocks',
            label: 'Nội dung',
            kind: RevisionFieldKind.BLOCKS,
            before: [
              { id: 'm1', type: 'MAP', locationName: 'Bạch Đằng cũ', pins: [{ id: 'p1', label: 'Mốc cũ', lat: 20.9, lng: 106.7 }] },
              { id: 't1', type: 'TIMELINE', title: 'Dòng cũ', nodes: [{ id: 'n1', year: '1285', title: 'Mốc 1285' }] },
              { id: 'i1', type: 'IMAGE', src: '/uploads/old.jpg', caption: 'Ảnh cũ' },
              { id: 'v1', type: 'VIDEO', src: '/uploads/old.mp4', caption: 'Video cũ' },
              { id: 'tx1', type: 'TEXT', content: '<p>Đoạn văn cũ</p>' },
            ],
            after: [
              { id: 'm1', type: 'MAP', locationName: 'Bạch Đằng mới', pins: [{ id: 'p1', label: 'Mốc mới', lat: 20.95, lng: 106.75 }] },
              { id: 't1', type: 'TIMELINE', title: 'Dòng mới', nodes: [{ id: 'n1', year: '1288', title: 'Mốc 1288' }] },
              { id: 'i1', type: 'IMAGE', src: '/uploads/new.jpg', caption: 'Ảnh mới' },
              { id: 'v1', type: 'VIDEO', src: '/uploads/new.mp4', caption: 'Video mới' },
              { id: 'tx1', type: 'TEXT', content: '<p>Đoạn văn mới</p>' },
            ],
          },
        ]}
      />,
    );

    // 4 khối trực quan (MAP, TIMELINE, IMAGE, VIDEO) mở sẵn so sánh trực quan A → B
    expect(screen.getAllByTestId('block-visual-compare')).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Xem chi tiết thay đổi' })).toBeNull();
    // Chi tiết tọa độ/URL bị ẩn hoàn toàn khỏi khối trực quan
    expect(screen.queryByText(/20\.95/)).toBeNull();
    expect(screen.queryByText(/\/uploads\//)).toBeNull();
    // Khối TEXT thuần mở sẵn chi tiết chữ và giữ nút Xem trực quan tùy chọn
    expect(screen.getAllByText(/Đoạn văn/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('mới', { selector: 'span.bg-emerald-100' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Xem trực quan (A → B)' })).toHaveLength(1);
  });

  it('giữ format điểm dừng video bằng tiếng Việt (mm:ss, loại, bắt buộc, nội dung, đáp án, giải thích) trong formatter', () => {
    const afterLines = getStructuredBlockLines({
      id: 'v-cp',
      type: 'VIDEO',
      src: 'http://localhost:5000/uploads/lecture.mp4',
      checkpoints: [
        {
          id: 'cp-note',
          atSeconds: 50,
          kind: 'NOTE',
          noteTitle: 'Tư liệu gốc mới',
          noteBody: '<p>Nội dung <b>chú giải mới</b></p>',
        },
        {
          id: 'cp-quiz',
          atSeconds: 95,
          kind: 'QUIZ',
          requiredToContinue: true,
          question: {
            id: 'q1',
            type: 'FILL_IN_BLANK',
            prompt: 'Nhập năm đại thắng Bạch Đằng lần 3?',
            acceptedAnswers: ['1288', 'năm 1288'],
            explanation: 'Quân dân nhà Trần đại thắng năm 1288',
          },
        },
      ],
    }) ?? [];

    const joined = afterLines.join('\n');
    expect(joined).toContain('Nguồn video: Tệp video đính kèm');
    expect(joined).not.toContain('localhost:5000');
    expect(joined).toContain('00:50 · Thẻ chú giải sử liệu');
    expect(joined).toContain('chú giải mới');
    expect(joined).toContain('01:35 · Câu hỏi kiểm tra · Bắt buộc');
    expect(joined).toContain('Đáp án chấp nhận: 1288 / năm 1288');
    expect(joined).toContain('Giải thích: Quân dân nhà Trần đại thắng năm 1288');
  });
});
