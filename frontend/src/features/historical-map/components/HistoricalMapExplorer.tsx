'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import {
  ChevronDown,
  Compass,
  Layers,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  Maximize2,
  MoveHorizontal,
  PanelRightOpen,
  Route,
  Settings2,
  X,
} from 'lucide-react';
import {
  MapRouteLinePattern,
  MapRouteStyle,
  MapTilePreset,
  type MapPinItem,
  type MapRouteEdge,
} from '@/features/lessons/types/block-builder.types';
import { MAP_TILE_CONFIGS } from '@/features/lessons/utils/antique-map.strategy';
import {
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';
import {
  DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG,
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
  type PublicTopicRef,
} from '@/services/public/public-content.service';
import { formatYear } from '@/utils/common';
import type { TerritoryOverlayItem } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import {
  computeGeoJsonBounds,
  type GeoJsonBounds,
  type GeoJsonObjectLike,
} from '../utils/territory-geojson.util';
import { BoundaryCatalogScope } from '../utils/province-picker.util';
import { resolveBoundaryIdsToGeoJson } from '../utils/static-boundary-cache.util';
import {
  ATLAS_VIEWPORTS,
  buildCampaignNodeStops,
  computePointsBounds,
  extractTimelinesWithMapData,
  resolveAtlasPins,
  type CampaignNodeStop,
  type ResolvedAtlasPin,
  type TimelineMapSummary,
} from '../utils/historical-map.strategy';
import { AtlasScope } from '../data/historical-map-atlas.data';
import {
  HistoricalMapCampaignLibraryModal,
  type CampaignLibraryItem,
} from './HistoricalMapCampaignLibraryModal';
import type { CompareTerritoryOption } from './HistoricalMapComparePanel';
import { HistoricalMapDetailDrawer } from './HistoricalMapDetailDrawer';
import { HistoricalMapDynamicKey } from './HistoricalMapDynamicKey';
import {
  HistoricalMapCampaignBottomBar,
  type PlaybackSpeed,
} from './HistoricalMapBottomBar';
import {
  MapOptionPopover,
  type MapOptionItem,
} from './MapOptionPopover';

const AntiqueLeafletCanvas = dynamic(
  () => import('@/features/lessons/components/islands/AntiqueLeafletCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#EFE6D2]/60 text-sm font-semibold text-[#6B4C1F]">
        Đang mở bản đồ lịch sử…
      </div>
    ),
  },
);

const TILE_PRESET_OPTIONS: readonly MapTilePreset[] = [
  MapTilePreset.ANTIQUE_TOPO,
  MapTilePreset.ANTIQUE_TERRAIN,
];

type CampaignEntry = TimelineMapSummary & {
  readonly dateRangeLabel?: string | null;
};

function mergeUniqueByKey<T>(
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

function buildCampaignsFromCatalog(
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

function resolveCampaignDateRange(campaign: CampaignEntry): string | null {
  return campaign.dateRangeLabel ?? extractTimelineDateRange(campaign.timeline);
}

function CampaignLoadingPill({
  isLoading,
  hasError,
  onRetry,
}: {
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
}) {
  if (!isLoading && !hasError) return null;
  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none absolute left-1/2 top-3 z-[485] inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#B8893F]/45 bg-[#FFFBF2]/95 px-3 py-1 text-[11px] font-semibold text-[#5C191C] shadow-md backdrop-blur-md"
      >
        <Loader2 size={12} className="animate-spin text-[#7A1F24]" aria-hidden="true" />
        <span>Đang tải chiến dịch…</span>
      </div>
    );
  }
  return (
    <div
      role="alert"
      className="pointer-events-auto absolute left-1/2 top-3 z-[485] inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#9B1B20]/40 bg-[#FFF5F5]/95 px-3 py-1 text-[11px] font-semibold text-[#7A1F24] shadow-md backdrop-blur-md"
    >
      <span>Không tải được dữ liệu chiến dịch</span>
      <button
        type="button"
        onClick={onRetry}
        className="cursor-pointer rounded-full bg-[#7A1F24] px-2 py-0.5 text-[10.5px] font-bold text-white hover:bg-[#5C191C]"
      >
        Thử lại
      </button>
    </div>
  );
}
const CAMPAIGN_SEARCH_THRESHOLD = 6;
function getPlayableStops(
  campaignStops: readonly CampaignNodeStop[],
): readonly CampaignNodeStop[] {
  const playableStops = campaignStops.filter((s) => s.hasMapData);
  return playableStops.length > 0 ? playableStops : campaignStops;
}

const TIMELINE_SPEED_MS: Readonly<Record<PlaybackSpeed, number>> = {
  1: 5500,
  2: 3500,
  3: 2000,
};
const VALID_MAP_ROUTE_STYLES: ReadonlySet<string> = new Set<string>(
  Object.values(MapRouteStyle),
);

function normalizeMapRouteStyle(style: string): MapRouteStyle {
  const normalized = style.trim().toUpperCase();
  return VALID_MAP_ROUTE_STYLES.has(normalized)
    ? (normalized as MapRouteStyle)
    : MapRouteStyle.SEQUENCE;
}

function filterCampaignRoutes(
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

function toMapRouteEdge(route: PublicHistoricalMapRoute): MapRouteEdge {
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
  };
}

function isValidHistoricalYear(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value !== 0;
}

