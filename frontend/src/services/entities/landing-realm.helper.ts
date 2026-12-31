import {
  fetchCategories,
  fetchTimelines,
  fetchTopics,
  findRootCategory,
  type PublicArticleSummary,
  type PublicCategory,
  type PublicTimeline,
  type PublicTopicRef,
} from '@/services/public/public-content.service';
import type { PublicEventSummaryDto, PublicPeriodDto } from './landing.dto';
import {
  buildPeriods,
  collectDescendantTopicIds,
  comparePeriodOrder,
  createPeriodSlugResolver,
  findRootTopic,
  type PublicGraph,
} from './landing-graph';
import { buildCuratedTimelineEvents } from './landing-timeline.helper';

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
  readonly topicId?: string | null;
  readonly periodLabel: string;
  readonly subEraCount: number;
}

export interface TimelineRealmBundleDto {
  readonly periods: PublicPeriodDto[];
  readonly summaryPeriods: PublicPeriodDto[];
  readonly events: PublicEventSummaryDto[];
  readonly availableRealms: TimelineRealmSummaryDto[];
  readonly categories: PublicCategory[];
  readonly resolvedRealmId: string | null;
}

/** Tập hợp đệ quy tất cả Period con/cháu của `rootPeriodId` đúng theo `displayOrder` CMS. */
export function collectDescendantPeriods(
  periods: PublicPeriodDto[],
  rootPeriodId: string,
): PublicPeriodDto[] {
  const directChildren = periods
    .filter((p) => p.parentId === rootPeriodId)
    .sort(comparePeriodOrder);
  return directChildren.flatMap((child) => [child, ...collectDescendantPeriods(periods, child.id)]);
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

function countActiveSubErasForRoots(
  roots: readonly PublicPeriodDto[],
  allPeriods: PublicPeriodDto[],
  nodeCountByPeriodId: ReadonlyMap<string, number>,
): number {
  const seenPeriodIds = new Set<string>();
  const leaves: PublicPeriodDto[] = [];
  for (const root of roots) {
    for (const candidate of [root, ...collectDescendantPeriods(allPeriods, root.id)]) {
      if (seenPeriodIds.has(candidate.id)) continue;
      seenPeriodIds.add(candidate.id);
      leaves.push(candidate);
    }
  }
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
  const topPeriods = summaryPeriods
    .filter((period) => !period.parentId)
    .sort(comparePeriodOrder);

  const groups = new Map<string, PublicPeriodDto[]>();
  const groupOrder: string[] = [];
  for (const period of topPeriods) {
    const key = period.topicId?.trim() || period.id;
    const existing = groups.get(key);
    if (existing) {
      existing.push(period);
    } else {
      groups.set(key, [period]);
      groupOrder.push(key);
    }
  }

  return groupOrder
    .map((key) => {
      const siblings = groups.get(key) ?? [];
      const primary = siblings[0];
      return {
        id: primary.id,
        slug: primary.topicSlug?.trim() || primary.slug,
        title: primary.topicName?.trim() || primary.name,
        topicId: primary.topicId ?? null,
        periodLabel: primary.timeLabel,
        subEraCount: countActiveSubErasForRoots(siblings, summaryPeriods, nodeCountByPeriodId),
      };
    })
    .filter((realm) => realm.subEraCount > 0);
}

function resolveMatchedRealm(
  availableRealms: readonly TimelineRealmSummaryDto[],
  summaryPeriods: readonly PublicPeriodDto[],
  normalizedTarget: string,
): TimelineRealmSummaryDto | undefined {
  const direct = availableRealms.find(
    (realm) =>
      realm.id === normalizedTarget ||
      realm.slug === normalizedTarget ||
      realm.topicId === normalizedTarget,
  );
  if (direct) return direct;

  const matchedRootPeriod = summaryPeriods.find(
    (period) =>
      !period.parentId &&
      (period.id === normalizedTarget ||
        period.slug === normalizedTarget ||
        period.topicId === normalizedTarget),
  );
  if (!matchedRootPeriod) return undefined;
  const targetTopicId = matchedRootPeriod.topicId?.trim();
  return availableRealms.find(
    (realm) =>
      realm.id === matchedRootPeriod.id ||
      (targetTopicId && realm.topicId === targetTopicId),
  );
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
    return {
      periods: [],
      summaryPeriods,
      events: [],
      availableRealms,
      categories,
      resolvedRealmId: null,
    };
  }

  const normalizedTarget = targetRealmId?.trim();
  if (normalizedTarget === TIMELINE_REALM_ALL) {
    const fullTimelines = await fetchTimelines();
    const graph = createLightweightGraph(fullTimelines, topics, categories);
    return {
      periods: graph.periods,
      summaryPeriods,
      events: buildCuratedTimelineEvents(graph),
      availableRealms,
      categories,
      resolvedRealmId: TIMELINE_REALM_ALL,
    };
  }

  const matchedRealm = normalizedTarget
    ? resolveMatchedRealm(availableRealms, summaryPeriods, normalizedTarget)
    : undefined;
  const resolvedRealm =
    matchedRealm ??
    (!normalizedTarget || options?.fallbackToDefault
      ? resolveDefaultRealmSummary(availableRealms)
      : undefined);

  if (!resolvedRealm) {
    return {
      periods: [],
      summaryPeriods,
      events: [],
      availableRealms,
      categories,
      resolvedRealmId: null,
    };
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
      summaryPeriods,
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
    summaryPeriods,
    events: buildCuratedTimelineEvents(branchGraph),
    availableRealms,
    categories,
    resolvedRealmId: resolvedRealm.id,
  };
}
