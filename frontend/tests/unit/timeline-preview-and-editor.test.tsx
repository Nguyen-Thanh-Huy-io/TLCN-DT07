import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '@/constants/api-url';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { ArticleApiService, type ArticleItem } from '@/services/entities/article.service';
import { resolveReviewPreviewModel } from '@/features/revisions/review-preview.registry';
import { ReviewPreviewStage } from '@/features/revisions/RevisionPreviewStages';
import {
  TimelineNodeArticlesField,
  TimelineNodeImageField,
} from '@/features/timelines/components/TimelineNodeMediaFields';

const SAMPLE_ARTICLE_ID = '550e8400-e29b-41d4-a716-446655440000';
const SECOND_ARTICLE_ID = '660e8400-e29b-41d4-a716-446655440001';
const SAMPLE_ARTICLE_TITLE = 'Chiến thắng Điện Biên Phủ';

function buildMockArticle(overrides?: Partial<ArticleItem>): ArticleItem {
  return {
    id: SAMPLE_ARTICLE_ID,
    title: SAMPLE_ARTICLE_TITLE,
    slug: 'chien-thang-dien-bien-phu',
    content: '<p>Nội dung bài viết lịch sử.</p>',
    status: ContentStatus.PUBLISHED,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  } as ArticleItem;
}

describe('timeline preview & linked articles', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(ArticleApiService, 'get').mockResolvedValue(buildMockArticle());
  });

  it('resolves nested Prisma join, flat articles, articleIds, articleId and deduplicates preferring readable titles', () => {
    const model = resolveReviewPreviewModel(
      'TIMELINE',
      {
        title: 'Kháng chiến chống Pháp',
        nodes: [
          {
            year: 1954,
            title: 'Điện Biên Phủ',
            articleId: SAMPLE_ARTICLE_ID,
            articleIds: [SAMPLE_ARTICLE_ID, SECOND_ARTICLE_ID, ''],
            articles: [
              { id: SAMPLE_ARTICLE_ID, title: SAMPLE_ARTICLE_ID },
              {
                articleId: SAMPLE_ARTICLE_ID,
                article: { id: SAMPLE_ARTICLE_ID, title: SAMPLE_ARTICLE_TITLE },
              },
              { id: 'flat-1', name: 'Hiệp định Genève' },
              { title: 'Tư liệu không ID' },
            ],
          },
        ],
      },
      { [SECOND_ARTICLE_ID]: 'Chiến dịch Biên Giới' },
    );

    expect(model.surface).toBe('TIMELINE');
    if (model.surface !== 'TIMELINE') return;

    expect(model.nodes[0].linkedArticles).toEqual([
      { id: SAMPLE_ARTICLE_ID, title: SAMPLE_ARTICLE_TITLE },
      { id: 'flat-1', title: 'Hiệp định Genève' },
      { title: 'Tư liệu không ID' },
      { id: SECOND_ARTICLE_ID, title: 'Chiến dịch Biên Giới' },
    ]);
  });

  it('TimelinePreviewStage renders nested Prisma article chips and opens CmsContentPreviewModal on click', async () => {
    const model = resolveReviewPreviewModel('TIMELINE', {
      title: 'Dòng thời gian kháng chiến',
      nodes: [
        {
          year: 1954,
          title: 'Mốc 7/5/1954',
          articles: [
            {
              articleId: SAMPLE_ARTICLE_ID,
              article: { id: SAMPLE_ARTICLE_ID, title: SAMPLE_ARTICLE_TITLE },
            },
            { title: 'Ghi chú tĩnh' },
          ],
        },
      ],
    });

    render(<ReviewPreviewStage model={model} compact={false} />);

    const chipBtn = screen.getByRole('button', {
      name: `Xem trước bài viết ${SAMPLE_ARTICLE_TITLE}`,
    });
    expect(chipBtn).toBeInTheDocument();
    expect(screen.getByText('Ghi chú tĩnh').closest('button')).toBeNull();

    fireEvent.click(chipBtn);

    await waitFor(() => {
      expect(ArticleApiService.get).toHaveBeenCalledWith(SAMPLE_ARTICLE_ID);
    });
    expect(
      await screen.findByRole('dialog', { name: SAMPLE_ARTICLE_TITLE }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: SAMPLE_ARTICLE_TITLE }),
      ).not.toBeInTheDocument();
    });
  });
});

describe('TimelineNodeImageField', () => {
  it('renders resolved thumbnail preview, opens zoom lightbox, and clears image', () => {
    const onChange = vi.fn();
    const onError = vi.fn();

    render(
      <TimelineNodeImageField
        value="/uploads/dien-bien-phu.jpg"
        alt="Ảnh mốc Điện Biên Phủ"
        onChange={onChange}
        onError={onError}
      />,
    );

    const img = screen.getByAltText('Ảnh mốc Điện Biên Phủ');
    expect(img).toHaveAttribute(
      'src',
      `${API_BASE_URL}/uploads/dien-bien-phu.jpg`,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Phóng to Ảnh mốc Điện Biên Phủ' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Ảnh mốc Điện Biên Phủ' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Đóng xem ảnh phóng to' }));
    expect(
      screen.queryByRole('dialog', { name: 'Ảnh mốc Điện Biên Phủ' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xóa ảnh minh họa mốc' }));
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('shows broken-image fallback when URL fails to load', () => {
    render(
      <TimelineNodeImageField
        value="https://example.invalid/broken.png"
        alt="Ảnh lỗi"
        onChange={vi.fn()}
        onError={vi.fn()}
      />,
    );

    const img = screen.getByAltText('Ảnh lỗi');
    fireEvent.error(img);

    expect(screen.getByText('Lỗi ảnh')).toBeInTheDocument();
  });
});

describe('TimelineNodeArticlesField', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(ArticleApiService, 'get').mockResolvedValue(buildMockArticle());
  });

  it('renders clickable preview button, external link in new tab, and detach button', async () => {
    const onDetach = vi.fn();

    render(
      <TimelineNodeArticlesField
        linkedArticles={[{ id: SAMPLE_ARTICLE_ID, title: SAMPLE_ARTICLE_TITLE }]}
        searchBox={<div data-testid="mock-search-box" />}
        onDetach={onDetach}
      />,
    );

    expect(screen.getByTestId('mock-search-box')).toBeInTheDocument();

    const externalLink = screen.getByRole('link', {
      name: `Mở bài viết ${SAMPLE_ARTICLE_TITLE} trong tab mới`,
    });
    expect(externalLink).toHaveAttribute(
      'href',
      APP_ROUTES.ARTICLES.DETAIL(SAMPLE_ARTICLE_ID),
    );
    expect(externalLink).toHaveAttribute('target', '_blank');
    expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer');

    fireEvent.click(
      screen.getByRole('button', {
        name: `Xem nhanh bài viết ${SAMPLE_ARTICLE_TITLE}`,
      }),
    );
    await waitFor(() => {
      expect(ArticleApiService.get).toHaveBeenCalledWith(SAMPLE_ARTICLE_ID);
    });
    expect(
      await screen.findByRole('dialog', { name: SAMPLE_ARTICLE_TITLE }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: `Bỏ bài ${SAMPLE_ARTICLE_TITLE}` }),
    );
    expect(onDetach).toHaveBeenCalledWith(SAMPLE_ARTICLE_ID);
  });
});
