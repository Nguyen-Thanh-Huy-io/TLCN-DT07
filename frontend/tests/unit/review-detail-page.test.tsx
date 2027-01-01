import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES, buildReviewDetailRoute } from '@/constants/routes';
import { ReviewDetailPageView } from '@/features/review/components/ReviewDetailPageView';
import { BlogApiService, ReviewQueueType, type BlogPostItem } from '@/services/entities/dashboard.service';
import {
  ContentRevisionApiService,
  RevisionKind,
  RevisionStatus,
} from '@/services/entities/content-revision.service';
import { ArticleApiService } from '@/services/entities/article.service';
import { LearningPathApiService } from '@/services/entities/learner.service';
import { TimelineApiService, TimelineMapPinKind } from '@/services/entities/topic.service';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, back: vi.fn() }),
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => ({ id: 'admin-1', role: 'ADMIN' }),
}));

vi.mock('@/services/auth/use-cms-access', () => ({
  CmsAction: { REVIEW: 'REVIEW' },
  CmsResource: { ARTICLE: 'ARTICLE', LESSON: 'LESSON' },
  useCmsAccess: () => ({
    user: { id: 'admin-1', role: 'ADMIN' },
    can: () => true,
  }),
}));

vi.mock('@/components/common/AppToastHost', () => ({
  appToast: {
    success: vi.fn(),
    error: vi.fn(),
    promise: vi.fn((promise: Promise<unknown>) => promise),
  },
}));

vi.mock('@/services/entities/dashboard.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/dashboard.service')>();
  return {
    ...actual,
    BlogApiService: {
      ...actual.BlogApiService,
      getForEdit: vi.fn(),
      review: vi.fn(),
    },
  };
});

vi.mock('@/services/entities/content-revision.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/content-revision.service')>();
  return {
    ...actual,
    ContentRevisionApiService: {
      ...actual.ContentRevisionApiService,
      detail: vi.fn(),
      approve: vi.fn(),
      reject: vi.fn(),
      restore: vi.fn(),
    },
  };
});

vi.mock('@/services/entities/article.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/article.service')>();
  return {
    ...actual,
    ArticleApiService: {
      ...actual.ArticleApiService,
      get: vi.fn(),
      review: vi.fn(),
    },
  };
});

vi.mock('@/services/entities/learner.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/learner.service')>();
  return {
    ...actual,
    LearningPathApiService: {
      ...actual.LearningPathApiService,
      getLearningPathById: vi.fn(),
      reviewLearningPath: vi.fn(),
    },
  };
});

vi.mock('@/services/entities/topic.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/topic.service')>();
  return {
    ...actual,
    TimelineApiService: {
      ...actual.TimelineApiService,
      get: vi.fn(),
      listMapPins: vi.fn(),
      getMapTerritories: vi.fn(),
      review: vi.fn(),
    },
  };
});

const SAMPLE_BLOG: BlogPostItem = {
  id: 'blog-42',
  title: 'Nghệ thuật đắp đê thời Lý',
  slug: 'nghe-thuat-dap-de-thoi-ly',
  excerpt: 'Tổng quan về công tác trị thủy sông Hồng.',
  coverImageUrl: null,
  contentBlocks: [{ id: 'blog-metadata', type: 'meta', kind: 'metadata', tags: ['NhaLy'], references: [] }],
  postType: 'LONG_FORM',
  status: ContentStatus.PENDING_REVIEW,
  isFeatured: false,
  publishedAt: null,
  createdAt: '2026-12-28T05:00:00.000Z',
  updatedAt: '2026-12-29T05:00:00.000Z',
  author: { id: 'user-7', username: 'minh', displayName: 'Nguyễn Minh' },
};

