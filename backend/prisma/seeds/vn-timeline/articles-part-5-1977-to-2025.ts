/**
 * Gói 5 (6 bài flagship hiện đại 1977 – 2025):
 * 1. viet-nam-gia-nhap-lien-hop-quoc-20-9-1977
 * 2. cong-cuoc-doi-moi-dai-hoi-vi-1986
 * 3. binh-thuong-hoa-quan-he-viet-trung-1991
 * 4. viet-nam-gia-nhap-apec-1998-va-wto-2007
 * 5. hien-phap-2013-va-su-kien-hai-duong-981-2014
 * 6. viet-nam-vuot-qua-covid-19-va-cai-cach-hanh-chinh-2025
 *
 * Nguyên tắc:
 * - Không dùng Vertex AI hay API AI bên ngoài.
 * - Toàn bộ ảnh nạp từ `verified-images.json` qua `loadVerifiedImagesMap` và `pickArticleImages`.
 * - Văn phong học thuật, khách quan, chuẩn mực sách giáo khoa Lịch sử Việt Nam.
 * - Tuyệt đối không dùng cú pháp Markdown trong nội dung; mọi đoạn văn và danh sách đều dùng HTML sạch.
 * - ID của mọi block, cột, node timeline, mục FAQ, phương án Quiz đều duy nhất theo tiền tố từng bài.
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
  RowVerticalAlign,
  TimelineOrientation,
  TimelineSceneStyle,
  VerifiedImageEntry,
  calloutBlock,
  characterBlock,
  comparisonTableBlock,
  dividerBlock,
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

function safeImg(imgs: VerifiedImageEntry[], idx: number): VerifiedImageEntry {
  return imgs[Math.min(idx, imgs.length - 1)];
}

/**
 * BÀI 1: Việt Nam gia nhập Liên hợp quốc (20/9/1977)
 * Bố cục: MAGAZINE_4_8 + WRAP_LEFT (CAROUSEL/MUSEUM) + THREE_COLUMNS
 *       + TIMELINE (HORIZONTAL / CINEMATIC_BACKDROP) + GALLERY (STRIP/ARCHIVE)
 *       + COMPARISON_TABLE + SYMMETRIC_6_6 (CHARACTER + QUOTE)
 *       + CALLOUT collapsible + CALLOUT media RIGHT + FAQ + QUIZ
 */
