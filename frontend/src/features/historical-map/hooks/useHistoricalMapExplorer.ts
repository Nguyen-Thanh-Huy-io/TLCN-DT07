'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { KeyboardKey } from '@/constants/enums';
import {
  MapTilePreset,
  type MapPinItem,
  type MapRouteEdge,
} from '@/features/lessons/types/block-builder.types';
import type { TerritoryOverlayItem } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import {
  PUBLIC_ROUTES,
  fetchHistoricalMapCampaignBundleClient,
  fetchHistoricalMapQuestionsClient,
  type HistoricalMapCampaignBundle,
  type HistoricalMapCampaignCatalogItem,
  type PublicHistoricalMapPin,
  type PublicHistoricalMapRoute,
  type PublicHistoricalMapTerritory,
  type PublicMapQuickCheckQuestion,
  type PublicMapQuickCheckResponse,
  type PublicTimeline,
} from '@/services/public/public-content.service';
import type { GeoJsonBounds, GeoJsonObjectLike } from '../utils/territory-geojson.util';
import type { BoundaryCatalogScope } from '../utils/province-picker.util';
import { resolveBoundaryIdsToGeoJson } from '../utils/static-boundary-cache.util';
import {
  buildCampaignNodeStops,
  resolveAtlasPins,
  type CampaignNodeStop,
  type ResolvedAtlasPin,
} from '../utils/historical-map.strategy';
import {
  TIMELINE_SPEED_MS,
  URL_QUERY_KEYS,
  buildActiveCanvasTerritories,
  buildCampaignLibraryItems,
  buildRouteEdgeWithDim,
  computeCombinedBounds,
  createInitialPendingDeepLink,
  filterCampaignRoutes,
  findPreviousNodeTerritories,
  formatLegendRouteLabel,
  formatNowViewingSubtitle,
  getPlayableStops,
  getTerritoryHydrationKey,
  hasMultipleNodeTerritories,
  mergeCampaignBundleData,
  resolveActiveTopicSlug,
  resolveBoundaryScopeEnum,
  resolveCampaignEntries,
  resolveCampaignLoadIndicator,
  resolveInitialCampaignSlug,
  resolveInitialNodeId,
  resolveInitialPinId,
  resolveLoadedBundleSelection,
  resolveNextStepPin,
  resolveStepDisplayState,
  resolveSyncedStopState,
  resolveVisibleNodeTerritories,
  syncMapQueryParams,
  type CampaignEntry,
  type PendingCampaignDeepLink,
} from '../utils/historical-map-explorer.helpers';
import type { PlaybackSpeed } from '../components/HistoricalMapBottomBar';

const EMPTY_QUICK_CHECK_QUESTIONS: readonly PublicMapQuickCheckQuestion[] = [];

function useMobileSafeBottomInset(
  drawerOpen: boolean,
  mobileDrawerExpanded: boolean,
): number {
  const [insetPx, setInsetPx] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const compute = () => {
      if (!drawerOpen || window.innerWidth >= 1024) {
        setInsetPx(0);
        return;
      }
      const ratio = mobileDrawerExpanded ? 0.62 : 0.4;
      setInsetPx(Math.round(window.innerHeight * ratio));
    };
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, [drawerOpen, mobileDrawerExpanded]);

  return insetPx;
}

