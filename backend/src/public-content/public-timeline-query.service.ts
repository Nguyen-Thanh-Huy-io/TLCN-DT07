import { Injectable, NotFoundException } from '@nestjs/common';
import { ContentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import {
  PublicTimelineCompareQueryDto,
  PublicTimelineNodesQueryDto,
  PublicTimelineNodesSearchQueryDto,
  TIMELINE_QUERY_LIMITS,
  TimelineCompareMode,
} from './dto/public-timeline-query.dto';
import { buildDateLabel, buildNodeDateLabel } from './public-content.mapper';

const PUBLISHED = ContentStatus.PUBLISHED;
const ID_SEPARATOR = ',';
const SORT_ASC = 'asc';
const TEXT_SEARCH_MODE = 'insensitive';
const TIMELINE_NOT_FOUND_MESSAGE = 'Không tìm thấy dòng thời gian';
const BCE_SUFFIX = 'TCN';
const YEAR_PREFIX = 'Năm';
const COMPARE_ROW_CAP = 5000;
const PUBLISHED_TIMELINE_WHERE: Prisma.TimelineWhereInput = {
  status: PUBLISHED,
  OR: [{ topicId: null }, { topic: { status: PUBLISHED } }],
};
const NODE_ORDER_BY: Prisma.TimelineNodeOrderByWithRelationInput[] = [
  { displayOrder: SORT_ASC },
  { id: SORT_ASC },
];
const SEARCH_ORDER_BY: Prisma.TimelineNodeOrderByWithRelationInput[] = [
  { year: { sort: SORT_ASC, nulls: 'last' } },
  { displayOrder: SORT_ASC },
];
const COMPARE_ORDER_BY: Prisma.TimelineNodeOrderByWithRelationInput[] = [
  { year: SORT_ASC },
  { displayOrder: SORT_ASC },
];

const NODE_ARTICLE_SELECT = {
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
    select: { id: true, name: true, slug: true, icon: true, parentId: true },
  },
  articleTags: {
    select: { tag: { select: { id: true, name: true, colorHex: true } } },
  },
} satisfies Prisma.ArticleSelect;

const NODE_ARTICLES_INCLUDE = {
  where: { article: { status: PUBLISHED } },
  orderBy: { displayOrder: SORT_ASC },
  include: { article: { select: NODE_ARTICLE_SELECT } },
} satisfies Prisma.TimelineNode$articlesArgs;

const SEARCH_TIMELINE_SELECT = {
  id: true,
  slug: true,
  title: true,
  topicId: true,
  topic: { select: { id: true, name: true, slug: true, parentId: true } },
} satisfies Prisma.TimelineSelect;

const COMPARE_NODE_SELECT = {
  id: true,
  title: true,
  description: true,
  imageUrl: true,
  dateText: true,
  year: true,
  month: true,
  day: true,
  endYear: true,
  timelineId: true,
  timeline: {
    select: {
      slug: true,
      title: true,
      topicId: true,
      topic: { select: { name: true } },
    },
  },
  articles: {
    where: { article: { status: PUBLISHED } },
    orderBy: { displayOrder: SORT_ASC },
    select: {
      article: {
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          coverImageUrl: true,
          dateText: true,
          startYear: true,
          endYear: true,
          category: { select: { name: true } },
        },
      },
    },
  },
} satisfies Prisma.TimelineNodeSelect;

type ArticleRow = Prisma.ArticleGetPayload<{
  select: typeof NODE_ARTICLE_SELECT;
}>;
type CompareNodeRow = Prisma.TimelineNodeGetPayload<{
  select: typeof COMPARE_NODE_SELECT;
}>;
type NodeRowBase = {
  dateText: string | null;
  year: number | null;
  month: number | null;
  day: number | null;
  endYear: number | null;
  articles: Array<{ article: ArticleRow }>;
};
type TopicRelationRow = { id: string; parentId: string | null };

export interface PublicTimelineNodeArticle {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  coverImageUrl: string | null;
  dateText: string | null;
  startYear: number | null;
  endYear: number | null;
  dateLabel: string | null;
  category: ArticleRow['category'];
  tags: Array<ArticleRow['articleTags'][number]['tag']>;
}

