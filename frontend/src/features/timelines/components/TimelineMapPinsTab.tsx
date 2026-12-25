'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Link2,
  MapPin,
  Maximize2,
  Minimize2,
  MousePointer2,
  Plus,
  RotateCcw,
  Route,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  MapPinKind,
  MapRouteLinePattern,
  MapRouteStyle,
  MapTilePreset,
  type MapPinItem,
  type MapRouteEdge,
} from '@/features/lessons/types/block-builder.types';
import {
  MAP_TILE_CONFIGS,
  ROUTE_COLOR_PRESETS,
  formatCoordinatesLabel,
  searchPlaceNominatim,
  type NominatimSearchResult,
} from '@/features/lessons/utils/antique-map.strategy';
import {
  TIMELINE_MAP_PIN_PRECISION,
  TimelineApiService,
  TimelineMapPinKind,
  type TimelineMapPinItem,
  type TimelineMapPinMetadata,
  type TimelineMapRouteItem,
  type TimelineMapTerritoryItem,
} from '@/services/entities/topic.service';
import type { TerritoryOverlayItem } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import type { ContentStatusValue } from '@/services/entities/article.service';
import { ContentStatus, KeyboardKey } from '@/constants/enums';
import { appToast } from '@/components/common/AppToastHost';
import { extractErrorMessage } from '@/services/api';
import { TimelineTerritoryFloatingCard } from './TimelineTerritoriesPanel';
import {
  MAX_LINKED_ARTICLES,
  PIN_KIND_EMOJI,
  PIN_PRECISION_LABELS,
  TimelinePinFormCard,
  type PinFormState,
  type PinLinkedArticle,
  type TimelineNodeOption,
} from './TimelinePinFormCard';
import {
  TimelineRouteFormCard,
  getRouteStyleOption,
  type RouteFormState,
} from './TimelineRouteFormCard';
import {
  BoundaryCatalogScope,
  extractProvinceFeatures,
  extractWorldCountryFeatures,
  type ProvinceFeatureItem,
  type VietnamGeoRegionId,
} from '@/features/historical-map/utils/province-picker.util';
import {
  buildPolygonGeoJsonFromPoints,
  computeGeoJsonBounds,
  type GeoJsonBounds,
  type GeoJsonObjectLike,
} from '@/features/historical-map/utils/territory-geojson.util';
import { resolveBoundaryIdsToGeoJson } from '@/features/historical-map/utils/static-boundary-cache.util';
import { computePointsBounds } from '@/features/historical-map/utils/historical-map.strategy';

export interface TimelineNodeReference {
  readonly key: string;
  readonly id?: string;
  readonly title: string;
  readonly dateText: string | null;
  readonly year: number | null;
  readonly month?: number | null;
  readonly day?: number | null;
  readonly endYear: number | null;
  readonly description: string | null;
  readonly firstArticle: { readonly id: string; readonly title: string } | null;
}

const AntiqueLeafletCanvas = dynamic(
  () => import('@/features/lessons/components/islands/AntiqueLeafletCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[600px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
        Đang mở bản đồ…
      </div>
    ),
  },
);

enum MapEditorTool {
  VIEW = 'VIEW',
  PIN = 'PIN',
  TERRITORY = 'TERRITORY',
  ROUTE = 'ROUTE',
}

enum PinQualityFilter {
  ALL = 'ALL',
  MISSING_SOURCE = 'MISSING_SOURCE',
  MISSING_DATE = 'MISSING_DATE',
  UNLINKED = 'UNLINKED',
}

enum ToolbarMenu {
  NONE = 'NONE',
  ADD = 'ADD',
  DISPLAY = 'DISPLAY',
}

const DEFAULT_CENTER_LAT = 16.05;
const DEFAULT_CENTER_LNG = 106.8;
const DEFAULT_ZOOM = 6;
const DRAFT_PREVIEW_ID = '__draft_pin__';
const DRAFT_TERRITORY_PREVIEW_ID = '__draft_territory__';
const DRAFT_TERRITORY_STROKE = '#7A1F24';
const DRAFT_TERRITORY_FILL = '#E89B73';
const DRAFT_TERRITORY_OPACITY = 0.35;
const RETRY_ERROR_MSG = 'Vui lòng thử lại.';
const TOOL_BTN_BASE =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition';
const TOOL_BTN_ACTIVE = 'bg-[#7A1F24] text-white shadow-xs';
const TOOL_BTN_IDLE = 'text-slate-700 hover:bg-slate-100';
const LAYER_ITEM_ACTIVE = 'border-[#7A1F24]/50 bg-[#FBECEB]/60';
const LAYER_ITEM_IDLE = 'border-slate-200/80 bg-slate-50/70';
const FLOATING_CARD_WRAP_CLASS =
  'min-w-0 max-w-full lg:absolute lg:right-3 lg:top-3 lg:z-[500] lg:w-[380px] lg:max-w-[calc(100%-24px)]';

function resolvePinDisplayTime(
  pin: Pick<TimelineMapPinItem, 'metadata'>,
): string | null {
  return pin.metadata?.timeLabel?.trim() || null;
}

function normalizePinArticles(
  articles: readonly PinLinkedArticle[],
): PinLinkedArticle[] {
  const seen = new Set<string>();
  const result: PinLinkedArticle[] = [];
  for (const art of articles) {
    const id = art.id.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push({ id, title: art.title });
    if (result.length >= MAX_LINKED_ARTICLES) break;
  }
  return result;
}

function resolveInitialPinArticles(pin: TimelineMapPinItem): PinLinkedArticle[] {
  if (pin.articles && pin.articles.length > 0) {
    return normalizePinArticles(
      pin.articles.map((art) => ({ id: art.id, title: art.title })),
    );
  }
  if (pin.article) {
    return [{ id: pin.article.id, title: pin.article.title }];
  }
  return [];
}

function buildNodeOptionLabel(node: TimelineNodeReference): string {
  const dateLabel = formatNodeDate(node);
  return `${dateLabel ? `[${dateLabel}] ` : ''}${node.title}`;
}

function createEmptyForm(timelineStatus?: ContentStatusValue): PinFormState {
  return {
    title: '',
    summary: '',
    latitude: '21.0285',
    longitude: '105.8542',
    pinKind: TimelineMapPinKind.LANDMARK,
    roleLabel: '',
    timeLabel: '',
    timelineNodeId: null,
    articles: [],
    isPublished: timelineStatus !== ContentStatus.DRAFT,
    coordsConfirmed: false,
    sourceText: '',
    sourceUrl: '',
    precision: TIMELINE_MAP_PIN_PRECISION.EXACT,
    historicalName: '',
    modernName: '',
  };
}

function createPinFormForNode(
  node: TimelineNodeReference | null,
  timelineStatus?: ContentStatusValue,
): PinFormState {
  const base = createEmptyForm(timelineStatus);
  if (!node) return base;
  return {
    ...base,
    timelineNodeId: node.id ?? null,
    timeLabel: formatNodeDate(node),
    articles: node.firstArticle
      ? [{ id: node.firstArticle.id, title: node.firstArticle.title }]
      : [],
    summary: node.description ?? '',
  };
}

function filterPinsByQuality(
  sourcePins: readonly TimelineMapPinItem[],
  filter: PinQualityFilter,
): TimelineMapPinItem[] {
  if (filter === PinQualityFilter.MISSING_SOURCE) {
    return sourcePins.filter((p) => !p.metadata?.sourceText?.trim());
  }
  if (filter === PinQualityFilter.MISSING_DATE) {
    return sourcePins.filter((p) => !resolvePinDisplayTime(p));
  }
  if (filter === PinQualityFilter.UNLINKED) {
    return sourcePins.filter((p) => !resolvePinNodeId(p));
  }
  return [...sourcePins];
}

const SAFE_EXTERNAL_PROTOCOLS = new Set(['https:', 'http:']);

function buildPinMetadata(form: PinFormState): TimelineMapPinMetadata {
  const articleIds = normalizePinArticles(form.articles).map((art) => art.id);
  return {
    sourceText: form.sourceText.trim() || null,
    sourceUrl: form.sourceUrl.trim() || null,
    precision: form.precision,
    historicalName: form.historicalName.trim() || null,
    modernName: form.modernName.trim() || null,
    roleLabel: form.roleLabel.trim() || null,
    timeLabel: form.timeLabel.trim() || null,
    articleIds,
  };
}

