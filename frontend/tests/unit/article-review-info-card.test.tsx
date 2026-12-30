import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DocumentPreviewKind } from '@/components/common/CmsFeatureSlots';

vi.mock('@/hooks/useLessonMedia', () => ({
  useLessonMedia: () => undefined,
}));

vi.mock('@/features/lessons/hooks/useLessonAnnotations', () => ({
  useLessonAnnotations: () => null,
}));

vi.mock('@/components/common/CmsFeatureSlots', async () => {
  const actual = await vi.importActual<typeof import('@/components/common/CmsFeatureSlots')>(
    '@/components/common/CmsFeatureSlots',
  );
  return {
    ...actual,
    LessonInteractiveIslandsSlot: () => null,
  };
});

import { ContentDocumentPreviewRenderer } from '@/features/lessons/components/ContentDocumentPreviewRenderer';

describe('Unified ARTICLE preview in LessonPreviewContent', () => {
  it('hiển thị figcaption dưới ảnh bìa, không lặp năm khi dateText đã chứa, và không lặp thông tin meta/badge', () => {
    const { container } = render(
      <ContentDocumentPreviewRenderer
        kind={DocumentPreviewKind.ARTICLE}
        record={{
          title: 'Kháng chiến chống Nguyên Mông',
          summary: 'Ba lần đánh thắng quân Nguyên Mông.',
          coverImageUrl: 'https://cdn.example.com/bach-dang.jpg',
          coverCaption: 'Bãi cọc Bạch Đằng năm 1288.',
          category: { name: 'Sự kiện lịch sử' },
          topicId: 'topic-tran',
          dateText: 'Thế kỷ XIII (1258–1288)',
          startYear: 1258,
          endYear: 1288,
          metadata: {
            aliases: ['Đông A', 'Tam thứ Nguyên Mông'],
            sources: [
              'Đại Việt sử ký toàn thư',
              { title: 'Việt Nam sử lược', url: 'https://example.com/vnsl' },
            ],
          },
          contentBlocks: [],
        }}
        labels={{ 'topic-tran': 'Nhà Trần' }}
      />,
    );

    const figcaption = container.querySelector('figure figcaption');
    expect(figcaption).not.toBeNull();
    expect(figcaption).toHaveTextContent('Bãi cọc Bạch Đằng năm 1288.');

    expect(screen.queryByText('Xem trước bài viết')).not.toBeInTheDocument();
    expect(screen.getAllByText('Sự kiện lịch sử')).toHaveLength(1);
    expect(screen.getAllByText('Nhà Trần')).toHaveLength(1);
    expect(screen.getByText('Thế kỷ XIII (1258–1288)')).toBeInTheDocument();
    expect(screen.queryByText(/\(1258 – 1288\)/)).not.toBeInTheDocument();
    expect(screen.getByText(/Đông A, Tam thứ Nguyên Mông/)).toBeInTheDocument();
    expect(screen.getAllByText('Ba lần đánh thắng quân Nguyên Mông.')).toHaveLength(1);
    expect(screen.getAllByText('Đại Việt sử ký toàn thư')).toHaveLength(1);
    expect(screen.getByText('Việt Nam sử lược — https://example.com/vnsl')).toBeInTheDocument();
  });

  it('nối (1 – 12) khi dateText "Đầu thế kỷ I" chưa chứa năm số và fallback nguồn trống', () => {
    render(
      <ContentDocumentPreviewRenderer
        kind={DocumentPreviewKind.ARTICLE}
        record={{
          title: 'Đầu thế kỷ I',
          dateText: 'Đầu thế kỷ I',
          startYear: 1,
          endYear: 12,
          metadata: {},
          contentBlocks: [],
        }}
      />,
    );

    expect(screen.getByText('Đầu thế kỷ I (1 – 12)')).toBeInTheDocument();
    expect(screen.getByText('Chưa phân loại')).toBeInTheDocument();
    expect(screen.getByText('Chưa gắn chủ đề')).toBeInTheDocument();
    expect(screen.getByText('Chưa cập nhật nguồn sử liệu')).toBeInTheDocument();
  });

  it('giữ nguyên Độ khó và badge "Xem trước bài học" cho LESSON', () => {
    render(
      <ContentDocumentPreviewRenderer
        kind={DocumentPreviewKind.LESSON}
        record={{
          title: 'Bài học nhà Lý',
          topic: { name: 'Nhà Lý' },
          difficulty: 'EASY',
          content: '<p>Nội dung bài học</p>',
        }}
      />,
    );

    expect(screen.getByText('Xem trước bài học')).toBeInTheDocument();
    expect(screen.getByText(/Độ khó:/)).toBeInTheDocument();
    expect(screen.getByText('Chủ đề: Nhà Lý')).toBeInTheDocument();
  });
});
