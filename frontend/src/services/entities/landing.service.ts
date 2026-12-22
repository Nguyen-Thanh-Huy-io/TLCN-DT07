/**
 * Dữ liệu cho GIAO DIỆN CÔNG KHAI (trang chủ, /dong-thoi-gian, /bai-viet, /giai-doan, trang đọc chi tiết):
 * - Phân loại bài viết trực tiếp theo `category.slug` và chuyên mục gốc (`findRootCategory`).
 * - Thời kỳ / Giai đoạn và dòng sự kiện gom tự động theo cây đệ quy Chủ đề (`Topic cha > Topic con > Topic cháu`)
 *   kết hợp các bài gắn trong `TimelineNodeArticle`.
 */

import {
  fetchArticle,
  fetchArticles,
  findRootCategory,
  type PublicArticleSummary,
  type PublicCategory,
  type PublicTimelineNode,
  type PublicTimelineNodeArticle,
} from '@/services/public/public-content.service';
import { INTERNAL_API_BASE_URL } from '@/constants/api-url';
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
  comparePeriodOrder,
  computeConcurrentPeriods,
  extractNodeArticleSlugs,
  loadGraph,
  sanitizeMetadata,
  type PublicGraph,
} from './landing-graph';

const API_URL = INTERNAL_API_BASE_URL;

