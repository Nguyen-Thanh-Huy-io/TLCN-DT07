/**
 * Seed idempotent bản đồ lịch sử chuyên biệt cho 3 chiến dịch lớn & dọn dẹp dữ liệu cũ:
 * 1. Cleanup (idempotent):
 *    - Hoán đổi displayOrder nhóm Phú Thọ để `lich-su-phu-tho` (49 mốc) đứng TRƯỚC
 *      `bien-dong-dia-gioi-phu-tho` (4 mốc) trên `/dong-thoi-gian`.
 *    - Xóa bản ghi thử nghiệm `test-cms-ban-do-nhieu-dia-diem` CHỈ KHI status === DRAFT.
 *    - Gỡ các ghim/tuyến gắn nhầm trên 3 dòng thời gian tổng (`khang-chien-chong-phap-1945-1954`,
 *      `khang-chien-chong-my-1954-1975`, `ba-lan-khang-chien-chong-nguyen-mong`).
 * 2. Tạo/upsert 3 Dòng thời gian chiến dịch chuyên biệt (mô hình 1-N dưới cùng `topicId`,
 *    `displayOrder` lớn hơn dòng tổng để không cướp tab mặc định trên `/dong-thoi-gian`),
 *    MỖI chiến dịch gồm **5 mốc diễn tiến**, **100% mốc đều có ghim + vùng ranh giới chuẩn
 *    (`boundaryScope: 'VIETNAM'`, `boundaryIds` từ `vietnam-provinces.geojson`) + mũi tên**.
 *
 * Chạy tại backend/:
 *   npx ts-node prisma/seeds/seed-major-campaigns-map.ts
 */

import 'dotenv/config';
import {
  ContentStatus,
  HistoricalMapPinKind,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const PHU_THO_MAIN_SLUG = 'lich-su-phu-tho';
const PHU_THO_BOUNDARY_SLUG = 'bien-dong-dia-gioi-phu-tho';
const TEST_CMS_SLUG = 'test-cms-ban-do-nhieu-dia-diem';

const SOURCE_DBP =
  'Lịch sử Việt Nam, tập 11 (1951–1954), Viện Sử học; Tổng kết Chiến dịch Điện Biên Phủ — Viện Lịch sử Quân sự Việt Nam.';
const SOURCE_HCM_1975 =
  'Lịch sử Việt Nam, tập 14 (1969–1975), Viện Sử học; Tổng kết Chiến dịch Hồ Chí Minh (1975) — Bộ Quốc phòng.';
const SOURCE_NGUYEN_MONG =
  'Đại Việt sử ký toàn thư (Bản kỷ, quyển 5); Lịch sử Việt Nam, tập 2 — Viện Sử học; Cuộc kháng chiến chống xâm lược Nguyên Mông thế kỷ XIII (Hà Văn Tấn – Phạm Thị Tâm).';

const ROUTE_COLORS = {
  redDeep: '#7F1D1D',
  redDark: '#991B1B',
  redPrimary: '#B91C2E',
  redBright: '#DC2626',
  amber: '#D97706',
  teal: '#0F766E',
  slate: '#475569',
} as const;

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
}

interface PinMetadataBlueprint {
  readonly sourceText: string;
  readonly precision: 'EXACT' | 'APPROXIMATE';
  readonly roleLabel: string;
  readonly timeLabel: string;
}