function getSafeExternalUrl(rawUrl: string | null | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return SAFE_EXTERNAL_PROTOCOLS.has(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

interface PinQualityStats {
  readonly missingSource: number;
  readonly missingDate: number;
  readonly missingNode: number;
}

function computePinQualityStats(pins: readonly TimelineMapPinItem[]): PinQualityStats {
  let missingSource = 0;
  let missingDate = 0;
  let missingNode = 0;
  for (const pin of pins) {
    if (!pin.metadata?.sourceText?.trim()) missingSource += 1;
    if (!resolvePinDisplayTime(pin)) missingDate += 1;
    if (!resolvePinNodeId(pin)) missingNode += 1;
  }
  return { missingSource, missingDate, missingNode };
}

function toCanvasPinKind(kind: TimelineMapPinKind): MapPinKind {
  if (kind === TimelineMapPinKind.CAPITAL) return MapPinKind.CAPITAL;
  if (kind === TimelineMapPinKind.BATTLE) return MapPinKind.BATTLE;
  if (kind === TimelineMapPinKind.HERITAGE) return MapPinKind.HERITAGE;
  if (kind === TimelineMapPinKind.PROVINCE) return MapPinKind.PROVINCE;
  return MapPinKind.LANDMARK;
}

function resolvePinNodeId(pin: TimelineMapPinItem): string | null {
  return pin.timelineNodeId ?? pin.timelineNode?.id ?? null;
}

function resolvePinNodeBadge(
  pin: TimelineMapPinItem,
  timelineNodes: readonly TimelineNodeReference[],
): { label: string; title: string } | null {
  const nodeId = resolvePinNodeId(pin);
  if (!nodeId) return null;
  const idx = timelineNodes.findIndex((n) => n.id === nodeId);
  if (idx >= 0) {
    return { label: `Mốc ${idx + 1}`, title: timelineNodes[idx].title };
  }
  const fallbackTitle = pin.timelineNode?.title?.trim();
  return {
    label: fallbackTitle ? fallbackTitle.slice(0, 20) : 'Đã gắn mốc',
    title: fallbackTitle || 'Đã gắn mốc',
  };
}

function resolveAttachTargetNode(
  selectedNode: TimelineNodeReference | null,
  timelineNodes: readonly TimelineNodeReference[],
): TimelineNodeReference | null {
  if (selectedNode?.id) return selectedNode;
  return timelineNodes.find((n) => Boolean(n.id)) ?? null;
}

function pinToForm(pin: TimelineMapPinItem): PinFormState {
  const meta = pin.metadata;
  return {
    title: pin.title,
    summary: pin.summary ?? '',
    latitude: String(pin.latitude),
    longitude: String(pin.longitude),
    pinKind: pin.pinKind,
    roleLabel: meta?.roleLabel ?? '',
    timeLabel: meta?.timeLabel ?? '',
    timelineNodeId: resolvePinNodeId(pin),
    articles: resolveInitialPinArticles(pin),
    isPublished: pin.isPublished,
    coordsConfirmed: true,
    sourceText: meta?.sourceText ?? '',
    sourceUrl: meta?.sourceUrl ?? '',
    precision:
      meta?.precision === TIMELINE_MAP_PIN_PRECISION.APPROXIMATE
        ? TIMELINE_MAP_PIN_PRECISION.APPROXIMATE
        : TIMELINE_MAP_PIN_PRECISION.EXACT,
    historicalName: meta?.historicalName ?? '',
    modernName: meta?.modernName ?? '',
  };
}

function routeToForm(route: TimelineMapRouteItem): RouteFormState {
  const defaultPattern =
    route.style === MapRouteStyle.TRADE
      ? MapRouteLinePattern.BIDIRECTIONAL
      : route.style === MapRouteStyle.ADVANCE
        ? MapRouteLinePattern.SOLID
        : MapRouteLinePattern.DASHED;
  return {
    id: route.id,
    fromPinId: route.fromPinId,
    toPinId: route.toPinId,
    style: route.style,
    color: route.color?.trim() || ROUTE_COLOR_PRESETS[0].value,
    linePattern: route.linePattern ?? defaultPattern,
    animated: Boolean(route.animated),
    label: route.label ?? '',
    curved: route.curved ?? true,
    timelineNodeId: route.timelineNodeId ?? null,
  };
}

function resolveCanvasActivePinId(params: {
  editingPinId: string | null;
  coordsConfirmed: boolean;
  hasValidDraftCoords: boolean;
  tool: MapEditorTool;
}): string | null {
  if (params.editingPinId) return params.editingPinId;
  if (params.coordsConfirmed && params.hasValidDraftCoords && params.tool === MapEditorTool.PIN) {
    return DRAFT_PREVIEW_ID;
  }
  return null;
}

function toCanvasRouteEdges(
  routes: readonly TimelineMapRouteItem[],
  showRoute: boolean,
): readonly MapRouteEdge[] {
  if (!showRoute) return [];
  return routes.map((r) => ({
    id: r.id,
    fromPinId: r.fromPinId,
    toPinId: r.toPinId,
    style: r.style,
    color: r.color ?? null,
    linePattern: r.linePattern ?? null,
    animated: Boolean(r.animated),
    label: r.label ?? null,
    curved: r.curved ?? true,
  }));
}

function formatNodeDate(node: TimelineNodeReference): string {
  if (node.dateText?.trim()) return node.dateText.trim();
  if (typeof node.year !== 'number') return '';
  const yearLabel = node.year < 0 ? `${Math.abs(node.year)} TCN` : String(node.year);
  if (typeof node.month === 'number') {
    return typeof node.day === 'number'
      ? `${node.day}/${node.month}/${yearLabel}`
      : `${node.month}/${yearLabel}`;
  }
  return yearLabel;
}

function findMatchingPins(
  node: TimelineNodeReference,
  pins: readonly TimelineMapPinItem[],
): TimelineMapPinItem[] {
  const targetTitle = node.title.trim().toLowerCase();
  return pins.filter((pin) => {
    const pinNodeId = resolvePinNodeId(pin);
    if (pinNodeId) {
      return Boolean(node.id && pinNodeId === node.id);
    }
    if (node.firstArticle?.id && pin.articleId === node.firstArticle.id) {
      return true;
    }
    const pinTitle = pin.title.trim().toLowerCase();
    return (
      targetTitle.length >= 3 &&
      (pinTitle.includes(targetTitle) || targetTitle.includes(pinTitle))
    );
  });
}

function computeAverageCenter(pins: readonly TimelineMapPinItem[]) {
  if (pins.length === 0) {
    return { lat: DEFAULT_CENTER_LAT, lng: DEFAULT_CENTER_LNG, zoom: DEFAULT_ZOOM };
  }
  const lat = pins.reduce((s, p) => s + p.latitude, 0) / pins.length;
  const lng = pins.reduce((s, p) => s + p.longitude, 0) / pins.length;
  return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)), zoom: pins.length === 1 ? 9 : 6 };
}

function resolveVisibleBoundaries(params: {
  focusSelectedOnly: boolean;
  selectedProvinceIds: ReadonlySet<string>;
  boundaryScope: BoundaryCatalogScope;
  provinces: readonly ProvinceFeatureItem[];
  worldCountries: readonly ProvinceFeatureItem[];
}): readonly ProvinceFeatureItem[] {
  if (params.focusSelectedOnly && params.selectedProvinceIds.size > 0) {
    return [...params.provinces, ...params.worldCountries].filter((p) =>
      params.selectedProvinceIds.has(p.id),
    );
  }
  return params.boundaryScope === BoundaryCatalogScope.WORLD
    ? params.worldCountries
    : params.provinces;
}

const TERRITORY_HYDRATION_SEP = '::';

function resolveTerritoryBoundaryScope(
  rawScope: TimelineMapTerritoryItem['boundaryScope'],
): BoundaryCatalogScope | null {
  if (rawScope === BoundaryCatalogScope.VIETNAM) return BoundaryCatalogScope.VIETNAM;
  if (rawScope === BoundaryCatalogScope.WORLD) return BoundaryCatalogScope.WORLD;
  return null;
}

function getTerritoryHydrationKey(territory: TimelineMapTerritoryItem): string | null {
  if (territory.geoJson) return null;
  const scope = resolveTerritoryBoundaryScope(territory.boundaryScope);
  if (!scope || !territory.boundaryIds?.length) return null;
  return `${territory.id}${TERRITORY_HYDRATION_SEP}${scope}${TERRITORY_HYDRATION_SEP}${territory.boundaryIds.join(',')}`;
}

function resolveCanvasEditable(params: {
  lockedForEditor: boolean;
  tool: MapEditorTool;
  territoryDrawMode: boolean;
  freehandPanMode: boolean;
}): boolean {
  if (params.lockedForEditor) return false;
  if (params.tool === MapEditorTool.PIN) return true;
  return params.tool === MapEditorTool.TERRITORY && params.territoryDrawMode && !params.freehandPanMode;
}

function buildCanvasPins(params: {
  pins: readonly TimelineMapPinItem[];
  editingPinId: string | null;
  tool: MapEditorTool;
  hasValidDraftCoords: boolean;
  parsedLat: number;
  parsedLng: number;
  form: PinFormState;
}): MapPinItem[] {
  const items: MapPinItem[] = params.pins.map((p) => ({
    id: p.id,
    label: p.title,
    yearText: resolvePinDisplayTime(p) ?? undefined,
    kind: toCanvasPinKind(p.pinKind),
    lat: p.id === params.editingPinId && params.hasValidDraftCoords ? params.parsedLat : p.latitude,
    lng: p.id === params.editingPinId && params.hasValidDraftCoords ? params.parsedLng : p.longitude,
    description: p.summary ?? undefined,
  }));
  if (
    !params.editingPinId &&
    params.tool === MapEditorTool.PIN &&
    params.form.coordsConfirmed &&
    params.hasValidDraftCoords
  ) {
    items.push({
      id: DRAFT_PREVIEW_ID,
      label: params.form.title.trim() || 'Điểm mới',
      yearText: params.form.timeLabel.trim() || undefined,
      kind: toCanvasPinKind(params.form.pinKind),
      lat: params.parsedLat,
      lng: params.parsedLng,
    });
  }
  return items;
}

