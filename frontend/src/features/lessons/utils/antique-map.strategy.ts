import axios from 'axios';
import { MAP_EXTERNAL_URLS } from '@/constants/routes';
import {
  MapDisplayMode,
  MapPinKind,
  MapRouteStyle,
  MapTilePreset,
  type MapBlockData,
  type MapPinItem,
  type MapRouteEdge,
  type MapTerritoryItem,
} from '../types/block-builder.types';

export const INTERACTIVE_MAP_PLACEHOLDER_ATTR = 'data-interactive-map';

export interface MapTileConfig {
  readonly id: MapTilePreset;
  readonly label: string;
  readonly url: string;
  readonly vectorStyleUrl?: string;
  readonly attribution: string;
  readonly maxZoom: number;
  readonly filterClass: string;
}

export const MAP_TILE_CONFIGS: Readonly<Record<MapTilePreset, MapTileConfig>> = {
  [MapTilePreset.ANTIQUE_TERRAIN]: {
    id: MapTilePreset.ANTIQUE_TERRAIN,
    label: 'Bản đồ nền đơn giản',
    url: MAP_EXTERNAL_URLS.ARCGIS_LIGHT_GRAY_TILES,
    vectorStyleUrl: MAP_EXTERNAL_URLS.OPENFREEMAP_POSITRON_STYLE,
    attribution: '&copy; OpenStreetMap &copy; OpenFreeMap',
    maxZoom: 18,
    filterClass: 'hisgo-leaflet-antique',
  },
  [MapTilePreset.ANTIQUE_LABELS]: {
    id: MapTilePreset.ANTIQUE_LABELS,
    label: 'Có địa danh (OSM)',
    url: MAP_EXTERNAL_URLS.OSM_STANDARD_TILES,
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
    filterClass: 'hisgo-leaflet-antique-soft',
  },
  [MapTilePreset.ANTIQUE_TOPO]: {
    id: MapTilePreset.ANTIQUE_TOPO,
    label: 'Địa hình có màu',
    url: MAP_EXTERNAL_URLS.ARCGIS_WORLD_TOPO_TILES,
    attribution: 'Tiles &copy; Esri',
    maxZoom: 17,
    filterClass: 'hisgo-leaflet-topo',
  },
};

export interface SovereigntyLabelSpec {
  readonly id: string;
  readonly text: string;
  readonly lat: number;
  readonly lng: number;
}

export const VIETNAM_SOVEREIGNTY_LABELS: readonly SovereigntyLabelSpec[] = [
  { id: 'hoang-sa', text: 'Quần đảo Hoàng Sa (Việt Nam)', lat: 16.5, lng: 112.0 },
  { id: 'truong-sa', text: 'Quần đảo Trường Sa (Việt Nam)', lat: 10.0, lng: 114.5 },
];

export interface MapPinKindMeta {
  readonly label: string;
  readonly color: string;
  readonly bg: string;
}

export const MAP_PIN_KIND_META: Readonly<Record<MapPinKind, MapPinKindMeta>> = {
  [MapPinKind.CAPITAL]: { label: 'Kinh đô', color: '#9B1B20', bg: '#FBECEB' },
  [MapPinKind.BATTLE]: { label: 'Chiến địa', color: '#B91C1C', bg: '#FEE2E2' },
  [MapPinKind.HERITAGE]: { label: 'Di tích', color: '#B45309', bg: '#FEF3C7' },
  [MapPinKind.LANDMARK]: { label: 'Địa danh', color: '#C2410C', bg: '#FFEDD5' },
  [MapPinKind.PROVINCE]: { label: 'Tỉnh / Địa bàn', color: '#DB2777', bg: '#FCE7F3' },
};

export interface MapRouteStyleMeta {
  readonly label: string;
  readonly description: string;
  readonly color: string;
  readonly weight: number;
  readonly dashArray?: string;
  readonly arrowHead: boolean;
  readonly bidirectional?: boolean;
}