function useHydratedMapTerritories(
  territories: readonly PublicHistoricalMapTerritory[],
): PublicHistoricalMapTerritory[] {
  const [hydratedGeoByKey, setHydratedGeoByKey] = useState<Record<string, GeoJsonObjectLike>>({});

  useEffect(() => {
    const pending = territories
      .map((t) => {
        const key = getTerritoryHydrationKey(t);
        const scope = resolveBoundaryScopeEnum(t.boundaryScope);
        if (!key || !scope || !t.boundaryIds?.length || hydratedGeoByKey[key]) return null;
        return { key, scope, boundaryIds: t.boundaryIds };
      })
      .filter(
        (entry): entry is { key: string; scope: BoundaryCatalogScope; boundaryIds: string[] } =>
          entry !== null,
      );
    if (pending.length === 0) return;

    let cancelled = false;
    (async () => {
      const results = await Promise.all(
        pending.map(async (item) => {
          try {
            const geoJson = await resolveBoundaryIdsToGeoJson(item.scope, item.boundaryIds);
            return geoJson ? ([item.key, geoJson] as const) : null;
          } catch {
            return null;
          }
        }),
      );
      if (cancelled) return;
      const additions = results.filter(
        (entry): entry is readonly [string, GeoJsonObjectLike] => entry !== null,
      );
      if (additions.length === 0) return;
      setHydratedGeoByKey((prev) => {
        const next = { ...prev };
        for (const [k, geo] of additions) next[k] = geo;
        return next;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [territories, hydratedGeoByKey]);

  return useMemo(
    () =>
      territories.map((t) => {
        if (t.geoJson) return t;
        const key = getTerritoryHydrationKey(t);
        const hydrated = key ? hydratedGeoByKey[key] : undefined;
        return hydrated ? { ...t, geoJson: hydrated as Record<string, unknown> } : t;
      }),
    [territories, hydratedGeoByKey],
  );
}

export interface UseHistoricalMapExplorerInput {
  readonly timelines: readonly PublicTimeline[];
  readonly mapPins: readonly PublicHistoricalMapPin[];
  readonly mapTerritories: readonly PublicHistoricalMapTerritory[];
  readonly mapRoutes: readonly PublicHistoricalMapRoute[];
  readonly campaignCatalog?: readonly HistoricalMapCampaignCatalogItem[];
  readonly preloadedCampaignSlug: string | null;
}

export function useHistoricalMapExplorer({
  timelines,
  mapPins,
  mapTerritories,
  mapRoutes,
  campaignCatalog,
  preloadedCampaignSlug,
}: UseHistoricalMapExplorerInput) {
  const searchParams = useSearchParams();
  const initialPinParam = searchParams.get(URL_QUERY_KEYS.PIN);
  const initialTimelineParam = searchParams.get(URL_QUERY_KEYS.TIMELINE);
  const initialNodeParam = searchParams.get(URL_QUERY_KEYS.NODE);

  const isLazyMode = Array.isArray(campaignCatalog) && campaignCatalog.length > 0;
  const [loadedBundlesBySlug, setLoadedBundlesBySlug] = useState<
    Record<string, HistoricalMapCampaignBundle>
  >({});
  const [loadingCampaignSlug, setLoadingCampaignSlug] = useState<string | null>(null);
  const [loadErrorCampaignSlug, setLoadErrorCampaignSlug] = useState<string | null>(null);
  const loadedSlugsRef = useRef<Set<string>>(
    new Set(preloadedCampaignSlug ? [preloadedCampaignSlug] : []),
  );
  const inFlightSlugsRef = useRef<Set<string>>(new Set());
  const pendingFocusSlugRef = useRef<string | null>(null);
  const pendingDeepLinkRef = useRef<PendingCampaignDeepLink | null>(
    createInitialPendingDeepLink(
      isLazyMode,
      initialTimelineParam,
      preloadedCampaignSlug,
      initialNodeParam,
      initialPinParam,
    ),
  );

  const mergedCampaignData = useMemo(
    () =>
      mergeCampaignBundleData(
        timelines,
        mapPins,
        mapTerritories,
        mapRoutes,
        loadedBundlesBySlug,
      ),
    [timelines, mapPins, mapTerritories, mapRoutes, loadedBundlesBySlug],
  );
  const allPins = useMemo(
    () => resolveAtlasPins(mergedCampaignData.timelines, mergedCampaignData.mapPins),
    [mergedCampaignData],
  );
  const campaigns: CampaignEntry[] = useMemo(
    () => resolveCampaignEntries(campaignCatalog, mergedCampaignData),
    [campaignCatalog, mergedCampaignData],
  );

  const [selectedCampaignSlug, setSelectedCampaignSlug] = useState<string>(() =>
    resolveInitialCampaignSlug(initialTimelineParam, initialPinParam, campaigns, allPins),
  );
  const selectedCampaignSlugRef = useRef(selectedCampaignSlug);
  useEffect(() => {
    selectedCampaignSlugRef.current = selectedCampaignSlug;
  }, [selectedCampaignSlug]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() => {
    const initialSlug = resolveInitialCampaignSlug(
      initialTimelineParam,
      initialPinParam,
      campaigns,
      allPins,
    );
    return resolveInitialNodeId(initialNodeParam, initialSlug, campaigns);
  });
  const [activePinId, setActivePinId] = useState<string | null>(() => {
    const initialSlug = resolveInitialCampaignSlug(
      initialTimelineParam,
      initialPinParam,
      campaigns,
      allPins,
    );
    return resolveInitialPinId(initialPinParam, initialSlug, allPins);
  });

  const [query, setQuery] = useState('');
  const [tilePreset, setTilePreset] = useState<MapTilePreset>(MapTilePreset.ANTIQUE_TOPO);
  const [showConfiguredRoutes, setShowConfiguredRoutes] = useState(true);
  const [showTerritories, setShowTerritories] = useState(true);
  const [comparePreviousTerritory, setComparePreviousTerritory] = useState(true);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);
  const [legendModalOpen, setLegendModalOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [mobileDrawerExpanded, setMobileDrawerExpanded] = useState(false);
  const [readingArticleSlug, setReadingArticleSlug] = useState<string | null>(null);
  const [quickCheckOpen, setQuickCheckOpen] = useState(false);
  const [campaignLibraryOpen, setCampaignLibraryOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [revealCount, setRevealCount] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTimelinePlaying, setIsTimelinePlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [focusBounds, setFocusBounds] = useState<GeoJsonBounds | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [quickCheckState, setQuickCheckState] = useState<{
    topicSlug: string | null;
    response: PublicMapQuickCheckResponse | null;
  }>({ topicSlug: null, response: null });
  const quickCheckCacheRef = useRef<Map<string, PublicMapQuickCheckResponse>>(new Map());

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.body.classList.toggle('ue-focus-mode-body', focusMode);
    return () => {
      document.body.classList.remove('ue-focus-mode-body');
    };
  }, [focusMode]);

  useEffect(() => {
    if (!focusMode) return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) setFocusMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusMode]);

  const applyLoadedBundleSelection = useCallback(
    (slug: string, bundle: HistoricalMapCampaignBundle) => {
      if (selectedCampaignSlugRef.current !== slug) return;
      const deepLink = pendingDeepLinkRef.current;
      const isDeepLinkMatch = deepLink?.timelineSlug === slug;
      if (!isDeepLinkMatch && pendingFocusSlugRef.current !== slug) return;
      pendingFocusSlugRef.current = null;
      if (isDeepLinkMatch) pendingDeepLinkRef.current = null;
      const selection = resolveLoadedBundleSelection(bundle, isDeepLinkMatch ? deepLink : null);
      if (isDeepLinkMatch) setSelectedNodeId(selection.validNodeId);
      setActivePinId(selection.activePinId);
      if (selection.bounds) {
        setFocusBounds(selection.bounds);
        setFocusTrigger((t) => t + 1);
      }
    },
    [],
  );

  const loadCampaignBundle = useCallback(
    async (slug: string) => {
      if (
        !isLazyMode ||
        !slug ||
        loadedSlugsRef.current.has(slug) ||
        inFlightSlugsRef.current.has(slug)
      ) {
        return;
      }
      inFlightSlugsRef.current.add(slug);
      setLoadErrorCampaignSlug((prev) => (prev === slug ? null : prev));
      setLoadingCampaignSlug(slug);
      try {
        const bundle = await fetchHistoricalMapCampaignBundleClient(slug);
        loadedSlugsRef.current.add(slug);
        setLoadedBundlesBySlug((prev) => ({ ...prev, [slug]: bundle }));
        setLoadErrorCampaignSlug((prev) => (prev === slug ? null : prev));
        applyLoadedBundleSelection(slug, bundle);
      } catch {
        if (selectedCampaignSlugRef.current === slug) setLoadErrorCampaignSlug(slug);
      } finally {
        inFlightSlugsRef.current.delete(slug);
        setLoadingCampaignSlug((prev) => (prev === slug ? null : prev));
      }
    },
    [
      isLazyMode,
      applyLoadedBundleSelection,
      setLoadErrorCampaignSlug,
      setLoadedBundlesBySlug,
      setLoadingCampaignSlug,
    ],
  );

  useEffect(() => {
    if (!isLazyMode || !selectedCampaignSlug || loadedSlugsRef.current.has(selectedCampaignSlug)) {
      return;
    }
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadCampaignBundle(selectedCampaignSlug);
    });
    return () => {
      cancelled = true;
    };
  }, [isLazyMode, selectedCampaignSlug, loadCampaignBundle]);

  const resolvedMapTerritories = useHydratedMapTerritories(mergedCampaignData.mapTerritories);
  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.slug === selectedCampaignSlug) ?? campaigns[0] ?? null,
    [campaigns, selectedCampaignSlug],
  );
  const campaignLibraryItems = useMemo(() => buildCampaignLibraryItems(campaigns), [campaigns]);
  const campaignPins = useMemo(
    () => (activeCampaign ? allPins.filter((pin) => pin.timelineSlug === activeCampaign.slug) : []),
    [allPins, activeCampaign],
  );
  const campaignTerritories = useMemo(
    () =>
      activeCampaign
        ? resolvedMapTerritories.filter((t) => t.timelineSlug === activeCampaign.slug)
        : [],
    [resolvedMapTerritories, activeCampaign],
  );
  const campaignStops = useMemo(() => {
    const allStops = buildCampaignNodeStops(
      activeCampaign?.timeline ?? null,
      campaignPins,
      campaignTerritories,
    );
    const mappedStops = allStops.filter((stop) => stop.hasMapData);
    return mappedStops.length > 0 ? mappedStops : allStops;
  }, [activeCampaign, campaignPins, campaignTerritories]);

  const activeNodeStop = useMemo(
    () => (selectedNodeId ? campaignStops.find((s) => s.id === selectedNodeId) ?? null : null),
    [selectedNodeId, campaignStops],
  );
  const displayedPins: ResolvedAtlasPin[] = useMemo(() => {
    const base = selectedNodeId
      ? campaignPins.filter((p) => p.timelineNodeId === selectedNodeId)
      : campaignPins;
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((p) =>
      `${p.title} ${p.summary} ${p.dateText} ${p.timelineNodeTitle ?? ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [selectedNodeId, campaignPins, query]);

  const activeIndex = displayedPins.findIndex((p) => p.id === activePinId);
  const activePin = activeIndex >= 0 ? displayedPins[activeIndex] : (displayedPins[0] ?? null);
  const { syncedNodeId, syncedStopIndex, syncedNodeStop } = useMemo(
    () => resolveSyncedStopState(selectedNodeId, activePin, campaignStops, activeNodeStop),
    [selectedNodeId, activePin, campaignStops, activeNodeStop],
  );
  const stopById = useMemo(
    () => new Map(campaignStops.map((stop) => [stop.id, stop])),
    [campaignStops],
  );
  const safeBottomInsetPx = useMobileSafeBottomInset(drawerOpen, mobileDrawerExpanded);
  const activeTopicSlug = useMemo(
    () => resolveActiveTopicSlug(activeCampaign, activePin, campaignPins),
    [activeCampaign, activePin, campaignPins],
  );

  useEffect(() => {
    if (!activeTopicSlug) return;
    let cancelled = false;
    const cached = quickCheckCacheRef.current.get(activeTopicSlug);
    if (cached) {
      void Promise.resolve().then(() => {
        if (!cancelled) setQuickCheckState({ topicSlug: activeTopicSlug, response: cached });
      });
      return () => {
        cancelled = true;
      };
    }
    fetchHistoricalMapQuestionsClient(activeTopicSlug)
      .then((res) => {
        if (cancelled) return;
        quickCheckCacheRef.current.set(activeTopicSlug, res);
        setQuickCheckState({ topicSlug: activeTopicSlug, response: res });
      })
      .catch(() => {
        if (cancelled) return;
        setQuickCheckState({
          topicSlug: activeTopicSlug,
          response: { topicSlug: activeTopicSlug, total: 0, questions: [] },
        });
      });
    return () => {
      cancelled = true;
    };
  }, [activeTopicSlug]);

  const activeQuickCheck =
    activeTopicSlug && quickCheckState.topicSlug === activeTopicSlug
      ? quickCheckState.response
      : null;
  const quickCheckQuestions = activeQuickCheck?.questions ?? EMPTY_QUICK_CHECK_QUESTIONS;
  const quickCheckCount = activeQuickCheck?.total ?? 0;

  const isOverviewMode = selectedNodeId === null;
  const canCompareTerritories = useMemo(
    () => hasMultipleNodeTerritories(campaignTerritories),
    [campaignTerritories],
  );
  const currentNodeTerritories = useMemo(
    () => resolveVisibleNodeTerritories(campaignTerritories, selectedNodeId),
    [campaignTerritories, selectedNodeId],
  );
  const contextTerritories = useMemo(() => {
    const activeIds = new Set(currentNodeTerritories.map((t) => t.id));
    return campaignTerritories.filter((t) => !activeIds.has(t.id));
  }, [campaignTerritories, currentNodeTerritories]);
  const previousNodeTerritories = useMemo(
    () => findPreviousNodeTerritories(campaignStops, selectedNodeId, campaignTerritories),
    [campaignStops, selectedNodeId, campaignTerritories],
  );
  const previousNodeTerritory = previousNodeTerritories[0] ?? null;
  const activeTerritories: TerritoryOverlayItem[] = useMemo(
    () =>
      buildActiveCanvasTerritories(
        showTerritories,
        currentNodeTerritories,
        comparePreviousTerritory,
        previousNodeTerritories,
        isOverviewMode && currentNodeTerritories.length > 1,
      ),
    [
      showTerritories,
      currentNodeTerritories,
      comparePreviousTerritory,
      previousNodeTerritories,
      isOverviewMode,
    ],
  );

  const visibleMapPins = useMemo(
    () => (revealCount !== null ? displayedPins.slice(0, revealCount) : displayedPins),
    [displayedPins, revealCount],
  );
  const campaignRoutes = useMemo(
    () =>
      filterCampaignRoutes(
        mergedCampaignData.mapRoutes,
        activeCampaign?.slug,
        selectedNodeId,
        visibleMapPins,
      ),
    [mergedCampaignData.mapRoutes, activeCampaign?.slug, selectedNodeId, visibleMapPins],
  );
  const mappedEdges: MapRouteEdge[] = useMemo(
    () =>
      campaignRoutes.map((route) =>
        buildRouteEdgeWithDim(route, syncedNodeId, selectedNodeId),
      ),
    [campaignRoutes, syncedNodeId, selectedNodeId],
  );
  const showCanvasRoute = campaignRoutes.length > 0 && showConfiguredRoutes;
  const canComparePreviousStage = canCompareTerritories && Boolean(previousNodeTerritory);

  const legendTerritories = useMemo(
    () =>
      showTerritories
        ? currentNodeTerritories
            .filter((t) => Boolean(t.geoJson))
            .map((t) => ({
              id: t.id,
              name: t.name,
              fillColor: t.fillColor,
              strokeColor: t.strokeColor,
              dashed: t.dashed,
            }))
        : [],
    [showTerritories, currentNodeTerritories],
  );
  const legendRoutes = useMemo(
    () =>
      showCanvasRoute
        ? campaignRoutes.map((r) => ({
            id: r.id,
            color: r.color ?? null,
            label: formatLegendRouteLabel(r, stopById),
            linePattern: r.linePattern ?? null,
          }))
        : [],
    [showCanvasRoute, campaignRoutes, stopById],
  );
  const legendPreviousTerritoryName =
    showTerritories && comparePreviousTerritory && canComparePreviousStage
      ? (previousNodeTerritory?.name ?? null)
      : null;

  useEffect(() => {
    if (pendingDeepLinkRef.current?.timelineSlug === activeCampaign?.slug) return;
    syncMapQueryParams({
      timeline: activeCampaign?.slug ?? null,
      node: selectedNodeId,
      pin: activePin?.slug ?? null,
    });
  }, [activeCampaign?.slug, selectedNodeId, activePin?.slug]);

  const leafletPins: MapPinItem[] = useMemo(
    () =>
      visibleMapPins.map((pin) => ({
        id: pin.id,
        label: pin.title,
        yearText: pin.dateText,
        kind: pin.pinKind,
        emoji: pin.metadata?.emoji ?? null,
        lat: pin.lat,
        lng: pin.lng,
        description: pin.summary,
      })),
    [visibleMapPins],
  );

  const focusOnTarget = useCallback(
    (
      targetPins: readonly ResolvedAtlasPin[],
      targetTerritories: readonly PublicHistoricalMapTerritory[],
    ) => {
      const nextBounds = computeCombinedBounds(targetPins, targetTerritories);
      if (nextBounds) {
        setFocusBounds(nextBounds);
        setFocusTrigger((t) => t + 1);
      }
    },
    [],
  );

  const selectStopAndFocus = useCallback(
    (stop: CampaignNodeStop) => {
      setSelectedNodeId(stop.id);
      const nodePins = campaignPins.filter((p) => p.timelineNodeId === stop.id);
      const nodeTerritories = campaignTerritories.filter((t) => t.timelineNodeId === stop.id);
      setActivePinId(nodePins[0]?.id ?? null);
      focusOnTarget(nodePins, nodeTerritories);
    },
    [campaignPins, campaignTerritories, focusOnTarget],
  );

  useEffect(() => {
    if (!isPlaying || displayedPins.length <= 1) return;
    const timer = window.setInterval(() => {
      setRevealCount((prev) => {
        const next = (prev ?? 1) + 1;
        if (next > displayedPins.length) {
          setIsPlaying(false);
          return displayedPins.length;
        }
        const nextPin = displayedPins[next - 1];
        if (nextPin) setActivePinId(nextPin.id);
        if (next === displayedPins.length) setIsPlaying(false);
        return next;
      });
    }, TIMELINE_SPEED_MS[playbackSpeed]);
    return () => window.clearInterval(timer);
  }, [isPlaying, displayedPins, playbackSpeed]);

  useEffect(() => {
    if (!isTimelinePlaying || campaignStops.length === 0) return;
    const list = getPlayableStops(campaignStops);
    const timer = window.setInterval(() => {
      const currentIdx = selectedNodeId ? list.findIndex((s) => s.id === selectedNodeId) : -1;
      const currentCampaignIdx = selectedNodeId
        ? campaignStops.findIndex((s) => s.id === selectedNodeId)
        : -1;
      if (currentIdx >= list.length - 1 || currentCampaignIdx >= campaignStops.length - 1) {
        setIsTimelinePlaying(false);
        return;
      }
      const nextStop = list[currentIdx + 1];
      if (!nextStop) {
        setIsTimelinePlaying(false);
        return;
      }
      setSelectedNodeId(nextStop.id);
      setReadingArticleSlug(null);
      setRevealCount(null);
      setIsPlaying(false);
      const nodePins = campaignPins.filter((p) => p.timelineNodeId === nextStop.id);
      const nodeTerritories = campaignTerritories.filter(
        (t) => t.timelineNodeId === nextStop.id,
      );
      setActivePinId(nodePins[0]?.id ?? null);
      focusOnTarget(nodePins, nodeTerritories);
      if (currentIdx + 1 >= list.length - 1) setIsTimelinePlaying(false);
    }, TIMELINE_SPEED_MS[playbackSpeed]);
    return () => window.clearInterval(timer);
  }, [
    isTimelinePlaying,
    playbackSpeed,
    campaignStops,
    selectedNodeId,
    campaignPins,
    campaignTerritories,
    focusOnTarget,
  ]);

  const handleSelectPin = (pinId: string) => {
    const targetPin =
      campaignPins.find((p) => p.id === pinId) ??
      displayedPins.find((p) => p.id === pinId) ??
      null;
    setActivePinId(pinId);
    if (targetPin?.timelineNodeId && targetPin.timelineNodeId !== selectedNodeId) {
      setSelectedNodeId(targetPin.timelineNodeId);
    }
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setDrawerOpen(true);
  };

  const handleSelectCampaign = (slug: string) => {
    pendingDeepLinkRef.current = null;
    selectedCampaignSlugRef.current = slug;
    setSelectedCampaignSlug(slug);
    setSelectedNodeId(null);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setIsPlaying(false);
    setIsTimelinePlaying(false);
    setRevealCount(null);
    if (isLazyMode && !loadedSlugsRef.current.has(slug)) {
      pendingFocusSlugRef.current = slug;
      setActivePinId(null);
      void loadCampaignBundle(slug);
      return;
    }
    pendingFocusSlugRef.current = null;
    const nextPins = allPins.filter((p) => p.timelineSlug === slug);
    const nextTerritories = resolvedMapTerritories.filter((t) => t.timelineSlug === slug);
    setActivePinId(nextPins[0]?.id ?? null);
    focusOnTarget(nextPins, nextTerritories);
  };

  const handleSelectCampaignNode = (nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setIsPlaying(false);
    setIsTimelinePlaying(false);
    setRevealCount(null);
    const nodePins = nodeId
      ? campaignPins.filter((p) => p.timelineNodeId === nodeId)
      : campaignPins;
    const nodeTerritories = nodeId
      ? campaignTerritories.filter((t) => t.timelineNodeId === nodeId)
      : campaignTerritories;
    setActivePinId(nodePins[0]?.id ?? null);
    if (nodePins.length > 0 || nodeId) setDrawerOpen(true);
    focusOnTarget(nodePins, nodeTerritories);
  };

  const handleResetOverview = () => {
    setSelectedNodeId(null);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setIsPlaying(false);
    setIsTimelinePlaying(false);
    setRevealCount(null);
    setQuery('');
    setActivePinId(campaignPins[0]?.id ?? null);
    focusOnTarget(campaignPins, campaignTerritories);
  };

  const handleToggleTimelinePlay = () => {
    if (isPlaying || isTimelinePlaying) {
      setIsPlaying(false);
      setIsTimelinePlaying(false);
      return;
    }
    const isSingleStop = campaignStops.length <= 1;
    if (isSingleStop && displayedPins.length <= 1 && campaignPins.length > 1) {
      setDrawerOpen(true);
      setSelectedNodeId(null);
      setRevealCount(1);
      setActivePinId(campaignPins[0].id);
      setIsPlaying(true);
      return;
    }
    if (isSingleStop || (selectedNodeId !== null && displayedPins.length > 1)) {
      setDrawerOpen(true);
      if (displayedPins.length <= 1) return;
      setIsTimelinePlaying(false);
      if (revealCount === null || revealCount >= displayedPins.length) {
        setRevealCount(1);
        setActivePinId(displayedPins[0].id);
      }
      setIsPlaying(true);
      return;
    }
    if (campaignStops.length === 0) return;
    setDrawerOpen(true);
    setRevealCount(null);
    const list = getPlayableStops(campaignStops);
    const currentIdx = selectedNodeId ? list.findIndex((s) => s.id === selectedNodeId) : -1;
    if (!selectedNodeId || currentIdx >= list.length - 1) {
      if (list[0]) selectStopAndFocus(list[0]);
    }
    if (list.length > 1) setIsTimelinePlaying(true);
  };

  const handleStepSequence = (delta: -1 | 1) => {
    const stepPool = query.trim().length > 0 ? displayedPins : campaignPins;
    const nextPin = resolveNextStepPin(stepPool, activePin, delta);
    if (!nextPin) return;
    setIsPlaying(false);
    setIsTimelinePlaying(false);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setRevealCount(null);
    setActivePinId(nextPin.id);
    if (nextPin.timelineNodeId !== undefined) {
      setSelectedNodeId(nextPin.timelineNodeId ?? null);
    }
    const nextTerritories = nextPin.timelineNodeId
      ? resolveVisibleNodeTerritories(campaignTerritories, nextPin.timelineNodeId)
      : [];
    focusOnTarget([nextPin], nextTerritories);
  };

  const handleSelectStepIndex = (idx: number) => {
    const target = displayedPins[idx];
    if (!target) return;
    setIsPlaying(false);
    if (revealCount !== null) setRevealCount(idx + 1);
    handleSelectPin(target.id);
  };

  const handleRevealAll = () => {
    setIsPlaying(false);
    setRevealCount(null);
    focusOnTarget(displayedPins, currentNodeTerritories);
  };

  const handleCopyShareLink = async () => {
    if (!activePin || typeof window === 'undefined') return;
    const params = new URLSearchParams({ [URL_QUERY_KEYS.PIN]: activePin.slug });
    if (activeCampaign) params.set(URL_QUERY_KEYS.TIMELINE, activeCampaign.slug);
    if (selectedNodeId) params.set(URL_QUERY_KEYS.NODE, selectedNodeId);
    const shareUrl = `${window.location.origin}${PUBLIC_ROUTES.HISTORICAL_MAP}?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const { stepDisplayPins, canStepAcrossCampaign, stepPinIndex } = resolveStepDisplayState(
    query,
    displayedPins,
    campaignPins,
    activePin,
  );

  return {
    campaigns,
    activeCampaign,
    campaignLibraryItems,
    campaignStops,
    campaignRoutes,
    displayedPins,
    activePin,
    activeTerritories,
    currentNodeTerritories,
    contextTerritories,
    previousNodeTerritory,
    leafletPins,
    canvasRouteEdges: showConfiguredRoutes ? mappedEdges : [],
    showCanvasRoute,
    canComparePreviousStage,
    legendTerritories,
    legendRoutes,
    legendPreviousTerritoryName,
    nowViewingSubtitle: formatNowViewingSubtitle(syncedNodeStop, campaignPins.length),
    campaignLoadIndicator: resolveCampaignLoadIndicator(
      activeCampaign?.slug,
      loadingCampaignSlug,
      loadErrorCampaignSlug,
    ),
    syncedNodeId,
    syncedStopIndex,
    syncedNodeStop,
    selectedNodeId,
    query,
    setQuery,
    tilePreset,
    setTilePreset,
    showConfiguredRoutes,
    setShowConfiguredRoutes,
    showTerritories,
    setShowTerritories,
    comparePreviousTerritory,
    setComparePreviousTerritory,
    displayMenuOpen,
    setDisplayMenuOpen,
    legendModalOpen,
    setLegendModalOpen,
    focusMode,
    setFocusMode,
    drawerOpen,
    setDrawerOpen,
    mobileDrawerExpanded,
    setMobileDrawerExpanded,
    readingArticleSlug,
    setReadingArticleSlug,
    quickCheckOpen,
    setQuickCheckOpen,
    quickCheckCount,
    quickCheckQuestions,
    campaignLibraryOpen,
    setCampaignLibraryOpen,
    copied,
    revealCount,
    isPlaying: isTimelinePlaying || isPlaying,
    playbackSpeed,
    setPlaybackSpeed,
    focusBounds,
    focusTrigger,
    safeBottomInsetPx,
    stepDisplayPins,
    canStepAcrossCampaign,
    stepPinIndex,
    loadCampaignBundle,
    handleSelectPin,
    handleSelectCampaign,
    handleSelectCampaignNode,
    handleResetOverview,
    handleToggleTimelinePlay,
    handleStepSequence,
    handleSelectStepIndex,
    handleRevealAll,
    handleCopyShareLink,
  };
}