describe('buildReviewDetailRoute & ReviewDetailPageView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('map đúng 6 loại sang /review/[type]/[id] và trả null cho REPORT', () => {
    expect(buildReviewDetailRoute(ReviewQueueType.REVISION, 'r 1')).toBe('/review/revision/r%201');
    expect(buildReviewDetailRoute(ReviewQueueType.ARTICLE, 'a1')).toBe('/review/article/a1');
    expect(buildReviewDetailRoute(ReviewQueueType.LESSON, 'l1')).toBe('/review/lesson/l1');
    expect(buildReviewDetailRoute(ReviewQueueType.TIMELINE, 't1')).toBe('/review/timeline/t1');
    expect(buildReviewDetailRoute(ReviewQueueType.LEARNING_PATH, 'p1')).toBe('/review/learning-path/p1');
    expect(buildReviewDetailRoute(ReviewQueueType.BLOG, 'b1')).toBe('/review/blog/b1');
    expect(buildReviewDetailRoute(ReviewQueueType.REPORT, 'rep1')).toBeNull();
  });

  it('hiện card báo lỗi kèm link quay về /review khi type không hợp lệ', () => {
    render(<ReviewDetailPageView type="unknown-type" id="123" />);
    expect(screen.getByText('Không mở được mục kiểm duyệt')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quay lại Hàng chờ duyệt' })).toHaveAttribute(
      'href',
      APP_ROUTES.REVIEW,
    );
  });

  it('render trang duyệt Blog dùng chung BlogArticlePreviewBody và gọi review rồi quay về /review', async () => {
    vi.mocked(BlogApiService.getForEdit).mockResolvedValue(SAMPLE_BLOG);
    vi.mocked(BlogApiService.review).mockResolvedValue({
      ...SAMPLE_BLOG,
      status: ContentStatus.PUBLISHED,
    });

    render(<ReviewDetailPageView type="blog" id="blog-42" />);

    expect(await screen.findByRole('heading', { name: SAMPLE_BLOG.title })).toBeInTheDocument();
    expect(screen.getByText('Chưa đính kèm tài liệu tham khảo.')).toBeInTheDocument();
    expect(screen.getAllByText(SAMPLE_BLOG.excerpt!)).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Duyệt & Xuất bản' }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận duyệt' }));

    await waitFor(() => {
      expect(BlogApiService.review).toHaveBeenCalledWith('blog-42', {
        status: ContentStatus.PUBLISHED,
        rejectionReason: undefined,
      });
      expect(mockPush).toHaveBeenCalledWith(APP_ROUTES.REVIEW);
    });
  });

  it('render trang duyệt bản sửa (revision) ở presentation="page" không có role dialog', async () => {
    vi.mocked(ContentRevisionApiService.detail).mockResolvedValue({
      revision: {
        id: 'rev-1',
        contentType: 'ARTICLE',
        contentId: 'art-1',
        kind: RevisionKind.PROPOSAL,
        status: RevisionStatus.PENDING,
        version: 2,
        title: 'Trận Bạch Đằng v2',
        authorId: 'user-9',
        author: { id: 'user-9', username: 'editor1', role: 'MODERATOR' },
        payload: { title: 'Trận Bạch Đằng v2' },
        createdAt: '2026-12-28T00:00:00.000Z',
        updatedAt: '2026-12-29T00:00:00.000Z',
        reviewNote: null,
        reviewerId: null,
        reviewedAt: null,
        reviewer: null,
      },
      changes: [{ key: 'title', label: 'Tiêu đề', kind: 'text', before: 'Cũ', after: 'Mới' }],
      labels: { title: 'Tiêu đề' },
      currentPayload: { title: 'Trận Bạch Đằng' },
    });

    render(<ReviewDetailPageView type="revision" id="rev-1" />);

    expect(await screen.findByRole('heading', { name: 'Trận Bạch Đằng v2' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('review-mode-diff')).toBeInTheDocument();
  });

  it('render trang duyệt bài viết (article) ở presentation="page"', async () => {
    vi.mocked(ArticleApiService.get).mockResolvedValue({
      id: 'art-7',
      title: 'Khởi nghĩa Hai Bà Trưng',
      slug: 'khoi-nghia-hai-ba-trung',
      status: ContentStatus.PENDING_REVIEW,
      createdBy: 'editor-2',
      creatorName: 'Lê Lan',
    } as Awaited<ReturnType<typeof ArticleApiService.get>>);

    render(<ReviewDetailPageView type="article" id="art-7" />);

    expect(await screen.findByRole('heading', { name: 'Khởi nghĩa Hai Bà Trưng' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('hiển thị đầy đủ thông tin Việt hóa và bài học trong từng chương cho LEARNING_PATH', async () => {
    vi.mocked(LearningPathApiService.getLearningPathById).mockResolvedValue({
      id: 'lp-9',
      title: 'Chặng Đại Việt thời Lý',
      slug: 'chang-dai-viet-thoi-ly',
      description: 'Tổng quan tiến trình nhà Lý.',
      pathType: 'CHRONOLOGICAL',
      isSequential: true,
      stageOrder: 2,
      status: ContentStatus.PENDING_REVIEW,
      createdBy: 'editor-2',
      track: { id: 'tr-1', title: 'Mạch lịch sử phong kiến' },
      prerequisitePath: { id: 'lp-1', title: 'Chặng Ngô – Đinh – Tiền Lê' },
      stageExamQuiz: { id: 'q-1', title: 'Kiểm tra cuối chặng Lý' },
      stageExamPassScore: 80,
      chapters: [
        {
          id: 'ch-1',
          title: 'Dời đô về Thăng Long',
          chapterLessons: [
            { id: 'cl-1', lesson: { id: 'ls-1', title: 'Chiếu dời đô', status: ContentStatus.PUBLISHED } },
          ],
          chapterQuizzes: [{ id: 'cq-1', quiz: { id: 'qz-2', title: 'Ôn tập chương 1' } }],
        },
      ],
    } as unknown as Awaited<ReturnType<typeof LearningPathApiService.getLearningPathById>>);

    render(<ReviewDetailPageView type="learning-path" id="lp-9" />);

    expect((await screen.findAllByRole('heading', { name: 'Chặng Đại Việt thời Lý' })).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Tiến trình lịch sử')).toBeInTheDocument();
    expect(screen.getByText('Học tuần tự')).toBeInTheDocument();
    expect(screen.getByText('Mạch lịch sử phong kiến')).toBeInTheDocument();
    expect(screen.getByText('Chặng Ngô – Đinh – Tiền Lê')).toBeInTheDocument();
    expect(screen.getByText('Kiểm tra cuối chặng Lý (Đạt 80%)')).toBeInTheDocument();
    expect(screen.getByText('Chặng 2')).toBeInTheDocument();
    expect(screen.getByText('Chương 1: Dời đô về Thăng Long')).toBeInTheDocument();
    expect(screen.getByText('Chiếu dời đô (Xuất bản)')).toBeInTheDocument();
    expect(screen.getByText('Bài kiểm tra: Ôn tập chương 1')).toBeInTheDocument();
  });

  it('render thẻ video cho mốc video và mục Bản đồ & Lãnh thổ đi kèm cho TIMELINE', async () => {
    vi.mocked(TimelineApiService.get).mockResolvedValue({
      id: 'tl-5',
      title: 'Kháng chiến chống Nguyên Mông',
      slug: 'khang-chien-chong-nguyen-mong',
      status: ContentStatus.PENDING_REVIEW,
      authorId: 'editor-2',
      nodes: [
        {
          id: 'n-1',
          year: 1288,
          title: 'Chiến thắng Bạch Đằng',
          description: 'Trận quyết chiến trên sông Bạch Đằng.',
          imageUrl: '/uploads/bach-dang.mp4',
        },
      ],
    } as unknown as Awaited<ReturnType<typeof TimelineApiService.get>>);
    vi.mocked(TimelineApiService.listMapPins).mockResolvedValue([
      {
        id: 'pin-1',
        slug: 'bai-coc',
        title: 'Bãi cọc Bạch Đằng',
        summary: null,
        latitude: 20.93,
        longitude: 106.79,
        pinKind: TimelineMapPinKind.BATTLE,
        topicId: null,
        timelineId: 'tl-5',
        timelineNode: { id: 'n-1', title: 'Chiến thắng Bạch Đằng', dateText: '1288' },
        articleId: null,
        isPublished: true,
        displayOrder: 0,
        metadata: { sourceText: 'Đại Việt sử ký toàn thư' },
      },
    ]);
    vi.mocked(TimelineApiService.getMapTerritories).mockResolvedValue([
      {
        id: 'ter-1',
        name: 'Đại Việt',
        subtitle: 'Thế kỷ XIII',
      } as unknown as Awaited<ReturnType<typeof TimelineApiService.getMapTerritories>>[number],
    ]);

    const { container } = render(<ReviewDetailPageView type="timeline" id="tl-5" />);

    expect((await screen.findAllByRole('heading', { name: 'Kháng chiến chống Nguyên Mông' })).length).toBeGreaterThanOrEqual(1);
    expect(container.querySelector('video')).toBeTruthy();
    expect(screen.getByText('Bản đồ & Lãnh thổ đi kèm')).toBeInTheDocument();
    expect(screen.getByText('Bãi cọc Bạch Đằng')).toBeInTheDocument();
    expect(screen.getByText('Chiến trận')).toBeInTheDocument();
    expect(screen.getByText('Nguồn: Đại Việt sử ký toàn thư')).toBeInTheDocument();
    expect(screen.getByText('Đại Việt')).toBeInTheDocument();
  });
});
