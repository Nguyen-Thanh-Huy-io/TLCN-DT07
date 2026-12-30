import { Injectable, NotFoundException } from '@nestjs/common';
import { ContentStatus, Prisma } from '@prisma/client';
import { PRIMARY_TIMELINE_ORDER_BY } from '../common/constants/timeline-order.constant';
import { PrismaService } from '../common/services/prisma.service';
import { buildDateLabel, buildNodeDateLabel } from './public-content.mapper';
import { PUBLIC_CACHE_KEYS, PublicTtlCache } from './public-ttl-cache';

export interface PublicSiblingTimeline {
  id: string;
  slug: string;
  title: string;
  displayOrder: number;
}

export interface PublicTimelinesQueryOptions {
  summary?: boolean;
  rootTopicId?: string;
  nodeLimit?: number;
}

export interface PublicTimelineSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  coverImageUrl: string | null;
  displayOrder: number;
  topicId: string | null;
  topic: {
    id: string;
    name: string;
    slug: string;
    eyebrow: string | null;
    displayOrder: number;
    parentId: string | null;
  } | null;
  nodeCount: number;
  mapPinCount: number;
  mapTerritoryCount: number;
  minYear: number | null;
  maxYear: number | null;
  nodes: [];
}

interface TimelineTerritoryCountRow {
  id: string;
  territory_count: number | bigint;
}

interface TopicRelationRow {
  id: string;
  parentId: string | null;
}

const PUBLISHED = ContentStatus.PUBLISHED;
const PUBLISHED_TIMELINE_WHERE = {
  status: PUBLISHED,
  OR: [{ topicId: null }, { topic: { status: PUBLISHED } }],
};
export const MAX_PREVIEW_NODES_PER_TIMELINE = 15;
export const MAX_TIMELINE_NODE_LIMIT = 100;
const MAX_PREVIEW_QUERY_BATCH = 900;

function normalizeNodeLimit(raw?: number): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return undefined;
  }
  const truncated = Math.trunc(raw);
  if (truncated <= 0) {
    return undefined;
  }
  return Math.min(truncated, MAX_TIMELINE_NODE_LIMIT);
}

const TIMELINE_LIST_ARTICLE_SELECT = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  status: true,
  coverImageUrl: true,
  dateText: true,
  startYear: true,
  endYear: true,
  topicId: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      icon: true,
      parentId: true,
    },
  },
  articleTags: {
    select: {
      tag: { select: { id: true, name: true, colorHex: true } },
    },
  },
} satisfies Prisma.ArticleSelect;

const TIMELINE_NODE_ARTICLE_SELECT = {
  ...TIMELINE_LIST_ARTICLE_SELECT,
  metadata: true,
} satisfies Prisma.ArticleSelect;

const TIMELINE_TOPIC_SELECT = {
  id: true,
  name: true,
  slug: true,
  eyebrow: true,
  displayOrder: true,
  parentId: true,
} satisfies Prisma.TopicSelect;

const TIMELINE_SUMMARY_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  coverImageUrl: true,
  displayOrder: true,
  topicId: true,
  topic: { select: TIMELINE_TOPIC_SELECT },
  _count: {
    select: {
      nodes: true,
      mapPins: { where: { isPublished: true } },
    },
  },
} satisfies Prisma.TimelineSelect;

const TIMELINE_LIST_INCLUDE = {
  topic: { select: TIMELINE_TOPIC_SELECT },
  nodes: {
    orderBy: { displayOrder: 'asc' },
    include: {
      articles: {
        orderBy: { displayOrder: 'asc' },
        include: { article: { select: TIMELINE_LIST_ARTICLE_SELECT } },
      },
    },
  },
} satisfies Prisma.TimelineInclude;

const TIMELINE_INCLUDE = {
  topic: { select: TIMELINE_TOPIC_SELECT },
  nodes: {
    orderBy: { displayOrder: 'asc' },
    include: {
      articles: {
        orderBy: { displayOrder: 'asc' },
        include: { article: { select: TIMELINE_NODE_ARTICLE_SELECT } },
      },
    },
  },
} satisfies Prisma.TimelineInclude;

