/**
 * Seed idempotent bản đồ lịch sử cho Timeline "Cách mạng Tháng Tám 1945" (`cach-mang-thang-tam`):
 * - 22 ghim (`historical_map_pins`) tách riêng từng địa điểm gắn trực tiếp `timelineId`, `topicId`, `timelineNodeId`, `articleId`
 * - 3 vùng lãnh thổ GeoJSON thật trích từ `frontend/public/geo/vietnam-provinces.geojson`
 *   1. Khu Giải phóng Việt Bắc (6 tỉnh)
 *   2. Vùng Tổng khởi nghĩa đợt đầu (18–22/8/1945)
 *   3. Nước Việt Nam Dân chủ Cộng hòa (2/9/1945 — 63 tỉnh)
 *
 * Chạy tại backend/:
 *   npx ts-node prisma/seeds/seed-august-revolution-1945-map.ts
 */

import 'dotenv/config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { HistoricalMapPinKind, Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const TIMELINE_SLUG = 'cach-mang-thang-tam';
const YEAR_1945 = 1945;
const SOURCE_VIEN_SU_HOC_T9 =
  'Lịch sử Việt Nam, tập 9 (1930–1945), Viện Sử học; Tổng khởi nghĩa Tháng Tám 1945.';
const SOURCE_TONG_KHOI_NGHIA_1945 =
  'Tổng khởi nghĩa Tháng Tám 1945 — NXB Chính trị Quốc gia; Lịch sử Việt Nam, tập 9 — Viện Sử học.';
const SOURCE_HANOI_1945 =
  'Tổng khởi nghĩa Tháng Tám 1945 — Ban Nghiên cứu Lịch sử Đảng Trung ương; Lịch sử Việt Nam, tập 9 — Viện Sử học.';
const NODE_BAC_NINH_GROUP = 'Bắc Ninh, Thái Nguyên';
const ARTICLE_BAC_NINH_GROUP =
  'khoi-nghia-gianh-chinh-quyen-bac-ninh-thai-nguyen-ninh-binh-son-tay';
const DEPRECATED_SLUGS = [
  'cmtt-1945-bac-giang-hai-duong',
  'cmtt-1945-ha-tinh-quang-nam',
  'cmtt-1945-ha-noi',
] as const;

interface PinMetadataBlueprint {
  readonly sourceText: string;
  readonly precision: 'EXACT' | 'APPROXIMATE';
  readonly historicalName: string;
  readonly modernName: string;
}

interface PinBlueprint {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly pinKind: HistoricalMapPinKind;
  readonly dateText: string;
  readonly nodeMatch: string;
  readonly articleSlug: string;
  readonly metadata: PinMetadataBlueprint;
}

interface TerritoryBlueprint {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly strokeColor: string;
  readonly fillColor: string;
  readonly fillOpacity: number;
  readonly dashed: boolean;
  readonly labelLat: number;
  readonly labelLng: number;
  readonly nodeMatch: string;
  readonly provinceNames: readonly string[] | 'ALL';
}

interface RouteBlueprint {
  readonly id: string;
  readonly fromPinSlug: string;
  readonly toPinSlug: string;
  readonly style: 'ADVANCE' | 'TRADE' | 'MIGRATION' | 'SEQUENCE';
  readonly label: string;
  readonly curved: boolean;
  readonly nodeMatch: string | null;
}

interface GeoJsonFeature {
  readonly type: 'Feature';
  readonly properties?: Record<string, unknown>;
  readonly geometry: Record<string, unknown>;
}

interface GeoJsonCollection {
  readonly type: 'FeatureCollection';
  readonly features: readonly GeoJsonFeature[];
}

