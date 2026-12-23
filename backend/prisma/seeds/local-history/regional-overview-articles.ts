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
import type { LocalRegionSlug } from './local-history-structure.config';

export interface RegionalOverviewArticleSeed {
  readonly slug: string;
  readonly regionSlug: LocalRegionSlug;
  readonly title: string;
  readonly summary: string;
  readonly categorySlug: string;
  readonly coverImageUrl: string;
  readonly coverCaption: string;
  readonly metadata: {
    readonly aliases: string[];
    readonly sources: string[];
  };
  readonly contentBlocks: AnyBlock[];
}

function buildRegionalBlocks(params: {
  prefix: string;
  eyebrowNote: string;
  introHtml: string;
  keyFactsHtml: string;
  formationHtml: string;
  figuresHtml: string;
  heritageHtml: string;
  cultureCraftHtml: string;
  traditionModernHtml: string;
  quoteText: string;
  quoteAuthor: string;
  quoteSource: string;
  faqs: Array<{ question: string; answer: string }>;
}): AnyBlock[] {
  const p = params.prefix;
  return [
    calloutBlock(
      `${p}-intro-callout`,
      'Định hướng Giáo dục địa phương',
      params.eyebrowNote,
      CalloutVariant.HISTORICAL_NOTE,
      CalloutBoxStyle.LEFT_ACCENT,
    ),
    sectionRow2Col(
      `${p}-overview-row`,
      RowLayoutPresetId.MAGAZINE_4_8,
      [
        calloutBlock(
          `${p}-facts`,
          'Hồ sơ nhanh vùng lịch sử',
          params.keyFactsHtml,
          CalloutVariant.INFO,
          CalloutBoxStyle.HEADER_BAR,
        ),
      ],
      [textBlock(`${p}-intro-text`, params.introHtml)],
      { frameStyle: RowFrameStyle.NONE },
    ),
    headingBlock(`${p}-h-formation`, 2, '1. Lịch sử hình thành và không gian địa lý – hành chính'),
    textBlock(`${p}-t-formation`, params.formationHtml),
    headingBlock(`${p}-h-figures`, 2, '2. Danh nhân lịch sử và nhân vật tiêu biểu'),
    textBlock(`${p}-t-figures`, params.figuresHtml),
    headingBlock(`${p}-h-heritage`, 2, '3. Di tích lịch sử và di sản văn hóa tiêu biểu'),
    textBlock(`${p}-t-heritage`, params.heritageHtml),
    headingBlock(`${p}-h-culture`, 2, '4. Văn hóa, lễ hội, phong tục và làng nghề truyền thống'),
    textBlock(`${p}-t-culture`, params.cultureCraftHtml),
    quoteBlock(`${p}-quote`, params.quoteText, params.quoteAuthor, params.quoteSource),
    headingBlock(`${p}-h-modern`, 2, '5. Truyền thống đấu tranh cách mạng và phát triển hiện đại'),
    textBlock(`${p}-t-modern`, params.traditionModernHtml),
    dividerBlock(`${p}-div`),
    faqBlock(
      `${p}-faq`,
      'Câu hỏi ôn tập Giáo dục địa phương',
      params.faqs.map((item, idx) => ({
        id: `${p}-faq-${idx + 1}`,
        question: item.question,
        answer: item.answer,
      })),
    ),
  ];
}

const VERIFIED_COVER_URLS = {
  NORTH_MIDLAND:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/The_Victory_Monument_of_Dien_Bien_Phu_%28front%29_v2.jpg/1280px-The_Victory_Monument_of_Dien_Bien_Phu_%28front%29_v2.jpg',
  RED_RIVER:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Th%C4%83ng_Long_Imperial_Citadel%2C_Hanoi_%2845410691305%29.jpg/1280px-Th%C4%83ng_Long_Imperial_Citadel%2C_Hanoi_%2845410691305%29.jpg',
  NORTH_CENTRAL:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Hu%E1%BA%BF_%282024%29_-_Meridian_Gate_-_Ng%E1%BB%8D_M%C3%B4n_%28Ho%C3%A0ng_th%C3%A0nh_Hu%E1%BA%BF%29_-_img_02.jpg/1280px-Hu%E1%BA%BF_%282024%29_-_Meridian_Gate_-_Ng%E1%BB%8D_M%C3%B4n_%28Ho%C3%A0ng_th%C3%A0nh_Hu%E1%BA%BF%29_-_img_02.jpg',
  SOUTH_CENTRAL_HIGHLANDS:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/%C4%90%E1%BB%81n_th%E1%BB%9D_%C4%90inh_Ti%C3%AAn_Ho%C3%A0ng_%C4%91%E1%BA%BF.jpg/1280px-%C4%90%E1%BB%81n_th%E1%BB%9D_%C4%90inh_Ti%C3%AAn_Ho%C3%A0ng_%C4%91%E1%BA%BF.jpg',
  SOUTHEAST:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/T%C6%B0%E1%BB%A3ng_%C4%90inh_B%E1%BB%99_L%C4%A9nh_t%E1%BA%A1i_C%C3%B4ng_vi%C3%AAn_Tao_%C4%90%C3%A0n%2C_th%C3%A1ng_12_n%C4%83m_2021_%281%29.jpg/1280px-T%C6%B0%E1%BB%A3ng_%C4%90inh_B%E1%BB%99_L%C4%A9nh_t%E1%BA%A1i_C%C3%B4ng_vi%C3%AAn_Tao_%C4%90%C3%A0n%2C_th%C3%A1ng_12_n%C4%83m_2021_%281%29.jpg',
  MEKONG:
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/B%E1%BA%A3o_t%C3%A0ng_LsTP%2C_C%E1%BB%95_v%E1%BA%ADt_%C3%93c_Eo_%28%C4%91%E1%BB%93_%C4%91%E1%BA%A5t_nung%2C_n%E1%BA%AFp_%C4%91%E1%BA%ADy%29_%282%29.jpg/1280px-B%E1%BA%A3o_t%C3%A0ng_LsTP%2C_C%E1%BB%95_v%E1%BA%ADt_%C3%93c_Eo_%28%C4%91%E1%BB%93_%C4%91%E1%BA%A5t_nung%2C_n%E1%BA%AFp_%C4%91%E1%BA%ADy%29_%282%29.jpg',
} as const;

