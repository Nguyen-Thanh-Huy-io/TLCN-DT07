/**
 * Dữ liệu cho GIAO DIỆN CÔNG KHAI (trang chủ, /dong-thoi-gian, /bai-viet, /giai-doan, trang đọc chi tiết):
 * - Phân loại bài viết trực tiếp theo `category.slug` và chuyên mục gốc (`findRootCategory`).
 * - Thời kỳ / Giai đoạn và dòng sự kiện gom tự động theo cây đệ quy Chủ đề (`Topic cha > Topic con > Topic cháu`)
 *   kết hợp các bài gắn trong `TimelineNodeArticle`.
 */

import { cache } from 'react';
import {
  fetchArticle,
  fetchArticles,
  fetchCategories,
  fetchTimelines,
  fetchTopics,
  findRootCategory,
  type PublicArticleDetail,
  type PublicArticleSummary,
  type PublicCategory,
  type PublicSiblingTimeline,
  type PublicTimeline,
  type PublicTimelineNode,
  type PublicTimelineNodeArticle,
  type PublicTopicRef,
} from '@/services/public/public-content.service';
import { resolvePublicFetchBaseUrl } from '@/constants/api-url';
import type {
  PublicPeriodDto,
  PublicSubPeriodDto,
  PublicEventSummaryDto,
  PublicPeriodDetailDto,
  PublicEntityDetailDto,
  PublicArticleLibraryItemDto,
  PublicRelatedArticleChipDto,
  PublicCategoryShowcaseDto,
} from './landing.dto';
import {
  buildPeriods,
  collectDescendantTopicIds,
  comparePeriodOrder,
  computeConcurrentPeriods,
  createPeriodSlugResolver,
  findRootTopic,
  loadGraph,
  sanitizeMetadata,
  type PublicGraph,
} from './landing-graph';

interface ResolvedNodeArticle {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  coverImageUrl: string | null;
  dateText: string | null;
  dateLabel: string | null;
  startYear: number | null;
  endYear: number | null;
  topicId: string | null;
  category: PublicArticleSummary['category'] | PublicTimelineNodeArticle['category'];
  tags: PublicArticleSummary['tags'];
  fullSummary?: PublicArticleSummary;
  rawArticle?: PublicTimelineNodeArticle;
}

function normalizeNodeTitle(value: string | null | undefined): string {
  return (value ?? '').trim().toLocaleLowerCase('vi').replace(/\s+/g, ' ');
}

function toResolvedNodeArticle(
  g: PublicGraph,
  raw: PublicTimelineNodeArticle,
): ResolvedNodeArticle | null {
  if (!raw.slug) return null;
  const full = g.bySlug.get(raw.slug);
  if (full) {
    return {
      id: full.id,
      slug: full.slug,
      title: full.title,
      summary: full.summary ?? raw.summary ?? null,
      coverImageUrl: full.coverImageUrl ?? raw.coverImageUrl ?? null,
      dateText: full.dateText ?? raw.dateText ?? null,
      dateLabel: full.dateLabel ?? raw.dateLabel ?? null,
      startYear: full.startYear ?? raw.startYear ?? null,
      endYear: full.endYear ?? raw.endYear ?? null,
      topicId: full.topicId ?? null,
      category: full.category ?? raw.category ?? null,
      tags: full.tags ?? raw.tags ?? [],
      fullSummary: full,
      rawArticle: raw,
    };
  }
  return {
    id: raw.id ?? raw.slug,
    slug: raw.slug,
    title: raw.title,
    summary: raw.summary ?? null,
    coverImageUrl: raw.coverImageUrl ?? null,
    dateText: raw.dateText ?? null,
    dateLabel: raw.dateLabel ?? null,
    startYear: raw.startYear ?? null,
    endYear: raw.endYear ?? null,
    topicId: null,
    category: raw.category ?? null,
    tags: raw.tags ?? [],
    rawArticle: raw,
  };
}

/** Trích xuất đầy đủ bài viết gắn trực tiếp với 1 mốc Timeline (không làm rơi bài thuộc nhánh khác). */
function extractNodeEntities(g: PublicGraph, node: PublicTimelineNode) {
  const rawList: PublicTimelineNodeArticle[] =
    node.articles && node.articles.length > 0
      ? node.articles
      : node.article
        ? [node.article]
        : [];

  const seenSlugs = new Set<string>();
  const resolvedArticles: ResolvedNodeArticle[] = [];
  for (const raw of rawList) {
    if (!raw?.slug || seenSlugs.has(raw.slug)) continue;
    seenSlugs.add(raw.slug);
    const resolved = toResolvedNodeArticle(g, raw);
    if (resolved) resolvedArticles.push(resolved);
  }

  const primary = resolvedArticles[0];
  const shouldShowAllAttached =
    resolvedArticles.length >= 2 ||
    (resolvedArticles.length === 1 &&
      normalizeNodeTitle(resolvedArticles[0].title) !== normalizeNodeTitle(node.title));

  const relatedArticles: PublicRelatedArticleChipDto[] = shouldShowAllAttached
    ? resolvedArticles.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        categoryName: a.category?.name ?? null,
        imageUrl: a.coverImageUrl ?? null,
        dateLabel: a.dateLabel ?? a.dateText ?? null,
        summary: a.summary ?? null,
      }))
    : [];

  return {
    primary,
    resolvedArticles,
    relatedArticles,
  };
}

