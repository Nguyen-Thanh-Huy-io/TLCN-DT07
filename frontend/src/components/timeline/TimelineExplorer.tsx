"use client";

import { ReactNode, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion";
import {
  ArrowDownUp,
  ArrowRight,
  BookOpen,
  Columns2,
  Landmark,
  Loader2,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  computeRecursiveCategoryBranchCounts,
  resolveEffectiveCategorySelectionIds,
} from "@/components/filters/CategoryHierarchyFilterSection";
import {
  GuidedTourButton,
  TourButtonVariant,
} from "@/features/guided-tour/components/GuidedTourTrigger";
import { TourId } from "@/features/guided-tour/utils/tour.registry";
import {
  computeTagFacetsFromItems,
  matchesSelectedTags,
} from "@/components/filters/PublicContentFilterSections";
import { TocDrawer, type TocNode } from "@/components/common/TocDrawer";
import { type PublicCategory } from "@/services/public/public-content.service";
import {
  Button,
  compactPeriod,
  EMPTY_FILTERS,
  EventDetailModal,
  FilterBar,
  FilterSheet,
  Heading,
  Minimap,
  type TimelineFilters,
} from "./TimelineChrome";
import { EraSection, HorizontalExplorer, LazySubEraList, SubEraSection } from "./TimelineSections";
import { TimelineCompareView } from "./TimelineCompareView";
import {
  normalizeFocusTocIdForScopedEras,
  promoteRootEraToChildEras,
  resolveInitialRealmId,
  TimelineRealmSwitch,
  type TimelineRealmSummary,
} from "./TimelineRealmSwitch";
import { TimelineViewMode } from "./timeline-tree.strategy";
import { SK_SELECTED_CLASS, type Era, type SubEra, type TimeNode, type TimelineEvent } from "./sk-adapter";
import type { TimelineDetailPayload } from "./TimelineNodes";

const SAVED_STORAGE_KEY = "hisgo:timeline:saved-events";
const TIMELINE_REALM_API_PATH = "/api/public/timeline-realm";
const TIMELINE_REALM_ALL_PARAM = "all";
const URL_QUERY_SCOPE = "scope";
const URL_QUERY_FOCUS = "focus";
const REALM_LOAD_ERROR_MESSAGE = "Không thể tải dữ liệu nhánh lịch sử này. Vui lòng thử lại.";
const BACKGROUND_HYDRATION_TIMEOUT_MS = 1500;
const BACKGROUND_HYDRATION_FALLBACK_MS = 150;

type IdleCallbackHandle = number;
type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => IdleCallbackHandle;
  cancelIdleCallback?: (handle: IdleCallbackHandle) => void;
};

interface TimelineRealmApiResponse {
  readonly eras: Era[];
}

export interface TimelineExplorerProps {
  eras: Era[];
  availableRealms?: TimelineRealmSummary[];
  categories?: PublicCategory[];
  hero?: ReactNode;
  initialFocusTocId?: string | null;
  initialScopeSlug?: string | null;
  initialRealmPartial?: boolean;
}

function toRealmSummariesFromEras(eras: readonly Era[]): TimelineRealmSummary[] {
  return eras.map((era) => ({
    id: era.id,
    slug: era.slug,
    title: era.title,
    periodLabel: era.periodLabel,
    subEraCount: era.subEras.length,
  }));
}

function mergeLoadedEras(prev: ReadonlyMap<string, Era>, incoming: readonly Era[]): Map<string, Era> {
  const next = new Map(prev);
  for (const era of incoming) {
    next.set(era.id, era);
  }
  return next;
}