export const REGIONAL_OVERVIEW_ARTICLES: readonly RegionalOverviewArticleSeed[] = [
  {
    slug: 'tong-quan-lich-su-trung-du-mien-nui-phia-bac',
    regionSlug: 'trung-du-mien-nui-phia-bac',
    title: 'Tổng quan Lịch sử và Văn hóa vùng Trung du và miền núi phía Bắc',
    summary:
      'Hồ sơ tổng quan theo định hướng Giáo dục địa phương về cội nguồn Hùng Vương, văn hóa Sơn Vi – Hòa Bình – Phùng Nguyên, phên giậu biên cương, lễ hội, làng nghề và dấu ấn Điện Biên Phủ.',
    categorySlug: 'to-chuc-xa-hoi',
    coverImageUrl: VERIFIED_COVER_URLS.NORTH_MIDLAND,
    coverCaption: 'Tượng đài Chiến thắng Điện Biên Phủ — biểu tượng hào hùng của vùng Tây Bắc và cả dân tộc.',
    metadata: {
      aliases: ['Lịch sử Việt Bắc', 'Lịch sử Tây Bắc', 'Giáo dục địa phương miền núi phía Bắc'],
      sources: [
        'Viện Sử học — Lịch sử Việt Nam (Tập 1–15)',
        'Hồ sơ Di sản UNESCO Việt Nam (Tín ngưỡng thờ cúng Hùng Vương, Hát Xoan)',
        'Nghị quyết sắp xếp đơn vị hành chính cấp tỉnh năm 2025',
      ],
    },
    contentBlocks: buildRegionalBlocks({
      prefix: 'lh-tdmn',
      eyebrowNote:
        'Bài viết tổng quan vùng kết nối cả kiến thức phi niên đại (phong tục, lễ hội, làng nghề, ẩm thực) và tiến trình lịch sử 9 tỉnh sau sáp nhập 2025: Lạng Sơn, Cao Bằng, Thái Nguyên, Tuyên Quang, Phú Thọ, Lào Cai, Sơn La, Lai Châu và Điện Biên.',
      keyFactsHtml:
        '<ul><li><strong>Quy mô:</strong> 9 tỉnh thành sau sắp xếp 2025.</li><li><strong>Tỉnh trọng điểm giai đoạn 1:</strong> Phú Thọ, Điện Biên.</li><li><strong>Di sản nổi bật:</strong> Tín ngưỡng thờ cúng Hùng Vương, Hát Xoan, Then Tày – Nùng – Thái, Nghệ thuật Xòe Thái.</li></ul>',
      introHtml:
        '<p>Trung du và miền núi phía Bắc là vùng đất đặc biệt trong tiến trình lịch sử Việt Nam: vừa là <strong>cái nôi dựng nước</strong> với thời đại Hùng Vương tại lưu vực ngã ba sông Hồng – Lô – Đà, vừa là <strong>phên giậu biên cương</strong> bảo vệ cửa ngõ phía Bắc và Tây Bắc, lại là <strong>căn cứ địa cách mạng</strong> kiên trung suốt hai cuộc kháng chiến thế kỷ XX.</p><p>Địa hình đồi núi xen thung lũng màu mỡ đã tạo nên không gian cư trú đa tộc người (Kinh, Mường, Thái, Tày, Nùng, H’Mông, Dao…), hình thành bức tranh văn hóa phong phú hiếm vùng nào sánh được.</p>',
      formationHtml:
        '<p>Từ hàng chục nghìn năm trước, các thềm sông và hang động đá vôi vùng Phú Thọ – Hòa Bình – Bắc Sơn đã đón nhận các cộng đồng cư dân tiền sử của <strong>văn hóa Sơn Vi</strong>, <strong>văn hóa Hòa Bình</strong> và <strong>văn hóa Bắc Sơn</strong>. Sang thời đại Kim khí, văn hóa Phùng Nguyên mở đường cho sự ra đời của Nhà nước Văn Lang đóng đô ở Phong Châu.</p><p>Trong thời kỳ phong kiến và cận đại, vùng trung du – miền núi giữ vai trò chiến lược phòng thủ tại các cửa ải Chi Lăng, Pác Bó, Hưng Hóa và lòng chảo Mường Thanh. Đến năm 2025, việc hợp nhất các cụm Phú Thọ – Vĩnh Phúc – Hòa Bình, Tuyên Quang – Hà Giang, Thái Nguyên – Bắc Kạn, Lào Cai – Yên Bái tạo thành không gian phát triển liên vùng rộng mở.</p>',
      figuresHtml:
        '<ul><li><strong>Các vua Hùng & thời đại dựng nước:</strong> Biểu tượng cội nguồn cộng đồng dân tộc Việt.</li><li><strong>Hoàng Công Chất (1706–1769):</strong> Thủ lĩnh nông dân giải phóng Mường Thanh năm 1754, dựng thành Bản Phủ bảo vệ nhân dân Tây Bắc.</li><li><strong>Đại tướng Võ Nguyên Giáp & các chiến sĩ Điện Biên:</strong> Gắn liền với đỉnh cao quân sự năm 1954.</li><li><strong>Nhiều thế hệ chí sĩ và cán bộ cách mạng tại Việt Bắc:</strong> Góp phần giữ vững Thủ đô Khu giải phóng Tân Trào và ATK Định Hóa.</li></ul>',
      heritageHtml:
        '<p>Hệ thống di tích của vùng trải dài từ khảo cổ đến lịch sử cách mạng: Khu di tích lịch sử <strong>Đền Hùng</strong> (Phú Thọ), <strong>Thành Bản Phủ</strong> và <strong>Chiến trường Điện Biên Phủ</strong> (Điện Biên), <strong>Ải Chi Lăng</strong> (Lạng Sơn), <strong>Khu di tích Pác Bó</strong> (Cao Bằng), <strong>Tân Trào</strong> (Tuyên Quang) và <strong>ATK Định Hóa</strong> (Thái Nguyên).</p>',
      cultureCraftHtml:
        '<p>Những nét văn hóa phi niên đại là linh hồn của vùng đất này và không cần ép vào một mốc năm duy nhất trên dòng thời gian:</p><ul><li><strong>Lễ hội & tín ngưỡng:</strong> Giỗ Tổ Hùng Vương (10/3 âm lịch), lễ hội Lồng Tồng (xuống đồng) của người Tày – Nùng, lễ hội Hoa Ban và Xòe Thái Tây Bắc, lễ hội Thành Bản Phủ (Điện Biên).</li><li><strong>Làng nghề & sản vật:</strong> Nghề dệt thổ cẩm của người Thái – H’Mông – Dao, nghề chè Thái Nguyên – shan tuyết cổ thụ Tây Bắc, rèn dao thủ công và làm giấy dó truyền thống.</li><li><strong>Ẩm thực bản địa:</strong> Cơm lam, xôi ngũ sắc, thịt trâu gác bếp, bánh chưng đất Tổ và thắng cố vùng cao.</li></ul>',
      quoteText: 'Các vua Hùng đã có công dựng nước, Bác cháu ta phải cùng nhau giữ lấy nước.',
      quoteAuthor: 'Chủ tịch Hồ Chí Minh',
      quoteSource: 'Nói chuyện với Đại đoàn Quân Tiên Phong tại Đền Hùng (19/9/1954)',
      traditionModernHtml:
        '<p>Từ Pác Bó, Tân Trào đến ATK Định Hóa và Điện Biên Phủ, Trung du và miền núi phía Bắc gắn liền với những bước ngoặt quyết định vận mệnh dân tộc. Ngày nay, vùng đang chuyển mạnh sang kinh tế xanh, du lịch di sản – cộng đồng, nông nghiệp đặc sản chất lượng cao và liên kết hạ tầng hành lang kinh tế phía Bắc.</p>',
      faqs: [
        {
          question: 'Vì sao năm 1754 được xem là mốc quan trọng của lịch sử Điện Biên?',
          answer:
            'Năm 1754, nghĩa quân Hoàng Công Chất giải phóng lòng chảo Mường Thanh khỏi giặc Phẻ và bắt đầu xây dựng thành Bản Phủ, ổn định đời sống nhân dân vùng biên cương Tây Bắc.',
        },
        {
          question: 'Vì sao các lễ hội như Lồng Tồng hay Xòe Thái chủ yếu lưu trong Bài viết thay vì ép gắn năm trên Timeline?',
          answer:
            'Vì đây là sinh hoạt văn hóa truyền thống kéo dài qua nhiều thế hệ không có một ngày khởi nguồn duy nhất. Khi có mốc cụ thể như UNESCO ghi danh (ví dụ Tín ngưỡng thờ cúng Hùng Vương 2012, Hát Xoan 2017) mới đưa lên dòng thời gian.',
        },
      ],
    }),
  },
  {
    slug: 'tong-quan-lich-su-dong-bang-song-hong',
    regionSlug: 'dong-bang-song-hong',
    title: 'Tổng quan Lịch sử và Văn hóa vùng Đồng bằng sông Hồng',
    summary:
      'Bức tranh tổng quan về văn minh lúa nước châu thổ sông Hồng, chuỗi kinh đô Cổ Loa – Hoa Lư – Thăng Long, dân ca Quan họ, tranh Đông Hồ, làng nghề truyền thống và không gian cảng biển Hải Phòng.',
    categorySlug: 'to-chuc-xa-hoi',
    coverImageUrl: VERIFIED_COVER_URLS.RED_RIVER,
    coverCaption: 'Hoàng thành Thăng Long — di sản cốt lõi của vùng châu thổ sông Hồng.',
    metadata: {
      aliases: ['Lịch sử Bắc Bộ', 'Văn hóa Kinh Bắc – Thăng Long', 'Giáo dục địa phương Đồng bằng sông Hồng'],
      sources: [
        'Viện Sử học — Lịch sử Việt Nam',
        'Cổng thông tin điện tử tỉnh Bắc Ninh & UNESCO (Quan họ 2009, Đông Hồ 2025, Tràng An 2014)',
      ],
    },
    contentBlocks: buildRegionalBlocks({
      prefix: 'lh-dbsh',
      eyebrowNote:
        'Kết nối không gian văn hóa – lịch sử 6 tỉnh/thành sau sáp nhập 2025: Hà Nội, Hải Phòng (gồm Hải Dương), Quảng Ninh, Bắc Ninh (gồm Bắc Giang), Hưng Yên (gồm Thái Bình) và Ninh Bình (gồm Nam Định, Hà Nam).',
      keyFactsHtml:
        '<ul><li><strong>Quy mô:</strong> 6 tỉnh thành sau sắp xếp 2025.</li><li><strong>Tỉnh trọng điểm giai đoạn 1:</strong> Hà Nội, Hải Phòng, Bắc Ninh, Ninh Bình.</li><li><strong>Di sản UNESCO:</strong> Hoàng thành Thăng Long, Tràng An, Vịnh Hạ Long – Cát Bà, Quan họ Bắc Ninh, Tranh Đông Hồ.</li></ul>',
      introHtml:
        '<p>Đồng bằng sông Hồng là vùng đất bồi tụ màu mỡ của hệ thống sông Hồng – sông Thái Bình, nơi kết tinh nền <strong>văn minh lúa nước</strong> và thiết chế <strong>làng xã người Việt</strong> bền chặt nhất trong lịch sử. Hàng ngàn năm qua, nơi đây giữ vai trò trung tâm chính trị, học thuật, nghệ thuật và giao thương của cả nước.</p>',
      formationHtml:
        '<p>Chuỗi kinh đô nối tiếp nhau từ <strong>Cổ Loa</strong> (Âu Lạc), <strong>Hoa Lư</strong> (Đại Cồ Việt), đến <strong>Thăng Long – Đông Đô – Hà Nội</strong> (từ năm 1010) tạo nên trục lịch sử liên tục hiếm thấy. Bên cạnh đó là cửa ngõ biển Đông Bắc gắn với <strong>sông Bạch Đằng</strong>, thương cảng <strong>Vân Đồn</strong> và cảng thị <strong>Hải Phòng – Phố Hiến</strong>.</p><p>Về hành chính, cải cách Minh Mạng năm 1831–1832 lập nên các tỉnh Hà Nội, Bắc Ninh, Ninh Bình, Nam Định, Hải Dương, Hưng Yên… Năm 2025 đánh dấu bước sắp xếp lớn nhằm kết nối hành lang Thủ đô – Kinh Bắc – Cố đô Hoa Lư – cảng biển Hải Phòng.</p>',
      figuresHtml:
        '<ul><li><strong>Ngô Quyền, Đinh Bộ Lĩnh, Lý Công Uẩn:</strong> Những vị vua mở nền độc lập và định hình kinh đô tự chủ.</li><li><strong>Trần Hưng Đạo, Nguyễn Trãi, Chu Văn An:</strong> Đại diện tiêu biểu của hào khí quân sự, tư tưởng nhân nghĩa và đạo học Đại Việt.</li><li><strong>Hoàng Hoa Thám, Lương Văn Can, Nguyễn Thái Học:</strong> Tiêu biểu cho tinh thần yêu nước và duy tân cận đại.</li></ul>',
      heritageHtml:
        '<p>Mật độ di tích quốc gia đặc biệt và di sản UNESCO dày đặc: <strong>Văn Miếu – Quốc Tử Giám</strong>, <strong>Hoàng thành Thăng Long</strong>, <strong>Cố đô Hoa Lư – Tràng An</strong>, <strong>Côn Sơn – Kiếp Bạc</strong>, <strong>Chùa Phật Tích</strong>, <strong>Tháp Phổ Minh</strong>, <strong>Địa điểm chiến thắng Xương Giang</strong> và quần đảo <strong>Cát Bà – Hạ Long</strong>.</p>',
      cultureCraftHtml:
        '<ul><li><strong>Nghệ thuật & lễ hội truyền thống:</strong> Dân ca Quan họ Bắc Ninh (UNESCO 2009), nghệ thuật Chèo, Ca trù, múa rối nước; lễ hội Chùa Hương, lễ hội Đền Trần, hội Lim, hội Gióng.</li><li><strong>Làng nghề lâu đời:</strong> Tranh dân gian Đông Hồ (UNESCO 2025), gốm Bát Tràng – Chu Đậu, lụa Vạn Phúc, đồng Đại Bái, gỗ Đồng Kỵ, đúc đồng Ý Yên.</li><li><strong>Ẩm thực châu thổ:</strong> Phở Hà Nội, bún chả, bánh đậu xanh Hải Dương, bánh phu thê Đình Bảng, nem nắm Giao Thủy, cơm cháy Hoa Lư.</li></ul>',
      quoteText: 'Hiền tài là nguyên khí của quốc gia, nguyên khí thịnh thì thế nước mạnh, rồi lên cao.',
      quoteAuthor: 'Thân Nhân Trung',
      quoteSource: 'Bia Tiến sĩ khoa Nhâm Tuất (1442), Văn Miếu – Quốc Tử Giám (dựng 1484)',
      traditionModernHtml:
        '<p>Nhân dân vùng châu thổ sông Hồng giữ truyền thống hiếu học, khoa bảng và bền bỉ chống ngoại xâm từ Bạch Đằng (938, 1288), Xương Giang (1427), Yên Thế (1884–1913) đến Điện Biên Phủ trên không (1972). Ngày nay đây là cực tăng trưởng công nghiệp công nghệ cao, kinh tế biển và công nghiệp văn hóa hàng đầu cả nước.</p>',
      faqs: [
        {
          question: 'Tranh dân gian Đông Hồ và Dân ca Quan họ Bắc Ninh có gì khác về thời điểm ghi danh UNESCO?',
          answer:
            'Dân ca Quan họ Bắc Ninh được UNESCO ghi danh là Di sản văn hóa phi vật thể đại diện của nhân loại năm 2009; nghề làm tranh dân gian Đông Hồ được ghi danh vào Danh sách cần bảo vệ khẩn cấp năm 2025.',
        },
        {
          question: 'Tại sao tỉnh Bắc Ninh được xếp vào vùng Đồng bằng sông Hồng?',
          answer:
            'Về địa lý, kinh tế, văn hóa Kinh Bắc và quy hoạch vùng chính thức, Bắc Ninh (sau sáp nhập Bắc Giang năm 2025) thuộc vùng Đồng bằng sông Hồng.',
        },
      ],
    }),
  },
  {
    slug: 'tong-quan-lich-su-bac-trung-bo',
    regionSlug: 'bac-trung-bo',
    title: 'Tổng quan Lịch sử và Văn hóa vùng Bắc Trung Bộ',
    summary:
      'Khái quát lịch sử dải đất Thanh – Nghệ – Tĩnh – Bình – Trị – Huế từ Núi Đọ, Đông Sơn, Lam Sơn, Xô viết Nghệ Tĩnh đến Kinh thành Huế, Nhã nhạc cung đình và Dân ca Ví, Giặm.',
    categorySlug: 'to-chuc-xa-hoi',
    coverImageUrl: VERIFIED_COVER_URLS.NORTH_CENTRAL,
    coverCaption: 'Ngọ Môn — biểu trưng quyền uy và kiến trúc Kinh thành Huế.',
    metadata: {
      aliases: ['Lịch sử Thanh Nghệ Tĩnh', 'Văn hóa Thuận Hóa – Phú Xuân – Huế', 'Giáo dục địa phương Bắc Trung Bộ'],
      sources: [
        'Viện Sử học — Lịch sử Việt Nam',
        'Trung tâm Bảo tồn Di tích Cố đô Huế & UNESCO (Thành nhà Hồ, Cố đô Huế, Ví Giặm)',
      ],
    },
    contentBlocks: buildRegionalBlocks({
      prefix: 'lh-btb',
      eyebrowNote:
        'Bao quát 5 tỉnh/thành sau sắp xếp 2025: Thanh Hóa, Nghệ An, Hà Tĩnh, Quảng Trị (gồm Quảng Bình) và TP. Huế (trực thuộc Trung ương từ 1/1/2025).',
      keyFactsHtml:
        '<ul><li><strong>Quy mô:</strong> 5 tỉnh/thành sau sắp xếp 2025.</li><li><strong>Tỉnh trọng điểm giai đoạn 1:</strong> Thanh Hóa, Nghệ An, Huế.</li><li><strong>Di sản UNESCO:</strong> Thành nhà Hồ, Quần thể Di tích Cố đô Huế, Nhã nhạc cung đình Huế, Dân ca Ví, Giặm Nghệ Tĩnh, Phong Nha – Kẻ Bàng.</li></ul>',
      introHtml:
        '<p>Bắc Trung Bộ là dải đất “đòn gánh” nối liền Bắc – Nam, nơi khắc nghiệt của thiên nhiên đã hun đúc nên tính cách <strong>kiên cường, hiếu học và giàu tinh thần khởi nghĩa</strong>. Vùng đất này là quê hương của nhiều vương triều, danh tướng và đồng thời sở hữu cố đô Huế — trung tâm di sản cung đình độc đáo bậc nhất Việt Nam.</p>',
      formationHtml:
        '<p>Từ di chỉ Đá cũ <strong>Núi Đọ</strong>, văn hóa <strong>Đa Bút</strong>, <strong>Quỳnh Văn</strong> đến đỉnh cao luyện kim <strong>Đông Sơn</strong> (Thanh Hóa), dải đất này sớm phát triển các trung tâm cư trú trù phú. Thời phong kiến, Thanh Hóa – Nghệ An là đất “đế vương”, nơi phát tích nhà Tiền Lê, nhà Hồ, khởi nghĩa Lam Sơn và nhà Nguyễn; còn vùng Ô – Lý (sáp nhập 1306–1307) phát triển thành Thuận Hóa – Phú Xuân – kinh đô Huế.</p>',
      figuresHtml:
        '<ul><li><strong>Bà Triệu, Lê Lợi, Hồ Quý Ly, Nguyễn Chích:</strong> Gắn liền truyền thống chống đô hộ và cải cách đất nước.</li><li><strong>Nguyễn Du, Phan Bội Châu, Nguyễn Trường Tộ:</strong> Đại diện tiêu biểu của văn học, tư tưởng duy tân và tinh thần yêu nước xứ Nghệ – Hà Tĩnh.</li><li><strong>Các vua triều Nguyễn & danh thần Huế:</strong> Góp phần hoàn thiện thiết chế hành chính, bộ luật và bản đồ chủ quyền thế kỷ XIX.</li></ul>',
      heritageHtml:
        '<p><strong>Thành nhà Hồ</strong> (Thanh Hóa, UNESCO 2011), <strong>Khu di tích Lam Kinh</strong>, <strong>Khu di tích Kim Liên</strong> (Nghệ An), <strong>Ngã ba Đồng Lộc</strong> (Hà Tĩnh), <strong>Thành cổ Quảng Trị – Cầu Hiền Lương</strong> và <strong>Quần thể Di tích Cố đô Huế</strong> (UNESCO 1993) cùng <strong>Quốc học Huế</strong>.</p>',
      cultureCraftHtml:
        '<ul><li><strong>Âm nhạc & lễ hội:</strong> Dân ca Ví, Giặm Nghệ Tĩnh (UNESCO 2014), Ca Huế trên sông Hương, Nhã nhạc cung đình Huế (UNESCO 2003), lễ hội Đền Sòng, lễ hội Lam Kinh.</li><li><strong>Làng nghề & mỹ nghệ:</strong> Đúc đồng Trà Đông (Thanh Hóa), nón lá bài thơ Huế, pháp lam Huế, tranh làng Sình, mộc dân dụng xứ Nghệ.</li><li><strong>Ẩm thực đặc trưng:</strong> Nem chua Thanh Hóa, cháo lươn Nghệ An, kẹo cu đơ Hà Tĩnh, ẩm thực cung đình và bún bò Huế.</li></ul>',
      quoteText: 'Sông Hương núi Ngự ngàn năm, giữ hồn cố đô, nối mạch non sông.',
      quoteAuthor: 'Khái quát di sản văn hóa Thuận Hóa – Phú Xuân',
      quoteSource: 'Tư liệu Giáo dục địa phương Bắc Trung Bộ',
      traditionModernHtml:
        '<p>Trong thế kỷ XX, cao trào Xô viết Nghệ Tĩnh (1930–1931), chiến thắng bảo vệ cầu Hàm Rồng (1965) và tuyến lửa Quảng Trị đã trở thành biểu tượng ý chí Việt Nam. Từ ngày 1/1/2025, <strong>Huế trở thành thành phố trực thuộc Trung ương</strong> trên nền tảng bảo tồn di sản kết hợp đô thị xanh – thông minh.</p>',
      faqs: [
        {
          question: 'Vùng Bắc Trung Bộ sở hữu di sản UNESCO đầu tiên nào của Việt Nam?',
          answer:
            'Quần thể Di tích Cố đô Huế là di sản văn hóa thế giới đầu tiên của Việt Nam được UNESCO ghi danh ngày 11/12/1993.',
        },
        {
          question: 'Di sản phi vật thể nào đại diện cho tâm hồn lao động xứ Nghệ?',
          answer: 'Dân ca Ví, Giặm Nghệ Tĩnh, được UNESCO ghi danh năm 2014.',
        },
      ],
    }),
  },
  {
    slug: 'tong-quan-lich-su-duyen-hai-nam-trung-bo-tay-nguyen',
    regionSlug: 'duyen-hai-nam-trung-bo-tay-nguyen',
    title: 'Tổng quan Lịch sử và Văn hóa vùng Duyên hải Nam Trung Bộ và Tây Nguyên',
    summary:
      'Không gian giao thoa độc đáo giữa di sản biển Sa Huỳnh – Champa – thương cảng Hội An, đất võ Tây Sơn, chủ quyền Hoàng Sa – Trường Sa và không gian văn hóa cồng chiêng Tây Nguyên.',
    categorySlug: 'to-chuc-xa-hoi',
    coverImageUrl: VERIFIED_COVER_URLS.SOUTH_CENTRAL_HIGHLANDS,
    coverCaption: 'Không gian đền đài truyền thống và chiều sâu văn hóa miền Trung – Tây Nguyên.',
    metadata: {
      aliases: ['Lịch sử miền Trung – Tây Nguyên', 'Văn hóa Champa – Tây Sơn – Cồng chiêng', 'Giáo dục địa phương Nam Trung Bộ'],
      sources: [
        'Viện Sử học — Lịch sử Việt Nam',
        'Cổng thông tin tỉnh Quảng Ngãi (Lễ Khao lề thế lính Hoàng Sa tại Lý Sơn) & UNESCO',
      ],
    },
    contentBlocks: buildRegionalBlocks({
      prefix: 'lh-dhntb',
      eyebrowNote:
        'Kết nối biển và cao nguyên gồm 6 tỉnh/thành sau sắp xếp 2025: Đà Nẵng (gồm Quảng Nam), Quảng Ngãi (gồm Kon Tum), Gia Lai (gồm Bình Định), Đắk Lắk (gồm Phú Yên), Khánh Hòa (gồm Ninh Thuận) và Lâm Đồng (gồm Đắk Nông, Bình Thuận).',
      keyFactsHtml:
        '<ul><li><strong>Quy mô:</strong> 6 tỉnh/thành sau sắp xếp 2025.</li><li><strong>Tỉnh trọng điểm giai đoạn 1:</strong> Đà Nẵng, Gia Lai, Đắk Lắk.</li><li><strong>Lưu ý sử liệu:</strong> Lễ Khao lề thế lính Hoàng Sa (đảo Lý Sơn) thuộc tỉnh <strong>Quảng Ngãi</strong> (#231).</li></ul>',
      introHtml:
        '<p>Duyên hải Nam Trung Bộ và Tây Nguyên là nơi gặp gỡ kỳ diệu giữa <strong>văn minh biển</strong> năng động và <strong>văn minh đại ngàn</strong> đậm chất sử thi. Sự sắp xếp địa giới năm 2025 tái kết nối các trục tự nhiên – lịch sử lâu đời như Đà Nẵng – Hội An, Pleiku – Quy Nhơn (Tây Sơn Thượng – Hạ đạo), Buôn Ma Thuột – Tuy Hòa.</p>',
      formationHtml:
        '<p>Thời cổ – trung đại, dọc ven biển miền Trung tỏa sáng <strong>văn hóa Sa Huỳnh</strong> và các trung tâm vương quốc <strong>Champa</strong> (Mỹ Sơn, Trà Kiệu, Vijaya – Đồ Bàn, Panduranga). Từ thế kỷ XV–XVII, quá trình mở cõi Đại Việt tạo nên thừa tuyên Quảng Nam, phủ Phú Yên (1578) và thương cảng quốc tế <strong>Hội An</strong> sầm uất bậc nhất Đông Nam Á.</p><p>Trên cao nguyên, các dân tộc bản địa Gia Rai, Ba Na, Ê Đê, M’nông gìn giữ thiết chế buôn làng, sử thi và mối bang giao lịch sử như Thủy Xá – Hỏa Xá với triều Nguyễn.</p>',
      figuresHtml:
        '<ul><li><strong>Lương Văn Chánh:</strong> Người có công chiêu dân khai khẩn vùng đất Phú Yên cuối thế kỷ XVI.</li><li><strong>Ba anh em Tây Sơn (Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ):</strong> Khởi phát từ đất Tây Sơn Thượng – Hạ đạo năm 1771.</li><li><strong>Các đội hùng binh Hoàng Sa – Bắc Hải (Lý Sơn, Quảng Ngãi):</strong> Minh chứng sống động cho chủ quyền biển đảo Việt Nam.</li></ul>',
      heritageHtml:
        '<p><strong>Đô thị cổ Hội An</strong> và <strong>Khu đền tháp Mỹ Sơn</strong> (UNESCO 1999), cụm tháp Chăm Bình Định – Ninh Thuận – Khánh Hòa, <strong>Gành Đá Đĩa</strong> (Phú Yên), cùng hệ thống di tích chiến trường Tây Nguyên – Buôn Ma Thuột (1975).</p>',
      cultureCraftHtml:
        '<ul><li><strong>Di sản & lễ hội:</strong> Không gian văn hóa Cồng chiêng Tây Nguyên (UNESCO 2005), Nghệ thuật Bài chòi Trung Bộ (UNESCO 2017), Lễ Khao lề thế lính Hoàng Sa tại đảo Lý Sơn (Quảng Ngãi), Lễ hội Katê người Chăm, Lễ hội Cầu ngư ven biển.</li><li><strong>Làng nghề truyền thống:</strong> Gốm Thanh Hà, mộc Kim Bồng, lồng đèn Hội An, đá mỹ nghệ Non Nước, gốm Bàu Trúc, dệt thổ cẩm Tây Nguyên, võ cổ truyền Bình Định.</li><li><strong>Ẩm thực địa phương:</strong> Mì Quảng, cao lầu Hội An, bún chả cá Quy Nhơn, cơm gà Phú Yên, cà phê Buôn Ma Thuột và rượu cần đại ngàn.</li></ul>',
      quoteText: 'Hoàng Sa trời nước mênh mông, người đi thì có mà không thấy về.',
      quoteAuthor: 'Ca dao vùng biển Lý Sơn (Quảng Ngãi)',
      quoteSource: 'Ký ức dân gian gắn với Lễ Khao lề thế lính Hoàng Sa',
      traditionModernHtml:
        '<p>Từ cuộc kháng chiến mở màn tại Đà Nẵng (1858), phong trào chống thuế Trung Kỳ (1908), khởi nghĩa Ba Tơ (1945) đến chiến thắng Buôn Ma Thuột (10/3/1975), vùng đất này giàu truyền thống bất khuất. Hiện nay, đây là cửa ngõ kinh tế biển, du lịch di sản quốc tế, năng lượng tái tạo và nông sản xuất khẩu chủ lực.</p>',
      faqs: [
        {
          question: 'Lễ Khao lề thế lính Hoàng Sa gắn với địa phương nào?',
          answer:
            'Lễ Khao lề thế lính Hoàng Sa được tổ chức tại đảo Lý Sơn, thuộc tỉnh Quảng Ngãi (#231).',
        },
        {
          question: 'Ý nghĩa của việc gắn kết Gia Lai – Bình Định trong lịch sử?',
          answer:
            'Tái kết nối liền mạch vùng Tây Sơn Thượng đạo (An Khê – Gia Lai) và Tây Sơn Hạ đạo – Quy Nhơn (Bình Định), vốn là một không gian lịch sử thống nhất của phong trào Tây Sơn thế kỷ XVIII.',
        },
      ],
    }),
  },
  {
    slug: 'tong-quan-lich-su-dong-nam-bo',
    regionSlug: 'dong-nam-bo',
    title: 'Tổng quan Lịch sử và Văn hóa vùng Đông Nam Bộ',
    summary:
      'Hành trình hơn 300 năm từ phủ Gia Định (1698), thành Sài Gòn, phong trào công nhân Ba Son, Chiến dịch Hồ Chí Minh (1975) đến siêu đô thị công nghiệp – cảng biển TP. Hồ Chí Minh.',
    categorySlug: 'to-chuc-xa-hoi',
    coverImageUrl: VERIFIED_COVER_URLS.SOUTHEAST,
    coverCaption: 'Biểu tượng lịch sử gắn với hành trình dựng nước và mở cõi phương Nam.',
    metadata: {
      aliases: ['Lịch sử Sài Gòn – Gia Định', 'Lịch sử miền Đông Nam Bộ', 'Giáo dục địa phương Đông Nam Bộ'],
      sources: [
        'Viện Sử học — Lịch sử Việt Nam',
        'Gia Định thành thông chí (Trịnh Hoài Đức) & UNESCO (Đờn ca tài tử 2013)',
      ],
    },
    contentBlocks: buildRegionalBlocks({
      prefix: 'lh-dnb',
      eyebrowNote:
        'Bao quát 3 tỉnh/thành sau sắp xếp 2025: TP. Hồ Chí Minh (hợp nhất TP.HCM, Bình Dương, Bà Rịa – Vũng Tàu), Đồng Nai (gồm Bình Phước) và Tây Ninh (gồm Long An).',
      keyFactsHtml:
        '<ul><li><strong>Quy mô:</strong> 3 tỉnh/thành sau sắp xếp 2025.</li><li><strong>Tỉnh/thành trọng điểm giai đoạn 1:</strong> TP. Hồ Chí Minh.</li><li><strong>Di sản nổi bật:</strong> Đờn ca tài tử Nam Bộ (UNESCO 2013), Bến Nhà Rồng, Địa đạo Củ Chi, Côn Đảo.</li></ul>',
      introHtml:
        '<p>Đông Nam Bộ là vùng đất trẻ trung, năng động và cởi mở nhất cả nước — nơi hội tụ cư dân khắp ba miền cùng cộng đồng Hoa, Khmer, Chăm trong suốt hơn ba thế kỷ khẩn hoang. Chính sự giao thoa ấy đã tạo nên bản sắc <strong>phóng khoáng, sáng tạo và trọng nghĩa tình</strong> của vùng Sài Gòn – Gia Định.</p>',
      formationHtml:
        '<p>Mốc <strong>1698</strong> đánh dấu Thống suất Nguyễn Hữu Cảnh kinh lược phương Nam, lập <strong>phủ Gia Định</strong> (gồm dinh Trấn Biên và dinh Phiên Trấn). Từ đó, mạng lưới cảng thị Bến Nghé, Chợ Lớn và Cù lao Phố nhanh chóng vươn lên thành trung tâm thương mại sầm uất của phương Nam.</p><p>Sang thế kỷ XX, Sài Gòn – Chợ Lớn – Biên Hòa – Thủ Dầu Một hình thành các xưởng đóng tàu, xay xát gạo, cao su và tuyến đường sắt đầu tiên ở Việt Nam. Năm 1976, Sài Gòn – Gia Định vinh dự mang tên <strong>TP. Hồ Chí Minh</strong>; năm 2025 hợp nhất với Bình Dương và Bà Rịa – Vũng Tàu mở ra siêu vùng đô thị – công nghiệp – cảng biển quốc tế.</p>',
      figuresHtml:
        '<ul><li><strong>Nguyễn Hữu Cảnh & Trịnh Hoài Đức:</strong> Mở mang thiết chế hành chính và chép sử vùng Gia Định (<em>Gia Định thành thông chí</em>).</li><li><strong>Nguyễn Tất Thành (Hồ Chí Minh):</strong> Rời bến Nhà Rồng ngày 5/6/1911 tìm đường cứu nước.</li><li><strong>Tôn Đức Thắng & công nhân Ba Son:</strong> Ghi dấu bước trưởng thành của giai cấp công nhân Việt Nam.</li></ul>',
      heritageHtml:
        '<p><strong>Bến Nhà Rồng</strong> (Bảo tàng Hồ Chí Minh), <strong>Dinh Độc Lập</strong> (Hội trường Thống Nhất), <strong>Địa đạo Củ Chi</strong>, <strong>Khu di tích Côn Đảo</strong>, <strong>Nhà thờ Đức Bà – Bưu điện Trung tâm</strong> và <strong>Trung ương Cục miền Nam</strong> (Tây Ninh).</p>',
      cultureCraftHtml:
        '<ul><li><strong>Nghệ thuật & lễ hội:</strong> Đờn ca tài tử Nam Bộ (UNESCO 2013), Cải lương, Hát bội Nam Bộ, lễ hội Bà Thiên Hậu, lễ vía Bà Chúa Xứ và lễ hội Nghinh Ông ven biển Vũng Tàu.</li><li><strong>Làng nghề truyền thống:</strong> Gốm Lái Thiêu – Biên Hòa, sơn mài Tương Bình Hiệp, bánh tráng Trảng Bàng, dệt lưới và nước mắm ven biển.</li><li><strong>Ẩm thực đa văn hóa:</strong> Cơm tấm Sài Gòn, hủ tiếu Nam Vang, bánh mì, gỏi cuốn và ẩm thực Chợ Lớn phong phú.</li></ul>',
      quoteText: 'Trên bến dưới thuyền, đất lành tụ nghĩa phương Nam.',
      quoteAuthor: 'Truyền thống đô thị Sài Gòn – Gia Định',
      quoteSource: 'Tư liệu Giáo dục địa phương Đông Nam Bộ',
      traditionModernHtml:
        '<p>Từ trận Gia Định 1859, phong trào công nhân Ba Son 1925, chiến trường Mậu Thân 1968 đến <strong>Chiến dịch Hồ Chí Minh 30/4/1975</strong>, vùng đất miền Đông luôn ở tuyến đầu lịch sử. Sau Đổi mới, nơi đây đi đầu mô hình khu chế xuất (Tân Thuận 1991), đường sắt đô thị (Metro số 1 năm 2024) và trung tâm tài chính – công nghệ vùng phía Nam.</p>',
      faqs: [
        {
          question: 'Mốc 1698 có ý nghĩa gì với vùng TP. Hồ Chí Minh và Đông Nam Bộ?',
          answer:
            'Năm 1698, Nguyễn Hữu Cảnh lập phủ Gia Định, đánh dấu sự xác lập chính thức về hành chính và chủ quyền của Đại Việt trên vùng đất Sài Gòn – Đồng Nai.',
        },
        {
          question: 'Vì sao các bài tiểu sử chung về Chủ tịch Hồ Chí Minh không tự ghép vào Timeline TP.HCM?',
          answer:
            'Để tránh nhiễu phạm vi lịch sử địa phương: chỉ các sự kiện gắn trực tiếp với không gian TP. Hồ Chí Minh / Sài Gòn – Gia Định (như Bến Nhà Rồng 1911, Chiến dịch Hồ Chí Minh 1975, đổi tên thành phố 1976) mới đưa vào dòng thời gian tỉnh/thành.',
        },
      ],
    }),
  },
  {
    slug: 'tong-quan-lich-su-dong-bang-song-cuu-long',
    regionSlug: 'dong-bang-song-cuu-long',
    title: 'Tổng quan Lịch sử và Văn hóa vùng Đồng bằng sông Cửu Long',
    summary:
      'Bề dày trầm tích Óc Eo – Phù Nam, công cuộc khẩn hoang Hà Tiên – Châu Đốc, kỳ công kênh đào Thoại Hà – Vĩnh Tế và bản sắc văn hóa sông nước Nam Bộ.',
    categorySlug: 'to-chuc-xa-hoi',
    coverImageUrl: VERIFIED_COVER_URLS.MEKONG,
    coverCaption: 'Hiện vật khảo cổ văn hóa Óc Eo tại vùng châu thổ sông Cửu Long.',
    metadata: {
      aliases: ['Lịch sử miền Tây Nam Bộ', 'Văn hóa sông nước Cửu Long', 'Giáo dục địa phương ĐBSCL'],
      sources: [
        'Viện Sử học — Lịch sử Việt Nam',
        'Tư liệu khảo cổ Óc Eo (An Giang) & UNESCO (Đờn ca tài tử Nam Bộ 2013)',
      ],
    },
    contentBlocks: buildRegionalBlocks({
      prefix: 'lh-dbscl',
      eyebrowNote:
        'Kết nối 5 tỉnh/thành sau sắp xếp 2025: Cần Thơ (gồm Sóc Trăng, Hậu Giang), Đồng Tháp (gồm Tiền Giang), Vĩnh Long (gồm Bến Tre, Trà Vinh), An Giang (gồm Kiên Giang) và Cà Mau (gồm Bạc Liêu).',
      keyFactsHtml:
        '<ul><li><strong>Quy mô:</strong> 5 tỉnh/thành sau sắp xếp 2025.</li><li><strong>Tỉnh trọng điểm giai đoạn 1:</strong> An Giang (gồm Kiên Giang).</li><li><strong>Di sản nổi bật:</strong> Văn hóa Óc Eo – Ba Thê, Kênh Vĩnh Tế – Thoại Hà, Đờn ca tài tử Nam Bộ, Chợ nổi sông nước.</li></ul>',
      introHtml:
        '<p>Đồng bằng sông Cửu Long là vùng đất cuối cùng của hành trình mở cõi phương Nam nhưng lại ẩn chứa lớp trầm tích cổ đại rực rỡ từ <strong>văn hóa Óc Eo – vương quốc Phù Nam</strong> đầu Công nguyên. Hệ thống sông rạch chằng chịt đã kiến tạo lối sống “một tấc đất, một con nước” đặc trưng của cư dân Kinh – Khmer – Hoa – Chăm.</p>',
      formationHtml:
        '<p>Thế kỷ I–VII, cảng thị <strong>Óc Eo</strong> (Ba Thê, An Giang) kết nối thương mại giữa Ấn Độ Dương và Biển Đông qua mạng lưới kênh cổ. Từ thế kỷ XVII–XVIII, cộng đồng người Việt, Hoa (tiêu biểu là <strong>Mạc Cửu</strong> khai phá Hà Tiên 1708) và người Khmer cùng biến vùng đầm lầy hoang vu thành vựa lúa lớn nhất nước.</p><p>Đầu thế kỷ XIX, các công trình kênh đào <strong>Thoại Hà</strong> và <strong>Vĩnh Tế</strong> (1818–1824) hoàn thiện mạng giao thông – thủy lợi và bảo vệ biên giới Tây Nam. Năm 2025, sáp nhập An Giang – Kiên Giang nối liền không gian di sản núi Ba Thê – Thất Sơn với vùng biển đảo Hà Tiên – Phú Quốc.</p>',
      figuresHtml:
        '<ul><li><strong>Mạc Cửu & Mạc Thiên Tứ:</strong> Khai phá Hà Tiên và sáng lập Tao đàn Chiêu Anh Các (1736).</li><li><strong>Nguyễn Văn Thoại (Thoại Ngọc Hầu):</strong> Đốc suất đào kênh Thoại Hà và kênh Vĩnh Tế lịch sử.</li><li><strong>Nguyễn Trung Trực:</strong> Người anh hùng Rạch Giá với chiến công và khí phách bất khuất năm 1868.</li></ul>',
      heritageHtml:
        '<p><strong>Khu di tích khảo cổ Óc Eo – Ba Thê</strong>, <strong>Lăng Thoại Ngọc Hầu</strong>, <strong>Khu di tích Mạc Cửu – Hà Tiên</strong>, <strong>Di tích Gò Tháp</strong> (Đồng Tháp), chiến thắng <strong>Rạch Gầm – Xoài Mút</strong> (1785), và quần thể chùa Khmer Nam Bộ.</p>',
      cultureCraftHtml:
        '<ul><li><strong>Lễ hội & đời sống sông nước:</strong> Đờn ca tài tử Nam Bộ (UNESCO 2013), văn hóa Chợ nổi, Lễ hội Vía Bà Chúa Xứ núi Sam, Ok Om Bok và Chol Chnam Thmay của đồng bào Khmer, lễ hội Nguyễn Trung Trực (Rạch Giá).</li><li><strong>Làng nghề truyền thống:</strong> Nước mắm Phú Quốc, dệt lụa Tân Châu, chiếu Định Yên, gốm đỏ Vĩnh Long, làng hoa Sa Đéc, kẹo dừa Bến Tre.</li><li><strong>Ẩm thực miền Tây:</strong> Lẩu mắm, bún cá Châu Đốc, hủ tiếu Mỹ Tho – Sa Đéc, bánh xèo miền Tây, trái cây miệt vườn tứ mùa.</li></ul>',
      quoteText: 'Bao giờ Tây nhổ hết cỏ nước Nam thì mới hết người Nam đánh Tây.',
      quoteAuthor: 'Nguyễn Trung Trực',
      quoteSource: 'Khí phách nghĩa sĩ miền Tây tại Rạch Giá (1868)',
      traditionModernHtml:
        '<p>Nhân dân miền Tây Nam Bộ góp sức lớn từ chiến thắng Rạch Gầm – Xoài Mút (1785), Đồng khởi Bến Tre (1960), Ấp Bắc (1963) đến công cuộc khẩn hoang Đồng Tháp Mười – Tứ giác Long Xuyên sau thống nhất. Ngày nay, vùng hướng tới nông nghiệp sinh thái thông minh, kinh tế biển đảo và thích ứng biến đổi khí hậu bền vững.</p>',
      faqs: [
        {
          question: 'Cảng thị Óc Eo thuộc nền văn minh cổ nào?',
          answer:
            'Cảng thị Óc Eo (tại Ba Thê, An Giang) là trung tâm thương mại – thủ công rực rỡ của vương quốc Phù Nam từ thế kỷ I đến thế kỷ VII.',
        },
        {
          question: 'Ý nghĩa của kênh Vĩnh Tế do Thoại Ngọc Hầu đốc suất đào (1819–1824)?',
          answer:
            'Kênh Vĩnh Tế vừa mở rộng giao thương – thoát lũ tưới tiêu cho vùng Tứ giác Long Xuyên, vừa là phòng tuyến đường thủy bảo vệ biên cương Tây Nam Tổ quốc.',
        },
      ],
    }),
  },
];
