/**
 * Seed làm giàu học thuật sâu & idempotent cho Hệ thống Chương trình học HISGO:
 * - CurriculumTrack (3 mạch chính — chuẩn hóa mô tả học thuật & định hướng CT GDPT 2018)
 * - LearningPath (16 lộ trình PUBLISHED: 13 tuyến thời gian + 3 chuyên đề; giữ nguyên trackId/pathType/displayOrder)
 * - Chapter (29 chương PUBLISHED — bổ sung trọng tâm học tập, khái niệm & kỹ năng phân tích)
 * - Lesson (75 bài học PUBLISHED — giữ nguyên 100% khối cũ/media/quiz/timeline, chỉ chèn khối deep_enr_*
 *   gồm phân tích bối cảnh–nguyên nhân–ý nghĩa, bảng so sánh, trích dẫn sử liệu gốc xác thực, điểm nhấn cốt lõi
 *   và chuẩn hóa sourceReferenceNote rõ nguồn sử liệu).
 *
 * KHÔNG chạm schema/migrations, timelines, historical_map_pins, quizzes, questions hay bài REJECTED/DRAFT.
 *
 * Chạy tại backend/:
 *   npx ts-node prisma/seeds/enrich-curriculum-deep.ts
 */

import 'dotenv/config';
import { ContentStatus, Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  CalloutBoxStyle,
  CalloutVariant,
  ComparisonRowEmphasis,
  calloutBlock,
  comparisonTableBlock,
  headingBlock,
  quoteBlock,
  textBlock,
  type AnyBlock,
  type ComparisonRowInput,
} from './vn-timeline/block-builders';

const DEEP_ENRICH_PREFIX = 'deep_enr_';

const BLOCK_TYPE = {
  HEADING: 'HEADING',
  QUOTE: 'QUOTE',
  CALLOUT: 'CALLOUT',
  COMPARISON_TABLE: 'COMPARISON_TABLE',
  FAQ: 'FAQ',
  QUIZ: 'QUIZ',
  RESOURCE_LINK: 'RESOURCE_LINK',
} as const;

const TRAILING_BLOCK_TYPES = new Set<string>([
  BLOCK_TYPE.FAQ,
  BLOCK_TYPE.QUIZ,
  BLOCK_TYPE.RESOURCE_LINK,
]);

interface TrackEnrichment {
  readonly description: string;
  readonly displayOrder: number;
}

interface ComparisonSpec {
  readonly title: string;
  readonly colAName: string;
  readonly colBName: string;
  readonly rows: readonly ComparisonRowInput[];
}

interface QuoteSpec {
  readonly quoteText: string;
  readonly author: string;
  readonly sourceContext: string;
}

