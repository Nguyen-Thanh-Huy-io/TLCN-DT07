import { MapPinKind } from '@/features/lessons/types/block-builder.types';

export enum AtlasScope {
  ALL = 'ALL',
  VIETNAM = 'VIETNAM',
  WORLD = 'WORLD',
}

export enum AtlasEra {
  ALL = 'ALL',
  PREHISTORIC = 'PREHISTORIC',
  ANCIENT = 'ANCIENT',
  MEDIEVAL = 'MEDIEVAL',
  MODERN = 'MODERN',
  CONTEMPORARY = 'CONTEMPORARY',
}

export enum AtlasPinCategory {
  ALL = 'ALL',
  PROVINCE = 'PROVINCE',
  CAPITAL = 'CAPITAL',
  BATTLE = 'BATTLE',
  HERITAGE = 'HERITAGE',
  WORLD_CIVILIZATION = 'WORLD_CIVILIZATION',
}

export interface AtlasPinSeed {
  readonly slug: string;
  readonly title: string;
  readonly subtitle: string;
  readonly summary: string;
  readonly lat: number;
  readonly lng: number;
  readonly scope: AtlasScope.VIETNAM | AtlasScope.WORLD;
  readonly era: Exclude<AtlasEra, AtlasEra.ALL>;
  readonly category: Exclude<AtlasPinCategory, AtlasPinCategory.ALL>;
  readonly pinKind: MapPinKind;
  readonly dateText: string;
  readonly startYear: number | null;
  readonly endYear: number | null;
  readonly regionLabel: string;
  readonly topicSlug?: string;
  readonly timelineSlug?: string;
  readonly articleSlug?: string;
  readonly searchQuery?: string;
}

const REGION_NORTH_MOUNTAIN = 'Trung du & MN phía Bắc';
const REGION_RED_RIVER = 'Đồng bằng sông Hồng';
const REGION_NORTH_CENTRAL = 'Bắc Trung Bộ';
const REGION_SOUTH_CENTRAL = 'Nam Trung Bộ & Tây Nguyên';
const REGION_SOUTHEAST = 'Đông Nam Bộ';
const REGION_MEKONG = 'Đồng bằng sông Cửu Long';

const DATE_PREHISTORIC_NOW = 'Tiền sử – nay';
const DATE_15TH_NOW = 'Thế kỷ XV – nay';
const DATE_17TH_NOW = 'Thế kỷ XVII – nay';
const DATE_18TH_NOW = 'Thế kỷ XVIII – nay';
const DATE_19TH_NOW = 'Thế kỷ XIX – nay';
const DATE_1698_NOW = '1698 – nay';
const DATE_1ST_NOW = 'Thế kỷ I – nay';
const PRESENT_YEAR = 2025;

type ProvincePinInput = Omit<
  AtlasPinSeed,
  'scope' | 'category' | 'endYear' | 'topicSlug' | 'timelineSlug'
>;

function provincePin(pin: ProvincePinInput): AtlasPinSeed {
  return {
    ...pin,
    scope: AtlasScope.VIETNAM,
    category: AtlasPinCategory.PROVINCE,
    endYear: PRESENT_YEAR,
    topicSlug: pin.slug,
    timelineSlug: pin.slug,
  };
}

/**
 * Dữ liệu dự phòng (fallback) gồm 34 tỉnh/thành Lịch sử Địa phương sau sáp nhập 2025
 * và 16 địa danh kinh điển Việt Nam & Thế giới. Dữ liệu chính đọc từ PostgreSQL
 * qua endpoint `/public/historical-map/pins`.
 */
