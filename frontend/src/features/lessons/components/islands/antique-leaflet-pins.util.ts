import L from 'leaflet';
import {
  MapPinKind,
  MapRouteStyle,
  MapTilePreset,
  type MapPinItem,
  type MapRouteEdge,
} from '../../types/block-builder.types';
import {
  MAP_PIN_KIND_META,
  getMapPinInnerIconSvg,
  isValidGeoCoord,
} from '../../utils/antique-map.strategy';

export interface TerritoryOverlayItem {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly strokeColor: string;
  readonly fillColor: string;
  readonly fillOpacity?: number;
  readonly dashed?: boolean;
  readonly labelLat?: number | null;
  readonly labelLng?: number | null;
  readonly polygon?: readonly (readonly [number, number])[];
  readonly geoJson?: unknown;
}

export interface SelectableProvinceOverlay {
  readonly id: string;
  readonly name: string;
  readonly feature: unknown;
}

export interface AntiqueLeafletCanvasProps {
  centerLat: number;
  centerLng: number;
  zoom: number;
  tilePreset: MapTilePreset;
  pins: readonly MapPinItem[];
  territories?: readonly TerritoryOverlayItem[];
  compareSplit?: {
    readonly leftTerritories: readonly TerritoryOverlayItem[];
    readonly rightTerritories: readonly TerritoryOverlayItem[];
    readonly splitPercent: number; // 0..100
  } | null;
  selectableProvinces?: readonly SelectableProvinceOverlay[];
  selectedProvinceIds?: ReadonlySet<string>;
  activePinId: string | null;
  showRoute: boolean;
  routeStyle?: MapRouteStyle;
  routeEdges?: readonly MapRouteEdge[];
  pendingRouteFromPinId?: string | null;
  activeRouteEdgeId?: string | null;
  showStepNumbers?: boolean;
  activePinLabelOnly?: boolean;
  autoLabelsMinZoom?: number;
  hideOverlappingTerritoryLabels?: boolean;
  safeBottomInsetPx?: number;
  enableClustering?: boolean;
  showOffscreenIndicators?: boolean;
  editable?: boolean;
  freehandDrawActive?: boolean;
  draftPolygonPoints?: readonly [number, number][];
  heightClass?: string;
  frameless?: boolean;
  flyToMinZoom?: number;
  scrollWheelZoom?: boolean;
  focusBounds?: readonly [readonly [number, number], readonly [number, number]] | null;
  focusTrigger?: number;
  focusMaxZoom?: number;
  focusPadding?: {
    readonly topLeft?: readonly [number, number];
    readonly bottomRight?: readonly [number, number];
  };
  onSelectPin?: (pinId: string) => void;
  onSelectRouteEdge?: (edgeId: string) => void;
  onToggleProvince?: (provinceId: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  onViewportChange?: (lat: number, lng: number, zoom: number) => void;
  onFreehandStrokeComplete?: (points: readonly [number, number][]) => void;
}

export const TERRITORIES_PANE_NAME = 'territories';
export const TERRITORIES_PANE_Z_INDEX = '380';
export const COMPARE_LEFT_PANE_NAME = 'compareLeftPane';
export const COMPARE_RIGHT_PANE_NAME = 'compareRightPane';
export const COMPARE_PANE_Z_INDEX = '385';
export const ROUTE_ARROW_Z_INDEX_OFFSET = -100;
export const DIMMED_ROUTE_OPACITY = 0.32;
export const DIMMED_ROUTE_ARROW_OPACITY = 0.38;
export const WORLD_MAX_BOUNDS: L.LatLngBoundsExpression = [
  [-85, -180],
  [85, 180],
];
export const EMPTY_DRAFT_POLYGON_POINTS: readonly [number, number][] = [];

const MIN_LABEL_DISTANCE_PX = 85;
const PIN_LABEL_FLIP_RIGHT_MARGIN_PX = 155;
const CLUSTER_MIN_PINS = 6;
const CLUSTER_RADIUS_PX = 36;
const SAFE_HEX_COLOR_REGEX = /^#[0-9a-fA-F]{3,8}$/;
const DEFAULT_SAFE_ROUTE_COLOR = '#7A1F24';

export interface IndexedGeoPin {
  readonly pin: MapPinItem;
  readonly index: number;
  readonly lat: number;
  readonly lng: number;
}

export interface PinCluster {
  readonly items: readonly IndexedGeoPin[];
  readonly centerLat: number;
  readonly centerLng: number;
}

export interface SinglePinRenderOptions {
  readonly activePinId: string | null;
  readonly pendingRouteFromPinId: string | null;
  readonly labeledPinIds: ReadonlySet<string>;
  readonly showStepNumbers: boolean;
  readonly flipLabelLeft?: (lat: number, lng: number) => boolean;
  readonly onSelectPin: (pinId: string) => void;
}

export interface RouteInlineLabelEntry {
  readonly edgeId: string;
  readonly pos: [number, number];
  readonly text: string;
  readonly color: string;
  readonly segStart: [number, number];
  readonly segEnd: [number, number];
  readonly onSelectRouteEdge?: (edgeId: string) => void;
}

export type RegisterRouteLabelFn = (entry: RouteInlineLabelEntry, flushNow: boolean) => void;

export interface ExplicitEdgeRenderOptions {
  readonly activeRouteEdgeId: string | null;
  readonly interactive: boolean;
  readonly animate: boolean;
  readonly onSelectRouteEdge?: (edgeId: string) => void;
  readonly onRegisterLabel?: RegisterRouteLabelFn;
}

export interface RouteArrowOptions {
  readonly pos: [number, number];
  readonly bearingDeg: number;
  readonly color: string;
  readonly animated?: boolean;
  readonly dimmed?: boolean;
  readonly edgeId?: string;
  readonly tooltipText?: string;
  readonly onSelectRouteEdge?: (edgeId: string) => void;
}

export function sanitizeHexColor(raw?: string | null, fallback = DEFAULT_SAFE_ROUTE_COLOR): string {
  const trimmed = raw?.trim() ?? '';
  return SAFE_HEX_COLOR_REGEX.test(trimmed) ? trimmed : fallback;
}

export function escapeMarkerText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const EMOJI_CANVAS_SIZE = 64;
const EMOJI_FONT_STACKS = [
  '44px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif',
  '44px sans-serif',
] as const;
const EMOJI_DATA_URL_CACHE = new Map<string, string | null>();

function hasVisibleCanvasPixel(ctx: CanvasRenderingContext2D): boolean {
  const { data } = ctx.getImageData(0, 0, EMOJI_CANVAS_SIZE, EMOJI_CANVAS_SIZE);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] > 0) return true;
  }
  return false;
}

