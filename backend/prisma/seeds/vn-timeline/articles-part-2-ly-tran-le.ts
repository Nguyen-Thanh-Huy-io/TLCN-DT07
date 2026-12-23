/**
 * Bộ 8 bài viết flagship Phần 2 (Thời Lý – Trần – Hồ – Lê sơ – Mạc – Trịnh–Nguyễn – Tây Sơn)
 * cho dòng thời gian lịch sử Việt Nam HISGO.
 *
 * - KHÔNG sử dụng Vertex AI hay API AI nào.
 * - Toàn bộ ảnh lấy từ `verified-images.json` qua `loadVerifiedImagesMap` & `pickArticleImages`.
 * - Mỗi bài đạt >= 1.900 từ tiếng Việt học thuật chuẩn xác (mục tiêu 1.950 – 2.300 từ).
 * - Chỉ dùng HTML sạch (`<p>`, `<ul><li><strong>...</strong></li></ul>`, `<em>`), tuyệt đối KHÔNG dùng cú pháp Markdown.
 * - Xoay vòng đa dạng bố cục native HISGO và đảm bảo ID block duy nhất giữa toàn bộ 8 bài.
 */
import * as path from 'node:path';
import {
  CalloutBoxStyle,
  CalloutMediaAlign,
  CalloutVariant,
  ComparisonRowEmphasis,
  FlagshipArticleInput,
  ImageFrameStyle,
  MediaDisplayLayout,
  RowFrameStyle,
  RowLayoutMode,
  RowLayoutPresetId,
  TimelineOrientation,
  TimelineSceneStyle,
  VerifiedImageEntry,
  calloutBlock,
  characterBlock,
  comparisonTableBlock,
  faqBlock,
  galleryBlock,
  headingBlock,
  loadVerifiedImagesMap,
  pickArticleImages,
  quizBlock,
  quoteBlock,
  sectionRow2Col,
  sectionRow3Col,
  sectionRowWrap,
  singleImageBlock,
  textBlock,
  timelineBlock,
  toGalleryItems,
} from './block-builders';

const VERIFIED_IMAGES = loadVerifiedImagesMap(path.join(__dirname, 'verified-images.json'));

function safeImg(imgs: VerifiedImageEntry[], idx: number): VerifiedImageEntry {
  return imgs[Math.min(Math.max(idx, 0), imgs.length - 1)];
}

/**
 * Bài 1: Lý Thánh Tông đổi quốc hiệu Đại Việt (1054 – 1072)
 * Bố cục: MAGAZINE_4_8 + WRAP_LEFT (CAROUSEL/MUSEUM) + THREE_COLUMNS + STRIP/ARCHIVE + TIMELINE MUSEUM_SPLIT + COMPARISON_TABLE + CHARACTER + QUOTE + CALLOUT media RIGHT + CALLOUT collapsible + FAQ + QUIZ
 */