const PIN_BLUEPRINTS: readonly PinBlueprint[] = [
  {
    slug: 'cmtt-1945-cao-bac-lang',
    title: 'Căn cứ Cao – Bắc – Lạng',
    summary:
      'Hội nghị liên tỉnh ủy Cao – Bắc – Lạng (10/3/1945) kịp thời chỉ đạo phong trào kháng Nhật, mở rộng căn cứ địa vùng biên phía Bắc.',
    latitude: 22.6657,
    longitude: 106.2579,
    pinKind: HistoricalMapPinKind.LANDMARK,
    dateText: '10/3/1945',
    nodeMatch: 'Cao - Bắc - Lạng',
    articleSlug: 'hoi-nghi-lien-tinh-uy-cao-bac-lang-1945',
    metadata: {
      sourceText:
        'Lịch sử Việt Nam, tập 9 (1930–1945), Viện Sử học — NXB Khoa học Xã hội.',
      precision: 'APPROXIMATE',
      historicalName: 'Liên tỉnh Cao Bằng – Bắc Kạn – Lạng Sơn (1945)',
      modernName:
        'Tỉnh Cao Bằng, tỉnh Thái Nguyên (gồm Bắc Kạn cũ) và tỉnh Lạng Sơn',
    },
  },
  {
    slug: 'cmtt-1945-ba-to',
    title: 'Chiến khu Ba Tơ, Quảng Ngãi',
    summary:
      'Khởi nghĩa Ba Tơ bùng nổ ngày 11/3/1945 giành chính quyền địa phương; ngày 14/3/1945 thành lập Đội du kích Ba Tơ — tiền thân lực lượng vũ trang cách mạng Nam Trung Bộ.',
    latitude: 14.7644,
    longitude: 108.7322,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '11 – 14/3/1945',
    nodeMatch: 'Khởi nghĩa Ba Tơ',
    articleSlug: 'khoi-nghia-ba-to-1945',
    metadata: {
      sourceText: SOURCE_VIEN_SU_HOC_T9,
      precision: 'APPROXIMATE',
      historicalName: 'Châu Ba Tơ, tỉnh Quảng Ngãi (1945)',
      modernName: 'Khu vực Ba Tơ, tỉnh Quảng Ngãi',
    },
  },
  {
    slug: 'cmtt-1945-dinh-bang',
    title: 'Đình Bảng, Bắc Ninh',
    summary:
      'Tại làng Đình Bảng ngày 12/3/1945, Ban Thường vụ Trung ương Đảng ban hành Chỉ thị "Nhật – Pháp bắn nhau và hành động của chúng ta", phát động cao trào kháng Nhật cứu nước.',
    latitude: 21.1167,
    longitude: 105.9597,
    pinKind: HistoricalMapPinKind.LANDMARK,
    dateText: '12/3/1945',
    nodeMatch: 'Nhật - Pháp bắn nhau',
    articleSlug: 'chi-thi-nhat-phap-ban-nhau-va-hanh-dong-cua-chung-ta',
    metadata: {
      sourceText:
        'Văn kiện Đảng toàn tập, tập 7 (1940–1945), NXB Chính trị Quốc gia.',
      precision: 'EXACT',
      historicalName: 'Làng Đình Bảng, phủ Từ Sơn, tỉnh Bắc Ninh (1945)',
      modernName: 'Khu vực Đình Bảng, tỉnh Bắc Ninh',
    },
  },
  {
    slug: 'cmtt-1945-hiep-hoa',
    title: 'Hiệp Hòa, Bắc Giang',
    summary:
      'Hội nghị quân sự cách mạng Bắc Kỳ (15 – 20/4/1945) thống nhất lực lượng vũ trang thành Việt Nam Giải phóng quân và đặt nền móng lập Ủy ban quân sự cách mạng.',
    latitude: 21.3568,
    longitude: 105.9634,
    pinKind: HistoricalMapPinKind.LANDMARK,
    dateText: '15 – 20/4/1945',
    nodeMatch: 'Hội nghị quân sự Bắc Kỳ',
    articleSlug: 'hoi-nghi-quan-su-bac-ky-1945',
    metadata: {
      sourceText:
        'Văn kiện Đảng toàn tập, tập 7 (1940–1945) — Nghị quyết Hội nghị quân sự cách mạng Bắc Kỳ.',
      precision: 'APPROXIMATE',
      historicalName: 'Huyện Hiệp Hòa, tỉnh Bắc Giang (1945)',
      modernName: 'Khu vực Hiệp Hòa, tỉnh Bắc Ninh',
    },
  },
  {
    slug: 'cmtt-1945-tan-trao',
    title: 'Tân Trào, Tuyên Quang',
    summary:
      'Thủ đô Khu Giải phóng — nơi Hội nghị toàn quốc của Đảng và Quốc dân Đại hội Tân Trào (13 – 16/8/1945) phát lệnh Tổng khởi nghĩa giành chính quyền toàn quốc.',
    latitude: 21.7375,
    longitude: 105.4519,
    pinKind: HistoricalMapPinKind.CAPITAL,
    dateText: '13 – 15/8/1945',
    nodeMatch: 'Thời cơ ngàn năm có một',
    articleSlug: 'thoi-co-cach-mang-thang-tam',
    metadata: {
      sourceText:
        'Văn kiện Đảng toàn tập, tập 7 (1940–1945) — Nghị quyết Hội nghị toàn quốc của Đảng & Quốc dân Đại hội Tân Trào.',
      precision: 'EXACT',
      historicalName: 'Xã Tân Trào, châu Tự Do, tỉnh Tuyên Quang (1945)',
      modernName: 'Khu vực Tân Trào, tỉnh Tuyên Quang',
    },
  },
  {
    slug: 'cmtt-1945-bac-giang',
    title: 'Thị xã Bắc Giang',
    summary:
      'Ngày 18/8/1945, nhân dân Bắc Giang đồng loạt khởi nghĩa giành chính quyền, trở thành một trong bốn tỉnh đầu tiên trên cả nước thắng lợi.',
    latitude: 21.2731,
    longitude: 106.1946,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '18/8/1945',
    nodeMatch: 'Bắc Giang và Hải Dương',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-bac-giang-hai-duong',
    metadata: {
      sourceText: SOURCE_TONG_KHOI_NGHIA_1945,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Phủ Lạng Thương, tỉnh Bắc Giang (1945)',
      modernName: 'Khu vực TP Bắc Giang cũ, tỉnh Bắc Ninh',
    },
  },
  {
    slug: 'cmtt-1945-hai-duong',
    title: 'Thị xã Hải Dương',
    summary:
      'Cùng ngày 18/8/1945, lực lượng cách mạng và quần chúng tỉnh Hải Dương chiếm lĩnh các công sở, thành lập chính quyền nhân dân.',
    latitude: 20.9373,
    longitude: 106.3146,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '18/8/1945',
    nodeMatch: 'Bắc Giang và Hải Dương',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-bac-giang-hai-duong',
    metadata: {
      sourceText: SOURCE_TONG_KHOI_NGHIA_1945,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Hải Dương, tỉnh Hải Dương (1945)',
      modernName: 'Khu vực TP Hải Dương cũ, TP. Hải Phòng',
    },
  },
  {
    slug: 'cmtt-1945-ha-tinh',
    title: 'Thị xã Hà Tĩnh',
    summary:
      'Ngày 18/8/1945, nhân dân Hà Tĩnh vùng lên giành chính quyền nhanh gọn, cổ vũ mạnh mẽ phong trào tại Bắc Trung Bộ.',
    latitude: 18.3428,
    longitude: 105.9057,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '18/8/1945',
    nodeMatch: 'Hà Tĩnh và Quảng Nam',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-ha-tinh-quang-nam',
    metadata: {
      sourceText: SOURCE_VIEN_SU_HOC_T9,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Hà Tĩnh, tỉnh Hà Tĩnh (1945)',
      modernName: 'Khu vực TP Hà Tĩnh cũ, tỉnh Hà Tĩnh',
    },
  },
  {
    slug: 'cmtt-1945-quang-nam',
    title: 'Hội An – Quảng Nam',
    summary:
      'Ngày 18/8/1945, Quảng Nam là tỉnh đầu tiên ở Nam Trung Bộ giành chính quyền thắng lợi, làm chủ tỉnh lỵ Hội An.',
    latitude: 15.8801,
    longitude: 108.338,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '18/8/1945',
    nodeMatch: 'Hà Tĩnh và Quảng Nam',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-ha-tinh-quang-nam',
    metadata: {
      sourceText: SOURCE_VIEN_SU_HOC_T9,
      precision: 'APPROXIMATE',
      historicalName: 'Tỉnh lỵ Hội An, tỉnh Quảng Nam (1945)',
      modernName: 'Khu vực Hội An, TP. Đà Nẵng',
    },
  },
  {
    slug: 'cmtt-1945-ha-noi-nha-hat-lon',
    title: 'Quảng trường Nhà hát Lớn, Hà Nội',
    summary:
      'Sáng 19/8/1945, hàng chục vạn nhân dân tụ tập mít tinh tại Quảng trường Nhà hát Lớn, nhanh chóng chuyển thành cuộc biểu tình vũ trang giành chính quyền.',
    latitude: 21.0245,
    longitude: 105.8576,
    pinKind: HistoricalMapPinKind.CAPITAL,
    dateText: '19/8/1945 (Sáng)',
    nodeMatch: 'giành chính quyền tại Hà Nội',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-ha-noi-1945',
    metadata: {
      sourceText: SOURCE_HANOI_1945,
      precision: 'EXACT',
      historicalName: 'Quảng trường Nhà hát Lớn, thành phố Hà Nội (1945)',
      modernName: 'Quảng trường Cách mạng Tháng Tám, TP. Hà Nội',
    },
  },
  {
    slug: 'cmtt-1945-ha-noi-bac-bo-phu',
    title: 'Phủ Khâm sai – Bắc Bộ phủ',
    summary:
      'Đoàn biểu tình tràn vào chiếm Phủ Khâm sai (Bắc Bộ phủ) — cơ quan đầu não của chính quyền bù nhìn Bắc Kỳ, buộc địch đầu hàng.',
    latitude: 21.0258,
    longitude: 105.8559,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '19/8/1945 (Trưa)',
    nodeMatch: 'giành chính quyền tại Hà Nội',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-ha-noi-1945',
    metadata: {
      sourceText: SOURCE_HANOI_1945,
      precision: 'EXACT',
      historicalName: 'Phủ Khâm sai Bắc Kỳ (Bắc Bộ phủ), Hà Nội (1945)',
      modernName: 'Nhà khách Chính phủ, số 12 Ngô Quyền, TP. Hà Nội',
    },
  },
  {
    slug: 'cmtt-1945-ha-noi-trai-bao-an',
    title: 'Trại Bảo an binh, Hà Nội',
    summary:
      'Quần chúng bao vây Trại Bảo an binh, thuyết phục binh lính hạ vũ khí giao nộp kho súng — đánh dấu cuộc khởi nghĩa tại Hà Nội toàn thắng.',
    latitude: 21.0226,
    longitude: 105.8529,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '19/8/1945 (Chiều)',
    nodeMatch: 'giành chính quyền tại Hà Nội',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-ha-noi-1945',
    metadata: {
      sourceText: SOURCE_HANOI_1945,
      precision: 'EXACT',
      historicalName: 'Trại Bảo an binh, phố Hàng Bài, Hà Nội (1945)',
      modernName: 'Khu vực số 40–40A Hàng Bài, TP. Hà Nội',
    },
  },
  {
    slug: 'cmtt-1945-vuon-ong-thuong',
    title: 'Vườn Ông Thượng, Sài Gòn',
    summary:
      'Ngày 19/8/1945, hàng chục nghìn đoàn viên Thanh niên Tiền phong tổ chức lễ tuyên thệ tại vườn Ông Thượng, tạo thế áp đảo chuẩn bị tổng khởi nghĩa tại Sài Gòn.',
    latitude: 10.7745,
    longitude: 106.6924,
    pinKind: HistoricalMapPinKind.LANDMARK,
    dateText: '19/8/1945',
    nodeMatch: 'vườn Ông Thượng',
    articleSlug: 'buoi-tuyen-the-thanh-nien-tien-phong-vuon-ong-thuong',
    metadata: {
      sourceText:
        'Lịch sử Việt Nam, tập 9 (1930–1945), Viện Sử học; Cách mạng Tháng Tám ở Sài Gòn – Chợ Lớn.',
      precision: 'EXACT',
      historicalName: 'Vườn Ông Thượng, thành phố Sài Gòn (1945)',
      modernName: 'Công viên Tao Đàn, TP. Hồ Chí Minh',
    },
  },
  {
    slug: 'cmtt-1945-bac-ninh',
    title: 'Thị xã Bắc Ninh',
    summary:
      'Ngày 20/8/1945, nhân dân Bắc Ninh nổi dậy giành chính quyền ở tỉnh lỵ, hòa cùng khí thế tổng khởi nghĩa trên toàn đồng bằng Bắc Bộ.',
    latitude: 21.1861,
    longitude: 106.0763,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '20/8/1945',
    nodeMatch: NODE_BAC_NINH_GROUP,
    articleSlug: ARTICLE_BAC_NINH_GROUP,
    metadata: {
      sourceText: SOURCE_TONG_KHOI_NGHIA_1945,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Bắc Ninh, tỉnh Bắc Ninh (1945)',
      modernName: 'Khu vực TP Bắc Ninh cũ, tỉnh Bắc Ninh',
    },
  },
  {
    slug: 'cmtt-1945-thai-nguyen',
    title: 'Thị xã Thái Nguyên',
    summary:
      'Ngày 20/8/1945, Việt Nam Giải phóng quân từ Tân Trào tiến về giải phóng Thái Nguyên — mở thông cánh cửa nối liền căn cứ Việt Bắc với Hà Nội.',
    latitude: 21.5942,
    longitude: 105.8482,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '20/8/1945',
    nodeMatch: NODE_BAC_NINH_GROUP,
    articleSlug: ARTICLE_BAC_NINH_GROUP,
    metadata: {
      sourceText: SOURCE_VIEN_SU_HOC_T9,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Thái Nguyên, tỉnh Thái Nguyên (1945)',
      modernName: 'Khu vực TP Thái Nguyên cũ, tỉnh Thái Nguyên',
    },
  },
  {
    slug: 'cmtt-1945-ninh-binh',
    title: 'Thị xã Ninh Bình',
    summary:
      'Ngày 20/8/1945, nhân dân Ninh Bình giành chính quyền thắng lợi tại thị xã, kiểm soát cửa ngõ nối Bắc Bộ với Bắc Trung Bộ.',
    latitude: 20.2506,
    longitude: 105.9745,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '20/8/1945',
    nodeMatch: NODE_BAC_NINH_GROUP,
    articleSlug: ARTICLE_BAC_NINH_GROUP,
    metadata: {
      sourceText: SOURCE_TONG_KHOI_NGHIA_1945,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Ninh Bình, tỉnh Ninh Bình (1945)',
      modernName: 'Khu vực TP Ninh Bình cũ, tỉnh Ninh Bình',
    },
  },
  {
    slug: 'cmtt-1945-son-tay',
    title: 'Thị xã Sơn Tây',
    summary:
      'Ngày 20/8/1945, lực lượng cách mạng Sơn Tây chiếm giữ dinh tỉnh trưởng và các công sở, xác lập chính quyền nhân dân.',
    latitude: 21.1394,
    longitude: 105.505,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '20/8/1945',
    nodeMatch: NODE_BAC_NINH_GROUP,
    articleSlug: ARTICLE_BAC_NINH_GROUP,
    metadata: {
      sourceText: SOURCE_TONG_KHOI_NGHIA_1945,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Sơn Tây, tỉnh Sơn Tây (1945)',
      modernName: 'Khu vực Sơn Tây, TP. Hà Nội',
    },
  },
  {
    slug: 'cmtt-1945-cao-bang-22-8',
    title: 'Thị xã Cao Bằng',
    summary:
      'Ngày 22/8/1945, quân và dân Cao Bằng giành lại chính quyền tại tỉnh lỵ, củng cố phên giậu biên giới Đông Bắc.',
    latitude: 22.6657,
    longitude: 106.2579,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '22/8/1945',
    nodeMatch: 'Cao Bằng, Hưng Yên',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-cao-bang-hung-yen-kien-an',
    metadata: {
      sourceText: SOURCE_VIEN_SU_HOC_T9,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Cao Bằng, tỉnh Cao Bằng (1945)',
      modernName: 'Khu vực TP Cao Bằng cũ, tỉnh Cao Bằng',
    },
  },
  {
    slug: 'cmtt-1945-hung-yen-22-8',
    title: 'Thị xã Hưng Yên',
    summary:
      'Ngày 22/8/1945, nhân dân Hưng Yên đồng loạt khởi nghĩa giành chính quyền ở tỉnh lỵ, khép chặt vòng vây đồng bằng Bắc Bộ.',
    latitude: 20.6464,
    longitude: 106.0511,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '22/8/1945',
    nodeMatch: 'Cao Bằng, Hưng Yên',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-cao-bang-hung-yen-kien-an',
    metadata: {
      sourceText: SOURCE_TONG_KHOI_NGHIA_1945,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Hưng Yên, tỉnh Hưng Yên (1945)',
      modernName: 'Khu vực TP Hưng Yên cũ, tỉnh Hưng Yên',
    },
  },
  {
    slug: 'cmtt-1945-kien-an-22-8',
    title: 'Kiến An, Hải Phòng',
    summary:
      'Ngày 22/8/1945, nhân dân Kiến An đứng lên làm chủ công sở, tạo bàn đạp tiến tới giải phóng toàn khu vực cảng Hải Phòng.',
    latitude: 20.8055,
    longitude: 106.6258,
    pinKind: HistoricalMapPinKind.BATTLE,
    dateText: '22/8/1945',
    nodeMatch: 'Cao Bằng, Hưng Yên',
    articleSlug: 'khoi-nghia-gianh-chinh-quyen-cao-bang-hung-yen-kien-an',
    metadata: {
      sourceText: SOURCE_TONG_KHOI_NGHIA_1945,
      precision: 'APPROXIMATE',
      historicalName: 'Thị xã Kiến An, tỉnh Kiến An (1945)',
      modernName: 'Khu vực Kiến An, TP. Hải Phòng',
    },
  },
  {
    slug: 'cmtt-1945-hue-ngo-mon',
    title: 'Ngọ Môn, Huế',
    summary:
      'Chiều 30/8/1945, trước hàng vạn nhân dân tại Ngọ Môn, vua Bảo Đại đọc Chiếu thoái vị, chấm dứt chế độ quân chủ kéo dài hàng nghìn năm tại Việt Nam.',
    latitude: 16.4674,
    longitude: 107.5779,
    pinKind: HistoricalMapPinKind.HERITAGE,
    dateText: '30/8/1945',
    nodeMatch: 'Chiếu thoái vị',
    articleSlug: 'bao-dai-doc-chieu-thoai-vi',
    metadata: {
      sourceText:
        'Lịch sử Việt Nam, tập 9 (1930–1945), Viện Sử học; Văn kiện Đảng toàn tập, tập 7.',
      precision: 'EXACT',
      historicalName: 'Ngọ Môn, Hoàng thành Huế, Kinh đô Huế (1945)',
      modernName: 'Ngọ Môn, Đại Nội Huế, TP. Huế',
    },
  },
  {
    slug: 'cmtt-1945-ba-dinh',
    title: 'Quảng trường Ba Đình, Hà Nội',
    summary:
      'Ngày 2/9/1945, Chủ tịch Hồ Chí Minh đọc bản Tuyên ngôn Độc lập, khai sinh nước Việt Nam Dân chủ Cộng hòa — mở ra kỷ nguyên độc lập, tự do.',
    latitude: 21.0369,
    longitude: 105.8347,
    pinKind: HistoricalMapPinKind.CAPITAL,
    dateText: '2/9/1945',
    nodeMatch: 'Tuyên ngôn Độc lập',
    articleSlug: 'tuyen-ngon-doc-lap-2-9-1945',
    metadata: {
      sourceText:
        'Hồ Chí Minh toàn tập, tập 4 — Tuyên ngôn Độc lập (2/9/1945); Văn kiện Đảng toàn tập, tập 7.',
      precision: 'EXACT',
      historicalName: 'Quảng trường Ba Đình (Vườn hoa Puginier), Hà Nội (1945)',
      modernName: 'Quảng trường Ba Đình, TP. Hà Nội',
    },
  },
];

