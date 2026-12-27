/**
 * Seed showcase idempotent cho /blog (LONG_FORM), /cong-dong (QUICK_POST),
 * hồ sơ & avatar 20 thành viên, và toàn bộ tương tác (comment lồng 2 cấp, like, bookmark, follow).
 *
 * Chạy lệnh:
 *   cd backend && npx ts-node prisma/seeds/seed-community-blog-showcase.ts
 */
import 'dotenv/config';
import { createHash } from 'crypto';
import * as bcrypt from 'bcryptjs';
import {
  ContentStatus,
  PostCommentStatus,
  PostType,
  Prisma,
  PrismaClient,
  ReportTargetType,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

// Ảnh bìa lịch sử đã xác thực trực tiếp từ bảng Article (Wikimedia Commons) trong PostgreSQL.
const VERIFIED_COVERS = {
  bachDangRiver:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/Cua_song_Bach_Dang.JPG/1280px-Cua_song_Bach_Dang.JPG',
  genevaPhamVanDong:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Comrade_Pham_Van_Dong.jpg/1280px-Comrade_Pham_Van_Dong.jpg',
  daiNamThucLuc:
    'https://upload.wikimedia.org/wikipedia/commons/a/a5/%E5%A4%A7%E5%8D%97%E5%AF%94%E9%8C%84%E5%89%8D%E7%B7%A8.jpg',
  thapRuaHanoi:
    'https://upload.wikimedia.org/wikipedia/commons/a/ae/Th%C3%A1p_R%C3%B9a_4.jpg',
  leThanhTong:
    'https://upload.wikimedia.org/wikipedia/commons/7/77/L%C3%AA_Th%C3%A1nh_T%C3%B4ng.jpg',
  biaTienSi1442:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/BiaTienSi1442.jpg/1280px-BiaTienSi1442.jpg',
  hoiAnNight:
    'https://upload.wikimedia.org/wikipedia/commons/b/b5/Dem_ram_Hoi_An_2006.jpg',
  quangTrungStatue:
    'https://upload.wikimedia.org/wikipedia/commons/5/59/Quang_Trung_statue_02.jpg',
  chuaDongYenTu:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Ch%C3%B9a_%C4%90%E1%BB%93ng%2C_Y%C3%AAn_T%E1%BB%AD.jpg/1280px-Ch%C3%B9a_%C4%90%E1%BB%93ng%2C_Y%C3%AAn_T%E1%BB%AD.jpg',
  dongSonDrum:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Nam_Ngai_III_bronze_drum%2C_Type_I-IV_Heger%2C_Dong_Van_district%2C_Ha_Giang_province%2C_bronze_-_National_Museum_of_Vietnamese_History_-_Hanoi%2C_Vietnam_-_DSC05552.JPG/1280px-Nam_Ngai_III_bronze_drum%2C_Type_I-IV_Heger%2C_Dong_Van_district%2C_Ha_Giang_province%2C_bronze_-_National_Museum_of_Vietnamese_History_-_Hanoi%2C_Vietnam_-_DSC05552.JPG',
  hoChiMinhVoNguyenGiap1945:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Ho_Chi_Minh_and_Vo_Nguyen_Giap_%281945%29.jpg/1280px-Ho_Chi_Minh_and_Vo_Nguyen_Giap_%281945%29.jpg',
  ngoMonHue:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Hu%E1%BA%BF_%282024%29_-_Meridian_Gate_-_Ng%E1%BB%8D_M%C3%B4n_%28Ho%C3%A0ng_th%C3%A0nh_Hu%E1%BA%BF%29_-_img_02.jpg/1280px-Hu%E1%BA%BF_%282024%29_-_Meridian_Gate_-_Ng%E1%BB%8D_M%C3%B4n_%28Ho%C3%A0ng_th%C3%A0nh_Hu%E1%BA%BF%29_-_img_02.jpg',
  hoDynastyCitadel:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Ho_dynasty%27s_citadel%2C_Vietnam.jpg/1280px-Ho_dynasty%27s_citadel%2C_Vietnam.jpg',
  dienBienPhuVictory:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Victory_in_Battle_of_Dien_Bien_Phu.jpg/1280px-Victory_in_Battle_of_Dien_Bien_Phu.jpg',
  coLoaGate:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/62/An_Duong_Vuong_Temple_Gate_Co_Loa.jpg/1280px-An_Duong_Vuong_Temple_Gate_Co_Loa.jpg',
} as const;

const LEGACY_EXACT_SLUGS = ['lich-su-hai-dui', 'john-f-kennedy-mxyqgqve'] as const;
const LEGACY_SLUG_PREFIX = 'kiem-chung-';

const DEFAULT_LEARNER_PASSWORD = 'Hisgo@Learner2026';

interface ExistingProfileSeed {
  username: string;
  firstName: string;
  lastName: string;
  bio: string;
  avatarUrl: string;
}

interface NewLearnerSeed extends ExistingProfileSeed {
  email: string;
}

const EXISTING_PROFILE_SEEDS: ExistingProfileSeed[] = [
  {
    username: 'admin',
    firstName: 'Nguyễn',
    lastName: 'Hoàng Minh',
    bio: 'Quản trị viên nền tảng HISGO, điều phối học liệu và cộng đồng yêu Lịch sử Việt Nam.',
    avatarUrl: '/avatars/avt-01.svg',
  },
  {
    username: 'vothnha26',
    firstName: 'Võ',
    lastName: 'Thành Nhã',
    bio: 'Yêu thích nghiên cứu quy hoạch kinh đô cổ, ngoại giao hiện đại và di sản kiến trúc miền Trung – Nam.',
    avatarUrl: '/avatars/avt-02.svg',
  },
  {
    username: 'editor',
    firstName: 'Biên Tập',
    lastName: 'Viên',
    bio: 'Biên tập viên nội dung kiến thức, chuyên đề ôn thi tư liệu và sử liệu chính thống tại HISGO.',
    avatarUrl: '/avatars/avt-03.svg',
  },
  {
    username: 'reviewer',
    firstName: 'Kiểm Duyệt',
    lastName: 'Viên',
    bio: 'Chuyên gia thẩm định niên đại, nhân vật và đối chiếu nguồn chính sử cho hệ thống HISGO.',
    avatarUrl: '/avatars/avt-04.svg',
  },
  {
    username: 'superadmin',
    firstName: 'Quản Trị',
    lastName: 'Tối Cao',
    bio: 'Quản trị viên toàn quyền kiến trúc học liệu, lộ trình và dữ liệu nền tảng HISGO.',
    avatarUrl: '/avatars/avt-05.svg',
  },
  {
    username: 'hocviendemo2026',
    firstName: 'Phạm',
    lastName: 'Gia Bảo',
    bio: 'Học viên lớp 12 ôn thi THPT Quốc gia bằng Flashcard SM-2 và bản đồ chiến dịch trực quan.',
    avatarUrl: '/avatars/avt-06.svg',
  },
  {
    username: 'editor2',
    firstName: 'Nguyễn',
    lastName: 'Thảo Linh',
    bio: 'Biên tập viên chuyên mục lịch sử cổ – trung đại Đại Việt, thể chế Lý – Trần – Lê sơ.',
    avatarUrl: '/avatars/avt-07.svg',
  },
  {
    username: 'reviewer2',
    firstName: 'Đặng',
    lastName: 'Quang Khải',
    bio: 'Thạc sĩ Sử học phụ trách kiểm duyệt chuyên sâu các bài phân tích thời kỳ Tây Sơn và cận – hiện đại.',
    avatarUrl: '/avatars/avt-08.svg',
  },
  {
    username: 'learner1',
    firstName: 'Trần',
    lastName: 'Bảo Trâm',
    bio: 'Học sinh chuyên Sử Hà Nội, đam mê mổ xẻ câu hỏi Đúng/Sai tư liệu và lịch sử ngoại giao.',
    avatarUrl: '/avatars/avt-09.svg',
  },
  {
    username: 'learner2',
    firstName: 'Lê',
    lastName: 'Đình Phúc',
    bio: 'Sinh viên năm hai tại Đà Nẵng, quan tâm phong trào cải cách đầu thế kỷ XX và lịch sử quân sự.',
    avatarUrl: '/avatars/avt-10.svg',
  },
  {
    username: 'superadmin2',
    firstName: 'Hoàng',
    lastName: 'Anh Tuấn',
    bio: 'Kỹ sư dữ liệu lịch sử và cố vấn bản đồ địa giới hành chính qua các thời kỳ trên HISGO.',
    avatarUrl: '/avatars/avt-11.svg',
  },
  {
    username: 'editor3',
    firstName: 'Trần',
    lastName: 'Đức Huy',
    bio: 'Biên tập viên chuyên đề khảo cổ văn hóa Đông Sơn, thương cảng cổ và giao thương biển Đông.',
    avatarUrl: '/avatars/avt-12.svg',
  },
  {
    username: 'editor4',
    firstName: 'Lê',
    lastName: 'Ngọc Mai',
    bio: 'Biên tập viên mảng giáo dục khoa bảng, văn miếu bia ký và di sản tư liệu thế giới.',
    avatarUrl: '/avatars/avt-13.svg',
  },
];

const NEW_LEARNER_SEEDS: NewLearnerSeed[] = [
  {
    username: 'minhanh_su12',
    email: 'minhanh_su12@hisgo.edu.vn',
    firstName: 'Nguyễn',
    lastName: 'Minh Anh',
    bio: 'Học sinh lớp 12 tại TP.HCM, đang ôn đội tuyển HSG Sử và sưu tầm ghi chép nhanh thời Nguyễn.',
    avatarUrl: '/avatars/avt-14.svg',
  },
  {
    username: 'hoangnam_hcm',
    email: 'hoangnam_hcm@hisgo.edu.vn',
    firstName: 'Phạm',
    lastName: 'Hoàng Nam',
    bio: 'Sinh viên Đại học KHXH&NV, thích tranh luận học thuật về chiến lược quân sự 1945–1975.',
    avatarUrl: '/avatars/avt-15.svg',
  },
  {
    username: 'thaovy_hn',
    email: 'thaovy_hn@hisgo.edu.vn',
    firstName: 'Vũ',
    lastName: 'Thảo Vy',
    bio: 'Mình học Sử qua sơ đồ tư duy và timeline 3 tầng. Chia sẻ mẹo ghi nhớ ngắn gọn dễ áp dụng.',
    avatarUrl: '/avatars/avt-16.svg',
  },
  {
    username: 'quocbao_hue',
    email: 'quocbao_hue@hisgo.edu.vn',
    firstName: 'Huỳnh',
    lastName: 'Quốc Bảo',
    bio: 'Người con xứ Huế mê tìm hiểu Châu bản triều Nguyễn, kiến trúc Ngọ Môn và các trận thủy chiến.',
    avatarUrl: '/avatars/avt-17.svg',
  },
  {
    username: 'lanphuong_dn',
    email: 'lanphuong_dn@hisgo.edu.vn',
    firstName: 'Đỗ',
    lastName: 'Lan Phương',
    bio: 'Đang hệ thống hóa Lịch sử Thế giới hiện đại và quan hệ quốc tế thời kỳ Chiến tranh Lạnh.',
    avatarUrl: '/avatars/avt-18.svg',
  },
  {
    username: 'tuankiet_ct',
    email: 'tuankiet_ct@hisgo.edu.vn',
    firstName: 'Bùi',
    lastName: 'Tuấn Kiệt',
    bio: 'Sinh viên Luật quan tâm lịch sử thể chế, cải cách hành chính và cổ luật Đại Việt.',
    avatarUrl: '/avatars/avt-19.svg',
  },
  {
    username: 'hanhnhi_sg',
    email: 'hanhnhi_sg@hisgo.edu.vn',
    firstName: 'Ngô',
    lastName: 'Hạnh Nhi',
    bio: 'Mê ảnh tư liệu, bảo tàng lịch sử và những câu chuyện khảo cổ thời Văn Lang – Âu Lạc.',
    avatarUrl: '/avatars/avt-20.svg',
  },
];

interface BlogRef {
  title: string;
  source: string;
  url: string;
}

interface CommunityRef {
  title: string;
  source?: string;
  href?: string;
}

interface LongFormSeed {
  slug: string;
  authorUsername: string;
  title: string;
  excerpt: string;
  coverImageUrl: string;
  isFeatured: boolean;
  viewCount: number;
  publishedAt: string;
  tags: string[];
  references: BlogRef[];
  blocks: Array<Record<string, unknown>>;
}

interface QuickPostSeed {
  slug: string;
  authorUsername: string;
  title: string;
  excerpt: string;
  coverImageUrl?: string | null;
  viewCount: number;
  publishedAt: string;
  tags: string[];
  period?: string | null;
  locations?: string | null;
  paragraphs: string[];
  images?: Array<{ url: string; caption?: string }>;
  references?: CommunityRef[];
  sharedBlogSlug?: string;
}

const pBlock = (id: string, heading: string | undefined, text: string) => ({
  id,
  type: 'paragraph',
  ...(heading ? { heading } : {}),
  text,
});

const qBlock = (id: string, quoteText: string, quoteAuthor: string) => ({
  id,
  type: 'quote',
  quoteText,
  quoteAuthor,
});

const calloutBlock = (
  id: string,
  calloutTone: 'note' | 'highlight' | 'insight',
  heading: string,
  text: string,
) => ({
  id,
  type: 'callout',
  calloutTone,
  heading,
  text,
});

const keyPointsBlock = (
  id: string,
  heading: string,
  items: Array<{ id: string; label: string; text: string }>,
) => ({
  id,
  type: 'key_points',
  heading,
  items,
});

const metaBlogBlock = (tags: string[], references: BlogRef[]) => ({
  id: 'blog-metadata',
  type: 'meta',
  kind: 'metadata',
  tags,
  references,
});

function deterministicUuid(seed: string): string {
  const hex = createHash('sha256').update(seed).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    '4' + hex.slice(13, 16),
    'a' + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join('-');
}

const LONG_FORM_POSTS: LongFormSeed[] = [
  // --- 5 bài LONG_FORM chất lượng giữ lại & chuẩn hóa block/metadata/ảnh bìa ---
  {
    slug: 'so-sanh-ba-lan-chien-thang-tren-song-bach-dang',
    authorUsername: 'reviewer',
    title: 'Ba lần sóng dậy sông Bạch Đằng: 938, 981 và 1288 giống và khác nhau thế nào?',
    excerpt:
      'Cùng một dòng sông cửa biển và quy luật thủy triều, nhưng Ngô Quyền, Lê Hoàn và Trần Quốc Tuấn đã nâng tầm thế trận qua ba thế kỷ.',
    coverImageUrl: VERIFIED_COVERS.bachDangRiver,
    isFeatured: true,
    viewCount: 642,
    publishedAt: '2026-12-22T09:00:00.000Z',
    tags: ['Bạch Đằng', 'Ngô Quyền', 'Lê Hoàn', 'Trần Quốc Tuấn'],
    references: [
      {
        title: 'Đại Việt sử ký toàn thư — Kỷ họ Ngô, Kỷ nhà Lê & Kỷ nhà Trần',
        source: 'NXB Khoa học Xã hội',
        url: 'https://vi.wikipedia.org/wiki/Tr%E1%BA%ADn_B%E1%BA%A1ch_%C4%90%E1%BA%B1ng',
      },
      {
        title: 'Bãi cọc Yên Giang và phát hiện Cao Quỳ',
        source: 'Viện Khảo cổ học Việt Nam',
        url: 'https://vi.wikipedia.org/wiki/B%C3%A3i_c%E1%BB%8Dc_Y%C3%AAn_Giang',
      },
    ],
    blocks: [
      pBlock(
        'bd-p1',
        '1. Điểm hội tụ của thiên thời – địa lợi – nhân hòa',
        'Cửa sông Bạch Đằng có biên độ thủy triều dao động mạnh, lòng sông rộng nhưng nhiều nhánh lạch đổ ra vịnh Bắc Bộ. Trong cả ba cuộc kháng chiến năm 938, 981 và 1288, quân dân ta đều tận dụng nhịp con nước lên xuống để biến bãi cọc gỗ bịt sắt thành cạm bẫy bất ngờ đối với đoàn chiến thuyền đáy sâu, chở nặng của đối phương.',
      ),
      pBlock(
        'bd-p2',
        '2. Khác biệt về thế trận: chặn tiến công và khóa đường rút',
        'Năm 938, Ngô Quyền chủ động đóng cọc chặn quân Nam Hán ngay ở cửa ngõ tiến vào nội địa, kết thúc hơn một nghìn năm Bắc thuộc. Đến năm 981, Lê Hoàn phối hợp đánh bộ tại Chi Lăng – Lục Đầu với đánh thủy trên Bạch Đằng để bẻ gãy hai gọng kìm nhà Tống. Tới năm 1288, Trần Quốc Tuấn nâng nghệ thuật chiến tranh lên đỉnh cao khi tiêu diệt đoàn thuyền lương Trương Văn Hổ tại Vân Đồn trước, dồn Ô Mã Nhi vào thế tuyệt vọng buộc phải tháo chạy ra biển đúng ngày nước rút.',
      ),
      keyPointsBlock('bd-kp1', 'So sánh nhanh 3 trận thủy chiến', [
        {
          id: 'bd-k1',
          label: '938 (Ngô Quyền)',
          text: 'Đối đầu quân Nam Hán; đánh chặn từ ngoài cửa biển, mở ra kỷ nguyên độc lập tự chủ.',
        },
        {
          id: 'bd-k2',
          label: '981 (Lê Hoàn)',
          text: 'Đối đầu quân Tống; tác chiến thủy – bộ phối hợp nhằm bảo vệ chính quyền Đại Cồ Việt non trẻ.',
        },
        {
          id: 'bd-k3',
          label: '1288 (Trần Quốc Tuấn)',
          text: 'Đối đầu quân Nguyên – Mông; khóa chặt đường rút sau khi cắt đứt hậu cần ở Vân Đồn.',
        },
      ]),
      qBlock(
        'bd-q1',
        'Giặc tan muôn thuở thanh bình / Bởi đâu đất hiểm cốt mình đức cao.',
        'Trương Hán Siêu — Bạch Đằng giang phú',
      ),
      pBlock(
        'bd-p3',
        '3. Giá trị khảo cổ và bài học lịch sử',
        'Các phát hiện bãi cọc tại Yên Giang, Đồng Má Ngựa (Quảng Ninh) và Cao Quỳ (Hải Phòng) cho thấy quy mô huy động nhân lực, kỹ thuật đo con nước và trình độ tổ chức hậu cần đáng kinh ngạc của người Việt thời trung đại. Điều làm nên chiến thắng không chỉ là địa hình hiểm yếu mà là sự đồng lòng của quân dân vùng cửa biển.',
      ),
    ],
  },
  {
    slug: 'meo-lam-cau-hoi-dung-sai-tu-lieu-lich-su-12',
    authorUsername: 'editor',
    title: 'Chiến thuật đạt điểm tối đa Phần II: Câu hỏi Đúng/Sai Tư liệu Lịch sử 12',
    excerpt:
      'Hướng dẫn cách đọc nhanh đoạn trích sử liệu, khoanh vùng từ khóa bẫy thời gian và đối chiếu bối cảnh lịch sử trong đề thi THPT & HSG.',
    coverImageUrl: VERIFIED_COVERS.daiNamThucLuc,
    isFeatured: true,
    viewCount: 578,
    publishedAt: '2026-12-21T07:30:00.000Z',
    tags: ['Ôn thi Sử 12', 'Đúng/Sai tư liệu', 'HSG Lịch sử'],
    references: [
      {
        title: 'Chương trình GDPT 2018 môn Lịch sử',
        source: 'Bộ Giáo dục và Đào tạo',
        url: 'https://moet.gov.vn/',
      },
      {
        title: 'Phương pháp đọc và phê phán sử liệu gốc',
        source: 'Đại học KHXH&NV — ĐHQG Hà Nội',
        url: 'https://ussh.vnu.edu.vn/',
      },
    ],
    blocks: [
      pBlock(
        'ds-p1',
        '1. Vì sao câu hỏi Đúng/Sai tư liệu dễ mất điểm?',
        'Trong cấu trúc đề thi mới từ năm 2025, mỗi câu Đúng/Sai gồm một đoạn trích sử liệu ngắn đi kèm 4 nhận định a, b, c, d phân hóa từ nhận biết tới vận dụng cao. Học sinh thường mất điểm không phải vì thiếu kiến thức nền mà vì đọc lướt, tự suy diễn vượt quá phạm vi tư liệu hoặc bị đánh lừa bởi một tính từ khẳng định tuyệt đối.',
      ),
      pBlock(
        'ds-p2',
        '2. Quy tắc 3 bước: Đọc ngược — Bắt từ khóa — Kiểm chứng mốc',
        'Trước hết, hãy đọc 4 nhận định để xác định mục tiêu tìm kiếm rồi mới quay lại quét đoạn trích. Tiếp theo, gạch chân mọi từ khóa mang tính tuyệt đối như "duy nhất", "hoàn toàn", "mọi", "chỉ", "đầu tiên" vì chúng thường là điểm cài bẫy. Cuối cùng, đối chiếu kỹ chủ thể, phạm vi không gian và mốc năm (ví dụ 1917 khác 1922, 1945 khác 1954).',
      ),
      calloutBlock(
        'ds-c1',
        'highlight',
        'Lưu ý ăn điểm ở ý c và ý d',
        'Không phải lúc nào nhận định đúng cũng chép nguyên văn từ đoạn trích. Ở mức thông hiểu và vận dụng, đề sẽ diễn đạt lại bằng khái niệm sử học tương đương — hãy kiểm tra xem ý nghĩa cốt lõi có mâu thuẫn với sự kiện lịch sử hay không.',
      ),
      pBlock(
        'ds-p3',
        '3. Cách luyện tập bền vững với nguồn sử liệu đa dạng',
        'Mỗi tuần chỉ cần luyện kỹ 6–8 đoạn tư liệu thuộc các nhóm chủ đề trọng tâm: Cách mạng tháng Tám, kháng chiến chống Pháp – Mỹ, ASEAN và công cuộc Đổi mới. Sau mỗi câu sai, ghi chú lại đúng lý do sai (nhầm mốc, suy diễn quá mức hay đọc sót từ phủ định) để tránh lặp lại lỗi cũ.',
      ),
      qBlock(
        'ds-q1',
        'Đọc tư liệu lịch sử không phải để học thuộc chữ, mà để hiểu logic nhân quả phía sau từng biến cố.',
        'Ban Biên tập HISGO',
      ),
    ],
  },
  {
    slug: 'bai-hoc-cai-cach-hanh-chinh-tu-le-thanh-tong-den-minh-mang',
    authorUsername: 'editor2',
    title: 'Từ 13 Đạo Thừa tuyên đến 30 Tỉnh thời Minh Mạng: Tư duy cải cách bộ máy thời quân chủ',
    excerpt:
      'Cách người xưa thiết kế cơ chế kiểm soát chéo 3 ty và luật Hồi tỵ để phòng chống tham nhũng, cục bộ địa phương.',
    coverImageUrl: VERIFIED_COVERS.leThanhTong,
    isFeatured: true,
    viewCount: 516,
    publishedAt: '2026-12-20T08:30:00.000Z',
    tags: ['Cải cách hành chính', 'Lê Thánh Tông', 'Minh Mạng'],
    references: [
      {
        title: 'Quốc triều hình luật (Luật Hồng Đức)',
        source: 'Viện Sử học Việt Nam',
        url: 'https://vi.wikipedia.org/wiki/Qu%E1%BB%91c_tri%E1%BB%81u_h%C3%ACnh_lu%E1%BA%ADt',
      },
      {
        title: 'Đại Nam thực lục — Cải cách hành chính 1831–1832',
        source: 'NXB Giáo dục',
        url: 'https://vi.wikipedia.org/wiki/C%E1%BA%A3i_c%C3%A1ch_h%C3%A0nh_ch%C3%ADnh_Minh_M%E1%BA%A1ng',
      },
    ],
    blocks: [
      pBlock(
        'cc-p1',
        '1. Chống tập trung quyền lực quá mức vào quan địa phương',
        'Dưới triều Lê sơ, vua Lê Thánh Tông xóa bỏ chế độ ngũ đạo quản hạt quá rộng, chia cả nước thành 13 đạo Thừa tuyên (gồm 12 đạo và phủ Trung Đô). Quan trọng hơn, ở mỗi đạo quyền lực được phân tách cho ba cơ quan ngang hàng: Đô ty (quân sự), Thừa ty (hành chính, thuế khóa) và Hiến ty (tư pháp, giám sát), giúp các ty kiềm chế lẫn nhau và báo cáo thẳng về triều đình.',
      ),
      pBlock(
        'cc-p2',
        '2. Bước nhảy vọt 1831–1832 dưới thời vua Minh Mạng',
        'Kế thừa tinh thần thống nhất hành chính, năm 1831–1832 vua Minh Mạng bãi bỏ hai đơn vị trung gian quá lớn là Bắc Thành và Gia Định Thành, sắp xếp lại thành 30 tỉnh cùng phủ Thừa Thiên trực thuộc trung ương. Nhờ giảm tầng nấc trung gian, mệnh lệnh từ kinh đô Huế đến địa phương nhanh hơn, đồng thời triệt tiêu nguy cơ cát cứ quyền lực vùng.',
      ),
      pBlock(
        'cc-p3',
        '3. Luật Hồi tỵ và ý nghĩa quản trị đương đại',
        'Cả Lê Thánh Tông lẫn Minh Mạng đều đặc biệt coi trọng luật Hồi tỵ — cấm quan lại giữ chức ở quê hương, quê vợ hoặc cùng cơ quan với người thân thích để ngăn chặn lợi ích nhóm. Đặt cạnh các cuộc cải cách tinh gọn bộ máy ngày nay, di sản tư duy kiểm soát chéo và liêm chính công vụ ấy vẫn giữ nguyên giá trị tham chiếu.',
      ),
      qBlock(
        'cc-q1',
        'Một thước núi, một tấc sông của ta, lẽ nào lại vứt bỏ?',
        'Vua Lê Thánh Tông — Dụ năm 1473',
      ),
    ],
  },
  {
    slug: 'nghe-thuat-ngoai-giao-gio-ne-vo-1954-va-paris-1973',
    authorUsername: 'editor',
    title: 'Vừa đánh vừa đàm: Đối chiếu Hội nghị Giơ-ne-vơ (1954) và Hội nghị Paris (1973)',
    excerpt:
      'Hai cột mốc ngoại giao đỉnh cao chứng minh bài học bất biến: thắng lợi trên chiến trường quyết định vị thế trên bàn đàm phán.',
    coverImageUrl: VERIFIED_COVERS.genevaPhamVanDong,
    isFeatured: false,
    viewCount: 385,
    publishedAt: '2026-12-18T08:00:00.000Z',
    tags: ['Ngoại giao', 'Giơ-ne-vơ 1954', 'Paris 1973'],
    references: [
      {
        title: 'Hiệp định Giơ-ne-vơ 1954 về Đông Dương',
        source: 'Tài liệu Lưu trữ Ngoại giao Việt Nam',
        url: 'https://vi.wikipedia.org/wiki/H%E1%BB%99i_ngh%E1%BB%8B_Gen%C3%A8ve_1954',
      },
      {
        title: 'Hiệp định Paris 1973 về chấm dứt chiến tranh, lập lại hòa bình ở Việt Nam',
        source: 'NXB Chính trị Quốc gia Sự thật',
        url: 'https://vi.wikipedia.org/wiki/Hi%E1%BB%87p_%C4%91%E1%BB%8Bnh_Paris_1973',
      },
    ],
    blocks: [
      pBlock(
        'ng-p1',
        '1. Sức nặng của Điện Biên Phủ (1954) và trận tập kích 12 ngày đêm (1972)',
        'Cả hai hội nghị quốc tế đều chỉ đi tới bước ngoặt ký kết sau khi quân dân ta giáng những đòn mang tính quyết định trên chiến trường. Ngày 8/5/1954 — chỉ đúng một ngày sau chiến thắng Điện Biên Phủ — vấn đề Đông Dương mới chính thức được đưa lên bàn nghị sự Giơ-ne-vơ. Tương tự, thất bại của chiến dịch Linebacker II cuối năm 1972 đã buộc Mỹ ký Hiệp định Paris vào ngày 27/1/1973.',
      ),
      pBlock(
        'ng-p2',
        '2. Bước trưởng thành độc lập, tự chủ tại Hội nghị Paris',
        'Nếu tại Giơ-ne-vơ năm 1954 bàn đàm phán đa phương chịu chi phối mạnh bởi toan tính của các cường quốc lớn dẫn tới giới tuyến tạm thời vĩ tuyến 17, thì tại Paris (1968–1973), ngoại giao Việt Nam hoàn toàn chủ động thương lượng trực tiếp với Mỹ. Nhờ giữ vững nguyên tắc độc lập tự chủ và tranh thủ rộng rãi dư luận thế giới, ta đã đạt mục tiêu chiến lược: quân Mỹ rút hết trong khi lực lượng cách mạng miền Nam giữ nguyên vị trí.',
      ),
      pBlock(
        'ng-p3',
        '3. Bài học kết hợp sức mạnh dân tộc với sức mạnh thời đại',
        'Hai hội nghị cho thấy ngoại giao không phải là cuộc nhượng bộ đơn thuần mà là một mặt trận song hành cùng quân sự và chính trị. Thực lực trong nước quyết định độ cứng của lập trường, còn sự mềm dẻo về sách lược giúp chuyển hóa chiến thắng quân sự thành thành quả pháp lý quốc tế.',
      ),
      qBlock(
        'ng-q1',
        'Thực lực là cái chiêng mà ngoại giao là cái tiếng; chiêng có to tiếng mới lớn.',
        'Chủ tịch Hồ Chí Minh',
      ),
    ],
  },
  {
    slug: 'viet-nam-va-hanh-trinh-trong-cong-dong-asean',
    authorUsername: 'reviewer',
    title: 'Từ đối đầu đến đối thoại: Nhìn lại 30 năm Việt Nam đồng hành cùng ASEAN',
    excerpt:
      'Cột mốc 28/7/1995 không chỉ mở cánh cửa hội nhập cho Việt Nam mà còn hoàn tất giấc mơ ASEAN-10 đoàn kết, tự cường.',
    coverImageUrl: VERIFIED_COVERS.thapRuaHanoi,
    isFeatured: false,
    viewCount: 312,
    publishedAt: '2026-12-14T10:00:00.000Z',
    tags: ['ASEAN', 'Hội nhập', 'Lịch sử 12'],
    references: [
      {
        title: 'ASEAN — Lịch sử hình thành và phát triển',
        source: 'Ban Thư ký ASEAN',
        url: 'https://asean.org/',
      },
      {
        title: 'Việt Nam trong ASEAN: Từ thành viên thứ 7 đến vai trò kiến tạo',
        source: 'Bộ Ngoại giao Việt Nam',
        url: 'https://mofa.gov.vn/',
      },
    ],
    blocks: [
      pBlock(
        'as-p1',
        '1. Cú hích chuyển hóa Đông Nam Á sau Chiến tranh Lạnh',
        'Ngày 28/7/1995, lá cờ Việt Nam tung bay tại Brunei đánh dấu bước chuyển mang tính lịch sử của khu vực Đông Nam Á. Sự kiện này phá vỡ ranh giới ngăn cách kéo dài suốt hai thập kỷ giữa nhóm nước Đông Dương và ASEAN sáng lập, mở đường cho Lào, Myanmar (1997) và Campuchia (1999) lần lượt gia nhập để hình thành ngôi nhà chung ASEAN-10.',
      ),
      pBlock(
        'as-p2',
        '2. Ba trụ cột Cộng đồng ASEAN và dấu ấn Việt Nam',
        'Từ năm 2015, Cộng đồng ASEAN vận hành trên ba trụ cột gắn kết: Chính trị – An ninh (APSC), Kinh tế (AEC) và Văn hóa – Xã hội (ASCC). Qua ba nhiệm kỳ Chủ tịch ASEAN (1998, 2010 và 2020), Việt Nam đều để lại dấu ấn rõ nét: Chương trình Hành động Hà Nội 1998, kết nạp các đối tác lớn vào EAS năm 2010 và dẫn dắt khối vượt qua đại dịch COVID-19 với tinh thần "Gắn kết và Chủ động thích ứng" năm 2020.',
      ),
      pBlock(
        'as-p3',
        '3. Giá trị của đoàn kết và vai trò trung tâm',
        'Trong bối cảnh cạnh tranh địa chính trị gia tăng, việc duy trì đồng thuận và vai trò trung tâm của ASEAN giúp các quốc gia vừa và nhỏ giữ vững môi trường hòa bình, ổn định để phát triển kinh tế – xã hội.',
      ),
      calloutBlock(
        'as-c1',
        'note',
        'Mốc nhớ nhanh khi làm bài thi',
        '1967: Thành lập ASEAN-5 tại Băng Cốc • 1995: Việt Nam gia nhập (thành viên thứ 7) • 1999: Hoàn tất ASEAN-10 • 2015: Thành lập Cộng đồng ASEAN.',
      ),
    ],
  },

  // --- 7 bài LONG_FORM mới phong phú & chuẩn sử liệu ---
  {
    slug: 'van-mieu-quoc-tu-giam-va-82-bia-tien-si-truyen-thong-khoa-bang',
    authorUsername: 'editor4',
    title: 'Văn Miếu – Quốc Tử Giám và 82 bia Tiến sĩ: Di sản tư liệu của tinh thần hiếu học Đại Việt',
    excerpt:
      'Hơn 1.300 danh tính bậc đại khoa khắc trên lưng rùa đá không chỉ tôn vinh người đỗ đạt mà còn phản ánh triết lý tuyển dụng hiền tài suốt ba thế kỷ.',
    coverImageUrl: VERIFIED_COVERS.biaTienSi1442,
    isFeatured: false,
    viewCount: 448,
    publishedAt: '2026-12-19T06:45:00.000Z',
    tags: ['Văn Miếu', 'Khoa bảng', 'Di sản UNESCO'],
    references: [
      {
        title: '82 tấm bia Tiến sĩ tại Văn Miếu – Quốc Tử Giám',
        source: 'UNESCO Memory of the World',
        url: 'https://www.unesco.org/',
      },
      {
        title: 'Quốc Tử Giám thời Lý – Trần – Lê',
        source: 'Trung tâm Hoạt động VHKH Văn Miếu – Quốc Tử Giám',
        url: 'https://vanmieu.gov.vn/',
      },
    ],
    blocks: [
      pBlock(
        'vm-p1',
        '1. Từ trường học hoàng tộc đến đại học quốc gia đầu tiên',
        'Năm 1070, vua Lý Thánh Tông cho lập Văn Miếu ở phía nam kinh thành Thăng Long; sáu năm sau, vua Lý Nhân Tông mở Quốc Tử Giám dành cho con em hoàng tộc học tập. Đến thời Trần và đặc biệt thời Lê sơ, nhà trường mở rộng cho con em thường dân học giỏi vào học, biến khoa cử thành con đường tiến thân rộng mở dựa trên thực học.',
      ),
      pBlock(
        'vm-p2',
        '2. Bia đá năm 1442 và câu nói bất hủ của Thân Nhân Trung',
        'Năm 1484, vua Lê Thánh Tông khởi xướng việc dựng bia đá ghi danh các bậc Tiến sĩ kể từ khoa thi Nhâm Tuất 1442. Mỗi bài văn bia không chỉ liệt kê họ tên, quê quán mà còn nêu rõ quan điểm trị quốc: nhân tài quyết định sự thịnh suy của triều đại và của cả quốc gia.',
      ),
      qBlock(
        'vm-q1',
        'Hiền tài là nguyên khí của quốc gia, nguyên khí thịnh thì thế nước mạnh, rồi lên cao.',
        'Thân Nhân Trung — Bia Tiến sĩ khoa Nhâm Tuất 1442',
      ),
      pBlock(
        'vm-p3',
        '3. Giá trị nghệ thuật và sử liệu học của 82 bia đá',
        'Được UNESCO ghi danh là Di sản Tư liệu Thế giới vào năm 2010, hệ thống 82 bia Tiến sĩ (từ 1442 đến 1779) là nguồn sử liệu gốc quý giá về địa danh cổ, cơ cấu gia đình, văn phong biền ngẫu và kỹ thuật chạm khắc đá Việt Nam qua nhiều triều đại.',
      ),
    ],
  },
  {
    slug: 'thuong-cang-hoi-an-the-ky-xvii-va-con-duong-to-lua-tren-bien',
    authorUsername: 'editor3',
    title: 'Thương cảng Hội An thế kỷ XVII: Điểm hẹn vàng trên con đường tơ lụa trên biển',
    excerpt:
      'Vì sao Faifo bên cửa sông Thu Bồn từng đón hàng chục tàu Châu Ấn Nhật Bản, thuyền buôn Minh Hương và thương nhân phương Tây mỗi mùa gió?',
    coverImageUrl: VERIFIED_COVERS.hoiAnNight,
    isFeatured: false,
    viewCount: 405,
    publishedAt: '2026-12-17T08:15:00.000Z',
    tags: ['Hội An', 'Thương cảng cổ', 'Đàng Trong'],
    references: [
      {
        title: 'Hoi An Ancient Town',
        source: 'UNESCO World Heritage Centre',
        url: 'https://whc.unesco.org/en/list/948/',
      },
      {
        title: 'Xứ Đàng Trong — Lịch sử kinh tế xã hội thế kỷ XVII–XVIII',
        source: 'Li Tana, NXB Trẻ',
        url: 'https://vi.wikipedia.org/wiki/Ph%E1%BB%91_c%E1%BB%95_H%E1%BB%99i_An',
      },
    ],
    blocks: [
      pBlock(
        'ha-p1',
        '1. Lợi thế gió mùa và chính sách mở cửa của chúa Nguyễn',
        'Nằm ở hạ lưu sông Thu Bồn với cửa biển Đại Chiêm kín gió, Hội An (người phương Tây gọi là Faifo) nằm đúng trục hải trình nối Nhật Bản, Trung Hoa và Đông Nam Á hải đảo. Khác với chính sách bế quan từng lúc của nhà Minh và Mạc phủ Tokugawa, các chúa Nguyễn ở Đàng Trong chủ động khuyến khích ngoại thương, thu thuế cảng hợp lý và bảo đảm an toàn cho thuyền buôn nước ngoài.',
      ),
      pBlock(
        'ha-p2',
        '2. Nhịp sống đa văn hóa bên Chùa Cầu',
        'Mỗi độ gió mùa Đông Bắc thổi về, thương nhân Nhật Bản mang bạc, đồng và kiếm sang đổi lấy tơ lụa, trầm hương, hồ tiêu và gốm sứ Đàng Trong; đến mùa gió Tây Nam họ lại dong buồm trở về. Chính sự giao thoa ấy đã hình thành phố Nhật, phố Khách, những hội quán Phúc Kiến, Quảng Đông và cây Chùa Cầu biểu tượng còn nguyên vẹn đến hôm nay.',
      ),
      pBlock(
        'ha-p3',
        '3. Vì sao Hội An dần nhường vai trò cho Đà Nẵng?',
        'Từ nửa sau thế kỷ XVIII, cửa sông Thu Bồn bị bồi lấp khiến tàu viễn dương trọng tải lớn khó ra vào, đồng thời chiến tranh Tây Sơn – Nguyễn làm gián đoạn thương mại. Thế nhưng cấu trúc đô thị cổ hình bàn cờ và ký ức về một thương cảng cởi mở vẫn là minh chứng sống động cho truyền thống hội nhập biển của người Việt.',
      ),
      qBlock(
        'ha-q1',
        'Cửa biển Đàng Trong đón bốn phương buồm gió, phố xá đèn hoa soi bóng bến sông.',
        'Khảo cứu thương cảng cổ miền Trung — HISGO',
      ),
    ],
  },
  {
    slug: 'hanh-quan-than-toc-quang-trung-ky-dau-1789',
    authorUsername: 'reviewer2',
    title: 'Cuộc hành quân thần tốc Kỷ Dậu 1789: Giải mã hậu cần và nghệ thuật đánh bất ngờ của Quang Trung',
    excerpt:
      'Làm thế nào đại quân Tây Sơn vượt hàng trăm dặm từ Phú Xuân ra Thăng Long chỉ trong hơn một tháng rồi quét sạch quân Thanh trong 5 ngày Tết?',
    coverImageUrl: VERIFIED_COVERS.quangTrungStatue,
    isFeatured: false,
    viewCount: 489,
    publishedAt: '2026-12-16T09:20:00.000Z',
    tags: ['Tây Sơn', 'Quang Trung', 'Ngọc Hồi – Đống Đa'],
    references: [
      {
        title: 'Hoàng Lê nhất thống chí — Hồi thứ 14',
        source: 'Ngô gia văn phái',
        url: 'https://vi.wikipedia.org/wiki/Tr%E1%BA%ADn_Ng%E1%BB%8Dc_H%E1%BB%93i_-_%C4%90%E1%BB%91ng_%C4%90a',
      },
      {
        title: 'Quang Trung – Nguyễn Huệ: Con người và sự nghiệp',
        source: 'Viện Lịch sử Quân sự Việt Nam',
        url: 'https://vi.wikipedia.org/wiki/Nguy%E1%BB%85n_Hu%E1%BB%87',
      },
    ],
    blocks: [
      pBlock(
        'qt-p1',
        '1. Lựa chọn thời cơ "ăn Tết trước, đánh giặc sau"',
        'Cuối năm Mậu Thân 1788, 29 vạn quân Thanh do Tôn Sĩ Nghị chỉ huy tiến vào Thăng Long rồi sa vào tâm lý chủ quan, nghỉ ngơi đón Tết. Ngay khi nhận tin cấp báo, Nguyễn Huệ lên ngôi Hoàng đế lấy niên hiệu Quang Trung tại núi Bân (Phú Xuân), ra lệnh hành quân liên tục ra Bắc và dừng lại tuyển thêm quân ở Nghệ An, Thanh Hóa.',
      ),
      pBlock(
        'qt-p2',
        '2. Bí quyết hành quân không đứt sức',
        'Nhiều tài liệu quân sự nhấn mạnh sáng kiến tổ chức tốp ba người thay phiên khiêng võng đi xuyên ngày đêm trên đường cái quan, vừa tiết kiệm sức binh vừa giữ tốc độ tiến quân chưa từng có. Nhờ giữ bí mật tuyệt đối, tiền đồn Hà Hồi bị bao vây bất ngờ đến mức phải đầu hàng không tốn một mũi tên.',
      ),
      pBlock(
        'qt-p3',
        '3. Hiệp đồng 5 đạo quân đánh vào tử huyệt',
        'Sáng mùng 5 Tết Kỷ Dậu (1789), mũi chủ công của Quang Trung dùng tấm ván ghép rơm ướt che đạn lửa áp sát đồn Ngọc Hồi, trong khi đạo quân Đô đốc Long đánh thẳng vào Khương Thượng – Đống Đa. Thế trận liên hoàn khiến chỉ huy Tôn Sĩ Nghị hốt hoảng bỏ chạy qua cầu phao sông Nhị.',
      ),
      qBlock(
        'qt-q1',
        'Đánh cho để dài tóc / Đánh cho để đen răng / Đánh cho nó chích luân bất phản / Đánh cho nó phiến giáp bất hoàn.',
        'Hiệu dụ tướng sĩ của vua Quang Trung tại Thọ Hạc (1789)',
      ),
    ],
  },
  {
    slug: 'dong-thien-truc-lam-yen-tu-va-tinh-than-nhap-the-thoi-tran',
    authorUsername: 'editor2',
    title: 'Dòng thiền Trúc Lâm Yên Tử: Khi Phật hoàng Trần Nhân Tông đưa đạo vào giữa đời thường',
    excerpt:
      'Không chỉ mang ý nghĩa tôn giáo, thiền phái Trúc Lâm còn là sợi dây cố kết tinh thần dân tộc Đại Việt sau ba lần kháng chiến chống Nguyên – Mông.',
    coverImageUrl: VERIFIED_COVERS.chuaDongYenTu,
    isFeatured: false,
    viewCount: 274,
    publishedAt: '2026-12-15T07:00:00.000Z',
    tags: ['Trúc Lâm', 'Trần Nhân Tông', 'Nhà Trần'],
    references: [
      {
        title: 'Khóa hư lục và Tam tổ thực lục',
        source: 'Tư liệu Phật giáo Trúc Lâm',
        url: 'https://vi.wikipedia.org/wiki/Thi%E1%BB%81n_ph%C3%A1i_Tr%C3%BAc_L%C3%A2m',
      },
      {
        title: 'Quần thể di tích và danh thắng Yên Tử',
        source: 'Cục Di sản Văn hóa',
        url: 'https://dsvh.gov.vn/',
      },
    ],
    blocks: [
      pBlock(
        'tl-p1',
        '1. Từ vị vua hai lần đánh bại đế quốc hùng mạnh đến nhà tu hành trên đỉnh Yên Tử',
        'Sau khi hoàn thành sứ mệnh lịch sử lãnh đạo quân dân Đại Việt đánh thắng quân xâm lược Nguyên – Mông năm 1285 và 1288, Thượng hoàng Trần Nhân Tông nhường ngôi cho con rồi xuất gia tu hành tại núi Yên Tử (Quảng Ninh) năm 1299. Ngài thống nhất các dòng thiền đương thời để sáng lập thiền phái Trúc Lâm mang đậm bản sắc Việt.',
      ),
      pBlock(
        'tl-p2',
        '2. Triết lý "Cư trần lạc đạo"',
        'Khác với xu hướng ẩn dật xa lánh nhân thế, Trúc Lâm đề cao tinh thần nhập thế: sống giữa đời thường nhưng giữ tâm sáng, sống nhân ái, hòa hợp giữa Nho – Phật – Đạo. Chính triết lý ấy giúp gắn kết vua quan với thứ dân, tạo nên bầu không khí văn hóa khoan hòa, cởi mở bậc nhất thời trung đại.',
      ),
      pBlock(
        'tl-p3',
        '3. Sức sống bền bỉ của di sản tư tưởng',
        'Các tác phẩm như Cư trần lạc đạo phú và hệ thống chùa tháp trải dài từ Yên Tử đến Vĩnh Nghiêm, Côn Sơn cho thấy tầm ảnh hưởng sâu rộng của thiền phái Trúc Lâm đối với văn học, kiến trúc và bản lĩnh văn hóa Việt Nam suốt hơn 700 năm.',
      ),
      qBlock(
        'tl-q1',
        'Ở đời vui đạo hãy tùy duyên / Đói cứ ăn đi, mệt ngủ liền.',
        'Phật hoàng Trần Nhân Tông — Cư trần lạc đạo phú',
      ),
    ],
  },
  {
    slug: 'van-hoa-dong-son-va-bi-mat-ky-thuat-duc-trong-dong-co',
    authorUsername: 'editor3',
    title: 'Văn hóa Đông Sơn và bí mật kỹ thuật đúc trống đồng của cư dân sông Hồng',
    excerpt:
      'Mặt trời nhiều tia, thuyền chiến vượt sóng và chim Lạc bay ngược chiều kim đồng hồ: bách khoa thư bằng đồng thau của thời đại Hùng Vương.',
    coverImageUrl: VERIFIED_COVERS.dongSonDrum,
    isFeatured: false,
    viewCount: 356,
    publishedAt: '2026-12-13T08:40:00.000Z',
    tags: ['Đông Sơn', 'Trống đồng', 'Khảo cổ học'],
    references: [
      {
        title: 'Trống đồng Đông Sơn trong sưu tập Bảo tàng Lịch sử Quốc gia',
        source: 'Bảo tàng Lịch sử Quốc gia Việt Nam',
        url: 'https://baotanglichsu.vn/',
      },
      {
        title: 'Văn hóa Đông Sơn — Đỉnh cao thời đại kim khí',
        source: 'Viện Khảo cổ học',
        url: 'https://vi.wikipedia.org/wiki/V%C4%83n_h%C3%B3a_%C4%90%C3%B4ng_S%C6%A1n',
      },
    ],
    blocks: [
      pBlock(
        'dso-p1',
        '1. Đỉnh cao luyện kim đồng thau Đông Nam Á',
        'Phát triển rực rỡ vào khoảng thế kỷ VII TCN đến đầu Công nguyên tại lưu vực sông Hồng, sông Mã và sông Cả, văn hóa Đông Sơn đạt trình độ pha chế hợp kim đồng – thiếc – chì vô cùng tinh vi. Việc đúc liền khối một chiếc trống đồng đường kính gần một mét với thành mỏng đều đòi hỏi khuôn nhiều mảnh và kỹ thuật rót kim loại chính xác cao.',
      ),
      pBlock(
        'dso-p2',
        '2. Giải mã hoa văn trên mặt trống Ngọc Lũ',
        'Ở trung tâm mặt trống luôn là ngôi sao nhiều cánh tượng trưng cho mặt trời — nguồn sáng nuôi dưỡng lúa nước. Bao quanh là các vòng tròn đồng tâm khắc họa người giã gạo, nhà sàn mái cong, lễ hội hóa trang lông chim và đàn chim Lạc bay ngược chiều kim đồng hồ, phản ánh toàn vẹn thế giới quan và đời sống tinh thần của cư dân Việt cổ.',
      ),
      pBlock(
        'dso-p3',
        '3. Biểu tượng quyền lực và cố kết cộng đồng',
        'Không chỉ là nhạc khí lễ hội cầu mưa thuận gió hòa, trống đồng còn là tín vật biểu trưng cho uy tín của các thủ lĩnh bộ lạc Văn Lang – Âu Lạc và là minh chứng cho mạng lưới giao lưu văn hóa rộng lớn khắp Đông Nam Á lục địa lẫn hải đảo.',
      ),
      qBlock(
        'dso-q1',
        'Mỗi vành hoa văn trên mặt trống là một trang sử không chữ về nhịp sống lúa nước của tổ tiên.',
        'Ban Biên tập Khảo cổ HISGO',
      ),
    ],
  },
  {
    slug: 'cach-mang-thang-tam-1945-va-nghe-thuat-chop-thoi-co-lich-su',
    authorUsername: 'reviewer2',
    title: 'Cách mạng tháng Tám 1945: Nghệ thuật chớp thời cơ "ngàn năm có một"',
    excerpt:
      'Chỉ trong vòng 15 ngày ngắn ngủi từ 14/8 đến 28/8/1945, chính quyền cả nước đã chuyển về tay nhân dân hầu như không đổ máu.',
    coverImageUrl: VERIFIED_COVERS.hoChiMinhVoNguyenGiap1945,
    isFeatured: false,
    viewCount: 534,
    publishedAt: '2026-12-12T10:15:00.000Z',
    tags: ['Cách mạng tháng Tám', '1945', 'Tuyên ngôn Độc lập'],
    references: [
      {
        title: 'Tuyên ngôn Độc lập (2/9/1945)',
        source: 'Cổng Thông tin Điện tử Chính phủ',
        url: 'https://chinhphu.vn/',
      },
      {
        title: 'Lịch sử Cách mạng tháng Tám năm 1945',
        source: 'Viện Sử học Việt Nam',
        url: 'https://vi.wikipedia.org/wiki/C%C3%A1ch_m%E1%BA%A1ng_th%C3%A1ng_T%C3%A1m',
      },
    ],
    blocks: [
      pBlock(
        'cm-p1',
        '1. Chuẩn bị lực lượng bền bỉ suốt 15 năm',
        'Thành công chớp nhoáng của tháng 8/1945 không phải là sự tình cờ may mắn. Trước đó là chuỗi chuẩn bị công phu: từ thành lập Mặt trận Việt Minh năm 1941, xây dựng khu giải phóng Việt Bắc, thành lập Đội Việt Nam Tuyên truyền Giải phóng quân tháng 12/1944 đến cao trào kháng Nhật cứu nước từ tháng 3/1945.',
      ),
      pBlock(
        'cm-p2',
        '2. Khoảnh khắc vàng giữa hai khoảng trống quyền lực',
        'Khi phát xít Nhật tuyên bố đầu hàng Đồng minh ngày 15/8/1945, bộ máy tay sai hoang mang rệu rã trong khi quân Đồng minh chưa kịp tiến vào Đông Dương. Ngay lập tức, Lệnh Tổng khởi nghĩa được ban bố; ba trung tâm lớn Hà Nội (19/8), Huế (23/8) và Sài Gòn (25/8) lần lượt giành chính quyền, thúc đẩy cả nước đồng loạt đứng lên.',
      ),
      pBlock(
        'cm-p3',
        '3. Ngày 2/9/1945 tại Quảng trường Ba Đình',
        'Chỉ ba ngày sau khi vua Bảo Đại thoái vị, bản Tuyên ngôn Độc lập khai sinh nước Việt Nam Dân chủ Cộng hòa vang lên trước hàng chục vạn đồng bào. Thắng lợi ấy chấm dứt hơn 80 năm ách thực dân và hàng nghìn năm chế độ quân chủ, mở ra kỷ nguyên độc lập, tự do.',
      ),
      qBlock(
        'cm-q1',
        'Dù phải đốt cháy cả dãy Trường Sơn cũng phải kiên quyết giành cho được độc lập!',
        'Chủ tịch Hồ Chí Minh — Lán Nà Nưa, tháng 8/1945',
      ),
    ],
  },
  {
    slug: 'kinh-thanh-hue-va-quy-hoach-do-thi-phuong-dong-the-ky-xix',
    authorUsername: 'vothnha26',
    title: 'Kinh thành Huế và tư duy quy hoạch đô thị phương Đông hài hòa sơn thủy',
    excerpt:
      'Kết hợp thành quách kiểu Vauban của châu Âu với phong thủy Á Đông "tả thanh long, hữu bạch hổ", cố đô Huế là bản giao hưởng kiến trúc độc đáo.',
    coverImageUrl: VERIFIED_COVERS.ngoMonHue,
    isFeatured: false,
    viewCount: 229,
    publishedAt: '2026-12-11T09:00:00.000Z',
    tags: ['Kinh thành Huế', 'Triều Nguyễn', 'Kiến trúc'],
    references: [
      {
        title: 'Complex of Hué Monuments',
        source: 'UNESCO World Heritage Centre',
        url: 'https://whc.unesco.org/en/list/678/',
      },
      {
        title: 'Kinh thành Huế — Khảo sát kiến trúc và quy hoạch',
        source: 'Trung tâm Bảo tồn Di tích Cố đô Huế',
        url: 'https://hueworldheritage.org.vn/',
      },
    ],
    blocks: [
      pBlock(
        'hue-p1',
        '1. Ba vòng thành lồng vào nhau và dòng sông Hương uốn lượn',
        'Khởi công năm 1805 dưới thời vua Gia Long và hoàn chỉnh dưới thời Minh Mạng, Kinh thành Huế gồm ba vòng phòng thủ: Kinh thành ngoài cùng, Hoàng thành ở giữa và Tử Cấm thành ở trung tâm. Sông Hương được chọn làm minh đường tự nhiên phía trước, núi Ngự Bình làm tiền án, cồn Hến và cồn Dã Viên đóng vai trò tả thanh long – hữu bạch hổ.',
      ),
      pBlock(
        'hue-p2',
        '2. Ngọ Môn — giao điểm của quyền uy và kỹ thuật xây dựng',
        'Cửa Ngọ Môn với 5 lối đi (chính giữa dành riêng cho nhà vua, hai cửa kề bên cho quan văn – võ, hai cửa ngoài cùng cho binh lính và voi ngựa) cùng lầu Ngũ Phụng lợp ngói hoàng lưu ly – thanh lưu ly thể hiện sự chuẩn mực tuyệt đối trong lễ chế triều Nguyễn.',
      ),
      pBlock(
        'hue-p3',
        '3. Giao thoa Đông – Tây hiếm có ở châu Á thế kỷ XIX',
        'Trên nền bố cục phương Đông tôn trọng tự nhiên, kỹ thuật pháo đài góc nhọn kiểu Vauban giúp thành quách phòng thủ hiệu quả hơn trước hỏa lực pháo binh hiện đại. Quần thể di tích Cố đô Huế trở thành Di sản Văn hóa Thế giới đầu tiên của Việt Nam vào năm 1993.',
      ),
      qBlock(
        'hue-q1',
        'Huế đẹp không chỉ ở mái ngói hoàng lưu ly mà ở cách người xưa đặt cả kinh thành nép mình trong sông núi.',
        'Ghi chép di sản Cố đô — HISGO',
      ),
    ],
  },
];

const QUICK_POSTS: QuickPostSeed[] = [
  // --- 3 bài QUICK_POST chất lượng giữ lại & chuẩn hóa metadata ---
  {
    slug: 'hoc-lich-su-bang-flashcard-sm2-va-ban-do-khai-niem',
    authorUsername: 'reviewer',
    title: 'Bí kíp ôn 50 mốc Lịch sử 12 không bị quên bằng Flashcard SM-2 trên HISGO',
    excerpt:
      'Thay vì học vẹt dồn vào đêm trước kỳ thi, hãy chia thành từng bộ thẻ nhỏ 10 phút/ngày kết hợp Bản đồ Khái niệm.',
    viewCount: 435,
    publishedAt: '2026-12-19T14:00:00.000Z',
    tags: ['Mẹo học nhanh', 'Flashcard SM-2', 'Phương pháp học'],
    period: 'Ôn thi THPT',
    locations: 'Toàn quốc',
    paragraphs: [
      'Thuật toán lặp lại ngắt quãng SM-2 sẽ tự động nhắc bạn ôn lại những mốc hay nhầm (như năm gia nhập ASEAN của từng nước hay thứ tự các chiến dịch 1945–1975) đúng thời điểm não sắp quên.',
      'Mỗi sáng chỉ cần lướt 15 thẻ kết hợp xem lại sơ đồ nguyên nhân – kết quả trên Bản đồ Khái niệm, sau 2 tuần bạn sẽ nhớ chắc hơn gấp 3 lần cách đọc thuộc truyền thống.',
    ],
    references: [
      { title: 'Kho Flashcard ôn thi Lịch sử 12', source: 'HISGO', href: '/flashcards' },
    ],
  },
  {
    slug: 'ho-quy-ly-va-dong-tien-giay-dau-tien-thong-bao-hoi-sao',
    authorUsername: 'editor',
    title: 'Chuyện sử thú vị: Vì sao tiền giấy "Thông bảo hội sao" năm 1396 lại đi trước thời đại?',
    excerpt:
      'Cuối thế kỷ XIV, Hồ Quý Ly đã ban hành 7 mệnh giá tiền giấy in hình tảo, sóng nước, mây, rùa, lân, phượng, rồng cực kỳ độc đáo.',
    coverImageUrl: VERIFIED_COVERS.hoDynastyCitadel,
    viewCount: 390,
    publishedAt: '2026-12-18T11:30:00.000Z',
    tags: ['Hồ Quý Ly', 'Thông bảo hội sao', 'Kinh tế Đại Việt'],
    period: 'Cuối thời Trần – Nhà Hồ (1396)',
    locations: 'Thăng Long – Thanh Hóa',
    paragraphs: [
      'Năm 1396, Hồ Quý Ly cho in tiền giấy "Thông bảo hội sao" với 7 mệnh giá khác nhau nhằm thu hồi đồng trong dân để đúc vũ khí phòng nguy cơ xâm lược và cải cách tài chính quốc gia.',
      'Dù vấp phải rào cản kỹ thuật in dễ bị làm giả và tâm lý người dân quen giữ tiền đồng, đây vẫn là sáng kiến tiền tệ giấy đầu tiên trong lịch sử Việt Nam và rất hiếm thấy ở Đông Nam Á thời trung đại.',
    ],
    images: [
      {
        url: VERIFIED_COVERS.hoDynastyCitadel,
        caption: 'Thành nhà Hồ (Thanh Hóa) — dấu ấn kiến trúc đá khối đồ sộ gắn với cải cách của Hồ Quý Ly.',
      },
    ],
  },
  {
    slug: 'ghi-chep-nhanh-phan-biet-lien-hop-quoc-1942-va-1945',
    authorUsername: 'reviewer',
    title: 'Ghi chú nhanh: Phân biệt 4 mốc dễ nhầm khi học bài Liên Hợp Quốc (1942–1945)',
    excerpt:
      '1/1/1942, 2/1945, 4–6/1945 và 24/10/1945 — chỉ cần nhớ đúng 4 mốc này là không bao giờ sai trắc nghiệm Liên Hợp Quốc!',
    viewCount: 345,
    publishedAt: '2026-12-17T16:10:00.000Z',
    tags: ['Liên Hợp Quốc', 'Mẹo học nhanh', 'Lịch sử 12'],
    period: '1942 – 1945',
    locations: 'Washington – Ianta – San Francisco',
    paragraphs: [
      '• 1/1/1942 (Washington): 26 nước Đồng minh ký Tuyên bố Liên Hợp Quốc, lần đầu xuất hiện tên gọi chính thức.',
      '• 2/1945 (Ianta): Ba cường quốc Liên Xô – Mỹ – Anh thống nhất chủ trương thành lập tổ chức LHQ.',
      '• 25/4–26/6/1945 (San Francisco): 50 nước họp thông qua Hiến chương LHQ.',
      '• 24/10/1945: Hiến chương chính thức có hiệu lực — được chọn là Ngày Liên Hợp Quốc hằng năm.',
    ],
  },

  // --- 9 bài QUICK_POST mới từ cộng đồng đa dạng thành viên (có 3 bài chia sẻ LONG_FORM) ---
  {
    slug: 'hoi-dap-dich-tram-thoi-minh-mang-nhanh-co-nao',
    authorUsername: 'minhanh_su12',
    title: 'Hỏi đáp: Hệ thống dịch trạm thời vua Minh Mạng đưa thư từ Huế ra Hà Nội mất mấy ngày?',
    excerpt:
      'Mình đang đọc về cải cách hành chính thời Nguyễn, thấy có phân biệt thư thường và thư "thượng khẩn". Thực tế chạy trạm nhanh tới đâu vậy mọi người?',
    viewCount: 214,
    publishedAt: '2026-12-23T08:15:00.000Z',
    tags: ['Hỏi đáp', 'Nhà Nguyễn', 'Dịch trạm'],
    period: 'Triều Nguyễn (1820–1841)',
    locations: 'Kinh thành Huế – Bắc Thành',
    paragraphs: [
      'Mình đang tìm hiểu về mạng lưới đường thiên lý và hệ thống dịch trạm dưới triều vua Minh Mạng để viết chuyên đề lớp.',
      'Theo Châu bản, công văn được phân loại tốc độ theo từng mức (từ chạy thường đến hỏa tốc mã thượng). Không biết trung bình một bức mật thư "tối khẩn" từ Kinh thành Huế ra đến Hà Nội mất khoảng 3–4 ngày hay hơn nhỉ? Anh chị nào có nguồn đối chiếu chia sẻ giúp mình nhé!',
    ],
  },
  {
    slug: 'thao-luan-yeu-to-nao-quyet-dinh-thang-loi-dien-bien-phu-1954',
    authorUsername: 'hoangnam_hcm',
    title: 'Thảo luận: Đâu là bước ngoặt quyết định nhất trong 56 ngày đêm Điện Biên Phủ?',
    excerpt:
      'Theo góc nhìn của các bạn, quyết định đổi phương châm tác chiến hay hệ thống hậu cần dân công hỏa tuyến quan trọng hơn?',
    coverImageUrl: VERIFIED_COVERS.dienBienPhuVictory,
    viewCount: 318,
    publishedAt: '2026-12-22T15:30:00.000Z',
    tags: ['Thảo luận', 'Điện Biên Phủ', 'Kháng chiến chống Pháp'],
    period: 'Xuân – Hè 1954',
    locations: 'Mường Thanh, Điện Biên',
    paragraphs: [
      'Mỗi khi ôn lại chiến dịch Điện Biên Phủ (13/3 – 7/5/1954), nhóm mình lại tranh luận khá sôi nổi giữa hai yếu tố: một là quyết định chuyển từ "đánh nhanh giải quyết nhanh" sang "đánh chắc tiến chắc" của Đại tướng Võ Nguyên Giáp; hai là kỳ tích vận chuyển hơn 25.000 tấn lương thực, vũ khí qua đèo dốc.',
      'Cá nhân mình nghĩ nếu không có hậu cần bền bỉ thì không thể giữ trận địa vây lấn suốt gần hai tháng, nhưng không đổi phương châm thì cũng rất khó thắng ngay từ đợt đầu. Các bạn nghiêng về vế nào hơn?',
    ],
    images: [
      {
        url: VERIFIED_COVERS.dienBienPhuVictory,
        caption: 'Khoảnh khắc lịch sử chiến thắng Điện Biên Phủ ngày 7/5/1954.',
      },
    ],
  },
  {
    slug: 'meo-nho-cac-trieu-dai-viet-nam-bang-timeline-3-tang',
    authorUsername: 'thaovy_hn',
    title: 'Mẹo học nhanh: Mình nhớ liền mạch Lý – Trần – Hồ – Lê sơ bằng "Timeline 3 tầng"',
    excerpt:
      'Vẽ 3 hàng ngang song song trên giấy A4: Thể chế – Quân sự – Văn hóa, bạn sẽ thấy ngay logic nối tiếp giữa các triều đại.',
    viewCount: 267,
    publishedAt: '2026-12-21T19:45:00.000Z',
    tags: ['Mẹo học nhanh', 'Phương pháp học', 'Đại Việt'],
    period: 'Thế kỷ XI – XV',
    locations: 'Thăng Long – Tây Đô',
    paragraphs: [
      'Trước đây mình rất hay lẫn việc nhà Lý làm với việc nhà Trần (như năm lập Văn Miếu hay năm lập Quốc sử viện). Sau khi chuyển sang kẻ timeline 3 tầng trên một tờ giấy ngang, mọi thứ rõ ràng hẳn:',
      '• Tầng 1 (Thể chế): Lý đặt nền móng kinh đô Thăng Long (1010) → Trần củng cố Thái thượng hoàng → Lê sơ hoàn thiện luật Hồng Đức & 3 ty.',
      '• Tầng 2 (Quân sự): Lý chống Tống trên sông Như Nguyệt → Trần 3 lần thắng Nguyên – Mông → Lê sơ thắng Minh bằng khởi nghĩa Lam Sơn.',
      '• Tầng 3 (Văn hóa): Lý mở khoa thi 1075 → Trần có Đại Việt sử ký & thiền Trúc Lâm → Lê sơ dựng bia Tiến sĩ 1484.',
    ],
  },
  {
    slug: 'chia-se-bai-viet-ba-lan-chien-thang-bach-dang',
    authorUsername: 'quocbao_hue',
    title: 'Đọc lại bài so sánh 3 trận Bạch Đằng thấy rõ vì sao năm 1288 là đỉnh cao chiến lược!',
    excerpt:
      'Trước giờ mình cứ nghĩ 3 trận đều giống hệt nhau là "đóng cọc đợi nước rút". Đọc bài chuyên khảo này mới thấy đòn cắt lương ở Vân Đồn cao tay thế nào.',
    viewCount: 291,
    publishedAt: '2026-12-22T12:20:00.000Z',
    tags: ['Thảo luận', 'Bạch Đằng', 'Trần Quốc Tuấn'],
    period: 'Thế kỷ X – XIII',
    locations: 'Sông Bạch Đằng – Vân Đồn',
    paragraphs: [
      'Hồi cấp hai mình hay tóm tắt cả 3 trận Bạch Đằng (938, 981, 1288) bằng một công thức duy nhất. Bài phân tích này bóc tách rất mạch lạc sự khác biệt về thế trận chặn tiến công và khóa đường rút.',
      'Đặc biệt đoạn liên hệ kết quả khảo cổ bãi cọc Yên Giang và Cao Quỳ giúp hình dung sống động hơn hẳn. Khuyến khích mọi người đọc trước khi làm bài so sánh lịch sử!',
    ],
    sharedBlogSlug: 'so-sanh-ba-lan-chien-thang-tren-song-bach-dang',
  },
  {
    slug: 'hoi-dap-phan-biet-hoi-nghi-ianta-va-potsdam-1945',
    authorUsername: 'lanphuong_dn',
    title: 'Hỏi đáp: Cách phân biệt nhanh quyết định về châu Á giữa Hội nghị Ianta (2/1945) và Potsdam (7/1945)?',
    excerpt:
      'Trong đề trắc nghiệm mình rất hay nhầm phần giao giải giáp phát xít Nhật ở Đông Dương thuộc hội nghị nào.',
    viewCount: 198,
    publishedAt: '2026-12-20T17:00:00.000Z',
    tags: ['Hỏi đáp', 'Lịch sử 12', 'Thế chiến II'],
    period: 'Năm 1945',
    locations: 'Ianta (Liên Xô) – Potsdam (Đức)',
    paragraphs: [
      'Mình cứ bị rối giữa hai hội nghị Ianta (tháng 2/1945) và Potsdam (tháng 7/1945). Riêng câu hỏi "nước nào vào giải giáp quân Nhật ở phía Bắc và phía Nam vĩ tuyến 16 tại Việt Nam" là được quyết định cụ thể ở Potsdam phải không ạ?',
      'Bạn nào có bảng đối chiếu 3 dòng cực gọn giữa hai hội nghị này cho mình tham khảo với!',
    ],
  },
  {
    slug: 'chia-se-bai-viet-cai-cach-le-thanh-tong-minh-mang',
    authorUsername: 'tuankiet_ct',
    title: 'Góc nhìn thể chế: Vì sao luật Hồi tỵ thời xưa vẫn khiến sinh viên Luật đọc thích mê?',
    excerpt:
      'Một bài đọc rất cô đọng trên HISGO giải thích cơ chế kiềm chế quyền lực 3 ty thời Lê Thánh Tông và 30 tỉnh thời Minh Mạng.',
    viewCount: 244,
    publishedAt: '2026-12-20T20:10:00.000Z',
    tags: ['Thảo luận', 'Cải cách hành chính', 'Lê Thánh Tông'],
    period: 'Thế kỷ XV – XIX',
    locations: 'Thăng Long – Huế',
    paragraphs: [
      'Học Luật Hành chính xong quay lại đọc cách người xưa thiết kế Đô ty – Thừa ty – Hiến ty ở cấp đạo rồi xóa cấp Tổng trấn lập 30 tỉnh trực thuộc trung ương mới thấy tư duy quản trị cực kỳ hiện đại.',
      'Mình chia sẻ lại bài này cho bạn nào thích mảng cải cách bộ máy và chống tham nhũng trong lịch sử Việt Nam.',
    ],
    sharedBlogSlug: 'bai-hoc-cai-cach-hanh-chinh-tu-le-thanh-tong-den-minh-mang',
  },
  {
    slug: 'goc-anh-tu-lieu-thanh-co-loa-va-no-lien-chau',
    authorUsername: 'hanhnhi_sg',
    title: 'Góc tư liệu: Ngắm lại cổng đền An Dương Vương và cấu trúc 3 vòng thành xoáy ốc Cổ Loa',
    excerpt:
      'Công trình quân sự lớn bậc nhất Đông Nam Á cổ đại được đắp từ hơn 2 triệu mét khối đất đá bên sông Hoàng.',
    coverImageUrl: VERIFIED_COVERS.coLoaGate,
    viewCount: 283,
    publishedAt: '2026-12-16T14:25:00.000Z',
    tags: ['Khảo cổ', 'Cổ Loa', 'Âu Lạc'],
    period: 'Thế kỷ III TCN',
    locations: 'Đông Anh, Hà Nội',
    paragraphs: [
      'Cuối tuần trước mình tìm được bức ảnh cổng đền An Dương Vương trong kho sử liệu HISGO. Nhớ lại khảo cổ học đã phát hiện kho hàng vạn mũi tên đồng ba cạnh ở Cầu Vực mới thấy truyền thuyết nỏ thần Kim Quy phản ánh một trình độ kỹ thuật quân sự có thật.',
      'Thành Cổ Loa không chỉ có hào sâu bao bọc mà còn nối liền với sông Hoàng để thủy binh cơ động trực tiếp từ trong nội thành ra ngoài.',
    ],
    images: [
      {
        url: VERIFIED_COVERS.coLoaGate,
        caption: 'Cổng đền thờ An Dương Vương tại khu di tích quốc gia đặc biệt Cổ Loa (Hà Nội).',
      },
    ],
  },
  {
    slug: 'chia-se-bai-viet-meo-lam-dung-sai-tu-lieu-su-12',
    authorUsername: 'learner1',
    title: 'Ghim lại ngay cho 2k8: Quy tắc 3 bước giải gọn câu Đúng/Sai tư liệu Lịch sử 12',
    excerpt:
      'Mình áp dụng thử quy tắc "đọc ngược — bắt từ khóa tuyệt đối — kiểm mốc" vào đề thi thử tuần này và kéo điểm phần II lên 3.5/4.0.',
    viewCount: 332,
    publishedAt: '2026-12-21T16:40:00.000Z',
    tags: ['Mẹo học nhanh', 'Ôn thi Sử 12', 'Đúng/Sai tư liệu'],
    period: 'Ôn thi THPT',
    locations: 'Toàn quốc',
    paragraphs: [
      'Trước mình toàn đọc hết đoạn tư liệu dài ngoằng xong xuống câu hỏi lại quên mất ý chính, thành ra làm chậm mà vẫn dễ dính bẫy "hoàn toàn", "duy nhất".',
      'Thử đúng quy tắc 3 bước trong bài này giúp tiết kiệm gần 10 phút mỗi đề. Mọi người lưu lại ôn cùng nhé!',
    ],
    sharedBlogSlug: 'meo-lam-cau-hoi-dung-sai-tu-lieu-lich-su-12',
  },
  {
    slug: 'thao-luan-vai-tro-dong-kinh-nghia-thuc-dau-the-ky-xx',
    authorUsername: 'learner2',
    title: 'Thảo luận: Vì sao Đông Kinh Nghĩa Thục chỉ tồn tại chưa đầy 1 năm nhưng ảnh hưởng cả thế hệ?',
    excerpt:
      'Năm 1907 ở phố Hàng Đào, ngôi trường miễn học phí dạy chữ Quốc ngữ và khoa học mới đã thắp lửa duy tân khắp Bắc Kỳ.',
    viewCount: 205,
    publishedAt: '2026-12-15T18:50:00.000Z',
    tags: ['Thảo luận', 'Đông Kinh Nghĩa Thục', 'Cải cách văn hóa'],
    period: 'Đầu thế kỷ XX (1907)',
    locations: 'Hà Nội',
    paragraphs: [
      'So với các phong trào vũ trang cuối thế kỷ XIX, Đông Kinh Nghĩa Thục chọn con đường mở mang dân trí: dạy chữ Quốc ngữ, bài trừ hủ tục, khuyến khích dùng hàng nội hóa và bình giảng thời sự công khai.',
      'Dù bị chính quyền thực dân đóng cửa cuối năm 1907, phong trào đã để lại di sản cực lớn trong báo chí Việt ngữ và tư tưởng hiện đại hóa đất nước suốt những thập niên tiếp theo. Theo bạn, bài học truyền thông giáo dục nào từ năm 1907 vẫn đáng suy ngẫm nhất?',
    ],
  },
];

interface CommentSeed {
  key: string;
  postSlug: string;
  authorUsername: string;
  parentKey?: string;
  content: string;
  createdAt: string;
}

const COMMENT_SEEDS: CommentSeed[] = [
  // Bình luận lồng 2 cấp cho các bài LONG_FORM & QUICK_POST
  {
    key: 'c1',
    postSlug: 'so-sanh-ba-lan-chien-thang-tren-song-bach-dang',
    authorUsername: 'minhanh_su12',
    content: 'Cảm ơn bài viết! Mình thích nhất bảng tóm tắt nhanh 938 – 981 – 1288, nhìn phát phân biệt được ngay mục tiêu chiến lược từng trận.',
    createdAt: '2026-12-22T11:00:00.000Z',
  },
  {
    key: 'c1-r1',
    postSlug: 'so-sanh-ba-lan-chien-thang-tren-song-bach-dang',
    authorUsername: 'reviewer',
    parentKey: 'c1',
    content: 'Rất vui vì hữu ích với bạn. Khi làm bài tự luận hoặc HSG, bạn nhớ nhấn mạnh thêm yếu tố hậu cần Vân Đồn năm 1288 để ghi điểm phân tích nhé!',
    createdAt: '2026-12-22T11:45:00.000Z',
  },
  {
    key: 'c2',
    postSlug: 'so-sanh-ba-lan-chien-thang-tren-song-bach-dang',
    authorUsername: 'quocbao_hue',
    content: 'Mình thấy phát hiện bãi cọc Cao Quỳ năm 2019 cho thấy trận địa không chỉ tập trung ở một nhánh sông hẹp mà giăng rộng nhiều cửa lạch.',
    createdAt: '2026-12-22T14:20:00.000Z',
  },
  {
    key: 'c3',
    postSlug: 'meo-lam-cau-hoi-dung-sai-tu-lieu-lich-su-12',
    authorUsername: 'thaovy_hn',
    content: 'Chuẩn luôn ạ! Hôm trước em bị mất 0,5 điểm chỉ vì không đọc kỹ chữ "duy nhất" trong nhận định c.',
    createdAt: '2026-12-21T10:15:00.000Z',
  },
  {
    key: 'c3-r1',
    postSlug: 'meo-lam-cau-hoi-dung-sai-tu-lieu-lich-su-12',
    authorUsername: 'editor',
    parentKey: 'c3',
    content: 'Đúng là bẫy kinh điển của đề mới đấy. Tập thói quen khoanh tròn từ chỉ mức độ ngay khi đọc đề là khắc phục được rất nhanh.',
    createdAt: '2026-12-21T11:02:00.000Z',
  },
  {
    key: 'c4',
    postSlug: 'bai-hoc-cai-cach-hanh-chinh-tu-le-thanh-tong-den-minh-mang',
    authorUsername: 'tuankiet_ct',
    content: 'Cơ chế 3 ty Đô – Thừa – Hiến thực sự rất đáng nể về mặt kiểm soát quyền lực ngang hàng ngay từ thế kỷ XV.',
    createdAt: '2026-12-20T12:10:00.000Z',
  },
  {
    key: 'c4-r1',
    postSlug: 'bai-hoc-cai-cach-hanh-chinh-tu-le-thanh-tong-den-minh-mang',
    authorUsername: 'editor2',
    parentKey: 'c4',
    content: 'Đi kèm với đó còn có lệ khảo khóa định kỳ để sàng lọc quan lại nữa, giúp bộ máy thời Hồng Đức giữ kỷ cương khá lâu dài.',
    createdAt: '2026-12-20T13:05:00.000Z',
  },
  {
    key: 'c5',
    postSlug: 'nghe-thuat-ngoai-giao-gio-ne-vo-1954-va-paris-1973',
    authorUsername: 'hoangnam_hcm',
    content: 'Sự khác biệt lớn nhất theo mình là vị thế độc lập tự chủ trong đàm phán ở Paris 1973 sau gần 20 năm tích lũy kinh nghiệm quốc tế.',
    createdAt: '2026-12-18T15:00:00.000Z',
  },
  {
    key: 'c6',
    postSlug: 'viet-nam-va-hanh-trinh-trong-cong-dong-asean',
    authorUsername: 'lanphuong_dn',
    content: 'Nhớ nhanh mốc 1967 – 1995 – 1999 – 2015 quá tiện, mình chép thẳng vào sổ ôn thi luôn.',
    createdAt: '2026-12-14T16:40:00.000Z',
  },
  {
    key: 'c7',
    postSlug: 'van-mieu-quoc-tu-giam-va-82-bia-tien-si-truyen-thong-khoa-bang',
    authorUsername: 'hanhnhi_sg',
    content: 'Tấm bia đầu tiên 1442 do Thân Nhân Trung soạn vẫn chạm khắc sắc nét lắm, đi Hà Nội nhất định phải ghé ngắm lại.',
    createdAt: '2026-12-19T12:20:00.000Z',
  },
  {
    key: 'c7-r1',
    postSlug: 'van-mieu-quoc-tu-giam-va-82-bia-tien-si-truyen-thong-khoa-bang',
    authorUsername: 'editor4',
    parentKey: 'c7',
    content: 'Đúng rồi bạn, 82 tấm bia còn ghi lại cả những khoa thi trong giai đoạn biến động như thời Mạc — một kho sử liệu cực kỳ quý!',
    createdAt: '2026-12-19T14:00:00.000Z',
  },
  {
    key: 'c8',
    postSlug: 'thuong-cang-hoi-an-the-ky-xvii-va-con-duong-to-lua-tren-bien',
    authorUsername: 'learner2',
    content: 'Từng đọc về tàu Châu Ấn của Nhật sang mua tơ lụa Đàng Trong, giờ đọc thêm nguyên nhân cửa Thu Bồn bồi lấp mới hiểu hết bức tranh.',
    createdAt: '2026-12-17T14:15:00.000Z',
  },
  {
    key: 'c9',
    postSlug: 'hanh-quan-than-toc-quang-trung-ky-dau-1789',
    authorUsername: 'hocviendemo2026',
    content: 'Chi tiết tốp 3 người thay phiên khiêng võng giúp hành quân xuyên đêm thực sự rất sáng tạo về mặt tổ chức hậu cần.',
    createdAt: '2026-12-16T15:30:00.000Z',
  },
  {
    key: 'c9-r1',
    postSlug: 'hanh-quan-than-toc-quang-trung-ky-dau-1789',
    authorUsername: 'reviewer2',
    parentKey: 'c9',
    content: 'Bên cạnh đó không thể bỏ qua mạng lưới trinh sát giữ bí mật tuyệt đối khiến tiền đồn Hà Hồi bị động hoàn toàn.',
    createdAt: '2026-12-16T17:00:00.000Z',
  },
  {
    key: 'c10',
    postSlug: 'dong-thien-truc-lam-yen-tu-va-tinh-than-nhap-the-thoi-tran',
    authorUsername: 'quocbao_hue',
    content: 'Tinh thần "Cư trần lạc đạo" giúp giải thích vì sao Phật giáo thời Trần gắn bó mật thiết với vận mệnh đất nước đến vậy.',
    createdAt: '2026-12-15T11:30:00.000Z',
  },
  {
    key: 'c11',
    postSlug: 'van-hoa-dong-son-va-bi-mat-ky-thuat-duc-trong-dong-co',
    authorUsername: 'hanhnhi_sg',
    content: 'Lần nào xem cận mặt trống Ngọc Lũ cũng kinh ngạc vì độ đối xứng của từng vành chim Lạc và cảnh giã gạo.',
    createdAt: '2026-12-13T16:00:00.000Z',
  },
  {
    key: 'c12',
    postSlug: 'cach-mang-thang-tam-1945-va-nghe-thuat-chop-thoi-co-lich-su',
    authorUsername: 'learner1',
    content: 'Bài viết nhấn mạnh khâu chuẩn bị suốt 15 năm rất chuẩn, giúp tránh cách hiểu đơn giản hóa thành "ăn may".',
    createdAt: '2026-12-12T18:10:00.000Z',
  },
  {
    key: 'c13',
    postSlug: 'kinh-thanh-hue-va-quy-hoach-do-thi-phuong-dong-the-ky-xix',
    authorUsername: 'quocbao_hue',
    content: 'Người Huế đọc bài này ưng quá! Cách phối hợp sông Hương – núi Ngự với pháo đài kiểu Vauban rất độc đáo.',
    createdAt: '2026-12-11T15:20:00.000Z',
  },
  // --- Bình luận cho /cong-dong (QUICK_POST) ---
  {
    key: 'c14',
    postSlug: 'hoi-dap-dich-tram-thoi-minh-mang-nhanh-co-nao',
    authorUsername: 'reviewer',
    content: 'Theo Châu bản triều Nguyễn, thư "thượng khẩn" ngựa trạm từ Huế ra Hà Nội trung bình mất khoảng 3–4 ngày đêm; còn thư thường khoảng 8–10 ngày tùy mùa mưa lũ.',
    createdAt: '2026-12-23T09:10:00.000Z',
  },
  {
    key: 'c14-r1',
    postSlug: 'hoi-dap-dich-tram-thoi-minh-mang-nhanh-co-nao',
    authorUsername: 'minhanh_su12',
    parentKey: 'c14',
    content: 'Dạ em cảm ơn anh nhiều ạ! 3–4 ngày cho quãng đường hơn 650 km bằng ngựa trạm thời đó thực sự rất nhanh.',
    createdAt: '2026-12-23T09:42:00.000Z',
  },
  {
    key: 'c14-r2',
    postSlug: 'hoi-dap-dich-tram-thoi-minh-mang-nhanh-co-nao',
    authorUsername: 'tuankiet_ct',
    parentKey: 'c14',
    content: 'Triều đình còn có quy định thưởng phạt rất nghiêm cho phu trạm nếu trễ giờ quy định nữa đó bạn.',
    createdAt: '2026-12-23T10:15:00.000Z',
  },
  {
    key: 'c15',
    postSlug: 'thao-luan-yeu-to-nao-quyet-dinh-thang-loi-dien-bien-phu-1954',
    authorUsername: 'learner1',
    content: 'Mình nghiêng về quyết định đổi phương châm tác chiến! Giảm thương vong và bảo toàn chủ lực là điều kiện để trụ vững suốt 56 ngày đêm.',
    createdAt: '2026-12-22T17:05:00.000Z',
  },
  {
    key: 'c15-r1',
    postSlug: 'thao-luan-yeu-to-nao-quyet-dinh-thang-loi-dien-bien-phu-1954',
    authorUsername: 'hoangnam_hcm',
    parentKey: 'c15',
    content: 'Đồng ý! Hai yếu tố thật ra tương hỗ nhau — đổi sang đánh chắc mà không có xe đạp thồ hậu cần thì cũng không kéo dài được trận vây lấn.',
    createdAt: '2026-12-22T18:00:00.000Z',
  },
  {
    key: 'c16',
    postSlug: 'meo-nho-cac-trieu-dai-viet-nam-bang-timeline-3-tang',
    authorUsername: 'hocviendemo2026',
    content: 'Cách kẻ 3 tầng Thể chế – Quân sự – Văn hóa dễ nhớ hơn nhiều so với chép niên biểu dọc. Em lưu lại vẽ thử ngay!',
    createdAt: '2026-12-21T21:00:00.000Z',
  },
  {
    key: 'c16-r1',
    postSlug: 'meo-nho-cac-trieu-dai-viet-nam-bang-timeline-3-tang',
    authorUsername: 'thaovy_hn',
    parentKey: 'c16',
    content: 'Cậu thêm 1 màu bút khác nhau cho mỗi tầng nữa thì ôn nước rút nhìn 10 giây là nhớ cả giai đoạn luôn!',
    createdAt: '2026-12-21T21:25:00.000Z',
  },
  {
    key: 'c17',
    postSlug: 'chia-se-bai-viet-ba-lan-chien-thang-bach-dang',
    authorUsername: 'hoangnam_hcm',
    content: 'Đồng cảm luôn, hồi trước cứ nghĩ "đóng cọc" là xong, đọc bài mới thấy khâu triệt hậu cần và dụ địch rút mới là điểm mấu chốt.',
    createdAt: '2026-12-22T13:45:00.000Z',
  },
  {
    key: 'c18',
    postSlug: 'hoi-dap-phan-biet-hoi-nghi-ianta-va-potsdam-1945',
    authorUsername: 'reviewer2',
    content: 'Đúng rồi bạn nhé: Ianta (2/1945) phân chia phạm vi ảnh hưởng và khung Liên Hợp Quốc; còn Potsdam (7/1945) mới chốt cụ thể việc Trung Hoa Dân Quốc vào Bắc vĩ tuyến 16 và Anh vào Nam vĩ tuyến 16 giải giáp quân Nhật.',
    createdAt: '2026-12-20T18:20:00.000Z',
  },
  {
    key: 'c18-r1',
    postSlug: 'hoi-dap-phan-biet-hoi-nghi-ianta-va-potsdam-1945',
    authorUsername: 'lanphuong_dn',
    parentKey: 'c18',
    content: 'Cảm ơn thầy ạ! Nhớ theo cặp "Ianta = khung thế giới, Potsdam = thi hành chi tiết & vĩ tuyến 16" là khỏi nhầm luôn.',
    createdAt: '2026-12-20T19:05:00.000Z',
  },
  {
    key: 'c19',
    postSlug: 'chia-se-bai-viet-cai-cach-le-thanh-tong-minh-mang',
    authorUsername: 'editor2',
    content: 'Rất vui khi bài viết gợi mở thêm góc nhìn cho các bạn sinh viên Luật. Sắp tới mình sẽ làm tiếp phần về Hình luật thời Lê sơ!',
    createdAt: '2026-12-20T21:15:00.000Z',
  },
  {
    key: 'c20',
    postSlug: 'goc-anh-tu-lieu-thanh-co-loa-va-no-lien-chau',
    authorUsername: 'editor3',
    content: 'Kho mũi tên đồng ở Cầu Vực thực sự là bằng chứng khảo cổ quá thuyết phục về trình độ đúc đồng hàng loạt thời Âu Lạc.',
    createdAt: '2026-12-16T16:40:00.000Z',
  },
  {
    key: 'c21',
    postSlug: 'chia-se-bai-viet-meo-lam-dung-sai-tu-lieu-su-12',
    authorUsername: 'minhanh_su12',
    content: 'Mình cũng mới áp dụng cách đọc ngược 4 ý trước rồi mới quét tư liệu, tốc độ làm bài cải thiện rõ rệt!',
    createdAt: '2026-12-21T18:10:00.000Z',
  },
  {
    key: 'c22',
    postSlug: 'thao-luan-vai-tro-dong-kinh-nghia-thuc-dau-the-ky-xx',
    authorUsername: 'editor4',
    content: 'Điểm đột phá lớn nhất là chuyển ngôn ngữ phổ biến tri thức sang chữ Quốc ngữ dễ đọc, giúp tri thức vượt ra khỏi phạm vi hẹp của giới khoa bảng.',
    createdAt: '2026-12-15T20:10:00.000Z',
  },
];

// Danh sách cặp tương tác xác định trước để idempotent tuyệt đối qua nhiều lần chạy.
const FOLLOW_PAIRS: Array<[string, string]> = [
  ['minhanh_su12', 'reviewer'],
  ['minhanh_su12', 'editor'],
  ['minhanh_su12', 'thaovy_hn'],
  ['minhanh_su12', 'editor2'],
  ['hoangnam_hcm', 'reviewer'],
  ['hoangnam_hcm', 'reviewer2'],
  ['hoangnam_hcm', 'editor'],
  ['hoangnam_hcm', 'quocbao_hue'],
  ['thaovy_hn', 'editor'],
  ['thaovy_hn', 'editor4'],
  ['thaovy_hn', 'learner1'],
  ['thaovy_hn', 'minhanh_su12'],
  ['quocbao_hue', 'editor2'],
  ['quocbao_hue', 'vothnha26'],
  ['quocbao_hue', 'reviewer'],
  ['quocbao_hue', 'editor3'],
  ['lanphuong_dn', 'reviewer2'],
  ['lanphuong_dn', 'reviewer'],
  ['lanphuong_dn', 'thaovy_hn'],
  ['tuankiet_ct', 'editor2'],
  ['tuankiet_ct', 'editor'],
  ['tuankiet_ct', 'reviewer'],
  ['hanhnhi_sg', 'editor3'],
  ['hanhnhi_sg', 'editor4'],
  ['hanhnhi_sg', 'thaovy_hn'],
  ['learner1', 'editor'],
  ['learner1', 'reviewer'],
  ['learner1', 'minhanh_su12'],
  ['learner2', 'editor3'],
  ['learner2', 'hoangnam_hcm'],
  ['learner2', 'reviewer2'],
  ['hocviendemo2026', 'reviewer'],
  ['hocviendemo2026', 'editor'],
  ['hocviendemo2026', 'thaovy_hn'],
  ['editor', 'reviewer'],
];

async function cleanLegacyPosts(): Promise<number> {
  const legacyPosts = await prisma.blogPost.findMany({
    where: {
      OR: [
        { slug: { in: [...LEGACY_EXACT_SLUGS] } },
        { slug: { startsWith: LEGACY_SLUG_PREFIX } },
      ],
    },
    select: { id: true, slug: true },
  });

  if (legacyPosts.length === 0) return 0;

  const ids = legacyPosts.map((p) => p.id);
  await prisma.contentReport.deleteMany({
    where: { targetType: ReportTargetType.POST, targetId: { in: ids } },
  });
  const deleted = await prisma.blogPost.deleteMany({
    where: { id: { in: ids } },
  });
  return deleted.count;
}

async function seedUsersAndProfiles(): Promise<Map<string, { id: string; displayName: string }>> {
  const userMap = new Map<string, { id: string; displayName: string }>();

  for (const profile of EXISTING_PROFILE_SEEDS) {
    const existing = await prisma.authUser.findUnique({
      where: { username: profile.username },
      select: { id: true },
    });
    if (!existing) continue;

    await prisma.userProfile.upsert({
      where: { authId: existing.id },
      update: {
        firstName: profile.firstName,
        lastName: profile.lastName,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
      },
      create: {
        authId: existing.id,
        firstName: profile.firstName,
        lastName: profile.lastName,
        bio: profile.bio,
        avatarUrl: profile.avatarUrl,
      },
    });
    userMap.set(profile.username, {
      id: existing.id,
      displayName: `${profile.firstName} ${profile.lastName}`.trim(),
    });
  }

  const passwordHash = await bcrypt.hash(DEFAULT_LEARNER_PASSWORD, 10);

  for (const learner of NEW_LEARNER_SEEDS) {
    const user = await prisma.authUser.upsert({
      where: { email: learner.email },
      update: {
        username: learner.username,
        role: UserRole.USER,
        verified: true,
        status: UserStatus.ACTIVE,
        provider: 'local',
      },
      create: {
        email: learner.email,
        username: learner.username,
        password: passwordHash,
        role: UserRole.USER,
        verified: true,
        status: UserStatus.ACTIVE,
        provider: 'local',
        tokenVersion: 1,
      },
    });

    await prisma.userProfile.upsert({
      where: { authId: user.id },
      update: {
        firstName: learner.firstName,
        lastName: learner.lastName,
        bio: learner.bio,
        avatarUrl: learner.avatarUrl,
      },
      create: {
        authId: user.id,
        firstName: learner.firstName,
        lastName: learner.lastName,
        bio: learner.bio,
        avatarUrl: learner.avatarUrl,
      },
    });

    await prisma.authSecurity.upsert({
      where: { authId: user.id },
      update: { failedAttempts: 0, lockExpiresAt: null },
      create: { authId: user.id, failedAttempts: 0 },
    });

    userMap.set(learner.username, {
      id: user.id,
      displayName: `${learner.firstName} ${learner.lastName}`.trim(),
    });
  }

  return userMap;
}

async function seedLongFormPosts(
  userMap: Map<string, { id: string; displayName: string }>,
): Promise<Map<string, { id: string; title: string; excerpt: string; coverImageUrl: string; authorName: string }>> {
  const longFormMap = new Map<
    string,
    { id: string; title: string; excerpt: string; coverImageUrl: string; authorName: string }
  >();

  for (const post of LONG_FORM_POSTS) {
    const author = userMap.get(post.authorUsername);
    if (!author) throw new Error(`Missing author for LONG_FORM post ${post.slug}: ${post.authorUsername}`);

    const contentBlocks = [...post.blocks, metaBlogBlock(post.tags, post.references)];

    const saved = await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: {
        authorId: author.id,
        postType: PostType.LONG_FORM,
        title: post.title,
        excerpt: post.excerpt,
        coverImageUrl: post.coverImageUrl,
        contentBlocks: contentBlocks as Prisma.InputJsonValue,
        status: ContentStatus.PUBLISHED,
        isFeatured: post.isFeatured,
        viewCount: post.viewCount,
        publishedAt: new Date(post.publishedAt),
      },
      create: {
        authorId: author.id,
        postType: PostType.LONG_FORM,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        coverImageUrl: post.coverImageUrl,
        contentBlocks: contentBlocks as Prisma.InputJsonValue,
        status: ContentStatus.PUBLISHED,
        isFeatured: post.isFeatured,
        viewCount: post.viewCount,
        publishedAt: new Date(post.publishedAt),
      },
      select: { id: true },
    });

    longFormMap.set(post.slug, {
      id: saved.id,
      title: post.title,
      excerpt: post.excerpt,
      coverImageUrl: post.coverImageUrl,
      authorName: author.displayName,
    });
  }

  return longFormMap;
}