function resolveRawCategoryMeta(
  g: PublicGraph,
  a?: PublicArticleSummary,
  rawNodeArt?: PublicTimelineNodeArticle | null,
) {
  if (a?.category) {
    return {
      category: a.category.name ?? a.category.slug ?? 'bai-viet',
      categoryIds: [a.category.id],
    };
  }
  if (rawNodeArt?.category) {
    const matchedCat = rawNodeArt.category.id
      ? g.categories.find((c) => c.id === rawNodeArt.category?.id)
      : g.categories.find((c) => c.slug === rawNodeArt.category?.slug);
    return {
      category: rawNodeArt.category.name ?? rawNodeArt.category.slug ?? 'bai-viet',
      categoryIds: matchedCat ? [matchedCat.id] : rawNodeArt.category.id ? [rawNodeArt.category.id] : [],
    };
  }
  const type = g.eventTypeOf(a);
  return {
    category: type?.name ?? 'bai-viet',
    categoryIds: type ? [type.id] : [],
  };
}

function buildPreviewTimelineEvents(
  g: PublicGraph,
  timelineId: string,
  periodSlug: string,
  timelineTopicId: string | null,
  fallbackYear: number,
  previewArticles: PublicTimelineNodeArticle[],
  covered: Set<string>,
): PublicEventSummaryDto[] {
  const out: PublicEventSummaryDto[] = [];
  for (const raw of previewArticles) {
    if (!raw.slug) continue;
    const coverageKey = `${periodSlug}:${raw.slug}`;
    if (covered.has(coverageKey)) continue;
    covered.add(coverageKey);
    const full = g.bySlug.get(raw.slug);
    out.push({
      id: `${timelineId}-prev-${raw.id ?? raw.slug}`,
      slug: raw.slug,
      title: raw.title,
      startYear: raw.startYear ?? full?.startYear ?? fallbackYear,
      endYear: raw.endYear ?? full?.endYear ?? null,
      eventDateNote: raw.dateText ?? raw.dateLabel ?? full?.dateLabel ?? null,
      description: raw.summary ?? full?.summary ?? null,
      imageUrl: raw.coverImageUrl ?? full?.coverImageUrl ?? null,
      ...resolveRawCategoryMeta(g, full, raw),
      periodSlug,
      topicId: full?.topicId ?? timelineTopicId ?? null,
      figures: [],
      locations: [],
      location: null,
      tagItems: raw.tags ?? full?.tags ?? [],
      isCuratedNode: false,
    });
  }
  return out;
}

function mapSingleTimelineNodeToEvents(
  g: PublicGraph,
  t: PublicGraph['timelines'][number],
  periodStartYear: number,
  node: PublicTimelineNode,
  covered: Set<string>,
): PublicEventSummaryDto[] {
  const { primary, resolvedArticles, relatedArticles } = extractNodeEntities(g, node);
  for (const a of resolvedArticles) {
    covered.add(`${t.slug}:${a.slug}`);
  }

  // Niên đại của mốc luôn ưu tiên trường year/endYear/dateText của chính mốc,
  // KHÔNG để dateText/endYear của bài viết đính kèm ghi đè khi mốc đã nhập năm.
  const hasNodeYear = node.year !== null && node.year !== undefined;
  const baseYear = node.year ?? primary?.startYear ?? periodStartYear;
  const resolvedEndYear = hasNodeYear
    ? (node.endYear ?? null)
    : (node.endYear ?? primary?.endYear ?? null);
  const trimmedNodeDateText = node.dateText?.trim() || null;
  const resolvedDateNote = trimmedNodeDateText
    ? trimmedNodeDateText
    : hasNodeYear
      ? (node.month ? node.dateLabel : null)
      : (primary?.dateText ?? null);

  const mainEvent: PublicEventSummaryDto = {
    id: node.id,
    slug: primary?.slug ?? null,
    title: node.title,
    startYear: baseYear,
    endYear: resolvedEndYear,
    eventDateNote: resolvedDateNote,
    description: node.description ?? primary?.summary ?? null,
    imageUrl: node.imageUrl ?? primary?.coverImageUrl ?? null,
    ...resolveRawCategoryMeta(g, primary?.fullSummary, primary?.rawArticle),
    periodSlug: t.slug,
    topicId: primary?.topicId ?? t.topicId ?? null,
    figures: [],
    locations: [],
    location: null,
    relatedArticles,
    tagItems: primary?.tags ?? [],
    isCuratedNode: true,
  };

  return [mainEvent];
}