const TERRITORY_BLUEPRINTS: readonly TerritoryBlueprint[] = [
  {
    id: 'cmtt-viet-bac-1945',
    name: 'Khu Giải phóng Việt Bắc (6 tỉnh)',
    subtitle:
      'Cao Bằng · Bắc Kạn · Lạng Sơn · Thái Nguyên · Tuyên Quang · Hà Giang',
    strokeColor: '#8B1E24',
    fillColor: '#E89B73',
    fillOpacity: 0.42,
    dashed: false,
    labelLat: 22.15,
    labelLng: 105.85,
    nodeMatch: 'Thời cơ ngàn năm có một',
    provinceNames: [
      'Cao Bằng',
      'Bắc Kạn',
      'Lạng Sơn',
      'Thái Nguyên',
      'Tuyên Quang',
      'Hà Giang',
    ],
  },
  {
    id: 'cmtt-khoi-nghia-dot-dau-1945',
    name: 'Vùng Tổng khởi nghĩa đợt đầu (18–22/8/1945)',
    subtitle: 'Các địa phương tiên phong giành chính quyền thắng lợi',
    strokeColor: '#92400E',
    fillColor: '#F59E0B',
    fillOpacity: 0.35,
    dashed: false,
    labelLat: 20.95,
    labelLng: 106.25,
    nodeMatch: 'giành chính quyền tại Hà Nội',
    provinceNames: [
      'Bắc Giang',
      'Hải Dương',
      'Hà Tĩnh',
      'Quảng Nam',
      'Hà Nội',
      'Bắc Ninh',
      'Thái Nguyên',
      'Ninh Bình',
      'Hưng Yên',
      'Hải Phòng',
      'Cao Bằng',
    ],
  },
  {
    id: 'cmtt-toan-quoc-2-9-1945',
    name: 'Nước Việt Nam Dân chủ Cộng hòa (2/9/1945)',
    subtitle: 'Chính quyền cách mạng làm chủ từ Bắc chí Nam',
    strokeColor: '#7A1F24',
    fillColor: '#DC2626',
    fillOpacity: 0.22,
    dashed: false,
    labelLat: 16.2,
    labelLng: 107.6,
    nodeMatch: 'Tuyên ngôn Độc lập',
    provinceNames: 'ALL',
  },
];

