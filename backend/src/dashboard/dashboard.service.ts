import { Injectable } from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { ROLE_GROUPS } from '../common/access/access.constant';
import { PrismaService } from '../common/services/prisma.service';
import { loadAuthorNames, UNKNOWN_AUTHOR } from '../common/utils/author-names';
import {
  REVISION_KIND,
  REVISION_STATUS,
  type RevisionContentType,
} from '../content-revision/content-revision.constant';
import {
  DashboardContentType,
  RECENT_ACTIVITY_LIMIT,
  RecentActivityType,
  ReviewQueueType,
} from './dashboard.constant';
import {
  ContentStatDto,
  DashboardOverviewResponseDto,
  MyPendingItemDto,
  MyRejectedItemDto,
  MyWorkDto,
  MyWorkItemType,
  RecentActivityItemDto,
} from './dto/dashboard-overview.dto';
import { ReviewQueueService } from './review-queue.service';

const MY_WORK_ITEMS_LIMIT = 8;
const LATEST_REJECTED = {
  take: MY_WORK_ITEMS_LIMIT,
  orderBy: { updatedAt: 'desc' as const },
  select: { id: true, title: true, rejectionReason: true, updatedAt: true },
};
const LATEST_PENDING = {
  take: MY_WORK_ITEMS_LIMIT,
  orderBy: { updatedAt: 'desc' as const },
  select: { id: true, title: true, updatedAt: true },
};

export interface DashboardActor {
  userId?: string;
  role?: string;
}

type StatusGroup = { status: ContentStatus; _count: { _all: number } };
type RawRejectedRow = {
  id: string;
  title: string;
  rejectionReason: string | null;
  updatedAt: Date;
};
type RawPendingRow = { id: string; title: string; updatedAt: Date };
type RawRevisionPendingRow = RawPendingRow & {
  contentType: string;
  contentId: string;
};
type RawRevisionRejectedRow = RawRevisionPendingRow & {
  reviewNote: string | null;
};
type RawRecentTimelineRow = {
  id: string;
  title: string;
  status: ContentStatus;
  authorId: string | null;
  updatedAt: Date;
};

interface MyWorkSourceResult {
  drafts: number;
  pending: number;
  rejectedCount: number;
  rejected: MyRejectedItemDto[];
  pendingItems: MyPendingItemDto[];
}

function normalizeActor(actor: string | DashboardActor | undefined): {
  userId: string;
  isReviewer: boolean;
} {
  if (typeof actor === 'string') {
    return { userId: actor, isReviewer: false };
  }
  const userId = actor?.userId ?? '';
  const role = actor?.role ?? '';
  const isReviewer = (ROLE_GROUPS.REVIEWERS as readonly string[]).includes(
    role,
  );
  return { userId, isReviewer };
}

function buildContentStatsWhere(isReviewer: boolean) {
  return isReviewer
    ? {
        status: {
          in: [ContentStatus.PUBLISHED, ContentStatus.PENDING_REVIEW],
        },
      }
    : { status: ContentStatus.PUBLISHED };
}

async function loadMyWorkSource(
  type: MyWorkItemType,
  countStatus: ((status: ContentStatus) => Promise<number>) | null,
  findRejected: (() => Promise<RawRejectedRow[]>) | null,
  findPending: (() => Promise<RawPendingRow[]>) | null,
): Promise<MyWorkSourceResult> {
  const [drafts, pending, rejectedCount, rejectedRows, pendingRows] =
    await Promise.all([
      countStatus ? countStatus(ContentStatus.DRAFT) : Promise.resolve(0),
      countStatus
        ? countStatus(ContentStatus.PENDING_REVIEW)
        : Promise.resolve(0),
      countStatus ? countStatus(ContentStatus.REJECTED) : Promise.resolve(0),
      findRejected ? findRejected() : Promise.resolve([]),
      findPending ? findPending() : Promise.resolve([]),
    ]);

  return {
    drafts,
    pending,
    rejectedCount,
    rejected: rejectedRows.map((row) => ({ ...row, type })),
    pendingItems: pendingRows.map((row) => ({ ...row, type })),
  };
}

