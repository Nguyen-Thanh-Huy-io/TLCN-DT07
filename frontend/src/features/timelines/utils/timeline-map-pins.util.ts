import {
  MapPinKind,
  MapRouteLinePattern,
  MapRouteStyle,
  type MapPinItem,
  type MapRouteEdge,
} from '@/features/lessons/types/block-builder.types';
import { ROUTE_COLOR_PRESETS } from '@/features/lessons/utils/antique-map.strategy';
import {
  TIMELINE_MAP_PIN_PRECISION,
  TimelineMapPinKind,
  type TimelineMapPinItem,
  type TimelineMapPinMetadata,
  type TimelineMapRouteItem,
  type TimelineMapTerritoryItem,
} from '@/services/entities/topic.service';
import type { TerritoryOverlayItem } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import type { GeoJsonObjectLike } from '@/features/historical-map/utils/territory-geojson.util';
import type { ContentStatusValue } from '@/services/entities/article.service';
import { ContentStatus } from '@/constants/enums';
import {
  MAX_LINKED_ARTICLES,
  type PinFormState,
  type PinLinkedArticle,
} from '../components/TimelinePinFormCard';
import type { RouteFormState } from '../components/TimelineRouteFormCard';
import {
  BoundaryCatalogScope,
  type ProvinceFeatureItem,
} from '@/features/historical-map/utils/province-picker.util';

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

export enum MapEditorTool {
  VIEW = 'VIEW',
  PIN = 'PIN',
  TERRITORY = 'TERRITORY',
  ROUTE = 'ROUTE',
}

export enum PinQualityFilter {
  ALL = 'ALL',
  MISSING_SOURCE = 'MISSING_SOURCE',
  MISSING_DATE = 'MISSING_DATE',
  UNLINKED = 'UNLINKED',
}

export enum ToolbarMenu {
  NONE = 'NONE',
  ADD = 'ADD',
  DISPLAY = 'DISPLAY',
}

export interface PinQualityStats {
  readonly missingSource: number;
  readonly missingDate: number;
  readonly missingNode: number;
}

export const DEFAULT_CENTER_LAT = 16.05;
export const DEFAULT_CENTER_LNG = 106.8;
export const DEFAULT_ZOOM = 6;
export const DRAFT_PREVIEW_ID = '__draft_pin__';
export const DRAFT_TERRITORY_PREVIEW_ID = '__draft_territory__';
export const DRAFT_TERRITORY_STROKE = '#7A1F24';
export const DRAFT_TERRITORY_FILL = '#E89B73';
export const DRAFT_TERRITORY_OPACITY = 0.35;
export const RETRY_ERROR_MSG = 'Vui lòng thử lại.';
export const TOOL_BTN_BASE =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition';
export const TOOL_BTN_ACTIVE = 'bg-[#7A1F24] text-white shadow-xs';
export const TOOL_BTN_IDLE = 'text-slate-700 hover:bg-slate-100';
export const LAYER_ITEM_ACTIVE = 'border-[#7A1F24]/50 bg-[#FBECEB]/60';
export const LAYER_ITEM_IDLE = 'border-slate-200/80 bg-slate-50/70';
export const FLOATING_CARD_WRAP_CLASS =
  'min-w-0 max-w-full lg:absolute lg:right-3 lg:top-3 lg:z-[500] lg:w-[380px] lg:max-w-[calc(100%-24px)]';

const SAFE_EXTERNAL_PROTOCOLS = new Set(['https:', 'http:']);
const TERRITORY_HYDRATION_SEP = '::';

export function resolvePinDisplayTime(
  pin: Pick<TimelineMapPinItem, 'metadata'>,
): string | null {
  return pin.metadata?.timeLabel?.trim() || null;
}

export function normalizePinArticles(
  articles: readonly PinLinkedArticle[],
): PinLinkedArticle[] {
  const seen = new Set<string>();
  const result: PinLinkedArticle[] = [];
  for (const art of articles) {
    const id = art.id.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push({
      id,
      title: art.title,
      ...(art.status ? { status: art.status } : {}),
    });
    if (result.length >= MAX_LINKED_ARTICLES) break;
  }
  return result;
}