const ROUTE_BLUEPRINTS: readonly RouteBlueprint[] = [
  {
    id: 'cmtt-route-dinh-bang-tan-trao',
    fromPinSlug: 'cmtt-1945-dinh-bang',
    toPinSlug: 'cmtt-1945-tan-trao',
    style: 'SEQUENCE',
    curved: true,
    label: 'Trung ương chuyển lên căn cứ Việt Bắc phát lệnh Tổng khởi nghĩa',
    nodeMatch: null,
  },
  {
    id: 'cmtt-route-tan-trao-thai-nguyen',
    fromPinSlug: 'cmtt-1945-tan-trao',
    toPinSlug: 'cmtt-1945-thai-nguyen',
    style: 'ADVANCE',
    curved: true,
    label: 'Việt Nam Giải phóng quân tiến về giải phóng Thái Nguyên',
    nodeMatch: NODE_BAC_NINH_GROUP,
  },
  {
    id: 'cmtt-route-hn-1',
    fromPinSlug: 'cmtt-1945-ha-noi-nha-hat-lon',
    toPinSlug: 'cmtt-1945-ha-noi-bac-bo-phu',
    style: 'ADVANCE',
    curved: false,
    label: '10h30 chuyển mít tinh thành biểu tình vũ trang đánh chiếm Bắc Bộ phủ',
    nodeMatch: 'giành chính quyền tại Hà Nội',
  },
  {
    id: 'cmtt-route-hn-2',
    fromPinSlug: 'cmtt-1945-ha-noi-bac-bo-phu',
    toPinSlug: 'cmtt-1945-ha-noi-trai-bao-an',
    style: 'ADVANCE',
    curved: false,
    label: 'Bao vây Trại Bảo an binh, buộc địch hạ vũ khí',
    nodeMatch: 'giành chính quyền tại Hà Nội',
  },
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replaceAll('Đ', 'D')
    .trim()
    .toLowerCase();
}