export type PublicTimelineNode<T extends NodeRowBase = NodeRowBase> = Omit<
  T,
  'articles'
> & {
  dateLabel: string | null;
  article: PublicTimelineNodeArticle | null;
  articles: PublicTimelineNodeArticle[];
};

export interface PublicTimelineCompareArticleItem {
  id: string;
  slug: string;
  title: string;
  categoryName: string | null;
  imageUrl: string | null;
  dateLabel: string | null;
  summary: string | null;
}

export interface PublicTimelineCompareNodeItem {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  year: number;
  endYear: number | null;
  dateText: string | null;
  dateLabel: string;
  timelineId: string;
  timelineSlug: string;
  timelineTitle: string;
  topicId: string | null;
  topicName: string | null;
  primaryArticleSlug: string | null;
  articleCount: number;
  articles: PublicTimelineCompareArticleItem[];
}

export interface PublicTimelineCompareRow {
  year: number;
  yearLabel: string;
  left: PublicTimelineCompareNodeItem[];
  right: PublicTimelineCompareNodeItem[];
}

function toPublicArticle(a: ArticleRow): PublicTimelineNodeArticle {
  return {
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
    tags: a.articleTags.map((at) => at.tag),
  };
}

function toPublicNode<T extends NodeRowBase>(row: T): PublicTimelineNode<T> {
  const { articles, ...node } = row;
  const published = articles.map((l) => toPublicArticle(l.article));
  return {
    ...node,
    dateLabel: buildNodeDateLabel(node),
    article: published[0] ?? null,
    articles: published,
  };
}

export function formatCompareYearLabel(year: number): string {
  return year < 0
    ? `${Math.abs(year)} ${BCE_SUFFIX}`
    : `${YEAR_PREFIX} ${year}`;
}

function parseIdList(raw?: string): string[] {
  if (!raw) return [];
  const ids = raw
    .split(ID_SEPARATOR)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return [...new Set(ids)].slice(0, TIMELINE_QUERY_LIMITS.MAX_IDS);
}

function collectBranch(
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

function groupChildren(rows: readonly TopicRelationRow[]) {
  const map = new Map<string, string[]>();
  for (const t of rows) {
    if (!t.parentId) continue;
    map.set(t.parentId, [...(map.get(t.parentId) ?? []), t.id]);
  }
  return map;
}

function buildArticleFilter(
  categoryIds: string[],
  tagIds: string[],
): Prisma.ArticleWhereInput | undefined {
  if (categoryIds.length === 0 && tagIds.length === 0) return undefined;
  return {
    status: PUBLISHED,
    ...(categoryIds.length > 0 ? { categoryId: { in: categoryIds } } : {}),
    ...(tagIds.length > 0
      ? { articleTags: { some: { tagId: { in: tagIds } } } }
      : {}),
  };
}

function buildTextFilter(
  q?: string,
): Prisma.TimelineNodeWhereInput | undefined {
  const term = q?.trim();
  if (!term) return undefined;
  const match = { contains: term, mode: TEXT_SEARCH_MODE } as const;
  return {
    OR: [
      { title: match },
      { description: match },
      { dateText: match },
      { timeline: { title: match } },
      { articles: { some: { article: { status: PUBLISHED, title: match } } } },
    ],
  };
}

function buildYearFilter(dto: {
  yearFrom?: number;
  yearTo?: number;
}): Prisma.TimelineNodeWhereInput | undefined {
  const { yearFrom, yearTo } = dto;
  if (yearFrom === undefined && yearTo === undefined) return undefined;
  return {
    year: {
      ...(yearFrom !== undefined ? { gte: yearFrom } : {}),
      ...(yearTo !== undefined ? { lte: yearTo } : {}),
    },
  };
}

type NodeFilterDto = {
  q?: string;
  categoryIds?: string;
  tagIds?: string;
  yearFrom?: number;
  yearTo?: number;
};

function buildNodeWhere(
  timelineWhere: Prisma.TimelineWhereInput,
  dto: NodeFilterDto,
): Prisma.TimelineNodeWhereInput {
  const article = buildArticleFilter(
    parseIdList(dto.categoryIds),
    parseIdList(dto.tagIds),
  );
  const filters = [
    buildTextFilter(dto.q),
    buildYearFilter(dto),
    article ? { articles: { some: { article } } } : undefined,
  ].filter((f): f is Prisma.TimelineNodeWhereInput => f !== undefined);
  return { timeline: timelineWhere, AND: filters };
}

function toCompareItem(
  row: CompareNodeRow,
  year: number,
): PublicTimelineCompareNodeItem {
  const articles: PublicTimelineCompareArticleItem[] = row.articles.map(
    ({ article }) => ({
      id: article.id,
      slug: article.slug,
      title: article.title,
      categoryName: article.category?.name ?? null,
      imageUrl: article.coverImageUrl,
      dateLabel: buildDateLabel(article),
      summary: article.summary ?? null,
    }),
  );
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    imageUrl: row.imageUrl,
    year,
    endYear: row.endYear,
    dateText: row.dateText,
    dateLabel: buildNodeDateLabel(row) ?? formatCompareYearLabel(year),
    timelineId: row.timelineId,
    timelineSlug: row.timeline.slug,
    timelineTitle: row.timeline.title,
    topicId: row.timeline.topicId,
    topicName: row.timeline.topic?.name ?? null,
    primaryArticleSlug: articles[0]?.slug ?? null,
    articleCount: articles.length,
    articles,
  };
}