type PublicTimelineListPayload = Prisma.TimelineGetPayload<{
  omit: { mapTerritories: true };
  include: typeof TIMELINE_LIST_INCLUDE;
}> & {
  _count?: { nodes: number };
};

type PublicTimelinePayload = Prisma.TimelineGetPayload<{
  omit: { mapTerritories: true };
  include: typeof TIMELINE_INCLUDE;
}>;

type PublicTimelineNodeUnion =
  | PublicTimelineListPayload['nodes'][number]
  | PublicTimelinePayload['nodes'][number];

type PublicTimelineNodeArticleLinkUnion =
  | PublicTimelineListPayload['nodes'][number]['articles'][number]
  | PublicTimelinePayload['nodes'][number]['articles'][number];

type TimelineListArticleRow = Prisma.ArticleGetPayload<{
  select: typeof TIMELINE_LIST_ARTICLE_SELECT;
}>;

type TimelineArticleRow = Prisma.ArticleGetPayload<{
  select: typeof TIMELINE_NODE_ARTICLE_SELECT;
}>;

function toPublicNodeArticle(a: TimelineListArticleRow | TimelineArticleRow) {
  const base = {
    id: a.id,
    slug: a.slug,
    title: a.title,
    summary: a.summary ?? null,
    coverImageUrl: a.coverImageUrl,
    dateText: a.dateText ?? null,
    startYear: a.startYear ?? null,
    endYear: a.endYear ?? null,
    dateLabel: buildDateLabel(a),
    category: a.category,
    tags: Array.isArray(a.articleTags) ? a.articleTags.map((at) => at.tag) : [],
  };
  return 'metadata' in a ? { ...base, metadata: a.metadata ?? null } : base;
}

function buildChildrenByParent(
  allTopics: readonly TopicRelationRow[],
): Map<string, string[]> {
  const childrenByParent = new Map<string, string[]>();
  for (const t of allTopics) {
    if (!t.parentId) continue;
    const list = childrenByParent.get(t.parentId) ?? [];
    list.push(t.id);
    childrenByParent.set(t.parentId, list);
  }
  return childrenByParent;
}

function collectDescendantTopicIds(
  rootId: string,
  childrenByParent: ReadonlyMap<string, string[]>,
): string[] {
  const visited = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const childId of childrenByParent.get(cur) ?? []) {
      if (!visited.has(childId)) {
        visited.add(childId);
        queue.push(childId);
      }
    }
  }
  return [...visited];
}

function aggregateTopicEnrichment(
  timelineTopicIds: string[],
  topicGroups: Array<{ topicId: string | null; _count: { id: number } }>,
  allTopics: TopicRelationRow[],
  previewRows: TimelineListArticleRow[],
): {
  branchCountByTopicId: Map<string, number>;
  previewByTopicId: Map<string, TimelineListArticleRow[]>;
} {
  const branchCountByTopicId = new Map<string, number>();
  const previewByTopicId = new Map<string, TimelineListArticleRow[]>();
  const directCounts = new Map<string, number>();

  for (const g of topicGroups) {
    if (g.topicId) directCounts.set(g.topicId, g._count.id);
  }

  const childrenByParent = buildChildrenByParent(allTopics);

  for (const tid of timelineTopicIds) {
    const branch = collectDescendantTopicIds(tid, childrenByParent);
    let sum = 0;
    for (const bid of branch) sum += directCounts.get(bid) ?? 0;
    branchCountByTopicId.set(tid, sum);
  }

  for (const row of previewRows) {
    if (!row.topicId) continue;
    const list = previewByTopicId.get(row.topicId) ?? [];
    if (list.length < MAX_PREVIEW_NODES_PER_TIMELINE) {
      list.push(row);
      previewByTopicId.set(row.topicId, list);
    }
  }

  return { branchCountByTopicId, previewByTopicId };
}

@Injectable()
export class PublicTimelineService {
  private readonly cache = new PublicTtlCache();