/** Trích xuất các bài viết gắn trực tiếp với 1 mốc Timeline (qua `TimelineNodeArticle`). */
function extractNodeEntities(g: PublicGraph, node: PublicTimelineNode) {
  const nodeArticles = extractNodeArticleSlugs(node)
    .map((slug) => g.bySlug.get(slug))
    .filter((a): a is PublicArticleSummary => Boolean(a));

  const primaryArticle =
    nodeArticles[0] ??
    (node.article ? g.bySlug.get(node.article.slug) : undefined);

  const relatedArticles: PublicRelatedArticleChipDto[] = nodeArticles
    .filter((a) => a.id !== primaryArticle?.id)
    .map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      categoryName: a.category?.name ?? null,
    }));

  return {
    primaryArticle,
    nodeArticles,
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

function buildAdditionalNodeArticleEvents(
  g: PublicGraph,
  nodeId: string,
  periodSlug: string,
  timelineTopicId: string | null,
  baseYear: number,
  primaryId: string | undefined,
  nodeArticles: PublicArticleSummary[],
): PublicEventSummaryDto[] {
  return nodeArticles
    .filter((a) => a.id !== primaryId)
    .map((a) => ({
      id: `${nodeId}-${a.id}`,
      slug: a.slug,
      title: a.title,
      startYear: a.startYear ?? baseYear,
      endYear: a.endYear,
      eventDateNote: a.dateText ?? a.dateLabel,
      description: a.summary,
      imageUrl: a.coverImageUrl,
      ...resolveRawCategoryMeta(g, a),
      periodSlug,
      topicId: a.topicId ?? timelineTopicId ?? null,
      figures: [],
      locations: [],
      location: null,
      tagItems: a.tags ?? [],
      isCuratedNode: true,
    }));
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
    if (!raw.slug || covered.has(raw.slug)) continue;
    covered.add(raw.slug);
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
  const { primaryArticle, nodeArticles, relatedArticles } = extractNodeEntities(g, node);
  const rawNodePrimary = node.articles?.[0] ?? node.article ?? null;
  for (const a of nodeArticles) covered.add(a.slug);
  if (primaryArticle) covered.add(primaryArticle.slug);
  if (rawNodePrimary?.slug) covered.add(rawNodePrimary.slug);

  const baseYear = node.year ?? primaryArticle?.startYear ?? rawNodePrimary?.startYear ?? periodStartYear;
  const noteFromNode = node.dateText ?? (node.month ? node.dateLabel : null);

  const mainEvent: PublicEventSummaryDto = {
    id: node.id,
    slug: primaryArticle?.slug ?? rawNodePrimary?.slug ?? null,
    title: node.title,
    startYear: baseYear,
    endYear: node.endYear ?? primaryArticle?.endYear ?? rawNodePrimary?.endYear ?? null,
    eventDateNote: noteFromNode ?? primaryArticle?.dateText ?? rawNodePrimary?.dateText ?? null,
    description: node.description ?? primaryArticle?.summary ?? rawNodePrimary?.summary ?? null,
    imageUrl: node.imageUrl ?? primaryArticle?.coverImageUrl ?? rawNodePrimary?.coverImageUrl ?? null,
    ...resolveRawCategoryMeta(g, primaryArticle, rawNodePrimary),
    periodSlug: t.slug,
    topicId: primaryArticle?.topicId ?? t.topicId ?? null,
    figures: [],
    locations: [],
    location: null,
    relatedArticles,
    tagItems: primaryArticle?.tags ?? rawNodePrimary?.tags ?? [],
    isCuratedNode: true,
  };

  return [
    mainEvent,
    ...buildAdditionalNodeArticleEvents(g, node.id, t.slug, t.topicId, baseYear, primaryArticle?.id, nodeArticles),
  ];
}

function buildEventsFromTimelines(g: PublicGraph, covered: Set<string>): PublicEventSummaryDto[] {
  const events: PublicEventSummaryDto[] = [];
  for (const t of g.timelines) {
    const periodStartYear = g.periods.find((p) => p.id === t.id)?.startYear ?? 0;
    for (const node of t.nodes) {
      events.push(...mapSingleTimelineNodeToEvents(g, t, periodStartYear, node, covered));
    }
    if (t.previewArticles && t.previewArticles.length > 0) {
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

function buildEventsFromUncoveredArticles(g: PublicGraph, covered: Set<string>): PublicEventSummaryDto[] {
  const events: PublicEventSummaryDto[] = [];
  for (const a of g.articles) {
    if (covered.has(a.slug) || a.startYear === null) {
      continue;
    }
    const periodSlug = g.periodSlugOf(a);
    if (!periodSlug) {
      continue;
    }

    events.push({
      id: a.id,
      slug: a.slug,
      title: a.title,
      startYear: a.startYear,
      endYear: a.endYear,
      eventDateNote: a.dateText,
      description: a.summary,
      imageUrl: a.coverImageUrl,
      ...resolveRawCategoryMeta(g, a),
      periodSlug,
      topicId: a.topicId,
      figures: [],
      locations: [],
      location: null,
      tagItems: a.tags ?? [],
      isCuratedNode: false,
    });
  }
  return events;
}

/** Mọi "sự kiện": mốc của các timeline + bài Sự kiện (kể cả bài gắn qua cây Topic đệ quy). */
function buildEvents(g: PublicGraph): PublicEventSummaryDto[] {
  const covered = new Set<string>();
  const events: PublicEventSummaryDto[] = [
    ...buildEventsFromTimelines(g, covered),
    ...buildEventsFromUncoveredArticles(g, covered),
  ];
  return events.sort((x, y) => x.startYear - y.startYear);
}

// ---------- API cho trang ----------

export async function fetchPeriods(): Promise<PublicPeriodDto[]> {
  return (await loadGraph()).periods;
}

export async function fetchEvents(): Promise<PublicEventSummaryDto[]> {
  return buildEvents(await loadGraph());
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

  const allEvents = buildEvents(mergedGraph);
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

  const rawEvents = allEvents.filter(
    (e) =>
      (e.periodSlug && ownAndDescendantSlugs.has(e.periodSlug)) ||
      Boolean(e.topicId && descendantTopicIds.has(e.topicId)),
  );

  const events: PublicEventSummaryDto[] = rawEvents.map((e) => {
    const matchedStage = childBranchMeta.find(
      (m) =>
        Boolean(e.periodSlug && m.branchSlugs.has(e.periodSlug)) ||
        Boolean(e.topicId && m.branchTopicIds.has(e.topicId)),
    );
    return matchedStage ? { ...e, stageId: matchedStage.child.id } : e;
  });

  const children: PublicSubPeriodDto[] = childBranchMeta.map(({ child, branchSlugs, branchTopicIds }) => {
    const childEvents = events.filter(
      (e) =>
        e.stageId === child.id ||
        Boolean(e.periodSlug && branchSlugs.has(e.periodSlug)) ||
        Boolean(e.topicId && branchTopicIds.has(e.topicId)),
    );
    return {
      ...child,
      eventCount: childEvents.length,
      figureCount: 0,
    };
  });

  return {
    ...period,
    topics: [],
    figures: [],
    events,
    parent,
    children,
    locations: [],
    concurrentPeriods: computeConcurrentPeriods(period, g.periods, ownAndDescendantSlugs, 6),
    concurrentEvents: [],
  };
}

/** Trang đọc chi tiết (/bai-viet/[slug]). */
export async function fetchEntityBySlug(slug: string): Promise<PublicEntityDetailDto | null> {
  const [article, g] = await Promise.all([fetchArticle(slug), loadGraph()]);
  if (!article) return null;
  const summary = g.bySlug.get(slug) ?? article;
  const periodSlug = g.periodSlugOf(summary);
  const rootCategorySlug = g.rootCategorySlugOf(article) || (article.category?.slug ?? '');
  const meta = sanitizeMetadata(article.metadata) ?? {};

  // Gợi ý bài viết cùng chủ đề (Topic), cùng thẻ (Tag) hoặc cùng chuyên mục (Category).
  const seen = new Set<string>([article.id]);
  const sameTopicCandidates = article.topicId
    ? g.articles.filter((a) => a.id !== article.id && a.topicId === article.topicId)
    : [];
  const combinedRelated = [...article.related, ...sameTopicCandidates].filter((r) => {
    if (seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });

  const relatedByTag = combinedRelated.slice(0, 8).map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.title,
    type: g.rootCategorySlugOf(r) || (r.category?.slug ?? ''),
    categoryName: r.category?.name ?? null,
    summary: r.summary,
    dateLabel: r.dateLabel,
  }));

  const period = g.periods.find((p) => p.slug === periodSlug) ?? null;
  return {
    id: article.id,
    slug: article.slug,
    name: article.title,
    type: rootCategorySlug,
    topicId: article.topicId ?? summary.topicId ?? null,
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

/** Danh sách từ endpoint công khai bất kỳ (bài học /public/lessons, lộ trình /learning-paths). */
export async function fetchPublicList<T>(endpoint: string): Promise<T[]> {
  try {
    /* eslint-disable-next-line no-restricted-syntax -- Server Component data fetching */
    const response = await fetch(`${API_URL}${endpoint}`, { cache: 'no-store' });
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
  PublicCategoryShowcaseItemDto,
} from './landing.dto';
