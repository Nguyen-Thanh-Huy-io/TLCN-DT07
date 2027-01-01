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
import {
  AUTHOR_FOLLOW_EVENTS,
  AuthorPublishedContentType,
  type AuthorPublishedPayload,
} from '../common/constants/follow-events.constant';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewDecision,
  ReviewedContentKind,
  type ContentArchiveChangedPayload,
  type ContentReviewedPayload,
} from '../common/constants/content-review-events.constant';
import { ROLE_GROUPS } from '../common/access/access.constant';
import {
  assertCanReadManagedContent,
  buildManagedContentVisibilityWhere,
  type ContentActor,
} from '../common/access/content-ownership.policy';
import { PrismaService } from '../common/services/prisma.service';
import {
  loadAuthorProfiles,
  UNKNOWN_AUTHOR,
} from '../common/utils/author-names';
import { SlugService } from '../common/services/slug.service';
import { RedisService } from '../common/services/redis.service';
import { TAG_CONFIG } from '../tag/tag.constant';
import { validateHistoricalYearRange } from '../common/utils/historical-date.parser';
import {
  CreateArticleDto,
  QueryArticleDto,
  ReviewArticleDto,
  UpdateArticleDto,
} from './dto/article.dto';
import { PUBLIC_LANDING_CACHE_KEY } from '../common/constants/cache-keys.constant';
import { invalidateAllPublicCaches } from '../public-content/public-ttl-cache';
import { extractMetadataArticleIds } from '../timeline/dto/timeline-map-pin.dto';
import { toArticleMetadataJson } from './article-metadata';

export interface ArticleUsageSummary {
  timelineNodeCount: number;
  mapPinCount: number;
}

export const ARTICLE_MESSAGES = {
  NOT_FOUND: (id: string) => `Không tìm thấy bài viết ${id}`,
  SLUG_CONFLICT: (slug: string) =>
    `Đường dẫn "${slug}" đã được dùng cho bài viết khác`,
  CATEGORY_NOT_FOUND: 'Chuyên mục không tồn tại',
  TAG_NOT_FOUND: 'Có tag không tồn tại',
} as const;

/** Mốc timeline (đủ để biết năm + thuộc dòng thời gian nào). */
const NODE_REF_SELECT = {
  id: true,
  title: true,
  description: true,
  dateText: true,
  year: true,
  month: true,
  day: true,
  endYear: true,
  timeline: { select: { id: true, title: true, slug: true } },
} satisfies Prisma.TimelineNodeSelect;

/** Include dùng chung cho danh sách & chi tiết (category + topic + tag). */
const ARTICLE_INCLUDE = {
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      icon: true,
      parentId: true,
    },
  },
  topic: { select: { id: true, name: true, slug: true } },
  articleTags: {
    include: { tag: { select: { id: true, name: true, colorHex: true } } },
  },
} satisfies Prisma.ArticleInclude;

type ArticleRow = Prisma.ArticleGetPayload<{ include: typeof ARTICLE_INCLUDE }>;

/** Phẳng hoá articleTags → tags + tagIds (tagIds khớp payload của API cập nhật / bản sửa). */
function present<T extends Pick<ArticleRow, 'articleTags'>>(row: T) {
  const { articleTags, ...rest } = row;
  const tags = articleTags.map((at) => at.tag);
  return { ...rest, tags, tagIds: tags.map((t) => t.id) };
}

