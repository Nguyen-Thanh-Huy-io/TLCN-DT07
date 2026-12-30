import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ArticleList } from '@/features/articles/components/ArticleList';
import {
  ArticleApiService,
  CategoryApiService,
} from '@/services/entities/article.service';
import { TopicApiService } from '@/services/entities/topic.service';
import type { TopicItem } from '@/types/models';

const mockSearchParams = new URLSearchParams();
const mockPush = vi.fn();
const mockCan = vi.fn<(action: string) => boolean>(() => true);

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/hooks/useSmartBack', () => ({
  useRouteScrollRestoration: vi.fn(),
}));

vi.mock('@/services/auth/use-cms-access', () => ({
  CmsAction: {
    CREATE: 'CREATE',
    EDIT: 'EDIT',
    DELETE: 'DELETE',
    FEATURE: 'FEATURE',
    ARCHIVE: 'ARCHIVE',
    REVIEW: 'REVIEW',
  },
  CmsResource: { ARTICLE: 'ARTICLE' },
  useCmsAccess: () => ({
    can: mockCan,
    defaultScope: () => 'MINE',
  }),
}));

vi.mock('@/services/entities/article.service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/entities/article.service')>();
  return {
    ...actual,
    ArticleApiService: {
      ...actual.ArticleApiService,
      list: vi.fn(),
    },
    CategoryApiService: {
      ...actual.CategoryApiService,
      list: vi.fn(),
    },
  };
});

vi.mock('@/services/entities/topic.service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/entities/topic.service')>();
  return {
    ...actual,
    TopicApiService: {
      ...actual.TopicApiService,
      getTopicTree: vi.fn(),
    },
  };
});

const MOCK_TOPIC_TREE: TopicItem[] = [
  {
    id: 't-local',
    name: 'Lịch sử Địa phương Việt Nam',
    displayOrder: 200,
    children: [
      {
        id: 't-dbsh',
        parentId: 't-local',
        name: 'Đồng bằng sông Hồng',
        displayOrder: 202,
        children: [
          {
            id: 't-bn',
            parentId: 't-dbsh',
            name: 'Bắc Ninh',
            displayOrder: 222,
          },
        ],
      },
    ],
  },
];

describe('ArticleList topic filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCan.mockReturnValue(true);
    mockSearchParams.delete('topicId');
    vi.mocked(CategoryApiService.list).mockResolvedValue([]);
    vi.mocked(TopicApiService.getTopicTree).mockResolvedValue(MOCK_TOPIC_TREE);
    vi.mocked(ArticleApiService.list).mockResolvedValue({
      items: [
        {
          id: 'art-1',
          categoryId: null,
          topicId: 't-bn',
          title: 'Tổng quan Lịch sử Bắc Ninh',
          slug: 'tong-quan-lich-su-bac-ninh',
          summary: null,
          coverImageUrl: null,
          coverCaption: null,
          dateText: null,
          startYear: null,
          endYear: null,
          isFeatured: false,
          displayOrder: 0,
          status: 'PUBLISHED',
          createdBy: 'u1',
          publishedAt: null,
          createdAt: '2026-12-23T00:00:00Z',
          updatedAt: '2026-12-23T00:00:00Z',
          category: null,
          topic: { id: 't-bn', name: 'Bắc Ninh', slug: 'lich-su-bac-ninh' },
          tags: [],
          tagIds: [],
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  it('opens Topic TreeSelectModal, selects nested topic, filters list and clears filter', async () => {
    render(<ArticleList />);

    const topicBtn = await screen.findByRole('button', {
      name: 'Lọc theo Chủ đề',
    });
    await waitFor(() => {
      expect(TopicApiService.getTopicTree).toHaveBeenCalledTimes(1);
    });

    fireEvent.click(topicBtn);
    const bacNinhOption = await screen.findByText('Bắc Ninh');
    fireEvent.click(bacNinhOption);

    await waitFor(() => {
      expect(ArticleApiService.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ topicId: 't-bn', page: 1 }),
      );
    });
    expect(
      screen.getByRole('button', { name: 'Chủ đề: Bắc Ninh' }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ lọc chủ đề' }));
    await waitFor(() => {
      expect(ArticleApiService.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ topicId: undefined, page: 1 }),
      );
    });
    expect(screen.getByRole('button', { name: 'Lọc theo Chủ đề' })).toBeTruthy();
  });

  it('reads initial topicId from URL query params and shows topic name in row', async () => {
    mockSearchParams.set('topicId', 't-bn');
    render(<ArticleList />);

    await waitFor(() => {
      expect(ArticleApiService.list).toHaveBeenCalledWith(
        expect.objectContaining({ topicId: 't-bn' }),
      );
    });
    expect(
      await screen.findByRole('button', { name: 'Chủ đề: Bắc Ninh' }),
    ).toBeTruthy();
    expect(
      await screen.findByText(/Chủ đề: Bắc Ninh/),
    ).toBeTruthy();
  });

  it('always loads mineOnly without scope toggle and hides redundant /authors toolbar link for reviewers (ADMIN)', async () => {
    render(<ArticleList />);

    await waitFor(() => {
      expect(ArticleApiService.list).toHaveBeenCalledWith(
        expect.objectContaining({ mineOnly: true }),
      );
    });
    expect(screen.queryByRole('group', { name: 'Phạm vi bài viết' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Đội ngũ biên soạn/i })).toBeNull();
  });

  it('hides scope toggle and redundant /authors toolbar link for editors without REVIEW permission', async () => {
    mockCan.mockImplementation((action: string) => action !== 'REVIEW');
    render(<ArticleList />);

    await waitFor(() => {
      expect(ArticleApiService.list).toHaveBeenCalledWith(
        expect.objectContaining({ mineOnly: true }),
      );
    });
    expect(screen.queryByRole('group', { name: 'Phạm vi bài viết' })).toBeNull();
    expect(screen.queryByRole('link', { name: /Đội ngũ biên soạn/i })).toBeNull();
  });
});
