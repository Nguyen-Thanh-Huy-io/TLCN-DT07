"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { resolveEffectiveCategorySelectionIds } from "@/components/filters/CategoryHierarchyFilterSection";
import { computeTagFacetsFromItems } from "@/components/filters/PublicContentFilterSections";
import {
  getPublicTimelineNodes,
  type PublicCategory,
} from "@/services/public/public-content.service";
import { EMPTY_FILTERS, type TimelineFilters } from "./TimelineChrome";
import type { TimelineRealmSummary } from "./TimelineRealmSwitch";
import { TimelineViewMode } from "./timeline-tree.strategy";
import type { Era, SubEra, TimelineEvent } from "./sk-adapter";
import type { TimelineDetailPayload } from "./TimelineNodes";
import {
  TIMELINE_NODES_ERROR_MESSAGE,
  TIMELINE_NODES_PAGE_SIZE,
  TIMELINE_REALM_ALL_PARAM,
  collectTagNamesById,
  computeInitialActiveRealmId,
  computeInitialFocusedTocId,
  computeTimelineBranchCounts,
  countEvents,
  expandEraForCompare,
  expandSubEras,
  filterEras,
  getBlockingRealmState,
  matchesEvent,
  neighborEvent,
  pickSelectedNode,
  readSaved,
  resolveTocSelection,
  resolveValidatedTocFocus,
  toRealmSummariesFromEras,
  toTocNodes,
  toggleSavedId,
} from "./timeline-explorer.util";
import {
  toTimeNodes,
  useTimelineRealmLoader,
  useTimelineServerSearch,
} from "./useTimelineRealmLoader";