function groupByYear(rows: readonly CompareNodeRow[]) {
  const byYear = new Map<number, PublicTimelineCompareNodeItem[]>();
  for (const row of rows) {
    if (row.year === null) continue;
    const list = byYear.get(row.year) ?? [];
    list.push(toCompareItem(row, row.year));
    byYear.set(row.year, list);
  }
  return byYear;
}

@Injectable()
export class PublicTimelineQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async getTimelineNodes(slug: string, dto: PublicTimelineNodesQueryDto) {
    const timeline = await this.prisma.timeline.findFirst({
      where: { ...PUBLISHED_TIMELINE_WHERE, slug },
      select: { id: true, slug: true },
    });
    if (!timeline) throw new NotFoundException(TIMELINE_NOT_FOUND_MESSAGE);

    const offset = dto.offset ?? 0;
    const limit = dto.limit ?? TIMELINE_QUERY_LIMITS.NODES_DEFAULT;
    const where = {
      timelineId: timeline.id,
    } satisfies Prisma.TimelineNodeWhereInput;
    const [rows, total] = await Promise.all([
      this.prisma.timelineNode.findMany({
        where,
        orderBy: NODE_ORDER_BY,
        skip: offset,
        take: limit,
        include: { articles: NODE_ARTICLES_INCLUDE },
      }),
      this.prisma.timelineNode.count({ where }),
    ]);
    return {
      timelineId: timeline.id,
      slug: timeline.slug,
      offset,
      limit,
      total,
      hasMore: offset + rows.length < total,
      items: rows.map((r) => toPublicNode(r)),
    };
  }

  async searchTimelineNodes(dto: PublicTimelineNodesSearchQueryDto) {
    const offset = dto.offset ?? 0;
    const limit = dto.limit ?? TIMELINE_QUERY_LIMITS.SEARCH_DEFAULT;
    const topicIds = await this.resolveTopicFilter(dto);
    const timelineWhere: Prisma.TimelineWhereInput = {
      ...PUBLISHED_TIMELINE_WHERE,
      ...(topicIds ? { topicId: { in: topicIds } } : {}),
    };
    const where = buildNodeWhere(timelineWhere, dto);
    const [rows, total] = await Promise.all([
      this.prisma.timelineNode.findMany({
        where,
        orderBy: SEARCH_ORDER_BY,
        skip: offset,
        take: limit,
        include: {
          articles: NODE_ARTICLES_INCLUDE,
          timeline: { select: SEARCH_TIMELINE_SELECT },
        },
      }),
      this.prisma.timelineNode.count({ where }),
    ]);
    return {
      total,
      offset,
      limit,
      hasMore: offset + rows.length < total,
      items: rows.map((r) => toPublicNode(r)),
    };
  }

  async compareTimelines(dto: PublicTimelineCompareQueryDto) {
    const offset = dto.offset ?? 0;
    const limit = dto.limit ?? TIMELINE_QUERY_LIMITS.COMPARE_DEFAULT;
    const mode = dto.mode ?? TimelineCompareMode.ALL_YEARS;
    const [leftIds, rightIds] = await Promise.all([
      this.resolveScopeTimelineIds(dto.leftScopeId),
      this.resolveScopeTimelineIds(dto.rightScopeId),
    ]);
    const [left, right] = await Promise.all([
      this.loadCompareNodes(leftIds, dto),
      this.loadCompareNodes(rightIds, dto),
    ]);

    const leftByYear = groupByYear(left);
    const rightByYear = groupByYear(right);
    const overlap = [...leftByYear.keys()].filter((y) => rightByYear.has(y));
    const allYears = new Set([...leftByYear.keys(), ...rightByYear.keys()]);
    const years = (
      mode === TimelineCompareMode.OVERLAP_ONLY ? overlap : [...allYears]
    ).sort((a, b) => a - b);

    const pageYears = years.slice(offset, offset + limit);
    return {
      totalYears: allYears.size,
      overlapYearsCount: overlap.length,
      offset,
      limit,
      hasMore: offset + pageYears.length < years.length,
      rows: pageYears.map((year): PublicTimelineCompareRow => ({
        year,
        yearLabel: formatCompareYearLabel(year),
        left: leftByYear.get(year) ?? [],
        right: rightByYear.get(year) ?? [],
      })),
    };
  }

  private loadCompareNodes(timelineIds: string[], dto: NodeFilterDto) {
    if (timelineIds.length === 0) return Promise.resolve([]);
    const base = buildNodeWhere(PUBLISHED_TIMELINE_WHERE, dto);
    return this.prisma.timelineNode.findMany({
      where: {
        ...base,
        timelineId: { in: timelineIds },
        year: {
          not: null,
          ...(dto.yearFrom !== undefined ? { gte: dto.yearFrom } : {}),
          ...(dto.yearTo !== undefined ? { lte: dto.yearTo } : {}),
        },
      },
      orderBy: COMPARE_ORDER_BY,
      take: COMPARE_ROW_CAP,
      select: COMPARE_NODE_SELECT,
    });
  }

  private async loadTopicChildren() {
    const topics = await this.prisma.topic.findMany({
      select: { id: true, parentId: true },
    });
    return groupChildren(topics);
  }

  private async resolveTopicFilter(
    dto: PublicTimelineNodesSearchQueryDto,
  ): Promise<string[] | undefined> {
    const roots = [dto.rootTopicId, dto.topicId].filter(
      (id): id is string => !!id,
    );
    if (roots.length === 0) return undefined;
    const children = await this.loadTopicChildren();
    const branches = roots.map((id) => new Set(collectBranch(id, children)));
    const [first, ...rest] = branches;
    return [...first].filter((id) => rest.every((b) => b.has(id)));
  }

  private async resolveScopeTimelineIds(scopeId: string): Promise<string[]> {
    const scope = scopeId.trim();
    const direct = await this.prisma.timeline.findFirst({
      where: {
        AND: [
          PUBLISHED_TIMELINE_WHERE,
          { OR: [{ id: scope }, { slug: scope }] },
        ],
      },
      select: { id: true },
    });
    if (direct) return [direct.id];

    const children = await this.loadTopicChildren();
    const timelines = await this.prisma.timeline.findMany({
      where: {
        ...PUBLISHED_TIMELINE_WHERE,
        topicId: { in: collectBranch(scope, children) },
      },
      select: { id: true },
    });
    return timelines.map((t) => t.id);
  }
}
