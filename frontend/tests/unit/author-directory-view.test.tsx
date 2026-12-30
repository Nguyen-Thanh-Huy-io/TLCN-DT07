import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, UserRole } from '@/constants/enums';
import {
  AuthorDirectoryContentType,
  type AuthorDirectoryItem,
  type AuthorDirectoryResponse,
} from '@/services/entities/dashboard.service';
import type { CmsAccessActor } from '@/services/auth/cms-rbac.policy';

const mockGetAuthorDirectory = vi.fn();
const mockGetAuthorContents = vi.fn();
const mockArticleUpdate = vi.fn();
const mockArticleSetFeatured = vi.fn();
const mockArticleRemove = vi.fn();
const mockUpdateTrack = vi.fn();
const mockUseAuthSession = vi.fn<() => CmsAccessActor | null>();

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUseAuthSession(),
}));

vi.mock('@/services/entities/dashboard.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/dashboard.service')>();
  return {
    ...actual,
    DashboardApiService: {
      ...actual.DashboardApiService,
      getAuthorDirectory: (...args: unknown[]) => mockGetAuthorDirectory(...args),
      getAuthorContents: (...args: unknown[]) => mockGetAuthorContents(...args),
    },
  };
});

vi.mock('@/services/entities/article.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/article.service')>();
  return {
    ...actual,
    ArticleApiService: {
      ...actual.ArticleApiService,
      update: (...args: unknown[]) => mockArticleUpdate(...args),
      setFeatured: (...args: unknown[]) => mockArticleSetFeatured(...args),
      remove: (...args: unknown[]) => mockArticleRemove(...args),
    },
  };
});

vi.mock('@/services/entities/learner.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/learner.service')>();
  return {
    ...actual,
    LearningPathApiService: {
      ...actual.LearningPathApiService,
      updateTrack: (...args: unknown[]) => mockUpdateTrack(...args),
    },
  };
});

vi.mock('@/features/revisions/CmsContentPreviewModal', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('@/features/revisions/CmsContentPreviewModal')
  >();
  return {
    ...actual,
    CmsContentPreviewModal: ({
      isOpen,
      kind,
      contentId,
    }: {
      isOpen: boolean;
      kind: string;
      contentId: string | null;
    }) =>
      isOpen ? (
        <div data-testid="cms-preview-modal">
          {kind}:{contentId}
        </div>
      ) : null,
  };
});

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { AuthorDirectoryView } from '@/features/author-directory/AuthorDirectoryView';

const DIRECTORY_FIXTURE: AuthorDirectoryResponse = {
  authors: [
    {
      id: 'cm-1',
      username: 'minh.admin',
      displayName: 'Nguyễn Minh',
      role: UserRole.ADMIN,
      avatarUrl: null,
      counts: { articles: 2, learningPaths: 1, lessons: 3, timelines: 1, total: 7 },
    },
    {
      id: 'cm-2',
      username: 'lan.admin',
      displayName: 'Trần Lan',
      role: UserRole.ADMIN,
      avatarUrl: null,
      counts: { articles: 1, learningPaths: 0, lessons: 1, timelines: 1, total: 3 },
    },
    {
      id: 'ed-1',
      username: 'huy.editor',
      displayName: 'Lê Huy',
      role: UserRole.MODERATOR,
      avatarUrl: null,
      counts: { articles: 4, learningPaths: 2, lessons: 2, timelines: 1, total: 9 },
    },
  ],
  totals: { articles: 7, learningPaths: 3, lessons: 6, timelines: 3, total: 19 },
};