async function seedQuickPosts(
  userMap: Map<string, { id: string; displayName: string }>,
  longFormMap: Map<
    string,
    { id: string; title: string; excerpt: string; coverImageUrl: string; authorName: string }
  >,
): Promise<Map<string, string>> {
  const quickPostIds = new Map<string, string>();

  for (const post of QUICK_POSTS) {
    const author = userMap.get(post.authorUsername);
    if (!author) throw new Error(`Missing author for QUICK_POST ${post.slug}: ${post.authorUsername}`);

    const shared = post.sharedBlogSlug ? longFormMap.get(post.sharedBlogSlug) : undefined;
    if (post.sharedBlogSlug && !shared) {
      throw new Error(`Missing sharedBlog ${post.sharedBlogSlug} for ${post.slug}`);
    }

    const contentBlocks = [
      {
        id: 'blog-metadata',
        type: 'meta',
        kind: 'metadata',
        tags: post.tags,
        period: post.period ?? null,
        locations: post.locations ?? null,
        paragraphs: post.paragraphs,
        images: post.images ?? [],
        videos: [],
        references: post.references ?? [],
        sharedBlog: shared
          ? {
              slug: post.sharedBlogSlug!,
              title: shared.title,
              excerpt: shared.excerpt,
              coverImageUrl: shared.coverImageUrl,
              authorName: shared.authorName,
            }
          : null,
      },
    ];

    const saved = await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: {
        authorId: author.id,
        postType: PostType.QUICK_POST,
        title: post.title,
        excerpt: post.excerpt,
        coverImageUrl: post.coverImageUrl ?? null,
        contentBlocks: contentBlocks as unknown as Prisma.InputJsonValue,
        status: ContentStatus.PUBLISHED,
        isFeatured: false,
        viewCount: post.viewCount,
        publishedAt: new Date(post.publishedAt),
      },
      create: {
        authorId: author.id,
        postType: PostType.QUICK_POST,
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        coverImageUrl: post.coverImageUrl ?? null,
        contentBlocks: contentBlocks as unknown as Prisma.InputJsonValue,
        status: ContentStatus.PUBLISHED,
        isFeatured: false,
        viewCount: post.viewCount,
        publishedAt: new Date(post.publishedAt),
      },
      select: { id: true },
    });

    quickPostIds.set(post.slug, saved.id);
  }

  return quickPostIds;
}

