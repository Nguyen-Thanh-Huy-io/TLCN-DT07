import { randomUUID } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContentStatus, Prisma } from '@prisma/client';
import { ACCESS_MESSAGES } from '../common/access/access.constant';
import {
  assertCanReadManagedContent,
  canArchiveOwnedContent,
  isArchiveStatusOnlyPatch,
  isReviewerActor,
  isSuperAdminActor,
  resolveOwnerRoleForArchive,
  type ContentActor,
} from '../common/access/content-ownership.policy';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewDecision,
  ReviewedContentKind,
  type ContentArchiveChangedPayload,
  type ContentReviewedPayload,
} from '../common/constants/content-review-events.constant';
import { PUBLIC_LANDING_CACHE_KEY } from '../common/constants/cache-keys.constant';
import { PrismaService } from '../common/services/prisma.service';
import { loadAuthorNames, UNKNOWN_AUTHOR } from '../common/utils/author-names';
import { RedisService } from '../common/services/redis.service';
import { SlugService } from '../common/services/slug.service';
import { invalidateAllPublicCaches } from '../public-content/public-ttl-cache';
import { validateHistoricalYearRange } from '../common/utils/historical-date.parser';
import {
  CreateTimelineDto,
  QueryTimelineDto,
  ReviewTimelineDto,
  ReviewTimelineStatus,
  TimelineNodeInputDto,
  UpdateTimelineDto,
} from './dto/timeline.dto';

export const TIMELINE_MESSAGES = {
  NOT_FOUND: (id: string) => `Không tìm thấy dòng thời gian ${id}`,
  SLUG_CONFLICT: (slug: string) =>
    `Đường dẫn "${slug}" đã được dùng cho dòng thời gian khác`,
  ARTICLE_NOT_FOUND: 'Có mốc trỏ tới bài viết không tồn tại',
  TOPIC_REQUIRED_FOR_PUBLISH:
    'Cần gắn Chủ đề trước khi gửi duyệt hoặc xuất bản dòng thời gian',
  NODE_DATE_REQUIRED_FOR_REVIEW: (missingSummary: string) =>
    `Mỗi mốc cần có ít nhất Năm hoặc Nhãn niên đại trước khi gửi duyệt/xuất bản (${missingSummary}).`,
  CANNOT_DELETE_PUBLISHED:
    'Không thể xóa dòng thời gian đang xuất bản. Hãy chuyển sang Lưu trữ trước.',
  END_YEAR_REQUIRES_START_YEAR: (order: number) =>
    `Mốc thứ ${order}: cần nhập năm bắt đầu khi đã nhập năm kết thúc.`,
  DATE_PART_REQUIRES_YEAR: (order: number) =>
    `Mốc thứ ${order}: cần nhập năm khi đã điền tháng hoặc ngày.`,
  DAY_REQUIRES_MONTH: (order: number) =>
    `Mốc thứ ${order}: cần nhập tháng trước khi nhập ngày.`,
  INVALID_DAY_FOR_MONTH: (order: number, month: number, day: number) =>
    `Mốc thứ ${order}: tháng ${month} không có ngày ${day}.`,
} as const;

const HTTP_DELETE_METHOD = 'DELETE';
const HTTP_PATCH_METHOD = 'PATCH';

const DAYS_IN_MONTH: readonly number[] = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
];

function isGregorianLeapYear(year: number | null | undefined): boolean {
  if (year === null || year === undefined || year <= 0) return true;
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getMaxDaysInMonth(month: number, year?: number | null): number {
  if (month === 2) return isGregorianLeapYear(year) ? 29 : 28;
  return DAYS_IN_MONTH[month - 1] ?? 31;
}

/** Chi tiết bài viết gắn vào mốc (dùng chung cho article chính & danh sách N-N). */
const TIMELINE_NODE_ARTICLE_SELECT = {
  id: true,
  title: true,
  slug: true,
  summary: true,
  coverImageUrl: true,
  status: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      parentId: true,
    },
  },
} satisfies Prisma.ArticleSelect;

export interface TimelineAuthorSummary {
  id: string;
  username: string;
  fullName: string | null;
  role: string | null;
}

const TIMELINE_AUTHOR_SELECT = {
  id: true,
  username: true,
  role: true,
  userProfile: {
    select: { firstName: true, lastName: true },
  },
} satisfies Prisma.authUserSelect;

