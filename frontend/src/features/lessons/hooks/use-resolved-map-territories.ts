'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BoundaryCatalogScope,
  type ProvinceFeatureItem,
} from '@/features/historical-map/utils/province-picker.util';
import {
  loadStaticBoundariesByScope,
  resolveBoundaryIdsToGeoJson,
} from '@/features/historical-map/utils/static-boundary-cache.util';
import type { GeoJsonObjectLike } from '@/features/historical-map/utils/territory-geojson.util';
import {
  MapTerritoryScope,
  type MapTerritoryItem,
} from '../types/block-builder.types';
import type {
  SelectableProvinceOverlay,
  TerritoryOverlayItem,
} from '../components/islands/AntiqueLeafletCanvas';

const EMPTY_OVERLAYS: readonly TerritoryOverlayItem[] = [];
const EMPTY_PROVINCE_ITEMS: readonly ProvinceFeatureItem[] = [];
const MIN_FREEHAND_POINT_DELTA_DEG = 0.002;
const MIN_POLYGON_POINTS = 3;

function toCatalogScope(scope?: MapTerritoryScope): BoundaryCatalogScope {
  return scope === MapTerritoryScope.WORLD
    ? BoundaryCatalogScope.WORLD
    : BoundaryCatalogScope.VIETNAM;
}

export function simplifyDrawnPolygonPoints(
  points: readonly [number, number][],
): [number, number][] {
  if (points.length <= MIN_POLYGON_POINTS) {
    return points.map(([lat, lng]) => [lat, lng]);
  }
  const result: [number, number][] = [[points[0][0], points[0][1]]];
  for (let i = 1; i < points.length; i += 1) {
    const prev = result[result.length - 1];
    const curr = points[i];
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) >= MIN_FREEHAND_POINT_DELTA_DEG) {
      result.push([curr[0], curr[1]]);
    }
  }
  if (result.length < MIN_POLYGON_POINTS) {
    return points.slice(0, MIN_POLYGON_POINTS).map(([lat, lng]) => [lat, lng]);
  }
  return result;
}

export function useResolvedMapTerritories(
  territories: readonly MapTerritoryItem[],
): readonly TerritoryOverlayItem[] {
  const [resolvedGeoMap, setResolvedGeoMap] = useState<ReadonlyMap<string, GeoJsonObjectLike>>(
    () => new Map(),
  );

  const boundarySignature = useMemo(
    () =>
      territories
        .filter((t) => Array.isArray(t.boundaryIds) && t.boundaryIds.length > 0)
        .map((t) => `${t.id}:${t.scope ?? MapTerritoryScope.VIETNAM}:${(t.boundaryIds ?? []).join(',')}`)
        .join('|'),
    [territories],
  );

  useEffect(() => {
    if (!boundarySignature) return;
    let cancelled = false;
    const targets = territories.filter(
      (t) => Array.isArray(t.boundaryIds) && t.boundaryIds.length > 0,
    );

    void Promise.all(
      targets.map(async (item) => {
        const geo = await resolveBoundaryIdsToGeoJson(
          toCatalogScope(item.scope),
          item.boundaryIds ?? [],
        );
        return { id: item.id, geo };
      }),
    )
      .then((entries) => {
        if (cancelled) return;
        const nextMap = new Map<string, GeoJsonObjectLike>();
        for (const entry of entries) {
          if (entry.geo) {
            nextMap.set(entry.id, entry.geo);
          }
        }
        setResolvedGeoMap(nextMap);
      })
      .catch(() => {
        if (!cancelled) setResolvedGeoMap(new Map());
      });

    return () => {
      cancelled = true;
    };
  }, [boundarySignature, territories]);

  return useMemo(() => {
    if (territories.length === 0) return EMPTY_OVERLAYS;
    const overlays: TerritoryOverlayItem[] = [];
    for (const t of territories) {
      const hasBoundaryIds = Boolean(t.boundaryIds && t.boundaryIds.length > 0);
      const geoJson = hasBoundaryIds ? resolvedGeoMap.get(t.id) : undefined;
      const hasPolygon = Boolean(t.polygon && t.polygon.length >= MIN_POLYGON_POINTS);
      if (!geoJson && !hasPolygon) continue;
      overlays.push({
        id: t.id,
        name: t.name.trim() || 'Vùng lãnh thổ',
        subtitle: t.subtitle?.trim() || '',
        strokeColor: t.strokeColor,
        fillColor: t.fillColor,
        fillOpacity: t.fillOpacity,
        dashed: t.dashed,
        labelLat: t.labelLat,
        labelLng: t.labelLng,
        polygon: hasPolygon ? t.polygon : undefined,
        geoJson,
      });
    }
    return overlays;
  }, [territories, resolvedGeoMap]);
}

export function useSelectableBoundaryProvinces(
  enabled: boolean,
  scope: BoundaryCatalogScope,
): {
  readonly items: readonly ProvinceFeatureItem[];
  readonly selectableOverlays: readonly SelectableProvinceOverlay[];
  readonly loading: boolean;
} {
  const [loadedScope, setLoadedScope] = useState<BoundaryCatalogScope | null>(null);
  const [items, setItems] = useState<readonly ProvinceFeatureItem[]>(EMPTY_PROVINCE_ITEMS);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void loadStaticBoundariesByScope(scope)
      .then((rows) => {
        if (cancelled) return;
        setItems(rows);
        setLoadedScope(scope);
      })
      .catch(() => {
        if (cancelled) return;
        setItems(EMPTY_PROVINCE_ITEMS);
        setLoadedScope(scope);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, scope]);

  const loading = enabled && loadedScope !== scope;
  const activeItems = enabled && loadedScope === scope ? items : EMPTY_PROVINCE_ITEMS;

  const selectableOverlays = useMemo(
    () =>
      activeItems.map((item) => ({
        id: item.id,
        name: item.name,
        feature: item.feature,
      })),
    [activeItems],
  );

  return { items: activeItems, selectableOverlays, loading };
}