  constructor(private readonly prisma: PrismaService) {}

  async getTimelines(options?: PublicTimelinesQueryOptions) {
    if (options?.summary === true) {
      return this.cache.getOrLoad(PUBLIC_CACHE_KEYS.TIMELINES_SUMMARY, () =>
        this.fetchTimelineSummaries(),
      );
    }

    const rootTopicId = options?.rootTopicId?.trim() || undefined;
    const nodeLimit = normalizeNodeLimit(options?.nodeLimit);
    const cacheKey = rootTopicId
      ? PUBLIC_CACHE_KEYS.timelinesByRootTopic(rootTopicId, nodeLimit)
      : PUBLIC_CACHE_KEYS.timelinesAll(nodeLimit);
    return this.cache.getOrLoad(cacheKey, () =>
      this.fetchTimelines(rootTopicId, nodeLimit),
    );
  }

  private async fetchTimelineSummaries(): Promise<PublicTimelineSummary[]> {
    const [timelines, yearRanges, territoryCounts] = await Promise.all([
      this.prisma.timeline.findMany({
        where: PUBLISHED_TIMELINE_WHERE,
        orderBy: PRIMARY_TIMELINE_ORDER_BY,
        select: TIMELINE_SUMMARY_SELECT,
      }),
      this.loadTimelineNodeYearRanges(),
      this.loadTimelineTerritoryCounts(),
    ]);

    return timelines.map(({ _count, ...t }) => {
      const range = yearRanges.get(t.id);
      return {
        ...t,
        nodeCount: _count?.nodes ?? 0,
        mapPinCount: _count?.mapPins ?? 0,
        mapTerritoryCount: territoryCounts.get(t.id) ?? 0,
        minYear: range?.minYear ?? null,
        maxYear: range?.maxYear ?? null,
        nodes: [],
      };
    });
  }

  private async loadTimelineNodeYearRanges(): Promise<
    Map<string, { minYear: number | null; maxYear: number | null }>
  > {
    const result = new Map<
      string,
      { minYear: number | null; maxYear: number | null }
    >();
    if (typeof this.prisma.timelineNode?.groupBy !== 'function') {
      return result;
    }

    const rows = await this.prisma.timelineNode.groupBy({
      by: ['timelineId'],
      where: { timeline: { status: PUBLISHED } },
      _min: { year: true },
      _max: { year: true },
    });

    if (!Array.isArray(rows)) {
      return result;
    }

    for (const row of rows) {
      result.set(row.timelineId, {
        minYear: row._min?.year ?? null,
        maxYear: row._max?.year ?? null,
      });
    }
    return result;
  }

  private async loadTimelineTerritoryCounts(): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (typeof this.prisma.$queryRaw !== 'function') {
      return result;
    }

    const rows = await this.prisma.$queryRaw<TimelineTerritoryCountRow[]>`
      SELECT
        id,
        CASE
          WHEN jsonb_typeof(map_territories) = 'array' THEN jsonb_array_length(map_territories)
          WHEN jsonb_typeof(map_territories) = 'object'
            AND jsonb_typeof(map_territories->'territories') = 'array'
            THEN jsonb_array_length(map_territories->'territories')
          ELSE 0
        END::int AS territory_count
      FROM timelines
      WHERE status = ${PUBLISHED}::"ContentStatus"
        AND map_territories IS NOT NULL`;

    if (!Array.isArray(rows)) {
      return result;
    }

