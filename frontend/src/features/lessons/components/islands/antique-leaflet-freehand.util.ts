import L from 'leaflet';
import type { MapPinItem } from '../../types/block-builder.types';
import {
  computeBearingDeg,
  isValidGeoCoord,
} from '../../utils/antique-map.strategy';
import { isLeafletMapReady } from './antique-leaflet-pins.util';

const MAX_OFFSCREEN_INDICATORS = 3;
const COMPASS_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'] as const;
const DRAFT_POLYGON_STROKE_COLOR = '#7A1F24';
const DRAFT_POLYGON_DASH_ARRAY = '6 4';
const DRAFT_POLYGON_ORIGIN_FILL_COLOR = '#FFFBF2';
const DRAFT_POLYGON_VERTEX_STROKE_COLOR = '#FFFFFF';
const DRAFT_POLYGON_POLYLINE_WEIGHT = 2;
const DRAFT_POLYGON_FILL_WEIGHT = 1.5;
const DRAFT_POLYGON_FILL_OPACITY = 0.18;
const DRAFT_POLYGON_ORIGIN_RADIUS = 6;
const DRAFT_POLYGON_ORIGIN_WEIGHT = 2.5;
const DRAFT_POLYGON_VERTEX_RADIUS = 4.5;
const DRAFT_POLYGON_VERTEX_WEIGHT = 1.5;
const PRIMARY_POINTER_BUTTON = 0;
const MIN_FREEHAND_SAMPLE_PX = 6;
const MIN_FREEHAND_POINTS = 3;
const FREEHAND_COORD_SCALE = 100000;
const FREEHAND_CONTROL_SELECTOR = '.leaflet-control';
const FREEHAND_PREVIEW_WEIGHT = 2.5;
const FREEHAND_PREVIEW_OPACITY = 0.92;

export interface OffscreenIndicatorItem {
  readonly id: string;
  readonly label: string;
  readonly lat: number;
  readonly lng: number;
  readonly arrow: string;
}

function bearingToCompassArrow(bearingDeg: number): string {
  const sector = Math.round(bearingDeg / 45) % COMPASS_ARROWS.length;
  return COMPASS_ARROWS[sector] ?? '→';
}

export function computeOffscreenIndicators(
  map: L.Map,
  pins: readonly MapPinItem[],
): OffscreenIndicatorItem[] {
  const geoPins = pins.filter((p) => isValidGeoCoord(p.lat, p.lng));
  if (geoPins.length < 2 || !isLeafletMapReady(map)) return [];
  let bounds: L.LatLngBounds;
  let center: L.LatLng;
  try {
    bounds = map.getBounds();
    center = map.getCenter();
  } catch {
    return [];
  }
  const result: OffscreenIndicatorItem[] = [];

  for (const pin of geoPins) {
    const lat = pin.lat as number;
    const lng = pin.lng as number;
    if (bounds.contains([lat, lng])) continue;
    const bearing = computeBearingDeg([center.lat, center.lng], [lat, lng]);
    result.push({
      id: pin.id,
      label: pin.label || 'Địa điểm',
      lat,
      lng,
      arrow: bearingToCompassArrow(bearing),
    });
    if (result.length >= MAX_OFFSCREEN_INDICATORS) break;
  }

  return result;
}

export function renderDraftPolygonPreview(
  group: L.LayerGroup,
  points: readonly [number, number][],
): void {
  group.clearLayers();
  const validPoints = points.filter(([lat, lng]) => isValidGeoCoord(lat, lng));
  if (validPoints.length === 0) return;

  const latLngs: L.LatLngExpression[] = validPoints.map(([lat, lng]) => [lat, lng]);

  if (latLngs.length >= 2) {
    L.polyline(latLngs, {
      color: DRAFT_POLYGON_STROKE_COLOR,
      weight: DRAFT_POLYGON_POLYLINE_WEIGHT,
      dashArray: DRAFT_POLYGON_DASH_ARRAY,
      interactive: false,
    }).addTo(group);
  }

  if (latLngs.length >= 3) {
    L.polygon(latLngs, {
      color: DRAFT_POLYGON_STROKE_COLOR,
      fillColor: DRAFT_POLYGON_STROKE_COLOR,
      fillOpacity: DRAFT_POLYGON_FILL_OPACITY,
      weight: DRAFT_POLYGON_FILL_WEIGHT,
      dashArray: DRAFT_POLYGON_DASH_ARRAY,
      interactive: false,
    }).addTo(group);
  }

  for (let i = 0; i < validPoints.length; i += 1) {
    const isOrigin = i === 0;
    L.circleMarker(validPoints[i], {
      radius: isOrigin ? DRAFT_POLYGON_ORIGIN_RADIUS : DRAFT_POLYGON_VERTEX_RADIUS,
      fillColor: isOrigin ? DRAFT_POLYGON_ORIGIN_FILL_COLOR : DRAFT_POLYGON_STROKE_COLOR,
      fillOpacity: 1,
      color: isOrigin ? DRAFT_POLYGON_STROKE_COLOR : DRAFT_POLYGON_VERTEX_STROKE_COLOR,
      weight: isOrigin ? DRAFT_POLYGON_ORIGIN_WEIGHT : DRAFT_POLYGON_VERTEX_WEIGHT,
      interactive: false,
    }).addTo(group);
  }
}

interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

interface FreehandStrokeState {
  pointerId: number | null;
  lastPoint: ScreenPoint | null;
  points: [number, number][];
  polyline: L.Polyline | null;
}

function getRelativePointerPoint(container: HTMLElement, e: PointerEvent): ScreenPoint {
  const rect = container.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function toRoundedLatLng(map: L.Map, point: ScreenPoint): [number, number] {
  const latlng = map.containerPointToLatLng(L.point(point.x, point.y));
  return [
    Math.round(latlng.lat * FREEHAND_COORD_SCALE) / FREEHAND_COORD_SCALE,
    Math.round(latlng.lng * FREEHAND_COORD_SCALE) / FREEHAND_COORD_SCALE,
  ];
}

function isIgnoredFreehandTarget(target: EventTarget | null): boolean {
  return Boolean((target as HTMLElement | null)?.closest(FREEHAND_CONTROL_SELECTOR));
}

function safeSetPointerCapture(container: HTMLElement, pointerId: number): void {
  try {
    container.setPointerCapture?.(pointerId);
  } catch {
    // Ignore capture errors on synthetic or cancelled pointers.
  }
}

function safeReleasePointerCapture(container: HTMLElement, pointerId: number): void {
  try {
    if (
      typeof container.hasPointerCapture === 'function' &&
      !container.hasPointerCapture(pointerId)
    ) {
      return;
    }
    container.releasePointerCapture?.(pointerId);
  } catch {
    // Ignore release errors when pointer capture is already lost.
  }
}

function clearFreehandPreview(group: L.LayerGroup | null, state: FreehandStrokeState): void {
  state.polyline = null;
  group?.clearLayers();
}

function updateFreehandPreview(group: L.LayerGroup | null, state: FreehandStrokeState): void {
  if (!group) return;
  if (!state.polyline) {
    group.clearLayers();
    state.polyline = L.polyline(state.points, {
      color: DRAFT_POLYGON_STROKE_COLOR,
      weight: FREEHAND_PREVIEW_WEIGHT,
      opacity: FREEHAND_PREVIEW_OPACITY,
      dashArray: DRAFT_POLYGON_DASH_ARRAY,
      interactive: false,
    }).addTo(group);
    return;
  }
  state.polyline.setLatLngs(state.points);
}

export function resolveWrapperCursorClass(freehandDrawActive: boolean, editable: boolean): string {
  if (freehandDrawActive) return 'select-none touch-none cursor-crosshair';
  if (editable) return 'cursor-crosshair';
  return '';
}

export function attachFreehandDrawHandlers(
  map: L.Map,
  getPreviewGroup: () => L.LayerGroup | null,
  onStrokeComplete: (points: readonly [number, number][]) => void,
): () => void {
  const container = map.getContainer();
  const state: FreehandStrokeState = {
    pointerId: null,
    lastPoint: null,
    points: [],
    polyline: null,
  };
  map.dragging.disable();

  const handlePointerDown = (e: PointerEvent) => {
    if (e.button !== PRIMARY_POINTER_BUTTON || isIgnoredFreehandTarget(e.target)) return;
    e.preventDefault();
    safeSetPointerCapture(container, e.pointerId);
    const point = getRelativePointerPoint(container, e);
    state.pointerId = e.pointerId;
    state.lastPoint = point;
    state.points = [toRoundedLatLng(map, point)];
    clearFreehandPreview(getPreviewGroup(), state);
    updateFreehandPreview(getPreviewGroup(), state);
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (state.pointerId !== e.pointerId || !state.lastPoint) return;
    const point = getRelativePointerPoint(container, e);
    const dist = Math.hypot(point.x - state.lastPoint.x, point.y - state.lastPoint.y);
    if (dist < MIN_FREEHAND_SAMPLE_PX) return;
    state.lastPoint = point;
    state.points.push(toRoundedLatLng(map, point));
    updateFreehandPreview(getPreviewGroup(), state);
  };

  const finishStroke = (e: PointerEvent) => {
    if (state.pointerId !== e.pointerId) return;
    const finishedPoints = state.points;
    state.pointerId = null;
    state.lastPoint = null;
    state.points = [];
    safeReleasePointerCapture(container, e.pointerId);
    clearFreehandPreview(getPreviewGroup(), state);
    if (finishedPoints.length >= MIN_FREEHAND_POINTS) {
      onStrokeComplete(finishedPoints);
    }
  };

  container.addEventListener('pointerdown', handlePointerDown);
  container.addEventListener('pointermove', handlePointerMove);
  container.addEventListener('pointerup', finishStroke);
  container.addEventListener('pointercancel', finishStroke);

  return () => {
    container.removeEventListener('pointerdown', handlePointerDown);
    container.removeEventListener('pointermove', handlePointerMove);
    container.removeEventListener('pointerup', finishStroke);
    container.removeEventListener('pointercancel', finishStroke);
    if (state.pointerId !== null) {
      safeReleasePointerCapture(container, state.pointerId);
      state.pointerId = null;
    }
    state.lastPoint = null;
    state.points = [];
    clearFreehandPreview(getPreviewGroup(), state);
    if (container.isConnected) {
      map.dragging.enable();
    }
  };
}
