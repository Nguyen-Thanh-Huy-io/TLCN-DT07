import { describe, expect, it } from 'vitest';
import {
  buildPolygonGeoJsonFromPoints,
  computeGeoJsonBounds,
  computeGeoJsonCenter,
  draftPointsToGeoJsonPolygon,
  parseTerritoryGeoJson,
  simplifyGeoJson,
} from '@/features/historical-map/utils/territory-geojson.util';

describe('territory-geojson.util', () => {
  it('draftPointsToGeoJsonPolygon đóng vòng [lng, lat] và cần ít nhất 3 đỉnh', () => {
    expect(draftPointsToGeoJsonPolygon([[21, 105], [22, 106]])).toBeNull();

    const poly = draftPointsToGeoJsonPolygon([
      [21.0, 105.0],
      [22.0, 106.0],
      [20.5, 106.5],
    ]);
    expect(poly).not.toBeNull();
    expect(poly?.type).toBe('Polygon');
    const coords = (poly?.coordinates as number[][][])[0];
    expect(coords).toHaveLength(4);
    expect(coords[0]).toEqual([105, 21]);
    expect(coords[coords.length - 1]).toEqual(coords[0]);
  });

  it('parseTerritoryGeoJson chấp nhận Polygon, Feature, FeatureCollection và chặn dữ liệu lỗi', () => {
    const validPolygon = JSON.stringify({
      type: 'Polygon',
      coordinates: [[[105, 21], [107, 21], [106, 19], [105, 21]]],
    });
    const res1 = parseTerritoryGeoJson(validPolygon);
    expect(res1.ok).toBe(true);
    if (res1.ok) {
      expect(res1.center).toEqual({ lat: 20, lng: 106 });
    }

    const validFeature = JSON.stringify({
      type: 'Feature',
      properties: { name: 'Phù Nam' },
      geometry: {
        type: 'MultiPolygon',
        coordinates: [[[[104, 10], [106, 10], [105, 9], [104, 10]]]],
      },
    });
    expect(parseTerritoryGeoJson(validFeature).ok).toBe(true);

    const validCollection = JSON.stringify({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          geometry: {
            type: 'Polygon',
            coordinates: [[[107, 15], [109, 15], [108, 12], [107, 15]]],
          },
        },
      ],
    });
    expect(parseTerritoryGeoJson(validCollection).ok).toBe(true);

    expect(parseTerritoryGeoJson('').ok).toBe(false);
    expect(parseTerritoryGeoJson('{bad json').ok).toBe(false);
    expect(parseTerritoryGeoJson('{"type":"Point","coordinates":[105,21]}').ok).toBe(false);
    expect(parseTerritoryGeoJson('{"type":"Polygon","coordinates":[[[105,21],[106,21]]]}').ok).toBe(false);
  });

  it('computeGeoJsonCenter và computeGeoJsonBounds xử lý đúng tọa độ hợp lệ/rỗng', () => {
    expect(computeGeoJsonCenter({ type: 'Polygon', coordinates: [] })).toBeNull();
    expect(computeGeoJsonBounds({ type: 'Polygon', coordinates: [] })).toBeNull();
    expect(
      computeGeoJsonBounds({
        type: 'Polygon',
        coordinates: [[[102, 10], [107, 10], [107, 14], [102, 10]]],
      }),
    ).toEqual([
      [10, 102],
      [14, 107],
    ]);
  });

  it('simplifyGeoJson giảm số điểm, giữ vòng khép kín, làm tròn 4 chữ số thập phân và không mutate input', () => {
    const noisyRing: Array<[number, number]> = [
      [105.123456, 21.123456],
      [105.500001, 21.1241],
      [106.000002, 21.1238],
      [106.500003, 21.1242],
      [107.123456, 21.123456],
      [107.124001, 20.5],
      [107.123456, 19.123456],
      [106.123456, 19.1239],
      [105.123456, 19.123456],
      [105.123456, 21.123456],
    ];
    const input = {
      type: 'Polygon',
      coordinates: [noisyRing],
    };
    const snapshot = JSON.stringify(input);

    const simplified = simplifyGeoJson(input, 0.008);
    expect(JSON.stringify(input)).toBe(snapshot);

    const outRing = (simplified.coordinates as number[][][])[0];
    expect(outRing.length).toBeLessThan(noisyRing.length);
    expect(outRing.length).toBeGreaterThanOrEqual(4);
    expect(outRing[0]).toEqual(outRing[outRing.length - 1]);
    for (const [lng, lat] of outRing) {
      expect(lng).toBe(Number(lng.toFixed(4)));
      expect(lat).toBe(Number(lat.toFixed(4)));
    }
  });

  it('simplifyGeoJson giữ tối thiểu 4 điểm kể cả tolerance lớn và xử lý Feature/MultiPolygon', () => {
    const feature = {
      type: 'Feature',
      properties: { name: 'Đại Việt' },
      geometry: {
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [105.00009, 20.00009],
              [105.2, 20.01],
              [105.4, 20.02],
              [105.6, 20.01],
              [106.00009, 20.00009],
              [105.5, 20.50009],
              [105.00009, 20.00009],
            ],
          ],
        ],
      },
    };

    const simplified = simplifyGeoJson(feature, 50);
    expect(simplified.type).toBe('Feature');
    expect((simplified.properties as { name: string }).name).toBe('Đại Việt');
    const geometry = simplified.geometry as { type: string; coordinates: number[][][][] };
    expect(geometry.type).toBe('MultiPolygon');
    const ring = geometry.coordinates[0][0];
    expect(ring.length).toBe(4);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    expect(ring[0]).toEqual([105.0001, 20.0001]);
  });

  it('buildPolygonGeoJsonFromPoints trả null nếu < 3 điểm và tạo Polygon hợp lệ có center khi >= 3 điểm', () => {
    expect(buildPolygonGeoJsonFromPoints([])).toBeNull();
    expect(buildPolygonGeoJsonFromPoints([[21, 105]])).toBeNull();
    expect(
      buildPolygonGeoJsonFromPoints([
        [21, 105],
        [22, 106],
      ]),
    ).toBeNull();

    const result = buildPolygonGeoJsonFromPoints([
      [20.00009, 105.00009],
      [20.00009, 106.00001],
      [20.0005, 107.00001],
      [22.00001, 107.00001],
      [22.00001, 105.00009],
    ]);
    expect(result).not.toBeNull();
    expect(result?.geoJson.type).toBe('Polygon');
    const ring = (result?.geoJson.coordinates as number[][][])[0];
    expect(ring.length).toBe(5);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    expect(ring[0]).toEqual([105.0001, 20.0001]);
    expect(result?.center).toEqual({ lat: 21.0001, lng: 106.0001 });
  });
});
