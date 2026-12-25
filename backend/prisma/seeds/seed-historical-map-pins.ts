/**
 * Seed idempotent 50 ghim Bản đồ Lịch sử (`historical_map_pins`) vào PostgreSQL:
 * - 34 tỉnh/thành Lịch sử Địa phương sau sáp nhập 2025 (NQ 202/2025/QH15)
 * - 8 địa danh kinh điển Việt Nam
 * - 8 địa danh kinh điển Thế giới
 *
 * Schema tinh gọn: chỉ 1 enum `HistoricalMapPinKind`. Tự động liên kết `topicId`,
 * `timelineId`, `articleId` có thật trong DB (KHÔNG đổi trạng thái Topic).
 *
 * Chạy tại backend/:
 *   npx ts-node prisma/seeds/seed-historical-map-pins.ts
 */

import 'dotenv/config';
import { HistoricalMapPinKind, Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

interface MapPinSeed {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly pinKind: HistoricalMapPinKind;
  readonly dateText: string;
  readonly topicSlug?: string;
  readonly timelineSlug?: string;
  readonly articleSlug?: string;
}

const SEEDS: readonly MapPinSeed[] = [
  // === 34 TỈNH/THÀNH ĐỊA PHƯƠNG VIỆT NAM ===
  { slug: 'lich-su-lang-son', title: 'Lạng Sơn', summary: 'Văn hóa Bắc Sơn, ải Chi Lăng, đường biên mậu và truyền thống cách mạng Đông Bắc.', latitude: 21.8537, longitude: 106.7615, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Tiền sử – nay', topicSlug: 'lich-su-lang-son', timelineSlug: 'lich-su-lang-son' },
  { slug: 'lich-su-cao-bang', title: 'Cao Bằng', summary: 'Thành nhà Mạc ở Cao Bằng, di tích Pác Bó và Chiến dịch Biên giới 1950.', latitude: 22.6657, longitude: 106.2579, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XVI – nay', topicSlug: 'lich-su-cao-bang', timelineSlug: 'lich-su-cao-bang' },
  { slug: 'lich-su-thai-nguyen', title: 'Thái Nguyên', summary: 'Không gian Thái Nguyên – Bắc Kạn gắn với ATK Định Hóa, khởi nghĩa 1917 và công nghiệp luyện kim.', latitude: 21.5942, longitude: 105.8482, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Tiền sử – nay', topicSlug: 'lich-su-thai-nguyen', timelineSlug: 'lich-su-thai-nguyen' },
  { slug: 'lich-su-tuyen-quang', title: 'Tuyên Quang', summary: 'Không gian Tuyên Quang – Hà Giang với Quốc dân Đại hội Tân Trào 1945 và biên cương cực Bắc.', latitude: 21.8233, longitude: 105.2142, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XV – nay', topicSlug: 'lich-su-tuyen-quang', timelineSlug: 'lich-su-tuyen-quang' },
  { slug: 'lich-su-phu-tho', title: 'Phú Thọ', summary: 'Cội nguồn văn hóa Sơn Vi, Hòa Bình, Phùng Nguyên và nhà nước Văn Lang thời đại Hùng Vương.', latitude: 21.3227, longitude: 105.4019, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Tiền sử – nay', topicSlug: 'lich-su-phu-tho', timelineSlug: 'lich-su-phu-tho' },
  { slug: 'lich-su-lao-cai', title: 'Lào Cai', summary: 'Không gian Lào Cai – Yên Bái với giao thương biên mậu sông Hồng và khởi nghĩa Yên Bái 1930.', latitude: 22.4809, longitude: 103.9755, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XIX – nay', topicSlug: 'lich-su-lao-cai', timelineSlug: 'lich-su-lao-cai' },
  { slug: 'lich-su-son-la', title: 'Sơn La', summary: 'Không gian văn hóa các dân tộc Tây Bắc và trường học cách mạng Nhà tù Sơn La.', latitude: 21.3256, longitude: 103.9188, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XV – nay', topicSlug: 'lich-su-son-la', timelineSlug: 'lich-su-son-la' },
  { slug: 'lich-su-lai-chau', title: 'Lai Châu', summary: 'Lịch sử cộng đồng các dân tộc vùng cao Tây Bắc và quá trình xác lập đơn vị hành chính Lai Châu.', latitude: 22.3864, longitude: 103.4702, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XVIII – nay', topicSlug: 'lich-su-lai-chau', timelineSlug: 'lich-su-lai-chau' },
  { slug: 'lich-su-dien-bien', title: 'Điện Biên', summary: 'Lòng chảo Mường Thanh gắn với cuộc giải phóng của Hoàng Công Chất (1754) và Chiến dịch Điện Biên Phủ (1954).', latitude: 21.386, longitude: 103.016, pinKind: HistoricalMapPinKind.PROVINCE, dateText: '1754 – nay', topicSlug: 'lich-su-dien-bien', timelineSlug: 'lich-su-dien-bien' },

  { slug: 'lich-su-ha-noi', title: 'Hà Nội', summary: 'Trung tâm chính trị, văn hóa và giáo dục xuyên suốt lịch sử Việt Nam từ Cổ Loa, Đại La đến Thăng Long – Hà Nội.', latitude: 21.0285, longitude: 105.8542, pinKind: HistoricalMapPinKind.PROVINCE, dateText: '1010 – nay', topicSlug: 'lich-su-ha-noi', timelineSlug: 'lich-su-ha-noi' },
  { slug: 'lich-su-hai-phong', title: 'Hải Phòng', summary: 'Cửa ngõ biển Đông Bắc gắn với văn hóa Cái Bèo, Bạch Đằng (938, 1288), Côn Sơn – Kiếp Bạc và cảng Hải Phòng.', latitude: 20.8449, longitude: 106.6881, pinKind: HistoricalMapPinKind.PROVINCE, dateText: '7.000 năm trước – nay', topicSlug: 'lich-su-hai-phong', timelineSlug: 'lich-su-hai-phong' },
  { slug: 'lich-su-quang-ninh', title: 'Quảng Ninh', summary: 'Văn hóa Hạ Long, thương cảng Vân Đồn, non thiêng Yên Tử và truyền thống công nhân vùng Mỏ.', latitude: 21.0064, longitude: 107.2925, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Tiền sử – nay', topicSlug: 'lich-su-quang-ninh', timelineSlug: 'lich-su-quang-ninh' },
  { slug: 'lich-su-bac-ninh', title: 'Bắc Ninh', summary: 'Trung tâm Phật giáo Luy Lâu, tranh Đông Hồ, Quan họ UNESCO, chiến thắng Xương Giang và khởi nghĩa Yên Thế.', latitude: 21.1861, longitude: 106.0763, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ II – nay', topicSlug: 'lich-su-bac-ninh', timelineSlug: 'lich-su-bac-ninh' },
  { slug: 'lich-su-hung-yen', title: 'Hưng Yên', summary: 'Không gian Phố Hiến Đàng Ngoài, khởi nghĩa Bãi Sậy, Chùa Keo và vựa lúa duyên hải Tiền Hải – Thái Bình.', latitude: 20.6464, longitude: 106.0511, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XVI – nay', topicSlug: 'lich-su-hung-yen', timelineSlug: 'lich-su-hung-yen' },
  { slug: 'lich-su-ninh-binh', title: 'Ninh Bình', summary: 'Quần thể Tràng An, kinh đô Hoa Lư (968), phủ Thiên Trường nhà Trần và tháp Phổ Minh.', latitude: 20.2506, longitude: 105.9745, pinKind: HistoricalMapPinKind.PROVINCE, dateText: '968 – nay', topicSlug: 'lich-su-ninh-binh', timelineSlug: 'lich-su-ninh-binh' },

  { slug: 'lich-su-thanh-hoa', title: 'Thanh Hóa', summary: 'Di chỉ Núi Đọ, văn hóa Đông Sơn, khởi nghĩa Bà Triệu, Thành nhà Hồ và 10 năm khởi nghĩa Lam Sơn.', latitude: 19.8067, longitude: 105.7852, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Tiền sử – nay', topicSlug: 'lich-su-thanh-hoa', timelineSlug: 'lich-su-thanh-hoa' },
  { slug: 'lich-su-nghe-an', title: 'Nghệ An', summary: 'Văn hóa Quỳnh Văn, vùng Hoan Châu phên giậu, quê hương Chủ tịch Hồ Chí Minh và cao trào 1930 – 1931.', latitude: 18.6796, longitude: 105.6813, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Tiền sử – nay', topicSlug: 'lich-su-nghe-an', timelineSlug: 'lich-su-nghe-an' },
  { slug: 'lich-su-ha-tinh', title: 'Hà Tĩnh', summary: 'Truyền thống khoa bảng Nghi Xuân, khởi nghĩa Hương Khê và huyết mạch giao thông Đồng Lộc.', latitude: 18.3559, longitude: 105.8877, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XV – nay', topicSlug: 'lich-su-ha-tinh', timelineSlug: 'lich-su-ha-tinh' },
  { slug: 'lich-su-quang-tri', title: 'Quảng Trị', summary: 'Dấu ấn sông Gianh, Lũy Thầy, vĩ tuyến 17 và cuộc chiến đấu 81 ngày đêm Thành cổ Quảng Trị (1972).', latitude: 16.8163, longitude: 107.1003, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XVII – nay', topicSlug: 'lich-su-quang-tri', timelineSlug: 'lich-su-quang-tri' },
  { slug: 'lich-su-hue', title: 'Huế', summary: 'Kinh đô của chúa Nguyễn, triều Tây Sơn và vương triều Nguyễn với Quần thể Di tích Cố đô Huế.', latitude: 16.4637, longitude: 107.5909, pinKind: HistoricalMapPinKind.PROVINCE, dateText: '1306 – nay', topicSlug: 'lich-su-hue', timelineSlug: 'lich-su-hue' },

  { slug: 'lich-su-da-nang', title: 'Đà Nẵng', summary: 'Không gian Champa Mỹ Sơn, thương cảng quốc tế Hội An và mặt trận kháng Pháp đầu tiên năm 1858.', latitude: 16.0544, longitude: 108.2022, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ IV – nay', topicSlug: 'lich-su-da-nang', timelineSlug: 'lich-su-da-nang' },
  { slug: 'lich-su-quang-ngai', title: 'Quảng Ngãi', summary: 'Văn hóa Sa Huỳnh, lễ Khao lề thế lính Hoàng Sa tại Lý Sơn, khởi nghĩa Ba Tơ và vùng Bắc Tây Nguyên.', latitude: 15.1214, longitude: 108.8044, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Tiền sử – nay', topicSlug: 'lich-su-quang-ngai', timelineSlug: 'lich-su-quang-ngai' },
  { slug: 'lich-su-gia-lai', title: 'Gia Lai', summary: 'Cố đô Vijaya – Đồ Bàn, vùng Tây Sơn Thượng đạo – Hạ đạo và khởi nghĩa nông dân Tây Sơn.', latitude: 13.9833, longitude: 108.0, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XI – nay', topicSlug: 'lich-su-gia-lai', timelineSlug: 'lich-su-gia-lai' },
  { slug: 'lich-su-dak-lak', title: 'Đắk Lắk', summary: 'Khai khẩn Phú Yên, bang giao Thủy Xá – Hỏa Xá và trận mở màn Buôn Ma Thuột mùa Xuân 1975.', latitude: 12.6667, longitude: 108.05, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XVII – nay', topicSlug: 'lich-su-dak-lak', timelineSlug: 'lich-su-dak-lak' },
  { slug: 'lich-su-khanh-hoa', title: 'Khánh Hòa', summary: 'Tháp Chăm Po Klong Garai, thành Diên Khánh, vịnh Cam Ranh và quần đảo Trường Sa thiêng liêng.', latitude: 12.2388, longitude: 109.1967, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ VIII – nay', topicSlug: 'lich-su-khanh-hoa', timelineSlug: 'lich-su-khanh-hoa' },
  { slug: 'lich-su-lam-dong', title: 'Lâm Đồng', summary: 'Di chỉ Cát Tiên, trường Dục Thanh (Phan Thiết), đô thị Đà Lạt và cao nguyên Đắk Nông.', latitude: 11.9404, longitude: 108.4583, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ VII – nay', topicSlug: 'lich-su-lam-dong', timelineSlug: 'lich-su-lam-dong' },

  { slug: 'lich-su-tp-ho-chi-minh', title: 'TP. Hồ Chí Minh', summary: 'Phủ Gia Định (1698), Bến Nhà Rồng (1911), Địa đạo Củ Chi và Chiến dịch Hồ Chí Minh (1975).', latitude: 10.7769, longitude: 106.7009, pinKind: HistoricalMapPinKind.PROVINCE, dateText: '1698 – nay', topicSlug: 'lich-su-tp-ho-chi-minh', timelineSlug: 'lich-su-tp-ho-chi-minh' },
  { slug: 'lich-su-dong-nai', title: 'Đồng Nai', summary: 'Văn hóa Đồng Nai, thương cảng Cù lao Phố, Phú Riềng Đỏ (1930) và trận Xuân Lộc (1975).', latitude: 10.9574, longitude: 106.8427, pinKind: HistoricalMapPinKind.PROVINCE, dateText: '1698 – nay', topicSlug: 'lich-su-dong-nai', timelineSlug: 'lich-su-dong-nai' },
  { slug: 'lich-su-tay-ninh', title: 'Tây Ninh', summary: 'Không gian Tây Ninh – Long An với chiến thắng Tua Hai (1960) và Trung ương Cục miền Nam.', latitude: 11.3352, longitude: 106.1099, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XIX – nay', topicSlug: 'lich-su-tay-ninh', timelineSlug: 'lich-su-tay-ninh' },

  { slug: 'lich-su-can-tho', title: 'Cần Thơ', summary: 'Thủ phủ miền Tây sông Hậu giao thoa văn hóa Kinh – Khmer – Hoa và lịch sử khẩn hoang Nam Bộ.', latitude: 10.0452, longitude: 105.7469, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XVIII – nay', topicSlug: 'lich-su-can-tho', timelineSlug: 'lich-su-can-tho' },
  { slug: 'lich-su-dong-thap', title: 'Đồng Tháp', summary: 'Văn hóa Óc Eo – Gò Tháp, chiến thắng Rạch Gầm – Xoài Mút (1785) và Ấp Bắc (1963).', latitude: 10.4596, longitude: 105.6329, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ I – nay', topicSlug: 'lich-su-dong-thap', timelineSlug: 'lich-su-dong-thap' },
  { slug: 'lich-su-vinh-long', title: 'Vĩnh Long', summary: 'Đất học phương Nam, quê hương Trương Vĩnh Ký, phong trào Đồng Khởi Bến Tre (1960).', latitude: 10.2537, longitude: 105.9722, pinKind: HistoricalMapPinKind.PROVINCE, dateText: '1732 – nay', topicSlug: 'lich-su-vinh-long', timelineSlug: 'lich-su-vinh-long' },
  { slug: 'lich-su-an-giang', title: 'An Giang', summary: 'Kinh đô Óc Eo – Phù Nam, kênh Vĩnh Tế – Thoại Ngọc Hầu và vùng biên thùy Hà Tiên – Phú Quốc.', latitude: 10.3864, longitude: 105.4352, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ I – nay', topicSlug: 'lich-su-an-giang', timelineSlug: 'lich-su-an-giang' },
  { slug: 'lich-su-ca-mau', title: 'Cà Mau', summary: 'Cực Nam Tổ quốc, công cuộc khai phá sông nước và khởi nghĩa Hòn Khoai (1940).', latitude: 9.1768, longitude: 105.1524, pinKind: HistoricalMapPinKind.PROVINCE, dateText: 'Thế kỷ XVII – nay', topicSlug: 'lich-su-ca-mau', timelineSlug: 'lich-su-ca-mau' },

  // === 8 ĐIỂM LỊCH SỬ KINH ĐIỂN VIỆT NAM ===
  { slug: 'diem-co-loa', title: 'Thành Cổ Loa', summary: 'Tòa thành cổ lớn nhất Đông Nam Á thời cổ đại với cấu trúc ba vòng xoáy ốc kiên cố.', latitude: 21.1128, longitude: 105.8736, pinKind: HistoricalMapPinKind.CAPITAL, dateText: 'Thế kỷ III TCN', articleSlug: 'thanh-co-loa' },
  { slug: 'diem-bach-dang-1288', title: 'Chiến trường Bạch Đằng', summary: 'Trận địa cọc ngầm lợi dụng thủy triều đánh tan thủy quân xâm lược Nam Hán, Tống và Nguyên Mông.', latitude: 20.937, longitude: 106.764, pinKind: HistoricalMapPinKind.BATTLE, dateText: '938 – 1288', articleSlug: 'tran-quyet-chien-bach-dang-giang-1288' },
  { slug: 'diem-hoa-lu', title: 'Cố đô Hoa Lư', summary: 'Nơi Đinh Bộ Lĩnh xưng đế năm 968 và triều Tiền Lê củng cố nền độc lập tự chủ thế kỷ X.', latitude: 20.2817, longitude: 105.9082, pinKind: HistoricalMapPinKind.CAPITAL, dateText: '968 – 1010', timelineSlug: 'thoi-ky-tu-chu' },
  { slug: 'diem-lam-son', title: 'Căn cứ Lam Sơn', summary: 'Nơi Lê Lợi dựng cờ khởi nghĩa năm 1418 mở ra thời kỳ cực thịnh triều Lê sơ.', latitude: 19.9089, longitude: 105.3831, pinKind: HistoricalMapPinKind.BATTLE, dateText: '1418 – 1427', timelineSlug: 'khang-chien-chong-minh-lam-son' },
  { slug: 'diem-con-son-kiep-bac', title: 'Côn Sơn – Kiếp Bạc', summary: 'Đại bản doanh chống Nguyên Mông của Trần Hưng Đạo và nơi gắn bó với Nguyễn Trãi, Thiền phái Trúc Lâm.', latitude: 21.1471, longitude: 106.3821, pinKind: HistoricalMapPinKind.HERITAGE, dateText: 'Thế kỷ XIII – 2025', articleSlug: 'khu-di-tich-con-son-kiep-bac-va-di-san-the-gioi-yen-tu-vinh-nghiem-con-son-2025' },
  { slug: 'diem-hoang-thanh-thang-long', title: 'Hoàng thành Thăng Long', summary: 'Địa tầng khảo cổ 1.300 năm liên tục từ Đại La đến kinh thành Thăng Long – Hà Nội.', latitude: 21.0352, longitude: 105.8402, pinKind: HistoricalMapPinKind.HERITAGE, dateText: 'Thế kỷ VII – 2010', articleSlug: 'hoang-thanh-thang-long-di-san-van-hoa-the-gioi-unesco-va-dia-tang-1300-nam' },
  { slug: 'diem-dia-dao-cu-chi', title: 'Địa đạo Củ Chi', summary: 'Mạng lưới địa đạo dài hàng trăm km của quân dân Sài Gòn – Gia Định trong hai cuộc kháng chiến.', latitude: 11.1422, longitude: 106.4631, pinKind: HistoricalMapPinKind.BATTLE, dateText: '1948 – 1975', articleSlug: 'di-tich-quoc-gia-dac-biet-dia-dao-cu-chi-vung-dat-thep-thanh-dong' },
  { slug: 'diem-trieu-nguyen', title: 'Kinh thành Huế', summary: 'Trung tâm quyền lực 143 năm của triều Nguyễn bên bờ bắc sông Hương.', latitude: 16.4698, longitude: 107.5784, pinKind: HistoricalMapPinKind.CAPITAL, dateText: '1804 – 1945', timelineSlug: 'trieu-nguyen' },

  // === 8 ĐIỂM LỊCH SỬ KINH ĐIỂN THẾ GIỚI ===
  { slug: 'the-gioi-ai-cap-giza', title: 'Ai Cập cổ đại (Giza)', summary: 'Nền văn minh cổ đại bậc nhất nhân loại với chữ tượng hình, lịch pháp và kiến trúc kim tự tháp.', latitude: 29.9792, longitude: 31.1342, pinKind: HistoricalMapPinKind.HERITAGE, dateText: '3100 – 30 TCN' },
  { slug: 'the-gioi-luong-ha-babylon', title: 'Lưỡng Hà (Babylon)', summary: 'Cái nôi văn minh giữa hai dòng Tigris – Euphrates với nhà nước thành bang Sumer, Babylon.', latitude: 32.5364, longitude: 44.4208, pinKind: HistoricalMapPinKind.CAPITAL, dateText: '3500 – 539 TCN' },
  { slug: 'the-gioi-hy-lap-athens', title: 'Hy Lạp cổ đại (Athens)', summary: 'Trung tâm của triết học, kịch nghệ, sử học và nền dân chủ cổ đại vùng Địa Trung Hải.', latitude: 37.9838, longitude: 23.7275, pinKind: HistoricalMapPinKind.HERITAGE, dateText: 'Thế kỷ VIII – I TCN' },
  { slug: 'the-gioi-la-ma-rome', title: 'La Mã cổ đại (Rome)', summary: 'Đế chế trải rộng quanh Địa Trung Hải, đặt nền móng luật pháp, kiến trúc và ngôn ngữ phương Tây.', latitude: 41.9028, longitude: 12.4964, pinKind: HistoricalMapPinKind.CAPITAL, dateText: '753 TCN – 476 SCN' },
  { slug: 'the-gioi-truong-an', title: 'Trường An (Tây An)', summary: 'Kinh đô của nhà Hán và nhà Đường, điểm khởi phát tuyến thương mại xuyên lục địa Con đường Tơ lụa.', latitude: 34.3416, longitude: 108.9398, pinKind: HistoricalMapPinKind.CAPITAL, dateText: 'Thế kỷ II TCN – X' },
  { slug: 'the-gioi-angkor', title: 'Đế chế Angkor', summary: 'Trung tâm đô thị thủy lợi và đền tháp vĩ đại của Đông Nam Á thời trung đại.', latitude: 13.4125, longitude: 103.867, pinKind: HistoricalMapPinKind.HERITAGE, dateText: '802 – 1431' },
  { slug: 'the-gioi-constantinople', title: 'Constantinople', summary: 'Đầu mối giao thoa Đông – Tây bên eo biển Bosphorus suốt hơn một thiên niên kỷ trung đại.', latitude: 41.0082, longitude: 28.9784, pinKind: HistoricalMapPinKind.CAPITAL, dateText: '330 – 1453' },
  { slug: 'the-gioi-an-do-delhi', title: 'Ấn Độ (Delhi)', summary: 'Điểm hội tụ các triều đại Bắc Ấn, văn hóa Phật giáo – Hindu và Hồi giáo thời trung đại.', latitude: 28.6139, longitude: 77.209, pinKind: HistoricalMapPinKind.LANDMARK, dateText: 'Thế kỷ XII – XVI' },
];

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });

  const [topics, timelines, articles, existingPins] = await Promise.all([
    prisma.topic.findMany({ select: { id: true, slug: true } }),
    prisma.timeline.findMany({ select: { id: true, slug: true } }),
    prisma.article.findMany({ select: { id: true, slug: true } }),
    prisma.historicalMapPin.findMany({ select: { slug: true, metadata: true } }),
  ]);

  const topicMap = new Map(topics.map((t) => [t.slug, t.id]));
  const timelineMap = new Map(timelines.map((t) => [t.slug, t.id]));
  const articleMap = new Map(articles.map((a) => [a.slug, a.id]));
  const existingMetadataMap = new Map(existingPins.map((p) => [p.slug, p.metadata]));

  let linkedTopics = 0;
  let linkedTimelines = 0;
  let linkedArticles = 0;

  for (let i = 0; i < SEEDS.length; i += 1) {
    const s = SEEDS[i];
    const topicId = s.topicSlug ? (topicMap.get(s.topicSlug) ?? null) : null;
    const timelineId = s.timelineSlug ? (timelineMap.get(s.timelineSlug) ?? null) : null;
    const articleId = s.articleSlug ? (articleMap.get(s.articleSlug) ?? null) : null;
    if (topicId) linkedTopics += 1;
    if (timelineId) linkedTimelines += 1;
    if (articleId) linkedArticles += 1;

    const existingMeta = existingMetadataMap.get(s.slug);
    const baseMeta =
      existingMeta && typeof existingMeta === 'object' && !Array.isArray(existingMeta)
        ? (existingMeta as Record<string, unknown>)
        : {};
    const metadataPayload = {
      ...baseMeta,
      timeLabel: s.dateText,
    } as Prisma.InputJsonValue;

    await prisma.historicalMapPin.upsert({
      where: { slug: s.slug },
      update: {
        title: s.title,
        summary: s.summary,
        latitude: s.latitude,
        longitude: s.longitude,
        pinKind: s.pinKind,
        topicId,
        timelineId,
        articleId,
        isPublished: true,
        displayOrder: i + 1,
        metadata: metadataPayload,
      },
      create: {
        slug: s.slug,
        title: s.title,
        summary: s.summary,
        latitude: s.latitude,
        longitude: s.longitude,
        pinKind: s.pinKind,
        topicId,
        timelineId,
        articleId,
        isPublished: true,
        displayOrder: i + 1,
        metadata: metadataPayload,
      },
    });
  }

  const total = await prisma.historicalMapPin.count();
  console.log(
    `✅ Seeded ${SEEDS.length} historical_map_pins (total in DB: ${total}) | linked topics=${linkedTopics}, timelines=${linkedTimelines}, articles=${linkedArticles}`,
  );
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
