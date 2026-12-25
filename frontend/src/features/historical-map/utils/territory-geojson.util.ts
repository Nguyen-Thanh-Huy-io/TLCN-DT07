export interface GeoJsonObjectLike {
  readonly type: string;
  readonly [key: string]: unknown;
}

export type ParsedGeoJsonResult =
  | {
      readonly ok: true;
      readonly geoJson: GeoJsonObjectLike;
      readonly center: { readonly lat: number; readonly lng: number } | null;
    }
  | { readonly ok: false; readonly error: string };

export interface TerritoryColorPreset {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly fillOpacity: number;
  readonly dashed: boolean;
}

export const TERRITORY_COLOR_PRESETS: readonly TerritoryColorPreset[] = [
  {
    id: 'trung-vuong',
    label: 'Cam Đại Việt / Trưng Vương',
    shortLabel: 'Cam',
    fillColor: '#E89B73',
    strokeColor: '#2B1B17',
    fillOpacity: 0.48,
    dashed: false,
  },
  {
    id: 'phu-nam',
    label: 'Tím Phù Nam',
    shortLabel: 'Tím',
    fillColor: '#C4B5FD',
    strokeColor: '#6D28D9',
    fillOpacity: 0.42,
    dashed: false,
  },
  {
    id: 'sa-huynh',
    label: 'Xanh ngọc Sa Huỳnh (nét đứt)',
    shortLabel: 'Ngọc',
    fillColor: '#99F6E4',
    strokeColor: '#0F766E',
    fillOpacity: 0.36,
    dashed: true,
  },
  {
    id: 'dang-ngoai',
    label: 'Xanh lam Đàng Ngoài',
    shortLabel: 'Lam',
    fillColor: '#93C5FD',
    strokeColor: '#1E3A8A',
    fillOpacity: 0.38,
    dashed: false,
  },
  {
    id: 'champa',
    label: 'Vàng đồng Champa / Đàng Trong',
    shortLabel: 'Vàng',
    fillColor: '#FCD34D',
    strokeColor: '#B45309',
    fillOpacity: 0.4,
    dashed: false,
  },
  {
    id: 'crimson',
    label: 'Đỏ son',
    shortLabel: 'Đỏ',
    fillColor: '#FCA5A5',
    strokeColor: '#991B1B',
    fillOpacity: 0.38,
    dashed: false,
  },
  {
    id: 'sage-green',
    label: 'Xanh lá',
    shortLabel: 'Lá',
    fillColor: '#86EFAC',
    strokeColor: '#166534',
    fillOpacity: 0.38,
    dashed: false,
  },
  {
    id: 'rose',
    label: 'Hồng đất',
    shortLabel: 'Hồng',
    fillColor: '#F9A8D4',
    strokeColor: '#9D174D',
    fillOpacity: 0.38,
    dashed: false,
  },
  {
    id: 'slate',
    label: 'Xám đá',
    shortLabel: 'Xám',
    fillColor: '#CBD5E1',
    strokeColor: '#334155',
    fillOpacity: 0.36,
    dashed: false,
  },
];

const GEOJSON_TYPE = {
  POLYGON: 'Polygon',
  MULTI_POLYGON: 'MultiPolygon',
  FEATURE: 'Feature',
  FEATURE_COLLECTION: 'FeatureCollection',
} as const;

const VALID_GEOJSON_TYPES = new Set<string>([
  GEOJSON_TYPE.POLYGON,
  GEOJSON_TYPE.MULTI_POLYGON,
  GEOJSON_TYPE.FEATURE,
  GEOJSON_TYPE.FEATURE_COLLECTION,
]);

const SIMPLIFIED_COORD_PRECISION = 4;
const DEFAULT_SIMPLIFY_TOLERANCE_DEG = 0.008;
const DRAWN_POLYGON_SIMPLIFY_TOLERANCE_DEG = 0.003;
const MIN_CLOSED_RING_POINTS = 4;

function collectCoordinates(node: unknown, out: Array<[number, number]>): void {
  if (!Array.isArray(node)) return;
  if (
    node.length >= 2 &&
    typeof node[0] === 'number' &&
    typeof node[1] === 'number' &&
    Number.isFinite(node[0]) &&
    Number.isFinite(node[1])
  ) {
    // GeoJSON order is [lng, lat]
    out.push([node[0], node[1]]);
    return;
  }
  for (const child of node) {
    collectCoordinates(child, out);
  }
}

function collectGeoJsonCoords(
  obj: unknown,
  out: Array<[number, number]>,
): void {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
  const record = obj as Record<string, unknown>;
  if ('coordinates' in record) {
    collectCoordinates(record.coordinates, out);
  }
  if ('geometry' in record && record.geometry) {
    collectGeoJsonCoords(record.geometry, out);
  }
  if (Array.isArray(record.features)) {
    for (const feature of record.features) {
      collectGeoJsonCoords(feature, out);
    }
  }
}