export function renderEmojiToDataUrl(emoji: string): string | null {
  if (typeof document === 'undefined') return null;
  if (EMOJI_DATA_URL_CACHE.has(emoji)) return EMOJI_DATA_URL_CACHE.get(emoji) ?? null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = EMOJI_CANVAS_SIZE;
    canvas.height = EMOJI_CANVAS_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1f2a2b';
    for (const font of EMOJI_FONT_STACKS) {
      ctx.clearRect(0, 0, EMOJI_CANVAS_SIZE, EMOJI_CANVAS_SIZE);
      ctx.font = font;
      ctx.fillText(emoji, EMOJI_CANVAS_SIZE / 2, EMOJI_CANVAS_SIZE / 2 + 2);
      if (hasVisibleCanvasPixel(ctx)) {
        const url = canvas.toDataURL('image/png');
        const valid = url.startsWith('data:image/png;base64,') ? url : null;
        EMOJI_DATA_URL_CACHE.set(emoji, valid);
        return valid;
      }
    }
    EMOJI_DATA_URL_CACHE.set(emoji, null);
    return null;
  } catch {
    return null;
  }
}

export function buildPinSvgHtml(
  kind: MapPinKind,
  color: string,
  isActive: boolean,
  isPendingRoute: boolean,
  labelText?: string,
  stepNumber?: number,
  emoji?: string | null,
  flipLabelLeft = false,
): string {
  const safeLabel = labelText ? escapeMarkerText(labelText) : '';
  const trimmedEmoji = emoji?.trim() || '';
  const activeClass = isActive ? ' hisgo-map-pin-teardrop--active' : '';
  const emojiActiveClass = isActive ? ' hisgo-map-pin-emoji--active' : '';
  const pendingClass = isPendingRoute ? ' hisgo-map-pin--pending-route' : '';
  const labelSideClass = flipLabelLeft ? ' hisgo-map-pin-label--left' : '';
  const labelHtml = safeLabel
    ? `<span class="hisgo-map-pin-label${labelSideClass}">${safeLabel}</span>`
    : '';
  const stepHtml =
    stepNumber !== undefined
      ? `<span class="hisgo-map-pin-step">${stepNumber}</span>`
      : '';
  const innerContent = trimmedEmoji
    ? '<circle cx="15" cy="14.5" r="9" fill="#FFFFFF" fill-opacity="0.95"/>'
    : getMapPinInnerIconSvg(kind);
  const emojiDataUrl = trimmedEmoji ? renderEmojiToDataUrl(trimmedEmoji) : null;
  const emojiInnerHtml = emojiDataUrl
    ? `<img class="hisgo-map-pin-emoji-img" src="${emojiDataUrl}" alt="" width="15" height="15" draggable="false"/>`
    : escapeMarkerText(trimmedEmoji);
  const emojiHtml = trimmedEmoji
    ? `<span class="hisgo-map-pin-emoji${emojiActiveClass}" aria-hidden="true">${emojiInnerHtml}</span>`
    : '';
  const safeColor = sanitizeHexColor(color);
  return [
    `<div class="hisgo-map-pin-wrap${pendingClass}">`,
    `<svg class="hisgo-map-pin-teardrop${activeClass}" width="30" height="38" viewBox="0 0 30 38" fill="none" aria-hidden="true">`,
    `<path d="M15 1.5C7.82 1.5 2 7.32 2 14.5C2 23.4 13.1 34.4 14.35 35.6C14.72 35.95 15.28 35.95 15.65 35.6C16.9 34.4 28 23.4 28 14.5C28 7.32 22.18 1.5 15 1.5Z" fill="${safeColor}" stroke="#FFFFFF" stroke-width="2"/>`,
    innerContent,
    '</svg>',
    emojiHtml,
    stepHtml,
    labelHtml,
    '</div>',
  ].join('');
}

