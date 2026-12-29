import L from 'leaflet';
import {
  MapRouteStyle,
  MapTilePreset,
  type MapPinItem,
  type MapRouteEdge,
} from '../../types/block-builder.types';
import {
  VIETNAM_SOVEREIGNTY_LABELS,
  isValidGeoCoord,
} from '../../utils/antique-map.strategy';
import { createAndAttachBaseMapLayer } from '../../utils/leaflet-basemap.factory';
import {
  COMPARE_LEFT_PANE_NAME,
  COMPARE_PANE_Z_INDEX,
  COMPARE_RIGHT_PANE_NAME,
  TERRITORIES_PANE_NAME,
  TERRITORIES_PANE_Z_INDEX,
  WORLD_MAX_BOUNDS,
  escapeMarkerText,
  type IndexedGeoPin,
  type RegisterRouteLabelFn,
  type RouteInlineLabelEntry,
} from './antique-leaflet-pins.util';
import {
  ROUTE_MOVE_END_FALLBACK_MS,
  prefersReducedMotion,
  renderRoutes,
} from './antique-leaflet-route-anim.util';
import { renderExplicitRouteEdges } from './antique-leaflet-route-edges.util';

export interface AntiqueMapLayerRefs {
  map: L.Map;
  tileLayer: L.Layer;
  provinceGroup: L.LayerGroup;
  territoryGroup: L.LayerGroup;
  territoryLabelGroup: L.LayerGroup;
  compareLeftGroup: L.LayerGroup;
  compareRightGroup: L.LayerGroup;
  routeGroup: L.LayerGroup;
  routeLabelGroup: L.LayerGroup;
  overlayGroup: L.LayerGroup;
  draftPolygonGroup: L.LayerGroup;
}

export function initializeAntiqueLeafletMap(params: {
  hostEl: HTMLDivElement;
  centerLat: number;
  centerLng: number;
  zoom: number;
  scrollWheelZoom: boolean;
  tilePreset: MapTilePreset;
  isFreehandActive: () => boolean;
  onMapClick: (lat: number, lng: number) => void;
  onViewportChange: (lat: number, lng: number, zoom: number) => void;
  onMoveStart: () => void;
  onMoveEnd: (map: L.Map) => void;
  onSyncCompareClip: (map: L.Map) => void;
  onInvalidateSync: (map: L.Map) => void;
}): { layers: AntiqueMapLayerRefs; dispose: () => void } {
  const {
    hostEl,
    centerLat,
    centerLng,
    zoom,
    scrollWheelZoom,
    tilePreset,
    isFreehandActive,
    onMapClick,
    onViewportChange,
    onMoveStart,
    onMoveEnd,
    onSyncCompareClip,
    onInvalidateSync,
  } = params;

  const map = L.map(hostEl, {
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

  const layers: AntiqueMapLayerRefs = {
    map,
    tileLayer,
    provinceGroup: L.layerGroup().addTo(map),
    territoryGroup: L.layerGroup().addTo(map),
    territoryLabelGroup: L.layerGroup().addTo(map),
    compareLeftGroup: L.layerGroup().addTo(map),
    compareRightGroup: L.layerGroup().addTo(map),
    routeGroup: L.layerGroup().addTo(map),
    routeLabelGroup: L.layerGroup().addTo(map),
    overlayGroup: L.layerGroup().addTo(map),
    draftPolygonGroup: L.layerGroup().addTo(map),
  };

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
    if (isFreehandActive()) return;
    onMapClick(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
  });

  map.on('movestart zoomstart', onMoveStart);
  map.on('move zoom moveend zoomend resize', () => onSyncCompareClip(map));
  map.on('moveend zoomend', () => {
    const c = map.getCenter();
    onViewportChange(Number(c.lat.toFixed(5)), Number(c.lng.toFixed(5)), map.getZoom());
    onMoveEnd(map);
  });

  let resizeRafId: number | null = null;
  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          if (resizeRafId !== null) return;
          resizeRafId = window.requestAnimationFrame(() => {
            resizeRafId = null;
            map.invalidateSize();
            onInvalidateSync(map);
          });
        })
      : null;
  resizeObserver?.observe(hostEl);

  const resizeTimer = window.setTimeout(() => {
    map.invalidateSize();
    onInvalidateSync(map);
  }, 120);

  return {
    layers,
    dispose: () => {
      window.clearTimeout(resizeTimer);
      if (resizeRafId !== null) {
        window.cancelAnimationFrame(resizeRafId);
        resizeRafId = null;
      }
      resizeObserver?.disconnect();
      map.remove();
    },
  };
}

export function scheduleAntiqueMapRoutes(params: {
  map: L.Map;
  group: L.LayerGroup;
  labelGroup: L.LayerGroup;
  pins: readonly MapPinItem[];
  showRoute: boolean;
  routeStyle?: MapRouteStyle;
  routeEdges?: readonly MapRouteEdge[];
  activeRouteEdgeId: string | null;
  isInteractiveRoute: boolean;
  isMapMoving: () => boolean;
  clearMapMoving: () => void;
  setRouteLabelsConfig: (cfg: {
    entries: readonly RouteInlineLabelEntry[];
    geoPins: readonly IndexedGeoPin[];
  }) => void;
  syncRouteLabels: (map: L.Map) => void;
  onSelectRouteEdge: (edgeId: string) => void;
}): () => void {
  const {
    map,
    group,
    labelGroup,
    pins,
    showRoute,
    routeStyle,
    routeEdges,
    activeRouteEdgeId,
    isInteractiveRoute,
    isMapMoving,
    clearMapMoving,
    setRouteLabelsConfig,
    syncRouteLabels,
    onSelectRouteEdge,
  } = params;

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
  setRouteLabelsConfig({ entries: labelEntries, geoPins });

  const registerLabel: RegisterRouteLabelFn = (entry, flushNow) => {
    if (isDisposed) return;
    labelEntries.push(entry);
    if (flushNow) syncRouteLabels(map);
  };

  const shouldAnimateRoutes = !isInteractiveRoute && !prefersReducedMotion();

  const runDraw = () => {
    if (isDisposed) return;
    if (routeEdges !== undefined) {
      cancelAnimation = renderExplicitRouteEdges(group, geoPins, routeEdges, {
        activeRouteEdgeId,
        interactive: isInteractiveRoute,
        animate: shouldAnimateRoutes,
        onSelectRouteEdge,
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

  if (shouldAnimateRoutes && isMapMoving()) {
    map.once('moveend', startDraw);
    fallbackTimer = window.setTimeout(() => {
      clearMapMoving();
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
}
