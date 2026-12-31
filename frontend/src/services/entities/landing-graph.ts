import { cache } from 'react';
import {
  fetchArticles,
  fetchCategories,
  fetchTimelines,
  fetchTopics,
  findRootCategory,
  type ArticleMetadata,
  type PublicArticleSummary,
  type PublicCategory,
  type PublicTimeline,
  type PublicTimelineNode,
  type PublicTopicRef,
} from '@/services/public/public-content.service';
import type { PublicPeriodDto } from './landing.dto';

export interface LifeNodeRef {
  id: string;
  title: string;
  description?: string | null;
  dateText: string | null;
  year: number | null;
  month: number | null;
  day: number | null;
  endYear: number | null;
  timeline: { id: string; slug: string; title: string };
}

/**
 * Làm sạch Article.metadata khi ĐỌC. JSONB không có schema ở DB: dữ liệu ghi thẳng (script nhập,
 * SQL tay) có thể sai kiểu (vd. `titles` là chuỗi thay vì mảng) — không được làm sập trang công khai.
 */
export const asText = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

export const asList = (v: unknown): string[] | undefined => {
  if (Array.isArray(v)) {
    const list = v.map(asText).filter((s): s is string => Boolean(s));
    return list.length ? list : undefined;
  }
  const one = asText(v);
  return one ? [one] : undefined;
};

export const asObject = (v: unknown): Record<string, unknown> | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;

export function sanitizeMetadata(raw: unknown): ArticleMetadata | null {
  const m = asObject(raw);
  if (!m) return null;
  const aliases = asList(m.aliases);
  const sources = asList(m.sources);
  if (!aliases && !sources) return null;
  return { aliases, sources };
}

export interface PublicGraph {
  categories: PublicCategory[];
  articles: PublicArticleSummary[];
  timelines: PublicTimeline[];
  periods: PublicPeriodDto[];
  topics: PublicTopicRef[];
  bySlug: Map<string, PublicArticleSummary>;
  byId: Map<string, PublicArticleSummary>;
  /** Slug chuyên mục gốc của bài viết (lấy động từ DB). */
  rootCategorySlugOf: (article: { category: { id: string; slug?: string } | null } | null | undefined) => string;
  /** Chuyên mục trực tiếp của bài viết (nếu có). */
  eventTypeOf: (article: PublicArticleSummary | undefined) => PublicCategory | undefined;
  periodSlugOf: (article: PublicArticleSummary) => string | null;
  rootTopicOf: (topicId: string | null | undefined) => PublicTopicRef | undefined;
  /** Tập hợp đệ quy tất cả `topicId` thuộc nhánh Topic này (chính nó + con + cháu... N cấp). */
  descendantTopicIdsOf: (rootTopicId: string | null | undefined) => Set<string>;
  /** Mốc timeline trỏ tới 1 bài (kèm dòng thời gian chứa mốc). */
  nodesOf: (articleSlug: string) => LifeNodeRef[];
}

/** Đi hết lên tổ tiên của 1 Topic (chặn vòng lặp nếu dữ liệu lỗi). */
export function findRootTopic(
  topics: PublicTopicRef[],
  topicId: string | null | undefined,
): PublicTopicRef | undefined {
  const byId = new Map(topics.map((t) => [t.id, t]));
  let cur = topicId ? byId.get(topicId) : undefined;
  const seen = new Set<string>();
  while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
    seen.add(cur.id);
    cur = byId.get(cur.parentId);
  }
  return cur;
}

/** Tập hợp đệ quy mọi `topicId` con/cháu của `rootTopicId` (gồm cả `rootTopicId`). */
export function collectDescendantTopicIds(
  topics: PublicTopicRef[],
  rootTopicId: string | null | undefined,
): Set<string> {
  if (!rootTopicId) return new Set<string>();
  const childrenByParent = new Map<string, string[]>();
  for (const t of topics) {
    if (!t.parentId) continue;
    const list = childrenByParent.get(t.parentId) ?? [];
    list.push(t.id);
    childrenByParent.set(t.parentId, list);
  }
  const result = new Set<string>();
  const stack = [rootTopicId];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (result.has(id)) continue;
    result.add(id);
    for (const childId of childrenByParent.get(id) ?? []) {
      if (!result.has(childId)) stack.push(childId);
    }
  }
  return result;
}

