import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, UserRole } from '@/constants/enums';
import {
  AuthorDirectoryContentType,
  DashboardApiService,
  type AuthorDirectoryItem,
  type AuthorDirectoryResponse,
  type AuthorDirectorySummary,
} from '@/services/entities/dashboard.service';
import {
  ALL_AUTHORS_FILTER,
  AUTHOR_DIRECTORY_LABELS,
  AUTHOR_DIRECTORY_PAGE_SIZE,
  AUTHOR_DIRECTORY_SEARCH_DEBOUNCE_MS,
  INITIAL_VISIBLE_STAFF,
} from '@/features/author-directory/author-directory.constants';
import { AuthorDirectoryView } from '@/features/author-directory/AuthorDirectoryView';

const mockSearchParamsRef = { current: new URLSearchParams() };

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParamsRef.current,
}));

vi.mock('@/services/auth/use-cms-access', () => ({
  useCmsAccess: () => ({
    user: { id: 'staff-1', role: UserRole.ADMIN },
    can: () => true,
  }),
}));

vi.mock('@/components/common/AppToastHost', () => ({
  appToast: {
    promise: <T,>(promise: Promise<T>) => promise,
  },
}));

vi.mock('@/features/revisions/CmsContentPreviewModal', () => ({
  CmsPreviewKind: {
    ARTICLE: 'ARTICLE',
    LESSON: 'LESSON',
    TIMELINE: 'TIMELINE',
    LEARNING_PATH: 'LEARNING_PATH',
    QUIZ: 'QUIZ',
  },
  CmsContentPreviewModal: () => null,
}));

const MOCK_DIRECTORY: AuthorDirectoryResponse = {
  authors: [
    {
      id: 'staff-1',
      username: 'minhanh',
      displayName: 'Nguyễn Minh Anh',
      role: UserRole.ADMIN,
      avatarUrl: null,
      counts: {
        articles: 2,
        learningPaths: 1,
        lessons: 0,
        timelines: 0,
        quizzes: 0,
        total: 3,
      },
    },
    {
      id: 'staff-2',
      username: 'quocbao',
      displayName: 'Trần Quốc Bảo',
      role: UserRole.MODERATOR,
      avatarUrl: null,
      counts: {
        articles: 1,
        learningPaths: 0,
        lessons: 0,
        timelines: 0,
        quizzes: 0,
        total: 1,
      },
    },
  ],
  totals: {
    articles: 3,
    learningPaths: 1,
    lessons: 0,
    timelines: 0,
    quizzes: 0,
    total: 4,
  },
};

const MIXED_ALL_ITEMS: AuthorDirectoryItem[] = [
  {
    id: 'art-1',
    type: AuthorDirectoryContentType.ARTICLE,
    title: 'Chiến thắng Điện Biên Phủ',
    slug: 'chien-thang-dien-bien-phu',
    status: ContentStatus.PUBLISHED,
    updatedAt: '2026-12-04T08:00:00.000Z',
    publishedAt: '2026-12-04T08:00:00.000Z',
    authorId: 'staff-1',
    authorName: 'Nguyễn Minh Anh',
    authorRole: UserRole.ADMIN,
    reviewerName: 'Phạm Quản Trị',
    topicName: 'Kháng chiến chống Pháp',
  },
  {
    id: 'lp-all-1',
    type: AuthorDirectoryContentType.LEARNING_PATH,
    title: 'Lộ trình Việt Nam hiện đại',
    slug: 'lo-trinh-viet-nam-hien-dai',
    status: ContentStatus.PUBLISHED,
    updatedAt: '2026-12-03T08:00:00.000Z',
    publishedAt: null,
    authorId: 'staff-1',
    authorName: 'Nguyễn Minh Anh',
    authorRole: UserRole.ADMIN,
    reviewerName: 'Lê Trưởng Ban',
    trackId: 'track-1',
    trackTitle: 'Mạch lịch sử 1945–1975',
    trackStatus: ContentStatus.PUBLISHED,
    lessonCount: 4,
    chapters: [],
  },
  {
    id: 'lesson-1',
    type: AuthorDirectoryContentType.LESSON,
    title: 'Bài học Cách mạng tháng Tám',
    slug: 'bai-hoc-cach-mang-thang-tam',
    status: ContentStatus.PUBLISHED,
    updatedAt: '2026-12-02T08:00:00.000Z',
    publishedAt: '2026-12-02T08:00:00.000Z',
    authorId: 'staff-2',
    authorName: 'Trần Quốc Bảo',
    authorRole: UserRole.MODERATOR,
    reviewerName: null,
  },
  {
    id: 'tl-1',
    type: AuthorDirectoryContentType.TIMELINE,
    title: 'Dòng thời gian kháng chiến',
    slug: 'dong-thoi-gian-khang-chien',
    status: ContentStatus.ARCHIVED,
    updatedAt: '2026-12-01T08:00:00.000Z',
    publishedAt: '2026-12-01T08:00:00.000Z',
    authorId: 'staff-2',
    authorName: 'Trần Quốc Bảo',
    authorRole: UserRole.MODERATOR,
    reviewerName: 'Phạm Quản Trị',
    nodeCount: 12,
  },
];