interface PinBlueprint {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly pinKind: HistoricalMapPinKind;
  readonly nodeKey: string;
  readonly articleSlugs: readonly string[];
  readonly metadata: PinMetadataBlueprint;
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

interface CampaignBlueprint {
  readonly key: string;
  readonly parentTimelineSlug: string;
  readonly timelineSlug: string;
  readonly timelineTitle: string;
  readonly timelineDescription: string;
  readonly displayOrderOffset: number;
  readonly nodes: readonly NodeBlueprint[];
  readonly territories: readonly TerritoryBlueprint[];
  readonly pins: readonly PinBlueprint[];
  readonly routes: readonly RouteBlueprint[];
}

const CAMPAIGN_BLUEPRINTS: readonly CampaignBlueprint[] = [
  // =========================================================================
  // 1. CHIẾN DỊCH ĐIỆN BIÊN PHỦ (1954) — 5 mốc, 9 ghim, 5 vùng, 7 mũi tên
  // =========================================================================
  {
    key: 'DIEN_BIEN_PHU_1954',
    parentTimelineSlug: 'khang-chien-chong-phap-1945-1954',
    timelineSlug: 'chien-dich-dien-bien-phu-1954',
    timelineTitle: 'Chiến dịch Điện Biên Phủ (1954)',
    timelineDescription:
      'Diễn biến 56 ngày đêm (13/3 – 7/5/1954) qua 3 đợt tiến công của Quân đội Nhân dân Việt Nam đập tan tập đoàn cứ điểm Điện Biên Phủ.',
    displayOrderOffset: 20,
    nodes: [
      {
        key: 'dbp-m1',
        title: 'Chuẩn bị chiến dịch & Sở chỉ huy Mường Phăng',
        description:
          'Cuối tháng 1/1954, Đại tướng Võ Nguyên Giáp và Bộ Chỉ huy đóng tại Mường Phăng quyết định chuyển phương châm từ "đánh nhanh, giải quyết nhanh" sang "đánh chắc, tiến chắc", xây dựng trận địa pháo và tuyến hậu cần trên toàn vùng Tây Bắc.',
        dateText: '31/1 – 12/3/1954',
        year: 1954,
        month: 1,
        day: 31,
        endYear: 1954,
        displayOrder: 1,
      },
      {
        key: 'dbp-m2',
        title: 'Đợt 1: Phá vỡ phân khu Bắc (Him Lam – Độc Lập – Bản Kéo)',
        description:
          'Từ chiều 13/3 đến 17/3/1954, ta tiêu diệt cứ điểm Him Lam và Độc Lập, bức hàng Bản Kéo, đập tan toàn bộ phân khu Bắc và mở toang cửa ngõ tiến vào lòng chảo Mường Thanh.',
        dateText: '13 – 17/3/1954',
        year: 1954,
        month: 3,
        day: 13,
        endYear: 1954,
        displayOrder: 2,
      },
      {
        key: 'dbp-m3',
        title: 'Đợt 2: Dãy cao điểm phía Đông & Cắt đứt sân bay Mường Thanh',
        description:
          'Từ 30/3 đến 30/4/1954, ta đánh chiếm các cao điểm then chốt phía Đông (đồi C1, nửa đồi A1) đồng thời đào giao thông hào lấn dùi cắt đứt hoàn toàn sân bay Mường Thanh ngày 23/4.',
        dateText: '30/3 – 30/4/1954',
        year: 1954,
        month: 3,
        day: 30,
        endYear: 1954,
        displayOrder: 3,
      },
      {
        key: 'dbp-m4',
        title: 'Đợt 3: Làm chủ đồi A1 & Bắt sống tướng De Castries',
        description:
          'Tối 6/5/1954, khối bộc phá 960 kg nổ trên đồi A1 mở đường tổng công kích. 17h30 ngày 7/5/1954, ta bắt sống tướng Christian de Castries cùng toàn bộ Bộ Tham mưu tại hầm chỉ huy Mường Thanh.',
        dateText: '1 – 7/5/1954',
        year: 1954,
        month: 5,
        day: 7,
        endYear: 1954,
        displayOrder: 4,
      },
      {
        key: 'dbp-m5',
        title: 'Bức hàng phân khu Nam Hồng Cúm — Toàn thắng',
        description:
          'Đêm 7/5/1954, quân Pháp ở phân khu Nam Hồng Cúm tháo chạy sang Lào nhưng bị Đại đoàn 304 bao vây bắt gọn, kết thúc trọn vẹn 56 ngày đêm lịch sử.',
        dateText: 'Đêm 7/5/1954',
        year: 1954,
        month: 5,
        day: 7,
        endYear: 1954,
        displayOrder: 5,
      },
    ],
    territories: [
      {
        id: 'dbp-zone-m1',
        name: 'Địa bàn Điện Biên & Hậu phương Tây Bắc',
        subtitle: 'Khu vực tập kết lực lượng và tuyến tiếp vận',
        boundaryIds: ['vietnam-dienbien', 'vietnam-laichau', 'vietnam-sonla'],
        strokeColor: '#92400E',
        fillColor: '#D97706',
        fillOpacity: 0.2,
        dashed: true,
        startYear: 1954,
        endYear: 1954,
        labelLat: 21.55,
        labelLng: 103.4,
        sourceText: SOURCE_DBP,
        nodeKey: 'dbp-m1',
      },
    ],
    pins: [
      {
        slug: 'dbp-1954-muong-phang',
        title: 'Sở chỉ huy Chiến dịch — Mường Phăng',
        summary:
          'Từ ngày 31/1/1954, Sở chỉ huy Chiến dịch đóng trong rừng Mường Phăng. Tại đây Đại tướng Võ Nguyên Giáp và Bộ Chỉ huy quyết định chuyển từ "đánh nhanh, giải quyết nhanh" sang "đánh chắc, tiến chắc".',
        latitude: 21.4488,
        longitude: 103.1337,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'dbp-m1',
        articleSlugs: [
          'dai-tuong-vo-nguyen-giap-va-quyet-dinh-thay-doi-phuong-cham-dien-bien-phu',
          'chien-dich-dien-bien-phu-1954-toan-canh',
          'cong-tac-hau-can-chien-dich-dien-bien-phu',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'EXACT',
          roleLabel: 'Sở chỉ huy Chiến dịch',
          timeLabel: '31/1 – 15/5/1954',
        },
      },
      {
        slug: 'dbp-1954-him-lam',
        title: 'Cứ điểm Him Lam (Béatrice)',
        summary:
          '17h05 ngày 13/3/1954, pháo binh ta nổ súng mở màn Đợt 1 vào cứ điểm Him Lam — lá chắn thép phía Đông Bắc. Đến rạng sáng 14/3, Đại đoàn 312 làm chủ hoàn toàn Him Lam.',
        latitude: 21.4046,
        longitude: 103.0355,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'dbp-m2',
        articleSlugs: [
          'dot-1-chien-dich-dien-bien-phu-him-lam-doc-lap-ban-keo',
          'he-thong-phong-ngu-tap-doan-cu-diem-dien-bien-phu',
          'xay-dung-tran-dia-phap-binh-dien-bien-phu',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'EXACT',
          roleLabel: 'Mở màn Đợt 1 tiến công',
          timeLabel: '13/3/1954 (Đợt 1)',
        },
      },
      {
        slug: 'dbp-1954-doc-lap',
        title: 'Cứ điểm Độc Lập (Gabrielle)',
        summary:
          'Đêm 14 rạng sáng 15/3/1954, Đại đoàn 308 và 312 tiến công tiêu diệt hoàn toàn cứ điểm Độc Lập trên tuyến phòng thủ phía Bắc, đánh bại đợt phản kích có xe tăng của Pháp.',
        latitude: 21.4292,
        longitude: 103.017,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'dbp-m2',
        articleSlugs: [
          'dot-1-chien-dich-dien-bien-phu-him-lam-doc-lap-ban-keo',
          'xay-dung-tran-dia-phap-binh-dien-bien-phu',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'EXACT',
          roleLabel: 'Đợt 1 · Phân khu Bắc',
          timeLabel: '14 – 15/3/1954 (Đợt 1)',
        },
      },
      {
        slug: 'dbp-1954-ban-keo',
        title: 'Cứ điểm Bản Kéo (Anne-Marie)',
        summary:
          'Bị cô lập sau khi Him Lam và Độc Lập thất thủ, ngày 17/3/1954 quân đồn trú tại Bản Kéo tan rã và ra hàng. Ta đập tan toàn bộ phân khu Bắc chỉ sau 5 ngày mở màn chiến dịch.',
        latitude: 21.4167,
        longitude: 103.0017,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'dbp-m2',
        articleSlugs: [
          'dot-1-chien-dich-dien-bien-phu-him-lam-doc-lap-ban-keo',
          'chien-dich-dien-bien-phu-1954-toan-canh',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'APPROXIMATE',
          roleLabel: 'Đợt 1 · Bức hàng phân khu Bắc',
          timeLabel: '17/3/1954 (Đợt 1)',
        },
      },
      {
        slug: 'dbp-1954-doi-c1',
        title: 'Đồi C1 (Éliane 1)',
        summary:
          'Mở màn Đợt 2 tối 30/3/1954, ta đánh chiếm nửa phía Đông đồi C1. Hai bên giành giật quyết liệt từng mét giao thông hào cho tới ngày 1/5/1954 mới giải phóng hoàn toàn.',
        latitude: 21.391,
        longitude: 103.0252,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'dbp-m3',
        articleSlugs: [
          'dot-2-chien-dich-dien-bien-phu-cao-diem-phia-dong',
          'chien-dich-dien-bien-phu-1954-toan-canh',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'EXACT',
          roleLabel: 'Đợt 2 · Cao điểm phía Đông',
          timeLabel: '30/3 – 1/5/1954 (Đợt 2–3)',
        },
      },
      {
        slug: 'dbp-1954-doi-a1',
        title: 'Đồi A1 (Éliane 2)',
        summary:
          '"Chìa khóa vàng" bảo vệ trực tiếp khu trung tâm Mường Thanh. Sau 39 ngày đêm giành giật đẫm máu, tối 6/5/1954 ta kích nổ khối bộc phá 960 kg và làm chủ hoàn toàn đồi A1.',
        latitude: 21.3849,
        longitude: 103.0226,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'dbp-m3',
        articleSlugs: [
          'tran-chien-dau-tren-doi-a1-chia-khoa-vang-dien-bien-phu',
          'dot-2-chien-dich-dien-bien-phu-cao-diem-phia-dong',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'EXACT',
          roleLabel: 'Chìa khóa phòng ngự phía Đông',
          timeLabel: '30/3 – 6/5/1954 (Đợt 2–3)',
        },
      },
      {
        slug: 'dbp-1954-san-bay-muong-thanh',
        title: 'Sân bay Mường Thanh',
        summary:
          'Mạch máu tiếp tế đường không duy nhất của tập đoàn cứ điểm Pháp. Bằng chiến thuật đào hào lấn dùi, ngày 23/4/1954 ta cắt đứt hoàn toàn đường băng, bóp nghẹt vòng vây.',
        latitude: 21.3972,
        longitude: 103.0079,
        pinKind: HistoricalMapPinKind.LANDMARK,
        nodeKey: 'dbp-m3',
        articleSlugs: [
          'he-thong-phong-ngu-tap-doan-cu-diem-dien-bien-phu',
          'dot-2-chien-dich-dien-bien-phu-cao-diem-phia-dong',
          'ky-tich-xe-dap-tho-trong-chien-dich-dien-bien-phu',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'EXACT',
          roleLabel: 'Đợt 2 · Cắt đứt tiếp tế không vận',
          timeLabel: '23/4/1954 (Đợt 2)',
        },
      },
      {
        slug: 'dbp-1954-ham-de-castries',
        title: 'Hầm chỉ huy De Castries (Đờ Cát)',
        summary:
          '17h30 ngày 7/5/1954, tổ xung kích Đại đoàn 312 do Tạ Quốc Luật dẫn đầu bắt sống Thiếu tướng Christian de Castries cùng toàn bộ Bộ Tham mưu, lá cờ "Quyết chiến Quyết thắng" tung bay trên nóc hầm.',
        latitude: 21.3879,
        longitude: 103.0144,
        pinKind: HistoricalMapPinKind.HERITAGE,
        nodeKey: 'dbp-m4',
        articleSlugs: [
          'bat-song-tuong-de-castries-va-bo-tham-muu-tap-doan-cu-diem',
          'chien-dich-dien-bien-phu-1954-toan-canh',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'EXACT',
          roleLabel: 'Đợt 3 · Bắt sống Bộ Tham mưu Pháp',
          timeLabel: '17h30 ngày 7/5/1954',
        },
      },
      {
        slug: 'dbp-1954-hong-cum',
        title: 'Phân khu Nam — Hồng Cúm (Isabelle)',
        summary:
          'Cụm cứ điểm phía Nam yểm trợ pháo binh cho Mường Thanh. Sau khi hầm Đờ Cát thất thủ, đêm 7/5/1954 quân Pháp ở Hồng Cúm tháo chạy sang Lào nhưng bị Đại đoàn 304 bao vây bắt gọn.',
        latitude: 21.3422,
        longitude: 103.0135,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'dbp-m5',
        articleSlugs: [
          'chien-dich-dien-bien-phu-1954-toan-canh',
          'he-thong-phong-ngu-tap-doan-cu-diem-dien-bien-phu',
        ],
        metadata: {
          sourceText: SOURCE_DBP,
          precision: 'APPROXIMATE',
          roleLabel: 'Đợt 3 · Kết thúc toàn chiến dịch',
          timeLabel: 'Đêm 7/5/1954',
        },
      },
    ],
    routes: [
      {
        id: 'dbp-route-muong-phang-him-lam',
        fromPinSlug: 'dbp-1954-muong-phang',
        toPinSlug: 'dbp-1954-him-lam',
        style: 'SEQUENCE',
        color: ROUTE_COLORS.slate,
        linePattern: 'DASHED',
        animated: false,
        curved: true,
        label: 'Chỉ đạo mở màn Đợt 1 (13/3/1954)',
        nodeKey: 'dbp-m2',
      },
      {
        id: 'dbp-route-him-lam-doc-lap',
        fromPinSlug: 'dbp-1954-him-lam',
        toPinSlug: 'dbp-1954-doc-lap',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redPrimary,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Đợt 1: Tiêu diệt Him Lam – Độc Lập (13–15/3)',
        nodeKey: 'dbp-m2',
      },
      {
        id: 'dbp-route-doc-lap-ban-keo',
        fromPinSlug: 'dbp-1954-doc-lap',
        toPinSlug: 'dbp-1954-ban-keo',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redPrimary,
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: 'Đợt 1: Bức hàng cứ điểm Bản Kéo (17/3)',
        nodeKey: 'dbp-m2',
      },
      {
        id: 'dbp-route-ban-keo-san-bay',
        fromPinSlug: 'dbp-1954-ban-keo',
        toPinSlug: 'dbp-1954-san-bay-muong-thanh',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redBright,
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: 'Đợt 2: Đào hào cắt đứt sân bay Mường Thanh',
        nodeKey: 'dbp-m3',
      },
      {
        id: 'dbp-route-c1-a1',
        fromPinSlug: 'dbp-1954-doi-c1',
        toPinSlug: 'dbp-1954-doi-a1',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redDark,
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: 'Đợt 2–3: Đánh chiếm cụm cao điểm phía Đông',
        nodeKey: 'dbp-m3',
      },
      {
        id: 'dbp-route-a1-de-castries',
        fromPinSlug: 'dbp-1954-doi-a1',
        toPinSlug: 'dbp-1954-ham-de-castries',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redDeep,
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: 'Đợt 3: Tổng công kích bắt sống De Castries (7/5)',
        nodeKey: 'dbp-m4',
      },
      {
        id: 'dbp-route-de-castries-hong-cum',
        fromPinSlug: 'dbp-1954-ham-de-castries',
        toPinSlug: 'dbp-1954-hong-cum',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redDark,
        linePattern: 'DASHED',
        animated: false,
        curved: false,
        label: 'Truy kích, bức hàng Phân khu Nam Hồng Cúm (đêm 7/5)',
        nodeKey: 'dbp-m5',
      },
    ],
  },

  // =========================================================================
  // 2. CHIẾN DỊCH HỒ CHÍ MINH (4/1975) — 5 mốc, 8 ghim, 5 vùng mở rộng, 7 mũi tên
  // =========================================================================
  {
    key: 'HO_CHI_MINH_1975',
    parentTimelineSlug: 'khang-chien-chong-my-1954-1975',
    timelineSlug: 'chien-dich-ho-chi-minh-1975',
    timelineTitle: 'Chiến dịch Hồ Chí Minh (4/1975)',
    timelineDescription:
      'Đòn quyết chiến chiến lược cuối cùng với 5 cánh quân hợp vây tiến thẳng vào nội đô Sài Gòn – Gia Định, giải phóng hoàn toàn miền Nam ngày 30/4/1975.',
    displayOrderOffset: 20,
    nodes: [
      {
        key: 'hcm-m1',
        title: 'Phá vỡ "cánh cửa thép" Xuân Lộc',
        description:
          'Từ 9 đến 21/4/1975, Quân đoàn 4 cùng lực lượng địa phương đánh tan tuyến phòng thủ vòng ngoài mạnh nhất phía Đông Sài Gòn tại Xuân Lộc, mở đường triển khai 5 cánh quân.',
        dateText: '9 – 21/4/1975',
        year: 1975,
        month: 4,
        day: 9,
        endYear: 1975,
        displayOrder: 1,
      },
      {
        key: 'hcm-m2',
        title: 'Mở màn chiến dịch: Tê liệt sân bay Tân Sơn Nhất & bao vây Đông – Đông Nam',
        description:
          'Từ 26 đến 28/4/1975, các hướng Đông (Biên Hòa) và Đông Nam (Long Thành – Nhơn Trạch) áp sát Sài Gòn; chiều 28/4 Phi đội Quyết Thắng ném bom làm tê liệt sân bay Tân Sơn Nhất.',
        dateText: '26 – 28/4/1975',
        year: 1975,
        month: 4,
        day: 26,
        endYear: 1975,
        displayOrder: 2,
      },
      {
        key: 'hcm-m3',
        title: 'Đột phá đồng loạt cửa ngõ Tây Bắc – Bắc – Tây Nam',
        description:
          'Ngày 29/4/1975, Quân đoàn 3 đánh chiếm căn cứ Đồng Dù (Củ Chi), Quân đoàn 1 áp sát Thủ Dầu Một – Lái Thiêu và Đoàn 232 vượt sông Vàm Cỏ Đông vào Long An – Bình Chánh.',
        dateText: '29/4/1975',
        year: 1975,
        month: 4,
        day: 29,
        endYear: 1975,
        displayOrder: 3,
      },
      {
        key: 'hcm-m4',
        title: 'Sáng 30/4: Năm cánh quân tổng công kích vào nội đô',
        description:
          'Rạng sáng 30/4/1975, 5 cánh quân đồng loạt vượt qua tuyến cầu và cửa ngõ đánh thẳng vào các mục tiêu đầu não: sân bay Tân Sơn Nhất, Bộ Tổng tham mưu, Biệt khu Thủ đô và Dinh Độc Lập.',
        dateText: 'Sáng 30/4/1975',
        year: 1975,
        month: 4,
        day: 30,
        endYear: 1975,
        displayOrder: 4,
      },
      {
        key: 'hcm-m5',
        title: '11h30 ngày 30/4: Cắm cờ trên Dinh Độc Lập — Toàn thắng',
        description:
          'Xe tăng 390 húc đổ cổng chính Dinh Độc Lập lúc 11h30 ngày 30/4/1975, nội các Dương Văn Minh đầu hàng vô điều kiện — non sông thu về một mối.',
        dateText: '11h30 ngày 30/4/1975',
        year: 1975,
        month: 4,
        day: 30,
        endYear: 1975,
        displayOrder: 5,
      },
    ],
    territories: [
      {
        id: 'hcm-zone-m1',
        name: 'Tuyến phòng thủ phía Đông (Xuân Lộc)',
        subtitle: 'Bàn đạp chiến lược của Quân đoàn 4',
        boundaryIds: ['vietnam-dongnai'],
        strokeColor: '#92400E',
        fillColor: '#D97706',
        fillOpacity: 0.22,
        dashed: false,
        startYear: 1975,
        endYear: 1975,
        labelLat: 11.1,
        labelLng: 107.2,
        sourceText: SOURCE_HCM_1975,
        nodeKey: 'hcm-m1',
      },
      {
        id: 'hcm-zone-m2',
        name: 'Hướng Đông & Đông Nam áp sát Sài Gòn',
        subtitle: 'Đồng Nai · Bà Rịa – Vũng Tàu',
        boundaryIds: ['vietnam-dongnai', 'vietnam-bariavtaubariavungtau'],
        strokeColor: '#991B1B',
        fillColor: '#DC2626',
        fillOpacity: 0.22,
        dashed: false,
        startYear: 1975,
        endYear: 1975,
        labelLat: 10.75,
        labelLng: 107.25,
        sourceText: SOURCE_HCM_1975,
        nodeKey: 'hcm-m2',
      },
      {
        id: 'hcm-zone-m3',
        name: 'Thế hợp vây 5 cánh quân quanh Sài Gòn',
        subtitle: 'Tây Ninh · Bình Dương · Long An · Đồng Nai',
        boundaryIds: [
          'vietnam-dongnai',
          'vietnam-bariavtaubariavungtau',
          'vietnam-binhduong',
          'vietnam-tayninh',
          'vietnam-longan',
        ],
        strokeColor: '#B91C2E',
        fillColor: '#EF4444',
        fillOpacity: 0.2,
        dashed: true,
        startYear: 1975,
        endYear: 1975,
        labelLat: 11.15,
        labelLng: 106.55,
        sourceText: SOURCE_HCM_1975,
        nodeKey: 'hcm-m3',
      },
      {
        id: 'hcm-zone-m4',
        name: 'Mặt trận nội đô Sài Gòn – Gia Định',
        subtitle: 'Năm hướng đồng loạt thọc sâu sáng 30/4',
        boundaryIds: [
          'vietnam-hochiminhcityhochiminh',
          'vietnam-dongnai',
          'vietnam-binhduong',
        ],
        strokeColor: '#7F1D1D',
        fillColor: '#B91C2E',
        fillOpacity: 0.25,
        dashed: false,
        startYear: 1975,
        endYear: 1975,
        labelLat: 10.85,
        labelLng: 106.8,
        sourceText: SOURCE_HCM_1975,
        nodeKey: 'hcm-m4',
      },
      {
        id: 'hcm-zone-m5',
        name: 'Giải phóng hoàn toàn Sài Gòn & Đông Nam Bộ',
        subtitle: 'Ngày 30/4/1975 — Thống nhất đất nước',
        boundaryIds: [
          'vietnam-hochiminhcityhochiminh',
          'vietnam-dongnai',
          'vietnam-bariavtaubariavungtau',
          'vietnam-binhduong',
          'vietnam-tayninh',
          'vietnam-longan',
        ],
        strokeColor: '#0F766E',
        fillColor: '#14B8A6',
        fillOpacity: 0.24,
        dashed: false,
        startYear: 1975,
        endYear: 1975,
        labelLat: 10.9,
        labelLng: 106.75,
        sourceText: SOURCE_HCM_1975,
        nodeKey: 'hcm-m5',
      },
    ],
    pins: [
      {
        slug: 'hcm-1975-xuan-loc',
        title: 'Xuân Lộc — "Cánh cửa thép" phía Đông',
        summary:
          'Từ 9 đến 21/4/1975, trận Xuân Lộc phá vỡ phòng tuyến bảo vệ vòng ngoài quan trọng nhất của quân đội Sài Gòn, tạo bàn đạp quyết định để Quân đoàn 4 và Quân đoàn 2 mở Chiến dịch Hồ Chí Minh.',
        latitude: 10.9299,
        longitude: 107.2435,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'hcm-m1',
        articleSlugs: [
          'tran-xuan-loc-1975',
          'tuyen-phong-thu-phan-rang-xuan-loc-tay-ninh-1975',
        ],
        metadata: {
          sourceText: SOURCE_HCM_1975,
          precision: 'APPROXIMATE',
          roleLabel: 'Phá tuyến phòng thủ vòng ngoài',
          timeLabel: '9 – 21/4/1975',
        },
      },
      {
        slug: 'hcm-1975-bien-hoa',
        title: 'Biên Hòa (Hướng Đông)',
        summary:
          'Quân đoàn 4 sau khi giải phóng Xuân Lộc tiếp tục đột phá tuyến phòng thủ Trảng Bom – Hố Nai – sân bay Biên Hòa, tiến công vào nội đô từ phía Đông.',
        latitude: 10.9574,
        longitude: 106.8427,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'hcm-m2',
        articleSlugs: [
          'tran-xuan-loc-1975',
          'chien-dich-ho-chi-minh-lich-su-1975',
        ],
        metadata: {
          sourceText: SOURCE_HCM_1975,
          precision: 'APPROXIMATE',
          roleLabel: 'Quân đoàn 4 · Hướng Đông',
          timeLabel: '26 – 30/4/1975',
        },
      },
      {
        slug: 'hcm-1975-long-thanh-nhon-trach',
        title: 'Long Thành – Nhơn Trạch (Hướng Đông Nam)',
        summary:
          'Quân đoàn 2 đập tan tuyến phòng thủ Long Thành – Nước Trong – Nhơn Trạch, vượt sông Đồng Nai và cầu Sài Gòn, tổ chức binh đoàn thọc sâu đánh thẳng vào Dinh Độc Lập.',
        latitude: 10.7429,
        longitude: 106.9061,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'hcm-m2',
        articleSlugs: [
          'dien-cua-bo-chinh-tri-chi-thi-tien-cong-sai-gon-29-4-1975',
          'chien-dich-ho-chi-minh-30-4-1975',
        ],
        metadata: {
          sourceText: SOURCE_HCM_1975,
          precision: 'APPROXIMATE',
          roleLabel: 'Quân đoàn 2 · Hướng Đông Nam',
          timeLabel: '26 – 30/4/1975',
        },
      },
      {
        slug: 'hcm-1975-cu-chi-dong-du',
        title: 'Củ Chi – Căn cứ Đồng Dù (Hướng Tây Bắc)',
        summary:
          'Mũi tiến công chủ yếu của Quân đoàn 3 đánh chiếm căn cứ Sư đoàn 25 quân đội Sài Gòn tại Đồng Dù (29/4/1975), mở toang cửa ngõ Tây Bắc tiến thẳng vào sân bay Tân Sơn Nhất.',
        latitude: 10.9746,
        longitude: 106.4945,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'hcm-m3',
        articleSlugs: [
          'ke-hoach-tien-cong-sai-gon-gia-dinh-22-4-1975',
          'chien-dich-ho-chi-minh-30-4-1975',
        ],
        metadata: {
          sourceText: SOURCE_HCM_1975,
          precision: 'APPROXIMATE',
          roleLabel: 'Quân đoàn 3 · Hướng Tây Bắc',
          timeLabel: '29 – 30/4/1975',
        },
      },
      {
        slug: 'hcm-1975-thu-dau-mot-lai-thieu',
        title: 'Thủ Dầu Một – Lái Thiêu (Hướng Bắc)',
        summary:
          'Quân đoàn 1 tiến công theo trục Quốc lộ 13, đập tan căn cứ Phú Lợi – Thủ Dầu Một và vượt Lái Thiêu, đánh chiếm Bộ Tư lệnh Thiết giáp cùng Bộ Tổng tham mưu ở phía Bắc Sài Gòn.',
        latitude: 10.9225,
        longitude: 106.6974,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'hcm-m3',
        articleSlugs: [
          'bo-chi-huy-chien-dich-sai-gon-gia-dinh-1975',
          'dien-cua-bo-chinh-tri-chi-thi-tien-cong-sai-gon-29-4-1975',
        ],
        metadata: {
          sourceText: SOURCE_HCM_1975,
          precision: 'APPROXIMATE',
          roleLabel: 'Quân đoàn 1 · Hướng Bắc',
          timeLabel: '29 – 30/4/1975',
        },
      },
      {
        slug: 'hcm-1975-long-an-binh-chanh',
        title: 'Long An – Bình Chánh (Hướng Tây Nam)',
        summary:
          'Đoàn 232 (tương đương Quân đoàn) vượt sông Vàm Cỏ Đông, cắt đứt Quốc lộ 4 qua Long An – Bình Chánh, thọc sâu đánh chiếm Biệt khu Thủ đô và Tổng nha Cảnh sát Sài Gòn.',
        latitude: 10.6746,
        longitude: 106.5653,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'hcm-m3',
        articleSlugs: [
          'ke-hoach-tien-cong-sai-gon-gia-dinh-22-4-1975',
          'chien-dich-ho-chi-minh-lich-su-1975',
        ],
        metadata: {
          sourceText: SOURCE_HCM_1975,
          precision: 'APPROXIMATE',
          roleLabel: 'Đoàn 232 · Hướng Tây Nam',
          timeLabel: '26 – 30/4/1975',
        },
      },
      {
        slug: 'hcm-1975-tan-son-nhat',
        title: 'Sân bay Tân Sơn Nhất',
        summary:
          'Chiều 28/4/1975, Phi đội Quyết Thắng ném bom làm tê liệt sân bay Tân Sơn Nhất. Sáng 30/4/1975, Quân đoàn 3 đột kích đánh chiếm sân bay và Bộ Tổng tham mưu quân đội Sài Gòn.',
        latitude: 10.8185,
        longitude: 106.6588,
        pinKind: HistoricalMapPinKind.LANDMARK,
        nodeKey: 'hcm-m4',
        articleSlugs: [
          'tran-nem-bom-san-bay-tan-son-nhat-28-4-1975',
          'chien-dich-ho-chi-minh-30-4-1975',
        ],
        metadata: {
          sourceText: SOURCE_HCM_1975,
          precision: 'EXACT',
          roleLabel: 'Mục tiêu chiến lược Tây Bắc',
          timeLabel: '28 – 30/4/1975',
        },
      },
      {
        slug: 'hcm-1975-dinh-doc-lap',
        title: 'Dinh Độc Lập, Sài Gòn',
        summary:
          '11h30 ngày 30/4/1975, xe tăng 390 húc đổ cổng chính Dinh Độc Lập, lá cờ cách mạng tung bay trên nóc dinh — đánh dấu 5 cánh quân hội tụ toàn thắng, non sông thống nhất.',
        latitude: 10.7769,
        longitude: 106.6953,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'hcm-m5',
        articleSlugs: [
          'xe-tang-390-huc-do-cong-dinh-doc-lap',
          'chien-dich-ho-chi-minh-30-4-1975',
          'chien-dich-ho-chi-minh-lich-su-1975',
        ],
        metadata: {
          sourceText: SOURCE_HCM_1975,
          precision: 'EXACT',
          roleLabel: 'Điểm hội tụ 5 cánh quân',
          timeLabel: '11h30 ngày 30/4/1975',
        },
      },
    ],
    routes: [
      {
        id: 'hcm-route-xuan-loc-bien-hoa',
        fromPinSlug: 'hcm-1975-xuan-loc',
        toPinSlug: 'hcm-1975-bien-hoa',
        style: 'ADVANCE',
        color: ROUTE_COLORS.amber,
        linePattern: 'DASHED',
        animated: true,
        curved: true,
        label: 'Chọc thủng "cánh cửa thép" Xuân Lộc (9–21/4)',
        nodeKey: 'hcm-m2',
      },
      {
        id: 'hcm-route-tay-bac-1',
        fromPinSlug: 'hcm-1975-cu-chi-dong-du',
        toPinSlug: 'hcm-1975-tan-son-nhat',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redPrimary,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Quân đoàn 3: Đột phá Tây Bắc đánh Tân Sơn Nhất',
        nodeKey: 'hcm-m4',
      },
      {
        id: 'hcm-route-tay-bac-2',
        fromPinSlug: 'hcm-1975-tan-son-nhat',
        toPinSlug: 'hcm-1975-dinh-doc-lap',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redDeep,
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: 'Hướng Tây Bắc tiến về trung tâm Sài Gòn',
        nodeKey: 'hcm-m4',
      },
      {
        id: 'hcm-route-bac',
        fromPinSlug: 'hcm-1975-thu-dau-mot-lai-thieu',
        toPinSlug: 'hcm-1975-dinh-doc-lap',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redBright,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Quân đoàn 1 (Hướng Bắc): Quốc lộ 13 về trung tâm',
        nodeKey: 'hcm-m4',
      },
      {
        id: 'hcm-route-dong',
        fromPinSlug: 'hcm-1975-bien-hoa',
        toPinSlug: 'hcm-1975-dinh-doc-lap',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redPrimary,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Quân đoàn 4 (Hướng Đông): Vượt cửa ngõ Biên Hòa',
        nodeKey: 'hcm-m4',
      },
      {
        id: 'hcm-route-dong-nam',
        fromPinSlug: 'hcm-1975-long-thanh-nhon-trach',
        toPinSlug: 'hcm-1975-dinh-doc-lap',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redDark,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Quân đoàn 2 (Đông Nam): Thọc sâu Dinh Độc Lập',
        nodeKey: 'hcm-m5',
      },
      {
        id: 'hcm-route-tay-nam',
        fromPinSlug: 'hcm-1975-long-an-binh-chanh',
        toPinSlug: 'hcm-1975-dinh-doc-lap',
        style: 'ADVANCE',
        color: ROUTE_COLORS.teal,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: 'Đoàn 232 (Tây Nam): Đánh chiếm Biệt khu Thủ đô',
        nodeKey: 'hcm-m5',
      },
    ],
  },

  // =========================================================================
  // 3. BA LẦN KHÁNG CHIẾN CHỐNG NGUYÊN MÔNG (1258–1288) — 5 mốc, 9 ghim, 5 vùng, 7 mũi tên
  // =========================================================================
  {
    key: 'NGUYEN_MONG_1258_1288',
    parentTimelineSlug: 'ba-lan-khang-chien-chong-nguyen-mong',
    timelineSlug: 'khang-chien-chong-nguyen-mong-1258-1288',
    timelineTitle: 'Bản đồ ba lần chống Nguyên Mông (1258–1288)',
    timelineDescription:
      'Hành trình kháng chiến và nghệ thuật phản công chiến lược nhà Trần từ Bình Lệ Nguyên – Đông Bộ Đầu (1258), Hàm Tử – Chương Dương (1285) đến Vân Đồn – Bạch Đằng (1288).',
    displayOrderOffset: 20,
    nodes: [
      {
        key: 'nm-m1',
        title: 'Lần 1 (1258): Bình Lệ Nguyên & Phản công Đông Bộ Đầu',
        description:
          'Tháng 1/1258, quân Trần chặn địch tại Bình Lệ Nguyên rồi rút lui "vườn không nhà trống", sau đó bất ngờ phản công tại Đông Bộ Đầu ngày 29/1 giải phóng kinh thành Thăng Long.',
        dateText: 'Tháng 1/1258',
        year: 1258,
        month: 1,
        day: 17,
        endYear: 1258,
        displayOrder: 1,
      },
      {
        key: 'nm-m2',
        title: 'Lần 2 (2/1285): Rút lui chiến thuật Vạn Kiếp',
        description:
          'Trước thế giặc mạnh đầu năm 1285, Hưng Đạo Vương Trần Quốc Tuấn chủ động rút đại bản doanh khỏi Vạn Kiếp – Lục Đầu Giang, bảo toàn chủ lực chờ thời cơ phản công.',
        dateText: 'Tháng 2/1285',
        year: 1285,
        month: 2,
        day: null,
        endYear: 1285,
        displayOrder: 2,
      },
      {
        key: 'nm-m3',
        title: 'Lần 2 (4–5/1285): Đại thắng Tây Kết – Hàm Tử – Chương Dương',
        description:
          'Mùa hè 1285, quân Trần tổng phản công dọc sông Hồng, lần lượt đánh tan quân Nguyên tại Hàm Tử, Chương Dương, Tây Kết, diệt tướng Toa Đô và giải phóng Thăng Long.',
        dateText: 'Tháng 4 – 5/1285',
        year: 1285,
        month: 4,
        day: null,
        endYear: 1285,
        displayOrder: 3,
      },
      {
        key: 'nm-m4',
        title: 'Lần 3 (Đầu 1288): Chiến thắng Vân Đồn diệt đoàn thuyền lương',
        description:
          'Nhân Huệ Vương Trần Khánh Dư phục kích đánh chìm đoàn thuyền lương Trương Văn Hổ tại vùng biển Vân Đồn, đẩy đại quân Thoát Hoan vào cảnh tuyệt lương.',
        dateText: 'Đầu năm 1288',
        year: 1288,
        month: 1,
        day: null,
        endYear: 1288,
        displayOrder: 4,
      },
      {
        key: 'nm-m5',
        title: 'Lần 3 (4/1288): Quyết chiến Bạch Đằng & Truy kích ải Nội Bàng',
        description:
          'Ngày 9/4/1288, trận địa cọc ngầm sông Bạch Đằng tiêu diệt gọn hạm đội Ô Mã Nhi – Phàn Tiếp; trên đường bộ, quân Trần tiếp tục truy kích Thoát Hoan tại cửa ải Nội Bàng.',
        dateText: 'Tháng 4/1288',
        year: 1288,
        month: 4,
        day: 9,
        endYear: 1288,
        displayOrder: 5,
      },
    ],
    territories: [
      {
        id: 'nm-zone-1258',
        name: 'Chiến trường Lần 1 (1258)',
        subtitle: 'Tam Đới – Thăng Long (Phú Thọ · Vĩnh Phúc · Hà Nội)',
        boundaryIds: ['vietnam-phutho', 'vietnam-vinhphuc', 'vietnam-hanoicityhanoi'],
        strokeColor: '#92400E',
        fillColor: '#D97706',
        fillOpacity: 0.22,
        dashed: false,
        startYear: 1258,
        endYear: 1258,
        labelLat: 21.35,
        labelLng: 105.55,
        sourceText: SOURCE_NGUYEN_MONG,
        nodeKey: 'nm-m1',
      },
      {
        id: 'nm-zone-1285-east',
        name: 'Tuyến phòng thủ Đông Bắc (2/1285)',
        subtitle: 'Lạng Sơn · Bắc Giang · Hải Dương · Quảng Ninh',
        boundaryIds: [
          'vietnam-langson',
          'vietnam-bacgiang',
          'vietnam-haiduong',
          'vietnam-quangninh',
        ],
        strokeColor: '#475569',
        fillColor: '#64748B',
        fillOpacity: 0.2,
        dashed: true,
        startYear: 1285,
        endYear: 1285,
        labelLat: 21.45,
        labelLng: 106.7,
        sourceText: SOURCE_NGUYEN_MONG,
        nodeKey: 'nm-m2',
      },
      {
        id: 'nm-zone-1285-redriver',
        name: 'Chiến trường tổng phản công sông Hồng (1285)',
        subtitle: 'Hà Nội · Hưng Yên · Hà Nam · Nam Định',
        boundaryIds: [
          'vietnam-hanoicityhanoi',
          'vietnam-hungyen',
          'vietnam-hanam',
          'vietnam-namdinh',
        ],
        strokeColor: '#991B1B',
        fillColor: '#DC2626',
        fillOpacity: 0.22,
        dashed: false,
        startYear: 1285,
        endYear: 1285,
        labelLat: 20.65,
        labelLng: 106.05,
        sourceText: SOURCE_NGUYEN_MONG,
        nodeKey: 'nm-m3',
      },
      {
        id: 'nm-zone-1288-sea',
        name: 'Mặt trận biển Đông Bắc — Vân Đồn (1288)',
        subtitle: 'Quảng Ninh · Hải Phòng',
        boundaryIds: ['vietnam-quangninh', 'vietnam-haiphongcityhaiphong'],
        strokeColor: '#0F766E',
        fillColor: '#14B8A6',
        fillOpacity: 0.24,
        dashed: false,
        startYear: 1288,
        endYear: 1288,
        labelLat: 21.15,
        labelLng: 107.2,
        sourceText: SOURCE_NGUYEN_MONG,
        nodeKey: 'nm-m4',
      },
      {
        id: 'nm-zone-1288-bachdang',
        name: 'Quyết chiến Bạch Đằng & Truy kích Đông Bắc (1288)',
        subtitle: 'Quảng Ninh · Hải Phòng · Bắc Giang · Lạng Sơn',
        boundaryIds: [
          'vietnam-quangninh',
          'vietnam-haiphongcityhaiphong',
          'vietnam-bacgiang',
          'vietnam-langson',
        ],
        strokeColor: '#7F1D1D',
        fillColor: '#B91C2E',
        fillOpacity: 0.24,
        dashed: false,
        startYear: 1288,
        endYear: 1288,
        labelLat: 21.35,
        labelLng: 106.85,
        sourceText: SOURCE_NGUYEN_MONG,
        nodeKey: 'nm-m5',
      },
    ],
    pins: [
      {
        slug: 'nm-1258-binh-le-nguyen',
        title: 'Bình Lệ Nguyên (Lần 1 — 1258)',
        summary:
          'Ngày 17/1/1258, vua Trần Thái Tông trực tiếp chỉ huy chặn bước tiến của kỵ binh Ngột Lương Hợp Thai tại Bình Lệ Nguyên, rồi chủ động lui binh về Thiên Mạc bảo toàn lực lượng.',
        latitude: 21.258,
        longitude: 105.662,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'nm-m1',
        articleSlugs: [
          'chien-dich-ngot-luong-hop-thai-va-tran-binh-le-nguyen-1258',
          'tran-binh-le-nguyen-va-nghe-thuat-lui-binh-bao-toan-luc-luong-1258',
        ],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'APPROXIMATE',
          roleLabel: 'Lần 1 · Chặn giặc & lui binh bảo toàn lực lượng',
          timeLabel: '17/01/1258 (Lần 1)',
        },
      },
      {
        slug: 'nm-1258-dong-bo-dau',
        title: 'Bến Đông Bộ Đầu, Thăng Long (1258)',
        summary:
          'Ngày 29/1/1258, lợi dụng quân Mông Cổ lâm vào cảnh thiếu lương thảo giữa kinh thành trống rỗng, quân dân nhà Trần bất ngờ phản công tại Đông Bộ Đầu, quét sạch giặc khỏi Đại Việt.',
        latitude: 21.0389,
        longitude: 105.8535,
        pinKind: HistoricalMapPinKind.CAPITAL,
        nodeKey: 'nm-m1',
        articleSlugs: [
          'tran-dong-bo-dau-cuoc-phan-cong-chien-luoc-giai-phong-thang-long-1258',
          'tran-dong-bo-dau-va-giai-phong-thang-long-1258',
        ],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'APPROXIMATE',
          roleLabel: 'Lần 1 · Phản công giải phóng Thăng Long',
          timeLabel: '29/01/1258 (Lần 1)',
        },
      },
      {
        slug: 'nm-1285-van-kiep',
        title: 'Vạn Kiếp — Lục Đầu Giang (1285)',
        summary:
          'Vị trí yết hầu nơi sáu nhánh sông hội tụ, đại bản doanh của Hưng Đạo Vương Trần Quốc Tuấn. Tại đây diễn ra trận rút lui chiến thuật tháng 2/1285 và trận truy kích cuối mùa hè 1285.',
        latitude: 21.1325,
        longitude: 106.3112,
        pinKind: HistoricalMapPinKind.LANDMARK,
        nodeKey: 'nm-m2',
        articleSlugs: ['tran-rut-lui-chien-thuat-van-kiep-phu-luong-1285'],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'APPROXIMATE',
          roleLabel: 'Lần 2 · Đại bản doanh & rút lui chiến thuật',
          timeLabel: 'Tháng 2 & 6/1285 (Lần 2)',
        },
      },
      {
        slug: 'nm-1285-ham-tu',
        title: 'Bến Hàm Tử (1285)',
        summary:
          'Tháng 4/1285, quân Trần do Trần Quang Khải và Trần Nhật Duật chỉ huy đánh tan đạo quân Toa Đô tại bến Hàm Tử, mở màn cuộc tổng phản công chiến lược lần thứ hai.',
        latitude: 20.8022,
        longitude: 105.9482,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'nm-m3',
        articleSlugs: ['chien-thang-ham-tu-chuong-duong-tay-ket-1285'],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'APPROXIMATE',
          roleLabel: 'Lần 2 · Mở màn tổng phản công',
          timeLabel: 'Tháng 4/1285 (Lần 2)',
        },
      },
      {
        slug: 'nm-1285-chuong-duong',
        title: 'Bến Chương Dương (1285)',
        summary:
          'Thượng tướng Trần Quang Khải bất ngờ đánh úp thủy trại quân Nguyên tại bến Chương Dương (5/1285), mở đường tiến thẳng vào giải phóng kinh thành Thăng Long.',
        latitude: 20.8364,
        longitude: 105.9255,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'nm-m3',
        articleSlugs: ['chien-thang-ham-tu-chuong-duong-tay-ket-1285'],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'APPROXIMATE',
          roleLabel: 'Lần 2 · Đòn then chốt giải phóng Thăng Long',
          timeLabel: 'Tháng 5/1285 (Lần 2)',
        },
      },
      {
        slug: 'nm-1285-tay-ket',
        title: 'Bến Tây Kết (1285)',
        summary:
          'Tháng 5/1285, quân Trần bao vây tiêu diệt hoàn toàn cánh quân Toa Đô – Ô Mã Nhi tại Tây Kết; tướng Toa Đô tử trận, làm sụp đổ thế gọng kìm Nam – Bắc của quân Nguyên.',
        latitude: 20.7736,
        longitude: 105.9756,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'nm-m3',
        articleSlugs: ['chien-thang-ham-tu-chuong-duong-tay-ket-1285'],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'APPROXIMATE',
          roleLabel: 'Lần 2 · Tiêu diệt cánh quân Toa Đô',
          timeLabel: 'Tháng 5/1285 (Lần 2)',
        },
      },
      {
        slug: 'nm-1288-van-don',
        title: 'Thương cảng Vân Đồn (1288)',
        summary:
          'Đầu năm 1288, Nhân Huệ Vương Trần Khánh Dư phục kích đánh chìm đoàn thuyền lương của Trương Văn Hổ tại Vân Đồn, đẩy đại quân Thoát Hoan vào cảnh tuyệt lương.',
        latitude: 20.8805,
        longitude: 107.472,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'nm-m4',
        articleSlugs: [
          'tran-khanh-du-va-chien-thang-van-don-diet-thuyen-luong-1288',
          'tran-van-don-va-chien-cong-tieu-diet-doan-thuyen-luong-truong-van-ho',
        ],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'APPROXIMATE',
          roleLabel: 'Lần 3 · Cắt đứt lương thảo Trương Văn Hổ',
          timeLabel: 'Đầu năm 1288 (Lần 3)',
        },
      },
      {
        slug: 'nm-1288-bach-dang',
        title: 'Bãi cọc cửa sông Bạch Đằng (1288)',
        summary:
          'Ngày 9/4/1288, Hưng Đạo Vương Trần Quốc Tuấn lợi dụng thủy triều và trận địa cọc gỗ lim ngầm tiêu diệt gọn hạm đội Ô Mã Nhi – Phàn Tiếp, kết thúc vĩnh viễn mộng xâm lăng của nhà Nguyên.',
        latitude: 20.9288,
        longitude: 106.8098,
        pinKind: HistoricalMapPinKind.HERITAGE,
        nodeKey: 'nm-m5',
        articleSlugs: [
          'dai-thang-song-bach-dang-nam-1288',
          'tran-quyet-chien-bach-dang-giang-1288',
          'tran-quoc-tuan-va-ke-hoach-bai-coc-song-bach-dang-1288',
        ],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'EXACT',
          roleLabel: 'Lần 3 · Trận quyết chiến chiến lược',
          timeLabel: '9/4/1288 (Lần 3)',
        },
      },
      {
        slug: 'nm-1288-noi-bang',
        title: 'Cửa ải Nội Bàng (1288)',
        summary:
          'Trên đường bộ tháo chạy về nước tháng 4/1288, đạo quân Thoát Hoan liên tiếp bị quân Trần và dân binh phục kích tiêu diệt nặng nề tại cửa ải Nội Bàng và ải Nữ Nhi.',
        latitude: 21.4045,
        longitude: 106.647,
        pinKind: HistoricalMapPinKind.BATTLE,
        nodeKey: 'nm-m5',
        articleSlugs: ['truy-kich-thoat-hoan-tai-cua-ai-noi-bang-va-nu-nhi'],
        metadata: {
          sourceText: SOURCE_NGUYEN_MONG,
          precision: 'APPROXIMATE',
          roleLabel: 'Lần 3 · Phục kích tàn quân bộ Thoát Hoan',
          timeLabel: 'Tháng 4/1288 (Lần 3)',
        },
      },
    ],
    routes: [
      {
        id: 'nm-route-1258-phan-cong',
        fromPinSlug: 'nm-1258-binh-le-nguyen',
        toPinSlug: 'nm-1258-dong-bo-dau',
        style: 'ADVANCE',
        color: ROUTE_COLORS.amber,
        linePattern: 'DASHED',
        animated: true,
        curved: true,
        label: '1258: Lui binh rồi phản công giải phóng Thăng Long',
        nodeKey: 'nm-m1',
      },
      {
        id: 'nm-route-1285-tay-ket-ham-tu',
        fromPinSlug: 'nm-1285-tay-ket',
        toPinSlug: 'nm-1285-ham-tu',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redPrimary,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: '1285: Diệt Toa Đô ở Tây Kết, đại thắng Hàm Tử',
        nodeKey: 'nm-m3',
      },
      {
        id: 'nm-route-1285-ham-tu-chuong-duong',
        fromPinSlug: 'nm-1285-ham-tu',
        toPinSlug: 'nm-1285-chuong-duong',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redPrimary,
        linePattern: 'SOLID',
        animated: true,
        curved: false,
        label: '1285: Tổng phản công ngược sông Hồng chiếm Chương Dương',
        nodeKey: 'nm-m3',
      },
      {
        id: 'nm-route-1285-chuong-duong-thang-long',
        fromPinSlug: 'nm-1285-chuong-duong',
        toPinSlug: 'nm-1258-dong-bo-dau',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redBright,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: '1285: Thu hồi kinh thành Thăng Long',
        nodeKey: 'nm-m3',
      },
      {
        id: 'nm-route-1285-thang-long-van-kiep',
        fromPinSlug: 'nm-1258-dong-bo-dau',
        toPinSlug: 'nm-1285-van-kiep',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redDark,
        linePattern: 'DASHED',
        animated: false,
        curved: true,
        label: '1285: Truy kích Thoát Hoan rút qua Vạn Kiếp',
        nodeKey: 'nm-m2',
      },
      {
        id: 'nm-route-1288-van-don-bach-dang',
        fromPinSlug: 'nm-1288-van-don',
        toPinSlug: 'nm-1288-bach-dang',
        style: 'SEQUENCE',
        color: ROUTE_COLORS.teal,
        linePattern: 'DASHED',
        animated: true,
        curved: true,
        label: '1288: Diệt thuyền lương Vân Đồn, đẩy địch vào Bạch Đằng',
        nodeKey: 'nm-m4',
      },
      {
        id: 'nm-route-1288-bach-dang-noi-bang',
        fromPinSlug: 'nm-1288-bach-dang',
        toPinSlug: 'nm-1288-noi-bang',
        style: 'ADVANCE',
        color: ROUTE_COLORS.redDeep,
        linePattern: 'SOLID',
        animated: true,
        curved: true,
        label: '1288: Đại thắng Bạch Đằng, truy kích qua ải Nội Bàng',
        nodeKey: 'nm-m5',
      },
    ],
  },
];