/**
 * Tìm Timeline gần nhất trên cây tổ tiên Topic (Topic con -> Topic cha -> Topic ông...).
 */
export function findNearestTimelinePeriodId(
  topicId: string | null | undefined,
  topicById: Map<string, PublicTopicRef>,
  periodIdByTopicId: Map<string, string>,
  excludeTopicId?: string | null,
): string | null {
  let cur = topicId ? topicById.get(topicId) : undefined;
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    if (cur.id !== excludeTopicId && periodIdByTopicId.has(cur.id)) {
      return periodIdByTopicId.get(cur.id)!;
    }
    cur = cur.parentId ? topicById.get(cur.parentId) : undefined;
  }
  return null;
}

export function comparePeriodOrder(
  a: Pick<PublicPeriodDto, 'displayOrder' | 'name'>,
  b: Pick<PublicPeriodDto, 'displayOrder' | 'name'>,
): number {
  const orderDiff = (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
  if (orderDiff !== 0) return orderDiff;
  return a.name.localeCompare(b.name, 'vi');
}

export function siblingPeriods(period: PublicPeriodDto, all: PublicPeriodDto[]) {
  const siblings = all
    .filter((p) => (period.parentId ? p.parentId === period.parentId : !p.parentId))
    .sort(comparePeriodOrder);
  const i = siblings.findIndex((p) => p.id === period.id);
  return {
    prev: i > 0 ? siblings[i - 1] : null,
    next: i >= 0 && i < siblings.length - 1 ? siblings[i + 1] : null,
  };
}

function parseDeclaredRangeText(text: string): [number, number] | null {
  const matches = [...text.matchAll(/(\d[\d.]*)\s*(TCN)?/gi)];
  const years: number[] = [];
  for (const m of matches) {
    const rawNum = Number(m[1].replace(/\./g, ''));
    if (!Number.isFinite(rawNum)) continue;
    const isBce = Boolean(m[2]);
    if (!isBce && rawNum < 40) continue;
    years.push(isBce ? -rawNum : rawNum);
  }
  if (years.length >= 2) {
    return [Math.min(...years), Math.max(...years)];
  }
  return null;
}

export function resolvePeriodYearBounds(
  period: Pick<PublicPeriodDto, 'timeLabel' | 'name'>,
): [number, number] | null {
  return parseDeclaredRangeText(period.timeLabel ?? '') ?? parseDeclaredRangeText(period.name);
}

function findRootPeriodId(periodId: string, byId: ReadonlyMap<string, PublicPeriodDto>): string {
  let cur = byId.get(periodId);
  const seen = new Set<string>();
  while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
    seen.add(cur.id);
    cur = byId.get(cur.parentId);
  }
  return cur?.id ?? periodId;
}

/**
 * Tìm các thời kỳ/giai đoạn thực sự "cùng thời" (khác gốc Việt Nam ⇄ Thế giới và có khoảng năm giao thoa).
 */
export function computeConcurrentPeriods(
  current: PublicPeriodDto,
  all: PublicPeriodDto[],
  excludeSlugs: ReadonlySet<string>,
  limit = 6,
): PublicPeriodDto[] {
  const byId = new Map(all.map((p) => [p.id, p]));
  const myRootId = findRootPeriodId(current.id, byId);
  const myBounds = resolvePeriodYearBounds(current);

  const crossBranchCandidates = all.filter(
    (p) =>
      p.slug !== current.slug &&
      !excludeSlugs.has(p.slug) &&
      findRootPeriodId(p.id, byId) !== myRootId,
  );

  if (myBounds) {
    const [myMin, myMax] = myBounds;
    const overlapping = crossBranchCandidates
      .map((candidate) => {
        const bounds = resolvePeriodYearBounds(candidate);
        if (!bounds) return null;
        const [cMin, cMax] = bounds;
        const overlap = Math.min(myMax, cMax) - Math.max(myMin, cMin);
        if (overlap < 0) return null;
        const span = Math.max(1, cMax - cMin);
        return { candidate, score: overlap / span };
      })
      .filter((x): x is { candidate: PublicPeriodDto; score: number } => Boolean(x))
      .sort((a, b) => b.score - a.score || comparePeriodOrder(a.candidate, b.candidate))
      .slice(0, limit)
      .map((x) => x.candidate);

    if (overlapping.length > 0) return overlapping;
  }

  return [];
}

