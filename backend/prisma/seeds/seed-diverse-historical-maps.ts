/**
 * Seed idempotent 6 bản đồ lịch sử đa dạng theo đúng Flow chuẩn 5 bước HISGO:
 * - Kiểu A (Chiến dịch / Diễn biến sự kiện): không điền adminCenter / changeNote / historicalName / modernName
 *   1. `khoi-nghia-lam-son-1418-1427` (VN Trung đại — 5 mốc, 6 ghim, 3 vùng mở rộng, 6 mũi tên)
 *   2. `ngoc-hoi-dong-da-1789` (VN Tây Sơn — 5 mốc, 7 ghim, 3 vùng tiến quân, 6 mũi tên)
 *   5. `the-chien-ii-mat-tran-chau-au-1939-1945` (Thế giới Hiện đại — WORLD — 5 mốc, 6 ghim, 3 vùng, 5 mũi tên)
 *   6. `con-duong-to-lua-co-dai` (Thế giới Giao thương — WORLD — 5 mốc, 6 ghim, 3 vùng, 5 tuyến TRADE)
 * - Kiểu B (Biến động địa giới hành chính 2025): có areaKm2, adminCenter, changeNote phục vụ So sánh A|B
 *   3. `bien-dong-dia-gioi-tp-hcm-1976-2025` (2 mốc đối chiếu 2.095 -> 6.773 km², 3 ghim)
 *   4. `bien-dong-dia-gioi-hai-phong-1955-2025` (2 mốc đối chiếu 1.526 -> 3.195 km², 2 ghim)
 *
 * Chạy tại backend/:
 *   npx ts-node prisma/seeds/seed-diverse-historical-maps.ts
 */