export const MAP_ROUTE_STYLE_META: Readonly<Record<MapRouteStyle, MapRouteStyleMeta>> = {
  [MapRouteStyle.NONE]: {
    label: 'Điểm độc lập',
    description: 'Không nối đường — dùng cho các sự kiện đồng thời',
    color: '#64748B',
    weight: 0,
    arrowHead: false,
  },
  [MapRouteStyle.SEQUENCE]: {
    label: 'Trình tự sự kiện',
    description: 'Nối các mốc theo thứ tự thời gian diễn ra',
    color: '#7A1F24',
    weight: 2.8,
    dashArray: '8 6',
    arrowHead: true,
  },
  [MapRouteStyle.ADVANCE]: {
    label: 'Tiến công / Hành quân',
    description: 'Mũi tiến công, đường hành quân chiến dịch',
    color: '#B91C2E',
    weight: 3.6,
    arrowHead: true,
  },
  [MapRouteStyle.TRADE]: {
    label: 'Giao thương / Ngoại giao',
    description: 'Tuyến thương mại, giao lưu và ngoại giao hai chiều',
    color: '#B45309',
    weight: 2.8,
    dashArray: '10 5 2 5',
    arrowHead: true,
    bidirectional: true,
  },
  [MapRouteStyle.MIGRATION]: {
    label: 'Di cư / Lan tỏa',
    description: 'Luồng di cư, truyền bá văn hóa và tôn giáo',
    color: '#0F766E',
    weight: 3,
    dashArray: '2 8',
    arrowHead: true,
  },
};

export interface RouteColorPreset {
  readonly label: string;
  readonly value: string;
}

export const ROUTE_COLOR_PRESETS: readonly RouteColorPreset[] = [
  { label: 'Đỏ son', value: '#B91C2E' },
  { label: 'Cam đồng', value: '#B45309' },
  { label: 'Xanh ngọc', value: '#0F766E' },
  { label: 'Xanh lam', value: '#1D4ED8' },
  { label: 'Tím', value: '#7C3AED' },
  { label: 'Nâu cổ', value: '#7A1F24' },
];

const MAX_MERCATOR_LAT = 85.05112878;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const ANTIMERIDIAN_DEG = 180;
const FULL_CIRCLE_DEG = 360;
const CURVED_ROUTE_OFFSET_RATIO = 0.16;

function toMercatorY(latDeg: number): number {
  const clamped = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, latDeg));
  const rad = clamped * DEG_TO_RAD;
  return Math.log(Math.tan(Math.PI / 4 + rad / 2));
}

export function buildCurvedRoutePoints(
  a: [number, number],
  b: [number, number],
  steps = 18,
): [number, number][] {
  const safeSteps = Math.max(1, Math.floor(steps));
  const dLat = b[0] - a[0];
  const dLng = b[1] - a[1];

  if (dLat === 0 && dLng === 0) {
    return Array.from({ length: safeSteps + 1 }, () => [a[0], a[1]] as [number, number]);
  }

  const midLat = (a[0] + b[0]) / 2;
  const midLng = (a[1] + b[1]) / 2;
  const ctrlLat = Math.max(
    -MAX_MERCATOR_LAT,
    Math.min(MAX_MERCATOR_LAT, midLat - dLng * CURVED_ROUTE_OFFSET_RATIO),
  );
  const ctrlLng = midLng + dLat * CURVED_ROUTE_OFFSET_RATIO;

  const points: [number, number][] = [];
  for (let i = 0; i <= safeSteps; i += 1) {
    if (i === 0) {
      points.push([a[0], a[1]]);
      continue;
    }
    if (i === safeSteps) {
      points.push([b[0], b[1]]);
      continue;
    }
    const t = i / safeSteps;
    const u = 1 - t;
    const lat = u * u * a[0] + 2 * u * t * ctrlLat + t * t * b[0];
    const lng = u * u * a[1] + 2 * u * t * ctrlLng + t * t * b[1];
    points.push([lat, lng]);
  }

  return points;
}

