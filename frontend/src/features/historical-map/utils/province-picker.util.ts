import {
  computeGeoJsonCenter,
  type GeoJsonObjectLike,
} from './territory-geojson.util';

export enum BoundaryCatalogScope {
  VIETNAM = 'VIETNAM',
  WORLD = 'WORLD',
}

export enum VietnamGeoRegionId {
  NORTH = 'NORTH',
  NORTH_CENTRAL = 'NORTH_CENTRAL',
  SOUTH_CENTRAL = 'SOUTH_CENTRAL',
  CENTRAL_HIGHLANDS = 'CENTRAL_HIGHLANDS',
  SOUTHEAST = 'SOUTHEAST',
  MEKONG = 'MEKONG',
}

export const VIETNAM_GEO_REGIONS: readonly {
  readonly id: VietnamGeoRegionId;
  readonly label: string;
}[] = [
  { id: VietnamGeoRegionId.NORTH, label: 'Bắc Bộ' },
  { id: VietnamGeoRegionId.NORTH_CENTRAL, label: 'Bắc Trung Bộ' },
  { id: VietnamGeoRegionId.SOUTH_CENTRAL, label: 'Nam Trung Bộ' },
  { id: VietnamGeoRegionId.CENTRAL_HIGHLANDS, label: 'Tây Nguyên' },
  { id: VietnamGeoRegionId.SOUTHEAST, label: 'Đông Nam Bộ' },
  { id: VietnamGeoRegionId.MEKONG, label: 'Tây Nam Bộ' },
];

export interface ProvinceFeatureItem {
  readonly id: string;
  readonly name: string;
  readonly scope?: BoundaryCatalogScope;
  readonly regionId: VietnamGeoRegionId;
  readonly feature: GeoJsonObjectLike;
}

const WORLD_COUNTRY_VI_NAMES: Readonly<Record<string, string>> = {
  china: 'Trung Quốc',
  cambodia: 'Campuchia',
  laos: 'Lào',
  thailand: 'Thái Lan',
  vietnam: 'Việt Nam',
  france: 'Pháp',
  germany: 'Đức',
  'united kingdom': 'Anh',
  russia: 'Nga',
  'united states of america': 'Hoa Kỳ',
  egypt: 'Ai Cập',
  greece: 'Hy Lạp',
  italy: 'Ý',
  japan: 'Nhật Bản',
  india: 'Ấn Độ',
  turkey: 'Thổ Nhĩ Kỳ',
  iran: 'Iran (Ba Tư)',
  iraq: 'Iraq (Lưỡng Hà)',
  spain: 'Tây Ban Nha',
  portugal: 'Bồ Đào Nha',
  mongolia: 'Mông Cổ',
  'south korea': 'Hàn Quốc',
  'north korea': 'Triều Tiên',
  indonesia: 'Indonesia',
  myanmar: 'Myanmar',
  malaysia: 'Malaysia',
  philippines: 'Philippines',
  poland: 'Ba Lan',
  austria: 'Áo',
  netherlands: 'Hà Lan',
  belgium: 'Bỉ',
  sweden: 'Thụy Điển',
  norway: 'Na Uy',
  mexico: 'Mexico',
  peru: 'Peru',
  brazil: 'Brazil',
  cuba: 'Cuba',
  ethiopia: 'Ethiopia',
  mali: 'Mali',
  ghana: 'Ghana',
  morocco: 'Maroc',
  'saudi arabia': 'Ả Rập Xê Út',
  syria: 'Syria',
  israel: 'Israel',
  ukraine: 'Ukraine',
  australia: 'Úc',
  canada: 'Canada',
};