const MOCK_LEARNING_PATHS: AuthorDirectoryItem[] = [MIXED_ALL_ITEMS[1]];

function buildManyEditors(count: number): AuthorDirectorySummary[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `editor-${idx + 1}`,
    username: `bientap${idx + 1}`,
    displayName: `Biên tập viên ${idx + 1}`,
    role: UserRole.MODERATOR,
    avatarUrl: null,
    counts: { articles: 0, learningPaths: 0, lessons: 0, timelines: 0, quizzes: 0, total: 0 },
  }));
}

describe('AuthorDirectoryView ALL mode', () => {
  beforeEach(() => {
    mockSearchParamsRef.current = new URLSearchParams();
    vi.spyOn(DashboardApiService, 'getAuthorDirectory').mockResolvedValue(
      MOCK_DIRECTORY,
    );
    vi.spyOn(DashboardApiService, 'getAuthorContents').mockImplementation(
      async (params) => {
        const byType =
          params.type === AuthorDirectoryContentType.ALL
            ? MIXED_ALL_ITEMS
            : params.type === AuthorDirectoryContentType.LEARNING_PATH
              ? MOCK_LEARNING_PATHS
              : MIXED_ALL_ITEMS.filter((item) => item.type === params.type);
        const filtered =
          params.authorId && params.authorId !== ALL_AUTHORS_FILTER
            ? byType.filter((item) => item.authorId === params.authorId)
            : byType;
        return {
          items: filtered,
          total: filtered.length,
          page: params.page ?? 1,
          limit: params.limit ?? AUTHOR_DIRECTORY_PAGE_SIZE,
          totalPages: 1,
        };
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mặc định chọn Tất cả, hiển thị kết quả gộp 4 loại kèm type badge, Tác giả và Duyệt bởi', async () => {
    render(<AuthorDirectoryView />);

    const allButton = screen.getByRole('button', {
      name: /Tất cả nội dung/i,
    });
    expect(allButton).toHaveAttribute('aria-current', 'true');
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveTextContent('Tất cả');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByPlaceholderText(AUTHOR_DIRECTORY_LABELS.GLOBAL_SEARCH_PLACEHOLDER),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(DashboardApiService.getAuthorContents).toHaveBeenCalledWith({
        authorId: ALL_AUTHORS_FILTER,
        type: AuthorDirectoryContentType.ALL,
        status: undefined,
        search: undefined,
        page: 1,
        limit: AUTHOR_DIRECTORY_PAGE_SIZE,
      });
    });

    const artRow = (await screen.findByText('Chiến thắng Điện Biên Phủ')).closest('li')!;
    const lpRow = screen.getByText('Lộ trình Việt Nam hiện đại').closest('li')!;
    const lessonRow = screen.getByText('Bài học Cách mạng tháng Tám').closest('li')!;
    const tlRow = screen.getByText('Dòng thời gian kháng chiến').closest('li')!;

    expect(within(artRow).getByText('Bài viết')).toBeInTheDocument();
    expect(within(artRow).getByText('Phạm Quản Trị')).toBeInTheDocument();
    expect(within(lpRow).getByText('Lộ trình & Mạch')).toBeInTheDocument();
    expect(within(lpRow).getByText('Lê Trưởng Ban')).toBeInTheDocument();
    expect(within(lessonRow).getByText('Bài học')).toBeInTheDocument();
    expect(within(lessonRow).queryByText(AUTHOR_DIRECTORY_LABELS.REVIEWER_META_PREFIX)).toBeNull();
    expect(within(tlRow).getByText('Dòng thời gian')).toBeInTheDocument();
    expect(within(tlRow).getByText('Phạm Quản Trị')).toBeInTheDocument();
    expect(screen.getAllByText(AUTHOR_DIRECTORY_LABELS.AUTHOR_META_PREFIX)).toHaveLength(4);
    expect(screen.getAllByText(AUTHOR_DIRECTORY_LABELS.REVIEWER_META_PREFIX)).toHaveLength(3);
  });

  it('tìm kiếm trong chế độ ALL truyền search kèm authorId ALL và type ALL', async () => {
    render(<AuthorDirectoryView />);

    await screen.findByText('Chiến thắng Điện Biên Phủ');

    const searchInput = screen.getByRole('searchbox', {
      name: 'Tìm kiếm nội dung theo tiêu đề',
    });
    fireEvent.change(searchInput, { target: { value: 'Chiến' } });

    await waitFor(
      () => {
        expect(DashboardApiService.getAuthorContents).toHaveBeenLastCalledWith({
          authorId: ALL_AUTHORS_FILTER,
          type: AuthorDirectoryContentType.ALL,
          status: undefined,
          search: 'Chiến',
          page: 1,
          limit: AUTHOR_DIRECTORY_PAGE_SIZE,
        });
      },
      { timeout: AUTHOR_DIRECTORY_SEARCH_DEBOUNCE_MS + 1000 },
    );
  });

  it('bấm vào nhân sự cụ thể ẩn dòng Tác giả lặp lại và chuyển tab đổi placeholder tìm kiếm', async () => {
    render(<AuthorDirectoryView />);

    await screen.findByText('Chiến thắng Điện Biên Phủ');
    fireEvent.click(await screen.findByRole('button', { name: /Trần Quốc Bảo/i }));

    await waitFor(() => {
      expect(DashboardApiService.getAuthorContents).toHaveBeenLastCalledWith({
        authorId: 'staff-2',
        type: AuthorDirectoryContentType.ALL,
        status: undefined,
        search: undefined,
        page: 1,
        limit: AUTHOR_DIRECTORY_PAGE_SIZE,
      });
    });

    expect(screen.getByRole('heading', { name: 'Trần Quốc Bảo' })).toBeInTheDocument();
    expect(screen.queryByText(AUTHOR_DIRECTORY_LABELS.AUTHOR_META_PREFIX)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Bài viết' }));
    expect(
      screen.getByPlaceholderText(AUTHOR_DIRECTORY_LABELS.SEARCH_PLACEHOLDER),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Bài học' }));
    const lessonNotice = screen.getByRole('note');
    expect(lessonNotice).toHaveTextContent('chỉ hiển thị các bài học riêng lẻ');
    fireEvent.click(
      within(lessonNotice).getByRole('button', {
        name: AUTHOR_DIRECTORY_LABELS.GO_TO_LEARNING_PATHS_ACTION,
      }),
    );
    expect(screen.getByRole('tab', { name: 'Lộ trình & Mạch' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('tôn trọng query param ?author= và ?type= hợp lệ, rơi về ALL nếu ?type= không hợp lệ', async () => {
    mockSearchParamsRef.current = new URLSearchParams('author=staff-1&type=LESSON');

    const { unmount } = render(<AuthorDirectoryView />);

    await waitFor(() => {
      expect(DashboardApiService.getAuthorContents).toHaveBeenCalledWith({
        authorId: 'staff-1',
        type: AuthorDirectoryContentType.LESSON,
        status: undefined,
        search: undefined,
        page: 1,
        limit: AUTHOR_DIRECTORY_PAGE_SIZE,
      });
    });
    unmount();

    mockSearchParamsRef.current = new URLSearchParams('type=UNKNOWN');
    render(<AuthorDirectoryView />);
    await waitFor(() => {
      expect(DashboardApiService.getAuthorContents).toHaveBeenLastCalledWith({
        authorId: ALL_AUTHORS_FILTER,
        type: AuthorDirectoryContentType.ALL,
        status: undefined,
        search: undefined,
        page: 1,
        limit: AUTHOR_DIRECTORY_PAGE_SIZE,
      });
    });
  });

  it('hiển thị tên tác giả và Duyệt bởi trên tab Lộ trình & Mạch trong chế độ ALL', async () => {
    render(<AuthorDirectoryView />);

    await screen.findByText('Chiến thắng Điện Biên Phủ');
    fireEvent.click(screen.getByRole('tab', { name: 'Lộ trình & Mạch' }));

    const lpRow = (await screen.findByText('Lộ trình Việt Nam hiện đại')).closest('li')!;
    expect(within(lpRow).getByText(AUTHOR_DIRECTORY_LABELS.AUTHOR_META_PREFIX)).toBeInTheDocument();
    expect(within(lpRow).getByText(AUTHOR_DIRECTORY_LABELS.REVIEWER_META_PREFIX)).toBeInTheDocument();
    expect(within(lpRow).getByText('Lê Trưởng Ban')).toBeInTheDocument();
  });

  it('sidebar thu gọn mỗi nhóm còn 6 nhân sự, mở rộng với Xem thêm (+N) và tìm kiếm hiện toàn bộ kết quả khớp', async () => {
    const editors = buildManyEditors(8);
    vi.spyOn(DashboardApiService, 'getAuthorDirectory').mockResolvedValue({
      ...MOCK_DIRECTORY,
      authors: [MOCK_DIRECTORY.authors[0], ...editors],
    });

    render(<AuthorDirectoryView />);
    const sidebar = await screen.findByLabelText('Danh sách tác giả');
    expect(within(sidebar).getByRole('button', { name: /Biên tập viên 1/i })).toBeInTheDocument();
    expect(within(sidebar).getByRole('button', { name: new RegExp(`Biên tập viên ${INITIAL_VISIBLE_STAFF}`, 'i') })).toBeInTheDocument();
    expect(within(sidebar).queryByRole('button', { name: /Biên tập viên 7/i })).toBeNull();
    expect(within(sidebar).queryByRole('button', { name: /Biên tập viên 8/i })).toBeNull();

    const expandButton = within(sidebar).getByRole('button', {
      name: `${AUTHOR_DIRECTORY_LABELS.SHOW_MORE_STAFF} (+2)`,
    });
    fireEvent.click(expandButton);
    expect(within(sidebar).getByRole('button', { name: /Biên tập viên 8/i })).toBeInTheDocument();
    fireEvent.click(
      within(sidebar).getByRole('button', { name: AUTHOR_DIRECTORY_LABELS.COLLAPSE_STAFF }),
    );
    expect(within(sidebar).queryByRole('button', { name: /Biên tập viên 8/i })).toBeNull();

    const staffSearch = within(sidebar).getByPlaceholderText(
      AUTHOR_DIRECTORY_LABELS.STAFF_SEARCH_PLACEHOLDER,
    );
    fireEvent.change(staffSearch, { target: { value: 'Biên tập viên 8' } });
    expect(within(sidebar).getByRole('button', { name: /Biên tập viên 8/i })).toBeInTheDocument();
  });
});