function clusterGeoPins(
  map: L.Map,
  items: readonly IndexedGeoPin[],
): readonly PinCluster[] {
  const projected = items.map((item) => ({
    item,
    point: map.latLngToContainerPoint([item.lat, item.lng]),
  }));
  const visited = new Set<number>();
  const clusters: PinCluster[] = [];

  for (let i = 0; i < projected.length; i += 1) {
    if (visited.has(i)) continue;
    visited.add(i);
    const seed = projected[i];
    const groupItems: IndexedGeoPin[] = [seed.item];
    let sumLat = seed.item.lat;
    let sumLng = seed.item.lng;

    for (let j = i + 1; j < projected.length; j += 1) {
      if (visited.has(j)) continue;
      const candidate = projected[j];
      if (seed.point.distanceTo(candidate.point) <= CLUSTER_RADIUS_PX) {
        visited.add(j);
        groupItems.push(candidate.item);
        sumLat += candidate.item.lat;
        sumLng += candidate.item.lng;
      }
    }

    clusters.push({
      items: groupItems,
      centerLat: sumLat / groupItems.length,
      centerLng: sumLng / groupItems.length,
    });
  }

  return clusters;
}

function computeLabeledPinIds(
  map: L.Map,
  items: readonly IndexedGeoPin[],
  activePinId: string | null,
): Set<string> {
  const labeledIds = new Set<string>();
  if (items.length === 0) return labeledIds;
  if (items.length === 1) {
    labeledIds.add(items[0].pin.id);
    return labeledIds;
  }

  const labeledPoints: L.Point[] = [];
  const activeItem = activePinId ? items.find((entry) => entry.pin.id === activePinId) : undefined;
  if (activeItem) {
    labeledIds.add(activeItem.pin.id);
    labeledPoints.push(map.latLngToContainerPoint([activeItem.lat, activeItem.lng]));
  }

  for (const item of items) {
    if (item.pin.id === activePinId) continue;
    const pt = map.latLngToContainerPoint([item.lat, item.lng]);
    if (labeledPoints.every((other) => pt.distanceTo(other) >= MIN_LABEL_DISTANCE_PX)) {
      labeledIds.add(item.pin.id);
      labeledPoints.push(pt);
    }
  }

  return labeledIds;
}

function addSinglePinMarker(
  group: L.LayerGroup,
  item: IndexedGeoPin,
  options: SinglePinRenderOptions,
): void {
  const { pin, index, lat, lng } = item;
  const kind = pin.kind && MAP_PIN_KIND_META[pin.kind] ? pin.kind : MapPinKind.LANDMARK;
  const meta = MAP_PIN_KIND_META[kind];
  const isActive = pin.id === options.activePinId;
  const isPendingRoute = pin.id === options.pendingRouteFromPinId;
  const inlineLabel = isActive || options.labeledPinIds.has(pin.id) ? pin.label : undefined;
  const stepNumber = options.showStepNumbers ? index + 1 : undefined;
  const flipLeft = Boolean(options.flipLabelLeft?.(lat, lng));

  const marker = L.marker([lat, lng], {
    zIndexOffset: isActive || isPendingRoute ? 500 : 0,
    icon: L.divIcon({
      className: 'hisgo-map-pin-marker',
      html: buildPinSvgHtml(
        kind,
        meta.color,
        isActive,
        isPendingRoute,
        inlineLabel,
        stepNumber,
        pin.emoji,
        flipLeft,
      ),
      iconSize: [30, 38],
      iconAnchor: [15, 38],
    }),
    title: pin.label,
  });

  marker.on('click', (e: L.LeafletMouseEvent) => {
    L.DomEvent.stopPropagation(e);
    options.onSelectPin(pin.id);
  });

  const safeTitle = escapeMarkerText(pin.label || `Điểm ${index + 1}`);
  const safeYear = pin.yearText ? ` · ${escapeMarkerText(pin.yearText)}` : '';
  marker.bindTooltip(`${index + 1}. ${safeTitle}${safeYear}`, {
    direction: 'top',
    offset: [0, -34],
  });

  marker.addTo(group);
}