function loadProvinceCollection(): GeoJsonCollection {
  const geoPath = path.resolve(
    __dirname,
    '../../../frontend/public/geo/vietnam-provinces.geojson',
  );
  const raw = fs.readFileSync(geoPath, 'utf8');
  return JSON.parse(raw) as GeoJsonCollection;
}

function buildTerritoryGeoJson(
  collection: GeoJsonCollection,
  provinceNames: readonly string[] | 'ALL',
): { geoJson: Record<string, unknown>; matchedCount: number } {
  if (provinceNames === 'ALL') {
    return {
      geoJson: {
        type: 'FeatureCollection',
        features: collection.features,
      },
      matchedCount: collection.features.length,
    };
  }
  const wanted = new Set(provinceNames.map(normalizeText));
  const matched = collection.features.filter((feature) => {
    const rawName = String(feature.properties?.name ?? '');
    return wanted.has(normalizeText(rawName));
  });
  if (matched.length !== provinceNames.length) {
    throw new Error(
      `Chỉ khớp ${matched.length}/${provinceNames.length} tỉnh cho danh sách: ${provinceNames.join(', ')}`,
    );
  }
  return {
    geoJson: {
      type: 'FeatureCollection',
      features: matched,
    },
    matchedCount: matched.length,
  };
}