function buildOrderedRootEras(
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

function eraOwnsFocusTocId(era: Era, tocId: string): boolean {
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

function TimelineSearchParamsReader({
  onInitialParams,
}: {
  onInitialParams: (scope: string | null, focus: string | null) => void;
}) {
  const searchParams = useSearchParams();
  const didReadRef = useRef(false);

  useEffect(() => {
    if (didReadRef.current) return;
    didReadRef.current = true;
    const scope = searchParams.get(URL_QUERY_SCOPE)?.trim() || null;
    const focus = searchParams.get(URL_QUERY_FOCUS)?.trim() || null;
    if (!scope && !focus) return;
    void Promise.resolve().then(() => {
      onInitialParams(scope, focus);
    });
  }, [searchParams, onInitialParams]);

  return null;
}

function TimelineRealmStatusCard({
  isLoading,
  errorMessage,
  onRetry,
}: {
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
}) {
  if (isLoading) {
    return (
      <div
        className="rounded-2xl border border-[#E2D5B8] bg-[#FFFDF8]/95 p-6 shadow-[0_8px_24px_rgba(61,32,20,0.05)]"
        role="status"
        aria-live="polite"
      >
        <div className="mb-5 flex items-center gap-2.5 text-sm font-semibold text-[#7A1F24]">
          <Loader2 size={18} className="animate-spin" />
          <span>Đang tải dữ liệu nhánh lịch sử...</span>
        </div>
        <div className="space-y-4">
          <div className="h-5 w-52 animate-pulse rounded bg-[#E8DEC5]" />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-28 animate-pulse rounded-xl border border-[#EAE0C8] bg-[#FAF5E6]" />
            <div className="h-28 animate-pulse rounded-xl border border-[#EAE0C8] bg-[#FAF5E6]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sk-empty" role="alert">
      <Landmark size={36} />
      <Heading>Không thể tải nhánh lịch sử</Heading>
      <p>{errorMessage ?? REALM_LOAD_ERROR_MESSAGE}</p>
      <Button className="sk-primary" onClick={onRetry}>
        <RotateCcw size={15} /> Thử lại
      </Button>
    </div>
  );
}

function readSaved(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_STORAGE_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

interface FilterScope {
  query: string;
  bookmarksOnly: boolean;
  saved: string[];
  allowedCategoryIds: Set<string>;
  selectedTags: string[];
  fallbackEventRootId: string | null;
}

function resolveTimelineEventCategoryId(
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

function matchesEvent(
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

function expandSubEras(subs: readonly SubEra[]): SubEra[] {
  return subs.flatMap((s) =>
    s.alternateTimelines && s.alternateTimelines.length > 0 ? s.alternateTimelines : [s],
  );
}

function expandEraForCompare(era: Era): Era {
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

function filterEras(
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

function countEvents(eras: Era[]): number {
  return eras.reduce(
    (sum, e) => sum + e.subEras.reduce((s, sb) => s + countSubEraEvents(sb), 0),
    0,
  );
}

const TOC_ERA_PREFIX = "era:";
const TOC_SUB_PREFIX = "sub:";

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
    return {
      id: `${TOC_SUB_PREFIX}${s.id}`,
      title: s.title,
      subtitle: s.periodLabel ? compactPeriod(s.periodLabel) : undefined,
      count: countSubEraNodes(s) + childSum,
      ...(children.length > 0 ? { children } : {}),
    };
  });
}

function toTocNodes(eras: Era[]): TocNode[] {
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

function resolveTocSelection(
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

function toggleSavedId(saved: string[], id: string): string[] {
  const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
  try {
    localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable in private mode
  }
  return next;
}

function neighborEvent(nodes: TimeNode[], eventId: string, direction: 1 | -1) {
  const entries = nodes.flatMap((n) => n.events.map((event) => ({ event, node: n })));
  const i = entries.findIndex((x) => x.event.id === eventId);
  return i === -1 ? null : entries[(i + direction + entries.length) % entries.length];
}

function pickSelectedNode(nodes: TimeNode[], selectedId: string): TimeNode | undefined {
  const chosen = nodes.find((n) => n.id === selectedId) ?? nodes[0];
  return chosen?.events.length ? chosen : nodes.find((n) => n.events.length > 0);
}

function collectTagNamesById(nodes: TimeNode[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const n of nodes) {
    for (const ev of n.events) {
      for (const t of ev.tagItems) map.set(t.id, t.name);
    }
  }
  return map;
}

function computeTimelineBranchCounts(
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
          const cid = resolveTimelineEventCategoryId(ev, categoriesByNameOrSlug, fallbackEventRootId);
          if (cid) directCounts[cid] = (directCounts[cid] ?? 0) + 1;
        }
      }
    }
  }
  return computeRecursiveCategoryBranchCounts(categories, directCounts);
}

function syncRealmScopeToUrl(slug: string | undefined): void {
  if (!slug || typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("scope", slug);
  url.searchParams.delete("focus");
  window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function TimelineFloatingTocButton({
  visible,
  hasRealmSwitch,
  eraCount,
  onOpen,
}: {
  visible: boolean;
  hasRealmSwitch: boolean;
  eraCount: number;
  onOpen: () => void;
}) {
  if (!visible) return null;
  const mobilePos = hasRealmSwitch ? "right-3 bottom-20" : "bottom-4 left-3";
  return (
    <button
      type="button"
      className={`fixed z-40 flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2D5B8] bg-[#FFFCF5]/95 px-3.5 py-2 text-xs font-bold text-[#7A1F24] shadow-lg backdrop-blur-xs transition hover:bg-[#F5EEDC] md:top-1/2 md:right-0 md:bottom-auto md:left-auto md:-translate-y-1/2 md:rounded-l-xl md:rounded-r-none md:border-r-0 md:px-3 md:py-2.5 md:hover:pr-4 ${mobilePos}`}
      onClick={onOpen}
      title="Mục lục thời kỳ lịch sử"
      aria-label="Mở mục lục thời kỳ"
    >
      <BookOpen size={15} />
      <span>Mục lục</span>
      {eraCount > 0 && (
        <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7A1F24] px-1 text-[10px] font-extrabold text-white">
          {eraCount}
        </span>
      )}
    </button>
  );
}

function TimelineExplorerMainView({
  viewMode,
  isRealmLoading,
  realmLoadError,
  onRetryRealmLoad,
  rootEras,
  compareEventPredicate,
  allNodesCount,
  visibleNodes,
  visibleSubs,
  selectedNode,
  eras,
  activeRealmId,
  hasAnyActiveFilter,
  query,
  filterKey,
  bookmarksOnly,
  compact,
  saved,
  progress,
  onDetail,
  onSave,
  onSelectNode,
  onActive,
  onReset,
}: {
  viewMode: TimelineViewMode;
  isRealmLoading: boolean;
  realmLoadError: string | null;
  onRetryRealmLoad: () => void;
  rootEras: Era[];
  compareEventPredicate: (ev: TimelineEvent) => boolean;
  allNodesCount: number;
  visibleNodes: TimeNode[];
  visibleSubs: SubEra[];
  selectedNode: TimeNode | null;
  eras: Era[];
  activeRealmId: string | null;
  hasAnyActiveFilter: boolean;
  query: string;
  filterKey: string;
  bookmarksOnly: boolean;
  compact: boolean;
  saved: string[];
  progress: ReturnType<typeof useSpring>;
  onDetail: (d: TimelineDetailPayload) => void;
  onSave: (id: string) => void;
  onSelectNode: (id: string) => void;
  onActive: (id: string) => void;
  onReset: () => void;
}) {
  if (isRealmLoading) {
    return (
      <TimelineRealmStatusCard
        isLoading
        errorMessage={null}
        onRetry={onRetryRealmLoad}
      />
    );
  }
  if (realmLoadError) {
    return (
      <TimelineRealmStatusCard
        isLoading={false}
        errorMessage={realmLoadError}
        onRetry={onRetryRealmLoad}
      />
    );
  }
  if (viewMode === TimelineViewMode.COMPARE) {
    return (
      <TimelineCompareView
        key={rootEras.length}
        rootEras={rootEras}
        matchesEventPredicate={compareEventPredicate}
        onDetail={onDetail}
        onSave={onSave}
        saved={saved}
      />
    );
  }
  if (allNodesCount === 0) {
    return (
      <div className="sk-empty">
        <Landmark size={36} />
        <Heading>Chưa có dấu mốc nào được xuất bản</Heading>
        <p>Dòng thời gian sẽ hiển thị khi có sự kiện được xuất bản trong hệ thống.</p>
      </div>
    );
  }
  if (visibleNodes.length === 0) {
    return (
      <div className="sk-empty">
        <Search size={36} />
        <Heading>Chưa tìm thấy dấu mốc</Heading>
        <p>Thử một từ khóa khác hoặc mở rộng bộ lọc của bạn.</p>
        <Button className="sk-primary" onClick={onReset}>
          Xóa bộ lọc <X size={15} />
        </Button>
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={viewMode}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
      >
        {viewMode === TimelineViewMode.HORIZONTAL ? (
          <HorizontalExplorer
            visibleNodes={visibleNodes.filter((n) => n.events.length)}
            selectedNode={selectedNode!}
            onSelectNode={onSelectNode}
            subs={visibleSubs}
            onDetail={onDetail}
            onSave={onSave}
            saved={saved}
          />
        ) : (
          eras.map((e, ei) => {
            const isSingleSub = e.subEras.length === 1;
            const eraResetKey = `${e.id}-${query}-${filterKey}-${bookmarksOnly}`;
            return (
              <EraSection
                key={`${activeRealmId ?? "all"}-${e.id}-${hasAnyActiveFilter ? "filtered" : "all"}`}
                title={e.title}
                slug={e.slug}
                period={e.periodLabel}
                index={ei}
                overview={e.overview}
                defaultOpen={ei === 0 || eras.length === 1 || hasAnyActiveFilter}
              >
                <motion.div key="spine-progress" className="sk-spine-progress" style={{ scaleY: progress }} />
                <LazySubEraList
                  subEras={e.subEras}
                  resetKey={eraResetKey}
                  renderSubEra={(s) => {
                    const isDuplicateTitle =
                      isSingleSub || s.title.trim().toLowerCase() === e.title.trim().toLowerCase();
                    return (
                      <SubEraSection
                        key={`${s.id}-${query}-${filterKey}-${bookmarksOnly}`}
                        subEra={s}
                        compact={compact}
                        onDetail={onDetail}
                        onSave={onSave}
                        saved={saved}
                        onActive={onActive}
                        hideSubHeading={isDuplicateTitle}
                      />
                    );
                  }}
                />
              </EraSection>
            );
          })
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function resolveValidatedTocFocus(ownerEra: Era, rawFocusTocId: string): string | null {
  const scopedEras = promoteRootEraToChildEras(ownerEra);
  const normalized = normalizeFocusTocIdForScopedEras(rawFocusTocId, ownerEra.id, scopedEras);
  if (!normalized) return null;
  return resolveTocSelection(scopedEras, normalized).label ? normalized : null;
}

function areAllRealmsInitiallyLoaded(
  initialEras: readonly Era[],
  availableRealms: readonly TimelineRealmSummary[] | undefined,
  hasExternalRealms: boolean,
): boolean {
  if (!hasExternalRealms || !availableRealms) return true;
  const loadedIds = new Set(initialEras.map((era) => era.id));
  return availableRealms.every((realm) => loadedIds.has(realm.id));
}

function computeInitialActiveRealmId(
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
    return resolveInitialRealmId(realmSummaries, initialScopeSlug, null) ?? realmSummaries[0]?.id ?? null;
  }
  return fromLoaded ?? initialEras[0]?.id ?? realmSummaries[0]?.id ?? null;
}

function computeInitialFocusedTocId(
  initialEras: readonly Era[],
  activeRealm: Era | null,
  initialFocusTocId: string | null,
): string | null {
  if (!initialFocusTocId) return null;
  const owner = activeRealm ?? initialEras.find((era) => eraOwnsFocusTocId(era, initialFocusTocId));
  return owner ? resolveValidatedTocFocus(owner, initialFocusTocId) : null;
}

function useTimelineRealmLoader({
  initialEras,
  availableRealms,
  initialFocusTocId,
  initialScopeSlug,
  initialRealmPartial = false,
  onApplyFocusFromEra,
}: {
  initialEras: Era[];
  availableRealms?: TimelineRealmSummary[];
  initialFocusTocId: string | null;
  initialScopeSlug: string | null;
  initialRealmPartial?: boolean;
  onApplyFocusFromEra: (owner: Era, focusTocId: string) => void;
}) {
  const hasExternalRealms = Boolean(availableRealms && availableRealms.length > 0);
  const realmSummaries = useMemo<TimelineRealmSummary[]>(
    () => (hasExternalRealms && availableRealms ? availableRealms : toRealmSummariesFromEras(initialEras)),
    [hasExternalRealms, availableRealms, initialEras],
  );
  const hasRealmSwitch = realmSummaries.length >= 2;

  const [loadedErasById, setLoadedErasById] = useState<ReadonlyMap<string, Era>>(
    () => new Map(initialEras.map((era) => [era.id, era])),
  );
  const [allRealmsLoaded, setAllRealmsLoaded] = useState<boolean>(() =>
    areAllRealmsInitiallyLoaded(initialEras, availableRealms, hasExternalRealms),
  );
  const [loadingRealmKey, setLoadingRealmKey] = useState<string | null>(null);
  const [realmLoadError, setRealmLoadError] = useState<string | null>(null);
  const [failedRealmKey, setFailedRealmKey] = useState<string | null>(null);
  const [pendingFocusTocId, setPendingFocusTocId] = useState<string | null>(null);
  const inFlightRealmKeysRef = useRef<Set<string>>(new Set());
  const hydratedRealmIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!initialRealmPartial) return;
    const initialEra = initialEras[0];
    if (!initialEra || hydratedRealmIdsRef.current.has(initialEra.id)) return;
    hydratedRealmIdsRef.current.add(initialEra.id);

    const controller = new AbortController();
    const realmParam = initialEra.slug || initialEra.id;
    const idleWindow = window as IdleWindow;

    const runHydration = () => {
      axios
        .get<TimelineRealmApiResponse>(TIMELINE_REALM_API_PATH, {
          params: { realm: realmParam },
          signal: controller.signal,
        })
        .then((response) => {
          if (controller.signal.aborted) return;
          const incoming = Array.isArray(response.data?.eras) ? response.data.eras : [];
          if (incoming.length === 0) return;
          setLoadedErasById((prev) => mergeLoadedEras(prev, incoming));
        })
        .catch(() => {
          // Silently ignore background hydration cancellation or transient errors.
        });
    };

    let idleHandle: IdleCallbackHandle | undefined;
    let timeoutHandle: number | undefined;
    if (typeof idleWindow.requestIdleCallback === "function") {
      idleHandle = idleWindow.requestIdleCallback(runHydration, {
        timeout: BACKGROUND_HYDRATION_TIMEOUT_MS,
      });
    } else {
      timeoutHandle = window.setTimeout(runHydration, BACKGROUND_HYDRATION_FALLBACK_MS);
    }

    return () => {
      controller.abort();
      if (idleHandle !== undefined && typeof idleWindow.cancelIdleCallback === "function") {
        idleWindow.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== undefined) {
        window.clearTimeout(timeoutHandle);
      }
    };
  }, [initialRealmPartial, initialEras]);

  const rootEras = useMemo(
    () => buildOrderedRootEras(initialEras, realmSummaries, loadedErasById, hasExternalRealms),
    [initialEras, realmSummaries, loadedErasById, hasExternalRealms],
  );

  const [activeRealmId, setActiveRealmId] = useState<string | null>(() =>
    computeInitialActiveRealmId(hasRealmSwitch, initialEras, realmSummaries, initialScopeSlug, initialFocusTocId),
  );

  const activeRealm = useMemo(() => {
    if (!hasRealmSwitch) return rootEras[0] ?? null;
    return activeRealmId ? loadedErasById.get(activeRealmId) ?? null : null;
  }, [hasRealmSwitch, activeRealmId, loadedErasById, rootEras]);

  const baseEras = useMemo(() => {
    if (hasRealmSwitch) {
      return activeRealm ? promoteRootEraToChildEras(activeRealm) : [];
    }
    return rootEras;
  }, [hasRealmSwitch, activeRealm, rootEras]);

  const loadRealm = useCallback(
    async (realmKey: string) => {
      if (realmKey === TIMELINE_REALM_ALL_PARAM && allRealmsLoaded) return;
      if (realmKey !== TIMELINE_REALM_ALL_PARAM && loadedErasById.has(realmKey)) return;
      if (inFlightRealmKeysRef.current.has(realmKey)) return;

      inFlightRealmKeysRef.current.add(realmKey);
      setLoadingRealmKey(realmKey);
      setRealmLoadError(null);
      setFailedRealmKey(null);

      try {
        const response = await axios.get<TimelineRealmApiResponse>(TIMELINE_REALM_API_PATH, {
          params: { realm: realmKey },
        });
        const incoming = Array.isArray(response.data?.eras) ? response.data.eras : [];
        if (incoming.length === 0) {
          throw new Error(REALM_LOAD_ERROR_MESSAGE);
        }
        setLoadedErasById((prev) => mergeLoadedEras(prev, incoming));
        if (realmKey === TIMELINE_REALM_ALL_PARAM) {
          setAllRealmsLoaded(true);
        }
      } catch {
        setRealmLoadError(REALM_LOAD_ERROR_MESSAGE);
        setFailedRealmKey(realmKey);
      } finally {
        inFlightRealmKeysRef.current.delete(realmKey);
        setLoadingRealmKey((current) => (current === realmKey ? null : current));
      }
    },
    [allRealmsLoaded, loadedErasById],
  );

  const handleInitialUrlParams = useCallback(
    (scope: string | null, focus: string | null) => {
      const effectiveFocus = focus ?? initialFocusTocId;
      const effectiveScope = scope ?? initialScopeSlug;

      if (effectiveFocus) {
        const owner = rootEras.find((era) => eraOwnsFocusTocId(era, effectiveFocus));
        if (owner) {
          setActiveRealmId(owner.id);
          onApplyFocusFromEra(owner, effectiveFocus);
          return;
        }
        if (!allRealmsLoaded) {
          setPendingFocusTocId(effectiveFocus);
          void loadRealm(TIMELINE_REALM_ALL_PARAM);
          return;
        }
      }

      if (effectiveScope && hasRealmSwitch) {
        const targetId = resolveInitialRealmId(realmSummaries, effectiveScope, null);
        if (!targetId) return;
        setActiveRealmId(targetId);
        if (!loadedErasById.has(targetId)) {
          void loadRealm(targetId);
        }
      }
    },
    [
      initialFocusTocId,
      initialScopeSlug,
      rootEras,
      allRealmsLoaded,
      hasRealmSwitch,
      realmSummaries,
      loadedErasById,
      onApplyFocusFromEra,
      loadRealm,
    ],
  );

  useEffect(() => {
    if (!pendingFocusTocId) return;
    const owner = rootEras.find((era) => eraOwnsFocusTocId(era, pendingFocusTocId));
    if (owner) {
      void Promise.resolve().then(() => {
        setActiveRealmId(owner.id);
        onApplyFocusFromEra(owner, pendingFocusTocId);
        setPendingFocusTocId(null);
      });
      return;
    }
    if (allRealmsLoaded) {
      void Promise.resolve().then(() => {
        setPendingFocusTocId(null);
      });
    }
  }, [pendingFocusTocId, rootEras, allRealmsLoaded, onApplyFocusFromEra]);

  const clearRealmError = useCallback(() => {
    setRealmLoadError(null);
    setFailedRealmKey(null);
  }, []);

  const ensureRealmLoaded = useCallback(
    (realmId: string) => {
      setActiveRealmId(realmId);
      clearRealmError();
      const targetRealm = realmSummaries.find((e) => e.id === realmId);
      syncRealmScopeToUrl(targetRealm?.slug);
      if (!loadedErasById.has(realmId)) {
        void loadRealm(realmId);
      }
    },
    [clearRealmError, realmSummaries, loadedErasById, loadRealm],
  );

  const ensureAllRealmsLoaded = useCallback(() => {
    if (!allRealmsLoaded) {
      void loadRealm(TIMELINE_REALM_ALL_PARAM);
    }
  }, [allRealmsLoaded, loadRealm]);

  const retryRealmLoad = useCallback(
    (isCompareMode: boolean) => {
      const keyToRetry =
        failedRealmKey ?? (isCompareMode ? TIMELINE_REALM_ALL_PARAM : activeRealmId);
      if (keyToRetry) {
        void loadRealm(keyToRetry);
      }
    },
    [failedRealmKey, activeRealmId, loadRealm],
  );

  return {
    realmSummaries,
    hasRealmSwitch,
    rootEras,
    activeRealmId,
    activeRealm,
    baseEras,
    allRealmsLoaded,
    loadingRealmKey,
    realmLoadError,
    handleInitialUrlParams,
    ensureRealmLoaded,
    ensureAllRealmsLoaded,
    retryRealmLoad,
  };
}

function getBlockingRealmState(
  isCompareMode: boolean,
  hasRealmSwitch: boolean,
  allRealmsLoaded: boolean,
  activeRealm: Era | null,
  realmLoadError: string | null,
) {
  const isWaitingCompareRealms = isCompareMode && !allRealmsLoaded;
  const isWaitingActiveRealm = hasRealmSwitch && !isCompareMode && !activeRealm;
  const isBlockingRealmError =
    Boolean(realmLoadError) && (isWaitingCompareRealms || isWaitingActiveRealm);
  const isBlockingRealmLoading =
    !isBlockingRealmError && (isWaitingCompareRealms || isWaitingActiveRealm);
  return { isBlockingRealmError, isBlockingRealmLoading };
}

export function TimelineExplorer({
  eras: initialEras,
  availableRealms,
  categories = [],
  hero,
  initialFocusTocId = null,
  initialScopeSlug = null,
  initialRealmPartial = false,
}: TimelineExplorerProps) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<TimelineFilters>(EMPTY_FILTERS);
  const [focusedTocId, setFocusedTocId] = useState<string | null>(() => {
    const hasSwitch = (availableRealms?.length ?? initialEras.length) >= 2;
    const summaries =
      availableRealms && availableRealms.length > 0
        ? availableRealms
        : toRealmSummariesFromEras(initialEras);
    const initialRealmId = computeInitialActiveRealmId(
      hasSwitch,
      initialEras,
      summaries,
      initialScopeSlug,
      initialFocusTocId,
    );
    const initialActive = initialRealmId
      ? initialEras.find((era) => era.id === initialRealmId) ?? null
      : (initialEras[0] ?? null);
    return computeInitialFocusedTocId(initialEras, initialActive, initialFocusTocId);
  });
  const [viewMode, setViewMode] = useState<TimelineViewMode>(TimelineViewMode.VERTICAL);
  const [compact, setCompact] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [active, setActive] = useState("");
  const [detail, setDetail] = useState<TimelineDetailPayload | null>(null);
  const [selected, setSelected] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [dockSidebar, setDockSidebar] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [bookmarksOnly, setBookmarksOnly] = useState(false);

  const isOverlayOpen = Boolean(detail || sheetOpen || tocOpen);

  const applyFocusFromEra = useCallback((owner: Era, focusTocId: string) => {
    setFocusedTocId(resolveValidatedTocFocus(owner, focusTocId));
    setSelected("");
    setFilters((prev) => ({ ...prev, eras: [], subs: [] }));
  }, []);

  const {
    realmSummaries,
    hasRealmSwitch,
    rootEras,
    activeRealmId,
    activeRealm,
    baseEras,
    allRealmsLoaded,
    loadingRealmKey,
    realmLoadError,
    handleInitialUrlParams,
    ensureRealmLoaded,
    ensureAllRealmsLoaded,
    retryRealmLoad,
  } = useTimelineRealmLoader({
    initialEras,
    availableRealms,
    initialFocusTocId,
    initialScopeSlug,
    initialRealmPartial,
    onApplyFocusFromEra: applyFocusFromEra,
  });

  useEffect(() => {
    void Promise.resolve().then(() => {
      setSaved(readSaved());
    });
  }, []);

  const canvas = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: canvas, offset: ["start end", "end start"] });
  const progress = useSpring(scrollYProgress, { stiffness: 70, damping: 25 });

  const allSubs = useMemo(
    () =>
      baseEras.flatMap((e) =>
        e.tocSubEras && e.tocSubEras.length > 0 ? e.tocSubEras : e.subEras,
      ),
    [baseEras],
  );
  const allNodes = useMemo(
    () => baseEras.flatMap((e) => expandSubEras(e.subEras).flatMap((s) => s.timeNodes)),
    [baseEras],
  );
  const allRootNodes = useMemo(
    () => rootEras.flatMap((e) => expandSubEras(e.subEras).flatMap((s) => s.timeNodes)),
    [rootEras],
  );
  const compareRootEras = useMemo(() => rootEras.map(expandEraForCompare), [rootEras]);

  const categoriesByNameOrSlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.slug.toLocaleLowerCase("vi"), c.id);
      map.set(c.name.toLocaleLowerCase("vi"), c.id);
    }
    return map;
  }, [categories]);

  const fallbackEventRootId = useMemo(
    () => categories.find((c) => !c.parentId)?.id ?? null,
    [categories],
  );

  const reset = () => {
    setQuery("");
    setFilters(EMPTY_FILTERS);
    setFocusedTocId(null);
    setBookmarksOnly(false);
  };

  const tocSelection = useMemo(
    () => resolveTocSelection(baseEras, focusedTocId),
    [baseEras, focusedTocId],
  );

  const effectiveFilters = useMemo<TimelineFilters>(
    () =>
      focusedTocId
        ? { ...filters, eras: tocSelection.eras, subs: tocSelection.subs }
        : filters,
    [filters, focusedTocId, tocSelection],
  );

  // Tính số dấu mốc theo từng categoryId trên phạm vi Thời kỳ, Chủ điểm & Tìm kiếm hiện tại
  const branchCategoryCounts = useMemo(() => {
    const erasWithoutCatFilter = filterEras(
      baseEras,
      { ...effectiveFilters, rootCategoryId: null, subCategoryIds: [] },
      {
        query,
        bookmarksOnly,
        saved,
        allowedCategoryIds: new Set(),
        selectedTags: effectiveFilters.tags,
        fallbackEventRootId,
      },
      categoriesByNameOrSlug,
    );
    return computeTimelineBranchCounts(
      erasWithoutCatFilter,
      categories,
      categoriesByNameOrSlug,
      fallbackEventRootId,
    );
  }, [baseEras, effectiveFilters, query, bookmarksOnly, saved, fallbackEventRootId, categoriesByNameOrSlug, categories]);

  const tagOptions = useMemo(() => {
    const allowedCategoryIds = new Set(resolveEffectiveCategorySelectionIds(effectiveFilters, categories));
    const erasWithoutTagFilter = filterEras(
      baseEras,
      { ...effectiveFilters, tags: [] },
      {
        query,
        bookmarksOnly,
        saved,
        allowedCategoryIds,
        selectedTags: [],
        fallbackEventRootId,
      },
      categoriesByNameOrSlug,
    );
    const eventsForTags = erasWithoutTagFilter.flatMap((e) =>
      expandSubEras(e.subEras).flatMap((s) => s.timeNodes.flatMap((n) => n.events)),
    );
    return computeTagFacetsFromItems(eventsForTags);
  }, [baseEras, effectiveFilters, categories, query, bookmarksOnly, saved, fallbackEventRootId, categoriesByNameOrSlug]);

  const tagNamesById = useMemo(() => collectTagNamesById(allNodes), [allNodes]);

  const eras = useMemo(() => {
    const allowedCategoryIds = new Set(resolveEffectiveCategorySelectionIds(effectiveFilters, categories));
    return filterEras(
      baseEras,
      effectiveFilters,
      {
        query,
        bookmarksOnly,
        saved,
        allowedCategoryIds,
        selectedTags: effectiveFilters.tags,
        fallbackEventRootId,
      },
      categoriesByNameOrSlug,
    );
  }, [baseEras, effectiveFilters, categories, query, bookmarksOnly, saved, fallbackEventRootId, categoriesByNameOrSlug]);

  const countFor = (draft: TimelineFilters) => {
    const mergedDraft = focusedTocId
      ? { ...draft, eras: tocSelection.eras, subs: tocSelection.subs }
      : draft;
    const allowedCategoryIds = new Set(resolveEffectiveCategorySelectionIds(mergedDraft, categories));
    return countEvents(
      filterEras(
        baseEras,
        mergedDraft,
        {
          query,
          bookmarksOnly,
          saved,
          allowedCategoryIds,
          selectedTags: mergedDraft.tags,
          fallbackEventRootId,
        },
        categoriesByNameOrSlug,
      ),
    );
  };

  const filterKey = `${JSON.stringify(filters)}-${focusedTocId ?? ""}`;
  const visibleSubs = useMemo(() => eras.flatMap((e) => expandSubEras(e.subEras)), [eras]);
  const visibleNodes = useMemo(() => visibleSubs.flatMap((s) => s.timeNodes), [visibleSubs]);
  const selectedNode = pickSelectedNode(visibleNodes, selected);
  const tocNodes = useMemo(() => toTocNodes(baseEras), [baseEras]);

  const activeTocId = focusedTocId ?? undefined;

  const handleFocusFromToc = (tocId: string) => {
    setFocusedTocId(tocId);
    canvas.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const clearTocFocus = () => {
    setFocusedTocId(null);
  };

  const handleSelectRealm = (nextRealmId: string) => {
    if (nextRealmId === activeRealmId) return;
    setFocusedTocId(null);
    setSelected("");
    setFilters((prev) => ({ ...prev, eras: [], subs: [] }));
    ensureRealmLoaded(nextRealmId);
  };

  const handleChangeViewMode = (nextMode: TimelineViewMode) => {
    setViewMode(nextMode);
    if (nextMode === TimelineViewMode.COMPARE) {
      ensureAllRealmsLoaded();
    }
  };

  const handleRetryRealmLoad = () => {
    retryRealmLoad(isCompareMode);
  };

  const jump = (id: string) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const toggleSaved = (id: string) => setSaved((v) => toggleSavedId(v, id));
  const allowedCompareCategoryIds = useMemo(
    () => new Set(resolveEffectiveCategorySelectionIds(filters, categories)),
    [filters, categories],
  );
  const compareEventPredicate = useCallback(
    (ev: TimelineEvent) =>
      matchesEvent(
        ev,
        {
          query,
          bookmarksOnly,
          saved,
          allowedCategoryIds: allowedCompareCategoryIds,
          selectedTags: filters.tags,
          fallbackEventRootId,
        },
        categoriesByNameOrSlug,
      ),
    [
      query,
      bookmarksOnly,
      saved,
      allowedCompareCategoryIds,
      filters.tags,
      fallbackEventRootId,
      categoriesByNameOrSlug,
    ],
  );

  const isCompareMode = viewMode === TimelineViewMode.COMPARE;
  const { isBlockingRealmError, isBlockingRealmLoading } = getBlockingRealmState(
    isCompareMode,
    hasRealmSwitch,
    allRealmsLoaded,
    activeRealm,
    realmLoadError,
  );
  const activeSwitchLoadingId =
    loadingRealmKey && loadingRealmKey !== TIMELINE_REALM_ALL_PARAM ? loadingRealmKey : null;

  const moveEvent = (direction: 1 | -1) => {
    if (!detail) return;
    const pool = isCompareMode
      ? allRootNodes
      : visibleNodes.length > 0
        ? visibleNodes
        : allNodes;
    const next =
      neighborEvent(pool, detail.event.id, direction) ??
      neighborEvent(allRootNodes, detail.event.id, direction);
    if (next) setDetail({ ...next, selectedArticle: null });
  };

  const hasAnyFacetFilter = Boolean(
    filters.rootCategoryId || filters.subCategoryIds.length > 0 || filters.tags.length > 0,
  );
  const hasContentFilter = Boolean(query || hasAnyFacetFilter || bookmarksOnly);
  const hasAnyActiveFilter = Boolean(
    hasContentFilter || focusedTocId || filters.eras.length || filters.subs.length,
  );

  return (
    <div className="sk-app">
      <Suspense fallback={null}>
        <TimelineSearchParamsReader onInitialParams={handleInitialUrlParams} />
      </Suspense>
      {hero}
      <div className={`sk-explorer ${hasRealmSwitch && !isCompareMode ? "pb-24" : ""}`}>
        <div className="sk-explorer-intro">
          <div>
            <Heading
              level={1}
              className="font-[family-name:var(--font-heading)] text-2xl sm:text-3xl font-extrabold text-[var(--text-body)] tracking-tight"
            >
              {bookmarksOnly ? "Dấu mốc đã lưu" : "Dòng chảy lịch sử ngàn năm"}
            </Heading>
            <p>
              {!bookmarksOnly && !isCompareMode && activeRealm?.overview
                ? activeRealm.overview
                : "Mỗi thời kỳ là một chương. Mỗi dấu mốc là một câu chuyện."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="sk-view-toggle" data-tour="timeline-view-toggle">
              <Button
                className={viewMode === TimelineViewMode.VERTICAL ? SK_SELECTED_CLASS : ""}
                onClick={() => handleChangeViewMode(TimelineViewMode.VERTICAL)}
              >
                <ArrowDownUp size={15} /> Trục dọc
              </Button>
              <Button
                className={viewMode === TimelineViewMode.HORIZONTAL ? SK_SELECTED_CLASS : ""}
                onClick={() => handleChangeViewMode(TimelineViewMode.HORIZONTAL)}
              >
                <ArrowRight size={16} /> Trục ngang
              </Button>
              <Button
                className={isCompareMode ? SK_SELECTED_CLASS : ""}
                onClick={() => handleChangeViewMode(TimelineViewMode.COMPARE)}
              >
                <Columns2 size={15} /> So sánh
              </Button>
            </div>
            <GuidedTourButton
              tourId={TourId.TIMELINE}
              variant={TourButtonVariant.LIGHT_TOOLBAR}
            />
          </div>
        </div>

        <FilterBar
          query={query}
          onQuery={setQuery}
          filters={filters}
          onFilters={setFilters}
          onOpenSheet={() => setSheetOpen(true)}
          eras={baseEras}
          subs={allSubs}
          categories={categories}
          tagNamesById={tagNamesById}
          compact={compact}
          onCompact={() => setCompact(!compact)}
          bookmarksOnly={bookmarksOnly}
          onBookmarksOnly={() => setBookmarksOnly(!bookmarksOnly)}
          savedCount={saved.length}
          focusedTocLabel={tocSelection.label}
          onClearTocFocus={clearTocFocus}
        />
        <FilterSheet
          open={sheetOpen}
          value={filters}
          onApply={(f) => {
            setFilters(f);
            setSheetOpen(false);
          }}
          onClose={() => setSheetOpen(false)}
          countFor={countFor}
          categories={categories}
          branchCategoryCounts={branchCategoryCounts}
          tagOptions={tagOptions}
        />

        <div className={`sk-workspace ${!dockSidebar ? "sk-workspace-full" : ""}`}>
          {dockSidebar && (
            <div className="sk-minimap-dock-wrap" data-tour="timeline-minimap">
              <div className="sk-minimap-dock-header">
                <button
                  type="button"
                  className="sk-dock-toggle-btn"
                  onClick={() => setDockSidebar(false)}
                  title="Thu gọn sang thanh bám đỉnh để mở rộng tối đa không gian"
                >
                  Thu gọn sang thanh bám đỉnh
                </button>
              </div>
              <Minimap
                eras={eras}
                active={active}
                totalEvents={countEvents(eras)}
                onJumpEra={(e) => jump(e.subEras[0]?.id)}
                onJumpSubEra={jump}
              />
            </div>
          )}

          <main className="sk-timeline-main" ref={canvas} data-tour="timeline-canvas">
            <TimelineExplorerMainView
              viewMode={viewMode}
              isRealmLoading={isBlockingRealmLoading}
              realmLoadError={isBlockingRealmError ? realmLoadError : null}
              onRetryRealmLoad={handleRetryRealmLoad}
              rootEras={compareRootEras}
              compareEventPredicate={compareEventPredicate}
              allNodesCount={allNodes.length}
              visibleNodes={visibleNodes}
              visibleSubs={visibleSubs}
              selectedNode={selectedNode ?? null}
              eras={eras}
              activeRealmId={activeRealm?.id ?? null}
              hasAnyActiveFilter={hasAnyActiveFilter}
              query={query}
              filterKey={filterKey}
              bookmarksOnly={bookmarksOnly}
              compact={compact}
              saved={saved}
              progress={progress}
              onDetail={setDetail}
              onSave={toggleSaved}
              onSelectNode={setSelected}
              onActive={setActive}
              onReset={reset}
            />
            <div className="sk-journey-end">
              <span />
              <Landmark size={18} />
              <span />
              <p>Lịch sử vẫn đang được viết tiếp.</p>
            </div>
          </main>
        </div>
      </div>

      <EventDetailModal
        detail={detail}
        onClose={() => setDetail(null)}
        onSelect={setDetail}
        onStep={moveEvent}
        saved={detail ? saved.includes(detail.event.id) : false}
        onSave={toggleSaved}
      />

      <TimelineFloatingTocButton
        visible={!isOverlayOpen && !isCompareMode}
        hasRealmSwitch={hasRealmSwitch}
        eraCount={eras.length}
        onOpen={() => setTocOpen(true)}
      />

      {hasRealmSwitch && activeRealmId && (
        <TimelineRealmSwitch
          realms={realmSummaries}
          activeRealmId={activeRealmId}
          loadingRealmId={activeSwitchLoadingId}
          hidden={Boolean(tocOpen || detail || sheetOpen || isCompareMode)}
          onSelectRealm={handleSelectRealm}
        />
      )}

      <TocDrawer
        open={tocOpen}
        onClose={() => setTocOpen(false)}
        heading="Mục lục thời kỳ"
        itemLabel="mốc sự kiện"
        nodes={tocNodes}
        activeId={activeTocId}
        totalCount={countEvents(baseEras)}
        onJump={handleFocusFromToc}
        onClearActive={clearTocFocus}
        allLabel="Tất cả thời kỳ"
      />
    </div>
  );
}