export function splitAntimeridianSegment(
  a: [number, number],
  b: [number, number],
): Array<[[number, number], [number, number]]> {
  const deltaLng = b[1] - a[1];
  if (Math.abs(deltaLng) <= ANTIMERIDIAN_DEG) {
    return [[a, b]];
  }

  const crossingEast = deltaLng < -ANTIMERIDIAN_DEG;
  const exitLng = crossingEast ? ANTIMERIDIAN_DEG : -ANTIMERIDIAN_DEG;
  const enterLng = -exitLng;
  const unwrappedBLng = crossingEast ? b[1] + FULL_CIRCLE_DEG : b[1] - FULL_CIRCLE_DEG;
  const totalDeltaLng = unwrappedBLng - a[1];

  if (totalDeltaLng === 0) {
    return [[a, b]];
  }

  const fraction = (exitLng - a[1]) / totalDeltaLng;
  const midLat = a[0] + fraction * (b[0] - a[0]);

  return [
    [a, [midLat, exitLng]],
    [[midLat, enterLng], b],
  ];
}

export function buildContinuousRouteSegments(
  points: readonly [number, number][],
): Array<[[number, number], [number, number]]> {
  if (points.length < 2) {
    return [];
  }

  const segments: Array<[[number, number], [number, number]]> = [];

  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const deltaLng = b[1] - a[1];

    if (Math.abs(deltaLng) <= ANTIMERIDIAN_DEG) {
      segments.push([a, b]);
      continue;
    }

    const crossingEast = deltaLng < -ANTIMERIDIAN_DEG;
    if (crossingEast) {
      segments.push([a, [b[0], b[1] + FULL_CIRCLE_DEG]]);
      segments.push([[a[0], a[1] - FULL_CIRCLE_DEG], b]);
    } else {
      segments.push([a, [b[0], b[1] - FULL_CIRCLE_DEG]]);
      segments.push([[a[0], a[1] + FULL_CIRCLE_DEG], b]);
    }
  }

  return segments;
}

export function computeBearingDeg(a: [number, number], b: [number, number]): number {
  let deltaLng = b[1] - a[1];
  if (deltaLng > ANTIMERIDIAN_DEG) {
    deltaLng -= FULL_CIRCLE_DEG;
  } else if (deltaLng < -ANTIMERIDIAN_DEG) {
    deltaLng += FULL_CIRCLE_DEG;
  }

  const dx = deltaLng * DEG_TO_RAD;
  const dy = toMercatorY(b[0]) - toMercatorY(a[0]);
  if (dx === 0 && dy === 0) {
    return 0;
  }

  const rawDeg = Math.atan2(dx, dy) * RAD_TO_DEG;
  return (rawDeg + FULL_CIRCLE_DEG) % FULL_CIRCLE_DEG;
}

export interface PolylineSliceResult {
  readonly points: [number, number][];
  readonly tip: [number, number];
  readonly angleDeg: number;
}

function buildPolylineCumulativeLengths(
  points: readonly [number, number][],
): number[] {
  const cumulative: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    total += Math.hypot(curr[0] - prev[0], curr[1] - prev[1]);
    cumulative.push(total);
  }
  return cumulative;
}

/**
 * Cắt polyline theo tỷ lệ tiến độ [0, 1] và trả về tọa độ/góc hướng tại đầu mút.
 */
export function slicePolylineByProgress(
  points: readonly [number, number][],
  progress: number,
): PolylineSliceResult {
  if (points.length === 0) {
    return { points: [], tip: [0, 0], angleDeg: 0 };
  }
  if (points.length === 1) {
    const only: [number, number] = [points[0][0], points[0][1]];
    return { points: [only], tip: only, angleDeg: 0 };
  }

  const clamped = Math.min(1, Math.max(0, progress));
  const cumulative = buildPolylineCumulativeLengths(points);
  const totalLen = cumulative[cumulative.length - 1];

  if (totalLen <= 0 || clamped <= 0) {
    const start: [number, number] = [points[0][0], points[0][1]];
    return {
      points: [start],
      tip: start,
      angleDeg: computeBearingDeg(points[0], points[1]),
    };
  }

  if (clamped >= 1) {
    const copied = points.map(([lat, lng]): [number, number] => [lat, lng]);
    const lastIdx = copied.length - 1;
    return {
      points: copied,
      tip: copied[lastIdx],
      angleDeg: computeBearingDeg(copied[lastIdx - 1], copied[lastIdx]),
    };
  }

  const targetLen = totalLen * clamped;
  const sliced: [number, number][] = [[points[0][0], points[0][1]]];
  for (let i = 1; i < points.length; i += 1) {
    const segEndDist = cumulative[i];
    if (segEndDist < targetLen) {
      sliced.push([points[i][0], points[i][1]]);
      continue;
    }
    const segStartDist = cumulative[i - 1];
    const segLen = segEndDist - segStartDist;
    const localT = segLen > 0 ? (targetLen - segStartDist) / segLen : 0;
    const p0 = points[i - 1];
    const p1 = points[i];
    const tip: [number, number] = [
      p0[0] + (p1[0] - p0[0]) * localT,
      p0[1] + (p1[1] - p0[1]) * localT,
    ];
    sliced.push(tip);
    return {
      points: sliced,
      tip,
      angleDeg: computeBearingDeg(p0, p1),
    };
  }

  const lastIdx = points.length - 1;
  const tip: [number, number] = [points[lastIdx][0], points[lastIdx][1]];
  return {
    points: sliced,
    tip,
    angleDeg: computeBearingDeg(points[lastIdx - 1], tip),
  };
}

