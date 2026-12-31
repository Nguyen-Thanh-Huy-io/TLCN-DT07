import type { ReactNode } from "react";
import { computeRecursiveCategoryBranchCounts } from "@/components/filters/CategoryHierarchyFilterSection";
import { matchesSelectedTags } from "@/components/filters/PublicContentFilterSections";
import type { TocNode } from "@/components/common/TocDrawer";
import { type PublicCategory } from "@/services/public/public-content.service";
import { compactPeriod, type TimelineFilters } from "./TimelineChrome";
import {
  normalizeFocusTocIdForScopedEras,
  promoteRootEraToChildEras,
  resolveInitialRealmId,
  type TimelineRealmSummary,
} from "./TimelineRealmSwitch";
import type { Era, SubEra, TimeNode, TimelineEvent } from "./sk-adapter";
import type { CompareScopeOption } from "./timeline-compare.util";

export const SAVED_STORAGE_KEY = "hisgo:timeline:saved-events";
export const TIMELINE_REALM_API_PATH = "/bff/timeline-realm";
export const TIMELINE_REALM_ALL_PARAM = "all";
export const URL_QUERY_SCOPE = "scope";
export const URL_QUERY_FOCUS = "focus";
export const REALM_LOAD_ERROR_MESSAGE =
  "Không thể tải dữ liệu nhánh lịch sử này. Vui lòng thử lại.";
export const INITIAL_SSR_NODE_LIMIT = 5;
export const TIMELINE_NODES_PAGE_SIZE = 10;
export const TIMELINE_SEARCH_PAGE_SIZE = 24;
export const TIMELINE_SEARCH_DEBOUNCE_MS = 300;
export const TIMELINE_NODES_ERROR_MESSAGE =
  "Không thể tải thêm mốc. Vui lòng thử lại.";
export const TIMELINE_SEARCH_ERROR_MESSAGE =
  "Không thể tìm kiếm mốc lúc này. Vui lòng thử lại.";

export const TOC_ERA_PREFIX = "era:";
export const TOC_SUB_PREFIX = "sub:";

export interface TimelineRealmApiResponse {
  readonly eras: Era[];
}

export interface TimelineExplorerProps {
  eras: Era[];
  availableRealms?: TimelineRealmSummary[];
  compareScopeOptions?: readonly CompareScopeOption[];
  categories?: PublicCategory[];
  hero?: ReactNode;
  initialFocusTocId?: string | null;
  initialScopeSlug?: string | null;
  initialRealmPartial?: boolean;
}

export interface FilterScope {
  query: string;
  bookmarksOnly: boolean;
  saved: string[];
  allowedCategoryIds: Set<string>;
  selectedTags: string[];
  fallbackEventRootId: string | null;
}

export function toRealmSummariesFromEras(eras: readonly Era[]): TimelineRealmSummary[] {
  return eras.map((era) => ({
    id: era.id,
    slug: era.slug,
    title: era.title,
    topicId: era.topicId ?? null,
    periodLabel: era.periodLabel,
    subEraCount: era.subEras.length,
  }));
}

export function mergeLoadedEras(
  prev: ReadonlyMap<string, Era>,
  incoming: readonly Era[],
): Map<string, Era> {
  const next = new Map(prev);
  for (const era of incoming) {
    next.set(era.id, era);
  }
  return next;
}

function appendToSubEra(sub: SubEra, slug: string, incoming: TimeNode[], total: number): SubEra {
  const alternates = sub.alternateTimelines?.map((alt) => appendToSubEra(alt, slug, incoming, total));
  const base = alternates ? { ...sub, alternateTimelines: alternates } : sub;
  if (sub.slug !== slug) return base;
  const known = new Set(sub.timeNodes.map((n) => n.id));
  const fresh = incoming.filter((n) => !known.has(n.id));
  return {
    ...base,
    timeNodes: [...sub.timeNodes, ...fresh],
    totalItemCount: Math.max(sub.totalItemCount ?? 0, total),
  };
}

