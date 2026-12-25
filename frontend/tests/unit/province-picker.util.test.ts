import { describe, expect, it } from 'vitest';
import {
  BoundaryCatalogScope,
  VietnamGeoRegionId,
  buildTerritoryGeoJsonFromProvinces,
  classifyProvinceRegion,
  extractProvinceFeatures,
  extractWorldCountryFeatures,
  searchBoundaryFeatures,
} from '@/features/historical-map/utils/province-picker.util';

describe('province-picker.util', () => {
  it('classifyProvinceRegion phân vùng địa lý chính xác kể cả có/không dấu', () => {
    expect(classifyProvinceRegion('Hà Nội')).toBe(VietnamGeoRegionId.NORTH);
    expect(classifyProvinceRegion('Thừa Thiên - Huế')).toBe(VietnamGeoRegionId.NORTH_CENTRAL);
    expect(classifyProvinceRegion('Đà Nẵng')).toBe(VietnamGeoRegionId.SOUTH_CENTRAL);
    expect(classifyProvinceRegion('Đắk Lắk')).toBe(VietnamGeoRegionId.CENTRAL_HIGHLANDS);
    expect(classifyProvinceRegion('TP. Hồ Chí Minh')).toBe(VietnamGeoRegionId.SOUTHEAST);
    expect(classifyProvinceRegion('Kiên Giang')).toBe(VietnamGeoRegionId.MEKONG);
  });

  it('extractProvinceFeatures và buildTerritoryGeoJsonFromProvinces dựng đúng FeatureCollection', () => {
    const sampleFc = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { name: 'Kiên Giang', slug: 'vietnam-kiengiang' },
          geometry: {
            type: 'Polygon',
            coordinates: [[[104.5, 9.5], [105.5, 9.5], [105.5, 10.5], [104.5, 9.5]]],
          },
        },
        {
          type: 'Feature',
          properties: { name: 'Hà Nội', slug: 'vietnam-hanoi' },
          geometry: {
            type: 'Polygon',
            coordinates: [[[105.3, 20.6], [106.0, 20.6], [106.0, 21.4], [105.3, 20.6]]],
          },
        },
        { type: 'Feature', properties: { name: 'NoGeo' } },
      ],
    };

    const list = extractProvinceFeatures(sampleFc);
    expect(list).toHaveLength(2);
    expect(list.some((p) => p.id === 'vietnam-kiengiang')).toBe(true);
    expect(list.some((p) => p.id === 'vietnam-hanoi')).toBe(true);

    expect(buildTerritoryGeoJsonFromProvinces([])).toBeNull();
    const built = buildTerritoryGeoJsonFromProvinces(list);
    expect(built?.geoJson.type).toBe('FeatureCollection');
    expect((built?.geoJson.features as unknown[]).length).toBe(2);
    expect(built?.center).not.toBeNull();
  });

  it('extractWorldCountryFeatures ánh xạ tên tiếng Việt và searchBoundaryFeatures tìm không dấu', () => {
    const worldFc = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'KHM',
          properties: { name: 'Cambodia' },
          geometry: {
            type: 'Polygon',
            coordinates: [[[102, 10], [107, 10], [107, 14], [102, 10]]],
          },
        },
        {
          type: 'Feature',
          id: 'EGY',
          properties: { name: 'Egypt' },
          geometry: {
            type: 'Polygon',
            coordinates: [[[25, 22], [35, 22], [35, 31], [25, 22]]],
          },
        },
      ],
    };

    const countries = extractWorldCountryFeatures(worldFc);
    expect(countries).toHaveLength(2);
    expect(countries.find((c) => c.id === 'world-khm')?.name).toBe('Campuchia (Cambodia)');
    expect(countries.find((c) => c.id === 'world-egy')?.scope).toBe(BoundaryCatalogScope.WORLD);

    expect(searchBoundaryFeatures(countries, 'campuchia')).toHaveLength(1);
    expect(searchBoundaryFeatures(countries, 'ai cap')[0].id).toBe('world-egy');
    expect(searchBoundaryFeatures(countries, 'egypt')[0].id).toBe('world-egy');
    expect(searchBoundaryFeatures(countries, '')).toHaveLength(0);
  });
});