async function seedEngagement(
  userMap: Map<string, { id: string; displayName: string }>,
  postIdBySlug: Map<string, string>,
): Promise<void> {
  const commentIdByKey = new Map<string, string>();

  // 1) Seed comments (root trước, replies sau để đảm bảo parentId luôn tồn tại)
  for (const seed of COMMENT_SEEDS.filter((c) => !c.parentKey)) {
    const postId = postIdBySlug.get(seed.postSlug);
    const author = userMap.get(seed.authorUsername);
    if (!postId || !author) continue;

    const id = deterministicUuid(`hisgo-showcase-comment:${seed.key}`);
    await prisma.blogPostComment.upsert({
      where: { id },
      update: {
        content: seed.content,
        status: PostCommentStatus.VISIBLE,
        deletedAt: null,
      },
      create: {
        id,
        postId,
        authorId: author.id,
        parentId: null,
        content: seed.content,
        status: PostCommentStatus.VISIBLE,
        createdAt: new Date(seed.createdAt),
      },
    });
    commentIdByKey.set(seed.key, id);
  }

  for (const seed of COMMENT_SEEDS.filter((c) => Boolean(c.parentKey))) {
    const postId = postIdBySlug.get(seed.postSlug);
    const author = userMap.get(seed.authorUsername);
    const parentId = seed.parentKey ? commentIdByKey.get(seed.parentKey) : undefined;
    if (!postId || !author || !parentId) continue;

    const id = deterministicUuid(`hisgo-showcase-comment:${seed.key}`);
    await prisma.blogPostComment.upsert({
      where: { id },
      update: {
        content: seed.content,
        parentId,
        status: PostCommentStatus.VISIBLE,
        deletedAt: null,
      },
      create: {
        id,
        postId,
        authorId: author.id,
        parentId,
        content: seed.content,
        status: PostCommentStatus.VISIBLE,
        createdAt: new Date(seed.createdAt),
      },
    });
  }

  // 2) Seed likes (~100 lượt thích phân bố tự nhiên trên cả 24 bài)
  const likeUserPool = [
    'minhanh_su12',
    'hoangnam_hcm',
    'thaovy_hn',
    'quocbao_hue',
    'lanphuong_dn',
    'tuankiet_ct',
    'hanhnhi_sg',
    'learner1',
    'learner2',
    'hocviendemo2026',
    'editor',
    'editor2',
    'editor3',
    'editor4',
    'reviewer',
    'reviewer2',
  ];

  const allSlugs = [...LONG_FORM_POSTS.map((p) => p.slug), ...QUICK_POSTS.map((p) => p.slug)];
  const likeTargets: Record<string, number> = {
    'so-sanh-ba-lan-chien-thang-tren-song-bach-dang': 7,
    'meo-lam-cau-hoi-dung-sai-tu-lieu-lich-su-12': 6,
    'bai-hoc-cai-cach-hanh-chinh-tu-le-thanh-tong-den-minh-mang': 6,
    'cach-mang-thang-tam-1945-va-nghe-thuat-chop-thoi-co-lich-su': 5,
    'hanh-quan-than-toc-quang-trung-ky-dau-1789': 5,
    'van-mieu-quoc-tu-giam-va-82-bia-tien-si-truyen-thong-khoa-bang': 5,
    'hoc-lich-su-bang-flashcard-sm2-va-ban-do-khai-niem': 5,
    'thao-luan-yeu-to-nao-quyet-dinh-thang-loi-dien-bien-phu-1954': 5,
    'chia-se-bai-viet-ba-lan-chien-thang-bach-dang': 4,
    'chia-se-bai-viet-meo-lam-dung-sai-tu-lieu-su-12': 4,
  };

  for (let i = 0; i < allSlugs.length; i += 1) {
    const slug = allSlugs[i];
    const postId = postIdBySlug.get(slug);
    if (!postId) continue;
    const count = likeTargets[slug] ?? 3 + (i % 2);
    for (let j = 0; j < count; j += 1) {
      const username = likeUserPool[(i * 3 + j) % likeUserPool.length];
      const user = userMap.get(username);
      if (!user) continue;
      await prisma.postLike.upsert({
        where: { postId_userId: { postId, userId: user.id } },
        update: {},
        create: { postId, userId: user.id },
      });
    }
  }

  // 3) Seed bookmarks (~25 lượt lưu bài)
  const bookmarkPairs: Array<[string, string]> = [
    ['minhanh_su12', 'meo-lam-cau-hoi-dung-sai-tu-lieu-lich-su-12'],
    ['minhanh_su12', 'ghi-chep-nhanh-phan-biet-lien-hop-quoc-1942-va-1945'],
    ['minhanh_su12', 'hoc-lich-su-bang-flashcard-sm2-va-ban-do-khai-niem'],
    ['hoangnam_hcm', 'so-sanh-ba-lan-chien-thang-tren-song-bach-dang'],
    ['hoangnam_hcm', 'nghe-thuat-ngoai-giao-gio-ne-vo-1954-va-paris-1973'],
    ['hoangnam_hcm', 'cach-mang-thang-tam-1945-va-nghe-thuat-chop-thoi-co-lich-su'],
    ['thaovy_hn', 'meo-lam-cau-hoi-dung-sai-tu-lieu-lich-su-12'],
    ['thaovy_hn', 'viet-nam-va-hanh-trinh-trong-cong-dong-asean'],
    ['thaovy_hn', 'meo-nho-cac-trieu-dai-viet-nam-bang-timeline-3-tang'],
    ['quocbao_hue', 'kinh-thanh-hue-va-quy-hoach-do-thi-phuong-dong-the-ky-xix'],
    ['quocbao_hue', 'thuong-cang-hoi-an-the-ky-xvii-va-con-duong-to-lua-tren-bien'],
    ['quocbao_hue', 'so-sanh-ba-lan-chien-thang-tren-song-bach-dang'],
    ['lanphuong_dn', 'viet-nam-va-hanh-trinh-trong-cong-dong-asean'],
    ['lanphuong_dn', 'ghi-chep-nhanh-phan-biet-lien-hop-quoc-1942-va-1945'],
    ['tuankiet_ct', 'bai-hoc-cai-cach-hanh-chinh-tu-le-thanh-tong-den-minh-mang'],
    ['tuankiet_ct', 'van-mieu-quoc-tu-giam-va-82-bia-tien-si-truyen-thong-khoa-bang'],
    ['hanhnhi_sg', 'van-hoa-dong-son-va-bi-mat-ky-thuat-duc-trong-dong-co'],
    ['hanhnhi_sg', 'goc-anh-tu-lieu-thanh-co-loa-va-no-lien-chau'],
    ['learner1', 'meo-lam-cau-hoi-dung-sai-tu-lieu-lich-su-12'],
    ['learner1', 'hanh-quan-than-toc-quang-trung-ky-dau-1789'],
    ['learner2', 'dong-thien-truc-lam-yen-tu-va-tinh-than-nhap-the-thoi-tran'],
    ['learner2', 'thao-luan-vai-tro-dong-kinh-nghia-thuc-dau-the-ky-xx'],
    ['hocviendemo2026', 'hoc-lich-su-bang-flashcard-sm2-va-ban-do-khai-niem'],
    ['hocviendemo2026', 'ho-quy-ly-va-dong-tien-giay-dau-tien-thong-bao-hoi-sao'],
    ['editor', 'so-sanh-ba-lan-chien-thang-tren-song-bach-dang'],
  ];

  for (const [username, slug] of bookmarkPairs) {
    const user = userMap.get(username);
    const postId = postIdBySlug.get(slug);
    if (!user || !postId) continue;
    await prisma.postBookmark.upsert({
      where: { postId_userId: { postId, userId: user.id } },
      update: {},
      create: { postId, userId: user.id },
    });
  }

  // 4) Seed user follows (~35 cặp)
  for (const [followerUsername, followingUsername] of FOLLOW_PAIRS) {
    if (followerUsername === followingUsername) continue;
    const follower = userMap.get(followerUsername);
    const following = userMap.get(followingUsername);
    if (!follower || !following) continue;
    await prisma.userFollow.upsert({
      where: {
        followerId_followingId: {
          followerId: follower.id,
          followingId: following.id,
        },
      },
      update: {},
      create: { followerId: follower.id, followingId: following.id },
    });
  }

  // 5) Đồng bộ chính xác likeCount & commentCount từ dữ liệu thật trong PostgreSQL
  const allPosts = await prisma.blogPost.findMany({
    select: {
      id: true,
      _count: {
        select: {
          likes: true,
          comments: { where: { deletedAt: null } },
        },
      },
    },
  });

  for (const post of allPosts) {
    await prisma.blogPost.update({
      where: { id: post.id },
      data: {
        likeCount: post._count.likes,
        commentCount: post._count.comments,
      },
    });
  }
}