type MyWorkFindFn = (
  status: ContentStatus,
  query: typeof LATEST_REJECTED | typeof LATEST_PENDING,
) => Promise<RawRejectedRow[] | RawPendingRow[]>;

function loadOptionalSource(
  type: MyWorkItemType,
  rawCount: unknown,
  countFn: (status: ContentStatus) => Promise<number>,
  rawFind: unknown,
  findFn: MyWorkFindFn,
): Promise<MyWorkSourceResult> {
  const count = typeof rawCount === 'function' ? countFn : null;
  const find = typeof rawFind === 'function' ? findFn : null;
  const findRejected = find
    ? () =>
        find(ContentStatus.REJECTED, LATEST_REJECTED) as Promise<
          RawRejectedRow[]
        >
    : null;
  const findPending = find
    ? () => find(ContentStatus.PENDING_REVIEW, LATEST_PENDING)
    : null;
  return loadMyWorkSource(type, count, findRejected, findPending);
}

/** Số lượng theo đủ mọi trạng thái (trạng thái không có bản ghi = 0). */
function toStat(
  type: DashboardContentType,
  groups: StatusGroup[],
): ContentStatDto {
  const countOf = (status: ContentStatus) =>
    groups.find((g) => g.status === status)?._count._all ?? 0;
  const byStatus: Record<ContentStatus, number> = {
    [ContentStatus.DRAFT]: countOf(ContentStatus.DRAFT),
    [ContentStatus.PENDING_REVIEW]: countOf(ContentStatus.PENDING_REVIEW),
    [ContentStatus.PUBLISHED]: countOf(ContentStatus.PUBLISHED),
    [ContentStatus.REJECTED]: countOf(ContentStatus.REJECTED),
    [ContentStatus.ARCHIVED]: countOf(ContentStatus.ARCHIVED),
  };
  const total = Object.values(byStatus).reduce((sum, n) => sum + n, 0);
  return { type, total, byStatus };
}

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reviewQueue: ReviewQueueService,
  ) {}

  async getOverview(
    actor: string | DashboardActor,
  ): Promise<DashboardOverviewResponseDto> {
    const { userId, isReviewer } = normalizeActor(actor);
    const statsWhere = buildContentStatsWhere(isReviewer);

    const [
      articleGroups,
      lessonGroups,
      timelineGroups,
      quizCount,
      reviewCounts,
      myWork,
      recentActivities,
    ] = await Promise.all([
      this.prisma.article.groupBy({
        by: ['status'],
        where: statsWhere,
        _count: { _all: true },
      }),
      this.prisma.lesson.groupBy({
        by: ['status'],
        where: statsWhere,
        _count: { _all: true },
      }),
      this.prisma.timeline.groupBy({
        by: ['status'],
        where: statsWhere,
        _count: { _all: true },
      }),
      this.prisma.quiz.count(),
      this.reviewQueue.counts(),
      this.getMyWork(userId),
      this.getRecentActivities(userId, isReviewer),
    ]);

    return {
      contentStats: [
        toStat(DashboardContentType.ARTICLE, articleGroups),
        toStat(DashboardContentType.LESSON, lessonGroups),
        toStat(DashboardContentType.TIMELINE, timelineGroups),
        { type: DashboardContentType.QUIZ, total: quizCount, byStatus: null },
      ],
      reviewCounts,
      myWork,
      recentActivities,
    };
  }

  /** Bản sửa đề xuất (PROPOSAL) của chính người đăng nhập. */
  private async loadMyRevisionWork(
    userId: string,
  ): Promise<MyWorkSourceResult> {
    const rev = this.prisma.contentRevision;
    const baseWhere = { kind: REVISION_KIND.PROPOSAL, authorId: userId };
    const latestRev = {
      take: MY_WORK_ITEMS_LIMIT,
      orderBy: { updatedAt: 'desc' as const },
    };
    const canCount = typeof rev?.count === 'function';
    const canFind = typeof rev?.findMany === 'function';
    const baseSelect = {
      id: true,
      title: true,
      contentType: true,
      contentId: true,
      updatedAt: true,
    };

    const pendingCountPromise: Promise<number> = canCount
      ? rev.count({
          where: { ...baseWhere, status: REVISION_STATUS.PENDING },
        })
      : Promise.resolve(0);
    const rejectedCountPromise: Promise<number> = canCount
      ? rev.count({
          where: { ...baseWhere, status: REVISION_STATUS.REJECTED },
        })
      : Promise.resolve(0);
    const rejectedRowsPromise: Promise<RawRevisionRejectedRow[]> = canFind
      ? rev.findMany({
          ...latestRev,
          where: { ...baseWhere, status: REVISION_STATUS.REJECTED },
          select: { ...baseSelect, reviewNote: true },
        })
      : Promise.resolve([]);
    const pendingRowsPromise: Promise<RawRevisionPendingRow[]> = canFind
      ? rev.findMany({
          ...latestRev,
          where: { ...baseWhere, status: REVISION_STATUS.PENDING },
          select: baseSelect,
        })
      : Promise.resolve([]);

    const [pending, rejectedCount, rejectedRows, pendingRows] =
      await Promise.all([
        pendingCountPromise,
        rejectedCountPromise,
        rejectedRowsPromise,
        pendingRowsPromise,
      ]);

    const toBase = (row: RawRevisionPendingRow) => ({
      id: row.id,
      type: ReviewQueueType.REVISION as const,
      title: row.title,
      updatedAt: row.updatedAt,
      contentType: row.contentType as RevisionContentType,
      contentId: row.contentId,
    });

    return {
      drafts: 0,
      pending,
      rejectedCount,
      rejected: rejectedRows.map((row) => ({
        ...toBase(row),
        rejectionReason: row.reviewNote,
      })),
      pendingItems: pendingRows.map(toBase),
    };
  }

  /** Bản nháp / chờ duyệt / bị từ chối của chính người đăng nhập trên 5 nguồn (gồm bản sửa đề xuất). */
  private async getMyWork(userId: string): Promise<MyWorkDto> {
    const byCreator = (status: ContentStatus) => ({
      createdBy: userId,
      status,
    });
    const byAuthor = (status: ContentStatus) => ({
      authorId: userId,
      status,
    });
    const sources = await Promise.all([
      loadOptionalSource(
        ReviewQueueType.ARTICLE,
        this.prisma.article?.count,
        (s) => this.prisma.article.count({ where: byCreator(s) }),
        this.prisma.article?.findMany,
        (s, q) => this.prisma.article.findMany({ where: byCreator(s), ...q }),
      ),
      loadOptionalSource(
        ReviewQueueType.LESSON,
        this.prisma.lesson?.count,
        (s) => this.prisma.lesson.count({ where: byCreator(s) }),
        this.prisma.lesson?.findMany,
        (s, q) => this.prisma.lesson.findMany({ where: byCreator(s), ...q }),
      ),
      loadOptionalSource(
        ReviewQueueType.LEARNING_PATH,
        this.prisma.learningPath?.count,
        (s) => this.prisma.learningPath.count({ where: byCreator(s) }),
        this.prisma.learningPath?.findMany,
        (s, q) =>
          this.prisma.learningPath.findMany({ where: byCreator(s), ...q }),
      ),
      loadOptionalSource(
        ReviewQueueType.TIMELINE,
        this.prisma.timeline?.count,
        (s) => this.prisma.timeline.count({ where: byAuthor(s) }),
        this.prisma.timeline?.findMany,
        (s, q) => this.prisma.timeline.findMany({ where: byAuthor(s), ...q }),
      ),
      this.loadMyRevisionWork(userId),
    ]);

    const byNewest = (a: { updatedAt: Date }, b: { updatedAt: Date }) =>
      b.updatedAt.getTime() - a.updatedAt.getTime();

    return {
      drafts: sources.reduce((sum, s) => sum + s.drafts, 0),
      pending: sources.reduce((sum, s) => sum + s.pending, 0),
      rejectedCount: sources.reduce((sum, s) => sum + s.rejectedCount, 0),
      rejected: sources
        .flatMap((s) => s.rejected)
        .sort(byNewest)
        .slice(0, MY_WORK_ITEMS_LIMIT),
      pendingItems: sources
        .flatMap((s) => s.pendingItems)
        .sort(byNewest)
        .slice(0, MY_WORK_ITEMS_LIMIT),
    };
  }

  /** Nội dung vừa cập nhật: reviewer xem nội dung xuất bản + của mình (thêm chủ đề); biên tập viên chỉ xem nội dung của chính mình. */
  private async getRecentActivities(
    userId: string,
    isReviewer: boolean,
  ): Promise<RecentActivityItemDto[]> {
    const latest = {
      take: RECENT_ACTIVITY_LIMIT,
      orderBy: { updatedAt: 'desc' as const },
    };
    const creatorVisibleWhere = isReviewer
      ? {
          OR: [{ status: ContentStatus.PUBLISHED }, { createdBy: userId }],
        }
      : { createdBy: userId };
    const authorVisibleWhere = isReviewer
      ? {
          OR: [{ status: ContentStatus.PUBLISHED }, { authorId: userId }],
        }
      : { authorId: userId };
    const timelinesPromise: Promise<RawRecentTimelineRow[]> =
      typeof this.prisma.timeline?.findMany === 'function'
        ? this.prisma.timeline.findMany({
            ...latest,
            where: authorVisibleWhere,
            select: {
              id: true,
              title: true,
              status: true,
              authorId: true,
              updatedAt: true,
            },
          })
        : Promise.resolve([]);

    const [lessons, topics, articles, timelines] = await Promise.all([
      this.prisma.lesson.findMany({
        ...latest,
        where: creatorVisibleWhere,
        select: {
          id: true,
          title: true,
          status: true,
          createdBy: true,
          updatedAt: true,
        },
      }),
      isReviewer
        ? this.prisma.topic.findMany({
            ...latest,
            select: { id: true, name: true, status: true, updatedAt: true },
          })
        : Promise.resolve([]),
      this.prisma.article.findMany({
        ...latest,
        where: creatorVisibleWhere,
        select: {
          id: true,
          title: true,
          status: true,
          createdBy: true,
          updatedAt: true,
        },
      }),
      timelinesPromise,
    ]);
    const nameOf = await loadAuthorNames(this.prisma, [
      ...lessons.map((l) => l.createdBy),
      ...articles.map((a) => a.createdBy),
      ...timelines.map((tl) => tl.authorId),
    ]);

    return [
      ...lessons.map((l) => ({
        id: l.id,
        title: l.title,
        type: RecentActivityType.LESSON,
        status: l.status,
        authorName: nameOf(l.createdBy),
        updatedAt: l.updatedAt,
      })),
      // Chủ đề chưa lưu người tạo — chỉ hiển thị cho ADMIN/SUPERADMIN.
      ...topics.map((t) => ({
        id: t.id,
        title: t.name,
        type: RecentActivityType.TOPIC,
        status: t.status,
        authorName: UNKNOWN_AUTHOR,
        updatedAt: t.updatedAt,
      })),
      ...articles.map((a) => ({
        id: a.id,
        title: a.title,
        type: RecentActivityType.ARTICLE,
        status: a.status,
        authorName: nameOf(a.createdBy),
        updatedAt: a.updatedAt,
      })),
      ...timelines.map((tl) => ({
        id: tl.id,
        title: tl.title,
        type: RecentActivityType.TIMELINE,
        status: tl.status,
        authorName: nameOf(tl.authorId),
        updatedAt: tl.updatedAt,
      })),
    ]
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .slice(0, RECENT_ACTIVITY_LIMIT);
  }
}