@Injectable()
export class ArticleService {
  private readonly logger = new Logger(ArticleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly slugService: SlugService,
    private readonly redis: RedisService,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  private async invalidatePublicCaches(): Promise<void> {
    invalidateAllPublicCaches();
    if (typeof this.redis?.del !== 'function') return;
    try {
      await this.redis.del(PUBLIC_LANDING_CACHE_KEY);
    } catch (err) {
      this.logger.warn(
        `Không xóa được cache Redis key=${PUBLIC_LANDING_CACHE_KEY}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async loadUsageSummaries(
    articleIds: readonly string[],
    knownNodeCounts?: ReadonlyMap<string, number>,
  ): Promise<Map<string, ArticleUsageSummary>> {
    const uniqueIds = [...new Set(articleIds.filter(Boolean))];
    const summaryMap = new Map<string, ArticleUsageSummary>();
    for (const id of uniqueIds) {
      summaryMap.set(id, {
        timelineNodeCount: knownNodeCounts?.get(id) ?? 0,
        mapPinCount: 0,
      });
    }
    if (uniqueIds.length === 0) return summaryMap;

    const tasks: Promise<void>[] = [];
    if (
      !knownNodeCounts &&
      typeof this.prisma.timelineNodeArticle?.groupBy === 'function'
    ) {
      tasks.push(
        this.prisma.timelineNodeArticle
          .groupBy({
            by: ['articleId'],
            where: { articleId: { in: uniqueIds } },
            _count: { _all: true },
          })
          .then((groups) => {
            for (const g of groups) {
              const entry = summaryMap.get(g.articleId);
              if (entry) entry.timelineNodeCount = g._count?._all ?? 0;
            }
          }),
      );
    }
    if (typeof this.prisma.historicalMapPin?.findMany === 'function') {
      tasks.push(
        this.prisma.historicalMapPin
          .findMany({
            where: {
              OR: [
                { articleId: { in: uniqueIds } },
                ...uniqueIds.map((aid) => ({
                  metadata: { path: ['articleIds'], array_contains: aid },
                })),
              ],
            },
            select: { id: true, articleId: true, metadata: true },
          })
          .then((pinRows) => {
            for (const pin of pinRows) {
              const referencedIds = new Set<string>();
              if (pin.articleId) referencedIds.add(pin.articleId);
              for (const aid of extractMetadataArticleIds(pin.metadata)) {
                referencedIds.add(aid);
              }
              for (const aid of referencedIds) {
                const entry = summaryMap.get(aid);
                if (entry) entry.mapPinCount += 1;
              }
            }
          }),
      );
    }
    if (tasks.length > 0) await Promise.all(tasks);
    return summaryMap;
  }

  private emitAuthorContentPublished(
    authorId: string | null | undefined,
    title: string,
    slug: string,
  ): void {
    if (!this.eventEmitter || !authorId) return;
    const payload: AuthorPublishedPayload = {
      authorId,
      contentType: AuthorPublishedContentType.ARTICLE,
      title,
      slug,
    };
    this.eventEmitter.emit(AUTHOR_FOLLOW_EVENTS.CONTENT_PUBLISHED, payload);
  }

  /** Danh sách Tag được cache kèm số bài dùng tag — đổi tag của bài thì phải xoá. */
  private async clearTagCache(): Promise<void> {
    await this.redis.deleteByPattern(TAG_CONFIG.TAG_CACHE_PATTERN);
  }

  /** Gom topicId và toàn bộ topicId con/cháu (duyệt đệ quy không giới hạn độ sâu). */
  private async collectTopicSubtreeIds(rootTopicId: string): Promise<string[]> {
    const allTopics = await this.prisma.topic.findMany({
      select: { id: true, parentId: true },
    });
    const childrenMap = new Map<string, string[]>();
    for (const t of allTopics) {
      if (t.parentId) {
        const list = childrenMap.get(t.parentId) ?? [];
        list.push(t.id);
        childrenMap.set(t.parentId, list);
      }
    }
    const collected = new Set<string>();
    const visit = (id: string) => {
      if (collected.has(id)) return;
      collected.add(id);
      for (const childId of childrenMap.get(id) ?? []) {
        visit(childId);
      }
    };
    visit(rootTopicId);
    return [...collected];
  }

  async findAll(query: QueryArticleDto, actor?: ContentActor) {
    const {
      page = 1,
      limit = 20,
      search,
      categoryId,
      topicId,
      tagId,
      status,
      featured,
      sort,
      mineOnly,
    } = query;
    const topicIds = topicId
      ? await this.collectTopicSubtreeIds(topicId)
      : null;
    const visibility = buildManagedContentVisibilityWhere(actor, mineOnly);
    const where: Prisma.ArticleWhereInput = {
      ...(categoryId ? { categoryId } : {}),
      ...(topicIds ? { topicId: { in: topicIds } } : {}),
      ...(tagId ? { articleTags: { some: { tagId } } } : {}),
      ...(status ? { status } : {}),
      ...(featured ? { isFeatured: true } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { summary: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(visibility ? { AND: [visibility] } : {}),
    };
    const orderBy: Prisma.ArticleOrderByWithRelationInput[] =
      sort === 'year'
        ? [{ startYear: { sort: 'asc', nulls: 'last' } }, { title: 'asc' }]
        : sort === 'title'
          ? [{ title: 'asc' }]
          : [{ updatedAt: 'desc' }];

    const [rows, total] = await Promise.all([
      this.prisma.article.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        omit: { contentBlocks: true, metadata: true },
        include: ARTICLE_INCLUDE,
      }),
      this.prisma.article.count({ where }),
    ]);
    const rowIds = rows.map((r) => r.id);
    const [profileOf, usageMap] = await Promise.all([
      loadAuthorProfiles(
        this.prisma,
        rows.map((r) => r.createdBy),
      ),
      this.loadUsageSummaries(rowIds),
    ]);
    return {
      items: rows.map((row) => {
        const profile = profileOf(row.createdBy);
        return {
          ...present(row),
          creatorName: profile?.displayName || UNKNOWN_AUTHOR,
          creatorRole: profile?.role ?? null,
          usageSummary: usageMap.get(row.id) ?? {
            timelineNodeCount: 0,
            mapPinCount: 0,
          },
        };
      }),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string, actor?: ContentActor) {
    const row = await this.prisma.article.findUnique({
      where: { id },
      include: {
        ...ARTICLE_INCLUDE,
        timelineNodeLinks: {
          orderBy: { displayOrder: 'asc' },
          include: {
            node: { select: NODE_REF_SELECT },
          },
        },
      },
    });
    if (!row) throw new NotFoundException(ARTICLE_MESSAGES.NOT_FOUND(id));
    assertCanReadManagedContent(
      { status: row.status, createdBy: row.createdBy },
      actor,
    );
    const { timelineNodeLinks, ...rest } = row;
    const nodeLinks = timelineNodeLinks ?? [];
    const [{ reviewerName, creatorRole }, usageMap] = await Promise.all([
      this.resolveReviewAndCreator(row.id, row.approvedBy, row.createdBy),
      this.loadUsageSummaries([row.id], new Map([[row.id, nodeLinks.length]])),
    ]);
    return {
      ...present({
        ...rest,
        timelineNodes: nodeLinks.map((link) => link.node),
      }),
      reviewerName,
      creatorRole,
      usageSummary: usageMap.get(row.id) ?? {
        timelineNodeCount: nodeLinks.length,
        mapPinCount: 0,
      },
    };
  }

  private async resolveReviewAndCreator(
    contentId: string,
    approvedBy?: string | null,
    createdBy?: string | null,
  ): Promise<{ reviewerName: string | null; creatorRole: string | null }> {
    let reviewerId: string | null = approvedBy ?? null;
    if (
      !reviewerId &&
      typeof this.prisma.contentRevision?.findFirst === 'function'
    ) {
      const latestRevision = await this.prisma.contentRevision.findFirst({
        where: {
          contentType: ReviewedContentKind.ARTICLE,
          contentId,
          reviewerId: { not: null },
        },
        orderBy: { reviewedAt: 'desc' },
        select: { reviewerId: true },
      });
      reviewerId = latestRevision?.reviewerId ?? null;
    }
    const ids = [reviewerId, createdBy].filter((v): v is string => Boolean(v));
    if (
      ids.length === 0 ||
      typeof this.prisma.authUser?.findMany !== 'function'
    ) {
      return { reviewerName: null, creatorRole: null };
    }
    const profileOf = await loadAuthorProfiles(this.prisma, ids);
    return {
      reviewerName: reviewerId
        ? (profileOf(reviewerId)?.displayName ?? null)
        : null,
      creatorRole: createdBy ? (profileOf(createdBy)?.role ?? null) : null,
    };
  }

  private isSuperAdmin(role?: string): boolean {
    return Boolean(
      role && (ROLE_GROUPS.SUPERADMIN as readonly string[]).includes(role),
    );
  }

  async create(dto: CreateArticleDto, authorId?: string, actorRole?: string) {
    const { tagIds, metadata, isFeatured, ...data } = dto;
    await this.validate(dto);
    const slug = dto.slug
      ? await this.assertSlugFree(dto.slug)
      : await this.slugService.generateUnique(dto.title, (s) =>
          this.slugExists(s),
        );

    const created = await this.prisma.article.create({
      data: {
        ...data,
        isFeatured: this.isSuperAdmin(actorRole) ? Boolean(isFeatured) : false,
        slug,
        contentBlocks: (data.contentBlocks ?? []) as Prisma.InputJsonValue,
        metadata: toArticleMetadataJson(metadata),
        createdBy: authorId ?? null,
        publishedAt:
          data.status === ContentStatus.PUBLISHED ? new Date() : null,
        articleTags: tagIds?.length
          ? { create: [...new Set(tagIds)].map((tagId) => ({ tagId })) }
          : undefined,
      },
    });
    if (tagIds?.length) await this.clearTagCache();
    await this.invalidatePublicCaches();
    if (created.status === ContentStatus.PENDING_REVIEW) {
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.SUBMITTED, {
        kind: ReviewedContentKind.ARTICLE,
        contentId: created.id,
        title: created.title,
        authorId: created.createdBy,
        linkUrl: '/review?tab=ARTICLE',
      });
    } else if (created.status === ContentStatus.PUBLISHED) {
      this.emitAuthorContentPublished(
        created.createdBy,
        created.title,
        created.slug,
      );
    }
    return this.findOne(created.id);
  }

  private emitArticleUpdateEvents(params: {
    updated: {
      id: string;
      title: string;
      slug: string;
      createdBy: string | null;
    };
    authorId: string | null;
    actorId?: string;
    archiveReason?: string;
    becomesPendingReview: boolean;
    isArchiving: boolean;
    isUnarchiving: boolean;
    becomesPublished: boolean;
  }): void {
    const {
      updated,
      authorId,
      actorId,
      archiveReason,
      becomesPendingReview,
      isArchiving,
      isUnarchiving,
      becomesPublished,
    } = params;
    if (becomesPendingReview) {
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.SUBMITTED, {
        kind: ReviewedContentKind.ARTICLE,
        contentId: updated.id,
        title: updated.title,
        authorId: updated.createdBy,
        linkUrl: '/review?tab=ARTICLE',
      });
    } else if (isArchiving || isUnarchiving) {
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED, {
        kind: ReviewedContentKind.ARTICLE,
        archived: isArchiving,
        contentId: updated.id,
        title: updated.title,
        authorId,
        actorId: actorId ?? null,
        reason: archiveReason?.trim() || null,
        linkUrl: isArchiving
          ? '/authors?type=ARTICLE'
          : `/bai-viet/${updated.slug}`,
      } satisfies ContentArchiveChangedPayload);
    } else if (becomesPublished) {
      this.emitAuthorContentPublished(
        updated.createdBy,
        updated.title,
        updated.slug,
      );
    }
  }

  async update(
    id: string,
    dto: UpdateArticleDto,
    actorRole?: string,
    actorId?: string,
  ) {
    const current = await this.prisma.article.findUnique({ where: { id } });
    if (!current) throw new NotFoundException(ARTICLE_MESSAGES.NOT_FOUND(id));
    const normalizedDto = { ...dto, status: dto.status ?? current.status };
    await this.validate({
      ...normalizedDto,
      startYear:
        normalizedDto.startYear !== undefined
          ? normalizedDto.startYear
          : current.startYear,
      endYear:
        normalizedDto.endYear !== undefined
          ? normalizedDto.endYear
          : current.endYear,
    });
    if (normalizedDto.slug && normalizedDto.slug !== current.slug)
      await this.assertSlugFree(normalizedDto.slug, id);

    const {
      tagIds,
      contentBlocks,
      metadata,
      isFeatured,
      archiveReason,
      ...data
    } = normalizedDto;
    const canManageFeatured = this.isSuperAdmin(actorRole);
    const isArchiving =
      current.status === ContentStatus.PUBLISHED &&
      data.status === ContentStatus.ARCHIVED;
    const isUnarchiving =
      current.status === ContentStatus.ARCHIVED &&
      data.status === ContentStatus.PUBLISHED;
    const becomesPublished =
      data.status === ContentStatus.PUBLISHED &&
      current.status !== ContentStatus.PUBLISHED;
    const becomesPendingReview =
      data.status === ContentStatus.PENDING_REVIEW &&
      current.status !== ContentStatus.PENDING_REVIEW;

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.article.update({
        where: { id },
        data: {
          ...data,
          ...(canManageFeatured && isFeatured !== undefined
            ? { isFeatured }
            : {}),
          ...(contentBlocks !== undefined
            ? { contentBlocks: contentBlocks as Prisma.InputJsonValue }
            : {}),
          ...(metadata !== undefined
            ? { metadata: toArticleMetadataJson(metadata) }
            : {}),
          ...(isArchiving
            ? { rejectionReason: archiveReason?.trim() || null }
            : becomesPublished
              ? { publishedAt: new Date(), rejectionReason: null }
              : becomesPendingReview
                ? { rejectionReason: null }
                : {}),
        },
      });
      if (tagIds !== undefined) {
        await tx.articleTag.deleteMany({ where: { articleId: id } });
        if (tagIds.length) {
          await tx.articleTag.createMany({
            data: [...new Set(tagIds)].map((tagId) => ({
              articleId: id,
              tagId,
            })),
          });
        }
      }
      return saved;
    });
    if (tagIds !== undefined) await this.clearTagCache();
    await this.invalidatePublicCaches();
    if (updated) {
      this.emitArticleUpdateEvents({
        updated,
        authorId: current.createdBy,
        actorId,
        archiveReason,
        becomesPendingReview,
        isArchiving,
        isUnarchiving,
        becomesPublished,
      });
    }
    return this.findOne(id);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.article.delete({ where: { id } });
    await this.clearTagCache();
    await this.invalidatePublicCaches();
    return { success: true };
  }

  async setFeatured(id: string, isFeatured: boolean) {
    const current = await this.prisma.article.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!current) throw new NotFoundException(ARTICLE_MESSAGES.NOT_FOUND(id));
    await this.prisma.article.update({
      where: { id },
      data: { isFeatured },
    });
    await this.invalidatePublicCaches();
    return this.findOne(id);
  }

  async review(id: string, dto: ReviewArticleDto, reviewerUserId?: string) {
    const current = await this.prisma.article.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        createdBy: true,
      },
    });
    if (!current) throw new NotFoundException(ARTICLE_MESSAGES.NOT_FOUND(id));

    if (current.status !== ContentStatus.PENDING_REVIEW) {
      throw new ForbiddenException(
        'Chỉ duyệt được bài viết đang ở trạng thái chờ duyệt (PENDING_REVIEW).',
      );
    }
    if (reviewerUserId && current.createdBy === reviewerUserId) {
      throw new ForbiddenException(
        'Người tạo không được tự duyệt bài viết của chính mình.',
      );
    }
    if (dto.status === ContentStatus.REJECTED && !dto.rejectionReason?.trim()) {
      throw new BadRequestException('Vui lòng nhập lý do từ chối bài viết.');
    }

    const updated = await this.prisma.article.update({
      where: { id },
      data: {
        status: dto.status,
        approvedBy: reviewerUserId || null,
        publishedAt: dto.status === ContentStatus.PUBLISHED ? new Date() : null,
        rejectionReason:
          dto.status === ContentStatus.REJECTED
            ? dto.rejectionReason?.trim()
            : null,
      },
    });
    await this.invalidatePublicCaches();

    this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, {
      kind: ReviewedContentKind.ARTICLE,
      decision:
        updated.status === ContentStatus.PUBLISHED
          ? ReviewDecision.APPROVED
          : ReviewDecision.REJECTED,
      contentId: updated.id,
      title: updated.title,
      authorId: updated.createdBy,
      reviewerId: reviewerUserId ?? null,
      reason: updated.rejectionReason,
      linkUrl: `/articles/${updated.id}`,
    } satisfies ContentReviewedPayload);
    if (updated.status === ContentStatus.PUBLISHED) {
      this.emitAuthorContentPublished(
        updated.createdBy,
        updated.title,
        updated.slug,
      );
    }
    return this.findOne(updated.id);
  }

  private async validate(dto: Partial<CreateArticleDto>) {
    validateHistoricalYearRange(dto.startYear, dto.endYear);
    if (dto.categoryId) {
      const found = await this.prisma.category.count({
        where: { id: dto.categoryId },
      });
      if (!found)
        throw new BadRequestException(ARTICLE_MESSAGES.CATEGORY_NOT_FOUND);
    }
    if (dto.tagIds?.length) {
      const unique = [...new Set(dto.tagIds)];
      const found = await this.prisma.tag.count({
        where: { id: { in: unique } },
      });
      if (found !== unique.length)
        throw new BadRequestException(ARTICLE_MESSAGES.TAG_NOT_FOUND);
    }
  }

  private async slugExists(slug: string, exceptId?: string) {
    const found = await this.prisma.article.findUnique({
      where: { slug },
      select: { id: true },
    });
    return Boolean(found && found.id !== exceptId);
  }

  private async assertSlugFree(slug: string, exceptId?: string) {
    if (await this.slugExists(slug, exceptId)) {
      throw new ConflictException(ARTICLE_MESSAGES.SLUG_CONFLICT(slug));
    }
    return slug;
  }
}