/**
 * Tính độ sâu animation cho từng cạnh:
 * - Cạnh không có cạnh đi vào (kể cả phân nhánh A→B & A→C hay độc lập) có depth = 0 (chạy song song).
 * - Cạnh nối tiếp (prev.toPinId === next.fromPinId) có depth = max(depth(prev)) + 1 (chạy tuyến tính).
 * - Có bảo vệ chống chu trình vô hạn.
 */
export function computeRouteAnimationDepths(
  edges: readonly Pick<MapRouteEdge, 'id' | 'fromPinId' | 'toPinId'>[],
): ReadonlyMap<string, number> {
  const edgeById = new Map<string, Pick<MapRouteEdge, 'id' | 'fromPinId' | 'toPinId'>>();
  const incomingByPin = new Map<string, string[]>();

  for (const edge of edges) {
    edgeById.set(edge.id, edge);
    const list = incomingByPin.get(edge.toPinId);
    if (list) {
      list.push(edge.id);
    } else {
      incomingByPin.set(edge.toPinId, [edge.id]);
    }
  }

  const memo = new Map<string, number>();
  const visiting = new Set<string>();

  const resolveDepth = (edgeId: string): number => {
    const cached = memo.get(edgeId);
    if (cached !== undefined) return cached;
    if (visiting.has(edgeId)) return 0;

    const edge = edgeById.get(edgeId);
    if (!edge) return 0;

    visiting.add(edgeId);
    const prevIds = incomingByPin.get(edge.fromPinId) ?? [];
    let maxPrevDepth = -1;
    for (const prevId of prevIds) {
      if (prevId === edgeId || visiting.has(prevId)) continue;
      const prevDepth = resolveDepth(prevId);
      if (prevDepth > maxPrevDepth) {
        maxPrevDepth = prevDepth;
      }
    }
    visiting.delete(edgeId);

    const depth = maxPrevDepth >= 0 ? maxPrevDepth + 1 : 0;
    memo.set(edgeId, depth);
    return depth;
  };

  for (const edge of edges) {
    resolveDepth(edge.id);
  }
  return memo;
}

export function getMapPinInnerIconSvg(kind: MapPinKind): string {
  switch (kind) {
    case MapPinKind.CAPITAL:
      return '<path d="M15 7.2l1.85 3.75 4.15.6-3 2.92.71 4.13L15 16.65 11.29 18.6l.71-4.13-3-2.92 4.15-.6L15 7.2z" fill="#FDE047"/>';
    case MapPinKind.BATTLE:
      return '<g stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M10.5 18.5l9-9"/><path d="M17.5 9.5h2v2"/><path d="M11.5 15.5l2 2"/><path d="M19.5 18.5l-9-9"/><path d="M12.5 9.5h-2v2"/><path d="M18.5 15.5l-2 2"/></g>';
    case MapPinKind.HERITAGE:
      return '<g fill="#FEF3C7"><path d="M15 7.8l-6.2 4h12.4L15 7.8z"/><rect x="9.8" y="12.6" width="1.7" height="4.8" rx="0.4"/><rect x="14.15" y="12.6" width="1.7" height="4.8" rx="0.4"/><rect x="18.5" y="12.6" width="1.7" height="4.8" rx="0.4"/><rect x="8.6" y="18" width="12.8" height="1.5" rx="0.5"/></g>';
    case MapPinKind.PROVINCE:
      return '<g fill="none"><circle cx="15" cy="14" r="5" fill="#FFFFFF" fill-opacity="0.28" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="15" cy="14" r="2.2" fill="#FFFFFF"/></g>';
    default:
      return '<g fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 19.5V8.5"/><path d="M11.5 9h7l-1.8 2.8 1.8 2.8h-7z" fill="#FFFFFF"/></g>';
  }
}

