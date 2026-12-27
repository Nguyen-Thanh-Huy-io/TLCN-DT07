import {
  MapRouteLinePattern,
  MapRouteStyle,
  type MapRouteEdge,
} from '@/features/lessons/types/block-builder.types';
import type { TerritoryOverlayItem } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import {
  DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG,
  type HistoricalMapCampaignBundle,
  type HistoricalMapCampaignCatalogItem,
  type PublicHistoricalMapPin,
  type PublicHistoricalMapRoute,
  type PublicHistoricalMapTerritory,
  type PublicTimeline,
} from '@/services/public/public-content.service';
import { formatYear } from '@/utils/common';
import type { CampaignLibraryItem } from '../components/HistoricalMapCampaignLibraryModal';
import type { PlaybackSpeed } from '../components/HistoricalMapBottomBar';
import { BoundaryCatalogScope } from './province-picker.util';
import {
  computeGeoJsonBounds,
  type GeoJsonBounds,
} from './territory-geojson.util';
import {
  computePointsBounds,
  extractShortYearLabel,
  extractTimelinesWithMapData,
  type CampaignNodeStop,
  type ResolvedAtlasPin,
  type TimelineMapSummary,
} from './historical-map.strategy';

export type CampaignEntry = TimelineMapSummary & {
  readonly dateRangeLabel?: string | null;
};

export interface PendingCampaignDeepLink {
  readonly timelineSlug: string;
  readonly nodeId: string | null;
  readonly pinSlug: string | null;
}

export interface MergedCampaignData {
  readonly timelines: PublicTimeline[];
  readonly mapPins: PublicHistoricalMapPin[];
  readonly mapTerritories: PublicHistoricalMapTerritory[];
  readonly mapRoutes: PublicHistoricalMapRoute[];
}

export const URL_QUERY_KEYS = {
  TIMELINE: 'timeline',
  NODE: 'node',
  PIN: 'pin',
} as const;

export const TIMELINE_SPEED_MS: Readonly<Record<PlaybackSpeed, number>> = {
  1: 5500,
  2: 3500,
  3: 2000,
};

const VALID_MAP_ROUTE_STYLES: ReadonlySet<string> = new Set<string>(
  Object.values(MapRouteStyle),
);
const YEAR_IN_LABEL_REGEX = /\b\d{3,4}\b/;
const OVERVIEW_TERRITORY_MAX_FILL_OPACITY = 0.14;
const TERRITORY_HYDRATION_SEP = '::';