    for (const row of rows) {
      result.set(row.id, Number(row.territory_count) || 0);
    }
    return result;
  }

  private async fetchPublishedTopicRelations(): Promise<TopicRelationRow[]> {
    if (typeof this.prisma.topic?.findMany !== 'function') {
      return [];
    }
    const rows = await this.prisma.topic.findMany({
      where: { status: PUBLISHED },
      select: { id: true, parentId: true },
    });
    return Array.isArray(rows) ? rows : [];
  }

  private async fetchTimelines(rootTopicId?: string, nodeLimit?: number) {
    let prefetchedTopics: TopicRelationRow[] | undefined;
    let branchTopicIds: string[] | undefined;

    if (rootTopicId) {
      prefetchedTopics = await this.fetchPublishedTopicRelations();
      branchTopicIds = collectDescendantTopicIds(
        rootTopicId,
        buildChildrenByParent(prefetchedTopics),
      );
    }

    const listInclude =
      nodeLimit !== undefined
        ? {
            ...TIMELINE_LIST_INCLUDE,
            nodes: {
              ...TIMELINE_LIST_INCLUDE.nodes,
              take: nodeLimit,
            },
            _count: {
              select: { nodes: true },
            },
          }
        : TIMELINE_LIST_INCLUDE;

    const timelines = (await this.prisma.timeline.findMany({
      where: {
        ...PUBLISHED_TIMELINE_WHERE,
        ...(branchTopicIds ? { topicId: { in: branchTopicIds } } : {}),
      },
      orderBy: PRIMARY_TIMELINE_ORDER_BY,
      omit: { mapTerritories: true },
      include: listInclude,
    })) as PublicTimelineListPayload[];

    const enrichment = await this.loadTimelineTopicEnrichment(timelines, {
      prefetchedTopics,
      branchTopicIds,
    });

    return timelines.map((t) => {
      const mapped = this.toPublicTimeline(t);
      const topicId = t.topicId;
      if (!topicId) {
        return {
          ...mapped,
          previewArticles: [],
          totalTopicArticles: mapped.nodes.length,
        };
      }

      const coveredSlugs = new Set<string>();
      for (const n of mapped.nodes) {
        if (n.article?.slug) coveredSlugs.add(n.article.slug);
        for (const sub of n.articles ?? []) {
          if (sub.slug) coveredSlugs.add(sub.slug);
        }
      }

      const actualNodeCount = t._count?.nodes ?? mapped.nodes.length;
      const maxAllowedPreview =
        nodeLimit !== undefined
          ? Math.max(0, nodeLimit - mapped.nodes.length)
          : MAX_PREVIEW_NODES_PER_TIMELINE;
      const remainingSlots = Math.min(
        Math.max(0, MAX_PREVIEW_NODES_PER_TIMELINE - actualNodeCount),
        maxAllowedPreview,
      );
      const candidates = enrichment.previewByTopicId.get(topicId) ?? [];
      const previewArticles =
        remainingSlots > 0
          ? candidates
              .filter((c) => !coveredSlugs.has(c.slug))
              .slice(0, remainingSlots)
              .map(toPublicNodeArticle)
          : [];

      const totalTopicArticles = Math.max(
        enrichment.branchCountByTopicId.get(topicId) ?? 0,
        mapped.nodes.length + previewArticles.length,
      );

      return {
        ...mapped,
        previewArticles,
        totalTopicArticles,
      };
    });
  }

  async getTimelineBySlug(slug: string) {
    return this.cache.getOrLoad(PUBLIC_CACHE_KEYS.timelineBySlug(slug), () =>
      this.fetchTimelineBySlug(slug),
    );
  }

  private async fetchTimelineBySlug(slug: string) {
    const timeline = await this.prisma.timeline.findFirst({
      where: { slug, ...PUBLISHED_TIMELINE_WHERE },
      omit: { mapTerritories: true },
      include: TIMELINE_INCLUDE,
    });
    if (!timeline) {
      throw new NotFoundException(`Không tìm thấy dòng thời gian "${slug}"`);
    }
    const siblingTimelines = await this.loadSiblingTimelines(
      timeline.id,
      timeline.topicId,
    );
    return this.toPublicTimeline(timeline, siblingTimelines);
  }

  private async loadSiblingTimelines(
    timelineId: string,
    topicId: string | null | undefined,
  ): Promise<PublicSiblingTimeline[]> {
    if (!topicId || typeof this.prisma.timeline?.findMany !== 'function') {
      return [];
    }
    const rows = await this.prisma.timeline.findMany({
      where: {
        topicId,
        status: PUBLISHED,
        id: { not: timelineId },
      },
      orderBy: PRIMARY_TIMELINE_ORDER_BY,
      select: {
        id: true,
        slug: true,
        title: true,
        displayOrder: true,
      },
    });
    return Array.isArray(rows) ? rows : [];
  }

  private async loadTimelineTopicEnrichment(
    timelines: PublicTimelineListPayload[],
    scope?: {
      prefetchedTopics?: TopicRelationRow[];
      branchTopicIds?: string[];
    },
  ): Promise<{
    branchCountByTopicId: Map<string, number>;
    previewByTopicId: Map<string, TimelineListArticleRow[]>;
  }> {
    const branchCountByTopicId = new Map<string, number>();
    const previewByTopicId = new Map<string, TimelineListArticleRow[]>();

    const timelineTopicIds = [
      ...new Set(
        timelines
          .map((t) => t.topicId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    if (
      timelineTopicIds.length === 0 ||
      typeof this.prisma.article?.groupBy !== 'function' ||
      (!scope?.prefetchedTopics &&
        typeof this.prisma.topic?.findMany !== 'function')
    ) {
      return { branchCountByTopicId, previewByTopicId };
    }

    const needPreviewTopicIds = [
      ...new Set(
        timelines
          .filter((t) => {
            if (!t.topicId) return false;
            const totalNodes = t._count?.nodes ?? t.nodes.length;
            return totalNodes < MAX_PREVIEW_NODES_PER_TIMELINE;
          })
          .map((t) => t.topicId!),
      ),
    ];

    const [topicGroups, allTopics, previewRows] = await Promise.all([
      this.prisma.article.groupBy({
        by: ['topicId'],
        where: {
          status: PUBLISHED,
          topicId: scope?.branchTopicIds
            ? { in: scope.branchTopicIds }
            : { not: null },
        },
        _count: { id: true },
      }),
      scope?.prefetchedTopics !== undefined
        ? Promise.resolve(scope.prefetchedTopics)
        : this.fetchPublishedTopicRelations(),
      needPreviewTopicIds.length > 0
        ? this.prisma.article.findMany({
            where: {
              status: PUBLISHED,
              topicId: { in: needPreviewTopicIds },
              startYear: { not: null },
            },
            orderBy: [
              { isFeatured: 'desc' },
              { startYear: 'asc' },
              { title: 'asc' },
            ],
            take: MAX_PREVIEW_QUERY_BATCH,
            select: TIMELINE_LIST_ARTICLE_SELECT,
          })
        : Promise.resolve([] as TimelineListArticleRow[]),
    ]);

    return aggregateTopicEnrichment(
      timelineTopicIds,
      Array.isArray(topicGroups) ? topicGroups : [],
      Array.isArray(allTopics) ? allTopics : [],
      Array.isArray(previewRows) ? previewRows : [],
    );
  }

  private toPublicTimeline(
    timeline: PublicTimelineListPayload | PublicTimelinePayload,
    siblingTimelines?: PublicSiblingTimeline[],
  ) {
    const { nodes, ...rest } = timeline;
    const count = '_count' in rest && rest._count ? rest._count : undefined;
    const cleanedRest = { ...rest };
    if ('_count' in cleanedRest) {
      delete cleanedRest._count;
    }
    const typedNodes: readonly PublicTimelineNodeUnion[] = nodes;
    return {
      ...cleanedRest,
      ...(count && typeof count.nodes === 'number'
        ? { totalNodeCount: count.nodes }
        : {}),
      ...(siblingTimelines !== undefined ? { siblingTimelines } : {}),
      nodes: typedNodes.map(({ articles = [], ...node }) => {
        const articleLinks: readonly PublicTimelineNodeArticleLinkUnion[] =
          articles;
        const publishedArticles = articleLinks
          .map((link) => link.article)
          .filter((a) => a.status === PUBLISHED)
          .map(toPublicNodeArticle);
        const primaryArticle = publishedArticles[0] ?? null;
        return {
          ...node,
          dateLabel: buildNodeDateLabel(node),
          article: primaryArticle,
          articles: publishedArticles,
        };
      }),
    };
  }
}