export interface HistoricalMapPreset {
  readonly id: string;
  readonly label: string;
  readonly locationName: string;
  readonly eraText: string;
  readonly coordinatesText: string;
  readonly centerLat: number;
  readonly centerLng: number;
  readonly zoom: number;
  readonly description: string;
  readonly showRoute: boolean;
  readonly pins: readonly Omit<MapPinItem, 'id'>[];
}

export const HISTORICAL_MAP_PRESETS: readonly HistoricalMapPreset[] = [
  {
    id: 'dien-bien-phu',
    label: 'Điện Biên Phủ',
    locationName: 'Thung lũng lòng chảo Điện Biên Phủ',
    eraText: '1954 · Tây Bắc',
    coordinatesText: "21°23'B – 103°01'Đ",
    centerLat: 21.386,
    centerLng: 103.016,
    zoom: 12,
    description:
      'Vị trí thung lũng lòng chảo được bao bọc bởi các dãy núi cao hiểm trở Tây Bắc, giữ vai trò yết hầu chiến lược trong Chiến dịch Đông Xuân 1953 – 1954.',
    showRoute: true,
    pins: [
      {
        label: 'Đồi Him Lam',
        yearText: '13/3/1954',
        kind: MapPinKind.BATTLE,
        lat: 21.4048,
        lng: 103.0338,
        description: 'Cứ điểm mở màn chiến dịch ở cửa ngõ đông bắc tập đoàn cứ điểm.',
      },
      {
        label: 'Đồi A1',
        yearText: '30/3 – 6/5/1954',
        kind: MapPinKind.BATTLE,
        lat: 21.3837,
        lng: 103.0219,
        description: 'Điểm cao then chốt bảo vệ trực tiếp sở chỉ huy khu trung tâm Mường Thanh.',
      },
    ],
  },
  {
    id: 'bach-dang',
    label: 'Sông Bạch Đằng',
    locationName: 'Chiến trường cửa sông Bạch Đằng',
    eraText: '938 · 981 · 1288',
    coordinatesText: "20°56'B – 106°46'Đ",
    centerLat: 20.937,
    centerLng: 106.764,
    zoom: 11,
    description:
      'Cửa ngõ thủy lộ hiểm yếu vùng Đông Bắc, nơi ba lần diễn ra các trận thủy chiến quyết định bằng trận địa cọc ngầm lợi dụng thủy triều.',
    showRoute: true,
    pins: [
      {
        label: 'Bãi cọc Cao Quỳ',
        yearText: '1288',
        kind: MapPinKind.HERITAGE,
        lat: 20.996,
        lng: 106.706,
        description: 'Trận địa cọc ngầm phía hữu ngạn (Thủy Nguyên – Hải Phòng).',
      },
      {
        label: 'Bãi cọc Yên Giang',
        yearText: '1288',
        kind: MapPinKind.BATTLE,
        lat: 20.935,
        lng: 106.803,
        description: 'Cụm di tích bãi cọc phía tả ngạn (Quảng Yên – Quảng Ninh).',
      },
    ],
  },
  {
    id: 'thang-long',
    label: 'Thăng Long – Hà Nội',
    locationName: 'Không gian kinh thành Thăng Long',
    eraText: '1010 – nay',
    coordinatesText: "21°02'B – 105°50'Đ",
    centerLat: 21.0333,
    centerLng: 105.84,
    zoom: 12,
    description:
      'Trung tâm chính trị, văn hóa và giáo dục xuyên suốt hơn một thiên niên kỷ ở vùng châu thổ sông Hồng.',
    showRoute: false,
    pins: [
      {
        label: 'Hoàng thành Thăng Long',
        yearText: '1010',
        kind: MapPinKind.CAPITAL,
        lat: 21.0352,
        lng: 105.8402,
        description: 'Trung tâm quyền lực của các vương triều Đại Việt qua nhiều thế kỷ.',
      },
      {
        label: 'Văn Miếu – Quốc Tử Giám',
        yearText: '1070',
        kind: MapPinKind.HERITAGE,
        lat: 21.0285,
        lng: 105.8355,
        description: 'Trường đại học đầu tiên của Việt Nam và nơi lưu giữ 82 bia Tiến sĩ.',
      },
    ],
  },
  {
    id: 'hue',
    label: 'Cố đô Huế',
    locationName: 'Kinh thành Huế và lưu vực sông Hương',
    eraText: '1802 – 1945',
    coordinatesText: "16°28'B – 107°35'Đ",
    centerLat: 16.4698,
    centerLng: 107.5784,
    zoom: 12,
    description:
      'Đất Phú Xuân – Thuận Hóa gắn liền với triều Tây Sơn và 143 năm định đô của vương triều Nguyễn.',
    showRoute: false,
    pins: [
      {
        label: 'Đại Nội Huế',
        yearText: '1804',
        kind: MapPinKind.CAPITAL,
        lat: 16.4698,
        lng: 107.5784,
        description: 'Hoàng thành và Tử Cấm thành xây dựng theo trục phong thủy sông Hương – núi Ngự.',
      },
    ],
  },
  {
    id: 'sai-gon',
    label: 'Sài Gòn – Gia Định',
    locationName: 'Cửa ngõ Bến Nghé – Sài Gòn',
    eraText: '1698 – nay',
    coordinatesText: "10°46'B – 106°42'Đ",
    centerLat: 10.7769,
    centerLng: 106.7009,
    zoom: 12,
    description:
      'Trung tâm giao thương, hành chính lớn nhất phương Nam kể từ khi lập phủ Gia Định năm 1698.',
    showRoute: false,
    pins: [
      {
        label: 'Bến Nhà Rồng',
        yearText: '5/6/1911',
        kind: MapPinKind.HERITAGE,
        lat: 10.7683,
        lng: 106.7069,
        description: 'Nơi Nguyễn Tất Thành rời cảng Sài Gòn bắt đầu hành trình tìm đường cứu nước.',
      },
    ],
  },
  {
    id: 'mediterranean',
    label: 'Hy Lạp – La Mã',
    locationName: 'Không gian văn minh Địa Trung Hải cổ đại',
    eraText: 'Thế kỷ VIII TCN – V SCN',
    coordinatesText: "40°00'B – 18°00'Đ",
    centerLat: 40.0,
    centerLng: 18.0,
    zoom: 5,
    description:
      'Cái nôi của nền văn minh Hy Lạp – La Mã cổ đại nối liền bán đảo Ý, Hy Lạp và bờ đông Địa Trung Hải.',
    showRoute: true,
    pins: [
      {
        label: 'Rome',
        yearText: '753 TCN',
        kind: MapPinKind.CAPITAL,
        lat: 41.9028,
        lng: 12.4964,
        description: 'Trung tâm của Cộng hòa và Đế chế La Mã cổ đại.',
      },
      {
        label: 'Athens',
        yearText: 'Thế kỷ V TCN',
        kind: MapPinKind.HERITAGE,
        lat: 37.9838,
        lng: 23.7275,
        description: 'Thành bang biểu tượng của dân chủ, triết học và nghệ thuật Hy Lạp cổ đại.',
      },
    ],
  },
];