/** Gộp mốc tải theo yêu cầu vào đúng SubEra (và bản timeline anh em) mà không tải lại realm. */
export function appendNodesToEra(
  era: Era,
  timelineSlug: string,
  incoming: TimeNode[],
  total: number,
): Era {
  const apply = (subs: SubEra[]) => subs.map((s) => appendToSubEra(s, timelineSlug, incoming, total));
  return {
    ...era,
    subEras: apply(era.subEras),
    ...(era.tocSubEras ? { tocSubEras: apply(era.tocSubEras) } : {}),
  };
}

export function buildOrderedRootEras(
  initialEras: readonly Era[],
  realmSummaries: readonly TimelineRealmSummary[],
  loadedErasById: ReadonlyMap<string, Era>,
  hasExternalRealms: boolean,
): Era[] {
  if (!hasExternalRealms) return [...initialEras];
  const ordered: Era[] = [];
  const seenIds = new Set<string>();
  for (const summary of realmSummaries) {
    const loaded = loadedErasById.get(summary.id);
    if (loaded) {
      ordered.push(loaded);
      seenIds.add(loaded.id);
    }
  }
  for (const [id, era] of loadedErasById) {
    if (!seenIds.has(id)) ordered.push(era);
  }
  return ordered;
}

export function eraOwnsFocusTocId(era: Era, tocId: string): boolean {
  if (tocId.startsWith(TOC_ERA_PREFIX)) {
    const targetId = tocId.slice(TOC_ERA_PREFIX.length);
    if (era.id === targetId) return true;
    return (era.tocSubEras ?? era.subEras).some((s) => s.id === targetId);
  }
  if (tocId.startsWith(TOC_SUB_PREFIX)) {
    const targetId = tocId.slice(TOC_SUB_PREFIX.length);
    return (era.tocSubEras ?? era.subEras).some((s) => s.id === targetId);
  }
  return false;
}

