import { ContentStatus } from '@prisma/client';

export type LocalRegionSlug =
  | 'trung-du-mien-nui-phia-bac'
  | 'dong-bang-song-hong'
  | 'bac-trung-bo'
  | 'duyen-hai-nam-trung-bo-tay-nguyen'
  | 'dong-nam-bo'
  | 'dong-bang-song-cuu-long';

export interface LocalHistoryRootSpec {
  readonly slug: string;
  readonly name: string;
  readonly eyebrow: string;
  readonly description: string;
  readonly displayOrder: number;
  readonly status: ContentStatus;
}

export interface LocalRegionSpec {
  readonly slug: LocalRegionSlug;
  readonly name: string;
  readonly eyebrow: string;
  readonly description: string;
  readonly displayOrder: number;
  readonly status: ContentStatus;
  readonly overviewArticleSlug: string;
}

export interface LocalProvinceSpec {
  readonly slug: string;
  readonly regionSlug: LocalRegionSlug;
  readonly name: string;
  readonly eyebrow: string;
  readonly description: string;
  readonly displayOrder: number;
  readonly status: ContentStatus;
  readonly mergedFrom: readonly string[];
  readonly includePatterns: readonly RegExp[];
  readonly excludePatterns: readonly RegExp[];
  readonly targetExpandedNodes: number;
}

export const LOCAL_HISTORY_ROOT: LocalHistoryRootSpec = {
  slug: 'lich-su-dia-phuong',
  name: 'Lịch sử Địa phương Việt Nam',
  eyebrow: '6 vùng · 34 tỉnh thành sau sáp nhập 2025',
  description:
    'Tiến trình hình thành, hành chính, văn hóa – di sản, danh nhân và truyền thống đấu tranh của 6 vùng và 34 tỉnh/thành phố Việt Nam sau sắp xếp đơn vị hành chính năm 2025.',
  displayOrder: 200,
  status: ContentStatus.PUBLISHED,
};

export const LOCAL_REGION_SPECS: readonly LocalRegionSpec[] = [
  {
    slug: 'trung-du-mien-nui-phia-bac',
    name: 'Trung du và miền núi phía Bắc',
    eyebrow: '9 tỉnh thành · Cội nguồn dân tộc & phên giậu Tổ quốc',
    description:
      'Vùng đất Tổ Hùng Vương, các nền văn hóa Sơn Vi – Hòa Bình – Phùng Nguyên, phên giậu biên cương phía Bắc, căn cứ địa Việt Bắc và chiến thắng Điện Biên Phủ.',
    displayOrder: 201,
    status: ContentStatus.PUBLISHED,
    overviewArticleSlug: 'tong-quan-lich-su-trung-du-mien-nui-phia-bac',
  },
  {
    slug: 'dong-bang-song-hong',
    name: 'Đồng bằng sông Hồng',
    eyebrow: '6 tỉnh thành · Cái nôi văn minh lúa nước & Thăng Long',
    description:
      'Trung tâm chính trị – văn hóa lâu đời quanh châu thổ sông Hồng với Cổ Loa, Hoa Lư, Thăng Long – Hà Nội, Kinh Bắc, Bạch Đằng và cảng biển Hải Phòng.',
    displayOrder: 202,
    status: ContentStatus.PUBLISHED,
    overviewArticleSlug: 'tong-quan-lich-su-dong-bang-song-hong',
  },
  {
    slug: 'bac-trung-bo',
    name: 'Bắc Trung Bộ',
    eyebrow: '5 tỉnh thành · Đất học, khởi nghĩa & cố đô Huế',
    description:
      'Dải đất lịch sử từ Thanh Hóa – Đông Sơn – Lam Sơn qua Nghệ Tĩnh, giới tuyến Quảng Trị đến vùng đất Thuận Hóa – Phú Xuân – Cố đô Huế.',
    displayOrder: 203,
    status: ContentStatus.PUBLISHED,
    overviewArticleSlug: 'tong-quan-lich-su-bac-trung-bo',
  },
  {
    slug: 'duyen-hai-nam-trung-bo-tay-nguyen',
    name: 'Duyên hải Nam Trung Bộ và Tây Nguyên',
    eyebrow: '6 tỉnh thành · Di sản Champa, thương cảng Hội An & Tây Nguyên',
    description:
      'Vùng giao thoa giữa văn hóa biển duyên hải miền Trung, di sản Champa – Sa Huỳnh – Tây Sơn, chủ quyền Hoàng Sa – Trường Sa và không gian cồng chiêng Tây Nguyên.',
    displayOrder: 204,
    status: ContentStatus.PUBLISHED,
    overviewArticleSlug: 'tong-quan-lich-su-duyen-hai-nam-trung-bo-tay-nguyen',
  },
  {
    slug: 'dong-nam-bo',
    name: 'Đông Nam Bộ',
    eyebrow: '3 tỉnh thành · Sài Gòn – Gia Định & đầu tàu kinh tế',
    description:
      'Tiến trình mở cõi phương Nam từ trấn Biên Hòa – Gia Định, đô thị Sài Gòn – Chợ Lớn, chiến khu miền Đông đến TP. Hồ Chí Minh hiện đại.',
    displayOrder: 205,
    status: ContentStatus.PUBLISHED,
    overviewArticleSlug: 'tong-quan-lich-su-dong-nam-bo',
  },
  {
    slug: 'dong-bang-song-cuu-long',
    name: 'Đồng bằng sông Cửu Long',
    eyebrow: '5 tỉnh thành · Văn hóa Óc Eo – Phù Nam & sông nước chín rồng',
    description:
      'Vùng châu thổ phương Nam với trầm tích văn hóa Óc Eo – Phù Nam, công cuộc khẩn hoang, hệ thống kênh đào Vĩnh Tế – Thoại Hà và tinh thần phóng khoáng Nam Bộ.',
    displayOrder: 206,
    status: ContentStatus.PUBLISHED,
    overviewArticleSlug: 'tong-quan-lich-su-dong-bang-song-cuu-long',
  },
];