function buildEventsFromTimelines(
  g: PublicGraph,
  covered: Set<string>,
  includePreviewWhenHasNodes = false,
  allowedSlugs?: ReadonlySet<string>,
): PublicEventSummaryDto[] {
  const events: PublicEventSummaryDto[] = [];
  const periodStartYearById = new Map(g.periods.map((p) => [p.id, p.startYear]));
  for (const t of g.timelines) {
    if (allowedSlugs && !allowedSlugs.has(t.slug)) continue;
    const periodStartYear = periodStartYearById.get(t.id) ?? 0;
    for (const node of t.nodes) {
      events.push(...mapSingleTimelineNodeToEvents(g, t, periodStartYear, node, covered));
    }
    const shouldIncludePreview = includePreviewWhenHasNodes || t.nodes.length === 0;
    if (shouldIncludePreview && t.previewArticles && t.previewArticles.length > 0) {
      events.push(
        ...buildPreviewTimelineEvents(
          g,
          t.id,
          t.slug,
          t.topicId ?? null,
          periodStartYear,
          t.previewArticles,
          covered,
        ),
      );
    }
  }
  return events;
}

function compareChronologicalWithCuratedFirst(
  x: PublicEventSummaryDto,
  y: PublicEventSummaryDto,
): number {
  if (x.startYear !== y.startYear) return x.startYear - y.startYear;
  const curatedDiff = Number(Boolean(y.isCuratedNode)) - Number(Boolean(x.isCuratedNode));
  if (curatedDiff !== 0) return curatedDiff;
  return 0;
}

/** Chỉ các mốc TimelineNode đã cấu hình trong CMS (dùng cho /dong-thoi-gian & preview trang chủ). */
function buildCuratedTimelineEvents(g: PublicGraph): PublicEventSummaryDto[] {
  const covered = new Set<string>();
  return buildEventsFromTimelines(g, covered, false).sort(
    compareChronologicalWithCuratedFirst,
  );
}

/** Chỉ duyệt các Timeline nằm trong `slugs` (tránh quét toàn bộ 145 timelines khi xem 1 giai đoạn). */
function buildCuratedEventsForSlugs(
  g: PublicGraph,
  slugs: ReadonlySet<string>,
): PublicEventSummaryDto[] {
  const covered = new Set<string>();
  return buildEventsFromTimelines(g, covered, false, slugs).sort(
    compareChronologicalWithCuratedFirst,
  );
}

function mapArticleToArchiveItem(
  g: PublicGraph,
  a: PublicGraph['articles'][number],
  periodSlug: string | null,
): PublicEventSummaryDto {
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    startYear: a.startYear ?? 0,
    endYear: a.endYear ?? null,
    eventDateNote: a.dateText ?? a.dateLabel ?? null,
    description: a.summary,
    imageUrl: a.coverImageUrl,
    ...resolveRawCategoryMeta(g, a),
    periodSlug,
    topicId: a.topicId,
    figures: [],
    locations: [],
    location: null,
    relatedArticles: [],
    tagItems: a.tags ?? [],
    isCuratedNode: false,
  };
}

function appendNodeLinkedArchiveItems(
  g: PublicGraph,
  ownAndDescendantSlugs: ReadonlySet<string>,
  seenIds: Set<string>,
  seenSlugs: Set<string>,
  items: PublicEventSummaryDto[],
): void {
  for (const t of g.timelines) {
    if (!ownAndDescendantSlugs.has(t.slug)) continue;
    for (const node of t.nodes) {
      const { resolvedArticles } = extractNodeEntities(g, node);
      for (const ra of resolvedArticles) {
        if (seenIds.has(ra.id) || seenSlugs.has(ra.slug)) continue;
        seenIds.add(ra.id);
        seenSlugs.add(ra.slug);
        items.push({
          id: ra.id,
          slug: ra.slug,
          title: ra.title,
          startYear: ra.startYear ?? 0,
          endYear: ra.endYear ?? null,
          eventDateNote: ra.dateText ?? ra.dateLabel ?? null,
          description: ra.summary,
          imageUrl: ra.coverImageUrl,
          ...resolveRawCategoryMeta(g, ra.fullSummary, ra.rawArticle),
          periodSlug: t.slug,
          topicId: ra.topicId ?? t.topicId ?? null,
          figures: [],
          locations: [],
          location: null,
          relatedArticles: [],
          tagItems: ra.tags ?? [],
          isCuratedNode: false,
        });
      }
    }
  }
}

function compareArchiveItems(x: PublicEventSummaryDto, y: PublicEventSummaryDto): number {
  const xHasYear = x.startYear !== 0;
  const yHasYear = y.startYear !== 0;
  if (xHasYear && yHasYear && x.startYear !== y.startYear) {
    return x.startYear - y.startYear;
  }
  if (xHasYear !== yHasYear) {
    return xHasYear ? -1 : 1;
  }
  return x.title.localeCompare(y.title, 'vi');
}