export function resolveInitialPinArticles(pin: TimelineMapPinItem): PinLinkedArticle[] {
  if (pin.articles && pin.articles.length > 0) {
    return normalizePinArticles(
      pin.articles.map((art) => ({
        id: art.id,
        title: art.title,
        ...(art.status ? { status: art.status } : {}),
      })),
    );
  }
  if (pin.article) {
    return [
      {
        id: pin.article.id,
        title: pin.article.title,
        ...(pin.article.status ? { status: pin.article.status } : {}),
      },
    ];
  }
  return [];
}

export function formatNodeDate(node: TimelineNodeReference): string {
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

export function buildNodeOptionLabel(node: TimelineNodeReference): string {
  const dateLabel = formatNodeDate(node);
  return `${dateLabel ? `[${dateLabel}] ` : ''}${node.title}`;
}

export function createEmptyForm(timelineStatus?: ContentStatusValue): PinFormState {
  return {
    title: '',
    summary: '',
    latitude: '21.0285',
    longitude: '105.8542',
    pinKind: TimelineMapPinKind.LANDMARK,
    emoji: '',
    roleLabel: '',
    timeLabel: '',
    timelineNodeId: null,
    articles: [],
    isPublished: timelineStatus !== ContentStatus.DRAFT,
    coordsConfirmed: false,
    sourceText: '',
    sourceUrl: '',
    precision: TIMELINE_MAP_PIN_PRECISION.EXACT,
  };
}

export function createPinFormForNode(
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

export function resolvePinNodeId(pin: TimelineMapPinItem): string | null {
  return pin.timelineNodeId ?? pin.timelineNode?.id ?? null;
}

export function filterPinsByQuality(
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

export function buildPinMetadata(form: PinFormState): TimelineMapPinMetadata {
  const articleIds = normalizePinArticles(form.articles).map((art) => art.id);
  return {
    sourceText: form.sourceText.trim() || null,
    sourceUrl: form.sourceUrl.trim() || null,
    precision: form.precision,
    roleLabel: form.roleLabel.trim() || null,
    timeLabel: form.timeLabel.trim() || null,
    emoji: form.emoji.trim() || null,
    articleIds,
  };
}

export function getSafeExternalUrl(rawUrl: string | null | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return SAFE_EXTERNAL_PROTOCOLS.has(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function computePinQualityStats(pins: readonly TimelineMapPinItem[]): PinQualityStats {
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

export function toCanvasPinKind(kind: TimelineMapPinKind): MapPinKind {
  if (kind === TimelineMapPinKind.CAPITAL) return MapPinKind.CAPITAL;
  if (kind === TimelineMapPinKind.BATTLE) return MapPinKind.BATTLE;
  if (kind === TimelineMapPinKind.HERITAGE) return MapPinKind.HERITAGE;
  if (kind === TimelineMapPinKind.PROVINCE) return MapPinKind.PROVINCE;
  return MapPinKind.LANDMARK;
}

export function resolvePinNodeBadge(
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

export function resolveAttachTargetNode(
  selectedNode: TimelineNodeReference | null,
  timelineNodes: readonly TimelineNodeReference[],
): TimelineNodeReference | null {
  if (selectedNode?.id) return selectedNode;
  return timelineNodes.find((n) => Boolean(n.id)) ?? null;
}

export function pinToForm(pin: TimelineMapPinItem): PinFormState {
  const meta = pin.metadata;
  return {
    title: pin.title,
    summary: pin.summary ?? '',
    latitude: String(pin.latitude),
    longitude: String(pin.longitude),
    pinKind: pin.pinKind,
    emoji: meta?.emoji?.trim() ?? '',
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
  };
}

export function routeToForm(route: TimelineMapRouteItem): RouteFormState {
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

export function resolveCanvasActivePinId(params: {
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

export function toCanvasRouteEdges(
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

export function findMatchingPins(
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

export function computeAverageCenter(pins: readonly TimelineMapPinItem[]) {
  if (pins.length === 0) {
    return { lat: DEFAULT_CENTER_LAT, lng: DEFAULT_CENTER_LNG, zoom: DEFAULT_ZOOM };
  }
  const lat = pins.reduce((s, p) => s + p.latitude, 0) / pins.length;
  const lng = pins.reduce((s, p) => s + p.longitude, 0) / pins.length;
  return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)), zoom: pins.length === 1 ? 9 : 6 };
}

export function resolveVisibleBoundaries(params: {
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

export function resolveTerritoryBoundaryScope(
  rawScope: TimelineMapTerritoryItem['boundaryScope'],
): BoundaryCatalogScope | null {
  if (rawScope === BoundaryCatalogScope.VIETNAM) return BoundaryCatalogScope.VIETNAM;
  if (rawScope === BoundaryCatalogScope.WORLD) return BoundaryCatalogScope.WORLD;
  return null;
}

export function getTerritoryHydrationKey(territory: TimelineMapTerritoryItem): string | null {
  if (territory.geoJson) return null;
  const scope = resolveTerritoryBoundaryScope(territory.boundaryScope);
  if (!scope || !territory.boundaryIds?.length) return null;
  return `${territory.id}${TERRITORY_HYDRATION_SEP}${scope}${TERRITORY_HYDRATION_SEP}${territory.boundaryIds.join(',')}`;
}

export function resolveCanvasEditable(params: {
  lockedForEditor: boolean;
  tool: MapEditorTool;
  territoryDrawMode: boolean;
  freehandPanMode: boolean;
}): boolean {
  if (params.lockedForEditor) return false;
  if (params.tool === MapEditorTool.PIN) return true;
  return params.tool === MapEditorTool.TERRITORY && params.territoryDrawMode && !params.freehandPanMode;
}

export function buildCanvasPins(params: {
  pins: readonly TimelineMapPinItem[];
  editingPinId: string | null;
  tool: MapEditorTool;
  hasValidDraftCoords: boolean;
  parsedLat: number;
  parsedLng: number;
  form: PinFormState;
}): MapPinItem[] {
  const items: MapPinItem[] = params.pins.map((p) => {
    const isEditing = p.id === params.editingPinId;
    return {
      id: p.id,
      label: isEditing ? params.form.title.trim() || p.title : p.title,
      yearText: isEditing
        ? params.form.timeLabel.trim() || undefined
        : resolvePinDisplayTime(p) ?? undefined,
      kind: isEditing
        ? toCanvasPinKind(params.form.pinKind)
        : toCanvasPinKind(p.pinKind),
      emoji: isEditing
        ? params.form.emoji.trim() || null
        : p.metadata?.emoji?.trim() || null,
      lat: isEditing && params.hasValidDraftCoords ? params.parsedLat : p.latitude,
      lng: isEditing && params.hasValidDraftCoords ? params.parsedLng : p.longitude,
      description: p.summary ?? undefined,
    };
  });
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
      emoji: params.form.emoji.trim() || null,
      lat: params.parsedLat,
      lng: params.parsedLng,
    });
  }
  return items;
}

export function buildCanvasTerritories(params: {
  hydratedTerritories: readonly TimelineMapTerritoryItem[];
  selectedNodeId?: string;
  tool: MapEditorTool;
  drawnGeoJson: GeoJsonObjectLike | null;
  editingTerritory: TimelineMapTerritoryItem | null;
}): TerritoryOverlayItem[] {
  const scoped = params.selectedNodeId
    ? params.hydratedTerritories.filter(
        (t) => !t.timelineNodeId || t.timelineNodeId === params.selectedNodeId,
      )
    : params.hydratedTerritories;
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
  if (params.tool === MapEditorTool.TERRITORY && params.drawnGeoJson) {
    overlays.push({
      id: DRAFT_TERRITORY_PREVIEW_ID,
      name: params.editingTerritory?.name?.trim() || 'Vùng đang vẽ',
      subtitle: 'Chưa lưu',
      strokeColor: params.editingTerritory?.strokeColor ?? DRAFT_TERRITORY_STROKE,
      fillColor: params.editingTerritory?.fillColor ?? DRAFT_TERRITORY_FILL,
      fillOpacity: params.editingTerritory?.fillOpacity ?? DRAFT_TERRITORY_OPACITY,
      dashed: true,
      geoJson: params.drawnGeoJson,
    });
  }
  return overlays;
}