// Unicode word boundary helper để tránh khớp substring như "thuế" -> "Huế".
const u = (term: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${term}(?![\\p{L}\\p{N}])`, 'u');
const ui = (term: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${term}(?![\\p{L}\\p{N}])`, 'iu');

export const LOCAL_PROVINCE_SPECS: readonly LocalProvinceSpec[] = [
  // =========================================================================
  // #201 — Trung du và miền núi phía Bắc (9 tỉnh: 2 PUBLISHED, 7 DRAFT)
  // =========================================================================
  {
    slug: 'lich-su-lang-son',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Lạng Sơn',
    eyebrow: 'Cửa ải Chi Lăng & phên giậu Đông Bắc',
    description: 'Văn hóa Bắc Sơn, ải Chi Lăng, đường biên mậu và truyền thống cách mạng vùng Đông Bắc.',
    displayOrder: 210,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Lạng Sơn'],
    includePatterns: [u('Lạng Sơn'), u('Chi Lăng'), u('Đồng Đăng'), u('Bắc Sơn')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-cao-bang',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Cao Bằng',
    eyebrow: 'Cội nguồn cách mạng Pác Bó & miền non nước',
    description: 'Thành nhà Mạc ở Cao Bằng, di tích Pác Bó, chiến dịch Biên giới 1950.',
    displayOrder: 211,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Cao Bằng'],
    includePatterns: [u('Cao Bằng'), u('Pác Bó'), u('Đông Khê'), u('Thất Khê')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-thai-nguyen',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Thái Nguyên',
    eyebrow: 'ATK Định Hóa & thủ đô kháng chiến',
    description: 'Vùng đất Thái Nguyên – Bắc Kạn với truyền thống luyện kim, ATK Định Hóa và khởi nghĩa Thái Nguyên 1917.',
    displayOrder: 212,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Thái Nguyên', 'Bắc Kạn'],
    includePatterns: [u('Thái Nguyên'), u('Bắc Kạn'), u('Định Hóa'), u('ATK')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-tuyen-quang',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Tuyên Quang',
    eyebrow: 'Tân Trào – Thủ đô Khu giải phóng',
    description: 'Vùng đất Tuyên Quang – Hà Giang với di tích Tân Trào, Quốc dân Đại hội 1945 và biên cương cực Bắc.',
    displayOrder: 213,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Tuyên Quang', 'Hà Giang'],
    includePatterns: [u('Tuyên Quang'), u('Tân Trào'), u('Hà Giang'), u('Vị Xuyên')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-phu-tho',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Phú Thọ',
    eyebrow: 'Đất Tổ Hùng Vương · Phú Thọ – Vĩnh Phúc – Hòa Bình',
    description:
      'Vùng đất Tổ của dân tộc Việt Nam, kết nối di sản văn hóa Sơn Vi, Hòa Bình, Phùng Nguyên, thời đại Hùng Vương và không gian lịch sử Phú Thọ – Vĩnh Phúc – Hòa Bình.',
    displayOrder: 214,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Phú Thọ', 'Vĩnh Phúc', 'Hòa Bình'],
    includePatterns: [
      u('Phú Thọ'),
      u('Phong Châu'),
      u('Đền Hùng'),
      u('Vĩnh Phúc'),
      u('tỉnh Hòa Bình'),
      u('Văn hóa Hòa Bình'),
      u('văn hóa Hòa Bình'),
      u('Sơn Vi'),
      u('Phùng Nguyên'),
      u('Hùng Vương'),
      u('Gò Bông'),
      u('Văn Lang'),
    ],
    excludePatterns: [ui('Trận Phú Thọ \\(Gia Định'), ui('Chợ Lớn'), ui('hòa bình thế giới')],
    targetExpandedNodes: 26,
  },
  {
    slug: 'lich-su-lao-cai',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Lào Cai',
    eyebrow: 'Hành lang sông Hồng & Yên Bái lịch sử',
    description: 'Vùng đất Lào Cai – Yên Bái với khởi nghĩa Yên Bái 1930 và giao thương biên giới Tây Bắc.',
    displayOrder: 215,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Lào Cai', 'Yên Bái'],
    includePatterns: [u('Lào Cai'), u('Yên Bái'), u('Sa Pa')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-son-la',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Sơn La',
    eyebrow: 'Cao nguyên Mộc Châu & Nhà tù Sơn La',
    description: 'Lịch sử hình thành vùng đất Sơn La và truyền thống đấu tranh tại Nhà tù Sơn La.',
    displayOrder: 216,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Sơn La'],
    includePatterns: [u('Sơn La'), u('Mộc Châu')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-lai-chau',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Lai Châu',
    eyebrow: 'Miền thượng nguồn sông Đà',
    description: 'Lịch sử cộng đồng các dân tộc và quá trình xác lập đơn vị hành chính tỉnh Lai Châu.',
    displayOrder: 217,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Lai Châu'],
    includePatterns: [u('Lai Châu'), u('Mường Tè'), u('Sìn Hồ')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-dien-bien',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    name: 'Điện Biên',
    eyebrow: 'Thành Bản Phủ (1754) & Chiến thắng Điện Biên Phủ',
    description:
      'Vùng lòng chảo Mường Thanh lịch sử, nơi ghi dấu cuộc giải phóng Mường Thanh của Hoàng Công Chất (1754) và Chiến dịch Điện Biên Phủ (1954).',
    displayOrder: 218,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Điện Biên'],
    includePatterns: [
      u('Điện Biên'),
      u('Mường Thanh'),
      u('Bản Phủ'),
      u('Hoàng Công Chất'),
      u('Him Lam'),
      u('đồi A1'),
    ],
    excludePatterns: [],
    targetExpandedNodes: 26,
  },

  // =========================================================================
  // #202 — Đồng bằng sông Hồng (6 tỉnh: 4 PUBLISHED, 2 DRAFT)
  // =========================================================================
  {
    slug: 'lich-su-ha-noi',
    regionSlug: 'dong-bang-song-hong',
    name: 'Hà Nội',
    eyebrow: 'Cổ Loa – Thăng Long – Thủ đô ngàn năm văn hiến',
    description:
      'Trung tâm chính trị, văn hóa và giáo dục xuyên suốt lịch sử Việt Nam từ Cổ Loa, Đại La, Thăng Long – Đông Đô đến Thủ đô Hà Nội hiện đại.',
    displayOrder: 219,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Hà Nội'],
    includePatterns: [
      u('Hà Nội'),
      u('Thăng Long'),
      u('Cổ Loa'),
      u('Đông Đô'),
      u('Đại La'),
      u('Đông Kinh'),
      u('Ba Đình'),
      u('Hoàn Kiếm'),
      u('Mê Linh'),
      u('Sơn Tây'),
      u('Văn Miếu'),
      u('Quốc Tử Giám'),
      u('Tràng Tiền'),
    ],
    excludePatterns: [ui('Quốc tử giám Phú Xuân')],
    targetExpandedNodes: 34,
  },
  {
    slug: 'lich-su-hai-phong',
    regionSlug: 'dong-bang-song-hong',
    name: 'Hải Phòng',
    eyebrow: 'Bạch Đằng Giang · Hải Phòng – Hải Dương',
    description:
      'Cửa ngõ biển Đông Bắc gắn liền văn hóa Cái Bèo, chiến thắng Bạch Đằng (938, 1288), Côn Sơn – Kiếp Bạc và lịch sử đô thị cảng Hải Phòng – Hải Dương.',
    displayOrder: 220,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Hải Phòng', 'Hải Dương'],
    includePatterns: [
      u('Hải Phòng'),
      u('Hải Dương'),
      u('Bạch Đằng'),
      u('Côn Sơn'),
      u('Kiếp Bạc'),
      u('Đồ Sơn'),
      u('Cát Bà'),
      u('Cái Bèo'),
    ],
    excludePatterns: [],
    targetExpandedNodes: 28,
  },
  {
    slug: 'lich-su-quang-ninh',
    regionSlug: 'dong-bang-song-hong',
    name: 'Quảng Ninh',
    eyebrow: 'Thương cảng Vân Đồn & Thiền phái Trúc Lâm Yên Tử',
    description: 'Di sản Hạ Long, thương cảng Vân Đồn thời Lý – Trần, Yên Tử và phong trào công nhân vùng mỏ.',
    displayOrder: 221,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Quảng Ninh'],
    includePatterns: [u('Quảng Ninh'), u('Vân Đồn'), u('Yên Tử'), u('Hạ Long'), u('Hòn Gai')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-bac-ninh',
    regionSlug: 'dong-bang-song-hong',
    name: 'Bắc Ninh',
    eyebrow: 'Kinh Bắc – Quan họ – Xương Giang · Bắc Ninh & Bắc Giang',
    description:
      'Miền đất Kinh Bắc giàu truyền thống khoa bảng, Phật giáo Luy Lâu, tranh Đông Hồ, dân ca Quan họ UNESCO, chiến thắng Xương Giang và khởi nghĩa Yên Thế.',
    displayOrder: 222,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Bắc Ninh', 'Bắc Giang'],
    includePatterns: [
      u('Bắc Ninh'),
      u('Kinh Bắc'),
      u('Bắc Giang'),
      u('Yên Thế'),
      u('Xương Giang'),
      u('Luy Lâu'),
      u('Phật Tích'),
      u('Phù Lưu'),
      u('Đông Hồ'),
      u('Quan họ'),
    ],
    excludePatterns: [],
    targetExpandedNodes: 28,
  },
  {
    slug: 'lich-su-hung-yen',
    regionSlug: 'dong-bang-song-hong',
    name: 'Hưng Yên',
    eyebrow: 'Phố Hiến thương cảng & Thái Bình',
    description: 'Thứ nhất Kinh Kỳ, thứ nhì Phố Hiến; truyền thống văn hiến và canh nông của Hưng Yên – Thái Bình.',
    displayOrder: 223,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Hưng Yên', 'Thái Bình'],
    includePatterns: [u('Hưng Yên'), u('Phố Hiến'), u('tỉnh Thái Bình'), u('Dạ Trạch'), u('Bãi Sậy')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-ninh-binh',
    regionSlug: 'dong-bang-song-hong',
    name: 'Ninh Bình',
    eyebrow: 'Cố đô Hoa Lư – Tràng An · Ninh Bình – Nam Định – Hà Nam',
    description:
      'Không gian văn hóa – lịch sử liên vùng từ Tràng An tiền sử, kinh đô Hoa Lư (968), phủ Thiên Trường – tháp Phổ Minh nhà Trần đến công nhân dệt Nam Định.',
    displayOrder: 224,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Ninh Bình', 'Nam Định', 'Hà Nam'],
    includePatterns: [
      u('Ninh Bình'),
      u('Hoa Lư'),
      u('Tràng An'),
      u('Nam Định'),
      u('Thiên Trường'),
      u('Hà Nam'),
      u('Phổ Minh'),
      u('Tam Chúc'),
    ],
    excludePatterns: [],
    targetExpandedNodes: 28,
  },

  // =========================================================================
  // #203 — Bắc Trung Bộ (5 tỉnh: 3 PUBLISHED, 2 DRAFT)
  // =========================================================================
  {
    slug: 'lich-su-thanh-hoa',
    regionSlug: 'bac-trung-bo',
    name: 'Thanh Hóa',
    eyebrow: 'Đông Sơn – Tây Đô – Lam Sơn',
    description:
      'Địa linh nhân kiệt với di chỉ Núi Đọ, văn hóa Đông Sơn, khởi nghĩa Bà Triệu, Thành nhà Hồ, khởi nghĩa Lam Sơn và cầu Hàm Rồng.',
    displayOrder: 225,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Thanh Hóa'],
    includePatterns: [
      u('Thanh Hóa'),
      u('Lam Sơn'),
      u('Thành nhà Hồ'),
      u('Tây Đô'),
      u('Núi Đọ'),
      u('Đông Sơn'),
      u('Hàm Rồng'),
      u('Bà Triệu'),
      u('Đa Bút'),
    ],
    excludePatterns: [ui('Cao Bằng')],
    targetExpandedNodes: 30,
  },
  {
    slug: 'lich-su-nghe-an',
    regionSlug: 'bac-trung-bo',
    name: 'Nghệ An',
    eyebrow: 'Xứ Nghệ hiếu học & Xô viết Nghệ Tĩnh',
    description:
      'Từ văn hóa Quỳnh Văn, vùng đất Hoan Châu phên giậu, kế hoạch tiến vào Nghệ An của Nguyễn Chích đến cao trào Xô viết Nghệ Tĩnh (1930–1931) và dân ca Ví, Giặm.',
    displayOrder: 226,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Nghệ An'],
    includePatterns: [
      u('Nghệ An'),
      u('Nghệ Tĩnh'),
      u('Xô viết Nghệ Tĩnh'),
      u('Nam Đàn'),
      u('Quỳnh Văn'),
      u('Hoan Châu'),
      u('Ví, Giặm'),
    ],
    excludePatterns: [],
    targetExpandedNodes: 26,
  },
  {
    slug: 'lich-su-ha-tinh',
    regionSlug: 'bac-trung-bo',
    name: 'Hà Tĩnh',
    eyebrow: 'Hồng Lĩnh – La Giang & Ngã ba Đồng Lộc',
    description: 'Truyền thống khoa bảng Nghi Xuân, khởi nghĩa Hương Khê và Ngã ba Đồng Lộc anh hùng.',
    displayOrder: 227,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Hà Tĩnh'],
    includePatterns: [u('Hà Tĩnh'), u('Hương Khê'), u('Nghi Xuân'), u('Đồng Lộc'), u('Hồng Lĩnh')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-quang-tri',
    regionSlug: 'bac-trung-bo',
    name: 'Quảng Trị',
    eyebrow: 'Lũy Thầy – Hiền Lương · Quảng Trị & Quảng Bình',
    description: 'Vùng đất lịch sử Quảng Trị – Quảng Bình với sông Gianh, Lũy Thầy, Thành cổ Quảng Trị và vĩ tuyến 17.',
    displayOrder: 228,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Quảng Trị', 'Quảng Bình'],
    includePatterns: [u('Quảng Trị'), u('Quảng Bình'), u('sông Gianh'), u('Hiền Lương'), u('Vĩnh Linh'), u('Lũy Thầy')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-hue',
    regionSlug: 'bac-trung-bo',
    name: 'Huế',
    eyebrow: 'Thuận Hóa – Phú Xuân – Cố đô Huế',
    description:
      'Kinh đô của chúa Nguyễn, triều Tây Sơn và vương triều Nguyễn với Quần thể Di tích Cố đô Huế, Nhã nhạc cung đình và truyền thống giáo dục – văn hóa sông Hương.',
    displayOrder: 229,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Thừa Thiên Huế'],
    includePatterns: [
      u('Huế'),
      u('Phú Xuân'),
      u('Thuận Hóa'),
      u('Thừa Thiên'),
      u('sông Hương'),
      u('Đại Nội'),
      u('Kinh thành Huế'),
    ],
    excludePatterns: [],
    targetExpandedNodes: 30,
  },

  // =========================================================================
  // #204 — Duyên hải Nam Trung Bộ & Tây Nguyên (6 tỉnh: 3 PUBLISHED, 3 DRAFT)
  // =========================================================================
  {
    slug: 'lich-su-da-nang',
    regionSlug: 'duyen-hai-nam-trung-bo-tay-nguyen',
    name: 'Đà Nẵng',
    eyebrow: 'Đà Nẵng – Hội An – Mỹ Sơn (Đà Nẵng & Quảng Nam)',
    description:
      'Không gian di sản giao thương từ Thánh địa Mỹ Sơn, Trà Kiệu, thương cảng quốc tế Hội An đến mặt trận Đà Nẵng 1858 và đô thị trung tâm miền Trung.',
    displayOrder: 230,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Đà Nẵng', 'Quảng Nam'],
    includePatterns: [
      u('Đà Nẵng'),
      u('Quảng Nam'),
      u('Hội An'),
      u('Mỹ Sơn'),
      u('Trà Kiệu'),
      u('Indrapura'),
      u('Chu Lai'),
      u('Cẩm Lệ'),
    ],
    excludePatterns: [ui('Lý Sơn'), ui('Khao lề thế lính'), ui('Quảng Ngãi')],
    targetExpandedNodes: 28,
  },
  {
    slug: 'lich-su-quang-ngai',
    regionSlug: 'duyen-hai-nam-trung-bo-tay-nguyen',
    name: 'Quảng Ngãi',
    eyebrow: 'Sa Huỳnh – Lý Sơn – Hoàng Sa · Quảng Ngãi & Kon Tum',
    description: 'Văn hóa Sa Huỳnh, lễ Khao lề thế lính Hoàng Sa tại đảo Lý Sơn, khởi nghĩa Ba Tơ và vùng Bắc Tây Nguyên Kon Tum.',
    displayOrder: 231,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Quảng Ngãi', 'Kon Tum'],
    includePatterns: [u('Quảng Ngãi'), u('Sa Huỳnh'), u('Lý Sơn'), u('Khao lề thế lính'), u('Ba Tơ'), u('Kon Tum')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-gia-lai',
    regionSlug: 'duyen-hai-nam-trung-bo-tay-nguyen',
    name: 'Gia Lai',
    eyebrow: 'Đất võ Tây Sơn – Vijaya · Gia Lai & Bình Định',
    description:
      'Không gian kết nối cao nguyên Gia Lai với vùng đất võ Bình Định: cố đô Vijaya – Đồ Bàn, Tây Sơn Thượng đạo – Hạ đạo, phong trào Tây Sơn và kháng thuế 1908.',
    displayOrder: 232,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Gia Lai', 'Bình Định'],
    includePatterns: [
      u('Gia Lai'),
      u('Bình Định'),
      u('Quy Nhơn'),
      u('Tây Sơn'),
      u('Đồ Bàn'),
      u('Vijaya'),
      u('Pleiku'),
      u('An Khê'),
      u('Võ Tánh'),
    ],
    excludePatterns: [ui('chiến dịch bình định'), ui('chính sách bình định'), ui('bình định miền Nam'), ui('bình định Bách Việt')],
    targetExpandedNodes: 28,
  },
  {
    slug: 'lich-su-dak-lak',
    regionSlug: 'duyen-hai-nam-trung-bo-tay-nguyen',
    name: 'Đắk Lắk',
    eyebrow: 'Phú Yên – Buôn Ma Thuột & Không gian Tây Nguyên',
    description:
      'Từ công cuộc khai khẩn Phú Yên của Lương Văn Chánh, quan hệ Thủy Xá – Hỏa Xá, căn cứ Vân Hòa đến chiến thắng Buôn Ma Thuột (1975) mở màn đại thắng mùa Xuân.',
    displayOrder: 233,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['Đắk Lắk', 'Phú Yên'],
    includePatterns: [
      u('Đắk Lắk'),
      u('Buôn Ma Thuột'),
      u('Phú Yên'),
      u('Tuy Hòa'),
      u('Thủy Xá'),
      u('Hỏa Xá'),
      u('Vân Hòa'),
      u('Bắc Tây Nguyên'),
      u('Lương Văn Chánh'),
    ],
    excludePatterns: [],
    targetExpandedNodes: 24,
  },
  {
    slug: 'lich-su-khanh-hoa',
    regionSlug: 'duyen-hai-nam-trung-bo-tay-nguyen',
    name: 'Khánh Hòa',
    eyebrow: 'Panduranga – Nha Trang – Trường Sa · Khánh Hòa & Ninh Thuận',
    description: 'Tháp Po Klong Garai, thành Diên Khánh, vịnh Cam Ranh và quần đảo Trường Sa thiêng liêng.',
    displayOrder: 234,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Khánh Hòa', 'Ninh Thuận'],
    includePatterns: [u('Khánh Hòa'), u('Nha Trang'), u('Ninh Thuận'), u('Phan Rang'), u('Panduranga'), u('Trường Sa')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-lam-dong',
    regionSlug: 'duyen-hai-nam-trung-bo-tay-nguyen',
    name: 'Lâm Đồng',
    eyebrow: 'Cao nguyên Langbiang – Phan Thiết · Lâm Đồng – Đắk Nông – Bình Thuận',
    description: 'Di chỉ Cát Tiên, trường Dục Thanh (Phan Thiết), đô thị Đà Lạt và cao nguyên Đắk Nông.',
    displayOrder: 235,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Lâm Đồng', 'Đắk Nông', 'Bình Thuận'],
    includePatterns: [u('Lâm Đồng'), u('Đà Lạt'), u('Đắk Nông'), u('Bình Thuận'), u('Phan Thiết'), u('Dục Thanh')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },

  // =========================================================================
  // #205 — Đông Nam Bộ (3 tỉnh: 1 PUBLISHED, 2 DRAFT)
  // =========================================================================
  {
    slug: 'lich-su-tp-ho-chi-minh',
    regionSlug: 'dong-nam-bo',
    name: 'TP. Hồ Chí Minh',
    eyebrow: 'Sài Gòn – Gia Định – Bến Nghé · TP.HCM – Bình Dương – BR-VT',
    description:
      'Trung tâm kinh tế – giao thương lớn nhất cả nước từ phủ Gia Định (1698), thành Sài Gòn, phong trào công nhân Ba Son, Chiến dịch Hồ Chí Minh (1975) đến siêu đô thị liên vùng.',
    displayOrder: 236,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['TP. Hồ Chí Minh', 'Bình Dương', 'Bà Rịa - Vũng Tàu'],
    includePatterns: [
      u('Sài Gòn'),
      u('Gia Định'),
      u('TP\\. Hồ Chí Minh'),
      u('Thành phố Hồ Chí Minh'),
      u('Chiến dịch Hồ Chí Minh'),
      u('Bến Nghé'),
      u('Chợ Lớn'),
      u('Củ Chi'),
      u('Côn Đảo'),
      u('Bình Dương'),
      u('Thủ Dầu Một'),
      u('Bà Rịa'),
      u('Vũng Tàu'),
      u('Ba Son'),
    ],
    excludePatterns: [
      ui('Chủ tịch Hồ Chí Minh'),
      ui('tư tưởng Hồ Chí Minh'),
      ui('Bác Hồ'),
      ui('Việt Nam Dân chủ Cộng hòa'),
    ],
    targetExpandedNodes: 32,
  },
  {
    slug: 'lich-su-dong-nai',
    regionSlug: 'dong-nam-bo',
    name: 'Đồng Nai',
    eyebrow: 'Trấn Biên – Cù lao Phố · Đồng Nai & Bình Phước',
    description: 'Mốc mở cõi Trấn Biên 1698, Cù lao Phố, chiến khu Đ, Xuân Lộc và vùng đất Bình Phước.',
    displayOrder: 237,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Đồng Nai', 'Bình Phước'],
    includePatterns: [u('Đồng Nai'), u('Biên Hòa'), u('Bình Phước'), u('Phước Long'), u('Lộc Ninh'), u('Xuân Lộc')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-tay-ninh',
    regionSlug: 'dong-nam-bo',
    name: 'Tây Ninh',
    eyebrow: 'Trung ương Cục miền Nam · Tây Ninh & Long An',
    description: 'Căn cứ Trung ương Cục miền Nam, núi Bà Đen và truyền thống trung dũng kiên cường Long An.',
    displayOrder: 238,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Tây Ninh', 'Long An'],
    includePatterns: [u('Tây Ninh'), u('Long An'), u('Trung ương Cục'), u('Đức Hòa')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },

  // =========================================================================
  // #206 — Đồng bằng sông Cửu Long (5 tỉnh: 1 PUBLISHED, 4 DRAFT)
  // =========================================================================
  {
    slug: 'lich-su-can-tho',
    regionSlug: 'dong-bang-song-cuu-long',
    name: 'Cần Thơ',
    eyebrow: 'Tây Đô sông Hậu · Cần Thơ – Sóc Trăng – Hậu Giang',
    description: 'Đô thị trung tâm miền Tây sông nước cùng không gian văn hóa Khmer Sóc Trăng và Hậu Giang.',
    displayOrder: 239,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Cần Thơ', 'Sóc Trăng', 'Hậu Giang'],
    includePatterns: [u('Cần Thơ'), u('Sóc Trăng'), u('Hậu Giang'), u('Ninh Kiều')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-dong-thap',
    regionSlug: 'dong-bang-song-cuu-long',
    name: 'Đồng Tháp',
    eyebrow: 'Rạch Gầm – Xoài Mút · Đồng Tháp & Tiền Giang',
    description: 'Di chỉ Gò Tháp, chiến thắng Rạch Gầm – Xoài Mút (1785), Ấp Bắc (1963) và đô thị Mỹ Tho – Sa Đéc.',
    displayOrder: 240,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Đồng Tháp', 'Tiền Giang'],
    includePatterns: [u('Đồng Tháp'), u('Tiền Giang'), u('Mỹ Tho'), u('Rạch Gầm'), u('Ấp Bắc'), u('Sa Đéc')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-vinh-long',
    regionSlug: 'dong-bang-song-cuu-long',
    name: 'Vĩnh Long',
    eyebrow: 'Xứ Dừa Đồng khởi · Vĩnh Long – Bến Tre – Trà Vinh',
    description: 'Vùng đất cù lao sông Tiền – sông Hậu, phong trào Đồng khởi Bến Tre 1960 và văn hóa Trà Vinh.',
    displayOrder: 241,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Vĩnh Long', 'Bến Tre', 'Trà Vinh'],
    includePatterns: [u('Vĩnh Long'), u('Bến Tre'), u('Đồng khởi'), u('Trà Vinh')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
  {
    slug: 'lich-su-an-giang',
    regionSlug: 'dong-bang-song-cuu-long',
    name: 'An Giang',
    eyebrow: 'Óc Eo – Hà Tiên – Vĩnh Tế · An Giang & Kiên Giang',
    description:
      'Miền đất giao thoa văn minh từ cảng thị Óc Eo – Phù Nam, công cuộc khai phá Hà Tiên của Mạc Cửu, Tao đàn Chiêu Anh Các đến kỳ công đào kênh Thoại Hà – Vĩnh Tế.',
    displayOrder: 242,
    status: ContentStatus.PUBLISHED,
    mergedFrom: ['An Giang', 'Kiên Giang'],
    includePatterns: [
      u('An Giang'),
      u('Châu Đốc'),
      u('Vĩnh Tế'),
      u('Thoại Hà'),
      u('Kiên Giang'),
      u('Hà Tiên'),
      u('Phú Quốc'),
      u('Óc Eo'),
      u('Rạch Giá'),
      u('Chiêu Anh Các'),
      u('Mạc Cửu'),
      u('Mạc Thiên Tứ'),
      u('Thất Sơn'),
    ],
    excludePatterns: [],
    targetExpandedNodes: 22,
  },
  {
    slug: 'lich-su-ca-mau',
    regionSlug: 'dong-bang-song-cuu-long',
    name: 'Cà Mau',
    eyebrow: 'Đất Mũi cực Nam · Cà Mau & Bạc Liêu',
    description: 'Công cuộc khẩn hoang rừng U Minh, đất Mũi Cà Mau và di sản Đờn ca tài tử Bạc Liêu.',
    displayOrder: 243,
    status: ContentStatus.DRAFT,
    mergedFrom: ['Cà Mau', 'Bạc Liêu'],
    includePatterns: [u('Cà Mau'), u('Bạc Liêu'), u('U Minh'), u('Năm Căn')],
    excludePatterns: [],
    targetExpandedNodes: 0,
  },
];

export const PUBLISHED_PROVINCE_SPECS = LOCAL_PROVINCE_SPECS.filter(
  (spec) => spec.status === ContentStatus.PUBLISHED,
);
