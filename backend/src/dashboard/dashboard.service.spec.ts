import { Test } from '@nestjs/testing';
import { ContentStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import {
  REVISION_CONTENT_TYPES,
  REVISION_KIND,
  REVISION_STATUS,
} from '../content-revision/content-revision.constant';
import {
  DashboardContentType,
  RecentActivityType,
  ReviewQueueType,
} from './dashboard.constant';
import { DashboardService } from './dashboard.service';
import { ReviewQueueService } from './review-queue.service';

const group = (status: ContentStatus, n: number) => ({
  status,
  _count: { _all: n },
});
const day = (n: number) => new Date(Date.UTC(2026, 10, n));

describe('DashboardService — tổng quan CMS', () => {
  let service: DashboardService;
  const prisma = {
    article: { groupBy: jest.fn(), count: jest.fn(), findMany: jest.fn() },
    lesson: { groupBy: jest.fn(), count: jest.fn(), findMany: jest.fn() },
    timeline: { groupBy: jest.fn(), findMany: jest.fn() },
    quiz: { count: jest.fn() },
    topic: { findMany: jest.fn() },
    authUser: { findMany: jest.fn() },
  };
  const reviewQueue = { counts: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: PrismaService, useValue: prisma },
        { provide: ReviewQueueService, useValue: reviewQueue },
      ],
    }).compile();
    service = moduleRef.get(DashboardService);

    prisma.article.groupBy.mockResolvedValue([
      group(ContentStatus.PUBLISHED, 20),
      group(ContentStatus.PENDING_REVIEW, 3),
    ]);
    prisma.lesson.groupBy.mockResolvedValue([
      group(ContentStatus.PUBLISHED, 5),
    ]);
    prisma.timeline.groupBy.mockResolvedValue([
      group(ContentStatus.PUBLISHED, 7),
    ]);
    prisma.quiz.count.mockResolvedValue(7);
    reviewQueue.counts.mockResolvedValue({ [ReviewQueueType.REVISION]: 1 });
    prisma.article.count.mockResolvedValue(1);
    prisma.lesson.count.mockResolvedValue(0);
    prisma.article.findMany.mockResolvedValue([]);
    prisma.lesson.findMany.mockResolvedValue([]);
    prisma.timeline.findMany.mockResolvedValue([]);
    prisma.topic.findMany.mockResolvedValue([]);
    prisma.authUser.findMany.mockResolvedValue([]);
  });

  it('ADMIN: kho nội dung chỉ đếm PUBLISHED & PENDING_REVIEW (không lộ DRAFT/REJECTED người khác)', async () => {
    const overview = await service.getOverview({
      userId: 'admin-1',
      role: UserRole.ADMIN,
    });

    const expectedWhere = {
      status: {
        in: [ContentStatus.PUBLISHED, ContentStatus.PENDING_REVIEW],
      },
    };
    expect(prisma.article.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: expectedWhere,
      _count: { _all: true },
    });
    expect(prisma.lesson.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: expectedWhere,
      _count: { _all: true },
    });
    expect(prisma.timeline.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: expectedWhere,
      _count: { _all: true },
    });
    expect(overview.contentStats[0]).toEqual({
      type: DashboardContentType.ARTICLE,
      total: 23,
      byStatus: {
        [ContentStatus.DRAFT]: 0,
        [ContentStatus.PENDING_REVIEW]: 3,
        [ContentStatus.PUBLISHED]: 20,
        [ContentStatus.REJECTED]: 0,
        [ContentStatus.ARCHIVED]: 0,
      },
    });
    expect(overview.contentStats[3]).toEqual({
      type: DashboardContentType.QUIZ,
      total: 7,
      byStatus: null,
    });
    expect(overview.reviewCounts).toEqual({ [ReviewQueueType.REVISION]: 1 });
  });

  it('MODERATOR: kho nội dung chỉ đếm PUBLISHED, ẩn chủ đề khỏi cập nhật gần đây, và chỉ lọc bài/timeline của chính mình', async () => {
    prisma.timeline.findMany.mockResolvedValue([
      {
        id: 'tl-1',
        title: 'Nhà Trần',
        status: ContentStatus.PUBLISHED,
        authorId: 'mod-1',
        updatedAt: day(8),
      },
    ]);
    prisma.authUser.findMany.mockResolvedValue([
      { id: 'mod-1', username: 'mod_author' },
    ]);

    const { recentActivities } = await service.getOverview({
      userId: 'mod-1',
      role: UserRole.MODERATOR,
    });

    expect(prisma.article.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: { status: ContentStatus.PUBLISHED },
      _count: { _all: true },
    });
    expect(prisma.lesson.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: { status: ContentStatus.PUBLISHED },
      _count: { _all: true },
    });
    expect(prisma.timeline.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: { status: ContentStatus.PUBLISHED },
      _count: { _all: true },
    });
    expect(prisma.topic.findMany).not.toHaveBeenCalled();
    expect(prisma.lesson.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { createdBy: 'mod-1' },
      }),
    );
    expect(prisma.article.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { createdBy: 'mod-1' },
      }),
    );
    expect(prisma.timeline.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { authorId: 'mod-1' },
      }),
    );
    expect(recentActivities).toEqual([
      {
        id: 'tl-1',
        title: 'Nhà Trần',
        type: RecentActivityType.TIMELINE,
        status: ContentStatus.PUBLISHED,
        authorName: 'mod_author',
        updatedAt: day(8),
      },
    ]);
  });

  it('truyền chuỗi userId cũ sẽ fail-closed như non-reviewer', async () => {
    await service.getOverview('legacy-u1');

    expect(prisma.article.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: { status: ContentStatus.PUBLISHED },
      _count: { _all: true },
    });
    expect(prisma.topic.findMany).not.toHaveBeenCalled();
  });

  it('việc của tôi chỉ tính bài do người đăng nhập tạo; bài bị từ chối mới nhất trước', async () => {
    prisma.article.findMany.mockImplementation(({ where }) =>
      where?.status === ContentStatus.REJECTED
        ? [
            {
              id: 'a-1',
              title: 'Bài viết A',
              rejectionReason: 'Thiếu nguồn',
              updatedAt: day(2),
            },
          ]
        : [],
    );
    prisma.lesson.findMany.mockImplementation(({ where }) =>
      where?.status === ContentStatus.REJECTED
        ? [
            {
              id: 'l-1',
              title: 'Bài học B',
              rejectionReason: null,
              updatedAt: day(4),
            },
          ]
        : [],
    );

    const { myWork } = await service.getOverview({
      userId: 'u-1',
      role: UserRole.MODERATOR,
    });

    expect(prisma.article.count).toHaveBeenCalledWith({
      where: { createdBy: 'u-1', status: ContentStatus.DRAFT },
    });
    expect(myWork.rejected.map((r) => [r.type, r.id])).toEqual([
      [ReviewQueueType.LESSON, 'l-1'],
      [ReviewQueueType.ARTICLE, 'a-1'],
    ]);
  });

  it('ADMIN: hoạt động gần đây gộp bài học / chủ đề / bài viết / dòng thời gian, mới nhất trước và nạp authorId của timeline', async () => {
    prisma.lesson.findMany.mockImplementation(({ where }) =>
      where?.OR
        ? [
            {
              id: 'l-1',
              title: 'Bài học',
              status: ContentStatus.PUBLISHED,
              createdBy: null,
              updatedAt: day(1),
            },
          ]
        : [],
    );
    prisma.timeline.findMany.mockResolvedValue([
      {
        id: 'tl-2',
        title: 'Kháng chiến chống Pháp',
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'u-tl-2',
        updatedAt: day(5),
      },
    ]);
    prisma.topic.findMany.mockResolvedValue([
      {
        id: 't-1',
        name: 'Chủ đề',
        status: ContentStatus.PUBLISHED,
        updatedAt: day(9),
      },
    ]);
    prisma.authUser.findMany.mockResolvedValue([
      { id: 'u-tl-2', username: 'editor_tl' },
    ]);

    const { recentActivities } = await service.getOverview({
      userId: 'admin-1',
      role: UserRole.ADMIN,
    });

    expect(prisma.topic.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.lesson.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ status: ContentStatus.PUBLISHED }, { createdBy: 'admin-1' }],
        },
      }),
    );
    expect(prisma.article.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ status: ContentStatus.PUBLISHED }, { createdBy: 'admin-1' }],
        },
      }),
    );
    expect(prisma.timeline.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [{ status: ContentStatus.PUBLISHED }, { authorId: 'admin-1' }],
        },
      }),
    );
    expect(recentActivities.map((a) => [a.type, a.id, a.authorName])).toEqual([
      [RecentActivityType.TOPIC, 't-1', '—'],
      [RecentActivityType.TIMELINE, 'tl-2', 'editor_tl'],
      [RecentActivityType.LESSON, 'l-1', '—'],
    ]);
  });

  it('việc của tôi gộp đủ 5 nguồn (gồm ContentRevision PROPOSAL) và giới hạn 8 mục mới nhất', async () => {
    const fullPrisma = {
      ...prisma,
      learningPath: { count: jest.fn(), findMany: jest.fn() },
      timeline: {
        groupBy: prisma.timeline.groupBy,
        count: jest.fn(),
        findMany: jest.fn(),
      },
      contentRevision: {
        count: jest.fn(),
        findMany: jest.fn(),
      },
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: PrismaService, useValue: fullPrisma },
        { provide: ReviewQueueService, useValue: reviewQueue },
      ],
    }).compile();
    const fullService = moduleRef.get(DashboardService);

    fullPrisma.article.count.mockImplementation(({ where }) =>
      Promise.resolve(where.status === ContentStatus.DRAFT ? 2 : 1),
    );
    fullPrisma.lesson.count.mockResolvedValue(1);
    fullPrisma.learningPath.count.mockImplementation(({ where }) =>
      Promise.resolve(where.status === ContentStatus.REJECTED ? 3 : 1),
    );
    fullPrisma.timeline.count.mockImplementation(({ where }) =>
      Promise.resolve(where.status === ContentStatus.PENDING_REVIEW ? 2 : 1),
    );
    fullPrisma.contentRevision.count.mockImplementation(({ where }) =>
      Promise.resolve(where.status === REVISION_STATUS.PENDING ? 2 : 1),
    );

    fullPrisma.article.findMany.mockImplementation(({ where }) => {
      if (where?.status === ContentStatus.REJECTED) {
        return Promise.resolve([
          {
            id: 'a-rej',
            title: 'Bài viết lỗi',
            rejectionReason: 'Thiếu trích dẫn',
            updatedAt: day(10),
          },
        ]);
      }
      if (where?.status === ContentStatus.PENDING_REVIEW) {
        return Promise.resolve([
          { id: 'a-pend', title: 'Bài viết chờ', updatedAt: day(11) },
        ]);
      }
      return Promise.resolve([]);
    });
    fullPrisma.lesson.findMany.mockImplementation(({ where }) => {
      if (where?.status === ContentStatus.REJECTED) {
        return Promise.resolve(
          [1, 2, 3].map((idx) => ({
            id: `l-rej-${idx}`,
            title: `Bài học ${idx}`,
            rejectionReason: `Lý do ${idx}`,
            updatedAt: day(idx),
          })),
        );
      }
      if (where?.status === ContentStatus.PENDING_REVIEW) {
        return Promise.resolve(
          [1, 2, 3].map((idx) => ({
            id: `l-pend-${idx}`,
            title: `Bài học chờ ${idx}`,
            updatedAt: day(idx),
          })),
        );
      }
      return Promise.resolve([]);
    });
    fullPrisma.learningPath.findMany.mockImplementation(({ where }) => {
      if (where?.status === ContentStatus.REJECTED) {
        return Promise.resolve(
          [4, 5, 6].map((idx) => ({
            id: `lp-rej-${idx}`,
            title: `Lộ trình ${idx}`,
            rejectionReason: `Lỗi LP ${idx}`,
            updatedAt: day(idx),
          })),
        );
      }
      if (where?.status === ContentStatus.PENDING_REVIEW) {
        return Promise.resolve(
          [4, 5, 6].map((idx) => ({
            id: `lp-pend-${idx}`,
            title: `Lộ trình chờ ${idx}`,
            updatedAt: day(idx),
          })),
        );
      }
      return Promise.resolve([]);
    });
    fullPrisma.timeline.findMany.mockImplementation(({ where }) => {
      if (where?.status === ContentStatus.REJECTED) {
        return Promise.resolve(
          [7, 8, 9].map((idx) => ({
            id: `tl-rej-${idx}`,
            title: `Dòng thời gian ${idx}`,
            rejectionReason: `Lỗi TL ${idx}`,
            updatedAt: day(idx),
          })),
        );
      }
      if (where?.status === ContentStatus.PENDING_REVIEW) {
        return Promise.resolve(
          [7, 8, 9].map((idx) => ({
            id: `tl-pend-${idx}`,
            title: `Dòng thời gian chờ ${idx}`,
            updatedAt: day(idx),
          })),
        );
      }
      return Promise.resolve([]);
    });
    fullPrisma.contentRevision.findMany.mockImplementation(({ where }) => {
      if (where?.status === REVISION_STATUS.REJECTED) {
        return Promise.resolve([
          {
            id: 'rev-rej-1',
            title: 'Bản sửa bài học bị từ chối',
            contentType: REVISION_CONTENT_TYPES.LESSON,
            contentId: 'lesson-42',
            reviewNote: 'Cần kiểm chứng lại niên đại',
            updatedAt: day(15),
          },
        ]);
      }
      if (where?.status === REVISION_STATUS.PENDING) {
        return Promise.resolve([
          {
            id: 'rev-pend-1',
            title: 'Bản sửa bài viết đang chờ',
            contentType: REVISION_CONTENT_TYPES.ARTICLE,
            contentId: 'article-99',
            updatedAt: day(16),
          },
        ]);
      }
      return Promise.resolve([]);
    });

    const { myWork } = await fullService.getOverview({
      userId: 'u-1',
      role: UserRole.MODERATOR,
    });

    expect(fullPrisma.contentRevision.count).toHaveBeenCalledWith({
      where: {
        kind: REVISION_KIND.PROPOSAL,
        authorId: 'u-1',
        status: REVISION_STATUS.PENDING,
      },
    });
    expect(fullPrisma.contentRevision.count).toHaveBeenCalledWith({
      where: {
        kind: REVISION_KIND.PROPOSAL,
        authorId: 'u-1',
        status: REVISION_STATUS.REJECTED,
      },
    });
    expect(myWork.drafts).toBe(5);
    expect(myWork.pending).toBe(7);
    expect(myWork.rejectedCount).toBe(7);
    expect(myWork.rejected[0]).toEqual({
      id: 'rev-rej-1',
      type: ReviewQueueType.REVISION,
      title: 'Bản sửa bài học bị từ chối',
      rejectionReason: 'Cần kiểm chứng lại niên đại',
      updatedAt: day(15),
      contentType: REVISION_CONTENT_TYPES.LESSON,
      contentId: 'lesson-42',
    });
    expect(myWork.pendingItems[0]).toEqual({
      id: 'rev-pend-1',
      type: ReviewQueueType.REVISION,
      title: 'Bản sửa bài viết đang chờ',
      updatedAt: day(16),
      contentType: REVISION_CONTENT_TYPES.ARTICLE,
      contentId: 'article-99',
    });
    expect(myWork.rejected).toHaveLength(8);
    expect(myWork.pendingItems).toHaveLength(8);
  });
});
