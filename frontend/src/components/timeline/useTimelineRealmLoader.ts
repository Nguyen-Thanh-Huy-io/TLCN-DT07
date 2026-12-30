"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  promoteRootEraToChildEras,
  resolveInitialRealmId,
  type TimelineRealmSummary,
} from "./TimelineRealmSwitch";
import type { Era, SubEra, TimeNode, TimelineEvent } from "./sk-adapter";
import {
  searchPublicTimelineNodes,
  type PublicTimelineNodeDto,
  type PublicTimelineSearchNodeItem,
} from "@/services/public/public-content.service";
import {
  INITIAL_SSR_NODE_LIMIT,
  TIMELINE_SEARCH_DEBOUNCE_MS,
  TIMELINE_SEARCH_ERROR_MESSAGE,
  TIMELINE_SEARCH_PAGE_SIZE,
  REALM_LOAD_ERROR_MESSAGE,
  TIMELINE_REALM_ALL_PARAM,
  TIMELINE_REALM_API_PATH,
  appendNodesToEra,
  areAllRealmsInitiallyLoaded,
  buildOrderedRootEras,
  computeInitialActiveRealmId,
  eraOwnsFocusTocId,
  mergeLoadedEras,
  syncRealmScopeToUrl,
  toRealmSummariesFromEras,
  type TimelineRealmApiResponse,
} from "./timeline-explorer.util";

export function useTimelineRealmLoader({
  initialEras,
  availableRealms,
  initialFocusTocId,
  initialScopeSlug,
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
    () =>
      hasExternalRealms && availableRealms
        ? availableRealms
        : toRealmSummariesFromEras(initialEras),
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

  const appendTimelineNodes = useCallback(
    (timelineSlug: string, incomingNodes: TimeNode[], totalCount: number) => {
      setLoadedErasById((prev) => {
        const next = new Map(prev);
        for (const [id, era] of prev) {
          next.set(id, appendNodesToEra(era, timelineSlug, incomingNodes, totalCount));
        }
        return next;
      });
    },
    [],
  );

  const rootEras = useMemo(
    () => buildOrderedRootEras(initialEras, realmSummaries, loadedErasById, hasExternalRealms),
    [initialEras, realmSummaries, loadedErasById, hasExternalRealms],
  );

  const [activeRealmId, setActiveRealmId] = useState<string | null>(() =>
    computeInitialActiveRealmId(
      hasRealmSwitch,
      initialEras,
      realmSummaries,
      initialScopeSlug,
      initialFocusTocId,
    ),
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
          params:
            realmKey === TIMELINE_REALM_ALL_PARAM
              ? { realm: realmKey }
              : { realm: realmKey, nodeLimit: INITIAL_SSR_NODE_LIMIT },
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

  const retryRealmLoad = useCallback(
    (isCompareMode: boolean) => {
      const keyToRetry =
        failedRealmKey ?? (isCompareMode ? null : activeRealmId);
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
    appendTimelineNodes,
    retryRealmLoad,
  };
}

const NO_DESCRIPTION_SUMMARY = "Chưa có mô tả cho dấu mốc này.";

/** Chuyển mốc server (`PublicTimelineNodeDto`) sang `TimeNode` cùng hình dạng với `sk-adapter`. */
export function toTimeNodes(
  nodes: readonly PublicTimelineNodeDto[],
  sub: Pick<SubEra, "id" | "title">,
  eraTitle: string,
): TimeNode[] {
  return nodes.map((node) => {
    const year = node.year ?? 0;
    const article = node.article;
    const tagItems = article?.tags ?? [];
    const event: TimelineEvent = {
      id: node.id,
      dateLabel: node.dateLabel ?? node.dateText ?? String(year),
      dateNote: node.dateText ?? undefined,
      year,
      era: eraTitle,
      subEra: sub.title,
      category: article?.category?.name ?? "",
      categoryCode: article?.category?.slug ?? "",
      categoryId: article?.category?.id ?? null,
      title: node.title,
      slug: article?.slug ?? null,
      summary: node.description || article?.summary || NO_DESCRIPTION_SUMMARY,
      imageUrl: node.imageUrl || article?.coverImageUrl || undefined,
      tags: tagItems.map((t) => t.name),
      tagItems,
      relatedArticles: [],
      ...(node.endYear && node.endYear > year ? { endYear: node.endYear } : {}),
    };
    return {
      id: `node-${node.id}`,
      subEraId: sub.id,
      dateLabel: event.dateLabel,
      sortYear: year,
      events: [event],
    };
  });
}

export function useTimelineServerSearch({
  isActive,
  query,
  rootTopicId,
  categoryIds,
  tagIds,
}: {
  isActive: boolean;
  query: string;
  rootTopicId?: string;
  categoryIds: readonly string[];
  tagIds: readonly string[];
}) {
  const [searchResults, setSearchResults] = useState<PublicTimelineSearchNodeItem[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchLoadingMore, setSearchLoadingMore] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const seqRef = useRef(0);
  const trimmed = query.trim();

  useEffect(() => {
    if (!isActive) {
      seqRef.current += 1;
      void Promise.resolve().then(() => {
        setSearchResults([]);
        setSearchTotal(0);
        setSearchHasMore(false);
        setSearchLoading(false);
        setSearchError(null);
      });
      return;
    }
    const seq = ++seqRef.current;
    const timer = window.setTimeout(() => {
      setSearchLoading(true);
      setSearchError(null);
      searchPublicTimelineNodes({
        q: trimmed || undefined,
        rootTopicId,
        categoryIds,
        tagIds,
        offset: 0,
        limit: TIMELINE_SEARCH_PAGE_SIZE,
      })
        .then((res) => {
          if (seqRef.current !== seq) return;
          setSearchResults(res.items);
          setSearchTotal(res.total);
          setSearchHasMore(res.hasMore);
        })
        .catch(() => {
          if (seqRef.current !== seq) return;
          setSearchError(TIMELINE_SEARCH_ERROR_MESSAGE);
        })
        .finally(() => {
          if (seqRef.current === seq) setSearchLoading(false);
        });
    }, TIMELINE_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [isActive, trimmed, rootTopicId, categoryIds, tagIds]);

  const handleLoadMoreSearchResults = useCallback(async () => {
    if (!isActive || searchLoadingMore || !searchHasMore) return;
    const seq = seqRef.current;
    setSearchLoadingMore(true);
    setSearchError(null);
    try {
      const res = await searchPublicTimelineNodes({
        q: trimmed || undefined,
        rootTopicId,
        categoryIds,
        tagIds,
        offset: searchResults.length,
        limit: TIMELINE_SEARCH_PAGE_SIZE,
      });
      if (seqRef.current !== seq) return;
      setSearchResults((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...res.items.filter((item) => !seen.has(item.id))];
      });
      setSearchTotal(res.total);
      setSearchHasMore(res.hasMore);
    } catch {
      if (seqRef.current === seq) setSearchError(TIMELINE_SEARCH_ERROR_MESSAGE);
    } finally {
      if (seqRef.current === seq) setSearchLoadingMore(false);
    }
  }, [isActive, searchLoadingMore, searchHasMore, trimmed, rootTopicId, categoryIds, tagIds, searchResults.length]);

  return {
    searchResults,
    searchTotal,
    searchHasMore,
    searchLoading,
    searchLoadingMore,
    searchError,
    handleLoadMoreSearchResults,
  };
}