export function useTimelineExplorerState({
  initialEras,
  availableRealms,
  categories,
  canvasRef,
  initialFocusTocId = null,
  initialScopeSlug = null,
  initialRealmPartial = false,
}: {
  initialEras: Era[];
  availableRealms?: TimelineRealmSummary[];
  categories: PublicCategory[];
  canvasRef: RefObject<HTMLDivElement | null>;
  initialFocusTocId?: string | null;
  initialScopeSlug?: string | null;
  initialRealmPartial?: boolean;
}) {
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
  const isCompareMode = viewMode === TimelineViewMode.COMPARE;

  const applyFocusFromEra = useCallback((owner: Era, focusTocId: string) => {
    setFocusedTocId(resolveValidatedTocFocus(owner, focusTocId));
    setSelected("");
    setFilters((prev) => ({ ...prev, eras: [], subs: [] }));
  }, []);

  const realmState = useTimelineRealmLoader({
    initialEras,
    availableRealms,
    initialFocusTocId,
    initialScopeSlug,
    initialRealmPartial,
    onApplyFocusFromEra: applyFocusFromEra,
  });

  const {
    baseEras,
    rootEras,
    hasRealmSwitch,
    activeRealmId,
    activeRealm,
    loadingRealmKey,
    realmLoadError,
    ensureRealmLoaded,
    appendTimelineNodes,
    retryRealmLoad,
  } = realmState;

  const [loadingSubSlug, setLoadingSubSlug] = useState<string | null>(null);
  const [nodeLoadErrorBySlug, setNodeLoadErrorBySlug] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );
  const inFlightSubSlugsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    void Promise.resolve().then(() => {
      setSaved(readSaved());
    });
  }, []);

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
  }, [
    baseEras,
    effectiveFilters,
    query,
    bookmarksOnly,
    saved,
    fallbackEventRootId,
    categoriesByNameOrSlug,
    categories,
  ]);

  const tagOptions = useMemo(() => {
    const allowedCategoryIds = new Set(
      resolveEffectiveCategorySelectionIds(effectiveFilters, categories),
    );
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
  }, [
    baseEras,
    effectiveFilters,
    categories,
    query,
    bookmarksOnly,
    saved,
    fallbackEventRootId,
    categoriesByNameOrSlug,
  ]);

  const tagNamesById = useMemo(() => collectTagNamesById(allNodes), [allNodes]);

  const eras = useMemo(() => {
    const allowedCategoryIds = new Set(
      resolveEffectiveCategorySelectionIds(effectiveFilters, categories),
    );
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
  }, [
    baseEras,
    effectiveFilters,
    categories,
    query,
    bookmarksOnly,
    saved,
    fallbackEventRootId,
    categoriesByNameOrSlug,
  ]);

  const countFor = (draft: TimelineFilters) => {
    const mergedDraft = focusedTocId
      ? { ...draft, eras: tocSelection.eras, subs: tocSelection.subs }
      : draft;
    const allowedCategoryIds = new Set(
      resolveEffectiveCategorySelectionIds(mergedDraft, categories),
    );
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

  const handleFocusFromToc = (tocId: string) => {
    setFocusedTocId(tocId);
    canvasRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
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
  };

  const handleLoadMoreNodes = useCallback(
    async (sub: SubEra) => {
      const slug = sub.slug?.trim();
      if (!slug || inFlightSubSlugsRef.current.has(slug)) return;
      inFlightSubSlugsRef.current.add(slug);
      setLoadingSubSlug(slug);
      setNodeLoadErrorBySlug((prev) => {
        if (!prev.has(slug)) return prev;
        const next = new Map(prev);
        next.delete(slug);
        return next;
      });

      try {
        const res = await getPublicTimelineNodes(slug, {
          offset: sub.timeNodes.length,
          limit: TIMELINE_NODES_PAGE_SIZE,
        });
        const eraTitle = rootEras.find((e) => e.id === sub.eraId)?.title ?? sub.title;
        appendTimelineNodes(slug, toTimeNodes(res.items, sub, eraTitle), res.total);
      } catch {
        setNodeLoadErrorBySlug((prev) => {
          const next = new Map(prev);
          next.set(slug, TIMELINE_NODES_ERROR_MESSAGE);
          return next;
        });
      } finally {
        inFlightSubSlugsRef.current.delete(slug);
        setLoadingSubSlug((current) => (current === slug ? null : current));
      }
    },
    [rootEras, appendTimelineNodes],
  );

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

  const { isBlockingRealmError, isBlockingRealmLoading } = getBlockingRealmState(
    isCompareMode,
    hasRealmSwitch,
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

  const activeCategoryIds = useMemo(
    () => [...allowedCompareCategoryIds],
    [allowedCompareCategoryIds],
  );
  const isServerSearchActive =
    !isCompareMode &&
    !bookmarksOnly &&
    Boolean(query.trim() || activeCategoryIds.length > 0 || filters.tags.length > 0);
  const serverSearch = useTimelineServerSearch({
    isActive: isServerSearchActive,
    query,
    rootTopicId: hasRealmSwitch ? (activeRealm?.topicId ?? activeRealmId ?? undefined) : undefined,
    categoryIds: activeCategoryIds,
    tagIds: filters.tags,
  });

  const hasAnyFacetFilter = Boolean(
    filters.rootCategoryId || filters.subCategoryIds.length > 0 || filters.tags.length > 0,
  );
  const hasContentFilter = Boolean(query || hasAnyFacetFilter || bookmarksOnly);
  const hasAnyActiveFilter = Boolean(
    hasContentFilter || focusedTocId || filters.eras.length || filters.subs.length,
  );

  return {
    ...realmState,
    query, setQuery, filters, setFilters, focusedTocId, viewMode, compact, setCompact,
    sheetOpen, setSheetOpen, active, setActive, detail, setDetail, setSelected, saved,
    dockSidebar, setDockSidebar, tocOpen, setTocOpen, bookmarksOnly, setBookmarksOnly,
    isOverlayOpen, isCompareMode, allSubs, allNodes, compareRootEras, tocSelection,
    branchCategoryCounts, tagOptions, tagNamesById, eras, filterKey, visibleSubs,
    visibleNodes, selectedNode, tocNodes, isBlockingRealmError, isBlockingRealmLoading,
    activeSwitchLoadingId, hasAnyActiveFilter, activeCategoryIds, loadingSubSlug,
    nodeLoadErrorBySlug, isServerSearchActive, ...serverSearch, handleLoadMoreNodes,
    reset, countFor, handleFocusFromToc, clearTocFocus, handleSelectRealm,
    handleChangeViewMode, handleRetryRealmLoad, jump, toggleSaved,
    compareEventPredicate, moveEvent,
  };
}
