import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContentStatus } from '@/constants/enums';
import { ArchiveStatusButton } from '@/components/common/CommonUi';
import { buildArticleArchiveWarning } from '@/services/entities/article.service';
import { TimelineNodeArticlesField } from '@/features/timelines/components/TimelineNodeMediaFields';
import { getLinkedArticleStatusBadge } from '@/features/timelines/utils/timeline-editor.util';

vi.mock('@/features/revisions/CmsContentPreviewModal', () => ({
  CmsContentPreviewModal: () => null,
  CmsPreviewKind: { ARTICLE: 'ARTICLE' },
}));

describe('article archive & timeline sync', () => {
  it('buildArticleArchiveWarning sinh đúng thông điệp cho các tổ hợp liên kết', () => {
    expect(buildArticleArchiveWarning(null)).toBeNull();
    expect(
      buildArticleArchiveWarning({ timelineNodeCount: 0, mapPinCount: 0 }),
    ).toBeNull();
    expect(
      buildArticleArchiveWarning({ timelineNodeCount: 2, mapPinCount: 0 }),
    ).toBe(
      'Bài viết đang gắn trong 2 mốc dòng thời gian — sẽ tạm ẩn ở trang công khai cho đến khi được xuất bản lại.',
    );
    expect(
      buildArticleArchiveWarning({ timelineNodeCount: 0, mapPinCount: 1 }),
    ).toBe(
      'Bài viết đang gắn trong 1 ghim bản đồ — sẽ tạm ẩn ở trang công khai cho đến khi được xuất bản lại.',
    );
    expect(
      buildArticleArchiveWarning({ timelineNodeCount: 3, mapPinCount: 2 }),
    ).toBe(
      'Bài viết đang gắn trong 3 mốc dòng thời gian và 2 ghim bản đồ — sẽ tạm ẩn ở trang công khai cho đến khi được xuất bản lại.',
    );
    expect(buildArticleArchiveWarning(null, 4)).toBe(
      'Bài viết đang gắn trong 4 mốc dòng thời gian — sẽ tạm ẩn ở trang công khai cho đến khi được xuất bản lại.',
    );
  });

  it('ArchiveStatusButton hiển thị warningNotice trong modal Lưu trữ', async () => {
    const notice =
      'Bài viết đang gắn trong 2 mốc dòng thời gian và 1 ghim bản đồ — sẽ tạm ẩn ở trang công khai cho đến khi được xuất bản lại.';
    render(
      <ArchiveStatusButton
        status={ContentStatus.PUBLISHED}
        isReviewer
        promptReason
        itemTitle="Chiến thắng Bạch Đằng"
        warningNotice={notice}
        onChangeStatus={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Lưu trữ/i }));
    const note = await screen.findByRole('note');
    expect(note.textContent).toContain(notice);
  });

  it('getLinkedArticleStatusBadge phân biệt Đã lưu trữ, Chưa xuất bản và Đã xuất bản', () => {
    expect(getLinkedArticleStatusBadge(undefined)).toBeNull();
    expect(getLinkedArticleStatusBadge(ContentStatus.PUBLISHED)).toBeNull();
    expect(getLinkedArticleStatusBadge(ContentStatus.ARCHIVED)?.label).toBe(
      'Đã lưu trữ',
    );
    expect(getLinkedArticleStatusBadge(ContentStatus.DRAFT)?.label).toBe(
      'Chưa xuất bản',
    );
    expect(
      getLinkedArticleStatusBadge(ContentStatus.PENDING_REVIEW)?.label,
    ).toBe('Chưa xuất bản');
  });

  it('TimelineNodeArticlesField hiện badge Đã lưu trữ cho bài ARCHIVED và ẩn cho bài PUBLISHED', () => {
    render(
      <TimelineNodeArticlesField
        linkedArticles={[
          {
            id: 'art-1',
            title: 'Bài đã xuất bản',
            status: ContentStatus.PUBLISHED,
          },
          {
            id: 'art-2',
            title: 'Bài đã lưu trữ',
            status: ContentStatus.ARCHIVED,
          },
        ]}
        searchBox={null}
        onDetach={vi.fn()}
      />,
    );

    expect(screen.getByText('Bài đã xuất bản')).toBeTruthy();
    expect(screen.getByText('Bài đã lưu trữ')).toBeTruthy();
    expect(screen.getAllByText('Đã lưu trữ')).toHaveLength(1);
    expect(screen.queryByText('Chưa xuất bản')).toBeNull();
  });
});