function extractTimelineDateRange(
  timeline: PublicTimeline | null,
): string | null {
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

function buildCampaignOptionSubtitle(campaign: CampaignEntry): string {
  const parts: string[] = [];
  const topicName = campaign.timeline?.topic?.name?.trim();
  if (topicName) parts.push(topicName);
  if (campaign.nodeCount > 0) parts.push(`${campaign.nodeCount} mốc`);
  else if (campaign.pinCount > 0) parts.push(`${campaign.pinCount} điểm`);
  const range = resolveCampaignDateRange(campaign);
  if (range) parts.push(range);
  return parts.join(' · ');
}

function ConfiguredRouteToggle({
  configuredRouteCount,
  showConfiguredRoutes,
  onToggleConfiguredRoutes,
}: {
  configuredRouteCount: number;
  showConfiguredRoutes: boolean;
  onToggleConfiguredRoutes: (checked: boolean) => void;
}) {
  if (configuredRouteCount <= 0) return null;
  return (
    <div className="space-y-1.5">
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8A6D4F]">
        <Route size={12} className="text-[#7A1F24]" /> Mũi tên sử liệu
      </span>
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-xs font-semibold text-[#5C4432] hover:bg-[#FAF4E6]">
        <span>Hiển thị mũi tên ({configuredRouteCount})</span>
        <input
          type="checkbox"
          checked={showConfiguredRoutes}
          onChange={(e) => onToggleConfiguredRoutes(e.target.checked)}
          className="accent-[#7A1F24]"
        />
      </label>
    </div>
  );
}

function formatNowViewingSubtitle(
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

function BasemapPresetSelector({
  tilePreset,
  onSelectTilePreset,
}: {
  tilePreset: MapTilePreset;
  onSelectTilePreset: (preset: MapTilePreset) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8A6D4F]">
        <MapIcon size={12} className="text-[#7A1F24]" /> Bản đồ nền
      </span>
      <div className="space-y-1">
        {TILE_PRESET_OPTIONS.map((preset) => {
          const isActive = preset === tilePreset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onSelectTilePreset(preset)}
              aria-pressed={isActive}
              className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                isActive
                  ? 'border-[#7A1F24] bg-[#7A1F24]/10 text-[#5C191C]'
                  : 'border-[#B8893F]/35 bg-white text-[#5C4432] hover:bg-[#FAF4E6]'
              }`}
            >
              <span>{MAP_TILE_CONFIGS[preset].label}</span>
              <span
                className={`h-2 w-2 rounded-full ${
                  isActive ? 'bg-[#7A1F24]' : 'border border-[#B8893F]/60 bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

const DEFAULT_SPLIT_PERCENT = 50;
const MIN_SPLIT_PERCENT = 5;
const MAX_SPLIT_PERCENT = 95;
const SPLIT_KEYBOARD_STEP = 2;
const KEY_ARROW_LEFT = 'ArrowLeft';
const KEY_ARROW_RIGHT = 'ArrowRight';
const COMPARE_SIDE_THEMES = {
  LEFT: {
    sideLabel: 'Trái',
    stroke: '#1D4ED8',
    fill: '#3B82F6',
    badgeClass: 'border-white/60 bg-[#1D4ED8]/95 text-white',
    dotClass: 'bg-white',
  },
  RIGHT: {
    sideLabel: 'Phải',
    stroke: '#7A1F24',
    fill: '#B91C1C',
    badgeClass: 'border-white/60 bg-[#7A1F24]/95 text-white',
    dotClass: 'bg-white',
  },
} as const;

type CompareSideKey = keyof typeof COMPARE_SIDE_THEMES;

const COMPARE_UI_COPY = {
  DRAG_HINT: 'Kéo thanh giữa để đối chiếu',
  SLIDER_ARIA: 'Thanh chia so sánh mốc A và B',
} as const;

function toCompareCanvasTerritory(
  t: PublicHistoricalMapTerritory,
  sideKey: CompareSideKey,
): TerritoryOverlayItem {
  const palette = COMPARE_SIDE_THEMES[sideKey];
  return {
    id: `compare-${sideKey.toLowerCase()}-${t.id}`,
    name: t.name,
    subtitle: t.subtitle ?? t.timelineTitle,
    strokeColor: palette.stroke,
    fillColor: palette.fill,
    fillOpacity: 0.22,
    dashed: false,
    labelLat: t.labelLat,
    labelLng: t.labelLng,
    geoJson: t.geoJson,
  };
}

function clampSplitPercent(value: number): number {
  return Math.min(MAX_SPLIT_PERCENT, Math.max(MIN_SPLIT_PERCENT, value));
}

function buildCampaignLibraryItems(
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

function buildCompareNodeOptions(
  campaignTerritories: readonly PublicHistoricalMapTerritory[],
  campaignStops: readonly CampaignNodeStop[],
): CompareTerritoryOption[] {
  const stopById = new Map<string, { index: number; stop: CampaignNodeStop }>();
  campaignStops.forEach((stop, index) => {
    stopById.set(stop.id, { index, stop });
  });

  const hydrated = campaignTerritories.filter((t) => Boolean(t.geoJson));
  const indexed = hydrated.map((territory, originalIndex) => {
    const matched = territory.timelineNodeId
      ? stopById.get(territory.timelineNodeId)
      : undefined;
    return {
      territory,
      originalIndex,
      stopIndex: matched?.index ?? Number.POSITIVE_INFINITY,
      dateLabel: matched?.stop.dateLabel || territory.subtitle?.trim() || '',
    };
  });

  indexed.sort((a, b) =>
    a.stopIndex !== b.stopIndex
      ? a.stopIndex - b.stopIndex
      : a.originalIndex - b.originalIndex,
  );

  return indexed.map(({ territory, dateLabel }) => ({
    id: territory.id,
    label: territory.name,
    dateLabel,
    territory,
  }));
}

function resolveActiveTopicSlug(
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

function CompareCornerBadge({
  sideKey,
  label,
  dateLabel,
  className,
}: {
  sideKey: CompareSideKey;
  label: string;
  dateLabel: string;
  className: string;
}) {
  const theme = COMPARE_SIDE_THEMES[sideKey];
  const heading = label ? `${theme.sideLabel} · ${label}` : theme.sideLabel;

  return (
    <div
      className={`pointer-events-none max-w-[min(240px,44%)] rounded-xl border px-2.5 py-1.5 shadow-lg backdrop-blur-sm ${theme.badgeClass} ${className}`}
    >
      <div className="flex items-center gap-1.5">
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${theme.dotClass}`}
          aria-hidden="true"
        />
        <span className="truncate text-[11px] font-bold leading-tight">{heading}</span>
      </div>
      {dateLabel ? (
        <span className="mt-0.5 block truncate pl-3.5 text-[10px] font-medium leading-tight text-white/90">
          {dateLabel}
        </span>
      ) : null}
    </div>
  );
}

function CompareSplitDivider({
  containerRef,
  splitPercent,
  labelA,
  dateLabelA,
  labelB,
  dateLabelB,
  drawerOpen,
  onChangeSplitPercent,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  splitPercent: number;
  labelA: string;
  dateLabelA: string;
  labelB: string;
  dateLabelB: string;
  drawerOpen: boolean;
  onChangeSplitPercent: (next: number) => void;
}) {
  const draggingRef = useRef(false);

  const updateFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const rawPercent = ((clientX - rect.left) / rect.width) * 100;
    onChangeSplitPercent(clampSplitPercent(rawPercent));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === KEY_ARROW_LEFT) {
      e.preventDefault();
      onChangeSplitPercent(clampSplitPercent(splitPercent - SPLIT_KEYBOARD_STEP));
    } else if (e.key === KEY_ARROW_RIGHT) {
      e.preventDefault();
      onChangeSplitPercent(clampSplitPercent(splitPercent + SPLIT_KEYBOARD_STEP));
    }
  };

  const rightBadgeOffsetClass = drawerOpen ? 'right-3' : 'right-3 lg:right-14';

  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-[475]">
        <CompareCornerBadge
          sideKey="LEFT"
          label={labelA}
          dateLabel={dateLabelA}
          className="absolute left-3 top-[5.25rem]"
        />

        <CompareCornerBadge
          sideKey="RIGHT"
          label={labelB}
          dateLabel={dateLabelB}
          className={`absolute top-[5.25rem] ${rightBadgeOffsetClass}`}
        />

        <div className="pointer-events-none absolute bottom-3.5 left-1/2 inline-flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#B8893F]/55 bg-[#FFFBF2]/95 px-2.5 py-1 text-[11px] font-semibold text-[#5C191C] shadow-md backdrop-blur-md xl:bottom-auto xl:top-3">
          <MoveHorizontal size={12} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
          <span>{COMPARE_UI_COPY.DRAG_HINT}</span>
        </div>
      </div>

      <div
        style={{ left: `${splitPercent}%` }}
        className="pointer-events-none absolute inset-y-0 z-[470] -translate-x-1/2"
      >
        <div className="h-full w-0.5 bg-white/95 shadow-[0_0_8px_rgba(30,24,18,0.45)]" />

        <button
          type="button"
          role="slider"
          aria-label={COMPARE_UI_COPY.SLIDER_ARIA}
          aria-valuemin={MIN_SPLIT_PERCENT}
          aria-valuemax={MAX_SPLIT_PERCENT}
          aria-valuenow={Math.round(splitPercent)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onKeyDown={handleKeyDown}
          className="pointer-events-auto absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full border-2 border-[#7A1F24]/70 bg-[#FFFBF2] text-[#5C191C] shadow-lg transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8]"
        >
          <MoveHorizontal size={16} aria-hidden="true" />
        </button>
      </div>
    </>
  );
}

function MapNowViewingCard({
  campaigns,
  activeCampaignSlug,
  subtitle,
  onSelectCampaign,
  onOpenLibrary,
}: {
  campaigns: readonly CampaignEntry[];
  activeCampaignSlug: string;
  subtitle: string;
  onSelectCampaign: (slug: string) => void;
  onOpenLibrary: () => void;
}) {
  const optionItems: MapOptionItem[] = useMemo(
    () =>
      campaigns.map((campaign) => ({
        value: campaign.slug,
        label: campaign.title,
        subtitle: buildCampaignOptionSubtitle(campaign),
      })),
    [campaigns],
  );
  const activeCampaign = campaigns.find((c) => c.slug === activeCampaignSlug);

  return (
    <div className="pointer-events-auto max-w-[min(320px,calc(100vw-124px))] rounded-xl border border-[#B8893F]/45 bg-[#FFFBF2]/95 px-2.5 py-1.5 shadow-md backdrop-blur-md">
      {campaigns.length > 0 ? (
        <MapOptionPopover
          items={optionItems}
          selectedValue={activeCampaignSlug}
          onSelect={onSelectCampaign}
          alwaysShowSearch
          searchableThreshold={CAMPAIGN_SEARCH_THRESHOLD}
          align="left"
          panelClassName="w-[min(360px,calc(100vw-4rem))]"
          searchPlaceholder="Tìm chiến dịch, chủ đề..."
          emptyLabel="Không tìm thấy chiến dịch phù hợp"
          ariaLabel="Chọn dòng thời gian"
          footer={
            <button
              type="button"
              onClick={onOpenLibrary}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold text-[#7A1F24] transition hover:bg-[#F3E7CC]"
            >
              <LayoutGrid size={13} aria-hidden="true" />
              <span>Xem tất cả chiến dịch</span>
            </button>
          }
          trigger={
            <div className="flex min-w-0 items-center gap-1.5 pr-0.5 text-left">
              <Compass size={14} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
              <span className="truncate font-serif text-xs font-bold text-[#5C191C] sm:text-[13px]">
                {activeCampaign?.title ?? campaigns[0]?.title}
              </span>
              <ChevronDown
                size={13}
                className="shrink-0 text-[#8A6D4F]"
                aria-hidden="true"
              />
            </div>
          }
        />
      ) : (
        <div className="flex items-center gap-1.5">
          <Compass size={14} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
          <span className="truncate text-xs font-medium text-[#6E5846]">
            Chưa có dòng thời gian gắn bản đồ
          </span>
        </div>
      )}
      <p className="mt-0.5 truncate pl-5 text-[11px] font-medium text-[#6E5846]">
        {subtitle}
      </p>
    </div>
  );
}

function MapDisplayOptionsMenu({
  open,
  onToggleOpen,
  onClose,
  tilePreset,
  onSelectTilePreset,
  showTerritories,
  onToggleTerritories,
  canComparePrevious,
  previousTerritoryName,
  comparePreviousTerritory,
  onToggleComparePrevious,
  configuredRouteCount,
  showConfiguredRoutes,
  onToggleConfiguredRoutes,
}: {
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  tilePreset: MapTilePreset;
  onSelectTilePreset: (preset: MapTilePreset) => void;
  showTerritories: boolean;
  onToggleTerritories: (checked: boolean) => void;
  canComparePrevious: boolean;
  previousTerritoryName: string | null;
  comparePreviousTerritory: boolean;
  onToggleComparePrevious: (checked: boolean) => void;
  configuredRouteCount: number;
  showConfiguredRoutes: boolean;
  onToggleConfiguredRoutes: (checked: boolean) => void;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Tùy chọn hiển thị bản đồ"
        title="Tùy chọn hiển thị"
        className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border shadow-md backdrop-blur-md transition ${
          open
            ? 'border-[#7A1F24] bg-[#7A1F24] text-[#FFF6E3]'
            : 'border-[#B8893F]/45 bg-[#FFFBF2]/95 text-[#5C191C] hover:bg-[#F3E7CC]'
        }`}
      >
        <Settings2 size={16} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Tùy chọn hiển thị bản đồ"
          className="absolute right-0 top-full z-30 mt-2 w-72 space-y-3 rounded-2xl border border-[#B8893F]/55 bg-[#FFFBF2]/98 p-3.5 text-[#4F3B2C] shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between border-b border-[#B8893F]/25 pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#7A1F24]">
              Tùy chọn hiển thị
            </span>
            <button
              type="button"
              aria-label="Đóng tùy chọn hiển thị"
              onClick={onClose}
              className="cursor-pointer rounded-full p-1 text-[#6E5846] hover:bg-[#F3E7CC] hover:text-[#5C191C]"
            >
              <X size={13} />
            </button>
          </div>

          <BasemapPresetSelector
            tilePreset={tilePreset}
            onSelectTilePreset={onSelectTilePreset}
          />

          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#8A6D4F]">
              <Layers size={12} className="text-[#7A1F24]" /> Lớp ranh giới
            </span>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-xs font-semibold text-[#5C4432] hover:bg-[#FAF4E6]">
              <span>Hiển thị ranh giới lãnh thổ</span>
              <input
                type="checkbox"
                checked={showTerritories}
                onChange={(e) => onToggleTerritories(e.target.checked)}
                className="accent-[#7A1F24]"
              />
            </label>

            {canComparePrevious && (
              <label className="flex cursor-pointer items-start justify-between gap-2 rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-xs font-semibold text-[#5C4432] hover:bg-[#FAF4E6]">
                <span className="min-w-0">
                  <span className="block">So sánh mốc trước</span>
                  {previousTerritoryName && (
                    <span className="mt-0.5 block truncate text-[10.5px] font-normal text-[#6E5846]">
                      Đối chiếu: {previousTerritoryName}
                    </span>
                  )}
                </span>
                <input
                  type="checkbox"
                  checked={comparePreviousTerritory}
                  onChange={(e) => onToggleComparePrevious(e.target.checked)}
                  className="mt-0.5 shrink-0 accent-[#7A1F24]"
                />
              </label>
            )}
          </div>

          <ConfiguredRouteToggle
            configuredRouteCount={configuredRouteCount}
            showConfiguredRoutes={showConfiguredRoutes}
            onToggleConfiguredRoutes={onToggleConfiguredRoutes}
          />
        </div>
      )}
    </div>
  );
}

function toCanvasTerritory(t: PublicHistoricalMapTerritory): TerritoryOverlayItem {
  return {
    id: `cms-${t.timelineSlug}-${t.id}`,
    name: t.name,
    subtitle: t.subtitle ?? t.timelineTitle,
    strokeColor: t.strokeColor,
    fillColor: t.fillColor,
    fillOpacity: t.fillOpacity,
    dashed: t.dashed,
    labelLat: t.labelLat,
    labelLng: t.labelLng,
    geoJson: t.geoJson,
  };
}

function toGhostCanvasTerritory(
  t: PublicHistoricalMapTerritory,
): TerritoryOverlayItem {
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

function computeCombinedBounds(
  pins: readonly ResolvedAtlasPin[],
  territories: readonly PublicHistoricalMapTerritory[],
): GeoJsonBounds | null {
  const boxes: GeoJsonBounds[] = [];
  const pinBounds = computePointsBounds(
    pins.map((p) => ({ lat: p.lat, lng: p.lng })),
  );
  if (pinBounds) boxes.push(pinBounds);
  for (const territory of territories) {
    const tBounds = computeGeoJsonBounds(territory.geoJson);
    if (tBounds) boxes.push(tBounds);
  }
  return mergeGeoJsonBounds(boxes);
}

function hasMultipleNodeTerritories(
  territories: readonly PublicHistoricalMapTerritory[],
): boolean {
  const nodeIds = new Set<string>();
  for (const t of territories) {
    if (t.timelineNodeId) nodeIds.add(t.timelineNodeId);
  }
  return nodeIds.size >= 2;
}

function resolveScopedTerritories(
  campaignTerritories: readonly PublicHistoricalMapTerritory[],
  selectedNodeId: string | null,
): PublicHistoricalMapTerritory[] {
  if (!selectedNodeId) return [...campaignTerritories];
  return campaignTerritories.filter(
    (t) => !t.timelineNodeId || t.timelineNodeId === selectedNodeId,
  );
}

function findPreviousNodeTerritories(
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
    const matches = campaignTerritories.filter(
      (t) => t.timelineNodeId === prevNodeId,
    );
    if (matches.length > 0) return matches;
  }
  return [];
}

const TERRITORY_HYDRATION_SEP = '::';

function resolveBoundaryScopeEnum(
  rawScope: PublicHistoricalMapTerritory['boundaryScope'],
): BoundaryCatalogScope | null {
  if (rawScope === BoundaryCatalogScope.VIETNAM) return BoundaryCatalogScope.VIETNAM;
  if (rawScope === BoundaryCatalogScope.WORLD) return BoundaryCatalogScope.WORLD;
  return null;
}

function getTerritoryHydrationKey(territory: PublicHistoricalMapTerritory): string | null {
  if (territory.geoJson) return null;
  const scope = resolveBoundaryScopeEnum(territory.boundaryScope);
  if (!scope || !territory.boundaryIds?.length) return null;
  return `${territory.id}${TERRITORY_HYDRATION_SEP}${scope}${TERRITORY_HYDRATION_SEP}${territory.boundaryIds.join(',')}`;
}

function buildActiveCanvasTerritories(
  showTerritories: boolean,
  currentNodeTerritories: readonly PublicHistoricalMapTerritory[],
  comparePreviousTerritory: boolean,
  previousNodeTerritories: readonly PublicHistoricalMapTerritory[],
): TerritoryOverlayItem[] {
  if (!showTerritories) return [];
  const currentItems = currentNodeTerritories.filter((t) => Boolean(t.geoJson)).map(toCanvasTerritory);
  if (!comparePreviousTerritory || previousNodeTerritories.length === 0) {
    return currentItems;
  }
  const ghostItems = previousNodeTerritories
    .filter((t) => Boolean(t.geoJson))
    .map(toGhostCanvasTerritory);
  return [...ghostItems, ...currentItems];
}

function filterPinsForCompare(
  pins: readonly ResolvedAtlasPin[],
  isCompareActive: boolean,
  compareOptionA: CompareTerritoryOption | null,
  compareOptionB: CompareTerritoryOption | null,
): ResolvedAtlasPin[] {
  if (!isCompareActive) return [...pins];
  const allowedNodeIds = new Set<string>();
  const nodeAId = compareOptionA?.territory.timelineNodeId;
  const nodeBId = compareOptionB?.territory.timelineNodeId;
  if (nodeAId) allowedNodeIds.add(nodeAId);
  if (nodeBId) allowedNodeIds.add(nodeBId);
  if (allowedNodeIds.size === 0) return [];
  return pins.filter((pin) => Boolean(pin.timelineNodeId && allowedNodeIds.has(pin.timelineNodeId)));
}

const URL_QUERY_KEYS = {
  TIMELINE: 'timeline',
  NODE: 'node',
  PIN: 'pin',
} as const;

const EMPTY_QUICK_CHECK_QUESTIONS: readonly PublicMapQuickCheckQuestion[] = [];

function resolveInitialCampaignSlug(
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

function resolveInitialNodeId(
  nodeParam: string | null,
  campaignSlug: string,
  campaigns: readonly TimelineMapSummary[],
): string | null {
  if (!nodeParam) return null;
  const campaign = campaigns.find((c) => c.slug === campaignSlug);
  const exists = Boolean(campaign?.timeline?.nodes?.some((n) => n.id === nodeParam));
  return exists ? nodeParam : null;
}

function resolveInitialPinId(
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

function syncMapQueryParams(params: {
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

interface PendingCampaignDeepLink {
  readonly timelineSlug: string;
  readonly nodeId: string | null;
  readonly pinSlug: string | null;
}

function createInitialPendingDeepLink(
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

function resolveLoadedBundleSelection(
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

interface MergedCampaignData {
  readonly timelines: PublicTimeline[];
  readonly mapPins: PublicHistoricalMapPin[];
  readonly mapTerritories: PublicHistoricalMapTerritory[];
  readonly mapRoutes: PublicHistoricalMapRoute[];
}

function mergeCampaignBundleData(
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

function resolveCampaignEntries(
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

function resolveCompareState(
  compareOpen: boolean,
  compareNodeOptions: readonly CompareTerritoryOption[],
  compareNodeAId: string | null,
  compareNodeBId: string | null,
  splitPercent: number,
) {
  const compareAvailable = compareNodeOptions.length >= 2;
  const compareOptionA = compareOpen
    ? (compareNodeOptions.find((o) => o.id === compareNodeAId) ?? compareNodeOptions[0] ?? null)
    : null;
  const compareOptionB = compareOpen
    ? (compareNodeOptions.find((o) => o.id === compareNodeBId) ??
      compareNodeOptions[compareNodeOptions.length - 1] ??
      null)
    : null;
  const isCompareActive = Boolean(compareOpen && compareOptionA && compareOptionB);
  const compareSplit =
    isCompareActive && compareOptionA && compareOptionB
      ? {
          leftTerritories: [toCompareCanvasTerritory(compareOptionA.territory, 'LEFT')],
          rightTerritories: [toCompareCanvasTerritory(compareOptionB.territory, 'RIGHT')],
          splitPercent,
        }
      : null;
  return {
    compareAvailable,
    compareOptionA,
    compareOptionB,
    effectiveCompareAId: compareOptionA?.id ?? null,
    effectiveCompareBId: compareOptionB?.id ?? null,
    isCompareActive,
    compareSplit,
  };
}

function resolveCampaignLoadIndicator(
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
        (
          entry,
        ): entry is { key: string; scope: BoundaryCatalogScope; boundaryIds: string[] } =>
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
        for (const [k, geo] of additions) {
          next[k] = geo;
        }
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

function computeRawBundleBounds(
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

export function HistoricalMapExplorer({
  timelines,
  topics = [],
  mapPins = [],
  mapTerritories = [],
  mapRoutes = [],
  campaignCatalog,
  preloadedCampaignSlug = null,
}: {
  timelines: readonly PublicTimeline[];
  topics?: readonly PublicTopicRef[];
  mapPins?: readonly PublicHistoricalMapPin[];
  mapTerritories?: readonly PublicHistoricalMapTerritory[];
  mapRoutes?: readonly PublicHistoricalMapRoute[];
  campaignCatalog?: readonly HistoricalMapCampaignCatalogItem[];
  preloadedCampaignSlug?: string | null;
}) {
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
  const effectiveMapTerritories = mergedCampaignData.mapTerritories;
  const effectiveMapRoutes = mergedCampaignData.mapRoutes;

  const allPins = useMemo(
    () => resolveAtlasPins(mergedCampaignData.timelines, mergedCampaignData.mapPins),
    [mergedCampaignData],
  );

  const campaigns: CampaignEntry[] = useMemo(
    () => resolveCampaignEntries(campaignCatalog, mergedCampaignData),
    [campaignCatalog, mergedCampaignData],
  );

  const [selectedCampaignSlug, setSelectedCampaignSlug] = useState<string>(() =>
    resolveInitialCampaignSlug(
      initialTimelineParam,
      initialPinParam,
      campaigns,
      allPins,
    ),
  );
  const selectedCampaignSlugRef = useRef<string>(selectedCampaignSlug);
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
  const [query, setQuery] = useState('');
  const [tilePreset, setTilePreset] = useState<MapTilePreset>(
    MapTilePreset.ANTIQUE_TOPO,
  );
  const [showConfiguredRoutes, setShowConfiguredRoutes] = useState(true);
  const [showTerritories, setShowTerritories] = useState(true);
  const [comparePreviousTerritory, setComparePreviousTerritory] = useState(true);
  const [displayMenuOpen, setDisplayMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [readingArticleSlug, setReadingArticleSlug] = useState<string | null>(null);
  const [quickCheckOpen, setQuickCheckOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareNodeAId, setCompareNodeAId] = useState<string | null>(null);
  const [compareNodeBId, setCompareNodeBId] = useState<string | null>(null);
  const [splitPercent, setSplitPercent] = useState(DEFAULT_SPLIT_PERCENT);
  const [campaignLibraryOpen, setCampaignLibraryOpen] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [quickCheckState, setQuickCheckState] = useState<{
    topicSlug: string | null;
    response: PublicMapQuickCheckResponse | null;
  }>({ topicSlug: null, response: null });
  const quickCheckCacheRef = useRef<Map<string, PublicMapQuickCheckResponse>>(
    new Map(),
  );
  const [activePinId, setActivePinId] = useState<string | null>(() => {
    const initialSlug = resolveInitialCampaignSlug(
      initialTimelineParam,
      initialPinParam,
      campaigns,
      allPins,
    );
    return resolveInitialPinId(initialPinParam, initialSlug, allPins);
  });
  const [copied, setCopied] = useState(false);
  const [revealCount, setRevealCount] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isTimelinePlaying, setIsTimelinePlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1);
  const [focusBounds, setFocusBounds] = useState<GeoJsonBounds | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  const applyLoadedBundleSelection = useCallback(
    (slug: string, bundle: HistoricalMapCampaignBundle) => {
      if (selectedCampaignSlugRef.current !== slug) return;

      const deepLink = pendingDeepLinkRef.current;
      const isDeepLinkMatch = deepLink?.timelineSlug === slug;
      if (!isDeepLinkMatch && pendingFocusSlugRef.current !== slug) return;

      pendingFocusSlugRef.current = null;
      if (isDeepLinkMatch) {
        pendingDeepLinkRef.current = null;
      }

      const selection = resolveLoadedBundleSelection(
        bundle,
        isDeepLinkMatch ? deepLink : null,
      );
      if (isDeepLinkMatch) {
        setSelectedNodeId(selection.validNodeId);
      }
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
        if (selectedCampaignSlugRef.current === slug) {
          setLoadErrorCampaignSlug(slug);
        }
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
      if (!cancelled) {
        void loadCampaignBundle(selectedCampaignSlug);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isLazyMode, selectedCampaignSlug, loadCampaignBundle]);

  const resolvedMapTerritories = useHydratedMapTerritories(effectiveMapTerritories);

  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.slug === selectedCampaignSlug) ?? campaigns[0] ?? null,
    [campaigns, selectedCampaignSlug],
  );

  const campaignLibraryItems = useMemo(
    () => buildCampaignLibraryItems(campaigns),
    [campaigns],
  );

  const campaignPins = useMemo(() => {
    if (!activeCampaign) return [];
    return allPins.filter((pin) => pin.timelineSlug === activeCampaign.slug);
  }, [allPins, activeCampaign]);

  const campaignTerritories = useMemo(() => {
    if (!activeCampaign) return [];
    return resolvedMapTerritories.filter((t) => t.timelineSlug === activeCampaign.slug);
  }, [resolvedMapTerritories, activeCampaign]);

  const campaignStops = useMemo(() => {
    const allStops = buildCampaignNodeStops(
      activeCampaign?.timeline ?? null,
      campaignPins,
      campaignTerritories,
    );
    const mappedStops = allStops.filter((stop) => stop.hasMapData);
    return mappedStops.length > 0 ? mappedStops : allStops;
  }, [activeCampaign, campaignPins, campaignTerritories]);

  const compareNodeOptions = useMemo(
    () => buildCompareNodeOptions(campaignTerritories, campaignStops),
    [campaignTerritories, campaignStops],
  );
  const {
    compareAvailable,
    compareOptionA,
    compareOptionB,
    effectiveCompareAId,
    effectiveCompareBId,
    isCompareActive,
    compareSplit,
  } = useMemo(
    () =>
      resolveCompareState(
        compareOpen,
        compareNodeOptions,
        compareNodeAId,
        compareNodeBId,
        splitPercent,
      ),
    [compareOpen, compareNodeOptions, compareNodeAId, compareNodeBId, splitPercent],
  );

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
  const activePin =
    activeIndex >= 0 ? displayedPins[activeIndex] : displayedPins[0] ?? null;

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
        if (!cancelled) {
          setQuickCheckState({ topicSlug: activeTopicSlug, response: cached });
        }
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
  const quickCheckQuestions =
    activeQuickCheck?.questions ?? EMPTY_QUICK_CHECK_QUESTIONS;
  const quickCheckCount = activeQuickCheck?.total ?? 0;

  const canCompareTerritories = useMemo(
    () => hasMultipleNodeTerritories(campaignTerritories),
    [campaignTerritories],
  );

  const currentNodeTerritories = useMemo(
    () => resolveScopedTerritories(campaignTerritories, selectedNodeId),
    [campaignTerritories, selectedNodeId],
  );

  const previousNodeTerritories = useMemo(
    () =>
      findPreviousNodeTerritories(
        campaignStops,
        selectedNodeId,
        campaignTerritories,
      ),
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
      ),
    [
      showTerritories,
      currentNodeTerritories,
      comparePreviousTerritory,
      previousNodeTerritories,
    ],
  );

  const visibleMapPins = useMemo(
    () => (revealCount !== null ? displayedPins.slice(0, revealCount) : displayedPins),
    [displayedPins, revealCount],
  );

  const campaignRoutes = useMemo(
    () =>
      filterCampaignRoutes(
        effectiveMapRoutes,
        activeCampaign?.slug,
        selectedNodeId,
        visibleMapPins,
      ),
    [effectiveMapRoutes, activeCampaign?.slug, selectedNodeId, visibleMapPins],
  );

  const mappedEdges: MapRouteEdge[] = useMemo(
    () => campaignRoutes.map(toMapRouteEdge),
    [campaignRoutes],
  );

  const hasConfiguredRoutes = campaignRoutes.length > 0;
  const canvasRouteEdges: readonly MapRouteEdge[] = showConfiguredRoutes
    ? mappedEdges
    : [];
  const showCanvasRoute = hasConfiguredRoutes && showConfiguredRoutes;
  const hasDirectionalLinks = showCanvasRoute;
  const canComparePreviousStage =
    canCompareTerritories && Boolean(previousNodeTerritory);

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
            label: r.label ?? null,
            linePattern: r.linePattern ?? null,
          }))
        : [],
    [showCanvasRoute, campaignRoutes],
  );

  const legendPreviousTerritoryName =
    showTerritories && comparePreviousTerritory && canComparePreviousStage
      ? previousNodeTerritory?.name ?? null
      : null;

  useEffect(() => {
    if (pendingDeepLinkRef.current?.timelineSlug === activeCampaign?.slug) {
      return;
    }
    syncMapQueryParams({
      timeline: activeCampaign?.slug ?? null,
      node: selectedNodeId,
      pin: activePin?.slug ?? null,
    });
  }, [activeCampaign?.slug, selectedNodeId, activePin?.slug]);

  const viewport = ATLAS_VIEWPORTS[AtlasScope.VIETNAM];

  const canvasPins = useMemo(
    () =>
      filterPinsForCompare(
        visibleMapPins,
        isCompareActive,
        compareOptionA,
        compareOptionB,
      ),
    [visibleMapPins, isCompareActive, compareOptionA, compareOptionB],
  );

  const leafletPins: MapPinItem[] = useMemo(
    () =>
      canvasPins.map((pin) => ({
        id: pin.id,
        label: pin.title,
        yearText: pin.dateText,
        kind: pin.pinKind,
        emoji: pin.metadata?.emoji ?? null,
        lat: pin.lat,
        lng: pin.lng,
        description: pin.summary,
      })),
    [canvasPins],
  );

  useEffect(() => {
    if (!isPlaying || displayedPins.length <= 1) return;
    const timer = window.setInterval(() => {
      setRevealCount((prev) => {
        const current = prev ?? 1;
        const next = current + 1;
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

  const focusOnTarget = (
    targetPins: readonly ResolvedAtlasPin[],
    targetTerritories: readonly PublicHistoricalMapTerritory[],
  ) => {
    const nextBounds = computeCombinedBounds(targetPins, targetTerritories);
    if (nextBounds) {
      setFocusBounds(nextBounds);
      setFocusTrigger((t) => t + 1);
    }
  };

  const selectStopAndFocus = (stop: CampaignNodeStop) => {
    setSelectedNodeId(stop.id);
    const nodePins = campaignPins.filter((p) => p.timelineNodeId === stop.id);
    const nodeTerritories = campaignTerritories.filter(
      (t) => t.timelineNodeId === stop.id,
    );
    setActivePinId(nodePins[0]?.id ?? null);
    focusOnTarget(nodePins, nodeTerritories);
  };

  useEffect(() => {
    if (!isTimelinePlaying || campaignStops.length === 0) return;
    const list = getPlayableStops(campaignStops);
    const timer = window.setInterval(() => {
      const currentIdx = selectedNodeId
        ? list.findIndex((s) => s.id === selectedNodeId)
        : -1;
      const currentCampaignIdx = selectedNodeId
        ? campaignStops.findIndex((s) => s.id === selectedNodeId)
        : -1;
      if (
        currentIdx >= list.length - 1 ||
        currentCampaignIdx >= campaignStops.length - 1
      ) {
        setIsTimelinePlaying(false);
        return;
      }
      const nextIdx = currentIdx + 1;
      const nextStop = list[nextIdx];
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
      const nextBounds = computeCombinedBounds(nodePins, nodeTerritories);
      if (nextBounds) {
        setFocusBounds(nextBounds);
        setFocusTrigger((t) => t + 1);
      }
      if (nextIdx >= list.length - 1) {
        setIsTimelinePlaying(false);
      }
    }, TIMELINE_SPEED_MS[playbackSpeed]);
    return () => window.clearInterval(timer);
  }, [
    isTimelinePlaying,
    playbackSpeed,
    campaignStops,
    selectedNodeId,
    campaignPins,
    campaignTerritories,
  ]);

  const handleSelectPin = (pinId: string) => {
    setActivePinId(pinId);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setCompareOpen(false);
    setDrawerOpen(true);
  };

  const handleSelectCampaign = (slug: string) => {
    pendingDeepLinkRef.current = null;
    selectedCampaignSlugRef.current = slug;
    setSelectedCampaignSlug(slug);
    setSelectedNodeId(null);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setCompareOpen(false);
    setCompareNodeAId(null);
    setCompareNodeBId(null);
    setSplitPercent(DEFAULT_SPLIT_PERCENT);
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

  const handleOpenCompare = () => {
    if (compareNodeOptions.length < 2) return;
    const first = compareNodeOptions[0];
    const last = compareNodeOptions[compareNodeOptions.length - 1];
    setCompareNodeAId(first.id);
    setCompareNodeBId(last.id);
    setSplitPercent(DEFAULT_SPLIT_PERCENT);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setIsPlaying(false);
    setIsTimelinePlaying(false);
    setCompareOpen(true);
    setDrawerOpen(true);
    focusOnTarget([], [first.territory, last.territory]);
  };

  const handleSwapCompareNodes = () => {
    setCompareNodeAId(effectiveCompareBId);
    setCompareNodeBId(effectiveCompareAId);
  };

  const handleSelectCampaignNode = (nodeId: string | null) => {
    setSelectedNodeId(nodeId);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setCompareOpen(false);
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
    if (nodePins.length > 0 || nodeId) {
      setDrawerOpen(true);
    }
    focusOnTarget(nodePins, nodeTerritories);
  };

  const handleResetOverview = () => {
    setSelectedNodeId(null);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    setCompareOpen(false);
    setIsPlaying(false);
    setIsTimelinePlaying(false);
    setRevealCount(null);
    setQuery('');
    setActivePinId(campaignPins[0]?.id ?? null);
    focusOnTarget(campaignPins, campaignTerritories);
  };

  const handleTogglePlay = () => {
    if (displayedPins.length <= 1) return;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    setIsTimelinePlaying(false);
    if (revealCount === null || revealCount >= displayedPins.length) {
      setRevealCount(1);
      setActivePinId(displayedPins[0].id);
    }
    setIsPlaying(true);
  };

  const startTimelinePlayback = () => {
    const list = getPlayableStops(campaignStops);
    const currentIdx = selectedNodeId
      ? list.findIndex((s) => s.id === selectedNodeId)
      : -1;
    if (!selectedNodeId || currentIdx >= list.length - 1) {
      const first = list[0];
      if (first) selectStopAndFocus(first);
    }
    if (list.length > 1) {
      setIsTimelinePlaying(true);
    }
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
      handleTogglePlay();
      return;
    }
    if (campaignStops.length === 0) return;
    setDrawerOpen(true);
    setRevealCount(null);
    startTimelinePlayback();
  };

  const handleStepSequence = (delta: -1 | 1) => {
    if (displayedPins.length === 0) return;
    setIsPlaying(false);
    setReadingArticleSlug(null);
    setQuickCheckOpen(false);
    const base = revealCount ?? (activeIndex >= 0 ? activeIndex + 1 : 1);
    const next = Math.min(displayedPins.length, Math.max(1, base + delta));
    setRevealCount(next);
    setActivePinId(displayedPins[next - 1].id);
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

  const nowViewingSubtitle = formatNowViewingSubtitle(
    activeNodeStop,
    displayedPins.length,
  );
  const campaignLoadIndicator = resolveCampaignLoadIndicator(
    activeCampaign?.slug,
    loadingCampaignSlug,
    loadErrorCampaignSlug,
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#EFE6D2]">
      {/* Hàng trên: Bản đồ co giãn + Bảng hồ sơ dock cứng phải (desktop) / bottom-sheet (mobile) */}
      <div className="flex min-h-0 flex-1 w-full overflow-hidden">
        <div ref={mapContainerRef} className="relative min-w-0 flex-1 h-full">
          <AntiqueLeafletCanvas
            key={`campaign-${activeCampaign?.slug ?? 'empty'}`}
            centerLat={viewport.lat}
            centerLng={viewport.lng}
            zoom={viewport.zoom}
            tilePreset={tilePreset}
            pins={leafletPins}
            territories={activeTerritories}
            compareSplit={compareSplit}
            activePinId={activePin?.id ?? null}
            routeStyle={MapRouteStyle.NONE}
            routeEdges={canvasRouteEdges}
            showRoute={showCanvasRoute}
            showStepNumbers={Boolean(selectedNodeId && displayedPins.length > 1 && hasDirectionalLinks)}
            enableClustering={!selectedNodeId && revealCount === null}
            showOffscreenIndicators={Boolean((selectedNodeId || revealCount !== null) && displayedPins.length > 1)}
            focusBounds={focusBounds}
            focusTrigger={focusTrigger}
            focusMaxZoom={13}
            focusPadding={{
              topLeft: [48, 48],
              bottomRight: [48, 48],
            }}
            flyToMinZoom={7}
            scrollWheelZoom={true}
            heightClass="h-full w-full"
            onSelectPin={handleSelectPin}
          />

          {isCompareActive && compareOptionA && compareOptionB && (
            <CompareSplitDivider
              containerRef={mapContainerRef}
              splitPercent={splitPercent}
              labelA={compareOptionA.label}
              dateLabelA={compareOptionA.dateLabel}
              labelB={compareOptionB.label}
              dateLabelB={compareOptionB.dateLabel}
              drawerOpen={drawerOpen}
              onChangeSplitPercent={setSplitPercent}
            />
          )}

          {/* Nút thu phóng toàn cảnh ngay dưới cụm zoom +/- của Leaflet */}
          <button
            type="button"
            onClick={handleResetOverview}
            title="Hiện toàn mốc (toàn cảnh)"
            aria-label="Hiện toàn mốc"
            className="absolute left-[10px] top-[76px] z-[480] flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-sm border-2 border-black/20 bg-white text-[#4F3B2C] shadow-xs transition hover:bg-[#FAF4E6] hover:text-[#7A1C1C]"
          >
            <Maximize2 size={14} aria-hidden="true" />
          </button>

          {/* Thẻ "đang xem" nhỏ — lệch left-14 tránh nút zoom +/- của Leaflet */}
          <div
            className="pointer-events-none absolute left-14 top-3 z-[480]"
            data-tour="map-campaign-picker"
          >
            <MapNowViewingCard
              campaigns={campaigns}
              activeCampaignSlug={activeCampaign?.slug ?? ''}
              subtitle={nowViewingSubtitle}
              onSelectCampaign={handleSelectCampaign}
              onOpenLibrary={() => setCampaignLibraryOpen(true)}
            />
          </div>

          <CampaignLoadingPill
            isLoading={campaignLoadIndicator.isLoading}
            hasError={campaignLoadIndicator.hasError}
            onRetry={() => {
              if (activeCampaign?.slug) {
                void loadCampaignBundle(activeCampaign.slug);
              }
            }}
          />

          {/* Nút biểu tượng Hiển thị & Hướng dẫn ở góc phải trên bản đồ */}
          <div className="absolute right-3 top-3 z-[480] flex items-center gap-2">
            <GuidedTourButton
              tourId={TourId.HISTORICAL_MAP}
              variant={TourButtonVariant.LIGHT_TOOLBAR}
            />
            <div data-tour="map-display-options">
              <MapDisplayOptionsMenu
                open={displayMenuOpen}
                onToggleOpen={() => setDisplayMenuOpen((prev) => !prev)}
                onClose={() => setDisplayMenuOpen(false)}
                tilePreset={tilePreset}
                onSelectTilePreset={setTilePreset}
                showTerritories={showTerritories}
                onToggleTerritories={setShowTerritories}
                canComparePrevious={canComparePreviousStage}
                previousTerritoryName={previousNodeTerritory?.name ?? null}
                comparePreviousTerritory={comparePreviousTerritory}
                onToggleComparePrevious={setComparePreviousTerritory}
                configuredRouteCount={campaignRoutes.length}
                showConfiguredRoutes={showConfiguredRoutes}
                onToggleConfiguredRoutes={setShowConfiguredRoutes}
              />
            </div>
          </div>

          {/* Chú giải động mini góc trái dưới bản đồ */}
          <HistoricalMapDynamicKey
            territories={legendTerritories}
            previousTerritoryName={legendPreviousTerritoryName}
            routes={legendRoutes}
          />

          {/* Nút mở lại bảng thông tin khi thu gọn trên desktop */}
          {!drawerOpen && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Mở bảng thông tin"
              title="Mở bảng thông tin"
              className="absolute right-3 top-14 z-[480] hidden h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#7A1F24]/30 bg-[#7A1F24] text-[#FFF6E3] shadow-md transition hover:bg-[#5C191C] lg:flex"
            >
              <PanelRightOpen size={16} />
            </button>
          )}
        </div>

        <HistoricalMapDetailDrawer
          open={drawerOpen}
          activePin={activePin}
          activeNodeStop={activeNodeStop}
          activeTerritories={currentNodeTerritories}
          previousTerritory={previousNodeTerritory}
          pins={displayedPins}
          copied={copied}
          revealCount={revealCount}
          isPlaying={isPlaying}
          query={query}
          readingArticleSlug={readingArticleSlug}
          quickCheckCount={quickCheckCount}
          quickCheckOpen={quickCheckOpen}
          quickCheckQuestions={quickCheckQuestions}
          compareAvailable={compareAvailable}
          compareOpen={isCompareActive}
          compareNodeAId={effectiveCompareAId}
          compareNodeBId={effectiveCompareBId}
          compareNodeOptions={compareNodeOptions}
          onChangeQuery={setQuery}
          onSelectPin={handleSelectPin}
          onSelectStepIndex={handleSelectStepIndex}
          onTogglePlay={handleTogglePlay}
          onStepSequence={handleStepSequence}
          onRevealAll={handleRevealAll}
          onCopyShareLink={handleCopyShareLink}
          onOpenArticle={(slug) => {
            setQuickCheckOpen(false);
            setCompareOpen(false);
            setReadingArticleSlug(slug);
          }}
          onCloseArticle={() => setReadingArticleSlug(null)}
          onOpenQuickCheck={() => {
            setReadingArticleSlug(null);
            setCompareOpen(false);
            setQuickCheckOpen(true);
          }}
          onCloseQuickCheck={() => setQuickCheckOpen(false)}
          onOpenCompare={handleOpenCompare}
          onCloseCompare={() => setCompareOpen(false)}
          onChangeCompareNodeA={setCompareNodeAId}
          onChangeCompareNodeB={setCompareNodeBId}
          onSwapCompareNodes={handleSwapCompareNodes}
          onClose={() => {
            setReadingArticleSlug(null);
            setQuickCheckOpen(false);
            setCompareOpen(false);
            setDrawerOpen(false);
          }}
        />
      </div>

      {/* Hàng dưới: Dải StoryMap full-width sát đáy */}
      {campaignStops.length > 0 && (
        <div className="shrink-0 z-[500]" data-tour="map-timeline-bar">
          <HistoricalMapCampaignBottomBar
            campaignTitle={activeCampaign?.title ?? ''}
            stops={campaignStops}
            selectedNodeId={selectedNodeId}
            isFiltered={selectedNodeId !== null || revealCount !== null}
            isPlaying={isTimelinePlaying || isPlaying}
            playbackSpeed={playbackSpeed}
            drawerOpen={drawerOpen}
            onSelectNode={handleSelectCampaignNode}
            onResetOverview={handleResetOverview}
            onTogglePlay={handleToggleTimelinePlay}
            onChangeSpeed={setPlaybackSpeed}
          />
        </div>
      )}

      <HistoricalMapCampaignLibraryModal
        open={campaignLibraryOpen}
        items={campaignLibraryItems}
        topics={topics}
        selectedSlug={activeCampaign?.slug ?? ''}
        onSelect={(slug) => {
          handleSelectCampaign(slug);
          setCampaignLibraryOpen(false);
        }}
        onClose={() => setCampaignLibraryOpen(false)}
      />
    </div>
  );
}