async function runCleanup(prisma: PrismaClient): Promise<void> {
  const [mainPhuTho, boundaryPhuTho] = await Promise.all([
    prisma.timeline.findUnique({
      where: { slug: PHU_THO_MAIN_SLUG },
      select: { id: true, slug: true, displayOrder: true },
    }),
    prisma.timeline.findUnique({
      where: { slug: PHU_THO_BOUNDARY_SLUG },
      select: { id: true, slug: true, displayOrder: true },
    }),
  ]);

  if (mainPhuTho && boundaryPhuTho) {
    if (mainPhuTho.displayOrder > boundaryPhuTho.displayOrder) {
      const targetMainOrder = boundaryPhuTho.displayOrder;
      const targetBoundaryOrder = mainPhuTho.displayOrder;
      await prisma.$transaction([
        prisma.timeline.update({
          where: { id: mainPhuTho.id },
          data: { displayOrder: targetMainOrder },
        }),
        prisma.timeline.update({
          where: { id: boundaryPhuTho.id },
          data: { displayOrder: targetBoundaryOrder },
        }),
      ]);
      console.log(
        `[Cleanup] Swapped Phú Thọ displayOrder: ${PHU_THO_MAIN_SLUG} ${mainPhuTho.displayOrder}->${targetMainOrder}, ${PHU_THO_BOUNDARY_SLUG} ${boundaryPhuTho.displayOrder}->${targetBoundaryOrder}`,
      );
    } else {
      console.log(
        `[Cleanup] Phú Thọ displayOrder already ordered: ${PHU_THO_MAIN_SLUG}=${mainPhuTho.displayOrder}, ${PHU_THO_BOUNDARY_SLUG}=${boundaryPhuTho.displayOrder}`,
      );
    }
  }

  const testCms = await prisma.timeline.findUnique({
    where: { slug: TEST_CMS_SLUG },
    select: { id: true, slug: true, status: true },
  });
  if (!testCms) {
    console.log(`[Cleanup] "${TEST_CMS_SLUG}" not found (already clean).`);
  } else if (testCms.status === ContentStatus.DRAFT) {
    await prisma.timeline.delete({ where: { id: testCms.id } });
    console.log(`[Cleanup] Deleted DRAFT timeline "${TEST_CMS_SLUG}".`);
  } else {
    console.log(
      `[Cleanup] Kept "${TEST_CMS_SLUG}" because status="${testCms.status}".`,
    );
  }
}

