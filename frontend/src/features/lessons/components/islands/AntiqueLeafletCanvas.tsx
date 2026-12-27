'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPinKind,
  MapRouteLinePattern,
  MapRouteStyle,
  MapTilePreset,
  type MapPinItem,
  type MapRouteEdge,
} from '../../types/block-builder.types';
import {
  MAP_PIN_KIND_META,
  MAP_ROUTE_STYLE_META,
  MAP_TILE_CONFIGS,
  VIETNAM_SOVEREIGNTY_LABELS,
  buildContinuousRouteSegments,
  buildCurvedRoutePoints,
  computeBearingDeg,
  computeRouteAnimationDepths,
  getMapPinInnerIconSvg,
  isValidGeoCoord,
  slicePolylineByProgress,
} from '../../utils/antique-map.strategy';
import { createAndAttachBaseMapLayer } from '../../utils/leaflet-basemap.factory';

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

const TERRITORIES_PANE_NAME = 'territories';
const TERRITORIES_PANE_Z_INDEX = '380';
const COMPARE_LEFT_PANE_NAME = 'compareLeftPane';
const COMPARE_RIGHT_PANE_NAME = 'compareRightPane';
const COMPARE_PANE_Z_INDEX = '385';
const ROUTE_ARROW_Z_INDEX_OFFSET = -100;
const ROUTE_ANIM_DURATION_MS = 650;
const ROUTE_ANIM_STEP_DELAY_MS = 680;
const ROUTE_MOVE_END_FALLBACK_MS = 1500;
const ROUTE_LABEL_MIN_SEG_LENGTH_PX = 120;
const ROUTE_LABEL_MIN_CLEARANCE_PX = 48;
const MIN_LABEL_DISTANCE_PX = 85;
const DEFAULT_TERRITORY_FILL_OPACITY = 0.22;
const MAX_TERRITORY_FILL_OPACITY = 0.24;
const TERRITORY_STROKE_WEIGHT = 1.5;
const TERRITORY_LABEL_MIN_BOX_W = 68;
const TERRITORY_LABEL_MIN_BOX_H = 34;
const TERRITORY_LABEL_FONT_MIN_PX = 10;
const TERRITORY_LABEL_FONT_MAX_PX = 16;
const TERRITORY_LABEL_MAX_WIDTH_MIN_PX = 88;
const TERRITORY_LABEL_MAX_WIDTH_MAX_PX = 190;
const TERRITORY_LABEL_NUDGE_CLEARANCE_PX = 52;
const TERRITORY_LABEL_HARD_COLLISION_PX = 36;
const TERRITORY_LABEL_PEER_CLEARANCE_PX = 108;
const TERRITORY_LABEL_OVERVIEW_MAX_ZOOM = 5;
const TERRITORY_LABEL_OVERVIEW_MIN_BOX_W = 150;
const TERRITORY_LABEL_OVERVIEW_MAX_CHARS = 22;
const PIN_LABEL_FLIP_RIGHT_MARGIN_PX = 155;
const DIMMED_ROUTE_OPACITY = 0.32;
const DIMMED_ROUTE_ARROW_OPACITY = 0.38;
const TERRITORY_LABEL_BOX_PAD_PX = 16;
const TERRITORY_LABEL_NUDGE_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, -38],
  [0, 38],
  [-48, 0],
  [48, 0],
];
const WORLD_MAX_BOUNDS: L.LatLngBoundsExpression = [
  [-85, -180],
  [85, 180],
];
const CLUSTER_MIN_PINS = 6;
const CLUSTER_RADIUS_PX = 36;
const MAX_OFFSCREEN_INDICATORS = 3;
const COMPASS_ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'] as const;
const EMPTY_DRAFT_POLYGON_POINTS: readonly [number, number][] = [];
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

interface IndexedGeoPin {
  readonly pin: MapPinItem;
  readonly index: number;
  readonly lat: number;
  readonly lng: number;
}

interface PinCluster {
  readonly items: readonly IndexedGeoPin[];
  readonly centerLat: number;
  readonly centerLng: number;
}

interface OffscreenIndicatorItem {
  readonly id: string;
  readonly label: string;
  readonly lat: number;
  readonly lng: number;
  readonly arrow: string;
}

interface SinglePinRenderOptions {
  readonly activePinId: string | null;
  readonly pendingRouteFromPinId: string | null;
  readonly labeledPinIds: ReadonlySet<string>;
  readonly showStepNumbers: boolean;
  readonly flipLabelLeft?: (lat: number, lng: number) => boolean;
  readonly onSelectPin: (pinId: string) => void;
}

interface RouteInlineLabelEntry {
  readonly edgeId: string;
  readonly pos: [number, number];
  readonly text: string;
  readonly color: string;
  readonly segStart: [number, number];
  readonly segEnd: [number, number];
  readonly onSelectRouteEdge?: (edgeId: string) => void;
}

type RegisterRouteLabelFn = (entry: RouteInlineLabelEntry, flushNow: boolean) => void;

interface ExplicitEdgeRenderOptions {
  readonly activeRouteEdgeId: string | null;
  readonly interactive: boolean;
  readonly animate: boolean;
  readonly onSelectRouteEdge?: (edgeId: string) => void;
  readonly onRegisterLabel?: RegisterRouteLabelFn;
}

interface RouteArrowOptions {
  readonly pos: [number, number];
  readonly bearingDeg: number;
  readonly color: string;
  readonly animated?: boolean;
  readonly dimmed?: boolean;
  readonly edgeId?: string;
  readonly tooltipText?: string;
  readonly onSelectRouteEdge?: (edgeId: string) => void;
}

const SAFE_HEX_COLOR_REGEX = /^#[0-9a-fA-F]{3,8}$/;
const DEFAULT_SAFE_ROUTE_COLOR = '#7A1F24';

function sanitizeHexColor(raw?: string | null, fallback = DEFAULT_SAFE_ROUTE_COLOR): string {
  const trimmed = raw?.trim() ?? '';
  return SAFE_HEX_COLOR_REGEX.test(trimmed) ? trimmed : fallback;
}

function escapeMarkerText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildPinSvgHtml(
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
    ? `<circle cx="15" cy="14.5" r="9" fill="#FFFFFF" fill-opacity="0.92"/><text x="15" y="14.8" text-anchor="middle" dominant-baseline="central" font-size="12.5">${escapeMarkerText(trimmedEmoji)}</text>`
    : getMapPinInnerIconSvg(kind);
  const safeColor = sanitizeHexColor(color);
  return [
    `<div class="hisgo-map-pin-wrap${pendingClass}">`,
    `<svg class="hisgo-map-pin-teardrop${activeClass}" width="30" height="38" viewBox="0 0 30 38" fill="none" aria-hidden="true">`,
    `<path d="M15 1.5C7.82 1.5 2 7.32 2 14.5C2 23.4 13.1 34.4 14.35 35.6C14.72 35.95 15.28 35.95 15.65 35.6C16.9 34.4 28 23.4 28 14.5C28 7.32 22.18 1.5 15 1.5Z" fill="${safeColor}" stroke="#FFFFFF" stroke-width="2"/>`,
    innerContent,
    '</svg>',
    stepHtml,
    labelHtml,
    '</div>',
  ].join('');
}