/** Toàn bộ bài viết PUBLISHED trong nhánh chủ đề VÀ các bài gắn qua quan hệ N-N `TimelineNodeArticle`. */
export function buildArchiveArticleItems(
  g: PublicGraph,
  ownAndDescendantSlugs: ReadonlySet<string>,
  descendantTopicIds: ReadonlySet<string>,
): PublicEventSummaryDto[] {
  const items: PublicEventSummaryDto[] = [];
  const seenIds = new Set<string>();
  const seenSlugs = new Set<string>();

  for (const a of g.articles) {
    const periodSlug = g.periodSlugOf(a);
    const inPeriodBranch = Boolean(periodSlug && ownAndDescendantSlugs.has(periodSlug));
    const inTopicBranch = Boolean(a.topicId && descendantTopicIds.has(a.topicId));
    if (!inPeriodBranch && !inTopicBranch) continue;

    seenIds.add(a.id);
    seenSlugs.add(a.slug);
    items.push(mapArticleToArchiveItem(g, a, periodSlug));
  }

  // Cộng gộp bài viết gắn qua quan hệ N-N TimelineNodeArticle (cho các dòng chia tách không đổi article.topicId)
  appendNodeLinkedArchiveItems(g, ownAndDescendantSlugs, seenIds, seenSlugs, items);

  return items.sort(compareArchiveItems);
}

// ---------- API cho trang ----------

export const TIMELINE_REALM_ALL = 'all';

const NON_DEFAULT_REALM_TOKENS = [
  'the-gioi',
  'thế giới',
  'world',
  'dia-phuong',
  'địa phương',
  'local',
] as const;

export interface TimelineRealmSummaryDto {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly periodLabel: string;
  readonly subEraCount: number;
}

export interface TimelineRealmBundleDto {
  readonly periods: PublicPeriodDto[];
  readonly events: PublicEventSummaryDto[];
  readonly availableRealms: TimelineRealmSummaryDto[];
  readonly categories: PublicCategory[];
  readonly resolvedRealmId: string | null;
}

function isNonDefaultRealm(realm: Pick<TimelineRealmSummaryDto, 'slug' | 'title'>): boolean {
  const haystack = `${realm.slug} ${realm.title}`.toLocaleLowerCase('vi');
  return NON_DEFAULT_REALM_TOKENS.some((token) => haystack.includes(token));
}

function resolveDefaultRealmSummary(
  realms: readonly TimelineRealmSummaryDto[],
): TimelineRealmSummaryDto | undefined {
  return realms.find((realm) => !isNonDefaultRealm(realm)) ?? realms[0];
}

function getTimelineNodeCount(timeline: PublicTimeline): number {
  return typeof timeline.nodeCount === 'number'
    ? timeline.nodeCount
    : timeline.nodes.length;
}

function countActiveSubErasForRoot(
  root: PublicPeriodDto,
  allPeriods: PublicPeriodDto[],
  nodeCountByPeriodId: ReadonlyMap<string, number>,
): number {
  const descendants = collectDescendantPeriods(allPeriods, root.id);
  const leaves = [root, ...descendants];
  const seenTopics = new Set<string>();
  let count = 0;
  for (const leaf of leaves) {
    if ((nodeCountByPeriodId.get(leaf.id) ?? 0) <= 0) continue;
    const topicKey = leaf.topicId?.trim();
    if (!topicKey) {
      count += 1;
      continue;
    }
    if (seenTopics.has(topicKey)) continue;
    seenTopics.add(topicKey);
    count += 1;
  }
  return count;
}

function buildAvailableRealmsFromSummary(
  summaryTimelines: PublicTimeline[],
  summaryPeriods: PublicPeriodDto[],
): TimelineRealmSummaryDto[] {
  const nodeCountByPeriodId = new Map<string, number>(
    summaryTimelines.map((t) => [t.id, getTimelineNodeCount(t)]),
  );
  return summaryPeriods
    .filter((period) => !period.parentId)
    .sort(comparePeriodOrder)
    .map((top) => ({
      id: top.id,
      slug: top.slug,
      title: top.name,
      periodLabel: top.timeLabel,
      subEraCount: countActiveSubErasForRoot(top, summaryPeriods, nodeCountByPeriodId),
    }))
    .filter((realm) => realm.subEraCount > 0);
}