export interface NormalizedMapBlock {
  readonly mode: MapDisplayMode;
  readonly tilePreset: MapTilePreset;
  readonly eraText: string;
  readonly coordinatesText: string;
  readonly centerLat: number | null;
  readonly centerLng: number | null;
  readonly zoom: number;
  readonly showRoute: boolean;
  readonly mapImageUrl: string;
  readonly mapImageCaption: string;
  readonly pins: readonly MapPinItem[];
  readonly routeEdges: readonly MapRouteEdge[];
  readonly territories: readonly MapTerritoryItem[];
}

export function formatCoordinatesLabel(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'B' : 'N';
  const lngDir = lng >= 0 ? 'Đ' : 'T';
  return `${Math.abs(lat).toFixed(2)}°${latDir} – ${Math.abs(lng).toFixed(2)}°${lngDir}`;
}

export function isValidGeoCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

const VALID_MAP_TILE_PRESETS = new Set<string>(Object.values(MapTilePreset));

export function normalizeMapBlock(block: MapBlockData): NormalizedMapBlock {
  const mode =
    block.mode === MapDisplayMode.IMAGE_MAP
      ? MapDisplayMode.IMAGE_MAP
      : MapDisplayMode.GEO_MAP;
  const tilePreset =
    block.tilePreset && VALID_MAP_TILE_PRESETS.has(block.tilePreset)
      ? block.tilePreset
      : MapTilePreset.ANTIQUE_TERRAIN;
  const rawPins = Array.isArray(block.pins) ? block.pins : [];
  const pins: MapPinItem[] = rawPins.map((pin) => {
    const trimmedLabel = typeof pin.label === 'string' ? pin.label.trim() : '';
    if (trimmedLabel) return pin;
    const legacyTitle = (pin as { title?: unknown }).title;
    if (typeof legacyTitle === 'string' && legacyTitle.trim()) {
      return { ...pin, label: legacyTitle.trim() };
    }
    return pin;
  });
  const hasCenter = isValidGeoCoord(block.centerLat, block.centerLng);
  const firstGeoPin = pins.find((p) => isValidGeoCoord(p.lat, p.lng));
  const centerLat = hasCenter
    ? (block.centerLat as number)
    : firstGeoPin
      ? (firstGeoPin.lat as number)
      : null;
  const centerLng = hasCenter
    ? (block.centerLng as number)
    : firstGeoPin
      ? (firstGeoPin.lng as number)
      : null;
  const rawZoom = typeof block.zoom === 'number' && Number.isFinite(block.zoom) ? block.zoom : 11;
  const zoom = Math.min(18, Math.max(2, Math.round(rawZoom)));

  const routeEdges = Array.isArray(block.routeEdges) ? block.routeEdges : [];
  const territories = Array.isArray(block.territories) ? block.territories : [];

  return {
    mode,
    tilePreset,
    eraText: (block.eraText || '').trim(),
    coordinatesText: (block.coordinatesText || '').trim(),
    centerLat,
    centerLng,
    zoom,
    showRoute: Boolean(block.showRoute),
    mapImageUrl: (block.mapImageUrl || '').trim(),
    mapImageCaption: (block.mapImageCaption || '').trim(),
    pins,
    routeEdges,
    territories,
  };
}

