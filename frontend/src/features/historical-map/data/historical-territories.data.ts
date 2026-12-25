import { AtlasScope } from './historical-map-atlas.data';

export interface HistoricalTerritorySpec {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly startYear: number;
  readonly endYear: number;
  readonly strokeColor: string;
  readonly fillColor: string;
  readonly labelLat: number;
  readonly labelLng: number;
  readonly isDefaultOutline?: boolean;
  readonly polygon: readonly (readonly [number, number])[];
}

// Đường biên thực tế phía Bắc Việt Nam (Tây → Đông, từ Điện Biên tới Móng Cái)
const NORTH_BORDER: readonly (readonly [number, number])[] = [
  [22.4, 102.15],
  [22.71, 102.75],
  [22.82, 103.5],
  [22.52, 103.98],
  [22.75, 104.35],
  [23.38, 105.32],
  [22.95, 105.85],
  [22.86, 106.55],
  [22.25, 106.75],
  [21.95, 107.02],
  [21.55, 107.98],
];

// Bờ biển Việt Nam hiện đại (Bắc → Nam, từ Móng Cái tới Mũi Cà Mau)
const COAST_TO_HOANH_SON: readonly (readonly [number, number])[] = [
  [21.25, 107.82],
  [20.85, 106.82],
  [20.32, 106.62],
  [19.95, 106.0],
  [19.35, 105.82],
  [18.85, 105.75],
  [18.42, 105.95],
  [17.98, 106.48],
];

const COAST_HOANH_SON_TO_HAI_VAN: readonly (readonly [number, number])[] = [
  [17.7, 106.52],
  [17.15, 107.05],
  [16.65, 107.52],
  [16.22, 108.12],
];

const COAST_HAI_VAN_TO_PHU_YEN: readonly (readonly [number, number])[] = [
  [15.85, 108.42],
  [15.22, 108.92],
  [14.55, 109.1],
  [13.82, 109.25],
  [13.15, 109.32],
];

const COAST_PHU_YEN_TO_CA_MAU: readonly (readonly [number, number])[] = [
  [12.35, 109.28],
  [11.58, 109.05],
  [10.95, 108.15],
  [10.35, 107.12],
  [9.85, 106.65],
  [9.25, 105.85],
  [8.6, 104.82],
];

// Đường biên Tây Việt Nam (Nam → Bắc, từ Hà Tiên/An Giang ngược về Điện Biên)
const WEST_BORDER_SOUTH: readonly (readonly [number, number])[] = [
  [9.2, 104.78],
  [10.18, 104.5],
  [10.85, 105.12],
  [11.02, 105.85],
  [11.58, 106.05],
  [11.98, 106.78],
  [12.82, 107.52],
  [13.95, 107.48],
  [14.68, 107.55],
];

const WEST_BORDER_CENTRAL: readonly (readonly [number, number])[] = [
  [15.42, 107.58],
  [16.05, 107.25],
  [16.62, 106.58],
  [17.35, 106.05],
  [18.02, 105.62],
];

const WEST_BORDER_NORTH: readonly (readonly [number, number])[] = [
  [18.85, 104.12],
  [19.48, 104.0],
  [19.95, 104.55],
  [20.68, 104.45],
  [21.38, 102.95],
  [21.85, 102.52],
];