function createLightweightGraph(
  timelines: PublicTimeline[],
  topics: PublicTopicRef[],
  categories: PublicCategory[],
): PublicGraph {
  const catById = new Map(categories.map((c) => [c.id, c]));
  return {
    categories,
    articles: [],
    timelines,
    periods: buildPeriods(timelines, topics),
    topics,
    bySlug: new Map<string, PublicArticleSummary>(),
    byId: new Map<string, PublicArticleSummary>(),
    rootCategorySlugOf: (a) =>
      findRootCategory(categories, a?.category?.id)?.slug ?? a?.category?.slug ?? '',
    eventTypeOf: (a) => {
      const cat = a?.category ? catById.get(a.category.id) : undefined;
      return cat?.parentId ? cat : undefined;
    },
    periodSlugOf: createPeriodSlugResolver(timelines, topics),
    rootTopicOf: (topicId) => findRootTopic(topics, topicId),
    descendantTopicIdsOf: (rootTopicId) => collectDescendantTopicIds(topics, rootTopicId),
    nodesOf: () => [],
  };
}

/**
 * Tải nhẹ dữ liệu cho `/dong-thoi-gian` và `/bff/timeline-realm`:
 * - Bước 1: gọi song song `fetchTimelines({ summary: true })`, `fetchTopics()`, `fetchCategories()`
 *   để dựng `availableRealms` và xác định nhánh gốc cần tải.
 * - Bước 2: chỉ gọi `fetchTimelines({ rootTopicId })` cho đúng nhánh đó (không gọi `loadGraph()` 145 timelines).
 * - Khi `targetRealmId === 'all'`: gọi `fetchTimelines()` đầy đủ phục vụ chế độ So sánh.
 */
export async function fetchTimelineRealmBundle(
  targetRealmId?: string,
  options?: { nodeLimit?: number; fallbackToDefault?: boolean },
): Promise<TimelineRealmBundleDto> {
  const [summaryTimelines, topics, categories] = await Promise.all([
    fetchTimelines({ summary: true }),
    fetchTopics(),
    fetchCategories(),
  ]);

  const summaryPeriods = buildPeriods(summaryTimelines, topics);
  const availableRealms = buildAvailableRealmsFromSummary(summaryTimelines, summaryPeriods);

  if (availableRealms.length === 0) {
    return { periods: [], events: [], availableRealms, categories, resolvedRealmId: null };
  }

  const normalizedTarget = targetRealmId?.trim();
  if (normalizedTarget === TIMELINE_REALM_ALL) {
    const fullTimelines = await fetchTimelines();
    const graph = createLightweightGraph(fullTimelines, topics, categories);
    return {
      periods: graph.periods,
      events: buildCuratedTimelineEvents(graph),
      availableRealms,
      categories,
      resolvedRealmId: TIMELINE_REALM_ALL,
    };
  }

  const matchedRealm = normalizedTarget
    ? availableRealms.find(
        (realm) => realm.id === normalizedTarget || realm.slug === normalizedTarget,
      )
    : undefined;
  const resolvedRealm =
    matchedRealm ??
    (!normalizedTarget || options?.fallbackToDefault
      ? resolveDefaultRealmSummary(availableRealms)
      : undefined);

  if (!resolvedRealm) {
    return { periods: [], events: [], availableRealms, categories, resolvedRealmId: null };
  }

  const rootPeriod = summaryPeriods.find((period) => period.id === resolvedRealm.id);
  const rootTopicId = rootPeriod?.topicId?.trim() || null;

  if (rootTopicId) {
    const branchTimelines = await fetchTimelines({
      rootTopicId,
      ...(options?.nodeLimit ? { nodeLimit: options.nodeLimit } : {}),
    });
    const graph = createLightweightGraph(branchTimelines, topics, categories);
    return {
      periods: graph.periods,
      events: buildCuratedTimelineEvents(graph),
      availableRealms,
      categories,
      resolvedRealmId: resolvedRealm.id,
    };
  }

  const fullTimelines = await fetchTimelines();
  const fullGraph = createLightweightGraph(fullTimelines, topics, categories);
  const allowedIds = new Set<string>([
    resolvedRealm.id,
    ...collectDescendantPeriods(fullGraph.periods, resolvedRealm.id).map((p) => p.id),
  ]);
  const branchTimelines = fullTimelines.filter((t) => allowedIds.has(t.id));
  const branchGraph = createLightweightGraph(branchTimelines, topics, categories);
  return {
    periods: branchGraph.periods,
    events: buildCuratedTimelineEvents(branchGraph),
    availableRealms,
    categories,
    resolvedRealmId: resolvedRealm.id,
  };
}

export async function fetchPeriods(): Promise<PublicPeriodDto[]> {
  return (await loadGraph()).periods;
}

export async function fetchEvents(): Promise<PublicEventSummaryDto[]> {
  return buildCuratedTimelineEvents(await loadGraph());
}

function computeRootCategoryCounts(categories: PublicCategory[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const cat of categories) {
    const root = findRootCategory(categories, cat.id) ?? cat;
    counts.set(root.slug, (counts.get(root.slug) ?? 0) + (cat.articleCount ?? 0));
  }
  return counts;
}

