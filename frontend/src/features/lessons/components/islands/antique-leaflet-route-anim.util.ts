import L from 'leaflet';
import { MapRouteStyle } from '../../types/block-builder.types';
import {
  MAP_ROUTE_STYLE_META,
  buildContinuousRouteSegments,
  computeBearingDeg,
  slicePolylineByProgress,
} from '../../utils/antique-map.strategy';
import {
  DIMMED_ROUTE_ARROW_OPACITY,
  ROUTE_ARROW_Z_INDEX_OFFSET,
  sanitizeHexColor,
  type IndexedGeoPin,
  type RegisterRouteLabelFn,
  type RouteArrowOptions,
} from './antique-leaflet-pins.util';

export const ROUTE_ANIM_STEP_DELAY_MS = 680;
export const ROUTE_MOVE_END_FALLBACK_MS = 1500;
const ROUTE_ANIM_DURATION_MS = 650;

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

export function samplePolylineAt(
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

export function addRouteArrowsForPoints(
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

export function prefersReducedMotion(): boolean {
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

export interface AnimatePolylineParams {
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

export function animatePolylineDrawing(params: AnimatePolylineParams): () => void {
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

export function renderRoutes(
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