function TimelineNodesSidebarBlock({
  timelineNodes,
  pins,
  selectedNodeKey,
  onToggleSelectNode,
}: {
  timelineNodes: readonly TimelineNodeReference[];
  pins: readonly TimelineMapPinItem[];
  selectedNodeKey: string | null;
  onToggleSelectNode: (node: TimelineNodeReference) => void;
}) {
  const [nodeFilter, setNodeFilter] = useState('');

  const rows = useMemo(
    () =>
      timelineNodes.map((node, idx) => {
        const matchedPins = findMatchingPins(node, pins);
        return {
          node,
          idx,
          dateLabel: formatNodeDate(node),
          matchedPins,
        };
      }),
    [timelineNodes, pins],
  );

  const coveredCount = rows.filter((r) => r.matchedPins.length > 0).length;
  const filteredRows = useMemo(() => {
    const q = nodeFilter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => `${r.node.title} ${r.dateLabel}`.toLowerCase().includes(q));
  }, [rows, nodeFilter]);

  return (
    <div className="rounded-xl border border-[#B8893F]/45 bg-[#FFFBF2] p-3">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="m-0 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-[#5C191C]">
            <Clock size={14} className="text-[#7A1F24]" />
            Mốc thời gian
          </h4>
          {timelineNodes.length > 0 && (
            <p className="m-0 mt-0.5 text-[11px] font-medium text-[#6F5744]">
              {coveredCount}/{timelineNodes.length} mốc đã có địa điểm
            </p>
          )}
        </div>
        {selectedNodeKey && (
          <button
            type="button"
            onClick={() => {
              const found = timelineNodes.find((n) => n.key === selectedNodeKey);
              if (found) onToggleSelectNode(found);
            }}
            className="cursor-pointer text-xs font-bold text-[#7A1F24] hover:underline"
          >
            Xem tất cả mốc
          </button>
        )}
      </div>

      {timelineNodes.length === 0 ? (
        <p className="m-0 py-2 text-xs text-amber-900">
          Chưa có mốc nào. Hãy hoàn thiện tab <strong>Thông tin &amp; Mốc thời gian</strong> trước.
        </p>
      ) : (
        <>
          {timelineNodes.length > 8 && (
            <input
              type="text"
              value={nodeFilter}
              onChange={(e) => setNodeFilter(e.target.value)}
              placeholder="Lọc nhanh mốc..."
              className="mb-2 w-full rounded-lg border border-[#B8893F]/40 bg-white px-2.5 py-1.5 text-xs focus:border-[#7A1F24] focus:outline-none"
            />
          )}
          <ul className="m-0 list-none space-y-1.5 p-0">
            {filteredRows.map(({ node, idx, dateLabel, matchedPins }) => {
              const count = matchedPins.length;
              const isSelected = node.key === selectedNodeKey;
              return (
                <li
                  key={node.key}
                  className={`rounded-lg border px-2.5 py-2 text-xs transition ${
                    isSelected
                      ? 'border-[#7A1F24] bg-[#FBECEB]/80 text-[#5C191C]'
                      : count > 0
                        ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                        : 'border-[#B8893F]/30 bg-white text-slate-800 hover:border-[#B8893F]/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleSelectNode(node)}
                    className="w-full cursor-pointer text-left"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {idx + 1}. {node.title}
                      </span>
                      {count > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          <Check size={10} /> {count}
                        </span>
                      )}
                    </div>
                    {dateLabel && (
                      <span className="mt-0.5 block text-[11px] opacity-75">{dateLabel}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function PinQualityBadges({ pin }: { pin: TimelineMapPinItem }) {
  const missingSource = !pin.metadata?.sourceText?.trim();
  const missingDate = !resolvePinDisplayTime(pin);
  if (!missingSource && !missingDate) return null;

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {missingSource && (
        <span
          title="Chưa có nguồn sử liệu"
          className="inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
          Thiếu nguồn
        </span>
      )}
      {missingDate && (
        <span
          title="Chưa có niên đại"
          className="inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
          Thiếu ngày
        </span>
      )}
    </span>
  );
}

function QualityHealthSummaryBar({
  pins,
  activeFilter,
  onToggleFilter,
}: {
  pins: readonly TimelineMapPinItem[];
  activeFilter: PinQualityFilter;
  onToggleFilter: (next: PinQualityFilter) => void;
}) {
  const stats = useMemo(() => computePinQualityStats(pins), [pins]);
  if (pins.length === 0) return null;

  const chips = [
    { key: PinQualityFilter.MISSING_SOURCE, label: 'Thiếu nguồn', count: stats.missingSource },
    { key: PinQualityFilter.MISSING_DATE, label: 'Thiếu ngày', count: stats.missingDate },
    { key: PinQualityFilter.UNLINKED, label: 'Chưa gắn mốc', count: stats.missingNode },
  ].filter((item) => item.count > 0);

  if (chips.length === 0) {
    return (
      <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs font-semibold text-emerald-900">
        <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
        <span>Đầy đủ nguồn, niên đại và mốc</span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-xs text-amber-950">
      <div className="mb-1.5 flex items-center gap-1.5 font-bold">
        <AlertTriangle size={14} className="shrink-0 text-amber-600" />
        <span>Chất lượng địa điểm</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((chip) => {
          const isActive = activeFilter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() =>
                onToggleFilter(isActive ? PinQualityFilter.ALL : chip.key)
              }
              className={`cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                isActive
                  ? 'border-amber-700 bg-amber-700 text-white'
                  : 'border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
              }`}
            >
              {chip.label} ({chip.count})
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface PreviewPinData {
  readonly id: string;
  readonly title: string;
  readonly pinKind: TimelineMapPinKind;
  readonly dateLabel: string | null;
  readonly summary: string | null;
  readonly isPublished: boolean;
  readonly metadata: TimelineMapPinMetadata;
  readonly latitude: number;
  readonly longitude: number;
}

function formatPinPreviewDate(
  pin: Pick<TimelineMapPinItem, 'metadata'>,
): string | null {
  return resolvePinDisplayTime(pin);
}

function toPreviewPinData(pin: TimelineMapPinItem): PreviewPinData {
  return {
    id: pin.id,
    title: pin.title,
    pinKind: pin.pinKind,
    dateLabel: formatPinPreviewDate(pin),
    summary: pin.summary?.trim() || null,
    isPublished: pin.isPublished,
    metadata: pin.metadata ?? {},
    latitude: pin.latitude,
    longitude: pin.longitude,
  };
}

function PinPreviewHistoricalNames({
  historicalName,
  modernName,
}: {
  historicalName?: string | null;
  modernName?: string | null;
}) {
  const hist = historicalName?.trim();
  const mod = modernName?.trim();
  if (!hist && !mod) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[#B8893F]/35 bg-[#FFFBF2] px-3 py-2 text-xs text-[#5C191C]">
      {hist && <span className="font-bold">{hist}</span>}
      {hist && mod && <ArrowRight size={13} className="shrink-0 text-[#B8893F]" />}
      {mod && <span className="font-medium text-slate-700">{hist ? `nay là ${mod}` : mod}</span>}
    </div>
  );
}

function PinPreviewSourceBlock({
  sourceText,
  sourceUrl,
}: {
  sourceText?: string | null;
  sourceUrl?: string | null;
}) {
  const citation = sourceText?.trim();
  const safeUrl = getSafeExternalUrl(sourceUrl);
  if (!citation && !safeUrl) {
    return (
      <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
        Chưa có trích dẫn nguồn sử liệu cho địa điểm này.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
      <div className="mb-0.5 flex items-center gap-1 font-bold text-slate-600">
        <BookOpen size={12} className="text-[#7A1F24]" />
        <span>Nguồn sử liệu</span>
      </div>
      {citation && <p className="m-0 leading-relaxed text-slate-800">{citation}</p>}
      {safeUrl && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex items-center gap-1 font-semibold text-[#7A1F24] hover:underline"
        >
          Xem nguồn tham khảo <ExternalLink size={11} />
        </a>
      )}
    </div>
  );
}

function PinPreviewCard({
  pin,
  timelineStatus,
}: {
  pin: PreviewPinData;
  timelineStatus?: ContentStatusValue;
}) {
  const precision =
    pin.metadata.precision === TIMELINE_MAP_PIN_PRECISION.APPROXIMATE
      ? TIMELINE_MAP_PIN_PRECISION.APPROXIMATE
      : TIMELINE_MAP_PIN_PRECISION.EXACT;
  const isDraftContext = timelineStatus === ContentStatus.DRAFT || !pin.isPublished;
  const roleLabel = pin.metadata.roleLabel?.trim() || null;

  return (
    <article className="space-y-3 rounded-xl border border-[#B8893F]/40 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8893F]/40 bg-[#FFFBF2] text-xl"
          >
            {PIN_KIND_EMOJI[pin.pinKind]}
          </span>
          <div>
            <h4 className="m-0 text-base font-bold leading-snug text-slate-900">{pin.title}</h4>
            {(roleLabel || pin.dateLabel) && (
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                {roleLabel && (
                  <span className="font-medium text-[#7A1F24]">{roleLabel}</span>
                )}
                {roleLabel && pin.dateLabel && <span aria-hidden="true">·</span>}
                {pin.dateLabel && (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                    <Clock size={11} />
                    {pin.dateLabel}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
              precision === TIMELINE_MAP_PIN_PRECISION.APPROXIMATE
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {PIN_PRECISION_LABELS[precision]}
          </span>
          {isDraftContext && (
            <span className="inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
              Bản nháp
            </span>
          )}
        </div>
      </div>

      <PinPreviewHistoricalNames
        historicalName={pin.metadata.historicalName}
        modernName={pin.metadata.modernName}
      />

      {pin.summary ? (
        <p className="m-0 text-sm leading-relaxed text-slate-700">{pin.summary}</p>
      ) : (
        <p className="m-0 text-xs italic text-slate-400">Chưa có mô tả ngắn cho địa điểm này.</p>
      )}

      <PinPreviewSourceBlock
        sourceText={pin.metadata.sourceText}
        sourceUrl={pin.metadata.sourceUrl}
      />

      <div className="flex items-center justify-between border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-500">
        <span>Tọa độ hiển thị</span>
        <span>{formatCoordinatesLabel(pin.latitude, pin.longitude)}</span>
      </div>
    </article>
  );
}

function PinPreviewModal({
  open,
  pins,
  initialPinId,
  timelineStatus,
  onClose,
}: {
  open: boolean;
  pins: readonly PreviewPinData[];
  initialPinId: string | null;
  timelineStatus?: ContentStatusValue;
  onClose: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const foundIdx = initialPinId ? pins.findIndex((p) => p.id === initialPinId) : 0;
    const nextIdx = foundIdx >= 0 ? foundIdx : 0;
    void Promise.resolve().then(() => setActiveIndex(nextIdx));
  }, [open, initialPinId, pins]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const safeIndex = pins.length > 0 ? Math.min(activeIndex, pins.length - 1) : 0;
  const activePin = pins[safeIndex] ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước thẻ địa điểm học tập"
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg space-y-3 rounded-2xl border border-[#B8893F]/45 bg-[#FAF6EE] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="m-0 flex items-center gap-1.5 text-sm font-bold text-[#5C191C]">
              <Eye size={15} className="text-[#7A1F24]" />
              Xem trước hiển thị người học
            </h3>
            <p className="m-0 text-[11px] text-slate-600">
              Hiển thị trực tiếp cả khi dòng thời gian đang ở trạng thái Nháp
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem trước"
            className="cursor-pointer rounded-full p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
          >
            <X size={16} />
          </button>
        </div>

        {activePin ? (
          <>
            <PinPreviewCard pin={activePin} timelineStatus={timelineStatus} />
            {pins.length > 1 && (
              <div className="flex items-center justify-between gap-2 pt-0.5 text-xs text-slate-600">
                <button
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className="secondary-button !h-7 !px-2.5 !text-xs inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <ChevronLeft size={13} /> Trước
                </button>
                <span className="font-semibold">
                  Địa điểm {safeIndex + 1} / {pins.length}
                </span>
                <button
                  type="button"
                  disabled={safeIndex >= pins.length - 1}
                  onClick={() => setActiveIndex((i) => Math.min(pins.length - 1, i + 1))}
                  className="secondary-button !h-7 !px-2.5 !text-xs inline-flex items-center gap-1 disabled:opacity-40"
                >
                  Tiếp <ChevronRight size={13} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
            Chưa có địa điểm nào để xem trước. Hãy chấm ít nhất 1 ghim trên bản đồ.
          </div>
        )}
      </div>
    </div>
  );
}

function PinLayerRow({
  pin,
  globalIdx,
  totalPins,
  timelineNodes,
  editingPinId,
  lockedForEditor,
  saving,
  hideNodeBadge,
  attachTargetNode,
  onSelectPin,
  onAttachPinToNode,
  onMovePin,
  onDeletePin,
}: {
  pin: TimelineMapPinItem;
  globalIdx: number;
  totalPins: number;
  timelineNodes: readonly TimelineNodeReference[];
  editingPinId: string | null;
  lockedForEditor: boolean;
  saving: boolean;
  hideNodeBadge: boolean;
  attachTargetNode: TimelineNodeReference | null;
  onSelectPin: (pin: TimelineMapPinItem) => void;
  onAttachPinToNode: (pin: TimelineMapPinItem, targetNodeId: string) => Promise<void>;
  onMovePin: (index: number, delta: -1 | 1) => Promise<void>;
  onDeletePin: (pin: TimelineMapPinItem) => Promise<void>;
}) {
  const nodeBadge = resolvePinNodeBadge(pin, timelineNodes);
  const targetNodeId = attachTargetNode?.id ?? null;
  const canQuickAttach = !nodeBadge && !lockedForEditor && Boolean(targetNodeId);
  const isSelected = pin.id === editingPinId;
  const showNodeBadge = Boolean(nodeBadge) && !hideNodeBadge;
  const displayTime = resolvePinDisplayTime(pin);
  const hasQualityIssue = !pin.metadata?.sourceText?.trim() || !displayTime;
  const showFooterRow = showNodeBadge || !nodeBadge || hasQualityIssue || canQuickAttach;

  return (
    <li
      className={`group rounded-lg border px-2.5 py-2 text-xs transition ${
        isSelected ? LAYER_ITEM_ACTIVE : LAYER_ITEM_IDLE
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => onSelectPin(pin)}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          <div className="flex items-center gap-1 font-semibold text-slate-800">
            <span className="truncate">
              {globalIdx + 1}. {pin.title}
            </span>
            {pin.isPublished ? (
              <Eye size={11} className="shrink-0 text-emerald-600" />
            ) : (
              <EyeOff size={11} className="shrink-0 text-slate-400" />
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            <span aria-hidden="true" className="mr-1">
              {PIN_KIND_EMOJI[pin.pinKind]}
            </span>
            {displayTime ?? ''}
          </div>
        </button>
        {!lockedForEditor && (
          <div
            className={`flex shrink-0 items-center transition-opacity ${
              isSelected
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
            }`}
          >
            <button
              type="button"
              disabled={globalIdx <= 0 || saving}
              onClick={() => void onMovePin(globalIdx, -1)}
              className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
            >
              <ArrowUp size={13} />
            </button>
            <button
              type="button"
              disabled={globalIdx < 0 || globalIdx >= totalPins - 1 || saving}
              onClick={() => void onMovePin(globalIdx, 1)}
              className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
            >
              <ArrowDown size={13} />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onDeletePin(pin)}
              className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>

      {showFooterRow && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
          <div className="flex flex-wrap items-center gap-1">
            {showNodeBadge && nodeBadge && (
              <span
                title={nodeBadge.title}
                className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800"
              >
                <Link2 size={9} className="shrink-0" />
                <span className="truncate">{nodeBadge.label}</span>
              </span>
            )}
            {!nodeBadge && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                Chưa gắn mốc
              </span>
            )}
            <PinQualityBadges pin={pin} />
          </div>
          {canQuickAttach && targetNodeId && (
            <button
              type="button"
              disabled={saving}
              title={`Gắn vào mốc: ${attachTargetNode?.title ?? ''}`}
              onClick={() => void onAttachPinToNode(pin, targetNodeId)}
              className="cursor-pointer rounded-full border border-[#7A1F24]/35 bg-white px-2 py-0.5 text-[10px] font-bold text-[#7A1F24] transition hover:bg-[#7A1F24] hover:text-white disabled:opacity-40"
            >
              + Gắn vào mốc
            </button>
          )}
        </div>
      )}
    </li>
  );
}

function UnlinkedPinsBulkBar({
  unlinkedCount,
  attachTargetNode,
  saving,
  onBulkAttachUnlinked,
}: {
  unlinkedCount: number;
  attachTargetNode: TimelineNodeReference;
  saving: boolean;
  onBulkAttachUnlinked: (targetNodeId: string) => Promise<void>;
}) {
  const targetNodeId = attachTargetNode.id;
  if (!targetNodeId || unlinkedCount === 0) return null;

  return (
    <div className="rounded-xl border border-amber-300/80 bg-amber-50 px-2.5 py-2 text-xs text-amber-950">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">Có {unlinkedCount} ghim chưa gắn mốc</span>
        <button
          type="button"
          disabled={saving}
          title={`Gắn tất cả vào mốc: ${attachTargetNode.title}`}
          onClick={() => void onBulkAttachUnlinked(targetNodeId)}
          className="shrink-0 cursor-pointer rounded-full bg-amber-700 px-2.5 py-1 text-[10.5px] font-bold text-white transition hover:bg-amber-800 disabled:opacity-50"
        >
          Gắn tất cả vào mốc này
        </button>
      </div>
    </div>
  );
}

function RouteModeBanner({
  pendingFromPin,
  onClearPending,
  onExitRouteMode,
}: {
  pendingFromPin: TimelineMapPinItem | null;
  onClearPending: () => void;
  onExitRouteMode: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#7A1F24]/35 bg-[#FFFBF2] px-3 py-2 text-xs text-[#5C191C] shadow-2xs">
      <div className="flex items-center gap-2 font-semibold">
        <Route size={14} className="shrink-0 text-[#7A1F24]" />
        {pendingFromPin ? (
          <span>
            Đã chọn điểm đầu: <strong>{pendingFromPin.title}</strong> — bấm vào ghim đích để nối mũi
            tên
          </span>
        ) : (
          <span>Chế độ nối mũi tên: Bấm vào ghim điểm đầu (A) trên bản đồ để bắt đầu.</span>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        {pendingFromPin && (
          <button
            type="button"
            onClick={onClearPending}
            className="cursor-pointer rounded-full border border-[#7A1F24]/30 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#7A1F24] hover:bg-[#FBECEB]"
          >
            Chọn lại
          </button>
        )}
        <button
          type="button"
          onClick={onExitRouteMode}
          className="cursor-pointer rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          Thoát
        </button>
      </div>
    </div>
  );
}

function RouteLayerSection({
  routes,
  pins,
  activeRouteEdgeId,
  lockedForEditor,
  saving,
  onSelectRoute,
  onDeleteRoute,
}: {
  routes: readonly TimelineMapRouteItem[];
  pins: readonly TimelineMapPinItem[];
  activeRouteEdgeId: string | null;
  lockedForEditor: boolean;
  saving: boolean;
  onSelectRoute: (route: TimelineMapRouteItem) => void;
  onDeleteRoute: (route: TimelineMapRouteItem) => Promise<void>;
}) {
  const pinTitleById = useMemo(() => new Map(pins.map((p) => [p.id, p.title])), [pins]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <h4 className="m-0 mb-2 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-600">
        <Route size={14} className="text-[#7A1F24]" /> Mũi tên kể chuyện ({routes.length})
      </h4>
      {routes.length === 0 ? (
        <p className="m-0 py-1 text-xs text-slate-500">
          Bấm <strong>+ Thêm → Nối mũi tên quan hệ</strong> rồi chọn 2 ghim trên bản đồ.
        </p>
      ) : (
        <ul className="m-0 list-none space-y-1.5 p-0">
          {routes.map((route) => {
            const fromName = pinTitleById.get(route.fromPinId) ?? 'Ghim nguồn';
            const toName = pinTitleById.get(route.toPinId) ?? 'Ghim đích';
            const styleOpt = getRouteStyleOption(route.style);
            return (
              <li
                key={route.id}
                className={`flex items-start justify-between gap-1 rounded-lg border px-2.5 py-2 text-xs ${
                  route.id === activeRouteEdgeId ? LAYER_ITEM_ACTIVE : LAYER_ITEM_IDLE
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectRoute(route)}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <div className="truncate font-semibold text-slate-800">
                    {fromName} → {toName}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10.5px]">
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-700">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: styleOpt.color }}
                      />
                      {styleOpt.shortLabel}
                    </span>
                    {route.label && <span className="truncate text-slate-500">{route.label}</span>}
                  </div>
                </button>
                {!lockedForEditor && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onDeleteRoute(route)}
                    className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AddToolDropdown({
  tool,
  open,
  selectedNodeTitle,
  onToggle,
  onStartPin,
  onStartTerritory,
  onStartRoute,
}: {
  tool: MapEditorTool;
  open: boolean;
  selectedNodeTitle: string | null;
  onToggle: () => void;
  onStartPin: () => void;
  onStartTerritory: () => void;
  onStartRoute: () => void;
}) {
  const isAddActive = tool !== MapEditorTool.VIEW;

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={onToggle}
        className={`${TOOL_BTN_BASE} ${
          isAddActive || open
            ? TOOL_BTN_ACTIVE
            : 'border border-[#7A1F24]/30 bg-[#7A1F24] text-white shadow-xs hover:bg-[#5C191C]'
        }`}
      >
        <Plus size={14} /> Thêm <ChevronDown size={13} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-[1200] mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={onStartPin}
            className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#FBECEB]/70"
          >
            <MapPin size={15} className="mt-0.5 shrink-0 text-[#7A1F24]" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">Thêm địa điểm</div>
              <div className="truncate text-[11px] text-slate-500">
                {selectedNodeTitle
                  ? `Tự gắn vào: ${selectedNodeTitle}`
                  : 'Chấm ghim mới lên bản đồ'}
              </div>
            </div>
          </button>

          <div className="my-1.5 flex items-center gap-2 px-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Nâng cao
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={onStartTerritory}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Layers size={14} className="shrink-0 text-[#7A1F24]" />
            <span>Thêm vùng lãnh thổ</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={onStartRoute}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Route size={14} className="shrink-0 text-[#7A1F24]" />
            <span>Nối mũi tên quan hệ</span>
          </button>
        </div>
      )}
    </div>
  );
}

function DisplayOptionsPopover({
  open,
  tilePreset,
  showRoute,
  isExpanded,
  onToggle,
  onSelectTilePreset,
  onToggleShowRoute,
  onResetView,
  onToggleExpanded,
}: {
  open: boolean;
  tilePreset: MapTilePreset;
  showRoute: boolean;
  isExpanded: boolean;
  onToggle: () => void;
  onSelectTilePreset: (preset: MapTilePreset) => void;
  onToggleShowRoute: (checked: boolean) => void;
  onResetView: () => void;
  onToggleExpanded: () => void;
}) {
  const tilePresets = [MapTilePreset.ANTIQUE_TOPO, MapTilePreset.ANTIQUE_TERRAIN];

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={onToggle}
        className={`secondary-button !h-8 !rounded-full !px-3 !text-xs inline-flex items-center gap-1.5 ${
          open ? '!border-[#7A1F24] !bg-[#FBECEB]/50 !text-[#5C191C]' : ''
        }`}
      >
        <SlidersHorizontal size={13} className="text-[#7A1F24]" />
        <span>Hiển thị</span>
        <ChevronDown size={12} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-[1200] mt-1.5 w-64 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Bản đồ nền
            </div>
            <div className="grid grid-cols-1 gap-1">
              {tilePresets.map((preset) => {
                const active = tilePreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onSelectTilePreset(preset)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                      active
                        ? 'border-[#7A1F24] bg-[#FBECEB]/70 text-[#5C191C]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{MAP_TILE_CONFIGS[preset].label}</span>
                    {active && <Check size={13} className="text-[#7A1F24]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={showRoute}
              onChange={(e) => onToggleShowRoute(e.target.checked)}
            />
            <Route size={13} className="shrink-0 text-[#7A1F24]" />
            <span>Hiện mũi tên quan hệ</span>
          </label>

          <div className="space-y-1 border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={onResetView}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw size={13} className="text-slate-500" />
              <span>Về toàn cảnh Việt Nam</span>
            </button>
            <button
              type="button"
              onClick={onToggleExpanded}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {isExpanded ? (
                <Minimize2 size={13} className="text-slate-500" />
              ) : (
                <Maximize2 size={13} className="text-slate-500" />
              )}
              <span>{isExpanded ? 'Thu gọn' : 'Toàn màn hình'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MapEditorToolbar({
  tool,
  lockedForEditor,
  selectedNodeTitle,
  placeQuery,
  placeResults,
  tilePreset,
  showRoute,
  isExpanded,
  onSelectView,
  onStartPin,
  onStartTerritory,
  onStartRoute,
  onPlaceQueryChange,
  onSearchPlace,
  onPickPlaceResult,
  onOpenPreview,
  onSelectTilePreset,
  onToggleShowRoute,
  onResetView,
  onToggleExpanded,
}: {
  tool: MapEditorTool;
  lockedForEditor: boolean;
  selectedNodeTitle: string | null;
  placeQuery: string;
  placeResults: readonly NominatimSearchResult[];
  tilePreset: MapTilePreset;
  showRoute: boolean;
  isExpanded: boolean;
  onSelectView: () => void;
  onStartPin: () => void;
  onStartTerritory: () => void;
  onStartRoute: () => void;
  onPlaceQueryChange: (value: string) => void;
  onSearchPlace: () => Promise<void>;
  onPickPlaceResult: (item: NominatimSearchResult) => void;
  onOpenPreview: () => void;
  onSelectTilePreset: (preset: MapTilePreset) => void;
  onToggleShowRoute: (checked: boolean) => void;
  onResetView: () => void;
  onToggleExpanded: () => void;
}) {
  const [openMenu, setOpenMenu] = useState<ToolbarMenu>(ToolbarMenu.NONE);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (openMenu === ToolbarMenu.NONE) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenMenu(ToolbarMenu.NONE);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) setOpenMenu(ToolbarMenu.NONE);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  return (
    <div
      ref={toolbarRef}
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setOpenMenu(ToolbarMenu.NONE);
            onSelectView();
          }}
          className={`${TOOL_BTN_BASE} ${tool === MapEditorTool.VIEW ? TOOL_BTN_ACTIVE : TOOL_BTN_IDLE}`}
        >
          <MousePointer2 size={14} /> Xem
        </button>

        {!lockedForEditor && (
          <AddToolDropdown
            tool={tool}
            open={openMenu === ToolbarMenu.ADD}
            selectedNodeTitle={selectedNodeTitle}
            onToggle={() =>
              setOpenMenu((prev) =>
                prev === ToolbarMenu.ADD ? ToolbarMenu.NONE : ToolbarMenu.ADD,
              )
            }
            onStartPin={() => {
              setOpenMenu(ToolbarMenu.NONE);
              onStartPin();
            }}
            onStartTerritory={() => {
              setOpenMenu(ToolbarMenu.NONE);
              onStartTerritory();
            }}
            onStartRoute={() => {
              setOpenMenu(ToolbarMenu.NONE);
              onStartRoute();
            }}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {tool !== MapEditorTool.TERRITORY && (
          <div className="relative">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => onPlaceQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === KeyboardKey.ENTER) {
                  e.preventDefault();
                  void onSearchPlace();
                }
              }}
              placeholder="Tìm địa điểm..."
              className="w-40 rounded-full border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#7A1F24] focus:outline-none sm:w-48"
            />
            {placeResults.length > 0 && (
              <ul className="absolute right-0 top-full z-[1200] mt-1 max-h-48 w-64 list-none overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                {placeResults.map((item) => (
                  <li key={item.placeId}>
                    <button
                      type="button"
                      onClick={() => onPickPlaceResult(item)}
                      className="flex w-full cursor-pointer flex-col rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
                    >
                      <span className="font-semibold text-slate-800">{item.displayName}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {formatCoordinatesLabel(item.lat, item.lng)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setOpenMenu(ToolbarMenu.NONE);
            onOpenPreview();
          }}
          className="secondary-button !h-8 !rounded-full !px-3 !text-xs inline-flex items-center gap-1.5"
        >
          <Eye size={13} className="text-[#7A1F24]" /> Xem trước
        </button>

        <DisplayOptionsPopover
          open={openMenu === ToolbarMenu.DISPLAY}
          tilePreset={tilePreset}
          showRoute={showRoute}
          isExpanded={isExpanded}
          onToggle={() =>
            setOpenMenu((prev) =>
              prev === ToolbarMenu.DISPLAY ? ToolbarMenu.NONE : ToolbarMenu.DISPLAY,
            )
          }
          onSelectTilePreset={onSelectTilePreset}
          onToggleShowRoute={onToggleShowRoute}
          onResetView={() => {
            setOpenMenu(ToolbarMenu.NONE);
            onResetView();
          }}
          onToggleExpanded={() => {
            setOpenMenu(ToolbarMenu.NONE);
            onToggleExpanded();
          }}
        />
      </div>
    </div>
  );
}

function getPinListHeading(
  selectedNode: TimelineNodeReference | null,
  qualityFilter: PinQualityFilter,
  count: number,
): string {
  if (qualityFilter === PinQualityFilter.UNLINKED) return `Chưa gắn mốc (${count})`;
  if (selectedNode) return `Địa điểm của mốc (${count})`;
  return `Địa điểm đã gắn (${count})`;
}

function MapSidebarLayers({
  timelineNodes,
  pins,
  territories,
  routes,
  selectedNode,
  loading,
  saving,
  editingPinId,
  editingTerritoryId,
  activeRouteEdgeId,
  lockedForEditor,
  onToggleSelectNode,
  onSelectPin,
  onAttachPinToNode,
  onBulkAttachUnlinked,
  onMovePin,
  onDeletePin,
  onSelectTerritory,
  onDeleteTerritory,
  onSelectRoute,
  onDeleteRoute,
}: {
  timelineNodes: readonly TimelineNodeReference[];
  pins: readonly TimelineMapPinItem[];
  territories: readonly TimelineMapTerritoryItem[];
  routes: readonly TimelineMapRouteItem[];
  selectedNode: TimelineNodeReference | null;
  loading: boolean;
  saving: boolean;
  editingPinId: string | null;
  editingTerritoryId: string | null;
  activeRouteEdgeId: string | null;
  lockedForEditor: boolean;
  onToggleSelectNode: (node: TimelineNodeReference) => void;
  onSelectPin: (pin: TimelineMapPinItem) => void;
  onAttachPinToNode: (pin: TimelineMapPinItem, targetNodeId: string) => Promise<void>;
  onBulkAttachUnlinked: (targetNodeId: string) => Promise<void>;
  onMovePin: (index: number, delta: -1 | 1) => Promise<void>;
  onDeletePin: (pin: TimelineMapPinItem) => Promise<void>;
  onSelectTerritory: (terr: TimelineMapTerritoryItem) => void;
  onDeleteTerritory: (terr: TimelineMapTerritoryItem) => Promise<void>;
  onSelectRoute: (route: TimelineMapRouteItem) => void;
  onDeleteRoute: (route: TimelineMapRouteItem) => Promise<void>;
}) {
  const [qualityFilter, setQualityFilter] = useState<PinQualityFilter>(PinQualityFilter.ALL);

  const basePins = useMemo(
    () => (selectedNode ? findMatchingPins(selectedNode, pins) : pins),
    [selectedNode, pins],
  );
  const visiblePins = useMemo(() => {
    const source = qualityFilter === PinQualityFilter.UNLINKED ? pins : basePins;
    return filterPinsByQuality(source, qualityFilter);
  }, [qualityFilter, pins, basePins]);
  const unlinkedPins = useMemo(() => pins.filter((p) => !resolvePinNodeId(p)), [pins]);
  const attachTargetNode = useMemo(
    () => resolveAttachTargetNode(selectedNode, timelineNodes),
    [selectedNode, timelineNodes],
  );
  const visibleTerritories = selectedNode?.id
    ? territories.filter((t) => !t.timelineNodeId || t.timelineNodeId === selectedNode.id)
    : territories;
  const visibleRoutes = selectedNode?.id
    ? routes.filter((r) => !r.timelineNodeId || r.timelineNodeId === selectedNode.id)
    : routes;
  const hideNodeBadge = Boolean(selectedNode) && qualityFilter !== PinQualityFilter.UNLINKED;
  const pinHeading = getPinListHeading(selectedNode, qualityFilter, visiblePins.length);

  return (
    <aside className="min-w-0 space-y-3 pr-1 lg:col-span-4 lg:max-h-[680px] lg:overflow-y-auto">
      <TimelineNodesSidebarBlock
        timelineNodes={timelineNodes}
        pins={pins}
        selectedNodeKey={selectedNode?.key ?? null}
        onToggleSelectNode={onToggleSelectNode}
      />

      <QualityHealthSummaryBar
        pins={pins}
        activeFilter={qualityFilter}
        onToggleFilter={setQualityFilter}
      />

      {!lockedForEditor && attachTargetNode && unlinkedPins.length > 0 && (
        <UnlinkedPinsBulkBar
          unlinkedCount={unlinkedPins.length}
          attachTargetNode={attachTargetNode}
          saving={saving}
          onBulkAttachUnlinked={onBulkAttachUnlinked}
        />
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="m-0 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-600">
            <MapPin size={14} className="text-[#7A1F24]" />
            {pinHeading}
          </h4>
          {qualityFilter !== PinQualityFilter.ALL && (
            <button
              type="button"
              onClick={() => setQualityFilter(PinQualityFilter.ALL)}
              className="cursor-pointer text-xs font-bold text-[#7A1F24] hover:underline"
            >
              Bỏ lọc
            </button>
          )}
        </div>
        {loading ? (
          <p className="m-0 py-2 text-center text-xs text-slate-500">Đang tải…</p>
        ) : visiblePins.length === 0 ? (
          <p className="m-0 py-1 text-xs text-slate-500">
            {qualityFilter !== PinQualityFilter.ALL ? (
              'Không có địa điểm nào khớp bộ lọc chất lượng.'
            ) : selectedNode ? (
              <>
                Mốc này chưa có địa điểm. Bấm <strong>+ Thêm → Thêm địa điểm</strong> trên thanh
                công cụ.
              </>
            ) : (
              <>
                Bấm <strong>+ Thêm → Thêm địa điểm</strong> trên thanh công cụ để bắt đầu.
              </>
            )}
          </p>
        ) : (
          <ul className="m-0 list-none space-y-1.5 p-0">
            {visiblePins.map((pin) => {
              const globalIdx = pins.findIndex((p) => p.id === pin.id);
              return (
                <PinLayerRow
                  key={pin.id}
                  pin={pin}
                  globalIdx={globalIdx}
                  totalPins={pins.length}
                  timelineNodes={timelineNodes}
                  editingPinId={editingPinId}
                  lockedForEditor={lockedForEditor}
                  saving={saving}
                  hideNodeBadge={hideNodeBadge}
                  attachTargetNode={attachTargetNode}
                  onSelectPin={onSelectPin}
                  onAttachPinToNode={onAttachPinToNode}
                  onMovePin={onMovePin}
                  onDeletePin={onDeletePin}
                />
              );
            })}
          </ul>
        )}
      </div>

      {selectedNode && unlinkedPins.length > 0 && qualityFilter !== PinQualityFilter.UNLINKED && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3">
          <h4 className="m-0 mb-2 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-amber-900">
            <MapPin size={14} className="text-amber-700" />
            {unlinkedPins.length} ghim chưa gắn mốc
          </h4>
          <ul className="m-0 list-none space-y-1.5 p-0">
            {unlinkedPins.map((pin) => {
              const globalIdx = pins.findIndex((p) => p.id === pin.id);
              return (
                <PinLayerRow
                  key={`unlinked-${pin.id}`}
                  pin={pin}
                  globalIdx={globalIdx}
                  totalPins={pins.length}
                  timelineNodes={timelineNodes}
                  editingPinId={editingPinId}
                  lockedForEditor={lockedForEditor}
                  saving={saving}
                  hideNodeBadge={false}
                  attachTargetNode={attachTargetNode}
                  onSelectPin={onSelectPin}
                  onAttachPinToNode={onAttachPinToNode}
                  onMovePin={onMovePin}
                  onDeletePin={onDeletePin}
                />
              );
            })}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <h4 className="m-0 mb-2 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-600">
          <Layers size={14} className="text-[#7A1F24]" /> Ranh giới ({visibleTerritories.length})
        </h4>
        {visibleTerritories.length === 0 ? (
          <p className="m-0 py-1 text-xs text-slate-500">
            Bấm <strong>+ Thêm → Thêm vùng lãnh thổ</strong> để chọn tỉnh / quốc gia.
          </p>
        ) : (
          <ul className="m-0 list-none space-y-1.5 p-0">
            {visibleTerritories.map((t) => (
              <li
                key={t.id}
                className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 text-xs ${
                  t.id === editingTerritoryId ? LAYER_ITEM_ACTIVE : LAYER_ITEM_IDLE
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTerritory(t)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded border-2"
                    style={{
                      backgroundColor: t.fillColor,
                      borderColor: t.strokeColor,
                      borderStyle: t.dashed ? 'dashed' : 'solid',
                    }}
                  />
                  <span className="truncate font-semibold text-slate-800">{t.name}</span>
                </button>
                {!lockedForEditor && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onDeleteTerritory(t)}
                    className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <RouteLayerSection
        routes={visibleRoutes}
        pins={pins}
        activeRouteEdgeId={activeRouteEdgeId}
        lockedForEditor={lockedForEditor}
        saving={saving}
        onSelectRoute={onSelectRoute}
        onDeleteRoute={onDeleteRoute}
      />
    </aside>
  );
}

export function TimelineMapPinsTab({
  timelineId,
  lockedForEditor,
  timelineStatus,
  timelineNodes = [],
}: {
  timelineId: string;
  lockedForEditor: boolean;
  timelineStatus?: ContentStatusValue;
  timelineNodes?: readonly TimelineNodeReference[];
}) {
  const [pins, setPins] = useState<TimelineMapPinItem[]>([]);
  const [territories, setTerritories] = useState<TimelineMapTerritoryItem[]>([]);
  const [routes, setRoutes] = useState<TimelineMapRouteItem[]>([]);
  const [tool, setTool] = useState<MapEditorTool>(MapEditorTool.VIEW);
  const [pendingRouteFromPinId, setPendingRouteFromPinId] = useState<string | null>(null);
  const [routeForm, setRouteForm] = useState<RouteFormState | null>(null);
  const [boundaryScope, setBoundaryScope] = useState<BoundaryCatalogScope>(
    BoundaryCatalogScope.VIETNAM,
  );
  const [provinces, setProvinces] = useState<ProvinceFeatureItem[]>([]);
  const [worldCountries, setWorldCountries] = useState<ProvinceFeatureItem[]>([]);
  const [provincesLoading, setProvincesLoading] = useState(false);
  const [selectedProvinceIds, setSelectedProvinceIds] = useState<Set<string>>(() => new Set());
  const [focusSelectedOnly, setFocusSelectedOnly] = useState(false);
  const [focusBounds, setFocusBounds] = useState<GeoJsonBounds | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);
  const [editingTerritory, setEditingTerritory] = useState<TimelineMapTerritoryItem | null>(null);
  const [initialTerritoryNodeId, setInitialTerritoryNodeId] = useState<string | null>(null);
  const [territoryCardKey, setTerritoryCardKey] = useState(0);
  const [territoryDrawMode, setTerritoryDrawMode] = useState(false);
  const [freehandPanMode, setFreehandPanMode] = useState(false);
  const [drawnGeoJson, setDrawnGeoJson] = useState<GeoJsonObjectLike | null>(null);
  const [hydratedGeoByKey, setHydratedGeoByKey] = useState<Record<string, GeoJsonObjectLike>>({});
  const [form, setForm] = useState<PinFormState>(() => createEmptyForm(timelineStatus));
  const [tilePreset, setTilePreset] = useState<MapTilePreset>(MapTilePreset.ANTIQUE_TERRAIN);
  const [isExpanded, setIsExpanded] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [showRoute, setShowRoute] = useState(true);
  const [viewCenter, setViewCenter] = useState({
    lat: DEFAULT_CENTER_LAT,
    lng: DEFAULT_CENTER_LNG,
    zoom: DEFAULT_ZOOM,
  });
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState<NominatimSearchResult[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);

  const reloadAll = useCallback(async () => {
    const [rows, terrRows, routeRows] = await Promise.all([
      TimelineApiService.listMapPins(timelineId),
      TimelineApiService.getMapTerritories(timelineId),
      TimelineApiService.getMapRoutes(timelineId),
    ]);
    setPins(rows);
    setTerritories(terrRows);
    setRoutes(routeRows);
  }, [timelineId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rows, terrRows, routeRows] = await Promise.all([
          TimelineApiService.listMapPins(timelineId),
          TimelineApiService.getMapTerritories(timelineId),
          TimelineApiService.getMapRoutes(timelineId),
        ]);
        if (cancelled) return;
        setPins(rows);
        setTerritories(terrRows);
        setRoutes(routeRows);
        setViewCenter(computeAverageCenter(rows));
      } catch (err) {
        if (!cancelled) {
          appToast.error('Không tải được bản đồ', extractErrorMessage(err, RETRY_ERROR_MSG));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [timelineId]);

  useEffect(() => {
    if (tool !== MapEditorTool.TERRITORY || (provinces.length > 0 && worldCountries.length > 0)) {
      return;
    }
    let cancelled = false;
    (async () => {
      setProvincesLoading(true);
      try {
        const [vnData, worldData] = await Promise.all([
          provinces.length > 0
            ? Promise.resolve(null)
            : TimelineApiService.loadStaticGeoJson('/geo/vietnam-provinces.geojson'),
          worldCountries.length > 0
            ? Promise.resolve(null)
            : TimelineApiService.loadStaticGeoJson('/geo/world-countries.geojson'),
        ]);
        if (cancelled) return;
        if (vnData) setProvinces(extractProvinceFeatures(vnData));
        if (worldData) setWorldCountries(extractWorldCountryFeatures(worldData));
      } catch {
        if (!cancelled) appToast.error('Không tải được dữ liệu ranh giới');
      } finally {
        if (!cancelled) setProvincesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tool, provinces.length, worldCountries.length]);

  useEffect(() => {
    const pending = territories
      .map((t) => {
        const key = getTerritoryHydrationKey(t);
        const scope = resolveTerritoryBoundaryScope(t.boundaryScope);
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

  const hydratedTerritories = useMemo<TimelineMapTerritoryItem[]>(
    () =>
      territories.map((t) => {
        if (t.geoJson) return t;
        const key = getTerritoryHydrationKey(t);
        const hydrated = key ? hydratedGeoByKey[key] : undefined;
        return hydrated ? { ...t, geoJson: hydrated as Record<string, unknown> } : t;
      }),
    [territories, hydratedGeoByKey],
  );

  const resetTerritoryDraft = useCallback(() => {
    setTerritoryDrawMode(false);
    setFreehandPanMode(false);
    setDrawnGeoJson(null);
  }, []);

  const triggerFocusBounds = useCallback((bounds: GeoJsonBounds | null) => {
    if (!bounds) return;
    setFocusBounds(bounds);
    setFocusTrigger((t) => t + 1);
  }, []);

  const handleToggleProvince = useCallback(
    (provinceId: string, item?: ProvinceFeatureItem) => {
      setDrawnGeoJson(null);
      setSelectedProvinceIds((prev) => {
        const next = new Set(prev);
        if (next.has(provinceId)) next.delete(provinceId);
        else next.add(provinceId);
        return next;
      });
      if (item?.feature) triggerFocusBounds(computeGeoJsonBounds(item.feature));
    },
    [triggerFocusBounds],
  );

  const handleToggleRegion = useCallback(
    (regionId: VietnamGeoRegionId) => {
      const ids = provinces.filter((p) => p.regionId === regionId).map((p) => p.id);
      if (ids.length === 0) return;
      setDrawnGeoJson(null);
      setSelectedProvinceIds((prev) => {
        const next = new Set(prev);
        const allPicked = ids.every((id) => next.has(id));
        ids.forEach((id) => (allPicked ? next.delete(id) : next.add(id)));
        return next;
      });
    },
    [provinces],
  );

  const handleToggleDrawMode = useCallback((active: boolean) => {
    setTerritoryDrawMode(active);
    setFreehandPanMode(false);
  }, []);

  const handleToggleFreehandPanMode = useCallback(() => {
    setFreehandPanMode((prev) => !prev);
  }, []);

  const handleRedrawFreehand = useCallback(() => {
    setDrawnGeoJson(null);
    setFreehandPanMode(false);
  }, []);

  const handleFreehandStrokeComplete = useCallback(
    (points: readonly [number, number][]) => {
      const built = buildPolygonGeoJsonFromPoints(points);
      if (!built) {
        appToast.warning(
          'Nét vẽ chưa đủ để tạo vùng',
          'Hãy giữ chuột trái và kéo một vòng quanh khu vực cần khoanh vùng.',
        );
        return;
      }
      setDrawnGeoJson(built.geoJson);
      setSelectedProvinceIds(new Set());
      triggerFocusBounds(computeGeoJsonBounds(built.geoJson));
      appToast.success('Đã khép vùng tự vẽ', 'Kiểm tra tên và bấm Lưu ranh giới.');
    },
    [triggerFocusBounds],
  );

  const handleFocusSelected = useCallback(() => {
    const picked = [...provinces, ...worldCountries].filter((p) => selectedProvinceIds.has(p.id));
    if (picked.length === 0) return;
    triggerFocusBounds(
      computeGeoJsonBounds({
        type: 'FeatureCollection',
        features: picked.map((p) => p.feature),
      }),
    );
  }, [provinces, worldCountries, selectedProvinceIds, triggerFocusBounds]);

  const parsedLat = Number(form.latitude);
  const parsedLng = Number(form.longitude);
  const hasValidDraftCoords =
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const selectedNode = useMemo(
    () => (selectedNodeKey ? timelineNodes.find((n) => n.key === selectedNodeKey) ?? null : null),
    [selectedNodeKey, timelineNodes],
  );

  const displayPins = useMemo(
    () => (selectedNode ? findMatchingPins(selectedNode, pins) : pins),
    [selectedNode, pins],
  );

  const canvasPins = useMemo(
    () =>
      buildCanvasPins({
        pins: displayPins,
        editingPinId,
        tool,
        hasValidDraftCoords,
        parsedLat,
        parsedLng,
        form,
      }),
    [displayPins, editingPinId, tool, hasValidDraftCoords, parsedLat, parsedLng, form],
  );

  const canvasTerritories: TerritoryOverlayItem[] = useMemo(() => {
    const scoped = selectedNode?.id
      ? hydratedTerritories.filter(
          (t) => !t.timelineNodeId || t.timelineNodeId === selectedNode.id,
        )
      : hydratedTerritories;
    const overlays: TerritoryOverlayItem[] = scoped
      .filter((t) => Boolean(t.geoJson))
      .map((t) => ({
        id: t.id,
        name: t.name,
        subtitle: t.subtitle ?? '',
        strokeColor: t.strokeColor,
        fillColor: t.fillColor,
        fillOpacity: t.fillOpacity,
        dashed: t.dashed,
        labelLat: t.labelLat,
        labelLng: t.labelLng,
        geoJson: t.geoJson,
      }));
    if (tool === MapEditorTool.TERRITORY && drawnGeoJson) {
      overlays.push({
        id: DRAFT_TERRITORY_PREVIEW_ID,
        name: editingTerritory?.name?.trim() || 'Vùng đang vẽ',
        subtitle: 'Chưa lưu',
        strokeColor: editingTerritory?.strokeColor ?? DRAFT_TERRITORY_STROKE,
        fillColor: editingTerritory?.fillColor ?? DRAFT_TERRITORY_FILL,
        fillOpacity: editingTerritory?.fillOpacity ?? DRAFT_TERRITORY_OPACITY,
        dashed: true,
        geoJson: drawnGeoJson,
      });
    }
    return overlays;
  }, [hydratedTerritories, selectedNode, tool, drawnGeoJson, editingTerritory]);

  const visibleRoutes = useMemo(() => {
    if (!selectedNode?.id) return routes;
    const pinIds = new Set(displayPins.map((p) => p.id));
    return routes.filter(
      (r) =>
        r.timelineNodeId === selectedNode.id ||
        (pinIds.has(r.fromPinId) && pinIds.has(r.toPinId)),
    );
  }, [routes, selectedNode, displayPins]);

  const canvasRouteEdges = useMemo(
    () => toCanvasRouteEdges(visibleRoutes, showRoute),
    [visibleRoutes, showRoute],
  );

  const pendingFromPin = useMemo(
    () => (pendingRouteFromPinId ? pins.find((p) => p.id === pendingRouteFromPinId) ?? null : null),
    [pendingRouteFromPinId, pins],
  );

  const nodeOptions: TimelineNodeOption[] = useMemo(
    () =>
      timelineNodes.map((node) => ({
        key: node.key,
        id: node.id,
        label: buildNodeOptionLabel(node),
        covered: findMatchingPins(node, pins).length > 0,
      })),
    [timelineNodes, pins],
  );

  const visibleSelectableBoundaries = resolveVisibleBoundaries({
    focusSelectedOnly,
    selectedProvinceIds,
    boundaryScope,
    provinces,
    worldCountries,
  });

  const handleSearchPlace = async () => {
    const q = placeQuery.trim();
    if (!q) return;
    try {
      const results = await searchPlaceNominatim(q);
      setPlaceResults(results);
      if (results.length === 0) appToast.info('Không tìm thấy địa danh');
    } catch {
      setPlaceResults([]);
    }
  };

  const handleSavePin = async (keepOpen = false) => {
    if (!form.title.trim()) {
      appToast.error('Thiếu tên địa danh');
      return;
    }
    if (!form.coordsConfirmed) {
      appToast.error('Chưa chọn vị trí', 'Click lên bản đồ hoặc tìm địa danh để xác nhận tọa độ.');
      return;
    }
    if (!hasValidDraftCoords) {
      appToast.error('Tọa độ chưa hợp lệ');
      return;
    }
    setSaving(true);
    try {
      const normalizedArticles = normalizePinArticles(form.articles);
      const payload = {
        title: form.title.trim(),
        summary: form.summary.trim() || null,
        latitude: parsedLat,
        longitude: parsedLng,
        pinKind: form.pinKind,
        timelineNodeId: form.timelineNodeId ?? null,
        articleId: normalizedArticles[0]?.id ?? null,
        isPublished: form.isPublished,
        metadata: buildPinMetadata(form),
      };
      if (editingPinId) {
        await TimelineApiService.updateMapPin(timelineId, editingPinId, payload);
        appToast.success('Đã cập nhật ghim');
      } else {
        await TimelineApiService.createMapPin(timelineId, payload);
        appToast.success(keepOpen ? 'Đã lưu ghim — chọn vị trí tiếp theo' : 'Đã lưu ghim mới');
      }
      await reloadAll();
      if (keepOpen && !editingPinId) {
        setForm((prev) => ({
          ...prev,
          title: '',
          summary: '',
          roleLabel: '',
          timeLabel: '',
          historicalName: '',
          modernName: '',
          sourceUrl: '',
          coordsConfirmed: false,
        }));
      } else {
        setEditingPinId(null);
        setForm(createEmptyForm(timelineStatus));
        setTool(MapEditorTool.VIEW);
      }
    } catch (err) {
      appToast.error('Lưu ghim thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
    } finally {
      setSaving(false);
    }
  };

  const handleAttachPinToNode = async (pin: TimelineMapPinItem, targetNodeId: string) => {
    setSaving(true);
    try {
      await TimelineApiService.updateMapPin(timelineId, pin.id, { timelineNodeId: targetNodeId });
      await reloadAll();
      appToast.success('Đã gắn ghim vào mốc', pin.title);
    } catch (err) {
      appToast.error('Gắn ghim vào mốc thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
    } finally {
      setSaving(false);
    }
  };

  const handleBulkAttachUnlinked = async (targetNodeId: string) => {
    const unlinked = pins.filter((p) => !resolvePinNodeId(p));
    if (unlinked.length === 0) return;
    setSaving(true);
    try {
      await Promise.all(
        unlinked.map((p) =>
          TimelineApiService.updateMapPin(timelineId, p.id, { timelineNodeId: targetNodeId }),
        ),
      );
      await reloadAll();
      appToast.success(`Đã gắn ${unlinked.length} ghim vào mốc`);
    } catch (err) {
      appToast.error('Gắn hàng loạt thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePin = async (pin: TimelineMapPinItem) => {
    setSaving(true);
    try {
      await TimelineApiService.deleteMapPin(timelineId, pin.id);
      if (editingPinId === pin.id) {
        setEditingPinId(null);
        setTool(MapEditorTool.VIEW);
      }
      appToast.success('Đã xoá ghim', pin.title);
      await reloadAll();
    } catch (err) {
      appToast.error('Xoá ghim thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
    } finally {
      setSaving(false);
    }
  };

  const handleMovePin = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= pins.length) return;
    const current = pins[index];
    const sibling = pins[targetIdx];
    const nextA =
      sibling.displayOrder === current.displayOrder ? targetIdx + 1 : sibling.displayOrder;
    const nextB =
      sibling.displayOrder === current.displayOrder ? index + 1 : current.displayOrder;
    setSaving(true);
    try {
      await Promise.all([
        TimelineApiService.updateMapPin(timelineId, current.id, { displayOrder: nextA }),
        TimelineApiService.updateMapPin(timelineId, sibling.id, { displayOrder: nextB }),
      ]);
      await reloadAll();
    } catch (err) {
      appToast.error('Đổi thứ tự thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTerritory = async (item: TimelineMapTerritoryItem) => {
    const exists = territories.some((t) => t.id === item.id);
    const nextList = exists
      ? territories.map((t) => (t.id === item.id ? item : t))
      : [...territories, item];
    setSaving(true);
    try {
      const saved = await TimelineApiService.saveMapTerritories(timelineId, nextList);
      setTerritories(saved);
      setSelectedProvinceIds(new Set());
      setEditingTerritory(null);
      resetTerritoryDraft();
      setTool(MapEditorTool.VIEW);
      appToast.success('Đã lưu ranh giới lãnh thổ', item.name);
    } catch (err) {
      appToast.error('Lưu ranh giới thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTerritory = async (terr: TimelineMapTerritoryItem) => {
    const nextList = territories.filter((t) => t.id !== terr.id);
    setSaving(true);
    try {
      const saved = await TimelineApiService.saveMapTerritories(timelineId, nextList);
      setTerritories(saved);
      if (editingTerritory?.id === terr.id) {
        setEditingTerritory(null);
        setTool(MapEditorTool.VIEW);
      }
      appToast.success('Đã xoá ranh giới', terr.name);
    } catch (err) {
      appToast.error('Xoá ranh giới thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoute = async () => {
    if (!routeForm || routeForm.fromPinId === routeForm.toPinId) {
      appToast.error('Điểm đầu và điểm đích phải khác nhau');
      return;
    }
    const nextItem: TimelineMapRouteItem = {
      id: routeForm.id ?? `route-${crypto.randomUUID()}`,
      fromPinId: routeForm.fromPinId,
      toPinId: routeForm.toPinId,
      style: routeForm.style,
      color: routeForm.color,
      linePattern: routeForm.linePattern,
      animated: routeForm.animated,
      label: routeForm.label.trim() || null,
      curved: routeForm.curved,
      timelineNodeId: routeForm.timelineNodeId ?? null,
    };
    const exists = routes.some((r) => r.id === nextItem.id);
    const nextList = exists
      ? routes.map((r) => (r.id === nextItem.id ? nextItem : r))
      : [...routes, nextItem];
    setSaving(true);
    try {
      const saved = await TimelineApiService.saveMapRoutes(timelineId, nextList);
      setRoutes(saved);
      setRouteForm(null);
      setPendingRouteFromPinId(null);
      setTool(MapEditorTool.VIEW);
      appToast.success(exists ? 'Đã cập nhật mũi tên' : 'Đã lưu mũi tên mới');
    } catch (err) {
      appToast.error('Lưu mũi tên thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoute = useCallback(
    async (route: TimelineMapRouteItem) => {
      const nextList = routes.filter((r) => r.id !== route.id);
      setSaving(true);
      try {
        const saved = await TimelineApiService.saveMapRoutes(timelineId, nextList);
        setRoutes(saved);
        if (routeForm?.id === route.id) {
          setRouteForm(null);
          setTool(MapEditorTool.VIEW);
        }
        appToast.success('Đã xoá mũi tên');
      } catch (err) {
        appToast.error('Xoá mũi tên thất bại', extractErrorMessage(err, RETRY_ERROR_MSG));
      } finally {
        setSaving(false);
      }
    },
    [routes, timelineId, routeForm],
  );

  const handleDeleteActiveRoute = useCallback(async () => {
    if (!routeForm?.id) return;
    const existing = routes.find((r) => r.id === routeForm.id);
    if (existing) await handleDeleteRoute(existing);
  }, [routeForm, routes, handleDeleteRoute]);

  const handleOpenRouteEditor = useCallback(
    (route: TimelineMapRouteItem) => {
      setEditingPinId(null);
      setEditingTerritory(null);
      resetTerritoryDraft();
      setPendingRouteFromPinId(null);
      setRouteForm(routeToForm(route));
      setTool(MapEditorTool.ROUTE);
    },
    [resetTerritoryDraft],
  );

  const handleSelectRouteEdge = useCallback(
    (edgeId: string) => {
      const matched = routes.find((r) => r.id === edgeId);
      if (matched) handleOpenRouteEditor(matched);
    },
    [routes, handleOpenRouteEditor],
  );

  const handleCanvasSelectPin = useCallback(
    (id: string) => {
      if (id === DRAFT_PREVIEW_ID) return;
      if (tool === MapEditorTool.ROUTE && !lockedForEditor) {
        if (!pendingRouteFromPinId) {
          setPendingRouteFromPinId(id);
          setRouteForm(null);
          return;
        }
        if (pendingRouteFromPinId === id) {
          setPendingRouteFromPinId(null);
          return;
        }
        setRouteForm({
          id: null,
          fromPinId: pendingRouteFromPinId,
          toPinId: id,
          style: MapRouteStyle.SEQUENCE,
          color: ROUTE_COLOR_PRESETS[0].value,
          linePattern: MapRouteLinePattern.DASHED,
          animated: true,
          label: '',
          curved: true,
          timelineNodeId: selectedNode?.id ?? null,
        });
        setPendingRouteFromPinId(null);
        return;
      }
      const matched = pins.find((p) => p.id === id);
      if (!matched) return;
      resetTerritoryDraft();
      setEditingPinId(matched.id);
      setForm(pinToForm(matched));
      setTool(MapEditorTool.PIN);
    },
    [tool, lockedForEditor, pendingRouteFromPinId, selectedNode, pins, resetTerritoryDraft],
  );

  const handleToggleSelectNode = useCallback(
    (node: TimelineNodeReference) => {
      const nextKey = selectedNodeKey === node.key ? null : node.key;
      setSelectedNodeKey(nextKey);
      if (nextKey === null) return;
      const matched = findMatchingPins(node, pins);
      if (matched.length > 0) {
        triggerFocusBounds(
          computePointsBounds(matched.map((p) => ({ lat: p.latitude, lng: p.longitude }))),
        );
      }
    },
    [selectedNodeKey, pins, triggerFocusBounds],
  );

  const activeCanvasPinId = resolveCanvasActivePinId({
    editingPinId,
    coordsConfirmed: form.coordsConfirmed,
    hasValidDraftCoords,
    tool,
  });
  const showRouteBanner = tool === MapEditorTool.ROUTE && !lockedForEditor && !routeForm;
  const selectableForCanvas =
    !lockedForEditor && tool === MapEditorTool.TERRITORY && !territoryDrawMode
      ? visibleSelectableBoundaries
      : [];
  const canvasEditable = resolveCanvasEditable({
    lockedForEditor,
    tool,
    territoryDrawMode,
    freehandPanMode,
  });
  const freehandDrawActive =
    !lockedForEditor && tool === MapEditorTool.TERRITORY && territoryDrawMode && !freehandPanMode;

  const handleSelectTerritoryForEdit = (terr: TimelineMapTerritoryItem) => {
    setPendingRouteFromPinId(null);
    setRouteForm(null);
    resetTerritoryDraft();
    setEditingTerritory(terr);
    setTerritoryCardKey((k) => k + 1);
    setTool(MapEditorTool.TERRITORY);

    const scope = resolveTerritoryBoundaryScope(terr.boundaryScope);
    if (scope && terr.boundaryIds?.length) {
      setBoundaryScope(scope);
      setSelectedProvinceIds(new Set(terr.boundaryIds));
    } else {
      setSelectedProvinceIds(new Set());
    }

    const hydratedKey = getTerritoryHydrationKey(terr);
    const readyGeo = terr.geoJson ?? (hydratedKey ? hydratedGeoByKey[hydratedKey] : null);
    if (readyGeo) {
      triggerFocusBounds(computeGeoJsonBounds(readyGeo));
      return;
    }
    if (scope && terr.boundaryIds?.length) {
      void resolveBoundaryIdsToGeoJson(scope, terr.boundaryIds)
        .then((geo) => triggerFocusBounds(computeGeoJsonBounds(geo)))
        .catch(() => {});
    }
  };

  const handleCanvasMapClick = (lat: number, lng: number) => {
    if (lockedForEditor || tool !== MapEditorTool.PIN) return;
    setForm((p) => ({
      ...p,
      latitude: String(lat),
      longitude: String(lng),
      coordsConfirmed: true,
    }));
  };

  return (
    <div
      className={
        isExpanded
          ? 'fixed inset-3 z-[900] grid grid-cols-1 gap-3 overflow-y-auto rounded-2xl border border-slate-300 bg-slate-50 p-3 shadow-2xl lg:grid-cols-12'
          : 'grid grid-cols-1 gap-4 lg:grid-cols-12'
      }
    >
      <MapSidebarLayers
        timelineNodes={timelineNodes}
        pins={pins}
        territories={territories}
        routes={visibleRoutes}
        selectedNode={selectedNode}
        loading={loading}
        saving={saving}
        editingPinId={editingPinId}
        editingTerritoryId={editingTerritory?.id ?? null}
        activeRouteEdgeId={routeForm?.id ?? null}
        lockedForEditor={lockedForEditor}
        onToggleSelectNode={handleToggleSelectNode}
        onSelectPin={(pin) => {
          setPendingRouteFromPinId(null);
          setRouteForm(null);
          resetTerritoryDraft();
          setEditingPinId(pin.id);
          setForm(pinToForm(pin));
          setTool(MapEditorTool.PIN);
        }}
        onAttachPinToNode={handleAttachPinToNode}
        onBulkAttachUnlinked={handleBulkAttachUnlinked}
        onMovePin={handleMovePin}
        onDeletePin={handleDeletePin}
        onSelectTerritory={handleSelectTerritoryForEdit}
        onDeleteTerritory={handleDeleteTerritory}
        onSelectRoute={handleOpenRouteEditor}
        onDeleteRoute={handleDeleteRoute}
      />

      <div className="min-w-0 space-y-2.5 lg:col-span-8">
        {/* Thanh công cụ nằm gọn ngay TRÊN bản đồ — không bao giờ đè nút +/- của Leaflet */}
        <MapEditorToolbar
          tool={tool}
          lockedForEditor={lockedForEditor}
          selectedNodeTitle={selectedNode?.title ?? null}
          placeQuery={placeQuery}
          placeResults={placeResults}
          tilePreset={tilePreset}
          showRoute={showRoute}
          isExpanded={isExpanded}
          onSelectView={() => {
            setTool(MapEditorTool.VIEW);
            setEditingPinId(null);
            setEditingTerritory(null);
            resetTerritoryDraft();
            setPendingRouteFromPinId(null);
            setRouteForm(null);
          }}
          onStartPin={() => {
            setEditingPinId(null);
            setEditingTerritory(null);
            resetTerritoryDraft();
            setPendingRouteFromPinId(null);
            setRouteForm(null);
            setForm(createPinFormForNode(selectedNode, timelineStatus));
            setTool(MapEditorTool.PIN);
          }}
          onStartTerritory={() => {
            setEditingTerritory(null);
            resetTerritoryDraft();
            setPendingRouteFromPinId(null);
            setRouteForm(null);
            setInitialTerritoryNodeId(selectedNode?.id ?? null);
            setTerritoryCardKey((k) => k + 1);
            setSelectedProvinceIds(new Set());
            setTool(MapEditorTool.TERRITORY);
          }}
          onStartRoute={() => {
            setEditingPinId(null);
            setEditingTerritory(null);
            resetTerritoryDraft();
            setPendingRouteFromPinId(null);
            setRouteForm(null);
            setTool(MapEditorTool.ROUTE);
          }}
          onPlaceQueryChange={setPlaceQuery}
          onSearchPlace={handleSearchPlace}
          onPickPlaceResult={(item) => {
            setForm((p) => ({
              ...p,
              title: p.title.trim() ? p.title : item.displayName.split(',')[0].trim(),
              latitude: String(Number(item.lat.toFixed(5))),
              longitude: String(Number(item.lng.toFixed(5))),
              coordsConfirmed: true,
            }));
            setViewCenter({ lat: item.lat, lng: item.lng, zoom: 10 });
            setTool(MapEditorTool.PIN);
            setPlaceResults([]);
          }}
          onOpenPreview={() => setPreviewOpen(true)}
          onSelectTilePreset={setTilePreset}
          onToggleShowRoute={setShowRoute}
          onResetView={() => {
            setViewCenter({ lat: DEFAULT_CENTER_LAT, lng: DEFAULT_CENTER_LNG, zoom: DEFAULT_ZOOM });
            setResetTick((t) => t + 1);
          }}
          onToggleExpanded={() => setIsExpanded((prev) => !prev)}
        />

        {showRouteBanner && (
          <RouteModeBanner
            pendingFromPin={pendingFromPin}
            onClearPending={() => setPendingRouteFromPinId(null)}
            onExitRouteMode={() => {
              setPendingRouteFromPinId(null);
              setRouteForm(null);
              setTool(MapEditorTool.VIEW);
            }}
          />
        )}

        {/* Khung bản đồ + thẻ nổi bên góc phải */}
        <div className="relative space-y-2.5 lg:space-y-0">
          <AntiqueLeafletCanvas
            key={resetTick}
            centerLat={viewCenter.lat}
            centerLng={viewCenter.lng}
            zoom={viewCenter.zoom}
            tilePreset={tilePreset}
            pins={canvasPins}
            territories={canvasTerritories}
            routeEdges={canvasRouteEdges}
            pendingRouteFromPinId={pendingRouteFromPinId}
            activeRouteEdgeId={routeForm?.id ?? null}
            onSelectRouteEdge={handleSelectRouteEdge}
            selectableProvinces={selectableForCanvas}
            selectedProvinceIds={selectedProvinceIds}
            activePinId={activeCanvasPinId}
            showRoute={showRoute}
            editable={canvasEditable}
            freehandDrawActive={freehandDrawActive}
            onFreehandStrokeComplete={handleFreehandStrokeComplete}
            flyToMinZoom={7}
            scrollWheelZoom={true}
            focusBounds={focusBounds}
            focusTrigger={focusTrigger}
            heightClass={isExpanded ? 'h-[calc(100vh-120px)] min-h-[540px]' : 'h-[600px]'}
            onMapClick={handleCanvasMapClick}
            onToggleProvince={handleToggleProvince}
            onSelectPin={handleCanvasSelectPin}
          />

          {tool === MapEditorTool.PIN && (
            <div className={FLOATING_CARD_WRAP_CLASS}>
              <TimelinePinFormCard
                form={form}
                onChange={setForm}
                editingPinId={editingPinId}
                lockedForEditor={lockedForEditor}
                saving={saving}
                nodeOptions={nodeOptions}
                onPickNodeKey={(nodeKey) => {
                  const node = timelineNodes.find((n) => n.key === nodeKey);
                  if (!node) return;
                  setForm((p) => ({
                    ...p,
                    title: node.title,
                    timeLabel: formatNodeDate(node),
                    timelineNodeId: node.id ?? null,
                    summary: node.description ?? '',
                    articles: node.firstArticle
                      ? [{ id: node.firstArticle.id, title: node.firstArticle.title }]
                      : [],
                  }));
                }}
                onClose={() => {
                  setEditingPinId(null);
                  setTool(MapEditorTool.VIEW);
                }}
                onSave={handleSavePin}
              />
            </div>
          )}

          {tool === MapEditorTool.TERRITORY && (
            <div className={FLOATING_CARD_WRAP_CLASS}>
              <TimelineTerritoryFloatingCard
                key={territoryCardKey}
                editingItem={editingTerritory}
                saving={saving}
                lockedForEditor={lockedForEditor}
                boundaryScope={boundaryScope}
                onBoundaryScopeChange={(next) => {
                  setBoundaryScope(next);
                  setViewCenter(
                    next === BoundaryCatalogScope.WORLD
                      ? { lat: 20.0, lng: 75.0, zoom: 3 }
                      : { lat: DEFAULT_CENTER_LAT, lng: DEFAULT_CENTER_LNG, zoom: DEFAULT_ZOOM },
                  );
                }}
                provinces={provinces}
                worldCountries={worldCountries}
                provincesLoading={provincesLoading}
                nodeOptions={nodeOptions}
                initialNodeId={initialTerritoryNodeId}
                selectedProvinceIds={selectedProvinceIds}
                focusSelectedOnly={focusSelectedOnly}
                onToggleFocusSelectedOnly={setFocusSelectedOnly}
                onFocusItem={(item) => {
                  if (item.scope && item.scope !== boundaryScope) setBoundaryScope(item.scope);
                  triggerFocusBounds(computeGeoJsonBounds(item.feature));
                }}
                onFocusSelected={handleFocusSelected}
                onToggleProvince={handleToggleProvince}
                onToggleRegion={handleToggleRegion}
                onClearProvinces={() => setSelectedProvinceIds(new Set())}
                drawMode={territoryDrawMode}
                onToggleDrawMode={handleToggleDrawMode}
                freehandPanMode={freehandPanMode}
                onToggleFreehandPanMode={handleToggleFreehandPanMode}
                onRedrawFreehand={handleRedrawFreehand}
                drawnGeoJson={drawnGeoJson}
                onClearDrawnGeoJson={() => setDrawnGeoJson(null)}
                onSaveTerritory={handleSaveTerritory}
                onClose={() => {
                  setEditingTerritory(null);
                  setSelectedProvinceIds(new Set());
                  resetTerritoryDraft();
                  setTool(MapEditorTool.VIEW);
                }}
              />
            </div>
          )}

          {tool === MapEditorTool.ROUTE && routeForm && (
            <div className={FLOATING_CARD_WRAP_CLASS}>
              <TimelineRouteFormCard
                form={routeForm}
                onChange={setRouteForm}
                pins={pins}
                nodeOptions={nodeOptions}
                lockedForEditor={lockedForEditor}
                saving={saving}
                onSave={handleSaveRoute}
                onDelete={routeForm.id ? handleDeleteActiveRoute : undefined}
                onClose={() => {
                  setRouteForm(null);
                  setPendingRouteFromPinId(null);
                  setTool(MapEditorTool.VIEW);
                }}
              />
            </div>
          )}
        </div>
      </div>

      <PinPreviewModal
        open={previewOpen}
        pins={displayPins.length > 0 ? displayPins.map(toPreviewPinData) : pins.map(toPreviewPinData)}
        initialPinId={editingPinId}
        timelineStatus={timelineStatus}
        onClose={() => setPreviewOpen(false)}
      />
    </div>
  );
}