import 'dotenv/config';
import {
  ContentStatus,
  HistoricalMapPinKind,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

type BoundaryScope = 'VIETNAM' | 'WORLD';
type RouteStyle = 'ADVANCE' | 'TRADE' | 'MIGRATION' | 'SEQUENCE';
type RouteLinePattern = 'SOLID' | 'DASHED' | 'BIDIRECTIONAL';

interface NodeBlueprint {
  readonly key: string;
  readonly title: string;
  readonly description: string;
  readonly dateText: string;
  readonly year: number;
  readonly month: number | null;
  readonly day: number | null;
  readonly endYear: number | null;
  readonly displayOrder: number;
}

interface TerritoryBlueprint {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly boundaryScope: BoundaryScope;
  readonly boundaryIds: readonly string[];
  readonly strokeColor: string;
  readonly fillColor: string;
  readonly fillOpacity: number;
  readonly dashed: boolean;
  readonly startYear: number;
  readonly endYear: number | null;
  readonly labelLat: number;
  readonly labelLng: number;
  readonly sourceText: string;
  readonly nodeKey: string;
  /** Chỉ điền cho bản đồ Kiểu B (biến động địa giới hành chính). */
  readonly areaKm2?: number;
  readonly adminCenter?: string;
  readonly changeNote?: string;
}

interface PinBlueprint {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly pinKind: HistoricalMapPinKind;
  readonly nodeKey: string;
  readonly articleKeywords: readonly string[];
  readonly sourceText: string;
  readonly precision: 'EXACT' | 'APPROXIMATE';
  readonly roleLabel: string;
  readonly timeLabel: string;
}

interface RouteBlueprint {
  readonly id: string;
  readonly fromPinSlug: string;
  readonly toPinSlug: string;
  readonly style: RouteStyle;
  readonly color: string;
  readonly linePattern: RouteLinePattern;
  readonly animated: boolean;
  readonly label: string;
  readonly curved: boolean;
  readonly nodeKey: string;
}

interface MapTimelineBlueprint {
  readonly key: string;
  readonly topicSlug: string;
  readonly timelineSlug: string;
  readonly timelineTitle: string;
  readonly timelineDescription: string;
  readonly displayOrderOffset: number;
  readonly nodes: readonly NodeBlueprint[];
  readonly territories: readonly TerritoryBlueprint[];
  readonly pins: readonly PinBlueprint[];
  readonly routes: readonly RouteBlueprint[];
}

const SRC_LAM_SON =
  'Đại Việt sử ký toàn thư (Bản kỷ, quyển 10); Lam Sơn thực lục; Lịch sử Việt Nam, tập 3 — Viện Sử học.';
const SRC_TAY_SON =
  'Hoàng Lê nhất thống chí; Đại Nam chính biên liệt truyện; Lịch sử Việt Nam, tập 4 — Viện Sử học.';
const SRC_HCM_BOUNDARY =
  'Nghị quyết Quốc hội khóa VI (1976); Nghị quyết 202/2025/QH15 về sắp xếp đơn vị hành chính cấp tỉnh năm 2025.';
const SRC_HP_BOUNDARY =
  'Tư liệu địa giới hành chính TP. Hải Phòng; Nghị quyết 202/2025/QH15 về sắp xếp đơn vị hành chính cấp tỉnh năm 2025.';
const SRC_WW2 =
  'Lịch sử Thế giới hiện đại (1917–1945) — NXB Giáo dục; Encyclopaedia Britannica, "World War II: European Theatre".';
const SRC_SILK_ROAD =
  'Vũ Dương Ninh (chủ biên), Lịch sử văn minh thế giới; UNESCO Silk Roads Programme.';

const MAP_BLUEPRINTS: readonly MapTimelineBlueprint[] = [
  // =========================================================================
  // 1. KHỞI NGHĨA LAM SƠN (1418–1427) — Kiểu A (VN Trung đại)
  // =========================================================================
  {
    key: 'LAM_SON_1418_1427',
    topicSlug: 'khang-chien-chong-minh-lam-son',
    timelineSlug: 'khoi-nghia-lam-son-1418-1427',
    timelineTitle: 'Khởi nghĩa Lam Sơn (1418–1427)',
    timelineDescription:
      'Hành trình 10 năm từ núi rừng Lam Sơn (Thanh Hóa), giải phóng Nghệ An, chiến thắng Tốt Động – Chúc Động đến quyết chiến Chi Lăng – Xương Giang buộc quân Minh rút lui.',
    displayOrderOffset: 25,
    nodes: [
      {
        key: 'ls-m1',
        title: 'Dựng cờ khởi nghĩa tại Lam Sơn',
        description:
          'Mùa xuân năm 1418, Lê Lợi cùng nghĩa quân dựng cờ khởi nghĩa ở vùng núi Lam Sơn (Thanh Hóa), kiên trì bám đất vượt qua ba lần bị quân Minh vây quét tại Chí Linh.',
        dateText: '1418 – 1423',
        year: 1418,
        month: 2,
        day: 7,
        endYear: 1423,
        displayOrder: 1,
      },
      {
        key: 'ls-m2',
        title: 'Tiến vào Nghệ An, xây dựng bàn đạp phía Nam',
        description:
          'Cuối năm 1424, theo kế hoạch của Nguyễn Chích, nghĩa quân chuyển hướng vào giải phóng Nghệ An (1425) rồi thừa thắng thu hồi Tân Bình – Thuận Hóa, tạo hậu phương vững chắc.',
        dateText: '1424 – 1425',
        year: 1424,
        month: 10,
        day: null,
        endYear: 1425,
        displayOrder: 2,
      },
      {
        key: 'ls-m3',
        title: 'Bắc tiến & Đại thắng Tốt Động – Chúc Động',
        description:
          'Mùa thu 1426, nghĩa quân chia 3 đạo tiến ra Bắc Bộ. Tháng 11/1426, trận phục kích Tốt Động – Chúc Động đập tan chủ lực Vương Thông, cô lập quân Minh trong thành Đông Quan.',
        dateText: 'Tháng 11/1426',
        year: 1426,
        month: 11,
        day: 7,
        endYear: 1426,
        displayOrder: 3,
      },
      {
        key: 'ls-m4',
        title: 'Quyết chiến Chi Lăng – Xương Giang diệt viện binh',
        description:
          'Tháng 10/1427, đạo viện binh Liễu Thăng bị phục kích tiêu diệt tại ải Chi Lăng và tan rã hoàn toàn trước thành Xương Giang; đạo Mộc Thạnh phải rút chạy.',
        dateText: 'Tháng 10/1427',
        year: 1427,
        month: 10,
        day: 10,
        endYear: 1427,
        displayOrder: 4,
      },
      {
        key: 'ls-m5',
        title: 'Hội thề Đông Quan — Quét sạch bóng quân Minh',
        description:
          'Tháng 12/1427, tướng Vương Thông phải ký Hội thề Đông Quan xin rút toàn bộ quân về nước. Đại Việt giành lại hoàn toàn nền độc lập, mở ra triều Lê sơ.',
        dateText: 'Tháng 12/1427',
        year: 1427,
        month: 12,
        day: 10,
        endYear: 1427,
        displayOrder: 5,
      },
    ],
    territories: [
      {
        id: 'ls-zone-1418',
        name: 'Căn cứ Lam Sơn (1418–1423)',
        subtitle: 'Thanh Hóa — vùng rừng núi khởi nghĩa',
        boundaryScope: 'VIETNAM',
        boundaryIds: ['vietnam-thanhhoa'],
        strokeColor: '#92400E',
        fillColor: '#D97706',
        fillOpacity: 0.24,
        dashed: false,
        startYear: 1418,
        endYear: 1423,
        labelLat: 20.0,
        labelLng: 105.4,
        sourceText: SRC_LAM_SON,
        nodeKey: 'ls-m1',
      },
      {
        id: 'ls-zone-1425',
        name: 'Vùng giải phóng Bắc Trung Bộ (1424–1425)',
        subtitle: 'Thanh Hóa · Nghệ An · Hà Tĩnh · Quảng Bình',
        boundaryScope: 'VIETNAM',
        boundaryIds: [
          'vietnam-thanhhoa',
          'vietnam-nghean',
          'vietnam-hatinh',
          'vietnam-quangbinh',
        ],
        strokeColor: '#B91C2E',
        fillColor: '#DC2626',
        fillOpacity: 0.2,
        dashed: false,
        startYear: 1424,
        endYear: 1425,
        labelLat: 18.8,
        labelLng: 105.4,
        sourceText: SRC_LAM_SON,
        nodeKey: 'ls-m2',
      },
      {
        id: 'ls-zone-1427',
        name: 'Toàn vùng giải phóng Bắc Bộ (1427)',
        subtitle: 'Hội tụ bao vây Đông Quan & chặn viện binh Lạng Sơn',
        boundaryScope: 'VIETNAM',
        boundaryIds: [
          'vietnam-thanhhoa',
          'vietnam-nghean',
          'vietnam-hatinh',
          'vietnam-ninhbinh',
          'vietnam-hanoicityhanoi',
          'vietnam-bacgiang',
          'vietnam-langson',
        ],
        strokeColor: '#0F766E',
        fillColor: '#14B8A6',
        fillOpacity: 0.2,
        dashed: false,
        startYear: 1426,
        endYear: 1427,
        labelLat: 20.6,
        labelLng: 106.0,
        sourceText: SRC_LAM_SON,
        nodeKey: 'ls-m4',
      },
    ],
    pins: [
      {
        slug: 'ls-1418-lam-son',
        title: 'Căn cứ Lam Sơn',
        summary:
          'Nơi Lê Lợi hội tụ hào kiệt dựng cờ khởi nghĩa năm 1418, kiên cường bám trụ vùng núi miền Tây Thanh Hóa trong những năm đầu đầy gian khổ.',
        latitude: 19.9142,
        longitude: 105.3886,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'ls-m1',
        articleKeywords: ['lam son', 'le loi'],
        sourceText: SRC_LAM_SON,
        precision: 'EXACT',
        roleLabel: 'Căn cứ khởi nghĩa ban đầu',
        timeLabel: '1418 – 1423',
      },
      {
        slug: 'ls-1424-nghe-an',
        title: 'Thành Nghệ An – Trà Lân',
        summary:
          'Năm 1424–1425, nghĩa quân Lam Sơn hạ đồn Đa Căng, Trà Lân và giải phóng toàn bộ đất Nghệ An, biến nơi đây thành bàn đạp chiến lược lớn nhất.',
        latitude: 18.6796,
        longitude: 105.6813,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ls-m2',
        articleKeywords: ['nghe an', 'nguyen chich', 'tra lan'],
        sourceText: SRC_LAM_SON,
        precision: 'APPROXIMATE',
        roleLabel: 'Bàn đạp chiến lược phía Nam',
        timeLabel: '1424 – 1425',
      },
      {
        slug: 'ls-1426-tot-dong-chuc-dong',
        title: 'Tốt Động – Chúc Động',
        summary:
          'Tháng 11/1426, nghĩa quân phục kích đánh tan đại quân Vương Thông giữa đồng lầy Tốt Động – Chúc Động, chuyển hẳn cục diện sang thế tiến công chiến lược.',
        latitude: 20.8586,
        longitude: 105.6542,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ls-m3',
        articleKeywords: ['tot dong', 'chuc dong'],
        sourceText: SRC_LAM_SON,
        precision: 'APPROXIMATE',
        roleLabel: 'Chiến thắng bước ngoặt năm 1426',
        timeLabel: 'Tháng 11/1426',
      },
      {
        slug: 'ls-1427-chi-lang',
        title: 'Ải Chi Lăng',
        summary:
          'Ngày 10/10/1427, tại thung lũng hiểm trở ải Chi Lăng, nghĩa quân Lam Sơn mai phục chém chết chủ tướng viện binh Liễu Thăng ngay khi vừa lọt vào ải.',
        latitude: 21.6634,
        longitude: 106.5673,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ls-m4',
        articleKeywords: ['chi lang', 'lieu thang'],
        sourceText: SRC_LAM_SON,
        precision: 'EXACT',
        roleLabel: 'Diệt chủ tướng viện binh Liễu Thăng',
        timeLabel: '10/10/1427',
      },
      {
        slug: 'ls-1427-xuong-giang',
        title: 'Thành Xương Giang',
        summary:
          'Nghĩa quân hạ thành Xương Giang trước khi viện binh tới, rồi bao vây tiêu diệt gọn tàn quân Minh rút chạy từ Chi Lăng xuống.',
        latitude: 21.2886,
        longitude: 106.2089,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ls-m4',
        articleKeywords: ['xuong giang'],
        sourceText: SRC_LAM_SON,
        precision: 'EXACT',
        roleLabel: 'Quyết chiến tiêu diệt viện binh',
        timeLabel: 'Tháng 10/1427',
      },
      {
        slug: 'ls-1427-dong-quan',
        title: 'Thành Đông Quan (Thăng Long)',
        summary:
          'Ngày 10/12/1427, bị bao vây cô lập và mất hết viện binh, tướng Vương Thông dự Hội thề Đông Quan, chấp nhận rút quân về nước an toàn.',
        latitude: 21.0339,
        longitude: 105.8407,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'ls-m5',
        articleKeywords: ['dong quan', 'nguyen trai'],
        sourceText: SRC_LAM_SON,
        precision: 'EXACT',
        roleLabel: 'Hội thề kết thúc chiến tranh',
        timeLabel: '10/12/1427',
      },
    ],
    routes: [
      {
        id: 'ls-route-1',
        fromPinSlug: 'ls-1418-lam-son',
        toPinSlug: 'ls-1424-nghe-an',
        style: 'ADVANCE',
        color: '#D97706',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: '1424: Chuyển hướng vào Nghệ An',
        nodeKey: 'ls-m2',
      },
      {
        id: 'ls-route-2',
        fromPinSlug: 'ls-1424-nghe-an',
        toPinSlug: 'ls-1426-tot-dong-chuc-dong',
        style: 'ADVANCE',
        color: '#B91C2E',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: '1426: Bắc tiến đại thắng Tốt Động',
        nodeKey: 'ls-m3',
      },
      {
        id: 'ls-route-3',
        fromPinSlug: 'ls-1426-tot-dong-chuc-dong',
        toPinSlug: 'ls-1427-dong-quan',
        style: 'ADVANCE',
        color: '#991B1B',
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: '1426–1427: Siết chặt vòng vây Đông Quan',
        nodeKey: 'ls-m3',
      },
      {
        id: 'ls-route-4',
        fromPinSlug: 'ls-1427-chi-lang',
        toPinSlug: 'ls-1427-xuong-giang',
        style: 'ADVANCE',
        color: '#DC2626',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: '10/1427: Truy diệt quân Minh Chi Lăng – Xương Giang',
        nodeKey: 'ls-m4',
      },
      {
        id: 'ls-route-5',
        fromPinSlug: 'ls-1427-xuong-giang',
        toPinSlug: 'ls-1427-dong-quan',
        style: 'SEQUENCE',
        color: '#0F766E',
        linePattern: 'DASHED',
        animated: false,
        curved: false,
        label: 'Ép Vương Thông ra hàng tại Đông Quan',
        nodeKey: 'ls-m5',
      },
    ],
  },

  // =========================================================================
  // 2. NGỌC HỒI – ĐỐNG ĐA (1789) — Kiểu A (VN Tây Sơn)
  // =========================================================================
  {
    key: 'NGOC_HOI_DONG_DA_1789',
    topicSlug: 'nha-tay-son',
    timelineSlug: 'ngoc-hoi-dong-da-1789',
    timelineTitle: 'Đại phá quân Thanh (Xuân Kỷ Dậu 1789)',
    timelineDescription:
      'Cuộc hành quân thần tốc của Hoàng đế Quang Trung từ Phú Xuân ra Bắc Hà, giải phóng Thăng Long chỉ trong 5 ngày Tết Kỷ Dậu (mùng 1 – mùng 5 Tết 1789).',
    displayOrderOffset: 25,
    nodes: [
      {
        key: 'ts-m1',
        title: 'Lên ngôi tại Phú Xuân & Xuất quân Bắc tiến',
        description:
          'Ngày 25/11 năm Mậu Thân (22/12/1788), Nguyễn Huệ lên ngôi Hoàng đế lấy niên hiệu Quang Trung tại núi Bân (Phú Xuân), lập tức phát động cuộc hành quân thần tốc ra Bắc.',
        dateText: '22/12/1788',
        year: 1788,
        month: 12,
        day: 22,
        endYear: 1789,
        displayOrder: 1,
      },
      {
        key: 'ts-m2',
        title: 'Tuyển quân Nghệ An & Hội quân Tam Điệp – Biện Sơn',
        description:
          'Dừng chân ở Nghệ An và Thanh Hóa tuyển thêm tinh binh, đến 20 tháng Chạp đại quân Tây Sơn hội sư tại phòng tuyến Tam Điệp – Biện Sơn, chia 5 đạo tiến công.',
        dateText: 'Cuối 12/1788 – 1/1789',
        year: 1789,
        month: 1,
        day: 15,
        endYear: 1789,
        displayOrder: 2,
      },
      {
        key: 'ts-m3',
        title: 'Đêm mùng 3 Tết: Đánh úp đồn Hà Hồi',
        description:
          'Rạng sáng 28/1/1789 (mùng 3 Tết), đại quân Tây Sơn bao vây đồn Hà Hồi khiến quân Thanh khiếp sợ ra hàng không kịp nổ súng.',
        dateText: 'Mùng 3 Tết (28/1/1789)',
        year: 1789,
        month: 1,
        day: 28,
        endYear: 1789,
        displayOrder: 3,
      },
      {
        key: 'ts-m4',
        title: 'Mờ sáng mùng 5 Tết: Đại thắng Ngọc Hồi & Đống Đa',
        description:
          'Cùng lúc đạo chủ lực của Quang Trung dùng lá chắn rơm ẩm công phá đồn Ngọc Hồi, đạo Đô đốc Long đánh úp Khương Thượng (Đống Đa) khiến Sầm Nghi Đống phải tự vẫn.',
        dateText: 'Mùng 5 Tết (30/1/1789)',
        year: 1789,
        month: 1,
        day: 30,
        endYear: 1789,
        displayOrder: 4,
      },
      {
        key: 'ts-m5',
        title: 'Trưa mùng 5 Tết: Tiến vào giải phóng Thăng Long',
        description:
          'Tôn Sĩ Nghị tháo chạy qua cầu phao sông Hồng làm cầu đứt; trưa 30/1/1789 Hoàng đế Quang Trung tiến vào thành Thăng Long trong niềm hân hoan của nhân dân Bắc Hà.',
        dateText: 'Trưa mùng 5 Tết (30/1/1789)',
        year: 1789,
        month: 1,
        day: 30,
        endYear: 1789,
        displayOrder: 5,
      },
    ],
    territories: [
      {
        id: 'ts-zone-phuxuan',
        name: 'Căn cứ xuất quân Phú Xuân',
        subtitle: 'Núi Bân (Huế) — nơi lên ngôi Hoàng đế Quang Trung',
        boundaryScope: 'VIETNAM',
        boundaryIds: ['vietnam-thuathienhue'],
        strokeColor: '#92400E',
        fillColor: '#D97706',
        fillOpacity: 0.24,
        dashed: false,
        startYear: 1788,
        endYear: 1789,
        labelLat: 16.45,
        labelLng: 107.6,
        sourceText: SRC_TAY_SON,
        nodeKey: 'ts-m1',
      },
      {
        id: 'ts-zone-tamdiep',
        name: 'Hậu phương tuyển binh & Phòng tuyến Tam Điệp',
        subtitle: 'Nghệ An · Hà Tĩnh · Thanh Hóa · Ninh Bình',
        boundaryScope: 'VIETNAM',
        boundaryIds: [
          'vietnam-nghean',
          'vietnam-hatinh',
          'vietnam-thanhhoa',
          'vietnam-ninhbinh',
        ],
        strokeColor: '#B91C2E',
        fillColor: '#DC2626',
        fillOpacity: 0.2,
        dashed: false,
        startYear: 1789,
        endYear: 1789,
        labelLat: 19.3,
        labelLng: 105.5,
        sourceText: SRC_TAY_SON,
        nodeKey: 'ts-m2',
      },
      {
        id: 'ts-zone-thanglong',
        name: 'Mặt trận giải phóng Thăng Long (1789)',
        subtitle: 'Hà Nội · Hà Nam · Ninh Bình',
        boundaryScope: 'VIETNAM',
        boundaryIds: [
          'vietnam-hanoicityhanoi',
          'vietnam-hanam',
          'vietnam-ninhbinh',
        ],
        strokeColor: '#0F766E',
        fillColor: '#14B8A6',
        fillOpacity: 0.22,
        dashed: false,
        startYear: 1789,
        endYear: 1789,
        labelLat: 20.6,
        labelLng: 105.85,
        sourceText: SRC_TAY_SON,
        nodeKey: 'ts-m4',
      },
    ],
    pins: [
      {
        slug: 'ts-1788-phu-xuan',
        title: 'Phú Xuân — Núi Bân',
        summary:
          'Nơi Nguyễn Huệ tế cáo trời đất lên ngôi Hoàng đế Quang Trung ngày 22/12/1788 và hạ lệnh thần tốc Bắc tiến đánh quân Thanh.',
        latitude: 16.4339,
        longitude: 107.5718,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'ts-m1',
        articleKeywords: ['phu xuan', 'nui ban', 'quang trung'],
        sourceText: SRC_TAY_SON,
        precision: 'EXACT',
        roleLabel: 'Xuất phát điểm hành quân thần tốc',
        timeLabel: '22/12/1788',
      },
      {
        slug: 'ts-1789-nghe-an',
        title: 'Nghệ An (Phượng Hoàng Trung Đô)',
        summary:
          'Quang Trung dừng lại duyệt binh, tuyển thêm hàng vạn tân binh và kêu gọi sĩ phu Bắc Hà như Nguyễn Thiếp cùng tham gia chống ngoại xâm.',
        latitude: 18.6796,
        longitude: 105.6813,
        pinKind: HistoricalMapPinKind.LANDMARK,
        nodeKey: 'ts-m2',
        articleKeywords: ['nghe an', 'nguyen thiep', 'quang trung'],
        sourceText: SRC_TAY_SON,
        precision: 'APPROXIMATE',
        roleLabel: 'Tuyển tinh binh bổ sung chủ lực',
        timeLabel: 'Cuối tháng 12/1788',
      },
      {
        slug: 'ts-1789-tam-diep',
        title: 'Phòng tuyến Tam Điệp – Biện Sơn',
        summary:
          'Điểm hội quân của đại quân Tây Sơn và đạo quân Ngô Văn Sở rút lui chiến thuật trước đó. Tại đây Quang Trung tổ chức ăn Tết sớm trước khi tiến công.',
        latitude: 20.1558,
        longitude: 105.9156,
        pinKind: HistoricalMapPinKind.LANDMARK,
        nodeKey: 'ts-m2',
        articleKeywords: ['tam diep', 'ngo van so'],
        sourceText: SRC_TAY_SON,
        precision: 'EXACT',
        roleLabel: 'Hội sư & chia 5 đạo tiến công',
        timeLabel: '15 – 25/1/1789',
      },
      {
        slug: 'ts-1789-ha-hoi',
        title: 'Đồn Hà Hồi',
        summary:
          'Đêm mùng 3 Tết Kỷ Dậu (28/1/1789), quân Tây Sơn lặng lẽ vây kín đồn Hà Hồi, kêu gọi bằng loa khiến toàn bộ quân Thanh trong đồn đầu hàng.',
        latitude: 20.8588,
        longitude: 105.8758,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ts-m3',
        articleKeywords: ['ha hoi'],
        sourceText: SRC_TAY_SON,
        precision: 'APPROXIMATE',
        roleLabel: 'Đột kích bất ngờ đêm mùng 3 Tết',
        timeLabel: '28/1/1789',
      },
      {
        slug: 'ts-1789-ngoc-hoi',
        title: 'Đồn Ngọc Hồi',
        summary:
          'Mờ sáng mùng 5 Tết (30/1/1789), đạo chủ lực do Quang Trung trực tiếp chỉ huy dùng ván ghép phủ rơm ướt che đạn hỏa hổ đánh sập tuyến phòng thủ then chốt Ngọc Hồi.',
        latitude: 20.9234,
        longitude: 105.8473,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ts-m4',
        articleKeywords: ['ngoc hoi'],
        sourceText: SRC_TAY_SON,
        precision: 'EXACT',
        roleLabel: 'Đòn đột phá chủ lực mùng 5 Tết',
        timeLabel: '30/1/1789',
      },
      {
        slug: 'ts-1789-dong-da',
        title: 'Đồn Khương Thượng — Gò Đống Đa',
        summary:
          'Cùng thời điểm trận Ngọc Hồi, đạo quân Đô đốc Long đánh úp căn cứ Sầm Nghi Đống ở Khương Thượng, tạo thế kẹp gọng kìm đánh tan quân Thanh.',
        latitude: 21.0124,
        longitude: 105.8229,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ts-m4',
        articleKeywords: ['dong da', 'khuong thuong'],
        sourceText: SRC_TAY_SON,
        precision: 'EXACT',
        roleLabel: 'Mũi vu hồi đánh úp Tây Nam',
        timeLabel: '30/1/1789',
      },
      {
        slug: 'ts-1789-thang-long',
        title: 'Kinh thành Thăng Long',
        summary:
          'Trưa mùng 5 Tết Kỷ Dậu, Hoàng đế Quang Trung trong chiếc áo bào sạm đen khói súng dẫn đoàn quân chiến thắng tiến vào giải phóng Thăng Long.',
        latitude: 21.0339,
        longitude: 105.8407,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'ts-m5',
        articleKeywords: ['thang long', 'ngoc hoi', 'dong da'],
        sourceText: SRC_TAY_SON,
        precision: 'EXACT',
        roleLabel: 'Giải phóng hoàn toàn kinh thành',
        timeLabel: 'Trưa 30/1/1789',
      },
    ],
    routes: [
      {
        id: 'ts-route-1',
        fromPinSlug: 'ts-1788-phu-xuan',
        toPinSlug: 'ts-1789-nghe-an',
        style: 'ADVANCE',
        color: '#D97706',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Hành quân thần tốc ra Nghệ An',
        nodeKey: 'ts-m2',
      },
      {
        id: 'ts-route-2',
        fromPinSlug: 'ts-1789-nghe-an',
        toPinSlug: 'ts-1789-tam-diep',
        style: 'ADVANCE',
        color: '#D97706',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Hội sư phòng tuyến Tam Điệp',
        nodeKey: 'ts-m2',
      },
      {
        id: 'ts-route-3',
        fromPinSlug: 'ts-1789-tam-diep',
        toPinSlug: 'ts-1789-ha-hoi',
        style: 'ADVANCE',
        color: '#B91C2E',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Đạo chủ lực đánh úp Hà Hồi (mùng 3 Tết)',
        nodeKey: 'ts-m3',
      },
      {
        id: 'ts-route-4',
        fromPinSlug: 'ts-1789-ha-hoi',
        toPinSlug: 'ts-1789-ngoc-hoi',
        style: 'ADVANCE',
        color: '#DC2626',
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: 'Công phá đồn Ngọc Hồi (mùng 5 Tết)',
        nodeKey: 'ts-m4',
      },
      {
        id: 'ts-route-5',
        fromPinSlug: 'ts-1789-ngoc-hoi',
        toPinSlug: 'ts-1789-thang-long',
        style: 'ADVANCE',
        color: '#7F1D1D',
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: 'Tiến vào giải phóng Thăng Long',
        nodeKey: 'ts-m5',
      },
      {
        id: 'ts-route-6',
        fromPinSlug: 'ts-1789-dong-da',
        toPinSlug: 'ts-1789-thang-long',
        style: 'ADVANCE',
        color: '#991B1B',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Đô đốc Long từ Đống Đa hội quân Thăng Long',
        nodeKey: 'ts-m5',
      },
    ],
  },

  // =========================================================================
  // 3. BIẾN ĐỘNG ĐỊA GIỚI TP. HỒ CHÍ MINH (1976–2025) — Kiểu B (So sánh A|B)
  // =========================================================================
  {
    key: 'HCM_BOUNDARY_2025',
    topicSlug: 'lich-su-tp-ho-chi-minh',
    timelineSlug: 'bien-dong-dia-gioi-tp-hcm-1976-2025',
    timelineTitle: 'Biến động địa giới TP. Hồ Chí Minh (1976 – 2025)',
    timelineDescription:
      'Đối chiếu quy mô địa giới hành chính TP. Hồ Chí Minh trước và sau khi hợp nhất với tỉnh Bình Dương và Bà Rịa – Vũng Tàu năm 2025.',
    displayOrderOffset: 25,
    nodes: [
      {
        key: 'hcmb-m1',
        title: 'TP. Hồ Chí Minh (1976 – 2025)',
        description:
          'Ngày 2/7/1976, Quốc hội khóa VI quyết định chính thức đặt tên thành phố Sài Gòn – Gia Định là Thành phố Hồ Chí Minh (diện tích khoảng 2.095 km²).',
        dateText: '1976 – 2025',
        year: 1976,
        month: 7,
        day: 2,
        endYear: 2025,
        displayOrder: 1,
      },
      {
        key: 'hcmb-m2',
        title: 'TP. Hồ Chí Minh hợp nhất (Từ 2025)',
        description:
          'Theo Nghị quyết 202/2025/QH15, hợp nhất toàn bộ diện tích tự nhiên và dân số của TP. Hồ Chí Minh, tỉnh Bình Dương và tỉnh Bà Rịa – Vũng Tàu thành TP. Hồ Chí Minh mới (~6.773 km²).',
        dateText: 'Từ 2025',
        year: 2025,
        month: 7,
        day: 1,
        endYear: null,
        displayOrder: 2,
      },
    ],
    territories: [
      {
        id: 'hcm-b-1976',
        name: 'TP. Hồ Chí Minh (1976 – 2025)',
        subtitle: 'Địa giới trước sáp nhập 2025',
        boundaryScope: 'VIETNAM',
        boundaryIds: ['vietnam-hochiminhcityhochiminh'],
        strokeColor: '#92400E',
        fillColor: '#D97706',
        fillOpacity: 0.34,
        dashed: false,
        startYear: 1976,
        endYear: 2025,
        labelLat: 10.75,
        labelLng: 106.7,
        areaKm2: 2095,
        adminCenter: 'Trung tâm TP. Hồ Chí Minh (Quận 1 cũ)',
        changeNote:
          'Đô thị đặc biệt trung tâm vùng Đông Nam Bộ trước đợt sắp xếp đơn vị hành chính cấp tỉnh năm 2025.',
        sourceText: SRC_HCM_BOUNDARY,
        nodeKey: 'hcmb-m1',
      },
      {
        id: 'hcm-b-2025',
        name: 'TP. Hồ Chí Minh hợp nhất (Từ 2025)',
        subtitle: 'TP. Hồ Chí Minh · Bình Dương · Bà Rịa – Vũng Tàu',
        boundaryScope: 'VIETNAM',
        boundaryIds: [
          'vietnam-hochiminhcityhochiminh',
          'vietnam-binhduong',
          'vietnam-bariavtaubariavungtau',
        ],
        strokeColor: '#7F1D1D',
        fillColor: '#B91C2E',
        fillOpacity: 0.3,
        dashed: false,
        startYear: 2025,
        endYear: null,
        labelLat: 10.95,
        labelLng: 106.95,
        areaKm2: 6773,
        adminCenter: 'TP. Hồ Chí Minh',
        changeNote:
          'Hợp nhất TP. Hồ Chí Minh với Bình Dương và Bà Rịa – Vũng Tàu, mở rộng quy mô diện tích gấp hơn 3,2 lần và kết nối trực tiếp hệ thống cảng biển nước sâu.',
        sourceText: SRC_HCM_BOUNDARY,
        nodeKey: 'hcmb-m2',
      },
    ],
    pins: [
      {
        slug: 'hcmb-2025-trung-tam',
        title: 'Trung tâm TP. Hồ Chí Minh',
        summary: 'Trung tâm chính trị – hành chính và tài chính của siêu đô thị Đông Nam Bộ.',
        latitude: 10.7769,
        longitude: 106.7009,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'hcmb-m1',
        articleKeywords: ['tp. ho chi minh', 'sai gon'],
        sourceText: SRC_HCM_BOUNDARY,
        precision: 'EXACT',
        roleLabel: 'Trung tâm hành chính',
        timeLabel: '1976 – nay',
      },
      {
        slug: 'hcmb-2025-thu-dau-mot',
        title: 'Thủ Dầu Một (Tỉnh lỵ Bình Dương cũ)',
        summary: 'Trung tâm công nghiệp – dịch vụ phía Bắc gia nhập không gian TP. Hồ Chí Minh mở rộng từ năm 2025.',
        latitude: 10.9804,
        longitude: 106.6519,
        pinKind: HistoricalMapPinKind.PROVINCE,
        nodeKey: 'hcmb-m2',
        articleKeywords: ['binh duong', 'thu dau mot'],
        sourceText: SRC_HCM_BOUNDARY,
        precision: 'EXACT',
        roleLabel: 'Đô thị hợp nhất phía Bắc',
        timeLabel: 'Từ 2025',
      },
      {
        slug: 'hcmb-2025-vung-tau',
        title: 'Vũng Tàu (Trung tâm Bà Rịa – Vũng Tàu cũ)',
        summary: 'Cực kinh tế biển, cảng nước sâu và du lịch phía Đông Nam của TP. Hồ Chí Minh hợp nhất.',
        latitude: 10.346,
        longitude: 107.0843,
        pinKind: HistoricalMapPinKind.PROVINCE,
        nodeKey: 'hcmb-m2',
        articleKeywords: ['vung tau', 'ba ria'],
        sourceText: SRC_HCM_BOUNDARY,
        precision: 'EXACT',
        roleLabel: 'Đô thị hợp nhất hướng biển',
        timeLabel: 'Từ 2025',
      },
    ],
    routes: [],
  },

  // =========================================================================
  // 4. BIẾN ĐỘNG ĐỊA GIỚI HẢI PHÒNG (1955–2025) — Kiểu B (So sánh A|B)
  // =========================================================================
  {
    key: 'HP_BOUNDARY_2025',
    topicSlug: 'lich-su-hai-phong',
    timelineSlug: 'bien-dong-dia-gioi-hai-phong-1955-2025',
    timelineTitle: 'Biến động địa giới TP. Hải Phòng (1955 – 2025)',
    timelineDescription:
      'So sánh không gian hành chính TP. Hải Phòng trước và sau khi hợp nhất với tỉnh Hải Dương năm 2025.',
    displayOrderOffset: 25,
    nodes: [
      {
        key: 'hpb-m1',
        title: 'TP. Hải Phòng (1955 – 2025)',
        description:
          'Từ khi giải phóng năm 1955 đến trước sáp nhập 2025, thành phố cảng Hải Phòng có diện tích tự nhiên khoảng 1.526 km².',
        dateText: '1955 – 2025',
        year: 1955,
        month: 5,
        day: 13,
        endYear: 2025,
        displayOrder: 1,
      },
      {
        key: 'hpb-m2',
        title: 'TP. Hải Phòng hợp nhất (Từ 2025)',
        description:
          'Theo Nghị quyết 202/2025/QH15, hợp nhất TP. Hải Phòng và tỉnh Hải Dương thành TP. Hải Phòng mới (~3.195 km²), nối liền không gian công nghiệp nội địa với hệ thống cảng biển.',
        dateText: 'Từ 2025',
        year: 2025,
        month: 7,
        day: 1,
        endYear: null,
        displayOrder: 2,
      },
    ],
    territories: [
      {
        id: 'hp-b-1955',
        name: 'TP. Hải Phòng (1955 – 2025)',
        subtitle: 'Địa giới trước sáp nhập 2025',
        boundaryScope: 'VIETNAM',
        boundaryIds: ['vietnam-haiphongcityhaiphong'],
        strokeColor: '#0F766E',
        fillColor: '#14B8A6',
        fillOpacity: 0.34,
        dashed: false,
        startYear: 1955,
        endYear: 2025,
        labelLat: 20.85,
        labelLng: 106.7,
        areaKm2: 1526,
        adminCenter: 'Trung tâm TP. Hải Phòng',
        changeNote:
          'Thành phố cảng cửa ngõ biển lớn nhất miền Bắc trước đợt sắp xếp đơn vị hành chính cấp tỉnh năm 2025.',
        sourceText: SRC_HP_BOUNDARY,
        nodeKey: 'hpb-m1',
      },
      {
        id: 'hp-b-2025',
        name: 'TP. Hải Phòng hợp nhất (Từ 2025)',
        subtitle: 'TP. Hải Phòng · Hải Dương',
        boundaryScope: 'VIETNAM',
        boundaryIds: ['vietnam-haiphongcityhaiphong', 'vietnam-haiduong'],
        strokeColor: '#7F1D1D',
        fillColor: '#B91C2E',
        fillOpacity: 0.3,
        dashed: false,
        startYear: 2025,
        endYear: null,
        labelLat: 20.92,
        labelLng: 106.5,
        areaKm2: 3195,
        adminCenter: 'TP. Hải Phòng',
        changeNote:
          'Hợp nhất toàn bộ TP. Hải Phòng và tỉnh Hải Dương — diện tích tăng hơn 2 lần.',
        sourceText: SRC_HP_BOUNDARY,
        nodeKey: 'hpb-m2',
      },
    ],
    pins: [
      {
        slug: 'hpb-2025-trung-tam',
        title: 'Trung tâm TP. Hải Phòng',
        summary: 'Đô thị cảng trung tâm của TP. Hải Phòng trước và sau hợp nhất năm 2025.',
        latitude: 20.8449,
        longitude: 106.6881,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'hpb-m1',
        articleKeywords: ['hai phong'],
        sourceText: SRC_HP_BOUNDARY,
        precision: 'EXACT',
        roleLabel: 'Trung tâm hành chính',
        timeLabel: '1955 – nay',
      },
      {
        slug: 'hpb-2025-hai-duong',
        title: 'Hải Dương (Tỉnh lỵ Hải Dương cũ)',
        summary: 'Trung tâm kinh tế – văn hóa vùng đồng bằng sông Hồng gia nhập TP. Hải Phòng mới từ năm 2025.',
        latitude: 20.9373,
        longitude: 106.3146,
        pinKind: HistoricalMapPinKind.PROVINCE,
        nodeKey: 'hpb-m2',
        articleKeywords: ['hai duong', 'hai phong'],
        sourceText: SRC_HP_BOUNDARY,
        precision: 'EXACT',
        roleLabel: 'Đô thị hợp nhất phía Tây',
        timeLabel: 'Từ 2025',
      },
    ],
    routes: [],
  },

  // =========================================================================
  // 5. THẾ CHIẾN II — MẶT TRẬN CHÂU ÂU (1939–1945) — Kiểu A (WORLD)
  // =========================================================================
  {
    key: 'WW2_EUROPE_1939_1945',
    topicSlug: 'the-chien-thu-hai-1939-1945',
    timelineSlug: 'the-chien-ii-mat-tran-chau-au-1939-1945',
    timelineTitle: 'Thế chiến II — Mặt trận Châu Âu (1939–1945)',
    timelineDescription:
      'Từ ngày Đức tấn công Ba Lan (9/1939), bước ngoặt Moskva – Stalingrad, đổ bộ Normandy (6/1944) đến ngày Berlin sụp đổ (5/1945).',
    displayOrderOffset: 25,
    nodes: [
      {
        key: 'ww2-m1',
        title: 'Mở màn Thế chiến II: Đức tấn công Ba Lan',
        description:
          'Ngày 1/9/1939, phát xít Đức đánh vào Ba Lan bằng chiến thuật chiến tranh chớp nhoáng (Blitzkrieg), buộc Anh và Pháp tuyên chiến với Đức.',
        dateText: 'Tháng 9/1939',
        year: 1939,
        month: 9,
        day: 1,
        endYear: 1939,
        displayOrder: 1,
      },
      {
        key: 'ww2-m2',
        title: 'Trận bảo vệ Moskva (Đông 1941)',
        description:
          'Tháng 12/1941, Hồng quân Liên Xô phản công trước cửa ngõ Moskva, lần đầu tiên phá sản huyền thoại "bất khả chiến bại" của quân đội Đức.',
        dateText: 'Cuối năm 1941',
        year: 1941,
        month: 12,
        day: 5,
        endYear: 1941,
        displayOrder: 2,
      },
      {
        key: 'ww2-m3',
        title: 'Bước ngoặt Stalingrad (1942–1943)',
        description:
          'Tháng 2/1943, chiến thắng Stalingrad xoay chuyển hoàn toàn cục diện chiến tranh châu Âu từ phòng ngự sang tổng phản công của phe Đồng minh.',
        dateText: '11/1942 – 2/1943',
        year: 1943,
        month: 2,
        day: 2,
        endYear: 1943,
        displayOrder: 3,
      },
      {
        key: 'ww2-m4',
        title: 'Đổ bộ Normandy — Mở Mặt trận thứ hai',
        description:
          'Ngày 6/6/1944 (D-Day), liên quân Anh – Mỹ – Canada đổ bộ lên bờ biển Normandy (Pháp), giải phóng Tây Âu và ép Đức vào thế hai gọng kìm.',
        dateText: '6/6/1944 (D-Day)',
        year: 1944,
        month: 6,
        day: 6,
        endYear: 1944,
        displayOrder: 4,
      },
      {
        key: 'ww2-m5',
        title: 'Giải phóng Berlin & Đức đầu hàng vô điều kiện',
        description:
          'Cuối tháng 4 – đầu tháng 5/1945, Hồng quân công phá Berlin; ngày 8/5/1945 phát xít Đức ký văn kiện đầu hàng vô điều kiện, kết thúc chiến tranh tại châu Âu.',
        dateText: 'Tháng 5/1945',
        year: 1945,
        month: 5,
        day: 8,
        endYear: 1945,
        displayOrder: 5,
      },
    ],
    territories: [
      {
        id: 'ww2-zone-1939',
        name: 'Khu vực bùng nổ chiến sự (1939)',
        subtitle: 'Đức – Ba Lan',
        boundaryScope: 'WORLD',
        boundaryIds: ['world-deu', 'world-pol'],
        strokeColor: '#475569',
        fillColor: '#64748B',
        fillOpacity: 0.22,
        dashed: false,
        startYear: 1939,
        endYear: 1939,
        labelLat: 52.0,
        labelLng: 16.0,
        sourceText: SRC_WW2,
        nodeKey: 'ww2-m1',
      },
      {
        id: 'ww2-zone-1944',
        name: 'Mặt trận Tây Âu — Đổ bộ Normandy (1944)',
        subtitle: 'Pháp – Anh',
        boundaryScope: 'WORLD',
        boundaryIds: ['world-fra', 'world-gbr'],
        strokeColor: '#0F766E',
        fillColor: '#14B8A6',
        fillOpacity: 0.2,
        dashed: false,
        startYear: 1944,
        endYear: 1944,
        labelLat: 49.0,
        labelLng: 1.0,
        sourceText: SRC_WW2,
        nodeKey: 'ww2-m4',
      },
      {
        id: 'ww2-zone-1945',
        name: 'Vòng vây kết thúc chiến tranh tại Berlin (1945)',
        subtitle: 'Đức – Ba Lan – Pháp',
        boundaryScope: 'WORLD',
        boundaryIds: ['world-deu', 'world-pol', 'world-fra'],
        strokeColor: '#991B1B',
        fillColor: '#DC2626',
        fillOpacity: 0.2,
        dashed: false,
        startYear: 1945,
        endYear: 1945,
        labelLat: 51.0,
        labelLng: 12.0,
        sourceText: SRC_WW2,
        nodeKey: 'ww2-m5',
      },
    ],
    pins: [
      {
        slug: 'ww2-eu-warszawa',
        title: 'Warszawa (Ba Lan)',
        summary: 'Nơi phát xít Đức mở màn cuộc xâm lược Ba Lan ngày 1/9/1939, châm ngòi cho Chiến tranh Thế giới thứ hai.',
        latitude: 52.2297,
        longitude: 21.0122,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ww2-m1',
        articleKeywords: ['ba lan', 'warszawa', 'blitzkrieg', '1939'],
        sourceText: SRC_WW2,
        precision: 'EXACT',
        roleLabel: 'Điểm bùng nổ Thế chiến II',
        timeLabel: '1/9/1939',
      },
      {
        slug: 'ww2-eu-moskva',
        title: 'Moskva (Liên Xô)',
        summary: 'Trận phản công mùa đông 1941–1942 bảo vệ thủ đô Moskva đã đập tan kế hoạch đánh nhanh thắng nhanh của Đức.',
        latitude: 55.7558,
        longitude: 37.6173,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'ww2-m2',
        articleKeywords: ['moskva', 'lien xo'],
        sourceText: SRC_WW2,
        precision: 'EXACT',
        roleLabel: 'Thất bại đầu tiên của Blitzkrieg',
        timeLabel: '12/1941',
      },
      {
        slug: 'ww2-eu-stalingrad',
        title: 'Stalingrad (Volgograd)',
        summary: 'Bước ngoặt lớn nhất trên Mặt trận Xô – Đức: Tập đoàn quân số 6 của Đức đầu hàng ngày 2/2/1943.',
        latitude: 48.708,
        longitude: 44.5133,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ww2-m3',
        articleKeywords: ['stalingrad'],
        sourceText: SRC_WW2,
        precision: 'EXACT',
        roleLabel: 'Bước ngoặt cục diện chiến tranh',
        timeLabel: '2/1943',
      },
      {
        slug: 'ww2-eu-normandy',
        title: 'Bờ biển Normandy (Pháp)',
        summary: 'Chiến dịch đổ bộ đường biển lớn nhất lịch sử ngày 6/6/1944, mở mặt trận Tây Âu chống phát xít Đức.',
        latitude: 49.3697,
        longitude: -0.8712,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'ww2-m4',
        articleKeywords: ['normandy', 'd-day'],
        sourceText: SRC_WW2,
        precision: 'APPROXIMATE',
        roleLabel: 'Mở Mặt trận thứ hai tại Tây Âu',
        timeLabel: '6/6/1944',
      },
      {
        slug: 'ww2-eu-berlin',
        title: 'Berlin (Đức)',
        summary: 'Ngày 30/4 – 2/5/1945, Hồng quân làm chủ Berlin và cắm cờ chiến thắng trên nóc tòa nhà Reichstag.',
        latitude: 52.52,
        longitude: 13.405,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'ww2-m5',
        articleKeywords: ['berlin', 'duc'],
        sourceText: SRC_WW2,
        precision: 'EXACT',
        roleLabel: 'Sào huyệt phát xít sụp đổ',
        timeLabel: '5/1945',
      },
      {
        slug: 'ww2-eu-reims',
        title: 'Reims (Văn kiện đầu hàng 7/5/1945)',
        summary: 'Nơi đại diện Bộ Tổng chỉ huy Đức ký văn kiện đầu hàng sơ bộ trước Đồng minh phương Tây (và ký chính thức tại Karlshorst, Berlin ngày 8/5).',
        latitude: 49.2583,
        longitude: 4.0317,
        pinKind: HistoricalMapPinKind.HERITAGE,
        nodeKey: 'ww2-m5',
        articleKeywords: ['reims', 'duc dau hang', 'karlshorst', 'berlin'],
        sourceText: SRC_WW2,
        precision: 'EXACT',
        roleLabel: 'Kết thúc chiến tranh ở châu Âu',
        timeLabel: '7 – 8/5/1945',
      },
    ],
    routes: [
      {
        id: 'ww2-r1',
        fromPinSlug: 'ww2-eu-warszawa',
        toPinSlug: 'ww2-eu-moskva',
        style: 'ADVANCE',
        color: '#475569',
        linePattern: 'DASHED',
        animated: false,
        curved: true,
        label: 'Chiến dịch Barbarossa hướng Đông (1941)',
        nodeKey: 'ww2-m2',
      },
      {
        id: 'ww2-r2',
        fromPinSlug: 'ww2-eu-moskva',
        toPinSlug: 'ww2-eu-stalingrad',
        style: 'SEQUENCE',
        color: '#D97706',
        linePattern: 'DASHED',
        animated: true,
        curved: true,
        label: 'Mặt trận Xô – Đức chuyển về phía Nam (1942)',
        nodeKey: 'ww2-m3',
      },
      {
        id: 'ww2-r3',
        fromPinSlug: 'ww2-eu-stalingrad',
        toPinSlug: 'ww2-eu-berlin',
        style: 'ADVANCE',
        color: '#B91C2E',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Hồng quân tổng phản công tiến về Berlin (1943–1945)',
        nodeKey: 'ww2-m5',
      },
      {
        id: 'ww2-r4',
        fromPinSlug: 'ww2-eu-normandy',
        toPinSlug: 'ww2-eu-reims',
        style: 'ADVANCE',
        color: '#0F766E',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Giải phóng Pháp từ Normandy (1944)',
        nodeKey: 'ww2-m4',
      },
      {
        id: 'ww2-r5',
        fromPinSlug: 'ww2-eu-reims',
        toPinSlug: 'ww2-eu-berlin',
        style: 'ADVANCE',
        color: '#0F766E',
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: 'Hợp vây phương Tây ép Đức đầu hàng (1945)',
        nodeKey: 'ww2-m5',
      },
    ],
  },

  // =========================================================================
  // 6. CON ĐƯỜNG TƠ LỤA CỔ ĐẠI — Kiểu A (WORLD, tuyến TRADE)
  // =========================================================================
  {
    key: 'SILK_ROAD',
    topicSlug: 'giao-luu-dong-tay-a-au-trung-dai',
    timelineSlug: 'con-duong-to-lua-co-dai',
    timelineTitle: 'Con đường Tơ lụa — Tuyến giao thương Á – Âu',
    timelineDescription:
      'Mạng lưới thương mại và giao lưu văn hóa nối liền Trường An (Trung Hoa) qua Trung Á, Ba Tư, Tiểu Á tới Địa Trung Hải suốt hơn 1.500 năm.',
    displayOrderOffset: 25,
    nodes: [
      {
        key: 'sr-m1',
        title: 'Khởi nguồn từ Trường An (Thời Hán)',
        description:
          'Thế kỷ II TCN, sứ giả Trương Khiên đi về Tây Vực mở đầu hành trình kết nối Trường An (Tây An ngày nay) với Trung Á.',
        dateText: 'Thế kỷ II TCN',
        year: -138,
        month: null,
        day: null,
        endYear: null,
        displayOrder: 1,
      },
      {
        key: 'sr-m2',
        title: 'Cửa ngõ ốc đảo Đôn Hoàng',
        description:
          'Đôn Hoàng là điểm phân nhánh Bắc – Nam quanh sa mạc Taklamakan, đồng thời là trung tâm Phật giáo rực rỡ với hang đá Mạc Cao.',
        dateText: 'Thế kỷ I – VII',
        year: 100,
        month: null,
        day: null,
        endYear: 700,
        displayOrder: 2,
      },
      {
        key: 'sr-m3',
        title: 'Trái tim Trung Á — Samarkand',
        description:
          'Samarkand là trạm trung chuyển giàu có nhất của người Sogdia, nơi trao đổi tơ lụa, giấy, gia vị và kỹ nghệ luyện kim giữa Đông và Tây.',
        dateText: 'Thế kỷ VII – XV',
        year: 700,
        month: null,
        day: null,
        endYear: 1400,
        displayOrder: 3,
      },
      {
        key: 'sr-m4',
        title: 'Baghdad & Constantinople — Cầu nối Hồi giáo và Byzantine',
        description:
          'Baghdad (trung tâm tri thức Abbasid) và Constantinople (thủ đô Byzantine) điều phối luồng hàng hóa từ phương Đông vào châu Âu.',
        dateText: 'Thế kỷ VIII – XIII',
        year: 762,
        month: null,
        day: null,
        endYear: 1258,
        displayOrder: 4,
      },
      {
        key: 'sr-m5',
        title: 'Venice & Thị trường Địa Trung Hải',
        description:
          'Các thương nhân Venice (như gia đình Marco Polo) tiếp nhận hàng hóa phương Đông để phân phối khắp châu Âu, thúc đẩy thời kỳ Phục Hưng.',
        dateText: 'Thế kỷ XIII – XV',
        year: 1271,
        month: null,
        day: null,
        endYear: 1453,
        displayOrder: 5,
      },
    ],
    territories: [
      {
        id: 'sr-zone-east',
        name: 'Đầu mối Đông Á',
        subtitle: 'Trung Hoa — khởi nguồn tơ lụa, giấy và gốm sứ',
        boundaryScope: 'WORLD',
        boundaryIds: ['world-chn'],
        strokeColor: '#92400E',
        fillColor: '#D97706',
        fillOpacity: 0.18,
        dashed: false,
        startYear: -138,
        endYear: 1453,
        labelLat: 35.0,
        labelLng: 103.0,
        sourceText: SRC_SILK_ROAD,
        nodeKey: 'sr-m1',
      },
      {
        id: 'sr-zone-central',
        name: 'Hành lang Trung Á & Ba Tư',
        subtitle: 'Uzbekistan · Kazakhstan · Iran · Iraq',
        boundaryScope: 'WORLD',
        boundaryIds: ['world-uzb', 'world-kaz', 'world-irn', 'world-irq'],
        strokeColor: '#0F766E',
        fillColor: '#14B8A6',
        fillOpacity: 0.2,
        dashed: false,
        startYear: 100,
        endYear: 1453,
        labelLat: 40.0,
        labelLng: 60.0,
        sourceText: SRC_SILK_ROAD,
        nodeKey: 'sr-m3',
      },
      {
        id: 'sr-zone-west',
        name: 'Cửa ngõ Địa Trung Hải',
        subtitle: 'Thổ Nhĩ Kỳ (Byzantine) · Ý (Venice)',
        boundaryScope: 'WORLD',
        boundaryIds: ['world-tur', 'world-ita'],
        strokeColor: '#7F1D1D',
        fillColor: '#B91C2E',
        fillOpacity: 0.2,
        dashed: false,
        startYear: 762,
        endYear: 1453,
        labelLat: 40.5,
        labelLng: 25.0,
        sourceText: SRC_SILK_ROAD,
        nodeKey: 'sr-m5',
      },
    ],
    pins: [
      {
        slug: 'sr-truong-an',
        title: 'Trường An (Tây An)',
        summary: 'Điểm xuất phát phía Đông của Con đường Tơ lụa dưới các triều Hán và Đường.',
        latitude: 34.3416,
        longitude: 108.9398,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'sr-m1',
        articleKeywords: ['truong an', 'to lua', 'truong khien'],
        sourceText: SRC_SILK_ROAD,
        precision: 'EXACT',
        roleLabel: 'Đầu mối phía Đông',
        timeLabel: 'Thế kỷ II TCN – X',
      },
      {
        slug: 'sr-don-hoang',
        title: 'Đôn Hoàng (Hang Mạc Cao)',
        summary: 'Ốc đảo cửa ngõ nối đồng bằng Trung Hoa với sa mạc Trung Á, nơi giao thoa nghệ thuật Phật giáo Á – Âu.',
        latitude: 40.1421,
        longitude: 94.662,
        pinKind: HistoricalMapPinKind.HERITAGE,
        nodeKey: 'sr-m2',
        articleKeywords: ['don hoang', 'mac cao', 'to lua'],
        sourceText: SRC_SILK_ROAD,
        precision: 'EXACT',
        roleLabel: 'Cửa ngõ ốc đảo sa mạc',
        timeLabel: 'Thế kỷ I – VII',
      },
      {
        slug: 'sr-samarkand',
        title: 'Samarkand',
        summary: 'Kinh đô thương mại lừng danh Trung Á — nơi truyền bá kỹ thuật làm giấy từ phương Đông sang thế giới Hồi giáo và châu Âu.',
        latitude: 39.6542,
        longitude: 66.9597,
        pinKind: HistoricalMapPinKind.LANDMARK,
        nodeKey: 'sr-m3',
        articleKeywords: ['samarkand', 'to lua'],
        sourceText: SRC_SILK_ROAD,
        precision: 'EXACT',
        roleLabel: 'Trạm trung chuyển Trung Á',
        timeLabel: 'Thế kỷ VII – XV',
      },
      {
        slug: 'sr-baghdad',
        title: 'Baghdad',
        summary: 'Kinh đô triều Abbasid và "Ngôi nhà Trí tuệ", điểm gặp gỡ của thương nhân, thiên văn học và y học Á – Âu.',
        latitude: 33.3152,
        longitude: 44.3661,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'sr-m4',
        articleKeywords: ['baghdad', 'abbasid', 'hoi giao'],
        sourceText: SRC_SILK_ROAD,
        precision: 'EXACT',
        roleLabel: 'Trung tâm tri thức & thương mại Tây Á',
        timeLabel: 'Thế kỷ VIII – XIII',
      },
      {
        slug: 'sr-constantinople',
        title: 'Constantinople (Istanbul)',
        summary: 'Nút giao lục địa Á – Âu kiểm soát dòng chảy tơ lụa từ Trung Á và Ba Tư sang Địa Trung Hải.',
        latitude: 41.0082,
        longitude: 28.9784,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'sr-m4',
        articleKeywords: ['constantinople', 'byzantine'],
        sourceText: SRC_SILK_ROAD,
        precision: 'EXACT',
        roleLabel: 'Cầu nối Á – Âu',
        timeLabel: 'Thế kỷ IV – XV',
      },
      {
        slug: 'sr-venice',
        title: 'Venice',
        summary: 'Cộng hòa thương cảng hàng hải giàu có bậc nhất châu Âu, quê hương nhà thám hiểm Marco Polo.',
        latitude: 45.4408,
        longitude: 12.3155,
        pinKind: HistoricalMapPinKind.HERITAGE,
        nodeKey: 'sr-m5',
        articleKeywords: ['venice', 'marco polo', 'to lua'],
        sourceText: SRC_SILK_ROAD,
        precision: 'EXACT',
        roleLabel: 'Đầu mối phân phối châu Âu',
        timeLabel: 'Thế kỷ XIII – XV',
      },
    ],
    routes: [
      {
        id: 'sr-r1',
        fromPinSlug: 'sr-truong-an',
        toPinSlug: 'sr-don-hoang',
        style: 'TRADE',
        color: '#D97706',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Hành lang Hà Tây',
        nodeKey: 'sr-m2',
      },
      {
        id: 'sr-r2',
        fromPinSlug: 'sr-don-hoang',
        toPinSlug: 'sr-samarkand',
        style: 'TRADE',
        color: '#D97706',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Vượt Taklamakan sang Trung Á',
        nodeKey: 'sr-m3',
      },
      {
        id: 'sr-r3',
        fromPinSlug: 'sr-samarkand',
        toPinSlug: 'sr-baghdad',
        style: 'TRADE',
        color: '#B45309',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Nhánh Ba Tư về Baghdad',
        nodeKey: 'sr-m4',
      },
      {
        id: 'sr-r4',
        fromPinSlug: 'sr-baghdad',
        toPinSlug: 'sr-constantinople',
        style: 'TRADE',
        color: '#B45309',
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Xuyên Tiểu Á đến Constantinople',
        nodeKey: 'sr-m4',
      },
      {
        id: 'sr-r5',
        fromPinSlug: 'sr-constantinople',
        toPinSlug: 'sr-venice',
        style: 'TRADE',
        color: '#0F766E',
        linePattern: 'DASHED',
        animated: true,
        curved: true,
        label: 'Hải trình Địa Trung Hải về Venice',
        nodeKey: 'sr-m5',
      },
    ],
  },
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replaceAll('Đ', 'D')
    .toLowerCase();
}

async function resolveArticleIdsByKeywords(
  prisma: PrismaClient,
  topicId: string,
  keywords: readonly string[],
): Promise<string[]> {
  if (keywords.length === 0) return [];
  const candidates = await prisma.article.findMany({
    where: { topicId, status: ContentStatus.PUBLISHED },
    select: { id: true, title: true, slug: true },
    take: 80,
  });
  const normKeywords = keywords.map(normalizeText);
  const matched = candidates.filter((a) => {
    const hay = normalizeText(`${a.title} ${a.slug}`);
    return normKeywords.some((kw) => hay.includes(kw));
  });
  return matched.slice(0, 3).map((m) => m.id);
}

async function seedOneMap(
  prisma: PrismaClient,
  bp: MapTimelineBlueprint,
): Promise<void> {
  const topic = await prisma.topic.findUnique({
    where: { slug: bp.topicSlug },
    select: {
      id: true,
      timelines: {
        where: { slug: { not: bp.timelineSlug } },
        orderBy: { displayOrder: 'asc' },
        select: { displayOrder: true },
        take: 1,
      },
    },
  });
  if (!topic) {
    throw new Error(`Không tìm thấy Topic slug="${bp.topicSlug}" cho ${bp.key}`);
  }

  const baseOrder = topic.timelines[0]?.displayOrder ?? 100;
  const targetOrder = baseOrder + bp.displayOrderOffset;

  const timeline = await prisma.timeline.upsert({
    where: { slug: bp.timelineSlug },
    create: {
      slug: bp.timelineSlug,
      title: bp.timelineTitle,
      description: bp.timelineDescription,
      topicId: topic.id,
      status: ContentStatus.PUBLISHED,
      displayOrder: targetOrder,
    },
    update: {
      title: bp.timelineTitle,
      description: bp.timelineDescription,
      topicId: topic.id,
      status: ContentStatus.PUBLISHED,
      displayOrder: targetOrder,
    },
    select: { id: true, slug: true, topicId: true },
  });

  // Upsert nodes
  const existingNodes = await prisma.timelineNode.findMany({
    where: { timelineId: timeline.id },
    select: { id: true, title: true },
  });
  const existingByTitle = new Map(existingNodes.map((n) => [n.title, n.id]));
  const wantedTitles = new Set(bp.nodes.map((n) => n.title));
  const staleIds = existingNodes
    .filter((n) => !wantedTitles.has(n.title))
    .map((n) => n.id);
  if (staleIds.length > 0) {
    await prisma.timelineNode.deleteMany({ where: { id: { in: staleIds } } });
  }

  const nodeIdByKey = new Map<string, string>();
  for (const nb of bp.nodes) {
    const existingId = existingByTitle.get(nb.title);
    if (existingId) {
      await prisma.timelineNode.update({
        where: { id: existingId },
        data: {
          description: nb.description,
          dateText: nb.dateText,
          year: nb.year,
          month: nb.month,
          day: nb.day,
          endYear: nb.endYear,
          displayOrder: nb.displayOrder,
        },
      });
      nodeIdByKey.set(nb.key, existingId);
    } else {
      const created = await prisma.timelineNode.create({
        data: {
          timelineId: timeline.id,
          title: nb.title,
          description: nb.description,
          dateText: nb.dateText,
          year: nb.year,
          month: nb.month,
          day: nb.day,
          endYear: nb.endYear,
          displayOrder: nb.displayOrder,
        },
        select: { id: true },
      });
      nodeIdByKey.set(nb.key, created.id);
    }
  }

  // Upsert pins
  const wantedPinSlugs = bp.pins.map((p) => p.slug);
  await prisma.historicalMapPin.deleteMany({
    where: { timelineId: timeline.id, slug: { notIn: wantedPinSlugs } },
  });

  const pinIdBySlug = new Map<string, string>();
  let totalLinkedArticles = 0;

  for (let i = 0; i < bp.pins.length; i += 1) {
    const pin = bp.pins[i];
    const timelineNodeId = nodeIdByKey.get(pin.nodeKey) ?? null;
    const articleIds = await resolveArticleIdsByKeywords(
      prisma,
      topic.id,
      pin.articleKeywords,
    );
    totalLinkedArticles += articleIds.length;

    const metadataObj: Record<string, unknown> = {
      sourceText: pin.sourceText,
      precision: pin.precision,
      roleLabel: pin.roleLabel,
      timeLabel: pin.timeLabel,
    };
    if (articleIds.length > 0) {
      metadataObj.articleIds = articleIds;
    }

    const upserted = await prisma.historicalMapPin.upsert({
      where: { slug: pin.slug },
      create: {
        slug: pin.slug,
        title: pin.title,
        summary: pin.summary,
        latitude: pin.latitude,
        longitude: pin.longitude,
        pinKind: pin.pinKind,
        topicId: topic.id,
        timelineId: timeline.id,
        timelineNodeId,
        articleId: articleIds[0] ?? null,
        isPublished: true,
        displayOrder: i + 1,
        metadata: JSON.parse(
          JSON.stringify(metadataObj),
        ) as Prisma.InputJsonValue,
      },
      update: {
        title: pin.title,
        summary: pin.summary,
        latitude: pin.latitude,
        longitude: pin.longitude,
        pinKind: pin.pinKind,
        topicId: topic.id,
        timelineId: timeline.id,
        timelineNodeId,
        articleId: articleIds[0] ?? null,
        isPublished: true,
        displayOrder: i + 1,
        metadata: JSON.parse(
          JSON.stringify(metadataObj),
        ) as Prisma.InputJsonValue,
      },
      select: { id: true, slug: true },
    });
    pinIdBySlug.set(upserted.slug, upserted.id);
  }

  // Territories
  const territoriesPayload = bp.territories.map((tb) => {
    const base: Record<string, unknown> = {
      id: tb.id,
      name: tb.name,
      subtitle: tb.subtitle,
      boundaryScope: tb.boundaryScope,
      boundaryIds: [...tb.boundaryIds],
      geoJson: null,
      strokeColor: tb.strokeColor,
      fillColor: tb.fillColor,
      fillOpacity: tb.fillOpacity,
      dashed: tb.dashed,
      startYear: tb.startYear,
      endYear: tb.endYear,
      labelLat: tb.labelLat,
      labelLng: tb.labelLng,
      sourceText: tb.sourceText,
      timelineNodeId: nodeIdByKey.get(tb.nodeKey) ?? null,
    };
    if (tb.areaKm2 !== undefined) base.areaKm2 = tb.areaKm2;
    if (tb.adminCenter !== undefined) base.adminCenter = tb.adminCenter;
    if (tb.changeNote !== undefined) base.changeNote = tb.changeNote;
    return base;
  });

  // Routes
  const routesPayload = bp.routes.map((rb) => {
    const fromPinId = pinIdBySlug.get(rb.fromPinSlug);
    const toPinId = pinIdBySlug.get(rb.toPinSlug);
    if (!fromPinId || !toPinId) {
      throw new Error(`[${bp.key}] Thiếu ghim cho route ${rb.id}`);
    }
    return {
      id: rb.id,
      fromPinId,
      toPinId,
      style: rb.style,
      color: rb.color,
      linePattern: rb.linePattern,
      animated: rb.animated,
      label: rb.label,
      curved: rb.curved,
      timelineNodeId: nodeIdByKey.get(rb.nodeKey) ?? null,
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

  console.log(
    `[${bp.key}] timeline=${timeline.slug} | nodes=${bp.nodes.length} | pins=${bp.pins.length} | territories=${territoriesPayload.length} | routes=${routesPayload.length} | articleLinks=${totalLinkedArticles}`,
  );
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
    for (const bp of MAP_BLUEPRINTS) {
      await seedOneMap(prisma, bp);
    }
    console.log('Done: seed-diverse-historical-maps completed cleanly.');
  } finally {
    await prisma.$disconnect();
  }
}

void main();
