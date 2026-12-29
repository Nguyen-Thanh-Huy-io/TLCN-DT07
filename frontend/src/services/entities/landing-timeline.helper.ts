import type {
  PublicArticleSummary,
  PublicTimelineNode,
  PublicTimelineNodeArticle,
} from '@/services/public/public-content.service';
import type {
  PublicEventSummaryDto,
  PublicRelatedArticleChipDto,
} from './landing.dto';
import type { PublicGraph } from './landing-graph';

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
export function buildCuratedTimelineEvents(g: PublicGraph): PublicEventSummaryDto[] {
  const covered = new Set<string>();
  return buildEventsFromTimelines(g, covered, false).sort(
    compareChronologicalWithCuratedFirst,
  );
}

/** Chỉ duyệt các Timeline nằm trong `slugs` (tránh quét toàn bộ 145 timelines khi xem 1 giai đoạn). */
export function buildCuratedEventsForSlugs(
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