/**
 * Chọn dòng thời gian mặc định đại diện cho mỗi Topic khi có nhiều Timeline cùng `topicId`:
 * luôn giữ Timeline có `displayOrder` nhỏ nhất (không để phần tử đứng sau ghi đè mù quáng).
 */
export function buildDefaultTimelineByTopicId(
  timelines: readonly PublicTimeline[],
): Map<string, PublicTimeline> {
  const byTopicId = new Map<string, PublicTimeline>();
  for (const t of timelines) {
    if (!t.topicId) continue;
    const existing = byTopicId.get(t.topicId);
    const existingOrder = existing?.displayOrder ?? Number.POSITIVE_INFINITY;
    const candidateOrder = t.displayOrder ?? Number.POSITIVE_INFINITY;
    if (!existing || candidateOrder < existingOrder) {
      byTopicId.set(t.topicId, t);
    }
  }
  return byTopicId;
}

interface TopicMetaFields {
  eyebrow: string | null;
  description: string | null;
  displayOrder: number | null;
}

function readTopicMeta(topic: PublicTopicRef | undefined): TopicMetaFields {
  if (!topic) return { eyebrow: null, description: null, displayOrder: null };
  const rec = topic as unknown as Record<string, unknown>;
  const eyebrow = typeof rec.eyebrow === 'string' ? rec.eyebrow : null;
  const description = typeof rec.description === 'string' ? rec.description : null;
  const displayOrder =
    typeof rec.displayOrder === 'number' && Number.isFinite(rec.displayOrder)
      ? rec.displayOrder
      : null;
  return { eyebrow, description, displayOrder };
}

function createVirtualTopicPeriod(topic: PublicTopicRef): PublicPeriodDto {
  const meta = readTopicMeta(topic);
  return {
    id: topic.id,
    parentId: null,
    slug: '',
    name: topic.name,
    timeLabel: meta.eyebrow?.trim() ?? '',
    displayOrder: meta.displayOrder ?? 0,
    startYear: 0,
    endYear: null,
    description: meta.description,
    coverImageUrl: null,
    totalArticleCount: 0,
    topicId: topic.id,
    topicName: topic.name,
    topicSlug: topic.slug,
    topicDescription: meta.description,
    topicDisplayOrder: meta.displayOrder,
    isVirtualTopic: true,
  };
}

function collectMissingAncestorTopics(
  timelines: readonly PublicTimeline[],
  topicById: ReadonlyMap<string, PublicTopicRef>,
  periodIdByTopicId: ReadonlyMap<string, string>,
): PublicTopicRef[] {
  const virtualTopics = new Map<string, PublicTopicRef>();
  for (const t of timelines) {
    const linkedTopic = t.topic ?? (t.topicId ? topicById.get(t.topicId) : undefined);
    let curId = linkedTopic?.parentId ?? null;
    const seen = new Set<string>();
    while (curId && !seen.has(curId)) {
      seen.add(curId);
      const ancestor = topicById.get(curId);
      if (!ancestor) break;
      if (!periodIdByTopicId.has(ancestor.id) && !virtualTopics.has(ancestor.id)) {
        virtualTopics.set(ancestor.id, ancestor);
      }
      curId = ancestor.parentId ?? null;
    }
  }
  return Array.from(virtualTopics.values());
}