function buildUn1977Article(
  verifiedImages: Record<string, VerifiedImageEntry[]>,
): FlagshipArticleInput {
  const slug = 'viet-nam-gia-nhap-lien-hop-quoc-20-9-1977';
  const imgs = pickArticleImages(verifiedImages, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Việt Nam chính thức gia nhập Liên hợp quốc (20/9/1977)',
    summary:
      'Ngày 20/9/1977, tại Khóa họp thứ 32 Đại hội đồng Liên hợp quốc ở New York, Việt Nam chính thức được kết nạp làm thành viên thứ 149 của tổ chức đa phương lớn nhất hành tinh. Sự kiện mở ra chương mới cho ngoại giao đa phương, phá vỡ thế cô lập sau chiến tranh và huy động nguồn lực quốc tế phục vụ tái thiết đất nước.',
    categorySlug: 'quan-he-doi-ngoai',
    topicSlug: 'thong-nhat-bao-ve-to-quoc-1975-1986',
    dateText: '20/9/1977',
    startYear: 1977,
    endYear: 1977,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Thành viên thứ 149 của LHQ',
        'Nghị quyết 32/2 Đại hội đồng LHQ',
        'Việt Nam và Liên hợp quốc 1977',
        'Lễ kéo cờ tại New York 21/9/1977',
      ],
      sources: [
        'Bộ Ngoại giao Việt Nam (2015), Ngoại giao Việt Nam hiện đại (1945 – 2015), NXB Chính trị Quốc gia Sự thật.',
        'Liên hợp quốc, Nghị quyết 413 (1977) của Hội đồng Bảo an và Nghị quyết 32/2 (1977) của Đại hội đồng LHQ về việc kết nạp nước CHXHCN Việt Nam.',
        'Viện Sử học, Lịch sử Việt Nam – Tập 14: Từ năm 1975 đến năm 1986, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'un77-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'un77-profile',
            'Hồ sơ nhanh',
            '<ul><li><strong>Ngày kết nạp:</strong> 20/9/1977</li><li><strong>Địa điểm:</strong> Trụ sở Liên hợp quốc, New York (Hoa Kỳ)</li><li><strong>Vị trí:</strong> Thành viên thứ 149 của LHQ</li><li><strong>Văn kiện pháp lý:</strong> Nghị quyết 32/2 (Khóa họp 32 Đại hội đồng)</li><li><strong>Trưởng đoàn Việt Nam:</strong> Phó Thủ tướng, Bộ trưởng Ngoại giao Nguyễn Duy Trinh</li><li><strong>Lễ thượng cờ:</strong> 21/9/1977</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'un77-lead',
            '<p>Hơn ba mươi năm kể từ khi Chủ tịch Hồ Chí Minh gửi thư đề nghị kết nạp Việt Nam vào Liên hợp quốc đầu năm 1946, khát vọng hiện diện chính thức và bình đẳng trên diễn đàn quốc tế lớn nhất hành tinh đã trở thành hiện thực vào ngày <strong>20/9/1977</strong>. Tại phiên khai mạc Khóa họp thứ 32 Đại hội đồng Liên hợp quốc, nước Cộng hòa Xã hội Chủ nghĩa Việt Nam được kết nạp bằng sự đồng thuận rộng rãi, chính thức trở thành <strong>thành viên thứ 149</strong>.</p><p>Trong bối cảnh đất nước vừa trải qua ba thập kỷ chiến tranh tàn phá nặng nề, cơ sở hạ tầng kiệt quệ và vẫn đối mặt với sức ép bao vây, cấm vận từ bên ngoài, tấm ghế tại Liên hợp quốc không chỉ là sự ghi nhận pháp lý quốc tế trọn vẹn đối với một nước Việt Nam thống nhất, độc lập mà còn mở ra kênh hợp tác đa phương quý giá cho công cuộc hàn gắn vết thương chiến tranh và tái thiết kinh tế – xã hội.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('un77-h-bg', 2, '1. Hành trình 31 năm bền bỉ hướng tới ghế thành viên Liên hợp quốc'),
      sectionRowWrap(
        'un77-wrap-left',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('un77-carousel-mini', {
            title: 'Dấu ấn Việt Nam tại Liên hợp quốc',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Tư liệu về trụ sở Liên hợp quốc và các hoạt động đối ngoại đa phương của Việt Nam.',
            items: toGalleryItems('un77-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'un77-bg-prose',
            '<p>Ngay sau Cách mạng tháng Tám năm 1945 và bản Tuyên ngôn Độc lập ngày 2/9/1945, Chính phủ lâm thời Việt Nam Dân chủ Cộng hòa đã nhận thức sâu sắc tầm quan trọng của hệ thống pháp lý quốc tế mới hình thành sau Chiến tranh thế giới thứ hai. Trong bức thư ngày <strong>14/1/1946</strong> gửi Chủ tịch Đại hội đồng Liên hợp quốc khóa đầu tiên, Chủ tịch Hồ Chí Minh khẳng định nguyện vọng của nhân dân Việt Nam được gia nhập tổ chức quốc tế này để đóng góp vào hòa bình chung và bảo vệ các nguyên tắc của Hiến chương Liên hợp quốc. Suốt hai cuộc kháng chiến kéo dài, dù chưa thể trở thành thành viên do những rào cản địa chính trị của Chiến tranh Lạnh, ngoại giao Việt Nam vẫn kiên trì tranh thủ sự ủng hộ của dư luận thế giới, phong trào Không liên kết và các tổ chức tiến bộ.</p><p>Bước ngoặt căn bản diễn ra sau đại thắng mùa Xuân năm <strong>1975</strong>. Khi chiến tranh chấm dứt, hai miền cùng nộp đơn xin gia nhập Liên hợp quốc (Chính phủ Cách mạng lâm thời Cộng hòa miền Nam Việt Nam nộp đơn ngày 15/7/1975; Việt Nam Dân chủ Cộng hòa nộp đơn ngày 16/7/1975). Tuy nhiên, tại Hội đồng Bảo an ngày 11/8/1975 và lần biểu quyết lại sau đó, Hoa Kỳ đã sử dụng quyền phủ quyết để ngăn chặn, viện dẫn lý do gắn vấn đề kết nạp với việc giải quyết một số câu hỏi song phương sau chiến tranh, bất chấp sự ủng hộ áp đảo từ Đại hội đồng Liên hợp quốc.</p><p>Đến ngày <strong>2/7/1976</strong>, Quốc hội khóa VI thông qua nghị quyết thống nhất hai miền về mặt nhà nước, đổi tên nước thành <strong>Cộng hòa Xã hội Chủ nghĩa Việt Nam</strong>. Tháng 8/1976, Chính phủ nước Việt Nam thống nhất nộp đơn xin gia nhập Liên hợp quốc với tư cách một chủ thể duy nhất. Dù tiếp tục bị Hoa Kỳ phủ quyết vào ngày 15/11/1976 tại Hội đồng Bảo an, cục diện ngoại giao đã dần chuyển dịch thuận lợi khi hơn 120 quốc gia đồng bảo trợ nghị quyết ủng hộ Việt Nam. Sau khi chính quyền Tổng thống Jimmy Carter nhậm chức tại Washington đầu năm 1977 và mở các cuộc tiếp xúc đàm phán trực tiếp tại Paris (tháng 5 – 6/1977), phía Hoa Kỳ quyết định không dùng quyền phủ quyết nữa.</p><p>Ngày <strong>20/7/1977</strong>, Hội đồng Bảo an Liên hợp quốc thông qua <strong>Nghị quyết 413</strong> khuyến nghị Đại hội đồng kết nạp Việt Nam. Đúng hai tháng sau, vào ngày <strong>20/9/1977</strong>, tại phiên khai mạc Khóa họp thứ 32, Đại hội đồng Liên hợp quốc do ông Lazar Mojsov (Nam Tư) chủ trì đã thông qua <strong>Nghị quyết 32/2</strong> bằng sự đồng thuận mà không cần tiến hành bỏ phiếu — một hình thức ghi nhận trang trọng hiếm có. Ngày <strong>21/9/1977</strong>, lá cờ đỏ sao vàng chính thức được kéo lên trước trụ sở Liên hợp quốc tại New York, khẳng định vị thế bình đẳng của một quốc gia độc lập, có chủ quyền giữa cộng đồng quốc tế.</p>',
          ),
        ],
        40,
      ),

      headingBlock('un77-h-pillars', 2, '2. Ba trụ cột ý nghĩa của sự kiện ngày 20/9/1977'),
      sectionRow3Col(
        'un77-3col-pillars',
        [
          calloutBlock(
            'un77-pillar-1',
            'Khẳng định chủ quyền pháp lý',
            '<p>Việc gia nhập Liên hợp quốc hoàn tất sự công nhận quốc tế rộng rãi nhất đối với nước CHXHCN Việt Nam thống nhất, bảo vệ độc lập, chủ quyền và toàn vẹn lãnh thổ trên nền tảng <strong>Hiến chương Liên hợp quốc</strong>.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'un77-pillar-2',
            'Phá vỡ cô lập, mở rộng quan hệ',
            '<p>Việt Nam có diễn đàn chính thức để thiết lập, mở rộng quan hệ ngoại giao với hàng chục quốc gia trên năm châu, đồng thời đối thoại trực tiếp với các nước phương Tây trong giai đoạn chịu bao vây, cấm vận.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'un77-pillar-3',
            'Huy động viện trợ tái thiết',
            '<p>Thông qua các tổ chức chuyên môn như <strong>UNDP, UNICEF, WHO, WFP, FAO và UNESCO</strong>, Việt Nam tiếp nhận hàng trăm triệu USD viện trợ nhân đạo, lương thực, y tế, giáo dục và kỹ thuật trong những năm khó khăn nhất sau chiến tranh.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('un77-h-timeline', 2, '3. Tiến trình lịch sử Việt Nam đồng hành cùng Liên hợp quốc'),
      timelineBlock(
        'un77-timeline',
        'Từ lá thư năm 1946 đến vai trò thành viên trách nhiệm của LHQ',
        'Những cột mốc xác lập vị thế và đóng góp của Việt Nam trong tổ chức đa phương lớn nhất toàn cầu.',
        [
          {
            id: 'un77-n1',
            year: '1946',
            dateLabel: '14/1/1946',
            title: 'Bức thư đầu tiên của Chủ tịch Hồ Chí Minh',
            description:
              'Chính phủ Việt Nam Dân chủ Cộng hòa gửi thư tới Chủ tịch Đại hội đồng LHQ bày tỏ nguyện vọng gia nhập và ủng hộ Hiến chương LHQ.',
            locationName: 'Hà Nội',
            thumbnailUrl: safeImg(imgs, 0).url,
          },
          {
            id: 'un77-n2',
            year: '1975',
            dateLabel: '7/1975',
            title: 'Hai miền nộp đơn xin gia nhập',
            description:
              'Sau ngày đất nước thống nhất về lãnh thổ, hai chính phủ tại hai miền nộp đơn gia nhập nhưng gặp quyền phủ quyết tại Hội đồng Bảo an.',
            locationName: 'New York',
            thumbnailUrl: safeImg(imgs, 1).url,
          },
          {
            id: 'un77-n3',
            year: '1976',
            dateLabel: '8/1976',
            title: 'Nước CHXHCN Việt Nam nộp đơn thống nhất',
            description:
              'Quốc gia thống nhất nộp đơn với sự bảo trợ của hơn 120 nước; mở Phái đoàn Quan sát viên thường trực tại New York để vận động ngoại giao.',
            locationName: 'New York',
            thumbnailUrl: safeImg(imgs, 2).url,
          },
          {
            id: 'un77-n4',
            year: '1977',
            dateLabel: '20/9/1977',
            title: 'Chính thức là thành viên thứ 149',
            description:
              'Đại hội đồng LHQ thông qua Nghị quyết 32/2 bằng đồng thuận; ngày 21/9/1977 diễn ra lễ thượng cờ đỏ sao vàng trọng thể tại New York.',
            locationName: 'Trụ sở LHQ, New York',
            thumbnailUrl: safeImg(imgs, 3).url,
          },
          {
            id: 'un77-n5',
            year: '2008 – 2021',
            dateLabel: '2 nhiệm kỳ HĐBA',
            title: 'Ủy viên không thường trực Hội đồng Bảo an',
            description:
              'Việt Nam hai lần trúng cử với số phiếu rất cao (nhiệm kỳ 2008–2009 và 2020–2021), đồng thời cử lực lượng tham gia gìn giữ hòa bình LHQ từ năm 2014.',
            locationName: 'New York & Châu Phi',
            thumbnailUrl: safeImg(imgs, 0).url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      galleryBlock('un77-gallery', {
        title: 'Dải ảnh lưu trữ: Việt Nam tại diễn đàn Liên hợp quốc',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bấm vào từng ảnh để xem chi tiết chú thích và nguồn tư liệu đã kiểm chứng.',
        items: toGalleryItems('un77', imgs),
      }),

      headingBlock('un77-h-compare', 2, '4. Tác động thực tiễn và so sánh vị thế trước – sau năm 1977'),
      textBlock(
        'un77-impact-prose',
        '<p>Ngay sau khi trở thành thành viên chính thức, Việt Nam lập tức cử <strong>Phái đoàn Thường trực bên cạnh Liên hợp quốc</strong> tại New York do Đại sứ Hà Văn Lâu làm Trưởng phái đoàn (tiếp nối vai trò của Đại sứ Đinh Bá Thi thời kỳ quan sát viên). Một trong những kết quả thiết thực nhất của giai đoạn 1977 – 1986 là sự hiện diện trực tiếp của các cơ quan thuộc hệ thống Liên hợp quốc tại Hà Nội. Các chương trình của <em>Chương trình Phát triển Liên hợp quốc (UNDP)</em> đã tài trợ khảo sát tài nguyên, quy hoạch nông nghiệp, thủy lợi và đào tạo cán bộ quản lý; <em>UNICEF</em> và <em>WHO</em> triển khai chương trình tiêm chủng mở rộng, nước sạch nông thôn và phục hồi mạng lưới y tế cơ sở; trong khi <em>Chương trình Lương thực Thế giới (WFP)</em> kịp thời hỗ trợ lương thực cho những vùng bị thiên tai, bão lụt nặng nề.</p><p>Ở bình diện chính trị – an ninh, Liên hợp quốc trở thành nơi Việt Nam kiên định bảo vệ quan điểm về độc lập dân tộc, giải trừ quân bị và chống chủ nghĩa thực dân mới. Tuy nhiên, lịch sử giai đoạn cuối thập niên 1970 – thập niên 1980 cũng cho thấy những thách thức không nhỏ: khi xảy ra xung đột biên giới Tây Nam và vấn đề Campuchia, đa số trong Đại hội đồng LHQ từng bỏ phiếu thông qua các nghị quyết bất lợi cho Việt Nam. Chính quá trình cọ xát ngoại giao đa phương ấy đã rèn luyện đội ngũ cán bộ ngoại giao Việt Nam bản lĩnh, sắc bén hơn, đồng thời cung cấp bài học thực tiễn quan trọng cho quá trình đổi mới tư duy đối ngoại tại Đại hội VI năm 1986.</p><p>Nhìn trên chiều dài lịch sử từ 1977 đến hiện đại, tư cách thành viên Liên hợp quốc là bệ phóng để Việt Nam chuyển mình từ một quốc gia <em>tiếp nhận viện trợ</em> sang <em>đối tác đóng góp chủ động, có trách nhiệm</em>. Việt Nam đã hoàn thành sớm nhiều Mục tiêu Phát triển Thiên niên kỷ (MDGs), tích cực triển khai Chương trình Nghị sự 2030 vì Phát triển Bền vững (SDGs), cử hàng trăm lượt sĩ quan và bệnh viện dã chiến tham gia lực lượng gìn giữ hòa bình tại Nam Sudan và Cộng hòa Trung Phi, cũng như hai lần đảm nhiệm xuất sắc vai trò Ủy viên không thường trực Hội đồng Bảo an và thành viên Hội đồng Nhân quyền Liên hợp quốc.</p>',
      ),

      comparisonTableBlock(
        'un77-compare',
        'Vị thế ngoại giao đa phương của Việt Nam trước và sau ngày 20/9/1977',
        'Trước ngày 20/9/1977',
        'Từ ngày 20/9/1977 trở đi',
        [
          {
            criteria: 'Tư cách pháp lý tại LHQ',
            colA: 'Chưa là thành viên (từ 1975–1977 chỉ là Quan sát viên)',
            colB: 'Thành viên chính thức thứ 149, đầy đủ quyền bỏ phiếu và ứng cử',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cơ chế hợp tác phát triển',
            colA: 'Chủ yếu nhận viện trợ song phương trong khối XHCN',
            colB: 'Tiếp cận hệ thống viện trợ đa phương UNDP, WHO, UNICEF, FAO, WFP',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Không gian đối ngoại',
            colA: 'Bị hạn chế bởi cục diện Chiến tranh Lạnh và cấm vận',
            colB: 'Có diễn đàn chính thức tiếp xúc, đối thoại với gần 150 quốc gia',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mục tiêu xuyên suốt',
            colA: 'Bảo vệ độc lập, giành sự ủng hộ quốc tế cho thống nhất đất nước',
            colB: 'Bảo vệ hòa bình, phát triển đất nước dựa trên Hiến chương LHQ',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      sectionRow2Col(
        'un77-sym-char-quote',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('un77-char', {
            name: 'Nguyễn Duy Trinh',
            years: '1910 – 1985',
            role: 'Phó Thủ tướng kiêm Bộ trưởng Bộ Ngoại giao (1965 – 1980)',
            summary:
              'Nhà ngoại giao kỳ cựu trực tiếp dẫn đầu đoàn đại biểu Việt Nam dự lễ kết nạp tại Đại hội đồng Liên hợp quốc ngày 20/9/1977 và lễ thượng cờ ngày 21/9/1977 tại New York.',
            avatarUrl: safeImg(imgs, 1).url,
            detailContent:
              '<p>Trong sự nghiệp hơn bốn thập kỷ cống hiến, ông Nguyễn Duy Trinh từng ký Hiệp định Paris năm 1973 và chỉ đạo tiến trình vận động kết nạp Việt Nam vào Liên hợp quốc giai đoạn 1975–1977. Bài phát biểu ngày 20/9/1977 của ông trước Đại hội đồng đã nêu rõ đường lối hòa bình, hữu nghị, hợp tác bình đẳng và tôn trọng luật pháp quốc tế của nước Việt Nam thống nhất.</p>',
          }),
        ],
        [
          quoteBlock(
            'un77-quote',
            '“Nhân dân Việt Nam tha thiết mong muốn cùng các dân tộc trên thế giới đấu tranh vì hòa bình, độc lập dân tộc, dân chủ và tiến bộ xã hội, đóng góp tích cực vào sự nghiệp chung của Liên hợp quốc.”',
            'Nguyễn Duy Trinh',
            'Tinh thần phát biểu của Trưởng đoàn đại biểu Việt Nam tại Khóa họp thứ 32 Đại hội đồng Liên hợp quốc, ngày 20/9/1977.',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, verticalAlign: RowVerticalAlign.STRETCH },
      ),

      calloutBlock(
        'un77-collapsible',
        'Phân tích chuyên sâu: Cơ chế thông qua Nghị quyết 413 và 32/2',
        '<p>Theo Điều 4 của Hiến chương Liên hợp quốc, một quốc gia muốn gia nhập tổ chức phải vượt qua hai vòng phê chuẩn liên tiếp:</p><ul><li><strong>Vòng 1 – Hội đồng Bảo an (HĐBA):</strong> Phải đạt ít nhất 9/15 phiếu thuận và không bị bất kỳ ủy viên thường trực nào phủ quyết. Sau hai lần thất bại năm 1975 và 1976 do phiếu chống của Hoa Kỳ, ngày 20/7/1977 HĐBA đã thông qua <strong>Nghị quyết 413</strong> bằng đồng thuận.</li><li><strong>Vòng 2 – Đại hội đồng:</strong> Cần ít nhất 2/3 số thành viên có mặt bỏ phiếu tán thành. Với uy tín quốc tế lớn sau kháng chiến, <strong>Nghị quyết 32/2</strong> ngày 20/9/1977 được thông qua bằng hình thức <em>vỗ tay đồng thuận (by acclamation)</em> mà không cần bỏ phiếu.</li></ul><p>Sự kiện đồng thời ghi dấu việc Việt Nam trở thành nước đầu tiên trải qua chiến tranh giải phóng quy mô lớn được cộng đồng thế giới đón nhận trọng thể với tư cách thành viên thống nhất.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        { collapsible: true },
      ),

      calloutBlock(
        'un77-closing',
        'Bài học lịch sử về kết hợp sức mạnh dân tộc với sức mạnh thời đại',
        '<p>Cột mốc <strong>20/9/1977</strong> khẳng định một chân lý xuyên suốt của ngoại giao Việt Nam hiện đại: độc lập, tự chủ không bao giờ đồng nghĩa với khép kín. Chỉ khi chủ động tham gia và tôn trọng các thiết chế luật pháp quốc tế chung, quốc gia mới có thể bảo vệ bền vững lợi ích cốt lõi, đồng thời tranh thủ hiệu quả nguồn lực tri thức, vốn và công nghệ của thế giới cho mục tiêu phát triển.</p>',
        CalloutVariant.SUCCESS,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 2).url,
            caption: safeImg(imgs, 2).caption,
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      dividerBlock('un77-div'),

      faqBlock('un77-faq', 'Câu hỏi thường gặp về sự kiện Việt Nam gia nhập Liên hợp quốc (1977)', [
        {
          id: 'un77-faq-1',
          question: 'Việt Nam là thành viên thứ bao nhiêu của Liên hợp quốc?',
          answer:
            'Ngày 20/9/1977, Việt Nam chính thức được kết nạp làm thành viên thứ 149 của Liên hợp quốc (cùng ngày với Djibouti là thành viên thứ 148).',
        },
        {
          id: 'un77-faq-2',
          question: 'Vì sao đơn xin gia nhập của Việt Nam năm 1975 và 1976 chưa được thông qua?',
          answer:
            'Trong hai năm 1975 và 1976, dù đa số thành viên Đại hội đồng ủng hộ, đơn gia nhập của Việt Nam bị Hoa Kỳ sử dụng quyền phủ quyết tại Hội đồng Bảo an do những vướng mắc hậu chiến chưa được tháo gỡ.',
        },
        {
          id: 'un77-faq-3',
          question: 'Nghị quyết 32/2 có điểm gì đặc biệt về mặt thủ tục ngoại giao?',
          answer:
            'Nghị quyết 32/2 được Đại hội đồng thông qua bằng hình thức đồng thuận (không cần bỏ phiếu), thể hiện sự ủng hộ áp đảo của cộng đồng quốc tế đối với sự gia nhập của nước Việt Nam thống nhất.',
        },
        {
          id: 'un77-faq-4',
          question: 'Việt Nam đã đảm nhiệm những trọng trách nổi bật nào tại LHQ sau năm 1977?',
          answer:
            'Việt Nam đã hai lần trúng cử Ủy viên không thường trực Hội đồng Bảo an (2008–2009 và 2020–2021), tham gia Hội đồng Nhân quyền LHQ, Ủy ban Luật pháp Quốc tế và cử lực lượng tham gia gìn giữ hòa bình từ năm 2014.',
        },
      ]),

      quizBlock(
        'un77-quiz',
        'Tại Khóa họp thứ 32 Đại hội đồng Liên hợp quốc (ngày 20/9/1977), nước Cộng hòa Xã hội Chủ nghĩa Việt Nam được kết nạp làm thành viên thứ bao nhiêu?',
        [
          { id: 'un77-q1', text: 'Thành viên thứ 145', isCorrect: false },
          { id: 'un77-q2', text: 'Thành viên thứ 149', isCorrect: true },
          { id: 'un77-q3', text: 'Thành viên thứ 150', isCorrect: false },
          { id: 'un77-q4', text: 'Thành viên thứ 152', isCorrect: false },
        ],
        'Ngày 20/9/1977, Đại hội đồng Liên hợp quốc thông qua Nghị quyết 32/2 bằng đồng thuận, kết nạp Việt Nam trở thành thành viên thứ 149 của tổ chức này.',
      ),
    ],
  };
}

/**
 * BÀI 2: Công cuộc Đổi Mới – Đại hội VI (18/12/1986)
 * Bố cục: MEDIA_LEAD_7_5 + WRAP_RIGHT (SINGLE/ARCHIVE) + THREE_COLUMNS
 *       + TIMELINE (VERTICAL / MUSEUM_SPLIT) + GALLERY (GRID/MUSEUM)
 *       + COMPARISON_TABLE + SYMMETRIC_6_6 (CHARACTER + QUOTE)
 *       + CALLOUT collapsible + CALLOUT media LEFT + FAQ + QUIZ
 */
function buildDoiMoi1986Article(
  verifiedImages: Record<string, VerifiedImageEntry[]>,
): FlagshipArticleInput {
  const slug = 'cong-cuoc-doi-moi-dai-hoi-vi-1986';
  const imgs = pickArticleImages(verifiedImages, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Đại hội VI của Đảng (12/1986) và bước ngoặt lịch sử mở đầu công cuộc Đổi Mới',
    summary:
      'Họp từ ngày 15 đến 18/12/1986 tại Hà Nội, Đại hội đại biểu toàn quốc lần thứ VI của Đảng Cộng sản Việt Nam đã khởi xướng đường lối Đổi Mới toàn diện, xóa bỏ cơ chế tập trung quan liêu bao cấp, phát triển kinh tế hàng hóa nhiều thành phần và mở rộng quan hệ đối ngoại, đưa đất nước thoát khỏi khủng hoảng.',
    categorySlug: 'chinh-sach-cai-cach',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    dateText: '18/12/1986',
    startYear: 1986,
    endYear: 1986,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Đại hội VI (1986)',
        'Đường lối Đổi Mới 1986',
        'Ba chương trình kinh tế lớn',
        'Đổi Mới toàn diện đất nước',
      ],
      sources: [
        'Đảng Cộng sản Việt Nam, Văn kiện Đại hội đại biểu toàn quốc lần thứ VI, NXB Sự thật, Hà Nội (1987).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 15: Từ năm 1986 đến năm 2000, NXB Khoa học Xã hội.',
        'Đặng Phong (2009), Tư duy kinh tế Việt Nam 1975 – 1989, NXB Tri thức.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'dm86-row-intro',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          singleImageBlock('dm86-hero-img', {
            url: cover.url,
            title: cover.title,
            caption: cover.caption,
            credit: cover.credit,
            yearLabel: cover.yearLabel ?? '1986',
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'dm86-lead',
            '<p>Sau hơn mười năm thống nhất đất nước (1975 – 1986), Việt Nam đứng trước một cuộc khủng hoảng kinh tế – xã hội trầm trọng: sản xuất đình trệ, hàng tiêu dùng khan hiếm và lạm phát phi mã vượt mức 774% vào năm 1986. Trước yêu cầu sinh tồn của nền kinh tế và nguyện vọng bức thiết của nhân dân, <strong>Đại hội đại biểu toàn quốc lần thứ VI</strong> của Đảng Cộng sản Việt Nam (15 – 18/12/1986) đã dũng cảm nhìn thẳng vào sự thật, mở ra <strong>công cuộc Đổi Mới toàn diện</strong>.</p><p>Quyết sách ngày 18/12/1986 được xem là bước ngoặt mang tính sống còn của lịch sử Việt Nam hiện đại, đặt nền móng cho sự chuyển đổi sang kinh tế thị trường định hướng xã hội chủ nghĩa và tiến trình hội nhập quốc tế sâu rộng suốt bốn thập kỷ sau đó.</p>',
          ),
          calloutBlock(
            'dm86-quick',
            'Hồ sơ sự kiện',
            '<ul><li><strong>Thời gian:</strong> 15 – 18/12/1986 (Hà Nội)</li><li><strong>Quy mô:</strong> 1.129 đại biểu đại diện gần 1,9 triệu đảng viên</li><li><strong>Tổng Bí thư được bầu:</strong> Nguyễn Văn Linh</li><li><strong>Phương châm:</strong> “Nhìn thẳng vào sự thật, đánh giá đúng sự thật, nói rõ sự thật”</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, verticalAlign: RowVerticalAlign.CENTER },
      ),

      headingBlock('dm86-h-crisis', 2, '1. Khủng hoảng 1976 – 1986 và những bước tìm đường đổi mới cục bộ'),
      sectionRowWrap(
        'dm86-wrap-right',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('dm86-wrap-img', {
            url: safeImg(imgs, 1).url,
            title: safeImg(imgs, 1).title,
            caption: safeImg(imgs, 1).caption,
            credit: safeImg(imgs, 1).credit,
            yearLabel: safeImg(imgs, 1).yearLabel,
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'dm86-crisis-prose',
            '<p>Nguyên nhân sâu xa dẫn tới đòi hỏi Đổi Mới nằm ở sự không tương thích giữa mô hình <strong>kế hoạch hóa tập trung, quan liêu, bao cấp</strong> với thực tiễn nền kinh tế tiểu nông, phân tán của Việt Nam sau chiến tranh. Trong cơ chế cũ, Nhà nước định giá bằng mệnh lệnh hành chính, phân phối hàng hóa theo chế độ tem phiếu, bao cấp cả đầu vào lẫn đầu ra cho doanh nghiệp quốc doanh và ngăn cấm lưu thông tự do giữa các địa phương. Khi động lực lợi ích cá nhân và tập thể bị triệt tiêu, năng suất lao động sụt giảm nghiêm trọng, ngân sách nhà nước bội chi kéo dài.</p><p>Khó khăn nội tại càng bị nhân lên bởi các yếu tố khách quan khốc liệt: hậu quả tàn phá nặng nề của 30 năm chiến tranh, thiên tai liên tiếp, cuộc chiến đấu bảo vệ biên giới Tây Nam và biên giới phía Bắc cuối thập niên 1970, cùng lệnh bao vây cấm vận kinh tế kéo dài từ các nước phương Tây. Nguồn viện trợ quốc tế từ các nước xã hội chủ nghĩa cũng dần thu hẹp khi cả khối bước vào giai đoạn biến động.</p><p>Thực tiễn khó khăn đã buộc cơ sở và một số địa phương phải chủ động “xé rào” tìm lối thoát. Từ những thử nghiệm thành công ở cơ sở (như khoán chui tại Hải Phòng, Vĩnh Phú hay cơ chế thu mua theo giá thỏa thuận tại TP. Hồ Chí Minh), trung ương từng bước ban hành các chủ trương tháo gỡ cục bộ: <strong>Hội nghị Trung ương 6 khóa IV (8/1979)</strong> chủ trương cho sản xuất “bung ra”; <strong>Chỉ thị 100-CT/TW (1/1981)</strong> mở rộng khoán sản phẩm đến nhóm và người lao động trong hợp tác xã nông nghiệp; <strong>Quyết định 25-CP và 26-CP (1981)</strong> trao thêm quyền tự chủ kế hoạch và tài chính cho xí nghiệp quốc doanh.</p><p>Tuy nhiên, vì chưa chạm tới gốc rễ của cơ chế bao cấp, cuộc tổng điều chỉnh <strong>giá – lương – tiền (9/1985)</strong> do thiếu đồng bộ đã gây ra cơn sốc tiền tệ nghiêm trọng, đẩy giá cả leo thang chóng mặt và khiến tỷ lệ lạm phát năm 1986 lên tới <strong>774,7%</strong>. Đời sống cán bộ, công nhân viên và nhân dân rơi vào tình cảnh hết sức chật vật. Thực tiễn ấy chứng minh rằng những biện pháp chắp vá cục bộ không thể giải quyết triệt để khủng hoảng; đất nước buộc phải tiến hành một cuộc <em>đổi mới tư duy toàn diện và đồng bộ</em>, bắt đầu từ đổi mới tư duy kinh tế.</p>',
          ),
        ],
        38,
      ),

      headingBlock('dm86-h-pillars', 2, '2. Ba trụ cột đột phá tư duy của Đại hội VI'),
      sectionRow3Col(
        'dm86-3col-pillars',
        [
          calloutBlock(
            'dm86-pillar-1',
            'Kinh tế nhiều thành phần',
            '<p>Thừa nhận sự tồn tại khách quan của nền kinh tế hàng hóa nhiều thành phần (kinh tế nhà nước, tập thể, tư nhân, cá thể, tư bản nhà nước), khuyến khích giải phóng mọi năng lực sản xuất xã hội.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'dm86-pillar-2',
            'Xóa bỏ cơ chế bao cấp',
            '<p>Chuyển dứt khoát sang hạch toán kinh doanh xã hội chủ nghĩa, vận hành theo cơ chế thị trường có sự quản lý của Nhà nước, chấm dứt chế độ tem phiếu và bao cấp tràn lan qua giá cả.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'dm86-pillar-3',
            'Đổi mới đối ngoại & mở cửa',
            '<p>Mở rộng hợp tác kinh tế quốc tế, thu hút vốn đầu tư và kỹ thuật nước ngoài với tư duy <strong>“thêm bạn, bớt thù”</strong>, đặt nền móng cho chính sách đa phương hóa, đa dạng hóa quan hệ quốc tế.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('dm86-h-timeline', 2, '3. Chặng đường chuyển mình từ “bung ra” đến xuất khẩu gạo (1979 – 1989)'),
      timelineBlock(
        'dm86-timeline',
        'Lộ trình hình thành và hiện thực hóa đường lối Đổi Mới',
        'Bấm vào từng mốc để xem bối cảnh và tác động thực tiễn đối với đời sống kinh tế – xã hội.',
        [
          {
            id: 'dm86-n1',
            year: '1979',
            dateLabel: '8/1979',
            title: 'Hội nghị Trung ương 6 khóa IV',
            description: 'Lần đầu thừa nhận sự cần thiết phải tháo gỡ rào cản để sản xuất “bung ra”, khuyến khích lưu thông hàng hóa địa phương.',
            locationName: 'Hà Nội',
            thumbnailUrl: safeImg(imgs, 0).url,
            detailContent:
              '<p>Hội nghị Trung ương 6 khóa IV được coi là bước đột phá đầu tiên trong tư duy kinh tế, khi ghi nhận thực tế không thể gò ép toàn bộ sản xuất bằng mệnh lệnh hành chính trong điều kiện thiếu thốn nguyên liệu và lương thực.</p>',
          },
          {
            id: 'dm86-n2',
            year: '1981',
            dateLabel: '1/1981',
            title: 'Chỉ thị 100 và Quyết định 25-CP',
            description: 'Thí điểm và nhân rộng khoán sản phẩm trong nông nghiệp, tăng quyền chủ động ba kế hoạch cho xí nghiệp quốc doanh.',
            locationName: 'Toàn quốc',
            thumbnailUrl: safeImg(imgs, 1).url,
            detailContent:
              '<p>Chỉ thị 100-CT/TW giúp sản lượng lương thực tăng rõ rệt trong giai đoạn 1981–1985, dù phần lớn tư liệu sản xuất vẫn do hợp tác xã nắm giữ.</p>',
          },
          {
            id: 'dm86-n3',
            year: '1985',
            dateLabel: '9/1985',
            title: 'Biến động Giá – Lương – Tiền',
            description: 'Đợt tổng điều chỉnh thất bại do thiếu đồng bộ và lạm phát bùng phát mạnh, thúc đẩy nhận thức cấp bách phải đổi mới tận gốc.',
            locationName: 'Toàn quốc',
            thumbnailUrl: safeImg(imgs, 2).url,
            detailContent:
              '<p>Cuộc đổi tiền và điều chỉnh giá – lương năm 1985 để lại bài học đắt giá về quản trị kinh tế vĩ mô, buộc giới lãnh đạo phải đánh giá lại toàn bộ mô hình kế hoạch hóa cũ.</p>',
          },
          {
            id: 'dm86-n4',
            year: '1986',
            dateLabel: '15 – 18/12/1986',
            title: 'Đại hội VI phát động Đổi Mới',
            description: 'Chính thức đề ra đường lối Đổi Mới toàn diện, tập trung vào 3 chương trình kinh tế lớn và bầu Nguyễn Văn Linh làm Tổng Bí thư.',
            locationName: 'Hội trường Ba Đình, Hà Nội',
            thumbnailUrl: safeImg(imgs, 3).url,
            detailContent:
              '<p>Tại Đại hội VI, Báo cáo Chính trị do đồng chí Trường Chinh trình bày đã kiểm điểm thẳng thắn những sai lầm chủ quan duy ý chí, mở ra không gian cải cách kinh tế, hành chính và đối ngoại.</p>',
          },
          {
            id: 'dm86-n5',
            year: '1988 – 1989',
            dateLabel: '4/1988 – 1989',
            title: 'Khoán 10 và dấu mốc xuất khẩu gạo',
            description: 'Nghị quyết 10-NQ/TW giao ruộng đất ổn định lâu dài cho hộ nông dân; năm 1989 Việt Nam xuất khẩu hơn 1,4 triệu tấn gạo.',
            locationName: 'Đồng bằng sông Cửu Long & cả nước',
            thumbnailUrl: safeImg(imgs, 0).url,
            detailContent:
              '<p>Chỉ hơn một năm sau Khoán 10 (tháng 4/1988), cùng với việc bãi bỏ chế độ tem phiếu và cải cách giá cả năm 1989, Việt Nam từ một nước thường xuyên thiếu đói đã vươn lên trở thành một trong những quốc gia xuất khẩu gạo hàng đầu thế giới.</p>',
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

      galleryBlock('dm86-gallery', {
        title: 'Lưới tư liệu bảo tàng: Bối cảnh và thành tựu bước đầu công cuộc Đổi Mới',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bấm vào từng ảnh để xem chi tiết chú thích và nguồn tư liệu.',
        items: toGalleryItems('dm86', imgs),
      }),

      headingBlock('dm86-h-compare', 2, '4. Đối chiếu cơ chế cũ và đường lối Đổi Mới từ năm 1986'),
      comparisonTableBlock(
        'dm86-compare',
        'Chuyển đổi căn bản mô hình kinh tế trước và sau Đại hội VI (12/1986)',
        'Cơ chế bao cấp (1976 – 1985)',
        'Đường lối Đổi Mới (từ 12/1986)',
        [
          {
            criteria: 'Cấu trúc sở hữu & thành phần kinh tế',
            colA: 'Chủ yếu công hữu (quốc doanh và tập thể), hạn chế tư nhân',
            colB: 'Phát triển nền kinh tế hàng hóa nhiều thành phần bình đẳng',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cơ chế phân bổ và giá cả',
            colA: 'Nhà nước định giá hành chính, phân phối theo tem phiếu',
            colB: 'Cơ chế thị trường có sự quản lý của Nhà nước, xóa bỏ tem phiếu',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Trọng tâm đầu tư',
            colA: 'Ưu tiên công nghiệp nặng quy mô lớn vượt quá khả năng tích lũy',
            colB: 'Tập trung 3 chương trình: lương thực – thực phẩm, hàng tiêu dùng, xuất khẩu',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quan hệ kinh tế đối ngoại',
            colA: 'Khép kín trong phạm vi hợp tác khối SEV',
            colB: 'Ban hành Luật Đầu tư nước ngoài (1987), chủ động mở cửa đa phương',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mục tiêu phát triển',
            colA: 'Xây dựng chủ nghĩa xã hội và cải thiện đời sống nhân dân',
            colB: 'Ổn định kinh tế – xã hội, nâng cao dân trí và phúc lợi xã hội',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      sectionRow2Col(
        'dm86-sym-char-quote',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('dm86-char', {
            name: 'Nguyễn Văn Linh',
            years: '1915 – 1998',
            role: 'Tổng Bí thư Ban Chấp hành Trung ương Đảng (1986 – 1991)',
            summary:
              'Nhà lãnh đạo tiên phong hiện thực hóa đường lối Đổi Mới bằng hành động quyết liệt, nổi tiếng với loạt bài báo “Những việc cần làm ngay” ký tên N.V.L trên báo Nhân Dân.',
            avatarUrl: safeImg(imgs, 2).url,
            detailContent:
              '<p>Từng trực tiếp lãnh đạo TP. Hồ Chí Minh trong giai đoạn tìm tòi cơ chế mới đầu thập niên 1980, ông Nguyễn Văn Linh được Đại hội VI bầu làm Tổng Bí thư tháng 12/1986. Ông kiên định thúc đẩy Khoán 10, chống quan liêu tiêu cực và mở rộng đối thoại đối ngoại giúp Việt Nam từng bước thoát khỏi thế bị bao vây.</p>',
          }),
        ],
        [
          quoteBlock(
            'dm86-quote',
            '“Trước hết phải đổi mới tư duy, đặc biệt là tư duy kinh tế... Nhìn thẳng vào sự thật, đánh giá đúng sự thật, nói rõ sự thật.”',
            'Báo cáo Chính trị Đại hội VI (12/1986)',
            'Tinh thần chỉ đạo xuyên suốt của Đại hội đại biểu toàn quốc lần thứ VI, tháng 12/1986 tại Hà Nội.',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, verticalAlign: RowVerticalAlign.STRETCH },
      ),

      calloutBlock(
        'dm86-collapsible',
        'Chi tiết “Ba chương trình kinh tế lớn” và thành tựu giai đoạn 1986 – 1990',
        '<p>Đại hội VI xác định tập trung nguồn lực thực hiện 3 chương trình kinh tế mục tiêu nhằm giải quyết nhu cầu cấp bách nhất của người dân:</p><ul><li><strong>Lương thực – thực phẩm:</strong> Đẩy mạnh nông nghiệp thông qua Khoán 10 (4/1988). Kết quả: từ chỗ phải nhập khẩu hàng trăm nghìn tấn gạo mỗi năm, đến năm 1989 Việt Nam tự chủ lương thực và xuất khẩu hơn 1,4 triệu tấn gạo.</li><li><strong>Hàng tiêu dùng:</strong> Khuyến khích sản xuất tiểu thủ công nghiệp và tư nhân giúp chợ búa dồi dào, chấm dứt cảnh xếp hàng mua nhu yếu phẩm bằng tem phiếu.</li><li><strong>Hàng xuất khẩu:</strong> Mở rộng xuất khẩu nông sản, thủy sản, dầu thô và thủ công mỹ nghệ; đồng thời ban hành <strong>Luật Đầu tư nước ngoài (29/12/1987)</strong> được đánh giá là khá thông thoáng trong khu vực lúc bấy giờ.</li></ul><p>Nhờ điều chỉnh lãi suất thực dương và kiểm soát cung tiền năm 1989, lạm phát giảm mạnh từ mức 774,7% (1986) xuống còn khoảng 34,7% (1989) và từng bước được kiềm chế trong đầu thập niên 1990.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        { collapsible: true },
      ),

      calloutBlock(
        'dm86-closing',
        'Di sản lâu dài của công cuộc Đổi Mới 1986',
        '<p>Đổi Mới không phải là một mệnh lệnh ngắn hạn mà là quá trình điều chỉnh nhận thức liên tục dựa trên thực tiễn. Từ điểm xuất phát một nền kinh tế kiệt quệ năm 1986, đường lối của Đại hội VI đã giải phóng sức sáng tạo của hàng chục triệu người dân, đặt nền tảng đưa Việt Nam từ nhóm nước nghèo vươn lên trở thành quốc gia thu nhập trung bình có độ mở kinh tế hàng đầu thế giới.</p>',
        CalloutVariant.SUCCESS,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 3).url,
            caption: safeImg(imgs, 3).caption,
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      dividerBlock('dm86-div'),

      faqBlock('dm86-faq', 'Câu hỏi thường gặp về Đại hội VI và công cuộc Đổi Mới (1986)', [
        {
          id: 'dm86-faq-1',
          question: 'Vì sao Việt Nam bắt đầu Đổi Mới từ lĩnh vực kinh tế trước tiên?',
          answer:
            'Bởi khủng hoảng kinh tế – xã hội giữa thập niên 1980 (lạm phát 774,7%, thiếu lương thực, tem phiếu) đe dọa trực tiếp đời sống người dân. Giải quyết thành công kinh tế sẽ tạo ổn định chính trị – xã hội để đổi mới các lĩnh vực khác.',
        },
        {
          id: 'dm86-faq-2',
          question: 'Khoán 10 (1988) khác gì so với Chỉ thị 100 (1981)?',
          answer:
            'Chỉ thị 100 mới giao khoán từng khâu trong hợp tác xã, còn Nghị quyết 10 (Khoán 10, tháng 4/1988) công nhận hộ nông dân là đơn vị kinh tế tự chủ, được giao ruộng đất ổn định lâu dài và chủ động bán sản phẩm thừa sau thuế.',
        },
        {
          id: 'dm86-faq-3',
          question: 'Luật Đầu tư nước ngoài năm 1987 có ý nghĩa gì?',
          answer:
            'Đây là đạo luật đầu tiên tạo khung pháp lý thu hút vốn FDI, công nghệ và kinh nghiệm quản trị quốc tế vào Việt Nam, cụ thể hóa chủ trương mở cửa của Đại hội VI.',
        },
        {
          id: 'dm86-faq-4',
          question: 'Vì sao kết quả năm 1989 được coi là bước ngoặt của Đổi Mới?',
          answer:
            'Năm 1989 ghi nhận đồng thời ba thành tựu lớn: chấm dứt chế độ tem phiếu, kiềm chế mạnh lạm phát phi mã xuống dưới 40% và lần đầu tiên xuất khẩu hơn 1,4 triệu tấn gạo.',
        },
      ]),

      quizBlock(
        'dm86-quiz',
        'Ba chương trình kinh tế lớn được Đại hội VI (12/1986) xác định tập trung thực hiện là gì?',
        [
          {
            id: 'dm86-q1',
            text: 'Công nghiệp nặng, khai khoáng và quốc phòng',
            isCorrect: false,
          },
          {
            id: 'dm86-q2',
            text: 'Lương thực – thực phẩm, hàng tiêu dùng và hàng xuất khẩu',
            isCorrect: true,
          },
          {
            id: 'dm86-q3',
            text: 'Giao thông vận tải, du lịch và tài chính ngân hàng',
            isCorrect: false,
          },
          {
            id: 'dm86-q4',
            text: 'Nông nghiệp hóa, điện khí hóa và tự động hóa',
            isCorrect: false,
          },
        ],
        'Đại hội VI (12/1986) điều chỉnh cơ cấu đầu tư theo hướng thiết thực, tập trung vào 3 chương trình kinh tế lớn là lương thực – thực phẩm, hàng tiêu dùng và hàng xuất khẩu.',
      ),
    ],
  };
}

/**
 * BÀI 3: Bình thường hóa quan hệ Việt – Trung (7/11/1991)
 * Bố cục: MAGAZINE_4_8 + WRAP_RIGHT (CAROUSEL/ARCHIVE)
 *       + TIMELINE (VERTICAL / CHRONO_MINIMAL) + THREE_COLUMNS
 *       + GALLERY (CAROUSEL/MUSEUM) + COMPARISON_TABLE
 *       + SYMMETRIC_6_6 (CHARACTER + QUOTE) + CALLOUT collapsible
 *       + CALLOUT media RIGHT + FAQ + QUIZ
 */
function buildVietTrung1991Article(
  verifiedImages: Record<string, VerifiedImageEntry[]>,
): FlagshipArticleInput {
  const slug = 'binh-thuong-hoa-quan-he-viet-trung-1991';
  const imgs = pickArticleImages(verifiedImages, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Bình thường hóa quan hệ Việt Nam – Trung Quốc (11/1991)',
    summary:
      'Đầu tháng 11/1991, lãnh đạo cấp cao Việt Nam thăm chính thức Trung Quốc, ký kết Hiệp định Thương mại và Hiệp định tạm thời về xử lý công việc biên giới ngày 7/11/1991, mở ra chương mới trong quan hệ láng giềng sau hơn một thập kỷ căng thẳng và góp phần củng cố môi trường hòa bình khu vực.',
    categorySlug: 'quan-he-doi-ngoai',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    dateText: '7/11/1991',
    startYear: 1991,
    endYear: 1991,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Bình thường hóa Việt – Trung 1991',
        'Hiệp định thương mại Việt – Trung 7/11/1991',
        'Hội nghị Thành Đô 1990',
        'Phương châm 16 chữ',
      ],
      sources: [
        'Bộ Ngoại giao Việt Nam (2015), Ngoại giao Việt Nam hiện đại (1945 – 2015), NXB Chính trị Quốc gia Sự thật.',
        'Văn kiện Quốc tế: Hiệp định Thương mại Việt Nam – Trung Quốc và Hiệp định tạm thời về giải quyết công việc trên vùng biên giới (ký ngày 7/11/1991 tại Bắc Kinh).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 15: Từ năm 1986 đến năm 2000, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'vt91-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'vt91-profile',
            'Hồ sơ nhanh',
            '<ul><li><strong>Chuyến thăm cấp cao:</strong> 5 – 9/11/1991 (Bắc Kinh)</li><li><strong>Mốc ký kết hiệp định:</strong> 7/11/1991 (Hiệp định Thương mại & Biên giới tạm thời)</li><li><strong>Đoàn Việt Nam:</strong> Tổng Bí thư Đỗ Mười & Chủ tịch Hội đồng Bộ trưởng Võ Văn Kiệt</li><li><strong>Tiền đề trực tiếp:</strong> Hội nghị cấp cao Thành Đô (3 – 4/9/1990)</li><li><strong>Thông cáo chung:</strong> 10/11/1991</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'vt91-lead',
            '<p>Tháng 11 năm 1991 đánh dấu một bước ngoặt trọng yếu của ngoại giao Việt Nam thời kỳ đầu Đổi Mới khi <strong>Việt Nam và Trung Quốc chính thức bình thường hóa quan hệ ngoại giao</strong> sau hơn một thập kỷ gián đoạn và đối đầu. Trong chuyến thăm chính thức Bắc Kinh của Tổng Bí thư Đỗ Mười và Chủ tịch Hội đồng Bộ trưởng Võ Văn Kiệt, hai chính phủ đã ký kết các hiệp định nền tảng vào ngày <strong>7/11/1991</strong>, tạo khuôn khổ pháp lý khôi phục giao thương và ổn định an ninh biên giới đất liền.</p><p>Diễn ra ngay sau khi Chiến tranh Lạnh đi đến hồi kết và Hiệp định Paris về Campuchia được ký kết (23/10/1991), sự kiện tháng 11/1991 thể hiện sinh động đường lối đối ngoại <em>độc lập, tự chủ, đa dạng hóa, đa phương hóa</em> mà Đại hội VII của Đảng Cộng sản Việt Nam (6/1991) vừa xác lập.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('vt91-h-bg', 2, '1. Từ rạn nứt cuối thập niên 1970 đến đối thoại Thành Đô (1990)'),
      sectionRowWrap(
        'vt91-wrap-right',
        RowLayoutMode.WRAP_RIGHT,
        [
          galleryBlock('vt91-mini-carousel', {
            title: 'Quan hệ Việt – Trung qua tư liệu',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.ARCHIVE,
            caption: 'Hình ảnh tư liệu về không gian ngoại giao, biên giới và hợp tác song phương.',
            items: toGalleryItems('vt91-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'vt91-bg-prose',
            '<p>Việt Nam và Trung Quốc là hai quốc gia láng giềng có đường biên giới đất liền dài hơn 1.400 km cùng nhiều gắn kết lịch sử, văn hóa lâu đời. Ngày <strong>18/1/1950</strong>, Trung Quốc là quốc gia đầu tiên thiết lập quan hệ ngoại giao với nước Việt Nam Dân chủ Cộng hòa và đã dành sự ủng hộ quan trọng cho Việt Nam trong các cuộc kháng chiến. Tuy nhiên, từ cuối thập niên 1970, những bất đồng sâu sắc về chiến lược khu vực, vấn đề người Hoa và đặc biệt là cục diện Campuchia đã đẩy quan hệ hai nước rơi vào vòng xoáy căng thẳng nghiêm trọng, đỉnh điểm là cuộc chiến tranh biên giới tháng 2/1979 cùng các cuộc đụng độ kéo dài tại biên giới phía Bắc (như Vị Xuyên, 1984 – 1988) và hải chiến Gạc Ma trên Biển Đông (3/1988).</p><p>Bước sang cuối thập niên 1980, bối cảnh quốc tế và nhu cầu nội tại của cả hai nước đều chuyển biến căn bản. Liên Xô và hệ thống xã hội chủ nghĩa Đông Âu lâm vào khủng hoảng sâu sắc rồi tan rã, khiến trật tự lưỡng cực khép lại. Việt Nam vừa khởi xướng công cuộc <strong>Đổi Mới (12/1986)</strong> và cần cấp thiết một môi trường hòa bình, ổn định ở biên giới để phá vỡ thế bao vây cấm vận, dồn lực phát triển kinh tế. Việc Việt Nam hoàn tất rút toàn bộ quân tình nguyện khỏi Campuchia vào tháng <strong>9/1989</strong> đã tháo gỡ trở ngại lớn nhất trong đối thoại với khu vực và các cường quốc.</p><p>Về phía Trung Quốc, sau các biến động chính trị – ngoại giao năm 1989, Bắc Kinh cũng có nhu cầu cải thiện quan hệ với các nước láng giềng châu Á nhằm giữ vững đà cải cách mở cửa và tránh bị cô lập quốc tế. Trên cơ sở hai lợi ích giao thoa đó, ngày <strong>3 – 4/9/1990</strong>, lãnh đạo cấp cao hai nước đã tiến hành <strong>Hội nghị Thành Đô</strong> (Tứ Xuyên, Trung Quốc) để trao đổi thẳng thắn về lộ trình khôi phục quan hệ song phương và giải pháp chính trị cho vấn đề Campuchia. Dù còn tồn tại những đánh giá lịch sử đa chiều xoay quanh hội nghị mật này, giới nghiên cứu đều thống nhất rằng Thành Đô đã đặt bước đệm trực tiếp để hai bên tiến tới bình thường hóa công khai vào tháng 11/1991.</p><p>Chỉ hai tuần sau khi <strong>Hiệp định Paris về Campuchia</strong> được ký kết ngày 23/10/1991, đoàn đại biểu cấp cao Việt Nam đã tới Bắc Kinh từ ngày 5 đến 9/11/1991. Ngày <strong>7/11/1991</strong>, tại Nhà khách quốc gia Điếu Ngư Đài, đại diện hai chính phủ ký kết hai văn kiện pháp lý đầu tiên: <strong>Hiệp định Thương mại Việt – Trung</strong> (dành cho nhau quy chế tối huệ quốc MFN về thuế quan) và <strong>Hiệp định tạm thời về việc giải quyết công việc trên vùng biên giới giữa hai nước</strong>. Thông cáo chung công bố ngày 10/11/1991 chính thức khép lại giai đoạn đối đầu, khẳng định xây dựng quan hệ dựa trên năm nguyên tắc chung sống hòa bình.</p>',
          ),
        ],
        40,
      ),

      headingBlock('vt91-h-timeline', 2, '2. Dòng thời gian quan hệ Việt – Trung (1950 – 2008)'),
      timelineBlock(
        'vt91-timeline',
        'Từ thiết lập ngoại giao đến hoàn tất phân giới cắm mốc đất liền',
        'Các mốc lịch sử chính định hình khuôn khổ quan hệ song phương Việt Nam – Trung Quốc.',
        [
          {
            id: 'vt91-n1',
            year: '1950',
            dateLabel: '18/1/1950',
            title: 'Thiết lập quan hệ ngoại giao',
            description: 'Trung Quốc trở thành quốc gia đầu tiên công nhận và thiết lập quan hệ ngoại giao chính thức với nước Việt Nam Dân chủ Cộng hòa.',
            locationName: 'Bắc Kinh',
          },
          {
            id: 'vt91-n2',
            year: '1979 – 1988',
            dateLabel: 'Giai đoạn căng thẳng',
            title: 'Xung đột và gián đoạn ngoại giao',
            description: 'Quan hệ suy thoái nghiêm trọng do xung đột biên giới phía Bắc năm 1979, các điểm nóng năm 1984–1988 và sự kiện Gạc Ma (3/1988).',
            locationName: 'Biên giới phía Bắc & Biển Đông',
          },
          {
            id: 'vt91-n3',
            year: '1990',
            dateLabel: '3 – 4/9/1990',
            title: 'Hội nghị cấp cao Thành Đô',
            description: 'Hai bên nối lại đối thoại cấp cao nhất, thống nhất nguyên tắc thúc đẩy giải pháp Campuchia và chuẩn bị bình thường hóa quan hệ.',
            locationName: 'Thành Đô (Tứ Xuyên)',
          },
          {
            id: 'vt91-n4',
            year: '1991',
            dateLabel: '7/11/1991',
            title: 'Ký hiệp định thương mại & biên giới tạm thời',
            description: 'Trong chuyến thăm cấp cao 5–9/11/1991, hai nước ký Hiệp định Thương mại (MFN) và Hiệp định tạm thời về công việc biên giới; Thông cáo chung ra ngày 10/11/1991.',
            locationName: 'Bắc Kinh',
          },
          {
            id: 'vt91-n5',
            year: '1999',
            dateLabel: '30/12/1999',
            title: 'Hiệp ước biên giới trên đất liền',
            description: 'Hai nước xác lập phương châm 16 chữ và ký Hiệp ước biên giới đất liền, đặt nền móng cho gần một thập kỷ phân giới cắm mốc.',
            locationName: 'Hà Nội',
          },
          {
            id: 'vt91-n6',
            year: '2000 – 2008',
            dateLabel: '25/12/2000 & 31/12/2008',
            title: 'Phân định Vịnh Bắc Bộ & cắm mốc hoàn tất',
            description: 'Ký Hiệp định phân định Vịnh Bắc Bộ (2000), thiết lập Đối tác hợp tác chiến lược toàn diện và hoàn tất cắm mốc biên giới đất liền (2008).',
            locationName: 'Biên giới Việt – Trung',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showLocation: true,
        },
      ),

      headingBlock('vt91-h-pillars', 2, '3. Ba nguyên tắc và lĩnh vực trọng tâm sau bình thường hóa'),
      sectionRow3Col(
        'vt91-3col-pillars',
        [
          calloutBlock(
            'vt91-pillar-1',
            'Năm nguyên tắc chung sống hòa bình',
            '<p>Thông cáo chung nhấn mạnh tôn trọng chủ quyền, toàn vẹn lãnh thổ, không xâm phạm lẫn nhau, không can thiệp công việc nội bộ, bình đẳng cùng có lợi và chung sống hòa bình.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'vt91-pillar-2',
            'Thương mại & cửa khẩu biên giới',
            '<p>Hiệp định Thương mại 7/11/1991 mở lại chính ngạch qua các cặp cửa khẩu như Hữu Nghị – Hữu Nghị Quan, Lào Cai – Hà Khẩu, Móng Cái – Đông Hưng, đưa kim ngạch tăng nhanh qua từng năm.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'vt91-pillar-3',
            'Kiểm soát bất đồng biên giới',
            '<p>Thống nhất giải quyết các tranh chấp lãnh thổ và trên biển thông qua thương lượng hòa bình; không để bất đồng làm gián đoạn ổn định chung của khu vực và hai quốc gia.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      galleryBlock('vt91-gallery', {
        title: 'Băng chuyền tư liệu: Hành trình đối ngoại Việt – Trung hiện đại',
        layout: MediaDisplayLayout.CAROUSEL,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bấm vào từng ảnh để xem chi tiết chú thích và nguồn tư liệu.',
        items: toGalleryItems('vt91', imgs),
      }),

      headingBlock('vt91-h-compare', 2, '4. Chuyển biến cục diện song phương và khu vực sau tháng 11/1991'),
      comparisonTableBlock(
        'vt91-compare',
        'So sánh quan hệ Việt Nam – Trung Quốc trước và sau tháng 11/1991',
        'Giai đoạn 1979 – 1990',
        'Sau tháng 11/1991',
        [
          {
            criteria: 'Quan hệ ngoại giao & kênh đối thoại',
            colA: 'Gián đoạn cấp cao, đối đầu trên các diễn đàn quốc tế',
            colB: 'Khôi phục đầy đủ, duy trì trao đổi đoàn cấp cao thường xuyên',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'An ninh biên giới đất liền',
            colA: 'Bố trí quân sự dày đặc, thường xuyên xảy ra xung đột và bất ổn',
            colB: 'Hạ nhiệt căng thẳng, tiến tới Hiệp ước biên giới (1999) và cắm mốc (2008)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Thương mại & đi lại',
            colA: 'Hầu như đóng băng chính ngạch, chỉ còn tiểu ngạch nhỏ lẻ',
            colB: 'Hiệp định MFN (7/11/1991), Trung Quốc dần trở thành đối tác thương mại lớn nhất',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tác động tới hội nhập của Việt Nam',
            colA: 'Gây lực cản cho việc cải thiện quan hệ với ASEAN và phương Tây',
            colB: 'Phá vỡ thế bị bao vây, mở đường gia nhập ASEAN (1995) và bình thường hóa với Mỹ (1995)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      sectionRow2Col(
        'vt91-sym-char-quote',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('vt91-char', {
            name: 'Võ Văn Kiệt',
            years: '1922 – 2008',
            role: 'Chủ tịch Hội đồng Bộ trưởng / Thủ tướng Chính phủ (1991 – 1997)',
            summary:
              'Nhà lãnh đạo quyết đoán gắn liền với hàng loạt đột phá đối ngoại và phát triển hạ tầng thập niên 1990, đồng dẫn đầu đoàn cấp cao Việt Nam sang Bắc Kinh tháng 11/1991.',
            avatarUrl: safeImg(imgs, 3).url,
            detailContent:
              '<p>Trong nhiệm kỳ đứng đầu Chính phủ (1991 – 1997), ông Võ Văn Kiệt đóng vai trò then chốt trong cả ba dấu mốc ngoại giao lớn: bình thường hóa với Trung Quốc (11/1991), bình thường hóa với Hoa Kỳ (7/1995) và đưa Việt Nam gia nhập ASEAN (7/1995), tạo môi trường hòa bình vững chắc cho tăng trưởng kinh tế.</p>',
          }),
        ],
        [
          quoteBlock(
            'vt91-quote',
            '“Quan hệ Việt – Trung bình thường hóa dựa trên năm nguyên tắc chung sống hòa bình là phù hợp với lợi ích căn bản của nhân dân hai nước, có lợi cho hòa bình, ổn định và phát triển ở khu vực.”',
            'Thông cáo chung Việt – Trung (10/11/1991)',
            'Văn kiện công bố kết thúc chuyến thăm chính thức Trung Quốc của đoàn đại biểu cấp cao Việt Nam, tháng 11/1991.',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, verticalAlign: RowVerticalAlign.STRETCH },
      ),

      calloutBlock(
        'vt91-collapsible',
        'Từ Hiệp định tạm thời 1991 đến phân giới cắm mốc 1999 – 2008',
        '<p>Sau mốc pháp lý đầu tiên ngày 7/11/1991, hai nước mất gần hai thập kỷ đàm phán kỹ thuật bền bỉ để giải quyết các vấn đề biên giới lịch sử:</p><ul><li><strong>Biên giới trên đất liền:</strong> Ngày 30/12/1999, hai nước ký <em>Hiệp ước biên giới trên đất liền</em>. Quá trình phân giới cắm mốc hoàn tất ngày 31/12/2008 trên tổng chiều dài hơn 1.449 km với gần 2.000 cột mốc, xây dựng đường biên giới hòa bình, rõ ràng về pháp lý.</li><li><strong>Vịnh Bắc Bộ:</strong> Ngày 25/12/2000, ký <em>Hiệp định phân định lãnh hải, vùng đặc quyền kinh tế và thềm lục địa trong Vịnh Bắc Bộ</em> cùng Hiệp định hợp tác nghề cá (có hiệu lực năm 2004).</li><li><strong>Vấn đề còn tồn tại:</strong> Những khác biệt về chủ quyền và quyền tài phán tại Biển Đông (quần đảo Hoàng Sa và Trường Sa) vẫn là thách thức phức tạp đòi hỏi kiên trì giải quyết bằng biện pháp hòa bình dựa trên luật pháp quốc tế, đặc biệt là UNCLOS 1982.</li></ul>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        { collapsible: true },
      ),

      calloutBlock(
        'vt91-closing',
        'Ý nghĩa đối với thế cân bằng chiến lược của Việt Nam',
        '<p>Bình thường hóa quan hệ Việt – Trung năm 1991 không đứng riêng lẻ mà là mảnh ghép mở màn cho chuỗi thắng lợi ngoại giao liên tiếp của thập niên 1990. Chính cách xử lý linh hoạt nhưng giữ vững nguyên tắc <strong>độc lập, tự chủ</strong> — vừa hợp tác với láng giềng lớn, vừa mở rộng sang ASEAN, Liên minh châu Âu và Hoa Kỳ — đã giúp Việt Nam xây dựng thế đối ngoại cân bằng, giảm thiểu rủi ro địa chính trị và giữ vững đà tăng trưởng dài hạn.</p>',
        CalloutVariant.INFO,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 2).url,
            caption: safeImg(imgs, 2).caption,
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      dividerBlock('vt91-div'),

      faqBlock('vt91-faq', 'Câu hỏi thường gặp về sự kiện bình thường hóa Việt – Trung (1991)', [
        {
          id: 'vt91-faq-1',
          question: 'Sự kiện nào diễn ra vào đúng ngày 7/11/1991 tại Bắc Kinh?',
          answer:
            'Trong khuôn khổ chuyến thăm cấp cao (5–9/11/1991), ngày 7/11/1991 hai nước ký hai hiệp định nền tảng: Hiệp định Thương mại Việt – Trung (MFN) và Hiệp định tạm thời về việc giải quyết công việc trên vùng biên giới.',
        },
        {
          id: 'vt91-faq-2',
          question: 'Hội nghị Thành Đô (9/1990) có vai trò gì?',
          answer:
            'Hội nghị Thành Đô (3–4/9/1990) là cuộc gặp cấp cao không chính thức nhằm tháo gỡ nút thắt về vấn đề Campuchia và chuẩn bị các điều kiện chính trị để hai nước công khai bình thường hóa quan hệ vào tháng 11/1991.',
        },
        {
          id: 'vt91-faq-3',
          question: 'Hai nước đã giải quyết xong những vấn đề biên giới nào sau năm 1991?',
          answer:
            'Hai nước đã hoàn tất phân giới cắm mốc biên giới trên đất liền (ký Hiệp ước 1999, hoàn thành 31/12/2008) và phân định Vịnh Bắc Bộ (ký Hiệp định năm 2000). Tuy nhiên, bất đồng trên Biển Đông vẫn cần tiếp tục đàm phán theo luật pháp quốc tế.',
        },
        {
          id: 'vt91-faq-4',
          question: 'Sự kiện 11/1991 tác động ra sao tới đường lối đối ngoại Đổi Mới?',
          answer:
            'Nó phá vỡ một mắt xích quan trọng của thế cô lập sau chiến tranh, mở ra không gian hòa bình ổn định ở biên giới phía Bắc và thúc đẩy tiến trình Việt Nam gia nhập ASEAN cũng như bình thường hóa với Hoa Kỳ năm 1995.',
        },
      ]),

      quizBlock(
        'vt91-quiz',
        'Ngày 7/11/1991 tại Bắc Kinh, Việt Nam và Trung Quốc đã ký kết hai văn kiện nền tảng nào để khôi phục hợp tác song phương?',
        [
          {
            id: 'vt91-q1',
            text: 'Hiệp ước biên giới đất liền và Hiệp định phân định Vịnh Bắc Bộ',
            isCorrect: false,
          },
          {
            id: 'vt91-q2',
            text: 'Hiệp định Thương mại và Hiệp định tạm thời về giải quyết công việc vùng biên giới',
            isCorrect: true,
          },
          {
            id: 'vt91-q3',
            text: 'Hiệp định hàng không dân dụng và Hiệp định hợp tác nghề cá',
            isCorrect: false,
          },
          {
            id: 'vt91-q4',
            text: 'Tuyên bố về ứng xử của các bên ở Biển Đông (DOC)',
            isCorrect: false,
          },
        ],
        'Ngày 7/11/1991, hai bên ký Hiệp định Thương mại (dành cho nhau quy chế MFN) và Hiệp định tạm thời về giải quyết công việc vùng biên giới. Hiệp ước biên giới đất liền được ký năm 1999 và phân định Vịnh Bắc Bộ ký năm 2000.',
      ),
    ],
  };
}

/**
 * BÀI 4: Việt Nam gia nhập APEC (1998) và WTO (2007)
 * Bố cục: SYMMETRIC_6_6 intro + WRAP_LEFT (CAROUSEL/MUSEUM) + THREE_COLUMNS
 *       + TIMELINE (HORIZONTAL / CINEMATIC_BACKDROP) + GALLERY (GRID/ARCHIVE)
 *       + COMPARISON_TABLE + CALLOUT collapsible + QUOTE + CALLOUT media LEFT + FAQ + QUIZ
 */
function buildApecWtoArticle(
  verifiedImages: Record<string, VerifiedImageEntry[]>,
): FlagshipArticleInput {
  const slug = 'viet-nam-gia-nhap-apec-1998-va-wto-2007';
  const imgs = pickArticleImages(verifiedImages, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Việt Nam gia nhập APEC (1998) và WTO (2007): Bước nhảy hội nhập kinh tế toàn cầu',
    summary:
      'Giai đoạn 1998 – 2007 chứng kiến bước tiến vượt bậc của kinh tế Việt Nam từ hội nhập khu vực sang hội nhập toàn cầu thông qua hai dấu mốc then chốt: trở thành thành viên thứ 21 của Diễn đàn Hợp tác Kinh tế châu Á – Thái Bình Dương (APEC, 11/1998) và thành viên thứ 150 của Tổ chức Thương mại Thế giới (WTO, 11/1/2007).',
    categorySlug: 'quan-he-doi-ngoai',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    dateText: '1998 – 2007',
    startYear: 1998,
    endYear: 2007,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Gia nhập APEC 1998',
        'Gia nhập WTO 11/1/2007',
        'Thành viên thứ 150 của WTO',
        'Hội nhập kinh tế quốc tế 1998–2007',
      ],
      sources: [
        'Bộ Công Thương & Ủy ban Quốc gia về Hợp tác Kinh tế Quốc tế (2007), Tiến trình gia nhập WTO của Việt Nam và những cam kết chính, NXB Chính trị Quốc gia.',
        'Bộ Ngoại giao Việt Nam (2015), Ngoại giao Việt Nam hiện đại (1945 – 2015), NXB Chính trị Quốc gia Sự thật.',
        'Tổ chức Thương mại Thế giới (WTO), Protocol on the Accession of the Socialist Republic of Viet Nam (WT/L/662, 11/2006).',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'wto07-row-intro',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          textBlock(
            'wto07-lead',
            '<p>Nếu năm 1995 là năm phá vỡ hoàn toàn thế bao vây cấm vận bằng việc gia nhập ASEAN và bình thường hóa quan hệ với Hoa Kỳ, thì thập niên <strong>1998 – 2007</strong> chính là giai đoạn Việt Nam chủ động bước vào sân chơi thương mại và đầu tư toàn cầu theo chuẩn mực luật lệ quốc tế.</p><p>Hai cột mốc nối tiếp nhau — gia nhập <strong>APEC tháng 11/1998</strong> (thành viên thứ 21) và gia nhập <strong>WTO ngày 11/1/2007</strong> (thành viên thứ 150) — không đơn thuần mở rộng thị trường xuất khẩu mà còn tạo sức ép cải cách thể chế sâu rộng nhất trong nước kể từ Đại hội VI năm 1986.</p>',
          ),
        ],
        [
          calloutBlock(
            'wto07-profile',
            'Hồ sơ nhanh hai dấu mốc',
            '<ul><li><strong>APEC (11/1998):</strong> Thành viên thứ 21 (kết nạp tại Kuala Lumpur, Malaysia); đăng cai Năm APEC 2006 và 2017</li><li><strong>BTA Việt – Mỹ (13/7/2000):</strong> Bước đệm thương mại song phương có hiệu lực 12/2001</li><li><strong>WTO (11/1/2007):</strong> Thành viên thứ 150 sau gần 12 năm đàm phán (từ đơn nộp tháng 1/1995)</li><li><strong>Thông qua gia nhập WTO:</strong> 7/11/2006 (Geneva)</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, verticalAlign: RowVerticalAlign.CENTER },
      ),

      headingBlock('wto07-h-process', 2, '1. Từ AFTA đến APEC (1998) và hành trình đàm phán WTO (2007)'),
      sectionRowWrap(
        'wto07-wrap-left',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('wto07-mini-carousel', {
            title: 'Dấu mốc APEC & WTO',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Tư liệu về Diễn đàn APEC và Tổ chức Thương mại Thế giới (WTO).',
            items: toGalleryItems('wto07-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'wto07-process-prose',
            '<p>Bước chân đầu tiên của Việt Nam vào các cơ chế liên kết thương mại đa phương diễn ra ở quy mô khu vực khi Việt Nam gia nhập ASEAN (7/1995) và bắt đầu thực hiện lộ trình cắt giảm thuế quan trong <strong>Khu vực Mậu dịch Tự do ASEAN (AFTA)</strong> từ năm 1996. Đồng thời, tháng 3/1996, Việt Nam là thành viên sáng lập <strong>Diễn đàn Hợp tác Á – Âu (ASEM)</strong>. Những trải nghiệm ban đầu này cho thấy để thúc đẩy công nghiệp hóa, hiện đại hóa và tận dụng làn sóng dịch chuyển chuỗi cung ứng toàn cầu, Việt Nam phải kết nối trực tiếp với các nền kinh tế đầu tàu của châu Á – Thái Bình Dương và thế giới.</p><p>Tháng 6/1996, Việt Nam nộp đơn xin gia nhập <strong>Diễn đàn Hợp tác Kinh tế châu Á – Thái Bình Dương (APEC)</strong>. Đến ngày <strong>14 – 15/11/1998</strong>, tại Hội nghị Bộ trưởng Ngoại giao – Kinh tế APEC lần thứ 10 ở Kuala Lumpur (Malaysia), Việt Nam cùng Peru và Nga chính thức được kết nạp, nâng tổng số thành viên lên 21 nền kinh tế. Do APEC hoạt động theo nguyên tắc tự nguyện, đồng thuận và không ràng buộc pháp lý cứng nhắc, đây là môi trường lý tưởng để doanh nghiệp và cơ quan quản lý Việt Nam làm quen với chuẩn mực thuận lợi hóa thương mại, hải quan và đầu tư hiện đại. Khẳng định vai trò tích cực, Việt Nam đã hai lần đăng cai thành công Năm APEC vào năm <strong>2006 (Hà Nội)</strong> và năm <strong>2017 (Đà Nẵng)</strong>.</p><p>Song song với tiến trình APEC là cuộc đàm phán lịch sử để gia nhập <strong>Tổ chức Thương mại Thế giới (WTO)</strong> — định chế duy nhất thiết lập luật lệ thương mại toàn cầu có cơ chế giải quyết tranh chấp ràng buộc. Việt Nam nộp đơn từ tháng <strong>1/1995</strong>, chỉ ít ngày sau khi WTO chính thức đi vào hoạt động. Trước khi kết thúc đàm phán đa phương, một bước đệm đặc biệt quan trọng là việc ký kết <strong>Hiệp định Thương mại Song phương Việt Nam – Hoa Kỳ (BTA) ngày 13/7/2000</strong> (có hiệu lực ngày 10/12/2001). BTA giúp kim ngạch xuất khẩu sang Hoa Kỳ tăng vọt và tạo khuôn mẫu cải cách pháp lý gần sát chuẩn mực WTO.</p><p>Sau gần <strong>12 năm</strong> với 14 phiên đàm phán đa phương cùng Ban Công tác WTO và hàng trăm cuộc đàm phán song phương với 28 đối tác yêu cầu (trong đó khó khăn nhất là Hoa Kỳ, EU, Nhật Bản và Trung Quốc), ngày <strong>7/11/2006</strong> Đại hội đồng WTO tại Geneva đã phê chuẩn Nghị định thư gia nhập của Việt Nam. Quốc hội Việt Nam thông qua Nghị quyết phê chuẩn ngày 28/11/2006. Đúng 30 ngày sau khi nộp lưu chiểu văn kiện, ngày <strong>11/1/2007</strong>, Việt Nam chính thức trở thành <strong>thành viên thứ 150 của WTO</strong>, mở ra kỷ nguyên hội nhập kinh tế quốc tế sâu rộng và toàn diện.</p>',
          ),
        ],
        40,
      ),

      headingBlock('wto07-h-pillars', 2, '2. Ba động lực chuyển đổi lớn của nền kinh tế Việt Nam'),
      sectionRow3Col(
        'wto07-3col-pillars',
        [
          calloutBlock(
            'wto07-pillar-1',
            'Tự do hóa thương mại',
            '<p>Hàng hóa Việt Nam được hưởng quy chế tối huệ quốc (MFN) tại 150 thị trường thành viên WTO, tránh bị áp thuế phân biệt đối xử và giảm dần rào cản thuế quan xuất nhập khẩu theo lộ trình 5 – 12 năm.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'wto07-pillar-2',
            'Cải cách thể chế pháp luật',
            '<p>Để tuân thủ cam kết minh bạch hóa, Việt Nam đã sửa đổi và ban hành hàng loạt đạo luật trụ cột như <strong>Luật Doanh nghiệp, Luật Đầu tư (2005), Luật Thương mại (2005), Luật Sở hữu trí tuệ (2005)</strong>.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'wto07-pillar-3',
            'Làn sóng FDI & việc làm',
            '<p>Niềm tin của nhà đầu tư quốc tế tăng mạnh; vốn đầu tư trực tiếp nước ngoài (FDI) đăng ký năm 2007 tăng đột biến lên trên 21 tỷ USD và vượt 70 tỷ USD năm 2008, kéo theo chuyển dịch cơ cấu lao động mạnh mẽ.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('wto07-h-timeline', 2, '3. Hành trình hội nhập từ khu vực ra toàn cầu (1995 – 2007)'),
      timelineBlock(
        'wto07-timeline',
        'Từ cửa ngõ ASEAN đến ghế thành viên thứ 150 của WTO',
        'Mỗi cột mốc là một nấc thang nâng cao chuẩn mực pháp lý và sức cạnh tranh của nền kinh tế Việt Nam.',
        [
          {
            id: 'wto07-n1',
            year: '1995',
            dateLabel: '1/1995 & 7/1995',
            title: 'Nộp đơn WTO & gia nhập ASEAN',
            description: 'Nộp đơn xin gia nhập WTO ngay tháng đầu tiên tổ chức này hoạt động; trở thành thành viên thứ 7 của ASEAN tháng 7/1995.',
            locationName: 'Geneva & Brunei',
            thumbnailUrl: safeImg(imgs, 0).url,
          },
          {
            id: 'wto07-n2',
            year: '1996',
            dateLabel: '1996',
            title: 'Thực hiện AFTA & sáng lập ASEM',
            description: 'Tham gia cắt giảm thuế quan trong ASEAN và nộp đơn xin gia nhập Diễn đàn APEC.',
            locationName: 'Đông Nam Á & Bangkok',
            thumbnailUrl: safeImg(imgs, 1).url,
          },
          {
            id: 'wto07-n3',
            year: '1998',
            dateLabel: '11/1998',
            title: 'Thành viên thứ 21 của APEC',
            description: 'Chính thức kết nạp tại Hội nghị Bộ trưởng APEC ở Kuala Lumpur, mở rộng liên kết với các nền kinh tế lớn vành đai Thái Bình Dương.',
            locationName: 'Kuala Lumpur (Malaysia)',
            thumbnailUrl: safeImg(imgs, 2).url,
          },
          {
            id: 'wto07-n4',
            year: '2000',
            dateLabel: '13/7/2000',
            title: 'Ký Hiệp định Thương mại Việt – Mỹ (BTA)',
            description: 'Tạo bước đột phá xuất khẩu vào thị trường Hoa Kỳ và là bài diễn tập pháp lý chuẩn bị cho đàm phán WTO.',
            locationName: 'Washington, D.C.',
            thumbnailUrl: safeImg(imgs, 3).url,
          },
          {
            id: 'wto07-n5',
            year: '2007',
            dateLabel: '11/1/2007',
            title: 'Thành viên thứ 150 của WTO',
            description: 'Chính thức gia nhập Tổ chức Thương mại Thế giới, hoàn tất vòng hội nhập đầu tiên và tạo đà cho hàng loạt FTA thế hệ mới.',
            locationName: 'Geneva (Thụy Sĩ)',
            thumbnailUrl: safeImg(imgs, 0).url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      galleryBlock('wto07-gallery', {
        title: 'Lưới ảnh lưu trữ: Các hội nghị APEC và hội nhập kinh tế Việt Nam',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bấm vào từng ảnh để xem chi tiết chú thích và nguồn tư liệu.',
        items: toGalleryItems('wto07', imgs),
      }),

      headingBlock('wto07-h-compare', 2, '4. Phân biệt hai định chế APEC (1998) và WTO (2007)'),
      comparisonTableBlock(
        'wto07-compare',
        'So sánh đặc điểm giữa Diễn đàn APEC (1998) và Tổ chức WTO (2007)',
        'APEC (gia nhập 11/1998)',
        'WTO (gia nhập 11/1/2007)',
        [
          {
            criteria: 'Bản chất & quy mô',
            colA: 'Diễn đàn hợp tác kinh tế khu vực châu Á – Thái Bình Dương (21 nền kinh tế)',
            colB: 'Tổ chức thương mại đa phương toàn cầu (150 thành viên năm 2007)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tính ràng buộc pháp lý',
            colA: 'Tự nguyện, đồng thuận, không có chế tài xử phạt bắt buộc',
            colB: 'Ràng buộc pháp lý chặt chẽ, có Cơ quan giải quyết tranh chấp (DSB)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Trọng tâm hoạt động',
            colA: 'Tự do hóa, thuận lợi hóa thương mại và hợp tác kinh tế – kỹ thuật',
            colB: 'Thiết lập luật chơi thuế quan, dịch vụ, sở hữu trí tuệ và chống trợ cấp',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Vị trí đối với Việt Nam',
            colA: 'Sân chơi tập dượt chuẩn mực mở cửa, nơi đăng cai thành công năm 2006 và 2017',
            colB: 'Tấm giấy thông hành vào chuỗi cung ứng toàn cầu, bệ phóng tới CPTPP, EVFTA, RCEP',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mục tiêu chung',
            colA: 'Thúc đẩy mở cửa thị trường, tăng trưởng bao trùm và thịnh vượng',
            colB: 'Xóa bỏ rào cản phân biệt đối xử, bảo đảm thương mại tự do và công bằng',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      calloutBlock(
        'wto07-collapsible',
        'Mặt trái và thách thức sau khi gia nhập WTO: bài học kinh tế vĩ mô',
        '<p>Bên cạnh những thành tựu tăng trưởng xuất khẩu và thu hút đầu tư vượt bậc, giai đoạn ngay sau năm 2007 cũng bộc lộ rõ tính hai mặt của hội nhập sâu:</p><ul><li><strong>Cú sốc vĩ mô 2008 – 2011:</strong> Dòng vốn ngoại đổ vào ồ ạt kết hợp với cuộc khủng hoảng tài chính toàn cầu năm 2008 từng gây áp lực lạm phát cao, thâm hụt thương mại và bất ổn thị trường bất động sản – tài chính trong nước.</li><li><strong>Sức ép cạnh tranh:</strong> Nhiều doanh nghiệp nội địa quy mô nhỏ gặp khó khăn trước hàng nhập khẩu giá rẻ, dịch vụ tài chính – bán lẻ ngoại và các vụ kiện chống bán phá giá (thủy sản, da giày, thép).</li><li><strong>Giá trị gia tăng còn thấp:</strong> Nền kinh tế tham gia sâu vào khâu gia công, lắp ráp nhưng còn phụ thuộc nguyên phụ liệu nhập khẩu, đặt ra yêu cầu nâng cấp công nghiệp hỗ trợ và nguồn nhân lực chất lượng cao.</li></ul><p>Những bài học này giúp Việt Nam tiếp cận thận trọng, chủ động và thực chất hơn khi đàm phán các hiệp định thương mại tự do thế hệ mới sau năm 2015 như <strong>CPTPP, EVFTA và RCEP</strong>.</p>',
        CalloutVariant.WARNING,
        CalloutBoxStyle.LEFT_ACCENT,
        { collapsible: true },
      ),

      quoteBlock(
        'wto07-quote',
        '“Gia nhập WTO là bước khởi đầu của một chặng đường hội nhập đầy cơ hội nhưng cũng lắm thách thức; thành công hay không tùy thuộc vào nội lực cải cách của chính chúng ta.”',
        'Tổng kết tiến trình hội nhập kinh tế quốc tế (2007)',
        'Nhận định xuyên suốt của giới kinh tế và hoạch định chính sách Việt Nam khi chính thức trở thành thành viên thứ 150 của WTO.',
      ),

      calloutBlock(
        'wto07-closing',
        'Tác động dài hạn đối với vị thế kinh tế Việt Nam',
        '<p>Nhờ đặt nền móng vững chắc từ <strong>APEC (1998)</strong> và <strong>WTO (2007)</strong>, kim ngạch xuất nhập khẩu của Việt Nam đã tăng gấp nhiều lần, đưa Việt Nam vươn lên nằm trong nhóm 20 nền kinh tế có quy mô thương mại hàng đầu thế giới. Bài học quan trọng nhất từ thập niên hội nhập này là mở cửa chỉ phát huy tối đa hiệu quả khi đi đôi với <strong>cải cách thể chế trong nước</strong> và nâng cao năng lực tự chủ của doanh nghiệp Việt.</p>',
        CalloutVariant.SUCCESS,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 3).url,
            caption: safeImg(imgs, 3).caption,
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      dividerBlock('wto07-div'),

      faqBlock('wto07-faq', 'Câu hỏi thường gặp về mốc APEC (1998) và WTO (2007)', [
        {
          id: 'wto07-faq-1',
          question: 'Việt Nam đã đăng cai Năm APEC những lần nào?',
          answer:
            'Tính đến nay, Việt Nam đã hai lần đăng cai thành công Năm APEC vào năm 2006 tại Hà Nội và năm 2017 tại Đà Nẵng (được giao đăng cai tiếp vào năm 2027).',
        },
        {
          id: 'wto07-faq-2',
          question: 'Vì sao quá trình đàm phán gia nhập WTO kéo dài gần 12 năm?',
          answer:
            'Do WTO có cơ chế cam kết ràng buộc pháp lý chặt chẽ. Việt Nam phải đàm phán song phương với 28 đối tác có yêu cầu, trải qua 14 phiên đa phương và sửa đổi đồng bộ hệ thống luật pháp kinh tế, tài chính, sở hữu trí tuệ.',
        },
        {
          id: 'wto07-faq-3',
          question: 'Điểm khác nhau cốt lõi giữa APEC và WTO là gì?',
          answer:
            'APEC là diễn đàn hợp tác tự nguyện, đồng thuận và không ràng buộc pháp lý; còn WTO là tổ chức thương mại toàn cầu có quy định bắt buộc và cơ chế giải quyết tranh chấp ràng buộc các thành viên.',
        },
        {
          id: 'wto07-faq-4',
          question: 'Hiệp định Thương mại Song phương Việt – Mỹ (BTA, 2000) hỗ trợ gì cho WTO?',
          answer:
            'BTA chứa nhiều điều khoản tiếp cận chuẩn mực WTO, giúp Việt Nam làm quen với nghĩa vụ minh bạch hóa, mở cửa dịch vụ và tạo đột phá xuất khẩu vào thị trường Hoa Kỳ trước khi gia nhập WTO năm 2007.',
        },
      ]),

      quizBlock(
        'wto07-quiz',
        'Việt Nam chính thức trở thành thành viên thứ bao nhiêu của Tổ chức Thương mại Thế giới (WTO) vào ngày 11/1/2007?',
        [
          { id: 'wto07-q1', text: 'Thành viên thứ 21', isCorrect: false },
          { id: 'wto07-q2', text: 'Thành viên thứ 149', isCorrect: false },
          { id: 'wto07-q3', text: 'Thành viên thứ 150', isCorrect: true },
          { id: 'wto07-q4', text: 'Thành viên thứ 155', isCorrect: false },
        ],
        'Ngày 11/1/2007, Việt Nam chính thức trở thành thành viên thứ 150 của WTO. (Con số 21 là thứ tự thành viên APEC năm 1998, còn 149 là thứ tự thành viên Liên hợp quốc năm 1977.)',
      ),
    ],
  };
}

/**
 * BÀI 5: Hiến pháp 2013 và sự kiện Hải Dương 981 (2014)
 * Bố cục: MEDIA_LEAD_7_5 + WRAP_LEFT (CAROUSEL/MUSEUM) + THREE_COLUMNS
 *       + TIMELINE (VERTICAL / MUSEUM_SPLIT) + GALLERY (STRIP/MUSEUM)
 *       + COMPARISON_TABLE + SYMMETRIC_6_6 (QUOTE + CALLOUT WARNING)
 *       + CALLOUT collapsible + CALLOUT media RIGHT + FAQ + QUIZ
 */
function buildConstitution2013Hd981Article(
  verifiedImages: Record<string, VerifiedImageEntry[]>,
): FlagshipArticleInput {
  const slug = 'hien-phap-2013-va-su-kien-hai-duong-981-2014';
  const imgs = pickArticleImages(verifiedImages, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Hiến pháp năm 2013 và sự kiện giàn khoan Hải Dương 981 (2014)',
    summary:
      'Giai đoạn 2013 – 2014 đánh dấu hai thử thách và bước tiến lớn của Nhà nước Việt Nam hiện đại: Quốc hội khóa XIII thông qua Hiến pháp năm 2013 (đề cao quyền con người và kiểm soát quyền lực nhà nước) và Việt Nam kiên quyết, kiên trì bảo vệ chủ quyền biển đảo bằng biện pháp hòa bình trong sự kiện Hải Dương 981 (5 – 7/2014).',
    categorySlug: 'chinh-quyen-hien-dai',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    dateText: '2013 – 2014',
    startYear: 2013,
    endYear: 2014,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Hiến pháp năm 2013',
        'Sự kiện giàn khoan Hải Dương 981 (2014)',
        'Chủ quyền biển đảo và UNCLOS 1982',
        'Nhà nước pháp quyền Việt Nam 2013',
      ],
      sources: [
        'Quốc hội nước CHXHCN Việt Nam (2013), Hiến pháp nước Cộng hòa Xã hội Chủ nghĩa Việt Nam năm 2013 (thông qua ngày 28/11/2013), NXB Chính trị Quốc gia Sự thật.',
        'Ủy ban Biên giới Quốc gia – Bộ Ngoại giao (2014), Hồ sơ pháp lý về chủ quyền, quyền chủ quyền và quyền tài phán của Việt Nam tại Biển Đông theo UNCLOS 1982.',
        'Liên hợp quốc (1982), Công ước Liên hợp quốc về Luật Biển (UNCLOS 1982).',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'hp13-row-intro',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          textBlock(
            'hp13-lead',
            '<p>Trong lịch sử Việt Nam đầu thế kỷ XXI, hai năm <strong>2013 – 2014</strong> ghi dấu hai sự kiện có ý nghĩa bổ trợ sâu sắc trên cả hai phương diện <em>đối nội</em> và <em>đối ngoại</em>: xây dựng Nhà nước pháp quyền hiện đại từ bên trong và bảo vệ vững chắc chủ quyền lãnh hải từ bên ngoài.</p><p>Ngày <strong>28/11/2013</strong>, Quốc hội khóa XIII thông qua <strong>Hiến pháp năm 2013</strong> — bản Hiến pháp thứ năm của nước Việt Nam độc lập, đặt quyền con người và cơ chế kiểm soát quyền lực nhà nước vào vị trí trung tâm. Chỉ nửa năm sau, khi giàn khoan <strong>Hải Dương 981</strong> xâm phạm vùng đặc quyền kinh tế và thềm lục địa Việt Nam (tháng 5 – 7/2014), chính tinh thần thượng tôn Hiến pháp và luật pháp quốc tế đã định hình bản lĩnh đấu tranh hòa bình, pháp lý và ngoại giao của Việt Nam.</p>',
          ),
          calloutBlock(
            'hp13-quick',
            'Hồ sơ tóm tắt',
            '<ul><li><strong>Hiến pháp 2013:</strong> Thông qua 28/11/2013 (486/488 đại biểu có mặt tán thành); hiệu lực 1/1/2014; gồm 11 chương, 120 điều</li><li><strong>Sự kiện Hải Dương 981:</strong> Từ 2/5/2014 đến 15/7/2014 tại vùng biển phía Nam đảo Tri Tôn (Hoàng Sa), nằm trong EEZ Việt Nam</li><li><strong>Cơ sở pháp lý quốc tế:</strong> Công ước Liên hợp quốc về Luật Biển (UNCLOS 1982)</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          singleImageBlock('hp13-hero-img', {
            url: cover.url,
            title: cover.title,
            caption: cover.caption,
            credit: cover.credit,
            yearLabel: cover.yearLabel ?? '2013–2014',
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        { frameStyle: RowFrameStyle.NONE, verticalAlign: RowVerticalAlign.CENTER },
      ),

      headingBlock('hp13-h-const', 2, '1. Hiến pháp năm 2013: Bước tiến về thể chế pháp quyền và quyền con người'),
      sectionRowWrap(
        'hp13-wrap-left',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('hp13-mini-carousel', {
            title: 'Quốc hội & Biển đảo Việt Nam',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hình ảnh tư liệu về cơ quan lập pháp, pháp quyền và bảo vệ chủ quyền biển đảo.',
            items: toGalleryItems('hp13-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'hp13-const-prose',
            '<p>Kể từ Hiến pháp năm 1946 do Chủ tịch Hồ Chí Minh chỉ đạo soạn thảo, hệ thống lập hiến Việt Nam đã trải qua các bản Hiến pháp năm 1959, 1980 và 1992 (sửa đổi, bổ sung năm 2001). Sau hơn hai thập kỷ Đổi Mới và bảy năm gia nhập WTO, thực tiễn phát triển kinh tế thị trường, chuyển đổi bộ máy nhà nước và hội nhập quốc tế sâu rộng đặt ra đòi hỏi phải nâng cấp đạo luật gốc cho phù hợp với chuẩn mực quản trị hiện đại. Quá trình soạn thảo Dự thảo sửa đổi Hiến pháp năm 1992 đã tổ chức lấy ý kiến nhân dân rộng rãi trong nước và kiều bào ở nước ngoài vào đầu năm 2013, thu hút hàng triệu lượt đóng góp.</p><p>Ngày <strong>28/11/2013</strong>, tại Kỳ họp thứ 6 Quốc hội khóa XIII, <strong>Hiến pháp năm 2013</strong> được thông qua với tỷ lệ 486/488 đại biểu có mặt tán thành (đạt 99,59% đại biểu có mặt), chính thức có hiệu lực từ ngày <strong>1/1/2014</strong>. Với kết cấu <strong>11 chương và 120 điều</strong> (giảm 1 chương và 27 điều so với Hiến pháp 1992), bản Hiến pháp mới cô đọng, chặt chẽ và mang tính ổn định pháp lý cao hơn.</p><p>Điểm nhấn nổi bật mang tính đột phá là lần đầu tiên <strong>“Quyền con người, quyền và nghĩa vụ cơ bản của công dân”</strong> được đưa lên ngay <strong>Chương II</strong> (trước các chương kinh tế và tổ chức bộ máy nhà nước). Hiến pháp khẳng định trách nhiệm của Nhà nước trong việc công nhận, tôn trọng, bảo vệ và bảo đảm quyền con người; đồng thời quy định nguyên tắc then chốt tại khoản 2 Điều 14: quyền con người, quyền công dân chỉ có thể bị hạn chế theo quy định của <em>luật</em> trong trường hợp cần thiết vì lý do quốc phòng, an ninh, trật tự an toàn xã hội, đạo đức xã hội và sức khỏe cộng đồng. Nguyên tắc này chấm dứt tình trạng hạn chế quyền bằng văn bản dưới luật thiếu minh bạch.</p><p>Về tổ chức bộ máy, Điều 2 Hiến pháp 2013 bổ sung nguyên tắc <strong>“kiểm soát quyền lực”</strong> bên cạnh “phân công, phối hợp” giữa các cơ quan lập pháp, hành pháp và tư pháp. Điều này khẳng định mọi quyền lực công đều phải chịu sự giám sát và giải trình trước nhân dân. Đặc biệt, Điều 1 khẳng định vững chắc: <em>“Nước Cộng hòa Xã hội Chủ nghĩa Việt Nam là một nước độc lập, có chủ quyền, thống nhất và toàn vẹn lãnh thổ, bao gồm đất liền, hải đảo, vùng biển và vùng trời”</em> — tạo nền tảng hiến định tối cao cho nhiệm vụ bảo vệ chủ quyền quốc gia trong tình hình mới.</p>',
          ),
        ],
        40,
      ),

      headingBlock('hp13-h-pillars', 2, '2. Ba điểm mới trụ cột của Hiến pháp năm 2013'),
      sectionRow3Col(
        'hp13-3col-pillars',
        [
          calloutBlock(
            'hp13-pillar-1',
            'Tôn trọng quyền con người',
            '<p>Đưa quyền con người, quyền công dân lên Chương II với 36 điều; phân biệt rõ quyền của <em>mọi người</em> và quyền của <em>công dân</em>; bổ sung quyền sống, quyền hiến mô tạng, quyền hưởng thụ văn hóa và sống trong môi trường trong lành.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'hp13-pillar-2',
            'Kiểm soát quyền lực nhà nước',
            '<p>Lần đầu tiên hiến định nguyên tắc kiểm soát quyền lực giữa lập pháp – hành pháp – tư pháp; thành lập hai thiết chế hiến định độc lập mới là <strong>Hội đồng Bầu cử Quốc gia</strong> và <strong>Kiểm toán Nhà nước</strong>.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'hp13-pillar-3',
            'Kinh tế & chủ quyền quốc gia',
            '<p>Khẳng định các thành phần kinh tế bình đẳng trước pháp luật, bảo vệ tài sản hợp pháp của cá nhân – tổ chức; nhấn mạnh toàn vẹn đất liền, hải đảo, vùng biển và vùng trời là bất khả xâm phạm.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('hp13-h-timeline', 2, '3. Dòng thời gian lập hiến 2013 và thử thách Biển Đông 2014'),
      timelineBlock(
        'hp13-timeline',
        'Từ thông qua Hiến pháp mới đến bảo vệ chủ quyền trên vùng đặc quyền kinh tế',
        'Bấm vào từng mốc để xem chi tiết bối cảnh lịch sử và ý nghĩa pháp lý.',
        [
          {
            id: 'hp13-n1',
            year: '1946 – 1992',
            dateLabel: '4 bản Hiến pháp trước',
            title: 'Truyền thống lập hiến Việt Nam',
            description: 'Các bản Hiến pháp 1946, 1959, 1980 và 1992 (sửa đổi 2001) phản ánh từng chặng đường giành độc lập, thống nhất và Đổi Mới.',
            locationName: 'Hà Nội',
            thumbnailUrl: safeImg(imgs, 0).url,
            detailContent:
              '<p>Mỗi bản Hiến pháp ra đời gắn liền với một bước ngoặt của dân tộc. Hiến pháp 2013 kế thừa tinh thần dân chủ của Hiến pháp 1946 và yêu cầu hội nhập của thời kỳ Đổi Mới toàn diện.</p>',
          },
          {
            id: 'hp13-n2',
            year: '2013',
            dateLabel: '28/11/2013',
            title: 'Thông qua Hiến pháp năm 2013',
            description: 'Quốc hội khóa XIII biểu quyết thông qua Hiến pháp mới gồm 11 chương, 120 điều với 486/488 đại biểu có mặt tán thành.',
            locationName: 'Nhà Quốc hội, Hà Nội',
            thumbnailUrl: safeImg(imgs, 1).url,
            detailContent:
              '<p>Sau gần hai năm soạn thảo và lấy ý kiến rộng rãi toàn dân, Hiến pháp 2013 chính thức thay thế Hiến pháp 1992, tạo hành lang pháp lý cho hàng loạt đạo luật quan trọng như Bộ luật Dân sự (2015), Bộ luật Hình sự (2015), Luật Tổ chức Chính phủ (2015).</p>',
          },
          {
            id: 'hp13-n3',
            year: '2014',
            dateLabel: '1/1/2014',
            title: 'Hiến pháp 2013 chính thức có hiệu lực',
            description: 'Khởi động giai đoạn thể chế hóa đồng bộ các quy định mới về quyền con người, chính quyền địa phương và kiểm soát quyền lực.',
            locationName: 'Toàn quốc',
            thumbnailUrl: safeImg(imgs, 2).url,
          },
          {
            id: 'hp13-n4',
            year: '2014',
            dateLabel: '2/5/2014',
            title: 'Sự kiện giàn khoan Hải Dương 981',
            description: 'Trung Quốc hạ đặt trái phép giàn khoan nước sâu Hải Dương 981 tại phía Nam đảo Tri Tôn, nằm sâu trong EEZ và thềm lục địa Việt Nam.',
            locationName: 'Biển Đông (EEZ Việt Nam)',
            thumbnailUrl: safeImg(imgs, 3).url,
            detailContent:
              '<p>Vị trí hạ đặt giàn khoan cách bờ biển đảo Lý Sơn (Quảng Ngãi) khoảng 120 hải lý, hoàn toàn nằm trong vùng đặc quyền kinh tế 200 hải lý và thềm lục địa của Việt Nam theo UNCLOS 1982. Lực lượng Cảnh sát biển và Kiểm ngư Việt Nam đã kiên trì thực thi pháp luật trên biển bằng phương thức hòa bình, tránh bị khiêu khích dẫn tới xung đột vũ trang.</p>',
          },
          {
            id: 'hp13-n5',
            year: '2014',
            dateLabel: '15/7/2014',
            title: 'Giàn khoan rút khỏi vùng biển Việt Nam',
            description: 'Sau 75 ngày căng thẳng với áp lực ngoại giao, pháp lý và thực địa, giàn khoan Hải Dương 981 được di chuyển khỏi khu vực.',
            locationName: 'Biển Đông',
            thumbnailUrl: safeImg(imgs, 0).url,
            detailContent:
              '<p>Sự kiện Hải Dương 981 để lại bài học sâu sắc về hiện đại hóa lực lượng thực thi pháp luật trên biển, kết hợp sức mạnh pháp lý quốc tế với giữ gìn ổn định an ninh – đầu tư trong nước.</p>',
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

      galleryBlock('hp13-gallery', {
        title: 'Dải ảnh bảo tàng: Thể chế pháp quyền và bảo vệ chủ quyền biển đảo',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bấm vào từng ảnh để xem chi tiết chú thích và nguồn tư liệu.',
        items: toGalleryItems('hp13', imgs),
      }),

      headingBlock('hp13-h-compare', 2, '4. Đối chiếu Hiến pháp năm 1992 (sửa đổi 2001) và Hiến pháp năm 2013'),
      comparisonTableBlock(
        'hp13-compare',
        'Những điểm đổi mới cốt lõi của Hiến pháp năm 2013 so với Hiến pháp năm 1992',
        'Hiến pháp 1992 (sửa đổi 2001)',
        'Hiến pháp 2013',
        [
          {
            criteria: 'Kết cấu văn bản',
            colA: '12 chương, 147 điều',
            colB: '11 chương, 120 điều (cô đọng, ổn định hơn)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Vị trí quyền con người',
            colA: 'Chương V (sau các chương kinh tế, văn hóa, an ninh)',
            colB: 'Đưa lên ngay Chương II (sau Chế độ chính trị), tách rõ quyền con người và công dân',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cơ chế hạn chế quyền',
            colA: 'Chưa quy định rõ nguyên tắc phải do đạo luật quy định',
            colB: 'Chỉ có thể hạn chế theo quy định của luật trong trường hợp thật sự cần thiết (Điều 14)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quyền lực nhà nước',
            colA: 'Thống nhất, phân công và phối hợp',
            colB: 'Thống nhất, phân công, phối hợp và bổ sung “kiểm soát quyền lực”',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Thiết chế hiến định độc lập',
            colA: 'Chưa ghi nhận Hội đồng Bầu cử Quốc gia và Kiểm toán Nhà nước trong Hiến pháp',
            colB: 'Lần đầu hiến định cả hai thiết chế tại Chương X',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      sectionRow2Col(
        'hp13-sym-quote-law',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          quoteBlock(
            'hp13-quote',
            '“Việt Nam kiên quyết bảo vệ chủ quyền, quyền chủ quyền và quyền tài phán chính đáng của mình bằng các biện pháp hòa bình, trên cơ sở luật pháp quốc tế.”',
            'Lập trường ngoại giao Việt Nam (5/2014)',
            'Khẳng định nhất quán của Nhà nước Việt Nam trong sự kiện giàn khoan Hải Dương 981 năm 2014.',
          ),
        ],
        [
          calloutBlock(
            'hp13-unclos',
            'Cơ sở pháp lý quốc tế: UNCLOS 1982',
            '<p>Theo <strong>Công ước Liên hợp quốc về Luật Biển năm 1982</strong> mà cả Việt Nam và Trung Quốc đều là thành viên, quốc gia ven biển có <strong>vùng đặc quyền kinh tế (EEZ)</strong> rộng 200 hải lý tính từ đường cơ sở và thềm lục địa tự nhiên. Mọi hoạt động thăm dò, khoan khai thác dầu khí của nước ngoài trong vùng biển này khi chưa có sự đồng ý của Việt Nam đều vi phạm quyền chủ quyền và quyền tài phán quốc gia.</p>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, verticalAlign: RowVerticalAlign.STRETCH },
      ),

      calloutBlock(
        'hp13-collapsible',
        'Phân tích sâu: Diễn biến và bài học từ sự kiện Hải Dương 981 (5 – 7/2014)',
        '<p>Từ ngày <strong>2/5 đến 15/7/2014</strong>, việc hạ đặt giàn khoan Hải Dương 981 kèm hàng chục tàu hộ tống tại vùng biển Việt Nam đã tạo ra một trong những cuộc khủng hoảng nghiêm trọng nhất trên Biển Đông kể từ sau năm 1988. Chiến lược ứng phó của Việt Nam dựa trên bốn mũi nhọn đồng bộ:</p><ul><li><strong>Thực địa hòa bình:</strong> Lực lượng Cảnh sát biển và Kiểm ngư Việt Nam giữ vững hiện diện, phát loa tuyên truyền pháp lý, kiên trì không nổ súng bất chấp nhiều vụ đâm va, phun vòi rồng làm hư hại tàu và ngư dân bị thương.</li><li><strong>Đấu tranh ngoại giao & công luận:</strong> Gửi công hàm phản đối lên Liên hợp quốc, vận động sự lên tiếng ủng hộ tôn trọng luật pháp quốc tế từ ASEAN, G7, Hoa Kỳ, Nhật Bản và EU; tổ chức họp báo quốc tế cung cấp bằng chứng khách quan.</li><li><strong>Giữ vững ổn định trong nước:</strong> Trước làn sóng phẫn nộ của dư luận dẫn tới một số vụ việc quá khích tự phát phá hoại nhà xưởng tại Bình Dương, Đồng Nai, Hà Tĩnh giữa tháng 5/2014, chính quyền đã nhanh chóng kiểm soát trật tự, bảo vệ an toàn cho doanh nghiệp nước ngoài và giữ vững hình ảnh điểm đến đầu tư ổn định.</li></ul>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        { collapsible: true },
      ),

      calloutBlock(
        'hp13-closing',
        'Sự gắn kết giữa nội lực pháp quyền và bảo vệ chủ quyền',
        '<p>Hai sự kiện 2013 – 2014 cho thấy sức mạnh bền vững của một quốc gia hiện đại không chỉ đến từ kinh tế hay quốc phòng mà còn từ <strong>tính chính danh pháp lý</strong>. Một bản Hiến pháp tôn trọng quyền con người và minh bạch quyền lực củng cố đồng thuận xã hội bên trong, còn việc kiên trì thượng tôn <em>luật pháp quốc tế</em> giúp Việt Nam tranh thủ sự ủng hộ rộng rãi của cộng đồng thế giới khi bảo vệ chủ quyền biển đảo thiêng liêng.</p>',
        CalloutVariant.SUCCESS,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 2).url,
            caption: safeImg(imgs, 2).caption,
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      dividerBlock('hp13-div'),

      faqBlock('hp13-faq', 'Câu hỏi thường gặp về Hiến pháp 2013 và sự kiện Hải Dương 981', [
        {
          id: 'hp13-faq-1',
          question: 'Hiến pháp 2013 là bản Hiến pháp thứ mấy của nước Việt Nam độc lập?',
          answer:
            'Hiến pháp 2013 là bản Hiến pháp thứ năm trong lịch sử lập hiến Việt Nam, sau các bản Hiến pháp năm 1946, 1959, 1980 và 1992 (sửa đổi năm 2001).',
        },
        {
          id: 'hp13-faq-2',
          question: 'Điểm mới quan trọng nhất của Chương II Hiến pháp 2013 là gì?',
          answer:
            'Chương II lần đầu tiên đặt quyền con người và quyền công dân lên ngay sau Chế độ chính trị, đồng thời khẳng định việc hạn chế các quyền này chỉ có thể do đạo luật quy định khi thật sự cần thiết (Điều 14).',
        },
        {
          id: 'hp13-faq-3',
          question: 'Việt Nam dựa vào cơ sở pháp lý quốc tế nào trong sự kiện Hải Dương 981?',
          answer:
            'Việt Nam căn cứ chủ yếu vào Công ước Liên hợp quốc về Luật Biển năm 1982 (UNCLOS 1982) và Tuyên bố về ứng xử của các bên ở Biển Đông (DOC, 2002) để khẳng định hoạt động hạ đặt giàn khoan là vi phạm quyền chủ quyền và quyền tài phán.',
        },
        {
          id: 'hp13-faq-4',
          question: 'Tại sao Việt Nam kiên trì dùng biện pháp hòa bình trong sự kiện 2014?',
          answer:
            'Vì sử dụng biện pháp hòa bình và pháp lý giúp tránh xung đột vũ trang gây thiệt hại lớn cho phát triển đất nước, bảo toàn môi trường hòa bình khu vực và tranh thủ tối đa sự ủng hộ chính nghĩa của cộng đồng quốc tế.',
        },
      ]),

      quizBlock(
        'hp13-quiz',
        'So với Hiến pháp năm 1992, Hiến pháp năm 2013 bổ sung nguyên tắc quan trọng nào trong tổ chức và vận hành quyền lực nhà nước?',
        [
          {
            id: 'hp13-q1',
            text: 'Chuyển sang mô hình tam quyền phân lập tuyệt đối',
            isCorrect: false,
          },
          {
            id: 'hp13-q2',
            text: 'Bổ sung nguyên tắc kiểm soát quyền lực giữa các cơ quan lập pháp, hành pháp và tư pháp',
            isCorrect: true,
          },
          {
            id: 'hp13-q3',
            text: 'Bãi bỏ vai trò giám sát tối cao của Quốc hội',
            isCorrect: false,
          },
          {
            id: 'hp13-q4',
            text: 'Chuyển quyền ban hành đạo luật sang cho Chính phủ',
            isCorrect: false,
          },
        ],
        'Điều 2 Hiến pháp năm 2013 giữ vững nguyên tắc quyền lực nhà nước là thống nhất, có sự phân công, phối hợp và lần đầu tiên bổ sung nguyên tắc “kiểm soát” giữa các cơ quan thực hiện các quyền lập pháp, hành pháp và tư pháp.',
      ),
    ],
  };
}

/**
 * BÀI 6: Việt Nam vượt qua đại dịch COVID-19 và cải cách hành chính 2025
 * Bố cục: MAGAZINE_4_8 + WRAP_RIGHT (SINGLE/MUSEUM) + THREE_COLUMNS
 *       + TIMELINE (VERTICAL / CHRONO_MINIMAL) + GALLERY (GRID/MUSEUM)
 *       + COMPARISON_TABLE + QUOTE + CALLOUT collapsible + CALLOUT media LEFT + FAQ + QUIZ
 */
function buildCovidReform2025Article(
  verifiedImages: Record<string, VerifiedImageEntry[]>,
): FlagshipArticleInput {
  const slug = 'viet-nam-vuot-qua-covid-19-va-cai-cach-hanh-chinh-2025';
  const imgs = pickArticleImages(verifiedImages, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Việt Nam vượt qua đại dịch COVID-19 và cuộc cải cách tinh gọn bộ máy năm 2025',
    summary:
      'Từ năm 2020 đến năm 2025, Việt Nam trải qua hai chuyển đổi mang tầm lịch sử: bản lĩnh kiểm soát đại dịch COVID-19, phục hồi tăng trưởng và đẩy mạnh chuyển đổi số; tiếp nối là cuộc cách mạng tinh gọn bộ máy năm 2025 — sắp xếp còn 17 bộ, cơ quan ngang bộ, 34 đơn vị hành chính cấp tỉnh và vận hành mô hình chính quyền địa phương 2 cấp từ ngày 1/7/2025.',
    categorySlug: 'chinh-quyen-hien-dai',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    dateText: '2020 – 2025',
    startYear: 2020,
    endYear: 2025,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Việt Nam chống dịch COVID-19 (2020–2022)',
        'Nghị quyết 128/NQ-CP',
        'Cải cách hành chính tinh gọn bộ máy 2025',
        'Chính quyền địa phương 2 cấp 1/7/2025',
      ],
      sources: [
        'Chính phủ nước CHXHCN Việt Nam (2021), Nghị quyết số 128/NQ-CP ngày 11/10/2021 về “Thích ứng an toàn, linh hoạt, kiểm soát hiệu quả dịch COVID-19”.',
        'Tổng cục Thống kê Việt Nam, Niên giám thống kê và báo cáo tình hình kinh tế – xã hội các năm 2020, 2021 và 2022.',
        'Ban Chấp hành Trung ương Đảng & Quốc hội khóa XV (2025), Các nghị quyết về tổng kết Nghị quyết 18-NQ/TW, sắp xếp bộ máy Chính phủ, đơn vị hành chính cấp tỉnh và mô hình chính quyền địa phương 2 cấp.',
        'Văn phòng Chính phủ (2021 – 2025), Chương trình tổng thể cải cách hành chính nhà nước giai đoạn 2021 – 2030 và Đề án 06 về chuyển đổi số quốc gia.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'cv25-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'cv25-profile',
            'Hồ sơ giai đoạn 2020 – 2025',
            '<ul><li><strong>Ca COVID-19 đầu tiên:</strong> 23/1/2020</li><li><strong>Bước ngoặt thích ứng:</strong> Nghị quyết 128/NQ-CP (11/10/2021)</li><li><strong>Phục hồi kinh tế:</strong> GDP tăng 2,91% (2020), 2,58% (2021), 8,02% (2022)</li><li><strong>Tinh gọn Trung ương (2025):</strong> Từ 22 xuống còn 17 bộ, cơ quan ngang bộ</li><li><strong>Địa phương (1/7/2025):</strong> 34 đơn vị cấp tỉnh, mô hình chính quyền 2 cấp</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'cv25-lead',
            '<p>Giai đoạn <strong>2020 – 2025</strong> đặt ra cho Việt Nam những phép thử khắc nghiệt chưa từng có kể từ sau Đổi Mới. Nửa đầu giai đoạn (2020 – 2022), đại dịch <strong>COVID-19</strong> làm đứt gãy chuỗi cung ứng toàn cầu, thử thách sức chịu đựng của hệ thống y tế, an sinh xã hội và quản trị khủng hoảng quốc gia.</p><p>Bước sang nửa sau giai đoạn (2023 – 2025), từ đà phục hồi kinh tế và thành quả chuyển đổi số thời hậu dịch, Việt Nam đã thực hiện một quyết sách mang tính cải cách thể chế sâu rộng nhất trong nhiều thập kỷ: <strong>tinh gọn bộ máy Chính phủ, sắp xếp lại từ 63 xuống 34 đơn vị hành chính cấp tỉnh và vận hành mô hình chính quyền địa phương 2 cấp kể từ ngày 1/7/2025</strong>.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('cv25-h-covid', 2, '1. Bản lĩnh vượt qua đại dịch COVID-19 và ngoại giao vắc-xin (2020 – 2023)'),
      sectionRowWrap(
        'cv25-wrap-right',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('cv25-wrap-img', {
            url: safeImg(imgs, 1).url,
            title: safeImg(imgs, 1).title,
            caption: safeImg(imgs, 1).caption,
            credit: safeImg(imgs, 1).credit,
            yearLabel: safeImg(imgs, 1).yearLabel ?? '2020–2025',
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'cv25-covid-prose',
            '<p>Kể từ khi ghi nhận ca mắc đầu tiên ngày <strong>23/1/2020</strong>, đại dịch COVID-19 nhanh chóng lan rộng toàn cầu. Trong năm 2020 và đầu năm 2021, khi chưa có vắc-xin đặc hiệu, Việt Nam lựa chọn chiến lược phòng dịch chủ động với năm khâu <em>“ngăn chặn, phát hiện, cách ly, khoanh vùng, dập dịch”</em> kết hợp huy động sức mạnh cộng đồng. Cách làm quyết liệt giúp Việt Nam giữ vững an toàn trong nhiều tháng đầu, đồng thời đảm nhiệm thành công vai trò <strong>Chủ tịch ASEAN 2020</strong> với chủ đề “Gắn kết và Chủ động thích ứng”. Nền kinh tế là một trong số ít quốc gia giữ được tăng trưởng GDP dương đạt <strong>2,91% năm 2020</strong>.</p><p>Tuy nhiên, từ cuối tháng 4/2021, sự xuất hiện của <strong>biến thể Delta</strong> có tốc độ lây lan rất nhanh đã tạo nên đợt bùng phát nghiêm trọng nhất, đặc biệt tại TP. Hồ Chí Minh và các tỉnh công nghiệp trọng điểm phía Nam. Trong bối cảnh hệ thống y tế đối mặt sức ép quá tải và nhiều hộ lao động mất sinh kế, cả nước đã dồn tổng lực chi viện nhân lực y tế, quân đội, công an và thiện nguyện hướng về miền Nam. Song song đó, Việt Nam triển khai chiến dịch <strong>“ngoại giao vắc-xin”</strong> chưa từng có: vừa đàm phán mua sắm, vừa huy động nguồn hỗ trợ qua cơ chế COVAX và viện trợ song phương từ hàng chục quốc gia, biến Việt Nam từ nước tiếp cận vắc-xin muộn trở thành một trong những quốc gia có tỷ lệ bao phủ vắc-xin cao trên thế giới cuối năm 2021 – đầu năm 2022.</p><p>Khi độ phủ vắc-xin đạt ngưỡng an toàn và kinh nghiệm điều trị được cải thiện, ngày <strong>11/10/2021</strong>, Chính phủ ban hành <strong>Nghị quyết số 128/NQ-CP</strong>, chính thức chuyển từ chiến lược “Zero COVID” sang <strong>“Thích ứng an toàn, linh hoạt, kiểm soát hiệu quả dịch COVID-19”</strong>. Quyết sách kịp thời này tháo gỡ nút thắt lưu thông hàng hóa, khôi phục nhà máy và mở lại du lịch quốc tế hoàn toàn từ ngày 15/3/2022. Kết quả là nền kinh tế bật tăng mạnh mẽ với tốc độ tăng trưởng <strong>GDP năm 2022 đạt 8,02%</strong> (sau mức tăng 2,58% năm 2021). Đến tháng 10/2023, Việt Nam chính thức chuyển COVID-19 từ bệnh truyền nhiễm nhóm A sang nhóm B, khép lại giai đoạn ứng phó khẩn cấp kéo dài gần bốn năm.</p>',
          ),
        ],
        38,
      ),

      headingBlock('cv25-h-pillars', 2, '2. Ba trụ cột chuyển đổi giai đoạn 2020 – 2025'),
      sectionRow3Col(
        'cv25-3col-pillars',
        [
          calloutBlock(
            'cv25-pillar-1',
            'Y tế & an sinh xã hội',
            '<p>Tổ chức chiến dịch tiêm chủng miễn phí lớn nhất lịch sử, rút ra bài học quý về nâng cao năng lực y tế dự phòng, y tế cơ sở và xây dựng lưới an sinh xã hội linh hoạt cho người lao động phi chính thức.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'cv25-pillar-2',
            'Chuyển đổi số quốc gia',
            '<p>Đại dịch thúc đẩy bùng nổ thanh toán không tiền mặt, dịch vụ công trực tuyến và triển khai <strong>Đề án 06</strong> gắn với Cơ sở dữ liệu quốc gia về dân cư và ứng dụng định danh điện tử <strong>VNeID</strong>.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'cv25-pillar-3',
            'Tinh gọn bộ máy 2025',
            '<p>Thực hiện Nghị quyết 18-NQ/TW với phương châm <strong>“Tinh – Gọn – Mạnh – Hiệu năng – Hiệu lực – Hiệu quả”</strong>, cắt giảm tầng nấc trung gian, đẩy mạnh phân cấp và mở rộng không gian phát triển vùng.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('cv25-h-timeline', 2, '3. Dòng thời gian từ ứng phó đại dịch đến cải cách hành chính 2025'),
      timelineBlock(
        'cv25-timeline',
        'Hành trình vượt khủng hoảng và tái cấu trúc bộ máy nhà nước (2020 – 2025)',
        'Những quyết sách bước ngoặt định hình năng lực quản trị quốc gia Việt Nam thập niên 2020.',
        [
          {
            id: 'cv25-n1',
            year: '2020',
            dateLabel: '1/2020 – 4/2020',
            title: 'Khởi phát đại dịch & giữ vững tăng trưởng',
            description: 'Ghi nhận ca bệnh đầu tiên ngày 23/1/2020; áp dụng giãn cách xã hội toàn quốc theo Chỉ thị 16 tháng 4/2020; GDP cả năm đạt 2,91%.',
            locationName: 'Toàn quốc',
          },
          {
            id: 'cv25-n2',
            year: '2021',
            dateLabel: '4 – 9/2021',
            title: 'Đợt dịch Delta & Ngoại giao vắc-xin',
            description: 'Chiến dịch chi viện y tế – an sinh quy mô lớn cho TP. Hồ Chí Minh và các tỉnh phía Nam; đẩy mạnh ngoại giao và tiêm chủng vắc-xin toàn dân.',
            locationName: 'TP. Hồ Chí Minh & toàn quốc',
          },
          {
            id: 'cv25-n3',
            year: '2021',
            dateLabel: '11/10/2021',
            title: 'Nghị quyết 128/NQ-CP',
            description: 'Bước ngoặt chuyển từ “Zero COVID” sang “Thích ứng an toàn, linh hoạt, kiểm soát hiệu quả dịch”, từng bước mở cửa lại kinh tế.',
            locationName: 'Hà Nội',
          },
          {
            id: 'cv25-n4',
            year: '2022 – 2023',
            dateLabel: '3/2022 – 10/2023',
            title: 'Phục hồi mạnh mẽ & bình thường mới',
            description: 'Mở cửa du lịch quốc tế (15/3/2022); GDP năm 2022 tăng 8,02%; tháng 10/2023 chuyển COVID-19 sang bệnh truyền nhiễm nhóm B.',
            locationName: 'Toàn quốc',
          },
          {
            id: 'cv25-n5',
            year: '2025',
            dateLabel: 'Đầu năm 2025',
            title: 'Tinh gọn cơ cấu tổ chức Chính phủ',
            description: 'Sắp xếp bộ máy trung ương theo hướng đa ngành, đa lĩnh vực: giảm từ 22 xuống còn 17 bộ và cơ quan ngang bộ; giảm từ 8 xuống 5 cơ quan thuộc Chính phủ.',
            locationName: 'Hà Nội',
          },
          {
            id: 'cv25-n6',
            year: '2025',
            dateLabel: '1/7/2025',
            title: '34 tỉnh thành & chính quyền địa phương 2 cấp',
            description: 'Sắp xếp từ 63 xuống còn 34 đơn vị hành chính cấp tỉnh (11 giữ nguyên, 52 hợp nhất) và chính thức vận hành chính quyền 2 cấp (cấp tỉnh và cấp xã), kết thúc hoạt động cấp huyện.',
            locationName: '63 → 34 tỉnh, thành phố',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showLocation: true,
        },
      ),

      galleryBlock('cv25-gallery', {
        title: 'Lưới bảo tàng: Hình ảnh giai đoạn 2020 – 2025 của Việt Nam',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bấm vào từng ảnh để xem chi tiết chú thích và nguồn tư liệu.',
        items: toGalleryItems('cv25', imgs),
      }),

      headingBlock('cv25-h-compare', 2, '4. Tái cấu trúc bộ máy hành chính: trước và từ năm 2025'),
      textBlock(
        'cv25-reform-prose',
        '<p>Bước vào năm 2025, yêu cầu bứt phá năng suất lao động và giảm chi phí tuân thủ đặt ra đòi hỏi cấp thiết phải khắc phục tình trạng bộ máy hành chính cồng kềnh, chồng chéo chức năng và chi thường xuyên chiếm tỷ trọng lớn trong ngân sách. Triển khai tổng kết Nghị quyết số 18-NQ/TW (ban hành năm 2017), Trung ương và Quốc hội đã thông qua cuộc cải cách tổ chức bộ máy quy mô sâu rộng nhất kể từ năm 1945.</p><p>Ở <strong>cấp Trung ương</strong>, bộ máy Chính phủ được hợp nhất theo hướng quản lý đa ngành, đa lĩnh vực, giảm từ <strong>22 đầu mối xuống còn 17 bộ và cơ quan ngang bộ</strong> (gồm 14 bộ và 3 cơ quan ngang bộ: Văn phòng Chính phủ, Thanh tra Chính phủ, Ngân hàng Nhà nước), giảm cơ quan thuộc Chính phủ từ 8 xuống 5 và xóa bỏ phần lớn mô hình tổng cục trung gian. Ở <strong>cấp địa phương</strong>, cả nước sắp xếp lại từ <strong>63 xuống còn 34 đơn vị hành chính cấp tỉnh</strong> (giữ nguyên 11 địa phương đạt chuẩn hoặc đặc thù và sáp nhập 52 tỉnh, thành còn lại) để mở rộng không gian liên kết vùng, cảng biển, hạ tầng và nguồn lực đầu tư. Đồng thời, kể từ ngày <strong>1/7/2025</strong>, Việt Nam chính thức vận hành mô hình <strong>chính quyền địa phương 2 cấp</strong> (cấp tỉnh và cấp xã/phường/đặc khu), chấm dứt tầng nấc hành chính cấp huyện nhằm rút ngắn quy trình giải quyết thủ tục và đưa bộ máy công quyền sát dân hơn.</p>',
      ),

      comparisonTableBlock(
        'cv25-compare',
        'So sánh mô hình tổ chức hành chính nhà nước trước và sau cải cách năm 2025',
        'Trước cải cách 2025',
        'Sau cải cách (từ 1/7/2025)',
        [
          {
            criteria: 'Số bộ, cơ quan ngang bộ',
            colA: '22 đầu mối (18 bộ, 4 cơ quan ngang bộ)',
            colB: '17 đầu mối (14 bộ, 3 cơ quan ngang bộ)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Số cơ quan thuộc Chính phủ',
            colA: '8 cơ quan',
            colB: '5 cơ quan',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Số đơn vị hành chính cấp tỉnh',
            colA: '63 tỉnh, thành phố trực thuộc Trung ương',
            colB: '34 tỉnh, thành phố (11 giữ nguyên, 52 sắp xếp hợp nhất)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cấp chính quyền địa phương',
            colA: '3 cấp: cấp tỉnh – cấp huyện – cấp xã',
            colB: '2 cấp: cấp tỉnh và cấp xã (xã, phường, đặc khu); không tổ chức cấp huyện',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mục tiêu phục vụ',
            colA: 'Bảo đảm quản lý nhà nước và an ninh trật tự địa phương',
            colB: 'Tinh gọn, giảm trung gian, phân cấp mạnh gắn với số hóa phục vụ người dân – doanh nghiệp',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      quoteBlock(
        'cv25-quote',
        '“Xây dựng bộ máy nhà nước thật sự tinh, gọn, mạnh, hiệu năng, hiệu lực, hiệu quả là yêu cầu tất yếu để đất nước vững bước vào kỷ nguyên phát triển mới.”',
        'Tinh thần cải cách tinh gọn bộ máy năm 2025',
        'Mục tiêu xuyên suốt của đợt sắp xếp tổ chức bộ máy hệ thống chính trị theo Nghị quyết 18-NQ/TW trong năm 2025.',
      ),

      calloutBlock(
        'cv25-collapsible',
        'Thách thức chuyển tiếp và điều kiện thành công của cải cách 2025',
        '<p>Một cuộc cải cách lớn chạm tới biên chế, địa giới và thói quen quản lý luôn đi kèm nhiều bài toán thực tiễn đòi hỏi quản trị thận trọng:</p><ul><li><strong>Chuyển giao thủ tục & dữ liệu:</strong> Bảo đảm hồ sơ đất đai, hộ tịch, thuế và giấy phép doanh nghiệp được liên thông trên nền tảng số, không gây gián đoạn hay phiền hà cho người dân khi không còn cấp huyện.</li><li><strong>Cơ chế phân quyền & giám sát:</strong> Giao thêm thẩm quyền cho cấp xã, phường, đặc khu phải đi kèm năng lực cán bộ, nguồn lực ngân sách và công cụ giám sát minh bạch.</li><li><strong>Bố trí nhân sự & trụ sở:</strong> Thực hiện chính sách nhân văn, hợp lý đối với đội ngũ cán bộ, công chức dôi dư và chuyển đổi công năng hiệu quả các trụ sở công sau sáp nhập để tránh lãng phí tài sản nhà nước.</li></ul>',
        CalloutVariant.WARNING,
        CalloutBoxStyle.LEFT_ACCENT,
        { collapsible: true },
      ),

      calloutBlock(
        'cv25-closing',
        'Nhìn lại chặng đường 2020 – 2025 trong tiến trình lịch sử Đổi Mới',
        '<p>Nếu Đổi Mới năm 1986 giải phóng sức sản xuất khỏi cơ chế bao cấp, thì chặng đường <strong>2020 – 2025</strong> chứng minh năng lực tự làm mới của thể chế Việt Nam trước những biến động toàn cầu. Từ bản lĩnh vượt đại dịch COVID-19 đến quyết tâm tái cấu trúc bộ máy hành chính năm 2025, xuyên suốt vẫn là tư duy lấy <strong>người dân và hiệu quả phát triển bền vững</strong> làm trung tâm.</p>',
        CalloutVariant.SUCCESS,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 3).url,
            caption: safeImg(imgs, 3).caption,
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      dividerBlock('cv25-div'),

      faqBlock('cv25-faq', 'Câu hỏi thường gặp về giai đoạn COVID-19 và cải cách năm 2025', [
        {
          id: 'cv25-faq-1',
          question: 'Nghị quyết 128/NQ-CP (11/10/2021) có ý nghĩa gì?',
          answer:
            'Nghị quyết 128/NQ-CP đánh dấu bước ngoặt chuyển chiến lược phòng chống dịch từ “Zero COVID” sang “Thích ứng an toàn, linh hoạt, kiểm soát hiệu quả dịch COVID-19”, tạo tiền đề mở cửa lại kinh tế và đạt tăng trưởng GDP 8,02% năm 2022.',
        },
        {
          id: 'cv25-faq-2',
          question: 'Cơ cấu bộ máy Chính phủ năm 2025 được tinh gọn như thế nào?',
          answer:
            'Số bộ và cơ quan ngang bộ được sắp xếp giảm từ 22 xuống còn 17 đầu mối (14 bộ và 3 cơ quan ngang bộ); số cơ quan thuộc Chính phủ giảm từ 8 xuống còn 5 cơ quan.',
        },
        {
          id: 'cv25-faq-3',
          question: 'Mô hình chính quyền địa phương 2 cấp vận hành từ 1/7/2025 gồm những cấp nào?',
          answer:
            'Mô hình gồm 2 cấp là cấp tỉnh (tỉnh, thành phố trực thuộc Trung ương) và cấp xã (xã, phường, đặc khu trực thuộc tỉnh, thành phố); chính thức không tổ chức đơn vị hành chính cấp huyện.',
        },
        {
          id: 'cv25-faq-4',
          question: 'Sau đợt sắp xếp năm 2025, Việt Nam có bao nhiêu đơn vị hành chính cấp tỉnh?',
          answer:
            'Cả nước được sắp xếp lại từ 63 xuống còn 34 đơn vị hành chính cấp tỉnh (11 địa phương giữ nguyên và 52 tỉnh, thành phố được hợp nhất, sắp xếp lại).',
        },
      ]),

      quizBlock(
        'cv25-quiz',
        'Trong cuộc cải cách sắp xếp bộ máy và đơn vị hành chính vận hành từ ngày 1/7/2025, Việt Nam còn bao nhiêu đơn vị hành chính cấp tỉnh?',
        [
          { id: 'cv25-q1', text: '30 đơn vị hành chính cấp tỉnh', isCorrect: false },
          { id: 'cv25-q2', text: '34 đơn vị hành chính cấp tỉnh', isCorrect: true },
          { id: 'cv25-q3', text: '45 đơn vị hành chính cấp tỉnh', isCorrect: false },
          { id: 'cv25-q4', text: '52 đơn vị hành chính cấp tỉnh', isCorrect: false },
        ],
        'Từ ngày 1/7/2025, Việt Nam sắp xếp từ 63 xuống còn 34 đơn vị hành chính cấp tỉnh (giữ nguyên 11 địa phương và sắp xếp, hợp nhất 52 tỉnh, thành còn lại) cùng mô hình chính quyền địa phương 2 cấp.',
      ),
    ],
  };
}

export function getPart5Articles(): FlagshipArticleInput[] {
  const VERIFIED_IMAGES = loadVerifiedImagesMap(path.join(__dirname, 'verified-images.json'));
  return [
    buildUn1977Article(VERIFIED_IMAGES),
    buildDoiMoi1986Article(VERIFIED_IMAGES),
    buildVietTrung1991Article(VERIFIED_IMAGES),
    buildApecWtoArticle(VERIFIED_IMAGES),
    buildConstitution2013Hd981Article(VERIFIED_IMAGES),
    buildCovidReform2025Article(VERIFIED_IMAGES),
  ];
}