/** Gom bài viết công khai động theo từng chuyên mục gốc trong DB (không hardcode slug). */
export async function fetchCategoryShowcases(): Promise<{
  totalArticles: number;
  totalCategories: number;
  showcases: PublicCategoryShowcaseDto[];
}> {
  const g = await loadGraph();
  const rootCategories = g.categories
    .filter((c) => !c.parentId)
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name, 'vi'));

  const rootCounts = computeRootCategoryCounts(g.categories);
  const totalFromCategories = g.categories.reduce(
    (sum, cat) => sum + (cat.articleCount ?? 0),
    0,
  );

  const byRootSlug = new Map<string, PublicArticleSummary[]>();
  for (const a of g.articles) {
    const rootSlug = g.rootCategorySlugOf(a);
    if (!rootSlug) continue;
    const list = byRootSlug.get(rootSlug) ?? [];
    list.push(a);
    byRootSlug.set(rootSlug, list);
  }

  const showcases: PublicCategoryShowcaseDto[] = rootCategories
    .map((cat) => {
      const articles = (byRootSlug.get(cat.slug) ?? [])
        .slice()
        .sort((a, b) => Number(Boolean(b.coverImageUrl)) - Number(Boolean(a.coverImageUrl)));
      const realCount = Math.max(rootCounts.get(cat.slug) ?? 0, articles.length);
      return {
        id: cat.id,
        slug: cat.slug,
        name: cat.name,
        description: cat.description ?? null,
        articleCount: realCount,
        articles: articles.slice(0, 8).map((a) => ({
          id: a.id,
          slug: a.slug,
          title: a.title,
          summary: a.summary,
          imageUrl: a.coverImageUrl,
          dateLabel: a.dateLabel,
          categoryName: a.category?.name ?? cat.name,
          periodSlug: g.periodSlugOf(a),
        })),
      };
    })
    .filter((s) => s.articleCount > 0);

  return {
    totalArticles: Math.max(totalFromCategories, g.articles.length),
    totalCategories: rootCategories.length,
    showcases,
  };
}

export function mapSummaryToLibraryItem(
  a: PublicArticleSummary,
  categories: Array<{ id: string; slug: string; name: string; parentId?: string | null }>,
): PublicArticleLibraryItemDto {
  const cleanMeta = sanitizeMetadata(a.metadata);
  let cur = a.category ? categories.find((c) => c.id === a.category?.id) : undefined;
  const seen = new Set<string>();
  while (cur?.parentId && !seen.has(cur.id)) {
    seen.add(cur.id);
    const parent = categories.find((c) => c.id === cur?.parentId);
    if (!parent) break;
    cur = parent;
  }
  const rootSlug = cur?.slug ?? a.category?.slug ?? '';
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    summary: a.summary,
    imageUrl: a.coverImageUrl,
    startYear: a.startYear,
    endYear: a.endYear,
    dateLabel: a.dateLabel,
    kind: rootSlug,
    categoryId: a.category?.id ?? null,
    categorySlug: a.category?.slug ?? null,
    categoryName: a.category?.name ?? null,
    periodSlug: null,
    topicId: a.topicId,
    aliases: cleanMeta?.aliases ?? [],
    tags: (a.tags ?? []).map((t) => ({ id: t.id, name: t.name })),
    address: null,
    siteType: null,
    siteTypeLabel: null,
    preservationCategory: null,
    recognizedYear: null,
    roles: [],
    titles: [],
    hometown: null,
    famousQuote: null,
    linkedEventsCount: 0,
    linkedFigureNames: [],
    linkedLocationNames: [],
  };
}

/** Tập hợp đệ quy tất cả Period con/cháu của `rootPeriodId` đúng theo `displayOrder` CMS. */
function collectDescendantPeriods(periods: PublicPeriodDto[], rootPeriodId: string): PublicPeriodDto[] {
  const directChildren = periods
    .filter((p) => p.parentId === rootPeriodId)
    .sort(comparePeriodOrder);
  return directChildren.flatMap((child) => [child, ...collectDescendantPeriods(periods, child.id)]);
}

