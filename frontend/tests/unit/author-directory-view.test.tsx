import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, QuizScope, QuizStatusEnum, UserRole } from '@/constants/enums';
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
const mockQuizArchive = vi.fn();
const mockQuizDelete = vi.fn();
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

vi.mock('@/services/entities/quiz.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/quiz.service')>();
  return {
    ...actual,
    QuizApiService: {
      ...actual.QuizApiService,
      archive: (...args: unknown[]) => mockQuizArchive(...args),
      deleteStandaloneQuiz: (...args: unknown[]) => mockQuizDelete(...args),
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
      counts: { articles: 2, learningPaths: 1, lessons: 3, timelines: 1, quizzes: 1, total: 8 },
    },
    {
      id: 'cm-2',
      username: 'lan.admin',
      displayName: 'Trần Lan',
      role: UserRole.ADMIN,
      avatarUrl: null,
      counts: { articles: 1, learningPaths: 0, lessons: 1, timelines: 1, quizzes: 1, total: 4 },
    },
    {
      id: 'ed-1',
      username: 'huy.editor',
      displayName: 'Lê Huy',
      role: UserRole.MODERATOR,
      avatarUrl: null,
      counts: { articles: 4, learningPaths: 2, lessons: 2, timelines: 1, quizzes: 2, total: 11 },
    },
  ],
  totals: { articles: 7, learningPaths: 3, lessons: 6, timelines: 3, quizzes: 4, total: 23 },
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
    mockQuizArchive.mockResolvedValue({});
    mockQuizDelete.mockResolvedValue({ success: true, message: 'ok' });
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
    expect(within(editorRow).getByRole('button', { name: 'Xem chi tiết' })).toBeInTheDocument();

    fireEvent.click(within(editorRow).getByRole('button', { name: 'Xem chi tiết' }));
    expect(screen.getByTestId('cms-preview-modal')).toHaveTextContent('ARTICLE:art-editor');
  });

  it('áp dụng phân quyền cho SUPERADMIN: chỉ hiện Ghim nổi bật trên bài PUBLISHED, ẩn Sửa, Lưu trữ và Xóa', async () => {
    mockUseAuthSession.mockReturnValue({ id: 'sa-1', role: UserRole.SUPERADMIN });
    render(<AuthorDirectoryView />);
    const sidebar = await screen.findByLabelText('Danh sách tác giả');
    fireEvent.click(within(sidebar).getByRole('button', { name: /Trần Lan/i }));

    const peerTitle = await screen.findByText('Nhà Lý dời đô của Lan');
    const peerRow = peerTitle.closest('li')!;
    expect(within(peerRow).queryByRole('link', { name: 'Sửa' })).toBeNull();
    expect(within(peerRow).queryByRole('button', { name: /Lưu trữ/i })).toBeNull();
    expect(within(peerRow).getByRole('button', { name: /Ghim nổi bật/i })).toBeInTheDocument();
    expect(within(peerRow).queryByRole('button', { name: 'Xóa' })).toBeNull();

    fireEvent.click(within(peerRow).getByRole('button', { name: /Ghim nổi bật/i }));
    await waitFor(() => {
      expect(mockArticleSetFeatured).toHaveBeenCalledWith('art-peer-admin', true);
    });

    const draftRow = screen.getByText('Bản nháp trận Ngọc Hồi').closest('li')!;
    expect(within(draftRow).queryByRole('link', { name: 'Sửa' })).toBeNull();
    expect(within(draftRow).queryByRole('button', { name: /Ghim nổi bật/i })).toBeNull();
    expect(within(draftRow).queryByRole('button', { name: 'Xóa' })).toBeNull();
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
              quizCount: 2,
              stageExamQuiz: {
                id: 'stage-quiz-1',
                title: 'Thi vượt chặng Dựng nước',
                status: ContentStatus.PUBLISHED,
                passScore: 80,
                questionCount: 10,
              },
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
                  quizzes: [
                    {
                      id: 'quiz-ch-1',
                      title: 'Kiểm tra cuối chương 1',
                      status: ContentStatus.PUBLISHED,
                      isRequired: true,
                      passScore: 70,
                      questionCount: 5,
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
    expect(screen.getByRole('region', { name: 'Chuyên đề độc lập' })).toHaveTextContent(
      '1 chặng',
    );
    expect(screen.getByText('Tổng 4 mục')).toBeInTheDocument();

    // Kiểm tra nhãn tiên quyết, tuần tự & số lượng đề kiểm tra + nút Xem chi tiết mở modal
    const stage1Row = screen.getByText('Chặng Dựng nước').closest('li')!;
    expect(stage1Row).toHaveTextContent('2 đề kiểm tra');
    expect(within(stage1Row).getByText('Bắt đầu tự do')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Học tuần tự')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Duyệt bởi:')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Nguyễn Minh')).toBeInTheDocument();
    fireEvent.click(within(stage1Row).getByRole('button', { name: 'Xem chi tiết' }));
    expect(screen.getByTestId('cms-preview-modal')).toHaveTextContent('LEARNING_PATH:lp-1');

    const stage2Row = screen.getByText('Chặng Bắc thuộc').closest('li')!;
    expect(within(stage2Row).getByText(/Sau: Chặng Dựng nước/i)).toBeInTheDocument();
    expect(within(stage2Row).queryByText('Bắt đầu tự do')).toBeNull();
    expect(within(stage2Row).queryByText('Học tuần tự')).toBeNull();

    // Xổ Chương → Bài học + Đề kiểm tra chương + Đề thi cuối chặng và mở preview modal
    fireEvent.click(within(stage1Row).getByRole('button', { name: 'Xem chương' }));
    expect(within(stage1Row).getByRole('button', { name: 'Ẩn chương' })).toBeInTheDocument();
    expect(within(stage1Row).getByText('Chương 1: Buổi đầu dựng nước')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Văn Lang - Âu Lạc')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Kiểm tra cuối chương 1')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Bắt buộc')).toBeInTheDocument();
    expect(within(stage1Row).getByText('Thi vượt chặng Dựng nước')).toBeInTheDocument();
    expect(within(stage1Row).getAllByRole('button', { name: /Lưu trữ/i })).toHaveLength(1);
    const lessonLine = within(stage1Row).getByText('Văn Lang - Âu Lạc').closest('li')!;
    fireEvent.click(within(lessonLine).getByRole('button', { name: 'Xem chi tiết' }));
    expect(screen.getByTestId('cms-preview-modal')).toHaveTextContent('LESSON:lesson-1');
    const chapterQuizLine = within(stage1Row).getByText('Kiểm tra cuối chương 1').closest('li')!;
    fireEvent.click(within(chapterQuizLine).getByRole('button', { name: 'Xem chi tiết' }));
    expect(screen.getByTestId('cms-preview-modal')).toHaveTextContent('QUIZ:quiz-ch-1');
    const stageExamLine = within(stage1Row).getByText('Thi vượt chặng Dựng nước').closest('div')!.parentElement!;
    fireEvent.click(within(stageExamLine).getByRole('button', { name: 'Xem chi tiết' }));
    expect(screen.getByTestId('cms-preview-modal')).toHaveTextContent('QUIZ:stage-quiz-1');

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
    const dialog = screen.getByRole('dialog', { name: 'Lưu trữ nội dung này?' });
    const reasonInput = within(dialog).getByLabelText('Lý do lưu trữ (không bắt buộc)');
    fireEvent.change(reasonInput, { target: { value: 'Cập nhật lại nội dung mạch' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu trữ' }));
    await waitFor(() => {
      expect(mockUpdateTrack).toHaveBeenCalledWith('track-vn', {
        status: ContentStatus.ARCHIVED,
        archiveReason: 'Cập nhật lại nội dung mạch',
      });
    });

    // Đóng/mở accordion
    fireEvent.click(editorTrackHeader);
    expect(screen.queryByText('Chặng Dựng nước')).toBeNull();
    fireEvent.click(editorTrackHeader);
    expect(screen.getByText('Chặng Dựng nước')).toBeInTheDocument();
  });

  it('hỗ trợ tab Đề kiểm tra: hiển thị ngữ cảnh, lưu trữ kèm lý do tùy chọn, xuất bản lại ngay và phân quyền SUPERADMIN chỉ đọc', async () => {
    const quizItems: AuthorDirectoryItem[] = [
      {
        id: 'quiz-ed',
        type: AuthorDirectoryContentType.QUIZ,
        title: 'Đề luyện tập Bạch Đằng',
        slug: 'quiz-ed',
        status: ContentStatus.PUBLISHED,
        updatedAt: '2026-12-20T10:00:00.000Z',
        publishedAt: '2026-12-19T10:00:00.000Z',
        authorId: 'ed-1',
        authorName: 'Lê Huy',
        authorRole: UserRole.MODERATOR,
        topicName: 'Nhà Ngô',
        quizScope: QuizScope.PRACTICE,
        questionCount: 12,
        attemptCount: 45,
      },
      {
        id: 'quiz-archived',
        type: AuthorDirectoryContentType.QUIZ,
        title: 'Đề đã lưu trữ',
        slug: 'quiz-archived',
        status: ContentStatus.ARCHIVED,
        updatedAt: '2026-12-18T10:00:00.000Z',
        publishedAt: null,
        authorId: 'ed-1',
        authorName: 'Lê Huy',
        authorRole: UserRole.MODERATOR,
        topicName: 'Nhà Lý',
        quizScope: QuizScope.CURRICULUM,
        questionCount: 8,
        attemptCount: 10,
      },
      {
        id: 'quiz-peer',
        type: AuthorDirectoryContentType.QUIZ,
        title: 'Đề của Admin khác',
        slug: 'quiz-peer',
        status: ContentStatus.PUBLISHED,
        updatedAt: '2026-12-17T10:00:00.000Z',
        publishedAt: null,
        authorId: 'cm-2',
        authorName: 'Trần Lan',
        authorRole: UserRole.ADMIN,
        quizScope: QuizScope.PRACTICE,
        questionCount: 5,
        attemptCount: 0,
      },
    ];

    mockGetAuthorContents.mockImplementation(({ type }: { type: AuthorDirectoryContentType }) => {
      if (type === AuthorDirectoryContentType.QUIZ) {
        return Promise.resolve({
          items: quizItems,
          total: quizItems.length,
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

    const { unmount } = render(<AuthorDirectoryView />);
    await screen.findByLabelText('Danh sách tác giả');

    fireEvent.click(screen.getByRole('tab', { name: 'Đề kiểm tra' }));
    const quizNotice = screen.getByRole('note');
    expect(quizNotice).toHaveTextContent('chỉ hiển thị các đề kiểm tra riêng lẻ');
    const activeQuizRow = (await screen.findByText('Đề luyện tập Bạch Đằng')).closest('li')!;
    expect(activeQuizRow).toHaveTextContent('Luyện tập · 12 câu hỏi · 45 lượt làm bài · Chủ đề: Nhà Ngô');
    expect(within(activeQuizRow).getByRole('button', { name: 'Xem chi tiết' })).toBeInTheDocument();
    fireEvent.click(within(activeQuizRow).getByRole('button', { name: 'Xem chi tiết' }));
    expect(screen.getByTestId('cms-preview-modal')).toHaveTextContent('QUIZ:quiz-ed');

    // ADMIN lưu trữ đề của MODERATOR kèm lý do
    fireEvent.click(within(activeQuizRow).getByRole('button', { name: /Lưu trữ/i }));
    const archiveDialog = screen.getByRole('dialog', { name: 'Lưu trữ nội dung này?' });
    fireEvent.change(within(archiveDialog).getByLabelText('Lý do lưu trữ (không bắt buộc)'), {
      target: { value: 'Đề cần rà soát lại đáp án' },
    });
    fireEvent.click(within(archiveDialog).getByRole('button', { name: 'Lưu trữ' }));
    await waitFor(() => {
      expect(mockQuizArchive).toHaveBeenCalledWith(
        'quiz-ed',
        QuizStatusEnum.ARCHIVED,
        'Đề cần rà soát lại đáp án',
      );
    });

    // Xuất bản lại ngay KHÔNG mở popup lý do
    const archivedQuizRow = screen.getByText('Đề đã lưu trữ').closest('li')!;
    fireEvent.click(within(archivedQuizRow).getByRole('button', { name: /Xuất bản lại/i }));
    expect(screen.queryByRole('dialog', { name: 'Lưu trữ nội dung này?' })).toBeNull();
    await waitFor(() => {
      expect(mockQuizArchive).toHaveBeenCalledWith(
        'quiz-archived',
        QuizStatusEnum.ACTIVE,
        undefined,
      );
    });

    // Đề của ADMIN khác bị ẩn nút Lưu trữ
    const peerQuizRow = screen.getByText('Đề của Admin khác').closest('li')!;
    expect(within(peerQuizRow).queryByRole('button', { name: /Lưu trữ/i })).toBeNull();
    unmount();

    // SUPERADMIN chỉ đọc với Đề kiểm tra
    mockUseAuthSession.mockReturnValue({ id: 'sa-1', role: UserRole.SUPERADMIN });
    render(<AuthorDirectoryView />);
    await screen.findByLabelText('Danh sách tác giả');
    fireEvent.click(screen.getByRole('tab', { name: 'Đề kiểm tra' }));
    const saQuizRow = (await screen.findByText('Đề luyện tập Bạch Đằng')).closest('li')!;
    const saArchivedRow = screen.getByText('Đề đã lưu trữ').closest('li')!;
    expect(within(saQuizRow).queryByRole('link', { name: 'Sửa' })).toBeNull();
    expect(within(saQuizRow).queryByRole('button', { name: /Lưu trữ/i })).toBeNull();
    expect(within(saQuizRow).queryByRole('button', { name: 'Xóa' })).toBeNull();
    expect(within(saArchivedRow).queryByRole('button', { name: /Xuất bản lại/i })).toBeNull();
    expect(within(saArchivedRow).queryByRole('button', { name: 'Xóa' })).toBeNull();
  });

  it('hiển thị tiên quyết 2 chiều, đường nối dọc giữa các chặng nối tiếp và khóa mềm nút Lưu trữ/Xuất bản lại', async () => {
    const chainItems: AuthorDirectoryItem[] = [
      {
        id: 'stage-a',
        type: AuthorDirectoryContentType.LEARNING_PATH,
        title: 'Chặng 1: Khởi nguồn',
        slug: 'stage-a',
        status: ContentStatus.PUBLISHED,
        updatedAt: '2026-12-20T10:00:00.000Z',
        publishedAt: null,
        authorId: 'ed-1',
        authorName: 'Lê Huy',
        authorRole: UserRole.MODERATOR,
        trackId: 'track-chain',
        trackTitle: 'Mạch chuỗi tiên quyết',
        trackStatus: ContentStatus.PUBLISHED,
        trackCreatedBy: 'ed-1',
        dependentPaths: [
          { id: 'stage-b', title: 'Chặng 2: Phát triển', status: ContentStatus.PUBLISHED },
        ],
      },
      {
        id: 'stage-b',
        type: AuthorDirectoryContentType.LEARNING_PATH,
        title: 'Chặng 2: Phát triển',
        slug: 'stage-b',
        status: ContentStatus.PUBLISHED,
        updatedAt: '2026-12-21T10:00:00.000Z',
        publishedAt: null,
        authorId: 'ed-1',
        authorName: 'Lê Huy',
        authorRole: UserRole.MODERATOR,
        trackId: 'track-chain',
        trackTitle: 'Mạch chuỗi tiên quyết',
        trackStatus: ContentStatus.PUBLISHED,
        trackCreatedBy: 'ed-1',
        prerequisitePathId: 'stage-a',
        prerequisitePathTitle: 'Chặng 1: Khởi nguồn',
        prerequisitePathStatus: ContentStatus.PUBLISHED,
        dependentPaths: [
          { id: 'stage-c', title: 'Chặng 3: Lưu trữ A', status: ContentStatus.ARCHIVED },
          { id: 'stage-d', title: 'Chặng 4: Lưu trữ B', status: ContentStatus.ARCHIVED },
        ],
      },
      {
        id: 'stage-c',
        type: AuthorDirectoryContentType.LEARNING_PATH,
        title: 'Chặng 3: Lưu trữ A',
        slug: 'stage-c',
        status: ContentStatus.ARCHIVED,
        updatedAt: '2026-12-22T10:00:00.000Z',
        publishedAt: null,
        authorId: 'ed-1',
        authorName: 'Lê Huy',
        authorRole: UserRole.MODERATOR,
        trackId: 'track-chain',
        trackTitle: 'Mạch chuỗi tiên quyết',
        trackStatus: ContentStatus.PUBLISHED,
        trackCreatedBy: 'ed-1',
        prerequisitePathId: 'stage-arch',
        prerequisitePathTitle: 'Chặng tiền đề đang lưu trữ',
        prerequisitePathStatus: ContentStatus.ARCHIVED,
      },
      {
        id: 'stage-isolated',
        type: AuthorDirectoryContentType.LEARNING_PATH,
        title: 'Chặng độc lập không nối',
        slug: 'stage-isolated',
        status: ContentStatus.PUBLISHED,
        updatedAt: '2026-12-23T10:00:00.000Z',
        publishedAt: null,
        authorId: 'ed-1',
        authorName: 'Lê Huy',
        authorRole: UserRole.MODERATOR,
        trackId: 'track-chain',
        trackTitle: 'Mạch chuỗi tiên quyết',
        trackStatus: ContentStatus.PUBLISHED,
        trackCreatedBy: 'ed-1',
      },
    ];

    mockGetAuthorContents.mockImplementation(({ type }: { type: AuthorDirectoryContentType }) => {
      if (type === AuthorDirectoryContentType.LEARNING_PATH) {
        return Promise.resolve({
          items: chainItems,
          total: chainItems.length,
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
    await screen.findByLabelText('Danh sách tác giả');
    fireEvent.click(screen.getByRole('tab', { name: 'Lộ trình & Mạch' }));

    const rowA = (await screen.findByText('Chặng 1: Khởi nguồn')).closest('li')!;
    const rowB = screen.getByText('Chặng 2: Phát triển').closest('li')!;
    const rowC = screen.getByText('Chặng 3: Lưu trữ A').closest('li')!;
    const rowIsolated = screen.getByText('Chặng độc lập không nối').closest('li')!;

    // Badge tiên quyết 1 chặng và nhiều chặng kèm tooltip
    expect(within(rowA).getByText('Tiên quyết của: Chặng 2: Phát triển')).toBeInTheDocument();
    const multiBadge = within(rowB).getByText('Tiên quyết của 2 chặng');
    expect(multiBadge).toHaveAttribute('title', 'Chặng 3: Lưu trữ A, Chặng 4: Lưu trữ B');

    // Khóa mềm nút Lưu trữ khi còn dependent PUBLISHED
    const archiveBtnA = within(rowA).getByRole('button', { name: /Lưu trữ/i });
    expect(archiveBtnA).toBeDisabled();
    expect(archiveBtnA.getAttribute('title')).toContain('Chặng 2: Phát triển');

    // Nút Lưu trữ vẫn bấm được khi mọi dependent đều đang ARCHIVED
    const archiveBtnB = within(rowB).getByRole('button', { name: /Lưu trữ/i });
    expect(archiveBtnB).not.toBeDisabled();

    // Khóa mềm nút Xuất bản lại khi chặng tiên quyết đang ARCHIVED
    const republishBtnC = within(rowC).getByRole('button', { name: /Xuất bản lại/i });
    expect(republishBtnC).toBeDisabled();
    expect(republishBtnC.getAttribute('title')).toContain('Chặng tiền đề đang lưu trữ');

    // Đường nối dọc giữa chặng A -> B, không có trên chặng độc lập
    expect(rowA.querySelector('[data-connector="outgoing"]')).not.toBeNull();
    expect(rowA.querySelector('[data-connector="incoming"]')).toBeNull();
    expect(rowB.querySelector('[data-connector="incoming"]')).not.toBeNull();
    expect(rowIsolated.querySelector('[data-connector="incoming"]')).toBeNull();
    expect(rowIsolated.querySelector('[data-connector="outgoing"]')).toBeNull();
  });
});
