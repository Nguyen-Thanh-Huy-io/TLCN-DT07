import L from 'leaflet';
import {
  MapRouteLinePattern,
  MapRouteStyle,
  type MapRouteEdge,
} from '../../types/block-builder.types';
import {
  MAP_ROUTE_STYLE_META,
  buildContinuousRouteSegments,
  buildCurvedRoutePoints,
  computeRouteAnimationDepths,
} from '../../utils/antique-map.strategy';
import {
  DIMMED_ROUTE_OPACITY,
  ROUTE_ARROW_Z_INDEX_OFFSET,
  escapeMarkerText,
  sanitizeHexColor,
  type ExplicitEdgeRenderOptions,
  type IndexedGeoPin,
  type RegisterRouteLabelFn,
  type RouteInlineLabelEntry,
} from './antique-leaflet-pins.util';
import {
  ROUTE_ANIM_STEP_DELAY_MS,
  addRouteArrowsForPoints,
  animatePolylineDrawing,
  samplePolylineAt,
} from './antique-leaflet-route-anim.util';

const ROUTE_LABEL_MIN_SEG_LENGTH_PX = 120;
const ROUTE_LABEL_MIN_CLEARANCE_PX = 48;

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
    dashArray = '10 6';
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

export function renderRouteLabels(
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
    return animatePolylineDrawing({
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

export function renderExplicitRouteEdges(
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