interface RawTimelineAuthor {
  id: string;
  username: string;
  role?: string | null;
  userProfile?: {
    firstName?: string | null;
    lastName?: string | null;
  } | null;
}

function toAuthorSummary(user: RawTimelineAuthor): TimelineAuthorSummary {
  const fullName =
    [user.userProfile?.lastName, user.userProfile?.firstName]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(' ') || null;
  return {
    id: user.id,
    username: user.username,
    fullName,
    role: user.role ?? null,
  };
}

/** Mốc kèm thông tin bài viết liên kết (đủ để hiển thị thẻ + link). */
export const TIMELINE_NODE_INCLUDE = {
  articles: {
    orderBy: { displayOrder: 'asc' },
    include: {
      article: {
        select: TIMELINE_NODE_ARTICLE_SELECT,
      },
    },
  },
} satisfies Prisma.TimelineNodeInclude;

@Injectable()
export class TimelineService {
  private readonly logger = new Logger(TimelineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly slugService: SlugService,
    @Optional() private readonly eventEmitter?: EventEmitter2,
    @Optional() private readonly redis?: RedisService,
  ) {}

  private async invalidatePublicCaches(): Promise<void> {
    invalidateAllPublicCaches();
    try {
      await this.redis?.del(PUBLIC_LANDING_CACHE_KEY);
    } catch (err) {
      this.logger.warn(
        `Không xóa được cache Redis key=${PUBLIC_LANDING_CACHE_KEY}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private buildTimelineVisibilityWhere(
    actor?: ContentActor,
  ): Prisma.TimelineWhereInput | undefined {
    if (!actor?.userId || !actor?.role || isSuperAdminActor(actor)) {
      return undefined;
    }
    if (isReviewerActor(actor)) {
      return {
        OR: [
          { authorId: actor.userId },
          { status: { not: ContentStatus.DRAFT } },
        ],
      };
    }
    return {
      OR: [{ authorId: actor.userId }, { status: ContentStatus.PUBLISHED }],
    };
  }

  async findAll(query: QueryTimelineDto, actor?: ContentActor) {
    const { page = 1, limit = 20, search, status, topicId, mine } = query;
    const visibility = this.buildTimelineVisibilityWhere(actor);
    const where: Prisma.TimelineWhereInput = {
      ...(status ? { status } : {}),
      ...(topicId ? { topicId } : {}),
      ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
      ...(mine === true && actor?.userId ? { authorId: actor.userId } : {}),
      ...(visibility ? { AND: [visibility] } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.timeline.findMany({
        where,
        orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        omit: { mapTerritories: true },
        include: {
          topic: { select: { id: true, name: true, slug: true } },
          _count: { select: { nodes: true } },
        },
      }),
      this.prisma.timeline.count({ where }),
    ]);
    const authorMap = await this.loadAuthorsByIds(
      items.map((item) => item.authorId),
    );
    const hydratedItems = items.map((item) => ({
      ...item,
      author: item.authorId ? (authorMap.get(item.authorId) ?? null) : null,
    }));
    return {
      items: hydratedItems,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, actor?: ContentActor) {
    const timeline = await this.prisma.timeline.findUnique({
      where: { id },
      omit: { mapTerritories: true },
      include: {
        topic: { select: { id: true, name: true, slug: true } },
        nodes: {
          orderBy: { displayOrder: 'asc' },
          include: TIMELINE_NODE_INCLUDE,
        },
      },
    });
    if (!timeline) throw new NotFoundException(TIMELINE_MESSAGES.NOT_FOUND(id));
    assertCanReadManagedContent(
      { status: timeline.status, createdBy: timeline.authorId },
      actor,
    );
    const [author, reviewerName] = await Promise.all([
      this.loadAuthorById(timeline.authorId),
      this.resolveReviewerName(timeline.id),
    ]);
    return { ...timeline, author, reviewerName };
  }

  private async resolveReviewerName(contentId: string): Promise<string | null> {
    if (typeof this.prisma.contentRevision?.findFirst !== 'function') {
      return null;
    }
    const latestRevision = await this.prisma.contentRevision.findFirst({
      where: {
        contentType: ReviewedContentKind.TIMELINE,
        contentId,
        reviewerId: { not: null },
      },
      orderBy: { reviewedAt: 'desc' },
      select: { reviewerId: true },
    });
    const reviewerId = latestRevision?.reviewerId ?? null;
    if (!reviewerId || typeof this.prisma.authUser?.findMany !== 'function') {
      return null;
    }
    const nameOf = await loadAuthorNames(this.prisma, [reviewerId]);
    const resolved = nameOf(reviewerId);
    return resolved === UNKNOWN_AUTHOR ? null : resolved;
  }

  private async loadAuthorsByIds(
    rawIds: ReadonlyArray<string | null | undefined>,
  ): Promise<Map<string, TimelineAuthorSummary>> {
    const authorIds = [
      ...new Set(rawIds.filter((id): id is string => Boolean(id))),
    ];
    const authorMap = new Map<string, TimelineAuthorSummary>();
    if (
      authorIds.length === 0 ||
      typeof this.prisma.authUser?.findMany !== 'function'
    ) {
      return authorMap;
    }
    const authors = await this.prisma.authUser.findMany({
      where: { id: { in: authorIds } },
      select: TIMELINE_AUTHOR_SELECT,
    });
    for (const user of authors) {
      authorMap.set(user.id, toAuthorSummary(user));
    }
    return authorMap;
  }

  private async loadAuthorById(
    authorId: string | null | undefined,
  ): Promise<TimelineAuthorSummary | null> {
    if (!authorId || typeof this.prisma.authUser?.findUnique !== 'function') {
      return null;
    }
    const user = await this.prisma.authUser.findUnique({
      where: { id: authorId },
      select: TIMELINE_AUTHOR_SELECT,
    });
    return user ? toAuthorSummary(user) : null;
  }

  async create(dto: CreateTimelineDto, actorOrUserId?: ContentActor | string) {
    const actor = typeof actorOrUserId === 'string' ? undefined : actorOrUserId;
    const userId =
      typeof actorOrUserId === 'string'
        ? actorOrUserId
        : (actorOrUserId?.userId ?? undefined);
    if (dto.status === ContentStatus.PUBLISHED && !isReviewerActor(actor)) {
      throw new ForbiddenException(
        ACCESS_MESSAGES.EDITORIAL_PUBLISH_VIA_REVIEW,
      );
    }
    const { nodes, ...data } = dto;
    await this.validateNodes(nodes);
    this.assertPublishable(data.status, data.topicId);
    if (
      data.status === ContentStatus.PENDING_REVIEW ||
      data.status === ContentStatus.PUBLISHED
    ) {
      this.assertNodesHaveDateForReview(nodes);
    }
    const slug = dto.slug
      ? await this.assertSlugFree(dto.slug)
      : await this.slugService.generateUnique(dto.title, (s) =>
          this.slugExists(s),
        );
    const created = await this.prisma.timeline.create({
      data: {
        ...data,
        ...(data.status === ContentStatus.PUBLISHED
          ? { rejectionReason: null }
          : {}),
        authorId: userId ?? null,
        slug,
        nodes: nodes?.length
          ? { create: nodes.map((n, i) => this.toNodeCreateInput(n, i)) }
          : undefined,
      },
    });
    if (dto.status === ContentStatus.PENDING_REVIEW) {
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.SUBMITTED, {
        kind: ReviewedContentKind.TIMELINE,
        contentId: created.id,
        title: dto.title,
        authorId: userId ?? null,
        linkUrl: '/review?tab=TIMELINE',
      });
    }
    await this.invalidatePublicCaches();
    return this.findOne(created.id);
  }

  private async assertCanManageTimeline(
    current: { authorId: string | null; status: ContentStatus },
    actor?: ContentActor,
    options?: { method?: string; body?: unknown },
  ): Promise<void> {
    if (!actor?.role) {
      return;
    }
    const method = (options?.method ?? '').toUpperCase();
    const isArchiveToggle = isArchiveStatusOnlyPatch(
      method,
      options?.body,
      current.status,
    );
    if (isSuperAdminActor(actor)) {
      throw new ForbiddenException(
        ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE,
      );
    }
    if (actor.userId && current.authorId === actor.userId) {
      return;
    }
    if (isArchiveToggle && isReviewerActor(actor)) {
      const ownerRole = await resolveOwnerRoleForArchive(
        this.prisma,
        actor,
        current.authorId,
      );
      if (canArchiveOwnedContent(actor, current.authorId, ownerRole)) {
        return;
      }
      throw new ForbiddenException(ACCESS_MESSAGES.ARCHIVE_HIERARCHY_FORBIDDEN);
    }
    throw new ForbiddenException(
      'Bạn chỉ có thể chỉnh sửa hoặc xóa dòng thời gian do chính mình tạo.',
    );
  }

  private emitTimelineUpdateEvents(params: {
    id: string;
    title: string;
    authorId: string | null;
    reviewerId?: string;
    archiveReason?: string;
    isSubmitting: boolean;
    isArchiving: boolean;
    isUnarchiving: boolean;
    reviewEvent: ContentReviewedPayload | null;
  }): void {
    const {
      id,
      title,
      authorId,
      reviewerId,
      archiveReason,
      isSubmitting,
      isArchiving,
      isUnarchiving,
      reviewEvent,
    } = params;
    if (isSubmitting) {
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.SUBMITTED, {
        kind: ReviewedContentKind.TIMELINE,
        contentId: id,
        title,
        authorId: authorId ?? reviewerId ?? null,
        linkUrl: '/review?tab=TIMELINE',
      });
    } else if (isArchiving || isUnarchiving) {
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED, {
        kind: ReviewedContentKind.TIMELINE,
        archived: isArchiving,
        contentId: id,
        title,
        authorId,
        actorId: reviewerId ?? null,
        reason: archiveReason?.trim() || null,
        linkUrl: '/authors?type=TIMELINE',
      } satisfies ContentArchiveChangedPayload);
    } else if (reviewEvent) {
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, reviewEvent);
    }
  }

  async update(
    id: string,
    dto: UpdateTimelineDto,
    actorOrReviewerId?: ContentActor | string,
  ) {
    const actor =
      typeof actorOrReviewerId === 'string' ? undefined : actorOrReviewerId;
    const reviewerId =
      typeof actorOrReviewerId === 'string'
        ? actorOrReviewerId
        : (actorOrReviewerId?.userId ?? undefined);
    const current = await this.prisma.timeline.findUnique({
      where: { id },
      select: {
        slug: true,
        topicId: true,
        status: true,
        authorId: true,
        title: true,
        rejectionReason: true,
        nodes: {
          select: { title: true, year: true, dateText: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
    if (!current) throw new NotFoundException(TIMELINE_MESSAGES.NOT_FOUND(id));
    await this.assertCanManageTimeline(current, actor, {
      method: HTTP_PATCH_METHOD,
      body: dto,
    });
    if (dto.slug && dto.slug !== current.slug)
      await this.assertSlugFree(dto.slug, id);
    const {
      nodes,
      rejectionReason,
      archiveReason,
      mapPins: _mapPins,
      territories: _territories,
      routes: _routes,
      ...rest
    } = dto;
    void _mapPins;
    void _territories;
    void _routes;
    await this.validateNodes(nodes);

    const isArchiving =
      current.status === ContentStatus.PUBLISHED &&
      rest.status === ContentStatus.ARCHIVED;
    const isUnarchiving =
      current.status === ContentStatus.ARCHIVED &&
      rest.status === ContentStatus.PUBLISHED;

    if (
      dto.status === ContentStatus.PUBLISHED &&
      current.status !== ContentStatus.PUBLISHED &&
      !isReviewerActor(actor)
    ) {
      throw new ForbiddenException(
        ACCESS_MESSAGES.EDITORIAL_PUBLISH_VIA_REVIEW,
      );
    }

    const effectiveTopicId =
      rest.topicId !== undefined ? rest.topicId : current.topicId;
    const effectiveStatus = rest.status ?? current.status;
    this.assertPublishable(effectiveStatus, effectiveTopicId);
    if (
      effectiveStatus === ContentStatus.PENDING_REVIEW ||
      effectiveStatus === ContentStatus.PUBLISHED
    ) {
      this.assertNodesHaveDateForReview(
        nodes !== undefined ? nodes : current.nodes,
      );
    }

    const isSubmitting =
      dto.status === ContentStatus.PENDING_REVIEW &&
      current.status !== ContentStatus.PENDING_REVIEW;
    const { nextRejectionReason, reviewEvent } = this.resolveReviewTransition(
      id,
      current,
      rest,
      rejectionReason,
      reviewerId,
      archiveReason,
    );

    const updateData: Prisma.TimelineUncheckedUpdateInput = {
      ...rest,
      ...(nextRejectionReason !== undefined
        ? { rejectionReason: nextRejectionReason }
        : {}),
    };

    await this.prisma.$transaction(async (tx) => {
      await tx.timeline.update({ where: { id }, data: updateData });
      if (nodes !== undefined) {
        await this.syncTimelineNodes(tx, id, nodes);
      }
    });

    this.emitTimelineUpdateEvents({
      id,
      title: rest.title ?? current.title,
      authorId: current.authorId,
      reviewerId,
      archiveReason,
      isSubmitting,
      isArchiving,
      isUnarchiving,
      reviewEvent,
    });

    await this.invalidatePublicCaches();
    return this.findOne(id);
  }

  async review(
    id: string,
    dto: ReviewTimelineDto,
    actorOrReviewerId?: ContentActor | string,
  ) {
    const reviewerId =
      typeof actorOrReviewerId === 'string'
        ? actorOrReviewerId
        : (actorOrReviewerId?.userId ?? undefined);
    const current = await this.prisma.timeline.findUnique({
      where: { id },
      select: {
        slug: true,
        topicId: true,
        status: true,
        authorId: true,
        title: true,
        nodes: {
          select: { title: true, year: true, dateText: true },
          orderBy: { displayOrder: 'asc' },
        },
      },
    });
    if (!current) throw new NotFoundException(TIMELINE_MESSAGES.NOT_FOUND(id));
    if (current.status !== ContentStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        'Chỉ duyệt được dòng thời gian đang ở trạng thái chờ duyệt.',
      );
    }
    if (reviewerId && current.authorId && current.authorId === reviewerId) {
      throw new ForbiddenException(
        'Không thể tự duyệt dòng thời gian do chính mình tạo.',
      );
    }

    if (dto.status === ReviewTimelineStatus.PUBLISHED) {
      this.assertPublishable(ContentStatus.PUBLISHED, current.topicId);
      this.assertNodesHaveDateForReview(current.nodes);
      await this.prisma.timeline.update({
        where: { id },
        data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
      });
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, {
        kind: ReviewedContentKind.TIMELINE,
        decision: ReviewDecision.APPROVED,
        contentId: id,
        title: current.title,
        authorId: current.authorId,
        reviewerId,
        reason: null,
        linkUrl: `/timelines/${id}`,
      });
      await this.invalidatePublicCaches();
      return this.findOne(id);
    }

    const trimmed = dto.rejectionReason?.trim() ?? '';
    if (!trimmed) {
      throw new BadRequestException('Vui lòng nhập lý do từ chối.');
    }
    await this.prisma.timeline.update({
      where: { id },
      data: { status: ContentStatus.REJECTED, rejectionReason: trimmed },
    });
    this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, {
      kind: ReviewedContentKind.TIMELINE,
      decision: ReviewDecision.REJECTED,
      contentId: id,
      title: current.title,
      authorId: current.authorId,
      reviewerId,
      reason: trimmed,
      linkUrl: `/timelines/${id}`,
    });
    await this.invalidatePublicCaches();
    return this.findOne(id);
  }

  private resolveReviewTransition(
    id: string,
    current: {
      status: ContentStatus;
      authorId: string | null;
      title: string;
    },
    data: { status?: ContentStatus; title?: string },
    rejectionReason: string | null | undefined,
    reviewerId?: string,
    archiveReason?: string | null,
  ): {
    nextRejectionReason: string | null | undefined;
    reviewEvent: ContentReviewedPayload | null;
  } {
    // Tái sử dụng cột rejectionReason để lưu lý do lưu trữ (0 migration).
    if (
      current.status === ContentStatus.PUBLISHED &&
      data.status === ContentStatus.ARCHIVED
    ) {
      return {
        nextRejectionReason: archiveReason?.trim() || null,
        reviewEvent: null,
      };
    }
    const trimmedReason = rejectionReason?.trim() || null;
    const isPending = current.status === ContentStatus.PENDING_REVIEW;

    if (
      isPending &&
      (data.status === ContentStatus.DRAFT ||
        data.status === ContentStatus.REJECTED)
    ) {
      return {
        nextRejectionReason: trimmedReason,
        reviewEvent: {
          kind: ReviewedContentKind.TIMELINE,
          decision: ReviewDecision.REJECTED,
          contentId: id,
          title: data.title ?? current.title,
          authorId: current.authorId,
          reviewerId,
          reason: trimmedReason,
          linkUrl: `/timelines/${id}`,
        },
      };
    }

    if (isPending && data.status === ContentStatus.PUBLISHED) {
      return {
        nextRejectionReason: null,
        reviewEvent: {
          kind: ReviewedContentKind.TIMELINE,
          decision: ReviewDecision.APPROVED,
          contentId: id,
          title: data.title ?? current.title,
          authorId: current.authorId,
          reviewerId,
          reason: null,
          linkUrl: `/timelines/${id}`,
        },
      };
    }

    if (
      (data.status === ContentStatus.PENDING_REVIEW ||
        data.status === ContentStatus.PUBLISHED) &&
      data.status !== current.status
    ) {
      return { nextRejectionReason: null, reviewEvent: null };
    }

    return {
      nextRejectionReason:
        rejectionReason !== undefined ? trimmedReason : undefined,
      reviewEvent: null,
    };
  }

  private buildNodeBaseData(n: TimelineNodeInputDto, displayOrder: number) {
    return {
      title: n.title,
      description: n.description ?? null,
      imageUrl: n.imageUrl ?? null,
      dateText: n.dateText ?? null,
      year: n.year ?? null,
      month: n.month ?? null,
      day: n.day ?? null,
      endYear: n.endYear ?? null,
      displayOrder,
    };
  }

  private async replaceNodeArticles(
    tx: Prisma.TransactionClient,
    nodeId: string,
    articleIds: string[],
    clearExisting: boolean,
  ) {
    if (!tx.timelineNodeArticle) return;
    if (clearExisting) {
      await tx.timelineNodeArticle.deleteMany({ where: { nodeId } });
    }
    if (!articleIds.length) return;
    await tx.timelineNodeArticle.createMany({
      data: articleIds.map((articleId, displayOrder) => ({
        nodeId,
        articleId,
        displayOrder,
      })),
    });
  }

  private async syncTimelineNodes(
    tx: Prisma.TransactionClient,
    timelineId: string,
    nodes: TimelineNodeInputDto[],
  ) {
    const existingNodes = await tx.timelineNode.findMany({
      where: { timelineId },
      select: { id: true },
    });
    const existingIdSet = new Set(existingNodes.map((node) => node.id));
    const keptIds = [
      ...new Set(
        nodes
          .map((n) => n.id)
          .filter((nodeId): nodeId is string =>
            Boolean(nodeId && existingIdSet.has(nodeId)),
          ),
      ),
    ];

    await tx.timelineNode.deleteMany({
      where: {
        timelineId,
        ...(keptIds.length ? { id: { notIn: keptIds } } : {}),
      },
    });

    const updatedIds = new Set<string>();
    for (let i = 0; i < nodes.length; i += 1) {
      const n = nodes[i];
      const baseData = this.buildNodeBaseData(n, i);
      const articleIds = this.resolveNodeArticleIds(n);

      if (n.id && existingIdSet.has(n.id) && !updatedIds.has(n.id)) {
        updatedIds.add(n.id);
        await tx.timelineNode.update({ where: { id: n.id }, data: baseData });
        await this.replaceNodeArticles(tx, n.id, articleIds, true);
      } else {
        const newNodeId = randomUUID();
        await tx.timelineNode.create({
          data: { id: newNodeId, timelineId, ...baseData },
        });
        await this.replaceNodeArticles(tx, newNodeId, articleIds, false);
      }
    }
  }

  async remove(id: string, actor?: ContentActor) {
    const existing = await this.findOne(id);
    await this.assertCanManageTimeline(existing, actor, {
      method: HTTP_DELETE_METHOD,
    });
    if (existing.status === ContentStatus.PUBLISHED) {
      throw new ConflictException(TIMELINE_MESSAGES.CANNOT_DELETE_PUBLISHED);
    }
    await this.prisma.timeline.delete({ where: { id } });
    await this.invalidatePublicCaches();
    return { success: true };
  }

  private resolveNodeArticleIds(n: TimelineNodeInputDto): string[] {
    if (n.articleIds !== undefined) {
      return [...new Set(n.articleIds.filter((v): v is string => Boolean(v)))];
    }
    return n.articleId ? [n.articleId] : [];
  }

  private toNodeCreateInput(n: TimelineNodeInputDto, index: number) {
    const ids = this.resolveNodeArticleIds(n);
    return {
      title: n.title,
      description: n.description ?? null,
      imageUrl: n.imageUrl ?? null,
      dateText: n.dateText ?? null,
      year: n.year ?? null,
      month: n.month ?? null,
      day: n.day ?? null,
      endYear: n.endYear ?? null,
      displayOrder: index,
      ...(ids.length
        ? {
            articles: {
              create: ids.map((articleId, displayOrder) => ({
                articleId,
                displayOrder,
              })),
            },
          }
        : {}),
    };
  }

  private validateNodeSchedule(node: TimelineNodeInputDto, index: number) {
    const order = index + 1;
    validateHistoricalYearRange(node.year, node.endYear);
    if (node.endYear != null && node.year == null) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.END_YEAR_REQUIRES_START_YEAR(order),
      );
    }
    if ((node.month != null || node.day != null) && node.year == null) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.DATE_PART_REQUIRES_YEAR(order),
      );
    }
    if (node.day != null && node.month == null) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.DAY_REQUIRES_MONTH(order),
      );
    }
    if (
      node.month != null &&
      node.day != null &&
      node.day > getMaxDaysInMonth(node.month, node.year)
    ) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.INVALID_DAY_FOR_MONTH(order, node.month, node.day),
      );
    }
  }

  private async validateNodes(nodes?: TimelineNodeInputDto[]) {
    if (!nodes?.length) return;
    nodes.forEach((n, index) => this.validateNodeSchedule(n, index));
    const articleIds = [
      ...new Set(nodes.flatMap((n) => this.resolveNodeArticleIds(n))),
    ];
    if (articleIds.length) {
      const found = await this.prisma.article.count({
        where: { id: { in: articleIds } },
      });
      if (found !== articleIds.length)
        throw new BadRequestException(TIMELINE_MESSAGES.ARTICLE_NOT_FOUND);
    }
  }

  private async slugExists(slug: string, exceptId?: string) {
    const found = await this.prisma.timeline.findUnique({
      where: { slug },
      select: { id: true },
    });
    return Boolean(found && found.id !== exceptId);
  }

  private async assertSlugFree(slug: string, exceptId?: string) {
    if (await this.slugExists(slug, exceptId)) {
      throw new ConflictException(TIMELINE_MESSAGES.SLUG_CONFLICT(slug));
    }
    return slug;
  }

  /** Timeline PENDING_REVIEW / PUBLISHED luôn phải có Topic, để `periodSlugOf` ở trang công khai luôn khớp được. */
  private assertPublishable(
    status: ContentStatus | undefined,
    topicId: string | null | undefined,
  ) {
    if (
      (status === ContentStatus.PENDING_REVIEW ||
        status === ContentStatus.PUBLISHED) &&
      !topicId
    ) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.TOPIC_REQUIRED_FOR_PUBLISH,
      );
    }
  }

  private assertNodesHaveDateForReview(
    nodes?: ReadonlyArray<{
      title: string;
      year?: number | null;
      dateText?: string | null;
    }>,
  ) {
    if (!nodes?.length) return;
    const missingLabels: string[] = [];
    nodes.forEach((node, idx) => {
      const hasYear =
        node.year !== null && node.year !== undefined && node.year !== 0;
      const hasDateText = Boolean(node.dateText?.trim());
      if (!hasYear && !hasDateText) {
        const trimmedTitle = node.title?.trim();
        missingLabels.push(
          trimmedTitle
            ? `Mốc #${idx + 1} "${trimmedTitle}"`
            : `Mốc #${idx + 1}`,
        );
      }
    });
    if (!missingLabels.length) return;
    const preview = missingLabels.slice(0, 3).join(', ');
    const extraCount = missingLabels.length - 3;
    const summary =
      extraCount > 0 ? `${preview} và ${extraCount} mốc khác` : preview;
    throw new BadRequestException(
      TIMELINE_MESSAGES.NODE_DATE_REQUIRED_FOR_REVIEW(summary),
    );
  }
}