export function readSaved(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function resolveTimelineEventCategoryId(
  event: TimelineEvent,
  categoriesByNameOrSlug: ReadonlyMap<string, string>,
  fallbackEventRootId: string | null,
): string | null {
  if (event.categoryId) return event.categoryId;
  const fromCode = event.categoryCode
    ? categoriesByNameOrSlug.get(event.categoryCode.toLocaleLowerCase("vi"))
    : undefined;
  if (fromCode) return fromCode;
  const fromLabel = event.category
    ? categoriesByNameOrSlug.get(event.category.toLocaleLowerCase("vi"))
    : undefined;
  return fromLabel ?? fallbackEventRootId;
}

export function matchesEvent(
  event: TimelineEvent,
  scope: FilterScope,
  categoriesByNameOrSlug: ReadonlyMap<string, string>,
): boolean {
  if (scope.allowedCategoryIds.size > 0) {
    const catId = resolveTimelineEventCategoryId(
      event,
      categoriesByNameOrSlug,
      scope.fallbackEventRootId,
    );
    if (!catId || !scope.allowedCategoryIds.has(catId)) return false;
  }
  if (!matchesSelectedTags(event, scope.selectedTags)) {
    return false;
  }
  if (scope.bookmarksOnly && !scope.saved.includes(event.id)) {
    return false;
  }
  const q = scope.query.trim().toLocaleLowerCase("vi");
  if (!q) return true;
  return [event.title, event.summary, event.category, ...event.tags]
    .join(" ")
    .toLocaleLowerCase("vi")
    .includes(q);
}

export function expandSubEras(subs: readonly SubEra[]): SubEra[] {
  return subs.flatMap((s) =>
    s.alternateTimelines && s.alternateTimelines.length > 0 ? s.alternateTimelines : [s],
  );
}

export function expandEraForCompare(era: Era): Era {
  const expandedSubEras = expandSubEras(era.subEras);
  const tocSource = era.tocSubEras && era.tocSubEras.length > 0 ? era.tocSubEras : era.subEras;
  const tocIds = new Set(tocSource.map((s) => s.id));
  const extraTocSubs = expandedSubEras.filter((s) => !tocIds.has(s.id));
  return {
    ...era,
    subEras: expandedSubEras,
    tocSubEras: extraTocSubs.length > 0 ? [...tocSource, ...extraTocSubs] : tocSource,
  };
}

function filterSubEraByEvents(
  sub: SubEra,
  scope: FilterScope,
  categoriesByNameOrSlug: ReadonlyMap<string, string>,
): SubEra {
  return {
    ...sub,
    timeNodes: sub.timeNodes
      .map((n) => ({
        ...n,
        events: n.events.filter((ev) => matchesEvent(ev, scope, categoriesByNameOrSlug)),
      }))
      .filter((n) => n.events.length > 0),
  };
}

function filterSubEraGroup(
  sub: SubEra,
  scope: FilterScope,
  categoriesByNameOrSlug: ReadonlyMap<string, string>,
): SubEra | null {
  if (sub.alternateTimelines && sub.alternateTimelines.length > 0) {
    const surviving = sub.alternateTimelines
      .map((alt) => filterSubEraByEvents(alt, scope, categoriesByNameOrSlug))
      .filter((alt) => alt.timeNodes.length > 0);
    if (surviving.length === 0) return null;
    const first = surviving[0];
    return surviving.length >= 2
      ? { ...first, alternateTimelines: surviving }
      : { ...first, alternateTimelines: undefined };
  }
  const filtered = filterSubEraByEvents(sub, scope, categoriesByNameOrSlug);
  return filtered.timeNodes.length > 0 ? filtered : null;
}

function matchesSubSelection(sub: SubEra, selectedSubIds: readonly string[]): boolean {
  if (selectedSubIds.includes(sub.id)) return true;
  return Boolean(sub.alternateTimelines?.some((alt) => selectedSubIds.includes(alt.id)));
}

export function filterEras(
  baseEras: Era[],
  f: TimelineFilters,
  scope: FilterScope,
  categoriesByNameOrSlug: ReadonlyMap<string, string>,
): Era[] {
  return baseEras
    .filter((e) => f.eras.length === 0 || f.eras.includes(e.id))
    .map((e) => {
      const pickedSubs = e.subEras.filter((s) => matchesSubSelection(s, f.subs));
      const sourceSubs = pickedSubs.length ? pickedSubs : e.subEras;
      const subEras = sourceSubs
        .map((s) => filterSubEraGroup(s, scope, categoriesByNameOrSlug))
        .filter((s): s is SubEra => s !== null);
      return { ...e, subEras };
    })
    .filter((e) => e.subEras.length > 0);
}

function countSubEraEvents(sub: SubEra): number {
  const targets =
    sub.alternateTimelines && sub.alternateTimelines.length > 0 ? sub.alternateTimelines : [sub];
  return targets.reduce(
    (sum, item) => sum + item.timeNodes.reduce((n, node) => n + node.events.length, 0),
    0,
  );
}

function countSubEraNodes(sub: SubEra): number {
  if (sub.alternateTimelines && sub.alternateTimelines.length > 0) {
    return sub.alternateTimelines.reduce((sum, item) => sum + item.timeNodes.length, 0);
  }
  return sub.timeNodes.length;
}

export function countEvents(eras: Era[]): number {
  return eras.reduce(
    (sum, e) => sum + e.subEras.reduce((s, sb) => s + countSubEraEvents(sb), 0),
    0,
  );
}

function buildSubEraTocBranch(
  subs: SubEra[],
  parentId: string,
  byId: Set<string>,
  visited: Set<string>,
): TocNode[] {
  const direct = subs.filter((s) => {
    if (visited.has(s.id)) return false;
    if (s.parentId === parentId) return true;
    return parentId === s.eraId && (!s.parentId || !byId.has(s.parentId)) && s.id !== s.eraId;
  });
  return direct.map((s) => {
    visited.add(s.id);
    const children = buildSubEraTocBranch(subs, s.id, byId, visited);
    const childSum = children.reduce((sum, c) => sum + c.count, 0);
    const representsTopic =
      Boolean(s.isVirtualTopic) || Boolean(s.alternateTimelines && s.alternateTimelines.length > 1);
    const displayTitle = representsTopic ? s.topicName?.trim() || s.title : s.title;
    return {
      id: `${TOC_SUB_PREFIX}${s.id}`,
      title: displayTitle,
      subtitle: s.periodLabel ? compactPeriod(s.periodLabel) : undefined,
      count: countSubEraNodes(s) + childSum,
      ...(children.length > 0 ? { children } : {}),
    };
  });
}

export function toTocNodes(eras: Era[]): TocNode[] {
  return eras.map((e) => {
    const sourceSubs = e.tocSubEras ?? e.subEras;
    const byId = new Set(sourceSubs.map((s) => s.id));
    const children = buildSubEraTocBranch(sourceSubs, e.id, byId, new Set([e.id]));
    const count = children.reduce((n, c) => n + c.count, 0);
    return {
      id: `${TOC_ERA_PREFIX}${e.id}`,
      title: e.title,
      subtitle: e.periodLabel ? compactPeriod(e.periodLabel) : undefined,
      count: count || e.subEras.reduce((n, s) => n + countSubEraNodes(s), 0),
      children,
    };
  });
}

function collectDescendantSubIds(subs: SubEra[], rootSubId: string): string[] {
  const result = new Set<string>([rootSubId]);
  let added = true;
  while (added) {
    added = false;
    for (const s of subs) {
      if (s.parentId && result.has(s.parentId) && !result.has(s.id)) {
        result.add(s.id);
        added = true;
      }
    }
  }
  return [...result];
}

export function resolveTocSelection(
  baseEras: Era[],
  focusedTocId: string | null,
): { eras: string[]; subs: string[]; label: string | null } {
  if (!focusedTocId) return { eras: [], subs: [], label: null };
  if (focusedTocId.startsWith(TOC_ERA_PREFIX)) {
    const eraId = focusedTocId.slice(TOC_ERA_PREFIX.length);
    const era = baseEras.find((e) => e.id === eraId);
    return { eras: era ? [era.id] : [], subs: [], label: era?.title ?? null };
  }
  if (focusedTocId.startsWith(TOC_SUB_PREFIX)) {
    const subId = focusedTocId.slice(TOC_SUB_PREFIX.length);
    const ownerEra = baseEras.find((e) =>
      (e.tocSubEras ?? e.subEras).some((s) => matchesSubSelection(s, [subId])),
    );
    const sourceSubs = ownerEra ? ownerEra.tocSubEras ?? ownerEra.subEras : [];
    const pickedSub = sourceSubs.find((s) => matchesSubSelection(s, [subId]));
    const targetSubIds = ownerEra
      ? collectDescendantSubIds(sourceSubs, pickedSub?.id ?? subId)
      : [subId];
    return {
      eras: ownerEra ? [ownerEra.id] : [],
      subs: targetSubIds,
      label: pickedSub?.title ?? null,
    };
  }
  return { eras: [], subs: [], label: null };
}

export function toggleSavedId(saved: string[], id: string): string[] {
  const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
  try {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable in private mode
  }
  return next;
}

export function neighborEvent(nodes: TimeNode[], eventId: string, direction: 1 | -1) {
  const entries = nodes.flatMap((n) => n.events.map((event) => ({ event, node: n })));
  const i = entries.findIndex((x) => x.event.id === eventId);
  return i === -1 ? null : entries[(i + direction + entries.length) % entries.length];
}

export function pickSelectedNode(nodes: TimeNode[], selectedId: string): TimeNode | undefined {
  const chosen = nodes.find((n) => n.id === selectedId) ?? nodes[0];
  return chosen?.events.length ? chosen : nodes.find((n) => n.events.length > 0);
}

export function collectTagNamesById(nodes: TimeNode[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const n of nodes) {
    for (const ev of n.events) {
      for (const t of ev.tagItems) map.set(t.id, t.name);
    }
  }
  return map;
}

export function computeTimelineBranchCounts(
  erasWithoutCatFilter: Era[],
  categories: PublicCategory[],
  categoriesByNameOrSlug: ReadonlyMap<string, string>,
  fallbackEventRootId: string | null,
): Map<string, number> {
  const directCounts: Record<string, number> = {};
  for (const era of erasWithoutCatFilter) {
    for (const sub of expandSubEras(era.subEras)) {
      for (const node of sub.timeNodes) {
        for (const ev of node.events) {
          const cid = resolveTimelineEventCategoryId(
            ev,
            categoriesByNameOrSlug,
            fallbackEventRootId,
          );
          if (cid) directCounts[cid] = (directCounts[cid] ?? 0) + 1;
        }
      }
    }
  }
  return computeRecursiveCategoryBranchCounts(categories, directCounts);
}

export function syncRealmScopeToUrl(slug: string | undefined): void {
  if (!slug || typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("scope", slug);
  url.searchParams.delete("focus");
  window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

export function resolveValidatedTocFocus(ownerEra: Era, rawFocusTocId: string): string | null {
  const scopedEras = promoteRootEraToChildEras(ownerEra);
  const normalized = normalizeFocusTocIdForScopedEras(rawFocusTocId, ownerEra.id, scopedEras);
  if (!normalized) return null;
  return resolveTocSelection(scopedEras, normalized).label ? normalized : null;
}

export function areAllRealmsInitiallyLoaded(
  initialEras: readonly Era[],
  availableRealms: readonly TimelineRealmSummary[] | undefined,
  hasExternalRealms: boolean,
): boolean {
  if (!hasExternalRealms || !availableRealms) return true;
  const loadedIds = new Set(initialEras.map((era) => era.id));
  return availableRealms.every((realm) => loadedIds.has(realm.id));
}

export function computeInitialActiveRealmId(
  hasRealmSwitch: boolean,
  initialEras: readonly Era[],
  realmSummaries: readonly TimelineRealmSummary[],
  initialScopeSlug: string | null,
  initialFocusTocId: string | null,
): string | null {
  if (!hasRealmSwitch) return null;
  const fromLoaded = resolveInitialRealmId(initialEras, initialScopeSlug, initialFocusTocId);
  if (initialFocusTocId && fromLoaded) return fromLoaded;
  if (initialScopeSlug) {
    return (
      resolveInitialRealmId(realmSummaries, initialScopeSlug, null) ??
      realmSummaries[0]?.id ??
      null
    );
  }
  return fromLoaded ?? initialEras[0]?.id ?? realmSummaries[0]?.id ?? null;
}

export function computeInitialFocusedTocId(
  initialEras: readonly Era[],
  activeRealm: Era | null,
  initialFocusTocId: string | null,
): string | null {
  if (!initialFocusTocId) return null;
  const owner = activeRealm ?? initialEras.find((era) => eraOwnsFocusTocId(era, initialFocusTocId));
  return owner ? resolveValidatedTocFocus(owner, initialFocusTocId) : null;
}

export function getBlockingRealmState(
  isCompareMode: boolean,
  hasRealmSwitch: boolean,
  activeRealm: Era | null,
  realmLoadError: string | null,
) {
  const isWaitingActiveRealm = hasRealmSwitch && !isCompareMode && !activeRealm;
  const isBlockingRealmError = Boolean(realmLoadError) && isWaitingActiveRealm;
  const isBlockingRealmLoading = !isBlockingRealmError && isWaitingActiveRealm;
  return { isBlockingRealmError, isBlockingRealmLoading };
}