function addClusterMarker(
  group: L.LayerGroup,
  map: L.Map,
  cluster: PinCluster,
  activePinId: string | null,
): void {
  const hasActive =
    activePinId !== null && cluster.items.some((entry) => entry.pin.id === activePinId);
  const activeClass = hasActive ? ' hisgo-map-cluster-circle--active' : '';
  const marker = L.marker([cluster.centerLat, cluster.centerLng], {
    zIndexOffset: hasActive ? 450 : 200,
    icon: L.divIcon({
      className: 'hisgo-map-cluster-marker',
      html: `<div class="hisgo-map-cluster-circle${activeClass}">${cluster.items.length}</div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    }),
    title: `${cluster.items.length} địa điểm — bấm để phóng to`,
  });

  marker.on('click', (e: L.LeafletMouseEvent) => {
    L.DomEvent.stopPropagation(e);
    const bounds = L.latLngBounds(
      cluster.items.map((entry) => [entry.lat, entry.lng] as [number, number]),
    );
    map.flyToBounds(bounds, {
      padding: [48, 48],
      maxZoom: Math.min(18, map.getZoom() + 3),
      duration: 0.9,
      easeLinearity: 0.25,
    });
  });

  marker.bindTooltip(`Nhóm ${cluster.items.length} địa điểm (bấm để mở rộng)`, {
    direction: 'top',
    offset: [0, -18],
  });

  marker.addTo(group);
}

export function isLeafletMapReady(map: L.Map): boolean {
  const internalMap = map as L.Map & { _loaded?: boolean };
  if (!internalMap._loaded) return false;
  const container = map.getContainer?.();
  if (container && !container.isConnected) return false;
  return Boolean(map.getPane('mapPane'));
}

export function renderPinOverlayGroup(params: {
  map: L.Map;
  group: L.LayerGroup;
  pins: readonly MapPinItem[];
  activePinId: string | null;
  pendingRouteFromPinId: string | null;
  showStepNumbers: boolean;
  activePinLabelOnly: boolean;
  autoLabelsMinZoom?: number;
  enableClustering: boolean;
  onSelectPin: (pinId: string) => void;
}): void {
  const {
    map,
    group,
    pins,
    activePinId,
    pendingRouteFromPinId,
    showStepNumbers,
    activePinLabelOnly,
    autoLabelsMinZoom,
    enableClustering,
    onSelectPin,
  } = params;
  group.clearLayers();

  const geoPins: IndexedGeoPin[] = pins
    .filter((p) => isValidGeoCoord(p.lat, p.lng))
    .map((pin, index) => ({
      pin,
      index,
      lat: pin.lat as number,
      lng: pin.lng as number,
    }));

  const showOnlyActiveLabel =
    activePinLabelOnly &&
    (autoLabelsMinZoom === undefined || map.getZoom() < autoLabelsMinZoom);
  const shouldFlipLabelLeft = (lat: number, lng: number): boolean => {
    if (!isLeafletMapReady(map)) return false;
    const pt = map.latLngToContainerPoint([lat, lng]);
    const width = map.getSize().x;
    return width > 0 && pt.x > width - PIN_LABEL_FLIP_RIGHT_MARGIN_PX;
  };

  if (enableClustering && geoPins.length >= CLUSTER_MIN_PINS) {
    const clusters = clusterGeoPins(map, geoPins);
    const singleItems = clusters
      .filter((cluster) => cluster.items.length === 1)
      .map((cluster) => cluster.items[0]);
    const pinOptions: SinglePinRenderOptions = {
      activePinId,
      pendingRouteFromPinId,
      labeledPinIds: showOnlyActiveLabel
        ? new Set<string>()
        : computeLabeledPinIds(map, singleItems, activePinId),
      showStepNumbers,
      flipLabelLeft: shouldFlipLabelLeft,
      onSelectPin,
    };
    for (const cluster of clusters) {
      if (cluster.items.length > 1) {
        addClusterMarker(group, map, cluster, activePinId);
      } else {
        addSinglePinMarker(group, cluster.items[0], pinOptions);
      }
    }
    return;
  }

  const pinOptions: SinglePinRenderOptions = {
    activePinId,
    pendingRouteFromPinId,
    labeledPinIds: showOnlyActiveLabel
      ? new Set<string>()
      : computeLabeledPinIds(map, geoPins, activePinId),
    showStepNumbers,
    flipLabelLeft: shouldFlipLabelLeft,
    onSelectPin,
  };
  for (const item of geoPins) {
    addSinglePinMarker(group, item, pinOptions);
  }
}