export function mergeUniqueByKey<T>(
  base: readonly T[],
  additions: readonly T[],
  getKey: (item: T) => string,
): T[] {
  if (additions.length === 0) return [...base];
  const seen = new Set(base.map(getKey));
  const merged = [...base];
  for (const item of additions) {
    const key = getKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

export function buildCampaignsFromCatalog(
  catalog: readonly HistoricalMapCampaignCatalogItem[],
  timelinesBySlug: ReadonlyMap<string, PublicTimeline>,
): CampaignEntry[] {
  return catalog.map((item) => {
    const loadedTimeline = timelinesBySlug.get(item.slug) ?? null;
    const fallbackTimeline: PublicTimeline | null = loadedTimeline
      ? loadedTimeline
      : item.topic
        ? {
            id: item.slug,
            slug: item.slug,
            title: item.title,
            description: null,
            coverImageUrl: null,
            displayOrder: 0,
            topicId: item.topic.id,
            topic: {
              id: item.topic.id,
              name: item.topic.name,
              slug: item.topic.slug,
              parentId: item.topic.parentId,
            },
            nodes: [],
          }
        : null;
    return {
      slug: item.slug,
      title: item.title,
      pinCount: item.pinCount,
      territoryCount: item.territoryCount,
      nodeCount: item.nodeCount,
      dateRangeLabel: item.dateRangeLabel,
      timeline: fallbackTimeline,
    };
  });
}

function isValidHistoricalYear(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value !== 0;
}

export function extractTimelineDateRange(timeline: PublicTimeline | null): string | null {
  const years = (timeline?.nodes ?? [])
    .flatMap((node) => [node.year, node.endYear])
    .filter(isValidHistoricalYear);
  if (years.length === 0) return null;

  const minYear = Math.min(...years);
  const maxYear = Math.max(...years);
  const startLabel = formatYear(minYear);
  const endLabel = formatYear(maxYear);
  if (!startLabel) return endLabel || null;
  if (!endLabel || minYear === maxYear) return startLabel;
  return `${startLabel} – ${endLabel}`;
}

export function resolveCampaignDateRange(campaign: CampaignEntry): string | null {
  return campaign.dateRangeLabel ?? extractTimelineDateRange(campaign.timeline);
}

export function buildCampaignOptionSubtitle(campaign: CampaignEntry): string {
  const parts: string[] = [];
  const topicName = campaign.timeline?.topic?.name?.trim();
  if (topicName) parts.push(topicName);
  if (campaign.nodeCount > 0) parts.push(`${campaign.nodeCount} mốc`);
  else if (campaign.pinCount > 0) parts.push(`${campaign.pinCount} điểm`);
  const range = resolveCampaignDateRange(campaign);
  if (range) parts.push(range);
  return parts.join(' · ');
}

export function buildCampaignLibraryItems(
  campaigns: readonly CampaignEntry[],
): CampaignLibraryItem[] {
  return campaigns.map((campaign) => ({
    slug: campaign.slug,
    title: campaign.title,
    topicId: campaign.timeline?.topic?.id ?? null,
    topicName: campaign.timeline?.topic?.name?.trim() || null,
    nodeCount: campaign.nodeCount,
    dateRangeLabel: resolveCampaignDateRange(campaign),
  }));
}

export function getPlayableStops(
  campaignStops: readonly CampaignNodeStop[],
): readonly CampaignNodeStop[] {
  const playableStops = campaignStops.filter((s) => s.hasMapData);
  return playableStops.length > 0 ? playableStops : campaignStops;
}

function normalizeMapRouteStyle(style: string): MapRouteStyle {
  const normalized = style.trim().toUpperCase();
  return VALID_MAP_ROUTE_STYLES.has(normalized)
    ? (normalized as MapRouteStyle)
    : MapRouteStyle.SEQUENCE;
}

export function filterCampaignRoutes(
  routes: readonly PublicHistoricalMapRoute[],
  campaignSlug: string | undefined,
  selectedNodeId: string | null,
  visiblePins: readonly ResolvedAtlasPin[],
): PublicHistoricalMapRoute[] {
  if (!campaignSlug) return [];
  const byCampaign = routes.filter((r) => r.timelineSlug === campaignSlug);
  if (!selectedNodeId) return byCampaign;
  const visibleSlugs = new Set(visiblePins.map((p) => p.slug));
  return byCampaign.filter(
    (r) =>
      r.timelineNodeId === selectedNodeId ||
      (visibleSlugs.has(r.fromPinSlug) && visibleSlugs.has(r.toPinSlug)),
  );
}

export function toMapRouteEdge(
  route: PublicHistoricalMapRoute,
  dimmed = false,
): MapRouteEdge {
  const validLinePattern =
    route.linePattern === MapRouteLinePattern.SOLID ||
    route.linePattern === MapRouteLinePattern.DASHED ||
    route.linePattern === MapRouteLinePattern.BIDIRECTIONAL
      ? route.linePattern
      : null;
  return {
    id: route.id,
    fromPinId: route.fromPinSlug,
    toPinId: route.toPinSlug,
    style: normalizeMapRouteStyle(route.style),
    color: route.color ?? null,
    linePattern: validLinePattern,
    animated: Boolean(route.animated),
    label: route.label,
    curved: route.curved,
    dimmed,
  };
}

export function buildRouteEdgeWithDim(
  route: PublicHistoricalMapRoute,
  syncedNodeId: string | null,
  selectedNodeId: string | null,
): MapRouteEdge {
  const isDimmed =
    Boolean(syncedNodeId) &&
    !selectedNodeId &&
    Boolean(route.timelineNodeId) &&
    route.timelineNodeId !== syncedNodeId;
  return toMapRouteEdge(route, isDimmed);
}

export function formatLegendRouteLabel(
  route: PublicHistoricalMapRoute,
  stopById: ReadonlyMap<string, CampaignNodeStop>,
): string | null {
  const baseLabel = route.label?.trim() || '';
  if (!route.timelineNodeId || YEAR_IN_LABEL_REGEX.test(baseLabel)) {
    return baseLabel || null;
  }
  const stop = stopById.get(route.timelineNodeId);
  const shortYear = stop ? extractShortYearLabel(stop.dateLabel) : '';
  if (!shortYear) return baseLabel || null;
  return baseLabel ? `${shortYear} · ${baseLabel}` : shortYear;
}

export function formatNowViewingSubtitle(
  activeNodeStop: CampaignNodeStop | null,
  displayedPinCount: number,
): string {
  if (activeNodeStop) {
    return activeNodeStop.dateLabel
      ? `${activeNodeStop.dateLabel} · ${activeNodeStop.title}`
      : activeNodeStop.title;
  }
  return `Toàn bộ chiến dịch · ${displayedPinCount} điểm`;
}

export function resolveActiveTopicSlug(
  activeCampaign: TimelineMapSummary | null,
  activePin: ResolvedAtlasPin | null,
  campaignPins: readonly ResolvedAtlasPin[],
): string | null {
  const campaignTopic = activeCampaign?.timeline?.topic?.slug?.trim();
  if (campaignTopic) return campaignTopic;
  const activePinTopic = activePin?.topicSlug?.trim();
  if (activePinTopic) return activePinTopic;
  return campaignPins.find((p) => p.topicSlug?.trim())?.topicSlug?.trim() || null;
}

function estimateTerritoryAreaScore(t: PublicHistoricalMapTerritory): number {
  if (typeof t.areaKm2 === 'number' && Number.isFinite(t.areaKm2) && t.areaKm2 > 0) {
    return t.areaKm2;
  }
  const bounds = computeGeoJsonBounds(t.geoJson);
  if (!bounds) return 0;
  const [[minLat, minLng], [maxLat, maxLng]] = bounds;
  return Math.max(0, maxLat - minLat) * Math.max(0, maxLng - minLng);
}

export function resolveVisibleNodeTerritories(
  campaignTerritories: readonly PublicHistoricalMapTerritory[],
  selectedNodeId: string | null,
): PublicHistoricalMapTerritory[] {
  if (selectedNodeId) {
    return campaignTerritories.filter(
      (t) => !t.timelineNodeId || t.timelineNodeId === selectedNodeId,
    );
  }
  return [...campaignTerritories].sort(
    (a, b) => estimateTerritoryAreaScore(b) - estimateTerritoryAreaScore(a),
  );
}

function toCanvasTerritory(
  t: PublicHistoricalMapTerritory,
  softenFill = false,
): TerritoryOverlayItem {
  const rawOpacity = t.fillOpacity ?? 0.2;
  return {
    id: `cms-${t.timelineSlug}-${t.id}`,
    name: t.name,
    subtitle: t.subtitle ?? t.timelineTitle,
    strokeColor: t.strokeColor,
    fillColor: t.fillColor,
    fillOpacity: softenFill
      ? Math.min(rawOpacity, OVERVIEW_TERRITORY_MAX_FILL_OPACITY)
      : rawOpacity,
    dashed: t.dashed,
    labelLat: t.labelLat,
    labelLng: t.labelLng,
    geoJson: t.geoJson,
  };
}

function toGhostCanvasTerritory(t: PublicHistoricalMapTerritory): TerritoryOverlayItem {
  return {
    id: `ghost-prev-${t.id}`,
    name: `${t.name} (giai đoạn trước)`,
    subtitle: t.subtitle ?? t.timelineTitle,
    strokeColor: '#475569',
    fillColor: '#94A3B8',
    fillOpacity: 0.1,
    dashed: true,
    labelLat: t.labelLat,
    labelLng: t.labelLng,
    geoJson: t.geoJson,
  };
}

export function buildActiveCanvasTerritories(
  showTerritories: boolean,
  currentNodeTerritories: readonly PublicHistoricalMapTerritory[],
  comparePreviousTerritory: boolean,
  previousNodeTerritories: readonly PublicHistoricalMapTerritory[],
  softenFill = false,
): TerritoryOverlayItem[] {
  if (!showTerritories) return [];
  const currentItems = currentNodeTerritories
    .filter((t) => Boolean(t.geoJson))
    .map((t) => toCanvasTerritory(t, softenFill));
  if (!comparePreviousTerritory || previousNodeTerritories.length === 0) {
    return currentItems;
  }
  const ghostItems = previousNodeTerritories
    .filter((t) => Boolean(t.geoJson))
    .map(toGhostCanvasTerritory);
  return [...ghostItems, ...currentItems];
}

export function hasMultipleNodeTerritories(
  territories: readonly PublicHistoricalMapTerritory[],
): boolean {
  const nodeIds = new Set<string>();
  for (const t of territories) {
    if (t.timelineNodeId) nodeIds.add(t.timelineNodeId);
  }
  return nodeIds.size >= 2;
}

export function findPreviousNodeTerritories(
  stops: readonly CampaignNodeStop[],
  selectedNodeId: string | null,
  campaignTerritories: readonly PublicHistoricalMapTerritory[],
): PublicHistoricalMapTerritory[] {
  if (!selectedNodeId) return [];
  const currentIdx = stops.findIndex((s) => s.id === selectedNodeId);
  if (currentIdx <= 0) return [];
  for (let i = currentIdx - 1; i >= 0; i -= 1) {
    const prevNodeId = stops[i]?.id;
    if (!prevNodeId) continue;
    const matches = campaignTerritories.filter((t) => t.timelineNodeId === prevNodeId);
    if (matches.length > 0) return matches;
  }
  return [];
}

export function resolveBoundaryScopeEnum(
  rawScope: PublicHistoricalMapTerritory['boundaryScope'],
): BoundaryCatalogScope | null {
  if (rawScope === BoundaryCatalogScope.VIETNAM) return BoundaryCatalogScope.VIETNAM;
  if (rawScope === BoundaryCatalogScope.WORLD) return BoundaryCatalogScope.WORLD;
  return null;
}

export function getTerritoryHydrationKey(
  territory: PublicHistoricalMapTerritory,
): string | null {
  if (territory.geoJson) return null;
  const scope = resolveBoundaryScopeEnum(territory.boundaryScope);
  if (!scope || !territory.boundaryIds?.length) return null;
  return `${territory.id}${TERRITORY_HYDRATION_SEP}${scope}${TERRITORY_HYDRATION_SEP}${territory.boundaryIds.join(',')}`;
}

function mergeGeoJsonBounds(boxes: readonly GeoJsonBounds[]): GeoJsonBounds | null {
  if (boxes.length === 0) return null;
  let [[minLat, minLng], [maxLat, maxLng]] = boxes[0];
  for (let i = 1; i < boxes.length; i += 1) {
    const [[bMinLat, bMinLng], [bMaxLat, bMaxLng]] = boxes[i];
    if (bMinLat < minLat) minLat = bMinLat;
    if (bMinLng < minLng) minLng = bMinLng;
    if (bMaxLat > maxLat) maxLat = bMaxLat;
    if (bMaxLng > maxLng) maxLng = bMaxLng;
  }
  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
}

export function computeCombinedBounds(
  pins: readonly ResolvedAtlasPin[],
  territories: readonly PublicHistoricalMapTerritory[],
): GeoJsonBounds | null {
  const boxes: GeoJsonBounds[] = [];
  const pinBounds = computePointsBounds(pins.map((p) => ({ lat: p.lat, lng: p.lng })));
  if (pinBounds) boxes.push(pinBounds);
  for (const territory of territories) {
    const tBounds = computeGeoJsonBounds(territory.geoJson);
    if (tBounds) boxes.push(tBounds);
  }
  return mergeGeoJsonBounds(boxes);
}

export function computeRawBundleBounds(
  pins: readonly PublicHistoricalMapPin[],
  territories: readonly PublicHistoricalMapTerritory[],
): GeoJsonBounds | null {
  const boxes: GeoJsonBounds[] = [];
  const pinBounds = computePointsBounds(
    pins.map((p) => ({ lat: p.latitude, lng: p.longitude })),
  );
  if (pinBounds) boxes.push(pinBounds);
  for (const territory of territories) {
    const tBounds = computeGeoJsonBounds(territory.geoJson);
    if (tBounds) boxes.push(tBounds);
  }
  return mergeGeoJsonBounds(boxes);
}

export function resolveInitialCampaignSlug(
  timelineParam: string | null,
  pinParam: string | null,
  campaigns: readonly { slug: string }[],
  allPins: readonly ResolvedAtlasPin[],
): string {
  if (timelineParam && campaigns.some((c) => c.slug === timelineParam)) {
    return timelineParam;
  }
  if (pinParam) {
    const pinCampaignSlug = allPins.find((p) => p.slug === pinParam)?.timelineSlug;
    if (pinCampaignSlug && campaigns.some((c) => c.slug === pinCampaignSlug)) {
      return pinCampaignSlug;
    }
  }
  if (campaigns.some((c) => c.slug === DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG)) {
    return DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG;
  }
  return campaigns[0]?.slug ?? '';
}

export function resolveInitialNodeId(
  nodeParam: string | null,
  campaignSlug: string,
  campaigns: readonly TimelineMapSummary[],
): string | null {
  if (!nodeParam) return null;
  const campaign = campaigns.find((c) => c.slug === campaignSlug);
  return campaign?.timeline?.nodes?.some((n) => n.id === nodeParam) ? nodeParam : null;
}

export function resolveInitialPinId(
  pinParam: string | null,
  campaignSlug: string,
  allPins: readonly ResolvedAtlasPin[],
): string | null {
  if (!pinParam) return null;
  const inCampaign = allPins.find(
    (p) => p.slug === pinParam && p.timelineSlug === campaignSlug,
  );
  if (inCampaign) return inCampaign.id;
  return allPins.find((p) => p.slug === pinParam)?.id ?? null;
}

export function syncMapQueryParams(params: {
  timeline: string | null;
  node: string | null;
  pin: string | null;
}): void {
  if (typeof window === 'undefined') return;
  const nextUrl = new URL(window.location.href);
  const entries: readonly [string, string | null][] = [
    [URL_QUERY_KEYS.TIMELINE, params.timeline],
    [URL_QUERY_KEYS.NODE, params.node],
    [URL_QUERY_KEYS.PIN, params.pin],
  ];
  let changed = false;
  for (const [key, value] of entries) {
    const current = nextUrl.searchParams.get(key);
    if (value) {
      if (current !== value) {
        nextUrl.searchParams.set(key, value);
        changed = true;
      }
    } else if (current !== null) {
      nextUrl.searchParams.delete(key);
      changed = true;
    }
  }
  if (changed) {
    window.history.replaceState({}, '', nextUrl.toString());
  }
}

export function createInitialPendingDeepLink(
  isLazyMode: boolean,
  initialTimelineParam: string | null,
  preloadedCampaignSlug: string | null,
  initialNodeParam: string | null,
  initialPinParam: string | null,
): PendingCampaignDeepLink | null {
  if (
    !isLazyMode ||
    !initialTimelineParam ||
    !preloadedCampaignSlug ||
    initialTimelineParam === preloadedCampaignSlug
  ) {
    return null;
  }
  if (!initialNodeParam && !initialPinParam) return null;
  return {
    timelineSlug: initialTimelineParam,
    nodeId: initialNodeParam,
    pinSlug: initialPinParam,
  };
}

export function resolveLoadedBundleSelection(
  bundle: HistoricalMapCampaignBundle,
  deepLink: PendingCampaignDeepLink | null,
): {
  readonly validNodeId: string | null;
  readonly activePinId: string | null;
  readonly bounds: GeoJsonBounds | null;
} {
  const validNodeId =
    deepLink?.nodeId && bundle.timeline?.nodes?.some((n) => n.id === deepLink.nodeId)
      ? deepLink.nodeId
      : null;
  const matchedPin = deepLink?.pinSlug
    ? bundle.pins.find((p) => p.slug === deepLink.pinSlug)
    : undefined;
  const scopedPins = validNodeId
    ? bundle.pins.filter((p) => p.timelineNodeId === validNodeId)
    : bundle.pins;
  const scopedTerritories = validNodeId
    ? bundle.territories.filter((t) => t.timelineNodeId === validNodeId)
    : bundle.territories;
  return {
    validNodeId,
    activePinId: matchedPin?.slug ?? bundle.pins[0]?.slug ?? null,
    bounds: computeRawBundleBounds(scopedPins, scopedTerritories),
  };
}

export function mergeCampaignBundleData(
  timelines: readonly PublicTimeline[],
  mapPins: readonly PublicHistoricalMapPin[],
  mapTerritories: readonly PublicHistoricalMapTerritory[],
  mapRoutes: readonly PublicHistoricalMapRoute[],
  loadedBundlesBySlug: Readonly<Record<string, HistoricalMapCampaignBundle>>,
): MergedCampaignData {
  const bundles = Object.values(loadedBundlesBySlug);
  if (bundles.length === 0) {
    return {
      timelines: [...timelines],
      mapPins: [...mapPins],
      mapTerritories: [...mapTerritories],
      mapRoutes: [...mapRoutes],
    };
  }
  const extraTimelines = bundles
    .map((bundle) => bundle.timeline)
    .filter((tl): tl is PublicTimeline => tl !== null);
  return {
    timelines: mergeUniqueByKey(timelines, extraTimelines, (tl) => tl.slug),
    mapPins: mergeUniqueByKey(
      mapPins,
      bundles.flatMap((bundle) => bundle.pins),
      (pin) => pin.id,
    ),
    mapTerritories: mergeUniqueByKey(
      mapTerritories,
      bundles.flatMap((bundle) => bundle.territories),
      (t) => t.id,
    ),
    mapRoutes: mergeUniqueByKey(
      mapRoutes,
      bundles.flatMap((bundle) => bundle.routes),
      (r) => r.id,
    ),
  };
}

export function resolveCampaignEntries(
  campaignCatalog: readonly HistoricalMapCampaignCatalogItem[] | undefined,
  merged: MergedCampaignData,
): CampaignEntry[] {
  if (Array.isArray(campaignCatalog) && campaignCatalog.length > 0) {
    const timelinesBySlug = new Map(merged.timelines.map((tl) => [tl.slug, tl]));
    return buildCampaignsFromCatalog(campaignCatalog, timelinesBySlug);
  }
  return extractTimelinesWithMapData(
    merged.timelines,
    merged.mapPins,
    merged.mapTerritories,
  );
}

export function resolveCampaignLoadIndicator(
  activeSlug: string | undefined,
  loadingSlug: string | null,
  errorSlug: string | null,
): { isLoading: boolean; hasError: boolean } {
  if (!activeSlug) return { isLoading: false, hasError: false };
  return {
    isLoading: loadingSlug === activeSlug,
    hasError: errorSlug === activeSlug,
  };
}

export function toBoolAttr(value: unknown): 'true' | 'false' {
  return value ? 'true' : 'false';
}

export function resolveSyncedStopState(
  selectedNodeId: string | null,
  activePin: ResolvedAtlasPin | null,
  campaignStops: readonly CampaignNodeStop[],
  fallbackStop: CampaignNodeStop | null,
) {
  const syncedNodeId = selectedNodeId ?? activePin?.timelineNodeId ?? null;
  const syncedStopIndex = syncedNodeId
    ? campaignStops.findIndex((s) => s.id === syncedNodeId)
    : -1;
  const syncedNodeStop =
    syncedStopIndex >= 0 ? (campaignStops[syncedStopIndex] ?? null) : fallbackStop;
  return { syncedNodeId, syncedStopIndex, syncedNodeStop };
}

export function resolveStepDisplayState(
  query: string,
  displayedPins: readonly ResolvedAtlasPin[],
  campaignPins: readonly ResolvedAtlasPin[],
  activePin: ResolvedAtlasPin | null,
) {
  const stepDisplayPins = query.trim().length > 0 ? displayedPins : campaignPins;
  const activeIdx = activePin
    ? stepDisplayPins.findIndex((p) => p.id === activePin.id)
    : -1;
  return {
    stepDisplayPins,
    canStepAcrossCampaign: stepDisplayPins.length > 1,
    stepPinIndex: activeIdx >= 0 ? activeIdx : null,
  };
}

export function resolveNextStepPin(
  stepPool: readonly ResolvedAtlasPin[],
  activePin: ResolvedAtlasPin | null,
  delta: -1 | 1,
): ResolvedAtlasPin | null {
  if (stepPool.length === 0) return null;
  const poolIdx = activePin ? stepPool.findIndex((p) => p.id === activePin.id) : -1;
  const baseIdx = poolIdx >= 0 ? poolIdx : 0;
  const nextIdx = (baseIdx + delta + stepPool.length) % stepPool.length;
  return stepPool[nextIdx] ?? null;
}