/**
 * Period cha/con suy đệ quy theo cây Topic (`Timeline.topic.parentId` leo lên tổ tiên gần nhất có Timeline
 * hoặc Topic tổ tiên ảo khi Topic cha có 0 Timeline trực tiếp),
 * sắp xếp hoàn toàn theo `displayOrder` CMS và lấy nhãn phụ `timeLabel` từ `topic.eyebrow`.
 */
export function buildPeriods(timelines: PublicTimeline[], topics: PublicTopicRef[] = []): PublicPeriodDto[] {
  const topicById = new Map<string, PublicTopicRef>(topics.map((t) => [t.id, t]));
  for (const t of timelines) {
    if (t.topic && !topicById.has(t.topic.id)) {
      topicById.set(t.topic.id, t.topic);
    }
  }
  const defaultTimelineByTopicId = buildDefaultTimelineByTopicId(timelines);
  const periodIdByTopicId = new Map<string, string>(
    Array.from(defaultTimelineByTopicId.entries(), ([topicId, tl]) => [topicId, tl.id]),
  );

  const missingAncestors = collectMissingAncestorTopics(timelines, topicById, periodIdByTopicId);
  for (const ancestor of missingAncestors) {
    periodIdByTopicId.set(ancestor.id, ancestor.id);
  }

  const realPeriods: PublicPeriodDto[] = timelines.map((t) => {
    const linkedTopic = t.topic ?? (t.topicId ? topicById.get(t.topicId) : undefined);
    const parentTopicId = linkedTopic?.parentId ?? null;
    const resolvedTopicId = t.topicId ?? linkedTopic?.id ?? null;
    const parentId = findNearestTimelinePeriodId(
      parentTopicId,
      topicById,
      periodIdByTopicId,
      resolvedTopicId,
    );
    const meta = readTopicMeta(linkedTopic);
    return {
      ...periodFromTimeline(t, meta.eyebrow),
      parentId,
      topicId: resolvedTopicId,
      topicName: linkedTopic?.name ?? null,
      topicSlug: linkedTopic?.slug ?? null,
      topicDescription: meta.description,
      topicDisplayOrder: meta.displayOrder,
    };
  });

  const virtualPeriods: PublicPeriodDto[] = missingAncestors.map((ancestor) => ({
    ...createVirtualTopicPeriod(ancestor),
    parentId: findNearestTimelinePeriodId(
      ancestor.parentId ?? null,
      topicById,
      periodIdByTopicId,
      ancestor.id,
    ),
  }));

  return [...realPeriods, ...virtualPeriods].sort(comparePeriodOrder);
}

export function countUniqueNodeArticleSlugs(t: Pick<PublicTimeline, 'nodes'>): number {
  const uniqueSlugs = new Set<string>();
  for (const node of t.nodes ?? []) {
    for (const slug of extractNodeArticleSlugs(node)) {
      uniqueSlugs.add(slug);
    }
  }
  return uniqueSlugs.size;
}

export function periodFromTimeline(t: PublicTimeline, fallbackEyebrow?: string | null): PublicPeriodDto {
  const eyebrow = t.topic?.eyebrow ?? fallbackEyebrow ?? null;
  const nodeArticleCount = countUniqueNodeArticleSlugs(t);
  return {
    id: t.id,
    parentId: null,
    slug: t.slug,
    name: t.title,
    timeLabel: eyebrow?.trim() ?? '',
    displayOrder: t.displayOrder,
    startYear: 0,
    endYear: null,
    description: t.description,
    coverImageUrl: t.coverImageUrl,
    totalArticleCount: Math.max(t.totalTopicArticles ?? 0, nodeArticleCount),
  };
}

/** Lấy mọi slug bài viết gắn với 1 mốc Timeline (gồm cả `node.articles` N-N và `node.article` 1-N). */
export function extractNodeArticleSlugs(node: PublicTimelineNode): string[] {
  const slugs = new Set<string>();
  for (const a of node.articles ?? []) {
    if (a?.slug) slugs.add(a.slug);
  }
  if (node.article?.slug) slugs.add(node.article.slug);
  return [...slugs];
}

