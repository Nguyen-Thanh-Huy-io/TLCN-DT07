/**
 * Thu thập & kiểm chứng 100% URL ảnh tư liệu sống (HTTP 200, image/*) cho 40 bài viết flagship
 * Lịch sử Việt Nam từ 3 nguồn (ưu tiên độ chính xác lịch sử):
 *   1. Wikipedia Tiếng Việt API (vi.wikipedia.org) — prop=pageimages|images
 *   2. Wikipedia Tiếng Anh API (en.wikipedia.org) — prop=pageimages|images
 *   3. Wikimedia Commons API (commons.wikimedia.org) — search theo từ khóa tiếng Anh chuẩn
 *   4. Kho ảnh DB `articles` CHỈ cùng `topic_slug` (KHÔNG quét chéo năm để tránh ảnh lạc đề)
 *
 * Bảo toàn cache các bài đã có >= 4 ảnh (gồm 3 bài pilot đã curated bằng tay).
 * Lưu ý: KHÔNG dùng Vertex AI.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_FILE = path.join(__dirname, 'verified-images.json');

const USER_AGENT = 'HISGO-Academic-Project/1.0 (https://hisgo.io.vn; educational-history-platform)';
const MIN_WIDTH = 420;
const TARGET_IMAGES_PER_ARTICLE = 5;
const MIN_IMAGES_PER_ARTICLE = 4;

const BAD_NAME_RE =
  /(commons-logo|wiki_letter|wikipedia-logo|wikisource|wikibooks|wiktionary|ambox|question_book|padlock|nuvola|crystal_clear|emblem|icon|logo|symbol|stub|disambig|portal|folder|arrow|button|edit|lock|medal_icon|red_pencil|blue_pencil|magnifying|search|info_simple|checkmark|x_mark|gnome-|applications-|system-|preferences-|flag_of|coat_of_arms_template|blank|placeholder|sound|speaker|audio|ogg|pdf|djvu|red_dot|pog|locator_map|increase|decrease|steady|star_full|featured|good_article|semi-protected|citation|merge|split|copyright|pd-|cc-by|gfdl)/i;

function isBadFileUrl(url) {
  if (!url) return true;
  const tail = url.split('?')[0].split('/').pop() || '';
  return BAD_NAME_RE.test(tail);
}

const ARTICLE_IMAGE_SPECS = [
  // ===== 3 BÀI PILOT (đã curated — giữ nguyên cache) =====
  {
    slug: 'dinh-bo-linh-lap-dai-co-viet-968',
    topicSlug: 'thoi-ky-tu-chu',
    wikiTitles: ['Đinh Tiên Hoàng'],
    enWikiTitles: ['Đinh Bộ Lĩnh'],
    commonsQueries: ['Hoa Lu Ninh Binh'],
  },
  {
    slug: 'chien-dich-dien-bien-phu-1954-toan-canh',
    topicSlug: 'khang-chien-chong-phap-1945-1954',
    wikiTitles: ['Chiến dịch Điện Biên Phủ'],
    enWikiTitles: ['Battle of Dien Bien Phu'],
    commonsQueries: ['Dien Bien Phu'],
  },
  {
    slug: 'binh-thuong-hoa-viet-my-va-gia-nhap-asean-1995',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    wikiTitles: ['Quan hệ Hoa Kỳ – Việt Nam'],
    enWikiTitles: ['ASEAN'],
    commonsQueries: ['ASEAN Jakarta'],
  },

  // ===== PART 1: Cổ đại → Tiền Lê (7 bài) =====
  {
    slug: 'van-hoa-nguom-ky-nghe-manh-tuoc',
    topicSlug: 'thoi-ky-nguyen-thuy',
    wikiTitles: ['Kỹ nghệ Ngườm', 'Văn hóa Sơn Vi', 'Thời đại đồ đá cũ'],
    enWikiTitles: ['Prehistoric Vietnam', 'Paleolithic'],
    commonsQueries: ['paleolithic stone tool', 'flint flake tool museum'],
  },
  {
    slug: 'van-hoa-trang-an-tien-su',
    topicSlug: 'thoi-ky-nguyen-thuy',
    wikiTitles: ['Quần thể danh thắng Tràng An', 'Văn hóa Tràng An'],
    enWikiTitles: ['Tràng An Scenic Landscape Complex'],
    commonsQueries: ['Trang An Ninh Binh'],
  },
  {
    slug: 'van-hoa-cai-beo-bien-dao',
    topicSlug: 'thoi-ky-nguyen-thuy',
    wikiTitles: ['Văn hóa Cái Bèo', 'Văn hóa Hạ Long', 'Quần đảo Cát Bà'],
    enWikiTitles: ['Cát Bà Island', 'Ha Long Bay'],
    commonsQueries: ['Cat Ba Island Hai Phong'],
  },
  {
    slug: 'van-hoa-tien-sa-huynh',
    topicSlug: 'vuong-quoc-co-champa-phu-nam',
    wikiTitles: ['Văn hóa Sa Huỳnh', 'Sa Huỳnh'],
    enWikiTitles: ['Sa Huỳnh culture'],
    commonsQueries: ['Sa Huynh culture'],
  },
  {
    slug: 'khoi-nghia-ly-truong-nhan-468-485',
    topicSlug: 'bac-thuoc',
    wikiTitles: ['Lý Trường Nhân', 'Bắc thuộc lần thứ hai', 'Giao Châu', 'Lưu Tống'],
    enWikiTitles: ['Vietnam under Chinese rule', 'Liu Song dynasty'],
    commonsQueries: ['Giao Chau', 'Southern dynasties China map'],
  },
  {
    slug: 'loan-12-su-quan-944-968',
    topicSlug: 'thoi-ky-tu-chu',
    wikiTitles: ['Loạn 12 sứ quân', 'Cổ Loa', 'Ngô Quyền'],
    enWikiTitles: ['Anarchy of the 12 Warlords', 'Cổ Loa Citadel'],
    commonsQueries: ['Co Loa Citadel Hanoi'],
  },
  {
    slug: 'le-hoan-lap-nha-tien-le-chong-tong-981',
    topicSlug: 'thoi-ky-tu-chu',
    wikiTitles: ['Lê Đại Hành', 'Nhà Tiền Lê', 'Đền thờ vua Lê Đại Hành'],
    enWikiTitles: ['Lê Hoàn', 'Early Lê dynasty'],
    commonsQueries: ['Le Dai Hanh temple Hoa Lu'],
  },

  // ===== PART 2: Lý → Tây Sơn (8 bài) =====
  {
    slug: 'ly-thanh-tong-quoc-hieu-dai-viet-1054',
    topicSlug: 'nha-ly',
    wikiTitles: ['Lý Thánh Tông', 'Văn Miếu - Quốc Tử Giám', 'Hoàng thành Thăng Long'],
    enWikiTitles: ['Lý Thánh Tông', 'Temple of Literature, Hanoi'],
    commonsQueries: ['Temple of Literature Hanoi', 'Thang Long Imperial Citadel'],
  },
  {
    slug: 'nha-tran-thanh-lap-1226',
    topicSlug: 'trieu-dai-nha-tran',
    wikiTitles: ['Nhà Trần', 'Trần Thái Tông', 'Đền Trần (Nam Định)', 'Tháp Phổ Minh'],
    enWikiTitles: ['Trần dynasty', 'Phổ Minh Pagoda'],
    commonsQueries: ['Tran Temple Nam Dinh', 'Pho Minh Pagoda'],
  },
  {
    slug: 'ho-quy-ly-lap-nha-ho-1400',
    topicSlug: 'nha-ho',
    wikiTitles: ['Thành nhà Hồ', 'Nhà Hồ', 'Hồ Quý Ly'],
    enWikiTitles: ['Citadel of the Hồ Dynasty', 'Hồ dynasty'],
    commonsQueries: ['Citadel of the Ho Dynasty'],
  },
  {
    slug: 'khoi-nghia-lam-son-va-nha-le-so-1418-1428',
    topicSlug: 'khoi-nghia-lam-son',
    wikiTitles: ['Khởi nghĩa Lam Sơn', 'Lê Thái Tổ', 'Lam Kinh'],
    enWikiTitles: ['Lam Sơn uprising', 'Lê Lợi'],
    commonsQueries: ['Lam Kinh Thanh Hoa', 'Le Loi statue Hanoi'],
  },
  {
    slug: 'vu-an-le-chi-vien-1442',
    topicSlug: 'the-che-kinh-te-van-hoa-le-so',
    wikiTitles: ['Nguyễn Trãi', 'Vụ án Lệ Chi viên', 'Côn Sơn'],
    enWikiTitles: ['Nguyễn Trãi', 'Lệ Chi viên'],
    commonsQueries: ['Con Son Hai Duong', 'Nguyen Trai temple'],
  },
  {
    slug: 'mac-dang-dung-lap-nha-mac-nam-bac-trieu-1527',
    topicSlug: 'nha-mac-nam-bac-trieu',
    wikiTitles: ['Nhà Mạc', 'Mạc Thái Tổ', 'Thành nhà Mạc (Lạng Sơn)'],
    enWikiTitles: ['Mạc dynasty', 'Mạc Đăng Dung'],
    commonsQueries: ['Mac dynasty Lang Son', 'Mac pottery Vietnam'],
  },
  {
    slug: 'trinh-nguyen-phan-tranh-1627-1672',
    topicSlug: 'dang-ngoai-dang-trong',
    wikiTitles: ['Trịnh – Nguyễn phân tranh', 'Lũy Thầy', 'Phố cổ Hội An', 'Quảng Bình Quan'],
    enWikiTitles: ['Trịnh–Nguyễn War', 'Nguyễn lords'],
    commonsQueries: ['Quang Binh Gate Dong Hoi', 'Hoi An ancient town'],
  },
  {
    slug: 'khoi-nghia-tay-son-va-quang-trung-1771-1788',
    topicSlug: 'nha-tay-son',
    wikiTitles: ['Nhà Tây Sơn', 'Nguyễn Huệ', 'Bảo tàng Quang Trung', 'Gò Đống Đa'],
    enWikiTitles: ['Tây Sơn dynasty', 'Quang Trung'],
    commonsQueries: ['Quang Trung Museum', 'Quang Trung statue Dong Da'],
  },

  // ===== PART 3: Nguyễn → 1950 (8 bài) =====
  {
    slug: 'gia-long-lap-nha-nguyen-quoc-hieu-viet-nam-1802-1804',
    topicSlug: 'trieu-nguyen',
    wikiTitles: ['Gia Long', 'Lăng Gia Long', 'Kinh thành Huế', 'Ngọ Môn'],
    enWikiTitles: ['Gia Long', 'Imperial City of Huế'],
    commonsQueries: ['Tomb of Gia Long', 'Meridian Gate Hue'],
  },
  {
    slug: 'minh-mang-cai-cach-quoc-hieu-dai-nam-1839',
    topicSlug: 'trieu-nguyen',
    wikiTitles: ['Minh Mạng', 'Lăng Minh Mạng', 'Cửu đỉnh (nhà Nguyễn)'],
    enWikiTitles: ['Minh Mạng', 'Tomb of Minh Mạng'],
    commonsQueries: ['Tomb of Minh Mang', 'Nine Dynastic Urns Hue'],
  },
  {
    slug: 'phap-no-sung-da-nang-1858-nam-ky-luc-tinh-1867',
    topicSlug: 'khang-chien-chong-phap-1858-1896',
    wikiTitles: ['Chiến tranh Pháp–Đại Nam', 'Thành Điện Hải', 'Nam Kỳ Lục tỉnh'],
    enWikiTitles: ['Cochinchina Campaign', 'Siege of Tourane'],
    commonsQueries: ['Tourane 1858', 'Siege of Saigon'],
  },
  {
    slug: 'hoa-uoc-giap-than-patenotre-1884',
    topicSlug: 'khang-chien-chong-phap-1858-1896',
    wikiTitles: ['Hòa ước Giáp Thân (1884)', 'Hàm Nghi', 'Liên bang Đông Dương'],
    enWikiTitles: ['Treaty of Huế (1884)', 'French Indochina'],
    commonsQueries: ['French Indochina', 'Ham Nghi'],
  },
  {
    slug: 'thanh-lap-dang-cong-san-viet-nam-3-2-1930',
    topicSlug: 'phong-trao-dan-toc-1919-1930',
    wikiTitles: ['Đảng Cộng sản Việt Nam', 'Nguyễn Ái Quốc', 'Hồ Chí Minh'],
    enWikiTitles: ['Communist Party of Vietnam', 'Ho Chi Minh'],
    commonsQueries: ['Ho Chi Minh 1920', 'Nguyen Ai Quoc Paris'],
  },
  {
    slug: 'tong-tuyen-cu-va-hien-phap-1946',
    topicSlug: 'bao-ve-chinh-quyen-1945-1950',
    wikiTitles: ['Bầu cử Quốc hội Việt Nam khóa I', 'Nhà hát Lớn Hà Nội', 'Quảng trường Ba Đình'],
    enWikiTitles: ['1946 North Vietnamese legislative election', 'Hanoi Opera House'],
    commonsQueries: ['Hanoi Opera House', 'Ba Dinh Square'],
  },
  {
    slug: 'toan-quoc-khang-chien-19-12-1946',
    topicSlug: 'bao-ve-chinh-quyen-1945-1950',
    wikiTitles: ['Toàn quốc kháng chiến', 'Trận Hà Nội 1946', 'Cầu Long Biên'],
    enWikiTitles: ['Battle of Hanoi (1946)', 'First Indochina War'],
    commonsQueries: ['Long Bien Bridge', 'First Indochina War 1946'],
  },
  {
    slug: 'chien-dich-bien-gioi-thu-dong-1950',
    topicSlug: 'bao-ve-chinh-quyen-1945-1950',
    wikiTitles: ['Chiến dịch Biên giới', 'Cao Bằng', 'Lạng Sơn'],
    enWikiTitles: ['Battle of Route Coloniale 4', 'Ho Chi Minh Border Campaign'],
    commonsQueries: ['Cao Bang Vietnam mountains', 'Dong Khe Cao Bang'],
  },

  // ===== PART 4: 1954 → 1976 (8 bài) =====
  {
    slug: 'hiep-dinh-geneve-20-7-1954',
    topicSlug: 'khang-chien-chong-phap-1945-1954',
    wikiTitles: ['Hiệp định Genève, 1954', 'Cầu Hiền Lương', 'Vĩ tuyến 17'],
    enWikiTitles: ['1954 Geneva Conference', 'Hien Luong Bridge'],
    commonsQueries: ['Hien Luong Bridge', 'Geneva Conference 1954'],
  },
  {
    slug: 'phong-trao-dong-khoi-1959-1960',
    topicSlug: 'xay-dung-mien-bac-dong-khoi-1954-1965',
    wikiTitles: ['Phong trào Đồng khởi', 'Nguyễn Thị Định', 'Bến Tre'],
    enWikiTitles: ['Nguyễn Thị Định', 'Bến Tre'],
    commonsQueries: ['Ben Tre Vietnam', 'Mekong Delta coconut Vietnam'],
  },
  {
    slug: 'tong-tien-cong-tet-mau-than-1968',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    wikiTitles: ['Sự kiện Tết Mậu Thân', 'Trận Huế (1968)', 'Trận Khe Sanh'],
    enWikiTitles: ['Tet Offensive', 'Battle of Huế'],
    commonsQueries: ['Tet Offensive 1968', 'Battle of Hue 1968'],
  },
  {
    slug: 'dien-bien-phu-tren-khong-12-1972',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    wikiTitles: ['Chiến dịch Điện Biên Phủ trên không', 'Hồ Hữu Tiệp', 'Bảo tàng Chiến thắng B-52'],
    enWikiTitles: ['Operation Linebacker II', 'B-52 Hanoi'],
    commonsQueries: ['Operation Linebacker II', 'Huu Tiep Lake B-52'],
  },
  {
    slug: 'hiep-dinh-paris-27-1-1973',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    wikiTitles: ['Hiệp định Paris 1973', 'Nguyễn Thị Bình', 'Lê Đức Thọ'],
    enWikiTitles: ['Paris Peace Accords', 'Lê Đức Thọ'],
    commonsQueries: ['Paris Peace Accords 1973'],
  },
  {
    slug: 'hai-chien-hoang-sa-19-1-1974',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    wikiTitles: ['Hải chiến Hoàng Sa 1974', 'Quần đảo Hoàng Sa'],
    enWikiTitles: ['Battle of the Paracel Islands', 'Paracel Islands'],
    commonsQueries: ['Paracel Islands'],
  },
  {
    slug: 'chien-dich-ho-chi-minh-30-4-1975',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    wikiTitles: ['Chiến dịch Hồ Chí Minh', 'Sự kiện 30 tháng 4 năm 1975', 'Dinh Độc Lập'],
    enWikiTitles: ['Fall of Saigon', 'Independence Palace'],
    commonsQueries: ['Independence Palace Ho Chi Minh City', 'Tank 390 Independence Palace'],
  },
  {
    slug: 'tai-thong-nhat-nuoc-chxhcn-viet-nam-2-7-1976',
    topicSlug: 'thong-nhat-bao-ve-to-quoc-1975-1986',
    wikiTitles: ['Việt Nam', 'Bầu cử Quốc hội Việt Nam khóa VI', 'Nhà Quốc hội Việt Nam'],
    enWikiTitles: ['National Assembly of Vietnam', 'Ba Đình Square'],
    commonsQueries: ['Ba Dinh Square Hanoi', 'National Assembly Hanoi'],
  },

  // ===== PART 5: 1977 → 2025 (6 bài) =====
  {
    slug: 'viet-nam-gia-nhap-lien-hop-quoc-20-9-1977',
    topicSlug: 'thong-nhat-bao-ve-to-quoc-1975-1986',
    wikiTitles: ['Việt Nam và Liên Hợp Quốc', 'Liên Hợp Quốc'],
    enWikiTitles: ['Vietnam and the United Nations', 'United Nations Headquarters'],
    commonsQueries: ['United Nations General Assembly hall', 'United Nations Headquarters New York'],
  },
  {
    slug: 'cong-cuoc-doi-moi-dai-hoi-vi-1986',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    wikiTitles: ['Đổi Mới', 'Nguyễn Văn Linh', 'Nhà máy thủy điện Hòa Bình'],
    enWikiTitles: ['Đổi Mới', 'Hòa Bình Dam'],
    commonsQueries: ['Hoa Binh Dam', 'Ho Chi Minh City skyline'],
  },
  {
    slug: 'binh-thuong-hoa-quan-he-viet-trung-1991',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    wikiTitles: ['Quan hệ Trung Quốc – Việt Nam', 'Cửa khẩu Hữu Nghị'],
    enWikiTitles: ['China–Vietnam relations', 'Friendship Pass'],
    commonsQueries: ['Friendship Pass Lang Son', 'Great Hall of the People Beijing'],
  },
  {
    slug: 'viet-nam-gia-nhap-apec-1998-va-wto-2007',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    wikiTitles: ['APEC Việt Nam 2017', 'APEC Việt Nam 2006', 'Tổ chức Thương mại Thế giới'],
    enWikiTitles: ['APEC Vietnam 2017', 'World Trade Organization'],
    commonsQueries: ['World Trade Organization Geneva', 'APEC 2017 Da Nang'],
  },
  {
    slug: 'hien-phap-2013-va-su-kien-hai-duong-981-2014',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    wikiTitles: ['Nhà Quốc hội Việt Nam', 'Vụ hạ giàn khoan Hải Dương 981', 'Cảnh sát biển Việt Nam'],
    enWikiTitles: ['Hai Yang Shi You 981 standoff', 'Vietnam Coast Guard'],
    commonsQueries: ['Vietnam Coast Guard', 'National Assembly building Hanoi'],
  },
  {
    slug: 'viet-nam-vuot-qua-covid-19-va-cai-cach-hanh-chinh-2025',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    wikiTitles: ['Đại dịch COVID-19 tại Việt Nam', 'Huế', 'Đường sắt đô thị Hà Nội'],
    enWikiTitles: ['COVID-19 pandemic in Vietnam', 'Huế'],
    commonsQueries: ['Hue Vietnam Imperial City', 'Landmark 81 Ho Chi Minh City', 'Hanoi Metro Cat Linh'],
  },
];

function isGoodImageTitle(title) {
  if (!title) return false;
  const lower = title.toLowerCase();
  if (!/\.(jpe?g|png|webp)$/i.test(lower)) return false;
  if (BAD_NAME_RE.test(title)) return false;
  return true;
}

function normalizeCaptionFromTitle(filename) {
  return filename
    .replace(/^File:/i, '')
    .replace(/^Tập tin:/i, '')
    .replace(/\.(jpe?g|png|webp)$/i, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchJson(url, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: ctrl.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function getWikiImages(lang, title) {
  const api = `https://${lang}.wikipedia.org/w/api.php`;
  const url = `${api}?action=query&format=json&redirects=1&titles=${encodeURIComponent(title)}&prop=pageimages|images&pithumbsize=1280&imlimit=25`;
  const data = await fetchJson(url);
  if (!data?.query?.pages) return [];
  const results = [];
  const fileTitles = [];
  for (const p of Object.values(data.query.pages)) {
    if (
      p.thumbnail?.source &&
      (p.thumbnail.width ?? 0) >= MIN_WIDTH &&
      !isBadFileUrl(p.thumbnail.source) &&
      !/\.svg(\?|$)/i.test(p.thumbnail.source)
    ) {
      results.push({
        url: p.thumbnail.source.split('?')[0],
        title: p.title || title,
        caption: `Tư liệu minh họa: ${p.title || title}`,
        credit: `Wikipedia (${lang.toUpperCase()}) / Wikimedia Commons`,
        source: `wiki-${lang}-lead`,
      });
    }
    for (const im of p.images ?? []) {
      if (isGoodImageTitle(im.title)) fileTitles.push(im.title);
    }
  }
  if (fileTitles.length > 0) {
    const batch = fileTitles.slice(0, 14).join('|');
    const infoUrl = `${api}?action=query&format=json&titles=${encodeURIComponent(batch)}&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1280`;
    const info = await fetchJson(infoUrl);
    for (const p of Object.values(info?.query?.pages ?? {})) {
      const ii = p.imageinfo?.[0];
      if (!ii) continue;
      if (!/^image\/(jpeg|png|webp)$/i.test(ii.mime ?? '')) continue;
      if ((ii.width ?? 0) < MIN_WIDTH || (ii.height ?? 0) < 260) continue;
      const ratio = ii.width / ii.height;
      if (ratio > 3.2 || ratio < 0.42) continue;
      const thumbUrl = (ii.thumburl || ii.url || '').split('?')[0];
      if (!thumbUrl || isBadFileUrl(thumbUrl)) continue;
      results.push({
        url: thumbUrl,
        title: normalizeCaptionFromTitle(p.title || ''),
        caption: normalizeCaptionFromTitle(p.title || ''),
        credit: 'Wikimedia Commons',
        source: `wiki-${lang}-file`,
      });
    }
  }
  return results;
}

async function searchCommonsImages(query) {
  const api = 'https://commons.wikimedia.org/w/api.php';
  const url = `${api}?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(query)}&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1280`;
  const data = await fetchJson(url);
  if (!data?.query?.pages) return [];
  const results = [];
  for (const p of Object.values(data.query.pages)) {
    if (!isGoodImageTitle(p.title)) continue;
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    if (!/^image\/(jpeg|png|webp)$/i.test(ii.mime ?? '')) continue;
    if ((ii.width ?? 0) < MIN_WIDTH || (ii.height ?? 0) < 260) continue;
    const ratio = ii.width / ii.height;
    if (ratio > 3.2 || ratio < 0.42) continue;
    const thumbUrl = (ii.thumburl || ii.url || '').split('?')[0];
    if (!thumbUrl || isBadFileUrl(thumbUrl)) continue;
    results.push({
      url: thumbUrl,
      title: normalizeCaptionFromTitle(p.title || ''),
      caption: normalizeCaptionFromTitle(p.title || ''),
      credit: 'Wikimedia Commons',
      source: 'commons-search',
    });
  }
  return results;
}

async function loadSameTopicDbImages(client, topicSlug) {
  const res = await client.query(
    `SELECT title, cover_image_url, date_text FROM articles WHERE status='PUBLISHED' AND cover_image_url IS NOT NULL AND topic_id = (SELECT id FROM topics WHERE slug = $1 LIMIT 1) LIMIT 30`,
    [topicSlug],
  );
  const out = [];
  for (const row of res.rows) {
    const u = (row.cover_image_url || '').split('?')[0];
    if (!u || !/\.(jpe?g|png|webp)$/i.test(u) || isBadFileUrl(u)) continue;
    out.push({
      url: u,
      title: row.title,
      caption: row.title,
      credit: 'Kho tư liệu HISGO / Wikimedia Commons',
      yearLabel: row.date_text || undefined,
      source: 'db-topic',
    });
  }
  return out;
}

async function checkImageAlive(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 9000);
  try {
    let res = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': USER_AGENT },
      redirect: 'follow',
      signal: ctrl.signal,
    });
    if (res.status === 405 || res.status === 403 || res.status === 400) {
      res = await fetch(url, {
        method: 'GET',
        headers: { 'User-Agent': USER_AGENT, Range: 'bytes=0-1023' },
        redirect: 'follow',
        signal: ctrl.signal,
      });
    }
    const ct = res.headers.get('content-type') || '';
    return (res.status === 200 || res.status === 206 || res.status === 304) && ct.startsWith('image/');
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

async function main() {
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const onlySlugs = onlyArg
    ? new Set(
        onlyArg
          .slice('--only='.length)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      )
    : null;

  const targetSpecs = onlySlugs
    ? ARTICLE_IMAGE_SPECS.filter((s) => onlySlugs.has(s.slug))
    : ARTICLE_IMAGE_SPECS;

  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  const existing = fs.existsSync(OUT_FILE)
    ? JSON.parse(fs.readFileSync(OUT_FILE, 'utf-8'))
    : {};
  const output = { ...existing };
  const aliveCache = new Map();

  async function verify(url) {
    if (aliveCache.has(url)) return aliveCache.get(url);
    const ok = await checkImageAlive(url);
    aliveCache.set(url, ok);
    return ok;
  }

  for (let idx = 0; idx < targetSpecs.length; idx++) {
    const spec = targetSpecs[idx];
    const prev = existing[spec.slug];
    if (Array.isArray(prev) && prev.length >= MIN_IMAGES_PER_ARTICLE) {
      output[spec.slug] = prev;
      console.log(`[${idx + 1}/${targetSpecs.length}] SKIP cached (${prev.length}) ${spec.slug}`);
      continue;
    }

    const candidates = [];
    for (const wt of spec.wikiTitles ?? []) {
      candidates.push(...(await getWikiImages('vi', wt)));
    }
    for (const wt of spec.enWikiTitles ?? []) {
      candidates.push(...(await getWikiImages('en', wt)));
    }
    for (const cq of spec.commonsQueries ?? []) {
      candidates.push(...(await searchCommonsImages(cq)));
    }

    const seen = new Set();
    const unique = [];
    for (const c of candidates) {
      const u = (c.url || '').trim();
      if (!u || seen.has(u) || !u.startsWith('https://')) continue;
      seen.add(u);
      unique.push({ ...c, url: u });
    }

    const verified = [];
    for (let i = 0; i < unique.length && verified.length < TARGET_IMAGES_PER_ARTICLE; i += 4) {
      const batch = unique.slice(i, i + 4);
      const checks = await Promise.all(batch.map((item) => verify(item.url)));
      for (let j = 0; j < batch.length; j++) {
        if (checks[j] && verified.length < TARGET_IMAGES_PER_ARTICLE) {
          verified.push(batch[j]);
        }
      }
    }

    // Dự phòng DB CHỈ khi chưa đủ 4 ảnh từ Wiki/Commons (chỉ cùng topic_slug!)
    if (verified.length < MIN_IMAGES_PER_ARTICLE) {
      const dbImgs = await loadSameTopicDbImages(client, spec.topicSlug);
      for (const item of dbImgs) {
        if (verified.length >= TARGET_IMAGES_PER_ARTICLE) break;
        if (seen.has(item.url)) continue;
        seen.add(item.url);
        if (await verify(item.url)) verified.push(item);
      }
    }

    output[spec.slug] = verified;
    console.log(`[${idx + 1}/${targetSpecs.length}] OK (${verified.length}/${TARGET_IMAGES_PER_ARTICLE}) ${spec.slug} | ${verified.map((v) => v.source).join(',')}`);
    // Flush incrementally so progress is never lost
    fs.writeFileSync(OUT_FILE, JSON.stringify(output, null, 2), 'utf-8');
  }

  await client.end();
  const counts = targetSpecs.map((s) => [s.slug, (output[s.slug] ?? []).length]);
  const low = counts.filter(([, n]) => n < MIN_IMAGES_PER_ARTICLE);
  const totalImgs = counts.reduce((s, [, n]) => s + n, 0);
  console.log(`\nDONE: ${counts.length} target articles, ${totalImgs} verified images. Total saved articles: ${Object.keys(output).length}`);
  if (low.length > 0) console.log('WARNING low (<4):', low);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
