'use client';

import { useCallback, useState } from 'react';
import { appToast } from '@/components/common/AppToastHost';
import type { TimelineMapTerritoryItem } from '@/services/entities/topic.service';
import {
  BoundaryCatalogScope,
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
import {
  DEFAULT_CENTER_LAT,
  DEFAULT_CENTER_LNG,
  DEFAULT_ZOOM,
  getTerritoryHydrationKey,
  resolveTerritoryBoundaryScope,
} from '../utils/timeline-map-pins.util';

export function useTimelineMapTerritoryState({
  provinces,
  worldCountries,
  hydratedGeoByKey,
  setViewCenter,
  onEnterTerritoryEdit,
}: {
  provinces: readonly ProvinceFeatureItem[];
  worldCountries: readonly ProvinceFeatureItem[];
  hydratedGeoByKey: Record<string, GeoJsonObjectLike>;
  setViewCenter: (next: { lat: number; lng: number; zoom: number }) => void;
  onEnterTerritoryEdit: () => void;
}) {
  const [boundaryScope, setBoundaryScope] = useState<BoundaryCatalogScope>(
    BoundaryCatalogScope.VIETNAM,
  );
  const [selectedProvinceIds, setSelectedProvinceIds] = useState<Set<string>>(() => new Set());
  const [focusSelectedOnly, setFocusSelectedOnly] = useState(false);
  const [focusBounds, setFocusBounds] = useState<GeoJsonBounds | null>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);
  const [editingTerritory, setEditingTerritory] = useState<TimelineMapTerritoryItem | null>(null);
  const [initialTerritoryNodeId, setInitialTerritoryNodeId] = useState<string | null>(null);
  const [territoryCardKey, setTerritoryCardKey] = useState(0);
  const [territoryDrawMode, setTerritoryDrawMode] = useState(false);
  const [freehandPanMode, setFreehandPanMode] = useState(false);
  const [drawnGeoJson, setDrawnGeoJson] = useState<GeoJsonObjectLike | null>(null);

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
    const picked = [...provinces, ...worldCountries].filter((p) =>
      selectedProvinceIds.has(p.id),
    );
    if (picked.length === 0) return;
    triggerFocusBounds(
      computeGeoJsonBounds({
        type: 'FeatureCollection',
        features: picked.map((p) => p.feature),
      }),
    );
  }, [provinces, worldCountries, selectedProvinceIds, triggerFocusBounds]);

  const handleSelectTerritoryForEdit = (terr: TimelineMapTerritoryItem) => {
    onEnterTerritoryEdit();
    resetTerritoryDraft();
    setEditingTerritory(terr);
    setTerritoryCardKey((k) => k + 1);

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

  const handleBoundaryScopeChange = (next: BoundaryCatalogScope) => {
    setBoundaryScope(next);
    setViewCenter(
      next === BoundaryCatalogScope.WORLD
        ? { lat: 20.0, lng: 75.0, zoom: 3 }
        : { lat: DEFAULT_CENTER_LAT, lng: DEFAULT_CENTER_LNG, zoom: DEFAULT_ZOOM },
    );
  };

  return {
    boundaryScope,
    selectedProvinceIds,
    setSelectedProvinceIds,
    focusSelectedOnly,
    setFocusSelectedOnly,
    focusBounds,
    focusTrigger,
    editingTerritory,
    setEditingTerritory,
    initialTerritoryNodeId,
    setInitialTerritoryNodeId,
    territoryCardKey,
    setTerritoryCardKey,
    territoryDrawMode,
    freehandPanMode,
    drawnGeoJson,
    setDrawnGeoJson,
    resetTerritoryDraft,
    triggerFocusBounds,
    handleToggleProvince,
    handleToggleRegion,
    handleToggleDrawMode,
    handleToggleFreehandPanMode,
    handleRedrawFreehand,
    handleFreehandStrokeComplete,
    handleFocusSelected,
    handleSelectTerritoryForEdit,
    handleBoundaryScopeChange,
  };
}
