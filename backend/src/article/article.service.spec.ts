import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContentStatus, UserRole } from '@prisma/client';
import { PUBLIC_LANDING_CACHE_KEY } from '../common/constants/cache-keys.constant';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewedContentKind,
} from '../common/constants/content-review-events.constant';
import { AUTHOR_FOLLOW_EVENTS } from '../common/constants/follow-events.constant';
import { PublicTtlCache } from '../public-content/public-ttl-cache';
import { PrismaService } from '../common/services/prisma.service';
import { SlugService } from '../common/services/slug.service';
import { RedisService } from '../common/services/redis.service';
import { TAG_CONFIG } from '../tag/tag.constant';
import { ArticleService } from './article.service';

const EDITOR = 'editor-1';
const REVIEWER = 'reviewer-1';

const storedArticle = (overrides: object = {}) => ({
  id: 'art-1',
  slug: 'tran-hung-dao',
  status: ContentStatus.DRAFT,
  createdBy: EDITOR,
  categoryId: 'cat-1',
  startYear: null,
  endYear: null,
  category: { name: 'Nhân vật', slug: 'nhan-vat' },
  articleTags: [],
  ...overrides,
});

describe('ArticleService', () => {
  let service: ArticleService;
  const tx = {
    article: { update: jest.fn() },
    articleTag: { deleteMany: jest.fn(), createMany: jest.fn() },
  };
  const prisma = {
    article: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'art-1' }),
      update: jest.fn().mockResolvedValue({ id: 'art-1' }),
      count: jest.fn().mockResolvedValue(0),
      delete: jest.fn(),
    },
    category: { count: jest.fn().mockResolvedValue(1) },
    topic: { findMany: jest.fn().mockResolvedValue([]) },
    tag: { count: jest.fn() },
    $transaction: jest.fn((fn: (client: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };

  const redis = { deleteByPattern: jest.fn(), del: jest.fn() };
  const eventEmitter = { emit: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.article.findUnique.mockImplementation(
      ({ where }: { where: { id?: string; slug?: string } }) =>
        where.slug ? null : storedArticle(),
    );
    const moduleRef = await Test.createTestingModule({
      providers: [
        ArticleService,
        SlugService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisService, useValue: redis },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();
    service = moduleRef.get(ArticleService);
  });

  describe('review — quy trình duyệt 2 người', () => {
    const pending = (overrides: object = {}) =>
      prisma.article.findUnique.mockResolvedValueOnce(
        storedArticle({ status: ContentStatus.PENDING_REVIEW, ...overrides }),
      );

    it('chỉ duyệt được bài đang chờ duyệt', async () => {
      prisma.article.findUnique.mockResolvedValueOnce(storedArticle());

      await expect(
        service.review('art-1', { status: ContentStatus.PUBLISHED }, REVIEWER),
      ).rejects.toThrow(ForbiddenException);
    });

    it('người tạo không tự duyệt bài của mình', async () => {
      pending();

      await expect(
        service.review('art-1', { status: ContentStatus.PUBLISHED }, EDITOR),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.article.update).not.toHaveBeenCalled();
    });

    it('chuyên mục tên "Blog / Bài viết" cũng không được tự duyệt', async () => {
      pending({ category: { name: 'Bài viết blog', slug: 'blog' } });

      await expect(
        service.review('art-1', { status: ContentStatus.PUBLISHED }, EDITOR),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.article.update).not.toHaveBeenCalled();
    });

    it('từ chối bắt buộc có lý do', async () => {
      pending();

      await expect(
        service.review(
          'art-1',
          { status: ContentStatus.REJECTED, rejectionReason: '  ' },
          REVIEWER,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('xuất bản ghi người duyệt và thời điểm xuất bản', async () => {
      pending();

      await service.review(
        'art-1',
        { status: ContentStatus.PUBLISHED },
        REVIEWER,
      );

      expect(prisma.article.update).toHaveBeenCalledWith({
        where: { id: 'art-1' },
        data: expect.objectContaining({
          status: ContentStatus.PUBLISHED,
          approvedBy: REVIEWER,
          publishedAt: expect.any(Date),
          rejectionReason: null,
        }),
      });
    });

    it('từ chối lưu lý do và không có thời điểm xuất bản', async () => {
      pending();

      await service.review(
        'art-1',
        { status: ContentStatus.REJECTED, rejectionReason: ' Thiếu nguồn ' },
        REVIEWER,
      );

      expect(prisma.article.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            rejectionReason: 'Thiếu nguồn',
            publishedAt: null,
          }),
        }),
      );
    });
  });

  describe('create', () => {
    it('lưu người tạo (cần cho duyệt 2 người) và sinh slug', async () => {
      await service.create(
        { title: 'Trần Hưng Đạo', categoryId: 'cat-1' },
        EDITOR,
      );

      expect(prisma.article.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          createdBy: EDITOR,
          slug: 'tran-hung-dao',
          publishedAt: null,
        }),
      });
    });

    it('tag gửi trùng chỉ gắn 1 lần', async () => {
      prisma.tag.count.mockResolvedValueOnce(1);

      await service.create({ title: 'X', tagIds: ['t-1', 't-1'] }, EDITOR);

      expect(prisma.article.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          articleTags: { create: [{ tagId: 't-1' }] },
        }),
      });
      expect(redis.deleteByPattern).toHaveBeenCalledWith(
        TAG_CONFIG.TAG_CACHE_PATTERN,
      );
    });

    it('chuyên mục không tồn tại → 400', async () => {
      prisma.category.count.mockResolvedValueOnce(0);

      await expect(
        service.create({ title: 'X', categoryId: 'khong-co' }, EDITOR),
      ).rejects.toThrow(BadRequestException);
    });

    it('có tag không tồn tại → 400', async () => {
      prisma.tag.count.mockResolvedValueOnce(1);

      await expect(
        service.create({ title: 'X', tagIds: ['t-1', 't-khong-co'] }, EDITOR),
      ).rejects.toThrow(BadRequestException);
    });

    it('slug tự đặt bị trùng → 409', async () => {
      prisma.article.findUnique.mockResolvedValueOnce({ id: 'khac' });

      await expect(
        service.create({ title: 'X', slug: 'da-co' }, EDITOR),
      ).rejects.toThrow(ConflictException);
    });

    it('năm kết thúc trước năm bắt đầu → 400', async () => {
      await expect(
        service.create({ title: 'X', startYear: 1288, endYear: 1200 }, EDITOR),
      ).rejects.toThrow(BadRequestException);
    });

    it('tạo bài ở trạng thái PENDING_REVIEW phát sự kiện SUBMITTED', async () => {
      prisma.article.create.mockResolvedValueOnce({
        id: 'art-pending',
        title: 'Bài mới chờ duyệt',
        status: ContentStatus.PENDING_REVIEW,
        createdBy: EDITOR,
      });

      await service.create(
        {
          title: 'Bài mới chờ duyệt',
          categoryId: 'cat-1',
          status: ContentStatus.PENDING_REVIEW,
        },
        EDITOR,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.SUBMITTED,
        {
          kind: ReviewedContentKind.ARTICLE,
          contentId: 'art-pending',
          title: 'Bài mới chờ duyệt',
          authorId: EDITOR,
          linkUrl: '/review?tab=ARTICLE',
        },
      );
    });
  });

  describe('update — tag', () => {
    it('thay toàn bộ tag trong 1 transaction', async () => {
      prisma.tag.count.mockResolvedValueOnce(1);

      await service.update('art-1', {
        tagIds: ['t-1', 't-1'],
      });

      expect(tx.articleTag.deleteMany).toHaveBeenCalledWith({
        where: { articleId: 'art-1' },
      });
      expect(tx.articleTag.createMany).toHaveBeenCalledWith({
        data: [{ articleId: 'art-1', tagId: 't-1' }],
      });
      expect(redis.deleteByPattern).toHaveBeenCalledWith(
        TAG_CONFIG.TAG_CACHE_PATTERN,
      );
    });

    it('không gửi tag thì giữ nguyên', async () => {
      await service.update('art-1', { summary: 'Tóm tắt mới' });

      expect(tx.articleTag.deleteMany).not.toHaveBeenCalled();
      expect(redis.deleteByPattern).not.toHaveBeenCalled();
    });

    it('bài không tồn tại → 404', async () => {
      prisma.article.findUnique.mockResolvedValueOnce(null);

      await expect(service.update('khong-co', {})).rejects.toThrow(
        NotFoundException,
      );
    });

    it('chuyển DRAFT -> PENDING_REVIEW phát sự kiện SUBMITTED', async () => {
      tx.article.update.mockResolvedValueOnce({
        id: 'art-1',
        title: 'Trần Hưng Đạo',
        status: ContentStatus.PENDING_REVIEW,
        createdBy: EDITOR,
      });

      await service.update('art-1', { status: ContentStatus.PENDING_REVIEW });

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.SUBMITTED,
        {
          kind: ReviewedContentKind.ARTICLE,
          contentId: 'art-1',
          title: 'Trần Hưng Đạo',
          authorId: EDITOR,
          linkUrl: '/review?tab=ARTICLE',
        },
      );
    });

    it('xuất bản trực tiếp (update -> PUBLISHED) đặt publishedAt và xóa rejectionReason', async () => {
      prisma.article.findUnique.mockResolvedValueOnce(
        storedArticle({
          status: ContentStatus.REJECTED,
          rejectionReason: 'Thiếu ảnh',
        }),
      );
      tx.article.update.mockResolvedValueOnce({
        id: 'art-1',
        title: 'Trần Hưng Đạo',
        slug: 'tran-hung-dao',
        status: ContentStatus.PUBLISHED,
        createdBy: EDITOR,
      });

      await service.update('art-1', { status: ContentStatus.PUBLISHED });

      expect(tx.article.update).toHaveBeenCalledWith({
        where: { id: 'art-1' },
        data: expect.objectContaining({
          status: ContentStatus.PUBLISHED,
          publishedAt: expect.any(Date),
          rejectionReason: null,
        }),
      });
    });

    it('PUBLISHED -> ARCHIVED tách archiveReason khỏi Prisma data và phát sự kiện ARCHIVE_CHANGED', async () => {
      prisma.article.findUnique.mockResolvedValueOnce(
        storedArticle({
          status: ContentStatus.PUBLISHED,
          title: 'Trần Hưng Đạo',
        }),
      );
      tx.article.update.mockResolvedValueOnce({
        id: 'art-1',
        title: 'Trần Hưng Đạo',
        slug: 'tran-hung-dao',
        status: ContentStatus.ARCHIVED,
        createdBy: EDITOR,
      });

      await service.update(
        'art-1',
        {
          status: ContentStatus.ARCHIVED,
          archiveReason: '  Nội dung lỗi thời  ',
        },
        UserRole.ADMIN,
        REVIEWER,
      );

      const updateCallData = tx.article.update.mock.calls[0][0].data;
      expect(updateCallData).not.toHaveProperty('archiveReason');
      expect(updateCallData).toMatchObject({
        status: ContentStatus.ARCHIVED,
        rejectionReason: 'Nội dung lỗi thời',
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        {
          kind: ReviewedContentKind.ARTICLE,
          archived: true,
          contentId: 'art-1',
          title: 'Trần Hưng Đạo',
          authorId: EDITOR,
          actorId: REVIEWER,
          reason: 'Nội dung lỗi thời',
          linkUrl: '/authors?type=ARTICLE',
        },
      );
    });

    it('ARCHIVED -> PUBLISHED phát sự kiện ARCHIVE_CHANGED (archived: false) và không gửi trùng AUTHOR_FOLLOW_EVENTS', async () => {
      prisma.article.findUnique.mockResolvedValueOnce(
        storedArticle({
          status: ContentStatus.ARCHIVED,
          title: 'Trần Hưng Đạo',
        }),
      );
      tx.article.update.mockResolvedValueOnce({
        id: 'art-1',
        title: 'Trần Hưng Đạo',
        slug: 'tran-hung-dao',
        status: ContentStatus.PUBLISHED,
        createdBy: EDITOR,
      });

      await service.update(
        'art-1',
        { status: ContentStatus.PUBLISHED },
        UserRole.ADMIN,
        REVIEWER,
      );

      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        {
          kind: ReviewedContentKind.ARTICLE,
          archived: false,
          contentId: 'art-1',
          title: 'Trần Hưng Đạo',
          authorId: EDITOR,
          actorId: REVIEWER,
          reason: null,
          linkUrl: '/bai-viet/tran-hung-dao',
        },
      );
      expect(eventEmitter.emit).not.toHaveBeenCalledWith(
        AUTHOR_FOLLOW_EVENTS.CONTENT_PUBLISHED,
        expect.anything(),
      );
    });
  });

  describe('remove', () => {
    it('xoá bài thì xoá cache danh sách Tag (số bài dùng tag đổi)', async () => {
      await service.remove('art-1');

      expect(prisma.article.delete).toHaveBeenCalledWith({
        where: { id: 'art-1' },
      });
      expect(redis.deleteByPattern).toHaveBeenCalledWith(
        TAG_CONFIG.TAG_CACHE_PATTERN,
      );
    });
  });

  describe('findAll — lọc theo Topic bao gồm cả Topic con', () => {
    it('gom đệ quy toàn bộ topicId con/cháu khi lọc theo topicId cha', async () => {
      prisma.topic.findMany.mockResolvedValueOnce([
        { id: 't-root', parentId: null },
        { id: 't-child', parentId: 't-root' },
        { id: 't-leaf', parentId: 't-child' },
        { id: 't-other', parentId: null },
      ]);

      await service.findAll({ topicId: 't-root' });

      expect(prisma.article.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            topicId: { in: ['t-root', 't-child', 't-leaf'] },
          }),
        }),
      );
    });

    it('áp dụng bộ lọc cách ly quyền sở hữu & mineOnly khi có actor', async () => {
      await service.findAll(
        { mineOnly: true },
        { userId: EDITOR, role: UserRole.MODERATOR },
      );

      expect(prisma.article.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            AND: [{ createdBy: EDITOR }],
          }),
        }),
      );
    });

    it('chặn Reviewer xem bản nháp DRAFT của Editor khác trong findOne', async () => {
      await expect(
        service.findOne('art-1', { userId: REVIEWER, role: UserRole.ADMIN }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('findOne giải quyết reviewerName từ approvedBy và rơi về contentRevision khi thiếu', async () => {
      const findFirst = jest.fn().mockResolvedValueOnce({
        reviewerId: 'rev-from-history',
      });
      const findMany = jest
        .fn()
        .mockResolvedValueOnce([
          {
            id: REVIEWER,
            username: 'rev1',
            role: UserRole.ADMIN,
            userProfile: {
              lastName: 'Trần',
              firstName: 'Duyệt',
              avatarUrl: null,
              bio: null,
            },
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 'rev-from-history',
            username: 'rev2',
            role: UserRole.ADMIN,
            userProfile: null,
          },
        ]);
      const moduleRef = await Test.createTestingModule({
        providers: [
          ArticleService,
          SlugService,
          {
            provide: PrismaService,
            useValue: {
              ...prisma,
              contentRevision: { findFirst },
              authUser: { findMany },
            },
          },
          { provide: RedisService, useValue: redis },
          { provide: EventEmitter2, useValue: eventEmitter },
        ],
      }).compile();
      const enriched = moduleRef.get(ArticleService);

      prisma.article.findUnique.mockResolvedValueOnce(
        storedArticle({ approvedBy: REVIEWER }),
      );
      const fromApprovedBy = await enriched.findOne('art-1');
      expect(fromApprovedBy.reviewerName).toBe('Trần Duyệt');
      expect(findFirst).not.toHaveBeenCalled();

      prisma.article.findUnique.mockResolvedValueOnce(
        storedArticle({ approvedBy: null }),
      );
      const fromRevision = await enriched.findOne('art-1');
      expect(fromRevision.reviewerName).toBe('rev2');
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          contentType: ReviewedContentKind.ARTICLE,
          contentId: 'art-1',
          reviewerId: { not: null },
        },
        orderBy: { reviewedAt: 'desc' },
        select: { reviewerId: true },
      });
    });
  });

  describe('cache invalidation & usageSummary', () => {
    it('xóa cache công khai và Redis landing key khi lưu trữ bài viết', async () => {
      const publicCache = new PublicTtlCache({ shouldBypass: () => false });
      const clearSpy = jest.spyOn(publicCache, 'clear');

      prisma.article.findUnique
        .mockResolvedValueOnce(
          storedArticle({ status: ContentStatus.PUBLISHED }),
        )
        .mockResolvedValueOnce(
          storedArticle({ status: ContentStatus.ARCHIVED }),
        );
      tx.article.update.mockResolvedValueOnce(
        storedArticle({
          status: ContentStatus.ARCHIVED,
          title: 'Trần Hưng Đạo',
        }),
      );

      await service.update(
        'art-1',
        { status: ContentStatus.ARCHIVED, archiveReason: 'Rà soát lại' },
        UserRole.ADMIN,
        REVIEWER,
      );

      expect(clearSpy).toHaveBeenCalledTimes(1);
      expect(redis.del).toHaveBeenCalledWith(PUBLIC_LANDING_CACHE_KEY);
      clearSpy.mockRestore();
    });

    it('findAll tính đúng usageSummary và không đếm trùng pin vừa có articleId vừa có metadata.articleIds', async () => {
      const groupBy = jest
        .fn()
        .mockResolvedValueOnce([{ articleId: 'art-1', _count: { _all: 2 } }]);
      const pinFindMany = jest.fn().mockResolvedValueOnce([
        {
          id: 'pin-1',
          articleId: 'art-1',
          metadata: { articleIds: ['art-1', 'art-2'] },
        },
        {
          id: 'pin-2',
          articleId: 'art-1',
          metadata: null,
        },
      ]);
      const moduleRef = await Test.createTestingModule({
        providers: [
          ArticleService,
          SlugService,
          {
            provide: PrismaService,
            useValue: {
              ...prisma,
              article: {
                ...prisma.article,
                findMany: jest
                  .fn()
                  .mockResolvedValueOnce([
                    storedArticle({ id: 'art-1', title: 'Bài 1' }),
                    storedArticle({ id: 'art-2', title: 'Bài 2' }),
                  ]),
                count: jest.fn().mockResolvedValueOnce(2),
              },
              timelineNodeArticle: { groupBy },
              historicalMapPin: { findMany: pinFindMany },
              authUser: { findMany: jest.fn().mockResolvedValue([]) },
            },
          },
          { provide: RedisService, useValue: redis },
          { provide: EventEmitter2, useValue: eventEmitter },
        ],
      }).compile();
      const enriched = moduleRef.get(ArticleService);

      const res = await enriched.findAll({});
      expect(res.items[0].usageSummary).toEqual({
        timelineNodeCount: 2,
        mapPinCount: 2,
      });
      expect(res.items[1].usageSummary).toEqual({
        timelineNodeCount: 0,
        mapPinCount: 1,
      });
    });

    it('findOne trả usageSummary khớp timelineNodeLinks và historicalMapPin', async () => {
      const pinFindMany = jest.fn().mockResolvedValueOnce([
        {
          id: 'pin-1',
          articleId: null,
          metadata: { articleIds: ['art-1'] },
        },
      ]);
      const moduleRef = await Test.createTestingModule({
        providers: [
          ArticleService,
          SlugService,
          {
            provide: PrismaService,
            useValue: {
              ...prisma,
              article: {
                ...prisma.article,
                findUnique: jest.fn().mockResolvedValueOnce(
                  storedArticle({
                    id: 'art-1',
                    timelineNodeLinks: [
                      {
                        node: {
                          id: 'n-1',
                          title: 'Mốc 1',
                          description: null,
                          dateText: '1288',
                          year: 1288,
                          month: null,
                          day: null,
                          endYear: null,
                          timeline: {
                            id: 'tl-1',
                            title: 'Nhà Trần',
                            slug: 'nha-tran',
                          },
                        },
                      },
                    ],
                  }),
                ),
              },
              historicalMapPin: { findMany: pinFindMany },
            },
          },
          { provide: RedisService, useValue: redis },
          { provide: EventEmitter2, useValue: eventEmitter },
        ],
      }).compile();
      const enriched = moduleRef.get(ArticleService);

      const detail = await enriched.findOne('art-1');
      expect(detail.usageSummary).toEqual({
        timelineNodeCount: 1,
        mapPinCount: 1,
      });
    });
  });
});
