import {
  CalloutBoxStyle,
  CalloutVariant,
  calloutBlock,
  dividerBlock,
  faqBlock,
  headingBlock,
  quoteBlock,
  RowFrameStyle,
  RowLayoutPresetId,
  sectionRow2Col,
  textBlock,
  type AnyBlock,
} from '../vn-timeline/block-builders';

export interface LocalCultureChildCategorySeed {
  readonly slug: string;
  readonly parentSlug: string;
  readonly name: string;
  readonly description: string;
  readonly icon: string;
  readonly displayOrder: number;
}

export interface ProvinceShowcaseArticleSeed {
  readonly slug: string;
  readonly provinceSlug: string;
  readonly categorySlug: string;
  readonly title: string;
  readonly summary: string;
  readonly startYear: number | null;
  readonly endYear: number | null;
  readonly dateText: string | null;
  readonly coverImageUrl: string;
  readonly coverCaption: string;
  readonly metadata: {
    readonly aliases: string[];
    readonly sources: string[];
  };
  readonly contentBlocks: AnyBlock[];
}

/**
 * Chỉ bổ sung DUY NHẤT 1 chuyên mục con mới thuộc đúng phạm vi Sử học
 * (theo chuyên đề GDPT 2018: Sử học với công tác bảo tồn và phát huy giá trị di sản văn hóa).
 * Các bài lễ hội/tín ngưỡng lịch sử → `to-chuc-xa-hoi` (sẵn có).
 * Các bài làng nghề thủ công trong lịch sử → `kinh-te-thuong-mai` (sẵn có).
 */
export const LOCAL_CULTURE_CHILD_CATEGORIES: readonly LocalCultureChildCategorySeed[] = [
  {
    slug: 'di-san-unesco',
    parentSlug: 'van-hoa-khao-co',
    name: 'Di sản Văn hóa & UNESCO',
    description:
      'Các di sản vật thể, phi vật thể, di tích quốc gia đặc biệt và danh hiệu UNESCO của Việt Nam.',
    icon: 'Landmark',
    displayOrder: 6,
  },
];

export const DEPRECATED_LOCAL_CATEGORY_SLUGS: readonly string[] = [
  'phong-tuc-le-hoi',
  'lang-nghe-am-thuc',
];

export const DEPRECATED_LOCAL_ARTICLE_SLUGS: readonly string[] = [
  'lang-nghe-truyen-thong-va-am-thuc-bac-ninh',
  'lang-nghe-my-nghe-va-am-thuc-co-do-hue',
  'lang-nghe-truyen-thong-va-am-thuc-tp-ho-chi-minh',
];

const SHOWCASE_COVERS = {
  BAC_NINH_HERITAGE:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/%C4%90%E1%BB%81n_th%E1%BB%9D_%C4%90inh_Ti%C3%AAn_Ho%C3%A0ng_%C4%91%E1%BA%BF.jpg/1280px-%C4%90%E1%BB%81n_th%E1%BB%9D_%C4%90inh_Ti%C3%AAn_Ho%C3%A0ng_%C4%91%E1%BA%BF.jpg',
  BAC_NINH_FESTIVAL:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/Codohoalu1-Model.jpg/1280px-Codohoalu1-Model.jpg',
  BAC_NINH_CRAFT:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Th%C4%83ng_Long_Imperial_Citadel%2C_Hanoi_%2845410691305%29.jpg/1280px-Th%C4%83ng_Long_Imperial_Citadel%2C_Hanoi_%2845410691305%29.jpg',
  HUE_CITADEL:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Hu%E1%BA%BF_%282024%29_-_Meridian_Gate_-_Ng%E1%BB%8D_M%C3%B4n_%28Ho%C3%A0ng_th%C3%A0nh_Hu%E1%BA%BF%29_-_img_02.jpg/1280px-Hu%E1%BA%BF_%282024%29_-_Meridian_Gate_-_Ng%E1%BB%8D_M%C3%B4n_%28Ho%C3%A0ng_th%C3%A0nh_Hu%E1%BA%BF%29_-_img_02.jpg',
  HUE_FESTIVAL:
    'https://upload.wikimedia.org/wikipedia/commons/f/f1/B%C3%AAn_trong_%C4%91i%E1%BB%87n_Th%C3%A1i_H%C3%B2a%281%29.jpg',
  HUE_CUISINE:
    'https://upload.wikimedia.org/wikipedia/commons/c/ca/Vua_Tu_Duc.jpg',
  HCM_HERITAGE:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/T%C6%B0%E1%BB%A3ng_%C4%90inh_B%E1%BB%99_L%C4%A9nh_t%E1%BA%A1i_C%C3%B4ng_vi%C3%AAn_Tao_%C4%90%C3%A0n%2C_th%C3%A1ng_12_n%C4%83m_2021_%281%29.jpg/1280px-T%C6%B0%E1%BB%A3ng_%C4%90inh_B%E1%BB%99_L%C4%A9nh_t%E1%BA%A1i_C%C3%B4ng_vi%C3%AAn_Tao_%C4%90%C3%A0n%2C_th%C3%A1ng_12_n%C4%83m_2021_%281%29.jpg',
  HCM_FESTIVAL:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/B%E1%BA%A3o_t%C3%A0ng_LsTP%2C_C%E1%BB%95_v%E1%BA%ADt_%C3%93c_Eo_%28%C4%91%E1%BB%93_%C4%91%E1%BA%A5t_nung%2C_n%E1%BA%AFp_%C4%91%E1%BA%ADy%29_%282%29.jpg/1280px-B%E1%BA%A3o_t%C3%A0ng_LsTP%2C_C%E1%BB%95_v%E1%BA%ADt_%C3%93c_Eo_%28%C4%91%E1%BB%93_%C4%91%E1%BA%A5t_nung%2C_n%E1%BA%AFp_%C4%91%E1%BA%ADy%29_%282%29.jpg',
  HCM_CRAFT:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/An36_Dinh_Bo_Linh_Thai_Binh_%2812537160424%29.jpg/1280px-An36_Dinh_Bo_Linh_Thai_Binh_%2812537160424%29.jpg',
} as const;