export async function fetchPeriodBySlug(slug: string): Promise<PublicPeriodDetailDto | null> {
  const g = await loadGraph();
  const timeline = g.timelines.find((t) => t.slug === slug);
  const period = g.periods.find((p) => p.slug === slug);
  if (!timeline || !period) return null;

  // Gom đệ quy toàn bộ nhánh Topic (Topic cha -> Topic con -> Topic cháu...) và tải đầy đủ bài viết thuộc nhánh này.
  const descendantPeriods = collectDescendantPeriods(g.periods, period.id);
  const ownAndDescendantSlugs = new Set([slug, ...descendantPeriods.map((c) => c.slug)]);
  const descendantTopicIds = g.descendantTopicIdsOf(timeline.topicId);

  const rawTopicArticles =
    descendantTopicIds.size > 0
      ? await fetchArticles({ topicIds: [...descendantTopicIds], limit: 1500 })
      : [];
  const mergedArticleMap = new Map<string, PublicArticleSummary>(g.articles.map((a) => [a.id, a]));
  for (const raw of rawTopicArticles) {
    if (!mergedArticleMap.has(raw.id)) {
      mergedArticleMap.set(raw.id, { ...raw, metadata: sanitizeMetadata(raw.metadata) });
    }
  }
  const mergedArticles = [...mergedArticleMap.values()];
  const mergedGraph: PublicGraph = {
    ...g,
    articles: mergedArticles,
    bySlug: new Map(mergedArticles.map((a) => [a.slug, a])),
    byId: mergedArticleMap,
  };

  const parent = period.parentId ? (g.periods.find((p) => p.id === period.parentId) ?? null) : null;
  const directChildPeriods = g.periods
    .filter((p) => p.parentId === period.id)
    .sort(comparePeriodOrder);

  const childBranchMeta = directChildPeriods.map((c) => {
    const branchSlugs = new Set([c.slug, ...collectDescendantPeriods(g.periods, c.id).map((sub) => sub.slug)]);
    const childTimeline = g.timelines.find((t) => t.id === c.id);
    const branchTopicIds = g.descendantTopicIdsOf(childTimeline?.topicId);
    return { child: c, branchSlugs, branchTopicIds };
  });

  const attachStageId = (item: PublicEventSummaryDto): PublicEventSummaryDto => {
    const matchedStage = childBranchMeta.find(
      (m) =>
        Boolean(item.periodSlug && m.branchSlugs.has(item.periodSlug)) ||
        Boolean(item.topicId && m.branchTopicIds.has(item.topicId)),
    );
    return matchedStage ? { ...item, stageId: matchedStage.child.id } : item;
  };

  const curatedEvents: PublicEventSummaryDto[] = buildCuratedEventsForSlugs(
    mergedGraph,
    ownAndDescendantSlugs,
  ).map(attachStageId);

  const archiveArticles: PublicEventSummaryDto[] = buildArchiveArticleItems(
    mergedGraph,
    ownAndDescendantSlugs,
    descendantTopicIds,
  ).map(attachStageId);

  const children: PublicSubPeriodDto[] = childBranchMeta.map(({ child, branchSlugs, branchTopicIds }) => {
    const matchesChild = (e: PublicEventSummaryDto) =>
      e.stageId === child.id ||
      Boolean(e.periodSlug && branchSlugs.has(e.periodSlug)) ||
      Boolean(e.topicId && branchTopicIds.has(e.topicId));
    const childArchiveCount = archiveArticles.filter(matchesChild).length;
    const childCuratedCount = curatedEvents.filter(matchesChild).length;
    return {
      ...child,
      eventCount: childArchiveCount > 0 ? childArchiveCount : childCuratedCount,
      figureCount: 0,
    };
  });

  const siblingTimelines: PublicSiblingTimeline[] =
    timeline.siblingTimelines ??
    (timeline.topicId
      ? g.timelines
          .filter((t) => t.topicId === timeline.topicId && t.id !== timeline.id)
          .sort((a, b) => a.displayOrder - b.displayOrder || a.title.localeCompare(b.title, 'vi'))
          .map((t) => ({
            id: t.id,
            slug: t.slug,
            title: t.title,
            displayOrder: t.displayOrder,
          }))
      : []);

  return {
    ...period,
    topics: [],
    figures: [],
    events: curatedEvents,
    archiveArticles,
    parent,
    children,
    siblingTimelines,
    locations: [],
    concurrentPeriods: computeConcurrentPeriods(period, g.periods, ownAndDescendantSlugs, 6),
    concurrentEvents: [],
  };
}

const RELATED_ARTICLES_DISPLAY_LIMIT = 8;

function buildPeriodFromTimelineRef(
  ref: { slug: string; title: string },
  topicId: string | null,
): PublicPeriodDto {
  return {
    id: ref.slug,
    parentId: null,
    topicId,
    slug: ref.slug,
    name: ref.title,
    timeLabel: '',
    startYear: 0,
    endYear: null,
    description: null,
    coverImageUrl: null,
  };
}

function resolveArticlePeriod(
  article: PublicArticleDetail,
  directTimelineRef: { slug: string; title: string } | null,
  timelines: PublicTimeline[],
  topics: PublicTopicRef[],
): PublicPeriodDto | null {
  if (directTimelineRef) {
    return buildPeriodFromTimelineRef(directTimelineRef, article.topicId ?? null);
  }
  if (timelines.length === 0) return null;
  const periodSlug = createPeriodSlugResolver(timelines, topics)(article);
  if (!periodSlug) return null;
  return buildPeriods(timelines, topics).find((p) => p.slug === periodSlug) ?? null;
}

function collectRelatedArticles(
  article: PublicArticleDetail,
  sameTopicCandidates: PublicArticleSummary[],
  categories: PublicCategory[],
) {
  const seen = new Set<string>([article.id]);
  const combined = [...article.related, ...sameTopicCandidates].filter((r) => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
  return combined.slice(0, RELATED_ARTICLES_DISPLAY_LIMIT).map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.title,
    type: findRootCategory(categories, r.category?.id)?.slug ?? r.category?.slug ?? '',
    categoryName: r.category?.name ?? null,
    summary: r.summary,
    dateLabel: r.dateLabel,
  }));
}