interface LessonEnrichment {
  readonly heading: string;
  readonly analysisHtml: string;
  readonly comparison?: ComparisonSpec;
  readonly quote?: QuoteSpec;
  readonly takeawayTitle: string;
  readonly takeawayHtml: string;
  readonly sourceReferenceNote: string;
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

// ============================================================================
// 1. CURRICULUM TRACKS (3 mạch chính — giữ nguyên thứ tự logic 1 -> 2 -> 3)
// ============================================================================
const TRACK_ENRICHMENTS: Record<string, TrackEnrichment> = {
  'tien-trinh-lich-su-viet-nam-tu-dung-nuoc-den-dai-viet': {
    displayOrder: 1,
    description:
      'Mạch lịch sử nền tảng xuyên suốt gần ba thiên niên kỷ (từ thế kỷ VII TCN đến năm 1858), kết nối 6 chặng phát triển liên hoàn: Dựng nước Văn Lang – Âu Lạc, Nghìn năm đấu tranh chống Bắc thuộc, Thời kỳ Tự chủ & Vương triều Lý, Hào khí Đông A thời Trần, Triều Hồ – Khởi nghĩa Lam Sơn – Lê sơ và cục diện Đàng Trong – Đàng Ngoài – Tây Sơn – Triều Nguyễn. Định hướng chuẩn CT GDPT 2018 & ôn thi HSG: giúp người học làm chủ quy luật dựng nước đi đôi với giữ nước, sự tiến hóa thể chế quân chủ và chiều sâu Văn minh Đại Việt qua đối chiếu sử liệu gốc.',
  },
  'viet-nam-can-hien-dai-khang-chien-va-thong-nhat': {
    displayOrder: 2,
    description:
      'Mạch lịch sử cận – hiện đại Việt Nam (từ năm 1858 đến nay) gồm 4 chặng nối tiếp: Kháng chiến chống Pháp xâm lược & tìm đường cứu nước (1858–1945), Cách mạng Tháng Tám & kháng chiến chống Pháp (1945–1954), Kháng chiến chống Mỹ cứu nước & thống nhất đất nước (1954–1975), và Thống nhất, bảo vệ chủ quyền biên giới – biển đảo cùng công cuộc Đổi mới, hội nhập quốc tế (1975–nay). Trọng tâm rèn tư duy phân tích đường lối chiến lược, nghệ thuật kết hợp quân sự – ngoại giao và bài học phát triển đất nước đương đại.',
  },
  'lich-su-the-gioi-hien-dai-va-quan-he-quoc-te-12': {
    displayOrder: 3,
    description:
      'Mạch lịch sử thế giới hiện đại & quan hệ quốc tế bám sát chuẩn chương trình Lịch sử 12 (CT GDPT 2018) và chuyên đề ôn thi HSG quốc gia, gồm 3 chặng: Liên Hợp Quốc & Trật tự thế giới sau Thế chiến II (Ianta – Chiến tranh Lạnh – Đa cực), Hiệp hội & Cộng đồng ASEAN (1967–2045), và Chủ nghĩa xã hội từ năm 1917 đến nay cùng công cuộc Cải cách – Mở cửa. Trang bị khung lý thuyết so sánh quốc tế, năng lực đọc hiểu văn kiện ngoại giao và định vị vai trò Việt Nam trong trật tự đa cực.',
  },
};

// ============================================================================
// 2. LEARNING PATHS (16 lộ trình PUBLISHED — 13 theo mạch + 3 chuyên đề)
// ============================================================================
const PATH_ENRICHMENTS: Record<string, string> = {
  'buoi-dau-dung-nuoc-hung-vuong-an-duong-vuong':
    'Chặng mở đầu tiến trình dân tộc (thế kỷ VII TCN – 179 TCN): giải mã nền văn minh lúa nước sông Hồng, quá trình hình thành nhà nước sơ khai Văn Lang – Âu Lạc, đỉnh cao kỹ nghệ luyện kim Đông Sơn, kỳ tích quân sự thành Cổ Loa và bài học cảnh giác giữ nước trước âm mưu thôn tính của Triệu Đà.',
  'nghin-nam-bac-thuoc-va-dau-tranh-gianh-doc-lap':
    'Hơn một thiên niên kỷ kiên cường chống ách đô hộ phương Bắc (179 TCN – 938): từ tiếng trống Mê Linh của Hai Bà Trưng, khởi nghĩa Bà Triệu, nhà nước Vạn Xuân của Lý Bí, phong trào chống Đường tới bước chuyển tự chủ khéo léo của họ Khúc và chiến thắng Bạch Đằng 938 chấm dứt Bắc thuộc.',
  'thoi-ky-tu-chu-va-vuong-trieu-ly-thang-long':
    'Giai đoạn bản lề dựng nền độc lập tự chủ lâu dài (939 – 1225): từ sự nghiệp thống nhất Đại Cồ Việt của Đinh Bộ Lĩnh, phá Tống 981 của Lê Hoàn đến tầm nhìn chiến lược Chiếu dời đô 1010, thời kỳ hưng thịnh Phật giáo – văn hiến thời Lý và chiến lược "Tiên phát chế nhân" trên phòng tuyến Như Nguyệt.',
  'hao-khi-dong-a-nghe-thuat-quan-su-thoi-tran':
    'Đỉnh cao ý chí quật cường và văn minh Đại Việt thế kỷ XIII – XIV (1226 – 1400): phân tích thể chế thân dân "khoan thư sức dân", tinh thần Hội nghị Diên Hồng, nghệ thuật chiến tranh nhân dân qua ba lần đại phá Mông – Nguyên (đỉnh cao Bạch Đằng 1288), cùng kinh tế quan xưởng và Thiền phái Trúc Lâm.',
  'trieu-ho-khoi-nghia-lam-son-va-vuong-trieu-le-so':
    'Giai đoạn chuyển giao đầy biến động và cực thịnh quân chủ (1400 – 1527): đánh giá tính táo bạo lẫn giới hạn lịch sử trong cải cách Hồ Quý Ly, 10 năm chiến tranh giải phóng Lam Sơn (1418–1427) kết tinh trong Bình Ngô đại cáo, và thời kỳ thịnh trị Hồng Đức về luật pháp, khoa cử, sử học dưới triều Lê Thánh Tông.',
  'dang-trong-dang-ngoai-tay-son-va-trieu-nguyen':
    'Ba thế kỷ mở rộng không gian và tái thống nhất đất nước (thế kỷ XVI – 1858): cục diện chia cắt Đàng Trong – Đàng Ngoài gắn với thương cảng Hội An – Phố Hiến và văn hóa chữ Quốc ngữ, kỳ tích thống nhất & đánh bại quân Xiêm – Thanh của Tây Sơn, cùng thể chế và chủ quyền Biển Đông thời Triều Nguyễn.',
  'khang-chien-chong-phap-xam-luoc-va-con-duong-cuu-nuoc-1858-1945':
    'Giai đoạn 87 năm chuyển mình từ kháng chiến phong kiến sang cách mạng vô sản (1858 – 1945): phân tích mặt trận Đà Nẵng, phong trào Cần Vương, hệ quả khai thác thuộc địa, sự khảo nghiệm của các sĩ phu Đông Du – Duy Tân, bước ngoặt thành lập Đảng Cộng sản Việt Nam (1930) và Mặt trận Việt Minh.',
  'cach-mang-thang-tam-va-khang-chien-chong-phap-1945-1954':
    'Chín năm bản lề khai sinh và bảo vệ nền độc lập dân tộc (1945 – 1954): làm rõ nghệ thuật chớp thời cơ trong 15 ngày Tổng khởi nghĩa Tháng Tám, sách lược ngoại giao "hòa để tiến" (1945–1946), các chiến dịch phản công Việt Bắc – Biên giới và đỉnh cao Điện Biên Phủ kết thúc bằng Hiệp định Giơ-ne-vơ.',
  'khang-chien-chong-my-va-thong-nhat-dat-nuoc-1954-1975':
    'Hai mươi mốt năm kháng chiến thống nhất Tổ quốc (1954 – 1975): theo dõi sự chuyển thế từ Đồng Khởi, đánh bại các chiến lược chiến tranh của Mỹ, bước ngoặt Tết Mậu Thân 1968, trận "Điện Biên Phủ trên không" 1972 buộc ký Hiệp định Paris, tới chiến dịch Hồ Chí Minh toàn thắng Mùa Xuân 1975.',
  'thong-nhat-bao-ve-to-quoc-va-cong-cuoc-doi-moi-1975-nay':
    'Hành trình nửa thế kỷ sau ngày thống nhất (1975 – nay): hoàn tất thống nhất nhà nước năm 1976, bảo vệ biên giới Tây Nam – phía Bắc và chủ quyền Hoàng Sa – Trường Sa, bước ngoặt đường lối Đổi mới Đại hội VI (1986), đối ngoại đa phương hóa và bài học hội nhập bền vững của Việt Nam.',
  'lien-hop-quoc-va-trat-tu-the-gioi-sau-cttg-ii':
    'Chuyên đề nền tảng về quản trị toàn cầu sau năm 1945: giải mã cơ sở hình thành, mục tiêu – nguyên tắc – cơ cấu 6 cơ quan chính của Liên Hợp Quốc, mối quan hệ Việt Nam – LHQ, cấu trúc Trật tự hai cực Ianta, các điểm nóng Chiến tranh Lạnh và xu thế đa cực thế kỷ XXI.',
  'hiep-hoi-asean-va-cong-dong-asean':
    'Khám phá hành trình liên kết khu vực Đông Nam Á (1967 – 2045): từ Tuyên bố Băng Cốc và Hiệp ước Bali (1976) đến bước mở rộng ASEAN 10 có vai trò dấu ấn của Việt Nam, sự hình thành Cộng đồng ASEAN (2015) dựa trên ba trụ cột APSC – AEC – ASCC và tầm nhìn phát triển sau 2025.',
  'chu-nghia-xa-hoi-tu-1917-den-nay-va-cai-cach-mo-cua':
    'Cái nhìn hệ thống và so sánh về lịch sử chủ nghĩa xã hội thế kỷ XX – XXI: từ Cách mạng Nga 1917 và sự thành lập Liên Xô (1922), sự hình thành hệ thống XHCN sau 1945, nguyên nhân sụp đổ 1989–1991, đến công cuộc Cải cách – Mở cửa Trung Quốc (1978) đối chiếu với Đổi mới Việt Nam – Lào.',
  'cac-cuoc-cai-cach-lon-trong-lich-su-viet-nam':
    'Chuyên đề liên giai đoạn trọng tâm ôn thi HSG & Lịch sử 11–12: đặt lên bàn cân so sánh ba cuộc cải cách lớn nhất thời quân chủ (Hồ Quý Ly cuối TK XIV – đầu XV, Lê Thánh Tông TK XV, Minh Mạng TK XIX) về động cơ, giải pháp hành chính – kinh tế – nhân sự và bài học quản trị quốc gia hiện nay.',
  'di-san-van-hoa-va-kien-truc-co-truyen-viet-nam':
    'Chuyên đề liên giai đoạn khám phá bản sắc kiến trúc và di sản văn hóa Việt Nam: từ không gian điêu khắc gỗ dân gian của đình làng Bắc Bộ, kỹ thuật xây ghép đá khối Thành nhà Hồ tới hai đỉnh cao kinh đô được UNESCO vinh danh — Hoàng thành Thăng Long và Quần thể Di tích Cố đô Huế.',
  'nghe-thuat-ngoai-giao-va-danh-nhan-lich-su-viet-nam':
    'Chuyên đề chuyên sâu về trí tuệ đối ngoại và tầm vóc danh nhân Việt Nam: phân tích tư tưởng nhân nghĩa – "tâm công" của Nguyễn Trãi, bản lĩnh ngoại giao mềm dẻo "dĩ bất biến, ứng vạn biến" qua các triều đại phong kiến, tới nghệ thuật kết hợp "vừa đánh vừa đàm" từ Giơ-ne-vơ 1954 đến Paris 1973.',
};

// ============================================================================
// 3. CHAPTERS (29 chương PUBLISHED — bổ sung trọng tâm học tập & câu hỏi lõi)
// ============================================================================
const CHAPTER_ENRICHMENTS: Record<string, string> = {
  'van-lang-va-van-minh-song-hong':
    'Trọng tâm: giải mã nguồn gốc cộng đồng người Việt cổ qua truyền thuyết và khảo cổ học, thiết chế Lạc hầu – Lạc tướng thời Hùng Vương và kỹ thuật đúc đồng trống Đông Sơn — biểu tượng hội tụ của văn minh sông Hồng.',
  'nuoc-au-lac-va-bai-hoc-giu-nuoc-co-loa':
    'Trọng tâm: so sánh bước tiến vượt bậc của nhà nước Âu Lạc so với Văn Lang qua kỳ tích quân sự thành Cổ Loa, nỏ liên châu và đúc kết nguyên nhân thất bại năm 179 TCN thành bài học cảnh giác giữ nước xuyên thời đại.',
  'khoi-nghia-tieu-bieu-thoi-bac-thuoc':
    'Trọng tâm: nắm chắc mạch liên tục của các cuộc khởi nghĩa Hai Bà Trưng (40), Bà Triệu (248), Lý Bí – nhà nước Vạn Xuân (542–602), Mai Thúc Loan và Phùng Hưng — minh chứng cho sức sống bền bỉ của ý thức độc lập dân tộc.',
  'ho-khuc-tu-chu-va-bach-dang-938':
    'Trọng tâm: phân tích sách lược "danh nghĩa nhà Đường, thực quyền người Việt" của Khúc Thừa Dụ – Khúc Hạo, chiến công Dương Đình Nghệ và nghệ thuật tận dụng thủy triều sông Bạch Đằng của Ngô Quyền năm 938.',
  'dinh-tien-le-va-chieu-doi-do-1010':
    'Trọng tâm: đánh giá vai trò thống nhất đất nước của Đinh Bộ Lĩnh, thắng lợi chống Tống 981 của Lê Hoàn, tầm nhìn địa chính trị trong Chiếu dời đô 1010 và diện mạo kinh tế – Phật giáo – kiến trúc thời Lý.',
  'khang-chien-chong-tong-1075-1077':
    'Trọng tâm: phân tích tính chủ động của chiến lược "Tiên phát chế nhân", nghệ thuật phòng ngự – phản công trên sông Như Nguyệt, vai trò của Nam quốc sơn hà và so sánh nghệ thuật quân sự Lý – Trần.',
  'the-che-than-dan-va-ba-lan-chong-mong-nguyen':
    'Trọng tâm: lý giải sức mạnh đoàn kết thời Trần qua thể chế "khoan thư sức dân", Hội nghị Diên Hồng, Hịch tướng sĩ và diễn biến ba lần kháng chiến chống Mông – Nguyên (1258, 1285, 1287–1288).',
  'van-minh-dai-viet-kinh-te-tu-tuong':
    'Trọng tâm: nhận diện nền tảng kinh tế nông nghiệp – quan xưởng – làng nghề Đại Việt, sự hòa quyện Tam giáo, vai trò nhập thế của Thiền phái Trúc Lâm và tư tưởng yêu nước trong văn hóa thời Trần.',
  'trieu-ho-va-cai-cach-ho-quy-ly':
    'Trọng tâm: đánh giá hai mặt tích cực – hạn chế trong hệ thống cải cách Hồ Quý Ly (tiền giấy, hạn điền, thi cử chữ Nôm, thành Tây Đô), nguyên nhân sụp đổ 1407 và ách đô hộ nhà Minh dẫn tới phong trào tiền Lam Sơn.',
  'khoi-nghia-lam-son-1418-1427':
    'Trọng tâm: theo dõi ba giai đoạn chuyển hóa lực lượng của khởi nghĩa Lam Sơn (1418–1427), đỉnh cao thịnh trị Hồng Đức về luật pháp – hành chính và sự phát triển giáo dục khoa cử, bia Tiến sĩ, sử học thời Lê sơ.',
  'dang-trong-dang-ngoai-va-phong-trao-tay-son':
    'Trọng tâm: phân tích tác động hai mặt của cục diện chia cắt Trịnh – Nguyễn, sự phồn thịnh thương cảng Hội An – Phố Hiến, công lao thống nhất – phá Xiêm, Thanh của Tây Sơn và bước hình thành chữ Quốc ngữ.',
  'trieu-nguyen-va-cai-cach-minh-mang':
    'Trọng tâm: tìm hiểu quá trình xác lập lãnh thổ thống nhất thời Gia Long, cải cách hành chính 30 tỉnh thời Minh Mạng, hoạt động thực thi chủ quyền Hoàng Sa – Trường Sa và di sản Quốc Sử Quán triều Nguyễn.',
  'mat-tran-da-nang-1858-va-phong-trao-yeu-nuoc':
    'Trọng tâm: lý giải thất bại bước đầu của kế hoạch "đánh nhanh thắng nhanh" ở Đà Nẵng, giới hạn hệ tư tưởng của Cần Vương – Đông Du – Duy Tân và vai trò lịch sử của Nguyễn Ái Quốc trong bước ngoặt 1930.',
  'mat-tran-viet-minh-va-chuan-bi-tong-khoi-nghia':
    'Trọng tâm: nắm vững tiến trình "tổng diễn tập" qua cao trào 1930–1931 và 1936–1939, quyết định chuyển hướng chiến lược tại Hội nghị Trung ương 8 (5/1941) và nghệ thuật xây dựng Mặt trận Việt Minh.',
  'cach-mang-thang-tam-va-bao-ve-chinh-quyen-1945-1946':
    'Trọng tâm: phân tích điều kiện chủ quan – khách quan tạo nên thắng lợi Tháng Tám 1945, sách lược mềm dẻo "hòa để tiến" qua Hiệp định Sơ bộ 6/3/1946 và đúc kết tính chất, bài học kinh nghiệm cách mạng.',
  'toan-quoc-khang-chien-va-dien-bien-phu-1954':
    'Trọng tâm: hệ thống hóa đường lối kháng chiến toàn dân, toàn diện, trường kỳ qua Việt Bắc 1947, Biên giới 1950, Đông – Xuân 1953–1954 và bước ngoặt lịch sử Điện Biên Phủ – Hiệp định Giơ-ne-vơ 1954.',
  'dong-khoi-va-tet-mau-than-1968':
    'Trọng tâm: phân tích sự chuyển hóa thế trận từ Đồng Khởi (1959–1960), đối sách đánh bại "Chiến tranh đặc biệt" và "Chiến tranh cục bộ" tới ý nghĩa chiến lược của Tổng tiến công Tết Mậu Thân 1968.',
  'dien-bien-phu-tren-khong-1972-va-dai-thang-1975':
    'Trọng tâm: kết nối thắng lợi quân sự trên bầu trời Hà Nội (12/1972) với Hiệp định Paris (1973), diễn biến thần tốc Chiến dịch Hồ Chí Minh (1975) và tổng kết nguyên nhân thắng lợi, bài học kháng chiến chống Mỹ.',
  'thong-nhat-va-bao-ve-bien-gioi-1975-1985':
    'Trọng tâm: nắm vững quá trình hoàn thành thống nhất nhà nước năm 1976, tính chính nghĩa trong chiến đấu bảo vệ biên giới Tây Nam – phía Bắc và cơ sở lịch sử – pháp lý khẳng định chủ quyền Hoàng Sa, Trường Sa.',
  'cong-cuoc-doi-moi-1986-va-hoi-nhap-quoc-te':
    'Trọng tâm: phân tích bối cảnh khủng hoảng trước 1986, nội dung đột phá của Đại hội VI, bước chuyển đối ngoại đa phương hóa – đa dạng hóa và 5 bài học kinh nghiệm cốt lõi qua gần bốn thập kỷ Đổi mới.',
  'to-chuc-lien-hop-quoc-1945':
    'Trọng tâm: nắm chắc quá trình hình thành từ 1942–1945, mục tiêu và 5 nguyên tắc hoạt động theo Hiến chương, vai trò 6 cơ quan chính, Mục tiêu Phát triển Bền vững (SDGs) và dấu ấn Việt Nam tại LHQ.',
  'trat-tu-hai-cuc-ianta-va-xu-the-da-cuc':
    'Trọng tâm: giải mã quyết định Hội nghị Ianta (2/1945), cục diện đối đầu NATO – Vác-sa-va và các cuộc chiến tranh cục bộ thời Chiến tranh Lạnh, cùng nhân tố chi phối xu thế đa cực thế kỷ XXI.',
  'hinh-thanh-va-phat-trien-asean':
    'Trọng tâm: phân tích bối cảnh thành lập ASEAN (1967), nguyên tắc Hiệp ước Bali (1976), tiến trình mở rộng thành ASEAN 10 và các nhân tố tạo nên sức sống của hợp tác khu vực Đông Nam Á.',
  'cong-dong-asean-2015-va-ba-tru-cot':
    'Trọng tâm: làm rõ nội hàm ba trụ cột Cộng đồng ASEAN (APSC, AEC, ASCC), lộ trình từ Tầm nhìn 2020 tới 2025 – 2045, thách thức nội khối – quốc tế và đóng góp chủ động của Việt Nam.',
  'cach-mang-thang-muoi-nga-va-lien-xo':
    'Trọng tâm: so sánh mục tiêu, tính chất Cách mạng Tháng Hai và Tháng Mười Nga 1917, sự ra đời Liên Xô (1922), sự phát triển hệ thống XHCN sau 1945 và nguyên nhân sụp đổ tại Liên Xô – Đông Âu (1989–1991).',
  'cnxh-tu-1991-va-cai-cach-mo-cua-trung-quoc':
    'Trọng tâm: đánh giá ý nghĩa công cuộc Cải cách – Mở cửa Trung Quốc từ 1978, đối chiếu mô hình đổi mới giữa Trung Quốc – Việt Nam – Lào và khẳng định tính đa dạng con đường đi lên CNXH sau năm 1991.',
  'so-sanh-ba-cuoc-cai-cach-lon':
    'Trọng tâm: rèn kỹ năng so sánh chuyên đề HSG giữa ba cuộc cải cách Hồ Quý Ly, Lê Thánh Tông và Minh Mạng — nhận diện điểm tương đồng, khác biệt và vận dụng bài học quản trị, tinh gọn bộ máy hành chính hiện nay.',
  'kien-truc-dinh-lang-va-thanh-co':
    'Trọng tâm: cảm thụ và giải thích giá trị lịch sử – mỹ thuật – kỹ thuật xây dựng của đình làng Bắc Bộ, Thành nhà Hồ (đá khối), Hoàng thành Thăng Long và Quần thể Di tích Cố đô Huế dưới tiêu chuẩn UNESCO.',
  'ngoai-giao-mem-deo-va-danh-nhan-tieu-bieu':
    'Trọng tâm: phân tích chiều sâu tư tưởng nhân nghĩa – "tâm công" của Nguyễn Trãi, bản lĩnh ngoại giao độc lập tự chủ qua các triều đại và nghệ thuật kết hợp đấu tranh quân sự – ngoại giao giai đoạn 1954–1973.',
};

// ============================================================================
// 4. LESSONS (75 bài học PUBLISHED — giữ nguyên toàn bộ khối gốc & media/quiz)
// ============================================================================
const LESSON_ENRICHMENTS: Record<string, LessonEnrichment> = {
  // --------------------------------------------------------------------------
  // TRACK 1: TIẾN TRÌNH LỊCH SỬ VIỆT NAM (31 bài)
  // --------------------------------------------------------------------------
  'nguon-goc-con-rong-chau-tien-van-lang': {
    heading: 'Phân tích chuyên sâu: Huyền sử và bằng chứng khảo cổ về Văn Lang',
    analysisHtml:
      '<p>Sự hình thành nhà nước Văn Lang không chỉ được lưu giữ qua truyền thuyết <em>“Con Rồng cháu Tiên”</em> mà còn được soi chiếu bởi chuỗi di chỉ khảo cổ học liên tục ở lưu vực sông Hồng: Phùng Nguyên, Đồng Đậu, Gò Mun và Đông Sơn. Tiến trình này phản ánh quy luật phát triển nội sinh từ công xã thị tộc sang liên minh bộ lạc có tổ chức chặt chẽ.</p>' +
      '<ul><li><strong>Động lực thủy lợi và trị thủy:</strong> Canh tác lúa nước ở châu thổ sông Hồng đòi hỏi sức lao động tập thể quy mô lớn để đắp đê, khơi kênh và điều tiết lũ, thúc đẩy liên kết 15 bộ thành một thể chế thống nhất.</li>' +
      '<li><strong>Áp lực tự vệ cộng đồng:</strong> Yêu cầu chống giặc ngoại xâm và bảo vệ đất đai trù phú đã đẩy nhanh quá trình tập trung quyền lực vào tay thủ lĩnh liên minh — các đời vua Hùng.</li>' +
      '<li><strong>Giá trị tinh thần của huyền sử:</strong> Hình tượng bọc trăm trứng khẳng định ý thức cộng đồng đồng bào (“đồng bào” = cùng một bọc) và mối gắn kết miền xuôi – miền ngược từ buổi bình minh dựng nước.</li></ul>',
    comparison: {
      title: 'Đối chiếu góc nhìn Huyền sử và Khảo cổ học về thời Văn Lang',
      colAName: 'Góc nhìn Huyền sử (Truyền thuyết)',
      colBName: 'Góc nhìn Khảo cổ – Sử học',
      rows: [
        {
          criteria: 'Nguồn gốc cộng đồng',
          colA: 'Lạc Long Quân (biển) và Âu Cơ (núi) sinh bọc trăm trứng.',
          colB: 'Sự giao thoa lâu dài giữa cư dân cổ đồng bằng và miền núi Bắc Bộ.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
        {
          criteria: 'Niên đại hình thành',
          colA: 'Truyền thuyết kể 18 đời vua Hùng trị vì hàng nghìn năm.',
          colB: 'Khoảng thế kỷ VII TCN, gắn với văn hóa Đông Sơn sơ kỳ.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
          note: 'Cần hiểu “18 đời” là 18 chi/nhánh thế hệ thủ lĩnh, không phải 18 cá nhân đơn lẻ.',
        },
        {
          criteria: 'Cơ sở kinh tế – xã hội',
          colA: 'Cây lúa, bánh chưng bánh giầy, tục xăm mình, ăn trầu.',
          colB: 'Kinh tế lúa nước dùng lưỡi cày đồng, phân hóa giàu – nghèo rõ trong mộ táng.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Nhà nước Văn Lang ra đời khoảng <strong>thế kỷ VII TCN</strong> trên nền tảng văn hóa Đông Sơn, kinh đô đặt tại <strong>Phong Châu</strong> (Phú Thọ ngày nay).</li>' +
      '<li>Hai động lực quyết định sự xuất hiện nhà nước sơ khai là <strong>trị thủy làm nông nghiệp</strong> và <strong>chống ngoại xâm</strong>.</li>' +
      '<li>Sử dụng truyền thuyết cần kết hợp phê phán sử liệu và đối chiếu hiện vật khảo cổ học.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 1); Viện Sử học — Lịch sử Việt Nam tập 1; SGK Lịch sử 10 (CT GDPT 2018).',
  },

  'to-chuc-va-doi-song-thoi-vua-hung': {
    heading: 'Phân tích chuyên sâu: Thiết chế sơ khai và đời sống cư dân Lạc Việt',
    analysisHtml:
      '<p>So với các nhà nước phương Đông cổ đại có bộ máy quan liêu và luật pháp thành văn hoàn chỉnh, nhà nước Văn Lang mang tính chất <strong>nhà nước sơ khai</strong> (tổ chức kiểu liên minh bộ lạc chuyển hóa). Quyền lực vận hành dựa trên uy tín dòng dõi, tập quán cộng đồng và mối quan hệ huyết thống – láng giềng bền chặt.</p>' +
      '<ul><li><strong>Phân tầng bộ máy hành chính:</strong> Đứng đầu cả nước là Hùng Vương, giúp việc có Lạc hầu (văn) và Lạc tướng (võ) cai quản 15 bộ. Ở cơ sở, các chiềng, chạ do Bồ chính (già làng) điều hành theo luật tục truyền miệng.</li>' +
      '<li><strong>Tư liệu sinh hoạt đặc trưng:</strong> Cư dân ở nhà sàn để tránh ẩm thấp và thú dữ, mặc khố/váy phù hợp khí hậu nhiệt đới gió mùa, đi lại chủ yếu bằng thuyền độc mộc trên mạng lưới sông ngòi dày đặc.</li>' +
      '<li><strong>Ý nghĩa lịch sử lâu dài:</strong> Dù chưa có chữ viết hay quân đội thường trực lớn, thiết chế chiềng – chạ đã đặt nền móng cho cấu trúc <em>làng xã Việt Nam</em> tồn tại bền vững suốt nghìn năm Bắc thuộc.</li></ul>',
    quote: {
      quoteText:
        'Vua Hùng dựng nước, đặt tên nước là Văn Lang, chia nước làm 15 bộ... đặt tướng văn gọi là Lạc hầu, tướng võ gọi là Lạc tướng; con trai vua gọi là Quan lang, con gái vua gọi là Mỵ nương.',
      author: 'Ngô Sĩ Liên (chủ biên)',
      sourceContext: 'Đại Việt sử ký toàn thư — Ngoại kỷ, quyển 1',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Ba tầng quyền lực của Văn Lang: <strong>Hùng Vương – Lạc hầu/Lạc tướng – Bồ chính</strong>.</li>' +
      '<li>Tính chất: Nhà nước còn sơ khai, chưa có luật thành văn và bộ máy chuyên nghiệp đồ sộ.</li>' +
      '<li>Nền kinh tế chủ đạo: Nông nghiệp trồng lúa nước kết hợp thủ công đúc đồng, làm gốm và đánh bắt thủy sản.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 1); Viện Sử học — Lịch sử Việt Nam cổ đại; Hà Văn Tấn (chủ biên) — Khảo cổ học Việt Nam tập 2.',
  },

  'van-hoa-dong-son-va-nghe-thuat-duc-dong': {
    heading: 'Phân tích chuyên sâu: Kỹ nghệ luyện kim và biểu tượng trống đồng Đông Sơn',
    analysisHtml:
      '<p>Văn hóa Đông Sơn (thế kỷ VII TCN – thế kỷ I–II SCN) đánh dấu bước trưởng thành rực rỡ nhất của thời đại kim khí ở Việt Nam và khu vực Đông Nam Á lục địa. Điểm đột phá không chỉ nằm ở số lượng hiện vật lớn mà còn ở <strong>tư duy hợp kim và kỹ thuật đúc khuôn mang nhiều mảnh</strong> có độ chính xác cao.</p>' +
      '<ul><li><strong>Làm chủ hợp kim đồng – thiếc – chì:</strong> Tỷ lệ pha trộn thay đổi linh hoạt theo công năng (vũ khí cần độ cứng sắc, trống đồng cần độ dẻo và âm vang), chứng tỏ trình độ tri thức thực nghiệm cao của thợ đúc Việt cổ.</li>' +
      '<li><strong>Tài liệu hóa đời sống trên mặt trống:</strong> Hình ngôi sao nhiều cánh ở tâm, đàn chim Lạc bay ngược chiều kim đồng hồ, cảnh giã gạo, múa hát và thuyền chiến trên trống Ngọc Lũ, Hoàng Hạ chính là bộ “bách khoa thư bằng hình ảnh” của cư dân Lạc Việt.</li>' +
      '<li><strong>Sức lan tỏa khu vực:</strong> Hiện vật trống đồng Đông Sơn được phát hiện rộng khắp từ Bắc Bộ, Trung Bộ đến Tây Nguyên và nhiều quốc gia Đông Nam Á, chứng minh vị thế giao lưu văn hóa – thương mại năng động.</li></ul>',
    comparison: {
      title: 'Sự chuyển biến từ Văn hóa Phùng Nguyên đến Văn hóa Đông Sơn',
      colAName: 'Giai đoạn Phùng Nguyên (Sơ kỳ đồng)',
      colBName: 'Giai đoạn Đông Sơn (Sắt sớm – Đồng thau đỉnh cao)',
      rows: [
        {
          criteria: 'Vật liệu công cụ chính',
          colA: 'Đá mài tinh xảo chiếm ưu thế, mới xuất hiện vài mảnh đồng nhỏ.',
          colB: 'Công cụ đồng thau phổ biến và đã bắt đầu sử dụng đồ sắt.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Năng suất nông nghiệp',
          colA: 'Canh tác sơ khai bằng cuốc đá, săn bắt – hái lượm còn cao.',
          colB: 'Dùng lưỡi cày đồng với sức kéo trâu bò, tạo ra thặng dư xã hội.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Biểu tượng văn hóa',
          colA: 'Gốm hoa văn chữ S, đồ trang sức bằng đá ngọc.',
          colB: 'Trống đồng Đông Sơn, thạp đồng, dao găm cán hình người.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    quote: {
      quoteText:
        'Trống đồng Đông Sơn là sản phẩm kết tinh cao nhất của trình độ kỹ thuật, mỹ thuật và tư duy biểu tượng của cư dân Việt cổ thời kỳ dựng nước.',
      author: 'Viện Khảo cổ học Việt Nam',
      sourceContext: 'Trống đồng Đông Sơn — Nghiên cứu tổng hợp khảo cổ học',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Trống đồng Ngọc Lũ</strong> là hiện vật tiêu biểu nhất về bố cục đối xứng và nghệ thuật tạo hình Đông Sơn.</li>' +
      '<li>Chức năng đa tầng của trống đồng: nhạc khí lễ hội, hiệu lệnh quân sự và biểu tượng quyền uy của tầng lớp thủ lĩnh.</li>' +
      '<li>Văn hóa Đông Sơn tạo ra nền tảng vật chất và tinh thần trực tiếp cho sự ra đời của Văn Lang – Âu Lạc.</li></ul>',
    sourceReferenceNote:
      'Viện Khảo cổ học — Văn hóa Đông Sơn ở Việt Nam; Phạm Huy Thông (chủ biên) — Trống đồng Đông Sơn; SGK Lịch sử 10 (CT GDPT 2018).',
  },

  'an-duong-vuong-va-ky-tich-co-loa': {
    heading: 'Phân tích chuyên sâu: Kiến trúc phòng thủ Cổ Loa và sức mạnh quân sự Âu Lạc',
    analysisHtml:
      '<p>Sau cuộc kháng chiến thắng lợi chống quân Tần (cuối thế kỷ III TCN), Thục Phán – An Dương Vương hợp nhất người Tây Âu và Lạc Việt lập nước Âu Lạc, dời trung tâm quyền lực từ vùng trung du Phong Châu xuống <strong>đồng bằng Cổ Loa</strong> (Đông Anh, Hà Nội). Đây là quyết định địa chính trị mang tầm chiến lược dài hạn.</p>' +
      '<ul><li><strong>Cấu trúc thành ốc ba vòng độc đáo:</strong> Chu vi vòng ngoài dài khoảng 8 km, vòng giữa 6,5 km và vòng trong 1,65 km, kết hợp hào nước sâu nối liền sông Hoàng tạo thành thế phòng thủ liên hoàn thủy – bộ hiếm có ở Đông Nam Á cổ đại.</li>' +
      '<li><strong>Tổ hợp công binh và vũ khí hàng loạt:</strong> Việc phát hiện kho hàng vạn mũi tên đồng ba cạnh sắc tại Cầu Vực chứng tỏ Âu Lạc đã đạt tới trình độ tổ chức sản xuất vũ khí tập trung, kết hợp nỏ bắn nhiều mũi (nỏ liên châu) mang lại ưu thế hỏa lực vượt trội.</li>' +
      '<li><strong>Bước tiến về nhà nước:</strong> So với Văn Lang, Âu Lạc có kinh đô kiên cố, quân đội thường trực mạnh hơn, lãnh thổ mở rộng và vị thế chính trị – ngoại giao rõ nét hơn trước áp lực từ phương Bắc.</li></ul>',
    quote: {
      quoteText:
        'Thành Cổ Loa đắp xoáy trôn ốc, vừa là kinh đô chính trị, vừa là căn cứ quân sự lợi hại bảo vệ trung tâm đồng bằng sông Hồng.',
      author: 'Phan Huy Lê (chủ biên)',
      sourceContext: 'Lịch sử Việt Nam tập 1 — Chương thời đại Hùng Vương – An Dương Vương',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Nước Âu Lạc ra đời khoảng <strong>208 TCN</strong> (hoặc cuối TK III TCN), kết nối liên minh người <strong>Tây Âu và Lạc Việt</strong>.</li>' +
      '<li>Thành Cổ Loa là tòa thành cổ lớn nhất, có quy hoạch quân sự – thủy văn sớm nhất còn dấu tích ở Việt Nam.</li>' +
      '<li>Lợi thế quân sự nỏ đồng và địa thế hào nước từng giúp Âu Lạc nhiều lần đánh bại cuộc tấn công trực diện của Triệu Đà.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 1); Viện Khảo cổ học — Báo cáo khai quật di tích Cổ Loa; Phan Huy Lê — Lịch sử Việt Nam tập 1.',
  },

  'bai-hoc-khang-chien-chong-trieu-da-179-tcn': {
    heading: 'Phân tích chuyên sâu: Nguyên nhân thất bại và bài học giữ nước năm 179 TCN',
    analysisHtml:
      '<p>Sự sụp đổ của Âu Lạc năm 179 TCN trước Triệu Đà (vua nước Nam Việt) là một trong những bi kịch lớn đầu tiên của lịch sử dân tộc, mở màn cho hơn một nghìn năm Bắc thuộc. Nghiên cứu sự kiện này cần bóc tách đằng sau lớp vỏ huyền thoại Mỵ Châu – Trọng Thủy để nhìn thẳng vào quy luật chính trị – quân sự.</p>' +
      '<ul><li><strong>Địch chuyển sang chiến thuật gián điệp và chia rẽ:</strong> Sau khi thất bại trong chiến tranh tổng lực, Triệu Đà dùng mưu cầu hòa, cài gián điệp vào nội bộ triều đình, khai thác sơ hở bảo mật quốc gia để phá vỡ thế phòng thủ từ bên trong.</li>' +
      '<li><strong>Sai lầm chủ quan và mất đoàn kết nội bộ:</strong> An Dương Vương nghe lời gièm pha, gạt bỏ các tướng giỏi trung thành (Cao Lỗ, Nồi Hầu), lơ là phòng bị ngay khi hòa bình mong manh, làm tê liệt sức chiến đấu của quân dân.</li>' +
      '<li><strong>Bài học lịch sử trường tồn:</strong> Mọi chiến thắng quân sự đều có thể bị xóa sạch nếu mất cảnh giác trước âm mưu “diễn biến mềm”, đánh mất kỷ cương bảo mật và để rạn nứt khối đại đoàn kết trong triều – ngoài dân.</li></ul>',
    comparison: {
      title: 'Hai giai đoạn trong cuộc kháng chiến chống Triệu Đà',
      colAName: 'Giai đoạn đầu (Phòng ngự thành công)',
      colBName: 'Giai đoạn cuối (Thất bại năm 179 TCN)',
      rows: [
        {
          criteria: 'Tương quan tinh thần',
          colA: 'Nội bộ đồng lòng, tin dùng tướng tài Cao Lỗ, phòng bị chặt chẽ.',
          colB: 'Chủ quan, trọng kẻ xu nịnh, loại bỏ trung thần.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Thủ đoạn của Triệu Đà',
          colA: 'Đánh trực diện bằng quân sự vào phòng tuyến Cổ Loa.',
          colB: 'Cầu hòa, gián điệp, làm suy yếu phòng thủ từ bên trong.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Kết quả lịch sử',
          colA: 'Đánh lui quân xâm lược, giữ vững độc lập Âu Lạc.',
          colB: 'Cổ Loa thất thủ, nước Âu Lạc rơi vào ách đô hộ phương Bắc.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    quote: {
      quoteText:
        'Vì nhà vua không lo phòng bị, để giặc ở ngay sau lưng... nên mới ra nỗi mất nước. Âu Lạc mất là mất ở lòng người chủ quan, nào phải tại nỏ thần.',
      author: 'Đúc kết sử học hiện đại',
      sourceContext: 'Tổng hợp nhận định về biến cố 179 TCN — Viện Sử học',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Mốc <strong>179 TCN</strong> đánh dấu sự kết thúc thời đại dựng nước độc lập đầu tiên và khởi đầu thời kỳ Bắc thuộc.</li>' +
      '<li>Bài học xuyên suốt: <strong>độc lập chỉ bền vững khi đi kèm cảnh giác chiến lược, bảo mật và trọng dụng nhân tài</strong>.</li>' +
      '<li>Biểu tượng lịch sử Mỵ Châu – Trọng Thủy là lời nhắc sâu sắc về ranh giới giữa tình cảm cá nhân và lợi ích quốc gia.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 1); Viện Sử học — Lịch sử Việt Nam tập 1; Đề khảo sát HSG Lịch sử 12.',
  },

  'khoi-nghia-hai-ba-trung-nam-40': {
    heading: 'Phân tích chuyên sâu: Chính sách đồng hóa nhà Hán và tầm vóc cuộc khởi nghĩa năm 40',
    analysisHtml:
      '<p>Khởi nghĩa Hai Bà Trưng (mùa xuân năm 40) bùng nổ trong bối cảnh nhà Đông Hán đẩy mạnh chính sách cai trị trực tiếp, biến chế độ lạc tướng cha truyền con nối thành quan lại Hán, cưỡng ép đồng hóa phong tục và bóc lột thuế khóa nặng nề (thái thú Tô Định nổi tiếng tàn bạo).</p>' +
      '<ul><li><strong>Sức mạnh liên kết toàn dân:</strong> Từ cửa sông Hát (Hát Môn), cuộc khởi nghĩa nhanh chóng thu hút đông đảo hào kiệt, nữ tướng và nông dân khắp 65 thành thuộc Giao Chỉ, Cửu Chân, Nhật Nam và Hợp Phố.</li>' +
      '<li><strong>Ý nghĩa tái lập chính quyền độc lập:</strong> Trưng Trắc xưng vương, đóng đô ở Mê Linh, miễn thuế hai năm cho dân — bước khẳng định dứt khoát rằng cộng đồng Lạc Việt là một quốc gia có chủ quyền, không chịu hòa tan vào đế chế Hán.</li>' +
      '<li><strong>Tầm vóc thời đại của phụ nữ Việt Nam:</strong> Lần đầu tiên trong lịch sử khu vực Đông Á, hai người phụ nữ trực tiếp lãnh đạo cuộc chiến tranh giải phóng dân tộc quy mô lớn và đứng đầu triều đình độc lập suốt 3 năm (40–43).</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Nguyên nhân sâu xa: ách bóc lột nặng nề và chính sách đồng hóa tàn bạo của nhà Hán (Tô Định).</li>' +
      '<li>Kết quả ban đầu: giải phóng <strong>65 thành</strong>, lập chính quyền tự chủ đóng đô ở <strong>Mê Linh</strong> (40–43).</li>' +
      '<li>Khẳng định truyền thống quật cường <em>“giặc đến nhà, đàn bà cũng đánh”</em> và đặt nền móng tinh thần cho các cuộc khởi nghĩa sau.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 3); Hậu Hán thư (Nam Man Tây Nam Di liệt truyện); Viện Sử học — Lịch sử Việt Nam tập 2.',
  },

  'khoi-nghia-ba-trieu-song-ma': {
    heading: 'Phân tích chuyên sâu: Từ tinh thần bất khuất năm 248 đến nhà nước Vạn Xuân (542)',
    analysisHtml:
      '<p>Sau hai thế kỷ nằm dưới sự kìm kẹp của nhà Ngô và tiếp đó là nhà Lương, tinh thần độc lập của người Việt không hề mai một mà chuyển hóa mạnh mẽ từ ý chí tự vệ sang khát vọng <strong>xây dựng quốc hiệu và triều đình riêng</strong>.</p>' +
      '<ul><li><strong>Khởi nghĩa Bà Triệu (248):</strong> Khởi phát từ Cửu Chân (Thanh Hóa), Triệu Thị Trinh cùng anh trai Triệu Quốc Đạt làm rung chuyển toàn bộ chính quyền đô hộ Đông Ngô tại Giao Châu, buộc quân Ngô thốt lên: <em>“Hoành qua đương hổ dị, đối diện Bà Vương nan”</em>.</li>' +
      '<li><strong>Bước nhảy vọt với Lý Bí và nước Vạn Xuân (542–602):</strong> Khác với nhiều cuộc nổi dậy trước đó chỉ dừng ở giải phóng địa phương, Lý Bí đã đánh đuổi thứ sử nhà Lương (Tiêu Tư), <strong>xưng đế (Lý Nam Đế)</strong>, đặt quốc hiệu <strong>Vạn Xuân</strong>, niên hiệu Thiên Đức, dựng điện Vạn Thọ và xây chùa Trấn Quốc (chùa Khai Quốc) bên sông Hồng.</li>' +
      '<li><strong>Chiến tranh du kích của Triệu Quang Phục:</strong> Trong đầm Dạ Trạch hiểm trở, Triệu Quang Phục sáng tạo lối đánh ngày ẩn đêm tiến, giữ vững nền độc lập Vạn Xuân thêm hơn nửa thế kỷ trước sức ép đế chế phương Bắc.</li></ul>',
    comparison: {
      title: 'So sánh bước tiến giữa Khởi nghĩa Bà Triệu (248) và Nhà nước Vạn Xuân (542)',
      colAName: 'Khởi nghĩa Bà Triệu (248)',
      colBName: 'Khởi nghĩa Lý Bí – Vạn Xuân (542–602)',
      rows: [
        {
          criteria: 'Đối tượng đánh đổ',
          colA: 'Chính quyền đô hộ nhà Đông Ngô.',
          colB: 'Chính quyền đô hộ nhà Lương (Trung Quốc).',
          emphasis: ComparisonRowEmphasis.NEUTRAL,
        },
        {
          criteria: 'Thiết chế đạt được',
          colA: 'Chưa kịp lập triều đình lâu dài, bị đàn áp sau vài tháng.',
          colB: 'Xưng đế ngang hàng Bắc triều, đặt quốc hiệu, niên hiệu, triều nghi riêng.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Nghệ thuật quân sự nổi bật',
          colA: 'Tấn công trực diện đồn ải quân Ngô từ căn cứ núi Nưa.',
          colB: 'Kết hợp chiến tranh chính quy (Lý Bí) và du kích đầm lầy Dạ Trạch (Triệu Quang Phục).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    quote: {
      quoteText:
        'Tôi muốn cưỡi cơn gió mạnh, đạp luồng sóng dữ, chém cá kình ở biển Đông, đánh đuổi quân Ngô, giành lại giang sơn, cởi ách nô lệ, chứ tôi không chịu khom lưng làm tỳ thiếp người ta!',
      author: 'Bà Triệu (Triệu Thị Trinh)',
      sourceContext: 'Ghi chép trong sử liệu dân gian & Đại Nam quốc sử diễn ca',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Khởi nghĩa Bà Triệu (248) chứng minh sức phản kháng không tắt dưới ách nhà Ngô.</li>' +
      '<li>Quốc hiệu <strong>Vạn Xuân</strong> (544) mang ý nghĩa cầu mong giang sơn xã tắc bền vững muôn mùa xuân.</li>' +
      '<li>Chiến thuật đầm Dạ Trạch của Triệu Quang Phục là tiền đề sớm của <strong>nghệ thuật chiến tranh du kích Việt Nam</strong>.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 4); Lương thư & Trần thư; Viện Sử học — Lịch sử Việt Nam tập 2.',
  },

  'mai-thuc-loan-va-phung-hung-chong-nha-duong': {
    heading: 'Phân tích chuyên sâu: Chống ách đô hộ nhà Đường thế kỷ VIII',
    analysisHtml:
      '<p>Thời kỳ nhà Đường thiết lập <strong>An Nam đô hộ phủ</strong> (679), chế độ bóc lột tô thuế và cống nạp đạt mức khốc liệt (trong đó có nạn gánh quả vải tươi tiến cống tận kinh đô Trường An). Hai cuộc khởi nghĩa lớn của Mai Thúc Loan và Phùng Hưng phản ánh tinh thần đoàn kết rộng mở của các tầng lớp nhân dân.</p>' +
      '<ul><li><strong>Khởi nghĩa Hoan Châu của Mai Thúc Loan (722):</strong> Xuất phát từ tầng lớp dân nghèo vùng Nghệ An – Hà Tĩnh, Mai Hắc Đế biết liên kết cả lực lượng miền xuôi, miền núi và các nước láng giềng (Chăm-pa, Chân Lạp), xây dựng thành Vạn An làm căn cứ, làm chủ phủ thành Tống Bình trong một thời gian dài.</li>' +
      '<li><strong>Khởi nghĩa Đường Lâm của Phùng Hưng (776–791):</strong> Là cuộc vùng dậy của hào trưởng và nhân dân địa phương chống lại sự hà khắc của viên đô hộ Cao Chính Bình. Sau khi vây hạ thành Tống Bình, Phùng Hưng tự nắm quyền quản lý, được nhân dân tôn kính gọi là <strong>Bố Cái Đại Vương</strong>.</li>' +
      '<li><strong>Ý nghĩa lịch sử nối tiếp:</strong> Dù cuối cùng bị nhà Đường điều đại quân đàn áp, hai cuộc khởi nghĩa đã làm lung lay bộ máy cai trị ở Tống Bình và bồi đắp nguồn lực hào trưởng địa phương — cơ sở trực tiếp cho họ Khúc giành quyền tự chủ đầu thế kỷ X.</li></ul>',
    quote: {
      quoteText:
        'Dân ta vì không chịu nổi sự hà khắc của quan đô hộ nhà Đường mà đồng lòng tôn Phùng Hưng làm thủ lĩnh, đánh chiếm Tống Bình, lo việc cai trị cho dân.',
      author: 'Ngô Sĩ Liên (chủ biên)',
      sourceContext: 'Tổng thuật theo Đại Việt sử ký toàn thư — Ngoại kỷ, quyển 5',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Mai Thúc Loan (722):</strong> Xưng Mai Hắc Đế, lập căn cứ thành Vạn An (Nghệ An), có yếu tố liên kết khu vực.</li>' +
      '<li><strong>Phùng Hưng (776–791):</strong> Làm chủ Tống Bình, mở ra thời kỳ suy yếu nghiêm trọng của An Nam đô hộ phủ.</li>' +
      '<li>Cả hai đều là tiền đề trực tiếp giúp người Việt tự tin bước sang thời kỳ tự chủ thế kỷ X.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 5); Việt sử lược; Phan Huy Lê — Lịch sử Việt Nam tập 2.',
  },

  'khuc-thua-du-va-nen-tu-chu-the-ky-x': {
    heading: 'Phân tích chuyên sâu: Nghệ thuật ngoại giao “danh nghĩa – thực quyền” thời họ Khúc',
    analysisHtml:
      '<p>Đầu thế kỷ X, nhà Đường suy sụp nhanh chóng và bị phiên trấn xâu xé. Hào trưởng <strong>Khúc Thừa Dụ</strong> (Hồng Châu, Hải Dương) đã nắm bắt chính xác khoảng trống quyền lực này để thực hiện cuộc giành quyền tự chủ ít đổ máu bậc nhất lịch sử Việt Nam năm 905.</p>' +
      '<ul><li><strong>Sách lược ngoại giao khôn khéo:</strong> Khúc Thừa Dụ vẫn xưng <em>Tiết độ sứ</em> (chức quan nhà Đường) để tránh khiêu khích quân sự trực diện từ phương Bắc, nhưng trong thực tế lại nắm toàn bộ quyền bổ nhiệm quan lại, thu thuế và giữ yên trật tự tại An Nam.</li>' +
      '<li><strong>Cải cách hành chính của Khúc Hạo:</strong> Ông đặt ra phương châm trị nước nhân văn <em>“chính sự cốt chuộng khoan dung, giản dị, nhân dân đều được yên vui”</em>; xóa bỏ hộ tịch – thuế khóa tàn bạo cũ, chia lại châu – phủ – giáp – xã và đặt mức thuế công bằng.</li>' +
      '<li><strong>Nối tiếp bởi Dương Đình Nghệ (931):</strong> Khi Nam Hán sang xâm lược, Dương Đình Nghệ (tướng cũ họ Khúc) đã huy động 3.000 nghĩa tử đánh chiếm lại Tống Bình, giữ vững nền tự chủ và trao lại cơ đồ cho con rể Ngô Quyền.</li></ul>',
    comparison: {
      title: 'Sự khác biệt giữa chính quyền đô hộ nhà Đường và Chính quyền tự chủ họ Khúc',
      colAName: 'An Nam đô hộ phủ (Nhà Đường)',
      colBName: 'Chính quyền tự chủ họ Khúc (905–930)',
      rows: [
        {
          criteria: 'Người đứng đầu',
          colA: 'Quan đô hộ người phương Bắc do triều đình Đường bổ nhiệm.',
          colB: 'Hào trưởng người Việt (Khúc Thừa Dụ, Khúc Hạo) tự nắm quyền.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Chính sách thuế & hành chính',
          colA: 'Tô thuế nặng nề, cống nạp khắc nghiệt, cai trị hà khắc.',
          colB: 'Khoan dung, giản dị, lập lại sổ hộ tịch và mức thuế công bằng.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Quan hệ đối ngoại',
          colA: 'Trực thuộc hoàn toàn vào đế chế Đường.',
          colB: 'Giữ danh nghĩa “Tiết độ sứ” mềm dẻo để bảo toàn thực quyền độc lập.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    quote: {
      quoteText:
        'Chính sự cốt chuộng khoan dung, giản dị, nhân dân đều được yên vui.',
      author: 'Khúc Hạo',
      sourceContext: 'Đại Việt sử ký toàn thư — Ngoại kỷ, quyển 5',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Năm <strong>905</strong> là mốc mở đầu <strong>giai đoạn bản lề tự chủ</strong> (Khúc Thừa Dụ – Khúc Hạo – Dương Đình Nghệ).</li>' +
      '<li>Cải cách của Khúc Hạo là cuộc cải cách hành chính – thuế khóa đầu tiên của chính quyền người Việt sau hơn 1.000 năm.</li>' +
      '<li>Chủ quyền thực tế thời họ Khúc là bệ phóng trực tiếp cho chiến thắng Bạch Đằng năm 938.</li></ul>',
    sourceReferenceNote:
      'Việt sử lược (quyển thượng); Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 5); SGK Lịch sử 10 (CT GDPT 2018).',
  },

  'chien-thang-bach-dang-938-ngo-quyen': {
    heading: 'Phân tích chuyên sâu: Nghệ thuật quân sự thủy chiến và ý nghĩa thời đại năm 938',
    analysisHtml:
      '<p>Trận quyết chiến chiến lược trên sông Bạch Đằng cuối năm 938 do <strong>Ngô Quyền</strong> chỉ huy đã đánh tan mưu đồ tái thôn tính của nhà Nam Hán (do Hoàng Thao dẫn đầu), khép lại vĩnh viễn thời kỳ hơn một thiên niên kỷ Bắc thuộc.</p>' +
      '<ul><li><strong>Đọc vị địa hình – thủy văn bậc thầy:</strong> Bạch Đằng có độ chênh lệch thủy triều lớn (lên xuống tới 3–4 mét). Ngô Quyền cho đẽo cọc gỗ đầu vạt nhọn, bịt sắt, đóng ngầm ở vùng cửa sông nơi lòng sông rộng, biến tự nhiên thành vũ khí sát thương chiến lược.</li>' +
      '<li><strong>Nhử địch vào bẫy đúng điểm rơi thời gian:</strong> Đội thuyền nhẹ của quân ta khiêu chiến rồi giả thua khi nước triều đang lên để lùa toàn bộ hạm đội nặng nề của Nam Hán vào bãi cọc. Khi nước rút xiết, quân ta quay lại phản công quyết liệt từ hai bờ và chính diện.</li>' +
      '<li><strong>Bước ngoặt mở kỷ nguyên độc lập:</strong> Năm 939, Ngô Quyền xưng Vương, bỏ hẳn chức Tiết độ sứ của ngoại bang, đóng đô ở Cổ Loa (tiếp nối truyền thống Âu Lạc), xác lập hoàn chỉnh nền độc lập tự chủ quốc gia.</li></ul>',
    comparison: {
      title: 'Chiến trận Bạch Đằng 938 so với Chiến thắng Bạch Đằng 1288',
      colAName: 'Ngô Quyền (938) — Chống Nam Hán',
      colBName: 'Trần Hưng Đạo (1288) — Chống Nguyên',
      rows: [
        {
          criteria: 'Mục tiêu chiến lược',
          colA: 'Chặn đứng xâm lược khi giặc mới tiến vào, chấm dứt 1.000 năm Bắc thuộc.',
          colB: 'Chặn đường rút lui của thủy quân Ô Mã Nhi, kết thúc toàn thắng lần 3.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Nguyên lý nghệ thuật',
          colA: 'Cọc ngầm kết hợp lợi dụng con nước thủy triều và nhử địch.',
          colB: 'Kế thừa sáng tạo trận địa cọc Bạch Đằng, kết hợp mai phục bộ – thủy liên hoàn.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Thời điểm chiến thắng: <strong>Cuối năm 938</strong>; Ngô Quyền xưng vương năm <strong>939</strong>, đóng đô tại Cổ Loa.</li>' +
      '<li>Giá trị quân sự: mở ra truyền thống <strong>“lấy ít địch nhiều, lợi dụng địa lợi – thiên thời”</strong> trên chiến trường sông nước.</li>' +
      '<li>Sử gia Lê Văn Hưu ca ngợi Ngô Quyền là <em>“Tổ trung hưng”</em> khôi phục chính thống độc lập cho nước Việt.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Ngoại kỷ, quyển 5); Lịch sử Quân sự Việt Nam tập 3; SGK Lịch sử 10 (CT GDPT 2018).',
  },

  'dinh-bo-linh-va-le-hoan-bao-ve-dai-co-viet': {
    heading: 'Phân tích chuyên sâu: Từ dẹp loạn 12 sứ quân đến đánh bại quân Tống năm 981',
    analysisHtml:
      '<p>Sau khi nhà Ngô suy yếu (từ năm 944), đất nước rơi vào cục diện chia cắt của 12 sứ quân cát cứ, tạo kẽ hở cho nhà Tống mới thống nhất Trung Hoa rình rập xâm lược. Hai nhân vật kiệt xuất <strong>Đinh Bộ Lĩnh</strong> và <strong>Lê Hoàn</strong> đã giải quyết trọn vẹn hai nhiệm vụ lịch sử cấp bách: thống nhất nội bộ và bảo vệ độc lập.</p>' +
      '<ul><li><strong>Đinh Tiên Hoàng dựng nước Đại Cồ Việt (968):</strong> Bằng tài thao lược và nghệ thuật thu phục lòng người (đánh kết hợp liên minh như với sứ quân Trần Lãm), Đinh Bộ Lĩnh nhanh chóng chấm dứt nội chiến, xưng Hoàng đế ngang hàng nhà Tống, đặt quốc hiệu <strong>Đại Cồ Việt</strong>, niên hiệu Thái Bình và đúc đồng tiền đầu tiên (<em>Thái Bình hưng bảo</em>).</li>' +
      '<li><strong>Tầm nhìn đặt đô ở Hoa Lư:</strong> Dựa vào núi đá vôi và sông nước hiểm trở của Ninh Bình, Hoa Lư là kinh đô quân sự – phòng thủ vững chắc trong buổi đầu độc lập còn non trẻ.</li>' +
      '<li><strong>Lê Hoàn phá Tống (981) — “Thập đạo tướng quân” giữ nước:</strong> Khi nhà Tống lợi dụng triều Đinh suy yếu kéo quân thủy – bộ sang đánh, thái hậu Dương Vân Nga cùng triều thần trao long bào cho Lê Hoàn. Ông bố trí bãi cọc trên sông Bạch Đằng và phục kích ải Chi Lăng, tiêu diệt tướng giặc Hầu Nhân Bảo, giữ vững giang sơn.</li></ul>',
    quote: {
      quoteText:
        'Vua Lê Đại Hành giết được Hầu Nhân Bảo, bắt sống Quách Quân Biện, đánh lui quân Tống, làm cho người phương Bắc khiếp sợ, công giữ nước thật vĩ đại.',
      author: 'Lê Văn Hưu',
      sourceContext: 'Trích lời bình trong Đại Việt sử ký toàn thư — Bản kỷ, quyển 1',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Năm 968:</strong> Đinh Bộ Lĩnh thống nhất đất nước, lập quốc hiệu <strong>Đại Cồ Việt</strong> (Nước Việt lớn).</li>' +
      '<li><strong>Năm 981:</strong> Lê Hoàn đại phá quân Tống lần thứ nhất trên hai mặt trận đường thủy (Bạch Đằng) và đường bộ (Chi Lăng).</li>' +
      '<li>Tinh thần <em>“đặt lợi ích dân tộc trên quyền lợi dòng họ”</em> của Dương Vân Nga – Lê Hoàn là bài học chính trị sâu sắc.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 1); Viện Sử học — Lịch sử Việt Nam tập 2; Lịch sử Quân sự Việt Nam tập 3.',
  },

  'chieu-doi-do-1010-va-nen-van-hien-nha-ly': {
    heading: 'Phân tích chuyên sâu: Tầm nhìn địa chính trị và văn minh của Chiếu dời đô (1010)',
    analysisHtml:
      '<p>Nếu thế kỷ X là thời kỳ <strong>“cầm cự và phòng thủ”</strong> với kinh đô núi đá Hoa Lư, thì đầu thế kỷ XI, đất nước bước sang thời kỳ <strong>“khai mở và phát triển”</strong>. Việc Lý Công Uẩn (Lý Thái Tổ) ban <em>Chiếu dời đô</em> năm 1010 từ Hoa Lư ra thành Đại La và đổi tên thành <strong>Thăng Long</strong> (Rồng bay lên) là bước ngoặt kiến tạo quốc gia nghìn năm.</p>' +
      '<ul><li><strong>Tư duy chiến lược vượt trội:</strong> Thành Đại La nằm ở trung tâm đồng bằng sông Hồng rộng lớn, đất cao ráo, không bị ngập lụt, giao thông thủy – bộ thuận tiện “trọng yếu của bốn phương”, lý tưởng cho kinh tế, văn hóa và quản trị hành chính thống nhất lâu dài.</li>' +
      '<li><strong>Kế thừa và đổi mới thể chế:</strong> Nhà Lý ban hành bộ luật thành văn đầu tiên (<em>Hình thư</em>, năm 1042), đổi quốc hiệu thành <strong>Đại Việt</strong> (1054), xây dựng <strong>Văn Miếu</strong> (1070) và mở khoa thi Nho học đầu tiên (1075) cùng Quốc Tử Giám (1076) — đặt nền tảng cho nền hành chính pháp quyền và khoa cử Việt Nam.</li>' +
      '<li><strong>Quân đội “Ngụ binh ư nông”:</strong> Gửi binh ở ruộng vừa đảm bảo nguồn lương thực dồi dào thời bình, vừa có lực lượng chiến đấu nhanh chóng khi có biến.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Năm 1010:</strong> Lý Thái Tổ dời đô từ Hoa Lư về Thăng Long (Đại La).</li>' +
      '<li>Các cột mốc thể chế vàng thời Lý: <strong>Hình thư (1042)</strong>, quốc hiệu <strong>Đại Việt (1054)</strong>, <strong>Văn Miếu (1070)</strong>, khoa thi đầu tiên (1075), <strong>Quốc Tử Giám (1076)</strong>.</li>' +
      '<li>Chính sách <em>Ngụ binh ư nông</em> giúp nhà Lý duy trì hòa bình, kinh tế thịnh đạt và tiềm lực quốc phòng mạnh.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 2–3); Chiếu dời đô (1010 — bản dịch Viện Văn học); Viện Sử học — Lịch sử Việt Nam tập 2.',
  },

  'kinh-te-phat-giao-va-nghe-thuat-kien-truc-thoi-ly': {
    heading: 'Phân tích chuyên sâu: Nền tảng kinh tế nông nghiệp và mỹ thuật Phật giáo thời Lý',
    analysisHtml:
      '<p>Thời Lý (1009–1225) được xem là giai đoạn đặt nền móng vững chắc cho <strong>văn minh Đại Việt</strong> trên cả ba phương diện: kinh tế nông nghiệp bền vững, Phật giáo nhập thế và nghệ thuật tạo hình giàu bản sắc dân tộc.</p>' +
      '<ul><li><strong>Chính sách khuyến nông và đắp đê:</strong> Các vua Lý đích thân thực hiện lễ <em>Tịch điền</em> (cày ruộng đầu năm), ban hành lệnh cấm giết trâu bò bừa bãi để bảo vệ sức kéo và cho đắp đê Cơ Xá (1108) bảo vệ kinh thành Thăng Long.</li>' +
      '<li><strong>Phật giáo giữ vai trò quốc giáo:</strong> Các nhà sư tài đức như Vạn Hạnh, Đa Bảo, Viên Chiếu không chỉ hoằng dương Phật pháp mà còn tham gia cố vấn chính trị, ngoại giao và giáo dục. Tinh thần từ bi, khoan dung của Phật giáo giúp gắn kết triều đình với dân chúng.</li>' +
      '<li><strong>Đỉnh cao kiến trúc – điêu khắc:</strong> Chùa Một Cột (Diên Hựu tự, 1049) mô phỏng đóa sen nở trên mặt nước, cùng tháp Chương Sơn, chùa Phật Tích, hình tượng <strong>rồng thời Lý</strong> thân trơn uốn lượn mềm mại như dòng nước, thể hiện rõ nét thẩm mỹ thanh thoát, nhẹ nhàng của một thời đại thái bình.</li></ul>',
    quote: {
      quoteText:
        'Kể từ thời Lý Thái Tổ, các vua đều sùng đạo Phật, xây dựng chùa chiền khắp nơi, nhưng đồng thời rất chú trọng việc nông tang, mở mang học hành và thương nghiệp.',
      author: 'Phan Huy Lê (chủ biên)',
      sourceContext: 'Lịch sử Việt Nam tập 2 — Chương Văn hóa thời Lý',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Kinh tế:</strong> Nông nghiệp là gốc (lễ Tịch điền, đê Cơ Xá 1108); thủ công nghiệp nổi bật với gốm men ngọc, men trắng ngà; ngoại thương phát triển tại cảng <strong>Vân Đồn</strong> (mở 1149).</li>' +
      '<li><strong>Tư tưởng:</strong> Phật giáo giữ vai trò chủ đạo, kết hợp hài hòa Nho giáo và Đạo giáo (Tam giáo đồng nguyên).</li>' +
      '<li><strong>Mỹ thuật:</strong> Kiến trúc Chùa Một Cột và rồng thời Lý là biểu tượng nghệ thuật đặc trưng của kỷ nguyên Đại Việt.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 2–4); Trần Quốc Vượng — Cơ sở Văn hóa Việt Nam; SGK Lịch sử 10 (CT GDPT 2018).',
  },

  'tien-phat-che-nhan-va-phong-tuyen-nhu-nguyet': {
    heading: 'Phân tích chuyên sâu: Hai giai đoạn chiến lược trong cuộc kháng chiến 1075 – 1077',
    analysisHtml:
      '<p>Cuộc kháng chiến chống Tống thời Lý do Thái úy <strong>Lý Thường Kiệt</strong> tổng chỉ huy là kiệt tác về nghệ thuật <em>“chủ động giành thế thắng trước khi địch ra tay”</em>. Trước âm mưu nhà Tống tập kết lương thảo tại Ung Châu, Khâm Châu, Liêm Châu để xâm lược Đại Việt, triều đình quyết định đánh chặn chủ động.</p>' +
      '<ul><li><strong>Giai đoạn 1 — “Tiên phát chế nhân” (1075):</strong> Quân Lý bất ngờ tấn công các căn cứ hậu cần của Tống ở Khâm, Liêm và bao vây hạ thành Ung Châu, phá hủy kho lương rồi chủ động rút quân về nước chuẩn bị phòng tuyến. Nhờ đó, cuộc tiến công của Tống bị đẩy lùi về thế bị động.</li>' +
      '<li><strong>Giai đoạn 2 — Phòng tuyến sông Như Nguyệt (1077):</strong> Đắp lũy đất kiên cố dài hàng chục km phía nam sông Cầu, cắm chông tre và bố trí thủy quân mai phục. Khi quân Tống (Quách Quỳ) kiệt sức và bị chia cắt, Lý Thường Kiệt bất ngờ vượt sông tập kích ban đêm vào trại địch, kết hợp bài thơ <em>Nam quốc sơn hà</em> làm bùng dậy sĩ khí.</li>' +
      '<li><strong>Kết thúc bằng ngoại giao “Giảng hòa”:</strong> Khi đã giành ưu thế tuyệt đối trên chiến trường, Đại Việt chủ động đề nghị giảng hòa (<em>“Dùng biện sĩ bàn hòa, không nhọc tướng tá”</em>) để giữ trọn chủ quyền và tránh đổ máu không cần thiết.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Tiên phát chế nhân (1075):</strong> Tấn công phòng vệ tự vệ có giới hạn vào căn cứ hậu cần địch, hoàn toàn khác chiến tranh xâm lược.</li>' +
      '<li><strong>Phòng tuyến Như Nguyệt (1077):</strong> Minh chứng cho sức mạnh kết hợp địa hình tự nhiên, chiến tranh tâm lý và tập kích đêm.</li>' +
      '<li><em>Nam quốc sơn hà</em> được xem là <strong>bản Tuyên ngôn Độc lập đầu tiên</strong> của dân tộc Việt Nam.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 3); Viện Lịch sử Quân sự Việt Nam — Lịch sử Quân sự Việt Nam tập 3; SGK Lịch sử 11 (CT GDPT 2018).',
  },

  'so-sanh-nghe-thuat-quan-su-ly-va-tran': {
    heading: 'Phân tích chuyên sâu: Điểm tương đồng và khác biệt giữa nghệ thuật quân sự Lý và Trần',
    analysisHtml:
      '<p>So sánh hai cuộc kháng chiến vĩ đại thời Lý (chống Tống 1075–1077) và thời Trần (ba lần chống Mông – Nguyên 1258–1288) là chuyên đề trọng tâm thường gặp trong các kỳ thi Học sinh giỏi Lịch sử 11–12. Cả hai triều đại đều vận dụng xuất sắc quy luật <strong>lấy yếu chống mạnh, lấy ít địch nhiều</strong>, nhưng mỗi thời kỳ lại có lựa chọn chiến lược khác nhau tùy theo đặc điểm kẻ thù.</p>' +
      '<ul><li><strong>Đặc điểm kẻ thù chi phối chiến lược:</strong> Quân Tống hành quân chậm, phụ thuộc vào hệ thống kho lương sát biên giới — thích hợp cho đòn đánh phủ đầu phá hậu cần và phòng tuyến cố định (Như Nguyệt). Ngược lại, kỵ binh Mông – Nguyên cơ động cực nhanh và rất mạnh khi đánh giáp lá cà nơi đồng bằng — do đó nhà Trần chọn rút lui chiến lược, thực hiện <em>“vườn không nhà trống”</em> để kéo dãn và làm kiệt quệ đối phương.</li>' +
      '<li><strong>Chủ động kết thúc chiến tranh:</strong> Nhà Lý kết thúc bằng “chủ động giảng hòa” giữ thể diện cho thiên triều Tống để duy trì hòa bình dài lâu. Nhà Trần trong lần 3 (1288) tiêu diệt gọn thủy binh Ô Mã Nhi trên sông Bạch Đằng để bẻ gãy hoàn toàn ý chí tái xâm lược của nhà Nguyên.</li></ul>',
    quote: {
      quoteText:
        'Giặc cậy trường trận, ta dựa đoản binh; lấy đoản chế trường là việc thường của binh pháp.',
      author: 'Hưng Đạo Đại Vương Trần Quốc Tuấn',
      sourceContext: 'Lời dặn vua Trần Anh Tông năm 1300 — Đại Việt sử ký toàn thư',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Điểm giống:</strong> Tinh thần chủ động, phát huy sức mạnh đoàn kết toàn dân, kết hợp quân sự với ngoại giao khéo léo, giữ vững độc lập.</li>' +
      '<li><strong>Điểm khác:</strong> Lý nổi bật với <em>“Tiên phát chế nhân”</em> và phòng tuyến sông; Trần nổi bật với <em>“Thanh dã” (vườn không nhà trống)</em>, chiến tranh nhân dân và tổng phản công thủy chiến.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 3 & quyển 5–6); Viện Lịch sử Quân sự Việt Nam — Lịch sử Quân sự Việt Nam tập 3–4; Đề khảo sát HSG Lịch sử 12.',
  },

  'the-che-nha-tran-chinh-sach-than-dan': {
    heading: 'Phân tích chuyên sâu: Nền tảng sức mạnh đoàn kết dưới vương triều Trần',
    analysisHtml:
      '<p>Tại sao Đại Việt thời Trần lại có thể ba lần đánh bại đế chế Mông – Nguyên hùng mạnh bậc nhất thế giới thế kỷ XIII? Câu trả lời căn cốt nằm ở <strong>mô hình nhà nước thân dân</strong> và chính sách <em>“vừa cương, vừa nhu”</em> được thiết lập ngay từ khi vương triều ổn định.</p>' +
      '<ul><li><strong>Chế độ Thái thượng hoàng ổn định quyền lực:</strong> Vua nhường ngôi sớm cho con khi còn minh mẫn, đứng sau cố vấn và chuyển giao quyền lực hòa bình, giảm tối đa nội chiến tranh giành ngai vàng trong gia tộc.</li>' +
      '<li><strong>Cơ chế gần dân và lắng nghe bô lão:</strong> Khác với thiết chế quan liêu khép kín, các vua Trần thường tổ chức hội nghị bàn việc nước cùng vương hầu (Hội nghị Bình Than, 1282) và cả các bô lão đại diện làng xã (Hội nghị Diên Hồng, 1284), tạo nên sự đồng thuận cao độ giữa triều đình và nhân dân.</li>' +
      '<li><strong>Lực lượng quân đội tinh nhuệ & “Ngụ binh ư nông”:</strong> Nhà Trần tiếp tục phát triển chính sách vừa sản xuất vừa sẵn sàng chiến đấu, khuyến khích vương hầu chiêu mộ gia binh, xây dựng điền trang thái ấp góp phần phát triển nông nghiệp và củng cố quốc phòng.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Di sản tư tưởng:</strong> Câu nói <em>“Khoan thư sức dân để làm kế sâu rễ bền gốc”</em> của Trần Hưng Đạo là kim chỉ nam trị quốc xuyên suốt lịch sử Việt Nam.</li>' +
      '<li><strong>Chế độ Thái thượng hoàng</strong> là sáng tạo chính trị đặc sắc thời Trần giúp bảo đảm sự liên tục lãnh đạo trong chiến tranh.</li>' +
      '<li>Sức mạnh Đại Việt thời Trần bắt nguồn từ sự hòa hợp nội bộ (giải quyết hiềm khích gia tộc Trần Liễu – Trần Cảnh) và đồng thuận toàn dân.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 5–6); Nguyễn Quang Ngọc (chủ biên) — Tiến trình Lịch sử Việt Nam; SGK Lịch sử 10–11 (CT GDPT 2018).',
  },

  'hoi-nghi-dien-hong-va-hich-tuong-si': {
    heading: 'Phân tích chuyên sâu: Huy động sức mạnh tinh thần dân tộc trước họa ngoại xâm',
    analysisHtml:
      '<p>Trước cuộc xâm lược quy mô lớn lần thứ hai của 50 vạn quân Nguyên (1285), triều đình nhà Trần đã thực hiện cuộc <strong>tổng động viên chính trị – tinh thần</strong> sâu rộng chưa từng có, đỉnh cao là hai sự kiện biểu tượng: <strong>Hội nghị Diên Hồng</strong> và bản <strong>Hịch tướng sĩ</strong> của Quốc công tiết chế Trần Quốc Tuấn.</p>' +
      '<ul><li><strong>Hội nghị Diên Hồng (cuối năm 1284) — dân chủ thời chiến:</strong> Vua Trần Thánh Tông mời các phụ lão có uy tín từ khắp các làng xã về điện Diên Hồng hỏi ý kiến: <em>“Nên hòa hay nên đánh?”</em>. Tiếng hô đồng thanh <strong>“Đánh!”</strong> đã biến quyết sách của triều đình thành ý chí chung của muôn dân, đánh tan tâm lý dao động trước thế giặc mạnh.</li>' +
      '<li><strong>Hịch tướng sĩ — đỉnh cao văn chính luận quân sự:</strong> Bằng lập luận sắc bén kết hợp cảm xúc hào sảng, Trần Hưng Đạo thẳng thắn phê phán thói hưởng lạc, mất cảnh giác, khơi dậy lòng tự hào và trách nhiệm bảo vệ giang sơn trong mỗi tướng lĩnh, binh sĩ.</li>' +
      '<li><strong>Minh chứng biểu tượng:</strong> Lòng quyết chiến còn khắc sâu qua hình ảnh người lính thời Trần thích hai chữ <strong>“Sát Thát”</strong> lên cánh tay và câu nói bất hủ của Trần Bình Trọng: <em>“Ta thà làm quỷ nước Nam, chứ không thèm làm vương đất Bắc”</em>.</li></ul>',
    quote: {
      quoteText:
        'Ta thường tới bữa quên ăn, nửa đêm vỗ gối; ruột đau như cắt, nước mắt đầm đìa; chỉ căm tức chưa xả thịt lột da, nuốt gan uống máu quân thù.',
      author: 'Trần Quốc Tuấn (Hưng Đạo Đại Vương)',
      sourceContext: 'Dụ chư tỳ tướng hịch văn (Hịch tướng sĩ, khoảng 1284)',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Hội nghị Bình Than (1282):</strong> Bàn kế sách quân sự với vương hầu, tướng lĩnh.</li>' +
      '<li><strong>Hội nghị Diên Hồng (1284):</strong> Trưng cầu ý chí quyết chiến của nhân dân toàn quốc qua các bô lão.</li>' +
      '<li><strong>Hịch tướng sĩ:</strong> Biến trí tuệ chiến lược thành sức mạnh tinh thần và kỷ luật sắt của quân đội nhà Trần.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 5); Hợp tuyển thơ văn Việt Nam tập 2 — Hịch tướng sĩ; SGK Lịch sử 11 (CT GDPT 2018).',
  },

  'chien-thang-bach-dang-1288-va-bach-dang-giang-phu': {
    heading: 'Phân tích chuyên sâu: Chiến dịch phản công 1288 và giá trị sử thi Bạch Đằng Giang phú',
    analysisHtml:
      '<p>Chiến dịch Bạch Đằng tháng 4/1288 là đỉnh cao kết thúc cuộc kháng chiến lần thứ ba chống quân Nguyên. Rút kinh nghiệm từ hai lần thất bại do thiếu lương thực, Thoát Hoan đưa theo cả đoàn thuyền lương khổng lồ của Trương Văn Hổ, tạo thành điểm yếu chí mạng để quân Trần khai thác.</p>' +
      '<ul><li><strong>Trận Vân Đồn của Trần Khánh Dư — chặt đứt mạch máu hậu cần:</strong> Việc tiêu diệt toàn bộ đoàn thuyền lương tại vùng biển Vân Đồn đã đẩy đạo quân chủ lực Nguyên ở Vạn Kiếp vào tình cảnh đói khát, mất tinh thần, buộc phải rút lui sớm theo hai đường thủy – bộ.</li>' +
      '<li><strong>Thế trận thiên la địa võng trên sông Bạch Đằng (9/4/1288):</strong> Trần Quốc Tuấn khéo léo kết hợp bãi cọc ngầm, đội thuyền nhẹ dụ địch của Nguyễn Khoái, thủy quân đánh chặn và bộ binh phục kích hai bên bờ. Toàn bộ hạm đội hơn 400 chiến thuyền bị tiêu diệt, tướng Ô Mã Nhi và Phàn Tiếp bị bắt sống.</li>' +
      '<li><strong>Giá trị tư tưởng của “Bạch Đằng Giang phú”:</strong> Trương Hán Siêu không chỉ ca ngợi sông núi hiểm trở mà nhấn mạnh yếu tố <strong>“nhân kiệt”</strong> — tài đức của con người và đạo lý chính nghĩa của dân tộc mới là nguyên nhân quyết định mọi chiến thắng.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Đòn then chốt trước trận Bạch Đằng:</strong> Chiến thắng <strong>Vân Đồn</strong> (đánh chìm thuyền lương Trương Văn Hổ).</li>' +
      '<li><strong>Ngày 9/4/1288:</strong> Bắt sống Ô Mã Nhi, chấm dứt vĩnh viễn mưu đồ xâm lược Đại Việt của đế chế Nguyên Mông.</li>' +
      '<li>Thông điệp nhân văn của Trương Hán Siêu: <em>“Đất hiểm”</em> phải kết hợp với <em>“đức người”</em> và lòng yêu nước.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 5); Trương Hán Siêu — Bạch Đằng Giang phú; Lịch sử Quân sự Việt Nam tập 4.',
  },

  'khang-chien-chong-mong-nguyen-lan-1-va-lan-2': {
    heading: 'Phân tích chuyên sâu: Chuyển thế phản công trong lần 1 (1258) và lần 2 (1285)',
    analysisHtml:
      '<p>Trước khi làm nên kỳ tích Bạch Đằng 1288, quân dân nhà Trần đã tôi luyện nghệ thuật chiến tranh nhân dân qua hai cuộc thử lửa sinh tử năm <strong>1258</strong> (chống Ngột Lương Hợp Thai) và năm <strong>1285</strong> (chống Thoát Hoan và Toa Đô).</p>' +
      '<ul><li><strong>Lần 1 (1258) — Bình Lệ Nguyên và Đông Bộ Đầu:</strong> Trước kỵ binh Mông Cổ thiện chiến vừa diệt Đại Lý, nhà Trần chủ động rút khỏi kinh thành Thăng Long theo kế <em>“vườn không nhà trống”</em>. Chỉ sau chưa đầy một tháng giặc thiếu lương và mỏi mệt vì khí hậu, quân Trần phản công chớp nhoáng ở Đông Bộ Đầu (29/1/1258), quét sạch quân xâm lược.</li>' +
      '<li><strong>Lần 2 (1285) — Gọng kìm bị bẻ gãy:</strong> Quân Nguyên tấn công từ hai hướng (Thoát Hoan từ phía Bắc, Toa Đô từ Chăm-pa đánh lên). Dù phải rút về Thiên Trường, Trường Yên, quân Trần giữ vững chủ lực và liên tiếp mở loạt trận phản công lịch sử vào tháng 5–6/1285 tại <strong>Hàm Tử</strong> (Trần Nhật Duật), <strong>Chương Dương</strong> (Trần Quang Khải), <strong>Tây Kết</strong> (chém chết Toa Đô) và <strong>Vạn Kiếp</strong>.</li>' +
      '<li><strong>Chuyển hóa thế và lực:</strong> Điểm chung xuyên suốt là nhà Trần <em>không bao giờ chấp nhận quyết chiến khi địch đang hăng máu</em>, chỉ dốc toàn lực phản công đúng thời điểm địch đã suy yếu về hậu cần và bị phân tán lực lượng.</li></ul>',
    quote: {
      quoteText:
        'Đoạt sáo Chương Dương độ, cầm hồ Hàm Tử quan. Thái bình tu trí lực, vạn cổ thử giang sơn.',
      author: 'Thượng tướng Thái sư Trần Quang Khải',
      sourceContext: 'Tụng giá hoàn kinh sư (Phò giá về kinh, 1285)',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Lần 1 (1258):</strong> Trận phản công quyết định là <strong>Đông Bộ Đầu</strong> (chỉ mất chưa đầy 1 tháng để đánh bại địch).</li>' +
      '<li><strong>Lần 2 (1285):</strong> Chuỗi chiến thắng <strong>Hàm Tử – Chương Dương – Tây Kết – Vạn Kiếp</strong> giải phóng Thăng Long.</li>' +
      '<li>Nghệ thuật cốt lõi: kết hợp <em>“thanh dã” (vườn không nhà trống)</em> với <em>phản công đúng thời cơ</em>.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 5); Viện Lịch sử Quân sự Việt Nam — Lịch sử Quân sự Việt Nam tập 4; SGK Lịch sử 11 (CT GDPT 2018).',
  },

  'kinh-te-quan-xuong-va-lang-nghe-dai-viet': {
    heading: 'Phân tích chuyên sâu: Cơ cấu kinh tế Đại Việt — Quan xưởng, làng nghề và ngoại thương',
    analysisHtml:
      '<p>Tiềm lực vật chất giúp Đại Việt thời Lý – Trần – Lê sơ đứng vững trước nhiều cuộc chiến tranh lớn bắt nguồn từ một <strong>nền kinh tế nông nghiệp – thủ công nghiệp – thương nghiệp đa tầng</strong>, trong đó khu vực nhà nước (quan xưởng) và khu vực dân gian (làng nghề) bổ sung mật thiết cho nhau.</p>' +
      '<ul><li><strong>Nông nghiệp là trụ cột:</strong> Bên cạnh ruộng công làng xã, thời Trần phát triển điền trang – thái ấp và đẩy mạnh đắp đê trị thủy (đê quai vạc dọc sông Hồng, đặt chức <em>Hà đê sứ</em> năm 1248).</li>' +
      '<li><strong>Quan xưởng vs. Làng nghề dân gian:</strong> Quan xưởng (Cục Bách tác) tập trung sản xuất đồ độc quyền nhà nước như tiền đồng, vũ khí, chiến thuyền và ngự dụng cho hoàng gia; trong khi các làng nghề (gốm Bát Tràng, Chu Đậu; dệt lụa Vạn Phúc; đúc đồng Đại Bái; rèn sắt) đáp ứng nhu cầu thị trường dân sinh và xuất khẩu.</li>' +
      '<li><strong>Mạng lưới thương cảng năng động:</strong> Thăng Long 36 phố phường là trung tâm buôn bán nội địa lớn nhất, kết nối trực tiếp với các cảng quốc tế như <strong>Vân Đồn</strong> (Quảng Ninh), <strong>Càn Hải</strong> (Nghệ An), giao thương gốm sứ, tơ lụa với Trung Hoa, Nhật Bản và Đông Nam Á.</li></ul>',
    comparison: {
      title: 'Phân biệt Quan xưởng nhà nước và Làng nghề thủ công dân gian thời Đại Việt',
      colAName: 'Quan xưởng nhà nước (Cục Bách tác)',
      colBName: 'Làng nghề thủ công dân gian',
      rows: [
        {
          criteria: 'Mục đích sản xuất',
          colA: 'Phục vụ triều đình, quân đội (tiền tệ, vũ khí, thuyền chiến, đồ ngự dụng).',
          colB: 'Phục vụ nhu cầu đời sống nhân dân, thị trường nội địa và xuất khẩu.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Lao động & tổ chức',
          colA: 'Thợ giỏi trưng tập theo chế độ công dịch, chịu quản lý chặt của quan lại.',
          colB: 'Lao động hộ gia đình – phường hội, truyền nghề cha truyền con nối.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Vai trò đối với nền kinh tế',
          colA: 'Giữ vững chủ quyền tiền tệ và tiềm lực quốc phòng.',
          colB: 'Tạo việc làm, thúc đẩy kinh tế hàng hóa và lan tỏa thương hiệu Đại Việt.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Hà đê sứ (1248):</strong> Cơ quan chuyên trách đê điều đầu tiên ở cấp trung ương thời Trần.</li>' +
      '<li>Quan xưởng do nhà nước nắm giữ các ngành chiến lược; làng nghề tạo động lực sáng tạo và thương mại hóa.</li>' +
      '<li>Gốm sứ Chu Đậu và cảng Vân Đồn là bằng chứng sống động về hội nhập thương mại biển sớm của Đại Việt.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 5–11); Nguyễn Thừa Hỷ — Lịch sử Văn minh Đại Việt; Đề khảo sát HSG Lịch sử 12.',
  },

  'tu-tuong-yeu-nuoc-phat-giao-nho-giao-dai-viet': {
    heading: 'Phân tích chuyên sâu: Dung hợp Tam giáo và bản sắc Thiền phái Trúc Lâm',
    analysisHtml:
      '<p>Đời sống tinh thần của Đại Việt thời Trần không hề bảo thủ hay khép kín mà thể hiện <strong>năng lực dung hợp sáng tạo</strong> giữa Phật giáo, Nho giáo, Đạo giáo với tín ngưỡng dân gian bản địa — tất cả đều hội tụ về một trục cốt lõi là <strong>chủ nghĩa yêu nước thương dân</strong>.</p>' +
      '<ul><li><strong>Thiền phái Trúc Lâm Yên Tử (cuối TK XIII):</strong> Do Phật hoàng <strong>Trần Nhân Tông</strong> sáng lập sau khi đã hoàn thành trọn vẹn sứ mệnh đánh đuổi quân Nguyên, hợp nhất ba dòng thiền lớn thành một dòng thiền thuần Việt mang tinh thần <em>“cư trần lạc đạo”</em> (sống giữa đời vui với đạo, không xa lánh trách nhiệm với quốc gia).</li>' +
      '<li><strong>Sự trỗi dậy dần của Nho giáo:</strong> Từ giữa thế kỷ XIV, trước nhu cầu siết chặt kỷ cương quản trị nhà nước, Nho giáo với các giá trị tích cực (tinh thần hiếu học, đề cao đạo đức công vụ, lòng trung hiếu gắn với chính danh) ngày càng được trọng dụng qua những học giả tiết tháo như <strong>Chu Văn An</strong>.</li>' +
      '<li><strong>Hòa quyện Tam giáo đồng nguyên:</strong> Nho giáo giúp ổn định trật tự xã hội, Phật giáo nuôi dưỡng lòng từ bi – khoan dung, Đạo giáo gắn kết con người với thiên nhiên — tạo nên bản lĩnh văn hóa vững chắc giúp Đại Việt không bị đồng hóa.</li></ul>',
    quote: {
      quoteText:
        'Ở đời vui đạo hãy tùy duyên, đói cứ ăn đi mệt ngủ liền. Trong nhà có báu thôi tìm kiếm, đối cảnh vô tâm chớ hỏi Thiền.',
      author: 'Phật hoàng Trần Nhân Tông',
      sourceContext: 'Cư trần lạc đạo phú (Thiền phái Trúc Lâm Yên Tử)',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Thiền phái Trúc Lâm:</strong> Dòng thiền nhập thế đậm bản sắc Việt, do Trần Nhân Tông sáng lập tại Yên Tử (cùng Pháp Loa, Huyền Quang gọi là Trúc Lâm Tam Tổ).</li>' +
      '<li><strong>Chu Văn An:</strong> Tấm gương sáng về đạo đức và bản lĩnh kẻ sĩ Nho học Đại Việt với bản <em>Thất trảm sớ</em>.</li>' +
      '<li>Trục xuyên suốt của văn hóa tư tưởng Đại Việt là <strong>“yêu nước gắn liền với nhân nghĩa, thương dân”</strong>.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 6–7); Nguyễn Lang — Việt Nam Phật giáo sử luận; Đề HSG Lịch sử 12.',
  },

  'cai-cach-ho-quy-ly-va-nha-ho': {
    heading: 'Phân tích chuyên sâu: Tính táo bạo và giới hạn lịch sử trong cải cách Hồ Quý Ly',
    analysisHtml:
      '<p>Cuối thế kỷ XIV, triều Trần lâm vào khủng hoảng trầm trọng: quý tộc chiếm đoạt ruộng đất lập điền trang lớn, nông dân phá sản nổi dậy khắp nơi, trong khi áp lực từ nhà Minh ở phương Bắc ngày càng tăng. Trước bối cảnh đó, <strong>Hồ Quý Ly</strong> tiến hành cuộc cải cách toàn diện, táo bạo bậc nhất thời quân chủ.</p>' +
      '<ul><li><strong>Thành tựu nổi bật:</strong> Phát hành <strong>tiền giấy Thông bảo hội sao</strong> (1396) sớm nhất ở Việt Nam; chính sách <strong>hạn điền</strong> và <strong>hạn nô</strong> nhằm bẻ gãy đặc quyền ruộng đất của quý tộc Trần; cải cách thi cử bổ sung môn toán và đề cao <strong>chữ Nôm</strong>; xây dựng hệ thống phòng thủ thành Tây Đô (đá khối) và đóng chiến thuyền cổ lâu, chế tạo súng thần cơ (Hồ Nguyên Trừng).</li>' +
      '<li><strong>Nguyên nhân cải cách không kịp cứu vãn triều Hồ:</strong> Cải cách diễn ra quá gấp gáp, một số biện pháp cực đoan (tiền giấy thiếu cơ sở dự trữ gây mất lòng tin, ép dân dời cư xây thành); cộng thêm việc phế truất nhà Trần gây chia rẽ nghiêm trọng trong tầng lớp nho sĩ và nhân dân.</li>' +
      '<li><strong>Bài học lịch sử:</strong> Cải cách đúng hướng nhưng <em>nếu không thu phục được “lòng dân”</em> thì không thể chống lại cuộc xâm lược lớn của nhà Minh năm 1406–1407 (Hồ Nguyên Trừng từng than: <em>“Thần không sợ đánh, chỉ sợ lòng dân không theo”</em>).</li></ul>',
    quote: {
      quoteText:
        'Thần không sợ đánh, chỉ sợ lòng dân không theo mà thôi.',
      author: 'Hồ Nguyên Trừng (Tả tướng quốc triều Hồ)',
      sourceContext: 'Lời thưa vua Hồ Hán Thương (1406) — Đại Việt sử ký toàn thư',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Nhà Hồ tồn tại ngắn (<strong>1400–1407</strong>, quốc hiệu <strong>Đại Ngu</strong>) nhưng để lại hệ thống cải cách táo bạo nhất về tiền tệ, hạn điền, chữ Nôm và quân khí.</li>' +
      '<li>Bài học xương máu: <strong>“Lòng dân” là thành trì bền vững nhất</strong> quyết định sự thành bại của cả cải cách lẫn giữ nước.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 8); Trương Hữu Quýnh — Lịch sử Việt Nam; Phan Huy Lê — Lịch sử Việt Nam tập 2.',
  },

  'ach-do-ho-nha-minh-va-khoi-nghia-nha-hau-tran': {
    heading: 'Phân tích chuyên sâu: Chính sách hủy diệt văn hóa của nhà Minh và phong trào tiền Lam Sơn',
    analysisHtml:
      '<p>Sau khi đánh bại nhà Hồ (1407), nhà Minh không chỉ đổi nước ta thành quận <strong>Giao Chỉ</strong> mà còn thực hiện <strong>chính sách đồng hóa và vơ vét tàn khốc nhất</strong> trong lịch sử các lần Bắc thuộc nhằm vĩnh viễn xóa bỏ bản sắc Đại Việt.</p>' +
      '<ul><li><strong>Chính sách thống trị hà khắc:</strong> Đặt ra hàng trăm thứ thuế vô lý (từ mỏ vàng bạc, ngọc trai đến sừng tê, ngà voi); bắt hàng vạn thợ giỏi và trí thức (trong đó có Hồ Nguyên Trừng) giải về Yên Kinh; đặc biệt là lệnh <strong>đốt phá, tịch thu toàn bộ sách vở, bia đá văn hiến</strong> của các triều Lý – Trần.</li>' +
      '<li><strong>Khởi nghĩa nhà Hậu Trần (1407–1413) và các phong trào địa phương:</strong> Ngay lập tức bùng nổ các cuộc khởi nghĩa của Giản Định Đế (Trần Ngỗi), Trùng Quang Đế (Trần Quý Khoáng) cùng tướng tài Đặng Tất, Đặng Dung, Nguyễn Cảnh Dị. Dù kiên cường gây nhiều thiệt hại cho quân Minh, các phong trào này thất bại do thiếu đường lối thống nhất và nội bộ nghi kỵ lẫn nhau.</li>' +
      '<li><strong>Ý nghĩa lịch sử:</strong> Dù chưa thành công, làn sóng kháng chiến tiền Lam Sơn chứng minh tinh thần bất khuất của người Việt và để lại những bài học quý báu về tổ chức lực lượng cho Lê Lợi và Nguyễn Trãi.</li></ul>',
    quote: {
      quoteText:
        'Nướng dân đen trên ngọn lửa hung tàn, vùi con đỏ xuống dưới hầm tai vạ... Tàn hại cả giống côn trùng cây cỏ, nheo nhóc thay kẻ góa bụa khốn cùng.',
      author: 'Nguyễn Trãi',
      sourceContext: 'Bình Ngô đại cáo (1428)',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Thời kỳ thuộc Minh (<strong>1407–1427</strong>) để lại tổn thất nặng nề nhất về di sản thư tịch và nhân tài văn hóa thời Lý – Trần.</li>' +
      '<li>Các cuộc khởi nghĩa nhà Hậu Trần thất bại vì chia rẽ nội bộ và thiếu căn cứ địa chiến lược ổn định.</li>' +
      '<li>Chính ách đô hộ cực đoan đã hội tụ cơn phẫn nộ toàn dân, tạo tiền đề bùng nổ cho Khởi nghĩa Lam Sơn (1418).</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 9–10); Nguyễn Trãi — Bình Ngô đại cáo; Viện Sử học — Lịch sử Việt Nam tập 3.',
  },

  'dien-bien-khoi-nghia-lam-son-1418-1427': {
    heading: 'Phân tích chuyên sâu: Ba giai đoạn chiến lược và nghệ thuật “tâm công” thời Lam Sơn',
    analysisHtml:
      '<p>Khởi nghĩa Lam Sơn (1418–1427) do <strong>Lê Lợi</strong> và <strong>Nguyễn Trãi</strong> lãnh đạo là cuộc chiến tranh giải phóng dân tộc tiêu biểu nhất lịch sử phong kiến Việt Nam, phát triển tuần tự từ một nhóm nghĩa binh nhỏ miền núi Thanh Hóa thành sức mạnh quét sạch hơn 10 vạn quân xâm lược nhà Minh.</p>' +
      '<ul><li><strong>Giai đoạn 1 (1418–1423) — Phòng ngự gian khổ tại Thanh Hóa:</strong> Nghĩa quân ba lần rút lên núi Chí Linh chịu đói rét (gắn với tấm gương Lê Lai cứu chúa), sau đó chủ động tạm hòa với quân Minh (1423) để dưỡng quân và tích trữ lương thảo.</li>' +
      '<li><strong>Giai đoạn 2 (1424–1425) — Bước ngoặt chuyển hướng vào Nghệ An:</strong> Theo kế sách của Nguyễn Chích (<em>“đánh vào Nghệ An — đất hiểm, người đông”</em>), nghĩa quân nhanh chóng giải phóng từ Nghệ An vào Tân Bình, Thuận Hóa, tạo hậu phương rộng lớn vững chắc trước khi tiến quân ra Bắc.</li>' +
      '<li><strong>Giai đoạn 3 (1426–1427) — Tổng phản công chiến thắng:</strong> Với chiến thắng <strong>Tốt Động – Chúc Động</strong> (1426) và đại thắng <strong>Chi Lăng – Xương Giang</strong> (10/1427), tiêu diệt viện binh Liễu Thăng, nghĩa quân buộc Vương Thông chấp nhận <em>Hội thề Đông Quan</em> rút quân về nước — cấp ngựa, cấp thuyền, mở đường hòa bình lâu dài.</li></ul>',
    comparison: {
      title: 'Đặc điểm chiến lược qua ba giai đoạn Khởi nghĩa Lam Sơn',
      colAName: 'Giai đoạn 1 (1418–1423)',
      colBName: 'Giai đoạn 2–3 (1424–1427)',
      rows: [
        {
          criteria: 'Địa bàn hoạt động',
          colA: 'Co cụm miền núi Thanh Hóa (Lam Sơn, Chí Linh).',
          colB: 'Mở rộng khắp từ Nghệ An, Thuận Hóa tới vùng đồng bằng Bắc Bộ.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Thế trận chiến lược',
          colA: 'Lấy yếu chống mạnh, trụ vững và bảo toàn lực lượng.',
          colB: 'Chủ động bao vây thành, diệt viện binh và tổng tiến công.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Vai trò “tâm công” & ngoại giao',
          colA: 'Tạm hòa để tranh thủ thời gian củng cố.',
          colB: 'Thuyết phục hàng chục vạn quân Minh hạ vũ khí, cấp phương tiện về nước.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Kế sách <strong>Nguyễn Chích (1424)</strong> mở đường chuyển từ phòng ngự sang tiến công chiến lược.</li>' +
      '<li>Trận quyết chiến <strong>Chi Lăng – Xương Giang (10/1427)</strong> đập tan hoàn toàn viện binh nhà Minh.</li>' +
      '<li><strong>Hội thề Đông Quan (12/1427)</strong> thể hiện tầm vóc nhân đạo và nghệ thuật <em>“đem đại nghĩa thắng hung tàn”</em>.</li></ul>',
    sourceReferenceNote:
      'Lam Sơn thực lục; Đại Việt sử ký toàn thư (Bản kỷ, quyển 10); Viện Lịch sử Quân sự Việt Nam — Lịch sử Quân sự Việt Nam tập 5.',
  },

  'thinh-tri-hong-duc-va-cai-cach-le-thanh-tong': {
    heading: 'Phân tích chuyên sâu: Đỉnh cao quân chủ tập quyền thời Hồng Đức (1460 – 1497)',
    analysisHtml:
      '<p>Dưới triều vua <strong>Lê Thánh Tông</strong> (đặc biệt giai đoạn niên hiệu Hồng Đức 1470–1497), Đại Việt bước vào thời kỳ cực thịnh toàn diện nhất của chế độ quân chủ tập quyền Việt Nam trên cả ba trụ cột: bộ máy hành chính tinh gọn, pháp luật tiến bộ và cương vực được bảo toàn.</p>' +
      '<ul><li><strong>Hoàn thiện bộ máy trung ương – địa phương:</strong> Bãi bỏ chức Tể tướng và các cơ quan trung gian dễ sinh quyền thần; nhà vua trực tiếp điều hành <strong>Lục bộ</strong> (Lại, Hộ, Lễ, Binh, Hình, Công), có Lục khoa giám sát chéo. Cả nước chia làm <strong>13 đạo thừa tuyên</strong> với 3 ty độc lập (Đô ty, Thừa ty, Hiến ty) kiềm chế quyền lực lẫn nhau.</li>' +
      '<li><strong>Quốc triều Hình luật (Luật Hồng Đức):</strong> Tập hợp 722 điều luật có nhiều điểm tiến bộ vượt thời đại so với khu vực Đông Á — bảo vệ quyền lợi phụ nữ (quyền thừa kế, quyền tài sản riêng, quyền xin ly hôn khi bị bỏ rơi), bảo vệ người già, trẻ em và người dân tộc thiểu số.</li>' +
      '<li><strong>Kinh tế & Bản đồ quốc gia:</strong> Thực hiện chính sách <em>quân điền</em> phân phối lại ruộng đất công, đặt chế độ <em>đồn điền</em> khai hoang, vẽ bộ bản đồ hành chính toàn quốc đầu tiên <strong>Hồng Đức bản đồ</strong>.</li></ul>',
    quote: {
      quoteText:
        'Một thước núi, một tấc sông của ta lẽ nào lại nên vứt bỏ? Ngươi phải kiên quyết tranh biện, chớ cho họ lấn dần... Nếu dám lấy một thước một tấc đất của Thái tổ để lại làm mồi cho giặc thì tội phải tru di.',
      author: 'Vua Lê Thánh Tông',
      sourceContext: 'Lời dụ Thái bảo Lê Cảnh Huy (1473) — Đại Việt sử ký toàn thư',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Nguyên tắc vàng trong cải cách Lê Thánh Tông: <strong>phân quyền kiểm soát chéo (3 ty ở 13 đạo, Lục khoa giám sát Lục bộ)</strong>.</li>' +
      '<li><strong>Luật Hồng Đức</strong> vừa nghiêm minh bảo vệ chủ quyền, vừa nhân văn bảo vệ phụ nữ và tầng lớp yếu thế.</li>' +
      '<li>Thể chế thời Hồng Đức trở thành hình mẫu chuẩn mực cho các triều đại phong kiến Việt Nam về sau.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 12–13); Quốc triều Hình luật (bản dịch Viện Sử học); SGK Lịch sử 11 (CT GDPT 2018).',
  },

  'giao-duc-khoa-cu-bia-tien-si-va-su-hoc-le-so': {
    heading: 'Phân tích chuyên sâu: Trọng dụng nhân tài qua khoa cử, bia Tiến sĩ và sử học thời Lê sơ',
    analysisHtml:
      '<p>Chưa có thời kỳ nào trước thế kỷ XIX, triều đình Đại Việt lại đặt <strong>giáo dục và tuyển chọn nhân tài bằng con đường khoa cử</strong> vào vị trí trung tâm chiến lược như thời Lê sơ. Con đường thi cử Nho học dần thay thế chế độ tiến cử dựa vào dòng dõi quý tộc của thời Lý – Trần.</p>' +
      '<ul><li><strong>Định chế khoa cử quy củ:</strong> Năm 1442 bắt đầu dựng lệ xướng danh và khắc tên đỗ đạt; từ thời Lê Thánh Tông quy định đều đặn 3 năm một kỳ thi Hương – Hội – Đình (lệ <em>tứ khoa</em>). Nhiều bậc danh nhân xuất thân từ tầng lớp bình dân đã nhờ khoa cử mà trở thành trụ cột triều đình.</li>' +
      '<li><strong>82 bia Tiến sĩ Văn Miếu – Quốc Tử Giám:</strong> Được UNESCO ghi danh là <strong>Di sản Tư liệu Thế giới</strong> (2011), hệ thống văn bia ghi lại danh tính 1.304 vị Tiến sĩ (1442–1779) cùng các bài ký mang triết lý sâu sắc về trách nhiệm của trí thức với đất nước.</li>' +
      '<li><strong>Đỉnh cao sử học chính thống:</strong> Sự ra đời của bộ quốc sử đồ sộ <strong>Đại Việt sử ký toàn thư</strong> (Ngô Sĩ Liên chủ biên, hoàn thành năm 1479) cùng <em>Lam Sơn thực lục</em> và <em>Dư địa chí</em> (Nguyễn Trãi) đã hệ thống hóa bản sắc và dòng chảy liên tục của dân tộc từ thời Hồng Bàng.</li></ul>',
    quote: {
      quoteText:
        'Hiền tài là nguyên khí của quốc gia, nguyên khí thịnh thì thế nước mạnh mà càng lớn, nguyên khí suy thì thế nước yếu mà càng thấp.',
      author: 'Thân Nhân Trung',
      sourceContext: 'Văn bia khoa thi Nhâm Tuất 1442 — dựng năm Hồng Đức thứ 15 (1484) tại Văn Miếu',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Khoa cử thời Lê sơ tạo cơ hội dịch chuyển xã hội dựa trên <strong>thực học và thực tài</strong>.</li>' +
      '<li><strong>82 bia Tiến sĩ Văn Miếu</strong> là di sản tư liệu khẳng định truyền thống tôn sư trọng đạo Việt Nam.</li>' +
      '<li><strong>Đại Việt sử ký toàn thư</strong> (Ngô Sĩ Liên) đặt nền móng chuẩn mực cho sử học chính thống Đại Việt.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư (Bản kỷ, quyển 13); Hồ sơ Di sản Tư liệu Thế giới UNESCO — 82 Bia Tiến sĩ Văn Miếu; Viện Sử học — Lịch sử Việt Nam tập 3.',
  },

  'dang-trong-dang-ngoai-va-kinh-te-the-ky-xvii-xviii': {
    heading: 'Phân tích chuyên sâu: Hai mặt của cục diện Đàng Trong – Đàng Ngoài và kinh tế đô thị',
    analysisHtml:
      '<p>Cuộc xung đột Nam – Bắc triều và Trịnh – Nguyễn (lấy sông Gianh làm giới tuyến năm 1672) là một bi kịch chia cắt chính trị kéo dài gần hai thế kỷ. Tuy nhiên, xét ở góc độ kinh tế – xã hội – lãnh thổ, giai đoạn này lại chứng kiến <strong>những bước phát triển năng động bất ngờ</strong>.</p>' +
      '<ul><li><strong>Đàng Trong và công cuộc mở cõi phương Nam:</strong> Các chúa Nguyễn tổ chức chính sách khuyến khích khai hoang, lập làng ở Thuận – Quảng, mở rộng cương vực tới vùng đất Nam Bộ trù phú, xác lập bộ máy hành chính tại Gia Định (Nguyễn Hữu Cảnh, 1698) và đội <strong>Hoàng Sa – Bắc Hải</strong> thực thi chủ quyền trên Biển Đông.</li>' +
      '<li><strong>Sự hưng thịnh của thương cảng và kinh tế hàng hóa:</strong> Chính sách mở cửa giao thương với tàu buôn Nhật Bản, Trung Hoa, Hà Lan, Bồ Đào Nha đã tạo nên các đô thị thương cảng sầm uất: <strong>Hội An (Faifo)</strong>, <strong>Thanh Hà</strong> ở Đàng Trong và <strong>Phố Hiến</strong>, <strong>Kẻ Chợ (Thăng Long)</strong> ở Đàng Ngoài (<em>“Thứ nhất Kinh Kỳ, thứ nhì Phố Hiến”</em>).</li>' +
      '<li><strong>Mặt trái tích tụ mâu thuẫn:</strong> Thuế khóa tăng cao, quan lại tham nhũng và nạn kiêm tính ruộng đất nửa cuối thế kỷ XVIII ở cả hai miền đã đẩy nông dân vào cảnh khốn cùng, châm ngòi cho làn sóng khởi nghĩa nông dân đỉnh cao là Tây Sơn.</li></ul>',
    comparison: {
      title: 'So sánh đặc trưng kinh tế – xã hội Đàng Ngoài và Đàng Trong (TK XVII – XVIII)',
      colAName: 'Đàng Ngoài (Chúa Trịnh)',
      colBName: 'Đàng Trong (Chúa Nguyễn)',
      rows: [
        {
          criteria: 'Trung tâm chính trị – thương mại',
          colA: 'Thăng Long (Kẻ Chợ) và thương cảng sông Phố Hiến.',
          colB: 'Phú Xuân (Huế) và đô thị cảng quốc tế Hội An (Quảng Nam).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Động lực phát triển',
          colA: 'Làng nghề thủ công cổ truyền và buôn bán nội địa dày đặc.',
          colB: 'Khai khẩn vùng đất mới phương Nam và ngoại thương biển sôi động.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Kết cục cuối thế kỷ XVIII',
          colA: 'Khủng hoảng ruộng đất sâu sắc, bùng nổ khởi nghĩa nông dân.',
          colB: 'Cũng rơi vào tham nhũng (Trương Phúc Loan), châm ngòi khởi nghĩa Tây Sơn 1771.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    quote: {
      quoteText:
        'Hội An là nơi hội tụ thương nhân các nước: người Minh, người Nhật, người Hà Lan, người Tây Ban Nha đều tới buôn bán tấp nập.',
      author: 'Tổng hợp du ký phương Tây & Phủ biên tạp lục',
      sourceContext: 'Lê Quý Đôn — Phủ biên tạp lục (1776)',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Sông Gianh (Quảng Bình)</strong> là giới tuyến chia cắt Đàng Ngoài (Bắc) và Đàng Trong (Nam) trong hơn 100 năm.</li>' +
      '<li>Năm <strong>1698</strong>: Nguyễn Hữu Cảnh vào Nam kinh lý, lập phủ Gia Định.</li>' +
      '<li>Đô thị thương cảng <strong>Hội An – Phố Hiến</strong> đánh dấu bước hội nhập sớm của Việt Nam vào mạng lưới thương mại châu Á.</li></ul>',
    sourceReferenceNote:
      'Lê Quý Đôn — Phủ biên tạp lục; Viện Sử học — Lịch sử Việt Nam tập 4; Phan Huy Lê (chủ biên) — Lịch sử Việt Nam tập 3.',
  },

  'phong-trao-tay-son-va-quang-trung-1789': {
    heading: 'Phân tích chuyên sâu: Kỳ tích thống nhất và nghệ thuật tác chiến thần tốc của Quang Trung',
    analysisHtml:
      '<p>Khởi phát từ ấp Tây Sơn (Bình Định) năm 1771, phong trào nông dân do ba anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ lãnh đạo đã phát triển vượt ra khỏi khuôn khổ khởi nghĩa địa phương, thực hiện xuất sắc <strong>hai sứ mệnh dân tộc vĩ đại</strong>: xóa bỏ chia cắt Đàng Trong – Đàng Ngoài và đánh tan hai cuộc xâm lược Xiêm – Thanh.</p>' +
      '<ul><li><strong>Thống nhất bước đầu đất nước (1777–1786):</strong> Lần lượt lật đổ chính quyền chúa Nguyễn (1777) và tập đoàn chúa Trịnh (1786, danh nghĩa <em>“Phù Lê diệt Trịnh”</em>), phá vỡ đường ranh giới chia cắt sông Gianh tồn tại suốt thế kỷ XVII–XVIII.</li>' +
      '<li><strong>Rạch Gầm – Xoài Mút (1/1785):</strong> Nguyễn Huệ chọn đoạn sông Tiền từ Rạch Gầm đến Xoài Mút làm trận địa mai phục thủy – bộ, tiêu diệt gần 5 vạn quân Xiêm chỉ trong một trận quyết chiến buổi rạng sáng.</li>' +
      '<li><strong>Đại phá quân Thanh mùa xuân Kỷ Dậu (1789):</strong> Sau khi lên ngôi Hoàng đế lấy niên hiệu <strong>Quang Trung</strong> tại Phú Xuân, ông chỉ huy cuộc hành quân thần tốc chưa từng có (từ Nghệ An ra Tam Điệp trong dịp giáp Tết), đánh dồn dập vào Ngọc Hồi – Đống Đa sáng mùng 5 Tết, giải phóng Thăng Long sớm hơn cả kế hoạch dự tính ban đầu.</li></ul>',
    quote: {
      quoteText:
        'Đánh cho để dài tóc! Đánh cho để đen răng! Đánh cho nó chích luân bất phản! Đánh cho nó phiến giáp bất hoàn! Đánh cho sử tri Nam quốc anh hùng chi hữu chủ!',
      author: 'Hoàng đế Quang Trung (Nguyễn Huệ)',
      sourceContext: 'Lời dụ tướng sĩ tại Thanh Hóa (1789) — Hoàng Lê nhất thống chí',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Hai trận quyết chiến kinh điển của Nguyễn Huệ: <strong>Rạch Gầm – Xoài Mút (1785)</strong> và <strong>Ngọc Hồi – Đống Đa (1789)</strong>.</li>' +
      '<li>Đặc trưng quân sự Tây Sơn: <strong>hành quân thần tốc, tấn công táo bạo, kết hợp bất ngờ và tâm lý</strong>.</li>' +
      '<li>Vua Quang Trung còn nổi bật với chính sách tiến bộ sau chiến tranh: <em>Chiếu khuyến nông, Chiếu lập học</em> và đề cao chữ Nôm.</li></ul>',
    sourceReferenceNote:
      'Ngô gia văn phái — Hoàng Lê nhất thống chí; Viện Sử học — Lịch sử Việt Nam tập 4; Lịch sử Quân sự Việt Nam tập 6.',
  },

  'van-hoa-nghe-thuat-va-chu-quoc-ngu-the-ky-xvii-xviii': {
    heading: 'Phân tích chuyên sâu: Sự trỗi dậy của văn hóa dân gian và quá trình Latinh hóa tiếng Việt',
    analysisHtml:
      '<p>Trong khi tư tưởng Nho giáo chính thống bộc lộ dấu hiệu khủng hoảng do xã hội loạn lạc, đời sống văn hóa – nghệ thuật thế kỷ XVII–XVIII lại nở rộ một cách rực rỡ nhờ <strong>tinh thần dân chủ hóa, hướng về số phận con người và giao lưu Đông – Tây</strong>.</p>' +
      '<ul><li><strong>Đỉnh cao văn học Nôm và kiệt tác nhân đạo:</strong> Đây là thời kỳ chuẩn bị và kết tinh của các tác phẩm bất hủ viết bằng chữ Nôm như <em>Chinh phụ ngâm</em> (bản diễn Nôm Đoàn Thị Điểm), <em>Cung oán ngâm khúc</em>, thơ Hồ Xuân Hương và tiếp nối bằng <em>Truyện Kiều</em> của Nguyễn Du.</li>' +
      '<li><strong>Nghệ thuật dân gian sinh động:</strong> Điêu khắc gỗ đình làng, tranh dân gian Đông Hồ – Hàng Trống, chèo, tuồng, ca trù và hệ thống tượng Phật chùa Tây Phương (tạc cuối TK XVIII) đã đưa nét đẹp đời thường của người nông dân bước vào không gian nghệ thuật bác học.</li>' +
      '<li><strong>Sự hình thành chữ Quốc ngữ:</strong> Xuất phát từ nhu cầu truyền đạo của các giáo sĩ phương Tây (Francisco de Pina, Gaspar do Amaral, António Barbosa) và được hệ thống hóa trong cuốn từ điển Việt – Bồ – La của <strong>Alexandre de Rhodes</strong> (1651), hệ thống chữ viết bằng ký tự Latinh này ban đầu chỉ dùng hẹp, nhưng về sau trở thành công cụ hiện đại hóa tri thức, báo chí và giáo dục Việt Nam.</li></ul>',
    comparison: {
      title: 'Đối chiếu Chữ Nôm và Chữ Quốc ngữ trong tiến trình văn hóa Việt Nam',
      colAName: 'Chữ Nôm (Sáng tạo từ chữ Hán)',
      colBName: 'Chữ Quốc ngữ (Ký tự Latinh)',
      rows: [
        {
          criteria: 'Bối cảnh ra đời',
          colA: 'Hình thành từ thế kỷ X–XIII, đạt đỉnh cao văn học thế kỷ XVIII.',
          colB: 'Hình thành thế kỷ XVII từ quá trình giao lưu văn hóa Đông – Tây.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Ưu thế & hạn chế',
          colA: 'Gần gũi văn chương cổ điển, giàu tính tạo hình nhưng cấu trúc phức tạp, khó phổ cập.',
          colB: 'Ký âm đơn giản, dễ học, thuận lợi in ấn, phổ cập giáo dục đại chúng.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Giá trị lịch sử',
          colA: 'Lưu giữ kho tàng văn chương dân tộc cổ trung đại đặc sắc.',
          colB: 'Trở thành công cụ đắc lực truyền bá tư tưởng yêu nước & khoa học cận hiện đại.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    quote: {
      quoteText:
        'Chữ Quốc ngữ là sản phẩm của sự giao lưu văn hóa Việt Nam – phương Tây, được trí thức Việt Nam tiếp biến để làm công cụ bảo tồn và hiện đại hóa tiếng Việt.',
      author: 'Nhận định Văn hóa học Việt Nam',
      sourceContext: 'Tổng hợp theo Lịch sử Việt Nam tập 4 — Viện Sử học',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Văn học – nghệ thuật TK XVII–XVIII chuyển mạnh sang <strong>chủ nghĩa nhân đạo</strong> và hơi thở đời sống bình dân.</li>' +
      '<li>Chùa Tây Phương (tượng La Hán) là đỉnh cao điêu khắc gỗ giàu tính biểu cảm cuối thế kỷ XVIII.</li>' +
      '<li>Năm <strong>1651</strong>: In bộ <em>Từ điển Việt – Bồ – La</em> của Alexandre de Rhodes tại Roma.</li></ul>',
    sourceReferenceNote:
      'Viện Sử học — Lịch sử Việt Nam tập 4; Trần Quốc Vượng — Cơ sở Văn hóa Việt Nam; SGK Lịch sử 11 (CT GDPT 2018).',
  },

  'trieu-nguyen-thong-nhat-va-chu-quyen-bien-dao': {
    heading: 'Phân tích chuyên sâu: Cương vực thống nhất, cải cách Minh Mạng và bằng chứng Biển Đông',
    analysisHtml:
      '<p>Năm 1802, Nguyễn Ánh lên ngôi lập ra triều Nguyễn, chấm dứt hơn hai thế kỷ phân tranh và lần đầu tiên xác lập một <strong>quốc gia thống nhất liên hoàn từ ải Nam Quan đến mũi Cà Mau</strong>. Dưới thời vua <strong>Minh Mạng</strong> (1820–1841), thể chế hành chính và ý thức chủ quyền biên cương – hải đảo đạt tầm cao chưa từng có.</p>' +
      '<ul><li><strong>Cải cách hành chính 1831–1832:</strong> Xóa bỏ hai vùng tự quản lớn là Bắc Thành và Gia Định Thành vốn dễ sinh quyền thần cát cứ; chia lại toàn bộ lãnh thổ thành <strong>30 tỉnh và 1 phủ Thừa Thiên</strong> chịu sự chỉ đạo trực tiếp của triều đình Huế — đặt nền móng trực tiếp cho bản đồ đơn vị hành chính Việt Nam hiện đại.</li>' +
      '<li><strong>Quốc hiệu Đại Nam & thể chế Nội các:</strong> Đổi quốc hiệu thành <strong>Đại Nam</strong> (1839), thay Văn thư phòng bằng Nội các và thành lập Cơ mật viện để tăng cường hiệu lực điều hành.</li>' +
      '<li><strong>Chứng cứ không thể chối cãi về Hoàng Sa – Trường Sa:</strong> Triều Nguyễn liên tục cử thủy quân và đội Hoàng Sa kiêm quản Bắc Hải ra cắm mốc, đo đạc thủy trình, dựng miếu, trồng cây, vẽ bản đồ <em>Đại Nam nhất thống toàn đồ</em> — tất cả được ghi chép nguyên vẹn trong <strong>Châu bản</strong> và <strong>Mộc bản triều Nguyễn</strong>.</li></ul>',
    quote: {
      quoteText:
        'Hoàng Sa là nơi hiểm yếu ngoài biển, hàng năm đến tháng 3 lại sai thủy quân ra đo đạc đường thủy, dựng cột mốc gỗ để làm dấu hiệu chủ quyền.',
      author: 'Châu bản triều Nguyễn (thời Minh Mạng)',
      sourceContext: 'Trích hồ sơ Di sản Tư liệu Thế giới — Trung tâm Lưu trữ Quốc gia I',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Cải cách Minh Mạng (1831–1832): thiết lập <strong>30 tỉnh và phủ Thừa Thiên</strong>, thống nhất hành chính toàn quốc.</li>' +
      '<li><strong>Châu bản và Mộc bản triều Nguyễn</strong> là bằng chứng lịch sử – pháp lý gốc xác lập chủ quyền Hoàng Sa, Trường Sa từ sớm.</li>' +
      '<li>Hạn chế thời Nguyễn: chính sách bảo thủ <em>“bế quan tỏa cảng”</em> làm bỏ lỡ cơ hội canh tân trước làn sóng xâm lược phương Tây.</li></ul>',
    sourceReferenceNote:
      'Đại Nam thực lục (Quốc Sử Quán triều Nguyễn); Châu bản triều Nguyễn — Trung tâm Lưu trữ Quốc gia I; SGK Lịch sử 11 (CT GDPT 2018).',
  },

  'kinh-te-van-hoa-va-quoc-su-quan-trieu-nguyen': {
    heading: 'Phân tích chuyên sâu: Di sản học thuật của Quốc Sử Quán và văn hóa triều Nguyễn',
    analysisHtml:
      '<p>Bên cạnh những tranh luận về đường lối đối ngoại và hạn chế quân sự cuối thế kỷ XIX, triều Nguyễn đã để lại cho dân tộc một <strong>kho tàng di sản văn hóa, kiến trúc và sử học đồ sộ bậc nhất</strong> mà cho tới nay vẫn là nguồn sử liệu gốc không thể thay thế.</p>' +
      '<ul><li><strong>Quốc Sử Quán triều Nguyễn (thành lập năm 1820):</strong> Là cơ quan biên soạn sử học nhà nước quy mô lớn nhất thời quân chủ, quy tụ nhiều học giả uy tín để hoàn thành các công trình vĩ đại: <em>Đại Nam thực lục</em>, <em>Khâm định Việt sử thông giám cương mục</em>, <em>Đại Nam nhất thống chí</em> và <em>Đại Nam liệt truyện</em>.</li>' +
      '<li><strong>Ba di sản tư liệu UNESCO:</strong> <strong>Mộc bản triều Nguyễn</strong> (bản khắc gỗ in sách gốc, 2009), <strong>Châu bản triều Nguyễn</strong> (văn bản hành chính có bút phê châu son của vua, 2014) và <strong>Thơ văn trên kiến trúc cung đình Huế</strong> (2016) tạo nên bộ hồ sơ sống động về lịch sử quản trị, ngoại giao và thẩm mỹ thế kỷ XIX.</li>' +
      '<li><strong>Kinh tế & công trình công cộng:</strong> Dù thương nghiệp gặp rào cản “ức thương”, triều Nguyễn vẫn chú trọng khai hoang (Nguyễn Công Trứ lập huyện Kim Sơn, Tiền Hải), đào kênh Vĩnh Tế nối Châu Đốc – Hà Tiên vừa phục vụ nông nghiệp vừa củng cố an ninh biên giới Tây Nam.</li></ul>',
    quote: {
      quoteText:
        'Sử là để ghi chép việc thật đời trước, làm gương soi cho người đời sau; cho nên lập Quốc Sử Quán là việc trọng yếu của nước nhà.',
      author: 'Vua Minh Mạng',
      sourceContext: 'Dụ về việc biên soạn quốc sử — Đại Nam thực lục (Chính biên)',
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Quốc Sử Quán (1820)</strong> lưu giữ bộ sử liệu chính thống quan trọng nhất về thế kỷ XIX và trước đó.</li>' +
      '<li><strong>Nguyễn Công Trứ</strong> và <strong>Thoại Ngọc Hầu</strong> (kênh Vĩnh Tế) là biểu tượng của công cuộc khai hoang – thủy lợi thời Nguyễn.</li>' +
      '<li><strong>Mộc bản</strong> và <strong>Châu bản triều Nguyễn</strong> đều được UNESCO ghi danh Di sản Tư liệu khu vực / Thế giới.</li></ul>',
    sourceReferenceNote:
      'Quốc Sử Quán triều Nguyễn — Đại Nam thực lục & Đại Nam nhất thống chí; Hồ sơ Di sản Tư liệu Thế giới UNESCO; Viện Sử học — Lịch sử Việt Nam tập 5.',
  },

  // --------------------------------------------------------------------------
  // TRACK 2: VIỆT NAM CẬN – HIỆN ĐẠI (21 bài — biên soạn tổng hợp gốc)
  // --------------------------------------------------------------------------
  'mat-tran-da-nang-1858-va-phong-trao-can-vuong': {
    heading: 'Phân tích chuyên sâu: Chuyển biến chiến lược từ Đà Nẵng đến phong trào Cần Vương',
    analysisHtml:
      '<p>Cuộc tấn công của liên quân Pháp – Tây Ban Nha vào bán đảo Sơn Trà năm 1858 mở đầu giai đoạn đối đầu trực tiếp giữa Việt Nam với chủ nghĩa thực dân phương Tây. Dù triều Nguyễn từng bước nhượng bộ qua các hiệp ước 1862, 1874, 1883 và 1884, tinh thần kháng chiến của nhân dân vẫn bền bỉ lan rộng.</p>' +
      '<ul><li><strong>Ý nghĩa mặt trận Đà Nẵng (1858–1859):</strong> Dưới sự chỉ huy của Nguyễn Tri Phương cùng chiến thuật phòng ngự kết hợp vườn không nhà trống, quân dân ta cầm chân địch suốt năm tháng, làm thất bại kế hoạch đánh nhanh thắng nhanh và buộc Pháp phải chuyển hướng xuống Gia Định.</li>' +
      '<li><strong>Phân hóa phong trào Cần Vương (1885–1896):</strong> Sau biến cố kinh thành Huế thất thủ năm 1885, chiếu Cần Vương do Tôn Thất Thuyết nhân danh vua Hàm Nghi ban ra đã thổi bùng làn sóng khởi nghĩa khắp Bắc và Trung Kỳ, tiêu biểu là Ba Đình, Bãi Sậy và Hương Khê (Phan Đình Phùng).</li>' +
      '<li><strong>Giới hạn lịch sử:</strong> Các cuộc khởi nghĩa theo ngọn cờ phong kiến còn mang tính địa phương, thiếu đường lối cứu nước mới và thiếu khả năng tập hợp giai cấp hiện đại, dù đã để lại bài học quý về tổ chức căn cứ và chế tạo vũ khí tự lực.</li></ul>',
    comparison: {
      title: 'Đối chiếu Khởi nghĩa nông dân Yên Thế và Phong trào Cần Vương',
      colAName: 'Phong trào Cần Vương (1885–1896)',
      colBName: 'Khởi nghĩa Yên Thế (1884–1913)',
      rows: [
        {
          criteria: 'Mục tiêu & hệ tư tưởng',
          colA: 'Giúp vua khôi phục chế độ phong kiến độc lập.',
          colB: 'Bảo vệ cuộc sống tự do cho cộng đồng nông dân vùng đồi núi Bắc Giang.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Lãnh đạo & thành phần',
          colA: 'Sĩ phu, văn thân yêu nước tập hợp nông dân.',
          colB: 'Thủ lĩnh xuất thân nông dân (Hoàng Hoa Thám).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Thời gian & sức bền',
          colA: 'Kéo dài khoảng một thập kỷ, đỉnh cao là Hương Khê.',
          colB: 'Tồn tại gần 30 năm, buộc thực dân Pháp nhiều lần phải giảng hòa.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Chiến thuật phòng thủ liên hoàn ở Đà Nẵng buộc Pháp từ bỏ đánh nhanh thắng nhanh ngay từ đầu.</li>' +
      '<li>Khởi nghĩa Hương Khê (1885–1896) đánh dấu đỉnh cao và chặng khép lại của phong trào Cần Vương.</li>' +
      '<li>Thất bại của khuynh hướng phong kiến đặt ra yêu cầu tìm kiếm một con đường cứu nước mới đầu thế kỷ XX.</li></ul>',
    sourceReferenceNote:
      'Viện Sử học — Lịch sử Việt Nam cận đại; Đại Nam thực lục (Chính biên); SGK Lịch sử 11 (CT GDPT 2018).',
  },

  'phan-boi-chau-phan-chau-trinh-va-nguyen-ai-quoc-1930': {
    heading: 'Phân tích chuyên sâu: Chuyển dịch hệ tư tưởng cứu nước từ đầu thế kỷ XX đến năm 1930',
    analysisHtml:
      '<p>Ba thập kỷ đầu thế kỷ XX là giai đoạn khảo nghiệm sôi động nhiều khuynh hướng cứu nước khác nhau. Khi các nhà yêu nước tiền bối tìm cách thoát khỏi ngõ cụt phong kiến bằng tư tưởng dân chủ tư sản, lịch sử dần hội tụ về con đường giải phóng dân tộc gắn với chủ nghĩa xã hội.</p>' +
      '<ul><li><strong>Hai hướng đi của sĩ phu đầu thế kỷ:</strong> Phan Bội Châu chủ trương bạo động vũ trang và tranh thủ sự hỗ trợ từ Nhật Bản để lập nền độc lập; trong khi Phan Châu Trinh đề cao con đường cải cách ôn hòa, nâng cao dân trí, chấn hưng dân khí và dựa vào áp lực dư luận tiến bộ để thay đổi chế độ.</li>' +
      '<li><strong>Bước ngoặt tìm đường của Nguyễn Ái Quốc (1911–1920):</strong> Chọn hướng đi sang phương Tây để khảo sát tận gốc chế độ thuộc địa, Người tiếp cận luận điểm về vấn đề dân tộc và thuộc địa, từ đó xác định độc lập phải gắn liền với sức mạnh tự lực của nhân dân lao động.</li>' +
      '<li><strong>Thành lập Đảng Cộng sản Việt Nam (đầu năm 1930):</strong> Hội nghị hợp nhất các tổ chức cộng sản đã chấm dứt cuộc khủng hoảng về đường lối lãnh đạo, thông qua Cương lĩnh chính trị đầu tiên đặt nhiệm vụ giải phóng dân tộc lên hàng đầu.</li></ul>',
    comparison: {
      title: 'So sánh khuynh hướng Phan Bội Châu và Phan Châu Trinh',
      colAName: 'Phan Bội Châu (Chủ trương bạo động)',
      colBName: 'Phan Châu Trinh (Chủ trương cải cách)',
      rows: [
        {
          criteria: 'Kẻ thù trước mắt',
          colA: 'Đế quốc Pháp xâm lược.',
          colB: 'Chế độ quân chủ chuyên chế lỗi thời.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Phương pháp đấu tranh',
          colA: 'Bạo động, tổ chức phong trào Đông Du và Duy Tân hội.',
          colB: 'Cải cách công khai, mở trường học, thúc đẩy kinh doanh nội địa.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Điểm gặp nhau chung',
          colA: 'Đều xuất phát từ lòng yêu nước, hướng tới mô hình dân chủ hiện đại.',
          colB: 'Đều góp phần thức tỉnh ý thức dân tộc và tinh thần tự cường.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Hai khuynh hướng đầu thế kỷ XX đều có ý nghĩa khai mở nhận thức nhưng chưa giải quyết triệt để vấn đề độc lập.</li>' +
      '<li>Sự ra đời của Đảng Cộng sản Việt Nam năm <strong>1930</strong> chấm dứt khủng hoảng đường lối và giai cấp lãnh đạo.</li>' +
      '<li>Cương lĩnh đầu năm 1930 kết hợp đúng đắn nhiệm vụ dân tộc và dân chủ.</li></ul>',
    sourceReferenceNote:
      'Lịch sử Đảng Cộng sản Việt Nam; Văn kiện Đảng toàn tập tập 2; SGK Lịch sử 11–12 (CT GDPT 2018).',
  },

  'khai-thac-thuoc-dia-va-phong-trao-dong-du-duy-tan': {
    heading: 'Phân tích chuyên sâu: Biến đổi kinh tế – xã hội dưới tác động khai thác thuộc địa',
    analysisHtml:
      '<p>Hai chương trình khai thác thuộc địa của Pháp (1897–1914 và 1919–1929) hướng tới mục tiêu vơ vét tài nguyên và mở rộng thị trường độc quyền cho chính quốc. Tuy vậy, quá trình xây dựng đường sắt, bến cảng, đồn điền và hầm mỏ cũng vô tình tạo ra những lực lượng xã hội mới làm thay đổi bản chất phong trào yêu nước.</p>' +
      '<ul><li><strong>Chuyển hóa cơ cấu giai cấp:</strong> Bên cạnh giai cấp địa chủ và nông dân vốn có, xã hội xuất hiện công nhân công nghiệp tập trung, tầng lớp tư sản dân tộc và đội ngũ tiểu tư sản trí thức đô thị nhạy bén với thời cuộc.</li>' +
      '<li><strong>Tác động của Đông Du và Duy Tân:</strong> Phong trào Đông Du đưa thanh niên ra nước ngoài học tập kỹ thuật và quân sự hiện đại; phong trào Duy Tân kết hợp Đông Kinh Nghĩa Thục cổ vũ học chữ Quốc ngữ, bỏ hủ tục, mặc áo ngắn, cắt tóc gọn và mở thương hội tự doanh.</li>' +
      '<li><strong>Hệ quả kép:</strong> Dù thực dân Pháp kìm hãm công nghiệp nặng và giữ lại quan hệ tô tức phong kiến, các luồng tư tưởng mới từ bên ngoài đã gieo mầm cho thời kỳ cách mạng hiện đại sau Chiến tranh thế giới thứ nhất.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Khai thác thuộc địa làm phát sinh <strong>mâu thuẫn dân tộc</strong> giữa toàn thể nhân dân Việt Nam với thực dân Pháp ngày càng gay gắt.</li>' +
      '<li>Sự xuất hiện giai cấp <strong>công nhân</strong> là tiền đề xã hội quan trọng cho sự du nhập tư tưởng cách mạng mới.</li>' +
      '<li>Đông Kinh Nghĩa Thục (1907) đóng góp lớn vào việc phổ cập chữ Quốc ngữ và cải cách giáo dục đầu thế kỷ XX.</li></ul>',
    sourceReferenceNote:
      'Viện Sử học — Lịch sử Việt Nam cận đại; Chương Thâu — Đông Kinh Nghĩa Thục; SGK Lịch sử 11 (CT GDPT 2018).',
  },

  'hoi-nghi-trung-uong-8-va-mat-tran-viet-minh': {
    heading: 'Phân tích chuyên sâu: Chuyển hướng chiến lược năm 1941 và vai trò Mặt trận Việt Minh',
    analysisHtml:
      '<p>Khi Chiến tranh thế giới thứ hai lan rộng và phát xít Nhật tiến vào Đông Dương năm 1940, nhân dân Việt Nam chịu cùng lúc hai tầng áp bức. Hội nghị Trung ương lần thứ tám (tháng 5/1941) tại Pác Bó (Cao Bằng) dưới sự chủ trì của Nguyễn Ái Quốc đã đưa ra những điều chỉnh chiến lược mang tính quyết định.</p>' +
      '<ul><li><strong>Đặt giải phóng dân tộc lên tối cao:</strong> Tạm gác khẩu hiệu tịch thu ruộng đất của địa chủ để phân hóa kẻ thù, tập hợp rộng rãi mọi tầng lớp yêu nước trong khối đại đoàn kết không phân biệt giàu nghèo hay tín ngưỡng.</li>' +
      '<li><strong>Thành lập Mặt trận Việt Minh (19/5/1941):</strong> Xây dựng các hội Cứu quốc từ cơ sở, kết hợp phát triển căn cứ địa Cao Bằng – Bắc Sơn – Võ Nhai thành khu giải phóng Việt Bắc rộng lớn.</li>' +
      '<li><strong>Chuẩn bị toàn diện đón thời cơ:</strong> Thành lập Đội Việt Nam Tuyên truyền Giải phóng quân (22/12/1944) với phương châm chính trị đi đôi với quân sự, sẵn sàng chớp lấy khoảng trống quyền lực khi cục diện thế giới đảo chiều.</li></ul>',
    comparison: {
      title: 'Sự chuyển hướng giữa Hội nghị 11/1939 và Hội nghị 5/1941',
      colAName: 'Hội nghị TW 6 (11/1939)',
      colBName: 'Hội nghị TW 8 (5/1941)',
      rows: [
        {
          criteria: 'Mặt trận tập hợp lực lượng',
          colA: 'Mặt trận Thống nhất Dân tộc Phản đế Đông Dương.',
          colB: 'Mặt trận Việt Nam Độc lập Đồng minh (Việt Minh).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Phạm vi giải quyết dân tộc',
          colA: 'Đặt chung trên quy mô toàn Đông Dương.',
          colB: 'Giải quyết vấn đề dân tộc trong khuôn khổ từng nước.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Nhiệm vụ cốt lõi',
          colA: 'Đặt giải phóng dân tộc lên hàng đầu.',
          colB: 'Hoàn thiện đường lối khởi nghĩa vũ trang từ địa phương đến toàn quốc.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Hội nghị Trung ương 8 (5/1941) hoàn chỉnh đường lối <strong>giải phóng dân tộc</strong> dẫn thẳng tới thắng lợi 1945.</li>' +
      '<li>Chủ trương thành lập chính quyền theo hình thức <strong>nước Việt Nam Dân chủ Cộng hòa</strong> mở rộng nền tảng đoàn kết.</li>' +
      '<li>Lực lượng chính trị quần chúng là nền móng vững chắc để xây dựng lực lượng vũ trang cách mạng.</li></ul>',
    sourceReferenceNote:
      'Văn kiện Đảng toàn tập tập 7; Viện Lịch sử Quân sự Việt Nam; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'cao-trao-1930-1931-va-phong-trao-dan-chu-1936-1939': {
    heading: 'Phân tích chuyên sâu: Hai cuộc tổng diễn tập lực lượng trước Cách mạng Tháng Tám',
    analysisHtml:
      '<p>Chặng đường mười lăm năm kể từ khi thành lập Đảng tới thắng lợi năm 1945 được chuẩn bị bằng hai cao trào mang tính chất tập dượt khác nhau, phản ánh sự linh hoạt trong lựa chọn hình thức đấu tranh tùy theo bối cảnh trong nước và quốc tế.</p>' +
      '<ul><li><strong>Phong trào 1930–1931 và Xô viết Nghệ – Tĩnh:</strong> Diễn ra trong cuộc khủng hoảng kinh tế thế giới, phong trào quy tụ công nhân và nông dân ở nhiều địa phương. Việc hình thành các chính quyền cơ sở tự quản ở Nghệ An và Hà Tĩnh đã khẳng định năng lực tổ chức xã hội và sức mạnh của khối liên minh công – nông.</li>' +
      '<li><strong>Phong trào dân chủ 1936–1939:</strong> Khi nguy cơ phát xít gia tăng và chính phủ Mặt trận Nhân dân lên cầm quyền ở Pháp, cách mạng Việt Nam chuyển sang hình thức đấu tranh công khai, hợp pháp và nửa hợp pháp nhằm đòi quyền dân sinh, dân chủ, tự do báo chí và nới lỏng chế độ thuế khóa.</li>' +
      '<li><strong>Giá trị tập dượt:</strong> Nếu giai đoạn 1930–1931 rèn luyện ý chí cách mạng bí mật thì giai đoạn 1936–1939 xây dựng được đội quân chính trị đông đảo hàng triệu người và giàu kinh nghiệm tuyên truyền báo chí.</li></ul>',
    comparison: {
      title: 'Đối chiếu phong trào 1930–1931 và phong trào 1936–1939',
      colAName: 'Cao trào 1930–1931',
      colBName: 'Phong trào Dân chủ 1936–1939',
      rows: [
        {
          criteria: 'Kẻ thù trực tiếp',
          colA: 'Đế quốc Pháp và phong kiến tay sai.',
          colB: 'Phản động thuộc địa và nguy cơ phát xít.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Hình thức đấu tranh',
          colA: 'Bí mật, bất hợp pháp, biểu tình quy mô lớn.',
          colB: 'Công khai, hợp pháp kết hợp báo chí và nghị trường.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Di sản chuẩn bị cho 1945',
          colA: 'Khẳng định khối liên minh công – nông vững chắc.',
          colB: 'Tập hợp quần chúng rộng rãi và đào tạo đội ngũ cán bộ.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>1930–1931:</strong> Cuộc tổng diễn tập đầu tiên khẳng định vai trò lãnh đạo thực tiễn của Đảng.</li>' +
      '<li><strong>1936–1939:</strong> Cuộc tổng diễn tập thứ hai làm phong phú nghệ thuật đấu tranh công khai, hợp pháp.</li>' +
      '<li>Hai cao trào tạo nền kinh nghiệm tổ chức quyết định cho thành công năm 1945.</li></ul>',
    sourceReferenceNote:
      'Văn kiện Đảng toàn tập tập 2–6; Lịch sử Đảng Cộng sản Việt Nam; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'cach-mang-thang-tam-1945-va-nuoc-viet-nam-dan-chu-cong-hoa': {
    heading: 'Phân tích chuyên sâu: Điều kiện khách quan, chủ quan và bước ngoặt khai sinh nền độc lập',
    analysisHtml:
      '<p>Thành công nhanh chóng, ít tổn thất của Cách mạng Tháng Tám năm 1945 là kết quả cộng hưởng giữa sự chín muồi của thời cơ quốc tế và quá trình chuẩn bị bền bỉ suốt mười lăm năm ở trong nước.</p>' +
      '<ul><li><strong>Khoảng trống thời cơ ngắn ngủi:</strong> Khi Nhật Bản chấp nhận đầu hàng Đồng minh giữa tháng 8/1945, chính quyền chiếm đóng tại Đông Dương rơi vào tê liệt, trong khi lực lượng Đồng minh chưa kịp kéo vào giải giáp. Thời cơ chỉ tồn tại trong chưa đầy ba tuần lễ.</li>' +
      '<li><strong>Vai trò lan tỏa của các đô thị trọng yếu:</strong> Thắng lợi sớm ở bốn tỉnh lỵ ngày 18/8 nhanh chóng thúc đẩy cuộc nổi dậy tại Hà Nội (19/8), làm sụp đổ tâm lý bộ máy chính quyền cũ và tạo hiệu ứng dây chuyền tới Huế (23/8) cùng Sài Gòn (25/8).</li>' +
      '<li><strong>Ý nghĩa lập quốc ngày 2/9/1945:</strong> Bản Tuyên ngôn Độc lập khai sinh nước Việt Nam Dân chủ Cộng hòa không chỉ chấm dứt gần một thế kỷ thuộc địa mà còn mở ra kỷ nguyên nhà nước của dân, kết nối khát vọng độc lập dân tộc với chuẩn mực quyền con người quốc tế.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Thời điểm phát động: <strong>giữa tháng 8/1945</strong> — khi kẻ thù gục ngã nhưng ngoại lực mới chưa kịp vào.</li>' +
      '<li>Bốn tỉnh giành chính quyền sớm nhất ngày <strong>18/8/1945</strong>: Bắc Giang, Hải Dương, Hà Tĩnh, Quảng Nam.</li>' +
      '<li>Ngày <strong>2/9/1945</strong> đánh dấu sự ra đời nhà nước độc lập, tự do và hiện đại đầu tiên ở Đông Nam Á.</li></ul>',
    sourceReferenceNote:
      'Hồ Chí Minh toàn tập tập 4; Văn kiện Đảng toàn tập tập 7; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'bao-ve-chinh-quyen-va-hiep-dinh-so-bo-1946': {
    heading: 'Phân tích chuyên sâu: Đối sách giữ vững chính quyền trong tình thế đa phương phức tạp',
    analysisHtml:
      '<p>Ngay sau ngày Tuyên ngôn Độc lập, nhà nước non trẻ phải đối diện cùng lúc nạn đói, nạn dốt, ngân quỹ trống rỗng và sức ép quân sự từ nhiều thế lực bên ngoài kéo vào cả hai miền Bắc – Nam. Giai đoạn 1945–1946 là bài học mẫu mực về <strong>bản lĩnh giữ vững nguyên tắc kết hợp linh hoạt sách lược</strong>.</p>' +
      '<ul><li><strong>Giải quyết nhiệm vụ nội trị cấp bách:</strong> Phát động phong trào tiết kiệm chống đói, mở lớp Bình dân học vụ xóa mù chữ, tổ chức Tuần lễ Vàng củng cố tài chính và tiến hành Tổng tuyển cử bầu Quốc hội đầu tiên (6/1/1946) để khẳng định tính chính danh hiến pháp.</li>' +
      '<li><strong>Nghệ thuật ngoại giao “tránh đối đầu đồng thời nhiều kẻ thù”:</strong> Trước tháng 3/1946, ta hòa hoãn với quân Trung Hoa Dân quốc ở phía Bắc để tập trung chống Pháp ở Nam Bộ. Khi Pháp và Trung Hoa Dân quốc ký Hiệp ước Trùng Khánh đổi chác quyền lợi, ta chuyển sang ký <strong>Hiệp định Sơ bộ 6/3/1946</strong> để đẩy nhanh quân Tưởng về nước và tranh thủ thời gian chuẩn bị lực lượng.</li>' +
      '<li><strong>Tạm ước 14/9/1946:</strong> Tiếp tục kéo dài hòa bình mong manh khi đàm phán ở Phông-ten-nơ-blô bế tắc, thể hiện thiện chí hòa bình tối đa trước khi bước vào toàn quốc kháng chiến.</li></ul>',
    comparison: {
      title: 'Hai chặng sách lược đối ngoại giai đoạn 1945–1946',
      colAName: 'Từ 9/1945 đến trước 6/3/1946',
      colBName: 'Từ 6/3/1946 đến trước 19/12/1946',
      rows: [
        {
          criteria: 'Đối tượng hòa hoãn chính',
          colA: 'Quân Trung Hoa Dân quốc (phía Bắc vĩ tuyến 16).',
          colB: 'Thực dân Pháp (Hiệp định Sơ bộ 6/3 và Tạm ước 14/9).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Mục tiêu chiến lược',
          colA: 'Tránh bị cô lập hai mặt, dồn sức chi viện miền Nam.',
          colB: 'Loại bớt một đối thủ quân sự và tranh thủ thời gian chuẩn bị.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Ngày <strong>6/1/1946:</strong> Tổng tuyển cử đầu tiên đặt nền móng pháp lý vững chắc cho chính quyền mới.</li>' +
      '<li><strong>Hiệp định Sơ bộ 6/3/1946:</strong> Công nhận Việt Nam là quốc gia tự do, giúp loại bỏ nguy cơ cùng lúc đối đầu hai đạo quân lớn.</li>' +
      '<li>Xuyên suốt sách lược là nguyên tắc giữ vững độc lập chủ quyền, mềm dẻo về phương thức thực hiện.</li></ul>',
    sourceReferenceNote:
      'Hồ Chí Minh toàn tập tập 4; Bộ Ngoại giao — Lịch sử Ngoại giao Việt Nam; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'bai-hoc-kinh-nghiem-va-tinh-chat-cach-mang-thang-tam-1945': {
    heading: 'Phân tích chuyên sâu: Tính chất và di sản phương pháp luận của Cách mạng Tháng Tám',
    analysisHtml:
      '<p>Khi đánh giá Cách mạng Tháng Tám 1945 dưới góc độ sử học hiện đại, cần phân biệt rõ <strong>tính chất chủ yếu</strong> (giải phóng dân tộc) với các yếu tố dân chủ và nhân văn đi kèm, đồng thời hệ thống hóa những bài học vẫn giữ nguyên giá trị thời sự.</p>' +
      '<ul><li><strong>Tính chất giải phóng dân tộc điển hình:</strong> Mục tiêu số một của cuộc cách mạng là đánh đổ ách thống trị ngoại bang, thành lập chính quyền thuộc về nhân dân, không phân biệt giai cấp trong khối đại đoàn kết Việt Minh.</li>' +
      '<li><strong>Tính nhân văn và dân chủ tiến bộ:</strong> Khai sinh chế độ cộng hòa, xác lập quyền bầu cử phổ thông đầu tiên và xóa bỏ căn bản các tàn tích chuyên chế phong kiến kéo dài nhiều thế kỷ.</li>' +
      '<li><strong>Bốn bài học phương pháp luận lớn:</strong> Giữ vững đường lối độc lập sáng tạo; phát huy sức mạnh khối đại đoàn kết dân tộc; kết hợp nhuần nhuyễn đấu tranh chính trị với vũ trang; nhạy bén dự báo thời cơ và quyết đoán hành động khi thời cơ xuất hiện.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Cách mạng Tháng Tám có tính chất chủ yếu là <strong>cách mạng giải phóng dân tộc</strong>, mang đậm tính nhân dân và dân chủ.</li>' +
      '<li>Thắng lợi cho thấy vai trò quyết định của <strong>chủ động chuẩn bị nội lực</strong> trước khi đón đợi tác động quốc tế.</li>' +
      '<li>Góp phần cổ vũ mạnh mẽ phong trào phi thực dân hóa ở châu Á và châu Phi sau Thế chiến II.</li></ul>',
    sourceReferenceNote:
      'Văn kiện Đảng toàn tập tập 7; Viện Sử học — Lịch sử Việt Nam tập 9; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'toan-quoc-khang-chien-viet-bac-1947-bien-gioi-1950': {
    heading: 'Phân tích chuyên sâu: Chuyển hóa thế trận từ phòng ngự sang chủ động tiến công (1946–1950)',
    analysisHtml:
      '<p>Chặng đầu của cuộc kháng chiến chống Pháp định hình đường lối <strong>toàn dân, toàn diện, trường kỳ và tự lực cánh sinh</strong>. Hai chiến dịch Việt Bắc Thu – Đông 1947 và Biên giới Thu – Đông 1950 là hai cột mốc đánh dấu bước trưởng thành vượt bậc về năng lực tác chiến và ngoại giao.</p>' +
      '<ul><li><strong>Chiến dịch Việt Bắc Thu – Đông 1947:</strong> Pháp mở cuộc tiến công quy mô lớn nhằm bao vây cơ quan đầu não kháng chiến. Nhờ sự cơ động, tận dụng địa hình rừng núi và đánh chặn các tuyến tiếp tế đường thủy – đường bộ, quân ta làm phá sản kế hoạch đánh nhanh thắng nhanh, buộc Pháp chuyển sang chiến tranh kéo dài.</li>' +
      '<li><strong>Chiến dịch Biên giới Thu – Đông 1950:</strong> Lần đầu tiên ta chủ động mở chiến dịch tiến công lớn theo phương châm đánh điểm diệt viện (khai thông từ Đông Khê), phá vỡ vòng vây cô lập, mở đường liên lạc trực tiếp với các nước xã hội chủ nghĩa và đẩy Pháp vào thế bị động trên chiến trường chính Bắc Bộ.</li>' +
      '<li><strong>Tác động song hành quân sự – ngoại giao:</strong> Ngay đầu năm 1950, nhiều nước lớn công nhận và đặt quan hệ ngoại giao với Việt Nam Dân chủ Cộng hòa, tạo hậu thuẫn quốc tế quan trọng cho giai đoạn sau.</li></ul>',
    comparison: {
      title: 'So sánh Chiến dịch Việt Bắc 1947 và Chiến dịch Biên giới 1950',
      colAName: 'Việt Bắc Thu – Đông 1947',
      colBName: 'Biên giới Thu – Đông 1950',
      rows: [
        {
          criteria: 'Tính chất tác chiến',
          colA: 'Phản công bảo vệ căn cứ địa trước cuộc tấn công của địch.',
          colB: 'Chủ động mở chiến dịch tiến công cứ điểm biên giới.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Bước ngoặt đạt được',
          colA: 'Buộc Pháp từ bỏ chiến lược đánh nhanh thắng nhanh.',
          colB: 'Phá vỡ thế bao vây quốc tế, giành quyền chủ động chiến lược.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Chiến dịch <strong>Việt Bắc 1947</strong> bảo vệ an toàn căn cứ địa trung ương và làm phá sản kế hoạch đánh nhanh.</li>' +
      '<li>Chiến dịch <strong>Biên giới 1950</strong> là bước ngoặt giúp ta giành quyền chủ động trên chiến trường chính Bắc Bộ.</li>' +
      '<li>Hậu phương vững mạnh kết hợp ngoại giao mở rộng là nền tảng đưa kháng chiến tới giai đoạn quyết định.</li></ul>',
    sourceReferenceNote:
      'Viện Lịch sử Quân sự Việt Nam — Lịch sử Kháng chiến chống thực dân Pháp; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'chien-dich-dien-bien-phu-1954-lung-lay-nam-chau': {
    heading: 'Phân tích chuyên sâu: Chuyển đổi phương châm chiến dịch và tác động tại Giơ-ne-vơ',
    analysisHtml:
      '<p>Chiến thắng Điện Biên Phủ (13/3 – 7/5/1954) không chỉ là thành tựu quân sự đỉnh cao mà còn là kết tinh của trí tuệ điều hành, công tác hậu cần nhân dân và sự phối hợp chặt chẽ giữa chiến trường với bàn đàm phán ngoại giao quốc tế.</p>' +
      '<ul><li><strong>Ý nghĩa của quyết định ngày 26/1/1954:</strong> Việc chuyển từ phương án đánh nhanh sang phương án tiến công từng bước vững chắc đòi hỏi bản lĩnh lớn vì kéo dài thời gian bảo đảm hậu cần và tinh thần binh sĩ, song lại giúp khắc chế ưu thế hỏa lực tập đoàn cứ điểm và giảm thiểu tổn thất.</li>' +
      '<li><strong>Kỳ tích hậu cần toàn dân:</strong> Hàng chục vạn dân công, xe đạp thồ và hệ thống đường giao thông dã chiến xuyên rừng núi đã giải quyết bài toán cung ứng vốn được đối phương đánh giá là không thể thực hiện.</li>' +
      '<li><strong>Tác động đến Hiệp định Giơ-ne-vơ (21/7/1954):</strong> Thất bại quân sự quyết định ngay trước ngày khai mạc bàn đàm phán Đông Dương buộc Pháp và các cường quốc phải công nhận các quyền dân tộc cơ bản của Việt Nam, Lào và Campuchia.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Ba đợt tiến công kéo dài <strong>56 ngày đêm</strong> (13/3 – 7/5/1954) kết thúc bằng việc vô hiệu hóa sở chỉ huy địch tại Mường Thanh.</li>' +
      '<li>Thắng lợi tạo tiền đề trực tiếp chấm dứt cuộc chiến tranh Đông Dương qua <strong>Hiệp định Giơ-ne-vơ</strong> (7/1954).</li>' +
      '<li>Góp phần thúc đẩy làn sóng giải phóng dân tộc trên khắp châu Á, châu Phi và khu vực Mỹ La-tinh.</li></ul>',
    sourceReferenceNote:
      'Viện Lịch sử Quân sự Việt Nam — Chiến dịch Điện Biên Phủ 1954; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'cuoc-tien-cong-dong-xuan-1953-1954-va-nghe-thuat-chien-dich': {
    heading: 'Phân tích chuyên sâu: Nghệ thuật điều phối chiến trường phân tán lực lượng địch',
    analysisHtml:
      '<p>Kế hoạch Nava năm 1953 đặt mục tiêu tập trung một lực lượng cơ động lớn ở đồng bằng Bắc Bộ nhằm giành thắng lợi quyết định trong vòng 18 tháng. Cuộc Tiến công chiến lược Đông – Xuân 1953–1954 đã vô hiệu hóa ý đồ đó bằng phương châm <strong>“tích cực, chủ động, cơ động, linh hoạt”</strong>.</p>' +
      '<ul><li><strong>Đánh vào chỗ yếu và điểm trọng yếu chiến lược:</strong> Thay vì đối đầu trực diện nơi đối phương phòng bị dày đặc, quân ta mở liên tiếp các hướng tiến công ở Tây Bắc, Trung Lào, Thượng Lào và Bắc Tây Nguyên — những địa bàn buộc bộ chỉ huy Pháp phải phân tán lực lượng cơ động để ứng cứu.</li>' +
      '<li><strong>Hệ quả dây chuyền:</strong> Từ một khối cơ động tập trung duy nhất ở đồng bằng Bắc Bộ, quân Pháp bị xé lẻ thành nhiều điểm đóng quân xa nhau và phải chấp nhận hình thành tập đoàn cứ điểm Điện Biên Phủ nằm sâu trong rừng núi.</li>' +
      '<li><strong>Nền tảng của chiến thắng mùa hè 1954:</strong> Có thể khẳng định Đông – Xuân 1953–1954 chính là màn chuẩn bị tạo thế không thể thiếu, giúp khoanh vùng và dẫn tới quyết chiến chiến lược ở Điện Biên Phủ.</li></ul>',
    comparison: {
      title: 'So sánh Mục tiêu kế hoạch Nava và Thực tế Đông – Xuân 1953–1954',
      colAName: 'Dự tính của Kế hoạch Nava',
      colBName: 'Kết quả thực tế sau Đông – Xuân',
      rows: [
        {
          criteria: 'Bố trí lực lượng cơ động',
          colA: 'Tập trung tối đa tại đồng bằng Bắc Bộ.',
          colB: 'Bị phân tán thành nhiều cụm xa nhau tại Tây Bắc, Lào, Tây Nguyên.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Thế chủ động chiến trường',
          colA: 'Phòng ngự Bắc Bộ, bình định miền Trung – Nam rồi tổng tiến công.',
          colB: 'Hoàn toàn mất quyền chủ động, bị cuốn theo hướng đánh của ta.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Nguyên tắc chỉ đạo: <strong>tìm chỗ sơ hở của địch mà tiến công, buộc địch phải phân tán</strong> để đánh theo cách của ta.</li>' +
      '<li>Chiến dịch Đông – Xuân 1953–1954 làm phá sản bước đầu Kế hoạch Nava và tạo điều kiện quyết định cho Điện Biên Phủ.</li>' +
      '<li>Sự phối hợp liên minh chiến đấu Việt – Lào – Campuchia phát huy hiệu quả rõ nét.</li></ul>',
    sourceReferenceNote:
      'Viện Lịch sử Quân sự Việt Nam — Lịch sử Kháng chiến chống thực dân Pháp tập 2; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'phong-trao-dong-khoi-va-tong-tien-cong-tet-mau-than-1968': {
    heading: 'Phân tích chuyên sâu: Hai bước ngoặt đảo ngược cục diện ở chiến trường miền Nam',
    analysisHtml:
      '<p>Từ năm 1954 đến 1968, cuộc đấu tranh thống nhất đất nước trải qua những chuyển hóa chiến lược quan trọng, trong đó <strong>phong trào Đồng Khởi (1959–1960)</strong> và <strong>cuộc Tổng tiến công Tết Mậu Thân (1968)</strong> đều tạo ra cú huých làm thay đổi căn bản tính toán của đối phương.</p>' +
      '<ul><li><strong>Ý nghĩa bước ngoặt của Đồng Khởi:</strong> Sau Nghị quyết Trung ương 15 (1959), nhân dân nhiều tỉnh Nam Bộ (tiêu biểu là Bến Tre) vùng dậy kết hợp đấu tranh chính trị với vũ trang, chuyển cách mạng miền Nam từ thế giữ gìn lực lượng sang thế tiến công, dẫn tới sự ra đời Mặt trận Dân tộc Giải phóng miền Nam Việt Nam (20/12/1960).</li>' +
      '<li><strong>Tác động chiến lược của Tết Mậu Thân 1968:</strong> Cuộc tổng tiến công đồng loạt vào hầu hết các đô thị lớn và trung tâm chỉ huy đối phương gây chấn động mạnh mẽ dư luận Mỹ và quốc tế.</li>' +
      '<li><strong>Hệ quả ngoại giao then chốt:</strong> Sự kiện năm 1968 buộc chính quyền Mỹ phải thừa nhận giới hạn của chiến lược leo thang, tuyên bố ngừng ném bom hạn chế miền Bắc và chấp nhận ngồi vào bàn đàm phán chính thức tại Paris.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Đồng Khởi (1959–1960):</strong> Chuyển cách mạng miền Nam từ thế phòng ngự giữ gìn lực lượng sang thế tiến công.</li>' +
      '<li><strong>Tết Mậu Thân (1968):</strong> Mở đầu giai đoạn đánh bại ý chí leo thang chiến tranh và buộc Mỹ đàm phán tại Paris.</li>' +
      '<li>Sức mạnh song hành của đấu tranh chính trị quần chúng, binh vận và tác chiến quân sự là đặc điểm nổi bật của giai đoạn này.</li></ul>',
    sourceReferenceNote:
      'Viện Lịch sử Quân sự Việt Nam — Lịch sử Kháng chiến chống Mỹ cứu nước; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'chien-dau-chong-chien-tranh-dac-biet-va-cuc-bo': {
    heading: 'Phân tích chuyên sâu: Vô hiệu hóa hai chiến lược chiến tranh giai đoạn 1961 – 1968',
    analysisHtml:
      '<p>Trong thập niên 1960, Mỹ lần lượt triển khai hai chiến lược quân sự ở miền Nam với quy mô ngày càng lớn: <strong>Chiến tranh đặc biệt (1961–1965)</strong> và <strong>Chiến tranh cục bộ (1965–1968)</strong>. Quân dân Việt Nam đã kiên trì hóa giải từng biện pháp cốt lõi của đối phương.</p>' +
      '<ul><li><strong>Phá vỡ Chiến tranh đặc biệt:</strong> Dựa trên công thức quân đội Sài Gòn, cố vấn Mỹ và hệ thống ấp chiến lược, kế hoạch này vấp phải thế trận chiến tranh nhân dân ba vùng chiến lược (rừng núi, đồng bằng, đô thị) cùng phong trào phá ấp. Các trận thắng Ấp Bắc (1963), Bình Giã (1964) cho thấy khả năng đánh bại chiến thuật trực thăng vận và thiết xa vận.</li>' +
      '<li><strong>Đối phó Chiến tranh cục bộ:</strong> Khi quân đội Mỹ và đồng minh trực tiếp tham chiến kèm chiến tranh phá hoại miền Bắc, ta kết hợp thế trận bám trụ vững chắc tại Vạn Tường, đánh bại các đợt càn quy mô lớn trong hai mùa khô (1965–1966, 1966–1967) và giữ vững mạch chi viện hậu phương.</li>' +
      '<li><strong>Bài học chiến lược:</strong> Nhận diện đúng xương sống của từng chiến lược đối phương để tập trung hóa giải đúng điểm yếu giúp ta duy trì thế chủ động dù chênh lệch hỏa lực rất lớn.</li></ul>',
    comparison: {
      title: 'So sánh Chiến tranh đặc biệt (1961–1965) và Chiến tranh cục bộ (1965–1968)',
      colAName: 'Chiến tranh đặc biệt',
      colBName: 'Chiến tranh cục bộ',
      rows: [
        {
          criteria: 'Lực lượng nòng cốt',
          colA: 'Quân đội Sài Gòn do cố vấn Mỹ chỉ huy và trang bị.',
          colB: 'Quân đội Mỹ trực tiếp tham chiến cùng quân đồng minh và Sài Gòn.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Biện pháp trọng tâm',
          colA: 'Dồn dân lập ấp chiến lược, dùng trực thăng vận.',
          colB: 'Chiến dịch tìm diệt, bình định và mở rộng đánh phá miền Bắc.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Trận đánh mở đầu bước ngoặt',
          colA: 'Chiến thắng Ấp Bắc (1/1963).',
          colB: 'Chiến thắng Vạn Tường (8/1965).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Hai trụ cột của kháng chiến: phương châm <strong>“ba mũi giáp công”</strong> (quân sự, chính trị, binh vận) và phối hợp ba vùng chiến lược.</li>' +
      '<li>Miền Bắc vừa sản xuất, vừa chống chiến tranh phá hoại, vừa làm tròn vai trò <strong>hậu phương lớn</strong> cho tiền tuyến.</li>' +
      '<li>Chiến thắng Ấp Bắc và Vạn Tường phá vỡ tâm lý e ngại trước vũ khí kỹ thuật hiện đại của đối phương.</li></ul>',
    sourceReferenceNote:
      'Viện Lịch sử Quân sự Việt Nam — Lịch sử Kháng chiến chống Mỹ tập 3–4; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'dien-bien-phu-tren-khong-1972-va-hiep-dinh-paris-1973': {
    heading: 'Phân tích chuyên sâu: Mười hai ngày đêm phòng không và thắng lợi ngoại giao Paris',
    analysisHtml:
      '<p>Cuối năm 1972, dù dự thảo hiệp định chấm dứt chiến tranh đã cơ bản được nhất trí vào tháng 10, phía Mỹ vẫn trì hoãn ký kết và mở chiến dịch tập kích đường không chiến lược quy mô lớn bằng máy bay ném bom hạng nặng B-52 vào Hà Nội, Hải Phòng nhằm gây sức ép tối đa trên bàn đàm phán.</p>' +
      '<ul><li><strong>Sức mạnh phòng không nhân dân (18–29/12/1972):</strong> Nhờ chủ động dự báo trước âm mưu, xây dựng cẩm nang cách đánh B-52, bố trí lưới lửa tên lửa – pháo cao xạ – ra-đa nhiều tầng và tổ chức sơ tán dân chu đáo, quân dân miền Bắc đã làm thất bại hoàn toàn đợt tập kích.</li>' +
      '<li><strong>Ý nghĩa chiến lược của Hiệp định Paris (27/1/1973):</strong> Văn bản pháp lý quốc tế này buộc Hoa Kỳ phải công nhận độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của Việt Nam, chấm dứt toàn bộ hành động quân sự và rút hết lực lượng khỏi miền Nam.</li>' +
      '<li><strong>Tạo chuyển biến tương quan lực lượng:</strong> Thực hiện thành công bước bản lề quan trọng — đưa lực lượng ngoại quốc ra ngoài cuộc chiến, mở đường thuận lợi cho chặng tổng tiến công thống nhất năm 1975.</li></ul>',
    comparison: {
      title: 'Đối chiếu Hiệp định Giơ-ne-vơ (1954) và Hiệp định Paris (1973)',
      colAName: 'Hiệp định Giơ-ne-vơ (21/7/1954)',
      colBName: 'Hiệp định Paris (27/1/1973)',
      rows: [
        {
          criteria: 'Thắng lợi quân sự tạo thế',
          colA: 'Chiến dịch Điện Biên Phủ (1954).',
          colB: 'Chiến thắng phòng không Hà Nội – Hải Phòng (12/1972).',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
        {
          criteria: 'Cơ chế đàm phán',
          colA: 'Hội nghị đa phương có nhiều cường quốc tham gia.',
          colB: 'Đàm phán trực tiếp giữa các bên Việt Nam và Hoa Kỳ.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Tác động thực tiễn',
          colA: 'Chấm dứt chiến tranh Đông Dương, miền Bắc được giải phóng.',
          colB: 'Lực lượng Mỹ rút hoàn toàn, tạo so sánh có lợi cho thống nhất.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>18–29/12/1972:</strong> Thắng lợi chiến lược buộc Mỹ trở lại bàn đàm phán và ký nguyên vẹn văn bản.</li>' +
      '<li><strong>27/1/1973:</strong> Hiệp định Paris đánh dấu thắng lợi đỉnh cao của nền ngoại giao Việt Nam hiện đại.</li>' +
      '<li>Tạo điều kiện trực tiếp để thực hiện mục tiêu hoàn toàn thống nhất non sông hai năm sau đó.</li></ul>',
    sourceReferenceNote:
      'Bộ Ngoại giao — Lịch sử Ngoại giao Việt Nam; Viện Lịch sử Quân sự Việt Nam; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'chien-dich-ho-chi-minh-va-dai-thang-mua-xuan-1975': {
    heading: 'Phân tích chuyên sâu: Nghệ thuật tạo thế thần tốc trong Đại thắng Mùa Xuân 1975',
    analysisHtml:
      '<p>Cuộc Tổng tiến công và nổi dậy Mùa Xuân năm 1975 diễn ra chỉ trong 55 ngày đêm nhưng giải quyết trọn vẹn nhiệm vụ chiến lược kết thúc 21 năm kháng chiến. Yếu tố làm nên tốc độ phi thường là sự phối hợp nhịp nhàng giữa ba chiến dịch nối tiếp nhau.</p>' +
      '<ul><li><strong>Chiến dịch Tây Nguyên (mở màn Buôn Ma Thuột):</strong> Đòn đánh nghi binh tinh vi kéo lực lượng đối phương về Bắc Tây Nguyên rồi bất ngờ đánh thẳng vào thị xã Buôn Ma Thuột, làm tan rã toàn bộ hệ thống phòng thủ chiến lược miền Trung.</li>' +
      '<li><strong>Chiến dịch Huế – Đà Nẵng (tháng 3/1975):</strong> Tận dụng sự sụp đổ dây chuyền, quân ta nhanh chóng bao vây giải phóng cố đô Huế và liên hiệp căn cứ lớn Đà Nẵng, rút ngắn kế hoạch giải phóng miền Nam từ hai năm xuống trước mùa mưa 1975.</li>' +
      '<li><strong>Chiến dịch Hồ Chí Minh (26–30/4/1975):</strong> Tổ chức năm cánh quân cơ động mạnh tiến vào nội đô từ các hướng Tây Bắc, Bắc, Đông, Đông Nam và Tây Nam, phối hợp với lực lượng đặc công – biệt động nội thành chiếm giữ các mục tiêu đầu não, bảo toàn tương đối nguyên vẹn cơ sở hạ tầng thành phố.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Ba chiến dịch bản lề: <strong>Tây Nguyên → Huế – Đà Nẵng → Hồ Chí Minh</strong>.</li>' +
      '<li>Nguyên tắc hành động: <strong>thần tốc, táo bạo, bất ngờ, chắc thắng</strong> kết hợp chớp thời cơ linh hoạt.</li>' +
      '<li>Ngày <strong>30/4/1975</strong> chấm dứt sự chia cắt đất nước, mở ra kỷ nguyên độc lập, thống nhất toàn vẹn.</li></ul>',
    sourceReferenceNote:
      'Viện Lịch sử Quân sự Việt Nam — Lịch sử Kháng chiến chống Mỹ tập 9; Văn kiện Đảng toàn tập tập 36; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'bai-hoc-kinh-nghiem-khang-chien-chong-my-1954-1975': {
    heading: 'Phân tích chuyên sâu: Tổng hòa nội lực dân tộc và sức mạnh thời đại (1954 – 1975)',
    analysisHtml:
      '<p>Thắng lợi năm 1975 là kết quả tổng hợp của nhiều nhân tố gắn bó mật thiết, trong đó vai trò quyết định vẫn thuộc về đường lối tự chủ và sức bền tinh thần của cả hai miền Nam – Bắc.</p>' +
      '<ul><li><strong>Đường lối chiến lược độc lập, đồng thời hai nhiệm vụ:</strong> Vừa xây dựng hậu phương xã hội chủ nghĩa vững mạnh ở miền Bắc, vừa đẩy mạnh cách mạng dân tộc dân chủ ở miền Nam — tạo thành thế trận cộng hưởng hiếm có trong lịch sử chiến tranh hiện đại.</li>' +
      '<li><strong>Sức mạnh hậu cần chiến lược:</strong> Hệ thống vận tải Trường Sơn (đường Hồ Chí Minh trên bộ và trên biển) duy trì mạch máu nhân lực, vật lực thông suốt suốt 16 năm bất chấp địa hình hiểm trở và thời tiết khắc nghiệt.</li>' +
      '<li><strong>Sự ủng hộ quốc tế rộng lớn:</strong> Kết hợp nguồn lực hỗ trợ từ các nước xã hội chủ nghĩa với phong trào phản chiến ngay trong lòng nước Mỹ và sự đồng tình của nhân dân tiến bộ toàn thế giới.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Nguyên nhân hàng đầu: đường lối lãnh đạo độc lập, tự chủ và ý chí thống nhất bền bỉ của toàn dân.</li>' +
      '<li>Bài học xuyên suốt: kết hợp <strong>sức mạnh dân tộc với sức mạnh thời đại</strong>, quân sự với chính trị và ngoại giao.</li>' +
      '<li>Sự nghiệp thống nhất 1975 tạo tiền đề lịch sử để cả nước cùng tiến lên xây dựng và phát triển.</li></ul>',
    sourceReferenceNote:
      'Viện Sử học — Lịch sử Việt Nam tập 13; Văn kiện Đại hội IV (1976); SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'thong-nhat-dat-nuoc-va-bao-ve-bien-gioi-1975-1979': {
    heading: 'Phân tích chuyên sâu: Hoàn thành thống nhất nhà nước và bảo vệ toàn vẹn biên cương',
    analysisHtml:
      '<p>Sau ngày 30/4/1975, dù đất nước đã nối liền một dải về lãnh thổ, nhưng về mặt quản lý vẫn tồn tại hai bộ máy nhà nước và hệ thống tiền tệ khác nhau. Việt Nam phải cùng lúc thực hiện hai nhiệm vụ cấp bách: thống nhất thể chế và bảo vệ chủ quyền trước những thử thách an ninh biên giới.</p>' +
      '<ul><li><strong>Hoàn thành thống nhất về mặt nhà nước (1975–1976):</strong> Từ Hội nghị Hiệp thương chính trị (11/1975) đến cuộc Tổng tuyển cử bầu Quốc hội chung (25/4/1976), kỳ họp thứ nhất Quốc hội khóa VI đã chính thức quyết định tên nước là <strong>Cộng hòa Xã hội Chủ nghĩa Việt Nam</strong> (2/7/1976), chọn Hà Nội làm thủ đô và đặt tên thành phố Sài Gòn – Gia Định là Thành phố Hồ Chí Minh.</li>' +
      '<li><strong>Chiến đấu tự vệ biên giới Tây Nam và phía Bắc:</strong> Thực hiện quyền tự vệ chính đáng theo Hiến chương Liên Hợp Quốc nhằm bảo vệ an toàn tính mạng nhân dân và toàn vẹn lãnh thổ biên giới quốc gia.</li>' +
      '<li><strong>Ý nghĩa lịch sử:</strong> Khẳng định tính bất khả xâm phạm của độc lập, chủ quyền lãnh thổ và tạo lập khuôn khổ nhà nước thống nhất phục vụ công cuộc xây dựng đất nước lâu dài.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>25/4/1976:</strong> Tổng tuyển cử bầu Quốc hội chung thống nhất trên cả nước.</li>' +
      '<li><strong>2/7/1976:</strong> Chính thức mang tên nước <strong>Cộng hòa Xã hội Chủ nghĩa Việt Nam</strong>.</li>' +
      '<li>Đấu tranh bảo vệ biên giới Tây Nam và phía Bắc là thực hiện quyền tự vệ chính đáng để giữ vững hòa bình lãnh thổ.</li></ul>',
    sourceReferenceNote:
      'Văn kiện Quốc hội khóa VI; Viện Sử học — Lịch sử Việt Nam tập 14; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'dau-tranh-bao-ve-chu-quyen-hoang-sa-truong-sa': {
    heading: 'Phân tích chuyên sâu: Cơ sở lịch sử – pháp lý và chiến lược bảo vệ chủ quyền biển đảo',
    analysisHtml:
      '<p>Chủ quyền của Việt Nam đối với hai quần đảo <strong>Hoàng Sa và Trường Sa</strong> được xác lập liên tục, hòa bình và lâu dài từ nhiều thế kỷ, đồng thời được củng cố vững chắc bằng hệ thống luật pháp quốc tế hiện đại.</p>' +
      '<ul><li><strong>Bằng chứng lịch sử – hành chính nhất quán:</strong> Từ thời chúa Nguyễn, triều Tây Sơn đến triều Nguyễn, nhà nước Việt Nam đã tổ chức các đội thủy quân chuyên trách ra khai thác, đo đạc, vẽ bản đồ, cắm mốc và quản lý trực tiếp hai quần đảo. Nhiều bộ sử chính thống, Châu bản, Mộc bản và bản đồ cổ phương Tây đều ghi nhận thực tế này.</li>' +
      '<li><strong>Nền tảng pháp lý quốc tế:</strong> Việt Nam kiên định nguyên tắc giải quyết mọi tranh chấp trên Biển Đông bằng biện pháp hòa bình, trên cơ sở <strong>Hiến chương Liên Hợp Quốc</strong> và <strong>Công ước Liên Hợp Quốc về Luật Biển năm 1982 (UNCLOS 1982)</strong>.</li>' +
      '<li><strong>Quản lý hành chính hiện nay:</strong> Việt Nam tiếp tục duy trì hoạt động dân sự, kinh tế biển, nghiên cứu khoa học và quốc phòng tại đặc khu/đơn vị hành chính gắn với Hoàng Sa (Đà Nẵng) và Trường Sa (Khánh Hòa), kết hợp thúc đẩy hòa bình và tự do hàng hải trong khu vực.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Ba trụ cột bảo vệ chủ quyền: <strong>chứng cứ lịch sử liên tục, pháp lý quốc tế (UNCLOS 1982) và giải quyết hòa bình</strong>.</li>' +
      '<li>Phát triển kinh tế biển bền vững gắn liền với nâng cao năng lực quản lý, giữ vững môi trường hòa bình ổn định.</li>' +
      '<li>Châu bản, Mộc bản triều Nguyễn và thư tịch cổ là nguồn chứng cứ gốc đặc biệt quan trọng.</li></ul>',
    sourceReferenceNote:
      'Sách trắng Ngoại giao Việt Nam về Hoàng Sa – Trường Sa; Công ước LHQ về Luật Biển (UNCLOS 1982); SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'duong-loi-doi-moi-1986-va-thanh-tuu-kinh-te-xa-hoi': {
    heading: 'Phân tích chuyên sâu: Nguyên nhân tất yếu và nội dung đột phá của Đại hội VI (1986)',
    analysisHtml:
      '<p>Đầu thập niên 1980, mô hình kinh tế kế hoạch hóa tập trung bao cấp bộc lộ giới hạn nghiêm trọng: sản xuất đình trệ, lạm phát phi mã có lúc vượt ba con số, đời sống nhân dân gặp nhiều thiếu thốn. Đại hội đại biểu toàn quốc lần thứ VI (tháng 12/1986) đánh dấu bước chuyển tư duy mang tầm thời đại.</p>' +
      '<ul><li><strong>Đổi mới tư duy kinh tế làm trọng tâm:</strong> Xóa bỏ cơ chế tập trung bao cấp quan liêu, phát triển nền kinh tế nhiều thành phần vận hành theo cơ chế thị trường có sự quản lý của nhà nước theo định hướng xã hội chủ nghĩa.</li>' +
      '<li><strong>Ba chương trình kinh tế lớn:</strong> Ưu tiên tập trung giải quyết lương thực – thực phẩm (chấm dứt tình trạng thiếu đói, chuyển nhanh sang xuất khẩu gạo), hàng tiêu dùng thiết yếu và hàng xuất khẩu để tạo nguồn lực tích lũy ban đầu.</li>' +
      '<li><strong>Đổi mới đồng bộ và thực tiễn:</strong> Chuyển dần từ khép kín sang mở cửa thu hút đầu tư trực tiếp nước ngoài (Luật Đầu tư nước ngoài năm 1987), kết hợp đổi mới từng bước hệ thống chính trị, pháp luật và an sinh xã hội.</li></ul>',
    comparison: {
      title: 'So sánh Cơ chế quản lý trước và sau Đổi mới 1986',
      colAName: 'Cơ chế tập trung bao cấp (trước 1986)',
      colBName: 'Kinh tế thị trường định hướng XHCN (từ 1986)',
      rows: [
        {
          criteria: 'Sở hữu & thành phần kinh tế',
          colA: 'Chủ yếu quốc doanh và tập thể, hạn chế kinh tế tư nhân.',
          colB: 'Phát triển đa dạng thành phần kinh tế hợp pháp cùng cạnh tranh lành mạnh.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Cơ chế phân bổ nguồn lực',
          colA: 'Nhà nước giao chỉ tiêu pháp lệnh, phân phối bằng tem phiếu.',
          colB: 'Vận hành theo cung – cầu thị trường có điều tiết vĩ mô và bảo đảm an sinh.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Quan hệ kinh tế quốc tế',
          colA: 'Gần như khép kín trong phạm vi hẹp.',
          colB: 'Chủ động mở cửa, đa phương hóa và hội nhập kinh tế toàn cầu.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Đại hội VI (12/1986):</strong> Nhìn thẳng vào sự thật, khởi xướng đường lối Đổi mới toàn diện nhưng có trọng tâm là kinh tế.</li>' +
      '<li>Chuyển từ nước thiếu lương thực sang một trong những quốc gia xuất khẩu nông sản hàng đầu thế giới chỉ trong vài năm sau Đổi mới.</li>' +
      '<li>Đổi mới phải đi đôi với giữ vững ổn định chính trị – xã hội và nâng cao đời sống nhân dân.</li></ul>',
    sourceReferenceNote:
      'Văn kiện Đại hội Đảng toàn quốc lần thứ VI (1986); Viện Sử học — Lịch sử Việt Nam tập 15; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'doi-ngoai-da-phuong-hoa-va-hoi-nhap-cua-viet-nam': {
    heading: 'Phân tích chuyên sâu: Hành trình phá thế bao vây và nâng tầm vị thế quốc tế',
    analysisHtml:
      '<p>Song hành với cải cách kinh tế trong nước, đường lối đối ngoại <strong>độc lập, tự chủ, hòa bình, hợp tác, phát triển, đa phương hóa và đa dạng hóa</strong> đã giúp Việt Nam từ một quốc gia bị bao vây cấm vận trở thành đối tác tin cậy và thành viên có trách nhiệm của cộng đồng quốc tế.</p>' +
      '<ul><li><strong>Các cột mốc hội nhập mang tính bước ngoặt:</strong> Bình thường hóa quan hệ với Trung Quốc (1991) và Hoa Kỳ (1995); gia nhập <strong>ASEAN</strong> (7/1995); tham gia APEC (1998); trở thành thành viên Tổ chức Thương mại Thế giới <strong>WTO</strong> (2007) và ký kết nhiều hiệp định thương mại tự do thế hệ mới.</li>' +
      '<li><strong>Đóng góp tích cực tại các diễn đàn đa phương:</strong> Hai lần đảm nhiệm vai trò Ủy viên không thường trực Hội đồng Bảo an Liên Hợp Quốc (2008–2009 và 2020–2021), chủ động giữ vai trò Chủ tịch ASEAN các năm 1998, 2010, 2020 và cử lực lượng tham gia gìn giữ hòa bình quốc tế.</li>' +
      '<li><strong>Tư duy đối ngoại hiện đại:</strong> Đặt lợi ích quốc gia – dân tộc lên trên hết trên cơ sở luật pháp quốc tế, kết hợp linh hoạt kênh ngoại giao Đảng, ngoại giao Nhà nước và đối ngoại nhân dân.</li></ul>',
    comparison: {
      title: 'Hai giai đoạn hội nhập đối ngoại của Việt Nam từ năm 1986',
      colAName: 'Giai đoạn phá bao vây (1986–2000)',
      colBName: 'Giai đoạn hội nhập sâu rộng (từ 2001 đến nay)',
      rows: [
        {
          criteria: 'Mục tiêu ưu tiên',
          colA: 'Chấm dứt cấm vận, bình thường hóa quan hệ với các nước lớn và khu vực.',
          colB: 'Chủ động định hình luật chơi, nâng cấp đối tác chiến lược toàn diện.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Dấu mốc tiêu biểu',
          colA: 'Gia nhập ASEAN (1995), bình thường hóa với Hoa Kỳ (1995), gia nhập APEC (1998).',
          colB: 'Gia nhập WTO (2007), ký CPTPP/EVFTA, hai lần đảm nhiệm ghế HĐBA LHQ.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Năm <strong>1995</strong> là năm bản lề hội nhập: gia nhập ASEAN, ký Hiệp định khung với EU và bình thường hóa quan hệ với Hoa Kỳ.</li>' +
      '<li>Đường lối xuyên suốt: Việt Nam là bạn, là đối tác tin cậy và thành viên có trách nhiệm của cộng đồng quốc tế.</li>' +
      '<li>Hội nhập quốc tế mở rộng thị trường, thu hút công nghệ và nâng cao nội lực phát triển đất nước.</li></ul>',
    sourceReferenceNote:
      'Bộ Ngoại giao — Ngoại giao Việt Nam trong thời kỳ Đổi mới; Văn kiện Đại hội XIII; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'bai-hoc-kinh-nghiem-cong-cuoc-doi-moi-1986-nay': {
    heading: 'Phân tích chuyên sâu: Thành tựu gần bốn thập kỷ và năm bài học cốt lõi của Đổi mới',
    analysisHtml:
      '<p>Nhìn lại gần 40 năm thực hiện đường lối Đổi mới (1986–nay), Việt Nam đã vượt qua khủng hoảng, thoát khỏi nhóm nước thu nhập thấp, mở rộng mạnh mẽ quy mô nền kinh tế và cải thiện sâu rộng các chỉ số giáo dục, y tế và giảm nghèo.</p>' +
      '<ul><li><strong>Chuyển dịch cơ cấu kinh tế bền vững:</strong> Từ một nền kinh tế thuần nông lạc hậu, công nghiệp chế biến – chế tạo, dịch vụ chất lượng cao và kinh tế số ngày càng đóng vai trò dẫn dắt tăng trưởng.</li>' +
      '<li><strong>Bài học về lấy dân làm gốc:</strong> Mọi chính sách chỉ thành công khi xuất phát từ nhu cầu thực tiễn và lợi ích chính đáng của người dân, biết phát huy sức sáng tạo và đồng thuận xã hội.</li>' +
      '<li><strong>Bài học về tính kiên định và đổi mới sáng tạo:</strong> Kiên định mục tiêu độc lập dân tộc gắn với phát triển bền vững, đồng thời linh hoạt thích ứng với biến động chuỗi cung ứng, chuyển đổi xanh và cách mạng công nghiệp lần thứ tư.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Năm bài học lớn: <strong>chủ động tôn trọng quy luật khách quan, lấy dân làm gốc, đổi mới đồng bộ có trọng tâm, giữ vững ổn định và kết hợp nội lực – ngoại lực</strong>.</li>' +
      '<li>Thách thức giai đoạn mới: nâng cao năng suất lao động, tránh bẫy thu nhập trung bình và phát triển xanh, bao trùm.</li>' +
      '<li>Thành tựu Đổi mới là minh chứng cho sức sống của tư duy cầu thị, dám nhìn thẳng và tự điều chỉnh.</li></ul>',
    sourceReferenceNote:
      'Văn kiện Đại hội XIII; Báo cáo tổng kết 40 năm Đổi mới; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  // --------------------------------------------------------------------------
  // TRACK 3: LỊCH SỬ THẾ GIỚI HIỆN ĐẠI & QUAN HỆ QUỐC TẾ (14 bài)
  // --------------------------------------------------------------------------
  'su-ra-doi-muc-tieu-va-nguyen-tac-lien-hop-quoc': {
    heading: 'Phân tích chuyên sâu: Bối cảnh ra đời và giá trị bền vững của Hiến chương Liên Hợp Quốc',
    analysisHtml:
      '<p>Sự thất bại của Hội Quốc Liên trong việc ngăn chặn Chiến tranh thế giới thứ hai đã thôi thúc các cường quốc Đồng minh xây dựng một tổ chức quốc tế toàn cầu mới có hiệu lực và tính bao trùm rộng lớn hơn. Liên Hợp Quốc chính thức hoạt động từ ngày <strong>24/10/1945</strong> sau khi Hiến chương ký tại San Francisco có hiệu lực.</p>' +
      '<ul><li><strong>Bốn mục tiêu trọng tâm:</strong> Duy trì hòa bình và an ninh quốc tế; phát triển mối quan hệ hữu nghị dựa trên quyền bình đẳng và tự quyết dân tộc; thúc đẩy hợp tác giải quyết các vấn đề kinh tế, xã hội, văn hóa, nhân đạo; trở thành trung tâm điều phối hành động chung giữa các quốc gia.</li>' +
      '<li><strong>Ý nghĩa của nguyên tắc đồng thuận giữa các nước lớn:</strong> Dù cơ chế phủ quyết ở Hội đồng Bảo an đôi khi gây bế tắc, quy định này phản ánh thực tế cân bằng quyền lực sau năm 1945 nhằm ngăn ngừa các cường quốc tự ý tách khỏi tổ chức như giai đoạn giữa hai cuộc thế chiến.</li>' +
      '<li><strong>Nguyên tắc không can thiệp công việc nội bộ:</strong> Là lá chắn pháp lý bảo vệ chủ quyền của các quốc gia nhỏ và đang phát triển trước áp lực cường quyền.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Ngày <strong>24/10/1945:</strong> Ngày Liên Hợp Quốc chính thức ra đời theo Hiến chương ký tại San Francisco.</li>' +
      '<li>Bình đẳng chủ quyền, giải quyết tranh chấp bằng biện pháp hòa bình và không dùng vũ lực là nền tảng cốt lõi của luật pháp quốc tế hiện đại.</li>' +
      '<li>Liên Hợp Quốc là thiết chế đa phương phổ quát lớn nhất hành tinh hiện nay.</li></ul>',
    sourceReferenceNote:
      'Hiến chương Liên Hợp Quốc (1945); Nguyễn Anh Thái — Lịch sử Thế giới hiện đại; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'vai-tro-lien-hop-quoc-va-quan-he-viet-nam-lhq': {
    heading: 'Phân tích chuyên sâu: Ba trụ cột hoạt động của LHQ và dấu ấn Việt Nam',
    analysisHtml:
      '<p>Suốt gần tám thập kỷ hoạt động, Liên Hợp Quốc đã chuyển mình từ cơ chế chủ yếu ngăn ngừa xung đột sau Thế chiến II sang diễn đàn toàn diện thúc đẩy <strong>hòa bình, phát triển bền vững và bảo vệ quyền con người</strong>. Quá trình Việt Nam gia nhập (ngày 20/9/1977) đánh dấu bước hội nhập pháp lý quốc tế có ý nghĩa lớn.</p>' +
      '<ul><li><strong>Đóng góp toàn cầu nổi bật:</strong> Ngăn chặn chiến tranh thế giới mới bùng phát; thúc đẩy làn sóng phi thực dân hóa; thiết lập hệ thống công ước về quyền trẻ em, môi trường, biến đổi khí hậu và luật biển; điều phối cứu trợ nhân đạo và y tế toàn cầu.</li>' +
      '<li><strong>Chặng đường hợp tác hai chiều với Việt Nam:</strong> Giai đoạn đầu sau 1977, các tổ chức chuyên môn như UNDP, UNICEF, UNESCO hỗ trợ Việt Nam tái thiết sau chiến tranh, chăm sóc trẻ em và bảo tồn di sản. Từ thập niên 2000, Việt Nam chuyển sang vị thế thành viên chủ động đóng góp sáng kiến.</li>' +
      '<li><strong>Dấu ấn trách nhiệm quốc tế:</strong> Việt Nam hoàn thành xuất sắc hai nhiệm kỳ Ủy viên không thường trực Hội đồng Bảo an (2008–2009 và 2020–2021), trúng cử Hội đồng Nhân quyền và tích cực cử sĩ quan, bệnh viện dã chiến tham gia gìn giữ hòa bình.</li></ul>',
    comparison: {
      title: 'Sự chuyển dịch vai trò của Việt Nam tại Liên Hợp Quốc',
      colAName: 'Giai đoạn 1977–1995',
      colBName: 'Giai đoạn từ năm 2000 đến nay',
      rows: [
        {
          criteria: 'Vai trò chủ đạo',
          colA: 'Tiếp nhận hỗ trợ nhân đạo, kỹ thuật và vận động phá bao vây.',
          colB: 'Chủ động đóng góp sáng kiến, giữ trọng trách điều phối hòa bình.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Lĩnh vực hợp tác nổi bật',
          colA: 'Y tế, giáo dục cơ bản, nông nghiệp và khắc phục hậu quả chiến tranh.',
          colB: 'Gìn giữ hòa bình, biến đổi khí hậu, SDGs và bảo vệ luật pháp biển.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Ngày <strong>20/9/1977:</strong> Việt Nam chính thức trở thành thành viên thứ 149 của Liên Hợp Quốc.</li>' +
      '<li>Ba trụ cột hoạt động của LHQ: <strong>Hòa bình – an ninh, Phát triển bền vững và Nhân quyền</strong>.</li>' +
      '<li>Việt Nam là hình mẫu tiêu biểu trong việc hoàn thành sớm nhiều Mục tiêu Thiên niên kỷ (MDGs).</li></ul>',
    sourceReferenceNote:
      'Trần Nam Tiến — Lịch sử Quan hệ quốc tế; Tư liệu Liên Hợp Quốc tại Việt Nam; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'co-cau-to-chuc-va-muc-tieu-thien-nien-ky-lhq': {
    heading: 'Phân tích chuyên sâu: Cơ chế vận hành 6 cơ quan chính và chương trình phát triển SDGs',
    analysisHtml:
      '<p>Để điều phối lợi ích của hơn 190 quốc gia thành viên, Liên Hợp Quốc vận hành dựa trên <strong>sáu cơ quan chính</strong> có phân công chức năng rõ ràng. Song song với việc giữ gìn hòa bình, tổ chức này dẫn dắt khung hành động toàn cầu hướng tới phát triển bao trùm.</p>' +
      '<ul><li><strong>Phân công quyền lực cốt lõi:</strong> <em>Đại hội đồng</em> là diễn đàn bình đẳng mỗi nước một phiếu; <em>Hội đồng Bảo an</em> chịu trách nhiệm chính về an ninh quốc tế (gồm 5 ủy viên thường trực và 10 ủy viên không thường trực); <em>Hội đồng Kinh tế – Xã hội (ECOSOC)</em> điều phối phát triển; <em>Tòa án Quốc tế</em> xét xử tranh chấp pháp lý giữa các quốc gia; <em>Ban Thư ký</em> đảm trách điều hành hành chính; <em>Hội đồng Quản thác</em> hoàn tất nhiệm vụ phi thực dân hóa nên đã tạm ngưng hoạt động từ 1994.</li>' +
      '<li><strong>Từ MDGs đến SDGs (Chương trình Nghị sự 2030):</strong> Kế thừa 8 Mục tiêu Thiên niên kỷ (2000–2015), 17 Mục tiêu Phát triển Bền vững (2015–2030) mở rộng phạm vi tới cả nước giàu và nước nghèo với tinh thần không bỏ ai lại phía sau.</li>' +
      '<li><strong>Yêu cầu cải tổ hiện nay:</strong> Cộng đồng quốc tế tiếp tục thảo luận cải tổ Hội đồng Bảo an để tăng cường tính đại diện của các nước đang phát triển và nâng cao hiệu quả ứng phó khủng hoảng toàn cầu.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Sáu cơ quan chính gồm: Đại hội đồng, Hội đồng Bảo an, ECOSOC, Tòa án Quốc tế, Ban Thư ký và Hội đồng Quản thác.</li>' +
      '<li><strong>Hội đồng Bảo an</strong> là cơ quan duy nhất có thẩm quyền thông qua nghị quyết mang tính ràng buộc pháp lý về an ninh.</li>' +
      '<li><strong>17 mục tiêu SDGs</strong> kết nối ba chiều: tăng trưởng kinh tế, công bằng xã hội và bảo vệ môi trường.</li></ul>',
    sourceReferenceNote:
      'Hiến chương Liên Hợp Quốc; Báo cáo Phát triển Bền vững LHQ (2015–2030); SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'hoi-nghi-ianta-1945-va-trat-tu-hai-cuc': {
    heading: 'Phân tích chuyên sâu: Cơ chế phân chia ảnh hưởng và vòng xoáy Chiến tranh Lạnh',
    analysisHtml:
      '<p>Hội nghị Ianta (tháng 2/1945) giữa ba nguyên thủ Liên Xô, Hoa Kỳ và Anh không chỉ bàn phương án kết thúc Thế chiến II mà còn phác thảo khuôn khổ <strong>Trật tự hai cực</strong> định hình toàn bộ nền chính trị thế giới suốt hơn bốn thập kỷ.</p>' +
      '<ul><li><strong>Ba thỏa thuận trọng tâm:</strong> Thống nhất tiêu diệt tận gốc chủ nghĩa phát xít; thành lập tổ chức Liên Hợp Quốc; thỏa thuận việc đóng quân giải giáp và phân chia phạm vi ảnh hưởng tại châu Âu và châu Á (tạo nên tình trạng chia cắt nước Đức và bán đảo Triều Tiên).</li>' +
      '<li><strong>Chuyển từ đồng minh sang đối đầu:</strong> Sự khác biệt về hệ tư tưởng và lợi ích chiến lược nhanh chóng đẩy Mỹ và Liên Xô vào thế đối lập không trực tiếp xung đột hạt nhân toàn diện nhưng chạy đua vũ trang, thành lập khối quân sự đối nghịch (NATO 1949 và Hiệp ước Vác-sa-va 1955) và viện trợ cạnh tranh khắp thế giới.</li>' +
      '<li><strong>Sự suy yếu và sụp đổ (1989–1991):</strong> Cuộc chạy đua vũ trang kéo dài làm kiệt quệ kinh tế, trong khi Tây Âu và Nhật Bản vươn lên mạnh mẽ làm xói mòn thế độc quyền hai siêu cường. Cuộc gặp tại Malta (12/1989) tuyên bố chấm dứt Chiến tranh Lạnh và sự tan rã Liên Xô (1991) chính thức khép lại trật tự Ianta.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Trật tự hai cực Ianta (1945–1991):</strong> Hình thành trên cơ sở đối trọng giữa Hoa Kỳ và Liên Xô.</li>' +
      '<li>Đặc trưng Chiến tranh Lạnh: đối đầu căng thẳng về chính trị, quân sự, kinh tế, ý thức hệ nhưng <strong>không xảy ra Thế chiến III</strong>.</li>' +
      '<li>Thỏa thuận Ianta ảnh hưởng trực tiếp tới số phận nhiều quốc gia châu Á, trong đó có Đông Dương.</li></ul>',
    sourceReferenceNote:
      'Nguyễn Anh Thái — Lịch sử Thế giới hiện đại; Trần Nam Tiến — Lịch sử Quan hệ quốc tế; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'trat-tu-the-gioi-sau-chien-tranh-lanh-va-xu-the-da-cuc': {
    heading: 'Phân tích chuyên sâu: Đặc trưng thời kỳ hậu Chiến tranh Lạnh và các trung tâm đa cực',
    analysisHtml:
      '<p>Sau năm 1991, thế giới không chuyển ngay sang một trật tự cố định mà trải qua giai đoạn điều chỉnh sâu sắc với sự đan xen giữa <strong>xu thế hòa bình, hợp tác phát triển</strong> và các điểm nóng cạnh tranh địa chính trị mới.</p>' +
      '<ul><li><strong>Chuyển hóa tiêu chí sức mạnh quốc gia:</strong> Thay vì chỉ đo lường bằng kho vũ khí quân sự như trước, sức mạnh tổng hợp của mỗi quốc gia nay dựa mạnh vào quy mô kinh tế, năng lực làm chủ công nghệ cao, nguồn nhân lực chất lượng và quyền lực mềm văn hóa.</li>' +
      '<li><strong>Các nhân tố hình thành xu thế đa cực:</strong> Sự trỗi dậy mạnh mẽ của Trung Quốc, liên kết sâu rộng của Liên minh châu Âu (EU), vai trò ổn định trở lại của Nga, sức bật công nghệ của Ấn Độ, Nhật Bản và các diễn đàn hợp tác khu vực như ASEAN, G20, BRICS làm giảm khả năng chi phối đơn phương của bất kỳ quốc gia đơn lẻ nào.</li>' +
      '<li><strong>Cơ hội và thách thức đối với các nước đang phát triển:</strong> Mở rộng dư địa hợp tác đa phương nhưng đồng thời đòi hỏi bản lĩnh cân bằng chiến lược trước cạnh tranh nước lớn và các thách thức an ninh phi truyền thống (khí hậu, an ninh mạng, dịch bệnh).</li></ul>',
    comparison: {
      title: 'So sánh Trật tự hai cực Ianta và Xu thế đa cực thế kỷ XXI',
      colAName: 'Trật tự hai cực Ianta (1945–1991)',
      colBName: 'Xu thế đa cực (từ sau 1991)',
      rows: [
        {
          criteria: 'Số trung tâm quyền lực',
          colA: 'Hai siêu cường dẫn dắt hai khối đối lập (Mỹ và Liên Xô).',
          colB: 'Nhiều trung tâm quyền lực cùng tồn tại, hợp tác và cạnh tranh.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Ưu tiên chiến lược',
          colA: 'Chạy đua vũ trang, ý thức hệ và đối đầu quân sự.',
          colB: 'Phát triển kinh tế, đổi mới công nghệ và kiểm soát chuỗi cung ứng.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Không gian của nước nhỏ',
          colA: 'Thường bị cuốn vào thế chọn bên giữa hai khối.',
          colB: 'Có điều kiện thực hiện đối ngoại đa phương, độc lập tự chủ hơn.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Đa cực</strong> là xu thế khách quan đang vận động, chưa hoàn tất định hình cố định như Ianta.</li>' +
      '<li>Các nước lớn vừa <strong>cạnh tranh chiến lược</strong>, vừa phải <strong>hợp tác đối thoại</strong> trước thách thức toàn cầu.</li>' +
      '<li>Lấy phát triển kinh tế – khoa học công nghệ làm trung tâm giúp Việt Nam chủ động thích ứng trong môi trường đa cực.</li></ul>',
    sourceReferenceNote:
      'Viện Quan hệ Quốc tế — Thế giới sau Chiến tranh Lạnh; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'nhung-cuoc-chien-tranh-cuc-bo-trong-chien-tranh-lanh': {
    heading: 'Phân tích chuyên sâu: Điểm nóng khu vực và tính chất đối đầu gián tiếp Đông – Tây',
    analysisHtml:
      '<p>Chiến tranh Lạnh được gọi là “lạnh” vì hai siêu cường không trực tiếp tuyên chiến với nhau trên chiến trường trung tâm châu Âu, nhưng lại biến nhiều khu vực ở châu Á, Trung Đông và Mỹ La-tinh thành những <strong>cuộc xung đột cục bộ nóng bỏng và kéo dài</strong>.</p>' +
      '<ul><li><strong>Hệ thống liên minh quân sự đối lập:</strong> Sự ra đời của khối NATO (1949) do Hoa Kỳ đứng đầu và Hiệp ước Vác-sa-va (1955) do Liên Xô đứng đầu đã biến châu Âu thành tuyến đầu căng thẳng với hàng triệu binh sĩ thường trực, tiêu biểu qua cuộc khủng hoảng phong tỏa Berlin.</li>' +
      '<li><strong>Các điểm nóng tiêu biểu:</strong> Chiến tranh Triều Tiên (1950–1953) làm bán đảo chia cắt kéo dài; chiến tranh Việt Nam (1954–1975) trở thành cuộc đối đầu dài và có tác động sâu rộng nhất tới cục diện quốc tế; cuộc khủng hoảng tên lửa Cuba (1962) đẩy nhân loại sát bờ vực chiến tranh hạt nhân nhưng cũng buộc hai bên lập đường dây nóng kiểm soát khủng hoảng.</li>' +
      '<li><strong>Hòa hoãn từng bước thập niên 1970:</strong> Trước gánh nặng chi phí quân sự và thất bại trong nhiều xung đột khu vực, hai bên bắt đầu ký các hiệp ước hạn chế vũ khí chiến lược (SALT I) và Định ước Helsinki (1975), mở đường cho đối thoại giảm căng thẳng.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Hai liên minh quân sự đối trọng: <strong>NATO (1949)</strong> và <strong>Hiệp ước Vác-sa-va (1955)</strong>.</li>' +
      '<li>Khủng hoảng tên lửa <strong>Cuba (1962)</strong> là đỉnh điểm nguy hiểm nhất của thời kỳ Chiến tranh Lạnh.</li>' +
      '<li>Từ đầu thập niên 1970, xu thế <strong>hòa hoãn Đông – Tây</strong> xuất hiện do sức ép kinh tế và phản đối chiến tranh.</li></ul>',
    sourceReferenceNote:
      'Nguyễn Anh Thái — Lịch sử Thế giới hiện đại; Trần Nam Tiến — Lịch sử Quan hệ quốc tế; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'su-ra-doi-asean-1967-va-hiep-uoc-bali-1976': {
    heading: 'Phân tích chuyên sâu: Từ nhu cầu ổn định nội khối đến nguyên tắc Hiệp ước Bali',
    analysisHtml:
      '<p>Hiệp hội các quốc gia Đông Nam Á (<strong>ASEAN</strong>) ra đời ngày 8/8/1967 tại Băng Cốc với năm thành viên sáng lập (Thái Lan, Indonesia, Malaysia, Singapore và Philippines). Tổ chức xuất phát từ nhu cầu hợp tác phát triển kinh tế – văn hóa và tránh bị cuốn sâu vào đối đầu giữa các cường quốc bên ngoài.</p>' +
      '<ul><li><strong>Bối cảnh chuyển biến thập niên 1970:</strong> Sau khi chiến tranh Đông Dương kết thúc năm 1975, Hội nghị cấp cao Bali (2/1976) đã thông qua <strong>Hiệp ước Thân thiện và Hợp tác ở Đông Nam Á (TAC)</strong> — đặt nền móng pháp lý và bộ quy tắc ứng xử cốt lõi cho toàn khối.</li>' +
      '<li><strong>Những nguyên tắc nền tảng (“Phương thức ASEAN”):</strong> Tôn trọng độc lập, chủ quyền, toàn vẹn lãnh thổ; không can thiệp vào công việc nội bộ nhau; giải quyết bất đồng bằng biện pháp hòa bình; hợp tác phát triển thông qua tham vấn và đồng thuận.</li>' +
      '<li><strong>Hành trình mở rộng lên ASEAN 10:</strong> Lần lượt kết nạp Brunei (1984), <strong>Việt Nam (28/7/1995)</strong>, Lào và Myanmar (1997), Campuchia (1999) — biến một tổ chức từng phân chia theo ý thức hệ thành mái nhà chung bao trùm toàn bộ mười quốc gia Đông Nam Á.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>8/8/1967:</strong> Thành lập ASEAN tại Băng Cốc với 5 nước sáng lập.</li>' +
      '<li><strong>2/1976:</strong> Hiệp ước Bali (TAC) định hình nguyên tắc đồng thuận và giải quyết tranh chấp hòa bình.</li>' +
      '<li>Việc <strong>Việt Nam gia nhập năm 1995</strong> giúp mở rộng nhanh tiến trình hòa giải và hoàn thiện ASEAN 10 năm 1999.</li></ul>',
    sourceReferenceNote:
      'Dương Văn Quảng — ASEAN và Hội nhập khu vực; Tuyên bố Băng Cốc (1967) & Hiệp ước Bali (1976); SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'bai-hoc-lich-su-dong-nam-a-va-nhan-to-thanh-cong-asean': {
    heading: 'Phân tích chuyên sâu: Chìa khóa gắn kết trong đa dạng của hợp tác Đông Nam Á',
    analysisHtml:
      '<p>Đông Nam Á là một trong những khu vực đa dạng bậc nhất thế giới về ngôn ngữ, tôn giáo, thể chế chính trị và trình độ phát triển kinh tế. Việc ASEAN duy trì được hòa bình tương đối ổn định suốt hơn nửa thế kỷ bắt nguồn từ những nhân tố quản trị đặc thù.</p>' +
      '<ul><li><strong>Cơ chế tham vấn và đồng thuận linh hoạt:</strong> Khác với mô hình hội nhập siêu quốc gia chặt chẽ của Liên minh châu Âu, ASEAN ưu tiên tiến bước chậm nhưng chắc chắn, tôn trọng tốc độ điều chỉnh riêng của từng thành viên nhằm giữ đoàn kết dài lâu.</li>' +
      '<li><strong>Vai trò trung tâm trong cấu trúc khu vực:</strong> Thông qua các cơ chế do ASEAN dẫn dắt (ARF, ASEAN+3, Cấp cao Đông Á), khối giữ được vị thế cầu nối trung lập, thu hút đối thoại với các cường quốc mà không để khu vực bị phân hóa sâu sắc.</li>' +
      '<li><strong>Bài học lịch sử cho hợp tác khu vực:</strong> Chuyển từ đối đầu sang đối thoại, đặt lợi ích chung về hòa bình và thịnh vượng vượt lên trên khác biệt ý thức hệ, đồng thời liên tục thu hẹp khoảng cách phát triển giữa các thành viên cũ và mới.</li></ul>',
    comparison: {
      title: 'Đặc điểm mô hình liên kết giữa ASEAN và Liên minh châu Âu (EU)',
      colAName: 'ASEAN (Đông Nam Á)',
      colBName: 'EU (Châu Âu)',
      rows: [
        {
          criteria: 'Mức độ thể chế hóa',
          colA: 'Hợp tác liên chính phủ, quyết định dựa trên đồng thuận.',
          colB: 'Liên kết siêu quốc gia cao, có Nghị viện và đồng tiền chung (khu vực Euro).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Nguyên tắc cốt lõi',
          colA: 'Đề cao chủ quyền và không can thiệp công việc nội bộ.',
          colB: 'Chia sẻ một phần chủ quyền cho các định chế chung của Liên minh.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Khẩu hiệu xuyên suốt: <strong>“Một tầm nhìn, một bản sắc, một cộng đồng”</strong>.</li>' +
      '<li>Sức mạnh của ASEAN nằm ở khả năng <strong>thống nhất trong đa dạng</strong> và duy trì vai trò trung tâm khu vực.</li>' +
      '<li>Thách thức nội tại cần xử lý khéo léo: chênh lệch phát triển, vấn đề an ninh biển và sức ép cạnh tranh nước lớn.</li></ul>',
    sourceReferenceNote:
      'Dương Văn Quảng — ASEAN; Ban Thư ký ASEAN — Hiến chương & Báo cáo thường niên; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'cong-dong-asean-2015-ba-tru-cot-va-vai-tro-viet-nam': {
    heading: 'Phân tích chuyên sâu: Kiến trúc ba trụ cột Cộng đồng ASEAN và đóng góp Việt Nam',
    analysisHtml:
      '<p>Hiến chương ASEAN năm 2007 tạo cơ sở pháp lý chính thức đưa tổ chức tiến tới một nấc thang liên kết cao hơn: thành lập <strong>Cộng đồng ASEAN vào ngày 31/12/2015</strong>, dựa trên ba trụ cột bổ trợ chặt chẽ cho nhau.</p>' +
      '<ul><li><strong>Cộng đồng Chính trị – An ninh (APSC):</strong> Hướng tới môi trường khu vực dựa trên luật lệ, hòa bình, ổn định, giải quyết tranh chấp bằng biện pháp hòa bình và phối hợp ứng phó tội phạm xuyên quốc gia, an ninh hàng hải.</li>' +
      '<li><strong>Cộng đồng Kinh tế (AEC):</strong> Hình thành thị trường chung và cơ sở sản xuất thống nhất, tự do hóa lưu chuyển hàng hóa, dịch vụ, đầu tư và lao động có tay nghề, nâng cao sức cạnh tranh toàn cầu của khu vực.</li>' +
      '<li><strong>Cộng đồng Văn hóa – Xã hội (ASCC):</strong> Lấy con người làm trung tâm, thúc đẩy phúc lợi, bình đẳng giới, ứng phó biến đổi khí hậu, bảo tồn di sản chung và gắn kết bản sắc người dân ASEAN.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Ba trụ cột không tách rời: an ninh ổn định tạo nền cho phát triển kinh tế, kinh tế nâng đỡ phúc lợi xã hội.</li>' +
      '<li>Việt Nam đóng vai trò tích cực trong xây dựng <strong>Hiến chương ASEAN</strong>, các năm Chủ tịch 2010 và 2020 (đặc biệt ứng phó đại dịch COVID-19).</li>' +
      '<li>Cộng đồng ASEAN là cơ hội lớn cho lao động, doanh nghiệp trẻ Việt Nam nhưng cũng gia tăng cạnh tranh khu vực.</li></ul>',
    sourceReferenceNote:
      'Hiến chương ASEAN (2007); Tuyên bố Kuala Lumpur về Cộng đồng ASEAN (2015); SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'tam-nhin-asean-2020-va-tam-nhin-cong-dong-asean-sau-2025': {
    heading: 'Phân tích chuyên sâu: Lộ trình chiến lược dài hạn hướng tới Tầm nhìn ASEAN 2045',
    analysisHtml:
      '<p>Hành trình phát triển của ASEAN được dẫn dắt bởi chuỗi văn kiện tầm nhìn nối tiếp nhau, thể hiện tư duy quy hoạch dài hạn và khả năng thích ứng trước những chuyển động nhanh chóng của thế giới số và địa chính trị.</p>' +
      '<ul><li><strong>Từ Tầm nhìn ASEAN 2020 (1997) tới Kế hoạch tổng thể 2025:</strong> Chuyển dần từ hợp tác mang tính biểu tượng sang các chỉ số cụ thể về kết nối hạ tầng giao thông, năng lượng, tự do hóa thuế quan (ATIGA) và tăng cường phối hợp thể chế.</li>' +
      '<li><strong>Trọng tâm giai đoạn hướng tới năm 2045:</strong> Xác định bốn đặc trưng lớn — tự cường, năng động, sáng tạo và lấy người dân làm trung tâm; đẩy mạnh kinh tế số, kinh tế xanh, chuỗi cung ứng bền vững và nâng cao năng lực tự ứng phó khủng hoảng.</li>' +
      '<li><strong>Vai trò sáng kiến của Việt Nam:</strong> Đề xuất tổ chức <em>Diễn đàn Tương lai ASEAN</em> thường niên như một kênh đóng góp tư duy chính sách mở rộng giữa chính phủ, học giả và doanh nghiệp khu vực.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Tầm nhìn được cập nhật liên tục: <strong>1997 (Tầm nhìn 2020) → 2015 (Tầm nhìn 2025) → Định hướng 2045</strong>.</li>' +
      '<li>Các động lực tăng trưởng mới của khối: chuyển đổi số, năng lượng tái tạo và nâng cao kết nối hạ tầng liên vùng.</li>' +
      '<li>Bảo vệ sự đoàn kết nội khối là điều kiện tiên quyết để ASEAN giữ vững vai trò trung tâm sau năm 2025.</li></ul>',
    sourceReferenceNote:
      'Tầm nhìn Cộng đồng ASEAN 2025 & Định hướng sau 2025; Tư liệu Bộ Ngoại giao Việt Nam; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'cach-mang-nga-1917-va-su-thanh-lap-lien-xo-1922': {
    heading: 'Phân tích chuyên sâu: Chuyển biến hai bước cách mạng năm 1917 và mô hình Liên bang Xô viết',
    analysisHtml:
      '<p>Năm 1917 ở nước Nga diễn ra hai cuộc cách mạng nối tiếp nhau chỉ trong vòng tám tháng nhưng mang tính chất xã hội khác biệt sâu sắc, làm thay đổi căn bản cục diện chính trị thế kỷ XX.</p>' +
      '<ul><li><strong>Động lực kép năm 1917:</strong> Thất bại nặng nề trong Thế chiến I, nạn đói và sự bất lực của chế độ quân chủ Nga hoàng châm ngòi cho Cách mạng Tháng Hai (lật đổ Nga hoàng, lập ra cục diện hai chính quyền song song). Sự chần chừ của Chính phủ lâm thời trong việc rút khỏi chiến tranh và chia ruộng đất tạo tiền đề trực tiếp cho Cách mạng Tháng Mười bùng nổ.</li>' +
      '<li><strong>Tác động quốc tế của Cách mạng Tháng Mười:</strong> Lần đầu tiên hình thành một mô hình nhà nước mới theo định hướng xã hội chủ nghĩa, đồng thời khơi dậy làn sóng đấu tranh giải phóng dân tộc tại nhiều thuộc địa châu Á và châu Phi.</li>' +
      '<li><strong>Sự thành lập Liên Xô (30/12/1922):</strong> Liên minh tự nguyện giữa các nước cộng hòa Xô viết đặt nền tảng thống nhất nguồn lực công nghiệp hóa và bảo vệ an ninh chung trước sức ép bao vây từ bên ngoài.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Cách mạng Tháng Hai (1917):</strong> Cách mạng dân chủ tư sản kiểu mới, lật đổ chế độ Nga hoàng.</li>' +
      '<li><strong>Cách mạng Tháng Mười (1917):</strong> Cách mạng xã hội chủ nghĩa, lập chính quyền Xô viết đầu tiên.</li>' +
      '<li><strong>30/12/1922:</strong> Thành lập Liên bang Cộng hòa Xã hội chủ nghĩa Xô viết (Liên Xô) dựa trên nguyên tắc bình đẳng các dân tộc.</li></ul>',
    sourceReferenceNote:
      'Nguyễn Anh Thái — Lịch sử Thế giới hiện đại; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'he-thong-xhcn-sau-1945-va-nguyen-nhan-sup-do-1989-1991': {
    heading: 'Phân tích chuyên sâu: Quá trình mở rộng hệ thống XHCN và nguyên nhân khủng hoảng 1989–1991',
    analysisHtml:
      '<p>Sau Chiến tranh thế giới thứ hai, mô hình xã hội chủ nghĩa vượt ra khỏi phạm vi một quốc gia để mở rộng sang Đông Âu, nhiều nước châu Á (Trung Quốc, Việt Nam, Lào, Triều Tiên) và Cuba ở Mỹ La-tinh, góp phần quan trọng vào thế cân bằng quốc tế và phong trào giải phóng dân tộc.</p>' +
      '<ul><li><strong>Nguyên nhân sâu xa dẫn tới sụp đổ (1989–1991):</strong> Mô hình kinh tế kế hoạch hóa tập trung kéo dài thiếu động lực đổi mới, chậm thích ứng với cách mạng khoa học – công nghệ hiện đại; tình trạng quan liêu, thiếu dân chủ làm xói mòn niềm tin xã hội.</li>' +
      '<li><strong>Nguyên nhân trực tiếp:</strong> Đường lối cải tổ ở Liên Xô thiếu lộ trình đồng bộ, vội vàng từ bỏ vai trò điều phối trung tâm trước khi ổn định kinh tế, tạo khoảng trống quyền lực và kích hoạt mâu thuẫn sắc tộc – ly khai.</li>' +
      '<li><strong>Bài học nhận thức lịch sử:</strong> Sự sụp đổ ở Liên Xô và Đông Âu là sự sụp đổ của <em>một mô hình cụ thể cứng nhắc</em>, đòi hỏi các quốc gia theo định hướng XHCN phải liên tục đổi mới cơ chế vận hành phù hợp điều kiện thực tiễn.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Giai đoạn 1945–1975:</strong> Hệ thống XHCN mở rộng mạnh sang châu Âu, châu Á và Mỹ La-tinh.</li>' +
      '<li>Bốn nhóm nguyên nhân sụp đổ: <strong>mô hình lạc hậu, sai lầm cải tổ, mất niềm tin xã hội và tác động chống phá bên ngoài</strong>.</li>' +
      '<li>Khẳng định tầm quan trọng sống còn của cải cách kinh tế đúng trọng tâm và giữ vững ổn định chính trị.</li></ul>',
    sourceReferenceNote:
      'Vũ Dương Ninh — Lịch sử Thế giới hiện đại; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'cai-cach-mo-cua-trung-quoc-1978-va-cnxh-tu-1991': {
    heading: 'Phân tích chuyên sâu: Chuyển hướng Cải cách – Mở cửa (1978) và sức sống sau năm 1991',
    analysisHtml:
      '<p>Hội nghị Trung ương 3 khóa XI của Đảng Cộng sản Trung Quốc (tháng 12/1978) đánh dấu bước chuyển lịch sử từ nhấn mạnh đấu tranh giai cấp sang <strong>lấy phát triển kinh tế làm trung tâm</strong>, mở ra chặng đường tăng trưởng đột biến kéo dài hơn bốn thập kỷ.</p>' +
      '<ul><li><strong>Trụ cột cải cách trọng tâm:</strong> Khoán sản phẩm trong nông nghiệp giải phóng sức sản xuất nông thôn; cải cách doanh nghiệp nhà nước kết hợp khuyến khích kinh tế tư nhân; thành lập các đặc khu kinh tế (Thâm Quyến, Chu Hải, Sán Đầu, Hạ Môn) để thu hút vốn, công nghệ và kinh nghiệm quản trị quốc tế.</li>' +
      '<li><strong>Thành tựu nổi bật:</strong> Đưa hàng trăm triệu người dân thoát nghèo, vươn lên trở thành nền kinh tế lớn thứ hai thế giới và cường quốc hàng đầu về hạ tầng, năng lượng tái tạo và công nghệ số.</li>' +
      '<li><strong>Ý nghĩa lịch sử sau 1991:</strong> Cùng với Đổi mới ở Việt Nam, Lào và điều chỉnh ở Cuba, thành tựu của Trung Quốc cho thấy mô hình xã hội chủ nghĩa có khả năng thích nghi đa dạng khi gắn với quy luật thị trường và bản sắc dân tộc.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Tháng 12/1978:</strong> Trung Quốc khởi xướng đường lối Cải cách – Mở cửa.</li>' +
      '<li>Đặc khu kinh tế ven biển đóng vai trò phòng thí nghiệm thể chế hiệu quả trước khi nhân rộng toàn quốc.</li>' +
      '<li>Chứng minh bài học phát triển: kết hợp phát huy nội lực thị trường với chủ động hội nhập quốc tế.</li></ul>',
    sourceReferenceNote:
      'Vũ Dương Ninh — Cải cách ở châu Á; SGK Lịch sử 12 (CT GDPT 2018).',
  },

  'bai-hoc-cho-viet-nam-tu-thanh-cong-cai-cach-trung-quoc': {
    heading: 'Phân tích chuyên sâu: Điểm tương đồng và khác biệt trong đổi mới của Việt Nam, Lào và Trung Quốc',
    analysisHtml:
      '<p>Công cuộc Cải cách – Mở cửa ở Trung Quốc (1978) và Đổi mới ở Việt Nam (1986), Lào (1986) đều mang chung tinh thần thực tiễn: xuất phát từ yêu cầu thoát khỏi khủng hoảng của mô hình cũ, đặt lợi ích đời sống nhân dân làm thước đo thành công.</p>' +
      '<ul><li><strong>Điểm tương đồng cốt lõi:</strong> Đều khởi đầu đột phá từ khu vực nông nghiệp; từng bước mở cửa hội nhập với nền kinh tế thế giới; lấy phát triển kinh tế làm trọng tâm đi kèm giữ vững ổn định chính trị – xã hội; không rập khuôn giáo điều một mô hình duy nhất.</li>' +
      '<li><strong>Điểm khác biệt về lộ trình và quy mô:</strong> Trung Quốc tận dụng lợi thế thị trường nội địa khổng lồ và thí điểm theo mô hình đặc khu kinh tế trước khi phổ cập toàn quốc; Việt Nam xuất phát từ nền kinh tế hậu chiến quy mô nhỏ nên đẩy mạnh cải cách giá – lương – tiền, mở rộng đồng loạt luật đầu tư và chủ động hội nhập sâu vào các hiệp định thương mại tự do tiêu chuẩn cao.</li>' +
      '<li><strong>Gợi mở cho giai đoạn phát triển mới:</strong> Cả ba nước đều đối mặt yêu cầu chuyển đổi từ tăng trưởng dựa vào chi phí lao động rẻ sang tăng trưởng dựa vào đổi mới sáng tạo, khoa học công nghệ và bảo vệ môi trường bền vững.</li></ul>',
    comparison: {
      title: 'Đối chiếu Cải cách Trung Quốc (1978) và Đổi mới Việt Nam (1986)',
      colAName: 'Trung Quốc (từ 1978)',
      colBName: 'Việt Nam (từ 1986)',
      rows: [
        {
          criteria: 'Bước đột phá mở đầu',
          colA: 'Khoán sản phẩm nông nghiệp và lập 4 đặc khu kinh tế ven biển.',
          colB: 'Xóa bỏ bao cấp, triển khai 3 chương trình kinh tế lớn (lương thực, tiêu dùng, xuất khẩu).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Nguyên tắc điều hành chung',
          colA: 'Ổn định chính trị, phát triển kinh tế làm trung tâm, mở cửa có chọn lọc.',
          colB: 'Ổn định chính trị, kinh tế thị trường định hướng XHCN, hội nhập toàn diện.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
        {
          criteria: 'Thách thức đương đại',
          colA: 'Tái cơ cấu tiêu dùng nội địa, già hóa dân số và cạnh tranh công nghệ.',
          colB: 'Vượt bẫy thu nhập trung bình, nâng cao năng suất và phát triển xanh.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Điểm chung quan trọng nhất:</strong> tôn trọng quy luật kinh tế khách quan và xuất phát từ thực tiễn quốc gia.</li>' +
      '<li>Việt Nam tiếp thu có chọn lọc kinh nghiệm quốc tế nhưng <strong>không sao chép máy móc</strong>.</li>' +
      '<li>Gắn tăng trưởng kinh tế với tiến bộ xã hội và tự chủ công nghệ là chìa khóa phát triển bền vững.</li></ul>',
    sourceReferenceNote:
      'Văn kiện Đại hội VI–XIII; Vũ Dương Ninh — Nghiên cứu so sánh Cải cách – Đổi mới; Đề HSG Lịch sử 12.',
  },

  // --------------------------------------------------------------------------
  // CHUYÊN ĐỀ LIÊN GIAI ĐOẠN (THEMATIC — 9 bài)
  // --------------------------------------------------------------------------
  'so-sanh-ba-cuoc-cai-cach-lon-lich-su-viet-nam': {
    heading: 'Phân tích chuyên sâu: Điểm hội tụ và bài học quản trị từ ba cuộc cải cách lớn',
    analysisHtml:
      '<p>Ba cuộc cải cách của <strong>Hồ Quý Ly</strong> (cuối TK XIV – đầu TK XV), <strong>Lê Thánh Tông</strong> (cuối TK XV) và <strong>Minh Mạng</strong> (nửa đầu TK XIX) đại diện cho ba bối cảnh lịch sử khác nhau nhưng cùng xoay quanh một bài toán trung tâm: làm thế nào để củng cố hiệu lực quản trị nhà nước thống nhất và bảo vệ toàn vẹn lãnh thổ.</p>' +
      '<ul><li><strong>Sự khác biệt về bối cảnh khởi phát:</strong> Hồ Quý Ly cải cách trong tình thế khủng hoảng khẩn cấp và nguy cơ ngoại xâm cận kề nên quyết liệt nhưng dễ gây xáo trộn. Lê Thánh Tông cải cách trong thời bình thịnh đạt để kiện toàn thể chế lâu dài. Minh Mạng cải cách sau khi đất nước vừa thống nhất rộng lớn nhất để xóa bỏ nguy cơ cát cứ vùng miền.</li>' +
      '<li><strong>Trục đổi mới xuyên suốt:</strong> Cả ba đều tập trung vào bộ máy hành chính tinh gọn, kiểm soát quyền lực quan lại, minh bạch hóa thuế khóa – điền địa và coi trọng đào tạo nhân tài qua giáo dục – khoa cử.</li>' +
      '<li><strong>Thước đo thành công thực chất:</strong> Cải cách chỉ bền vững khi đi kèm lộ trình hợp lý, tạo được sự đồng thuận của tầng lớp nhân dân và phù hợp với trình độ kinh tế – văn hóa đương thời.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Hồ Quý Ly:</strong> Táo bạo, toàn diện (tiền giấy, hạn điền, chữ Nôm) nhưng hạn chế về đồng thuận xã hội.</li>' +
      '<li><strong>Lê Thánh Tông:</strong> Toàn diện, chuẩn mực, cân bằng kiểm soát chéo (13 đạo, Luật Hồng Đức).</li>' +
      '<li><strong>Minh Mạng:</strong> Tinh gọn hành chính (30 tỉnh, Nội các, Cơ mật viện), đặt nền móng bản đồ tỉnh hiện đại.</li></ul>',
    sourceReferenceNote:
      'Đại Việt sử ký toàn thư; Đại Nam thực lục; SGK Lịch sử 11 (CT GDPT 2018); Đề HSG Lịch sử 12.',
  },

  'cai-cach-hanh-chinh-le-thanh-tong-va-luat-hong-duc': {
    heading: 'Phân tích chuyên sâu: Cơ chế kiểm soát quyền lực và tính nhân văn trong Luật Hồng Đức',
    analysisHtml:
      '<p>Chuyên đề sâu về cải cách thời Hồng Đức giúp người học nhận ra tư duy pháp quyền tiến bộ rất sớm trong lịch sử Việt Nam: quyền lực phải được phân tầng rành mạch và luôn đi kèm thiết chế giám sát độc lập.</p>' +
      '<ul><li><strong>Hệ thống kiểm soát chéo từ trung ương xuống địa phương:</strong> Ở trung ương, Lục bộ chịu trách nhiệm thực thi, Ngự sử đài giữ vai trò đàn hặc, Lục khoa chuyên rà soát văn bản từng bộ. Tại 13 đạo thừa tuyên, quyền quân sự (Đô ty), hành chính – tài chính (Thừa ty) và tư pháp – thanh tra (Hiến ty) được tách rời để ngăn chặn nạn lạm quyền địa phương.</li>' +
      '<li><strong>Kỹ thuật lập pháp đặc sắc của Quốc triều Hình luật:</strong> Không chỉ sao chép luật phương Bắc mà lồng ghép sâu sắc tập quán nhân ái của làng xã Việt Nam — ghi nhận quyền thừa kế bình đẳng giữa con trai và con gái, bảo vệ tài sản riêng của người vợ và xử phạt nghiêm hành vi lấn chiếm ruộng công hoặc phá đê điều.</li>' +
      '<li><strong>Bài học quản trị đương đại:</strong> Minh bạch hóa chức năng nhiệm vụ, giảm tầng nấc trung gian và bảo vệ nhóm yếu thế bằng pháp luật luôn là tiêu chí cốt lõi của một nền hành chính hiệu quả.</li></ul>',
    comparison: {
      title: 'Cơ chế phân quyền ở 13 đạo thừa tuyên thời Lê Thánh Tông',
      colAName: 'Đô ty & Thừa ty',
      colBName: 'Hiến ty',
      rows: [
        {
          criteria: 'Lĩnh vực phụ trách',
          colA: 'Đô ty quản quân sự; Thừa ty quản hành chính, thuế khóa, hộ tịch.',
          colB: 'Thanh tra, xét xử án kiện và giám sát liêm chính quan lại.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Tác dụng quản trị',
          colA: 'Bảo đảm công việc vận hành thông suốt tại địa phương.',
          colB: 'Ngăn chặn tình trạng câu kết, tham nhũng và lạm quyền.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Điểm sáng thể chế: <strong>bỏ chức Tể tướng, tách ba ty ở địa phương, tăng vai trò giám sát của Lục khoa</strong>.</li>' +
      '<li><strong>Luật Hồng Đức</strong> dung hòa thành công giữa kỷ cương nhà nước và giá trị nhân văn bản địa.</li>' +
      '<li>Định hình mô hình quản trị mẫu mực cho suốt nhiều thế kỷ lịch sử quân chủ Việt Nam.</li></ul>',
    sourceReferenceNote:
      'Quốc triều Hình luật (bản dịch Viện Sử học); Đại Việt sử ký toàn thư (Bản kỷ, quyển 12–13); SGK Lịch sử 11.',
  },

  'cai-cach-minh-mang-va-bai-hoc-sap-xep-hanh-chinh-hien-nay': {
    heading: 'Phân tích chuyên sâu: Cải cách 30 tỉnh (1831–1832) và giá trị tham chiếu hiện đại',
    analysisHtml:
      '<p>Khi lên ngôi năm 1820, vua Minh Mạng đứng trước bài toán điều hành lãnh thổ thống nhất trải dài từ Bắc chí Nam nhưng vẫn phân mảnh bởi hai vùng tự trị lớn là Bắc Thành và Gia Định Thành. Cuộc cải cách năm 1831–1832 là giải pháp mang tầm nhìn hệ thống.</p>' +
      '<ul><li><strong>Tinh gọn đầu mối trung gian:</strong> Giải thể các tổng trấn nắm quyền hành quá rộng để thiết lập hệ thống <strong>30 tỉnh trực thuộc triều đình trung ương</strong> (cùng phủ Thừa Thiên), phân cấp rõ từ tỉnh xuống phủ, huyện, châu, tổng và xã.</li>' +
      '<li><strong>Quản trị biên cương và quy chuẩn hóa:</strong> Áp dụng chế độ <em>lưu quan</em> (triều đình bổ nhiệm quan luân chuyển thay vì cha truyền con nối ở vùng biên viễn) để thống nhất pháp luật, đồng thời áp dụng quy định hồi tỵ (quan không làm việc tại quê hương mình) nhằm hạn chế bè phái.</li>' +
      '<li><strong>Liên hệ bài học hiện nay:</strong> Nguyên tắc tổ chức đơn vị hành chính hợp lý về quy mô địa lý – dân số, phân định rõ trách nhiệm trung ương – địa phương và kiểm soát liêm chính công vụ vẫn mang tính gợi mở thiết thực trong cải cách hành chính Việt Nam đương đại.</li></ul>',
    comparison: {
      title: 'Tổ chức hành chính trước và sau Cải cách Minh Mạng (1831–1832)',
      colAName: 'Trước năm 1831 (đầu thời Nguyễn)',
      colBName: 'Sau năm 1831–1832 (Cải cách Minh Mạng)',
      rows: [
        {
          criteria: 'Cấu trúc phân vùng',
          colA: 'Chia 3 khu vực khác nhau: Bắc Thành, Gia Định Thành và các trực doanh miền Trung.',
          colB: 'Thống nhất toàn quốc thành 30 tỉnh và 1 phủ Thừa Thiên.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Mức độ tập trung quyền lực',
          colA: 'Tổng trấn ở hai đầu đất nước nắm quyền lớn, thiếu đồng bộ pháp lệnh.',
          colB: 'Mọi tỉnh đều chịu sự chỉ đạo trực tiếp của triều đình và Lục bộ.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>30 tỉnh + phủ Thừa Thiên</strong> là bước ngoặt hoàn chỉnh mô hình cấp tỉnh trong lịch sử Việt Nam.</li>' +
      '<li>Quy định <strong>hồi tỵ</strong> và <strong>luân chuyển quan lại</strong> là công cụ sớm phòng chống tiêu cực công vụ.</li>' +
      '<li>Kết hợp cải cách bộ máy với bản lĩnh hội nhập mở cửa mới tạo được sức mạnh phát triển dài hạn.</li></ul>',
    sourceReferenceNote:
      'Quốc Sử Quán triều Nguyễn — Đại Nam thực lục; SGK Lịch sử 11 (CT GDPT 2018); Chuyên đề HSG 12.',
  },

  'nghe-thuat-dieu-khac-go-dinh-lang-bac-bo': {
    heading: 'Phân tích chuyên sâu: Ngôn ngữ tạo hình dân gian và chức năng cộng đồng của đình làng',
    analysisHtml:
      '<p>Khác với kiến trúc cung đình tôn nghiêm hay điêu khắc đền tháp chịu quy chuẩn chặt chẽ, <strong>đình làng Bắc Bộ</strong> thế kỷ XVI–XVIII là không gian nghệ thuật tự do nhất của người nông dân Việt cổ — nơi nghệ nhân dân gian gửi gắm trọn vẹn tâm tư, niềm vui sống và tinh thần trào lộng hóm hỉnh.</p>' +
      '<ul><li><strong>Chức năng “ba trong một” của ngôi đình:</strong> Vừa là đền thờ Thành hoàng bảo trợ tinh thần làng xã, vừa là hội trường bàn việc hương ước của hội đồng kỳ mục, lại vừa là sân khấu trung tâm cho mọi lễ hội cổ truyền quanh năm.</li>' +
      '<li><strong>Đặc trưng kỹ thuật và bố cục gỗ:</strong> Kết cấu khung gỗ mít, gỗ lim sử dụng hệ thống mộng khớp chính xác mà không cần đinh sắt, kết hợp mái ngói mũi hài cong vút tạo cảm giác vươn cao nhưng vẫn vững chãi trước bão lũ đồng bằng Bắc Bộ.</li>' +
      '<li><strong>Đề tài điêu khắc giàu tính nhân bản:</strong> Trên các bức cốn, xà, đầu dư, hình tượng rồng hóa mây, phượng múa được đặt tự nhiên cạnh cảnh sinh hoạt đời thường như chèo thuyền, đá cầu, đấu vật, uống rượu bình dân và đôi nam nữ tự tình — phản ánh sức sống bền bỉ của văn hóa làng xã.</li></ul>',
    comparison: {
      title: 'Đối chiếu Mỹ thuật Đình làng Bắc Bộ và Mỹ thuật Cung đình',
      colAName: 'Điêu khắc đình làng dân gian',
      colBName: 'Kiến trúc – điêu khắc cung đình',
      rows: [
        {
          criteria: 'Vật liệu và không gian',
          colA: 'Gỗ mít, gỗ lim gắn với mái ngói cổ tại trung tâm làng xã.',
          colB: 'Đá, gạch, gỗ sơn son thếp vàng tại chốn kinh kỳ.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Phong cách biểu đạt',
          colA: 'Phóng khoáng, giàu chuyển động, gần gũi đời sống bình dân.',
          colB: 'Đăng đối, trang nghiêm, nhấn mạnh uy quyền vương triều.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Giá trị di sản',
          colA: 'Bảo tồn ký ức cộng đồng và kỹ nghệ mộc truyền thống.',
          colB: 'Khẳng định bản sắc quốc gia và trình độ quy hoạch kinh đô.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Các ngôi đình tiêu biểu: <strong>đình Tây Đằng, đình Chu Quyến (Hà Nội), đình Bảng (Bắc Ninh), đình Thổ Tang</strong>.</li>' +
      '<li>Kỹ thuật liên kết <strong>mộng gỗ không đinh</strong> thể hiện trình độ tính toán kết cấu rất cao của thợ mộc Việt cổ.</li>' +
      '<li>Đình làng là “bảo tàng sống” lưu giữ tư liệu chân thực về đời sống xã hội thế kỷ XVI–XVIII.</li></ul>',
    sourceReferenceNote:
      'Chu Quang Trứ — Mỹ thuật cổ Việt Nam; Trần Quốc Vượng — Cơ sở Văn hóa Việt Nam; Cục Di sản Văn hóa.',
  },

  'thanh-nha-ho-di-san-thanh-da': {
    heading: 'Phân tích chuyên sâu: Kỳ tích xây dựng đá khối Tây Đô và tiêu chí UNESCO',
    analysisHtml:
      '<p>Được xây dựng thần tốc chỉ trong ba tháng đầu năm 1397 tại Vĩnh Lộc (Thanh Hóa), <strong>Thành nhà Hồ (Tây Đô)</strong> là tòa thành đá có quy mô lớn và độc đáo bậc nhất khu vực Đông Nam Á — được UNESCO công nhận là Di sản Văn hóa Thế giới vào năm 2011.</p>' +
      '<ul><li><strong>Bí mật kỹ thuật ghép đá không chất kết dính:</strong> Hàng nghìn khối đá vôi xanh nặng trung bình từ 10 đến hơn 20 tấn được đục đẽo sắc nét theo hình chữ nhật hoặc hình thang, xếp so le mạch để tự khóa chặt bằng trọng lực mà không cần vôi vữa, giúp công trình đứng vững qua hơn sáu thế kỷ mưa bão và động đất nhẹ.</li>' +
      '<li><strong>Tư duy quy hoạch phong thủy – quân sự:</strong> Tòa thành nằm gọn trong thung lũng có núi Đún, núi An Tôn bao bọc và sông Mã, sông Bưởi uốn lượn như hào nước tự nhiên. Bốn cổng Đông – Tây – Nam – Bắc được xây bằng kỹ thuật vòm cuốn đá hình múi bưởi chịu lực cực cao.</li>' +
      '<li><strong>Ý nghĩa lịch sử kép:</strong> Không chỉ là kiệt tác kỹ thuật xây dựng và giao thoa văn hóa, Thành nhà Hồ còn phản ánh tầm nhìn chiến lược táo bạo — lẫn giới hạn về sức dân — trong giai đoạn cải cách đầy biến động cuối thế kỷ XIV.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Năm xây dựng: <strong>1397</strong>; được UNESCO ghi danh Di sản Văn hóa Thế giới năm <strong>2011</strong>.</li>' +
      '<li>Điểm độc nhất: tường thành xây bằng <strong>đá khối lớn không dùng chất kết dính</strong>, cổng vòm đá múi bưởi.</li>' +
      '<li>Cần gắn kết bảo tồn hiện trạng với nghiên cứu các công trường khai thác đá và hào thành ngoại vi.</li></ul>',
    sourceReferenceNote:
      'Hồ sơ Di sản Thế giới UNESCO — Thành nhà Hồ (2011); Trung tâm Bảo tồn Di sản Thành nhà Hồ; Đại Việt sử ký toàn thư.',
  },

  'hoang-thanh-thang-long-va-co-do-hue': {
    heading: 'Phân tích chuyên sâu: Hai trục di sản kinh đô tiêu biểu trong tiến trình lịch sử Việt',
    analysisHtml:
      '<p>Nếu <strong>Hoàng thành Thăng Long</strong> (UNESCO ghi danh 2010) là cuốn sử bằng đất đá lưu giữ mạch liên tục quyền lực suốt 13 thế kỷ tại đồng bằng sông Hồng, thì <strong>Quần thể Di tích Cố đô Huế</strong> (UNESCO ghi danh 1993) là tổ hợp kiến trúc kinh thành quân chủ cuối cùng còn bảo lưu tương đối nguyên vẹn nhất.</p>' +
      '<ul><li><strong>Giá trị địa tầng liên tục tại Thăng Long:</strong> Khu di tích 18 Hoàng Diệu cho thấy các lớp văn hóa chồng xếp liên tiếp từ thời Đại La, Lý, Trần, Lê sơ, Mạc đến Nguyễn — hiếm có thủ đô nào trên thế giới bảo lưu được dòng chảy lịch sử liên tục bền bỉ tại cùng một địa điểm như vậy.</li>' +
      '<li><strong>Triết lý cảnh quan – hài hòa thiên nhiên ở Huế:</strong> Cố đô Huế không đối lập kiến trúc với tự nhiên mà mượn núi Ngự Bình làm tiền án, sông Hương làm minh đường, cồn Hến – cồn Dã Viên làm tả thanh long – hữu bạch hổ. Các cung điện và lăng tẩm đều đan xen mật thiết cùng mặt nước, cây xanh và thơ văn khắc trên gỗ đá.</li>' +
      '<li><strong>Trách nhiệm bảo tồn đương đại:</strong> Gìn giữ di sản không chỉ là tu bổ vật thể mà còn phát huy giá trị giáo dục lịch sử, nghệ thuật biểu diễn cung đình (nhã nhạc Huế) và du lịch văn hóa bền vững.</li></ul>',
    comparison: {
      title: 'Đối chiếu Hoàng thành Thăng Long và Quần thể Di tích Cố đô Huế',
      colAName: 'Hoàng thành Thăng Long (Hà Nội)',
      colBName: 'Quần thể Di tích Cố đô Huế',
      rows: [
        {
          criteria: 'Năm UNESCO công nhận',
          colA: '2010 (kỷ niệm 1.000 năm Thăng Long – Hà Nội).',
          colB: '1993 (Di sản Văn hóa Thế giới đầu tiên của Việt Nam).',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Giá trị nổi bật cốt lõi',
          colA: 'Chiều sâu khảo cổ đa tầng liên tục suốt hơn 1.300 năm.',
          colB: 'Hệ thống thành quách, cung điện, lăng tẩm và cảnh quan tương đối nguyên vẹn.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Điểm giao thoa',
          colA: 'Trung tâm văn hiến và bản sắc độc lập dân tộc.',
          colB: 'Nơi kết tinh nghệ thuật kiến trúc, âm nhạc và tư liệu triều Nguyễn.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li><strong>Cố đô Huế (1993):</strong> Di sản Văn hóa Thế giới đầu tiên của Việt Nam được UNESCO ghi danh.</li>' +
      '<li><strong>Hoàng thành Thăng Long (2010):</strong> Minh chứng khảo cổ độc đáo về trung tâm quyền lực liên tục qua nhiều triều đại.</li>' +
      '<li>Hai kinh đô tạo nên cặp di sản bổ sung hoàn chỉnh cho chiều sâu văn minh Việt Nam.</li></ul>',
    sourceReferenceNote:
      'Hồ sơ Di sản Thế giới UNESCO (Cố đô Huế 1993; Hoàng thành Thăng Long 2010); Cục Di sản Văn hóa Việt Nam.',
  },

  'nguyen-trai-va-tu-tuong-nhan-nghia-binh-ngo-dai-cao': {
    heading: 'Phân tích chuyên sâu: Triết lý nhân nghĩa, chủ quyền văn hiến và nghệ thuật thu phục lòng người',
    analysisHtml:
      '<p>Với tầm vóc của một nhà tư tưởng, nhà quân sự, nhà ngoại giao và danh nhân văn hóa thế giới, <strong>Nguyễn Trãi</strong> đã nâng khái niệm nhân nghĩa truyền thống lên thành <strong>học thuyết hành động lấy yên dân làm gốc</strong> và bảo vệ độc lập dân tộc làm mệnh lệnh tối cao.</p>' +
      '<ul><li><strong>Định nghĩa lại nền tảng quốc gia độc lập:</strong> Trong tác phẩm tổng kết thắng lợi năm 1428, ông khẳng định chủ quyền Đại Việt trên năm yếu tố bền vững: nền văn hiến lâu đời, cương vực địa lý riêng, phong tục tập quán riêng, lịch sử triều đại song hành ngang hàng với phương Bắc và nguồn nhân tài bản địa.</li>' +
      '<li><strong>Nghệ thuật chiến tranh tâm lý – “tâm công”:</strong> Qua tập thư từ gửi các tướng lĩnh nhà Minh (<em>Quân trung từ mệnh tập</em>), Nguyễn Trãi dùng lý lẽ chính nghĩa và phân tích thời thế sắc bén để làm lung lay ý chí chiến đấu của đối phương, giúp giảm tối đa thương vong cho cả hai bên.</li>' +
      '<li><strong>Tầm nhìn hậu chiến nhân văn:</strong> Quyết định mở đường hòa bình, cấp phương tiện rút quân cho bại binh sau chiến thắng khẳng định bản lĩnh dân tộc yêu chuộng hòa bình và khát vọng xây dựng kỷ nguyên thái bình dài lâu.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Bản sắc tư tưởng Nguyễn Trãi: <strong>nhân nghĩa gắn liền với bảo vệ độc lập và chăm lo đời sống nhân dân</strong>.</li>' +
      '<li>Năm yếu tố xác lập chủ quyền: văn hiến, lãnh thổ, phong tục, lịch sử và hào kiệt.</li>' +
      '<li>Năm 1980, UNESCO vinh danh Nguyễn Trãi là <strong>Danh nhân Văn hóa Thế giới</strong> nhân kỷ niệm 600 năm ngày sinh.</li></ul>',
    sourceReferenceNote:
      'Ức Trai di tập; Viện Văn học — Nguyễn Trãi toàn tập; Hồ sơ Danh nhân Văn hóa UNESCO.',
  },

  'nghe-thuat-ngoai-giao-mem-deo-qua-cac-trieu-dai': {
    heading: 'Phân tích chuyên sâu: Nguyên lý mềm dẻo mà kiên định trong ngoại giao Việt Nam',
    analysisHtml:
      '<p>Nằm ở vị trí địa chính trị nhạy cảm cạnh những cường quốc lớn, các triều đại Việt Nam sớm đúc kết một trường phái ngoại giao đặc sắc: <strong>giữ vững nguyên tắc độc lập ở bên trong nhưng linh hoạt, tôn trọng thể diện đối tác ở bên ngoài</strong>.</p>' +
      '<ul><li><strong>Đặt nền móng thời tự chủ và Lý – Trần:</strong> Từ việc Khúc Thừa Dụ nhận chức tiết độ sứ để giữ yên bờ cõi, đến việc Lý Thường Kiệt chủ động đề nghị giảng hòa trên thế thắng tại sông Như Nguyệt, hay vua Trần Nhân Tông khéo léo xử lý quan hệ sau ba lần kháng chiến chống Nguyên — tất cả đều hướng tới mục tiêu tối thượng là chấm dứt chiến tranh và duy trì hòa bình ổn định.</li>' +
      '<li><strong>Mở rộng giao lưu hòa hiếu thời Lê sơ – Tây Sơn:</strong> Kết hợp chặt chẽ giữa kiên quyết bảo vệ từng tấc đất biên giới với duy trì lệ bang giao đúng mực, tránh kích động đối đầu kéo dài không cần thiết.</li>' +
      '<li><strong>Kế thừa trong kỷ nguyên hiện đại:</strong> Triết lý ứng xử kiên định về nguyên tắc cốt lõi và mềm dẻo về sách lược tiếp tục là kim chỉ nam trong chính sách đối ngoại hòa bình, độc lập tự chủ của Việt Nam hôm nay.</li></ul>',
    comparison: {
      title: 'Hai lớp tư duy trong nghệ thuật ngoại giao truyền thống Việt Nam',
      colAName: 'Nguyên tắc kiên định (Bất biến)',
      colBName: 'Sách lược linh hoạt (Vạn biến)',
      rows: [
        {
          criteria: 'Nội dung cốt lõi',
          colA: 'Độc lập, chủ quyền lãnh thổ và quyền tự quyết dân tộc.',
          colB: 'Nghi lễ ngoại giao, thời điểm giảng hòa, kênh đối thoại.',
          emphasis: ComparisonRowEmphasis.DIFFERENCE,
        },
        {
          criteria: 'Mục tiêu cuối cùng',
          colA: 'Giữ gìn lâu dài nền tự chủ quốc gia.',
          colB: 'Ngăn chặn đổ máu, tranh thủ hòa bình để phát triển nội lực.',
          emphasis: ComparisonRowEmphasis.SIMILARITY,
        },
      ],
    },
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Sức mạnh ngoại giao Việt Nam bắt nguồn từ <strong>chính nghĩa, thực lực nội tại và sự nhạy bén thời thế</strong>.</li>' +
      '<li>Nguyên tắc vàng: <strong>biết dừng chiến tranh đúng lúc trên thế chủ động</strong> để mở ra thời kỳ hòa bình lâu dài.</li>' +
      '<li>Ghi nhận dấu ấn các nhà ngoại giao kiệt xuất như Đỗ Pháp Thuận, Lý Thường Kiệt, Nguyễn Trãi và Ngô Thì Nhậm.</li></ul>',
    sourceReferenceNote:
      'Bộ Ngoại giao — Lịch sử Ngoại giao Việt Nam; Viện Sử học — Lịch sử Việt Nam; Hồ sơ Danh nhân UNESCO.',
  },

  'nghe-thuat-ket-hop-quan-su-va-ngoai-giao-1954-1973': {
    heading: 'Phân tích chuyên sâu: Nhịp điệu tương hỗ “vừa đánh vừa đàm” từ Giơ-ne-vơ đến Paris',
    analysisHtml:
      '<p>Trong giai đoạn hiện đại (1954–1973), nền ngoại giao Việt Nam đã phát triển thành một <strong>mặt trận độc lập mang ý nghĩa chiến lược</strong>, phối hợp chặt chẽ từng bước đi trên bàn đàm phán với biến chuyển thực tế ngoài chiến trường.</p>' +
      '<ul><li><strong>Quy luật tương tác hai mặt trận:</strong> Thực tiễn chiến trường tạo cơ sở sức mạnh để bàn đàm phán giữ vững lập trường; ngược lại, đấu tranh ngoại giao giúp phân hóa đối phương, tranh thủ dư luận tiến bộ toàn cầu và mở ra thời điểm kết thúc chiến tranh có lợi nhất.</li>' +
      '<li><strong>Bước trưởng thành từ Giơ-ne-vơ (1954) đến Paris (1973):</strong> Tại Hội nghị Giơ-ne-vơ, cuộc đàm phán chịu tác động mạnh từ thỏa hiệp giữa các cường quốc tham dự. Đến Hội nghị Paris (1968–1973), Việt Nam làm chủ nhịp độ đối thoại trực tiếp, kiên trì giữ nguyên tắc rút quân hoàn toàn và công nhận độc lập thống nhất.</li>' +
      '<li><strong>Sức lan tỏa ngoại giao nhân dân:</strong> Mạng lưới kết nối với phong trào hòa bình tại châu Âu, Nhật Bản và ngay trong xã hội Mỹ đã góp phần biến cuộc chiến tranh trở thành gánh nặng chính trị lớn cho chính quyền Washington.</li></ul>',
    takeawayTitle: 'Điểm nhấn cốt lõi cần ghi nhớ',
    takeawayHtml:
      '<ul><li>Hai cặp mốc son phối hợp quân sự – ngoại giao: <strong>Điện Biên Phủ ↔ Giơ-ne-vơ (1954)</strong> và <strong>Phòng không 12/1972 ↔ Paris (1973)</strong>.</li>' +
      '<li>Ngoại giao không thể tách rời thực lực; <strong>bản lĩnh độc lập tự chủ</strong> là yếu tố then chốt giữ trọn mục tiêu dân tộc.</li>' +
      '<li>Kinh nghiệm đàm phán dài ngày tại Paris là di sản quý báu cho đội ngũ đối ngoại Việt Nam hiện đại.</li></ul>',
    sourceReferenceNote:
      'Bộ Ngoại giao — Lịch sử Ngoại giao Việt Nam; Nguyễn Thị Bình — Gia đình, bạn bè và đất nước (bản tổng hợp tư liệu); SGK Lịch sử 12.',
  },
};

// ============================================================================
// BUILDERS & IDEMPOTENT RUNNER
// ============================================================================
function toBlockSlugKey(slug: string): string {
  return slug.replace(/[^a-z0-9]/gi, '').slice(0, 20).toLowerCase();
}

function getBlockType(block: AnyBlock): string {
  return typeof block.type === 'string' ? block.type.toUpperCase() : '';
}

function isDeepEnrichedBlock(block: AnyBlock): boolean {
  return typeof block.id === 'string' && block.id.startsWith(DEEP_ENRICH_PREFIX);
}

function buildDeepBlocks(slug: string, originalBlocks: AnyBlock[], spec: LessonEnrichment): AnyBlock[] {
  const key = toBlockSlugKey(slug);
  const existingHeadingCount = originalBlocks.filter((b) => getBlockType(b) === BLOCK_TYPE.HEADING).length;
  const hasQuote = originalBlocks.some((b) => getBlockType(b) === BLOCK_TYPE.QUOTE);
  const hasTable = originalBlocks.some((b) => getBlockType(b) === BLOCK_TYPE.COMPARISON_TABLE);
  const nextNumber = Math.max(2, existingHeadingCount + 1);
  const numberedHeading = /^\d+\.\s/.test(spec.heading) ? spec.heading : `${nextNumber}. ${spec.heading}`;

  const blocks: AnyBlock[] = [
    headingBlock(`${DEEP_ENRICH_PREFIX}${key}_h`, 2, numberedHeading),
    textBlock(`${DEEP_ENRICH_PREFIX}${key}_txt`, spec.analysisHtml),
  ];

  if (spec.comparison && !hasTable) {
    blocks.push(
      comparisonTableBlock(
        `${DEEP_ENRICH_PREFIX}${key}_tbl`,
        spec.comparison.title,
        spec.comparison.colAName,
        spec.comparison.colBName,
        [...spec.comparison.rows],
      ),
    );
  }

  if (spec.quote && !hasQuote) {
    blocks.push(
      quoteBlock(
        `${DEEP_ENRICH_PREFIX}${key}_q`,
        spec.quote.quoteText,
        spec.quote.author,
        spec.quote.sourceContext,
      ),
    );
  }

  blocks.push(
    calloutBlock(
      `${DEEP_ENRICH_PREFIX}${key}_co`,
      spec.takeawayTitle,
      spec.takeawayHtml,
      CalloutVariant.INFO,
      CalloutBoxStyle.LEFT_ACCENT,
    ),
  );

  return blocks;
}

function isBlockObject(item: unknown): item is AnyBlock {
  return Boolean(item && typeof item === 'object' && !Array.isArray(item));
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function mergeLessonBlocks(rawContent: Prisma.JsonValue, slug: string, spec: LessonEnrichment): {
  readonly nextBlocks: AnyBlock[];
  readonly addedCount: number;
  readonly changed: boolean;
} {
  const currentBlocks: AnyBlock[] = Array.isArray(rawContent)
    ? (rawContent as unknown[]).filter(isBlockObject)
    : [];
  const baseBlocks = currentBlocks.filter((block) => !isDeepEnrichedBlock(block));
  const deepBlocks = buildDeepBlocks(slug, baseBlocks, spec);

  const insertIndex = baseBlocks.findIndex((block) => TRAILING_BLOCK_TYPES.has(getBlockType(block)));
  const nextBlocks =
    insertIndex >= 0
      ? [...baseBlocks.slice(0, insertIndex), ...deepBlocks, ...baseBlocks.slice(insertIndex)]
      : [...baseBlocks, ...deepBlocks];

  const changed = canonicalJson(currentBlocks) !== canonicalJson(nextBlocks);
  return { nextBlocks, addedCount: deepBlocks.length, changed };
}

function extractProseChars(blocks: readonly AnyBlock[]): number {
  let total = 0;
  for (const block of blocks) {
    if (typeof block.content === 'string') {
      total += block.content.replace(/<[^>]+>/g, '').trim().length;
    }
    if (typeof block.quoteText === 'string') {
      total += block.quoteText.trim().length;
    }
    if (Array.isArray(block.columns)) {
      for (const col of block.columns) {
        if (col && typeof col === 'object' && Array.isArray((col as AnyBlock).blocks)) {
          total += extractProseChars((col as AnyBlock).blocks as AnyBlock[]);
        }
      }
    }
  }
  return total;
}

async function enrichTracks(): Promise<{ updated: number; skipped: number }> {
  let updated = 0;
  let skipped = 0;
  for (const [slug, data] of Object.entries(TRACK_ENRICHMENTS)) {
    const existing = await prisma.curriculumTrack.findUnique({ where: { slug } });
    if (!existing) {
      console.warn(`[TRACK MISSING] ${slug}`);
      skipped += 1;
      continue;
    }
    if (existing.description === data.description && existing.displayOrder === data.displayOrder) {
      skipped += 1;
      continue;
    }
    await prisma.curriculumTrack.update({
      where: { id: existing.id },
      data: { description: data.description, displayOrder: data.displayOrder },
    });
    updated += 1;
  }
  return { updated, skipped };
}

async function enrichLearningPaths(): Promise<{ updated: number; skipped: number }> {
  let updated = 0;
  let skipped = 0;
  const paths = await prisma.learningPath.findMany({ where: { status: ContentStatus.PUBLISHED } });
  for (const path of paths) {
    const description = PATH_ENRICHMENTS[path.slug];
    if (!description) {
      console.warn(`[PATH UNMAPPED] ${path.slug}`);
      skipped += 1;
      continue;
    }
    if (path.description === description) {
      skipped += 1;
      continue;
    }
    await prisma.learningPath.update({
      where: { id: path.id },
      data: { description },
    });
    updated += 1;
  }
  return { updated, skipped };
}

async function enrichChapters(): Promise<{ updated: number; skipped: number }> {
  let updated = 0;
  let skipped = 0;
  const chapters = await prisma.chapter.findMany({ where: { status: ContentStatus.PUBLISHED } });
  for (const chapter of chapters) {
    const description = CHAPTER_ENRICHMENTS[chapter.slug];
    if (!description) {
      console.warn(`[CHAPTER UNMAPPED] ${chapter.slug}`);
      skipped += 1;
      continue;
    }
    if (chapter.description === description) {
      skipped += 1;
      continue;
    }
    await prisma.chapter.update({
      where: { id: chapter.id },
      data: { description },
    });
    updated += 1;
  }
  return { updated, skipped };
}

async function enrichLessons(): Promise<{
  totalPublished: number;
  updated: number;
  skipped: number;
  unmapped: number;
  beforeAvgBlocks: number;
  afterAvgBlocks: number;
  beforeAvgProse: number;
  afterAvgProse: number;
  genericSrcBefore: number;
  genericSrcAfter: number;
}> {
  const lessons = await prisma.lesson.findMany({
    where: { status: ContentStatus.PUBLISHED },
    orderBy: { slug: 'asc' },
  });

  let updated = 0;
  let skipped = 0;
  let unmapped = 0;
  let beforeBlocksSum = 0;
  let afterBlocksSum = 0;
  let beforeProseSum = 0;
  let afterProseSum = 0;
  let genericSrcBefore = 0;
  let genericSrcAfter = 0;

  for (const lesson of lessons) {
    const currentBlocks = Array.isArray(lesson.content) ? (lesson.content as AnyBlock[]) : [];
    beforeBlocksSum += currentBlocks.length;
    beforeProseSum += extractProseChars(currentBlocks);
    if ((lesson.sourceReferenceNote ?? '').includes('Biên soạn chuẩn hóa HISGO')) {
      genericSrcBefore += 1;
    }

    const spec = LESSON_ENRICHMENTS[lesson.slug];
    if (!spec) {
      console.warn(`[LESSON UNMAPPED] ${lesson.slug}`);
      unmapped += 1;
      afterBlocksSum += currentBlocks.length;
      afterProseSum += extractProseChars(currentBlocks);
      if ((lesson.sourceReferenceNote ?? '').includes('Biên soạn chuẩn hóa HISGO')) {
        genericSrcAfter += 1;
      }
      continue;
    }

    const { nextBlocks, changed } = mergeLessonBlocks(lesson.content, lesson.slug, spec);
    const shouldUpdateSrc =
      (lesson.sourceReferenceNote ?? '').trim() !== spec.sourceReferenceNote.trim();
    const nextSrc = shouldUpdateSrc ? spec.sourceReferenceNote : (lesson.sourceReferenceNote ?? '');

    afterBlocksSum += nextBlocks.length;
    afterProseSum += extractProseChars(nextBlocks);
    if (nextSrc.includes('Biên soạn chuẩn hóa HISGO')) {
      genericSrcAfter += 1;
    }

    if (!changed && !shouldUpdateSrc) {
      skipped += 1;
      continue;
    }

    await prisma.lesson.update({
      where: { id: lesson.id },
      data: {
        content: nextBlocks as unknown as Prisma.InputJsonValue,
        sourceReferenceNote: nextSrc,
      },
    });
    updated += 1;
  }

  const count = Math.max(1, lessons.length);
  return {
    totalPublished: lessons.length,
    updated,
    skipped,
    unmapped,
    beforeAvgBlocks: Number((beforeBlocksSum / count).toFixed(2)),
    afterAvgBlocks: Number((afterBlocksSum / count).toFixed(2)),
    beforeAvgProse: Math.round(beforeProseSum / count),
    afterAvgProse: Math.round(afterProseSum / count),
    genericSrcBefore,
    genericSrcAfter,
  };
}

async function main(): Promise<void> {
  console.log('=== HISGO Deep Curriculum Enrichment ===');
  const trackStats = await enrichTracks();
  const pathStats = await enrichLearningPaths();
  const chapterStats = await enrichChapters();
  const lessonStats = await enrichLessons();

  console.log('Tracks:', JSON.stringify(trackStats));
  console.log('LearningPaths:', JSON.stringify(pathStats));
  console.log('Chapters:', JSON.stringify(chapterStats));
  console.log('Lessons:', JSON.stringify(lessonStats));
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