async function clearLegacyPinsFromParentTimeline(
  prisma: PrismaClient,
  parentSlug: string,
  ownedPinSlugs: readonly string[],
): Promise<{ topicId: string | null; displayOrder: number }> {
  const parent = await prisma.timeline.findUnique({
    where: { slug: parentSlug },
    select: { id: true, topicId: true, displayOrder: true, mapTerritories: true },
  });
  if (!parent) {
    throw new Error(`Không tìm thấy dòng thời gian tổng slug="${parentSlug}".`);
  }

  const removed = await prisma.historicalMapPin.deleteMany({
    where: {
      timelineId: parent.id,
      slug: { in: [...ownedPinSlugs] },
    },
  });
  if (removed.count > 0) {
    console.log(
      `[Cleanup] Moved ${removed.count} legacy pins off parent timeline "${parentSlug}".`,
    );
  }

  if (parent.mapTerritories !== null) {
    await prisma.timeline.update({
      where: { id: parent.id },
      data: { mapTerritories: Prisma.DbNull },
    });
    console.log(
      `[Cleanup] Cleared legacy mapTerritories/routes from parent timeline "${parentSlug}".`,
    );
  }

  return { topicId: parent.topicId, displayOrder: parent.displayOrder };
}

async function seedCampaign(
  prisma: PrismaClient,
  campaign: CampaignBlueprint,
): Promise<void> {
  const wantedPinSlugs = campaign.pins.map((p) => p.slug);
  const parent = await clearLegacyPinsFromParentTimeline(
    prisma,
    campaign.parentTimelineSlug,
    wantedPinSlugs,
  );

  const timeline = await prisma.timeline.upsert({
    where: { slug: campaign.timelineSlug },
    create: {
      slug: campaign.timelineSlug,
      title: campaign.timelineTitle,
      description: campaign.timelineDescription,
      topicId: parent.topicId,
      status: ContentStatus.PUBLISHED,
      displayOrder: parent.displayOrder + campaign.displayOrderOffset,
    },
    update: {
      title: campaign.timelineTitle,
      description: campaign.timelineDescription,
      topicId: parent.topicId,
      status: ContentStatus.PUBLISHED,
      displayOrder: parent.displayOrder + campaign.displayOrderOffset,
    },
    select: { id: true, slug: true, topicId: true },
  });

  // Upsert 5 nodes cleanly (delete stale nodes no longer in blueprint)
  const existingNodes = await prisma.timelineNode.findMany({
    where: { timelineId: timeline.id },
    select: { id: true, title: true },
  });
  const existingByTitle = new Map(existingNodes.map((n) => [n.title, n.id]));
  const wantedTitles = new Set(campaign.nodes.map((n) => n.title));
  const staleNodeIds = existingNodes
    .filter((n) => !wantedTitles.has(n.title))
    .map((n) => n.id);
  if (staleNodeIds.length > 0) {
    await prisma.timelineNode.deleteMany({
      where: { id: { in: staleNodeIds } },
    });
  }

  const nodeIdByKey = new Map<string, string>();
  for (const nb of campaign.nodes) {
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

  // Upsert pins spread across the 5 nodes (remove any stale pins on this campaign timeline)
  await prisma.historicalMapPin.deleteMany({
    where: {
      timelineId: timeline.id,
      slug: { notIn: wantedPinSlugs },
    },
  });

  const allArticleSlugs = [
    ...new Set(campaign.pins.flatMap((pin) => pin.articleSlugs)),
  ];
  const articles = await prisma.article.findMany({
    where: {
      slug: { in: allArticleSlugs },
      status: ContentStatus.PUBLISHED,
    },
    select: { id: true, slug: true },
  });
  const articleIdBySlug = new Map(articles.map((a) => [a.slug, a.id]));

  const linkedArticleSet = new Set<string>();
  const pinIdBySlug = new Map<string, string>();
  const pinsPerNode = new Map<string, number>();

  for (let i = 0; i < campaign.pins.length; i += 1) {
    const bp = campaign.pins[i];
    const timelineNodeId = nodeIdByKey.get(bp.nodeKey) ?? null;
    if (!timelineNodeId) {
      throw new Error(`[${campaign.key}] Thiếu nodeKey="${bp.nodeKey}"`);
    }
    pinsPerNode.set(bp.nodeKey, (pinsPerNode.get(bp.nodeKey) ?? 0) + 1);

    const resolvedArticleIds = bp.articleSlugs
      .map((slug) => articleIdBySlug.get(slug))
      .filter((id): id is string => Boolean(id));
    for (const id of resolvedArticleIds) linkedArticleSet.add(id);

    const metadataObject: Record<string, unknown> = {
      sourceText: bp.metadata.sourceText,
      precision: bp.metadata.precision,
      roleLabel: bp.metadata.roleLabel,
      timeLabel: bp.metadata.timeLabel,
    };
    if (resolvedArticleIds.length > 0) {
      metadataObject.articleIds = resolvedArticleIds;
    }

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
        articleId: resolvedArticleIds[0] ?? null,
        isPublished: true,
        displayOrder: i + 1,
        metadata: JSON.parse(
          JSON.stringify(metadataObject),
        ) as Prisma.InputJsonValue,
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
        articleId: resolvedArticleIds[0] ?? null,
        isPublished: true,
        displayOrder: i + 1,
        metadata: JSON.parse(
          JSON.stringify(metadataObject),
        ) as Prisma.InputJsonValue,
      },
      select: { id: true, slug: true },
    });
    pinIdBySlug.set(upsertedPin.slug, upsertedPin.id);
  }

  // Lightweight catalog-based territories (hydrated via static-boundary-cache.util.ts)
  const territoriesPayload = campaign.territories.map((tb) => {
    const timelineNodeId = nodeIdByKey.get(tb.nodeKey) ?? null;
    if (!timelineNodeId) {
      throw new Error(`[${campaign.key}] Thiếu nodeKey="${tb.nodeKey}" cho vùng "${tb.id}"`);
    }
    return {
      id: tb.id,
      name: tb.name,
      subtitle: tb.subtitle,
      boundaryScope: 'VIETNAM' as const,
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
      timelineNodeId,
    };
  });

  const routesPayload = campaign.routes.map((rb) => {
    const fromPinId = pinIdBySlug.get(rb.fromPinSlug);
    const toPinId = pinIdBySlug.get(rb.toPinSlug);
    if (!fromPinId || !toPinId) {
      throw new Error(
        `[${campaign.key}] Thiếu ghim cho tuyến "${rb.id}": from=${rb.fromPinSlug}, to=${rb.toPinSlug}`,
      );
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

  const distribution = campaign.nodes
    .map((n) => `${n.key}:${pinsPerNode.get(n.key) ?? 0}`)
    .join(', ');
  console.log(
    `[${campaign.key}] timeline=${timeline.slug} | nodes=${campaign.nodes.length} | pins=${campaign.pins.length} (${distribution}) | territories=${territoriesPayload.length} | routes=${routesPayload.length} | linkedArticles=${linkedArticleSet.size}`,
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
    await runCleanup(prisma);
    for (const campaign of CAMPAIGN_BLUEPRINTS) {
      await seedCampaign(prisma, campaign);
    }
    console.log('Done: seed-major-campaigns-map completed cleanly.');
  } finally {
    await prisma.$disconnect();
  }
}

void main();
