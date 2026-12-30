import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ContentStatus, QuizScope, QuizStatus } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { PUBLIC_QUIZ_LIST_MAX_LIMIT } from '../quiz/quiz.constant';
import {
  ArticleAdjacencyService,
  ArticleAdjacentSource,
} from './article-adjacency.service';
import { PublicContentController } from './public-content.controller';
import { PublicContentService } from './public-content.service';
import { PublicQuizService } from './public-quiz.service';
import { PublicTimelineService } from './public-timeline.service';
import { PUBLIC_CACHE_KEYS } from './public-ttl-cache';

const PUBLISHED = ContentStatus.PUBLISHED;

const summaryRow = (id: string, overrides: object = {}) => ({
  id,
  slug: id,
  title: `Bài ${id}`,
  summary: null,
  coverImageUrl: null,
  dateText: null,
  startYear: 938,
  endYear: null,
  isFeatured: false,
  metadata: null,
  topicId: null,
  categoryId: 'cat-event',
  category: null,
  articleTags: [],
  ...overrides,
});

describe('PublicContentService — dữ liệu trang công khai', () => {
  let service: PublicContentService;
  let publicQuiz: PublicQuizService;
  const prisma = {
    category: { findMany: jest.fn(), findUnique: jest.fn() },
    article: { findMany: jest.fn(), findFirst: jest.fn(), groupBy: jest.fn() },
    blogPost: { findMany: jest.fn(), findFirst: jest.fn() },
    timeline: { findMany: jest.fn(), findFirst: jest.fn() },
    timelineNode: { groupBy: jest.fn() },
    tag: { findMany: jest.fn() },
    lesson: { findMany: jest.fn() },
    topic: { findFirst: jest.fn(), findMany: jest.fn() },
    quiz: { findUnique: jest.fn(), findFirst: jest.fn(), findMany: jest.fn() },
    authUser: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        PublicContentService,
        PublicTimelineService,
        PublicQuizService,
        ArticleAdjacencyService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(PublicContentService);
    publicQuiz = moduleRef.get(PublicQuizService);
  });

  describe('chuyên mục', () => {
    it('đếm số bài đã xuất bản của mỗi chuyên mục', async () => {
      prisma.category.findMany.mockResolvedValue([
        { id: 'c1', name: 'Nhân vật', _count: { articles: 4 } },
      ]);

      await expect(service.getCategories()).resolves.toEqual([
        { id: 'c1', name: 'Nhân vật', articleCount: 4 },
      ]);
    });

    it('trang chuyên mục gồm bài của chính nó và chuyên mục con, chỉ bài đã xuất bản', async () => {
      prisma.category.findUnique.mockResolvedValue({
        id: 'c1',
        children: [{ id: 'c1a' }, { id: 'c1b' }],
      });
      prisma.article.findMany.mockResolvedValue([summaryRow('a1')]);

      const result = await service.getCategoryBySlug('nhan-vat');

      expect(prisma.article.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: PUBLISHED,
            categoryId: { in: ['c1', 'c1a', 'c1b'] },
          },
        }),
      );
      expect(prisma.category.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'nhan-vat', isActive: true },
          include: expect.objectContaining({
            children: expect.objectContaining({ where: { isActive: true } }),
          }),
        }),
      );
      expect(result.articles[0]).toMatchObject({ id: 'a1', dateLabel: '938' });
    });

    it('chuyên mục không tồn tại → 404', async () => {
      prisma.category.findUnique.mockResolvedValue(null);

      await expect(service.getCategoryBySlug('khong-co')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('bài viết', () => {
    it('lọc theo chuyên mục, tag, từ khoá và chỉ lấy bài đã xuất bản', async () => {
      prisma.article.findMany.mockResolvedValue([]);

      await service.getArticles({
        category: 'su-kien',
        tag: 't-1',
        q: 'Bạch Đằng',
        limit: 5,
      });

      expect(prisma.article.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: PUBLISHED,
            category: { slug: 'su-kien' },
            articleTags: {
              some: {
                OR: [
                  { tagId: 't-1' },
                  { tag: { name: { equals: 't-1', mode: 'insensitive' } } },
                ],
              },
            },
            OR: [
              { title: { contains: 'Bạch Đằng', mode: 'insensitive' } },
              { summary: { contains: 'Bạch Đằng', mode: 'insensitive' } },
              { dateText: { contains: 'Bạch Đằng', mode: 'insensitive' } },
              {
                articleTags: {
                  some: {
                    tag: {
                      name: { contains: 'Bạch Đằng', mode: 'insensitive' },
                    },
                  },
                },
              },
            ],
          },
          take: 5,
        }),
      );
    });

    it('bài chưa xuất bản / không tồn tại → 404', async () => {
      prisma.article.findFirst.mockResolvedValue(null);

      await expect(service.getArticleBySlug('ban-nhap')).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.article.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { slug: 'ban-nhap', status: PUBLISHED },
        }),
      );
    });

    it('chi tiết bài: bài liên quan theo tag, bài trước / sau cùng chuyên mục, dòng thời gian chứa bài', async () => {
      prisma.article.findFirst.mockResolvedValue({
        ...summaryRow('a2', {
          articleTags: [{ tag: { id: 't-1', name: 'Nhà Ngô' } }],
        }),
        coverCaption: null,
        contentBlocks: [],
        publishedAt: null,
        updatedAt: null,
        timelineNodeLinks: [
          {
            node: {
              id: 'node-1',
              title: 'Trận Bạch Đằng',
              timelineId: 'tl-1',
              timeline: { slug: 'bac-thuoc', title: 'Bắc thuộc' },
            },
          },
        ],
      });
      prisma.article.findMany
        .mockResolvedValueOnce([summaryRow('lien-quan')])
        .mockResolvedValueOnce([
          { id: 'a1', slug: 'a1', title: 'Trước', startYear: 905 },
          { id: 'a2', slug: 'a2', title: 'Giữa', startYear: 938 },
          { id: 'a3', slug: 'a3', title: 'Sau', startYear: 968 },
        ]);

      const result = await service.getArticleBySlug('a2');

      expect(result.related.map((r) => r.id)).toEqual(['lien-quan']);
      expect(result.previous).toEqual({
        slug: 'a1',
        title: 'Trước',
        dateLabel: '905',
      });
      expect(result.next).toMatchObject({ slug: 'a3' });
      expect(result.adjacentSource).toBe(ArticleAdjacentSource.CATEGORY);
      expect(result.timelines).toEqual([
        { slug: 'bac-thuoc', title: 'Bắc thuộc', nodeTitle: 'Trận Bạch Đằng' },
      ]);
      expect(result.tags).toEqual([{ id: 't-1', name: 'Nhà Ngô' }]);
    });

    it('chi tiết bài trả tác giả an toàn (author) và giữ publishedAt/updatedAt, không lộ createdBy', async () => {
      const publishedAt = new Date('2026-10-01T08:00:00Z');
      const updatedAt = new Date('2026-10-05T09:30:00Z');
      prisma.article.findFirst.mockResolvedValue({
        ...summaryRow('a-author', { categoryId: null }),
        coverCaption: null,
        contentBlocks: [],
        createdBy: 'u-author-1',
        publishedAt,
        updatedAt,
        timelineNodes: [],
        timelineNodeLinks: [],
      });
      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'u-author-1',
          username: 'su_gia_minh',
          role: 'MODERATOR',
          userProfile: {
            firstName: 'Minh',
            lastName: 'Nguyễn Văn',
            avatarUrl: '/uploads/avatar-minh.jpg',
            bio: 'Chuyên nghiên cứu lịch sử trung đại Việt Nam.',
          },
        },
      ]);

      const withAuthor = await service.getArticleBySlug('a-author');
      expect(withAuthor.author).toEqual({
        id: 'u-author-1',
        username: 'su_gia_minh',
        displayName: 'Nguyễn Văn Minh',
        avatarUrl: '/uploads/avatar-minh.jpg',
        bio: 'Chuyên nghiên cứu lịch sử trung đại Việt Nam.',
        role: 'MODERATOR',
      });
      expect(withAuthor.publishedAt).toEqual(publishedAt);
      expect(withAuthor.updatedAt).toEqual(updatedAt);
      expect((withAuthor as Record<string, unknown>).createdBy).toBeUndefined();

      prisma.article.findFirst.mockResolvedValue({
        ...summaryRow('a-legacy', { categoryId: null }),
        coverCaption: null,
        contentBlocks: [],
        createdBy: null,
        publishedAt: null,
        updatedAt,
        timelineNodes: [],
        timelineNodeLinks: [],
      });

      const legacyResult = await service.getArticleBySlug('a-legacy');
      expect(legacyResult.author).toBeNull();
    });

    it('bài không có tag thì không truy vấn bài liên quan', async () => {
      prisma.article.findFirst.mockResolvedValue({
        ...summaryRow('a1', { categoryId: null }),
        timelineNodes: [],
        timelineNodeLinks: [],
      });

      const result = await service.getArticleBySlug('a1');

      expect(prisma.article.findMany).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        related: [],
        previous: null,
        next: null,
      });
    });
  });

  describe('dòng thời gian', () => {
    it('mốc trỏ tới bài chưa xuất bản vẫn hiện nhưng không có link bài', async () => {
      prisma.timeline.findFirst.mockResolvedValue({
        id: 'tl-1',
        slug: 'nha-tran',
        nodes: [
          {
            id: 'n1',
            year: 1288,
            month: 4,
            day: 9,
            articles: [
              {
                article: {
                  slug: 'bach-dang-1288',
                  title: 'Bạch Đằng 1288',
                  status: PUBLISHED,
                },
              },
            ],
          },
          {
            id: 'n2',
            year: -179,
            articles: [
              {
                article: {
                  slug: 'nhap',
                  title: 'Bản nháp',
                  status: ContentStatus.DRAFT,
                },
              },
            ],
          },
        ],
      });

      const { nodes } = await service.getTimelineBySlug('nha-tran');

      expect(nodes[0]).toMatchObject({
        dateLabel: '9/4/1288',
        article: { slug: 'bach-dang-1288' },
      });
      expect(nodes[1]).toMatchObject({ dateLabel: '179 TCN', article: null });
    });

    it('dòng thời gian chưa xuất bản → 404', async () => {
      prisma.timeline.findFirst.mockResolvedValue(null);

      await expect(service.getTimelineBySlug('nhap')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('trả danh sách dòng thời gian đã xuất bản kèm topic.eyebrow và displayOrder chuẩn CMS', async () => {
      prisma.timeline.findMany.mockResolvedValue([
        {
          id: 'tl-1',
          slug: 'lich-su-viet-nam',
          title: 'Lịch sử Việt Nam',
          displayOrder: 1,
          topicId: 'tp-vn',
          topic: {
            id: 'tp-vn',
            name: 'Lịch sử Việt Nam',
            slug: 'lich-su-viet-nam',
            eyebrow: 'Bộ Thông sử 15 Tập',
            displayOrder: 1,
            parentId: null,
          },
          nodes: [],
        },
      ]);

      const timelines = await service.getTimelines();

      expect(timelines[0]).toMatchObject({
        slug: 'lich-su-viet-nam',
        displayOrder: 1,
        topic: { eyebrow: 'Bộ Thông sử 15 Tập' },
      });
    });

    it('1 Topic có 2+ Timeline: getTimelineBySlug trả siblingTimelines sắp xếp tất định theo displayOrder asc, createdAt asc và không làm mất timeline thứ 2', async () => {
      prisma.timeline.findFirst.mockResolvedValue({
        id: 'tl-1',
        slug: 'nha-tran-chinh-tri',
        title: 'Nhà Trần — Chính trị & Xã hội',
        displayOrder: 1,
        topicId: 'tp-tran',
        topic: {
          id: 'tp-tran',
          name: 'Nhà Trần',
          slug: 'nha-tran',
          eyebrow: null,
          displayOrder: 2,
          parentId: null,
        },
        nodes: [],
      });
      prisma.timeline.findMany.mockResolvedValue([
        {
          id: 'tl-2',
          slug: 'nha-tran-khang-chien',
          title: 'Nhà Trần — Ba lần kháng chiến chống Nguyên Mông',
          displayOrder: 2,
        },
        {
          id: 'tl-3',
          slug: 'nha-tran-van-hoa',
          title: 'Nhà Trần — Văn hoá & Phật giáo Trúc Lâm',
          displayOrder: 2,
        },
      ]);

      const result = await service.getTimelineBySlug('nha-tran-chinh-tri');

      expect(prisma.timeline.findMany).toHaveBeenCalledWith({
        where: {
          topicId: 'tp-tran',
          status: PUBLISHED,
          id: { not: 'tl-1' },
        },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          slug: true,
          title: true,
          displayOrder: true,
        },
      });
      expect(result.siblingTimelines).toEqual([
        {
          id: 'tl-2',
          slug: 'nha-tran-khang-chien',
          title: 'Nhà Trần — Ba lần kháng chiến chống Nguyên Mông',
          displayOrder: 2,
        },
        {
          id: 'tl-3',
          slug: 'nha-tran-van-hoa',
          title: 'Nhà Trần — Văn hoá & Phật giáo Trúc Lâm',
          displayOrder: 2,
        },
      ]);
    });

    it('1 Topic có 2+ Timeline: getTimelines giữ đủ cả 2 timeline và dùng orderBy tất định displayOrder asc, createdAt asc', async () => {
      prisma.timeline.findMany.mockResolvedValue([
        {
          id: 'tl-1',
          slug: 'nha-tran-1',
          title: 'Nhà Trần phần 1',
          displayOrder: 1,
          topicId: 'tp-tran',
          topic: {
            id: 'tp-tran',
            name: 'Nhà Trần',
            slug: 'nha-tran',
            eyebrow: null,
            displayOrder: 1,
            parentId: null,
          },
          nodes: [],
        },
        {
          id: 'tl-2',
          slug: 'nha-tran-2',
          title: 'Nhà Trần phần 2',
          displayOrder: 2,
          topicId: 'tp-tran',
          topic: {
            id: 'tp-tran',
            name: 'Nhà Trần',
            slug: 'nha-tran',
            eyebrow: null,
            displayOrder: 1,
            parentId: null,
          },
          nodes: [],
        },
      ]);

      const timelines = await service.getTimelines();

      expect(prisma.timeline.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: PUBLISHED,
            OR: [{ topicId: null }, { topic: { status: PUBLISHED } }],
          },
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        }),
      );
      expect(timelines.map((t) => t.slug)).toEqual([
        'nha-tran-1',
        'nha-tran-2',
      ]);
    });

    it('getTimelines bỏ metadata khỏi select bài viết còn getTimelineBySlug vẫn giữ metadata', async () => {
      prisma.timeline.findMany.mockResolvedValue([]);
      await service.getTimelines();

      const listCall = prisma.timeline.findMany.mock.calls[0]?.[0];
      expect(
        listCall.include.nodes.include.articles.include.article.select,
      ).not.toHaveProperty('metadata');

      prisma.timeline.findFirst.mockResolvedValue({
        id: 'tl-1',
        slug: 'nha-tran',
        nodes: [],
      });
      await service.getTimelineBySlug('nha-tran');

      const detailCall = prisma.timeline.findFirst.mock.calls[0]?.[0];
      expect(
        detailCall.include.nodes.include.articles.include.article.select,
      ).toHaveProperty('metadata', true);
    });

    it('summary=true trả dữ liệu nhẹ không kéo nodes/articles, kèm nodeCount, mapPinCount, mapTerritoryCount, minYear, maxYear và nodes: []', async () => {
      prisma.timeline.findMany.mockResolvedValue([
        {
          id: 'tl-1',
          slug: 'dien-bien-phu-1954',
          title: 'Chiến dịch Điện Biên Phủ',
          description: 'Mô tả ngắn',
          coverImageUrl: '/covers/dbp.jpg',
          displayOrder: 1,
          topicId: 'tp-kcp',
          topic: {
            id: 'tp-kcp',
            name: 'Kháng chiến chống Pháp',
            slug: 'khang-chien-chong-phap',
            eyebrow: null,
            displayOrder: 2,
            parentId: 'tp-vn',
          },
          _count: { nodes: 8, mapPins: 6 },
        },
        {
          id: 'tl-2',
          slug: 'khong-co-pin',
          title: 'Timeline chưa có bản đồ',
          description: null,
          coverImageUrl: null,
          displayOrder: 2,
          topicId: null,
          topic: null,
          _count: { nodes: 0, mapPins: 0 },
        },
      ]);
      prisma.timelineNode.groupBy.mockResolvedValue([
        {
          timelineId: 'tl-1',
          _min: { year: 1953 },
          _max: { year: 1954 },
        },
      ]);
      prisma.$queryRaw.mockResolvedValue([{ id: 'tl-1', territory_count: 3 }]);

      const result = await service.getTimelines({ summary: true });

      const queryArg = prisma.timeline.findMany.mock.calls[0]?.[0];
      expect(queryArg).toEqual({
        where: {
          status: PUBLISHED,
          OR: [{ topicId: null }, { topic: { status: PUBLISHED } }],
        },
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          coverImageUrl: true,
          displayOrder: true,
          topicId: true,
          topic: {
            select: {
              id: true,
              name: true,
              slug: true,
              eyebrow: true,
              displayOrder: true,
              parentId: true,
            },
          },
          _count: {
            select: {
              nodes: true,
              mapPins: { where: { isPublished: true } },
            },
          },
        },
      });
      expect(prisma.timelineNode.groupBy).toHaveBeenCalledWith({
        by: ['timelineId'],
        where: { timeline: { status: PUBLISHED } },
        _min: { year: true },
        _max: { year: true },
      });
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(result).toEqual([
        {
          id: 'tl-1',
          slug: 'dien-bien-phu-1954',
          title: 'Chiến dịch Điện Biên Phủ',
          description: 'Mô tả ngắn',
          coverImageUrl: '/covers/dbp.jpg',
          displayOrder: 1,
          topicId: 'tp-kcp',
          topic: {
            id: 'tp-kcp',
            name: 'Kháng chiến chống Pháp',
            slug: 'khang-chien-chong-phap',
            eyebrow: null,
            displayOrder: 2,
            parentId: 'tp-vn',
          },
          nodeCount: 8,
          mapPinCount: 6,
          mapTerritoryCount: 3,
          minYear: 1953,
          maxYear: 1954,
          nodes: [],
        },
        {
          id: 'tl-2',
          slug: 'khong-co-pin',
          title: 'Timeline chưa có bản đồ',
          description: null,
          coverImageUrl: null,
          displayOrder: 2,
          topicId: null,
          topic: null,
          nodeCount: 0,
          mapPinCount: 0,
          mapTerritoryCount: 0,
          minYear: null,
          maxYear: null,
          nodes: [],
        },
      ]);
    });

    it('rootTopicId lọc đúng các timeline thuộc nhánh con và scope enrichment theo nhánh đó', async () => {
      prisma.topic.findMany.mockResolvedValue([
        { id: 'tp-vn', parentId: null },
        { id: 'tp-tran', parentId: 'tp-vn' },
        { id: 'tp-tran-sub', parentId: 'tp-tran' },
        { id: 'tp-world', parentId: null },
      ]);
      prisma.timeline.findMany.mockResolvedValue([
        {
          id: 'tl-tran',
          slug: 'nha-tran',
          title: 'Nhà Trần',
          displayOrder: 1,
          topicId: 'tp-tran',
          topic: {
            id: 'tp-tran',
            name: 'Nhà Trần',
            slug: 'nha-tran',
            eyebrow: null,
            displayOrder: 1,
            parentId: 'tp-vn',
          },
          nodes: [],
        },
      ]);
      prisma.article.groupBy.mockResolvedValue([
        { topicId: 'tp-tran-sub', _count: { id: 4 } },
      ]);
      prisma.article.findMany.mockResolvedValue([]);

      const result = await service.getTimelines({ rootTopicId: 'tp-vn' });

      expect(prisma.topic.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.timeline.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: PUBLISHED,
            OR: [{ topicId: null }, { topic: { status: PUBLISHED } }],
            topicId: { in: ['tp-vn', 'tp-tran', 'tp-tran-sub'] },
          },
        }),
      );
      expect(prisma.article.groupBy).toHaveBeenCalledWith({
        by: ['topicId'],
        where: {
          status: PUBLISHED,
          topicId: { in: ['tp-vn', 'tp-tran', 'tp-tran-sub'] },
        },
        _count: { id: true },
      });
      expect(result[0]).toMatchObject({
        slug: 'nha-tran',
        totalTopicArticles: 4,
      });
    });

    it('nodeLimit truyền take vào Prisma nodes include, gắn totalNodeCount, ẩn _count và tách cache key độc lập', async () => {
      prisma.topic.findMany.mockResolvedValue([
        { id: 'tp-vn', parentId: null },
        { id: 'tp-tran', parentId: 'tp-vn' },
      ]);
      prisma.timeline.findMany.mockResolvedValue([
        {
          id: 'tl-tran',
          slug: 'nha-tran',
          title: 'Nhà Trần',
          displayOrder: 1,
          topicId: 'tp-tran',
          topic: {
            id: 'tp-tran',
            name: 'Nhà Trần',
            slug: 'nha-tran',
            eyebrow: null,
            displayOrder: 1,
            parentId: 'tp-vn',
          },
          _count: { nodes: 24 },
          nodes: [],
        },
      ]);
      prisma.article.groupBy.mockResolvedValue([]);
      prisma.article.findMany.mockResolvedValue([]);

      const result = await service.getTimelines({
        rootTopicId: 'tp-vn',
        nodeLimit: 5,
      });

      const listCall = prisma.timeline.findMany.mock.calls[0]?.[0];
      expect(listCall.include.nodes.take).toBe(5);
      expect(listCall.include._count).toEqual({ select: { nodes: true } });
      expect(prisma.article.findMany).not.toHaveBeenCalled();
      expect(result[0]).toMatchObject({
        slug: 'nha-tran',
        totalNodeCount: 24,
      });
      expect(result[0]).not.toHaveProperty('_count');

      // Kiểm tra tách cache key giữa bản partial (limit=5) và bản full
      expect(PUBLIC_CACHE_KEYS.timelinesByRootTopic('tp-vn', 5)).toBe(
        'public:timelines:root:tp-vn:limit:5',
      );
      expect(PUBLIC_CACHE_KEYS.timelinesByRootTopic('tp-vn')).toBe(
        'public:timelines:root:tp-vn',
      );
      expect(PUBLIC_CACHE_KEYS.timelinesAll(5)).toBe(
        'public:timelines:all:limit:5',
      );
      expect(PUBLIC_CACHE_KEYS.timelinesAll()).toBe('public:timelines:all');
    });

    it('controller chuyển đổi đúng query summary=1/true, rootTopicId và nodeLimit sang service', async () => {
      const mockService = { getTimelines: jest.fn() };
      const controller = new PublicContentController(
        mockService as unknown as PublicContentService,
        {} as never,
        {} as never,
        {} as never,
        {} as never,
      );

      await controller.getTimelines();
      await controller.getTimelines('1');
      await controller.getTimelines('true');
      await controller.getTimelines('0', ' tp-vn ');
      await controller.getTimelines('0', 'tp-vn', '5');
      await controller.getTimelines('0', undefined, 'invalid');

      expect(mockService.getTimelines).toHaveBeenNthCalledWith(1);
      expect(mockService.getTimelines).toHaveBeenNthCalledWith(2, {
        summary: true,
      });
      expect(mockService.getTimelines).toHaveBeenNthCalledWith(3, {
        summary: true,
      });
      expect(mockService.getTimelines).toHaveBeenNthCalledWith(4, {
        rootTopicId: 'tp-vn',
      });
      expect(mockService.getTimelines).toHaveBeenNthCalledWith(5, {
        rootTopicId: 'tp-vn',
        nodeLimit: 5,
      });
      expect(mockService.getTimelines).toHaveBeenNthCalledWith(6);
    });
  });

  it('tag chỉ hiện khi có bài đã xuất bản', async () => {
    prisma.tag.findMany.mockResolvedValue([
      { id: 't-1', name: 'Nhà Trần', _count: { articleTags: 2 } },
      { id: 't-2', name: 'Trống', _count: { articleTags: 0 } },
    ]);

    await expect(service.getTags()).resolves.toEqual([
      { id: 't-1', name: 'Nhà Trần', articleCount: 2 },
    ]);
  });

  it('blog công khai chỉ tìm bài đã xuất bản', async () => {
    prisma.blogPost.findFirst.mockResolvedValue(null);

    await expect(service.getBlogPostBySlug('nhap')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.blogPost.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: 'nhap', status: PUBLISHED } }),
    );
  });

  it('thư viện bài học: chỉ bài đã xuất bản, ước lượng phút đọc tối thiểu 1, không kèm đề thi', async () => {
    prisma.lesson.findMany.mockResolvedValue([
      {
        id: 'l-1',
        title: 'Ngô Quyền',
        slug: 'ngo-quyen',
        content: [],
        topic: null,
        lessonTags: [],
      },
    ]);

    const [lesson] = await service.getLibraryLessons();

    expect(prisma.lesson.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: ContentStatus.PUBLISHED } }),
    );
    expect(lesson.estimatedReadMinutes).toBe(1);
    expect(lesson).not.toHaveProperty('quiz');
  });

  it('chủ đề chưa xuất bản → 404; chủ đề có chủ đề con đã xuất bản', async () => {
    prisma.topic.findFirst.mockResolvedValueOnce(null);
    await expect(service.getTopicBySlug('nhap')).rejects.toThrow(
      NotFoundException,
    );

    prisma.topic.findFirst.mockResolvedValueOnce({
      id: 'tp-1',
      slug: 'trung-dai',
      name: 'Trung đại',
      children: [{ id: 'tp-2', slug: 'nha-tran', name: 'Nhà Trần' }],
    });
    const topic = await service.getTopicBySlug('trung-dai');
    expect(topic.children.map((c) => c.slug)).toEqual(['nha-tran']);
  });

  describe('đề luyện tập công khai', () => {
    it('chỉ đề PRACTICE có câu hỏi và thuộc chủ đề đã xuất bản; lọc theo chủ đề; câu dựng từ ngân hàng', async () => {
      prisma.quiz.findMany.mockResolvedValue([
        {
          id: 'qz-1',
          title: null,
          description: null,
          scope: QuizScope.PRACTICE,
          timeLimitMinutes: null,
          passingScorePercent: null,
          topics: [{ id: 't-1', name: 'Nhà Trần', slug: 'nha-tran' }],
          quizQuestions: [
            {
              points: 10,
              question: {
                id: 'c-1',
                type: 'TRUE_FALSE',
                prompt: 'Nhà Trần lập năm 1226',
                explanation: null,
                data: { correctAnswer: true },
              },
            },
          ],
        },
      ]);

      const [quiz] = await service.listPracticeQuizzes({ topicId: 't-1' });

      expect(prisma.quiz.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            scope: QuizScope.PRACTICE,
            status: QuizStatus.ACTIVE,
            topics: { some: { id: 't-1', status: PUBLISHED } },
            quizQuestions: { some: {} },
          },
          take: PUBLIC_QUIZ_LIST_MAX_LIMIT,
          select: expect.objectContaining({
            topics: expect.objectContaining({
              select: expect.objectContaining({
                timelines: {
                  where: { status: PUBLISHED },
                  orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
                  take: 1,
                  select: { slug: true },
                },
              }),
            }),
          }),
        }),
      );
      expect(quiz).toMatchObject({
        title: 'Đề luyện tập: Nhà Trần',
        scope: QuizScope.PRACTICE,
        questions: [{ id: 'c-1', points: 10 }],
        passingScorePercent: expect.any(Number),
        timeLimitMinutes: expect.any(Number),
      });
      expect(quiz).not.toHaveProperty('quizQuestions');
      // Đáp án chỉ có ở kết quả nộp bài — danh sách đề công khai không được lộ.
      expect(quiz.questions[0]).not.toHaveProperty('correctAnswer');
    });

    it('getPublicQuizById trả đề CURRICULUM gắn vào chặng/chương đã xuất bản và ẩn đáp án', async () => {
      prisma.quiz.findFirst.mockResolvedValue({
        id: 'qz-stage',
        title: 'Thi vượt cấp Chặng 1',
        description: null,
        scope: QuizScope.CURRICULUM,
        timeLimitMinutes: 20,
        passingScorePercent: 75,
        topics: [],
        quizQuestions: [
          {
            points: 10,
            question: {
              id: 'c-2',
              type: 'TRUE_FALSE',
              prompt: 'Chiến thắng Bạch Đằng diễn ra năm 938',
              explanation: 'Năm 938',
              data: { correctAnswer: true },
            },
          },
        ],
      });

      const quiz = await service.getPublicQuizById('qz-stage');
      expect(quiz).toMatchObject({
        id: 'qz-stage',
        scope: QuizScope.CURRICULUM,
        passingScorePercent: 75,
      });
      expect(quiz.questions[0]).not.toHaveProperty('correctAnswer');
      expect(quiz.questions[0]).not.toHaveProperty('explanation');

      prisma.quiz.findFirst.mockResolvedValue(null);
      await expect(service.getPublicQuizById('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('cache TTL dữ liệu công khai', () => {
    const originalEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = originalEnv;
    });

    it('bypass cache mặc định khi NODE_ENV === test cho categories, topics, articles', async () => {
      prisma.category.findMany.mockResolvedValue([
        { id: 'c1', name: 'Nhân vật', _count: { articles: 1 } },
      ]);
      prisma.article.findMany.mockResolvedValue([summaryRow('a1')]);
      const getTopicsSpy = jest
        .spyOn(publicQuiz, 'getTopics')
        .mockResolvedValue([]);

      await service.getCategories();
      await service.getCategories();
      await service.getTopics();
      await service.getTopics();
      await service.getArticles({ category: 'su-kien' });
      await service.getArticles({ category: 'su-kien' });

      expect(prisma.category.findMany).toHaveBeenCalledTimes(2);
      expect(getTopicsSpy).toHaveBeenCalledTimes(2);
      expect(prisma.article.findMany).toHaveBeenCalledTimes(2);
    });

    it('cache hit cho categories, topics và articles (chuẩn hóa thứ tự topicIds/ids) ngoài môi trường test', async () => {
      process.env.NODE_ENV = 'production';
      prisma.category.findMany.mockResolvedValue([
        { id: 'c1', name: 'Nhân vật', _count: { articles: 2 } },
      ]);
      prisma.article.findMany.mockResolvedValue([summaryRow('a1')]);
      const getTopicsSpy = jest
        .spyOn(publicQuiz, 'getTopics')
        .mockResolvedValue([
          { id: 'tp-1', slug: 'nha-tran', name: 'Nhà Trần' } as never,
        ]);

      await expect(service.getCategories()).resolves.toEqual([
        { id: 'c1', name: 'Nhân vật', articleCount: 2 },
      ]);
      await expect(service.getCategories()).resolves.toEqual([
        { id: 'c1', name: 'Nhân vật', articleCount: 2 },
      ]);
      expect(prisma.category.findMany).toHaveBeenCalledTimes(1);

      await service.getTopics();
      await service.getTopics();
      expect(getTopicsSpy).toHaveBeenCalledTimes(1);

      await service.getArticles({
        category: 'su-kien',
        topicIds: ['tp-2', 'tp-1'],
        ids: ['a2', 'a1'],
      });
      await service.getArticles({
        category: 'su-kien',
        topicIds: ['tp-1', 'tp-2'],
        ids: ['a1', 'a2'],
      });
      expect(prisma.article.findMany).toHaveBeenCalledTimes(1);
    });

    it('cache hit riêng biệt cho timelines summary và timelines theo rootTopicId ngoài môi trường test', async () => {
      process.env.NODE_ENV = 'production';
      prisma.timeline.findMany.mockResolvedValue([]);
      prisma.timelineNode.groupBy.mockResolvedValue([]);
      prisma.$queryRaw.mockResolvedValue([]);
      prisma.topic.findMany.mockResolvedValue([
        { id: 'tp-vn', parentId: null },
      ]);

      await service.getTimelines({ summary: true });
      await service.getTimelines({ summary: true });
      expect(prisma.timeline.findMany).toHaveBeenCalledTimes(1);

      await service.getTimelines({ rootTopicId: 'tp-vn' });
      await service.getTimelines({ rootTopicId: 'tp-vn' });
      expect(prisma.timeline.findMany).toHaveBeenCalledTimes(2);
    });

    it('không backfill previewArticles khi nodeLimit đã cắt đủ mốc hoặc timeline thực tế >= 15 mốc', async () => {
      prisma.timeline.findMany.mockResolvedValue([
        {
          id: 'tl-big',
          slug: 'lich-su-lon',
          title: 'Lịch sử lớn',
          description: null,
          coverImageUrl: null,
          displayOrder: 1,
          topicId: 'tp-big',
          topic: null,
          _count: { nodes: 20 },
          nodes: [
            {
              id: 'n1',
              title: 'Mốc 1',
              year: 938,
              month: null,
              day: null,
              endYear: null,
              dateText: null,
              description: null,
              displayOrder: 1,
              articles: [],
            },
            {
              id: 'n2',
              title: 'Mốc 2',
              year: 1010,
              month: null,
              day: null,
              endYear: null,
              dateText: null,
              description: null,
              displayOrder: 2,
              articles: [],
            },
            {
              id: 'n3',
              title: 'Mốc 3',
              year: 1288,
              month: null,
              day: null,
              endYear: null,
              dateText: null,
              description: null,
              displayOrder: 3,
              articles: [],
            },
          ],
        },
      ]);
      prisma.article.groupBy.mockResolvedValue([
        { topicId: 'tp-big', _count: { id: 25 } },
      ]);
      prisma.topic.findMany.mockResolvedValue([
        { id: 'tp-big', parentId: null },
      ]);
      prisma.article.findMany.mockResolvedValue([
        summaryRow('extra-1', { topicId: 'tp-big', status: PUBLISHED }),
      ]);

      const result = await service.getTimelines({ nodeLimit: 3 });

      expect(result[0].nodes).toHaveLength(3);
      expect(result[0]).toMatchObject({
        previewArticles: [],
        totalTopicArticles: 25,
      });
    });
  });
});