function findNodeId(
  nodes: readonly { id: string; title: string }[],
  keyword: string,
): string | null {
  const normalizedKeyword = normalizeText(keyword);
  const found = nodes.find((node) =>
    normalizeText(node.title).includes(normalizedKeyword),
  );
  return found?.id ?? null;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Thiếu DATABASE_URL trong môi trường.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const timeline = await prisma.timeline.findUnique({
      where: { slug: TIMELINE_SLUG },
      select: {
        id: true,
        slug: true,
        title: true,
        topicId: true,
        nodes: { select: { id: true, title: true } },
      },
    });
    if (!timeline) {
      throw new Error(`Không tìm thấy Timeline slug="${TIMELINE_SLUG}".`);
    }

    const removed = await prisma.historicalMapPin.deleteMany({
      where: {
        timelineId: timeline.id,
        slug: { in: [...DEPRECATED_SLUGS] },
      },
    });
    if (removed.count > 0) {
      console.log(`[Cleanup] Removed ${removed.count} deprecated merged pins.`);
    }

    const articleSlugs = [...new Set(PIN_BLUEPRINTS.map((p) => p.articleSlug))];
    const articles = await prisma.article.findMany({
      where: { slug: { in: articleSlugs } },
      select: { id: true, slug: true },
    });
    const articleIdBySlug = new Map(articles.map((a) => [a.slug, a.id]));

    let linkedNodes = 0;
    let linkedArticles = 0;
    const pinIdBySlug = new Map<string, string>();

    for (let i = 0; i < PIN_BLUEPRINTS.length; i += 1) {
      const bp = PIN_BLUEPRINTS[i];
      const timelineNodeId = findNodeId(timeline.nodes, bp.nodeMatch);
      const articleId = articleIdBySlug.get(bp.articleSlug) ?? null;
      if (timelineNodeId) linkedNodes += 1;
      if (articleId) linkedArticles += 1;

      const metadataPayload = JSON.parse(
        JSON.stringify({
          ...bp.metadata,
          timeLabel: bp.dateText,
        }),
      ) as Prisma.InputJsonValue;

      const upsertedPin = await prisma.historicalMapPin.upsert({
        where: { slug: bp.slug },
        create: {
          slug: bp.slug,
          title: bp.title,
          summary: bp.summary,
          latitude: bp.latitude,
          longitude: bp.longitude,
          pinKind: bp.pinKind,
          topicId: timeline.topicId,
          timelineId: timeline.id,
          timelineNodeId,
          articleId,
          isPublished: true,
          displayOrder: i + 1,
          metadata: metadataPayload,
        },
        update: {
          title: bp.title,
          summary: bp.summary,
          latitude: bp.latitude,
          longitude: bp.longitude,
          pinKind: bp.pinKind,
          topicId: timeline.topicId,
          timelineId: timeline.id,
          timelineNodeId,
          articleId,
          isPublished: true,
          displayOrder: i + 1,
          metadata: metadataPayload,
        },
        select: { id: true, slug: true },
      });
      pinIdBySlug.set(upsertedPin.slug, upsertedPin.id);
    }

    const provinceCollection = loadProvinceCollection();
    const territoriesPayload = TERRITORY_BLUEPRINTS.map((tb) => {
      const { geoJson, matchedCount } = buildTerritoryGeoJson(
        provinceCollection,
        tb.provinceNames,
      );
      const timelineNodeId = findNodeId(timeline.nodes, tb.nodeMatch);
      console.log(
        `[Territory] ${tb.name}: ${matchedCount} provinces, nodeId=${timelineNodeId ?? 'null'}`,
      );
      return {
        id: tb.id,
        name: tb.name,
        subtitle: tb.subtitle,
        strokeColor: tb.strokeColor,
        fillColor: tb.fillColor,
        fillOpacity: tb.fillOpacity,
        dashed: tb.dashed,
        startYear: YEAR_1945,
        endYear: YEAR_1945,
        labelLat: tb.labelLat,
        labelLng: tb.labelLng,
        timelineNodeId,
        geoJson,
      };
    });

    const routesPayload = ROUTE_BLUEPRINTS.map((rb) => {
      const fromPinId = pinIdBySlug.get(rb.fromPinSlug);
      const toPinId = pinIdBySlug.get(rb.toPinSlug);
      if (!fromPinId || !toPinId) {
        throw new Error(
          `Thiếu ghim cho tuyến "${rb.id}": from=${rb.fromPinSlug}, to=${rb.toPinSlug}`,
        );
      }
      const timelineNodeId = rb.nodeMatch
        ? findNodeId(timeline.nodes, rb.nodeMatch)
        : null;
      console.log(
        `[Route] ${rb.id}: ${rb.fromPinSlug} -> ${rb.toPinSlug} (${rb.style}), nodeId=${timelineNodeId ?? 'null'}`,
      );
      return {
        id: rb.id,
        fromPinId,
        toPinId,
        style: rb.style,
        label: rb.label,
        curved: rb.curved,
        timelineNodeId,
      };
    });

    await prisma.timeline.update({
      where: { id: timeline.id },
      data: {
        mapTerritories: JSON.parse(
          JSON.stringify({
            territories: territoriesPayload,
            routes: routesPayload,
          }),
        ) as Prisma.InputJsonValue,
      },
    });

    const totalPins = await prisma.historicalMapPin.count({
      where: { timelineId: timeline.id },
    });
    console.log(
      `Done: timeline=${timeline.slug}, pins=${totalPins}/${PIN_BLUEPRINTS.length}, linkedNodes=${linkedNodes}, linkedArticles=${linkedArticles}, territories=${territoriesPayload.length}, routes=${routesPayload.length}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main();