export type GeoJsonBounds = readonly [
  readonly [number, number],
  readonly [number, number],
];

export function computeGeoJsonBounds(geoJson: unknown): GeoJsonBounds | null {
  const coords: Array<[number, number]> = [];
  collectGeoJsonCoords(geoJson, coords);
  if (coords.length === 0) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const [lng, lat] of coords) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }

  return [
    [Number(minLat.toFixed(4)), Number(minLng.toFixed(4))],
    [Number(maxLat.toFixed(4)), Number(maxLng.toFixed(4))],
  ];
}

export function computeGeoJsonCenter(
  geoJson: unknown,
): { lat: number; lng: number } | null {
  const bounds = computeGeoJsonBounds(geoJson);
  if (!bounds) return null;
  const [[minLat, minLng], [maxLat, maxLng]] = bounds;

  return {
    lat: Number(((minLat + maxLat) / 2).toFixed(4)),
    lng: Number(((minLng + maxLng) / 2).toFixed(4)),
  };
}

export function draftPointsToGeoJsonPolygon(
  points: readonly (readonly [number, number])[],
): GeoJsonObjectLike | null {
  if (points.length < 3) return null;
  const ring: Array<[number, number]> = points.map(([lat, lng]) => [
    Number(lng.toFixed(5)),
    Number(lat.toFixed(5)),
  ]);
  const [firstLng, firstLat] = ring[0];
  const [lastLng, lastLat] = ring[ring.length - 1];
  if (firstLng !== lastLng || firstLat !== lastLat) {
    ring.push([firstLng, firstLat]);
  }
  return {
    type: GEOJSON_TYPE.POLYGON,
    coordinates: [ring],
  };
}

function roundCoord(value: number): number {
  return Number(value.toFixed(SIMPLIFIED_COORD_PRECISION));
}

function roundPosition(point: readonly [number, number]): [number, number] {
  return [roundCoord(point[0]), roundCoord(point[1])];
}

function isGeoJsonObjectLike(value: unknown): value is GeoJsonObjectLike {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof (value as { type?: unknown }).type === 'string'
  );
}

function parseRingPoints(rawRing: unknown): Array<[number, number]> {
  if (!Array.isArray(rawRing)) return [];
  const points: Array<[number, number]> = [];
  for (const node of rawRing) {
    if (
      Array.isArray(node) &&
      node.length >= 2 &&
      typeof node[0] === 'number' &&
      typeof node[1] === 'number' &&
      Number.isFinite(node[0]) &&
      Number.isFinite(node[1])
    ) {
      points.push([node[0], node[1]]);
    }
  }
  return points;
}

function ensureClosedRing(
  ring: Array<[number, number]>,
): Array<[number, number]> {
  if (ring.length === 0) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    return [...ring, [first[0], first[1]]];
  }
  return ring;
}

function perpendicularDistance(
  point: readonly [number, number],
  start: readonly [number, number],
  end: readonly [number, number],
): number {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  if (dx === 0 && dy === 0) {
    return Math.hypot(point[0] - start[0], point[1] - start[1]);
  }
  const numerator = Math.abs(
    dy * point[0] - dx * point[1] + end[0] * start[1] - end[1] * start[0],
  );
  return numerator / Math.hypot(dx, dy);
}

function findFarthestPoint(
  points: readonly [number, number][],
  first: number,
  last: number,
): { index: number; maxDistance: number } {
  let maxDistance = -1;
  let index = first;
  const start = points[first];
  const end = points[last];
  for (let i = first + 1; i < last; i += 1) {
    const dist = perpendicularDistance(points[i], start, end);
    if (dist > maxDistance) {
      maxDistance = dist;
      index = i;
    }
  }
  return { index, maxDistance };
}

function collectKeptIndices(keep: Uint8Array): number[] {
  const indices: number[] = [];
  for (let i = 0; i < keep.length; i += 1) {
    if (keep[i] === 1) indices.push(i);
  }
  return indices;
}

function ensureMinimumKeptIndices(
  points: readonly [number, number][],
  keep: Uint8Array,
  minCount: number,
): void {
  const target = Math.min(minCount, points.length);
  let kept = collectKeptIndices(keep);

  while (kept.length < target) {
    let bestIndex = -1;
    let bestDistance = -1;
    for (let s = 0; s < kept.length - 1; s += 1) {
      const candidate = findFarthestPoint(points, kept[s], kept[s + 1]);
      if (
        candidate.index > kept[s] &&
        candidate.index < kept[s + 1] &&
        candidate.maxDistance > bestDistance
      ) {
        bestDistance = candidate.maxDistance;
        bestIndex = candidate.index;
      }
    }
    if (bestIndex === -1) break;
    keep[bestIndex] = 1;
    kept = collectKeptIndices(keep);
  }
}