function buildShowcaseBlocks(params: {
  prefix: string;
  noteTitle: string;
  noteContent: string;
  factsHtml: string;
  leadHtml: string;
  sections: Array<{ heading: string; html: string }>;
  quoteText: string;
  quoteAuthor: string;
  quoteSource: string;
  faqs: Array<{ question: string; answer: string }>;
}): AnyBlock[] {
  const p = params.prefix;
  const blocks: AnyBlock[] = [
    calloutBlock(
      `${p}-note`,
      params.noteTitle,
      params.noteContent,
      CalloutVariant.HISTORICAL_NOTE,
      CalloutBoxStyle.LEFT_ACCENT,
    ),
    sectionRow2Col(
      `${p}-top`,
      RowLayoutPresetId.MAGAZINE_4_8,
      [
        calloutBlock(
          `${p}-facts`,
          'Điểm nhấn địa phương',
          params.factsHtml,
          CalloutVariant.INFO,
          CalloutBoxStyle.HEADER_BAR,
        ),
      ],
      [textBlock(`${p}-lead`, params.leadHtml)],
      { frameStyle: RowFrameStyle.NONE },
    ),
  ];

  params.sections.forEach((sec, idx) => {
    blocks.push(headingBlock(`${p}-h-${idx + 1}`, 2, sec.heading));
    blocks.push(textBlock(`${p}-t-${idx + 1}`, sec.html));
  });

  blocks.push(quoteBlock(`${p}-quote`, params.quoteText, params.quoteAuthor, params.quoteSource));
  blocks.push(dividerBlock(`${p}-div`));
  blocks.push(
    faqBlock(
      `${p}-faq`,
      'Câu hỏi ôn tập & mở rộng',
      params.faqs.map((f, i) => ({
        id: `${p}-faq-${i + 1}`,
        question: f.question,
        answer: f.answer,
      })),
    ),
  );
  return blocks;
}

/**
 * 9 bài viết mẫu chuẩn Sử học (0 AI) cho 3 tỉnh/thành đại diện Bắc – Trung – Nam:
 *   - #222 Bắc Ninh (Bắc Bộ)
 *   - #229 Huế (Trung Bộ)
 *   - #236 TP. Hồ Chí Minh (Nam Bộ)
 * Mỗi tỉnh gồm 3 mảng đúng phạm vi Lịch sử:
 *   1. Di sản Văn hóa & UNESCO (`di-san-unesco` — có niên đại ghi danh rõ)
 *   2. Lễ hội, tín ngưỡng & tổ chức xã hội (`to-chuc-xa-hoi` sẵn có — `startYear: null`)
 *   3. Làng nghề thủ công & kinh tế truyền thống (`kinh-te-thuong-mai` sẵn có — `startYear: null`)
 */