function normalizeSearchKey(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const NORTH_CENTRAL_KEYS = new Set([
  'thanh hoa',
  'nghe an',
  'ha tinh',
  'quang binh',
  'quang tri',
  'thua thien hue',
  'thua thien - hue',
  'hue',
]);

const SOUTH_CENTRAL_KEYS = new Set([
  'da nang',
  'quang nam',
  'quang ngai',
  'binh dinh',
  'phu yen',
  'khanh hoa',
  'ninh thuan',
  'binh thuan',
]);

const CENTRAL_HIGHLANDS_KEYS = new Set([
  'kon tum',
  'gia lai',
  'dak lak',
  'dac lak',
  'dak nong',
  'dac nong',
  'lam dong',
]);

const SOUTHEAST_KEYS = new Set([
  'binh phuoc',
  'tay ninh',
  'binh duong',
  'dong nai',
  'ba ria vung tau',
  'ba ria - vung tau',
  'ho chi minh',
  'tp ho chi minh',
  'sai gon',
]);

const MEKONG_KEYS = new Set([
  'long an',
  'tien giang',
  'ben tre',
  'tra vinh',
  'vinh long',
  'dong thap',
  'an giang',
  'kien giang',
  'can tho',
  'hau giang',
  'soc trang',
  'bac lieu',
  'ca mau',
]);

export function classifyProvinceRegion(name: string): VietnamGeoRegionId {
  const key = normalizeSearchKey(name);
  if (NORTH_CENTRAL_KEYS.has(key)) return VietnamGeoRegionId.NORTH_CENTRAL;
  if (SOUTH_CENTRAL_KEYS.has(key)) return VietnamGeoRegionId.SOUTH_CENTRAL;
  if (CENTRAL_HIGHLANDS_KEYS.has(key)) return VietnamGeoRegionId.CENTRAL_HIGHLANDS;
  if (SOUTHEAST_KEYS.has(key)) return VietnamGeoRegionId.SOUTHEAST;
  if (MEKONG_KEYS.has(key)) return VietnamGeoRegionId.MEKONG;
  return VietnamGeoRegionId.NORTH;
}

function readProvinceName(props: Record<string, unknown>, fallbackIndex: number): string {
  const candidate =
    props.name ?? props.Name ?? props.NAME_1 ?? props.ten_tinh ?? props.VARNAME_1;
  return typeof candidate === 'string' && candidate.trim()
    ? candidate.trim()
    : `Tỉnh ${fallbackIndex + 1}`;
}

export function extractProvinceFeatures(fc: unknown): ProvinceFeatureItem[] {
  if (!fc || typeof fc !== 'object' || Array.isArray(fc)) return [];
  const rawFeatures = (fc as { features?: unknown }).features;
  if (!Array.isArray(rawFeatures)) return [];

  const items: ProvinceFeatureItem[] = [];
  rawFeatures.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const feat = raw as Record<string, unknown>;
    if (!feat.geometry || typeof feat.geometry !== 'object') return;
    const props =
      feat.properties && typeof feat.properties === 'object'
        ? (feat.properties as Record<string, unknown>)
        : {};
    const name = readProvinceName(props, idx);
    const idRaw = props.slug ?? props.id_1 ?? props.cartodb_id ?? name;

    items.push({
      id: String(idRaw),
      name,
      scope: BoundaryCatalogScope.VIETNAM,
      regionId: classifyProvinceRegion(name),
      feature: feat as GeoJsonObjectLike,
    });
  });

  return items.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

export function extractWorldCountryFeatures(fc: unknown): ProvinceFeatureItem[] {
  if (!fc || typeof fc !== 'object' || Array.isArray(fc)) return [];
  const rawFeatures = (fc as { features?: unknown }).features;
  if (!Array.isArray(rawFeatures)) return [];

  const items: ProvinceFeatureItem[] = [];
  rawFeatures.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
    const feat = raw as Record<string, unknown>;
    if (!feat.geometry || typeof feat.geometry !== 'object') return;
    const props =
      feat.properties && typeof feat.properties === 'object'
        ? (feat.properties as Record<string, unknown>)
        : {};
    const rawName = readProvinceName(props, idx);
    const viName = WORLD_COUNTRY_VI_NAMES[rawName.toLowerCase()];
    const displayName = viName ? `${viName} (${rawName})` : rawName;
    const rawId = feat.id ?? props.iso_a3 ?? rawName;

    items.push({
      id: `world-${String(rawId).toLowerCase()}`,
      name: displayName,
      scope: BoundaryCatalogScope.WORLD,
      regionId: VietnamGeoRegionId.NORTH,
      feature: feat as GeoJsonObjectLike,
    });
  });

  return items.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
}

export function searchBoundaryFeatures(
  items: readonly ProvinceFeatureItem[],
  query: string,
  limit = 12,
): ProvinceFeatureItem[] {
  const q = normalizeSearchKey(query);
  if (!q) return [];
  const matched: ProvinceFeatureItem[] = [];
  for (const item of items) {
    if (normalizeSearchKey(item.name).includes(q)) {
      matched.push(item);
      if (matched.length >= limit) break;
    }
  }
  return matched;
}

export function buildTerritoryGeoJsonFromProvinces(
  selected: readonly ProvinceFeatureItem[],
): {
  readonly geoJson: GeoJsonObjectLike;
  readonly center: { readonly lat: number; readonly lng: number } | null;
} | null {
  if (selected.length === 0) return null;
  const geoJson: GeoJsonObjectLike = {
    type: 'FeatureCollection',
    features: selected.map((item) => item.feature),
  };
  return {
    geoJson,
    center: computeGeoJsonCenter(geoJson),
  };
}