export function hasInteractiveMapGeometry(block: MapBlockData): boolean {
  const norm = normalizeMapBlock(block);
  if (norm.mode === MapDisplayMode.IMAGE_MAP) {
    return Boolean(norm.mapImageUrl);
  }
  return norm.centerLat !== null && norm.centerLng !== null;
}

export interface NominatimSearchResult {
  readonly placeId: string;
  readonly displayName: string;
  readonly lat: number;
  readonly lng: number;
}

interface RawNominatimItem {
  place_id?: number | string;
  display_name?: string;
  lat?: string;
  lon?: string;
}

export async function searchPlaceNominatim(
  query: string,
  signal?: AbortSignal,
): Promise<NominatimSearchResult[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `${MAP_EXTERNAL_URLS.NOMINATIM_SEARCH_API}?format=json&limit=5&accept-language=vi&q=${encodeURIComponent(q)}`;
  const res = await axios.get<RawNominatimItem[]>(url, {
    signal,
    headers: { Accept: 'application/json' },
    validateStatus: () => true,
  });
  if (res.status < 200 || res.status >= 300) return [];
  const rows = res.data;
  if (!Array.isArray(rows)) return [];
  return rows
    .map((item) => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (!isValidGeoCoord(lat, lng)) return null;
      return {
        placeId: String(item.place_id ?? `${lat},${lng}`),
        displayName: String(item.display_name || q),
        lat,
        lng,
      };
    })
    .filter((item): item is NominatimSearchResult => item !== null);
}