export const HISTORICAL_ATLAS_SEEDS: readonly AtlasPinSeed[] = [
  // #201 Trung du & miền núi phía Bắc (9)
  provincePin({ slug: 'lich-su-lang-son', title: 'Lạng Sơn', subtitle: 'Cửa ải Chi Lăng & phên giậu Đông Bắc', summary: 'Văn hóa Bắc Sơn, ải Chi Lăng, đường biên mậu và truyền thống cách mạng Đông Bắc.', lat: 21.8537, lng: 106.7615, era: AtlasEra.MEDIEVAL, pinKind: MapPinKind.HERITAGE, dateText: DATE_PREHISTORIC_NOW, startYear: -3000, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Lạng Sơn' }),
  provincePin({ slug: 'lich-su-cao-bang', title: 'Cao Bằng', subtitle: 'Pác Bó & miền non nước biên cương', summary: 'Thành nhà Mạc ở Cao Bằng, di tích Pác Bó và Chiến dịch Biên giới 1950.', lat: 22.6657, lng: 106.2579, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.HERITAGE, dateText: 'Thế kỷ XVI – nay', startYear: 1592, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Cao Bằng' }),
  provincePin({ slug: 'lich-su-thai-nguyen', title: 'Thái Nguyên', subtitle: 'ATK Định Hóa & thủ đô kháng chiến', summary: 'Không gian Thái Nguyên – Bắc Kạn gắn với ATK Định Hóa, khởi nghĩa 1917 và công nghiệp luyện kim.', lat: 21.5942, lng: 105.8482, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.HERITAGE, dateText: DATE_PREHISTORIC_NOW, startYear: -3000, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Thái Nguyên' }),
  provincePin({ slug: 'lich-su-tuyen-quang', title: 'Tuyên Quang', subtitle: 'Tân Trào – Thủ đô Khu giải phóng', summary: 'Không gian Tuyên Quang – Hà Giang với Quốc dân Đại hội Tân Trào 1945 và biên cương cực Bắc.', lat: 21.8233, lng: 105.2142, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.HERITAGE, dateText: DATE_15TH_NOW, startYear: 1469, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Tuyên Quang' }),
  provincePin({ slug: 'lich-su-phu-tho', title: 'Phú Thọ', subtitle: 'Đất Tổ Hùng Vương · Phú Thọ – Vĩnh Phúc – Hòa Bình', summary: 'Cội nguồn văn hóa Sơn Vi, Hòa Bình, Phùng Nguyên và nhà nước Văn Lang thời đại Hùng Vương.', lat: 21.3227, lng: 105.4019, era: AtlasEra.PREHISTORIC, pinKind: MapPinKind.CAPITAL, dateText: DATE_PREHISTORIC_NOW, startYear: -3500, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Phú Thọ' }),
  provincePin({ slug: 'lich-su-lao-cai', title: 'Lào Cai', subtitle: 'Hành lang sông Hồng & Yên Bái lịch sử', summary: 'Không gian Lào Cai – Yên Bái với giao thương biên mậu sông Hồng và khởi nghĩa Yên Bái 1930.', lat: 22.4809, lng: 103.9755, era: AtlasEra.MODERN, pinKind: MapPinKind.LANDMARK, dateText: DATE_19TH_NOW, startYear: 1895, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Lào Cai' }),
  provincePin({ slug: 'lich-su-son-la', title: 'Sơn La', subtitle: 'Cao nguyên Mộc Châu & Nhà tù Sơn La', summary: 'Không gian văn hóa các dân tộc Tây Bắc và trường học cách mạng Nhà tù Sơn La.', lat: 21.3256, lng: 103.9188, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.HERITAGE, dateText: DATE_15TH_NOW, startYear: 1479, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Sơn La' }),
  provincePin({ slug: 'lich-su-lai-chau', title: 'Lai Châu', subtitle: 'Miền thượng nguồn sông Đà', summary: 'Lịch sử cộng đồng các dân tộc vùng cao Tây Bắc và quá trình xác lập đơn vị hành chính Lai Châu.', lat: 22.3864, lng: 103.4702, era: AtlasEra.MODERN, pinKind: MapPinKind.LANDMARK, dateText: DATE_18TH_NOW, startYear: 1700, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Lai Châu' }),
  provincePin({ slug: 'lich-su-dien-bien', title: 'Điện Biên', subtitle: 'Thành Bản Phủ (1754) & Chiến thắng Điện Biên Phủ', summary: 'Lòng chảo Mường Thanh gắn với cuộc giải phóng của Hoàng Công Chất (1754) và Chiến dịch Điện Biên Phủ (1954).', lat: 21.386, lng: 103.016, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.BATTLE, dateText: '1754 – nay', startYear: 1754, regionLabel: REGION_NORTH_MOUNTAIN, searchQuery: 'Điện Biên' }),

  // #202 Đồng bằng sông Hồng (6)
  provincePin({ slug: 'lich-su-ha-noi', title: 'Hà Nội', subtitle: 'Cổ Loa – Thăng Long – Thủ đô ngàn năm', summary: 'Trung tâm chính trị, văn hóa và giáo dục xuyên suốt lịch sử Việt Nam từ Cổ Loa, Đại La đến Thăng Long – Hà Nội.', lat: 21.0285, lng: 105.8542, era: AtlasEra.MEDIEVAL, pinKind: MapPinKind.CAPITAL, dateText: '1010 – nay', startYear: -257, regionLabel: REGION_RED_RIVER, searchQuery: 'Hà Nội' }),
  provincePin({ slug: 'lich-su-hai-phong', title: 'Hải Phòng', subtitle: 'Bạch Đằng Giang · Hải Phòng – Hải Dương', summary: 'Cửa ngõ biển Đông Bắc gắn với văn hóa Cái Bèo, Bạch Đằng (938, 1288), Côn Sơn – Kiếp Bạc và cảng Hải Phòng.', lat: 20.8449, lng: 106.6881, era: AtlasEra.MEDIEVAL, pinKind: MapPinKind.HERITAGE, dateText: '7.000 năm trước – nay', startYear: -3500, regionLabel: REGION_RED_RIVER, searchQuery: 'Hải Phòng' }),
  provincePin({ slug: 'lich-su-quang-ninh', title: 'Quảng Ninh', subtitle: 'Vân Đồn & Thiền phái Trúc Lâm Yên Tử', summary: 'Văn hóa Hạ Long, thương cảng Vân Đồn, non thiêng Yên Tử và truyền thống công nhân vùng Mỏ.', lat: 21.0064, lng: 107.2925, era: AtlasEra.MEDIEVAL, pinKind: MapPinKind.HERITAGE, dateText: DATE_PREHISTORIC_NOW, startYear: -3000, regionLabel: REGION_RED_RIVER, searchQuery: 'Quảng Ninh' }),
  provincePin({ slug: 'lich-su-bac-ninh', title: 'Bắc Ninh', subtitle: 'Kinh Bắc – Quan họ · Bắc Ninh & Bắc Giang', summary: 'Trung tâm Phật giáo Luy Lâu, tranh Đông Hồ, Quan họ UNESCO, chiến thắng Xương Giang và khởi nghĩa Yên Thế.', lat: 21.1861, lng: 106.0763, era: AtlasEra.MEDIEVAL, pinKind: MapPinKind.HERITAGE, dateText: 'Thế kỷ II – nay', startYear: 111, regionLabel: REGION_RED_RIVER, searchQuery: 'Bắc Ninh' }),
  provincePin({ slug: 'lich-su-hung-yen', title: 'Hưng Yên', subtitle: 'Phố Hiến thương cảng & Thái Bình', summary: 'Không gian Phố Hiến Đàng Ngoài, khởi nghĩa Bãi Sậy, Chùa Keo và vựa lúa duyên hải Tiền Hải – Thái Bình.', lat: 20.6464, lng: 106.0511, era: AtlasEra.MODERN, pinKind: MapPinKind.HERITAGE, dateText: 'Thế kỷ XVI – nay', startYear: 1590, regionLabel: REGION_RED_RIVER, searchQuery: 'Hưng Yên' }),
  provincePin({ slug: 'lich-su-ninh-binh', title: 'Ninh Bình', subtitle: 'Cố đô Hoa Lư · Ninh Bình – Nam Định – Hà Nam', summary: 'Quần thể Tràng An, kinh đô Hoa Lư (968), phủ Thiên Trường nhà Trần và tháp Phổ Minh.', lat: 20.2506, lng: 105.9745, era: AtlasEra.MEDIEVAL, pinKind: MapPinKind.CAPITAL, dateText: '968 – nay', startYear: 968, regionLabel: REGION_RED_RIVER, searchQuery: 'Ninh Bình' }),

  // #203 Bắc Trung Bộ (5)
  provincePin({ slug: 'lich-su-thanh-hoa', title: 'Thanh Hóa', subtitle: 'Đông Sơn – Tây Đô – Lam Sơn', summary: 'Di chỉ Núi Đọ, văn hóa Đông Sơn, khởi nghĩa Bà Triệu, Thành nhà Hồ và 10 năm khởi nghĩa Lam Sơn.', lat: 19.8067, lng: 105.7852, era: AtlasEra.MEDIEVAL, pinKind: MapPinKind.CAPITAL, dateText: DATE_PREHISTORIC_NOW, startYear: -1000, regionLabel: REGION_NORTH_CENTRAL, searchQuery: 'Thanh Hóa' }),
  provincePin({ slug: 'lich-su-nghe-an', title: 'Nghệ An', subtitle: 'Xứ Nghệ hiếu học & Xô viết Nghệ Tĩnh', summary: 'Văn hóa Quỳnh Văn, vùng Hoan Châu phên giậu, quê hương Chủ tịch Hồ Chí Minh và cao trào 1930 – 1931.', lat: 18.6796, lng: 105.6813, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.HERITAGE, dateText: DATE_PREHISTORIC_NOW, startYear: -3000, regionLabel: REGION_NORTH_CENTRAL, searchQuery: 'Nghệ An' }),
  provincePin({ slug: 'lich-su-ha-tinh', title: 'Hà Tĩnh', subtitle: 'Hồng Lĩnh – La Giang & Ngã ba Đồng Lộc', summary: 'Truyền thống khoa bảng Nghi Xuân, khởi nghĩa Hương Khê và huyết mạch giao thông Đồng Lộc.', lat: 18.3559, lng: 105.8877, era: AtlasEra.MODERN, pinKind: MapPinKind.LANDMARK, dateText: DATE_15TH_NOW, startYear: 1469, regionLabel: REGION_NORTH_CENTRAL, searchQuery: 'Hà Tĩnh' }),
  provincePin({ slug: 'lich-su-quang-tri', title: 'Quảng Trị', subtitle: 'Lũy Thầy – Hiền Lương · Quảng Trị & Quảng Bình', summary: 'Dấu ấn sông Gianh, Lũy Thầy, vĩ tuyến 17 và cuộc chiến đấu 81 ngày đêm Thành cổ Quảng Trị (1972).', lat: 16.8163, lng: 107.1003, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.BATTLE, dateText: DATE_17TH_NOW, startYear: 1627, regionLabel: REGION_NORTH_CENTRAL, searchQuery: 'Quảng Trị' }),
  provincePin({ slug: 'lich-su-hue', title: 'Huế', subtitle: 'Thuận Hóa – Phú Xuân – Cố đô Huế', summary: 'Kinh đô của chúa Nguyễn, triều Tây Sơn và vương triều Nguyễn với Quần thể Di tích Cố đô Huế.', lat: 16.4637, lng: 107.5909, era: AtlasEra.MODERN, pinKind: MapPinKind.CAPITAL, dateText: '1306 – nay', startYear: 1306, regionLabel: REGION_NORTH_CENTRAL, searchQuery: 'Huế' }),

  // #204 Duyên hải Nam Trung Bộ & Tây Nguyên (6)
  provincePin({ slug: 'lich-su-da-nang', title: 'Đà Nẵng', subtitle: 'Đà Nẵng – Hội An – Mỹ Sơn', summary: 'Không gian Champa Mỹ Sơn, thương cảng quốc tế Hội An và mặt trận kháng Pháp đầu tiên năm 1858.', lat: 16.0544, lng: 108.2022, era: AtlasEra.MODERN, pinKind: MapPinKind.HERITAGE, dateText: 'Thế kỷ IV – nay', startYear: 350, regionLabel: REGION_SOUTH_CENTRAL, searchQuery: 'Đà Nẵng' }),
  provincePin({ slug: 'lich-su-quang-ngai', title: 'Quảng Ngãi', subtitle: 'Sa Huỳnh – Lý Sơn – Hoàng Sa · & Kon Tum', summary: 'Văn hóa Sa Huỳnh, lễ Khao lề thế lính Hoàng Sa tại Lý Sơn, khởi nghĩa Ba Tơ và vùng Bắc Tây Nguyên.', lat: 15.1214, lng: 108.8044, era: AtlasEra.ANCIENT, pinKind: MapPinKind.HERITAGE, dateText: DATE_PREHISTORIC_NOW, startYear: -1000, regionLabel: REGION_SOUTH_CENTRAL, searchQuery: 'Quảng Ngãi' }),
  provincePin({ slug: 'lich-su-gia-lai', title: 'Gia Lai', subtitle: 'Đất võ Tây Sơn – Vijaya · Gia Lai & Bình Định', summary: 'Cố đô Vijaya – Đồ Bàn, vùng Tây Sơn Thượng đạo – Hạ đạo và khởi nghĩa nông dân Tây Sơn.', lat: 13.9833, lng: 108.0, era: AtlasEra.MODERN, pinKind: MapPinKind.BATTLE, dateText: 'Thế kỷ XI – nay', startYear: 1000, regionLabel: REGION_SOUTH_CENTRAL, searchQuery: 'Gia Lai' }),
  provincePin({ slug: 'lich-su-dak-lak', title: 'Đắk Lắk', subtitle: 'Phú Yên – Buôn Ma Thuột & Tây Nguyên', summary: 'Khai khẩn Phú Yên, bang giao Thủy Xá – Hỏa Xá và trận mở màn Buôn Ma Thuột mùa Xuân 1975.', lat: 12.6667, lng: 108.05, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.BATTLE, dateText: DATE_17TH_NOW, startYear: 1611, regionLabel: REGION_SOUTH_CENTRAL, searchQuery: 'Đắk Lắk' }),
  provincePin({ slug: 'lich-su-khanh-hoa', title: 'Khánh Hòa', subtitle: 'Panduranga – Nha Trang – Trường Sa', summary: 'Tháp Chăm Po Klong Garai, thành Diên Khánh, vịnh Cam Ranh và quần đảo Trường Sa thiêng liêng.', lat: 12.2388, lng: 109.1967, era: AtlasEra.MEDIEVAL, pinKind: MapPinKind.HERITAGE, dateText: 'Thế kỷ VIII – nay', startYear: 757, regionLabel: REGION_SOUTH_CENTRAL, searchQuery: 'Khánh Hòa' }),
  provincePin({ slug: 'lich-su-lam-dong', title: 'Lâm Đồng', subtitle: 'Langbiang – Phan Thiết · & Đắk Nông', summary: 'Di chỉ Cát Tiên, trường Dục Thanh (Phan Thiết), đô thị Đà Lạt và cao nguyên Đắk Nông.', lat: 11.9404, lng: 108.4583, era: AtlasEra.MODERN, pinKind: MapPinKind.LANDMARK, dateText: 'Thế kỷ VII – nay', startYear: 650, regionLabel: REGION_SOUTH_CENTRAL, searchQuery: 'Lâm Đồng' }),

  // #205 Đông Nam Bộ (3)
  provincePin({ slug: 'lich-su-tp-ho-chi-minh', title: 'TP. Hồ Chí Minh', subtitle: 'Sài Gòn – Gia Định · & Bình Dương, BR-VT', summary: 'Phủ Gia Định (1698), Bến Nhà Rồng (1911), Địa đạo Củ Chi và Chiến dịch Hồ Chí Minh (1975).', lat: 10.7769, lng: 106.7009, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.CAPITAL, dateText: DATE_1698_NOW, startYear: 1698, regionLabel: REGION_SOUTHEAST, searchQuery: 'Sài Gòn' }),
  provincePin({ slug: 'lich-su-dong-nai', title: 'Đồng Nai', subtitle: 'Trấn Biên – Cù lao Phố · & Bình Phước', summary: 'Văn hóa Đồng Nai, thương cảng Cù lao Phố, Phú Riềng Đỏ (1930) và trận Xuân Lộc (1975).', lat: 10.9574, lng: 106.8427, era: AtlasEra.MODERN, pinKind: MapPinKind.HERITAGE, dateText: DATE_1698_NOW, startYear: 1698, regionLabel: REGION_SOUTHEAST, searchQuery: 'Đồng Nai' }),
  provincePin({ slug: 'lich-su-tay-ninh', title: 'Tây Ninh', subtitle: 'Căn cứ Trung ương Cục · & Long An cũ', summary: 'Không gian Tây Ninh – Long An với chiến thắng Tua Hai (1960) và Trung ương Cục miền Nam.', lat: 11.3352, lng: 106.1099, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.BATTLE, dateText: DATE_19TH_NOW, startYear: 1836, regionLabel: REGION_SOUTHEAST, searchQuery: 'Tây Ninh' }),

  // #206 Đồng bằng sông Cửu Long (5)
  provincePin({ slug: 'lich-su-can-tho', title: 'Cần Thơ', subtitle: 'Tây Đô sông Hậu · & Sóc Trăng, Hậu Giang', summary: 'Thủ phủ miền Tây sông Hậu giao thoa văn hóa Kinh – Khmer – Hoa và lịch sử khẩn hoang Nam Bộ.', lat: 10.0452, lng: 105.7469, era: AtlasEra.MODERN, pinKind: MapPinKind.LANDMARK, dateText: DATE_18TH_NOW, startYear: 1739, regionLabel: REGION_MEKONG, searchQuery: 'Cần Thơ' }),
  provincePin({ slug: 'lich-su-dong-thap', title: 'Đồng Tháp', subtitle: 'Đồng Tháp Mười · & Tiền Giang cũ', summary: 'Văn hóa Óc Eo – Gò Tháp, chiến thắng Rạch Gầm – Xoài Mút (1785) và Ấp Bắc (1963).', lat: 10.4596, lng: 105.6329, era: AtlasEra.MODERN, pinKind: MapPinKind.BATTLE, dateText: DATE_1ST_NOW, startYear: 100, regionLabel: REGION_MEKONG, searchQuery: 'Đồng Tháp' }),
  provincePin({ slug: 'lich-su-vinh-long', title: 'Vĩnh Long', subtitle: 'Long Hồ doanh · & Bến Tre, Trà Vinh', summary: 'Đất học phương Nam, quê hương Trương Vĩnh Ký, phong trào Đồng Khởi Bến Tre (1960).', lat: 10.2537, lng: 105.9722, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.HERITAGE, dateText: '1732 – nay', startYear: 1732, regionLabel: REGION_MEKONG, searchQuery: 'Vĩnh Long' }),
  provincePin({ slug: 'lich-su-an-giang', title: 'An Giang', subtitle: 'Óc Eo – Thất Sơn · & Kiên Giang cũ', summary: 'Kinh đô Óc Eo – Phù Nam, kênh Vĩnh Tế – Thoại Ngọc Hầu và vùng biên thùy Hà Tiên – Phú Quốc.', lat: 10.3864, lng: 105.4352, era: AtlasEra.ANCIENT, pinKind: MapPinKind.HERITAGE, dateText: DATE_1ST_NOW, startYear: 1, regionLabel: REGION_MEKONG, searchQuery: 'An Giang' }),
  provincePin({ slug: 'lich-su-ca-mau', title: 'Cà Mau', subtitle: 'Đất Mũi · & Bạc Liêu cũ', summary: 'Cực Nam Tổ quốc, công cuộc khai phá sông nước và khởi nghĩa Hòn Khoai (1940).', lat: 9.1768, lng: 105.1524, era: AtlasEra.CONTEMPORARY, pinKind: MapPinKind.LANDMARK, dateText: DATE_17TH_NOW, startYear: 1698, regionLabel: REGION_MEKONG, searchQuery: 'Cà Mau' }),

  // === 8 ĐIỂM LỊCH SỬ KINH ĐIỂN VIỆT NAM ===
  { slug: 'diem-co-loa', title: 'Thành Cổ Loa', subtitle: 'Kinh đô Âu Lạc thời An Dương Vương', summary: 'Tòa thành cổ lớn nhất Đông Nam Á thời cổ đại với cấu trúc ba vòng xoáy ốc kiên cố.', lat: 21.1128, lng: 105.8736, scope: AtlasScope.VIETNAM, era: AtlasEra.ANCIENT, category: AtlasPinCategory.CAPITAL, pinKind: MapPinKind.CAPITAL, dateText: 'Thế kỷ III TCN', startYear: -257, endYear: -179, regionLabel: 'Hà Nội', articleSlug: 'thanh-co-loa', searchQuery: 'Cổ Loa' },
  { slug: 'diem-bach-dang-1288', title: 'Chiến trường Bạch Đằng', subtitle: 'Ba lần thủy chiến 938 · 981 · 1288', summary: 'Trận địa cọc ngầm lợi dụng thủy triều đánh tan thủy quân xâm lược Nam Hán, Tống và Nguyên Mông.', lat: 20.937, lng: 106.764, scope: AtlasScope.VIETNAM, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.BATTLE, pinKind: MapPinKind.BATTLE, dateText: '938 – 1288', startYear: 938, endYear: 1288, regionLabel: 'Hải Phòng – Quảng Ninh', articleSlug: 'tran-quyet-chien-bach-dang-giang-1288', searchQuery: 'Bạch Đằng' },
  { slug: 'diem-hoa-lu', title: 'Cố đô Hoa Lư', subtitle: 'Kinh đô đầu tiên của Đại Cồ Việt', summary: 'Nơi Đinh Bộ Lĩnh xưng đế năm 968 và triều Tiền Lê củng cố nền độc lập tự chủ thế kỷ X.', lat: 20.2817, lng: 105.9082, scope: AtlasScope.VIETNAM, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.CAPITAL, pinKind: MapPinKind.CAPITAL, dateText: '968 – 1010', startYear: 968, endYear: 1010, regionLabel: 'Ninh Bình', timelineSlug: 'thoi-ky-tu-chu', searchQuery: 'Hoa Lư' },
  { slug: 'diem-lam-son', title: 'Căn cứ Lam Sơn', subtitle: 'Khởi nguồn 10 năm kháng chiến chống Minh', summary: 'Nơi Lê Lợi dựng cờ khởi nghĩa năm 1418 mở ra thời kỳ cực thịnh triều Lê sơ.', lat: 19.9089, lng: 105.3831, scope: AtlasScope.VIETNAM, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.BATTLE, pinKind: MapPinKind.BATTLE, dateText: '1418 – 1427', startYear: 1418, endYear: 1427, regionLabel: 'Thanh Hóa', timelineSlug: 'khang-chien-chong-minh-lam-son', searchQuery: 'Lam Sơn' },
  { slug: 'diem-con-son-kiep-bac', title: 'Côn Sơn – Kiếp Bạc', subtitle: 'Hành cung Vạn Kiếp & Di sản UNESCO 2025', summary: 'Đại bản doanh chống Nguyên Mông của Trần Hưng Đạo và nơi gắn bó với Nguyễn Trãi, Thiền phái Trúc Lâm.', lat: 21.1471, lng: 106.3821, scope: AtlasScope.VIETNAM, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.HERITAGE, pinKind: MapPinKind.HERITAGE, dateText: 'Thế kỷ XIII – 2025', startYear: 1285, endYear: PRESENT_YEAR, regionLabel: 'Hải Phòng', articleSlug: 'khu-di-tich-con-son-kiep-bac-va-di-san-the-gioi-yen-tu-vinh-nghiem-con-son-2025', searchQuery: 'Côn Sơn Kiếp Bạc' },
  { slug: 'diem-hoang-thanh-thang-long', title: 'Hoàng thành Thăng Long', subtitle: 'Di sản Văn hóa Thế giới UNESCO (2010)', summary: 'Địa tầng khảo cổ 1.300 năm liên tục từ Đại La đến kinh thành Thăng Long – Hà Nội.', lat: 21.0352, lng: 105.8402, scope: AtlasScope.VIETNAM, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.HERITAGE, pinKind: MapPinKind.HERITAGE, dateText: 'Thế kỷ VII – 2010', startYear: 600, endYear: PRESENT_YEAR, regionLabel: 'Hà Nội', articleSlug: 'hoang-thanh-thang-long-di-san-van-hoa-the-gioi-unesco-va-dia-tang-1300-nam', searchQuery: 'Hoàng thành Thăng Long' },
  { slug: 'diem-dia-dao-cu-chi', title: 'Địa đạo Củ Chi', subtitle: 'Hệ thống công sự lòng đất vùng Đất thép', summary: 'Mạng lưới địa đạo dài hàng trăm km của quân dân Sài Gòn – Gia Định trong hai cuộc kháng chiến.', lat: 11.1422, lng: 106.4631, scope: AtlasScope.VIETNAM, era: AtlasEra.CONTEMPORARY, category: AtlasPinCategory.HERITAGE, pinKind: MapPinKind.BATTLE, dateText: '1948 – 1975', startYear: 1948, endYear: 1975, regionLabel: 'TP. Hồ Chí Minh', articleSlug: 'di-tich-quoc-gia-dac-biet-dia-dao-cu-chi-vung-dat-thep-thanh-dong', searchQuery: 'Địa đạo Củ Chi' },
  { slug: 'diem-trieu-nguyen', title: 'Kinh thành Huế', subtitle: 'Hoàng thành Vauban & di sản triều Nguyễn', summary: 'Trung tâm quyền lực 143 năm của triều Nguyễn bên bờ bắc sông Hương.', lat: 16.4698, lng: 107.5784, scope: AtlasScope.VIETNAM, era: AtlasEra.MODERN, category: AtlasPinCategory.CAPITAL, pinKind: MapPinKind.CAPITAL, dateText: '1804 – 1945', startYear: 1804, endYear: 1945, regionLabel: 'Huế', timelineSlug: 'trieu-nguyen', searchQuery: 'Kinh thành Huế' },

  // === 8 ĐIỂM LỊCH SỬ KINH ĐIỂN THẾ GIỚI ===
  { slug: 'the-gioi-ai-cap-giza', title: 'Ai Cập cổ đại (Giza)', subtitle: 'Kim tự tháp & văn minh sông Nile', summary: 'Nền văn minh cổ đại bậc nhất nhân loại với chữ tượng hình, lịch pháp và kiến trúc kim tự tháp.', lat: 29.9792, lng: 31.1342, scope: AtlasScope.WORLD, era: AtlasEra.ANCIENT, category: AtlasPinCategory.WORLD_CIVILIZATION, pinKind: MapPinKind.HERITAGE, dateText: '3100 – 30 TCN', startYear: -3100, endYear: -30, regionLabel: 'Bắc Phi', searchQuery: 'Ai Cập' },
  { slug: 'the-gioi-luong-ha-babylon', title: 'Lưỡng Hà (Babylon)', subtitle: 'Chữ hình nêm & bộ luật Hammurabi', summary: 'Cái nôi văn minh giữa hai dòng Tigris – Euphrates với nhà nước thành bang Sumer, Babylon.', lat: 32.5364, lng: 44.4208, scope: AtlasScope.WORLD, era: AtlasEra.ANCIENT, category: AtlasPinCategory.WORLD_CIVILIZATION, pinKind: MapPinKind.CAPITAL, dateText: '3500 – 539 TCN', startYear: -3500, endYear: -539, regionLabel: 'Tây Á', searchQuery: 'Babylon' },
  { slug: 'the-gioi-hy-lap-athens', title: 'Hy Lạp cổ đại (Athens)', subtitle: 'Thành bang dân chủ & triết học', summary: 'Trung tâm của triết học, kịch nghệ, sử học và nền dân chủ cổ đại vùng Địa Trung Hải.', lat: 37.9838, lng: 23.7275, scope: AtlasScope.WORLD, era: AtlasEra.ANCIENT, category: AtlasPinCategory.WORLD_CIVILIZATION, pinKind: MapPinKind.HERITAGE, dateText: 'Thế kỷ VIII – I TCN', startYear: -800, endYear: -100, regionLabel: 'Châu Âu', searchQuery: 'Athens' },
  { slug: 'the-gioi-la-ma-rome', title: 'La Mã cổ đại (Rome)', subtitle: 'Cộng hòa & Đế chế La Mã', summary: 'Đế chế trải rộng quanh Địa Trung Hải, đặt nền móng luật pháp, kiến trúc và ngôn ngữ phương Tây.', lat: 41.9028, lng: 12.4964, scope: AtlasScope.WORLD, era: AtlasEra.ANCIENT, category: AtlasPinCategory.WORLD_CIVILIZATION, pinKind: MapPinKind.CAPITAL, dateText: '753 TCN – 476 SCN', startYear: -753, endYear: 476, regionLabel: 'Châu Âu', searchQuery: 'La Mã' },
  { slug: 'the-gioi-truong-an', title: 'Trường An (Tây An)', subtitle: 'Đầu mối Con đường Tơ lụa Á – Âu', summary: 'Kinh đô của nhà Hán và nhà Đường, điểm khởi phát tuyến thương mại xuyên lục địa Con đường Tơ lụa.', lat: 34.3416, lng: 108.9398, scope: AtlasScope.WORLD, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.WORLD_CIVILIZATION, pinKind: MapPinKind.CAPITAL, dateText: 'Thế kỷ II TCN – X', startYear: -200, endYear: 907, regionLabel: 'Đông Á', searchQuery: 'Con đường Tơ lụa' },
  { slug: 'the-gioi-angkor', title: 'Đế chế Angkor', subtitle: 'Văn minh Khmer Đông Nam Á', summary: 'Trung tâm đô thị thủy lợi và đền tháp vĩ đại của Đông Nam Á thời trung đại.', lat: 13.4125, lng: 103.867, scope: AtlasScope.WORLD, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.WORLD_CIVILIZATION, pinKind: MapPinKind.HERITAGE, dateText: '802 – 1431', startYear: 802, endYear: 1431, regionLabel: 'Đông Nam Á', searchQuery: 'Angkor' },
  { slug: 'the-gioi-constantinople', title: 'Constantinople', subtitle: 'Đế quốc Byzantine & Ottoman', summary: 'Đầu mối giao thoa Đông – Tây bên eo biển Bosphorus suốt hơn một thiên niên kỷ trung đại.', lat: 41.0082, lng: 28.9784, scope: AtlasScope.WORLD, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.WORLD_CIVILIZATION, pinKind: MapPinKind.CAPITAL, dateText: '330 – 1453', startYear: 330, endYear: 1453, regionLabel: 'Âu – Á', searchQuery: 'Byzantine' },
  { slug: 'the-gioi-an-do-delhi', title: 'Ấn Độ (Delhi)', subtitle: 'Vương quốc Hồi giáo & giao lưu Nam Á', summary: 'Điểm hội tụ các triều đại Bắc Ấn, văn hóa Phật giáo – Hindu và Hồi giáo thời trung đại.', lat: 28.6139, lng: 77.209, scope: AtlasScope.WORLD, era: AtlasEra.MEDIEVAL, category: AtlasPinCategory.WORLD_CIVILIZATION, pinKind: MapPinKind.LANDMARK, dateText: 'Thế kỷ XII – XVI', startYear: 1192, endYear: 1526, regionLabel: 'Nam Á', searchQuery: 'Ấn Độ' },
];