/**
 * Trang đọc chi tiết (/bai-viet/[slug]).
 * Không tải `loadGraph()` (tránh kéo 200 bài viết & toàn bộ timelines kèm 900 bài preview mỗi lượt xem):
 * - Tải song song bài viết chi tiết + chuyên mục.
 * - Chỉ gọi `fetchArticles({ topicIds, limit: 9 })` khi còn thiếu bài liên quan dưới 8 bài.
 * - Ưu tiên `adjacentTimeline` / `timelines[0]` có sẵn trên response bài viết; chỉ tải timelines + topics
 *   khi bài chưa gắn trực tiếp vào mốc nào nhưng có `topicId`.
 */
export async function fetchEntityBySlug(slug: string): Promise<PublicEntityDetailDto | null> {
  const [article, categories] = await Promise.all([
    fetchArticle(slug),
    fetchCategories(),
  ]);
  if (!article) return null;

  const directTimelineRef = article.adjacentTimeline ?? article.timelines?.[0] ?? null;
  const needSameTopic = Boolean(article.topicId) && article.related.length < RELATED_ARTICLES_DISPLAY_LIMIT;
  const needTopicPeriod = !directTimelineRef && Boolean(article.topicId);

  const [sameTopicCandidates, timelines, topics] = await Promise.all([
    needSameTopic && article.topicId
      ? fetchArticles({ topicIds: [article.topicId], limit: RELATED_ARTICLES_DISPLAY_LIMIT + 1 })
      : Promise.resolve([]),
    needTopicPeriod ? fetchTimelines() : Promise.resolve([]),
    needTopicPeriod ? fetchTopics() : Promise.resolve([]),
  ]);

  const rootCategorySlug =
    findRootCategory(categories, article.category?.id)?.slug ?? article.category?.slug ?? '';
  const meta = sanitizeMetadata(article.metadata) ?? {};
  const relatedByTag = collectRelatedArticles(article, sameTopicCandidates, categories);
  const period = resolveArticlePeriod(article, directTimelineRef, timelines, topics);

  return {
    id: article.id,
    slug: article.slug,
    name: article.title,
    type: rootCategorySlug,
    topicId: article.topicId ?? null,
    categoryName: article.category?.name ?? null,
    tagline: article.summary,
    description: article.summary,
    imageUrl: article.coverImageUrl,
    imageCaption: article.coverCaption,
    aliases: meta.aliases ?? [],
    sources: meta.sources ?? [],
    tags: article.tags ?? [],
    dateText: article.dateText,
    startYear: article.startYear,
    endYear: article.endYear,
    author: article.author ?? null,
    publishedAt: article.publishedAt ?? null,
    updatedAt: article.updatedAt ?? null,
    contentBlocks: article.contentBlocks,
    metadata: null,
    period,
    media: [],
    statements: [],
    relatedByTag,
    adjacentTimeline: article.adjacentTimeline ?? null,
    previous: article.previous
      ? { id: article.previous.slug, slug: article.previous.slug, name: article.previous.title, dateLabel: article.previous.dateLabel }
      : null,
    next: article.next
      ? { id: article.next.slug, slug: article.next.slug, name: article.next.title, dateLabel: article.next.dateLabel }
      : null,
    roles: [],
    titles: undefined,
    address: null,
    managingAgency: null,
    siteTypeLabel: null,
    statusNote: null,
  };
}

/** Bản memoize theo từng React request để `generateMetadata` và `ArticlePage` dùng chung 1 lần gọi API. */
export const fetchEntityBySlugCached = cache(fetchEntityBySlug);

/** Danh sách từ endpoint công khai bất kỳ (bài học /public/lessons, lộ trình /learning-paths). */
export async function fetchPublicList<T>(endpoint: string): Promise<T[]> {
  try {
    /* eslint-disable-next-line no-restricted-syntax -- Server Component data fetching */
    const response = await fetch(`${resolvePublicFetchBaseUrl()}${endpoint}`, { cache: 'no-store' });
    if (!response.ok) return [];
    const body = await response.json();
    const payload = body?.data ?? body;
    if (Array.isArray(payload)) return payload;
    return Array.isArray(payload?.items) ? payload.items : [];
  } catch {
    return [];
  }
}

export type {
  PublicPeriodDto,
  PublicEventSummaryDto,
  PublicPeriodDetailDto,
  PublicEntityMediaDto,
  PublicEntityRelatedArticleDto,
  PublicEntityDetailDto,
  PublicArticleLibraryItemDto,
  PublicRelatedArticleChipDto,
  PublicCategoryShowcaseDto,
} from './landing.dto';
