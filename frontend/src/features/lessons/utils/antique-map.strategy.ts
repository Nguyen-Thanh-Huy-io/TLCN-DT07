import {
  MapDisplayMode,
  MapPinKind,
  MapTilePreset,
  type MapBlockData,
  type MapPinItem,
} from '../types/block-builder.types';

export const INTERACTIVE_MAP_PLACEHOLDER_ATTR = 'data-interactive-map';

export interface MapTileConfig {
  readonly id: MapTilePreset;
  readonly label: string;
  readonly url: string;
  readonly attribution: string;
  readonly maxZoom: number;
  readonly filterClass: string;
}

export const MAP_TILE_CONFIGS: Readonly<Record<MapTilePreset, MapTileConfig>> = {
  [MapTilePreset.ANTIQUE_TERRAIN]: {
    id: MapTilePreset.ANTIQUE_TERRAIN,
    label: 'Địa hình cổ',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri',
    maxZoom: 13,
    filterClass: 'hisgo-leaflet-antique',
  },
  [MapTilePreset.ANTIQUE_LABELS]: {
    id: MapTilePreset.ANTIQUE_LABELS,
    label: 'Có địa danh',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 18,
    filterClass: 'hisgo-leaflet-antique-soft',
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
  [MapPinKind.CAPITAL]: { label: 'Kinh đô', color: '#7A1F24', bg: '#FBECEB' },
  [MapPinKind.BATTLE]: { label: 'Chiến địa', color: '#991B1B', bg: '#FEE2E2' },
  [MapPinKind.HERITAGE]: { label: 'Di tích', color: '#92400E', bg: '#FEF3C7' },
  [MapPinKind.LANDMARK]: { label: 'Cứ điểm', color: '#1F4E5F', bg: '#E6F2F5' },
};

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

export function normalizeMapBlock(block: MapBlockData): NormalizedMapBlock {
  const mode =
    block.mode === MapDisplayMode.IMAGE_MAP
      ? MapDisplayMode.IMAGE_MAP
      : MapDisplayMode.GEO_MAP;
  const tilePreset =
    block.tilePreset === MapTilePreset.ANTIQUE_LABELS
      ? MapTilePreset.ANTIQUE_LABELS
      : MapTilePreset.ANTIQUE_TERRAIN;
  const pins = Array.isArray(block.pins) ? block.pins : [];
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
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=vi&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];
  const rows = (await res.json()) as RawNominatimItem[];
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