export const PROVINCE_SHOWCASE_ARTICLES: readonly ProvinceShowcaseArticleSeed[] = [
  // =========================================================================
  // #222 BẮC NINH (+Bắc Giang) — 3 bài trọn vẹn
  // =========================================================================
  {
    slug: 'di-san-quan-ho-va-tranh-dong-ho-bac-ninh',
    provinceSlug: 'lich-su-bac-ninh',
    categorySlug: 'di-san-unesco',
    title: 'Dân ca Quan họ Bắc Ninh và Nghề làm tranh dân gian Đông Hồ trong kho tàng di sản UNESCO',
    summary:
      'Hồ sơ di sản kép của vùng đất Kinh Bắc: hành trình từ nghệ thuật hát giao duyên Quan họ (UNESCO 2009) đến nghề làm tranh dân gian Đông Hồ (UNESCO 2025) và không gian bảo tồn đương đại.',
    startYear: 2009,
    endYear: 2025,
    dateText: '2009 – 2025',
    coverImageUrl: SHOWCASE_COVERS.BAC_NINH_HERITAGE,
    coverCaption: 'Không gian kiến trúc – tín ngưỡng cổ kính lưu giữ hồn cốt di sản Kinh Bắc.',
    metadata: {
      aliases: ['Quan họ Bắc Ninh UNESCO', 'Tranh Đông Hồ UNESCO 2025'],
      sources: [
        'Cổng thông tin điện tử tỉnh Bắc Ninh',
        'UNESCO Intangible Cultural Heritage Lists (2009, 2025)',
      ],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'bn-unesco',
      noteTitle: 'Tư liệu Giáo dục địa phương — Bắc Ninh (sau sáp nhập 2025)',
      noteContent:
        'Bài viết phân biệt rõ hai mốc ghi danh quốc tế lớn của quê hương Kinh Bắc: Dân ca Quan họ (2009) và Nghề làm tranh dân gian Đông Hồ (2025).',
      factsHtml:
        '<ul><li><strong>Quan họ Bắc Ninh:</strong> Ghi danh UNESCO 30/9/2009 (Đại diện của nhân loại).</li><li><strong>Tranh Đông Hồ:</strong> Ghi danh UNESCO 2025 (Cần bảo vệ khẩn cấp).</li><li><strong>Không gian gốc:</strong> Làng Quan họ ven sông Cầu &amp; làng Đông Hồ bên sông Đuống.</li></ul>',
      leadHtml:
        '<p>Hiếm vùng đất nào ở Việt Nam kết tinh dày đặc cả di sản diễn xướng lẫn nghệ thuật tạo hình dân gian như Bắc Ninh – Kinh Bắc. Hai di sản <strong>Dân ca Quan họ</strong> và <strong>Tranh dân gian Đông Hồ</strong> không chỉ có giá trị thẩm mỹ độc đáo mà còn lưu giữ trọn vẹn ứng xử cộng đồng, đạo hiếu và ước vọng no ấm của cư dân lúa nước châu thổ sông Hồng.</p>',
      sections: [
        {
          heading: '1. Dân ca Quan họ Bắc Ninh — nghệ thuật giao duyên mực thước',
          html: '<p>Quan họ hình thành và phát triển mạnh ở các làng ven sông Cầu (thuộc cả Bắc Ninh và Bắc Giang cũ), nổi bật bởi cấu trúc <strong>hát đối đáp</strong> giữa các cặp liền anh (áo the khăn xếp) và liền chị (áo mớ ba mớ bảy, nón ba tầm quai thao). Với hàng trăm làn điệu cổ chia thành giọng lề lối, giọng vặt và giọng giã bạn, Quan họ tôn vinh sự tinh tế “vang – rền – nền – nảy” cùng văn hóa kết chạ nghĩa tình giữa các làng quê.</p>',
        },
        {
          heading: '2. Nghề làm tranh dân gian Đông Hồ — sắc màu thiên nhiên bên sông Đuống',
          html: '<p>Tranh Đông Hồ nổi tiếng với chất liệu hoàn toàn từ tự nhiên: <strong>giấy điệp</strong> quét bột vỏ sò điệp lấp lánh, màu đen từ than lá tre, vàng từ hoa hòe, xanh từ lá chàm, đỏ từ sỏi son. Mỗi bức tranh như <em>Đám cưới chuột</em>, <em>Lợn đàn</em>, <em>Gà đại cát</em> hay <em>Vinh hoa – Phú quý</em> đều được in khắc ván gỗ thủ công, phản ánh hóm hỉnh và sâu sắc đời sống nông thôn Việt Nam.</p>',
        },
        {
          heading: '3. Bảo tồn di sản gắn với giáo dục thế hệ trẻ',
          html: '<p>Sau khi Bắc Giang và Bắc Ninh hợp nhất năm 2025, không gian các làng Quan họ cổ ven đôi bờ sông Cầu được kết nối thống nhất trở lại. Nhiều trường học, câu lạc bộ Quan họ măng non và xưởng trải nghiệm in tranh Đông Hồ đã giúp học sinh trực tiếp tiếp xúc, giữ lửa di sản thay vì chỉ nhìn qua sách vở.</p>',
        },
      ],
      quoteText: 'Người ơi người ở đừng về…',
      quoteAuthor: 'Làn điệu Quan họ cổ Bắc Ninh',
      quoteSource: 'Di sản văn hóa phi vật thể đại diện của nhân loại (UNESCO, 2009)',
      faqs: [
        {
          question: 'Tranh Đông Hồ được UNESCO ghi danh ở danh sách nào năm 2025?',
          answer: 'Danh sách Di sản văn hóa phi vật thể cần bảo vệ khẩn cấp nhằm khuyến khích bảo tồn kỹ thuật khắc ván và pha màu tự nhiên truyền thống.',
        },
        {
          question: 'Nét đặc trưng nhất của trang phục liền anh, liền chị Quan họ là gì?',
          answer: 'Liền anh mặc áo dài the thâm, khăn xếp, quần trắng; liền chị duyên dáng trong áo tứ thân/mớ ba mớ bảy, yếm thắm, khăn mỏ quạ và nón quai thao.',
        },
      ],
    }),
  },
  {
    slug: 'le-hoi-lim-va-phong-tuc-vung-kinh-bac',
    provinceSlug: 'lich-su-bac-ninh',
    categorySlug: 'to-chuc-xa-hoi',
    title: 'Hội Lim, tín ngưỡng Tứ Pháp và phong tục văn hóa làng xã vùng Kinh Bắc',
    summary:
      'Bài viết chuyên đề phi niên đại giới thiệu không gian hội Lim mùa xuân, tín ngưỡng thờ Tứ Pháp ở Luy Lâu, tục kết chạ và nếp sống lễ nghĩa của cư dân Kinh Bắc.',
    startYear: null,
    endYear: null,
    dateText: null,
    coverImageUrl: SHOWCASE_COVERS.BAC_NINH_FESTIVAL,
    coverCaption: 'Không gian hội làng mùa xuân gắn chặt với đình, đền, chùa cổ vùng Bắc Bộ.',
    metadata: {
      aliases: ['Hội Lim Bắc Ninh', 'Tín ngưỡng Tứ Pháp Luy Lâu', 'Tục kết chạ Quan họ'],
      sources: [
        'Tư liệu văn hóa dân gian Kinh Bắc',
        'Ban Quản lý Di tích tỉnh Bắc Ninh',
      ],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'bn-fest',
      noteTitle: 'Nội dung phi niên đại — Không ép gắn vào mốc năm đơn lẻ',
      noteContent:
        'Các lễ hội và tín ngưỡng làng xã hình thành qua nhiều thế kỷ lịch sử cộng đồng, do đó được lưu trong chuyên mục Tổ chức xã hội & Làng xã thuộc Chủ đề Bắc Ninh.',
      factsHtml:
        '<ul><li><strong>Hội chính tiêu biểu:</strong> Hội Lim (13 tháng Giêng), Hội Đền Đô (15/3 âm lịch), Hội chùa Dâu.</li><li><strong>Tín ngưỡng bản địa:</strong> Tứ Pháp (Pháp Vân, Pháp Vũ, Pháp Lôi, Pháp Điện).</li><li><strong>Phong tục đặc trưng:</strong> Tục kết chạ giữa các làng Quan họ.</li></ul>',
      leadHtml:
        '<p>Bước qua rằm tháng Giêng mỗi độ xuân về, vùng đất Bắc Ninh lại bừng sáng trong sắc áo hội làng. Không gian lễ hội Kinh Bắc không chỉ là dịp cầu mưa thuận gió hòa mà còn là trường học tự nhiên về lễ nghĩa, ứng xử thanh lịch và tình làng nghĩa xóm.</p>',
      sections: [
        {
          heading: '1. Hội Lim — ngày hội lớn của vùng Quan họ',
          html: '<p>Diễn ra vào ngày 12–13 tháng Giêng tại vùng đồi Lim, lễ hội bao gồm phần lễ rước trang nghiêm và phần hội rộn ràng với hát Quan họ trên thuyền rồng, tại lán trại, trước sân đình và ngay trong nhà nghệ nhân (“hát canh”). Các trò chơi dân gian như đu tiên, vật truyền thống, tổ tôm điếm và cờ người góp phần tái hiện sinh khí làng quê Việt xưa.</p>',
        },
        {
          heading: '2. Tín ngưỡng Tứ Pháp ở vùng Luy Lâu cổ',
          html: '<p>Ngay từ đầu Công nguyên, khi Phật giáo Ấn Độ truyền vào trung tâm hành chính Giao Châu ở Luy Lâu, cư dân bản địa đã dung hợp tự nhiên với tín ngưỡng nông nghiệp cầu mưa (Mây – Mưa – Sấm – Chớp), tạo nên hệ thống bốn chùa Tứ Pháp (Dâu, Đậu, Tướng, Dàn) tồn tại bền bỉ đến hôm nay.</p>',
        },
        {
          heading: '3. Tục kết chạ — chuẩn mực nghĩa tình sâu nặng',
          html: '<p>Tục <strong>kết chạ</strong> (anh em giữa hai làng) đặt ra quy ước tôn trọng, tương trợ và tuyệt đối không kết hôn giữa nam nữ hai làng đã nhận làm anh em. Nhờ tục kết chạ, mỗi mùa hội đến, làng này mời làng kia sang chơi Quan họ, thết đãi trầu têm cánh phượng và cỗ bàn tinh tươm, nuôi dưỡng nếp sống trọng tình của người Kinh Bắc.</p>',
        },
      ],
      quoteText: 'Ăn trầu không rễ sao cay, hát câu Quan họ sao say lòng người.',
      quoteAuthor: 'Ca dao vùng Kinh Bắc',
      quoteSource: 'Văn hóa giao tiếp cộng đồng làng xã Bắc Ninh',
      faqs: [
        {
          question: 'Tứ Pháp trong tín ngưỡng vùng Dâu – Luy Lâu tượng trưng cho điều gì?',
          answer: 'Bốn hiện tượng tự nhiên quyết định mùa màng lúa nước: Pháp Vân (Mây), Pháp Vũ (Mưa), Pháp Lôi (Sấm) và Pháp Điện (Chớp).',
        },
      ],
    }),
  },
  {
    slug: 'lang-nghe-thu-cong-truyen-thong-bac-ninh',
    provinceSlug: 'lich-su-bac-ninh',
    categorySlug: 'kinh-te-thuong-mai',
    title: 'Làng nghề thủ công truyền thống vùng Bắc Ninh – Kinh Bắc trong lịch sử',
    summary:
      'Khảo cứu lịch sử hình thành và vai trò kinh tế – thương mại của mạng lưới làng nghề trăm tuổi vùng Kinh Bắc: đúc đồng Đại Bái, gốm Phù Lãng, gỗ mỹ nghệ Đồng Kỵ, giấy dó Dương Ổ.',
    startYear: null,
    endYear: null,
    dateText: null,
    coverImageUrl: SHOWCASE_COVERS.BAC_NINH_CRAFT,
    coverCaption: 'Văn hóa thủ công mỹ nghệ truyền thống góp phần nuôi dưỡng đời sống kinh tế châu thổ sông Hồng.',
    metadata: {
      aliases: ['Làng nghề Bắc Ninh', 'Đúc đồng Đại Bái', 'Gốm Phù Lãng'],
      sources: ['Địa chí Bắc Ninh', 'Đại Nam nhất thống chí (quyển tỉnh Bắc Ninh)'],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'bn-craft',
      noteTitle: 'Chuyên đề Lịch sử Kinh tế & Thủ công nghiệp',
      noteContent:
        'Phân tích cấu trúc chuyên môn hóa làng nghề và mạng lưới giao thương sông Cầu – sông Đuống của vùng Kinh Bắc trong tiến trình lịch sử.',
      factsHtml:
        '<ul><li><strong>Làng nghề tiêu biểu:</strong> Đồng Đại Bái, gốm Phù Lãng, gỗ Đồng Kỵ, giấy dó Dương Ổ.</li><li><strong>Mạng lưới giao thương:</strong> Chợ Giầu Phù Lưu, bến sông Cầu, sông Đuống, sông Thương.</li></ul>',
      leadHtml:
        '<p>Dọc theo các dòng sông Cầu, sông Đuống và sông Thương là dày đặc những làng nghề thủ công trăm năm tuổi mang tính chuyên môn hóa cao. Trong lịch sử kinh tế Đại Việt, vùng Kinh Bắc không chỉ là đất khoa bảng mà còn là trung tâm tiểu thủ công nghiệp cung ứng vật dụng, đồ thờ và hàng trao đổi khắp đồng bằng Bắc Bộ.</p>',
      sections: [
        {
          heading: '1. Hệ sinh thái làng nghề thủ công lịch sử',
          html: '<ul><li><strong>Đúc gò đồng Đại Bái:</strong> Hình thành từ thời Lý, nổi tiếng với các sản phẩm ấm, mâm, đỉnh đồng và đồ thờ cúng phục vụ cung đình lẫn dân gian.</li><li><strong>Gốm Phù Lãng:</strong> Mang sắc men da lươn ấm áp, nung bằng củi tạo độ loang tự nhiên, phân phối rộng qua đường thủy sông Cầu.</li><li><strong>Đồ gỗ mỹ nghệ Đồng Kỵ:</strong> Kế thừa kỹ thuật chạm trổ truyền thống, sớm tạo dựng mạng lưới thương nhân buôn bán liên vùng.</li><li><strong>Giấy dó Dương Ổ:</strong> Cung ứng giấy bản, giấy sắc cho học đường, in ấn và ghi chép thư tịch cổ.</li></ul>',
        },
        {
          heading: '2. Vai trò kinh tế – xã hội của phường hội thủ công',
          html: '<p>Các phường nghề Kinh Bắc tổ chức nghiêm ngặt theo lệ làng, truyền nghề nội bộ và thờ cúng tổ nghề hàng năm. Sự gắn kết giữa làng nghề với các chợ lớn như <strong>chợ Giầu (Phù Lưu)</strong> giúp hình thành sớm tầng lớp thương nhân – thợ thủ công năng động, đặt nền móng cho công nghiệp hóa địa phương thời hiện đại.</p>',
        },
      ],
      quoteText: 'Nhất nghệ tinh, nhất thân vinh — nghề truyền thống giữ mạch sống bền bỉ cho làng xã Kinh Bắc.',
      quoteAuthor: 'Tổng kết lịch sử kinh tế dân gian Bắc Ninh',
      quoteSource: 'Địa chí Bắc Ninh',
      faqs: [
        {
          question: 'Mạng lưới làng nghề Kinh Bắc xưa phát triển mạnh nhờ lợi thế địa lý nào?',
          answer: 'Nhờ vị trí nằm giữa các trục giao thông thủy huyết mạch (sông Cầu, sông Đuống, sông Thương) nối gần kinh đô Thăng Long và vùng trung du phía Bắc.',
        },
      ],
    }),
  },

  // =========================================================================
  // #229 HUẾ — 3 bài trọn vẹn
  // =========================================================================
  {
    slug: 'quan-the-di-tich-co-do-hue-va-nha-nhac-cung-dinh',
    provinceSlug: 'lich-su-hue',
    categorySlug: 'di-san-unesco',
    title: 'Quần thể Di tích Cố đô Huế và Nhã nhạc cung đình — di sản UNESCO đầu tiên của Việt Nam',
    summary:
      'Khảo cứu giá trị kiến trúc – phong thủy của Kinh thành, Hoàng thành, hệ thống lăng tẩm triều Nguyễn (UNESCO 1993) và nghệ thuật Nhã nhạc cung đình Huế (UNESCO 2003).',
    startYear: 1993,
    endYear: 2003,
    dateText: '1993 – 2003',
    coverImageUrl: SHOWCASE_COVERS.HUE_CITADEL,
    coverCaption: 'Ngọ Môn — cổng chính phía Nam Hoàng thành Huế, đỉnh cao quy hoạch kiến trúc cung đình Việt Nam.',
    metadata: {
      aliases: ['Di sản thế giới Cố đô Huế 1993', 'Nhã nhạc cung đình Huế 2003'],
      sources: [
        'Trung tâm Bảo tồn Di tích Cố đô Huế',
        'UNESCO World Heritage Centre (1993, 2003)',
      ],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'hue-unesco',
      noteTitle: 'Tư liệu Giáo dục địa phương — Thành phố Huế',
      noteContent:
        'Huế trở thành thành phố trực thuộc Trung ương từ ngày 1/1/2025 trên nền tảng một đô thị di sản đặc thù cấp quốc gia.',
      factsHtml:
        '<ul><li><strong>Quần thể Cố đô Huế:</strong> Di sản văn hóa thế giới đầu tiên của VN (11/12/1993).</li><li><strong>Nhã nhạc cung đình Huế:</strong> Ghi danh UNESCO 7/11/2003.</li><li><strong>Kinh đô:</strong> Triều Tây Sơn &amp; 13 đời vua Nguyễn (1802–1945).</li></ul>',
      leadHtml:
        '<p>Trải dọc đôi bờ sông Hương hiền hòa, <strong>Quần thể Di tích Cố đô Huế</strong> là minh chứng sinh động nhất cho sự giao thoa giữa kiến trúc quân sự Vauban phương Tây với triết lý phong thủy “tiền án – hậu chẩm – tả thanh long – hữu bạch hổ” của phương Đông.</p>',
      sections: [
        {
          heading: '1. Kiến trúc ba vòng thành và hệ thống lăng tẩm',
          html: '<p>Cố đô gồm ba vòng thành đồng tâm: <strong>Kinh thành</strong>, <strong>Hoàng thành</strong> và <strong>Tử Cấm thành</strong>, cùng điện Thái Hòa, Ngọ Môn, Thế Miếu, Hiển Lâm Các và Cửu Đỉnh. Xung quanh thành phố là các lăng tẩm hòa quyện thiên nhiên như lăng Gia Long, Minh Mạng, Tự Đức, Khải Định — mỗi công trình mang dấu ấn thẩm mỹ và tính cách riêng của từng vị vua.</p>',
        },
        {
          heading: '2. Nhã nhạc cung đình Huế — “âm nhạc tao nhã”',
          html: '<p>Nhã nhạc được trình diễn trong các đại lễ trang trọng nhất của triều đình như lễ Tế Giao, Tế Miếu, đăng quang, đại triều và tiếp đón sứ thần. Với dàn Đại nhạc và Tiểu nhạc (đàn nguyệt, đàn tỳ bà, đàn nhị, sáo, trống, phách…), Nhã nhạc thể hiện chuẩn mực tôn nghiêm, hài hòa và tinh thần độc lập của vương triều Việt Nam thế kỷ XIX.</p>',
        },
      ],
      quoteText: 'Văn hóa Huế là nơi kết tinh giữa bác học cung đình và chiều sâu dân gian sông Hương.',
      quoteAuthor: 'Nhận định di sản học Cố đô Huế',
      quoteSource: 'Trung tâm Bảo tồn Di tích Cố đô Huế',
      faqs: [
        {
          question: 'Quần thể Di tích Cố đô Huế được UNESCO ghi danh ngày nào?',
          answer: 'Ngày 11 tháng 12 năm 1993 — là di sản văn hóa thế giới đầu tiên của Việt Nam.',
        },
      ],
    }),
  },
  {
    slug: 'phong-tuc-cung-dinh-va-le-hoi-truyen-thong-xu-hue',
    provinceSlug: 'lich-su-hue',
    categorySlug: 'to-chuc-xa-hoi',
    title: 'Phong tục, lễ hội truyền thống và không gian Ca Huế trên sông Hương',
    summary:
      'Bức tranh đời sống tinh thần xứ Huế qua lễ Tế Giao, lễ hội Điện Hòn Chén, hội đua ghe truyền thống, nghệ thuật Ca Huế thính phòng và Festival Huế đương đại.',
    startYear: null,
    endYear: null,
    dateText: null,
    coverImageUrl: SHOWCASE_COVERS.HUE_FESTIVAL,
    coverCaption: 'Không gian nghi lễ và kiến trúc bên trong điện Thái Hòa (Hoàng thành Huế).',
    metadata: {
      aliases: ['Lễ hội Điện Hòn Chén', 'Ca Huế sông Hương', 'Phong tục xứ Huế'],
      sources: ['Sở Văn hóa và Thể thao thành phố Huế', 'Dư địa chí Thừa Thiên Huế'],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'hue-fest',
      noteTitle: 'Nội dung phi niên đại — Chuyên đề Tổ chức xã hội & Nghi lễ',
      noteContent:
        'Những nghi lễ cung đình và sinh hoạt văn hóa cộng đồng xứ Huế lưu giữ nét trầm mặc, tinh tế phản ánh cấu trúc xã hội Thuận Hóa – Phú Xuân.',
      factsHtml:
        '<ul><li><strong>Lễ hội nổi bật:</strong> Lễ hội Điện Hòn Chén (tháng 3 &amp; tháng 7 âm lịch), Lễ Tế Giao, Festival Huế.</li><li><strong>Nghệ thuật diễn xướng:</strong> Ca Huế trên sông Hương, Hát sắc bùa, Tuồng Huế.</li></ul>',
      leadHtml:
        '<p>Đời sống lễ hội xứ Huế mang hai dòng chảy song hành: sự trang nghiêm, chuẩn mực của <strong>lễ tiết cung đình</strong> và sự mộc mạc, lắng sâu của <strong>tín ngưỡng dân gian ven sông Hương – phá Tam Giang</strong>.</p>',
      sections: [
        {
          heading: '1. Lễ hội Điện Hòn Chén và tín ngưỡng thờ Mẫu',
          html: '<p>Tổ chức tại núi Ngọc Trản và đình làng Hải Cát, lễ hội Điện Hòn Chén tôn vinh Thánh Mẫu Thiên Y A Na — biểu tượng giao lưu văn hóa Việt – Chăm đặc sắc trên đất Thuận Hóa. Đoàn rước bằng thuyền rồng rực rỡ sắc cờ trên dòng sông Hương tạo nên không gian tâm linh – nghệ thuật hiếm có.</p>',
        },
        {
          heading: '2. Ca Huế — di sản âm nhạc thính phòng độc đáo',
          html: '<p>Ra đời từ sự giao hòa giữa nhã nhạc cung đình và dân ca Bình – Trị – Thiên (<em>hò mái nhì, hò giã gạo, lý mười thương</em>), Ca Huế thường được biểu diễn với dàn ngũ tuyệt gồm đàn tranh, đàn tỳ bà, đàn nhị, đàn nguyệt và đàn bầu, gửi gắm nỗi niềm thanh tao giữa màn đêm sông Hương.</p>',
        },
        {
          heading: '3. Nếp sống điềm đạm, hiếu học và Festival Huế',
          html: '<p>Gia phong xứ Huế coi trọng lời ăn tiếng nói nhỏ nhẹ, kín đáo và truyền thống tôn sư trọng đạo gắn với danh tiếng trường Quốc học Huế. Ngày nay, <strong>Festival Huế</strong> định kỳ tôn vinh nghệ thuật truyền thống lẫn đương đại quốc tế, đưa cố đô trở thành thành phố lễ hội đặc trưng của Việt Nam.</p>',
        },
      ],
      quoteText: 'Hò ơi… Chiều chiều trước bến Văn Lâu, ai ngồi, ai câu, ai sầu, ai thảm…',
      quoteAuthor: 'Dân ca xứ Huế',
      quoteSource: 'Không gian âm nhạc sông Hương – Ngự Bình',
      faqs: [
        {
          question: 'Lễ hội Điện Hòn Chén phản ánh sự giao lưu giữa hai nền văn hóa nào?',
          answer: 'Sự giao lưu và dung hợp giữa tín ngưỡng thờ Mẫu của người Việt và tín ngưỡng thờ nữ thần Po Nagar (Thiên Y A Na) của người Chăm.',
        },
      ],
    }),
  },
  {
    slug: 'lang-nghe-my-nghe-truyen-thong-co-do-hue',
    provinceSlug: 'lich-su-hue',
    categorySlug: 'kinh-te-thuong-mai',
    title: 'Làng nghề thủ công mỹ nghệ truyền thống xứ Huế dưới thời quân chủ',
    summary:
      'Khảo cứu tổ chức các cục thợ và làng nghề thủ công phục vụ triều đình lẫn dân gian xứ Huế: đúc đồng Phường Đúc, pháp lam Huế, tranh làng Sình, hoa giấy Thanh Tiên và nón bài thơ Tây Hồ.',
    startYear: null,
    endYear: null,
    dateText: null,
    coverImageUrl: SHOWCASE_COVERS.HUE_CUISINE,
    coverCaption: 'Văn hóa cung đình Huế thúc đẩy hàng loạt nghề thủ công tinh xảo phát triển đỉnh cao.',
    metadata: {
      aliases: ['Pháp lam Huế', 'Đúc đồng Phường Đúc', 'Tranh làng Sình'],
      sources: ['Dư địa chí Thừa Thiên Huế', 'Khâm định Đại Nam hội điển sự lệ'],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'hue-craft',
      noteTitle: 'Chuyên đề Lịch sử Kinh tế & Thủ công nghiệp cung đình',
      noteContent:
        'Hệ thống hóa các làng nghề và xưởng thủ công quy tụ về đất Thần Kinh dưới thời chúa Nguyễn và vương triều Nguyễn.',
      factsHtml:
        '<ul><li><strong>Thủ công cung đình:</strong> Pháp lam Huế, đúc đồng Phường Đúc (Cửu Đỉnh, đại bác, chuông).</li><li><strong>Làng nghề dân gian:</strong> Tranh làng Sình, hoa giấy Thanh Tiên, nón lá bài thơ Tây Hồ.</li></ul>',
      leadHtml:
        '<p>Sự hiện diện của triều đình và bộ máy hành chính tập quyền suốt nhiều thế kỷ đã quy tụ những thợ thủ công tài hoa bậc nhất cả nước về đất Thần Kinh. Nhờ hệ thống <strong>tượng cục</strong> (xưởng thợ nhà nước) song hành với làng nghề dân gian, thủ công mỹ nghệ Huế đạt tới độ tinh xảo hàng đầu lịch sử Việt Nam.</p>',
      sections: [
        {
          heading: '1. Xưởng thợ cung đình và đỉnh cao đúc đồng – pháp lam',
          html: '<ul><li><strong>Đúc đồng Phường Đúc:</strong> Hình thành từ thời chúa Nguyễn, nổi danh với kỹ thuật đúc súng thần công, chuông chùa và kiệt tác <strong>Cửu Đỉnh</strong> thời Minh Mạng.</li><li><strong>Pháp lam Huế:</strong> Kỹ thuật tráng men màu thủy tinh nung trên cốt đồng dùng trang trí mái điện, bình phong và đồ thờ trong Hoàng cung.</li></ul>',
        },
        {
          heading: '2. Làng nghề dân gian vùng hạ lưu sông Hương',
          html: '<ul><li><strong>Tranh làng Sình &amp; hoa giấy Thanh Tiên:</strong> Gắn với tín ngưỡng thờ cúng và trang trí nghi lễ cổ truyền của cư dân Thuận Hóa.</li><li><strong>Nón lá bài thơ Tây Hồ:</strong> Chuyển hóa vật dụng lao động thành sản phẩm thủ công thẩm mỹ đặc trưng xứ Huế.</li></ul>',
        },
      ],
      quoteText: 'Tinh hoa thợ khéo bốn phương tụ về đất kinh kỳ, kết tinh trong từng mái ngói thanh lưu ly và pho tượng đồng.',
      quoteAuthor: 'Khái quát lịch sử thủ công nghiệp Phú Xuân – Huế',
      quoteSource: 'Dư địa chí Thừa Thiên Huế',
      faqs: [
        {
          question: 'Pháp lam Huế là loại hình thủ công mỹ nghệ gì?',
          answer: 'Là nghệ thuật tráng men màu thủy tinh nung ở nhiệt độ cao trên cốt đồng hoặc hợp kim đồng, được ứng dụng rộng rãi trong trang trí kiến trúc cung đình nhà Nguyễn.',
        },
      ],
    }),
  },

  // =========================================================================
  // #236 TP. HỒ CHÍ MINH (+Bình Dương, BR-VT) — 3 bài trọn vẹn
  // =========================================================================
  {
    slug: 'don-ca-tai-tu-nam-bo-va-di-san-do-thi-sai-gon',
    provinceSlug: 'lich-su-tp-ho-chi-minh',
    categorySlug: 'di-san-unesco',
    title: 'Đờn ca tài tử Nam Bộ và quần thể di sản đô thị Sài Gòn – TP. Hồ Chí Minh',
    summary:
      'Hành trình giao thoa văn hóa qua di sản UNESCO Đờn ca tài tử Nam Bộ (2013) cùng những công trình biểu trưng cho hơn 300 năm lịch sử Sài Gòn – Gia Định – TP. Hồ Chí Minh.',
    startYear: 2013,
    endYear: null,
    dateText: '5/12/2013',
    coverImageUrl: SHOWCASE_COVERS.HCM_HERITAGE,
    coverCaption: 'Tượng đài và không gian di sản tưởng niệm gắn với lịch sử Sài Gòn – TP. Hồ Chí Minh.',
    metadata: {
      aliases: ['Đờn ca tài tử Nam Bộ UNESCO 2013', 'Di sản đô thị Sài Gòn'],
      sources: [
        'UNESCO Intangible Cultural Heritage (5/12/2013)',
        'Bảo tàng Lịch sử TP. Hồ Chí Minh',
      ],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'hcm-unesco',
      noteTitle: 'Tư liệu Giáo dục địa phương — TP. Hồ Chí Minh (sau sáp nhập 2025)',
      noteContent:
        'Kết nối không gian di sản lịch sử – công nghiệp – biển đảo của TP. Hồ Chí Minh, Bình Dương và Bà Rịa – Vũng Tàu cũ.',
      factsHtml:
        '<ul><li><strong>Di sản UNESCO:</strong> Nghệ thuật Đờn ca tài tử Nam Bộ (5/12/2013).</li><li><strong>Di tích quốc gia đặc biệt:</strong> Dinh Độc Lập, Địa đạo Củ Chi, Khu di tích Côn Đảo.</li><li><strong>Cột mốc hiện đại:</strong> Metro số 1 (2024) &amp; hợp nhất siêu đô thị (2025).</li></ul>',
      leadHtml:
        '<p><strong>Đờn ca tài tử Nam Bộ</strong> được UNESCO ghi danh ngày 5/12/2013 là kết tinh độc đáo của âm nhạc cung đình Huế kết hợp dân ca Nam Bộ giữa không gian phóng khoáng vùng đất mới. Bên cạnh di sản phi vật thể ấy là mạng lưới di sản đô thị đa tầng của Sài Gòn – Gia Định suốt hơn 325 năm.</p>',
      sections: [
        {
          heading: '1. Nghệ thuật Đờn ca tài tử Nam Bộ',
          html: '<p>Hình thành từ cuối thế kỷ XIX, Đờn ca tài tử sử dụng bộ nhạc cụ đàn kìm, đàn cò, đàn tranh, đàn bầu, song lang và guitar phím lõm với 20 bài bản tổ. Không cần sân khấu lộng lẫy, người Nam Bộ chơi nhạc ngay trên ghe xuồng, dưới giàn hoa hay sân nhà — thể hiện tinh thần “chơi đàn để kết bạn, gửi gắm nghĩa tình”.</p>',
        },
        {
          heading: '2. Quần thể di tích đô thị và cách mạng tiêu biểu',
          html: '<p>Từ <strong>Bến Nhà Rồng</strong> (nơi Nguyễn Tất Thành ra đi tìm đường cứu nước năm 1911), <strong>Dinh Độc Lập</strong> (mốc 30/4/1975), <strong>Địa đạo Củ Chi</strong> (kỳ tích chiến tranh nhân dân), đến <strong>Khu di tích Côn Đảo</strong> và các công trình giao thoa Đông – Tây như Bưu điện Trung tâm, Chợ Bến Thành, Nhà hát Thành phố.</p>',
        },
      ],
      quoteText: 'Trên đất Sài Gòn – Gia Định, mỗi công trình cũ là một trang ký ức của đô thị mở.',
      quoteAuthor: 'Khái quát di sản học Nam Bộ',
      quoteSource: 'Tư liệu Giáo dục địa phương TP. Hồ Chí Minh',
      faqs: [
        {
          question: 'Nhạc cụ nào mang dấu ấn sáng tạo riêng của Đờn ca tài tử và Cải lương Nam Bộ?',
          answer: 'Đàn guitar phím lõm — được nghệ nhân Nam Bộ cải tiến từ cây guitar phương Tây để nhấn nhá, rung láy phù hợp âm điệu ngũ cung Việt Nam.',
        },
      ],
    }),
  },
  {
    slug: 'le-hoi-truyen-thong-va-sinh-hoat-van-hoa-sai-gon-gia-dinh',
    provinceSlug: 'lich-su-tp-ho-chi-minh',
    categorySlug: 'to-chuc-xa-hoi',
    title: 'Lễ hội truyền thống và nếp sống đa văn hóa Sài Gòn – Gia Định',
    summary:
      'Khám phá sự hòa quyện lễ hội Việt – Hoa – Khmer – biển đảo qua Lễ hội Nguyên tiêu Chợ Lớn, lễ hội Nghinh Ông Cần Giờ, lễ vía Bà Thiên Hậu và tính cách hào sảng phương Nam.',
    startYear: null,
    endYear: null,
    dateText: null,
    coverImageUrl: SHOWCASE_COVERS.HCM_FESTIVAL,
    coverCaption: 'Chiều sâu giao thoa văn hóa đa tộc người là dấu ấn xuyên suốt của vùng đất phương Nam.',
    metadata: {
      aliases: ['Lễ hội Nguyên tiêu Chợ Lớn', 'Lễ hội Nghinh Ông Cần Giờ', 'Văn hóa Sài Gòn'],
      sources: ['Sở Văn hóa và Thể thao TP. Hồ Chí Minh', 'Gia Định thành thông chí'],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'hcm-fest',
      noteTitle: 'Nội dung phi niên đại — Chuyên đề Tổ chức xã hội & Cộng đồng',
      noteContent:
        'Phản ánh sinh hoạt cộng đồng phóng khoáng và sự hội tụ đa tộc người của người dân Sài Gòn – Gia Định qua nhiều thế hệ.',
      factsHtml:
        '<ul><li><strong>Di sản phi vật thể quốc gia:</strong> Lễ hội Nguyên tiêu (Chợ Lớn), Lễ hội Nghinh Ông (Cần Giờ &amp; Vũng Tàu).</li><li><strong>Nếp sống đặc trưng:</strong> Hào sảng, nghĩa tình, tôn trọng sự khác biệt và tinh thần sẻ chia cộng đồng.</li></ul>',
      leadHtml:
        '<p>Sài Gòn – TP. Hồ Chí Minh là “nồi lẩu văn hóa” giàu sức sống nhất cả nước, nơi lễ hội đình làng Nam Bộ, nghi thức cộng đồng người Hoa Chợ Lớn và lễ hội biển của ngư dân Cần Giờ – Vũng Tàu cùng tỏa sáng quanh năm.</p>',
      sections: [
        {
          heading: '1. Lễ hội Nguyên tiêu ở Chợ Lớn',
          html: '<p>Diễn ra vào Rằm tháng Giêng hàng năm tại khu vực Hội quán Tuệ Thành, Ôn Lăng, Nghĩa An…, Lễ hội Nguyên tiêu quy tụ múa lân – sư – rồng, diễu hành nghệ thuật đường phố, đố đèn và biểu diễn tuồng cổ, được ghi danh Di sản văn hóa phi vật thể quốc gia.</p>',
        },
        {
          heading: '2. Lễ hội Nghinh Ông vùng biển Cần Giờ – Vũng Tàu',
          html: '<p>Thể hiện tín ngưỡng thờ Cá Ông (Nam Hải tướng quân) của cư dân miền biển — cầu mong trời yên biển lặng, tôm cá đầy khoang và bày tỏ lòng biết ơn đối với thiên nhiên biển cả.</p>',
        },
        {
          heading: '3. Phong tục sống nghĩa tình và “trà đá miễn phí”',
          html: '<p>Từ truyền thống mở đất giúp nhau lập xóm, dựng nhà của lưu dân thế kỷ XVII–XVIII đến văn hóa sẻ chia thời hiện đại (bếp ăn từ thiện, bình trà đá góc phố, tinh thần xung kích tình nguyện), “chất Sài Gòn” luôn gắn với sự thẳng thắn, bao dung và dễ đón nhận cái mới.</p>',
        },
      ],
      quoteText: 'Ai về Sài Gòn, ai đến Gia Định — đất lành giữ chân người bằng sự hào sảng và nghĩa tình.',
      quoteAuthor: 'Khái quát văn hóa đô thị phương Nam',
      quoteSource: 'Tư liệu Giáo dục địa phương TP. Hồ Chí Minh',
      faqs: [
        {
          question: 'Lễ hội Nguyên tiêu ở Chợ Lớn diễn ra vào thời điểm nào trong năm?',
          answer: 'Vào Rằm tháng Giêng (ngày 15 tháng 1 âm lịch) hằng năm.',
        },
      ],
    }),
  },
  {
    slug: 'lang-nghe-thu-cong-va-kinh-te-do-thi-sai-gon-tp-hcm',
    provinceSlug: 'lich-su-tp-ho-chi-minh',
    categorySlug: 'kinh-te-thuong-mai',
    title: 'Làng nghề thủ công và kinh tế đô thị truyền thống Sài Gòn – TP. Hồ Chí Minh',
    summary:
      'Khảo cứu lịch sử hình thành mạng lưới tiểu thủ công nghiệp và thương mại vùng Gia Định mở rộng: gốm Lái Thiêu, sơn mài Tương Bình Hiệp, bánh tráng Phú Hòa Đông và cảng thị Chợ Lớn – Bến Nghé.',
    startYear: null,
    endYear: null,
    dateText: null,
    coverImageUrl: SHOWCASE_COVERS.HCM_CRAFT,
    coverCaption: 'Giao thương hàng hóa và kỹ nghệ thủ công sớm định hình sức sống năng động của vùng Gia Định.',
    metadata: {
      aliases: ['Gốm Lái Thiêu', 'Sơn mài Tương Bình Hiệp', 'Kinh tế Sài Gòn – Chợ Lớn'],
      sources: ['Gia Định thành thông chí (Trịnh Hoài Đức)', 'Địa chí TP. Hồ Chí Minh – Bình Dương – BR-VT'],
    },
    contentBlocks: buildShowcaseBlocks({
      prefix: 'hcm-craft',
      noteTitle: 'Chuyên đề Lịch sử Kinh tế & Thương mại đô thị',
      noteContent:
        'Kết nối các trung tâm thủ công nghiệp ngoại thành Sài Gòn với Bình Dương và kinh tế biển Bà Rịa – Vũng Tàu cũ sau sáp nhập 2025.',
      factsHtml:
        '<ul><li><strong>Trung tâm thủ công:</strong> Gốm Lái Thiêu, sơn mài Tương Bình Hiệp, bánh tráng Phú Hòa Đông (Củ Chi).</li><li><strong>Trục thương mại lịch sử:</strong> Cảng thị Bến Nghé – Chợ Lớn, kênh Tàu Hủ – Bến Nghé, cảng Vũng Tàu.</li></ul>',
      leadHtml:
        '<p>Ngay từ thế kỷ XVIII–XIX, vùng Sài Gòn – Gia Định – Thủ Dầu Một đã sớm phát triển nền kinh tế hàng hóa gắn với đường sông và xuất khẩu. Mạng lưới làng nghề thủ công kết nối với các nhà máy xay xát, đóng tàu và cảng biển đã tạo tiền đề cho siêu đô thị công nghiệp TP. Hồ Chí Minh ngày nay.</p>',
      sections: [
        {
          heading: '1. Các làng nghề thủ công nghiệp lịch sử',
          html: '<ul><li><strong>Gốm Lái Thiêu &amp; sơn mài Tương Bình Hiệp (Bình Dương cũ):</strong> Nổi danh khắp Đông Nam Bộ từ cuối thế kỷ XIX nhờ sản xuất gia dụng gốm men và kỹ thuật sơn mài cẩn ốc tinh xảo xuất khẩu.</li><li><strong>Bánh tráng Phú Hòa Đông (Củ Chi):</strong> Làng nghề lâu đời cung ứng lương thực khô cho vùng Sài Gòn – Gia Định và phục vụ hậu cần kháng chiến.</li><li><strong>Kinh tế muối – hải sản ven biển Bà Rịa – Vũng Tàu cũ:</strong> Đóng vai trò đầu mối giao thương hàng hải quan trọng ở cửa ngõ Biển Đông.</li></ul>',
        },
        {
          heading: '2. Từ cảng thị Bến Nghé – Chợ Lớn đến đầu tàu kinh tế cả nước',
          html: '<p>Lợi thế giao điểm sông Sài Gòn – Đồng Nai – Soài Rạp biến Bến Nghé – Chợ Lớn thành trung tâm thương mại lúa gạo lớn nhất Nam Kỳ cuối thế kỷ XIX – đầu thế kỷ XX. Truyền thống mở cửa giao thương ấy được tiếp nối qua mô hình Khu chế xuất Tân Thuận (1991) và hành lang cảng biển nước sâu hiện đại.</p>',
        },
      ],
      quoteText: 'Gia Định vốn là nơi đô hội lớn, thuyền buôn bốn phương tụ họp.',
      quoteAuthor: 'Trịnh Hoài Đức',
      quoteSource: 'Gia Định thành thông chí (thế kỷ XIX)',
      faqs: [
        {
          question: 'Hai làng nghề thủ công nổi tiếng của khu vực Bình Dương cũ gắn với TP.HCM sau sáp nhập 2025 là gì?',
          answer: 'Nghề gốm truyền thống Lái Thiêu và nghề sơn mài truyền thống Tương Bình Hiệp.',
        },
      ],
    }),
  },
];