export const HISTORICAL_TERRITORIES: readonly HistoricalTerritorySpec[] = [
  {
    id: 'van-lang-au-lac',
    name: 'Văn Lang – Âu Lạc',
    subtitle: 'Thời Hùng Vương – An Dương Vương (tới 179 TCN)',
    startYear: -2879,
    endYear: -179,
    strokeColor: '#9B1B20',
    fillColor: '#C53030',
    labelLat: 21.15,
    labelLng: 105.35,
    polygon: [
      [22.4, 102.8],
      [22.85, 104.2],
      [23.15, 105.4],
      [22.65, 106.55],
      [21.75, 107.45],
      ...COAST_TO_HOANH_SON.slice(0, 7),
      [18.35, 105.3],
      [19.25, 104.45],
      [20.25, 104.35],
      [21.15, 103.35],
    ],
  },
  {
    id: 'hai-ba-trung',
    name: 'Lĩnh Nam (Trưng Vương)',
    subtitle: '40 – 43 SCN · Giao Chỉ, Cửu Chân, Nhật Nam',
    startYear: 40,
    endYear: 43,
    strokeColor: '#9B1B20',
    fillColor: '#B91C1C',
    labelLat: 21.05,
    labelLng: 105.65,
    polygon: [
      [23.4, 104.8],
      [23.6, 107.5],
      [22.4, 109.2],
      [21.55, 108.1],
      ...COAST_TO_HOANH_SON,
      ...COAST_HOANH_SON_TO_HAI_VAN,
      [16.1, 107.1],
      [17.3, 105.9],
      [18.6, 104.4],
      [20.2, 103.9],
      [21.7, 103.0],
    ],
  },
  {
    id: 'phu-nam',
    name: 'Phù Nam',
    subtitle: 'Thế kỷ I – 627 · Văn minh Óc Eo & hạ lưu Mekong',
    startYear: 1,
    endYear: 627,
    strokeColor: '#6D28D9',
    fillColor: '#7C3AED',
    labelLat: 10.65,
    labelLng: 105.25,
    polygon: [
      [12.35, 104.05],
      [12.42, 105.65],
      [11.62, 106.95],
      [10.85, 107.35],
      [10.22, 107.02],
      [9.45, 106.15],
      [8.6, 104.82],
      [9.35, 104.45],
      [10.45, 103.75],
      [11.45, 103.15],
    ],
  },
  {
    id: 'champa',
    name: 'Champa',
    subtitle: '192 – 1471 · Duyên hải miền Trung',
    startYear: 192,
    endYear: 1471,
    strokeColor: '#B45309',
    fillColor: '#D97706',
    labelLat: 13.75,
    labelLng: 108.5,
    polygon: [
      [16.22, 107.35],
      ...COAST_HAI_VAN_TO_PHU_YEN,
      [12.35, 109.28],
      [11.58, 109.05],
      [10.95, 108.15],
      [11.15, 107.25],
      [12.25, 107.52],
      [13.75, 107.62],
      [14.95, 107.68],
    ],
  },
  {
    id: 'dai-viet-ly-tran',
    name: 'Đại Việt (Lý – Trần)',
    subtitle: '938 – 1400 · Đinh – Tiền Lê – Lý – Trần',
    startYear: 938,
    endYear: 1400,
    strokeColor: '#8B1E24',
    fillColor: '#9B1B20',
    labelLat: 20.35,
    labelLng: 105.65,
    polygon: [
      ...NORTH_BORDER,
      ...COAST_TO_HOANH_SON,
      ...COAST_HOANH_SON_TO_HAI_VAN,
      ...WEST_BORDER_CENTRAL,
      ...WEST_BORDER_NORTH,
    ],
  },
  {
    id: 'dai-viet-le-so',
    name: 'Đại Việt (Lê sơ)',
    subtitle: '1428 – 1527 · Cực thịnh triều Lê sơ',
    startYear: 1428,
    endYear: 1527,
    strokeColor: '#7F1D1D',
    fillColor: '#B91C1C',
    labelLat: 19.65,
    labelLng: 105.55,
    polygon: [
      ...NORTH_BORDER,
      ...COAST_TO_HOANH_SON,
      ...COAST_HOANH_SON_TO_HAI_VAN,
      ...COAST_HAI_VAN_TO_PHU_YEN,
      [13.1, 107.6],
      [14.68, 107.55],
      ...WEST_BORDER_CENTRAL,
      ...WEST_BORDER_NORTH,
    ],
  },
  {
    id: 'dang-ngoai',
    name: 'Đàng Ngoài (Lê – Trịnh)',
    subtitle: '1600 – 1786 · Phía bắc sông Gianh',
    startYear: 1600,
    endYear: 1786,
    strokeColor: '#1E3A8A',
    fillColor: '#2563EB',
    labelLat: 20.55,
    labelLng: 105.6,
    polygon: [
      ...NORTH_BORDER,
      ...COAST_TO_HOANH_SON,
      [17.7, 106.52],
      [17.7, 105.82],
      [18.02, 105.62],
      ...WEST_BORDER_NORTH,
    ],
  },
  {
    id: 'dang-trong',
    name: 'Đàng Trong (Chúa Nguyễn)',
    subtitle: '1600 – 1786 · Phía nam sông Gianh',
    startYear: 1600,
    endYear: 1786,
    strokeColor: '#B45309',
    fillColor: '#D97706',
    labelLat: 13.9,
    labelLng: 108.35,
    polygon: [
      [17.7, 105.82],
      [17.7, 106.52],
      ...COAST_HOANH_SON_TO_HAI_VAN.slice(1),
      ...COAST_HAI_VAN_TO_PHU_YEN,
      ...COAST_PHU_YEN_TO_CA_MAU,
      ...WEST_BORDER_SOUTH,
      ...WEST_BORDER_CENTRAL.slice(0, 4),
    ],
  },
  {
    id: 'viet-nam-thong-nhat',
    name: 'Việt Nam',
    subtitle: '1802 – 2025 · Lãnh thổ thống nhất hình chữ S',
    startYear: 1802,
    endYear: 2025,
    strokeColor: '#8B1E24',
    fillColor: '#9B1B20',
    labelLat: 16.0,
    labelLng: 107.6,
    isDefaultOutline: true,
    polygon: [
      ...NORTH_BORDER,
      ...COAST_TO_HOANH_SON,
      ...COAST_HOANH_SON_TO_HAI_VAN,
      ...COAST_HAI_VAN_TO_PHU_YEN,
      ...COAST_PHU_YEN_TO_CA_MAU,
      ...WEST_BORDER_SOUTH,
      ...WEST_BORDER_CENTRAL,
      ...WEST_BORDER_NORTH,
    ],
  },
];

export function resolveActiveTerritories(options: {
  readonly scope: AtlasScope;
  readonly yearFilterEnabled: boolean;
  readonly selectedYear: number;
}): readonly HistoricalTerritorySpec[] {
  if (options.scope === AtlasScope.WORLD) return [];

  const defaultOutline = HISTORICAL_TERRITORIES.filter((t) => t.isDefaultOutline);
  if (!options.yearFilterEnabled) return defaultOutline;

  const matched = HISTORICAL_TERRITORIES.filter(
    (t) => options.selectedYear >= t.startYear && options.selectedYear <= t.endYear,
  );
  return matched.length > 0 ? matched : defaultOutline;
}