const ARTICLE_ITEMS: AuthorDirectoryItem[] = [
  {
    id: 'art-own',
    type: AuthorDirectoryContentType.ARTICLE,
    title: 'Chiến thắng Bạch Đằng của Minh',
    slug: 'chien-thang-bach-dang-minh',
    status: ContentStatus.PUBLISHED,
    updatedAt: '2026-12-20T10:00:00.000Z',
    publishedAt: '2026-12-19T10:00:00.000Z',
    authorId: 'cm-1',
    authorName: 'Nguyễn Minh',
    authorRole: UserRole.ADMIN,
    isFeatured: false,
    topicName: 'Nhà Ngô',
  },
  {
    id: 'art-peer-admin',
    type: AuthorDirectoryContentType.ARTICLE,
    title: 'Nhà Lý dời đô của Lan',
    slug: 'nha-ly-doi-do-lan',
    status: ContentStatus.PUBLISHED,
    updatedAt: '2026-12-21T10:00:00.000Z',
    publishedAt: '2026-12-20T10:00:00.000Z',
    authorId: 'cm-2',
    authorName: 'Trần Lan',
    authorRole: UserRole.ADMIN,
    isFeatured: false,
    topicName: 'Nhà Lý',
  },
  {
    id: 'art-editor',
    type: AuthorDirectoryContentType.ARTICLE,
    title: 'Khởi nghĩa Lam Sơn của Huy',
    slug: 'khoi-nghia-lam-son-huy',
    status: ContentStatus.PUBLISHED,
    updatedAt: '2026-12-22T10:00:00.000Z',
    publishedAt: '2026-12-21T10:00:00.000Z',
    authorId: 'ed-1',
    authorName: 'Lê Huy',
    authorRole: UserRole.MODERATOR,
    isFeatured: false,
    topicName: 'Nhà Hậu Lê',
  },
  {
    id: 'art-editor-draft',
    type: AuthorDirectoryContentType.ARTICLE,
    title: 'Bản nháp trận Ngọc Hồi',
    slug: 'ban-nhap-ngoc-hoi',
    status: ContentStatus.DRAFT,
    updatedAt: '2026-12-23T10:00:00.000Z',
    publishedAt: null,
    authorId: 'ed-1',
    authorName: 'Lê Huy',
    authorRole: UserRole.MODERATOR,
    isFeatured: false,
    topicName: 'Nhà Tây Sơn',
  },
];

