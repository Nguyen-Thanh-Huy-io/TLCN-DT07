import { TimelineApiService } from '@/services/entities/topic.service';
import {
  BoundaryCatalogScope,
  buildTerritoryGeoJsonFromProvinces,
  extractProvinceFeatures,
  extractWorldCountryFeatures,
  type ProvinceFeatureItem,
} from './province-picker.util';
import type { GeoJsonObjectLike } from './territory-geojson.util';

const STATIC_BOUNDARY_PATHS: Readonly<Record<BoundaryCatalogScope, string>> = {
  [BoundaryCatalogScope.VIETNAM]: '/geo/vietnam-provinces.geojson',
  [BoundaryCatalogScope.WORLD]: '/geo/world-countries.geojson',
};

const STATIC_BOUNDARY_EXTRACTORS: Readonly<
  Record<BoundaryCatalogScope, (fc: unknown) => ProvinceFeatureItem[]>
> = {
  [BoundaryCatalogScope.VIETNAM]: extractProvinceFeatures,
  [BoundaryCatalogScope.WORLD]: extractWorldCountryFeatures,
};

const boundariesPromiseCache = new Map<
  BoundaryCatalogScope,
  Promise<readonly ProvinceFeatureItem[]>
>();

const boundariesIndexCache = new Map<
  BoundaryCatalogScope,
  Map<string, ProvinceFeatureItem>
>();

function clearScopeCache(scope: BoundaryCatalogScope): void {
  boundariesPromiseCache.delete(scope);
  boundariesIndexCache.delete(scope);
}

export async function loadStaticBoundariesByScope(
  scope: BoundaryCatalogScope,
): Promise<readonly ProvinceFeatureItem[]> {
  const cachedPromise = boundariesPromiseCache.get(scope);
  if (cachedPromise) {
    return cachedPromise;
  }

  const path = STATIC_BOUNDARY_PATHS[scope];
  const extractor = STATIC_BOUNDARY_EXTRACTORS[scope];

  const loadPromise = TimelineApiService.loadStaticGeoJson(path)
    .then((raw) => {
      if (!raw) {
        clearScopeCache(scope);
        return [];
      }
      const items = extractor(raw);
      const index = new Map<string, ProvinceFeatureItem>();
      for (const item of items) {
        index.set(item.id, item);
      }
      boundariesIndexCache.set(scope, index);
      return items;
    })
    .catch((error: unknown) => {
      clearScopeCache(scope);
      throw error;
    });

  boundariesPromiseCache.set(scope, loadPromise);
  return loadPromise;
}

export async function resolveBoundaryIdsToGeoJson(
  scope: BoundaryCatalogScope,
  boundaryIds: readonly string[],
): Promise<GeoJsonObjectLike | null> {
  if (boundaryIds.length === 0) return null;

  await loadStaticBoundariesByScope(scope);
  const index = boundariesIndexCache.get(scope);
  if (!index || index.size === 0) return null;

  const selected: ProvinceFeatureItem[] = [];
  const seen = new Set<string>();
  for (const rawId of boundaryIds) {
    const id = rawId.trim();
    if (!id || seen.has(id)) continue;
    const item = index.get(id);
    if (item) {
      seen.add(id);
      selected.push(item);
    }
  }

  return buildTerritoryGeoJsonFromProvinces(selected)?.geoJson ?? null;
}