async function main() {
  console.log('=== HISGO Showcase Seed: Users, Avatars, /blog & /cong-dong ===');
  const deletedLegacy = await cleanLegacyPosts();
  console.log(`[CLEAN] Đã xóa ${deletedLegacy} bài test/legacy cũ.`);

  const userMap = await seedUsersAndProfiles();
  console.log(`[USERS] Đã đồng bộ hồ sơ & avatar cho ${userMap.size} tài khoản.`);

  const longFormMap = await seedLongFormPosts(userMap);
  console.log(`[BLOG] Đã upsert ${longFormMap.size} bài LONG_FORM.`);

  const quickPostIds = await seedQuickPosts(userMap, longFormMap);
  console.log(`[COMMUNITY] Đã upsert ${quickPostIds.size} bài QUICK_POST.`);

  const postIdBySlug = new Map<string, string>();
  for (const [slug, data] of longFormMap.entries()) postIdBySlug.set(slug, data.id);
  for (const [slug, id] of quickPostIds.entries()) postIdBySlug.set(slug, id);

  await seedEngagement(userMap, postIdBySlug);

  // Báo cáo số liệu thực tế từ PostgreSQL
  const [
    totalUsers,
    usersWithAvatar,
    longFormCount,
    quickPostCount,
    featuredCount,
    commentCount,
    replyCount,
    likeCount,
    bookmarkCount,
    followCount,
  ] = await Promise.all([
    prisma.authUser.count(),
    prisma.userProfile.count({ where: { avatarUrl: { not: null } } }),
    prisma.blogPost.count({ where: { postType: PostType.LONG_FORM, status: ContentStatus.PUBLISHED } }),
    prisma.blogPost.count({ where: { postType: PostType.QUICK_POST, status: ContentStatus.PUBLISHED } }),
    prisma.blogPost.count({ where: { postType: PostType.LONG_FORM, isFeatured: true, status: ContentStatus.PUBLISHED } }),
    prisma.blogPostComment.count({ where: { deletedAt: null } }),
    prisma.blogPostComment.count({ where: { deletedAt: null, parentId: { not: null } } }),
    prisma.postLike.count(),
    prisma.postBookmark.count(),
    prisma.userFollow.count(),
  ]);

  console.log('\n=== SUMMARY COUNTS ===');
  console.log(
    JSON.stringify(
      {
        totalUsers,
        usersWithAvatar,
        longFormPublished: longFormCount,
        longFormFeatured: featuredCount,
        quickPostPublished: quickPostCount,
        comments: commentCount,
        nestedReplies: replyCount,
        likes: likeCount,
        bookmarks: bookmarkCount,
        follows: followCount,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error('Showcase seed failed:', error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
