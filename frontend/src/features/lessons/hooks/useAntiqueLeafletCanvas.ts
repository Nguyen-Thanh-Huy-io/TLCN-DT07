'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapTilePreset } from '../types/block-builder.types';
import { isValidGeoCoord } from '../utils/antique-map.strategy';
import { createAndAttachBaseMapLayer } from '../utils/leaflet-basemap.factory';
import {
  COMPARE_LEFT_PANE_NAME,
  COMPARE_RIGHT_PANE_NAME,
  EMPTY_DRAFT_POLYGON_POINTS,
  isLeafletMapReady,
  renderPinOverlayGroup,
  type AntiqueLeafletCanvasProps,
  type IndexedGeoPin,
  type RouteInlineLabelEntry,
} from '../components/islands/antique-leaflet-pins.util';
import {
  attachFreehandDrawHandlers,
  computeOffscreenIndicators,
  renderDraftPolygonPreview,
  type OffscreenIndicatorItem,
} from '../components/islands/antique-leaflet-freehand.util';
import { renderRouteLabels } from '../components/islands/antique-leaflet-route-edges.util';
import {
  addTerritoryToGroup,
  applyCompareClip,
  renderSelectableProvinces,
  renderTerritoryLabels,
} from '../components/islands/antique-leaflet-territories.util';
import {
  initializeAntiqueLeafletMap,
  scheduleAntiqueMapRoutes,
} from '../components/islands/antique-leaflet-lifecycle.util';

export function useAntiqueLeafletCanvas({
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
    const { layers, dispose } = initializeAntiqueLeafletMap({
      hostEl: hostRef.current,
      centerLat,
      centerLng,
      zoom,
      scrollWheelZoom,
      tilePreset,
      isFreehandActive: () => freehandDrawActiveRef.current,
      onMapClick: (lat, lng) => callbacksRef.current.onMapClick?.(lat, lng),
      onViewportChange: (lat, lng, z) => callbacksRef.current.onViewportChange?.(lat, lng, z),
      onMoveStart: () => {
        isMapMovingRef.current = true;
      },
      onMoveEnd: (map) => {
        isMapMovingRef.current = false;
        syncOffscreenIndicators(map);
        syncTerritoryLabels(map);
        syncRouteLabels(map);
        setZoomTick((n) => n + 1);
      },
      onSyncCompareClip: syncCompareClip,
      onInvalidateSync: (map) => {
        syncOffscreenIndicators(map);
        syncTerritoryLabels(map);
        syncRouteLabels(map);
        syncCompareClip(map);
      },
    });

    mapRef.current = layers.map;
    tileLayerRef.current = layers.tileLayer;
    provinceLayerRef.current = layers.provinceGroup;
    territoryLayerRef.current = layers.territoryGroup;
    territoryLabelLayerRef.current = layers.territoryLabelGroup;
    compareLeftLayerRef.current = layers.compareLeftGroup;
    compareRightLayerRef.current = layers.compareRightGroup;
    routeLayerRef.current = layers.routeGroup;
    routeLabelLayerRef.current = layers.routeLabelGroup;
    overlayLayerRef.current = layers.overlayGroup;
    draftPolygonLayerRef.current = layers.draftPolygonGroup;
    prevPresetRef.current = tilePreset;

    return () => {
      dispose();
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
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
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
    if (activePinIdRef.current !== prevActivePinIdRef.current) skipNextPinFlyRef.current = true;
    const [[minLat, minLng], [maxLat, maxLng]] = focusBounds;
    if (maxLng - minLng > 200) {
      isMapMovingRef.current = true;
      map.flyTo([(minLat + maxLat) / 2, 95], 3, { duration: 1.25, easeLinearity: 0.22 });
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
    const timer = window.setTimeout(() => map.invalidateSize(), 100);
    return () => window.clearTimeout(timer);
  }, [heightClass]);

  useEffect(() => {
    const group = provinceLayerRef.current;
    if (!group) return;
    renderSelectableProvinces(
      group,
      selectableProvinces,
      selectedProvinceIds,
      (provId) => callbacksRef.current.onToggleProvince?.(provId),
    );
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
    for (const t of territories) addTerritoryToGroup(group, t);
  }, [territories, isCompareActive]);

  useEffect(() => {
    territoryLabelsConfigRef.current = { territories, pins, hideOverlappingTerritoryLabels };
    const map = mapRef.current;
    if (!map) return;
    compareStateRef.current.active = isCompareActive;
    syncTerritoryLabels(map);
  }, [territories, pins, hideOverlappingTerritoryLabels, isCompareActive, syncTerritoryLabels]);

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
    compareStateRef.current = { active: isCompareActive, splitPercent: compareSplitPercent };
    const map = mapRef.current;
    if (map) syncCompareClip(map);
  }, [isCompareActive, compareSplitPercent, syncCompareClip]);

  const isInteractiveRoute = Boolean(onSelectRouteEdge);

  useEffect(() => {
    const group = routeLayerRef.current;
    const labelGroup = routeLabelLayerRef.current;
    const map = mapRef.current;
    if (!group || !labelGroup || !map) return;
    return scheduleAntiqueMapRoutes({
      map,
      group,
      labelGroup,
      pins,
      showRoute,
      routeStyle,
      routeEdges,
      activeRouteEdgeId,
      isInteractiveRoute,
      isMapMoving: () => isMapMovingRef.current,
      clearMapMoving: () => {
        isMapMovingRef.current = false;
      },
      setRouteLabelsConfig: (cfg) => {
        routeLabelsConfigRef.current = cfg;
      },
      syncRouteLabels,
      onSelectRouteEdge: (edgeId) => callbacksRef.current.onSelectRouteEdge?.(edgeId),
    });
  }, [pins, showRoute, routeStyle, routeEdges, activeRouteEdgeId, isInteractiveRoute, syncRouteLabels]);

  useEffect(() => {
    const group = overlayLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    renderPinOverlayGroup({
      map,
      group,
      pins,
      activePinId,
      pendingRouteFromPinId,
      showStepNumbers,
      activePinLabelOnly,
      autoLabelsMinZoom,
      enableClustering,
      onSelectPin: (pinId) => callbacksRef.current.onSelectPin?.(pinId),
    });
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
    if (draftPolygonLayerRef.current) {
      renderDraftPolygonPreview(draftPolygonLayerRef.current, draftPolygonPoints);
    }
  }, [draftPolygonPoints]);

  useEffect(() => {
    freehandDrawActiveRef.current = freehandDrawActive;
    const map = mapRef.current;
    if (!map || !freehandDrawActive) return;
    return attachFreehandDrawHandlers(
      map,
      () => draftPolygonLayerRef.current,
      (points) => callbacksRef.current.onFreehandStrokeComplete?.(points),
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

  return { hostRef, offscreenIndicators, handleOffscreenClick };
}