describe('AuthorDirectoryView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuthSession.mockReturnValue({ id: 'cm-1', role: UserRole.ADMIN });
    mockGetAuthorDirectory.mockResolvedValue(DIRECTORY_FIXTURE);
    mockGetAuthorContents.mockResolvedValue({
      items: ARTICLE_ITEMS,
      total: ARTICLE_ITEMS.length,
      page: 1,
      limit: 15,
      totalPages: 1,
    });
    mockArticleUpdate.mockResolvedValue({});
    mockArticleSetFeatured.mockResolvedValue({});
    mockArticleRemove.mockResolvedValue(undefined);
    mockUpdateTrack.mockResolvedValue({});
  });

  it('mới vào trang mặc định chế độ Tất cả nội dung và tải nội dung toàn đội ngũ', async () => {
    render(<AuthorDirectoryView />);

    const sidebar = await screen.findByLabelText('Danh sách tác giả');
    const allButton = within(sidebar).getByRole('button', {
      name: /Tất cả nội dung/i,
    });
    expect(allButton).toHaveAttribute('aria-current', 'true');
    expect(within(sidebar).getByText('Quản lý nội dung')).toBeInTheDocument();
    expect(within(sidebar).getByText('Biên tập viên')).toBeInTheDocument();

    const selfButton = within(sidebar).getByRole('button', { name: /Nguyễn Minh/i });
    expect(selfButton).toHaveTextContent('Bạn');
    expect(selfButton).not.toHaveTextContent('7');

    const peerButton = within(sidebar).getByRole('button', { name: /Trần Lan/i });
    expect(peerButton).not.toHaveTextContent('Bạn');
    expect(peerButton).not.toHaveTextContent('3');

    const editorButton = within(sidebar).getByRole('button', { name: /Lê Huy/i });
    expect(editorButton).not.toHaveTextContent('9');

    const staffSearch = within(sidebar).getByPlaceholderText('Tìm nhân sự...');
    fireEvent.change(staffSearch, { target: { value: 'huy.editor' } });
    expect(within(sidebar).queryByRole('button', { name: /Nguyễn Minh/i })).toBeNull();
    expect(within(sidebar).getByRole('button', { name: /Lê Huy/i })).toBeInTheDocument();

    fireEvent.change(staffSearch, { target: { value: '' } });
    expect(within(sidebar).getByRole('button', { name: /Nguyễn Minh/i })).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Tổng thể nội dung' }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(mockGetAuthorContents).toHaveBeenCalledWith({
        authorId: 'ALL',
        type: AuthorDirectoryContentType.ALL,
        status: undefined,
        search: undefined,
        page: 1,
        limit: 15,
      });
    });
  });

  it('chọn tác giả mới gọi API với page=1, limit=15; chuyển tab và chuyển trang gửi đúng tham số', async () => {
    mockGetAuthorContents.mockResolvedValue({
      items: ARTICLE_ITEMS,
      total: 31,
      page: 1,
      limit: 15,
      totalPages: 3,
    });

    render(<AuthorDirectoryView />);
    const sidebar = await screen.findByLabelText('Danh sách tác giả');

    fireEvent.click(within(sidebar).getByRole('button', { name: /Lê Huy/i }));
    await waitFor(() => {
      expect(mockGetAuthorContents).toHaveBeenCalledWith({
        authorId: 'ed-1',
        type: AuthorDirectoryContentType.ALL,
        status: undefined,
        search: undefined,
        page: 1,
        limit: 15,
      });
    });

    expect(await screen.findByText('Trang 1 / 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Sau/i }));
    await waitFor(() => {
      expect(mockGetAuthorContents).toHaveBeenCalledWith({
        authorId: 'ed-1',
        type: AuthorDirectoryContentType.ALL,
        status: undefined,
        search: undefined,
        page: 2,
        limit: 15,
      });
    });

    fireEvent.click(screen.getByRole('tab', { name: /Dòng thời gian/i }));
    await waitFor(() => {
      expect(mockGetAuthorContents).toHaveBeenCalledWith(
        expect.objectContaining({
          authorId: 'ed-1',
          type: AuthorDirectoryContentType.TIMELINE,
          page: 1,
          limit: 15,
        }),
      );
    });

    fireEvent.click(screen.getByRole('tab', { name: /Bài học/i }));
    await waitFor(() => {
      expect(mockGetAuthorContents).toHaveBeenCalledWith(
        expect.objectContaining({
          authorId: 'ed-1',
          type: AuthorDirectoryContentType.LESSON,
          page: 1,
          limit: 15,
        }),
      );
    });
  });

  it('áp dụng phân quyền cho ADMIN: Sửa chỉ hiện bài của mình, ẩn Lưu trữ với Admin khác, hiện với Editor/chính mình', async () => {
    render(<AuthorDirectoryView />);
    const sidebar = await screen.findByLabelText('Danh sách tác giả');
    fireEvent.click(within(sidebar).getByRole('button', { name: /Nguyễn Minh/i }));

    const ownTitle = await screen.findByText('Chiến thắng Bạch Đằng của Minh');
    const ownRow = ownTitle.closest('li')!;
    expect(within(ownRow).getByRole('link', { name: 'Sửa' })).toBeInTheDocument();
    expect(within(ownRow).getByRole('button', { name: /Lưu trữ/i })).toBeInTheDocument();
    expect(within(ownRow).queryByRole('button', { name: /Ghim nổi bật/i })).toBeNull();
    expect(within(ownRow).queryByRole('button', { name: 'Xóa' })).toBeNull();

    const peerRow = screen.getByText('Nhà Lý dời đô của Lan').closest('li')!;
    expect(within(peerRow).queryByRole('link', { name: 'Sửa' })).toBeNull();
    expect(within(peerRow).queryByRole('button', { name: /Lưu trữ/i })).toBeNull();
    expect(within(peerRow).queryByRole('button', { name: /Ghim nổi bật/i })).toBeNull();

    const editorRow = screen.getByText('Khởi nghĩa Lam Sơn của Huy').closest('li')!;
    expect(within(editorRow).queryByRole('link', { name: 'Sửa' })).toBeNull();
    expect(within(editorRow).getByRole('button', { name: /Lưu trữ/i })).toBeInTheDocument();
    expect(within(editorRow).getByRole('button', { name: 'Xem trước' })).toBeInTheDocument();

    fireEvent.click(within(editorRow).getByRole('button', { name: 'Xem trước' }));
    expect(screen.getByTestId('cms-preview-modal')).toHaveTextContent('ARTICLE:art-editor');
  });

  it('áp dụng phân quyền cho SUPERADMIN: hiện Ghim nổi bật/Lưu trữ trên bài PUBLISHED, Xóa trên bài chưa xuất bản, ẩn Sửa', async () => {
    mockUseAuthSession.mockReturnValue({ id: 'sa-1', role: UserRole.SUPERADMIN });
    render(<AuthorDirectoryView />);
    const sidebar = await screen.findByLabelText('Danh sách tác giả');
    fireEvent.click(within(sidebar).getByRole('button', { name: /Trần Lan/i }));

    const peerTitle = await screen.findByText('Nhà Lý dời đô của Lan');
    const peerRow = peerTitle.closest('li')!;
    expect(within(peerRow).queryByRole('link', { name: 'Sửa' })).toBeNull();
    expect(within(peerRow).getByRole('button', { name: /Lưu trữ/i })).toBeInTheDocument();
    expect(within(peerRow).getByRole('button', { name: /Ghim nổi bật/i })).toBeInTheDocument();
    expect(within(peerRow).queryByRole('button', { name: 'Xóa' })).toBeNull();

    fireEvent.click(within(peerRow).getByRole('button', { name: /Ghim nổi bật/i }));
    await waitFor(() => {
      expect(mockArticleSetFeatured).toHaveBeenCalledWith('art-peer-admin', true);
    });

    const draftRow = screen.getByText('Bản nháp trận Ngọc Hồi').closest('li')!;
    expect(within(draftRow).queryByRole('link', { name: 'Sửa' })).toBeNull();
    expect(within(draftRow).queryByRole('button', { name: /Ghim nổi bật/i })).toBeNull();
    expect(within(draftRow).getByRole('button', { name: 'Xóa' })).toBeInTheDocument();
  });

  it('bộ lọc trạng thái chỉ có Tất cả trạng thái, Xuất bản và Lưu trữ', async () => {
    render(<AuthorDirectoryView />);
    const sidebar = await screen.findByLabelText('Danh sách tác giả');
    fireEvent.click(within(sidebar).getByRole('button', { name: /Lê Huy/i }));

    const select = await screen.findByLabelText('Lọc theo trạng thái');
    const labels = within(select)
      .getAllByRole('option')
      .map((opt) => opt.textContent);

    expect(labels).toEqual(['Tất cả trạng thái', 'Xuất bản', 'Lưu trữ']);
    expect(labels).not.toContain('Bản nháp');
    expect(labels).not.toContain('Chờ duyệt');
    expect(labels).not.toContain('Cần sửa');
  });

  it('gom khối Mạch → Chặng, hiển thị nhãn tiên quyết, xổ Chương → Bài học và kiểm tra quyền Lưu trữ Mạch', async () => {
    mockGetAuthorContents.mockImplementation(({ type }: { type: AuthorDirectoryContentType }) => {
      if (type === AuthorDirectoryContentType.LEARNING_PATH) {
        return Promise.resolve({
          items: [
            {
              id: 'lp-1',
              type: AuthorDirectoryContentType.LEARNING_PATH,
              title: 'Chặng Dựng nước',
              slug: 'chang-dung-nuoc',
              status: ContentStatus.PUBLISHED,
              updatedAt: '2026-12-20T10:00:00.000Z',
              publishedAt: null,
              authorId: 'ed-1',
              authorName: 'Lê Huy',
              authorRole: UserRole.MODERATOR,
              reviewerName: 'Nguyễn Minh',
              trackId: 'track-vn',
              trackTitle: 'Tiến trình Lịch sử Việt Nam',
              trackStatus: ContentStatus.PUBLISHED,
              trackCreatedBy: 'ed-1',
              displayOrder: 1,
              isSequential: true,
              prerequisitePathId: null,
              prerequisitePathTitle: null,
              lessonCount: 1,
              chapters: [
                {
                  id: 'ch-1',
                  title: 'Buổi đầu dựng nước',
                  displayOrder: 0,
                  lessons: [
                    {
                      id: 'lesson-1',
                      title: 'Văn Lang - Âu Lạc',
                      slug: 'van-lang-au-lac',
                      status: ContentStatus.PUBLISHED,
                    },
                  ],
                },
              ],
            },
            {
              id: 'lp-2',
              type: AuthorDirectoryContentType.LEARNING_PATH,
              title: 'Chặng Bắc thuộc',
              slug: 'chang-bac-thuoc',
              status: ContentStatus.PUBLISHED,
              updatedAt: '2026-12-21T10:00:00.000Z',
              publishedAt: null,
              authorId: 'ed-1',
              authorName: 'Lê Huy',
              authorRole: UserRole.MODERATOR,
              reviewerName: 'Nguyễn Minh',
              trackId: 'track-vn',
              trackTitle: 'Tiến trình Lịch sử Việt Nam',
              trackStatus: ContentStatus.PUBLISHED,
              trackCreatedBy: 'ed-1',
              displayOrder: 2,
              isSequential: false,
              prerequisitePathId: 'lp-1',
              prerequisitePathTitle: 'Chặng Dựng nước',
              lessonCount: 0,
              chapters: [],
            },
            {
              id: 'lp-peer',
              type: AuthorDirectoryContentType.LEARNING_PATH,
              title: 'Chặng Triều Lý',
              slug: 'chang-trieu-ly',
              status: ContentStatus.PUBLISHED,
              updatedAt: '2026-12-21T12:00:00.000Z',
              publishedAt: null,
              authorId: 'cm-2',
              authorName: 'Trần Lan',
              authorRole: UserRole.ADMIN,
              trackId: 'track-peer',
              trackTitle: 'Mạch của Admin khác',
              trackStatus: ContentStatus.PUBLISHED,
              trackCreatedBy: 'cm-2',
              displayOrder: 1,
              lessonCount: 0,
              chapters: [],
            },
            {
              id: 'lp-solo',
              type: AuthorDirectoryContentType.LEARNING_PATH,
              title: 'Chuyên đề Kháng chiến',
              slug: 'chuyen-de-khang-chien',
              status: ContentStatus.PUBLISHED,
              updatedAt: '2026-12-22T10:00:00.000Z',
              publishedAt: null,
              authorId: 'ed-1',
              authorName: 'Lê Huy',
              authorRole: UserRole.MODERATOR,
              trackId: null,
              trackTitle: null,
              trackStatus: null,
              lessonCount: 3,
              chapters: [],
            },
          ],
          total: 4,
          page: 1,
          limit: 15,
          totalPages: 1,
        });
      }
      return Promise.resolve({
        items: ARTICLE_ITEMS,
        total: ARTICLE_ITEMS.length,
        page: 1,
        limit: 15,
        totalPages: 1,
      });
    });

    render(<AuthorDirectoryView />);
    const sidebar = await screen.findByLabelText('Danh sách tác giả');
    fireEvent.click(within(sidebar).getByRole('button', { name: /Lê Huy/i }));

    expect(screen.getByRole('tab', { name: 'Bài viết' })).toHaveTextContent(/^Bài viết$/);
    expect(screen.getByRole('tab', { name: 'Lộ trình & Mạch' })).toHaveTextContent(
      /^Lộ trình & Mạch$/,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Lộ trình & Mạch' }));
    const editorTrackSection = await screen.findByRole('region', {
      name: 'Tiến trình Lịch sử Việt Nam',
    });
    const editorTrackHeader = within(editorTrackSection).getByRole('button', {
      name: /Tiến trình Lịch sử Việt Nam/i,
    });
    expect(editorTrackSection).toHaveTextContent('2 chặng');
    expect(screen.getByText('Chặng Dựng nước')).toBeInTheDocument();
    expect(screen.getByText('Chặng Bắc thuộc')).toBeInTheDocument();
    expect(screen.queryByText(/Mạch: Tiến trình Lịch sử Việt Nam/i)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Xem chi tiết' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Chuyên đề độc lập' })).toHaveTextContent(
      '1 chặng',
    );
    expect(screen.getByText('Tổng 4 mục')).toBeInTheDocument();

    // Kiểm tra nhãn tiên quyết & tuần tự
    const stage1Row = screen.getByText('Chặng Dựng nước').closest('li')!;
    expect(within(stage1Row).getByText('Bắt đầu tự do')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Học tuần tự')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Duyệt bởi:')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Nguyễn Minh')).toBeInTheDocument();

    const stage2Row = screen.getByText('Chặng Bắc thuộc').closest('li')!;
    expect(within(stage2Row).getByText(/Sau: Chặng Dựng nước/i)).toBeInTheDocument();
    expect(within(stage2Row).queryByText('Bắt đầu tự do')).toBeNull();
    expect(within(stage2Row).queryByText('Học tuần tự')).toBeNull();

    // Xổ Chương → Bài học và mở preview bài học; KHÔNG có nút lưu trữ chương
    fireEvent.click(within(stage1Row).getByRole('button', { name: 'Xem chương' }));
    expect(within(stage1Row).getByRole('button', { name: 'Ẩn chương' })).toBeInTheDocument();
    expect(within(stage1Row).getByText('Chương 1: Buổi đầu dựng nước')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Văn Lang - Âu Lạc')).toBeInTheDocument();
    expect(within(stage1Row).getAllByRole('button', { name: /Lưu trữ/i })).toHaveLength(1);
    fireEvent.click(within(stage1Row).getByRole('button', { name: 'Xem trước' }));
    expect(screen.getByTestId('cms-preview-modal')).toHaveTextContent('LESSON:lesson-1');

    // Chặng rỗng chương
    fireEvent.click(within(stage2Row).getByRole('button', { name: 'Xem chương' }));
    expect(within(stage2Row).getByText('Chưa có chương nào.')).toBeInTheDocument();

    // Quyền Lưu trữ trên header Mạch: Admin khác bị ẩn, Editor hiện nút & không gập accordion
    const peerTrackSection = screen.getByRole('region', { name: 'Mạch của Admin khác' });
    expect(within(peerTrackSection).queryByRole('button', { name: /Lưu trữ/i })).toBeNull();

    const editorHeaderBar = editorTrackHeader.parentElement!;
    const archiveTrackButton = within(editorHeaderBar).getByRole('button', {
      name: /Lưu trữ/i,
    });
    fireEvent.click(archiveTrackButton);
    expect(screen.getByText('Chặng Dựng nước')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lưu trữ ngay' }));
    await waitFor(() => {
      expect(mockUpdateTrack).toHaveBeenCalledWith('track-vn', {
        status: ContentStatus.ARCHIVED,
      });
    });

    // Đóng/mở accordion
    fireEvent.click(editorTrackHeader);
    expect(screen.queryByText('Chặng Dựng nước')).toBeNull();
    fireEvent.click(editorTrackHeader);
    expect(screen.getByText('Chặng Dựng nước')).toBeInTheDocument();
  });
});
