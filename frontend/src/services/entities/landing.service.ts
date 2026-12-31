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
  fetchTimelineBySlug,
  fetchTimelines,
  fetchTopics,
  findRootCategory,
  type PublicArticleDetail,
  type PublicArticleSummary,
  type PublicCategory,
  type PublicSiblingTimeline,
  type PublicTimeline,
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
  PublicCategoryShowcaseDto,
} from './landing.dto';
import {
  buildNodesByArticle,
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
import {
  buildArchiveArticleItems,
  buildCuratedEventsForSlugs,
  buildCuratedTimelineEvents,
} from './landing-timeline.helper';
import { collectDescendantPeriods } from './landing-realm.helper';

export { buildArchiveArticleItems } from './landing-timeline.helper';
export {
  TIMELINE_REALM_ALL,
  fetchTimelineRealmBundle,
} from './landing-realm.helper';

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
    isFeatured: Boolean(a.isFeatured),
  };
}

async function loadBranchTimelines(
  targetSummary: PublicTimeline,
  slug: string,
): Promise<PublicTimeline[]> {
  if (targetSummary.topicId) {
    const branch = await fetchTimelines({ rootTopicId: targetSummary.topicId });
    return branch.length > 0 ? branch : [targetSummary];
  }
  const single = await fetchTimelineBySlug(slug);
  return single ? [single] : [targetSummary];
}

function buildPeriodBranchGraph(
  categories: PublicCategory[],
  topics: PublicTopicRef[],
  allPeriods: PublicPeriodDto[],
  branchTimelines: PublicTimeline[],
  rawTopicArticles: PublicArticleSummary[],
): PublicGraph {
  const articles = rawTopicArticles.map((a) => ({ ...a, metadata: sanitizeMetadata(a.metadata) }));
  const catById = new Map(categories.map((c) => [c.id, c]));
  const nodesByArticle = buildNodesByArticle(branchTimelines);
  return {
    categories,
    articles,
    timelines: branchTimelines,
    periods: allPeriods,
    topics,
    bySlug: new Map(articles.map((a) => [a.slug, a])),
    byId: new Map(articles.map((a) => [a.id, a])),
    rootCategorySlugOf: (a) =>
      findRootCategory(categories, a?.category?.id)?.slug ?? a?.category?.slug ?? '',
    eventTypeOf: (a) => {
      const cat = a?.category ? catById.get(a.category.id) : undefined;
      return cat?.parentId ? cat : undefined;
    },
    periodSlugOf: createPeriodSlugResolver(branchTimelines, topics),
    rootTopicOf: (topicId) => findRootTopic(topics, topicId),
    descendantTopicIdsOf: (rootTopicId) => collectDescendantTopicIds(topics, rootTopicId),
    nodesOf: (articleSlug) => nodesByArticle.get(articleSlug) ?? [],
  };
}

export async function fetchPeriodBySlug(slug: string): Promise<PublicPeriodDetailDto | null> {
  const [summaryTimelines, topics, categories] = await Promise.all([
    fetchTimelines({ summary: true }),
    fetchTopics(),
    fetchCategories(),
  ]);
  const targetSummary = summaryTimelines.find((t) => t.slug === slug);
  if (!targetSummary) return null;

  const allPeriods = buildPeriods(summaryTimelines, topics);
  const period = allPeriods.find((p) => p.slug === slug);
  if (!period) return null;

  const descendantPeriods = collectDescendantPeriods(allPeriods, period.id);
  const ownAndDescendantSlugs = new Set([slug, ...descendantPeriods.map((c) => c.slug)]);
  const descendantTopicIds = collectDescendantTopicIds(topics, targetSummary.topicId);

  const [branchTimelines, rawTopicArticles] = await Promise.all([
    loadBranchTimelines(targetSummary, slug),
    descendantTopicIds.size > 0
      ? fetchArticles({ topicIds: [...descendantTopicIds], limit: 1500 })
      : Promise.resolve([]),
  ]);

  const timeline =
    branchTimelines.find((t) => t.slug === slug) ?? targetSummary;
  const mergedGraph = buildPeriodBranchGraph(
    categories,
    topics,
    allPeriods,
    branchTimelines,
    rawTopicArticles,
  );

  const parent = period.parentId ? (allPeriods.find((p) => p.id === period.parentId) ?? null) : null;
  const rawDirectChildren = allPeriods
    .filter((p) => p.parentId === period.id)
    .sort(comparePeriodOrder);
  const seenChildTopics = new Set<string>();
  const directChildPeriods = rawDirectChildren.filter((p) => {
    const key = p.topicId?.trim() || p.id;
    if (seenChildTopics.has(key)) return false;
    seenChildTopics.add(key);
    return true;
  });

  const childBranchMeta = directChildPeriods.map((c) => {
    const childTopicKey = c.topicId?.trim();
    const siblingChildren = childTopicKey
      ? rawDirectChildren.filter((item) => item.topicId?.trim() === childTopicKey)
      : [c];
    const branchSlugs = new Set<string>();
    for (const sib of siblingChildren) {
      if (sib.slug) branchSlugs.add(sib.slug);
      for (const sub of collectDescendantPeriods(allPeriods, sib.id)) {
        if (sub.slug) branchSlugs.add(sub.slug);
      }
    }
    const childTimeline = summaryTimelines.find((t) => t.id === c.id);
    const branchTopicIds = collectDescendantTopicIds(
      topics,
      childTimeline?.topicId ?? c.topicId,
    );
    return {
      child: {
        ...c,
        name: c.topicName?.trim() || c.name,
      },
      branchSlugs,
      branchTopicIds,
    };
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
      ? summaryTimelines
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
    concurrentPeriods: computeConcurrentPeriods(period, allPeriods, ownAndDescendantSlugs, 6),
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
    needTopicPeriod ? fetchTimelines({ summary: true }) : Promise.resolve([]),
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