export function buildNodesByArticle(timelines: PublicTimeline[]): Map<string, LifeNodeRef[]> {
  const nodesByArticle = new Map<string, LifeNodeRef[]>();
  for (const t of timelines) {
    for (const n of t.nodes) {
      const slugs = extractNodeArticleSlugs(n);
      if (slugs.length === 0) continue;
      const ref: LifeNodeRef = { ...n, timeline: { id: t.id, slug: t.slug, title: t.title } };
      for (const slug of slugs) {
        nodesByArticle.set(slug, [...(nodesByArticle.get(slug) ?? []), ref]);
      }
    }
  }
  return nodesByArticle;
}

/**
 * Thời kỳ của 1 bài = Timeline gắn với Topic của bài, hoặc leo đệ quy lên Topic cha/ông gần nhất có Timeline.
 */
export function createPeriodSlugResolver(
  timelines: PublicTimeline[],
  topics: PublicTopicRef[] = [],
): (a: PublicArticleSummary) => string | null {
  const topicById = new Map<string, PublicTopicRef>(topics.map((t) => [t.id, t]));
  for (const t of timelines) {
    if (t.topic && !topicById.has(t.topic.id)) topicById.set(t.topic.id, t.topic);
  }
  const defaultByTopicId = buildDefaultTimelineByTopicId(timelines);
  const topicTimeline = new Map<string, string>(
    Array.from(defaultByTopicId.entries(), ([topicId, tl]) => [topicId, tl.slug]),
  );

  return (a: PublicArticleSummary) => {
    let curId = a.topicId;
    const seen = new Set<string>();
    while (curId && !seen.has(curId)) {
      seen.add(curId);
      const hit = topicTimeline.get(curId);
      if (hit) return hit;
      curId = topicById.get(curId)?.parentId ?? null;
    }
    return null;
  };
}

const LANDING_GRAPH_NODE_LIMIT = 3;

/** Tải 1 lần mỗi request: chuyên mục + bài viết nổi bật + dòng thời gian rút gọn + Topic. */
export const loadGraph = cache(async (): Promise<PublicGraph> => {
  const [categories, rawArticles, timelines, topics] = await Promise.all([
    fetchCategories(),
    fetchArticles({ limit: 200 }),
    fetchTimelines({ nodeLimit: LANDING_GRAPH_NODE_LIMIT }),
    fetchTopics(),
  ]);
  const articles = rawArticles.map((a) => ({ ...a, metadata: sanitizeMetadata(a.metadata) }));
  const catById = new Map(categories.map((c) => [c.id, c]));
  const rootCategorySlugOf: PublicGraph['rootCategorySlugOf'] = (a) =>
    findRootCategory(categories, a?.category?.id)?.slug ?? a?.category?.slug ?? '';

  // Loại sự kiện = chuyên mục con (có cha) mà bài viết thuộc về.
  const eventTypeOf: PublicGraph['eventTypeOf'] = (a) => {
    const cat = a?.category ? catById.get(a.category.id) : undefined;
    return cat?.parentId ? cat : undefined;
  };

  const bySlug = new Map(articles.map((a) => [a.slug, a]));
  const byId = new Map(articles.map((a) => [a.id, a]));

  const nodesByArticle = buildNodesByArticle(timelines);
  const periodSlugOf = createPeriodSlugResolver(timelines, topics);

  return {
    categories,
    articles,
    timelines,
    periods: buildPeriods(timelines, topics),
    topics,
    bySlug,
    byId,
    rootCategorySlugOf,
    eventTypeOf,
    periodSlugOf,
    rootTopicOf: (topicId) => findRootTopic(topics, topicId),
    descendantTopicIdsOf: (rootTopicId) => collectDescendantTopicIds(topics, rootTopicId),
    nodesOf: (articleSlug) => nodesByArticle.get(articleSlug) ?? [],
  };
});