function buildLyThanhTongArticle(): FlagshipArticleInput {
  const slug = 'ly-thanh-tong-quoc-hieu-dai-viet-1054';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const cover = safeImg(imgs, 0);
  const img1 = safeImg(imgs, 1);
  const img2 = safeImg(imgs, 2);
  const img3 = safeImg(imgs, 3);

  return {
    slug,
    title: 'Lý Thánh Tông đổi quốc hiệu Đại Việt (1054) và bước trưởng thành toàn diện của vương triều Lý (1054 – 1072)',
    summary:
      'Năm 1054, ngay khi lên ngôi kế vị phụ vương Lý Thái Tông, vua Lý Thánh Tông đổi quốc hiệu từ Đại Cồ Việt thành Đại Việt — danh xưng gắn bó với lịch sử dân tộc suốt gần tám thế kỷ. Trong 18 năm trị vì (1054 – 1072), ông kết hợp hài hòa tinh thần nhân trị, Phật giáo khoan dung với kỷ cương pháp luật, xây dựng Văn Miếu (1070), củng cố quân lực và mở rộng bờ cõi phía Nam, đưa Đại Việt bước vào thời kỳ phồn vinh bền vững.',
    categorySlug: 'trieu-dai-phong-kien',
    topicSlug: 'nha-ly',
    dateText: '1054 – 1072',
    startYear: 1054,
    endYear: 1072,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Quốc hiệu Đại Việt',
        'Vua Lý Thánh Tông',
        'Xây dựng Văn Miếu 1070',
        'Triều Lý thịnh trị',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Bản kỷ, Quyển III – Kỷ nhà Lý: Thánh Tông Hoàng đế).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 2: Từ thế kỷ X đến thế kỷ XIV, NXB Khoa học Xã hội.',
        'Trần Trọng Kim, Việt Nam sử lược, NXB Văn học.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'ly-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'ly-profile',
            'Hồ sơ nhanh',
            '<ul><li><strong>Hoàng đế:</strong> Lý Thánh Tông (Lý Nhật Tôn, 1023 – 1072)</li><li><strong>Thời gian trị vì:</strong> 1054 – 1072 (18 năm)</li><li><strong>Quốc hiệu mới:</strong> Đại Việt (đổi năm Giáp Ngọ 1054)</li><li><strong>Kinh đô:</strong> Thăng Long (Hà Nội ngày nay)</li><li><strong>Niên hiệu:</strong> Long Thụy Thái Bình, Chương Thánh Gia Khánh, Long Chương Thiên Tự, Thiên Huống Bảo Tượng, Thần Vũ</li><li><strong>Dấu ấn văn hóa:</strong> Xây Văn Miếu (1070), lập thiền phái Thảo Đường (1069)</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'ly-lead',
            '<p>Giữa thế kỷ XI, sau hơn bốn thập kỷ kể từ khi Lý Công Uẩn dời đô về Thăng Long (1010), vương triều Lý đã hoàn tất giai đoạn đặt nền móng thể chế, ban hành bộ luật thành văn đầu tiên <em>Hình thư</em> (1042) và ổn định mạng lưới hành chính từ trung ương đến địa phương. Trong bối cảnh đất nước đang bước sang ngưỡng cửa phát triển mới, năm Giáp Ngọ (<strong>1054</strong>), Hoàng thái tử <strong>Lý Nhật Tôn</strong> lên ngôi hoàng đế — sử gọi là <strong>Lý Thánh Tông</strong> — và lập tức ban chiếu đổi quốc hiệu từ <em>Đại Cồ Việt</em> sang <strong>Đại Việt</strong>.</p><p>Quyết định đổi quốc hiệu tưởng chừng ngắn gọn ấy mang tầm vóc tư tưởng sâu sắc. Từ sự kết hợp song ngữ Hán – Việt thời Đinh (<em>Đại Cồ Việt</em>), nay nhà nước chính thức mang danh xưng <strong>Đại Việt</strong> vừa trang trọng theo chuẩn mực điển chế khu vực Đông Á, vừa khẳng định trực tiếp tầm vóc độc lập, bình đẳng và tự hào dân tộc của một quốc gia đã định hình rõ rệt về lãnh thổ, kinh tế, luật pháp và văn hiến.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('ly-h-context', 2, '1. Từ Đại Cồ Việt (968) đến Đại Việt (1054): Khẳng định vị thế quốc gia'),
      sectionRowWrap(
        'ly-wrap-left-context',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('ly-carousel-mini', {
            title: 'Di sản kiến trúc và văn hiến thời Lý',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hình ảnh tư liệu gắn liền với triều Lý và không gian văn hiến Thăng Long thời Đại Việt.',
            items: toGalleryItems('ly-mini', imgs),
          }),
        ],
        [
          textBlock(
            'ly-context-text',
            '<p>Để hiểu trọn vẹn ý nghĩa của mốc năm 1054, cần nhìn lại hành trình hơn tám mươi năm hình thành nhà nước quân chủ tập quyền độc lập kể từ sau thời Bắc thuộc. Năm 968, Đinh Bộ Lĩnh xưng đế và đặt quốc hiệu <strong>Đại Cồ Việt</strong> trong hoàn cảnh đất nước vừa thoát khỏi Loạn 12 sứ quân, còn phải dựa vào địa thế hiểm trở Hoa Lư để phòng thủ. Đến năm 1010, Lý Thái Tổ dời đô về <strong>Thăng Long</strong>, mở rộng tầm nhìn từ phòng thủ cục bộ sang kiến thiết trung tâm chính trị – kinh tế – văn hóa của cả đồng bằng sông Hồng. Dưới thời Lý Thái Tông (1028 – 1054), triều đình dẹp yên nạn Tam vương tranh ngôi, hoàn thiện bộ máy quan chế, đắp thành, mở chợ và ban hành bộ <em>Hình thư</em> (1042) — dấu mốc pháp trị đầu tiên của nước nhà.</p><p>Lý Thánh Tông kế thừa cơ nghiệp khi thế nước đã vững vàng hiếm có. Từ thuở làm Hoàng thái tử (tước Khai Hoàng vương), ông đã sớm được rèn luyện trong triều chính, nhiều lần trực tiếp cầm quân trấn áp phản loạn và nắm quyền nhiếp chính khi phụ vương viễn chinh. Chính nhờ vốn trải nghiệm thực tế ấy, khi đăng quang vào tháng 10 âm lịch năm 1054 ở tuổi 31, ông đặt ngay niên hiệu <em>Long Thụy Thái Bình</em> và long trọng công bố quốc hiệu <strong>Đại Việt</strong>.</p><p>Trong gần tám trăm năm tiếp theo — xuyên suốt các triều đại Lý, Trần, Lê sơ, Mạc, Lê Trung hưng cho đến hết thời Tây Sơn (năm 1804 mới đổi sang Việt Nam dưới triều Nguyễn) — quốc hiệu <strong>Đại Việt</strong> trở thành biểu tượng thiêng liêng gắn liền với những trang sử hào hùng nhất của dân tộc: từ phòng tuyến sông Như Nguyệt, ba lần đại thắng Mông – Nguyên, hào khí Lam Sơn đến đại thắng Ngọc Hồi – Đống Đa. Sự trường tồn bền bỉ của hai tiếng Đại Việt chứng tỏ tầm nhìn chính trị và ý thức tự chủ rất sớm của vua Lý Thánh Tông.</p><p>Không chỉ dừng lại ở danh xưng trên văn bản, triều đình Lý Thánh Tông còn củng cố tính chính thống bằng việc thiết lập nghi lễ triều nghi chặt chẽ, quy định phẩm phục văn võ quan lại, tổ chức lại các phủ, châu, lộ và đặt tên mới cho nhiều đơn vị quân đội (năm 1059) nhằm nâng cao tính chuyên nghiệp của cấm quân bảo vệ kinh thành Thăng Long.</p>',
          ),
        ],
        40,
      ),

      headingBlock('ly-h-pillars', 2, '2. Ba trụ cột trị quốc của thời đại Lý Thánh Tông'),
      sectionRow3Col(
        'ly-3col-pillars',
        [
          calloutBlock(
            'ly-pillar-1',
            'Nhân trị & Pháp luật',
            '<p>Vận dụng tinh thần từ bi Phật giáo vào việc hình pháp. Mùa đông năm 1055, thấy trời rét buốt, vua thương người tù thiếu áo đói cơm nên hạ lệnh phát chăn chiếu và cấp cơm hai bữa mỗi ngày. Khi xử án, vua thường giảm nhẹ hình phạt, không giết oan, lấy giáo hóa làm trọng nhưng vẫn giữ kỷ cương bộ <em>Hình thư</em>.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'ly-pillar-2',
            'Văn hiến & Giáo dục',
            '<p>Năm <strong>1070</strong>, triều đình cho xây dựng <strong>Văn Miếu</strong> ở phía Nam kinh thành Thăng Long, đắp tượng Chu Công, Khổng Tử, Tứ phối và vẽ tranh Thất thập nhị hiền để bốn mùa tế lễ, đồng thời đưa Hoàng thái tử Lý Càn Đức tới học — bước mở đầu trực tiếp cho nền giáo dục Nho học chính quy của Đại Việt.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'ly-pillar-3',
            'Quân sự & Mở rộng bờ cõi',
            '<p>Chỉnh đốn cấm quân, duy trì chính sách <em>ngụ binh ư nông</em> linh hoạt. Năm <strong>1069</strong>, đích thân vua cầm quân cùng Thái úy Lý Thường Kiệt nam chinh Chiêm Thành, thu về ba châu <strong>Bố Chính, Địa Lý, Ma Linh</strong> (Quảng Bình – bắc Quảng Trị ngày nay), bảo vệ vững chắc biên cương phía Nam.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('ly-h-culture', 2, '3. Tam giáo đồng nguyên, tháp Báo Thiên và Văn Miếu (1070)'),
      textBlock(
        'ly-culture-text',
        '<p>Đặc sắc nổi bật của văn hóa Đại Việt thời Lý Thánh Tông là tinh thần <strong>dung hợp Tam giáo</strong> (Phật – Nho – Đạo) một cách mềm mại, thực tế và không cực đoan. Trong khi Nho giáo bắt đầu được nhà nước trọng dụng để đào tạo quan lại hành chính và xác lập trật tự đạo lý, Phật giáo vẫn giữ vị trí tinh thần chủ đạo trong triều đình lẫn làng xã. Bản thân Lý Thánh Tông là một vị vua sùng đạo sâu sắc nhưng không rơi vào mê tín hay xa rời chính sự. Năm <strong>1057</strong>, ông cho dựng <strong>tháp Báo Thiên</strong> (Đại Thắng Tư Thiên bảo tháp) cao mười hai tầng ở kinh thành Thăng Long — một trong "An Nam tứ đại khí" lừng danh — đồng thời đúc chuông lớn ở chùa Sùng Khánh và nhiều công trình kiến trúc nghệ thuật chạm khắc tinh xảo mang đậm bản sắc Việt.</p><p>Đặc biệt, sau chuyến nam chinh năm 1069, trong số những người Chiêm Thành bị đưa về Thăng Long có một nhà sư thông tuệ tên là <strong>Thảo Đường</strong>. Nhận ra tri thức uyên bác của vị thiền sư, vua Lý Thánh Tông không những kính trọng mời trụ trì chùa Khai Quốc mà còn theo học và trở thành <strong>sơ tổ đời thứ nhất của dòng thiền Thảo Đường</strong> — một thiền phái thuần Việt mang tính trí thức cao, thu hút đông đảo quan lại và vương tôn tham gia suốt hơn một thế kỷ sau đó.</p><p>Song hành cùng Phật giáo, bước ngoặt lịch sử về giáo dục được đánh dấu vào mùa thu năm <strong>1070</strong> khi Lý Thánh Tông cho xây dựng <strong>Văn Miếu</strong> tại kinh thành Thăng Long. Nếu trước đó nhân tài hành chính chủ yếu tuyển chọn qua giới tăng lữ thông hiểu chữ Hán hoặc con em quý tộc tập ấm, thì sự ra đời của Văn Miếu đã mở ra không gian tôn vinh truyền thống hiếu học và chuẩn hóa hệ thống tri thức Nho gia. Chỉ ba năm sau khi Lý Thánh Tông băng hà, con trai ông là Lý Nhân Tông (với sự phụ chính của Thái hậu Ỷ Lan và Thái úy Lý Thường Kiệt) đã nối tiếp tầm nhìn ấy bằng việc mở <strong>khoa thi Nho học đầu tiên năm 1075</strong> (Tam trường) và dựng <strong>Quốc Tử Giám năm 1076</strong> — trường đại học đầu tiên của Việt Nam.</p>',
      ),

      galleryBlock('ly-gallery-strip', {
        title: 'Dải ảnh lưu trữ: Không gian di sản Đại Việt thời Lý',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bộ sưu tập hình ảnh đã kiểm chứng minh họa giai đoạn Lý Thánh Tông đổi quốc hiệu Đại Việt và kiến thiết văn hiến Thăng Long.',
        items: toGalleryItems('ly-strip', imgs),
      }),

      timelineBlock(
        'ly-timeline',
        'Những cột mốc chính trong 18 năm trị vì của Lý Thánh Tông (1054 – 1072)',
        'Theo dõi tiến trình củng cố quốc hiệu, pháp luật, văn hóa và biên cương nước Đại Việt.',
        [
          {
            id: 'ly-n1',
            year: '1054',
            dateLabel: 'Tháng 10 âm lịch 1054',
            title: 'Lên ngôi và đổi quốc hiệu thành Đại Việt',
            description:
              'Lý Nhật Tôn kế vị vua cha Lý Thái Tông, lấy niên hiệu Long Thụy Thái Bình và chính thức đổi quốc hiệu Đại Cồ Việt thành Đại Việt.',
            locationName: 'Kinh thành Thăng Long',
            role: 'Bước ngoặt quốc hiệu',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
            detailContent:
              '<p>Việc đổi quốc hiệu năm 1054 thể hiện sự trưởng thành vượt bậc về năng lực quản lý, ý thức dân tộc và vị thế ngoại giao độc lập của quốc gia Việt Nam sau gần 90 năm tự chủ hoàn toàn.</p>',
          },
          {
            id: 'ly-n2',
            year: '1055',
            dateLabel: 'Mùa đông 1055',
            title: 'Ban hành chính sách nhân đạo với tù nhân',
            description:
              'Giữa mùa đông giá rét, nhà vua hạ lệnh cấp chăn chiếu, cơm ăn hai bữa cho tù nhân và nhắc nhở quan lại giảm nhẹ hình phạt, không giết oan người vô tội.',
            locationName: 'Cấm thành Thăng Long',
            role: 'Nhân trị',
            thumbnailUrl: img1.url,
            mediaCaption: img1.caption,
            detailContent:
              '<p>Lời dạy nổi tiếng của Lý Thánh Tông với các quan coi ngục về nỗi khổ của người bị giam giữ đã trở thành chuẩn mực đạo đức quân chủ hiếm có trong lịch sử trung đại Đông Á.</p>',
          },
          {
            id: 'ly-n3',
            year: '1057 – 1059',
            dateLabel: '1057 – 1059',
            title: 'Dựng tháp Báo Thiên và cải tổ quân đội',
            description:
              'Năm 1057 cho xây tháp Báo Thiên cao 12 tầng tại kinh đô; năm 1059 đặt quy chế áo mũ triều thần và cải tổ biên chế các đội cấm quân.',
            locationName: 'Thăng Long',
            role: 'Kiến thiết & quân chế',
            thumbnailUrl: img2.url,
            mediaCaption: img2.caption,
            detailContent:
              '<p>Bên cạnh việc xây dựng các công trình Phật giáo tiêu biểu, triều đình chú trọng chuẩn hóa áo mũ phẩm trật và tăng cường huấn luyện binh lính chuẩn bị ứng phó sức ép biên giới từ nhà Tống.</p>',
          },
          {
            id: 'ly-n4',
            year: '1069',
            dateLabel: '1069',
            title: 'Nam chinh Chiêm Thành, thu ba châu biên giới',
            description:
              'Nhà vua đích thân thống lĩnh thủy bộ tiến vào phương Nam cùng Lý Thường Kiệt, mở rộng lãnh thổ thêm ba châu Bố Chính, Địa Lý, Ma Linh; cùng năm lập dòng thiền Thảo Đường.',
            locationName: 'Chiêm Thành – vùng Quảng Bình ngày nay',
            role: 'Mở rộng bờ cõi',
            thumbnailUrl: img3.url,
            mediaCaption: img3.caption,
            detailContent:
              '<p>Chiến dịch năm 1069 diễn ra gọn gàng và mang tính phòng vệ chủ động nhằm loại bỏ nguy cơ quấy nhiễu phía Nam trước khi dồn toàn lực đối phó âm mưu bành trướng của nhà Tống ở phía Bắc.</p>',
          },
          {
            id: 'ly-n5',
            year: '1070',
            dateLabel: 'Tháng 8 âm lịch 1070',
            title: 'Xây dựng Văn Miếu ở kinh thành Thăng Long',
            description:
              'Triều đình cho đắp tượng Khổng Tử, Chu Công, Tứ phối và cho Hoàng thái tử Lý Càn Đức tới học tập, khởi nguồn truyền thống trọng học khoa bảng Đại Việt.',
            locationName: 'Văn Miếu – Thăng Long',
            role: 'Nền móng giáo dục',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
            detailContent:
              '<p>Văn Miếu năm 1070 đánh dấu bước chuyển từ giáo dục chủ yếu trong chùa chiền sang thiết chế học thuật nhà nước, chuẩn bị nhân sự cho bộ máy hành chính ngày càng phức tạp.</p>',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.MUSEUM_SPLIT,
          showImage: true,
          showLocation: true,
          showDetailButton: true,
        },
      ),

      headingBlock('ly-h-compare', 2, '4. Đối chiếu Đại Cồ Việt (thời Đinh – Tiền Lê) và Đại Việt (thời Lý Thánh Tông)'),
      comparisonTableBlock(
        'ly-compare',
        'So sánh diện mạo quốc gia giữa hai thời kỳ Đại Cồ Việt và Đại Việt',
        'Đại Cồ Việt (968 – 1054)',
        'Đại Việt – thời Lý Thánh Tông (1054 – 1072)',
        [
          {
            criteria: 'Quốc hiệu & Vị thế',
            colA: 'Đại Cồ Việt — kết hợp chữ Hán “Đại” và tiếng Việt cổ “Cồ”, nhấn mạnh ý chí độc lập sơ khai',
            colB: 'Đại Việt — danh xưng ngắn gọn, chuẩn mực, khẳng định ngang hàng với các đế chế phương Bắc',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Quốc hiệu Đại Việt tồn tại gần 8 thế kỷ sau năm 1054.',
          },
          {
            criteria: 'Kinh đô & Trung tâm quyền lực',
            colA: 'Hoa Lư (phòng thủ núi đá) chuyển sang Thăng Long (từ năm 1010)',
            colB: 'Thăng Long phát triển sầm uất, mở rộng hoàng thành, đền đài, tháp Báo Thiên, Văn Miếu',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Pháp luật & Triết lý trị nước',
            colA: 'Chế tài nghiêm khắc thời Đinh; đến Lý Thái Tông mới có Hình thư (1042)',
            colB: 'Pháp trị kết hợp nhân trị sâu sắc; giảm nhẹ hình phạt, chăm lo đời sống tù nhân và dân nghèo',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Giáo dục & Tôn giáo',
            colA: 'Phật giáo chiếm ưu thế tuyệt đối, tăng lữ giữ vai trò cố vấn chính trị',
            colB: 'Dung hợp Tam giáo; đặt nền giáo dục Nho học bằng việc xây dựng Văn Miếu năm 1070',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mục tiêu chiến lược',
            colA: 'Giữ vững độc lập, dẹp cát cứ và phòng bị phía Bắc',
            colB: 'Giữ vững độc lập, ổn định phía Nam và chuẩn bị tiềm lực cho kháng chiến chống Tống',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      headingBlock('ly-h-character', 2, '5. Chân dung nhà vua, ngoại giao với nhà Tống và sự chuẩn bị cho hậu thế'),
      sectionRow2Col(
        'ly-row-char',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('ly-char-ltt', {
            name: 'Lý Thánh Tông (Lý Nhật Tôn)',
            years: '1023 – 1072 (trị vì 1054 – 1072)',
            role: 'Hoàng đế thứ ba của vương triều Lý',
            summary:
              'Vị vua tiêu biểu cho lý tưởng nhân trị thời Lý: đổi quốc hiệu Đại Việt (1054), dựng Văn Miếu (1070), lập thiền phái Thảo Đường (1069) và chuẩn bị nhân sự xuất sắc như Lý Thường Kiệt, Nguyên phi Ỷ Lan.',
            avatarUrl: cover.url,
            detailContent:
              '<p>Sử thần nhà Hậu Lê đánh giá Lý Thánh Tông là bậc minh quân biết thương dân, trọng đạo, khoan hòa nhưng vẫn quyết đoán trong việc bảo vệ biên cương phía Nam và chấn chỉnh kỷ cương triều chính. Khi ông băng hà năm 1072, di sản ổn định chính trị và đội ngũ tướng tài do ông tin dùng đã giúp Đại Việt đứng vững trước cuộc xâm lược quy mô lớn của nhà Tống (1075 – 1077).</p>',
          }),
        ],
        [
          quoteBlock(
            'ly-quote',
            'Trẫm ở trong cung, sưởi lò than thú, mặc áo lông chồn còn thấy rét thế này, nghĩ đến người tù bị giam trong ngục, khổ sở về gông cùm, chưa rõ ngay gian, ăn không no bụng, mặc không kín thân, khốn khổ vì gió rét, hoặc có kẻ chết oan, trẫm rất thương xót.',
            'Vua Lý Thánh Tông (mùa đông năm 1055)',
            'Đại Việt sử ký toàn thư — Bản kỷ, Quyển III',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'ly-economy-callout',
        'Kinh tế nông nghiệp, thủy lợi và ngoại giao mềm dẻo với nhà Tống',
        '<p>Trong suốt giai đoạn 1054 – 1072, triều đình Lý Thánh Tông kiên trì chính sách <strong>khuyến nông</strong>, coi đê điều và thủy lợi là gốc rễ của ổn định xã hội. Khi xảy ra hạn hán hoặc mất mùa cục bộ, nhà vua thường ra chiếu xá giảm nửa số thuế ruộng, mở kho phát thóc cứu đói. Trong việc đối ngoại với phương Bắc, nhà Lý vẫn giữ lễ thông hiếu định kỳ với nhà Tống để duy trì môi trường hòa bình, nhưng đồng thời âm thầm chấn chỉnh quân đội và trọng dụng các danh tướng như <strong>Lý Thường Kiệt</strong> nhằm chủ động đối phó nếu Tống phát động chiến tranh. Cũng trong giai đoạn này, việc chọn người tài không phân biệt xuất thân — tiêu biểu là <strong>Nguyên phi Ỷ Lan</strong> (xuất thân từ một cô gái hái dâu) giữ quyền nhiếp chính lúc vua đi nam chinh năm 1069 — đã cho thấy tính cởi mở, thực dụng hiếm có của triều Lý.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img1.url,
            caption: img1.caption,
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'ly-collapse-note',
        'Tư liệu mở rộng: Vai trò của Nguyên phi Ỷ Lan năm 1069',
        '<p>Mùa xuân năm 1069, khi Lý Thánh Tông thân chinh đánh Chiêm Thành nhưng chiến sự bước đầu gặp khó khăn khiến vua có ý định rút quân về nước, lúc trở về đến châu Cư Liên, vua nghe dân chúng ca tụng tài trị nước an dân của <strong>Nguyên phi Ỷ Lan</strong> ở kinh thành. Cảm phục và tự nhủ “đàn bà còn làm được như thế, huống chi là bậc nam tử”, Lý Thánh Tông lập tức quay lại tiến đánh quyết liệt và giành toàn thắng. Câu chuyện này phản ánh rõ nét vai trò đặc biệt quan trọng của phụ nữ Việt Nam trong bộ máy chính quyền và đời sống tinh thần thời Lý – Trần.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('ly-faq', 'Câu hỏi thường gặp về triều Lý Thánh Tông và quốc hiệu Đại Việt', [
        {
          id: 'ly-faq-1',
          question: 'Quốc hiệu Đại Việt được dùng trong bao lâu?',
          answer:
            '<p>Từ năm <strong>1054</strong> dưới thời Lý Thánh Tông, quốc hiệu Đại Việt được sử dụng gần như xuyên suốt suốt <strong>750 năm</strong> (trừ giai đoạn ngắn 1400 – 1407 nhà Hồ đặt là Đại Ngu và giai đoạn thuộc Minh 1407 – 1427). Đến năm 1804, vua Gia Long nhà Nguyễn mới chính thức đổi quốc hiệu thành Việt Nam.</p>',
        },
        {
          id: 'ly-faq-2',
          question: 'Văn Miếu (1070) khác gì Quốc Tử Giám (1076)?',
          answer:
            '<p><strong>Văn Miếu</strong> do vua Lý Thánh Tông xây dựng năm 1070 ban đầu là nơi thờ Chu Công, Khổng Tử cùng các bậc tiên hiền Nho gia và dạy học cho Hoàng thái tử. Đến năm 1076 dưới thời Lý Nhân Tông, <strong>Quốc Tử Giám</strong> mới được dựng kế bên Văn Miếu để trở thành trường học cao cấp đầu tiên đào tạo con em quý tộc và sau này mở rộng cho học trò giỏi cả nước.</p>',
        },
        {
          id: 'ly-faq-3',
          question: 'Vì sao năm 1069 Lý Thánh Tông phải nam chinh Chiêm Thành?',
          answer:
            '<p>Khi biên giới phía Bắc ngày càng chịu áp lực từ các cải cách quân sự và chủ trương bành trướng của nhà Tống (phái Vương An Thạch), mặt trận phía Nam lại thường xuyên xảy ra quấy nhiễu vùng biên. Chiến dịch năm 1069 giúp Đại Việt giữ yên hậu phương phía Nam, thu hồi ba châu Bố Chính, Địa Lý, Ma Linh để dồn sức bảo vệ tổ quốc ở hướng Bắc.</p>',
        },
      ]),

      quizBlock(
        'ly-quiz',
        'Sự kiện nào diễn ra dưới thời Lý Thánh Tông (1054 – 1072) đặt nền móng trực tiếp cho truyền thống giáo dục Nho học và khoa cử chính quy ở Việt Nam?',
        [
          {
            id: 'ly-o1',
            text: 'Xây dựng Văn Miếu ở kinh thành Thăng Long năm 1070',
            isCorrect: true,
          },
          {
            id: 'ly-o2',
            text: 'Ban hành bộ Quốc triều hình luật (Luật Hồng Đức)',
            isCorrect: false,
          },
          {
            id: 'ly-o3',
            text: 'Dời đô từ Hoa Lư ra thành Đại La và đổi tên là Thăng Long',
            isCorrect: false,
          },
          {
            id: 'ly-o4',
            text: 'Đặt ra danh hiệu Tam khôi (Trạng nguyên, Bảng nhãn, Thám hoa)',
            isCorrect: false,
          },
        ],
        'Năm 1070, vua Lý Thánh Tông cho dựng Văn Miếu tại Thăng Long, mở đầu việc nhà nước chính thức tôn vinh và tổ chức đào tạo theo hệ thống tri thức Nho học — tiền đề trực tiếp cho khoa thi đầu tiên (1075) và Quốc Tử Giám (1076).',
      ),
    ],
  };
}

/**
 * Bài 2: Nhà Trần thành lập (1226)
 * Bố cục: MEDIA_LEAD_7_5 + WRAP_RIGHT (SINGLE/MUSEUM) + THREE_COLUMNS + GRID/MUSEUM + TIMELINE CINEMATIC_BACKDROP (HORIZONTAL) + COMPARISON_TABLE + SYMMETRIC_6_6 (CHARACTER + QUOTE) + CALLOUT media LEFT + CALLOUT collapsible + FAQ + QUIZ
 */
function buildNhaTranArticle(): FlagshipArticleInput {
  const slug = 'nha-tran-thanh-lap-1226';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const cover = safeImg(imgs, 0);
  const img1 = safeImg(imgs, 1);
  const img2 = safeImg(imgs, 2);
  const img3 = safeImg(imgs, 3);

  return {
    slug,
    title: 'Nhà Trần thành lập (1226): Cuộc chuyển giao quyền lực lịch sử và sự kiến thiết vương triều hào khí Đông A',
    summary:
      'Tháng 1 năm 1226 (cuối năm Ất Dậu 1225 âm lịch), Lý Chiêu Hoàng nhường ngôi cho Trần Cảnh (Trần Thái Tông), chính thức mở ra vương triều Trần kéo dài 175 năm (1226 – 1400). Nhờ sự sắp xếp quyết đoán của Thái sư Trần Thủ Độ và những cải cách đồng bộ về hành chính, pháp luật, chế độ Thái thượng hoàng, điền trang – thái ấp và quân đội, nhà Trần nhanh chóng chấm dứt khủng hoảng cuối thời Lý và xây dựng nền tảng cho ba lần đại thắng quân Mông – Nguyên.',
    categorySlug: 'trieu-dai-phong-kien',
    topicSlug: 'trieu-dai-nha-tran',
    dateText: '1226',
    startYear: 1226,
    endYear: 1226,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Thành lập nhà Trần',
        'Lý Chiêu Hoàng nhường ngôi',
        'Trần Thái Tông',
        'Thái sư Trần Thủ Độ',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Bản kỷ, Quyển V – Kỷ nhà Trần: Thái Tông Hoàng đế).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 2: Từ thế kỷ X đến thế kỷ XIV, NXB Khoa học Xã hội.',
        'Hà Văn Tấn – Phạm Thị Tâm, Cuộc kháng chiến chống xâm lược Nguyên Mông thế kỷ XIII, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'tran-row-intro',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          textBlock(
            'tran-lead',
            '<p>Đầu thế kỷ XIII, vương triều Lý sau hơn hai trăm năm trị vì đã rơi vào vòng xoáy khủng hoảng sâu sắc không thể tự cứu vãn. Thiên tai, mất mùa kéo dài, nạn đói lan rộng cùng các cuộc bạo loạn và cát cứ địa phương làm suy kiệt hoàn toàn uy quyền của kinh thành Thăng Long. Đúng vào bước ngoặt sinh tử ấy, dòng họ <strong>Trần</strong> từ vùng ven biển Hải Ấp (Nam Định – Thái Bình ngày nay) — vốn giàu tiềm lực kinh tế thủy sản, gắn kết chặt chẽ và dày dạn bản lĩnh — đã từng bước vươn lên gánh vác sứ mệnh lịch sử.</p><p>Tháng 1 năm <strong>1226</strong> (tức ngày 11 tháng Chạp năm Ất Dậu âm lịch), cuộc chuyển giao vương quyền từ nhà Lý sang nhà Trần diễn ra hoàn toàn hòa bình thông qua chiếu nhường ngôi của <strong>Lý Chiêu Hoàng</strong> cho chồng là <strong>Trần Cảnh</strong> (tức vua <strong>Trần Thái Tông</strong>). Từ đây, một kỷ nguyên mới mang tên <em>hào khí Đông A</em> chính thức khởi đầu.</p>',
          ),
        ],
        [
          calloutBlock(
            'tran-profile',
            'Hồ sơ sự kiện 1226',
            '<ul><li><strong>Mốc thành lập:</strong> Tháng 1/1226 (cuối năm Ất Dậu âm lịch)</li><li><strong>Vua khai sáng:</strong> Trần Thái Tông (Trần Cảnh, 1218 – 1277)</li><li><strong>Nhân vật kiến tạo:</strong> Thái sư Trần Thủ Độ & Thái thượng hoàng Trần Thừa</li><li><strong>Niên hiệu đầu tiên:</strong> Kiến Trung (1226 – 1232)</li><li><strong>Quốc hiệu & Kinh đô:</strong> Đại Việt – Thăng Long</li><li><strong>Thời gian tồn tại:</strong> 175 năm (1226 – 1400), 12 đời vua</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('tran-h-crisis', 2, '1. Khủng hoảng cuối triều Lý và cuộc trỗi dậy của thế lực họ Trần'),
      sectionRowWrap(
        'tran-wrap-right-crisis',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('tran-single-img', {
            url: img1.url,
            title: img1.title,
            caption: img1.caption,
            credit: img1.credit,
            yearLabel: img1.yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'tran-crisis-text',
            '<p>Từ cuối thế kỷ XII, sau khi các vị minh quân thời Lý thịnh trị lần lượt qua đời, bộ máy triều đình Thăng Long suy yếu rõ rệt dưới thời Lý Cao Tông (1175 – 1210) và Lý Huệ Tông (1210 – 1224). Tình trạng tham nhũng lan rộng trong giới quan lại, công tác đê điều và thủy lợi bị sao nhãng khiến lũ lụt, hạn hán xảy ra liên miên. Nông dân đói khổ buộc phải bỏ làng phiêu tán hoặc nổi dậy khởi nghĩa ở khắp nơi; nhiều hào trưởng địa phương nhân cơ hội đó tích trữ binh mã, không chịu nghe lệnh trung ương.</p><p>Đỉnh điểm của sự tan rã xảy ra vào năm <strong>1209</strong>, khi loạn Quách Bốc bùng nổ, đánh thẳng vào cung điện Thăng Long. Vua Lý Cao Tông phải bỏ kinh đô chạy lên Quy Hóa (Lào Cai ngày nay), còn Thái tử Sảm (tức Lý Huệ Tông sau này) chạy về vùng <strong>Hải Ấp</strong> (nay thuộc vùng đất Hưng Hà, Thái Bình – Nam Định) và nương nhờ dòng họ <strong>Trần Lý</strong>.</p><p>Họ Trần vốn có nguồn gốc làm nghề chài lưới, buôn bán đường sông – đường biển lâu đời nên sớm sở hữu đội thuyền đông đảo, tài lực dồi dào và mạng lưới quan hệ rộng khắp vùng hạ lưu sông Hồng. Nhận thấy thời cơ bảo vệ triều đình và tạo dựng cơ nghiệp, Trần Lý cùng các con cháu là <strong>Trần Tự Khánh, Trần Thừa</strong> và người em họ tài lược là <strong>Trần Thủ Độ</strong> đã dốc sức phò tá Thái tử Sảm, đánh dẹp các thế lực nổi loạn, rước vua về kinh đô và từng bước nắm giữ toàn bộ trọng trách quân sự – chính trị.</p><p>Khi Lý Huệ Tông mắc bệnh nặng và không có con trai nối ngôi, năm 1224 nhà vua quyết định truyền ngôi cho công chúa thứ là <strong>Lý Chiêu Hoàng</strong> (lúc ấy mới 7 tuổi) rồi lui về chùa Chân Giáo đi tu. Nắm trọn quyền kiểm soát cung cấm, Điện tiền chỉ huy sứ <strong>Trần Thủ Độ</strong> đã vạch ra kế hoạch khôn khéo nhằm chuyển giao ngôi báu mà không kích động nội chiến: đưa cháu ruột là <strong>Trần Cảnh</strong> (8 tuổi, con Trần Thừa) vào cung làm chức Chánh thủ hầu cận, rồi tác thành hôn nhân giữa Trần Cảnh và nữ hoàng Lý Chiêu Hoàng.</p><p>Ngày 11 tháng Chạp năm Ất Dậu (tức đầu tháng <strong>1 năm 1226</strong> dương lịch), trong điện Thiên An giữa kinh thành Thăng Long, Lý Chiêu Hoàng trút bỏ hoàng bào, ban chiếu nhường ngôi cho chồng là Trần Cảnh. Vương triều Trần chính thức ra đời trong tiếng tung hô của trăm quan, chấm dứt hơn 200 năm trị vì của nhà Lý và mở đầu giai đoạn củng cố kỷ cương mạnh mẽ chưa từng có trong lịch sử Đại Việt.</p>',
          ),
        ],
        38,
      ),

      headingBlock('tran-h-pillars', 2, '2. Ba sáng kiến thể chế giúp nhà Trần ổn định ngay sau năm 1226'),
      sectionRow3Col(
        'tran-3col-pillars',
        [
          calloutBlock(
            'tran-pillar-1',
            'Chế độ Thái thượng hoàng',
            '<p>Vua nhường ngôi sớm cho con khi còn trẻ khỏe nhưng giữ vai trò <strong>Thái thượng hoàng</strong> (khởi đầu từ Trần Thừa) để trực tiếp giám sát, chỉ dẫn triều chính. Cơ chế này ngăn chặn hiệu quả họa tranh ngôi, quyền thần lấn át và bảo đảm truyền nối thế hệ thông suốt.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'tran-pillar-2',
            'Hệ thống 12 lộ & Pháp luật',
            '<p>Đặt <strong>12 lộ</strong> do An phủ sứ đứng đầu (1242), hoàn thiện mạng lưới xã quan xuống tận cơ sở. Năm 1230 ban hành bộ <em>Quốc triều thông chế</em> và dần hoàn thiện hình luật nghiêm minh, tách bạch quyền xét xử, trị an để chấm dứt nạn cát cứ tồn đọng từ cuối thời Lý.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'tran-pillar-3',
            'Quân đội & Điền trang',
            '<p>Kết hợp <em>ngụ binh ư nông</em> với mô hình <strong>điền trang, thái ấp</strong> giao cho vương hầu tông thất khai khẩn đất hoang. Mỗi khi đất nước lâm nguy, lực lượng quân đội địa phương của các tôn thất nhanh chóng hội tụ thành sức mạnh thống nhất dưới cờ trung ương.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, showColumnDivider: false },
      ),

      headingBlock('tran-h-timeline', 2, '3. Lộ trình chuyển giao vương quyền và củng cố triều Trần đầu thế kỷ XIII'),
      timelineBlock(
        'tran-timeline',
        'Từ khủng hoảng cuối Lý đến vương triều Trần vững mạnh (1209 – 1247)',
        'Chế độ băng chuyền ngang (CINEMATIC_BACKDROP) thể hiện các bước chuyển tiếp lịch sử quan trọng.',
        [
          {
            id: 'tran-n1',
            year: '1209',
            dateLabel: '1209',
            title: 'Loạn Quách Bốc, họ Trần trợ giúp hoàng thất Lý',
            description:
              'Thái tử Sảm lánh nạn về vùng Hải Ấp và được dòng họ Trần Lý che chở, mở ra liên minh chính trị – quân sự bước ngoặt.',
            locationName: 'Hải Ấp (Thái Bình – Nam Định)',
            role: 'Khởi điểm vươn lên',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
          },
          {
            id: 'tran-n2',
            year: '1224',
            dateLabel: '10/1224 âm lịch',
            title: 'Lý Chiêu Hoàng lên ngôi ở tuổi lên 7',
            description:
              'Lý Huệ Tông bệnh nặng, không có con trai nên truyền ngôi cho con gái thứ Lý Chiêu Hoàng rồi đi tu; Trần Thủ Độ kiểm soát hoàn toàn cấm thành.',
            locationName: 'Thăng Long',
            role: 'Tiền đề chuyển giao',
            thumbnailUrl: img1.url,
            mediaCaption: img1.caption,
          },
          {
            id: 'tran-n3',
            year: '1226',
            dateLabel: 'Tháng 1/1226',
            title: 'Lý Chiêu Hoàng nhường ngôi cho Trần Cảnh',
            description:
              'Trần Cảnh lên ngôi (Trần Thái Tông), lấy niên hiệu Kiến Trung, lập nên triều Trần kéo dài 175 năm; Trần Thừa làm Thái thượng hoàng.',
            locationName: 'Điện Thiên An – Thăng Long',
            role: 'Thành lập vương triều',
            thumbnailUrl: img2.url,
            mediaCaption: img2.caption,
          },
          {
            id: 'tran-n4',
            year: '1230 – 1242',
            dateLabel: '1230 – 1242',
            title: 'Ban hành Quốc triều thông chế & lập 12 lộ',
            description:
              'Chuẩn hóa luật pháp, sổ hộ tịch, chức năng đê điều (Đê chánh sứ) và tổ chức lại 12 lộ hành chính, khôi phục sản xuất toàn quốc.',
            locationName: 'Đại Việt',
            role: 'Củng cố thể chế',
            thumbnailUrl: img3.url,
            mediaCaption: img3.caption,
          },
          {
            id: 'tran-n5',
            year: '1247',
            dateLabel: '1247',
            title: 'Đặt học vị Tam khôi trong khoa cử',
            description:
              'Triều đình đặt danh hiệu Trạng nguyên, Bảng nhãn, Thám hoa (Lê Văn Hưu đỗ Bảng nhãn năm ấy), thúc đẩy tầng lớp trí thức Nho học trưởng thành.',
            locationName: 'Thăng Long',
            role: 'Hưng thịnh văn hiến',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
          showDetailButton: false,
        },
      ),

      galleryBlock('tran-gallery-grid', {
        title: 'Bộ sưu tập tư liệu: Di sản kiến trúc và lịch sử vương triều Trần',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Toàn bộ hình ảnh đã kiểm chứng gắn với sự kiện thành lập triều Trần năm 1226 và di tích lịch sử liên quan.',
        items: toGalleryItems('tran-grid', imgs),
      }),

      headingBlock('tran-h-compare', 2, '4. So sánh bộ máy nhà nước thời Lý và thời Trần'),
      comparisonTableBlock(
        'tran-compare',
        'Đối chiếu mô hình tổ chức quyền lực giữa hai vương triều Lý và Trần',
        'Vương triều Lý (1009 – 1225)',
        'Vương triều Trần (1226 – 1400)',
        [
          {
            criteria: 'Cơ chế kế vị & ổn định cung đình',
            colA: 'Cha truyền con nối trực tiếp; khi vua nhỏ tuổi dễ phát sinh biến cố ngoại thích và tranh ngôi',
            colB: 'Áp dụng chế độ <strong>Thái thượng hoàng</strong> đồng trị — giảm tối đa khủng hoảng kế vị suốt thế kỷ XIII',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Đặc trưng thể chế độc đáo nhất của thời Trần.',
          },
          {
            criteria: 'Chính sách hôn nhân hoàng thất',
            colA: 'Kết hôn với nhiều dòng họ công thần và ngoại thích địa phương',
            colB: 'Chủ trương kết hôn nội tộc giai đoạn đầu để giữ chặt quyền bính trong họ Trần (về sau bộc lộ hạn chế)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Hành chính & Thủy lợi',
            colA: 'Chia làm 24 lộ, phủ; chú trọng đắp đê cơ bản nhưng cuối triều buông lỏng',
            colB: 'Gom gọn còn <strong>12 lộ</strong> chặt chẽ hơn; lập chức Đê chánh sứ chuyên trách (1248) đắp đê quai vạc',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Chế độ ruộng đất quý tộc',
            colA: 'Chủ yếu là ruộng đất công làng xã và ruộng đất nhà chùa lớn',
            colB: 'Phát triển mạnh <strong>điền trang, thái ấp</strong> của vương hầu gắn liền nghĩa vụ quân sự',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Nền tảng tư tưởng & quân sự',
            colA: 'Dung hợp Tam giáo; duy trì chính sách ngụ binh ư nông bảo vệ độc lập',
            colB: 'Kế thừa Tam giáo, nâng tầm Nho học và ngụ binh ư nông, tạo nên sức mạnh toàn dân chống ngoại xâm',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      headingBlock('tran-h-leader', 2, '5. Dấu ấn Trần Thủ Độ và câu chuyện pháp luật nghiêm minh thời dựng nghiệp'),
      sectionRow2Col(
        'tran-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('tran-char-ttd', {
            name: 'Thái sư Trần Thủ Độ',
            years: '1194 – 1264',
            role: 'Tổng kiến trúc sư sáng lập vương triều Trần',
            summary:
              'Nhà chính trị thực tế, quyết đoán và kỷ cương bậc nhất thế kỷ XIII. Dù không học rộng theo lối kinh viện, ông đã sắp xếp cuộc chuyển giao triều đại hòa bình năm 1226, thiết lập phép nước công minh và giữ vững ý chí kháng chiến năm 1258.',
            avatarUrl: img2.url,
            detailContent:
              '<p>Trong giới sử học Việt Nam, Trần Thủ Độ là nhân vật gây nhiều tranh luận về các biện pháp cứng rắn đối với tàn dư họ Lý, song hầu hết các nhà sử học đều ghi nhận công lao to lớn của ông trong việc chấm dứt loạn lạc, thiết lập kỷ luật thượng tôn pháp luật (không vị nể cả vợ mình là Linh Từ quốc mẫu hay anh ruột) và là điểm tựa tinh thần kiên định nhất trong cuộc kháng chiến chống quân Mông Cổ lần thứ nhất năm 1258.</p>',
          }),
        ],
        [
          quoteBlock(
            'tran-quote',
            'Đầu thần chưa rơi xuống đất, xin bệ hạ đừng lo.',
            'Thái sư Trần Thủ Độ (năm 1258)',
            'Đại Việt sử ký toàn thư — câu trả lời vua Trần Thái Tông trong cuộc kháng chiến chống Mông Cổ lần thứ nhất',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'tran-discipline-callout',
        'Đánh giá khách quan hai mặt của cuộc chuyển giao năm 1226',
        '<p>Dưới góc nhìn lịch sử khách quan, sự ra đời của nhà Trần là kết quả tất yếu khi triều Lý đã suy kiệt khả năng điều hành quốc gia và đất nước đứng trước nhu cầu cấp bách về một trung tâm quyền lực vững mạnh đủ sức đối phó cơn bão chinh phạt Mông Cổ đang quét qua lục địa Á – Âu. Cuộc nhường ngôi năm 1226 tránh được một cuộc nội chiến đẫm máu giữa các tập đoàn quân sự. Tuy nhiên, việc Trần Thủ Độ sau đó áp dụng nhiều biện pháp thanh lọc gắt gao đối với quý tộc họ Lý và duy trì lối hôn nhân nội tộc chặt chẽ trong hoàng thất Trần cũng từng bị các sử thần Nho giáo phê phán vì tạo ra tiền lệ chính trị khắc nghiệt. Dẫu vậy, chính sự nghiêm minh, đoàn kết nội bộ và khả năng gắn bó với nhân dân của các vua đầu triều Trần đã đưa Đại Việt bước vào một trong những thời kỳ vinh quang bậc nhất lịch sử dân tộc.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img3.url,
            caption: img3.caption,
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'tran-collapse-economy',
        'Tư liệu mở rộng: Vì sao họ Trần đặc biệt coi trọng đắp đê và khai hoang sau 1226?',
        '<p>Lớn lên từ vùng hạ lưu sông Hồng (Hải Ấp – Thiên Trường), tầng lớp sáng lập nhà Trần hiểu sâu sắc giá trị sống còn của nước và đê điều đối với nền nông nghiệp lúa nước. Năm <strong>1248</strong>, vua Trần Thái Tông hạ chiếu đắp <strong>đê quai vạc</strong> từ đầu nguồn sông Hồng đến sát bờ biển và lập riêng chức <em>Hà đê chánh sứ</em>, <em>Phó sứ</em> tại các lộ để trực tiếp kiểm tra đê hằng năm. Mọi cuộc tranh chấp ruộng đất hay thiệt hại mùa màng do vỡ đê đều được xử lý khẩn trương. Chính nền tảng lương thực dồi dào từ chính sách này đã giúp Đại Việt trụ vững suốt các năm tháng kháng chiến tiêu hao chống quân Mông – Nguyên sau này.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('tran-faq', 'Câu hỏi thường gặp về sự kiện nhà Trần thành lập (1226)', [
        {
          id: 'tran-faq-1',
          question: 'Chế độ Thái thượng hoàng thời Trần có tác dụng gì?',
          answer:
            '<p>Khi vua trẻ trưởng thành, vua cha sớm truyền ngôi để trở thành Thái thượng hoàng cùng nhiếp chính. Cơ chế này giúp rèn luyện kỹ năng trị quốc cho thế hệ kế tiếp, giữ sự thống nhất trong hoàng tộc và giảm mạnh nguy cơ quyền thần tiếm đoạt hay tranh ngôi khi vua đột ngột qua đời.</p>',
        },
        {
          id: 'tran-faq-2',
          question: 'Vì sao sử cũ gọi tinh thần thời Trần là “hào khí Đông A”?',
          answer:
            '<p>Chữ <strong>Trần</strong> (陳) trong chữ Hán được chiết tự thành hai chữ <strong>Đông</strong> (東) và <strong>A</strong> (阿). Do đó cụm từ <em>hào khí Đông A</em> trở thành cách gọi biểu tượng cho khí phách anh dũng, đoàn kết đồng lòng và bản lĩnh quật cường của quân dân Đại Việt dưới triều Trần.</p>',
        },
        {
          id: 'tran-faq-3',
          question: 'Cụ thể nhà Trần chính thức thành lập vào cuối năm 1225 hay đầu năm 1226?',
          answer:
            '<p>Theo âm lịch, lễ nhường ngôi của Lý Chiêu Hoàng diễn ra ngày 11 tháng Chạp (tháng 12) năm Ất Dậu 1225. Khi quy đổi sang dương lịch hiện đại, thời điểm đó rơi vào <strong>tháng 1 năm 1226</strong>, vì vậy hầu hết sách giáo khoa và niên biểu hiện nay đều thống nhất ghi mốc <strong>1226</strong>.</p>',
        },
      ]),

      quizBlock(
        'tran-quiz',
        'Cơ chế chính trị độc đáo nào được nhà Trần áp dụng ngay từ đầu để ngăn chặn khủng hoảng kế vị và ổn định vương quyền?',
        [
          {
            id: 'tran-o1',
            text: 'Chế độ Thái thượng hoàng đồng trị (vua nhường ngôi sớm cho con nhưng vẫn cùng trông coi chính sự)',
            isCorrect: true,
          },
          {
            id: 'tran-o2',
            text: 'Bầu chọn hoàng đế theo nhiệm kỳ năm năm một lần bởi các lộ',
            isCorrect: false,
          },
          {
            id: 'tran-o3',
            text: 'Phân chia Đại Việt thành hai miền Bắc – Nam giao hai nhánh họ Trần cai quản',
            isCorrect: false,
          },
          {
            id: 'tran-o4',
            text: 'Bãi bỏ hoàn toàn bộ máy hành chính cấp lộ để chỉ giữ lại cấp xã',
            isCorrect: false,
          },
        ],
        'Ngay từ khi Trần Cảnh lên ngôi năm 1226, cha ông là Trần Thừa đã giữ vị trí Thái thượng hoàng cùng giám sát chính sự — tạo nên truyền thống đồng trị đặc trưng giúp triều Trần ổn định suốt thế kỷ XIII.',
      ),
    ],
  };
}

/**
 * Bài 3: Hồ Quý Ly lập nhà Hồ (1400 – 1407)
 * Bố cục: MAGAZINE_4_8 + WRAP_LEFT (SINGLE/ARCHIVE) + THREE_COLUMNS + CAROUSEL/MUSEUM + TIMELINE CHRONO_MINIMAL (VERTICAL) + COMPARISON_TABLE + SYMMETRIC_6_6 (CHARACTER + QUOTE) + CALLOUT media RIGHT + CALLOUT collapsible + FAQ + QUIZ
 */
function buildNhaHoArticle(): FlagshipArticleInput {
  const slug = 'ho-quy-ly-lap-nha-ho-1400';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const cover = safeImg(imgs, 0);
  const img1 = safeImg(imgs, 1);
  const img2 = safeImg(imgs, 2);
  const img3 = safeImg(imgs, 3);

  return {
    slug,
    title: 'Hồ Quý Ly lập nhà Hồ (1400 – 1407): Hệ thống cải cách táo bạo và bài học “lòng dân” trước họa xâm lăng',
    summary:
      'Năm 1400, giữa cơn khủng hoảng sâu sắc cuối vương triều Trần, Hồ Quý Ly lên ngôi, lập nên nhà Hồ và đổi quốc hiệu thành Đại Ngu. Tuy chỉ tồn tại bảy năm (1400 – 1407) trước khi sụp đổ trước cuộc xâm lược của nhà Minh, triều Hồ để lại dấu ấn đặc biệt với hàng loạt cải cách táo bạo về tiền giấy, hạn điền, hạn nô, chữ Nôm, giáo dục thực dụng, kiến trúc thành Tây Đô bằng đá và vũ khí súng thần cơ.',
    categorySlug: 'trieu-dai-phong-kien',
    topicSlug: 'nha-ho',
    dateText: '1400 – 1407',
    startYear: 1400,
    endYear: 1407,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Nhà Hồ',
        'Quốc hiệu Đại Ngu',
        'Cải cách Hồ Quý Ly',
        'Thành Tây Đô',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Bản kỷ, Quyển VIII – Phụ Kỷ nhà Hồ).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 3: Từ thế kỷ XV đến thế kỷ XVI, NXB Khoa học Xã hội.',
        'Phan Huy Lê, Lịch sử chế độ phong kiến Việt Nam – Tập 2, NXB Giáo dục.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'ho-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'ho-profile',
            'Hồ sơ nhanh',
            '<ul><li><strong>Niên đại:</strong> 1400 – 1407 (7 năm, 2 đời vua)</li><li><strong>Vua sáng lập:</strong> Hồ Quý Ly (sau truyền ngôi cho Hồ Hán Thương)</li><li><strong>Quốc hiệu:</strong> Đại Ngu (nghĩa là yên vui, hòa bình)</li><li><strong>Kinh đô:</strong> Tây Đô (Vĩnh Lộc, Thanh Hóa ngày nay)</li><li><strong>Di sản nổi bật:</strong> Thành nhà Hồ (Di sản Thế giới UNESCO), tiền giấy Thông bảo hội sao, súng thần cơ</li><li><strong>Cải cách lớn:</strong> Hạn điền (1397), hạn nô (1401), đề cao chữ Nôm</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'ho-lead',
            '<p>Vào những thập niên cuối thế kỷ XIV, ánh hào quang Đông A một thời đã tắt dần khi vương triều Trần lún sâu vào suy thoái kinh tế, phân hóa xã hội và bế tắc chính trị. Trong bối cảnh thù trong giặc ngoài bủa vây, nhà cải cách đầy tham vọng <strong>Hồ Quý Ly</strong> từng bước nắm trọn quyền điều hành triều đình, xây dựng kinh thành mới bằng đá khối đồ sộ ở Thanh Hóa và đến tháng 2 âm lịch năm Canh Thìn (<strong>1400</strong>) chính thức lập nên <strong>nhà Hồ</strong>, đổi quốc hiệu là <strong>Đại Ngu</strong>.</p><p>Lịch sử nhà Hồ là một trong những giai đoạn chứa nhiều nghịch lý và gợi mở suy ngẫm sâu sắc nhất: một triều đại đề xướng nhiều chính sách tiến bộ đi trước thời đại nhưng lại nhanh chóng thất bại trước cuộc xâm lược của nhà Minh chỉ sau bảy năm. Đánh giá công bằng cả tầm nhìn cải cách lẫn những sai lầm chiến lược của Hồ Quý Ly là bài học vô giá về nghệ thuật quản trị quốc gia và vai trò quyết định của lòng dân.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('ho-h-context', 2, '1. Sự sụp đổ cuối triều Trần và con đường dựng triều đại mới năm 1400'),
      sectionRowWrap(
        'ho-wrap-left-context',
        RowLayoutMode.WRAP_LEFT,
        [
          singleImageBlock('ho-single-img', {
            url: img1.url,
            title: img1.title,
            caption: img1.caption,
            credit: img1.credit,
            yearLabel: img1.yearLabel,
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'ho-context-text',
            '<p>Từ sau khi vua Trần Minh Tông qua đời năm 1357, các hoàng đế nối ngôi như Trần Dụ Tông sa vào lối sống hưởng lạc xa xỉ, bỏ bê đê điều và để mặc quý tộc tôn thất lạm quyền vơ vét ruộng đất. Hệ quả là hàng vạn nông dân phá sản phải bán mình làm nô tì hoặc bỏ làng phiêu bạt. Phong trào khởi nghĩa của nông dân và nô tì bùng nổ khắp nơi, tiêu biểu như các cuộc nổi dậy của <strong>Ngô Bệ</strong> (Hải Dương), <strong>Nguyễn Thanh</strong>, <strong>Nguyễn Kỵ</strong> (Thanh Hóa) và nhà sư <strong>Phạm Sư Ôn</strong> (kéo quân đánh vào tận Thăng Long năm 1390).</p><p>Song hành cùng khủng hoảng nội trị là nguy cơ ngoại xâm ngày càng gay gắt. Ở phía Nam, quốc gia Chiêm Thành dưới sự lãnh đạo quyết liệt của vua Chế Bồng Nga liên tiếp mở các chiến dịch đánh ra tận kinh thành Thăng Long. Ở phía Bắc, năm 1368 nhà <strong>Minh</strong> lật đổ nhà Nguyên, nhanh chóng thống nhất Trung Hoa và tăng cường sức ép yêu sách cống nạp, voi chiến, lương thực và nhân công đối với Đại Việt.</p><p>Trong hoàn cảnh rối ren ấy, <strong>Hồ Quý Ly</strong> (xuất thân từ dòng dõi họ Hồ ở vùng Đại Lại, Thanh Hóa, có quan hệ họ ngoại gần với vua Trần Nghệ Tông) nổi lên như một nhân vật hiếm hoi có bản lĩnh hành động, khả năng tổ chức và ý chí thay đổi trật tự cũ. Được Trần Nghệ Tông hết mực tin cậy, ông dần thăng tới chức Thái sư, Phụ chính và nắm thực quyền từ thập niên 1380 – 1390. Năm <strong>1397</strong>, ông huy động sức người, sức của xây dựng thành <strong>Tây Đô</strong> (nay thuộc Vĩnh Lộc, Thanh Hóa) chỉ trong ba tháng bằng hàng nghìn khối đá vôi nặng hàng chục tấn ghép khít không cần chất kết dính, rồi ép vua Trần Thuận Tông dời đô từ Thăng Long vào đó.</p><p>Tháng 2 âm lịch năm <strong>1400</strong>, Hồ Quý Ly phế truất cháu ngoại là Trần Thiếu Đế (khi ấy mới 5 tuổi), lên ngôi Hoàng đế, khôi phục họ gốc là họ Hồ, đặt niên hiệu <em>Thánh Nguyên</em> và quốc hiệu <strong>Đại Ngu</strong> — lấy chữ <em>Ngu</em> nghĩa là sự yên vui, thái bình, đồng thời viện dẫn truyền thống cổ đại từ vua Ngu Thuấn. Cuối năm đó, học theo chế độ đồng trị của nhà Trần, ông truyền ngôi cho con trai thứ là <strong>Hồ Hán Thương</strong> và tự xưng Thái thượng hoàng để tiếp tục trực tiếp chỉ đạo đại cuộc cải cách.</p>',
          ),
        ],
        38,
      ),

      headingBlock('ho-h-reforms', 2, '2. Ba trụ cột cải cách toàn diện của Hồ Quý Ly'),
      sectionRow3Col(
        'ho-3col-reforms',
        [
          calloutBlock(
            'ho-reform-1',
            'Kinh tế – Tài chính – Xã hội',
            '<p>Phát hành tiền giấy <strong>Thông bảo hội sao</strong> (1396) thay tiền đồng. Thực hiện <strong>chính sách hạn điền</strong> (1397) giới hạn ruộng tư của quý tộc (ngoài đại vương và trưởng công chúa, mỗi người tối đa 10 mẫu, thừa sung công) và <strong>hạn nô</strong> (1401) nhằm thu hồi sức lao động về tay nhà nước. Lập kho Thường bình và mở Quảng Tế tự chữa bệnh miễn phí cho dân nghèo (1403).</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'ho-reform-2',
            'Văn hóa – Giáo dục – Chữ Nôm',
            '<p>Đề cao bản sắc dân tộc qua việc khuyến khích dùng <strong>chữ Nôm</strong>, trực tiếp dịch <em>Kinh Thi</em> và <em>Kinh Thư</em> sang chữ Nôm để dạy học. Cải tổ thi cử theo hướng thiết thực: bỏ lối ám tả cổ văn, bổ sung <strong>môn Toán</strong> và phép làm văn giải quyết việc nước; hạn chế tăng đạo chưa có tu hành thực chất để tăng nhân lực sản xuất.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'ho-reform-3',
            'Quốc phòng – Quân sự – Kỹ thuật',
            '<p>Kiểm kê lại nhân khẩu, chấn chỉnh phiên chế quân đội, tăng cường phòng thủ tuyến sông Đà – sông Hồng (phòng tuyến <strong>Đa Bang</strong>) và xây dựng thành Tây Đô kiên cố. Đặc biệt, con trưởng ông là <strong>Hồ Nguyên Trừng</strong> chế tạo thành công <strong>súng thần cơ</strong> (hỏa khí cải tiến) và đóng <strong>thuyền chiến cổ lâu</strong> hai tầng vượt trội về kỹ thuật.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      galleryBlock('ho-gallery-carousel', {
        title: 'Bộ sưu tập tư liệu: Thành nhà Hồ và di sản triều đại Đại Ngu',
        layout: MediaDisplayLayout.CAROUSEL,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Hình ảnh thực tế và tư liệu đã kiểm chứng về thành đá Tây Đô cùng các dấu ấn lịch sử triều Hồ (1400 – 1407).',
        items: toGalleryItems('ho-car', imgs),
      }),

      headingBlock('ho-h-timeline', 2, '3. Tiến trình cải cách và bi kịch sụp đổ (1396 – 1407)'),
      timelineBlock(
        'ho-timeline',
        'Từ tiền giấy Thông bảo hội sao đến cuộc kháng chiến chống Minh thất bại',
        'Dòng thời gian tối giản (CHRONO_MINIMAL) điểm lại những dấu mốc nóng bỏng nhất thời Hồ.',
        [
          {
            id: 'ho-n1',
            year: '1396',
            dateLabel: '1396',
            title: 'Phát hành tiền giấy Thông bảo hội sao',
            description:
              'Lần đầu tiên trong lịch sử Việt Nam, tiền giấy được lưu hành bắt buộc để thu gom tiền đồng phục vụ đúc vũ khí và kiểm soát lưu thông tiền tệ.',
            locationName: 'Thăng Long',
            role: 'Cải cách tiền tệ',
          },
          {
            id: 'ho-n2',
            year: '1397',
            dateLabel: '1397',
            title: 'Xây thành Tây Đô & ban hành chính sách hạn điền',
            description:
              'Dựng kinh thành đá tại Vĩnh Lộc (Thanh Hóa), dời đô rời xa Thăng Long và hạn chế ruộng tư để bẻ gãy thế lực kinh tế của quý tộc nhà Trần.',
            locationName: 'Tây Đô (Thanh Hóa)',
            role: 'Cải cách ruộng đất',
          },
          {
            id: 'ho-n3',
            year: '1400',
            dateLabel: 'Tháng 2/1400 âm lịch',
            title: 'Hồ Quý Ly lập nhà Hồ, đặt quốc hiệu Đại Ngu',
            description:
              'Phế truất Trần Thiếu Đế, chính thức lập triều Hồ; cuối năm 1400 nhường ngôi cho Hồ Hán Thương và giữ vị trí Thái thượng hoàng.',
            locationName: 'Tây Đô',
            role: 'Thành lập triều đại',
          },
          {
            id: 'ho-n4',
            year: '1401 – 1403',
            dateLabel: '1401 – 1403',
            title: 'Thực thi hạn nô, mở rộng học thuật & Quảng Tế tự',
            description:
              'Hạn chế số lượng gia nô, cải cách khoa cử đưa môn Toán vào thi, lập kho thóc bình ổn và cơ quan y tế cứu dân nghèo Quảng Tế tự.',
            locationName: 'Đại Ngu',
            role: 'Cải cách xã hội',
          },
          {
            id: 'ho-n5',
            year: '1406 – 1407',
            dateLabel: 'Cuối 1406 – giữa 1407',
            title: 'Nhà Minh xâm lược, nhà Hồ sụp đổ',
            description:
              'Quân Minh mượn cớ “phù Trần diệt Hồ” tấn công qua hai ngả Lạng Sơn và Vân Nam. Phòng tuyến Đa Bang vỡ, Tây Đô thất thủ; cha con Hồ Quý Ly bị bắt ở Kỳ La (Hà Tĩnh).',
            locationName: 'Đa Bang – Tây Đô – Kỳ La',
            role: 'Kháng chiến thất bại',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showImage: false,
          showLocation: true,
          showDetailButton: false,
        },
      ),

      headingBlock('ho-h-compare', 2, '4. Tầm nhìn tiến bộ và hạn chế thực tế trong cải cách Hồ Quý Ly'),
      comparisonTableBlock(
        'ho-compare',
        'Đánh giá hai mặt đối lập trong hệ thống cải cách thời Hồ',
        'Mục tiêu & giá trị tiến bộ',
        'Hạn chế & hệ quả thực tiễn',
        [
          {
            criteria: 'Tiền giấy Thông bảo hội sao (1396)',
            colA: 'Ý tưởng tài chính tiên tiến, giúp tập trung kim loại đồng và chủ động ngân sách quốc gia',
            colB: 'Áp dụng cưỡng bức khi thiếu niềm tin và dự trữ bảo chứng; nạn tiền giả bùng phát làm đảo lộn giao thương',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Hạn điền (1397) & Hạn nô (1401)',
            colA: 'Đánh mạnh vào sở hữu lớn của quý tộc Trần, hướng tới tăng cường quyền lực tập trung và giải phóng gia nô',
            colB: 'Chưa chia ruộng trực tiếp cho nông dân nghèo; tạo sự bất mãn sâu sắc từ tầng lớp quý tộc cựu thần',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Xây thành Tây Đô & Dời đô (1397)',
            colA: 'Kiến trúc đá kiệt xuất bền vững hàng trăm năm (Di sản Thế giới UNESCO năm 2011), dễ phòng thủ chiến lược',
            colB: 'Huy động sức dân quá gấp gáp trong thời gian ngắn gây oán thán, xa rời trung tâm dân cư đồng bằng sông Hồng',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Chữ Nôm & Giáo dục thực dụng',
            colA: 'Thúc đẩy mạnh mẽ ý thức văn hóa dân tộc và tư duy khoa học thực hành (môn Toán)',
            colB: 'Thời gian tồn tại quá ngắn (7 năm) nên chưa kịp định hình ổn định trong đội ngũ trí thức cả nước',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Chuẩn bị quốc phòng chống Minh',
            colA: 'Trang bị súng thần cơ, thuyền chiến cổ lâu, phòng tuyến Đa Bang quy mô lớn',
            colB: 'Chiến lược phòng ngự bị động trong thành lũy, thiếu tinh thần đoàn kết toàn dân như thời Lý – Trần',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Nguyên nhân cốt lõi dẫn tới thất bại nhanh chóng năm 1407.',
          },
        ],
      ),

      headingBlock('ho-h-character', 2, '5. Nhân vật lịch sử Hồ Quý Ly và câu nói bất hủ của Hồ Nguyên Trừng'),
      sectionRow2Col(
        'ho-row-char',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('ho-char-hql', {
            name: 'Hồ Quý Ly',
            years: '1336 – ?',
            role: 'Thái thượng hoàng triều Hồ, nhà cải cách lớn cuối thế kỷ XIV – đầu thế kỷ XV',
            summary:
              'Nhân vật phức tạp bậc nhất lịch sử trung đại Việt Nam: bị sử thần phong kiến sau này chỉ trích về việc đoạt ngôi nhà Trần, nhưng được giới sử học hiện đại ghi nhận như một nhà cải cách táo bạo với tầm nhìn vượt thời đại về tiền tệ, chữ Nôm, giáo dục và quốc phòng.',
            avatarUrl: img2.url,
            detailContent:
              '<p>Sau khi nhà Hồ thất thủ năm 1407, Hồ Quý Ly cùng các con bị giải về Kim Lăng (Trung Quốc). Dù triều đại Đại Ngu sụp đổ nhanh chóng, nhiều cải cách của ông (như coi trọng giáo dục Nho học, đề cao chữ Nôm, tinh giản bộ máy và kiểm soát ruộng đất quý tộc) vẫn để lại dấu ấn gợi mở cho giai đoạn phát triển rực rỡ của nhà Lê sơ sau này.</p>',
          }),
        ],
        [
          quoteBlock(
            'ho-quote',
            'Thần không sợ đánh, chỉ sợ lòng dân không theo thôi.',
            'Hồ Nguyên Trừng (Tả tướng quốc triều Hồ, năm 1406)',
            'Đại Việt sử ký toàn thư — lời đáp khi Hồ Quý Ly hỏi kế sách chống quân Minh xâm lược',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'ho-war-callout',
        'Vì sao vũ khí hiện đại và thành đá kiên cố không cứu được nhà Hồ năm 1407?',
        '<p>Khi 20 vạn quân Minh (do Trương Phụ và Mộc Thạnh chỉ huy) tràn vào Đại Ngu cuối năm 1406, lợi thế kỹ thuật của nhà Hồ không hề nhỏ: thành Tây Đô kiên cố, phòng tuyến Đa Bang dày đặc cọc gỗ và hào sâu, cùng hỏa khí súng thần cơ do Hồ Nguyên Trừng chế tạo khiến đối phương nhiều phen khiếp sợ. Thế nhưng chỉ trong nửa năm, phòng tuyến Đa Bang thất thủ (1/1407), Đông Đô và Tây Đô lần lượt rơi vào tay giặc. Nguyên nhân quyết định không nằm ở vũ khí mà ở <strong>mất sự đồng thuận xã hội</strong>. Việc Hồ Quý Ly soán ngôi nhà Trần quá vội vã đã khiến nhà Minh dễ dàng lợi dụng chiêu bài <em>“phù Trần diệt Hồ”</em> để chia rẽ giới quý tộc và trí thức Đại Việt; cùng lúc, những cải cách cưỡng bức chưa kịp phát huy lợi ích đã làm suy yếu sự gắn bó của nhân dân. Nhà Hồ vì thế đơn độc chiến đấu bằng quân đội chính quy và thành lũy thụ động, không phát huy được sức mạnh chiến tranh nhân dân như thời Trần.</p>',
        CalloutVariant.WARNING,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img3.url,
            caption: img3.caption,
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'ho-collapse-unesco',
        'Tư liệu mở rộng: Thành nhà Hồ — Di sản Văn hóa Thế giới UNESCO',
        '<p>Kinh thành Tây Đô (Vĩnh Lộc, Thanh Hóa) được Hồ Quý Ly cho xây dựng năm 1397 và hoàn thiện nhanh chóng chỉ trong khoảng ba tháng. Bốn bức tường thành dài gần 900 m mỗi cạnh được ghép từ những tảng đá xanh nguyên khối có trọng lượng từ 10 đến 26 tấn mà không dùng vữa hay chất kết dính, vẫn đứng vững trải qua hơn sáu thế kỷ mưa nắng. Ngày <strong>27/6/2011</strong>, UNESCO chính thức ghi danh <strong>Thành nhà Hồ</strong> là Di sản Văn hóa Thế giới, khẳng định trình độ kỹ thuật kiến trúc đá và quy hoạch đô thị kiệt xuất của người Việt cuối thế kỷ XIV.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('ho-faq', 'Câu hỏi thường gặp về Hồ Quý Ly và nhà Hồ (1400 – 1407)', [
        {
          id: 'ho-faq-1',
          question: 'Quốc hiệu Đại Ngu có phải mang nghĩa xấu không?',
          answer:
            '<p>Không. Nhiều người hiện đại nhầm chữ <em>Ngu</em> với nghĩa “ngu dốt”, nhưng trong chữ Hán cổ, <strong>Ngu</strong> (虞) có nghĩa là <strong>sự yên vui, thái bình, hòa hợp</strong>. Ngoài ra, Hồ Quý Ly còn muốn viện dẫn dòng dõi từ vua Ngu Thuấn huyền thoại thời cổ đại để nhấn mạnh tính chính thống của triều Hồ.</p>',
        },
        {
          id: 'ho-faq-2',
          question: 'Chính sách hạn điền của Hồ Quý Ly giải quyết vấn đề gì?',
          answer:
            '<p>Cuối thời Trần, quý tộc vơ vét ruộng đất làm điền trang quá lớn khiến ngân khố trung ương cạn kiệt và nông dân mất kế sinh nhai. Chính sách hạn điền (1397) nhằm cắt giảm ruộng tư quá mức của quý tộc, đưa đất dôi dư về cho nhà nước quản lý để thu thuế và củng cố chế độ trung ương tập quyền.</p>',
        },
        {
          id: 'ho-faq-3',
          question: 'Số phận của Hồ Nguyên Trừng sau năm 1407 ra sao?',
          answer:
            '<p>Hồ Nguyên Trừng bị nhà Minh giải sang Trung Quốc. Vì tài năng chế tạo <strong>súng thần cơ</strong> (hỏa khí) vượt trội, ông được triều Minh giữ lại và trọng dụng trong Bộ Công để huấn luyện kỹ thuật hỏa pháo; về sau ông còn viết cuốn sách hồi ký quý <em>Nam Ông mộng lục</em> kể lại chuyện đất nước Đại Việt.</p>',
        },
      ]),

      quizBlock(
        'ho-quiz',
        'Theo phân tích của Hồ Nguyên Trừng và giới sử học, nguyên nhân sâu xa nhất khiến cuộc kháng chiến chống Minh của nhà Hồ (1406 – 1407) nhanh chóng thất bại là gì?',
        [
          {
            id: 'ho-o1',
            text: 'Thiếu sự đoàn kết và ủng hộ của lòng dân; chiến lược phòng ngự bị động trong thành lũy',
            isCorrect: true,
          },
          {
            id: 'ho-o2',
            text: 'Nhà Hồ hoàn toàn không có vũ khí hay thành lũy phòng thủ trước khi giặc tới',
            isCorrect: false,
          },
          {
            id: 'ho-o3',
            text: 'Quân đội nhà Hồ không biết sử dụng thủy quân trên các tuyến sông lớn',
            isCorrect: false,
          },
          {
            id: 'ho-o4',
            text: 'Thành Tây Đô nằm ở vùng đồng bằng trũng không thể chống đỡ bộ binh',
            isCorrect: false,
          },
        ],
        'Dù có thành đá Tây Đô kiên cố và súng thần cơ tiên tiến, nhà Hồ vẫn thất bại nhanh vì không tập hợp được sức mạnh toàn dân (“chỉ sợ lòng dân không theo”) và sa vào thế phòng ngự bị động.',
      ),
    ],
  };
}

/**
 * Bài 4: Khởi nghĩa Lam Sơn và sự thành lập nhà Lê sơ (1418 – 1428)
 * Bố cục: SYMMETRIC_6_6 + WRAP_RIGHT (CAROUSEL/ARCHIVE) + THREE_COLUMNS + STRIP/MUSEUM + TIMELINE MUSEUM_SPLIT (VERTICAL) + COMPARISON_TABLE + CHARACTER + QUOTE + CALLOUT media LEFT + CALLOUT collapsible + FAQ + QUIZ
 */
function buildLamSonArticle(): FlagshipArticleInput {
  const slug = 'khoi-nghia-lam-son-va-nha-le-so-1418-1428';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const cover = safeImg(imgs, 0);
  const img1 = safeImg(imgs, 1);
  const img2 = safeImg(imgs, 2);
  const img3 = safeImg(imgs, 3);

  return {
    slug,
    title: 'Khởi nghĩa Lam Sơn (1418 – 1427) và sự thành lập nhà Lê sơ (1428): Thiên anh hùng ca giải phóng dân tộc',
    summary:
      'Từ mùa xuân năm 1418 ở núi rừng Lam Sơn (Thanh Hóa), dưới ngọn cờ của Bình Định vương Lê Lợi và trí tuệ chiến lược của Nguyễn Trãi, Nguyễn Chích, cuộc khởi nghĩa Lam Sơn đã vượt qua mười năm gian khổ, giành những chiến thắng vang dội tại Tốt Động – Chúc Động (1426) và Chi Lăng – Xương Giang (1427), quét sạch ách đô hộ nhà Minh. Năm 1428, với bản tuyên ngôn Bình Ngô đại cáo, Lê Lợi lên ngôi Hoàng đế, khôi phục quốc hiệu Đại Việt và mở ra vương triều Lê sơ huy hoàng.',
    categorySlug: 'khoi-nghia-cach-mang',
    topicSlug: 'khoi-nghia-lam-son',
    dateText: '1418 – 1428',
    startYear: 1418,
    endYear: 1428,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Khởi nghĩa Lam Sơn',
        'Chiến thắng Chi Lăng – Xương Giang',
        'Bình Ngô đại cáo',
        'Nhà Lê sơ thành lập',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Bản kỷ, Quyển X – Kỷ nhà Lê: Thái Tổ Cao Hoàng đế).',
        'Nguyễn Trãi, Bình Ngô đại cáo (1428) và Quân trung từ mệnh tập.',
        'Phan Huy Lê – Phan Đại Doãn, Khởi nghĩa Lam Sơn (1418–1427), NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'lamson-row-intro',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          textBlock(
            'lamson-lead',
            '<p>Sau khi nhà Hồ sụp đổ năm 1407, đất nước Đại Việt rơi vào hai mươi năm dưới ách thống trị trực tiếp, hà khắc của nhà Minh — một trong những giai đoạn đen tối nhất của lịch sử dân tộc. Trước cảnh nước mất nhà tan, hàng chục cuộc khởi nghĩa nối tiếp nhau bùng lên nhưng đều chưa đủ sức xoay chuyển đại cục. Mãi đến đầu năm <strong>1418</strong>, từ vùng rừng núi hiểm trở <strong>Lam Sơn</strong> (Thọ Xuân, Thanh Hóa), hào trưởng <strong>Lê Lợi</strong> cùng các hào kiệt bốn phương giương cao ngọn cờ đại nghĩa, mở đầu cuộc chiến tranh giải phóng dân tộc kéo dài mười năm kiên cường.</p><p>Với tư tưởng <em>“lấy nhân nghĩa thắng hung tàn”</em>, nghệ thuật lấy ít địch nhiều và sức mạnh toàn dân đoàn kết, nghĩa quân Lam Sơn đã đánh bại đội quân đế quốc hùng mạnh bậc nhất khu vực, buộc quân Minh phải thề rút lui tại Đông Quan (12/1427), mở đường cho sự ra đời của <strong>vương triều Lê sơ</strong> vào năm <strong>1428</strong>.</p>',
          ),
        ],
        [
          calloutBlock(
            'lamson-profile',
            'Hồ sơ sự kiện 1418 – 1428',
            '<ul><li><strong>Thời gian khởi nghĩa:</strong> 1418 – 1427 (10 năm)</li><li><strong>Lãnh tụ tối cao:</strong> Bình Định vương Lê Lợi (Lê Thái Tổ)</li><li><strong>Quân sư & Tướng lĩnh tiêu biểu:</strong> Nguyễn Trãi, Nguyễn Chích, Lê Lai, Đinh Liệt, Phạm Vấn, Trần Nguyên Hãn</li><li><strong>Trận quyết chiến lớn:</strong> Tốt Động – Chúc Động (1426), Chi Lăng – Xương Giang (1427)</li><li><strong>Tuyên ngôn độc lập:</strong> Bình Ngô đại cáo (đầu năm 1428)</li><li><strong>Bước ngoặt lập triều:</strong> Tháng 4/1428 âm lịch, lập nhà Lê sơ tại Đông Kinh</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('lamson-h-oppression', 2, '1. Ách đô hộ tàn bạo của nhà Minh và lời thề Lũng Nhai'),
      sectionRowWrap(
        'lamson-wrap-right-oppression',
        RowLayoutMode.WRAP_RIGHT,
        [
          galleryBlock('lamson-carousel-mini', {
            title: 'Di tích lịch sử Lam Sơn và triều Lê sơ',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.ARCHIVE,
            caption: 'Hình ảnh tư liệu đã kiểm chứng gắn liền với cuộc khởi nghĩa Lam Sơn và sự thành lập nhà Lê sơ (1418 – 1428).',
            items: toGalleryItems('lamson-mini', imgs),
          }),
        ],
        [
          textBlock(
            'lamson-oppression-text',
            '<p>Năm 1407, thay vì khôi phục ngôi báu cho con cháu nhà Trần như lời tuyên truyền trước đó, nhà Minh lộ rõ dã tâm thôn tính: xóa bỏ quốc hiệu Đại Việt, đổi nước ta thành <strong>quận Giao Chỉ</strong> đặt trực tiếp dưới bộ máy cai trị của triều đình Bắc Kinh. Chính sách bóc lột và đồng hóa văn hóa được thực thi triệt để đến mức tàn khốc. Quan lại nhà Minh đánh thuế nặng nề lên từng thước đất, bắt dân lên rừng tìm ngà voi, sừng tê, xuống biển mò ngọc trai; hàng vạn thợ thủ công giỏi bị bắt giải về Trung Quốc phục dịch xây dựng tử cấm thành.</p><p>Nghiêm trọng hơn cả là chính sách <strong>hủy diệt văn hóa</strong>: quân Minh ra lệnh thu gom và đốt phá phần lớn sách vở, văn bia, sử liệu quý của các triều Lý – Trần hoặc mang hết về Kim Lăng hòng xóa sạch ký ức lịch sử và ý thức độc lập của người Việt. Không cam chịu kiếp nô lệ, nhiều phong trào yêu nước (nổi bật là cuộc khởi nghĩa của nhà Hậu Trần do Trần Ngỗi và Trần Quý Khoáng lãnh đạo giai đoạn 1407 – 1413) đã bùng nổ, nhưng vì thiếu chiến lược lâu dài và lực lượng phân tán nên lần lượt bị đàn áp.</p><p>Trong bối cảnh đau thương ấy, tại vùng đất Lam Sơn (Thanh Hóa), hào trưởng yêu nước <strong>Lê Lợi</strong> (1385 – 1433) đã bán gia sản, chiêu mộ hiền tài, xây dựng căn cứ và bí mật liên kết với mười tám nghĩa sĩ trung kiên tổ chức <strong>hội thề Lũng Nhai</strong> (1416), nguyện cùng sống chết giết giặc cứu nước. Ngày mồng 2 Tết Mậu Tuất (tháng 2 năm <strong>1418</strong>), Lê Lợi chính thức dựng cờ khởi nghĩa tại Lam Sơn, tự xưng là <strong>Bình Định vương</strong> và truyền hịch kêu gọi toàn dân đứng lên giành lại độc lập.</p>',
          ),
        ],
        40,
      ),

      headingBlock('lamson-h-stages', 2, '2. Ba giai đoạn chiến lược của mười năm kháng chiến Lam Sơn'),
      sectionRow3Col(
        'lamson-3col-stages',
        [
          calloutBlock(
            'lamson-stage-1',
            'Giai đoạn 1 (1418 – 1423)',
            '<p>Hoạt động ở miền núi Thanh Hóa trong thế lực lượng còn nhỏ yếu, lương thực thiếu thốn. Nghĩa quân ba lần bị vây chặt ở <strong>núi Chí Linh</strong> (nơi ghi dấu gương hy sinh quên mình của Lê Lai). Cuối năm 1423, Lê Lợi khôn khéo tạm hòa hoãn với quân Minh để giữ lực lượng và tích trữ lương thảo.</p>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'lamson-stage-2',
            'Giai đoạn 2 (1424 – 1425)',
            '<p>Thực hiện kế hoạch chiến lược của tướng <strong>Nguyễn Chích</strong>: rời núi rừng chật hẹp, tiến vào giải phóng vùng <strong>Nghệ An</strong> đất rộng người đông, địa thế hiểm yếu làm bàn đạp. Từ cuối 1424 đến năm 1425, quân Lam Sơn quét sạch địch từ Thanh Hóa vào tận Tân Bình, Thuận Hóa (đèo Hải Vân).</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'lamson-stage-3',
            'Giai đoạn 3 (1426 – 1427)',
            '<p>Bắc tiến phản công toàn diện, giành đại thắng <strong>Tốt Động – Chúc Động</strong> (11/1426) ép Vương Thông cố thủ trong Đông Quan. Thu năm 1427, đập tan 15 vạn viện binh Minh tại <strong>Chi Lăng – Xương Giang</strong> (chém Liễu Thăng), mở ra Hội thề Đông Quan kết thúc chiến tranh trong hòa bình.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, showColumnDivider: false },
      ),

      galleryBlock('lamson-gallery-strip', {
        title: 'Dải ảnh bảo tàng: Dấu ấn chiến thắng Lam Sơn và bình định thiên hạ',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Toàn bộ hình ảnh tư liệu đã kiểm chứng về cuộc khởi nghĩa Lam Sơn và buổi đầu vương triều Lê sơ.',
        items: toGalleryItems('lamson-strip', imgs),
      }),

      timelineBlock(
        'lamson-timeline',
        'Từ lời thề Lam Sơn đến Bình Ngô đại cáo (1418 – 1428)',
        'Bố cục Bảo tàng (MUSEUM_SPLIT) tái hiện những khúc quanh hào hùng nhất trong cuộc chiến tranh giải phóng dân tộc thế kỷ XV.',
        [
          {
            id: 'lamson-n1',
            year: '1418',
            dateLabel: 'Tháng 2/1418',
            title: 'Khởi nghĩa bùng nổ tại Lam Sơn',
            description:
              'Lê Lợi dựng cờ khởi nghĩa ở vùng núi rừng Thanh Hóa, xưng Bình Định vương; mở đầu cuộc kháng chiến mười năm gian khổ nhưng kiên định.',
            locationName: 'Lam Sơn (Thanh Hóa)',
            role: 'Phát động khởi nghĩa',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
            detailContent:
              '<p>Ở giai đoạn đầu, nghĩa quân nhiều lần phải rút lên núi Chí Linh chịu đói rét giữa vòng vây dày đặc, song nhờ ý chí bền bỉ và sự che chở của đồng bào vùng núi Thanh Hóa, ngọn lửa Lam Sơn vẫn không bao giờ tắt.</p>',
          },
          {
            id: 'lamson-n2',
            year: '1424 – 1425',
            dateLabel: '1424 – 1425',
            title: 'Bước ngoặt chuyển hướng vào Nghệ An',
            description:
              'Theo hiến kế của Nguyễn Chích, quân Lam Sơn hạ đồn Đa Căng, Trà Lân, bao vây thành Nghệ An và giải phóng hoàn toàn khu vực miền Trung tới đèo Hải Vân.',
            locationName: 'Nghệ An – Diễn Châu – Tân Bình – Thuận Hóa',
            role: 'Chuyển thế chiến lược',
            thumbnailUrl: img1.url,
            mediaCaption: img1.caption,
            detailContent:
              '<p>Việc làm chủ dải đất giàu nhân lực, lương thảo từ Thanh Hóa vào Thuận Hóa đã đảo ngược hoàn toàn cán cân chiến trường: từ lực lượng du kích nhỏ bé trở thành đại quân chính quy đủ sức phản công ra Bắc.</p>',
          },
          {
            id: 'lamson-n3',
            year: '1426',
            dateLabel: 'Tháng 11/1426',
            title: 'Đại thắng Tốt Động – Chúc Động',
            description:
              'Ba cánh quân Lam Sơn do Đinh Lễ, Nguyễn Xí chỉ huy phục kích đánh tan hơn 5 vạn quân Minh do Vương Thông dẫn đầu ở ngoại vi Đông Quan.',
            locationName: 'Tốt Động – Chúc Động (Chương Mỹ, Hà Nội)',
            role: 'Trận then chốt',
            thumbnailUrl: img2.url,
            mediaCaption: img2.caption,
            detailContent:
              '<p>Chiến thắng Tốt Động – Chúc Động khiến chủ lực Minh ở Giao Chỉ suy sụp tinh thần hoàn toàn, buộc Vương Thông phải thu mình cố thủ trong thành Đông Quan chờ viện binh từ phương Bắc.</p>',
          },
          {
            id: 'lamson-n4',
            year: '1427',
            dateLabel: 'Tháng 10 – 12/1427',
            title: 'Chi Lăng – Xương Giang & Hội thề Đông Quan',
            description:
              'Phục kích giết Tổng binh Liễu Thăng ở ải Chi Lăng, tiêu diệt viện binh tại Xương Giang; buộc Mộc Thạnh rút chạy và Vương Thông chấp nhận Hội thề Đông Quan (10/12/1427).',
            locationName: 'Lạng Sơn – Bắc Giang – Đông Quan',
            role: 'Toàn thắng quân sự & ngoại giao',
            thumbnailUrl: img3.url,
            mediaCaption: img3.caption,
            detailContent:
              '<p>Sau thắng lợi quyết định tại Chi Lăng – Xương Giang, Lê Lợi và Nguyễn Trãi thực thi nghệ thuật ngoại giao nhân đạo hiếm có: cấp hàng trăm thuyền, ngựa và lương thực cho tàn quân Minh rút về nước an toàn để dập tắt hoàn toàn nguy cơ chiến tranh kéo dài.</p>',
          },
          {
            id: 'lamson-n5',
            year: '1428',
            dateLabel: 'Tháng 4/1428 âm lịch',
            title: 'Công bố Bình Ngô đại cáo & lập nhà Lê sơ',
            description:
              'Nguyễn Trãi thừa lệnh soạn Bình Ngô đại cáo; Lê Lợi lên ngôi Hoàng đế (Lê Thái Tổ) tại Đông Kinh, khôi phục quốc hiệu Đại Việt, mở ra thời Lê sơ.',
            locationName: 'Đông Kinh (Thăng Long)',
            role: 'Khôi phục độc lập',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
            detailContent:
              '<p>Nhà Lê sơ ra đời chấm dứt 20 năm đô hộ của ngoại bang, mở đầu một thế kỷ thịnh vượng vượt bậc về luật pháp, giáo dục, nông nghiệp và văn hiến đạt đỉnh cao ở thời Hồng Đức (Lê Thánh Tông).</p>',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.MUSEUM_SPLIT,
          showImage: true,
          showLocation: true,
          showDetailButton: true,
        },
      ),

      headingBlock('lamson-h-compare', 2, '3. Chuyển biến từ lực lượng khởi nghĩa sang vương triều Lê sơ (1428)'),
      comparisonTableBlock(
        'lamson-compare',
        'Đối chiếu giai đoạn khởi nghĩa Lam Sơn (1418 – 1427) và buổi đầu nhà Lê sơ (1428)',
        'Khởi nghĩa Lam Sơn (1418 – 1427)',
        'Triều Lê sơ – thời Lê Thái Tổ (1428 – 1433)',
        [
          {
            criteria: 'Mục tiêu lịch sử trung tâm',
            colA: 'Đánh đuổi quân Minh xâm lược, khôi phục chủ quyền độc lập và danh dự dân tộc',
            colB: 'Hàn gắn vết thương chiến tranh, phục hồi kinh tế và xây dựng thiết chế trung ương tập quyền vững chắc',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tổ chức lực lượng vũ trang',
            colA: 'Khởi đầu từ đội nghĩa quân miền núi, phát triển thành đại quân chính quy phối hợp du kích nhân dân',
            colB: 'Giải tán phần lớn quân về sản xuất theo chế độ <em>ngụ binh ư nông</em>, chỉ giữ lại 10 vạn quân tinh nhuệ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Kinh tế & ruộng đất',
            colA: 'Huy động sự đóng góp tự nguyện của dân chúng, khai khẩn hậu phương Nghệ An, Thanh Hóa',
            colB: 'Triển khai phép <strong>quân điền</strong> chia lại ruộng đất công làng xã, khuyến khích khai hoang',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Chính sách đối ngoại với nhà Minh',
            colA: 'Vừa đánh quyết liệt vừa “mưu phạt tâm công” dụ địch đầu hàng, cấp phương tiện rút quân',
            colB: 'Cử sứ bộ sang thông hiếu, bình thường hóa bang giao trên cơ sở độc lập vững chắc và tôn trọng biên giới',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
            note: 'Nghệ thuật kết thúc chiến tranh mẫu mực trong lịch sử Việt Nam.',
          },
        ],
      ),

      headingBlock('lamson-h-spirit', 2, '4. Tầm vóc Lê Lợi và bản tuyên ngôn bất hủ Bình Ngô đại cáo'),
      sectionRow2Col(
        'lamson-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('lamson-char-leloi', {
            name: 'Lê Lợi (Lê Thái Tổ)',
            years: '1385 – 1433 (trị vì 1428 – 1433)',
            role: 'Lãnh tụ tối cao khởi nghĩa Lam Sơn, Hoàng đế sáng lập nhà Lê sơ',
            summary:
              'Nhà quân sự kiên cường, khoan hậu và biết trọng dụng nhân tài xuất sắc từ nhiều xuất thân khác nhau (như Nguyễn Trãi, Nguyễn Chích, Trần Nguyên Hãn). Ông trực tiếp đặt nền móng cho thời kỳ hưng thịnh nhất của nhà nước phong kiến Việt Nam.',
            avatarUrl: cover.url,
          }),
        ],
        [
          quoteBlock(
            'lamson-quote',
            'Như nước Đại Việt ta từ trước / Vốn xưng nền văn hiến đã lâu / Núi sông bờ cõi đã chia / Phong tục Bắc Nam cũng khác / Từ Triệu, Đinh, Lý, Trần bao đời gây nền độc lập / Cùng Hán, Đường, Tống, Nguyên mỗi bên xưng đế một phương.',
            'Nguyễn Trãi (thừa lệnh Lê Lợi, đầu năm 1428)',
            'Bình Ngô đại cáo — bản tuyên ngôn độc lập thứ hai của dân tộc Việt Nam',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'lamson-mind-war',
        'Nghệ thuật “mưu phạt tâm công” và Hội thề Đông Quan năm 1427',
        '<p>Điểm sáng nhân văn và trí tuệ độc đáo nhất của cuộc khởi nghĩa Lam Sơn là đường lối <strong>đánh vào lòng người</strong> (<em>mưu phạt tâm công</em>) do Lê Lợi và Nguyễn Trãi kiên trì theo đuổi. Trong suốt chiến dịch bao vây Đông Quan và nhiều thành lũy bị cô lập ở miền Bắc, Nguyễn Trãi thay mặt nghĩa quân gửi hàng chục bức thư sắc bén (<em>Quân trung từ mệnh tập</em>) phân tích rõ thế thua tất yếu của giặc và kêu gọi tướng sĩ Minh buông vũ khí để bảo toàn tính mạng. Sau thắng lợi quyết định tại Chi Lăng – Xương Giang, thay vì tiêu diệt sạch tàn quân Minh đang khốn cùng trong thành Đông Quan — hành động có thể châm ngòi cho cuộc chiến trả đũa kéo dài nhiều năm của đế quốc Minh — nghĩa quân đã mở lượng khoan hồng tổ chức <strong>Hội thề Đông Quan</strong> (10/12/1427), cấp hơn 500 chiếc thuyền cùng hàng nghìn ngựa và lương ăn đưa quân địch về nước an toàn. Chính tư tưởng <em>“Đem đại nghĩa để thắng hung tàn / Lấy chí nhân để thay cường bạo”</em> đã bảo vệ trọn vẹn xương máu của nhân dân hai nước và khép lại chiến tranh bằng hòa bình bền vững.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img2.url,
            caption: img2.caption,
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'lamson-collapse-gov',
        'Tư liệu mở rộng: Cải cách hành chính buổi đầu vương triều Lê sơ (1428)',
        '<p>Ngay sau khi đăng quang tháng 4 âm lịch năm 1428 tại Đông Kinh (tên gọi mới của Thăng Long nhằm phân biệt với Tây Kinh ở Thanh Hóa), vua Lê Thái Tổ lập tức bắt tay vào tái thiết đất nước: chia cả nước thành <strong>5 đạo</strong> (Đông đạo, Tây đạo, Nam đạo, Bắc đạo và Hải Tây đạo), đặt chức Hành khiển đứng đầu mỗi đạo; ban hành chính sách <strong>quân điền</strong> và miễn giảm thuế ruộng trong những năm đầu để nông dân khôi phục đồng ruộng bỏ hoang; mở trường học ở các lộ, phủ và sớm tổ chức lại thi cử để tuyển chọn hiền tài phục vụ công cuộc xây dựng quốc gia thống nhất.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('lamson-faq', 'Câu hỏi thường gặp về khởi nghĩa Lam Sơn và nhà Lê sơ', [
        {
          id: 'lamson-faq-1',
          question: 'Vì sao năm 1424 nghĩa quân Lam Sơn phải rút khỏi Thanh Hóa vào Nghệ An?',
          answer:
            '<p>Do căn cứ miền núi Thanh Hóa chật hẹp, nguồn nhân lực và lương thực hạn chế nên nghĩa quân dễ bị bao vây cô lập. Tướng <strong>Nguyễn Chích</strong> đề xuất tiến vào <strong>Nghệ An</strong> vì nơi đây đất rộng, người đông, địa thế hiểm trở và lực lượng quân Minh tương đối mỏng — tạo bàn đạp quyết định để phản công ra Bắc.</p>',
        },
        {
          id: 'lamson-faq-2',
          question: 'Vì sao Bình Ngô đại cáo được xem là bản tuyên ngôn độc lập?',
          answer:
            '<p>Bởi ngay phần mở đầu, Nguyễn Trãi đã xác lập năm yếu tố căn bản cấu thành một quốc gia độc lập có chủ quyền: <strong>nền văn hiến lâu đời, lãnh thổ riêng biệt, phong tục tập quán khác biệt, lịch sử triều đại nối tiếp ngang hàng phương Bắc</strong> và <strong>hào kiệt luôn có mặt để bảo vệ đất nước</strong>.</p>',
        },
        {
          id: 'lamson-faq-3',
          question: 'Giai đoạn “nhà Lê sơ” khác gì “nhà Lê Trung hưng”?',
          answer:
            '<p><strong>Nhà Lê sơ</strong> (1428 – 1527) là giai đoạn đầu do Lê Lợi sáng lập, hoàng đế trực tiếp nắm trọn quyền lực trung ương (cực thịnh thời Lê Thánh Tông). Sau khi nhà Mạc ra đời (1527), dòng họ Lê được Nguyễn Kim – họ Trịnh khôi phục từ 1533 đến 1789, giai đoạn đó gọi là <strong>Lê Trung hưng</strong>.</p>',
        },
      ]),

      quizBlock(
        'lamson-quiz',
        'Kế hoạch chiến lược của nhân vật nào đã giúp nghĩa quân Lam Sơn thoát khỏi thế bị vây hãm ở Thanh Hóa năm 1424 và mở ra bước ngoặt phản công toàn quốc?',
        [
          {
            id: 'lamson-o1',
            text: 'Kế hoạch tạm rời Thanh Hóa tiến vào giải phóng Nghệ An của tướng Nguyễn Chích',
            isCorrect: true,
          },
          {
            id: 'lamson-o2',
            text: 'Kế hoạch vượt biển đánh thẳng lên Bắc Kinh của quân thủy Lam Sơn',
            isCorrect: false,
          },
          {
            id: 'lamson-o3',
            text: 'Kế hoạch cố thủ hoàn toàn trong thành Tây Đô chờ viện binh Chiêm Thành',
            isCorrect: false,
          },
          {
            id: 'lamson-o4',
            text: 'Kế hoạch bỏ toàn bộ vùng đồng bằng lui lên biên giới phía Bắc lập căn cứ',
            isCorrect: false,
          },
        ],
        'Năm 1424, tướng Nguyễn Chích hiến kế chuyển hướng vào Nghệ An — vùng đất hiểm yếu, giàu nhân lực và lương thảo — giúp nghĩa quân làm chủ cả miền Trung trước khi tiến ra Bắc đại thắng.',
      ),
    ],
  };
}

/**
 * Bài 5: Vụ án Lệ Chi Viên (Năm 1442)
 * Bố cục: MAGAZINE_4_8 + WRAP_LEFT (SINGLE/ARCHIVE) + THREE_COLUMNS + GRID/ARCHIVE + TIMELINE CHRONO_MINIMAL (VERTICAL) + COMPARISON_TABLE + SYMMETRIC_6_6 (CHARACTER + QUOTE) + CALLOUT media RIGHT + CALLOUT collapsible + FAQ + QUIZ
 */
function buildLeChiVienArticle(): FlagshipArticleInput {
  const slug = 'vu-an-le-chi-vien-1442';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const cover = safeImg(imgs, 0);
  const img1 = safeImg(imgs, 1);
  const img2 = safeImg(imgs, 2);
  const img3 = safeImg(imgs, 3);

  return {
    slug,
    title: 'Vụ án Lệ Chi Viên (1442): Bi kịch oan khuất bậc nhất lịch sử phong kiến và cuộc minh oan thời Lê Thánh Tông (1464)',
    summary:
      'Tháng 8 âm lịch năm Nhâm Tuất (1442), sau chuyến tuần du miền Đông của vua Lê Thái Tông, nhà vua đột ngột băng hà tại Lệ Chi Viên (Vườn Vải, Bắc Ninh). Đại công thần khai quốc Nguyễn Trãi cùng Lễ nghi học sĩ Nguyễn Thị Lộ bị quy kết tội thí quân và phải chịu án tru di tam tộc đầy bi thảm. Hai mươi hai năm sau (1464), vua Lê Thánh Tông ban chiếu minh oan, trả lại danh dự sáng tựa sao Khuê cho bậc anh hùng văn hóa dân tộc.',
    categorySlug: 'su-kien',
    topicSlug: 'the-che-kinh-te-van-hoa-le-so',
    dateText: 'Năm 1442',
    startYear: 1442,
    endYear: 1442,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Vụ án Lệ Chi Viên',
        'Án oan Nguyễn Trãi',
        'Nguyễn Thị Lộ',
        'Minh oan năm 1464',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Bản kỷ, Quyển XI – Kỷ nhà Lê: Thái Tông Văn Hoàng đế & Thánh Tông Thuần Hoàng đế).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 3: Từ thế kỷ XV đến thế kỷ XVI, NXB Khoa học Xã hội.',
        'Bùi Văn Nguyên, Nguyễn Trãi và bản án Lệ Chi Viên, NXB Văn hóa Thông tin.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 & Ngữ văn 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'lcv-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'lcv-profile',
            'Hồ sơ kỳ án 1442',
            '<ul><li><strong>Thời điểm xảy ra:</strong> Tháng 8 âm lịch năm Nhâm Tuất (1442)</li><li><strong>Địa điểm:</strong> Lệ Chi Viên (Vườn Vải, Gia Bình, Bắc Ninh ngày nay)</li><li><strong>Sự biến trung tâm:</strong> Vua Lê Thái Tông đột ngột băng hà ở tuổi 20</li><li><strong>Nạn nhân chính:</strong> Nguyễn Trãi, Nguyễn Thị Lộ và ba họ (tru di tam tộc)</li><li><strong>Ngày hành hình:</strong> 16 tháng 8 âm lịch năm 1442</li><li><strong>Năm minh oan:</strong> 1464 (dưới triều vua Lê Thánh Tông)</li></ul>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'lcv-lead',
            '<p>Chỉ mười bốn năm sau ngày quân dân Lam Sơn ca khúc khải hoàn dựng nên vương triều Lê sơ (1428), cung đình Đông Kinh đã chứng kiến một trong những thảm kịch chính trị đau xót nhất trong lịch sử trung đại Việt Nam: <strong>vụ án Lệ Chi Viên năm 1442</strong>. Từ cái chết bất ngờ của vị hoàng đế trẻ tuổi <strong>Lê Thái Tông</strong> tại một hành cung ven sông Đuống, đại công thần khai quốc, nhà tư tưởng và thi hào kiệt xuất <strong>Nguyễn Trãi</strong> cùng vợ lẽ là Lễ nghi học sĩ <strong>Nguyễn Thị Lộ</strong> bị khép vào tội phản nghịch giết vua và chịu án tru di ba họ.</p><p>Không chỉ cướp đi sinh mệnh của một thiên tài dân tộc, vụ án còn phơi bày sâu sắc những mâu thuẫn ngầm về quyền lực, phe phái hậu cung và sự đối lập giữa tầng lớp công thần võ tướng với giới trí thức Nho học ngay trong buổi đầu xây dựng nền thái bình của triều Lê sơ.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('lcv-h-context', 2, '1. Bối cảnh triều chính đầu thời Lê sơ và diễn biến đêm định mệnh (1442)'),
      sectionRowWrap(
        'lcv-wrap-left-context',
        RowLayoutMode.WRAP_LEFT,
        [
          singleImageBlock('lcv-single-img', {
            url: img1.url,
            title: img1.title,
            caption: img1.caption,
            credit: img1.credit,
            yearLabel: img1.yearLabel,
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'lcv-context-text',
            '<p>Sau khi vua Lê Thái Tổ băng hà năm 1433, ngai vàng truyền lại cho con thứ là <strong>Lê Thái Tông</strong> khi nhà vua mới tròn mười một tuổi. Giai đoạn đầu triều đại bị chi phối mạnh bởi nhóm công thần khai quốc (như Lê Sát, Lê Ngân) vốn nắm binh quyền lớn nhưng nhiều người xuất thân võ biền, tính tình chuyên quyền và nghi kỵ lẫn nhau. Các vụ thanh trừng nội bộ sớm diễn ra (như cái chết của Phạm Văn Xảo, Trần Nguyên Hãn thời Thái Tổ hay việc xử tội Lê Sát năm 1437 khi Thái Tông tự mình cầm quyền). Trong môi trường chính trị đầy nhạy cảm ấy, <strong>Nguyễn Trãi</strong> — dù là tác giả <em>Bình Ngô đại cáo</em> và công thần bậc nhất về mưu lược ngoại giao — thường chọn lối sống thanh bạch, lui về ẩn cư tại núi rừng <strong>Côn Sơn</strong> (Chí Linh, Hải Dương) để giữ mình trước những xung đột triều đình.</p><p>Tuy vậy, vua Lê Thái Tông vẫn đánh giá cao học vấn và nhân cách của Nguyễn Trãi, nên tiếp tục giao cho ông chức Gián nghị đại phu kiêm trông coi văn từ, khảo thí ở hai đạo Đông – Bắc; đồng thời tuyển vợ lẽ của ông là bà <strong>Nguyễn Thị Lộ</strong> — người phụ nữ thông minh, giỏi văn thơ, đức hạnh — vào cung giữ chức <em>Lễ nghi học sĩ</em> chuyên dạy dỗ lễ phép cho các cung nữ.</p><p>Bi kịch ập đến vào tháng 7 âm lịch năm <strong>Nhâm Tuất (1442)</strong>. Vua Lê Thái Tông đi tuần du miền Đông, duyệt quân ở thành Chí Linh (Hải Dương) và ghé thăm Nguyễn Trãi ở chùa Côn Sơn. Theo sử cũ chép lại, khi đoàn ngự giá lên đường trở về kinh thành Đông Kinh vào đầu tháng 8 âm lịch, vua dừng chân nghỉ đêm tại hành cung <strong>Lệ Chi Viên</strong> (tức Vườn Vải, nay thuộc xã Đại Lai, huyện Gia Bình, tỉnh Bắc Ninh). Đêm mùng 4 tháng 8 âm lịch năm 1442, trong khi có bà Nguyễn Thị Lộ đứng hầu bên cạnh, nhà vua đột ngột lâm bệnh nặng rồi <strong>băng hà</strong> khi mới 20 tuổi.</p><p>Các quan đi theo đoàn hộ giá hoảng loạn giấu kín tin dữ, lập tức bí mật đưa linh cữu về kinh thành trong đêm để kịp lập thái tử nhỏ tuổi Bang Cơ (khi đó mới chưa đầy hai tuổi, con bà Nguyễn Thị Anh — tức vua <strong>Lê Nhân Tông</strong> sau này). Ngay sau lễ tang vội vã, một phiên xét xử khẩn cấp được tiến hành. Bà Nguyễn Thị Lộ bị quy kết tội <em>đầu độc giết vua</em>, còn Nguyễn Trãi bị khép tội đồng mưu phản nghịch dù bản thân ông hoàn toàn không có mặt tại Lệ Chi Viên đêm hôm đó. Ngày <strong>16 tháng 8 âm lịch năm 1442</strong>, án chém được thi hành đối với Nguyễn Trãi cùng toàn bộ ba họ (họ cha, họ mẹ, họ vợ) — một bản án tàn khốc làm bàng hoàng cả xã hội Đại Việt đương thời.</p>',
          ),
        ],
        38,
      ),

      headingBlock('lcv-h-hypotheses', 2, '2. Ba giả thuyết sử học chính về nguyên nhân cái chết của vua Lê Thái Tông'),
      sectionRow3Col(
        'lcv-3col-hypotheses',
        [
          calloutBlock(
            'lcv-hyp-1',
            'Giả thuyết 1: Bệnh lý tự nhiên',
            '<p><em>Đại Việt sử ký toàn thư</em> từng ghi nhận vua Lê Thái Tông trên đường tuần du đã có dấu hiệu <strong>sốt rét</strong> và phát bệnh bất thường trước khi băng hà tại Lệ Chi Viên. Do y học thế kỷ XV hạn chế, cái chết đột ngột của nhà vua rất dễ bị nghi ngờ thành đầu độc, đặc biệt khi đoàn cận thần sợ vạ lây nếu thừa nhận sơ suất chăm sóc.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'lcv-hyp-2',
            'Giả thuyết 2: Đấu đá hậu cung',
            '<p>Nhiều nhà nghiên cứu hiện đại phân tích mâu thuẫn gay gắt giữa các phe phái phi tần trong cuộc tranh ngôi Thái tử (nhóm Hoàng hậu <strong>Nguyễn Thị Anh</strong> và thế lực liên quan tới Tiệp dư Ngô Thị Ngọc Dao — mẹ Lê Thánh Tông). Nguyễn Trãi và Nguyễn Thị Lộ vốn có mối giao hảo gần gũi, từng giúp che chở Ngô Thị Ngọc Dao nên trở thành mục tiêu bị loại bỏ.</p>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'lcv-hyp-3',
            'Giả thuyết 3: Mâu thuẫn phe phái',
            '<p>Căng thẳng âm ỉ giữa tầng lớp công thần võ tướng khai quốc với giới văn thần – Nho sĩ đề cao pháp trị, nhân trị (mà Nguyễn Trãi là đại diện tiêu biểu). Nhân sự cố bất ngờ năm 1442, phe đối lập nắm quyền nhiếp chính đã mượn cớ khép án nặng nhất để triệt hạ uy tín và ảnh hưởng của nhóm trí thức đối trọng.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      galleryBlock('lcv-gallery-grid', {
        title: 'Bộ sưu tập tư liệu: Không gian Côn Sơn và ký ức danh nhân Nguyễn Trãi',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Hình ảnh thực tế và tư liệu đã kiểm chứng về di tích, bia ký và bối cảnh lịch sử vụ án Lệ Chi Viên (1442).',
        items: toGalleryItems('lcv-grid', imgs),
      }),

      headingBlock('lcv-h-timeline', 2, '3. Dòng thời gian: Từ thảm án 1442 đến ngày rửa oan 1464'),
      timelineBlock(
        'lcv-timeline',
        '22 năm đi tìm công lý lịch sử cho Nguyễn Trãi (1442 – 1464)',
        'Các mốc chính phản ánh bi kịch cung đình và hành trình khôi phục danh dự của bậc khai quốc công thần.',
        [
          {
            id: 'lcv-n1',
            year: '1442',
            dateLabel: 'Tháng 7/1442 âm lịch',
            title: 'Lê Thái Tông tuần du miền Đông, ghé thăm Côn Sơn',
            description:
              'Nhà vua duyệt quân ở Chí Linh và tới thăm nơi ẩn cư thanh bạch của đại công thần Nguyễn Trãi trong không khí hòa thuận.',
            locationName: 'Côn Sơn – Chí Linh (Hải Dương)',
            role: 'Khởi đầu chuyến đi',
          },
          {
            id: 'lcv-n2',
            year: '1442',
            dateLabel: 'Ngày 4/8/1442 âm lịch',
            title: 'Sự biến băng hà tại Lệ Chi Viên',
            description:
              'Trên đường hồi kinh, vua Lê Thái Tông đột ngột lâm bệnh nặng và qua đời trong đêm tại hành cung Lệ Chi Viên (Vườn Vải) khi mới 20 tuổi.',
            locationName: 'Lệ Chi Viên (Gia Bình, Bắc Ninh)',
            role: 'Sự cố cung đình',
          },
          {
            id: 'lcv-n3',
            year: '1442',
            dateLabel: 'Ngày 16/8/1442 âm lịch',
            title: 'Án tru di tam tộc đầy bi thảm',
            description:
              'Nguyễn Trãi và Nguyễn Thị Lộ bị quy kết tội thí quân vô căn cứ; triều đình thi hành án chém ba họ, tiêu hủy nhiều tác phẩm di cảo quý.',
            locationName: 'Đông Kinh (Thăng Long)',
            role: 'Thảm án oan khuất',
          },
          {
            id: 'lcv-n4',
            year: '1460',
            dateLabel: '1460',
            title: 'Lê Thánh Tông lên ngôi hoàng đế',
            description:
              'Sau biến loạn cung đình thời Nghi Dân, hoàng tử Lê Tư Thành (con bà Ngô Thị Ngọc Dao) đăng quang — vị vua anh minh mở ra thời đại Hồng Đức rực rỡ.',
            locationName: 'Đông Kinh',
            role: 'Chuyển biến triều chính',
          },
          {
            id: 'lcv-n5',
            year: '1464',
            dateLabel: 'Tháng 7/1464 âm lịch',
            title: 'Chiếu minh oan cho Nguyễn Trãi',
            description:
              'Vua Lê Thánh Tông chính thức ban chiếu tẩy oan, truy tặng tước Tán trù bá, ban ruộng đất cho con cháu sống sót (Trần Anh Vũ/Lê Anh Vũ) và ra lệnh sưu tầm lại thơ văn Ức Trai.',
            locationName: 'Đông Kinh',
            role: 'Khôi phục công lý',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showImage: false,
          showLocation: true,
          showDetailButton: false,
        },
      ),

      headingBlock('lcv-h-compare', 2, '4. Đối chiếu bản án năm 1442 và chiếu minh oan năm 1464'),
      comparisonTableBlock(
        'lcv-compare',
        'Sự đảo ngược hoàn toàn về pháp lý và đánh giá lịch sử sau 22 năm',
        'Bản án Lệ Chi Viên (1442)',
        'Chiếu minh oan thời Lê Thánh Tông (1464)',
        [
          {
            criteria: 'Tội danh & Cơ sở pháp lý',
            colA: 'Quy kết Nguyễn Thị Lộ đầu độc vua và Nguyễn Trãi đồng mưu phản nghịch khi chưa có bằng chứng rõ ràng',
            colB: 'Khẳng định nỗi oan khuất hoàn toàn; khôi phục thanh danh <em>“Ức Trai tâm thượng quang khuê tảo”</em>',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Phán quyết lịch sử có giá trị cho tới ngày nay.',
          },
          {
            criteria: 'Tước vị & Quyền lợi gia tộc',
            colA: 'Tước bỏ toàn bộ phẩm hàm, tịch thu gia sản, thi hành án tru di tam tộc vô cùng khốc liệt',
            colB: 'Truy tặng tước <strong>Tán trù bá</strong>, cấp lại 100 mẫu ruộng tự điền và bổ dụng hậu duệ làm quan',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Số phận di sản văn chương',
            colA: 'Nhiều tác phẩm chữ Hán, chữ Nôm của Nguyễn Trãi bị thất lạc, tiêu hủy hoặc cất giấu trong sợ hãi',
            colB: 'Triều đình chính thức hạ lệnh sưu tầm, biên soạn lại <em>Ức Trai thi tập</em>, <em>Quốc âm thi tập</em>',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Ý thức bảo vệ sự thật lịch sử',
            colA: 'Bị áp lực chính trị và sợ hãi che mờ sự thật trong suốt giai đoạn nhiếp chính 1442 – 1459',
            colB: 'Thể hiện bản lĩnh minh quân dám nhìn thẳng vào sai lầm của triều đại trước để giữ đạo lý công bằng',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      headingBlock('lcv-h-character', 2, '5. Chân dung Nguyễn Trãi và di sản vượt thời đại'),
      sectionRow2Col(
        'lcv-row-char',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('lcv-char-nt', {
            name: 'Nguyễn Trãi (hiệu Ức Trai)',
            years: '1380 – 1442',
            role: 'Anh hùng dân tộc, nhà chính trị, nhà quân sự, nhà ngoại giao và đại thi hào',
            summary:
              'Tác giả Bình Ngô đại cáo, Quân trung từ mệnh tập, Dư địa chí, Quốc âm thi tập. Dù chịu nỗi oan thảm khốc ở cuối đời, tư tưởng nhân nghĩa lấy dân làm gốc của ông trở thành linh hồn văn hóa Việt Nam và được UNESCO vinh danh Danh nhân văn hóa thế giới (1980).',
            avatarUrl: cover.url,
            detailContent:
              '<p>Theo sách <em>Đại Việt sử ký toàn thư</em>, Nguyễn Trãi không chỉ góp công lớn nhất về mặt văn từ và chiến lược tâm công trong khởi nghĩa Lam Sơn mà còn là người đặt nền tảng cho khoa địa lý lịch sử Việt Nam với bộ <em>Dư địa chí</em> và thi ca tiếng Việt bác học với <em>Quốc âm thi tập</em>.</p>',
          }),
        ],
        [
          quoteBlock(
            'lcv-quote',
            'Ức Trai tâm thượng quang khuê tảo.',
            'Vua Lê Thánh Tông (năm 1464)',
            'Lời bình ngợi ca tấm lòng Nguyễn Trãi sáng rực như sao Khuê — trích lời bàn của sử thần trong Đại Việt sử ký toàn thư',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'lcv-lesson-callout',
        'Giá trị nhân văn và thận trọng khoa học khi tiếp cận vụ án Lệ Chi Viên',
        '<p>Trong giảng dạy và nghiên cứu lịch sử hiện đại, vụ án Lệ Chi Viên đòi hỏi thái độ <strong>khách quan, thận trọng</strong>: lịch sử xác nhận chắc chắn cái chết đột ngột của vua Lê Thái Tông đêm 4/8/1442 âm lịch, bản án tru di tam tộc vô cùng bất công đối với gia tộc Nguyễn Trãi ngày 16/8/1442 âm lịch, và quyết định minh oan chính thức của vua Lê Thánh Tông năm 1464. Đối với thủ phạm hay âm mưu cụ thể phía sau (nếu có), vì các tài liệu gốc đương thời không để lại biên bản điều tra xác thực và nhiều sử liệu bị xóa bỏ, giới sử học trình bày song song các giả thuyết bệnh lý và đấu đá phe phái cung đình thay vì võ đoán một chiều. Điều chắc chắn lớn nhất mà thời gian đã phán xét chính là nhân cách trong sạch, trí tuệ kiệt xuất và tấm lòng trọn đời vì nước vì dân của <strong>Nguyễn Trãi</strong> cùng người bạn đời tài đức <strong>Nguyễn Thị Lộ</strong>.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img2.url,
            caption: img2.caption,
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'lcv-collapse-descendant',
        'Tư liệu mở rộng: Vì sao dòng dõi Nguyễn Trãi vẫn còn hậu duệ sống sót?',
        '<p>Theo gia phả và truyền ngôn lịch sử, khi thảm án xảy ra năm 1442, một người thiếp của Nguyễn Trãi là bà <strong>Phạm Thị Mẫn</strong> đang mang thai đã kịp trốn thoát về vùng quê phía Nam, sinh được một người con trai đặt tên là <strong>Nguyễn Anh Vũ</strong> (sau đổi họ tránh truy lùng). Khi vua Lê Thánh Tông ban chiếu minh oan năm 1464 và sai quan tìm kiếm con cháu Nguyễn Trãi, ông Anh Vũ đã ra trình diện, được nhà vua phong làm Tri huyện và ban 100 mẫu ruộng hương hỏa để giữ gìn dòng dõi họ Nguyễn Nhị Khê.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('lcv-faq', 'Câu hỏi thường gặp về vụ án Lệ Chi Viên (1442)', [
        {
          id: 'lcv-faq-1',
          question: '“Tru di tam tộc” trong bản án năm 1442 nghĩa là gì?',
          answer:
            '<p>Đó là hình phạt tàn khốc nhất của luật pháp phong kiến đối với tội phản nghịch (thập ác): xử tử toàn bộ người thân thuộc <strong>ba dòng họ</strong> gồm họ cha (phụ tộc), họ mẹ (mẫu tộc) và họ vợ (thê tộc).</p>',
        },
        {
          id: 'lcv-faq-2',
          question: 'Vì sao mãi đến năm 1464 mới minh oan được cho Nguyễn Trãi?',
          answer:
            '<p>Từ năm 1442 đến năm 1459, triều đình do phe phái gắn với hoàng thái hậu Nguyễn Thị Anh và vua nhỏ Lê Nhân Tông (tiếp đến là biến loạn Lê Nghi Dân) chi phối nên không ai dám lật lại vụ án. Chỉ đến khi <strong>Lê Thánh Tông</strong> lên ngôi (1460) và củng cố vững chắc vương quyền, công lý mới có thể được thực thi vào năm 1464.</p>',
        },
        {
          id: 'lcv-faq-3',
          question: 'Địa danh Lệ Chi Viên ngày nay nằm ở đâu?',
          answer:
            '<p>Lệ Chi Viên (nghĩa là <em>Vườn Vải</em>) xưa thuộc huyện Gia Định (lộ Bắc Giang), nay nằm ở khu vực xã <strong>Đại Lai, huyện Gia Bình, tỉnh Bắc Ninh</strong> — nơi nhân dân vẫn lập đền thờ tưởng niệm vợ chồng Nguyễn Trãi và Nguyễn Thị Lộ.</p>',
        },
      ]),

      quizBlock(
        'lcv-quiz',
        'Vị hoàng đế nào của triều Lê sơ đã chính thức ban chiếu minh oan cho Nguyễn Trãi vào năm 1464 và ca ngợi “Ức Trai tâm thượng quang khuê tảo”?',
        [
          {
            id: 'lcv-o1',
            text: 'Vua Lê Thánh Tông (Lê Tư Thành)',
            isCorrect: true,
          },
          {
            id: 'lcv-o2',
            text: 'Vua Lê Thái Tổ (Lê Lợi)',
            isCorrect: false,
          },
          {
            id: 'lcv-o3',
            text: 'Vua Lê Uy Mục',
            isCorrect: false,
          },
          {
            id: 'lcv-o4',
            text: 'Vua Lê Hiến Tông',
            isCorrect: false,
          },
        ],
        'Năm 1464 (22 năm sau thảm án Lệ Chi Viên), vua Lê Thánh Tông đã xuống chiếu rửa oan cho Nguyễn Trãi, truy tặng tước Tán trù bá, cấp ruộng đất cho con cháu và cho sưu tầm lại toàn bộ di sản văn chương của ông.',
      ),
    ],
  };
}

/**
 * Bài 6: Mạc Đăng Dung lập nhà Mạc và cục diện Nam – Bắc triều (1527 – 1592)
 * Bố cục: MEDIA_LEAD_7_5 + WRAP_RIGHT (CAROUSEL/MUSEUM) + THREE_COLUMNS + CAROUSEL/ARCHIVE + TIMELINE CINEMATIC_BACKDROP (HORIZONTAL) + COMPARISON_TABLE + CHARACTER + QUOTE + CALLOUT media LEFT + CALLOUT collapsible + FAQ + QUIZ
 */
function buildNhaMacArticle(): FlagshipArticleInput {
  const slug = 'mac-dang-dung-lap-nha-mac-nam-bac-trieu-1527';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const cover = safeImg(imgs, 0);
  const img1 = safeImg(imgs, 1);
  const img2 = safeImg(imgs, 2);
  const img3 = safeImg(imgs, 3);

  return {
    slug,
    title: 'Mạc Đăng Dung lập nhà Mạc và cục diện Nam – Bắc triều (1527 – 1592): Nhìn lại khách quan một thế kỷ biến động',
    summary:
      'Tháng 6 âm lịch năm 1527, trước sự mục nát cùng cực của cuối triều Lê sơ, Mạc Đăng Dung nhận ngôi từ Lê Cung Hoàng, lập nên vương triều Mạc. Sự trỗi dậy của nhà Mạc mở ra cục diện Nam – Bắc triều kéo dài gần 60 năm (1533 – 1592) với triều đình Lê Trung hưng do Nguyễn Kim và họ Trịnh dựng lên ở Thanh Hóa. Bất chấp định kiến “ngụy triều” của sử cũ, triều Mạc đã ghi nhiều thành tựu nổi bật về kinh tế hàng hóa, gốm sứ, giáo dục và khoa cử.',
    categorySlug: 'trieu-dai-phong-kien',
    topicSlug: 'nha-mac-nam-bac-trieu',
    dateText: '1527 – 1592',
    startYear: 1527,
    endYear: 1592,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Nhà Mạc',
        'Nam – Bắc triều',
        'Mạc Đăng Dung',
        'Mạc Thái Tổ',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Bản kỷ tục biên, Quyển XV – XVII).',
        'Viện Sử học, Vương triều Mạc (1527–1592), NXB Khoa học Xã hội.',
        'Viện Sử học, Lịch sử Việt Nam – Tập 3: Từ thế kỷ XV đến thế kỷ XVI, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 & 11 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'mac-row-intro',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          textBlock(
            'mac-lead',
            '<p>Bước sang đầu thế kỷ XVI, kỷ cương vàng son thời Hồng Đức (Lê Thánh Tông mất năm 1497) nhanh chóng sụp đổ trước sự ăn chơi tàn bạo của các vua Lê Uy Mục, Lê Tương Dực và cuộc tranh giành đẫm máu giữa các phe phái võ tướng. Trong lúc nông dân nổi dậy khắp đồng bằng Bắc Bộ, <strong>Mạc Đăng Dung</strong> — một võ tướng xuất thân từ vùng chài Cổ Trai (Kiến Thụy, Hải Phòng) — đã lập công ổn định tình hình, nắm trọn binh quyền và đến tháng 6 âm lịch năm Đinh Hợi (<strong>1527</strong>) chính thức lập nên <strong>vương triều Mạc</strong>.</p><p>Lịch sử thế kỷ XVI sau đó gắn liền với cuộc đối đầu dài gần sáu thập kỷ giữa <strong>Bắc triều (nhà Mạc)</strong> tại Thăng Long và <strong>Nam triều (nhà Lê Trung hưng do Nguyễn Kim, sau là họ Trịnh nắm quyền)</strong> tại Thanh Hóa. Nhìn lại thời đại này dưới lăng kính sử học khách quan hiện đại giúp chúng ta vượt qua định kiến chính trị cũ để thấy trọn vẹn bức tranh phát triển kinh tế, thương nghiệp và khoa cử rực rỡ thời Mạc.</p>',
          ),
        ],
        [
          calloutBlock(
            'mac-profile',
            'Hồ sơ triều Mạc',
            '<ul><li><strong>Thời kỳ Thăng Long:</strong> 1527 – 1592 (65 năm, 5 đời vua)</li><li><strong>Vua khai sáng:</strong> Mạc Đăng Dung (Mạc Thái Tổ, 1483 – 1541)</li><li><strong>Niên hiệu đầu tiên:</strong> Minh Đức (1527 – 1529)</li><li><strong>Kinh đô kép:</strong> Thăng Long & Dương Kinh (Cổ Trai, Hải Phòng)</li><li><strong>Thành tựu khoa cử:</strong> Tổ chức 22 khoa thi Hội, lấy đỗ 484 tiến sĩ</li><li><strong>Đối thủ chính:</strong> Nam triều Lê – Trịnh (1533 – 1592)</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('mac-h-context', 2, '1. Sự mục nát cuối triều Lê sơ và con đường dựng nghiệp của Mạc Đăng Dung'),
      sectionRowWrap(
        'mac-wrap-right-context',
        RowLayoutMode.WRAP_RIGHT,
        [
          galleryBlock('mac-carousel-mini', {
            title: 'Di sản kiến trúc và lịch sử triều Mạc',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hình ảnh tư liệu đã kiểm chứng gắn liền với vương triều Mạc và vùng đất Dương Kinh – Thăng Long thế kỷ XVI.',
            items: toGalleryItems('mac-mini', imgs),
          }),
        ],
        [
          textBlock(
            'mac-context-text',
            '<p>Chỉ vài năm sau khi vua Lê Thánh Tông băng hà (1497), bộ máy hành chính quan liêu Lê sơ rơi vào khủng hoảng dữ dội. Hai vị vua nối ngôi là <strong>Lê Uy Mục</strong> (sử gọi “vua Quỷ”) và <strong>Lê Tương Dực</strong> (sử gọi “vua Lợn”) khét tiếng hoang dâm, tàn sát tôn thất và vơ vét sức dân để xây dựng những công trình xa xỉ như Cửu trùng đài. Ruộng đất nông dân bị quan lại, cường hào chiếm đoạt; hạn hán, dịch bệnh triền miên khiến nông thôn Bắc Bộ xơ xác.</p><p>Bất bình tột độ, hàng loạt cuộc khởi nghĩa nông dân nổ ra trên diện rộng: Trần Tuân (Sơn Tây), Lê Hy – Trịnh Hưng (Nghệ An), Phùng Chương (Tam Đảo) và đặc biệt là cuộc nổi dậy lớn của <strong>Trần Cảo</strong> (1516) đánh chiếm tới kinh thành Thăng Long, buộc vua Lê Chiêu Tông phải bỏ chạy. Cùng lúc ấy, các tập đoàn võ tướng trong triều như Trịnh Duy Sản, Trần Chân, Nguyễn Hoằng Dụ chia bè kết cánh tàn sát lẫn nhau, đẩy triều đình Lê sơ vào tình trạng vô chủ trên thực tế.</p><p>Xuất thân trong một gia đình làm nghề chài lưới ở xã Cổ Trai (Kiến Thụy, Hải Phòng ngày nay — hậu duệ xa của Trạng nguyên Mạc Đĩnh Chi thời Trần), <strong>Mạc Đăng Dung</strong> nổi tiếng sức khỏe phi thường, thi đỗ Đô lực sĩ và nhanh chóng thăng tiến trong đội cấm quân. Nhờ bản lĩnh quân sự linh hoạt và sự thực tế chính trị, ông lần lượt dẹp tan các phe phái nổi loạn (trong đó có lực lượng Trần Cảo), trở thành trụ cột duy nhất còn giữ được trật tự quanh kinh đô Thăng Long. Tháng 6 âm lịch năm <strong>1527</strong>, được đông đảo triều thần ủng hộ, Mạc Đăng Dung ép vua Lê Cung Hoàng nhường ngôi, lên làm Hoàng đế (Mạc Thái Tổ), lập niên hiệu <em>Minh Đức</em>, đóng đô ở Thăng Long và cho xây dựng thêm khu đô thị thứ hai gọi là <strong>Dương Kinh</strong> ở quê nhà Cổ Trai hướng ra biển Đông.</p>',
          ),
        ],
        40,
      ),

      headingBlock('mac-h-achievements', 2, '2. Ba dấu ấn tích cực của triều Mạc vượt qua định kiến “ngụy triều”'),
      sectionRow3Col(
        'mac-3col-achievements',
        [
          calloutBlock(
            'mac-ach-1',
            'Kinh tế hàng hóa & Gốm sứ',
            '<p>Khác với chính sách trọng nông ức thương cứng nhắc thời Lê sơ, triều Mạc tạo điều kiện khá cởi mở cho chợ búa, thủ công nghiệp và giao thương đường biển. Các làng nghề gốm như <strong>Chu Đậu, Bát Tràng</strong> đạt đỉnh cao mỹ thuật và xuất khẩu rộng rãi ra Nhật Bản, Đông Nam Á và cả châu Âu.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'mac-ach-2',
            'Khoa cử & Hiền tài rực rỡ',
            '<p>Suốt 65 năm ở Thăng Long, nhà Mạc tổ chức đều đặn <strong>22 khoa thi Hội</strong> (1529 – 1592), tuyển chọn khoảng <strong>484 tiến sĩ</strong> cùng 13 trạng nguyên — tiêu biểu nhất là <strong>Trạng nguyên Nguyễn Bỉnh Khiêm</strong> (đỗ năm 1535) và nữ tiến sĩ duy nhất trong lịch sử khoa cử Việt Nam thời Mạc ở Cao Bằng là <strong>Nguyễn Thị Duệ</strong>.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'mac-ach-3',
            'Ngoại giao thực tế năm 1540',
            '<p>Trước nguy cơ nhà Minh huy động đại quân sang đánh Đại Việt nhân danh “phù Lê diệt Mạc”, năm 1540 Mạc Đăng Dung chấp nhận nghi thức nhượng bộ tại <strong>ải Nam Quan</strong>. Dù bị sử thần chính thống phê phán gay gắt, hành động mềm dẻo ấy đã ngăn chặn kịp thời một cuộc chiến tranh tàn khốc bảo toàn sinh mạng nhân dân.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('mac-h-timeline', 2, '3. Cục diện đối đầu Nam – Bắc triều (1527 – 1592)'),
      timelineBlock(
        'mac-timeline',
        'Từ lúc lập triều Mạc đến ngày Trịnh Tùng chiếm lại Thăng Long',
        'Băng chuyền ngang (CINEMATIC_BACKDROP) phác họa 65 năm biến động dữ dội thế kỷ XVI.',
        [
          {
            id: 'mac-n1',
            year: '1527',
            dateLabel: 'Tháng 6/1527 âm lịch',
            title: 'Mạc Đăng Dung lập vương triều Mạc',
            description:
              'Nhận chiếu nhường ngôi từ Lê Cung Hoàng, đặt niên hiệu Minh Đức, nắm quyền ở Thăng Long và xây dựng căn cứ Dương Kinh (Hải Phòng).',
            locationName: 'Thăng Long – Dương Kinh',
            role: 'Thành lập Bắc triều',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
          },
          {
            id: 'mac-n2',
            year: '1533',
            dateLabel: '1533',
            title: 'Nguyễn Kim lập Nam triều Lê Trung hưng',
            description:
              'Cựu thần nhà Lê là Nguyễn Kim tìm được Lê Duy Ninh ở Ai Lao, tôn làm Lê Trang Tông, dựng căn cứ ở Thanh Hóa đối đầu với nhà Mạc.',
            locationName: 'Ai Lao – Thanh Hóa',
            role: 'Mở màn Nam – Bắc triều',
            thumbnailUrl: img1.url,
            mediaCaption: img1.caption,
          },
          {
            id: 'mac-n3',
            year: '1540',
            dateLabel: '1540',
            title: 'Hòa giải ngoại giao với nhà Minh ở Nam Quan',
            description:
              'Mạc Đăng Dung chủ động đàm phán, nhượng bộ lễ nghi với đại thần nhà Minh Mao Bá Ôn nhằm ngăn chặn cuộc xâm lược quy mô lớn.',
            locationName: 'Ải Nam Quan (Lạng Sơn)',
            role: 'Tránh họa chiến tranh',
            thumbnailUrl: img2.url,
            mediaCaption: img2.caption,
          },
          {
            id: 'mac-n4',
            year: '1545 – 1558',
            dateLabel: '1545 – 1558',
            title: 'Trịnh Kiểm nắm Nam triều, Nguyễn Hoàng vào Thuận Hóa',
            description:
              'Sau khi Nguyễn Kim mất (1545), con rể Trịnh Kiểm nắm binh quyền; năm 1558, con trai Nguyễn Kim là Nguyễn Hoàng xin vào trấn thủ Thuận Hóa.',
            locationName: 'Thanh Hóa – Thuận Hóa',
            role: 'Phân hóa quyền lực mới',
            thumbnailUrl: img3.url,
            mediaCaption: img3.caption,
          },
          {
            id: 'mac-n5',
            year: '1592',
            dateLabel: '1592',
            title: 'Trịnh Tùng chiếm Thăng Long, kết thúc Bắc triều',
            description:
              'Quân Lê – Trịnh đánh thắng đại quân Mạc Mậu Hợp, thu phục Thăng Long. Nhà Mạc chạy lên Cao Bằng và tồn tại thêm ở vùng biên giới đến năm 1677.',
            locationName: 'Thăng Long – Cao Bằng',
            role: 'Kết thúc Nam – Bắc triều',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
          showDetailButton: false,
        },
      ),

      galleryBlock('mac-gallery-archive', {
        title: 'Bộ sưu tập lưu trữ: Nhà Mạc và di tích thời Nam – Bắc triều',
        layout: MediaDisplayLayout.CAROUSEL,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Tư liệu hình ảnh đã kiểm chứng phản ánh giai đoạn Mạc Đăng Dung lập nhà Mạc và đối đầu Nam – Bắc triều (1527 – 1592).',
        items: toGalleryItems('mac-arch', imgs),
      }),

      headingBlock('mac-h-compare', 2, '4. Đối chiếu Bắc triều (nhà Mạc) và Nam triều (Lê Trung hưng – họ Trịnh)'),
      comparisonTableBlock(
        'mac-compare',
        'Hai trung tâm quyền lực đối lập trong cuộc chiến Nam – Bắc triều (1533 – 1592)',
        'Bắc triều – Nhà Mạc (1527 – 1592)',
        'Nam triều – Lê Trung hưng (1533 – 1592)',
        [
          {
            criteria: 'Trung tâm quyền lực & Địa bàn',
            colA: 'Kinh thành Thăng Long, đồng bằng Bắc Bộ và căn cứ ven biển Dương Kinh (Hải Phòng)',
            colB: 'Căn cứ Thanh Hóa (Tây Đô – An Trường) mở rộng dần ra Nghệ An và vùng Bắc Trung Bộ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cơ sở chính thống',
            colA: 'Nhận nhường ngôi từ Lê Cung Hoàng nhưng bị phe trung thần Lê coi là “soán ngôi”',
            colB: 'Dương cao ngọn cờ “Phù Lê” tôn phù dòng dõi nhà Lê sơ để tập hợp hào kiệt và nông dân cũ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Định hướng kinh tế – xã hội',
            colA: 'Cởi mở với kinh tế hàng hóa, làng nghề thủ công (gốm sứ) và thương mại ven biển',
            colB: 'Tập trung huy động nhân lực, lương thực vùng Thanh – Nghệ phục vụ chiến tranh lâu dài',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Hệ quả đối với người dân',
            colA: 'Gần 60 năm chiến sự giằng co làm tàn phá mùa màng, đình trệ sản xuất vùng đồng bằng',
            colB: 'Cả hai đều gây hao tổn nặng nề cho nhân dân, mở đường cho cục diện Vua Lê – Chúa Trịnh và Đàng Trong – Đàng Ngoài',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
            note: 'Khởi nguồn trực tiếp của giai đoạn Trịnh – Nguyễn phân tranh thế kỷ XVII.',
          },
        ],
      ),

      headingBlock('mac-h-character', 2, '5. Nhân vật Mạc Đăng Dung và góc nhìn cân bằng về ngoại giao năm 1540'),
      sectionRow2Col(
        'mac-row-char',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('mac-char-mdd', {
            name: 'Mạc Đăng Dung (Mạc Thái Tổ)',
            years: '1483 – 1541 (trị vì 1527 – 1529, sau làm Thái thượng hoàng)',
            role: 'Người sáng lập vương triều Mạc',
            summary:
              'Xuất thân võ tướng từ vùng ven biển Cổ Trai, có tài dẹp loạn và tầm nhìn cởi mở với thương nghiệp, khoa cử. Bị sử thần Lê – Trịnh xem là “nghịch thần”, nhưng lịch sử hiện đại nhìn nhận ông một cách khách quan hơn cả về công ổn định trật tự lẫn tránh chiến tranh với nhà Minh.',
            avatarUrl: img1.url,
            detailContent:
              '<p>Học theo mô hình đồng trị của nhà Trần, sau gần ba năm làm vua (1527 – 1529), Mạc Đăng Dung nhường ngôi cho con trưởng là Mạc Đăng Doanh để làm Thái thượng hoàng cùng điều hành quốc gia cho tới khi qua đời năm 1541.</p>',
          }),
        ],
        [
          quoteBlock(
            'mac-quote',
            'Kể từ sau khi triều Lê mất đức, trong nước rối ren; nhà Mạc dựng lên tuy không được sử cũ dung thứ, nhưng việc giữ yên đất nước, mở rộng khoa cử và phát triển kinh tế hàng hóa vẫn là dấu ấn không thể phủ nhận.',
            'Nhận định tổng hợp của giới sử học hiện đại',
            'Viện Sử học — Vương triều Mạc (1527 – 1592)',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'mac-art-callout',
        'Vì sao thời Mạc lại sản sinh ra bậc đại trí thức Nguyễn Bỉnh Khiêm và dòng nghệ thuật chạm khắc đặc sắc?',
        '<p>Dù đối diện áp lực chiến tranh với Nam triều, triều đình nhà Mạc vẫn duy trì nề nếp văn hóa và tôn trọng kẻ sĩ đáng kinh ngạc. Không chỉ mở đều đặn 22 khoa thi Hội ở Thăng Long (đôi khi phải dời trường thi vì chiến sự), các vua Mạc như Mạc Đăng Doanh, Mạc Phúc Hải, Mạc Mậu Hợp còn biết lắng nghe bậc hiền triết <strong>Trạng Trình Nguyễn Bỉnh Khiêm</strong> — người đã đưa ra những lời khuyên sâu sắc mang tính hòa bình và giữ gìn giang sơn cho cả nhà Mạc, họ Trịnh lẫn họ Nguyễn. Về mặt mỹ thuật, thế kỷ XVI thời Mạc là thời kỳ bùng nổ của <strong>chạm khắc gỗ đình làng</strong> mang đậm chất dân gian phóng khoáng (như đình Tây Đằng, đình Thụy Phiêu, đình Lỗ Hạnh) và <strong>gốm hoa lam Chu Đậu</strong> vươn tầm quốc tế.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img3.url,
            caption: img3.caption,
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'mac-collapse-caobang',
        'Tư liệu mở rộng: Vương triều Mạc ở Cao Bằng (1592 – 1677)',
        '<p>Thất bại tại Thăng Long năm 1592 không kết thúc ngay sự tồn tại của dòng họ Mạc. Con cháu nhà Mạc (Mạc Kính Cung, Mạc Kính Khoan, Mạc Kính Vũ) rút lên vùng núi non hiểm trở <strong>Cao Bằng</strong> sát biên giới Trung Hoa và duy trì một chính quyền địa phương kéo dài thêm <strong>85 năm</strong> nữa (1592 – 1677). Nhờ chính sách khuyến học tại địa phương, Mạc thời Cao Bằng còn lập nên trường thi và ghi danh nhiều nhân tài vùng cao — nổi bật trong truyền thuyết khoa bảng là bà Nguyễn Thị Duệ (giả trai thi đỗ tiến sĩ đầu bảng).</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('mac-faq', 'Câu hỏi thường gặp về nhà Mạc và cục diện Nam – Bắc triều', [
        {
          id: 'mac-faq-1',
          question: 'Vì sao sách sử phong kiến cũ thường gọi nhà Mạc là “ngụy triều”?',
          answer:
            '<p>Do phần lớn bộ chính sử còn lưu truyền (như <em>Đại Việt sử ký toàn thư</em> bản tục biên) được biên soạn dưới thời nhà Lê Trung hưng – chúa Trịnh, là phe chiến thắng và đối đầu trực tiếp với nhà Mạc. Các nhà sử học hiện đại căn cứ thêm vào văn bia, gốm sứ, kết quả khoa cử và tư liệu địa phương để đánh giá công bằng hơn cả mặt hạn chế lẫn thành tựu của triều Mạc.</p>',
        },
        {
          id: 'mac-faq-2',
          question: 'Chiến tranh Nam – Bắc triều khác gì Trịnh – Nguyễn phân tranh?',
          answer:
            '<p><strong>Nam – Bắc triều (1533 – 1592)</strong> là cuộc chiến giữa <em>nhà Mạc</em> (Thăng Long) và <em>nhà Lê Trung hưng</em> (Thanh Hóa). Còn <strong>Trịnh – Nguyễn phân tranh (1627 – 1672)</strong> diễn ra sau đó, giữa hai dòng họ đại công thần của chính nhà Lê Trung hưng là <em>họ Trịnh</em> (Đàng Ngoài) và <em>họ Nguyễn</em> (Đàng Trong).</p>',
        },
        {
          id: 'mac-faq-3',
          question: 'Dương Kinh là nơi nào và có vai trò gì?',
          answer:
            '<p><strong>Dương Kinh</strong> (xã Ngũ Đoan, Kiến Thụy, Hải Phòng ngày nay) là quê hương của Mạc Đăng Dung, được ông nâng cấp thành kinh đô thứ hai bên cạnh Thăng Long — đóng vai trò hậu phương kinh tế biển và trung tâm phòng thủ phía Đông của vương triều Mạc.</p>',
        },
      ]),

      quizBlock(
        'mac-quiz',
        'Trong đánh giá khách quan của sử học hiện đại, lĩnh vực nào sau đây là thành tựu nổi bật của vương triều Mạc (1527 – 1592)?',
        [
          {
            id: 'mac-o1',
            text: 'Cởi mở phát triển kinh tế hàng hóa, làng nghề gốm sứ và tổ chức đều đặn 22 khoa thi Hội lấy đỗ hàng trăm tiến sĩ',
            isCorrect: true,
          },
          {
            id: 'mac-o2',
            text: 'Xóa bỏ hoàn toàn mọi khoa thi Nho học trong suốt 65 năm ở Thăng Long',
            isCorrect: false,
          },
          {
            id: 'mac-o3',
            text: 'Thống nhất hoàn toàn toàn bộ Đàng Trong và Đàng Ngoài ngay từ năm 1533',
            isCorrect: false,
          },
          {
            id: 'mac-o4',
            text: 'Ban hành bộ luật Hồng Đức và mở cuộc khởi nghĩa Lam Sơn',
            isCorrect: false,
          },
        ],
        'Triều Mạc đã duy trì đều đặn 22 khoa thi Hội (đỗ ~484 tiến sĩ, nổi bật là Nguyễn Bỉnh Khiêm) và tạo môi trường cởi mở cho thủ công nghiệp (gốm Chu Đậu, Bát Tràng), thương nghiệp và mỹ thuật đình làng phát triển rực rỡ.',
      ),
    ],
  };
}

/**
 * Bài 7: Trịnh – Nguyễn phân tranh (1627 – 1672)
 * Bố cục: MAGAZINE_4_8 + WRAP_LEFT (SINGLE/MUSEUM) + THREE_COLUMNS + STRIP/ARCHIVE + TIMELINE MUSEUM_SPLIT (VERTICAL) + COMPARISON_TABLE + SYMMETRIC_6_6 (CHARACTER + QUOTE) + CALLOUT media RIGHT + CALLOUT collapsible + FAQ + QUIZ
 */
function buildTrinhNguyenArticle(): FlagshipArticleInput {
  const slug = 'trinh-nguyen-phan-tranh-1627-1672';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const cover = safeImg(imgs, 0);
  const img1 = safeImg(imgs, 1);
  const img2 = safeImg(imgs, 2);
  const img3 = safeImg(imgs, 3);

  return {
    slug,
    title: 'Trịnh – Nguyễn phân tranh (1627 – 1672): Sông Gianh chia cắt và hai miền Đàng Ngoài – Đàng Trong',
    summary:
      'Bùng nổ từ năm 1627 và kéo dài qua bảy cuộc giao tranh lớn đến năm 1672, cuộc phân tranh giữa Chúa Trịnh ở phía Bắc và Chúa Nguyễn ở phía Nam không phân thắng bại, buộc hai bên lấy sông Gianh (Quảng Bình) làm ranh giới chia cắt Đại Việt thành Đàng Ngoài và Đàng Trong suốt hơn một thế kỷ. Dù gây tổn thất nặng nề về người và của, giai đoạn này cũng chứng kiến sự nở rộ của thương cảng Hội An – Phố Hiến, chữ Quốc ngữ và công cuộc mở cõi phương Nam của chúa Nguyễn.',
    categorySlug: 'su-kien',
    topicSlug: 'dang-ngoai-dang-trong',
    dateText: '1627 – 1672',
    startYear: 1627,
    endYear: 1672,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Trịnh – Nguyễn phân tranh',
        'Đàng Ngoài – Đàng Trong',
        'Ranh giới sông Gianh',
        'Lũy Thầy Đào Duy Từ',
      ],
      sources: [
        'Quốc sử quán triều Nguyễn, Đại Nam thực lục (Tiền biên, Quyển I – IV).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 4: Từ thế kỷ XVII đến thế kỷ XVIII, NXB Khoa học Xã hội.',
        'Li Tana, Xứ Đàng Trong – Lịch sử kinh tế – xã hội Việt Nam thế kỷ 17 và 18, NXB Trẻ.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 11 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'tn-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'tn-profile',
            'Hồ sơ sự kiện 1627 – 1672',
            '<ul><li><strong>Thời gian chiến sự:</strong> 1627 – 1672 (45 năm, 7 đợt giao tranh lớn)</li><li><strong>Hai thế lực đối đầu:</strong> Chúa Trịnh (Đàng Ngoài) vs Chúa Nguyễn (Đàng Trong)</li><li><strong>Ranh giới chia cắt:</strong> Sông Gianh (Bố Chính, Quảng Bình)</li><li><strong>Phòng tuyến nổi tiếng:</strong> Lũy Thầy (do Đào Duy Từ thiết kế)</li><li><strong>Trung tâm chính trị:</strong> Thăng Long (Đàng Ngoài) & Phú Xuân (Đàng Trong)</li><li><strong>Hệ quả dài hạn:</strong> Chia cắt đất nước đến khi Tây Sơn xóa bỏ ranh giới (1786)</li></ul>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'tn-lead',
            '<p>Ngay sau khi Nam triều Lê – Trịnh lật đổ vương triều Mạc tại Thăng Long năm 1592, mâu thuẫn vốn âm ỉ giữa hai đại gia tộc đồng minh từng dựng nghiệp Lê Trung hưng là <strong>họ Trịnh</strong> và <strong>họ Nguyễn</strong> nhanh chóng bùng phát thành đối đầu công khai. Ở Thăng Long, vua Lê chỉ còn giữ danh nghĩa biểu tượng trong khi toàn bộ quyền lực thực tế nằm trong tay phủ <strong>Chúa Trịnh</strong>. Ở phương Nam, dòng họ <strong>Nguyễn Hoàng</strong> kiên cường gây dựng một chính quyền độc lập trên thực tế tại Thuận Hóa và Quảng Nam.</p><p>Từ năm <strong>1627</strong> đến năm <strong>1672</strong>, hai bên trải qua <strong>bảy cuộc đại chiến</strong> đẫm máu quanh khu vực sông Gianh – lũy Thầy (Quảng Bình – Nghệ An) mà không ai tiêu diệt được đối phương. Hiệp ước đình chiến năm 1672 khép lại tiếng súng nhưng chính thức đóng khung cục diện chia cắt <strong>Đàng Ngoài – Đàng Trong</strong> suốt hơn một thế kỷ tiếp theo.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('tn-h-origin', 2, '1. Từ câu khuyên “Hoành Sơn nhất đái” đến phòng tuyến lũy Thầy'),
      sectionRowWrap(
        'tn-wrap-left-origin',
        RowLayoutMode.WRAP_LEFT,
        [
          singleImageBlock('tn-single-img', {
            url: img1.url,
            title: img1.title,
            caption: img1.caption,
            credit: img1.credit,
            yearLabel: img1.yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'tn-origin-text',
            '<p>Mầm mống chia cắt bắt nguồn từ năm 1545, khi Nguyễn Kim — người sáng lập phe Lê Trung hưng — bị đầu độc chết, quyền chỉ huy quân đội rơi vào tay người con rể là <strong>Trịnh Kiểm</strong>. Lo sợ số phận bị thanh trừng như anh trai Nguyễn Uông, con trai thứ của Nguyễn Kim là <strong>Nguyễn Hoàng</strong> đã cho người đến hỏi ý kiến Trạng Trình Nguyễn Bỉnh Khiêm và nhận được lời khuyên nổi tiếng: <em>“Hoành Sơn nhất đái, vạn đại dung thân”</em> (Một dãy Hoành Sơn có thể dung thân muôn đời). Nhờ lời xin khéo của chị gái (vợ Trịnh Kiểm), năm <strong>1558</strong> Nguyễn Hoàng được cử vào trấn thủ vùng biên viễn phía Nam là <strong>Thuận Hóa</strong>, rồi kiêm luôn trấn <strong>Quảng Nam</strong> từ năm 1570.</p><p>Trong suốt hơn nửa thế kỷ, Nguyễn Hoàng vừa giữ lễ nộp thuế và đưa quân ra Bắc giúp họ Trịnh đánh Mạc, vừa âm thầm vỗ về dân chúng, chiêu mộ hiền tài, mở mang giao thương biển để xây dựng hậu phương vững mạnh. Khi ông qua đời năm 1613, người con trai tài lược là <strong>Nguyễn Phúc Nguyên</strong> (Chúa Sãi) kế vị, công khai cự tuyệt lệ nộp thuế cho họ Trịnh (1620) và thu nạp bậc kỳ tài quân sự – văn hóa <strong>Đào Duy Từ</strong> từ Thanh Hóa trốn vào.</p><p>Đào Duy Từ hiến kế xây dựng hệ thống công sự liên hoàn kiên cố mang tên <strong>lũy Thầy</strong> (gồm lũy Trường Dục và lũy Nhật Lệ chắn ngang dải đất hẹp ở Quảng Bình) kết hợp lợi thế thủy quân và pháo binh mua qua thương cảng phương Tây (Bồ Đào Nha). Tháng 3 năm <strong>1627</strong>, Chúa Trịnh Tráng mượn danh vua Lê huy động đại quân Nam tiến đánh Thuận Hóa, chính thức mở màn <strong>cuộc chiến tranh Trịnh – Nguyễn kéo dài 45 năm</strong>.</p>',
          ),
        ],
        38,
      ),

      headingBlock('tn-h-impact', 2, '2. Ba hệ quả lớn định hình lịch sử Đại Việt thế kỷ XVII – XVIII'),
      sectionRow3Col(
        'tn-3col-impact',
        [
          calloutBlock(
            'tn-imp-1',
            'Chia cắt hành chính & Đau thương',
            '<p>Hàng trăm nghìn binh sĩ và dân thường hai miền bị cuốn vào vòng xoáy phu phen, bắt lính và thuế chiến tranh suốt 45 năm (1627 – 1672). Ranh giới <strong>sông Gianh</strong> khiến đất nước bị chia đôi thành Đàng Ngoài – Đàng Trong, kìm hãm tiềm lực phát triển thống nhất.</p>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'tn-imp-2',
            'Thương cảng & Giao lưu quốc tế',
            '<p>Cả hai chính quyền đều mở rộng buôn bán với Nhật Bản, Trung Hoa, Hà Lan, Bồ Đào Nha để mua vũ khí và tăng nguồn thu. <strong>Phố Hiến, Kẻ Chợ</strong> ở Đàng Ngoài cùng <strong>Hội An, Thanh Hà</strong> ở Đàng Trong trở thành những thương cảng sầm uất bậc nhất Đông Nam Á thời bấy giờ.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'tn-imp-3',
            'Mở cõi phương Nam & Biển đảo',
            '<p>Sau đình chiến năm 1672, các Chúa Nguyễn dồn sức khai hoang vùng đồng bằng sông Cửu Long (lập phủ <strong>Gia Định năm 1698</strong>, thu nhận Hà Tiên 1708) và tổ chức <strong>đội Hoàng Sa</strong> khai thác, xác lập chủ quyền sớm đối với quần đảo Hoàng Sa và Trường Sa.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, showColumnDivider: false },
      ),

      galleryBlock('tn-gallery-strip', {
        title: 'Dải ảnh lưu trữ: Sông Gianh, Hội An và dấu ấn Đàng Trong – Đàng Ngoài',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Toàn bộ hình ảnh đã kiểm chứng phản ánh bối cảnh Trịnh – Nguyễn phân tranh (1627 – 1672) và di sản hai miền thế kỷ XVII.',
        items: toGalleryItems('tn-strip', imgs),
      }),

      headingBlock('tn-h-timeline', 2, '3. Diễn biến bảy lần đại chiến và mốc đình chiến năm 1672'),
      timelineBlock(
        'tn-timeline',
        'Từ phát súng đầu tiên năm 1627 đến ranh giới sông Gianh (1672)',
        'Bố cục Bảo tàng (MUSEUM_SPLIT) ghi lại các đợt giao tranh quyết liệt giữa hai họ Trịnh – Nguyễn.',
        [
          {
            id: 'tn-n1',
            year: '1558 – 1620',
            dateLabel: '1558 – 1620',
            title: 'Nguyễn Hoàng vào Thuận Hóa, mâu thuẫn tích tụ',
            description:
              'Họ Nguyễn gây dựng cơ sở vững chắc ở Thuận Hóa – Quảng Nam; đến thời Nguyễn Phúc Nguyên ngừng nộp thuế về Thăng Long (1620) và xây lũy Trường Dục.',
            locationName: 'Thuận Hóa – Quảng Nam',
            role: 'Tiền đề phân tranh',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
            detailContent:
              '<p>Thời kỳ này hai bên vẫn giữ quan hệ bề ngoài dưới danh nghĩa triều đình nhà Lê nhưng thực tế đã hình thành hai chính quyền độc lập cạnh tranh nhau quyết liệt.</p>',
          },
          {
            id: 'tn-n2',
            year: '1627',
            dateLabel: 'Tháng 3/1627',
            title: 'Chiến trận lần thứ nhất bùng nổ',
            description:
              'Chúa Trịnh Tráng huy động đại quân đánh Thuận Hóa nhưng bị chặn đứng tại sông Nhật Lệ trước phòng tuyến lũy Thầy kiên cố và chiến thuật linh hoạt của quân Nguyễn.',
            locationName: 'Sông Nhật Lệ – Quảng Bình',
            role: 'Khởi đầu chiến tranh',
            thumbnailUrl: img1.url,
            mediaCaption: img1.caption,
            detailContent:
              '<p>Thất bại ngay từ trận đầu cho thấy đội quân Trịnh đông hơn nhưng không dễ xuyên phá tuyến phòng thủ được Đào Duy Từ tính toán tinh vi dựa vào núi Trường Sơn và biển Đông.</p>',
          },
          {
            id: 'tn-n3',
            year: '1633 – 1648',
            dateLabel: '1633, 1643, 1648',
            title: 'Các đợt tấn công liên tiếp thứ 2, 3 và 4',
            description:
              'Quân Trịnh nhiều lần đánh cả đường bộ lẫn đường biển (nhờ cả tàu viện trợ Hà Lan năm 1643) nhưng vẫn không vượt qua nổi lũy Trường Dục – Nhật Lệ.',
            locationName: 'Bố Chính – Lũy Thầy',
            role: 'Giằng co ác liệt',
            thumbnailUrl: img2.url,
            mediaCaption: img2.caption,
            detailContent:
              '<p>Hai bên đều tranh thủ giao thương với phương Tây (họ Trịnh hợp tác Hà Lan, họ Nguyễn hợp tác Bồ Đào Nha) để mua đại bác và súng hỏa mai, biến sông Gianh thành chiến trường hỏa lực hiện đại bậc nhất Đông Nam Á.</p>',
          },
          {
            id: 'tn-n4',
            year: '1655 – 1662',
            dateLabel: '1655 – 1662',
            title: 'Quân Nguyễn phản công ra Bắc rồi rút lui',
            description:
              'Lần thứ 5 (1655 – 1660), quân Nguyễn vượt sông Gianh chiếm giữ nhiều huyện phía Nam Nghệ An suốt 5 năm trước khi bị Trịnh Tạc đẩy lùi về lại Nam sông Gianh (1661 – 1662).',
            locationName: 'Nghệ An – Sông Gianh',
            role: 'Đỉnh điểm mở rộng',
            thumbnailUrl: img3.url,
            mediaCaption: img3.caption,
            detailContent:
              '<p>Cuộc tiến công quy mô lớn này chứng tỏ tiềm lực của Đàng Trong không hề nhỏ, song cũng cho thấy cả hai miền đều không đủ sức đánh dứt điểm đối phương.</p>',
          },
          {
            id: 'tn-n5',
            year: '1672',
            dateLabel: '1672',
            title: 'Lần thứ 7 bất phân thắng bại & Hiệp ước đình chiến',
            description:
              'Trịnh Tạc thân chinh đánh lũy Trấn Ninh thất bại trước sự chỉ huy của Nguyễn Hữu Dật. Hai bên ngừng chiến, lấy sông Gianh làm ranh giới chia đôi đất nước.',
            locationName: 'Sông Gianh – Lũy Trấn Ninh',
            role: 'Xác lập hai miền',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
            detailContent:
              '<p>Từ sau năm 1672, súng yên trên bờ sông Gianh suốt hơn 100 năm cho đến khi phong trào Tây Sơn nổi dậy đánh sụp cả hai chính quyền Nguyễn và Trịnh (1777 – 1786).</p>',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.MUSEUM_SPLIT,
          showImage: true,
          showLocation: true,
          showDetailButton: true,
        },
      ),

      headingBlock('tn-h-compare', 2, '4. Đối chiếu toàn diện Đàng Ngoài và Đàng Trong'),
      comparisonTableBlock(
        'tn-compare',
        'Hai nửa của cùng một quốc gia Đại Việt trong thế kỷ XVII – XVIII',
        'Đàng Ngoài (Bắc sông Gianh)',
        'Đàng Trong (Nam sông Gianh)',
        [
          {
            criteria: 'Thể chế chính quyền',
            colA: 'Chế độ song trùng <strong>Vua Lê – Chúa Trịnh</strong> tại Thăng Long (vua giữ danh nghĩa, chúa nắm thực quyền)',
            colB: 'Phủ <strong>Chúa Nguyễn</strong> (tự xưng Vương từ năm 1744) đặt tại Phú Xuân (Huế)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Kinh tế nông nghiệp & đất đai',
            colA: 'Đất chật người đông, nạn kiêm tính ruộng đất công nặng nề, dễ mất mùa đói kém cuối thế kỷ XVIII',
            colB: 'Đất mới phì nhiêu, đẩy mạnh khai hoang Nam Tiến, vựa lúa Gia Định sớm trở thành nguồn cung dồi dào',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Thương mại quốc tế',
            colA: 'Phố Hiến (“thứ nhất Kinh Kỳ, thứ nhì Phố Hiến”), Kẻ Chợ nhộn nhịp hàng tơ lụa, đồ thủ công',
            colB: '<strong>Hội An</strong> (Quảng Nam) và Thanh Hà (Huế) là trung tâm buôn bán quốc tế cực thịnh châu Á',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
            note: 'Cả hai miền đều hội nhập thương mại hàng hải khu vực rất sôi động.',
          },
          {
            criteria: 'Văn hóa, ngôn ngữ & bản sắc',
            colA: 'Duy trì Nho học, khoa cử truyền thống, tín ngưỡng làng xã và chữ Hán – chữ Nôm',
            colB: 'Cùng cội nguồn tiếng Việt – văn hóa Việt; tiếp thu cởi mở hơn Phật giáo, văn hóa Chăm và <strong>chữ Quốc ngữ</strong> (thế kỷ XVII)',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Chủ quyền biển đảo',
            colA: 'Phòng giữ biên giới phía Bắc và duy trì giao lưu vùng vịnh Bắc Bộ',
            colB: 'Tổ chức đội <strong>Hoàng Sa</strong> và <strong>Bắc Hải</strong> thường xuyên thực thi chủ quyền trên Biển Đông',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      headingBlock('tn-h-figure', 2, '5. Nhân vật Đào Duy Từ và tinh thần sáng tạo giữa thời loạn'),
      sectionRow2Col(
        'tn-row-char',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('tn-char-ddt', {
            name: 'Đào Duy Từ (Lộc Khê hầu)',
            years: '1572 – 1634',
            role: 'Quân sư, kiến trúc sư lũy Thầy và nhà văn hóa lớn của Đàng Trong',
            summary:
              'Sinh tại Thanh Hóa nhưng bị giới hạn thi cử ở Đàng Ngoài vì xuất thân gia đình làm nghề xướng hát. Ông vào Nam phò tá chúa Sãi Nguyễn Phúc Nguyên, thiết kế phòng tuyến lũy Thầy bất khả xâm phạm và góp phần phát triển nghệ thuật hát bội (tuồng) Đàng Trong.',
            avatarUrl: img2.url,
            detailContent:
              '<p>Chính sự trọng dụng người tài không câu nệ xuất thân như trường hợp Đào Duy Từ đã tạo nên lợi thế thể chế và nhân sự đáng kể cho Đàng Trong trong cuộc đối đầu không cân sức với Đàng Ngoài đông dân hơn gấp nhiều lần.</p>',
          }),
        ],
        [
          quoteBlock(
            'tn-quote',
            'Hoành Sơn nhất đái, vạn đại dung thân.',
            'Trạng Trình Nguyễn Bỉnh Khiêm',
            'Lời khuyên chiến lược nổi tiếng dành cho Nguyễn Hoàng trước khi vào trấn thủ Thuận Hóa (1558)',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'tn-quocngu-callout',
        'Thế kỷ XVII và sự ra đời của chữ Quốc ngữ trong giao lưu văn hóa',
        '<p>Một thành tựu văn hóa lâu dài nảy sinh ngay trong bối cảnh thương mại hàng hải sôi nổi của Đàng Trong và Đàng Ngoài thế kỷ XVII là sự hình thành <strong>chữ Quốc ngữ</strong> (dùng mẫu tự Latinh ghi âm tiếng Việt). Do nhu cầu truyền giáo và giao thương, các giáo sĩ dòng Tên châu Âu (Bồ Đào Nha, Ý, Pháp — tiêu biểu là Francisco de Pina, Gaspar do Amaral, António Barbosa và <strong>Alexandre de Rhodes</strong>) phối hợp với các cộng sự người Việt đã từng bước hệ thống hóa cách ký âm thanh điệu tiếng Việt, đỉnh cao là việc xuất bản cuốn <em>Từ điển Việt – Bồ – La</em> tại Rome năm <strong>1651</strong>. Dù ban đầu chỉ lưu hành hẹp trong giới giáo dân, chữ Quốc ngữ về sau trở thành công cụ văn tự hiện đại gắn kết toàn dân tộc Việt Nam.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img3.url,
            caption: img3.caption,
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'tn-collapse-unity',
        'Tư liệu mở rộng: Chia cắt về chính trị nhưng thống nhất về văn hóa dân tộc',
        '<p>Điều kỳ diệu xuyên suốt hơn 150 năm tồn tại ranh giới sông Gianh là <strong>ý thức dân tộc thống nhất không bao giờ mất đi</strong>. Người dân Đàng Ngoài và Đàng Trong vẫn nói chung một thứ tiếng Việt, đọc chung chữ Hán – chữ Nôm, cùng thờ cúng tổ tiên và cùng chung nguồn gốc Lạc Hồng. Vì thế, khi phong trào Tây Sơn vươn lên lật đổ cả hai chính quyền Nguyễn – Trịnh cuối thế kỷ XVIII, nhân dân cả nước đều đón nhận ý chí thống nhất sơn hà như một điều tất yếu tự nhiên.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('tn-faq', 'Câu hỏi thường gặp về Trịnh – Nguyễn phân tranh (1627 – 1672)', [
        {
          id: 'tn-faq-1',
          question: 'Con sông nào làm ranh giới chia cắt Đàng Ngoài và Đàng Trong?',
          answer:
            '<p>Đó là <strong>sông Gianh</strong> (Linh Giang), chảy qua địa phận tỉnh <strong>Quảng Bình</strong>. Phía Bắc sông Gianh là Đàng Ngoài do Vua Lê – Chúa Trịnh kiểm soát; phía Nam sông Gianh là Đàng Trong do Chúa Nguyễn cai quản.</p>',
        },
        {
          id: 'tn-faq-2',
          question: 'Vì sao quân Trịnh đông hơn nhưng suốt 7 lần đánh vẫn không hạ được lũy Thầy?',
          answer:
            '<p>Lũy Thầy do Đào Duy Từ thiết kế tận dụng khéo léo dải đất hẹp giữa núi Trường Sơn và biển Đông, lại được trang bị hỏa pháo tốt mua từ Bồ Đào Nha. Đồng thời, Chúa Nguyễn áp dụng chiến thuật phòng ngự chiều sâu linh hoạt, khiến quân Trịnh mỗi khi hành quân xa đều gặp khó về hậu cần và địa hình.</p>',
        },
        {
          id: 'tn-faq-3',
          question: 'Cuộc phân tranh Trịnh – Nguyễn kết thúc hoàn toàn vào năm nào?',
          answer:
            '<p>Tiếng súng giữa hai họ tạm dừng năm <strong>1672</strong> (lập thế đình chiến). Tuy nhiên, phải đến năm <strong>1777</strong> (Tây Sơn lật đổ chính quyền Chúa Nguyễn) và năm <strong>1786</strong> (Nguyễn Huệ lật đổ Chúa Trịnh), cục diện chia cắt Đàng Trong – Đàng Ngoài mới thực sự bị xóa bỏ hoàn toàn.</p>',
        },
      ]),

      quizBlock(
        'tn-quiz',
        'Trong cuộc phân tranh Trịnh – Nguyễn (1627 – 1672), hệ thống phòng thủ nào đã giúp Chúa Nguyễn chặn đứng cả bảy đợt tấn công lớn của quân Trịnh?',
        [
          {
            id: 'tn-o1',
            text: 'Hệ thống lũy Thầy (lũy Trường Dục, lũy Nhật Lệ) do Đào Duy Từ thiết kế tại Quảng Bình',
            isCorrect: true,
          },
          {
            id: 'tn-o2',
            text: 'Phòng tuyến sông Như Nguyệt do Lý Thường Kiệt xây dựng',
            isCorrect: false,
          },
          {
            id: 'tn-o3',
            text: 'Thành đá Tây Đô tại Vĩnh Lộc (Thanh Hóa)',
            isCorrect: false,
          },
          {
            id: 'tn-o4',
            text: 'Hệ thống đê quai vạc dọc sông Hồng thời Trần',
            isCorrect: false,
          },
        ],
        'Lũy Thầy (bao gồm lũy Trường Dục và lũy Nhật Lệ do quân sư Đào Duy Từ thiết kế ở vùng hẹp Quảng Bình) là lá chắn chiến lược giúp Đàng Trong trụ vững suốt 45 năm giao tranh với Đàng Ngoài.',
      ),
    ],
  };
}

/**
 * Bài 8: Khởi nghĩa Tây Sơn và Nguyễn Huệ – Quang Trung (1771 – 1788)
 * Bố cục: MEDIA_LEAD_7_5 + WRAP_RIGHT (CAROUSEL/MUSEUM) + THREE_COLUMNS + GRID/MUSEUM + TIMELINE CINEMATIC_BACKDROP (HORIZONTAL) + COMPARISON_TABLE + SYMMETRIC_6_6 (CHARACTER + QUOTE) + CALLOUT media LEFT + CALLOUT collapsible + FAQ + QUIZ
 */
function buildTaySonArticle(): FlagshipArticleInput {
  const slug = 'khoi-nghia-tay-son-va-quang-trung-1771-1788';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const cover = safeImg(imgs, 0);
  const img1 = safeImg(imgs, 1);
  const img2 = safeImg(imgs, 2);
  const img3 = safeImg(imgs, 3);

  return {
    slug,
    title: 'Khởi nghĩa Tây Sơn và Nguyễn Huệ – Quang Trung (1771 – 1788): Xóa bỏ chia cắt và chuẩn bị đại phá quân Thanh',
    summary:
      'Khởi phát năm 1771 tại vùng rừng núi Tây Sơn (Gia Lai – Bình Định) dưới sự lãnh đạo của ba anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ, phong trào nông dân Tây Sơn đã nhanh chóng lật đổ chính quyền Chúa Nguyễn ở Đàng Trong (1777), đánh tan 5 vạn quân Xiêm tại Rạch Gầm – Xoài Mút (1785), vượt sông Gianh lật đổ Chúa Trịnh ở Đàng Ngoài (1786) và xóa bỏ cục diện chia cắt hơn 200 năm. Cuối năm 1788, trước cuộc xâm lược của nhà Thanh, Nguyễn Huệ lên ngôi Hoàng đế Quang Trung tại núi Bân, xuất quân thần tốc ra Bắc.',
    categorySlug: 'khoi-nghia-cach-mang',
    topicSlug: 'nha-tay-son',
    dateText: '1771 – 1788',
    startYear: 1771,
    endYear: 1788,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Khởi nghĩa Tây Sơn',
        'Rạch Gầm – Xoài Mút',
        'Quang Trung lên ngôi 1788',
        'Nguyễn Huệ',
      ],
      sources: [
        'Ngô gia văn phái, Hoàng Lê nhất thống chí, NXB Văn học.',
        'Viện Sử học, Lịch sử Việt Nam – Tập 4: Từ thế kỷ XVII đến thế kỷ XVIII, NXB Khoa học Xã hội.',
        'Phan Huy Lê, Phong trào nông dân Tây Sơn và sự nghiệp thống nhất đất nước, NXB Giáo dục.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 11 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'tayson-row-intro',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          textBlock(
            'tayson-lead',
            '<p>Giữa thế kỷ XVIII, cả hai chính quyền phong kiến <strong>Đàng Trong (Chúa Nguyễn)</strong> và <strong>Đàng Ngoài (Vua Lê – Chúa Trịnh)</strong> đều lâm vào cơn khủng hoảng suy đồi toàn diện. Ruộng đất bị cường hào chiếm đoạt, quan lại tham nhũng bán quan bán tước, thuế khóa nặng nề khiến đời sống nông dân và đồng bào dân tộc thiểu số rơi vào cảnh cùng quẫn. Năm <strong>1771</strong>, từ vùng cao nguyên <strong>Tây Sơn thượng đạo</strong> (An Khê, Gia Lai ngày nay), ba anh em <strong>Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ</strong> dựng cờ khởi nghĩa, mở ra cơn bão cách mạng làm rung chuyển toàn bộ trật tự phong kiến Đại Việt.</p><p>Chỉ trong vòng mười bảy năm (1771 – 1788), phong trào Tây Sơn đã hoàn thành những sứ mệnh lịch sử phi thường: lật đổ cả hai tập đoàn phong kiến Nguyễn – Trịnh, đánh tan quân Xiêm xâm lược tại Rạch Gầm – Xoài Mút (1785), bước đầu thống nhất đất nước và đưa người anh hùng áo vải <strong>Nguyễn Huệ</strong> lên ngôi Hoàng đế <strong>Quang Trung</strong> (22/12/1788) sẵn sàng đối đầu đạo quân xâm lược nhà Thanh.</p>',
          ),
        ],
        [
          calloutBlock(
            'tayson-profile',
            'Hồ sơ giai đoạn 1771 – 1788',
            '<ul><li><strong>Năm bùng nổ:</strong> Mùa xuân 1771 (Tây Sơn thượng đạo)</li><li><strong>Lãnh tụ tiêu biểu:</strong> Nguyễn Nhạc, Nguyễn Huệ (Quang Trung), Nguyễn Lữ</li><li><strong>Chiến công nổi bật:</strong> Lật đổ Nguyễn (1777), Rạch Gầm – Xoài Mút (1785), lật đổ Trịnh (1786)</li><li><strong>Bước ngoặt 1788:</strong> Nguyễn Huệ lên ngôi Hoàng đế Quang Trung tại núi Bân (22/12/1788)</li><li><strong>Khẩu hiệu khởi nghĩa:</strong> “Lấy của người giàu chia cho người nghèo”</li><li><strong>Sứ mệnh lịch sử:</strong> Xóa bỏ ranh giới sông Gianh chia cắt hơn 200 năm</li></ul>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('tayson-h-crisis', 2, '1. Khủng hoảng hai miền và ngọn lửa Tây Sơn thượng đạo (1771)'),
      sectionRowWrap(
        'tayson-wrap-right-crisis',
        RowLayoutMode.WRAP_RIGHT,
        [
          galleryBlock('tayson-carousel-mini', {
            title: 'Di tích phong trào Tây Sơn và Hoàng đế Quang Trung',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hình ảnh tư liệu đã kiểm chứng gắn liền với cuộc khởi nghĩa Tây Sơn và sự kiện Quang Trung lên ngôi cuối năm 1788.',
            items: toGalleryItems('tayson-mini', imgs),
          }),
        ],
        [
          textBlock(
            'tayson-crisis-text',
            '<p>Từ thập niên 1760, ở Đàng Trong, quyền thần <strong>Trương Phúc Loan</strong> chuyên quyền lũng đoạn triều chính, tự xưng Quốc phó, công khai bán quan bán tước và vơ vét thuế sản vật đến tận đồng bào miền núi. Tiền tệ mất giá, vật giá leo thang, nạn đói lan tràn. Ở Đàng Ngoài, tuy các cuộc khởi nghĩa nông dân lớn giữa thế kỷ XVIII (Nguyễn Hữu Cầu, Nguyễn Danh Phương, Hoàng Công Chất) đã bị triều Trịnh đàn áp, song nền kinh tế nông nghiệp vẫn suy kiệt nghiêm trọng và lòng dân ngày càng chán ghét chế độ Vua Lê – Chúa Trịnh mục nát.</p><p>Mùa xuân năm <strong>1771</strong>, ba anh em nhà Tây Sơn — <strong>Nguyễn Nhạc</strong> (cựu biện lại thu thuế, có tài tổ chức và liên minh), <strong>Nguyễn Huệ</strong> (thiên tài quân sự kiệt xuất) và <strong>Nguyễn Lữ</strong> (tinh thông nội bộ, linh hoạt) — đã chọn vùng đất hiểm yếu <strong>Tây Sơn thượng đạo</strong> (vùng An Khê, Gia Lai ngày nay) để xây dựng căn cứ. Điểm độc đáo làm nên sức mạnh ban đầu của phong trào Tây Sơn là sự liên minh rộng rãi giữa người Kinh với đồng bào các dân tộc thiểu số địa phương (Ba Na, Gia Rai, Chăm), cùng khẩu hiệu nhân dân sắc bén: <em>“Lấy của người giàu chia cho người nghèo”</em>, xóa nợ cho dân, bãi bỏ thứ thuế hà khắc của họ Trương.</p><p>Nhờ được đông đảo dân chúng, thương nhân và hào kiệt nhiệt liệt hưởng ứng (tiêu biểu là Bùi Thị Xuân, Trần Quang Diệu, Võ Văn Dũng, Nguyễn Văn Tuyết), năm <strong>1773</strong> nghĩa quân chiếm gọn phủ thành Quy Nhơn rồi mở rộng xuống Tây Sơn hạ đạo (Bình Định ngày nay), nhanh chóng làm chủ dải đất giàu tiềm lực từ Quảng Ngãi tới Bình Thuận.</p>',
          ),
        ],
        40,
      ),

      headingBlock('tayson-h-victories', 2, '2. Ba chiến công quyết định mở đường thống nhất non sông (1777 – 1786)'),
      sectionRow3Col(
        'tayson-3col-victories',
        [
          calloutBlock(
            'tayson-vic-1',
            'Lật đổ Chúa Nguyễn (1777)',
            '<p>Sau khi khôn khéo tạm hòa với quân Trịnh ở phía Bắc (1774 – 1775) để tránh đánh hai mặt trận, quân Tây Sơn bốn lần tiến đánh Gia Định. Năm <strong>1777</strong>, chính quyền Chúa Nguyễn bị lật đổ (chỉ còn Nguyễn Ánh thoát thân tìm đường cầu viện bên ngoài).</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'tayson-vic-2',
            'Rạch Gầm – Xoài Mút (1785)',
            '<p>Khi Nguyễn Ánh dẫn <strong>5 vạn quân Xiêm</strong> vào miền Tây, đêm 19 rạng 20/1/1785, Nguyễn Huệ bố trí trận địa phục kích thủy – bộ liên hoàn trên khúc sông Tiền (Tiền Giang), đánh tan tác liên quân Xiêm – Nguyễn chỉ trong chưa đầy một ngày — trận thủy chiến kinh điển bậc nhất lịch sử.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'tayson-vic-3',
            'Lật đổ Chúa Trịnh (1786)',
            '<p>Với khẩu hiệu khôn ngoan <strong>“Phù Lê diệt Trịnh”</strong>, mùa hè năm 1786 Nguyễn Huệ giải phóng Phú Xuân rồi thần tốc vượt sông Gianh đánh thẳng vào Thăng Long, chấm dứt hơn 200 năm quyền bính của họ Trịnh và xóa bỏ vĩnh viễn ranh giới chia cắt đất nước.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('tayson-h-timeline', 2, '3. Chặng đường hào hùng từ Tây Sơn 1771 đến núi Bân 1788'),
      timelineBlock(
        'tayson-timeline',
        'Từ khởi nghĩa nông dân đến Hoàng đế Quang Trung xuất quân ra Bắc',
        'Băng chuyền ngang (CINEMATIC_BACKDROP) tái hiện nhịp tiến công thần tốc của phong trào Tây Sơn.',
        [
          {
            id: 'tayson-n1',
            year: '1771 – 1773',
            dateLabel: '1771 – 1773',
            title: 'Dựng cờ tại Tây Sơn, hạ thành Quy Nhơn',
            description:
              'Ba anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ khởi nghĩa ở An Khê (Gia Lai), tập hợp cả người Kinh và dân tộc thiểu số, nhanh chóng chiếm Quy Nhơn (1773).',
            locationName: 'Tây Sơn (Gia Lai – Bình Định)',
            role: 'Khởi phát phong trào',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
          },
          {
            id: 'tayson-n2',
            year: '1777',
            dateLabel: '1777',
            title: 'Lật đổ chính quyền Chúa Nguyễn ở Đàng Trong',
            description:
              'Sau bước đi ngoại giao tạm hòa với quân Trịnh ở Phú Xuân, quân Tây Sơn tiến đánh Gia Định và kết thúc sự thống trị của họ Nguyễn tại Đàng Trong.',
            locationName: 'Gia Định',
            role: 'Thắng lợi miền Nam',
            thumbnailUrl: img1.url,
            mediaCaption: img1.caption,
          },
          {
            id: 'tayson-n3',
            year: '1785',
            dateLabel: 'Đêm 19 rạng 20/1/1785',
            title: 'Đại thắng thủy chiến Rạch Gầm – Xoài Mút',
            description:
              'Nguyễn Huệ dùng kế nhử địch vào trận địa phục kích trên sông Tiền (Tiền Giang), tiêu diệt gần trọn 5 vạn quân Xiêm do Nguyễn Ánh dẫn về.',
            locationName: 'Rạch Gầm – Xoài Mút (Tiền Giang)',
            role: 'Đánh tan ngoại xâm',
            thumbnailUrl: img2.url,
            mediaCaption: img2.caption,
          },
          {
            id: 'tayson-n4',
            year: '1786',
            dateLabel: 'Tháng 6 – 7/1786',
            title: 'Bắc tiến xóa bỏ họ Trịnh và ranh giới sông Gianh',
            description:
              'Nguyễn Huệ hạ Phú Xuân, tiến thẳng ra Thăng Long theo ngọn cờ “Phù Lê diệt Trịnh”, lật đổ chúa Trịnh và kết duyên với công chúa Lê Ngọc Hân.',
            locationName: 'Phú Xuân – Sông Gianh – Thăng Long',
            role: 'Bước đầu thống nhất',
            thumbnailUrl: img3.url,
            mediaCaption: img3.caption,
          },
          {
            id: 'tayson-n5',
            year: '1788',
            dateLabel: '22/12/1788 (25/11 Mậu Thân)',
            title: 'Nguyễn Huệ lên ngôi Quang Trung tại núi Bân',
            description:
              'Khi vua Lê Chiêu Thống cầu viện 29 vạn quân Thanh tràn vào Thăng Long, Nguyễn Huệ lập đàn tế trời đất ở Phú Xuân, xưng Hoàng đế Quang Trung và xuất quân thần tốc ra Bắc.',
            locationName: 'Núi Bân – Phú Xuân (Huế)',
            role: 'Chuẩn bị kháng Thanh',
            thumbnailUrl: cover.url,
            mediaCaption: cover.caption,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
          showDetailButton: false,
        },
      ),

      galleryBlock('tayson-gallery-grid', {
        title: 'Bộ sưu tập bảo tàng: Khởi nghĩa Tây Sơn và hào khí Quang Trung',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Toàn bộ hình ảnh đã kiểm chứng gắn với giai đoạn 1771 – 1788 của phong trào Tây Sơn.',
        items: toGalleryItems('tayson-grid', imgs),
      }),

      headingBlock('tayson-h-compare', 2, '4. Chuyển biến lịch sử trước và sau khi Tây Sơn trỗi dậy'),
      comparisonTableBlock(
        'tayson-compare',
        'Đối chiếu cục diện Đại Việt trước năm 1771 và bước ngoặt đến cuối năm 1788',
        'Cục diện trước 1771 (Nguyễn – Trịnh)',
        'Phong trào Tây Sơn (1771 – 1788)',
        [
          {
            criteria: 'Tình trạng lãnh thổ quốc gia',
            colA: 'Chia cắt sâu sắc làm hai miền Đàng Ngoài – Đàng Trong suốt gần 200 năm qua sông Gianh',
            colB: 'Xóa bỏ hoàn toàn ranh giới sông Gianh (1786), đặt nền móng thống nhất non sông từ Bắc chí Nam',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Thành tựu thống nhất mang tính lịch sử hàng đầu của Tây Sơn.',
          },
          {
            criteria: 'Lực lượng xã hội nòng cốt',
            colA: 'Bộ máy quý tộc phong kiến khép kín, quan lại tham nhũng, thuế nặng bóp nghẹt nông dân',
            colB: 'Khối liên minh rộng lớn gồm nông dân, thợ thủ công, thương nhân và đồng bào dân tộc thiểu số',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Thái độ với ngoại xâm',
            colA: 'Bế tắc nội bộ, về cuối cả Nguyễn Ánh (Xiêm) và Lê Chiêu Thống (Thanh) đều cầu viện ngoại bang',
            colB: 'Kiên quyết đánh tan 5 vạn quân Xiêm (1785) và chủ động xuất quân chống 29 vạn quân Thanh (cuối 1788)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Khó khăn nội bộ chưa kịp giải quyết',
            colA: 'Khủng hoảng quyền lực kéo dài giữa cung đình và phe phái đại thần',
            colB: 'Bất hòa tạm thời giữa Nguyễn Nhạc – Nguyễn Huệ (1787) nhưng nhanh chóng giảng hòa trước họa ngoại xâm',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      headingBlock('tayson-h-leader', 2, '5. Thiên tài quân sự Nguyễn Huệ – Quang Trung và lễ đăng quang núi Bân (1788)'),
      sectionRow2Col(
        'tayson-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('tayson-char-qt', {
            name: 'Hoàng đế Quang Trung (Nguyễn Huệ)',
            years: '1753 – 1792 (lên ngôi cuối năm 1788)',
            role: 'Thiên tài quân sự bách chiến bách thắng, người anh hùng áo vải dân tộc',
            summary:
              'Người trực tiếp chỉ huy các chiến thắng lừng lẫy nhất của phong trào Tây Sơn: lật đổ Chúa Nguyễn, đại thắng Rạch Gầm – Xoài Mút (1785), xóa bỏ họ Trịnh (1786) và đăng quang ngày 22/12/1788 tại núi Bân để dẫn quân ra Bắc đánh đuổi giặc Thanh.',
            avatarUrl: cover.url,
            detailContent:
              '<p>Nghệ thuật quân sự của Nguyễn Huệ nổi bật ở tư duy tấn công táo bạo, khả năng tận dụng địa hình thủy – bộ linh hoạt, tốc độ hành quân thần tốc hiếm có trong lịch sử thế giới và bản lĩnh chính trị – ngoại giao mềm dẻo sau chiến tranh.</p>',
          }),
        ],
        [
          quoteBlock(
            'tayson-quote',
            'Đánh cho để dài tóc / Đánh cho để đen răng / Đánh cho nó chích luân bất phản / Đánh cho nó phiến giáp bất hoàn / Đánh cho sử tri Nam quốc anh hùng chi hữu chủ.',
            'Hoàng đế Quang Trung (Nguyễn Huệ)',
            'Lời dụ tướng sĩ nổi tiếng tại Nghệ An – Thanh Hóa cuối năm 1788 trên đường Bắc tiến chống quân Thanh',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'tayson-1788-callout',
        'Vì sao lễ lên ngôi ở núi Bân (22/12/1788) là quyết định chính trị cực kỳ sáng suốt?',
        '<p>Cuối năm 1788, vua Lê Chiêu Thống rước <strong>29 vạn quân Thanh</strong> (do Tổng đốc Lưỡng Quảng Tôn Sĩ Nghị chỉ huy) tràn sang chiếm giữ kinh thành Thăng Long. Trước thế giặc lớn mạnh và tình hình Bắc Hà hoang mang, quân Tây Sơn dưới sự chỉ huy của Ngô Văn Sở và Ngô Thì Nhậm đã chủ động rút về phòng tuyến <strong>Tam Điệp – Biện Sơn</strong> bảo toàn lực lượng và cấp báo về Phú Xuân. Ngay khi nhận tin, Nguyễn Huệ không lập tức lao ra Bắc với danh nghĩa một tướng lĩnh địa phương mà quyết định lập đàn tế trời đất trên <strong>núi Bân</strong> (Phú Xuân – Huế) ngày 25/11 năm Mậu Thân (tức <strong>22/12/1788</strong> dương lịch) để chính thức <strong>lên ngôi Hoàng đế, lấy niên hiệu Quang Trung</strong>. Bước đi này có ý nghĩa sống còn: thống nhất danh chính ngôn thuận quyền chỉ huy tối cao, chấm dứt ảo tưởng vào nhà Lê thối nát và khơi dậy mạnh mẽ tinh thần tự tôn dân tộc trước khi đọc hịch xuất quân ra Bắc làm nên đại thắng Tết Kỷ Dậu đầu năm 1789.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img3.url,
            caption: img3.caption,
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'tayson-collapse-next',
        'Tư liệu mở rộng: Từ Tam Điệp – Biện Sơn (cuối 1788) hướng tới đại thắng Kỷ Dậu (đầu 1789)',
        '<p>Ngay sau lễ đăng quang ở núi Bân, vua Quang Trung dẫn đại quân hành quân ngày đêm ra Nghệ An, Thanh Hóa tuyển thêm tân binh và tổ chức đại yến khao quân trước đêm giao thừa. Với lời hẹn lịch sử <em>“đến mồng 7 Tết sẽ vào ăn Tết ở Thăng Long”</em>, đầu năm <strong>1789 (Kỷ Dậu)</strong> quân Tây Sơn mở cuộc tổng tiến công chớp nhoáng qua các cứ điểm Hà Hồi, Ngọc Hồi và Đống Đa, đánh tan hoàn toàn đạo quân Thanh xâm lược chỉ trong <strong>5 ngày Tết</strong> — khép lại bản anh hùng ca chống ngoại xâm rực rỡ bậc nhất thế kỷ XVIII (nội dung chi tiết được trình bày ở chuyên đề Đại thắng Ngọc Hồi – Đống Đa 1789).</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('tayson-faq', 'Câu hỏi thường gặp về khởi nghĩa Tây Sơn và Quang Trung (1771 – 1788)', [
        {
          id: 'tayson-faq-1',
          question: 'Vì sao phong trào Tây Sơn được đánh giá cao về khả năng tập hợp lực lượng?',
          answer:
            '<p>Ngay từ khi khởi phát ở Tây Sơn thượng đạo năm 1771, ba anh em Nguyễn Nhạc – Nguyễn Huệ – Nguyễn Lữ đã liên minh chặt chẽ giữa nông dân người Kinh với các dân tộc thiểu số Tây Nguyên (Ba Na, Gia Rai, Chăm) và tầng lớp thương nhân, tạo nên sức mạnh toàn dân hiếm có.</p>',
        },
        {
          id: 'tayson-faq-2',
          question: 'Trận Rạch Gầm – Xoài Mút diễn ra vào năm nào và đánh bại quân nào?',
          answer:
            '<p>Trận thủy chiến Rạch Gầm – Xoài Mút diễn ra vào <strong>đêm 19 rạng sáng 20/1/1785</strong> trên sông Tiền (tỉnh Tiền Giang ngày nay), đánh tan gần <strong>5 vạn quân Xiêm</strong> xâm lược do Nguyễn Ánh cầu viện kéo vào miền Nam.</p>',
        },
        {
          id: 'tayson-faq-3',
          question: 'Nguyễn Huệ lấy niên hiệu Quang Trung ở đâu và khi nào?',
          answer:
            '<p>Nguyễn Huệ chính thức lên ngôi Hoàng đế, lấy niên hiệu <strong>Quang Trung</strong> vào ngày 25 tháng 11 năm Mậu Thân (tức <strong>22/12/1788</strong> dương lịch) tại <strong>núi Bân</strong>, kinh đô Phú Xuân (Huế ngày nay), ngay trước khi xuất quân ra Bắc đánh đuổi quân Thanh.</p>',
        },
      ]),

      quizBlock(
        'tayson-quiz',
        'Trong giai đoạn 1771 – 1788, sự kiện nào của phong trào Tây Sơn đã trực tiếp xóa bỏ ranh giới sông Gianh chia cắt Đàng Trong và Đàng Ngoài suốt hơn hai thế kỷ?',
        [
          {
            id: 'tayson-o1',
            text: 'Chiến dịch Bắc tiến năm 1786 của Nguyễn Huệ với khẩu hiệu “Phù Lê diệt Trịnh”',
            isCorrect: true,
          },
          {
            id: 'tayson-o2',
            text: 'Trận phục kích thủy chiến Rạch Gầm – Xoài Mút năm 1785',
            isCorrect: false,
          },
          {
            id: 'tayson-o3',
            text: 'Cuộc hạ thành Quy Nhơn lần đầu tiên năm 1773',
            isCorrect: false,
          },
          {
            id: 'tayson-o4',
            text: 'Hiệp ước đình chiến giữa họ Trịnh và họ Nguyễn năm 1672',
            isCorrect: false,
          },
        ],
        'Năm 1786, sau khi lật đổ họ Nguyễn ở phía Nam (1777) và đánh tan quân Xiêm (1785), Nguyễn Huệ tiến quân vượt sông Gianh đánh đổ Chúa Trịnh ở Thăng Long — xóa bỏ hoàn toàn ranh giới chia cắt hai miền kéo dài hơn 200 năm.',
      ),
    ],
  };
}

export function getPart2Articles(): FlagshipArticleInput[] {
  return [
    buildLyThanhTongArticle(),
    buildNhaTranArticle(),
    buildNhaHoArticle(),
    buildLamSonArticle(),
    buildLeChiVienArticle(),
    buildNhaMacArticle(),
    buildTrinhNguyenArticle(),
    buildTaySonArticle(),
  ];
}