function markDouglasPeuckerPoints(
  points: readonly [number, number][],
  keep: Uint8Array,
  toleranceDeg: number,
): void {
  if (points.length <= 2) return;
  if (toleranceDeg <= 0) {
    keep.fill(1);
    return;
  }
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const range = stack.pop();
    if (!range) continue;
    const [first, last] = range;
    const { index, maxDistance } = findFarthestPoint(points, first, last);
    if (maxDistance > toleranceDeg && index > first && index < last) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
}

function simplifyRing(
  rawRing: unknown,
  toleranceDeg: number,
): Array<[number, number]> {
  const closed = ensureClosedRing(parseRingPoints(rawRing));
  if (closed.length === 0) return [];

  const keep = new Uint8Array(closed.length);
  keep[0] = 1;
  keep[closed.length - 1] = 1;

  markDouglasPeuckerPoints(closed, keep, toleranceDeg);
  ensureMinimumKeptIndices(closed, keep, MIN_CLOSED_RING_POINTS);
  const rounded = collectKeptIndices(keep).map((i) => roundPosition(closed[i]));
  return ensureClosedRing(rounded);
}

function simplifyPolygonCoordinates(
  rawCoords: unknown,
  toleranceDeg: number,
): Array<Array<[number, number]>> {
  if (!Array.isArray(rawCoords)) return [];
  return rawCoords.map((ring) => simplifyRing(ring, toleranceDeg));
}

function simplifyMultiPolygonCoordinates(
  rawCoords: unknown,
  toleranceDeg: number,
): Array<Array<Array<[number, number]>>> {
  if (!Array.isArray(rawCoords)) return [];
  return rawCoords.map((polygon) =>
    simplifyPolygonCoordinates(polygon, toleranceDeg),
  );
}

export function simplifyGeoJson(
  geoJson: GeoJsonObjectLike,
  toleranceDeg = DEFAULT_SIMPLIFY_TOLERANCE_DEG,
): GeoJsonObjectLike {
  if (geoJson.type === GEOJSON_TYPE.POLYGON) {
    return {
      ...geoJson,
      coordinates: simplifyPolygonCoordinates(geoJson.coordinates, toleranceDeg),
    };
  }
  if (geoJson.type === GEOJSON_TYPE.MULTI_POLYGON) {
    return {
      ...geoJson,
      coordinates: simplifyMultiPolygonCoordinates(
        geoJson.coordinates,
        toleranceDeg,
      ),
    };
  }
  if (geoJson.type === GEOJSON_TYPE.FEATURE) {
    return {
      ...geoJson,
      geometry: isGeoJsonObjectLike(geoJson.geometry)
        ? simplifyGeoJson(geoJson.geometry, toleranceDeg)
        : geoJson.geometry,
    };
  }
  if (geoJson.type === GEOJSON_TYPE.FEATURE_COLLECTION) {
    const features = Array.isArray(geoJson.features)
      ? geoJson.features.map((feature) =>
          isGeoJsonObjectLike(feature)
            ? simplifyGeoJson(feature, toleranceDeg)
            : feature,
        )
      : geoJson.features;
    return {
      ...geoJson,
      features,
    };
  }
  return { ...geoJson };
}

export function buildPolygonGeoJsonFromPoints(
  points: readonly [number, number][],
): {
  readonly geoJson: GeoJsonObjectLike;
  readonly center: { readonly lat: number; readonly lng: number } | null;
} | null {
  const rawGeoJson = draftPointsToGeoJsonPolygon(points);
  if (!rawGeoJson) return null;
  const geoJson = simplifyGeoJson(
    rawGeoJson,
    DRAWN_POLYGON_SIMPLIFY_TOLERANCE_DEG,
  );
  return {
    geoJson,
    center: computeGeoJsonCenter(geoJson),
  };
}

export function parseTerritoryGeoJson(rawText: string): ParsedGeoJsonResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Vui lòng dán nội dung GeoJSON trước.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: 'Cú pháp JSON không hợp lệ. Kiểm tra lại dấu ngoặc và dấu phẩy.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'GeoJSON phải là một đối tượng JSON hợp lệ.' };
  }

  const obj = parsed as Record<string, unknown>;
  const type = obj.type;
  if (typeof type !== 'string' || !VALID_GEOJSON_TYPES.has(type)) {
    return {
      ok: false,
      error:
        'Thuộc tính "type" phải là Polygon, MultiPolygon, Feature hoặc FeatureCollection.',
    };
  }

  const coords: Array<[number, number]> = [];
  collectGeoJsonCoords(obj, coords);
  if (coords.length < 3) {
    return {
      ok: false,
      error: 'GeoJSON cần ít nhất 3 tọa độ hợp lệ để dựng vùng lãnh thổ.',
    };
  }

  return {
    ok: true,
    geoJson: obj as GeoJsonObjectLike,
    center: computeGeoJsonCenter(obj),
  };
}