function buildRouteArrowHtml(
  bearingDeg: number,
  color: string,
  animated = false,
): string {
  const rounded = Math.round(bearingDeg * 10) / 10;
  const animClass = animated ? ' hisgo-route-arrow--animated' : '';
  const safeColor = sanitizeHexColor(color);
  return [
    `<div class="hisgo-route-arrow-wrap${animClass}" style="transform:rotate(${rounded}deg)">`,
    '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">',
    `<path d="M11 2L19.5 18.8L11 14.5L2.5 18.8L11 2Z" fill="${safeColor}" stroke="#FFFBF2" stroke-width="2.2" stroke-linejoin="round"/>`,
    '</svg>',
    '</div>',
  ].join('');
}

function interpolateSegmentPoint(
  start: [number, number],
  end: [number, number],
  t: number,
): [number, number] {
  return [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
}

function samplePolylineAt(
  points: readonly [number, number][],
  t: number,
): { pos: [number, number]; bearingDeg: number } {
  if (points.length <= 2) {
    const start = points[0];
    const end = points[points.length - 1] ?? start;
    return {
      pos: interpolateSegmentPoint(start, end, t),
      bearingDeg: computeBearingDeg(start, end),
    };
  }

  const exactIdx = t * (points.length - 1);
  const idx = Math.min(points.length - 2, Math.max(0, Math.floor(exactIdx)));
  const localT = exactIdx - idx;
  const p0 = points[idx];
  const p1 = points[idx + 1];
  const tangentStart = localT < 0.001 && idx > 0 ? points[idx - 1] : p0;
  return {
    pos: interpolateSegmentPoint(p0, p1, localT),
    bearingDeg: computeBearingDeg(tangentStart, p1),
  };
}

function addRouteArrowMarker(
  group: L.LayerGroup,
  options: RouteArrowOptions,
): void {
  const isClickable = Boolean(options.edgeId && options.onSelectRouteEdge);
  const hasTooltip = Boolean(options.tooltipText);
  const interactive = isClickable || hasTooltip;
  const className = interactive
    ? 'hisgo-route-arrow-marker hisgo-route-arrow-marker--interactive'
    : 'hisgo-route-arrow-marker';

  const marker = L.marker(options.pos, {
    interactive,
    keyboard: false,
    opacity: options.dimmed ? DIMMED_ROUTE_ARROW_OPACITY : 1,
    zIndexOffset: ROUTE_ARROW_Z_INDEX_OFFSET,
    icon: L.divIcon({
      className,
      html: buildRouteArrowHtml(options.bearingDeg, options.color, options.animated),
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    }),
  });

  if (isClickable && options.edgeId && options.onSelectRouteEdge) {
    const { edgeId, onSelectRouteEdge } = options;
    marker.on('click', (e: L.LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(e);
      onSelectRouteEdge(edgeId);
    });
  }

  if (options.tooltipText) {
    marker.bindTooltip(options.tooltipText, {
      className: 'hisgo-route-edge-tooltip',
      direction: 'top',
      offset: [0, -8],
    });
  }

  marker.addTo(group);
}

function addRouteArrowsForPoints(
  group: L.LayerGroup,
  points: readonly [number, number][],
  styleMeta: {
    readonly color: string;
    readonly arrowHead: boolean;
    readonly bidirectional?: boolean;
  },
  edgeMeta?: {
    readonly edgeId: string;
    readonly animated?: boolean;
    readonly dimmed?: boolean;
    readonly tooltipText?: string;
    readonly onSelectRouteEdge?: (edgeId: string) => void;
  },
): void {
  if (!styleMeta.arrowHead) return;
  const shared = {
    color: styleMeta.color,
    animated: edgeMeta?.animated,
    dimmed: edgeMeta?.dimmed,
    edgeId: edgeMeta?.edgeId,
    tooltipText: edgeMeta?.tooltipText,
    onSelectRouteEdge: edgeMeta?.onSelectRouteEdge,
  };

  if (styleMeta.bidirectional) {
    const forward = samplePolylineAt(points, 0.65);
    const reverse = samplePolylineAt(points, 0.35);
    addRouteArrowMarker(group, { ...shared, pos: forward.pos, bearingDeg: forward.bearingDeg });
    addRouteArrowMarker(group, {
      ...shared,
      pos: reverse.pos,
      bearingDeg: (reverse.bearingDeg + 180) % 360,
    });
    return;
  }

  const mid = samplePolylineAt(points, 0.6);
  addRouteArrowMarker(group, { ...shared, pos: mid.pos, bearingDeg: mid.bearingDeg });
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function buildTempTipIcon(angleDeg: number, color: string, animated: boolean): L.DivIcon {
  return L.divIcon({
    className: 'hisgo-route-arrow-marker',
    html: buildRouteArrowHtml(angleDeg, color, animated),
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function renderRoutes(
  group: L.LayerGroup,
  geoPins: readonly IndexedGeoPin[],
  effectiveRouteStyle: MapRouteStyle,
  animate: boolean,
): () => void {
  if (effectiveRouteStyle === MapRouteStyle.NONE || geoPins.length < 2) {
    return () => undefined;
  }
  const styleMeta = MAP_ROUTE_STYLE_META[effectiveRouteStyle];
  if (!styleMeta || styleMeta.weight <= 0) {
    return () => undefined;
  }

  const routePoints: [number, number][] = geoPins.map((pin) => [pin.lat, pin.lng]);
  const segments = buildContinuousRouteSegments(routePoints);
  const cancels: Array<() => void> = [];

  for (let i = 0; i < segments.length; i += 1) {
    const [segStart, segEnd] = segments[i];
    if (!animate) {
      L.polyline([segStart, segEnd], {
        interactive: false,
        color: styleMeta.color,
        weight: styleMeta.weight,
        opacity: 0.88,
        dashArray: styleMeta.dashArray,
      }).addTo(group);
      addRouteArrowsForPoints(group, [segStart, segEnd], styleMeta);
      continue;
    }

    cancels.push(
      animatePolylineDrawing({
        group,
        linePoints: [segStart, segEnd],
        polylineOptions: {
          interactive: false,
          color: styleMeta.color,
          weight: styleMeta.weight,
          opacity: 0.88,
          dashArray: styleMeta.dashArray,
        },
        visual: {
          color: styleMeta.color,
          arrowHead: styleMeta.arrowHead,
          bidirectional: styleMeta.bidirectional,
          isAnimated: false,
        },
        delayMs: i * ROUTE_ANIM_STEP_DELAY_MS,
      }),
    );
  }

  return () => {
    for (const cancel of cancels) cancel();
  };
}

interface AnimatePolylineParams {
  readonly group: L.LayerGroup;
  readonly linePoints: readonly [number, number][];
  readonly polylineOptions: L.PolylineOptions;
  readonly visual: {
    readonly color: string;
    readonly arrowHead: boolean;
    readonly bidirectional?: boolean;
    readonly isAnimated: boolean;
  };
  readonly edgeMeta?: {
    readonly edgeId: string;
    readonly tooltipText?: string;
    readonly onSelectRouteEdge?: (edgeId: string) => void;
  };
  readonly onRegisterLabel?: RegisterRouteLabelFn;
  readonly delayMs: number;
}

function finalizeAnimatedPolyline(
  params: AnimatePolylineParams,
  polyline: L.Polyline,
  tipMarker: L.Marker | null,
): void {
  const { group, linePoints, visual, edgeMeta, onRegisterLabel } = params;
  polyline.setLatLngs(linePoints.map(([lat, lng]): [number, number] => [lat, lng]));
  if (tipMarker) {
    group.removeLayer(tipMarker);
  }
  addRouteArrowsForPoints(
    group,
    linePoints,
    visual,
    edgeMeta
      ? {
          edgeId: edgeMeta.edgeId,
          animated: visual.isAnimated,
          tooltipText: edgeMeta.tooltipText,
          onSelectRouteEdge: edgeMeta.onSelectRouteEdge,
        }
      : undefined,
  );
  if (edgeMeta?.tooltipText && onRegisterLabel && linePoints.length >= 2) {
    const labelPoint = samplePolylineAt(linePoints, visual.bidirectional ? 0.5 : 0.42).pos;
    onRegisterLabel(
      {
        edgeId: edgeMeta.edgeId,
        pos: labelPoint,
        text: edgeMeta.tooltipText,
        color: visual.color,
        segStart: linePoints[0],
        segEnd: linePoints[linePoints.length - 1],
        onSelectRouteEdge: edgeMeta.onSelectRouteEdge,
      },
      true,
    );
  }
}

function animatePolylineDrawing(params: AnimatePolylineParams): () => void {
  const { group, linePoints, polylineOptions, visual, delayMs } = params;
  const polyline = L.polyline([linePoints[0]], polylineOptions).addTo(group);
  let tipMarker: L.Marker | null = null;
  let cancelled = false;
  let rafId = 0;
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const tick = (now: number) => {
    if (cancelled) return;
    const elapsed = now - startTime;
    if (elapsed < delayMs) {
      rafId = window.requestAnimationFrame(tick);
      return;
    }

    const rawT = Math.min(1, (elapsed - delayMs) / ROUTE_ANIM_DURATION_MS);
    const sliced = slicePolylineByProgress(linePoints, easeOutCubic(rawT));
    polyline.setLatLngs(sliced.points);

    if (visual.arrowHead) {
      const icon = buildTempTipIcon(sliced.angleDeg, visual.color, visual.isAnimated);
      if (!tipMarker) {
        tipMarker = L.marker(sliced.tip, {
          interactive: false,
          keyboard: false,
          zIndexOffset: ROUTE_ARROW_Z_INDEX_OFFSET + 10,
          icon,
        }).addTo(group);
      } else {
        tipMarker.setLatLng(sliced.tip);
        tipMarker.setIcon(icon);
      }
    }

    if (rawT >= 1) {
      finalizeAnimatedPolyline(params, polyline, tipMarker);
      return;
    }
    rafId = window.requestAnimationFrame(tick);
  };

  rafId = window.requestAnimationFrame(tick);
  return () => {
    cancelled = true;
    window.cancelAnimationFrame(rafId);
  };
}

interface RouteEdgeSegmentRenderParams {
  readonly group: L.LayerGroup;
  readonly edge: MapRouteEdge;
  readonly segStart: [number, number];
  readonly segEnd: [number, number];
  readonly styleMeta: (typeof MAP_ROUTE_STYLE_META)[MapRouteStyle];
  readonly isActive: boolean;
  readonly safeTooltip?: string;
  readonly animate: boolean;
  readonly delayMs: number;
  readonly onSelectRouteEdge?: (edgeId: string) => void;
  readonly onRegisterLabel?: RegisterRouteLabelFn;
}

function resolveEdgeStyleVisual(
  edge: MapRouteEdge,
  fallbackMeta: (typeof MAP_ROUTE_STYLE_META)[MapRouteStyle],
) {
  const fallbackColor = sanitizeHexColor(fallbackMeta.color);
  const color = sanitizeHexColor(edge.color, fallbackColor);
  const isAnimated = Boolean(edge.animated);
  let dashArray = fallbackMeta.dashArray;
  let bidirectional = Boolean(fallbackMeta.bidirectional);

  if (edge.linePattern === MapRouteLinePattern.SOLID) {
    dashArray = isAnimated ? '12 7' : undefined;
    bidirectional = false;
  } else if (edge.linePattern === MapRouteLinePattern.DASHED) {
    dashArray = '9 7';
    bidirectional = false;
  } else if (edge.linePattern === MapRouteLinePattern.BIDIRECTIONAL) {
    dashArray = isAnimated ? '10 6' : '10 6';
    bidirectional = true;
  } else if (isAnimated && !dashArray) {
    dashArray = '12 7';
  }

  return {
    color,
    weight: fallbackMeta.weight > 0 ? fallbackMeta.weight : 3.2,
    dashArray,
    arrowHead: true,
    bidirectional,
    isAnimated,
  };
}

function addRouteInlineLabelMarker(
  group: L.LayerGroup,
  pos: [number, number],
  text: string,
  color: string,
  edgeId: string,
  onSelectRouteEdge?: (edgeId: string) => void,
): void {
  const marker = L.marker(pos, {
    interactive: Boolean(onSelectRouteEdge),
    keyboard: false,
    zIndexOffset: ROUTE_ARROW_Z_INDEX_OFFSET + 20,
    icon: L.divIcon({
      className: 'hisgo-route-inline-label-marker',
      html: `<span class="hisgo-route-inline-label" style="--hisgo-route-color:${sanitizeHexColor(color)}">${text}</span>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    }),
  });
  if (onSelectRouteEdge) {
    marker.on('click', (e: L.LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(e);
      onSelectRouteEdge(edgeId);
    });
  }
  marker.addTo(group);
}

function isRouteLabelVisible(
  map: L.Map,
  entry: RouteInlineLabelEntry,
  pinPoints: readonly L.Point[],
  placedLabelPoints: readonly L.Point[],
): L.Point | null {
  const segStartPt = map.latLngToContainerPoint(entry.segStart);
  const segEndPt = map.latLngToContainerPoint(entry.segEnd);
  if (segStartPt.distanceTo(segEndPt) < ROUTE_LABEL_MIN_SEG_LENGTH_PX) {
    return null;
  }
  const labelPt = map.latLngToContainerPoint(entry.pos);
  if (pinPoints.some((pinPt) => labelPt.distanceTo(pinPt) < ROUTE_LABEL_MIN_CLEARANCE_PX)) {
    return null;
  }
  if (placedLabelPoints.some((other) => labelPt.distanceTo(other) < ROUTE_LABEL_MIN_CLEARANCE_PX)) {
    return null;
  }
  return labelPt;
}

function renderRouteLabels(
  map: L.Map,
  group: L.LayerGroup,
  entries: readonly RouteInlineLabelEntry[],
  geoPins: readonly IndexedGeoPin[],
): void {
  group.clearLayers();
  if (entries.length === 0) return;

  const pinPoints = geoPins.map((p) => map.latLngToContainerPoint([p.lat, p.lng]));
  const placedLabelPoints: L.Point[] = [];

  for (const entry of entries) {
    const labelPt = isRouteLabelVisible(map, entry, pinPoints, placedLabelPoints);
    if (!labelPt) continue;
    placedLabelPoints.push(labelPt);
    addRouteInlineLabelMarker(
      group,
      entry.pos,
      entry.text,
      entry.color,
      entry.edgeId,
      entry.onSelectRouteEdge,
    );
  }
}

function addRouteEdgeSegment(params: RouteEdgeSegmentRenderParams): () => void {
  const {
    group,
    edge,
    segStart,
    segEnd,
    styleMeta,
    isActive,
    safeTooltip,
    animate,
    delayMs,
    onSelectRouteEdge,
    onRegisterLabel,
  } = params;
  const linePoints: [number, number][] = edge.curved
    ? buildCurvedRoutePoints(segStart, segEnd)
    : [segStart, segEnd];
  const visual = resolveEdgeStyleVisual(edge, styleMeta);
  const isDimmed = Boolean(edge.dimmed);
  const baseOpacity = isActive ? 1 : isDimmed ? DIMMED_ROUTE_OPACITY : 0.9;
  const polylineOptions: L.PolylineOptions = {
    pane: 'overlayPane',
    interactive: Boolean(onSelectRouteEdge) || Boolean(safeTooltip),
    color: visual.color,
    weight: isActive ? visual.weight + 2 : visual.weight,
    opacity: baseOpacity,
    dashArray: visual.dashArray,
    className: visual.isAnimated && !isDimmed ? 'hisgo-route-line--animated' : undefined,
  };

  if (animate && !isDimmed && linePoints.length >= 2) {
    const cancel = animatePolylineDrawing({
      group,
      linePoints,
      polylineOptions,
      visual,
      edgeMeta: {
        edgeId: edge.id,
        tooltipText: safeTooltip,
        onSelectRouteEdge,
      },
      onRegisterLabel,
      delayMs,
    });
    return cancel;
  }

  const polyline = L.polyline(linePoints, polylineOptions);

  if (onSelectRouteEdge) {
    polyline.on('click', (e: L.LeafletMouseEvent) => {
      L.DomEvent.stopPropagation(e);
      onSelectRouteEdge(edge.id);
    });
  }

  polyline.addTo(group);
  addRouteArrowsForPoints(group, linePoints, visual, {
    edgeId: edge.id,
    animated: visual.isAnimated && !isDimmed,
    dimmed: isDimmed,
    tooltipText: safeTooltip,
    onSelectRouteEdge,
  });

  if (safeTooltip && !isDimmed && onRegisterLabel) {
    const labelPoint = samplePolylineAt(linePoints, visual.bidirectional ? 0.5 : 0.42).pos;
    onRegisterLabel(
      {
        edgeId: edge.id,
        pos: labelPoint,
        text: safeTooltip,
        color: visual.color,
        segStart,
        segEnd,
        onSelectRouteEdge,
      },
      false,
    );
  }
  return () => undefined;
}

function renderSingleRouteEdge(
  group: L.LayerGroup,
  edge: MapRouteEdge,
  pinLookup: ReadonlyMap<string, IndexedGeoPin>,
  options: ExplicitEdgeRenderOptions,
  delayMs: number,
): (() => void)[] {
  if (edge.style === MapRouteStyle.NONE) return [];
  const styleMeta = MAP_ROUTE_STYLE_META[edge.style];
  if (!styleMeta || styleMeta.weight <= 0) return [];

  const fromPin = pinLookup.get(edge.fromPinId);
  const toPin = pinLookup.get(edge.toPinId);
  if (!fromPin || !toPin) return [];

  const isActive = edge.id === options.activeRouteEdgeId;
  const trimmedLabel = (edge.label ?? '').trim();
  const safeTooltip = trimmedLabel ? escapeMarkerText(trimmedLabel) : undefined;
  const clickHandler = options.interactive ? options.onSelectRouteEdge : undefined;
  const segments = buildContinuousRouteSegments([
    [fromPin.lat, fromPin.lng],
    [toPin.lat, toPin.lng],
  ]);

  const cancels: Array<() => void> = [];
  for (const [segStart, segEnd] of segments) {
    cancels.push(
      addRouteEdgeSegment({
        group,
        edge,
        segStart,
        segEnd,
        styleMeta,
        isActive,
        safeTooltip,
        animate: options.animate,
        delayMs,
        onSelectRouteEdge: clickHandler,
        onRegisterLabel: options.onRegisterLabel,
      }),
    );
  }
  return cancels;
}

function renderExplicitRouteEdges(
  group: L.LayerGroup,
  geoPins: readonly IndexedGeoPin[],
  routeEdges: readonly MapRouteEdge[],
  options: ExplicitEdgeRenderOptions,
): () => void {
  if (routeEdges.length === 0 || geoPins.length < 2) return () => undefined;
  const pinLookup = new Map<string, IndexedGeoPin>();
  for (const item of geoPins) {
    pinLookup.set(item.pin.id, item);
  }
  const depths = computeRouteAnimationDepths(routeEdges);
  const cancels: Array<() => void> = [];
  for (const edge of routeEdges) {
    const depth = depths.get(edge.id) ?? 0;
    const edgeCancels = renderSingleRouteEdge(
      group,
      edge,
      pinLookup,
      options,
      depth * ROUTE_ANIM_STEP_DELAY_MS,
    );
    cancels.push(...edgeCancels);
  }
  return () => {
    for (const cancel of cancels) cancel();
  };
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

function bearingToCompassArrow(bearingDeg: number): string {
  const sector = Math.round(bearingDeg / 45) % COMPASS_ARROWS.length;
  return COMPASS_ARROWS[sector] ?? '→';
}

function isLeafletMapReady(map: L.Map): boolean {
  const internalMap = map as L.Map & { _loaded?: boolean };
  if (!internalMap._loaded) return false;
  const container = map.getContainer?.();
  if (container && !container.isConnected) return false;
  return Boolean(map.getPane('mapPane'));
}

function computeOffscreenIndicators(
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

function computeTerritoryBounds(t: TerritoryOverlayItem): L.LatLngBounds | null {
  if (t.geoJson && typeof t.geoJson === 'object') {
    const bounds = L.geoJSON(t.geoJson as Parameters<typeof L.geoJSON>[0]).getBounds();
    if (bounds.isValid()) return bounds;
  }
  if (t.polygon && t.polygon.length >= 3) {
    const latLngs: L.LatLngExpression[] = t.polygon.map(([lat, lng]) => [lat, lng]);
    const bounds = L.polygon(latLngs).getBounds();
    if (bounds.isValid()) return bounds;
  }
  return null;
}

function computeAutoFitLabelMetrics(
  name: string,
  boxWidthPx: number,
  boxHeightPx: number,
): { fontSizePx: number; maxWidthPx: number } {
  const usableWidth = boxWidthPx * 0.62;
  const estimatedCharsPerLine = Math.min(name.length, Math.max(8, Math.ceil(name.length / 2)));
  const byWidth = usableWidth / Math.max(5, estimatedCharsPerLine * 0.65);
  const byHeight = boxHeightPx * 0.14;
  const fontSizePx = Math.round(
    Math.min(
      TERRITORY_LABEL_FONT_MAX_PX,
      Math.max(TERRITORY_LABEL_FONT_MIN_PX, Math.min(byWidth, byHeight)),
    ),
  );
  const maxWidthPx = Math.round(
    Math.min(
      TERRITORY_LABEL_MAX_WIDTH_MAX_PX,
      Math.max(TERRITORY_LABEL_MAX_WIDTH_MIN_PX, boxWidthPx * 0.8),
    ),
  );
  return { fontSizePx, maxWidthPx };
}

function minDistanceToPins(pt: L.Point, pinPoints: readonly L.Point[]): number {
  if (pinPoints.length === 0) return Infinity;
  let minDist = Infinity;
  for (const pinPt of pinPoints) {
    const d = pt.distanceTo(pinPt);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

function resolveLabelLatLngAvoidingPins(
  map: L.Map,
  baseLatLng: [number, number],
  boxNw: L.Point,
  boxSe: L.Point,
  pinPoints: readonly L.Point[],
): [number, number] | null {
  const basePt = map.latLngToContainerPoint(baseLatLng);
  let bestPt = basePt;
  let bestDist = minDistanceToPins(basePt, pinPoints);
  if (bestDist >= TERRITORY_LABEL_NUDGE_CLEARANCE_PX) {
    return baseLatLng;
  }

  const minX = Math.min(boxNw.x, boxSe.x) + TERRITORY_LABEL_BOX_PAD_PX;
  const maxX = Math.max(boxNw.x, boxSe.x) - TERRITORY_LABEL_BOX_PAD_PX;
  const minY = Math.min(boxNw.y, boxSe.y) + TERRITORY_LABEL_BOX_PAD_PX;
  const maxY = Math.max(boxNw.y, boxSe.y) - TERRITORY_LABEL_BOX_PAD_PX;

  for (const [dx, dy] of TERRITORY_LABEL_NUDGE_OFFSETS) {
    const cx = minX <= maxX ? Math.min(maxX, Math.max(minX, basePt.x + dx)) : basePt.x;
    const cy = minY <= maxY ? Math.min(maxY, Math.max(minY, basePt.y + dy)) : basePt.y;
    const candidate = L.point(cx, cy);
    const dist = minDistanceToPins(candidate, pinPoints);
    if (dist > bestDist) {
      bestDist = dist;
      bestPt = candidate;
    }
  }

  if (bestDist < TERRITORY_LABEL_HARD_COLLISION_PX) {
    return null;
  }
  const ll = map.containerPointToLatLng(bestPt);
  return [ll.lat, ll.lng];
}

function shouldSkipOverviewTerritoryLabel(
  name: string,
  boxWidthPx: number,
  hideOverlapping: boolean,
  territoryCount: number,
  zoom: number,
): boolean {
  if (!hideOverlapping || territoryCount <= 1 || zoom > TERRITORY_LABEL_OVERVIEW_MAX_ZOOM) {
    return false;
  }
  return boxWidthPx < TERRITORY_LABEL_OVERVIEW_MIN_BOX_W || name.length > TERRITORY_LABEL_OVERVIEW_MAX_CHARS;
}

function renderTerritoryLabels(
  map: L.Map,
  labelGroup: L.LayerGroup,
  territories: readonly TerritoryOverlayItem[],
  pins: readonly MapPinItem[],
  hideOverlappingTerritoryLabels = false,
): void {
  labelGroup.clearLayers();
  if (territories.length === 0) return;

  const pinPoints = pins
    .filter((p) => isValidGeoCoord(p.lat, p.lng))
    .map((p) => map.latLngToContainerPoint([p.lat as number, p.lng as number]));
  const sovereigntyPoints = VIETNAM_SOVEREIGNTY_LABELS.map((s) =>
    map.latLngToContainerPoint([s.lat, s.lng]),
  );
  const obstaclePoints = [...pinPoints, ...sovereigntyPoints];
  const placedTerritoryPoints: L.Point[] = [];
  const currentZoom = map.getZoom();

  for (const t of territories) {
    const bounds = computeTerritoryBounds(t);
    if (!bounds) continue;
    const nw = map.latLngToContainerPoint(bounds.getNorthWest());
    const se = map.latLngToContainerPoint(bounds.getSouthEast());
    const boxWidthPx = Math.abs(se.x - nw.x);
    const boxHeightPx = Math.abs(se.y - nw.y);
    if (boxWidthPx < TERRITORY_LABEL_MIN_BOX_W || boxHeightPx < TERRITORY_LABEL_MIN_BOX_H) {
      continue;
    }
    if (
      shouldSkipOverviewTerritoryLabel(
        t.name,
        boxWidthPx,
        hideOverlappingTerritoryLabels,
        territories.length,
        currentZoom,
      )
    ) {
      continue;
    }

    const baseCoords: [number, number] = isValidGeoCoord(t.labelLat, t.labelLng)
      ? [t.labelLat as number, t.labelLng as number]
      : [bounds.getCenter().lat, bounds.getCenter().lng];
    const resolvedCoords = resolveLabelLatLngAvoidingPins(map, baseCoords, nw, se, obstaclePoints);
    if (!resolvedCoords) continue;

    const resolvedPt = map.latLngToContainerPoint(resolvedCoords);
    if (
      placedTerritoryPoints.some(
        (other) => resolvedPt.distanceTo(other) < TERRITORY_LABEL_PEER_CLEARANCE_PX,
      )
    ) {
      continue;
    }
    placedTerritoryPoints.push(resolvedPt);

    const { fontSizePx, maxWidthPx } = computeAutoFitLabelMetrics(t.name, boxWidthPx, boxHeightPx);
    const safeName = escapeMarkerText(t.name);
    L.marker(resolvedCoords, {
      interactive: false,
      keyboard: false,
      icon: L.divIcon({
        className: 'hisgo-territory-label',
        html: `<span class="hisgo-territory-text" style="font-size:${fontSizePx}px;max-width:${maxWidthPx}px;">${safeName}</span>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      }),
    }).addTo(labelGroup);
  }
}

function applyCompareClip(
  map: L.Map,
  leftPane: HTMLElement,
  rightPane: HTMLElement,
  splitPercent: number,
): void {
  const size = map.getSize();
  const nw = map.containerPointToLayerPoint([0, 0]);
  const se = map.containerPointToLayerPoint(size);
  const clamped = Math.min(100, Math.max(0, splitPercent));
  const clipX = nw.x + (size.x * clamped) / 100;
  leftPane.style.clip = `rect(${nw.y}px, ${clipX}px, ${se.y}px, ${nw.x}px)`;
  rightPane.style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${clipX}px)`;
}

function addTerritoryToGroup(
  group: L.LayerGroup,
  t: TerritoryOverlayItem,
  paneName: string = TERRITORIES_PANE_NAME,
): void {
  const rawFillOpacity = t.fillOpacity ?? DEFAULT_TERRITORY_FILL_OPACITY;
  const styleOptions: L.PathOptions = {
    pane: paneName,
    color: t.strokeColor,
    weight: TERRITORY_STROKE_WEIGHT,
    opacity: 0.9,
    fillColor: t.fillColor,
    fillOpacity: Math.min(rawFillOpacity, MAX_TERRITORY_FILL_OPACITY),
    dashArray: t.dashed ? '6 5' : undefined,
  };
  const safeName = escapeMarkerText(t.name);
  const safeSubtitle = t.subtitle ? escapeMarkerText(t.subtitle) : '';
  const tooltipText = safeSubtitle ? `${safeName} (${safeSubtitle})` : safeName;

  if (t.geoJson && typeof t.geoJson === 'object') {
    const geoLayer = L.geoJSON(t.geoJson as Parameters<typeof L.geoJSON>[0], {
      pane: paneName,
      style: () => styleOptions,
    });
    geoLayer.bindTooltip(tooltipText, { sticky: true });
    geoLayer.addTo(group);
  } else if (t.polygon && t.polygon.length >= 3) {
    const latlngs: L.LatLngExpression[] = t.polygon.map(([lat, lng]) => [lat, lng]);
    L.polygon(latlngs, styleOptions).bindTooltip(tooltipText, { sticky: true }).addTo(group);
  }
}

function renderDraftPolygonPreview(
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

function resolveWrapperCursorClass(freehandDrawActive: boolean, editable: boolean): string {
  if (freehandDrawActive) return 'select-none touch-none cursor-crosshair';
  if (editable) return 'cursor-crosshair';
  return '';
}

function attachFreehandDrawHandlers(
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

export default function AntiqueLeafletCanvas({
  centerLat,
  centerLng,
  zoom,
  tilePreset,
  pins,
  territories = [],
  compareSplit = null,
  selectableProvinces = [],
  selectedProvinceIds,
  activePinId,
  showRoute,
  routeStyle,
  routeEdges,
  pendingRouteFromPinId = null,
  activeRouteEdgeId = null,
  showStepNumbers = false,
  activePinLabelOnly = false,
  autoLabelsMinZoom,
  hideOverlappingTerritoryLabels = false,
  safeBottomInsetPx = 0,
  enableClustering = false,
  showOffscreenIndicators = false,
  editable = false,
  freehandDrawActive = false,
  draftPolygonPoints = EMPTY_DRAFT_POLYGON_POINTS,
  heightClass = 'h-[340px] sm:h-[380px]',
  frameless = false,
  flyToMinZoom = 8,
  scrollWheelZoom = false,
  focusBounds = null,
  focusTrigger = 0,
  focusMaxZoom = 8,
  focusPadding,
  onSelectPin,
  onSelectRouteEdge,
  onToggleProvince,
  onMapClick,
  onViewportChange,
  onFreehandStrokeComplete,
}: AntiqueLeafletCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.Layer | null>(null);
  const provinceLayerRef = useRef<L.LayerGroup | null>(null);
  const territoryLayerRef = useRef<L.LayerGroup | null>(null);
  const territoryLabelLayerRef = useRef<L.LayerGroup | null>(null);
  const compareLeftLayerRef = useRef<L.LayerGroup | null>(null);
  const compareRightLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLabelLayerRef = useRef<L.LayerGroup | null>(null);
  const overlayLayerRef = useRef<L.LayerGroup | null>(null);
  const draftPolygonLayerRef = useRef<L.LayerGroup | null>(null);
  const callbacksRef = useRef({
    onSelectPin,
    onSelectRouteEdge,
    onToggleProvince,
    onMapClick,
    onViewportChange,
    onFreehandStrokeComplete,
  });
  const freehandDrawActiveRef = useRef<boolean>(freehandDrawActive);
  const prevPresetRef = useRef<MapTilePreset>(tilePreset);
  const prevViewKeyRef = useRef<string>(`${centerLat.toFixed(4)},${centerLng.toFixed(4)},${zoom}`);
  const prevActivePinIdRef = useRef<string | null>(activePinId);
  const activePinIdRef = useRef<string | null>(activePinId);
  const prevFocusTriggerRef = useRef<number>(focusTrigger);
  const skipNextPinFlyRef = useRef<boolean>(false);
  const isMapMovingRef = useRef<boolean>(false);
  const offscreenConfigRef = useRef({ pins, showOffscreenIndicators });
  const territoryLabelsConfigRef = useRef({
    territories,
    pins,
    hideOverlappingTerritoryLabels,
  });
  const routeLabelsConfigRef = useRef<{
    entries: readonly RouteInlineLabelEntry[];
    geoPins: readonly IndexedGeoPin[];
  }>({ entries: [], geoPins: [] });
  const compareStateRef = useRef<{ active: boolean; splitPercent: number }>({
    active: Boolean(compareSplit),
    splitPercent: compareSplit?.splitPercent ?? 50,
  });
  const [zoomTick, setZoomTick] = useState(0);
  const [offscreenIndicators, setOffscreenIndicators] = useState<OffscreenIndicatorItem[]>([]);

  const syncCompareClip = useCallback((map: L.Map) => {
    const leftPane = map.getPane(COMPARE_LEFT_PANE_NAME);
    const rightPane = map.getPane(COMPARE_RIGHT_PANE_NAME);
    if (!leftPane || !rightPane) return;
    if (!compareStateRef.current.active) {
      leftPane.style.clip = '';
      rightPane.style.clip = '';
      return;
    }
    applyCompareClip(map, leftPane, rightPane, compareStateRef.current.splitPercent);
  }, []);

  const syncTerritoryLabels = useCallback((map: L.Map) => {
    const labelGroup = territoryLabelLayerRef.current;
    if (!labelGroup) return;
    if (compareStateRef.current.active) {
      labelGroup.clearLayers();
      return;
    }
    const cfg = territoryLabelsConfigRef.current;
    renderTerritoryLabels(
      map,
      labelGroup,
      cfg.territories,
      cfg.pins,
      cfg.hideOverlappingTerritoryLabels,
    );
  }, []);

  const syncRouteLabels = useCallback((map: L.Map) => {
    const labelGroup = routeLabelLayerRef.current;
    if (!labelGroup) return;
    const cfg = routeLabelsConfigRef.current;
    renderRouteLabels(map, labelGroup, cfg.entries, cfg.geoPins);
  }, []);

  const syncOffscreenIndicators = useCallback((map: L.Map) => {
    const cfg = offscreenConfigRef.current;
    if (!cfg.showOffscreenIndicators) {
      setOffscreenIndicators([]);
      return;
    }
    setOffscreenIndicators(computeOffscreenIndicators(map, cfg.pins));
  }, []);

  useEffect(() => {
    callbacksRef.current = {
      onSelectPin,
      onSelectRouteEdge,
      onToggleProvince,
      onMapClick,
      onViewportChange,
      onFreehandStrokeComplete,
    };
  }, [
    onSelectPin,
    onSelectRouteEdge,
    onToggleProvince,
    onMapClick,
    onViewportChange,
    onFreehandStrokeComplete,
  ]);

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;

    const map = L.map(hostRef.current, {
      center: [centerLat, centerLng],
      zoom,
      minZoom: 2,
      maxZoom: 18,
      scrollWheelZoom,
      zoomControl: true,
      worldCopyJump: false,
      maxBounds: WORLD_MAX_BOUNDS,
      maxBoundsViscosity: 1.0,
    });

    const tileLayer = createAndAttachBaseMapLayer(tilePreset, map);

    const territoriesPane = map.createPane(TERRITORIES_PANE_NAME);
    territoriesPane.classList.add('leaflet-territories-pane');
    territoriesPane.style.zIndex = TERRITORIES_PANE_Z_INDEX;

    const compareLeftPane = map.createPane(COMPARE_LEFT_PANE_NAME);
    compareLeftPane.style.zIndex = COMPARE_PANE_Z_INDEX;
    compareLeftPane.style.pointerEvents = 'none';

    const compareRightPane = map.createPane(COMPARE_RIGHT_PANE_NAME);
    compareRightPane.style.zIndex = COMPARE_PANE_Z_INDEX;
    compareRightPane.style.pointerEvents = 'none';

    const provinceGroup = L.layerGroup().addTo(map);
    const territoryGroup = L.layerGroup().addTo(map);
    const territoryLabelGroup = L.layerGroup().addTo(map);
    const compareLeftGroup = L.layerGroup().addTo(map);
    const compareRightGroup = L.layerGroup().addTo(map);
    const routeGroup = L.layerGroup().addTo(map);
    const routeLabelGroup = L.layerGroup().addTo(map);
    const overlayGroup = L.layerGroup().addTo(map);
    const draftPolygonGroup = L.layerGroup().addTo(map);

    for (const s of VIETNAM_SOVEREIGNTY_LABELS) {
      L.marker([s.lat, s.lng], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: 'hisgo-sovereignty-label',
          html: `<span class="hisgo-sovereignty-text">${escapeMarkerText(s.text)}</span>`,
          iconSize: [180, 20],
          iconAnchor: [90, 10],
        }),
      }).addTo(map);
    }

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (freehandDrawActiveRef.current) return;
      callbacksRef.current.onMapClick?.(
        Number(e.latlng.lat.toFixed(5)),
        Number(e.latlng.lng.toFixed(5)),
      );
    });

    map.on('movestart zoomstart', () => {
      isMapMovingRef.current = true;
    });

    map.on('move zoom moveend zoomend resize', () => {
      syncCompareClip(map);
    });

    map.on('moveend zoomend', () => {
      isMapMovingRef.current = false;
      const c = map.getCenter();
      callbacksRef.current.onViewportChange?.(
        Number(c.lat.toFixed(5)),
        Number(c.lng.toFixed(5)),
        map.getZoom(),
      );
      syncOffscreenIndicators(map);
      syncTerritoryLabels(map);
      syncRouteLabels(map);
      setZoomTick((n) => n + 1);
    });

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    provinceLayerRef.current = provinceGroup;
    territoryLayerRef.current = territoryGroup;
    territoryLabelLayerRef.current = territoryLabelGroup;
    compareLeftLayerRef.current = compareLeftGroup;
    compareRightLayerRef.current = compareRightGroup;
    routeLayerRef.current = routeGroup;
    routeLabelLayerRef.current = routeLabelGroup;
    overlayLayerRef.current = overlayGroup;
    draftPolygonLayerRef.current = draftPolygonGroup;
    prevPresetRef.current = tilePreset;

    const hostEl = hostRef.current;
    let resizeRafId: number | null = null;
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            if (resizeRafId !== null) return;
            resizeRafId = window.requestAnimationFrame(() => {
              resizeRafId = null;
              map.invalidateSize();
              syncOffscreenIndicators(map);
              syncTerritoryLabels(map);
              syncRouteLabels(map);
              syncCompareClip(map);
            });
          })
        : null;
    resizeObserver?.observe(hostEl);

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
      syncOffscreenIndicators(map);
      syncTerritoryLabels(map);
      syncRouteLabels(map);
      syncCompareClip(map);
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
        resizeRafId = null;
      }
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      provinceLayerRef.current = null;
      territoryLayerRef.current = null;
      territoryLabelLayerRef.current = null;
      compareLeftLayerRef.current = null;
      compareRightLayerRef.current = null;
      routeLayerRef.current = null;
      routeLabelLayerRef.current = null;
      overlayLayerRef.current = null;
      draftPolygonLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || prevPresetRef.current === tilePreset) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    tileLayerRef.current = createAndAttachBaseMapLayer(tilePreset, map);
    prevPresetRef.current = tilePreset;
  }, [tilePreset]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const nextKey = `${centerLat.toFixed(4)},${centerLng.toFixed(4)},${zoom}`;
    if (nextKey === prevViewKeyRef.current) return;
    const currentCenter = map.getCenter();
    const dist = Math.hypot(currentCenter.lat - centerLat, currentCenter.lng - centerLng);
    if (dist > 0.002 || map.getZoom() !== zoom) {
      map.setView([centerLat, centerLng], zoom, { animate: true });
    }
    prevViewKeyRef.current = nextKey;
  }, [centerLat, centerLng, zoom]);

  useEffect(() => {
    activePinIdRef.current = activePinId;
  }, [activePinId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusBounds || focusTrigger === prevFocusTriggerRef.current) return;
    prevFocusTriggerRef.current = focusTrigger;
    if (activePinIdRef.current !== prevActivePinIdRef.current) {
      skipNextPinFlyRef.current = true;
    }
    const [[minLat, minLng], [maxLat, maxLng]] = focusBounds;
    if (maxLng - minLng > 200) {
      isMapMovingRef.current = true;
      map.flyTo([(minLat + maxLat) / 2, 95], 3, {
        duration: 1.25,
        easeLinearity: 0.22,
      });
      return;
    }
    const topLeft = focusPadding?.topLeft ?? [40, 40];
    const bottomRight = focusPadding?.bottomRight ?? [40, 40];
    isMapMovingRef.current = true;
    map.flyToBounds(
      [
        [minLat, minLng],
        [maxLat, maxLng],
      ],
      {
        paddingTopLeft: [topLeft[0], topLeft[1]],
        paddingBottomRight: [bottomRight[0], bottomRight[1]],
        maxZoom: focusMaxZoom,
        duration: 1.35,
        easeLinearity: 0.22,
      },
    );
  }, [focusBounds, focusTrigger, focusMaxZoom, focusPadding]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 100);
    return () => window.clearTimeout(timer);
  }, [heightClass]);

  useEffect(() => {
    const group = provinceLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (selectableProvinces.length === 0) return;

    for (const prov of selectableProvinces) {
      if (!prov.feature || typeof prov.feature !== 'object') continue;
      const isSelected = Boolean(selectedProvinceIds?.has(prov.id));
      const baseStyle: L.PathOptions = {
        pane: TERRITORIES_PANE_NAME,
        color: isSelected ? '#7A1F24' : '#94A3B8',
        weight: isSelected ? 1.8 : 0.9,
        opacity: isSelected ? 0.95 : 0.65,
        fillColor: isSelected ? '#E89B73' : '#CBD5E1',
        fillOpacity: isSelected ? 0.55 : 0.08,
      };
      const layer = L.geoJSON(prov.feature as Parameters<typeof L.geoJSON>[0], {
        pane: TERRITORIES_PANE_NAME,
        style: () => baseStyle,
      });
      layer.bindTooltip(escapeMarkerText(prov.name), { sticky: true });
      layer.on('mouseover', () => {
        layer.setStyle({
          fillOpacity: isSelected ? 0.68 : 0.25,
          weight: isSelected ? 2.2 : 1.5,
        });
      });
      layer.on('mouseout', () => {
        layer.setStyle(baseStyle);
      });
      layer.on('click', (e: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(e);
        callbacksRef.current.onToggleProvince?.(prov.id);
      });
      layer.addTo(group);
    }
  }, [selectableProvinces, selectedProvinceIds]);

  const isCompareActive = Boolean(compareSplit);
  const compareLeftTerritories = compareSplit?.leftTerritories;
  const compareRightTerritories = compareSplit?.rightTerritories;
  const compareSplitPercent = compareSplit?.splitPercent ?? 50;

  useEffect(() => {
    const group = territoryLayerRef.current;
    if (!group) return;
    group.clearLayers();
    if (isCompareActive) return;
    for (const t of territories) {
      addTerritoryToGroup(group, t);
    }
  }, [territories, isCompareActive]);

  useEffect(() => {
    territoryLabelsConfigRef.current = {
      territories,
      pins,
      hideOverlappingTerritoryLabels,
    };
    const map = mapRef.current;
    if (!map) return;
    compareStateRef.current.active = isCompareActive;
    syncTerritoryLabels(map);
  }, [
    territories,
    pins,
    hideOverlappingTerritoryLabels,
    isCompareActive,
    syncTerritoryLabels,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    const leftGroup = compareLeftLayerRef.current;
    const rightGroup = compareRightLayerRef.current;
    if (!map || !leftGroup || !rightGroup) return;

    compareStateRef.current.active = isCompareActive;
    leftGroup.clearLayers();
    rightGroup.clearLayers();

    if (!isCompareActive) {
      syncCompareClip(map);
      return;
    }

    for (const t of compareLeftTerritories ?? []) {
      addTerritoryToGroup(leftGroup, t, COMPARE_LEFT_PANE_NAME);
    }
    for (const t of compareRightTerritories ?? []) {
      addTerritoryToGroup(rightGroup, t, COMPARE_RIGHT_PANE_NAME);
    }
    syncCompareClip(map);
  }, [isCompareActive, compareLeftTerritories, compareRightTerritories, syncCompareClip]);

  useEffect(() => {
    compareStateRef.current = {
      active: isCompareActive,
      splitPercent: compareSplitPercent,
    };
    const map = mapRef.current;
    if (!map) return;
    syncCompareClip(map);
  }, [isCompareActive, compareSplitPercent, syncCompareClip]);

  const isInteractiveRoute = Boolean(onSelectRouteEdge);

  useEffect(() => {
    const group = routeLayerRef.current;
    const labelGroup = routeLabelLayerRef.current;
    const map = mapRef.current;
    if (!group || !labelGroup || !map) return;
    group.clearLayers();
    labelGroup.clearLayers();

    const geoPins: IndexedGeoPin[] = pins
      .filter((p) => isValidGeoCoord(p.lat, p.lng))
      .map((pin, index) => ({
        pin,
        index,
        lat: pin.lat as number,
        lng: pin.lng as number,
      }));

    const labelEntries: RouteInlineLabelEntry[] = [];
    let isDisposed = false;
    let hasStarted = false;
    let cancelAnimation: () => void = () => undefined;
    let fallbackTimer: number | null = null;
    let startRafId: number | null = null;
    routeLabelsConfigRef.current = { entries: labelEntries, geoPins };

    const registerLabel: RegisterRouteLabelFn = (entry, flushNow) => {
      if (isDisposed) return;
      labelEntries.push(entry);
      if (flushNow) {
        syncRouteLabels(map);
      }
    };

    const shouldAnimateRoutes = !isInteractiveRoute && !prefersReducedMotion();

    const runDraw = () => {
      if (isDisposed) return;
      if (routeEdges !== undefined) {
        cancelAnimation = renderExplicitRouteEdges(group, geoPins, routeEdges, {
          activeRouteEdgeId,
          interactive: isInteractiveRoute,
          animate: shouldAnimateRoutes,
          onSelectRouteEdge: (edgeId) => callbacksRef.current.onSelectRouteEdge?.(edgeId),
          onRegisterLabel: registerLabel,
        });
        syncRouteLabels(map);
        return;
      }

      const effectiveRouteStyle =
        routeStyle ?? (showRoute ? MapRouteStyle.SEQUENCE : MapRouteStyle.NONE);
      cancelAnimation = renderRoutes(group, geoPins, effectiveRouteStyle, shouldAnimateRoutes);
    };

    const clearPendingStart = () => {
      map.off('moveend', startDraw);
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (startRafId !== null) {
        window.cancelAnimationFrame(startRafId);
        startRafId = null;
      }
    };

    const startDraw = () => {
      if (isDisposed || hasStarted) return;
      hasStarted = true;
      clearPendingStart();
      startRafId = window.requestAnimationFrame(() => {
        startRafId = null;
        runDraw();
      });
    };

    if (shouldAnimateRoutes && isMapMovingRef.current) {
      map.once('moveend', startDraw);
      fallbackTimer = window.setTimeout(() => {
        isMapMovingRef.current = false;
        startDraw();
      }, ROUTE_MOVE_END_FALLBACK_MS);
    } else {
      runDraw();
    }

    return () => {
      isDisposed = true;
      clearPendingStart();
      cancelAnimation();
    };
  }, [pins, showRoute, routeStyle, routeEdges, activeRouteEdgeId, isInteractiveRoute, syncRouteLabels]);

  useEffect(() => {
    const group = overlayLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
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
        onSelectPin: (pinId) => callbacksRef.current.onSelectPin?.(pinId),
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
      onSelectPin: (pinId) => callbacksRef.current.onSelectPin?.(pinId),
    };
    for (const item of geoPins) {
      addSinglePinMarker(group, item, pinOptions);
    }
  }, [
    pins,
    activePinId,
    pendingRouteFromPinId,
    showStepNumbers,
    activePinLabelOnly,
    autoLabelsMinZoom,
    enableClustering,
    zoomTick,
  ]);

  useEffect(() => {
    const group = draftPolygonLayerRef.current;
    if (!group) return;
    renderDraftPolygonPreview(group, draftPolygonPoints);
  }, [draftPolygonPoints]);

  useEffect(() => {
    freehandDrawActiveRef.current = freehandDrawActive;
    const map = mapRef.current;
    if (!map || !freehandDrawActive) return;

    return attachFreehandDrawHandlers(
      map,
      () => draftPolygonLayerRef.current,
      (points) => {
        callbacksRef.current.onFreehandStrokeComplete?.(points);
      },
    );
  }, [freehandDrawActive]);

  useEffect(() => {
    offscreenConfigRef.current = { pins, showOffscreenIndicators };
    const map = mapRef.current;
    if (!map) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled || mapRef.current !== map || !isLeafletMapReady(map)) return;
      syncOffscreenIndicators(map);
    });
    return () => {
      cancelled = true;
    };
  }, [pins, showOffscreenIndicators, syncOffscreenIndicators]);

  const handleOffscreenClick = useCallback(
    (item: OffscreenIndicatorItem) => {
      const map = mapRef.current;
      if (!map) return;
      map.flyTo([item.lat, item.lng], Math.max(map.getZoom(), flyToMinZoom), {
        duration: 1.0,
        easeLinearity: 0.25,
      });
      callbacksRef.current.onSelectPin?.(item.id);
    },
    [flyToMinZoom],
  );

  useEffect(() => {
    const map = mapRef.current;
    const prevId = prevActivePinIdRef.current;
    prevActivePinIdRef.current = activePinId;
    if (skipNextPinFlyRef.current) {
      skipNextPinFlyRef.current = false;
      return;
    }
    if (!map || !activePinId || editable || prevId === activePinId) return;
    const target = pins.find((p) => p.id === activePinId && isValidGeoCoord(p.lat, p.lng));
    if (!target) return;
    const targetZoom = Math.max(map.getZoom(), flyToMinZoom);
    const targetLatLng: [number, number] = [target.lat as number, target.lng as number];
    if (safeBottomInsetPx > 0 && isLeafletMapReady(map)) {
      const projected = map.project(targetLatLng, targetZoom);
      const shifted = map.unproject(
        L.point(projected.x, projected.y + safeBottomInsetPx / 2),
        targetZoom,
      );
      map.flyTo(shifted, targetZoom, { duration: 1.1, easeLinearity: 0.25 });
      return;
    }
    map.flyTo(targetLatLng, targetZoom, { duration: 1.1, easeLinearity: 0.25 });
  }, [activePinId, pins, editable, flyToMinZoom, safeBottomInsetPx]);

  const tileCfg = MAP_TILE_CONFIGS[tilePreset];
  const wrapperCursorClass = resolveWrapperCursorClass(freehandDrawActive, editable);
  const frameClass = frameless
    ? 'bg-[#EFE6D2]'
    : 'rounded-xl border border-[#B8893F]/50 bg-[#EFE6D2]';

  return (
    <div
      className={`relative w-full overflow-hidden ${frameClass} ${tileCfg.filterClass} ${heightClass} ${wrapperCursorClass}`}
      data-testid="antique-leaflet-canvas"
    >
      <div ref={hostRef} className="h-full w-full" />
      {showOffscreenIndicators && offscreenIndicators.length > 0 && (
        <div
          className="hisgo-map-offscreen-bar"
          aria-label="Các địa điểm ngoài khung nhìn hiện tại"
        >
          {offscreenIndicators.map((item) => (
            <button
              key={item.id}
              type="button"
              className="hisgo-map-offscreen-pill"
              onClick={() => handleOffscreenClick(item)}
              title={`Di chuyển tới ${item.label}`}
            >
              <span className="hisgo-map-offscreen-arrow" aria-hidden="true">
                {item.arrow}
              </span>
              <span className="hisgo-map-offscreen-label">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
