/**
 * Phần 3 (8 bài viết flagship): Từ Triều Nguyễn sơ kỳ (1802) đến Chiến dịch Biên giới Thu – Đông (1950).
 * - KHÔNG sử dụng Vertex AI hay bất kỳ API AI nào.
 * - Toàn bộ ảnh lấy từ `verified-images.json` qua `loadVerifiedImagesMap` & `pickArticleImages`.
 * - Mọi nội dung dùng HTML sạch (KHÔNG dùng cú pháp Markdown).
 * - Đa dạng bố cục trên cả 8 bài, tuân thủ đầy đủ schema `block-builders.ts`.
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

const VERIFIED_IMAGES = loadVerifiedImagesMap(
  path.join(__dirname, 'verified-images.json'),
);

function buildGiaLongArticle(): FlagshipArticleInput {
  const slug = 'gia-long-lap-nha-nguyen-quoc-hieu-viet-nam-1802-1804';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const img = (idx: number) => imgs[Math.min(idx, imgs.length - 1)];

  return {
    slug,
    title: 'Gia Long lập nhà Nguyễn, thống nhất sơn hà và xác lập quốc hiệu Việt Nam (1802 – 1804)',
    summary:
      'Tháng 6/1802, Nguyễn Phúc Ánh lên ngôi tại Phú Xuân, lấy niên hiệu Gia Long, mở ra vương triều phong kiến cuối cùng trong lịch sử Việt Nam. Đến năm 1804, quốc hiệu Việt Nam chính thức được xác lập trên văn bản bang giao, cùng bộ máy hành chính tập quyền sơ kỳ và Hoàng Việt luật lệ định hình không gian lãnh thổ thống nhất kéo dài từ ải Nam Quan đến mũi Cà Mau.',
    categorySlug: 'trieu-dai-phong-kien',
    topicSlug: 'trieu-nguyen',
    dateText: '1802 – 1804',
    startYear: 1802,
    endYear: 1804,
    coverImageUrl: img(0).url,
    coverCaption: img(0).caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Vua Gia Long (Nguyễn Phúc Ánh)',
        'Quốc hiệu Việt Nam năm 1804',
        'Triều Nguyễn sơ kỳ',
        'Kinh đô Phú Xuân',
      ],
      sources: [
        'Quốc sử quán triều Nguyễn, Đại Nam thực lục (Đệ nhất kỷ – Thế tổ Cao Hoàng đế thực lục), NXB Giáo dục.',
        'Viện Sử học, Lịch sử Việt Nam – Tập 5: Từ năm 1802 đến năm 1858, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 11 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'gl-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'gl-profile',
            'Hồ sơ nhanh',
            '<ul><li><strong>Niên đại:</strong> 1802 – 1804 (trị vì: 1802 – 1820)</li><li><strong>Khai quốc:</strong> Nguyễn Phúc Ánh (niên hiệu Gia Long)</li><li><strong>Kinh đô:</strong> Phú Xuân (Huế)</li><li><strong>Quốc hiệu:</strong> Việt Nam (chính thức năm 1804)</li><li><strong>Bộ luật tiêu biểu:</strong> Hoàng Việt luật lệ (1815)</li><li><strong>Ý nghĩa:</strong> Khép lại hơn hai thế kỷ chia cắt, thống nhất lãnh thổ cả nước</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'gl-lead',
            '<p>Đầu thế kỷ XIX, sau gần ba thập kỷ nội chiến liên miên giữa các thế lực phong kiến và phong trào Tây Sơn, đất nước Việt Nam đứng trước nhu cầu cấp bách về hòa bình, ổn định chính trị và tái thiết kinh tế. Ngày 1/6/1802 (tức mồng 1 tháng 5 năm Nhâm Tuất), <strong>Nguyễn Phúc Ánh</strong> thiết lập đàn tế cáo trời đất tại Phú Xuân, chính thức lên ngôi vua và đặt niên hiệu <strong>Gia Long</strong>.</p><p>Chỉ hơn một tháng sau lễ đăng quang, đạo quân nhà Nguyễn tiến ra Bắc, chiếm thành Thăng Long vào tháng 7/1802. Sự kiện này chấm dứt cục diện phân chia Đàng Trong – Đàng Ngoài kéo dài từ thế kỷ XVII, đặt nền móng cho vương triều <strong>nhà Nguyễn</strong> (1802 – 1945) và lần đầu tiên xác lập quốc hiệu <strong>Việt Nam</strong> trên phương diện ngoại giao khu vực vào năm <strong>1804</strong>.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('gl-h-context', 2, '1. Từ cuộc nội chiến cuối thế kỷ XVIII đến lễ đăng quang tại Phú Xuân (1802)'),
      sectionRowWrap(
        'gl-wrap-left-context',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('gl-carousel-mini', {
            title: 'Kinh đô Huế thời Gia Long',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Dấu ấn kiến trúc cung đình và chân dung lịch sử buổi đầu triều Nguyễn.',
            items: toGalleryItems('gl-mini', [img(0), img(1), img(2)]),
          }),
        ],
        [
          textBlock(
            'gl-context-text',
            '<p>Sau khi Hoàng đế Quang Trung (Nguyễn Huệ) đột ngột băng hà vào năm 1792, chính quyền Tây Sơn dưới thời Cảnh Thịnh nhanh chóng rơi vào suy yếu nghiêm trọng do mâu thuẫn nội bộ giữa các trọng thần, sự sa sút kỷ cương triều chính và gánh nặng tài chính. Ở phía Nam, Nguyễn Phúc Ánh — hậu duệ cuối cùng của dòng chúa Nguyễn ở Đàng Trong — đã từng bước củng cố lực lượng tại vùng đất Gia Định giàu có lúa gạo. Nhờ khai thác hiệu quả nguồn lực nông nghiệp ở châu thổ sông Cửu Long, xây dựng hệ thống kho tàng, đóng mới tàu chiến bọc đồng theo kỹ thuật đương thời và tập hợp được đội ngũ tướng lĩnh dày dạn trận mạc như Lê Văn Duyệt, Nguyễn Văn Thành, Võ Tánh, Nguyễn Hoàng Đức, lực lượng Nguyễn Ánh từng bước xoay chuyển cục diện chiến tranh.</p><p>Mỗi năm theo nhịp gió mùa Đông Bắc và Tây Nam, quân Nguyễn liên tục tiến đánh các vùng duyên hải miền Trung như Bình Thuận, Khánh Hòa, Phú Yên và Quy Nhơn. Năm 1801, lợi dụng lúc chủ lực Tây Sơn bị cầm chân ở mặt trận Bình Định, Nguyễn Ánh trực tiếp chỉ huy thủy binh vượt biển đánh thẳng vào cửa Eo và tái chiếm thành Phú Xuân. Thắng lợi này làm rung chuyển toàn bộ phòng tuyến của triều Cảnh Thịnh. Đầu mùa hè năm 1802, sau khi dập tắt đợt phản công cuối cùng của Tây Sơn ở lũy Trấn Ninh, Nguyễn Phúc Ánh quyết định làm lễ lên ngôi ngay tại đất tổ Phú Xuân thay vì chờ hạ xong Thăng Long. Niên hiệu <strong>Gia Long</strong> mang hàm ý sâu xa gắn kết hai trung tâm địa lý lớn nhất thời bấy giờ: <em>Gia</em> (Gia Định ở phương Nam) và <em>Long</em> (Thăng Long ở phương Bắc), biểu trưng cho khát vọng hợp nhất giang sơn về một mối.</p><p>Tháng 7/1802, đại quân nhà Nguyễn tiến ra Bắc Hà mà gần như không gặp phải sự kháng cự lớn nào do dân chúng đã quá mệt mỏi sau hàng chục năm binh lửa. Vua Cảnh Thịnh Nguyễn Quang Toản rút chạy lên phía Bắc rồi bị bắt tại vùng Xương Giang. Bằng sự kiện này, lần đầu tiên sau hơn hai trăm năm kể từ thời Trịnh – Nguyễn phân tranh (1627), toàn bộ dải đất từ biên giới phía Bắc đến vùng đồng bằng sông Cửu Long cùng các hải đảo lớn như Hoàng Sa và Trường Sa đều nằm dưới sự quản lý trực tiếp của một triều đình thống nhất.</p>',
          ),
        ],
        40,
      ),

      headingBlock('gl-h-pillars', 2, '2. Ba trụ cột thể chế định hình vương triều Nguyễn sơ kỳ'),
      sectionRow3Col(
        'gl-3col-pillars',
        [
          calloutBlock(
            'gl-pillar-1',
            'Kinh đô Phú Xuân & Hành chính',
            '<p>Năm 1805, triều đình khởi công quy hoạch và xây dựng <strong>Kinh thành Huế</strong> theo lối kiến trúc Vauban kết hợp phong thủy Á Đông. Cả nước tạm chia thành 23 trấn và 4 doanh, thiết lập hai khu vực tự quản hành chính cấp cao là <strong>Bắc Thành</strong> (11 trấn) và <strong>Gia Định Thành</strong> (5 trấn) nhằm ổn định nhanh vùng đất rộng lớn vừa thu phục.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'gl-pillar-2',
            'Bộ luật Hoàng Việt luật lệ',
            '<p>Ban hành năm <strong>1815</strong> (thường gọi là <em>Luật Gia Long</em>), gồm 22 quyển và 398 điều. Dù tham khảo sâu sắc Đại Thanh luật lệ, bộ luật đã góp phần tái lập kỷ cương xã hội, chuẩn hóa chế độ hình phạt, thuế khóa, điền thổ và bảo vệ nghiêm ngặt trật tự quân chủ chuyên chế trung ương tập quyền.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'gl-pillar-3',
            'Quân đội & Chủ quyền biển đảo',
            '<p>Nhà Nguyễn tổ chức quân đội quy củ gồm bộ binh, thủy binh, tượng binh và pháo binh; thiết lập chế độ <em>ngụ binh ư nông</em> ở nhiều địa phương. Đồng thời, vua Gia Long đặc biệt chú trọng tái lập đội <strong>Hoàng Sa</strong> và <strong>Bắc Hải</strong>, sai người ra khảo sát, đo vẽ thủy trình và cắm mốc khẳng định chủ quyền tại Biển Đông.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'gl-admin-analysis',
        '<p>Dưới góc độ quản trị nhà nước, mô hình cai trị của Gia Long thể hiện rõ tính thực dụng và thận trọng. Ông chưa vội xóa bỏ toàn bộ thói quen quản lý lâu đời ở hai đầu đất nước mà duy trì cơ chế <em>Tổng trấn</em> nắm quyền quân chính rộng lớn tại Bắc Thành (Nguyễn Văn Thành) và Gia Định Thành (Lê Văn Duyệt), trong khi trực tiếp kiểm soát vùng lõi miền Trung từ Quảng Bình đến Bình Thuận. Song song với việc ổn định an ninh, triều đình cho lập lại chế độ khoa cử Nho học (khoa thi Hương đầu tiên năm 1807), tổ chức đạc điền, đo lại ruộng đất trên cả nước để lập sổ địa bạ (đặc biệt là <strong>địa bạ Gia Long</strong> ở Nam Bộ), khôi phục hệ thống đê điều sông Hồng và đào đắp các tuyến đường thiên lý Bắc – Nam nhằm kết nối thông suốt giữa kinh đô với các trấn.</p><p>Mặc dù vậy, cơ chế phân quyền cho hai Tổng trấn cùng việc duy trì tư duy Nho giáo bảo thủ ở tầng lớp sĩ phu cũng tiềm ẩn những mâu thuẫn về quyền lực trung ương – địa phương. Vua Gia Long đặt nền móng cho một quốc gia thống nhất rộng lớn, nhưng công việc tập quyền hóa hoàn toàn và tinh giản bộ máy hành chính chỉ thực sự được hoàn thiện dưới triều vua Minh Mạng kế vị sau năm 1820. Ngoài ra, gánh nặng lao dịch khi xây dựng Kinh thành Huế, hệ thống thành lũy địa phương và lăng tẩm khiến đời sống nông dân ở một số vùng miền Trung và Bắc Bộ còn nhiều khó khăn trong những thập niên đầu triều Nguyễn.</p>',
      ),

      timelineBlock(
        'gl-timeline',
        'Các mốc sự kiện trọng yếu triều vua Gia Long (1802 – 1816)',
        'Trình tự xác lập vương triều, quốc hiệu Việt Nam và củng cố bộ máy thống nhất.',
        [
          {
            id: 'gl-n1',
            year: '1802',
            dateLabel: '1/6/1802',
            title: 'Lên ngôi Hoàng đế, đặt niên hiệu Gia Long',
            description:
              'Nguyễn Phúc Ánh làm lễ đăng quang tại Phú Xuân, mở đầu triều Nguyễn và chấm dứt vai trò lịch sử của triều Tây Sơn.',
            locationName: 'Phú Xuân (Huế)',
            confidence: 'EXACT',
          },
          {
            id: 'gl-n2',
            year: '1802',
            dateLabel: '7/1802',
            title: 'Thu phục Thăng Long, thống nhất đất nước',
            description:
              'Quân Nguyễn tiến vào kinh thành cũ Thăng Long, thiết lập quyền cai quản thống nhất từ ải Nam Quan đến mũi Cà Mau.',
            locationName: 'Thăng Long (Hà Nội)',
            confidence: 'EXACT',
          },
          {
            id: 'gl-n3',
            year: '1804',
            dateLabel: '2/1804 âm lịch',
            title: 'Chính thức xác lập quốc hiệu Việt Nam',
            description:
              'Sau quá trình đàm phán ngoại giao qua phái bộ Lê Quang Định, quốc hiệu Việt Nam được công bố tại lễ tuyên phong ở Bắc Thành.',
            locationName: 'Thăng Long & Phú Xuân',
            confidence: 'EXACT',
          },
          {
            id: 'gl-n4',
            year: '1805',
            dateLabel: '1805',
            title: 'Khởi công xây dựng Kinh thành Huế',
            description:
              'Quy hoạch kinh đô mới bên bờ bắc sông Hương kết hợp kỹ thuật phòng thủ kiểu phương Tây với nguyên tắc kiến trúc phương Đông.',
            locationName: 'Huế',
            confidence: 'EXACT',
          },
          {
            id: 'gl-n5',
            year: '1815',
            dateLabel: '1815',
            title: 'Ban hành Hoàng Việt luật lệ',
            description:
              'Bộ luật chính thống gồm 22 quyển, 398 điều chuẩn hóa hệ thống pháp luật hình sự, dân sự và nghi chế trên toàn lãnh thổ.',
            locationName: 'Huế',
            confidence: 'EXACT',
          },
          {
            id: 'gl-n6',
            year: '1816',
            dateLabel: '1816',
            title: 'Khảo sát và cắm mốc chủ quyền quần đảo Hoàng Sa',
            description:
              'Triều đình phái thủy quân và đội Hoàng Sa ra đo đạc thủy trình, cắm cờ xác lập quyền thực thi chủ quyền của nhà nước Việt Nam.',
            locationName: 'Quần đảo Hoàng Sa',
            confidence: 'EXACT',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showLocation: true,
        },
      ),

      headingBlock('gl-h-compare', 2, '3. So sánh thể chế triều Tây Sơn và triều Nguyễn sơ kỳ'),
      comparisonTableBlock(
        'gl-compare',
        'Đối chiếu cục diện quản trị giữa Tây Sơn (1788 – 1802) và Gia Long (1802 – 1820)',
        'Triều Tây Sơn (giai đoạn Quang Trung)',
        'Triều Nguyễn sơ kỳ (thời Gia Long)',
        [
          {
            criteria: 'Phạm vi lãnh thổ thống nhất',
            colA: 'Chủ yếu từ Bắc Hà đến vùng miền Trung; phía Nam còn đối đầu lực lượng Nguyễn Ánh',
            colB: 'Thống nhất trọn vẹn toàn bộ lãnh thổ từ Nam Quan đến mũi Cà Mau',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Kinh đô chính',
            colA: 'Phú Xuân (dự định xây Phượng Hoàng Trung Đô tại Nghệ An)',
            colB: 'Phú Xuân (Huế), quy hoạch thành kinh đô quy mô lớn và lâu dài',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Quốc hiệu sử dụng',
            colA: 'Tiếp tục dùng quốc hiệu Đại Việt',
            colB: 'Chính thức xác lập quốc hiệu Việt Nam (1804)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Nền tảng pháp luật & tư tưởng',
            colA: 'Đề cao chữ Nôm, cải cách thi cử, tư duy canh tân linh hoạt thời Quang Trung',
            colB: 'Khôi phục mạnh mẽ Nho giáo Tống Nho; ban hành Hoàng Việt luật lệ (1815)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Hệ thống hành chính địa phương',
            colA: 'Tạm giữ cơ cấu Bắc Hà – Trung Đô theo tình hình chiến tranh',
            colB: 'Gồm 23 trấn, 4 doanh trực thuộc cùng hai đơn vị lớn Bắc Thành và Gia Định Thành',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      headingBlock('gl-h-gallery', 2, '4. Tư liệu lưu trữ về kinh đô Phú Xuân và quốc hiệu Việt Nam'),
      galleryBlock('gl-gallery', {
        title: 'Dải ảnh lưu trữ: Kiến trúc cung đình và dấu ấn thời Gia Long',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Các hình ảnh minh họa di sản cố đô Huế, bản đồ lãnh thổ đầu thế kỷ XIX và tư liệu triều Nguyễn.',
        items: toGalleryItems('gl', imgs),
      }),

      characterBlock('gl-char', {
        name: 'Vua Gia Long (Nguyễn Phúc Ánh)',
        years: '1762 – 1820',
        role: 'Hoàng đế sáng lập vương triều Nguyễn (trị vì 1802 – 1820)',
        summary:
          'Là nhân vật lịch sử mang nhiều góc nhìn đánh giá đa chiều: người chấm dứt tình trạng phân tranh kéo dài, thống nhất trọn vẹn lãnh thổ và xác lập quốc hiệu Việt Nam (1804), đồng thời đặt nền móng cho nhà nước quân chủ tập quyền cuối cùng với cả thành tựu quản trị lẫn hạn chế bảo thủ.',
        avatarUrl: img(1).url,
        detailContent:
          '<p>Sinh năm 1762 tại Phú Xuân, Nguyễn Phúc Ánh trải qua hơn hai mươi năm bôn ba nơi miền Nam trước khi giành thắng lợi quyết định năm 1802. Trong 18 năm trị vì, ông chú trọng xây dựng hạ tầng phòng thủ, khôi phục nông nghiệp, biên soạn địa bạ, thiết lập quy chế ngoại giao mềm dẻo với nhà Thanh và khẳng định rõ chủ quyền tại hai quần đảo Hoàng Sa, Trường Sa. Sau khi qua đời năm 1820, ông được an táng tại Thiên Thọ Lăng (Huế).</p>',
      }),

      quoteBlock(
        'gl-quote',
        'Trẫm nay nhân thời mở vận, dẹp yên bờ cõi, hợp nhất Nam – Bắc làm một nhà, đặt quốc hiệu để nêu rõ nền chính thống muôn đời.',
        'Tinh thần chiếu dụ thời Gia Long',
        'Tổng hợp theo Quốc sử quán triều Nguyễn — Đại Nam thực lục (Đệ nhất kỷ)',
      ),

      calloutBlock(
        'gl-national-name',
        'Bước ngoặt bang giao: Vì sao quốc hiệu là “Việt Nam” năm 1804?',
        '<p>Ngay sau khi thống nhất đất nước năm 1802, vua Gia Long cử phái bộ do Thượng thư bộ Binh <strong>Lê Quang Định</strong> dẫn đầu sang nhà Thanh cầu phong và xin đổi quốc hiệu thành <strong>Nam Việt</strong>. Tuy nhiên, triều đình nhà Thanh (vua Gia Khánh) e ngại cái tên <em>Nam Việt</em> gợi nhớ tới vương quốc cổ của Triệu Đà vốn bao gồm cả vùng Quảng Đông và Quảng Tây nên đã từ chối.</p><p>Sau nhiều lượt thư từ thương lượng kiên trì, nhà Thanh đồng ý đảo vị trí hai chữ thành <strong>Việt Nam</strong> — chữ <em>Việt</em> đứng trước để kế thừa truyền thống Bách Việt phương Nam, chữ <em>Nam</em> đứng sau để chỉ vị trí địa lý phía Nam so với Trung Hoa. Về phía mình, vua Gia Long chấp nhận danh xưng này trên văn thư ngoại giao vì vẫn bảo toàn được yếu tố cốt lõi là cội nguồn <em>Việt</em> và khép lại mọi tranh chấp nghi lễ. Năm <strong>1804</strong>, quốc hiệu <em>Việt Nam</em> chính thức ra đời và trở thành tên gọi thiêng liêng của đất nước cho đến ngày nay.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img(3).url,
            caption: 'Tư liệu bản đồ lãnh thổ và không gian lịch sử Việt Nam đầu thế kỷ XIX.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'gl-collapsible',
        'Tư liệu mở rộng: Vai trò của Hoàng Sa và Trường Sa trong sổ sách thời Gia Long',
        '<p>Các ghi chép chính sử của triều Nguyễn như <em>Đại Nam thực lục</em> và <em>Đại Nam nhất thống chí</em> đều khẳng định rõ ràng nhà nước thời Gia Long trực tiếp kế thừa công tác quản lý biển đảo từ thời các chúa Nguyễn. Tháng 7 năm Quý Hợi (1803), vua Gia Long ra lệnh tái lập đội Hoàng Sa; đến năm 1816, triều đình cử thủy quân cùng đội Hoàng Sa ra khảo sát, đo đạc luồng lạch, ghi chép tài nguyên và cắm cờ thực thi chủ quyền. Đây là hệ thống bằng chứng lịch sử – pháp lý quan trọng chứng minh quá trình quản lý liên tục và hòa bình của nhà nước Việt Nam trên Biển Đông.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('gl-faq', 'Câu hỏi thường gặp về triều Gia Long (1802 – 1804)', [
        {
          id: 'gl-faq-1',
          question: 'Ý nghĩa của niên hiệu Gia Long là gì?',
          answer:
            'Chữ “Gia” lấy từ Gia Định (trung tâm quyền lực và hậu phương kinh tế ở miền Nam), chữ “Long” lấy từ Thăng Long (kinh đô truyền thống ở miền Bắc). Sự kết hợp này biểu trưng cho việc hợp nhất hai miền Nam – Bắc thành một quốc gia thống nhất.',
        },
        {
          id: 'gl-faq-2',
          question: 'Vì sao vua Gia Long đặt kinh đô ở Phú Xuân mà không quay về Thăng Long?',
          answer:
            'Phú Xuân nằm ở vị trí trung tâm đất nước, thuận tiện kiểm soát cả Bắc Thành lẫn Gia Định Thành qua đường thủy lẫn đường bộ; đồng thời đây là đất tổ lâu đời gắn với dòng chúa Nguyễn và có địa thế sông núi phòng thủ tự nhiên.',
        },
        {
          id: 'gl-faq-3',
          question: 'Quốc hiệu Việt Nam có tồn tại suốt thời triều Nguyễn không?',
          answer:
            'Không hoàn toàn. Quốc hiệu Việt Nam chính thức dùng từ năm 1804. Đến năm 1839, vua Minh Mạng đổi quốc hiệu thành Đại Nam để nhấn mạnh tầm vóc cường thịnh của vương triều; đến năm 1945, tên nước Việt Nam được phục hồi trọn vẹn.',
        },
      ]),

      quizBlock(
        'gl-quiz',
        'Vì sao năm 1803 – 1804 nhà Thanh từ chối quốc hiệu “Nam Việt” do vua Gia Long đề nghị và chuyển thành “Việt Nam”?',
        [
          {
            id: 'o1',
            text: 'Lo ngại tên gọi “Nam Việt” gợi liên tưởng tới lãnh thổ vương quốc cổ của Triệu Đà bao gồm cả vùng Quảng Đông, Quảng Tây',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Vì chữ “Nam” không tồn tại trong hệ thống văn tự ngoại giao của nhà Thanh',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Vì phái bộ Lê Quang Định yêu cầu đổi trực tiếp thành Đại Nam',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Do ảnh hưởng trực tiếp của Hiệp ước Patenôtre ký với thực dân Pháp',
            isCorrect: false,
          },
        ],
        'Triều đình nhà Thanh e ngại quốc hiệu “Nam Việt” trùng với nước Nam Việt cổ thời Triệu Đà (từng gồm cả Lưỡng Quảng), nên sau quá trình thương lượng đã đảo chữ thành “Việt Nam” và chính thức công bố năm 1804.',
      ),
    ],
  };
}

function buildMinhMangArticle(): FlagshipArticleInput {
  const slug = 'minh-mang-cai-cach-quoc-hieu-dai-nam-1839';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const img = (idx: number) => imgs[Math.min(idx, imgs.length - 1)];

  return {
    slug,
    title: 'Minh Mạng cải cách hành chính, tập quyền hóa và quốc hiệu Đại Nam (1820 – 1841)',
    summary:
      'Trong hai thập kỷ trị vì (1820 – 1841), vua Minh Mạng tiến hành cuộc cải cách hành chính sâu rộng nhất lịch sử phong kiến Việt Nam: xóa bỏ Bắc Thành và Gia Định Thành, lập 30 tỉnh cùng phủ Thừa Thiên, kiện toàn Nội các – Cơ mật viện và đặt quốc hiệu Đại Nam năm 1839. Song song với thành tựu tập quyền và văn hóa, chính sách đóng cửa bảo thủ cũng tạo ra nhiều thách thức lớn trước làn sóng bành trướng phương Tây.',
    categorySlug: 'chinh-sach-cai-cach',
    topicSlug: 'trieu-nguyen',
    dateText: '1820 – 1841',
    startYear: 1820,
    endYear: 1841,
    coverImageUrl: img(0).url,
    coverCaption: img(0).caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Cải cách hành chính Minh Mạng',
        'Quốc hiệu Đại Nam 1839',
        '30 tỉnh và phủ Thừa Thiên',
        'Nội các và Cơ mật viện',
      ],
      sources: [
        'Quốc sử quán triều Nguyễn, Đại Nam thực lục (Đệ nhị kỷ – Thánh tổ Nhân Hoàng đế thực lục), NXB Giáo dục.',
        'Trung tâm Lưu trữ Quốc gia I, Châu bản triều Nguyễn – Di sản tư liệu thế giới khu vực châu Á – Thái Bình Dương.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 11 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'mm-row-intro',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          singleImageBlock('mm-lead-img', {
            url: img(0).url,
            title: img(0).title,
            caption: img(0).caption,
            credit: img(0).credit,
            yearLabel: img(0).yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          calloutBlock(
            'mm-profile',
            'Hồ sơ cải cách Minh Mạng',
            '<ul><li><strong>Trị vì:</strong> 1820 – 1841 (tên húy: Nguyễn Phúc Đảm)</li><li><strong>Cơ quan mới:</strong> Nội các (1829), Cơ mật viện (1834)</li><li><strong>Đơn vị địa phương:</strong> 30 tỉnh và 1 phủ Thừa Thiên (1831 – 1832)</li><li><strong>Quốc hiệu:</strong> Đại Nam (thi hành năm 1839)</li><li><strong>Di sản học thuật:</strong> Quốc sử quán, Đại Nam thực lục, Châu bản</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
          textBlock(
            'mm-lead-short',
            '<p>Kế vị vua Gia Long năm 1820, <strong>Minh Mạng</strong> tiếp nhận một lãnh thổ thống nhất rộng lớn nhưng bộ máy hành chính vẫn mang tính phân tán thời hậu chiến. Ông nhanh chóng khởi động một chương trình cải cách toàn diện nhằm củng cố quyền lực trung ương tuyệt đối và chuẩn hóa mọi mặt đời sống chính trị, văn hóa quốc gia.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, verticalAlign: RowVerticalAlign.CENTER },
      ),

      headingBlock('mm-h-admin', 2, '1. Xóa bỏ hai thành lớn, thiết lập hệ thống 30 tỉnh và phủ Thừa Thiên (1831 – 1832)'),
      sectionRowWrap(
        'mm-wrap-right-admin',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('mm-map-img', {
            url: img(1).url,
            title: img(1).title,
            caption: img(1).caption,
            credit: img(1).credit,
            yearLabel: img(1).yearLabel,
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'mm-admin-text',
            '<p>Trước năm 1831, tuy triều đình Huế đứng đầu cả nước nhưng quyền lực thực tế ở hai đầu đất nước vẫn tập trung lớn trong tay Tổng trấn Bắc Thành và Tổng trấn Gia Định Thành. Các vị võ tướng công thần này có quyền điều binh, thu thuế và quyết định nhiều việc quan trọng ở địa phương mà không cần thông qua từng bộ chuyên trách tại kinh đô. Sau khi các công thần cũ lần lượt qua đời (như Lê Văn Duyệt năm 1832), vua Minh Mạng nhận thấy đây là thời điểm chín muồi để xóa bỏ triệt để nguy cơ cát cứ hành chính.</p><p>Năm <strong>1831</strong>, ông tiến hành cải cách ở khu vực phía Bắc (từ Quảng Trị trở ra): bãi bỏ chức Tổng trấn Bắc Thành, xóa bỏ đơn vị trấn cũ và chia lại thành <strong>18 tỉnh</strong>. Tiếp đó, năm <strong>1832</strong>, cuộc cải cách mở rộng xuống miền Trung và miền Nam (từ Quảng Nam trở vào): xóa bỏ Gia Định Thành và lập thêm <strong>12 tỉnh</strong> nữa. Tổng cộng cả nước được tổ chức thành <strong>30 tỉnh</strong> cùng <strong>1 phủ Thừa Thiên</strong> (vùng kinh sư trực thuộc triều đình trung ương).</p><p>Đứng đầu một tỉnh lớn (hoặc liên hai tỉnh) là <strong>Tổng đốc</strong>, đứng đầu một tỉnh vừa là <strong>Tuần phủ</strong>; bên dưới có hai ty chuyên trách cân bằng quyền lực với nhau là <em>Bố chính ty</em> (phụ trách tài chính, thuế khóa, hộ tịch) và <em>Án sát ty</em> (phụ trách hình luật, xét xử) cùng <em>Đề đốc</em> hoặc <em>Lãnh binh</em> phụ trách quân sự. Dưới cấp tỉnh lần lượt là phủ, huyện (hoặc châu ở miền núi), tổng và xã. Cơ chế tam quyền giám sát lẫn nhau này giúp triều đình Huế nắm chắc tình hình đến từng địa bàn xa xôi nhất — một bước tiến vượt bậc về tổ chức lãnh thổ vẫn còn ảnh hưởng đến địa giới tỉnh thành Việt Nam hiện đại.</p>',
          ),
        ],
        38,
      ),

      headingBlock('mm-h-central', 2, '2. Ba trụ cột hoàn thiện bộ máy quân chủ chuyên chế trung ương tập quyền'),
      sectionRow3Col(
        'mm-3col-central',
        [
          calloutBlock(
            'mm-pillar-1',
            'Nội các & Cơ mật viện',
            '<p>Năm 1829, nhà vua lập <strong>Nội các</strong> thay cho Văn thư phòng để tiếp nhận, soạn thảo chiếu chỉ và quản lý lưu trữ hành chính. Năm 1834, <strong>Cơ mật viện</strong> ra đời gồm 4 đại thần thân tín, đóng vai trò cơ quan tham mưu tối cao về quân sự, an ninh và ngoại giao mật.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'mm-pillar-2',
            'Đô sát viện & Lục bộ',
            '<p>Sáu bộ (Lại, Hộ, Lễ, Binh, Hình, Công) được phân định chức năng minh bạch và chịu sự giám sát chéo từ <strong>Đô sát viện</strong> — cơ quan thanh tra độc lập có quyền đàn hặc cả quan lại cấp cao nếu lạm quyền hoặc tham nhũng, giúp tăng hiệu lực thực thi pháp luật.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'mm-pillar-3',
            'Học thuật & Chế độ khoa cử',
            '<p>Năm 1822, Minh Mạng khôi phục kỳ thi Hội và thi Đình nhằm tuyển chọn nhân tài Nho học thực thụ. Đồng thời, triều đình lập <strong>Quốc sử quán</strong> để biên soạn bộ chính sử đồ sộ <em>Đại Nam thực lục</em>, mở rộng giáo dục và khuyến khích sưu tầm tư liệu địa chí cả nước.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, showColumnDivider: false },
      ),

      textBlock(
        'mm-culture-text',
        '<p>Dưới triều Minh Mạng, chế độ quân chủ chuyên chế ở Việt Nam đạt đến mức độ quy chuẩn và chặt chẽ cao nhất trong lịch sử trung đại. Mọi văn bản từ các tỉnh gửi lên đều phải đi qua hệ thống trạm dịch, được đóng dấu và trình trực tiếp lên vua xem xét; bút phê bằng mực son (châu phê) của nhà vua trở thành căn cứ thi hành trên toàn quốc. Bộ sưu tập <strong>Châu bản triều Nguyễn</strong> còn lưu giữ đến ngày nay — được UNESCO công nhận là Di sản tư liệu thế giới — chính là minh chứng sống động về năng lực điều hành hành chính tỉ mỉ, kỷ luật của triều đại này.</p><p>Tuy nhiên, chính sự sùng thượng Nho giáo quá mức và tư tưởng bảo thủ trước ảnh hưởng bên ngoài cũng dẫn tới những hạn chế nghiêm trọng. Trong lúc nhiều nước phương Tây đang tăng tốc cách mạng công nghiệp và mở rộng thuộc địa ở châu Á, triều đình Minh Mạng vẫn áp dụng chính sách ngoại thương hạn chế chặt chẽ, từ chối thiết lập quan hệ bình đẳng với một số phái đoàn thương mại Âu – Mỹ và ban hành nhiều chiếu dụ cấm đạo Công giáo gay gắt. Hậu quả là đất nước không có điều kiện tiếp thu kịp thời khoa học kỹ thuật, đóng tàu hiện đại và cải cách kinh tế thị trường, từng bước suy yếu về sức cạnh tranh khi thực dân Pháp nổ súng xâm lược chưa đầy hai thập kỷ sau khi Minh Mạng băng hà.</p>',
      ),

      timelineBlock(
        'mm-timeline',
        'Tiến trình cải cách toàn diện triều Minh Mạng (1820 – 1841)',
        'Phong cách Bảo tàng (MUSEUM_SPLIT): theo dõi từng dấu mốc xây dựng thể chế Đại Nam.',
        [
          {
            id: 'mm-n1',
            year: '1820',
            dateLabel: '1820',
            title: 'Lên ngôi và lập Văn thư phòng',
            description:
              'Nguyễn Phúc Đảm đăng quang với niên hiệu Minh Mạng, bước đầu tập trung hóa quy trình tiếp nhận và lưu trữ văn thư triều chính.',
            locationName: 'Kinh đô Huế',
            role: 'Khởi đầu cải cách',
            thumbnailUrl: img(0).url,
            mediaCaption: 'Biểu trưng triều đình Huế dưới thời vua Minh Mạng.',
            detailContent:
              '<p>Văn thư phòng đặt dưới sự kiểm soát trực tiếp của hoàng đế nhằm giảm sự phụ thuộc vào các đại thần cũ thời Gia Long, đặt nền móng cho mô hình Nội các sau này.</p>',
          },
          {
            id: 'mm-n2',
            year: '1822',
            dateLabel: '1822',
            title: 'Mở lại khoa thi Hội và thi Đình',
            description:
              'Chuẩn hóa con đường khoa cử chính quy để đào tạo đội ngũ quan lại có học thức, thay thế dần lối bổ dụng võ quan công thần.',
            locationName: 'Huế',
            role: 'Nhân sự & Giáo dục',
            thumbnailUrl: img(2).url,
            mediaCaption: 'Hoạt động học thuật và khoa cử thời Nguyễn.',
            detailContent:
              '<p>Kỳ thi Hội – Đình năm Nhâm Ngọ (1822) mở ra giai đoạn hưng thịnh của giáo dục Nho học triều Nguyễn, bổ sung nhiều trí thức giỏi vào Lục bộ và các tỉnh.</p>',
          },
          {
            id: 'mm-n3',
            year: '1831–1832',
            dateLabel: '1831 – 1832',
            title: 'Cải cách hành chính: lập 30 tỉnh & phủ Thừa Thiên',
            description:
              'Xóa bỏ Bắc Thành và Gia Định Thành, phân chia lại toàn bộ giang sơn thành hệ thống tỉnh thành thống nhất trực thuộc triều đình trung ương.',
            locationName: 'Toàn quốc',
            role: 'Bước ngoặt lãnh thổ',
            thumbnailUrl: img(1).url,
            mediaCaption: 'Bản đồ phân chia 30 tỉnh và phủ Thừa Thiên thời Minh Mạng.',
            detailContent:
              '<p>Mỗi tỉnh đặt các chức quan chuyên trách hành chính, tài chính, tư pháp và quân sự độc lập nhau (quy tắc hồi tỵ được áp dụng nghiêm ngặt để ngăn ngừa tham nhũng cục bộ).</p>',
          },
          {
            id: 'mm-n4',
            year: '1839',
            dateLabel: '2/1839 âm lịch',
            title: 'Chính thức thi hành quốc hiệu Đại Nam',
            description:
              'Đổi quốc hiệu từ Việt Nam thành Đại Nam nhằm khẳng định vị thế một cường quốc phương Nam độc lập, sánh ngang các vương triều lớn trong khu vực.',
            locationName: 'Kinh đô Huế',
            role: 'Xác lập vị thế',
            thumbnailUrl: img(3).url,
            mediaCaption: 'Quốc hiệu Đại Nam xuất hiện xuyên suốt Châu bản và ấn tín triều Nguyễn.',
            detailContent:
              '<p>Dụ đổi quốc hiệu được chuẩn bị từ năm 1838 và chính thức áp dụng từ tháng 2 âm lịch năm Kỷ Hợi (1839), nhấn mạnh ý thức tự cường của một đế chế rộng lớn tại Đông Nam Á.</p>',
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

      headingBlock('mm-h-compare', 2, '3. So sánh bộ máy hành chính trước và sau cải cách Minh Mạng'),
      comparisonTableBlock(
        'mm-compare',
        'Đối chiếu mô hình quản lý nhà nước thời Gia Long và thời Minh Mạng',
        'Trước cải cách (thời Gia Long)',
        'Sau cải cách (1831 – 1839)',
        [
          {
            criteria: 'Đơn vị hành chính cao nhất',
            colA: '23 trấn, 4 doanh + Bắc Thành & Gia Định Thành',
            colB: '30 tỉnh và 1 phủ Thừa Thiên trực thuộc trung ương',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quyền lực địa phương',
            colA: 'Tập trung lớn vào Tổng trấn hai thành ở hai đầu đất nước',
            colB: 'Phân quyền rõ giữa Tổng đốc/Tuần phủ, Bố chính và Án sát',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cơ quan tham mưu tối cao',
            colA: 'Thị thư viện, quyền lực cá nhân của các công thần cao',
            colB: 'Nội các (1829) và Cơ mật viện (1834) chuyên nghiệp hóa cao',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quốc hiệu',
            colA: 'Việt Nam (1804)',
            colB: 'Đại Nam (1839)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mục tiêu cốt lõi',
            colA: 'Ổn định nhanh sau nội chiến, bảo vệ thành quả thống nhất',
            colB: 'Tập quyền hóa triệt để, chuẩn hóa quản trị và nâng tầm đế chế',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      headingBlock('mm-h-gallery', 2, '4. Lưới tư liệu bảo tàng: Di sản thời Minh Mạng'),
      galleryBlock('mm-gallery', {
        title: 'Lưới ảnh bảo tàng: Dấu ấn cải cách và văn hóa Đại Nam',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bấm vào từng ảnh để phóng to xem chi tiết tư liệu về triều đại vua Minh Mạng.',
        items: toGalleryItems('mm', imgs),
      }),

      characterBlock('mm-char', {
        name: 'Vua Minh Mạng (Nguyễn Phúc Đảm)',
        years: '1791 – 1841',
        role: 'Hoàng đế thứ hai của triều Nguyễn (trị vì 1820 – 1841)',
        summary:
          'Được đánh giá là vị vua có năng lực tổ chức hành chính và ý chí tập quyền mạnh mẽ nhất trong lịch sử triều Nguyễn. Ông kiến tạo hệ thống tỉnh thành thống nhất và di sản học thuật đồ sộ, song đồng thời cũng để lại hệ lụy lớn từ chính sách đối ngoại đóng cửa.',
        avatarUrl: img(0).url,
        detailContent:
          '<p>Minh Mạng nổi tiếng là vị hoàng đế cần mẫn, đọc duyệt trực tiếp phần lớn tấu sớ và châu bản mỗi ngày. Dưới sự trị vì của ông, lãnh thổ Đại Nam đạt phạm vi rộng lớn nhất, hệ thống luật pháp, kiểm soát biên giới và thực thi chủ quyền Hoàng Sa – Trường Sa (cho vẽ bản đồ <em>Đại Nam nhất thống toàn đồ</em>) được đẩy mạnh vượt bậc.</p>',
      }),

      quoteBlock(
        'mm-quote',
        'Từ xưa đến nay, việc chia đặt tỉnh thành là để giữ vững phép nước, khiến mệnh lệnh từ triều đình xuống đến châu huyện được thông suốt, không còn tệ chia quyền cát cứ.',
        'Tinh thần cải cách hành chính thời Minh Mạng',
        'Tổng hợp theo Quốc sử quán triều Nguyễn — Đại Nam thực lục (Đệ nhị kỷ)',
      ),

      calloutBlock(
        'mm-chau-ban',
        'Quốc hiệu Đại Nam (1839) và ý nghĩa tự cường phương Nam',
        '<p>Sau khi hoàn thiện bộ máy hành chính 30 tỉnh, năm 1838 vua Minh Mạng hạ dụ đổi quốc hiệu từ <em>Việt Nam</em> sang <strong>Đại Nam</strong> và chính thức thi hành từ tháng 2 âm lịch năm Kỷ Hợi (<strong>1839</strong>). Hai chữ <em>Đại Nam</em> thể hiện rõ tâm thế chủ động và niềm tự hào về tầm vóc của một quốc gia lớn mạnh ở phương Nam, khẳng định vị thế ngang hàng với các đế chế châu Á khác. Quốc hiệu này được dùng xuyên suốt trong các văn bản hành chính nội bộ, bản đồ quốc gia và lịch sử chính thức cho đến năm 1945.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img(3).url,
            caption: 'Tư liệu lịch sử gắn liền với quốc hiệu Đại Nam và Châu bản triều Nguyễn.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'mm-limit-collapse',
        'Tư liệu mở rộng: Mặt trái bảo thủ trong chính sách đối ngoại và tôn giáo',
        '<p>Các nhà sử học hiện đại khi đánh giá toàn diện thời Minh Mạng luôn đặt song song hai khía cạnh: <em>thành công về tập quyền hành chính</em> và <em>hạn chế về tầm nhìn thời đại</em>. Trong lúc cách mạng công nghiệp làm biến đổi cán cân sức mạnh toàn cầu và thực dân phương Tây đang ráo riết tìm kiếm thị trường thuộc địa tại Đông Nam Á, triều đình Huế lại đẩy mạnh “bế quan tỏa cảng”, hạn chế nghiêm ngặt giao thương với tàu buôn châu Âu và duy trì lệnh cấm đạo gắt gao. Chính sự khép kín này khiến đất nước bỏ lỡ cơ hội cải cách kỹ nghệ – quân sự và suy yếu sức đề kháng nội tại khi bước vào nửa sau thế kỷ XIX.</p>',
        CalloutVariant.WARNING,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('mm-faq', 'Câu hỏi thường gặp về cải cách Minh Mạng (1820 – 1841)', [
        {
          id: 'mm-faq-1',
          question: 'Quy tắc “hồi tỵ” trong cải cách Minh Mạng có tác dụng gì?',
          answer:
            'Quy tắc hồi tỵ cấm quan lại làm quan tại chính quê hương của mình hoặc chung cơ quan với người thân thiết. Biện pháp này nhằm hạn chế tình trạng bè phái, tham nhũng và giữ tính khách quan khi thực thi pháp luật.',
        },
        {
          id: 'mm-faq-2',
          question: 'Thành tựu cải cách hành chính lớn nhất của Minh Mạng là gì?',
          answer:
            'Đó là việc xóa bỏ Bắc Thành và Gia Định Thành (1831 – 1832), thành lập 30 tỉnh cùng phủ Thừa Thiên trên toàn quốc, giúp kết nối quản lý trực tiếp từ trung ương tới từng địa phương.',
        },
        {
          id: 'mm-faq-3',
          question: 'Vì sao Châu bản triều Nguyễn có giá trị đặc biệt với sử học?',
          answer:
            'Châu bản là văn bản hành chính gốc có bút phê bằng mực son của hoàng đế, phản ánh chính xác cách vận hành nhà nước, kinh tế, xã hội, ngoại giao và bằng chứng chủ quyền biển đảo Việt Nam thế kỷ XIX.',
        },
      ]),

      quizBlock(
        'mm-quiz',
        'Trong cuộc cải cách hành chính năm 1831 – 1832, vua Minh Mạng đã phân chia lãnh thổ cả nước thành bao nhiêu đơn vị cấp cao nhất?',
        [
          { id: 'o1', text: '30 tỉnh và 1 phủ Thừa Thiên', isCorrect: true },
          { id: 'o2', text: '23 trấn và 4 doanh trực thuộc', isCorrect: false },
          { id: 'o3', text: 'Bắc Thành, Gia Định Thành và 12 lộ', isCorrect: false },
          { id: 'o4', text: '3 xứ với 3 chế độ cai trị riêng biệt', isCorrect: false },
        ],
        'Cuộc cải cách năm 1831 (phía Bắc) và 1832 (phía Nam) đã xóa bỏ Bắc Thành và Gia Định Thành, sắp xếp lại toàn bộ cả nước thành 30 tỉnh và 1 phủ Thừa Thiên (kinh sư).',
      ),
    ],
  };
}

function buildDaNangNamKyArticle(): FlagshipArticleInput {
  const slug = 'phap-no-sung-da-nang-1858-nam-ky-luc-tinh-1867';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const img = (idx: number) => imgs[Math.min(idx, imgs.length - 1)];

  return {
    slug,
    title: 'Pháp nổ súng tại Đà Nẵng (1858) đến khi thôn tính Nam Kỳ Lục tỉnh (1867)',
    summary:
      'Ngày 1/9/1858, liên quân Pháp – Tây Ban Nha nổ súng tấn công bán đảo Sơn Trà (Đà Nẵng), mở màn cuộc chiến tranh xâm lược Việt Nam. Dù quân và dân dưới sự chỉ huy của Nguyễn Tri Phương cùng nhiều nghĩa sĩ như Trương Định, Nguyễn Trung Trực anh dũng chiến đấu, nhưng do đường lối thỏa hiệp bảo thủ của triều đình Huế, Pháp lần lượt chiếm 3 tỉnh miền Đông (Hòa ước Nhâm Tuất 1862) rồi thôn tính toàn bộ Nam Kỳ Lục tỉnh năm 1867.',
    categorySlug: 'chien-dich-tran-danh',
    topicSlug: 'khang-chien-chong-phap-1858-1896',
    dateText: '1858 – 1867',
    startYear: 1858,
    endYear: 1867,
    coverImageUrl: img(0).url,
    coverCaption: img(0).caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Liên quân Pháp – Tây Ban Nha đánh Đà Nẵng',
        'Hòa ước Nhâm Tuất 1862',
        'Mất Nam Kỳ Lục tỉnh 1867',
        'Phòng tuyến Đại đồn Chí Hòa',
      ],
      sources: [
        'Viện Sử học, Lịch sử Việt Nam – Tập 6: Từ năm 1858 đến năm 1896, NXB Khoa học Xã hội.',
        'Trần Văn Giàu, Chống xâm lăng (Lịch sử Việt Nam 1858 – 1898), NXB Thành phố Hồ Chí Minh.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 11 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'dn-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'dn-profile',
            'Hồ sơ chiến sự 1858 – 1867',
            '<ul><li><strong>Ngày mở màn:</strong> 1/9/1858 (Đà Nẵng)</li><li><strong>Đối phương:</strong> Liên quân Pháp – Tây Ban Nha</li><li><strong>Hiệp ước mất đất đầu tiên:</strong> Nhâm Tuất (5/6/1862)</li><li><strong>Mốc mất toàn bộ Nam Kỳ:</strong> 20 – 24/6/1867</li><li><strong>Anh hùng tiêu biểu:</strong> Nguyễn Tri Phương, Trương Định, Nguyễn Trung Trực</li></ul>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'dn-lead',
            '<p>Giữa thế kỷ XIX, chủ nghĩa tư bản phương Tây đẩy mạnh tìm kiếm thị trường, nguyên liệu và thuộc địa tại châu Á. Tại Việt Nam, chế độ phong kiến nhà Nguyễn lâm vào khủng hoảng kinh tế – xã hội trầm trọng, trong khi chính sách bảo thủ bế quan tỏa cảng khiến đất nước bị cô lập. Lấy cớ bảo vệ giáo sĩ và tự do truyền đạo, sáng ngày <strong>1/9/1858</strong>, liên quân Pháp – Tây Ban Nha do Phó Đô đốc Rigault de Genouilly chỉ huy nổ súng bắn phá các đồn lũy ở bán đảo Sơn Trà (Đà Nẵng), mở đầu quá trình thực dân Pháp xâm lược Việt Nam.</p><p>Mặc dù bước đầu bị sa lầy trước kế sách kháng chiến tại Đà Nẵng, lợi thế hỏa lực vượt trội cùng thái độ nhu nhược, cầu hòa của triều đình Huế đã giúp thực dân Pháp chuyển mũi nhọn đánh chiếm vùng châu thổ giàu có Nam Kỳ và hoàn tất việc biến <strong>Nam Kỳ Lục tỉnh</strong> thành đất thuộc địa trực tiếp vào tháng 6/1867.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('dn-h-danang', 2, '1. Kế sách “đánh nhanh thắng nhanh” phá sản ở Đà Nẵng và cuộc chuyển hướng vào Gia Định'),
      sectionRowWrap(
        'dn-wrap-right-dn',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('dn-map-single', {
            url: img(1).url,
            title: img(1).title,
            caption: img(1).caption,
            credit: img(1).credit,
            yearLabel: img(1).yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'dn-danang-text',
            '<p>Đà Nẵng được thực dân Pháp chọn làm điểm tấn công đầu tiên bởi đây là cảng biển sâu rộng, thuận lợi cho tàu chiến neo đậu, lại nằm cách kinh đô Huế chỉ khoảng 100 km về phía Bắc. Pháp tính toán chỉ cần đánh nhanh chiếm được Đà Nẵng, rồi vượt đèo Hải Vân đánh thẳng ra Huế là sẽ ép được triều đình Tự Đức đầu hàng sớm. Tuy nhiên, thực tế chiến trường đã làm đảo lộn kế hoạch của đối phương.</p><p>Triều đình Huế cử Tổng thống quân vụ <strong>Nguyễn Tri Phương</strong> vào trực tiếp chỉ huy mặt trận Quảng Nam. Ông cho đắp lũy dài từ Hải Châu vào Thanh Khê, lập phòng tuyến <strong>Liên Trì</strong> bao vây chặt các vị trí đóng quân của địch, đồng thời tổ chức nhân dân thực hiện nghiêm ngặt kế sách <em>“vườn không nhà trống”</em>. Do thiếu lương thực tiếp tế, khí hậu nhiệt đới khắc nghiệt và vấp phải sự tập kích liên tục của quân dân địa phương, liên quân Pháp – Tây Ban Nha rơi vào thế bế tắc, không thể tiến sâu vào đất liền và chịu nhiều tổn thất vì bệnh tật suốt 5 tháng ròng.</p><p>Không khuất phục được phòng tuyến Đà Nẵng, tháng 2/1859 Rigault de Genouilly quyết định rút phần lớn lực lượng theo đường biển vào đánh chiếm <strong>Gia Định</strong> — vựa lúa lớn của cả nước và là bàn đạp chiến lược kiểm soát toàn bộ sông Mê Kông. Ngày 17/2/1859, trước hỏa lực đại bác mạnh mẽ từ tàu chiến Pháp, thành Gia Định thất thủ. Sau khi tái lập trật tự mặt trận, năm 1860 Nguyễn Tri Phương tiếp tục được điều vào Nam xây dựng hệ thống phòng ngự quy mô lớn mang tên <strong>Đại đồn Chí Hòa (Kỳ Hòa)</strong> nhằm bao vây và giam chân quân Pháp trong khu vực Sài Gòn – Chợ Lớn. Nhưng khi chiến tranh ở Trung Quốc tạm lắng (Hiệp ước Bắc Kinh 1860), Pháp dồn thêm binh lực và hỏa lực hiện đại mở cuộc tổng công kích hạ Đại đồn Chí Hòa trong hai ngày 24 – 25/2/1861.</p>',
          ),
        ],
        40,
      ),

      headingBlock('dn-h-fronts', 2, '2. Ba mặt trận đối kháng định đoạt số phận Nam Kỳ (1858 – 1867)'),
      sectionRow3Col(
        'dn-3col-fronts',
        [
          calloutBlock(
            'dn-front-1',
            'Mặt trận Đà Nẵng (1858 – 1859)',
            '<p>Quân dân do Nguyễn Tri Phương chỉ huy áp dụng chiến thuật phòng thủ chiều sâu và <em>vườn không nhà trống</em>, làm thất bại âm mưu đánh thẳng ra Huế của thực dân Pháp trong giai đoạn mở màn.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'dn-front-2',
            'Đại đồn Chí Hòa & Hòa ước 1862',
            '<p>Sau khi mất Đại đồn Chí Hòa (2/1861), Pháp chiếm Định Tường, Biên Hòa, Vĩnh Long. Trước áp lực quân sự và lo sợ khởi nghĩa nông dân ở Bắc Kỳ, triều đình Huế ký <strong>Hòa ước Nhâm Tuất (5/6/1862)</strong> cắt 3 tỉnh miền Đông cho Pháp.</p>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'dn-front-3',
            'Kháng chiến nhân dân bất khuất',
            '<p>Bất chấp lệnh bãi binh của triều đình, nhân dân Nam Kỳ vẫn tự vũ trang chống giặc bền bỉ dưới ngọn cờ của <strong>Trương Định</strong> (Gò Công), <strong>Nguyễn Trung Trực</strong> (đốt tàu Espérance trên sông Nhật Tảo), Võ Duy Dương, Nguyễn Hữu Huân.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'dn-strategy-analysis',
        '<p>Dưới góc nhìn quân sự và xã hội học lịch sử, thất bại liên tiếp từ Đà Nẵng đến Nam Kỳ Lục tỉnh bắt nguồn từ sự chênh lệch sâu sắc trên cả hai phương diện: <em>kỹ thuật quân sự hiện đại</em> và <em>đường lối lãnh đạo kháng chiến</em>. Phía thực dân Pháp huy động hạm đội tàu bọc thép chạy bằng hơi nước, pháo rãnh xoắn có tầm bắn xa và đội ngũ sĩ quan từng dày dạn chiến trường châu Âu. Trong khi đó, quân đội nhà Nguyễn chủ yếu dựa vào pháo đồng nạp đạn đằng nòng kiểu cũ, súng hỏa mai thô sơ và hệ thống thành lũy đất đá dễ bị đánh sập trước hỏa lực công phá mạnh. Tuy nhiên, nguyên nhân quyết định sâu xa hơn lại nằm ở sự bảo thủ chính trị của triều đình Huế: thay vì dựa vào sức mạnh toàn dân, khuyến khích cải cách vũ khí – công nghệ và phối hợp chặt chẽ với các phong trào nghĩa quân đang sục sôi khắp lục tỉnh, triều đình Tự Đức lại lo ngại sức mạnh tự phát của quần chúng, liên tục ra chiếu dụ bãi binh và ảo tưởng rằng nhượng bộ ngoại giao có thể đổi lấy hòa bình bền vững. Chính khoảng cách ngày càng lớn giữa ý chí kiên cường của nhân dân Nam Kỳ với thái độ dao động của bộ máy phong kiến cầm quyền đã khiến đất nước đánh mất những cơ hội quan trọng để chặn đứng làn sóng xâm lược ngay tại ngưỡng cửa miền Nam.</p><p>Mặc dù vậy, phong trào kháng chiến nhân dân Nam Kỳ giai đoạn 1858 – 1867 vẫn để lại di sản tinh thần vô cùng lớn lao cho toàn bộ lịch sử chống ngoại xâm cận đại. Những tác phẩm văn chương yêu nước rực lửa của Nguyễn Đình Chiểu (như <em>Văn tế nghĩa sĩ Cần Giuộc</em>, <em>Chạy giặc</em>), tinh thần bất chấp cái chết của những người nông dân nghĩa sĩ chân lấm tay bùn, cùng ý chí kiên trung của Trương Định, Nguyễn Trung Trực và Võ Duy Dương đã trực tiếp đặt nền móng cho truyền thống đấu tranh bất khuất trên vùng đất phương Nam. Thực dân Pháp có thể ép triều đình ký giấy nhượng đất, nhưng chúng phải mất hàng thập kỷ sau đó vẫn chưa thể dập tắt hoàn toàn ngọn lửa kháng chiến trong lòng nhân dân Nam Kỳ.</p>',
      ),

      timelineBlock(
        'dn-timeline',
        'Diễn biến chính cuộc xâm lược Nam Kỳ Lục tỉnh (1858 – 1867)',
        'Phong cách điện ảnh ngang (CINEMATIC_BACKDROP): cuộn ngang theo dõi 9 năm mất dần Nam Kỳ.',
        [
          {
            id: 'dn-n1',
            year: '1858',
            dateLabel: '1/9/1858',
            title: 'Liên quân Pháp – Tây Ban Nha nổ súng tại Đà Nẵng',
            description:
              'Mở đầu chiến tranh xâm lược Việt Nam; quân dân ta lập phòng tuyến cầm chân địch suốt 5 tháng.',
            locationName: 'Đà Nẵng',
            thumbnailUrl: img(0).url,
          },
          {
            id: 'dn-n2',
            year: '1859',
            dateLabel: '17/2/1859',
            title: 'Pháp đánh chiếm thành Gia Định',
            description:
              'Rời Đà Nẵng tiến vào phía Nam nhằm cắt nguồn tiếp tế lúa gạo và chiếm vị trí cửa ngõ sông Mê Kông.',
            locationName: 'Gia Định',
            thumbnailUrl: img(1).url,
          },
          {
            id: 'dn-n3',
            year: '1861',
            dateLabel: '24 – 25/2/1861',
            title: 'Đại đồn Chí Hòa thất thủ',
            description:
              'Quân Pháp tập trung binh lực lớn phá vỡ phòng tuyến kiên cố nhất của triều đình Huế tại miền Nam.',
            locationName: 'Sài Gòn – Chợ Lớn',
            thumbnailUrl: img(2).url,
          },
          {
            id: 'dn-n4',
            year: '1862',
            dateLabel: '5/6/1862',
            title: 'Ký Hòa ước Nhâm Tuất',
            description:
              'Triều đình Huế nhượng 3 tỉnh miền Đông Nam Kỳ cùng đảo Côn Lôn và bồi thường 20 triệu franc chiến phí.',
            locationName: 'Sài Gòn',
            thumbnailUrl: img(3).url,
          },
          {
            id: 'dn-n5',
            year: '1867',
            dateLabel: '20 – 24/6/1867',
            title: 'Pháp chiếm trọn 3 tỉnh miền Tây',
            description:
              'Lợi dụng thái độ thiếu chuẩn bị và bất lực của triều đình, Pháp chiếm Vĩnh Long, An Giang, Hà Tiên, lập Nam Kỳ thuộc địa.',
            locationName: 'Miền Tây Nam Kỳ',
            thumbnailUrl: img(0).url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      galleryBlock('dn-gallery', {
        title: 'Bộ sưu tập tư liệu: Kháng chiến chống Pháp giai đoạn đầu (1858 – 1867)',
        layout: MediaDisplayLayout.CAROUSEL,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Hình ảnh tư liệu về các phòng tuyến, chiến trường Nam Kỳ và tinh thần quật khởi của nhân dân.',
        items: toGalleryItems('dn', imgs),
      }),

      headingBlock('dn-h-compare', 2, '3. Chuyển biến cục diện từ Hòa ước Nhâm Tuất (1862) đến biến cố 1867'),
      comparisonTableBlock(
        'dn-compare',
        'So sánh phạm vi chiếm đóng và tính chất kháng chiến giữa năm 1862 và năm 1867',
        'Sau Hòa ước Nhâm Tuất (6/1862)',
        'Sau biến cố Nam Kỳ Lục tỉnh (6/1867)',
        [
          {
            criteria: 'Lãnh thổ bị Pháp chiếm giữ',
            colA: '3 tỉnh miền Đông (Gia Định, Định Tường, Biên Hòa) và đảo Côn Lôn',
            colB: 'Toàn bộ 6 tỉnh Nam Kỳ (thêm Vĩnh Long, An Giang, Hà Tiên)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Hình thức xâm chiếm',
            colA: 'Chiến tranh vũ trang kết hợp ép ký hòa ước chính thức',
            colB: 'Đánh úp chớp nhoáng không cần tuyên chiến, triều đình không kháng cự được',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Vai trò của triều đình Huế',
            colA: 'Đầu hàng từng bước, ảo tưởng dùng đàm phán để chuộc lại đất đã mất',
            colB: 'Mất hẳn uy tín và quyền kiểm soát hành chính ở miền Nam',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tinh thần nhân dân Nam Kỳ',
            colA: 'Sục sôi đấu tranh, nổi lên hàng loạt căn cứ kháng chiến (Gò Công, Tân An)',
            colB: 'Chuyển sang khởi nghĩa bền bỉ dài lâu kết hợp đấu tranh văn hóa, thơ ca yêu nước',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      sectionRow2Col(
        'dn-row-hero',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('dn-char', {
            name: 'Nguyễn Tri Phương',
            years: '1800 – 1873',
            role: 'Đại thần trụ cột, Tổng thống quân vụ chỉ huy chống Pháp',
            summary:
              'Là vị tướng gắn liền với cả ba mặt trận lớn chống thực dân Pháp giai đoạn đầu: Đà Nẵng (1858), Đại đồn Chí Hòa (1860 – 1861) và thành Hà Nội (1873). Ông thể hiện trọn vẹn khí tiết kiên trung của người đứng đầu mặt trận quân sự triều Nguyễn.',
            avatarUrl: img(2).url,
          }),
        ],
        [
          quoteBlock(
            'dn-quote',
            'Bao giờ người Tây nhổ hết cỏ nước Nam thì mới hết người Nam đánh Tây.',
            'Nguyễn Trung Trực',
            'Lời khẳng định bất khuất trước khi hy sinh tại Rạch Giá (1868)',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'dn-callout-media',
        'Chiến công sông Nhật Tảo và ý nghĩa tinh thần của phong trào nghĩa quân',
        '<p>Dù trang bị chủ yếu bằng giáo mác, gươm đao thô sơ đối đầu với tàu sắt và đại bác hiện đại, nhân dân Nam Kỳ đã ghi nên những chiến công vang dội. Tiêu biểu là trận phục kích đốt cháy tàu chiến <em>Espérance</em> (Hy Vọng) của Pháp trên vàm <strong>Nhật Tảo</strong> ngày 10/12/1861 do <strong>Nguyễn Trung Trực</strong> chỉ huy, hay các cuộc tập kích liên miên quanh Gò Công của Bình Tây Đại nguyên soái <strong>Trương Định</strong>. Những thắng lợi này chứng minh rằng khi triều đình dao động nhượng bộ, ngọn lửa yêu nước trong nhân dân vẫn luôn cháy bỏng và tự tổ chức thành lực lượng kháng chiến bền bỉ.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img(1).url,
            caption: 'Bản đồ vùng đất Nam Kỳ Lục tỉnh trong giai đoạn kháng chiến 1858 – 1867.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'dn-collapse',
        'Tư liệu mở rộng: Vì sao triều đình Huế thất bại trong đàm phán chuộc đất?',
        '<p>Sau khi ký Hòa ước Nhâm Tuất (1862), vua Tự Đức đặt kỳ vọng lớn vào phái bộ Phan Thanh Giản sang Pháp năm 1863 nhằm thương lượng chuộc lại ba tỉnh miền Đông. Tuy nhiên, về phía thực dân Pháp, chiến lược dài hạn là biến toàn bộ châu thổ sông Mê Kông thành bàn đạp tiến lên phía Bắc và mở đường thương mại sang miền Tây Nam Trung Quốc. Vì vậy, mọi nhượng bộ hòa bình không kèm sức mạnh quân sự hay cải cách nội tại chỉ càng kích thích Pháp lấn tới, dẫn đến việc tướng La Grandière bất ngờ đánh chiếm nốt 3 tỉnh miền Tây (Vĩnh Long, An Giang, Hà Tiên) chỉ trong 4 ngày tháng 6/1867.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('dn-faq', 'Câu hỏi thường gặp về giai đoạn 1858 – 1867', [
        {
          id: 'dn-faq-1',
          question: 'Vì sao thực dân Pháp không đánh thẳng vào Huế mà chọn Đà Nẵng năm 1858?',
          answer:
            'Đà Nẵng là cảng nước sâu thuận tiện cho tàu chiến cơ động, gần Huế nhất để đe dọa triều đình và dễ nhận sự tiếp viện từ lực lượng hải quân hoạt động tại Biển Đông.',
        },
        {
          id: 'dn-faq-2',
          question: 'Nội dung cốt lõi khiến Hòa ước Nhâm Tuất (1862) gây bất lợi nghiêm trọng là gì?',
          answer:
            'Đây là lần đầu tiên triều đình Huế chính thức công nhận chủ quyền của Pháp trên một phần lãnh thổ Việt Nam (3 tỉnh miền Đông Nam Kỳ và đảo Côn Lôn), đồng thời phải bồi thường chiến phí nặng nề và mở 3 cửa biển cho Pháp buôn bán.',
        },
        {
          id: 'dn-faq-3',
          question: 'Vì sao Phan Thanh Giản và triều đình để mất 3 tỉnh miền Tây không qua trận đánh lớn?',
          answer:
            'Sự chênh lệch vũ khí quá lớn, cô lập hậu phương sau khi mất miền Đông, cùng đường lối cầu hòa thụ động của triều đình Huế khiến các thành Vĩnh Long, An Giang, Hà Tiên nhanh chóng thất thủ trước cuộc hành quân chớp nhoáng tháng 6/1867.',
        },
      ]),

      quizBlock(
        'dn-quiz',
        'Tháng 6/1867, thực dân Pháp đã đánh chiếm ba tỉnh miền Tây Nam Kỳ nào để hoàn tất thôn tính Nam Kỳ Lục tỉnh?',
        [
          { id: 'o1', text: 'Vĩnh Long, An Giang, Hà Tiên', isCorrect: true },
          { id: 'o2', text: 'Gia Định, Định Tường, Biên Hòa', isCorrect: false },
          { id: 'o3', text: 'Bình Thuận, Khánh Hòa, Phú Yên', isCorrect: false },
          { id: 'o4', text: 'Quảng Nam, Quảng Ngãi, Bình Định', isCorrect: false },
        ],
        'Sau khi chiếm 3 tỉnh miền Đông (Gia Định, Định Tường, Biên Hòa) qua Hòa ước Nhâm Tuất 1862, tháng 6/1867 Pháp chiếm nốt 3 tỉnh miền Tây là Vĩnh Long, An Giang và Hà Tiên để lập thuộc địa Nam Kỳ.',
      ),
    ],
  };
}

function buildHoaUoc1884Article(): FlagshipArticleInput {
  const slug = 'hoa-uoc-giap-than-patenotre-1884';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const img = (idx: number) => imgs[Math.min(idx, imgs.length - 1)];

  return {
    slug,
    title: 'Hòa ước Giáp Thân (Patenôtre, 6/6/1884): Việt Nam trở thành nước thuộc địa nửa phong kiến',
    summary:
      'Ngày 6/6/1884, sau khi đánh chiếm Bắc Kỳ lần thứ hai và tấn công cửa biển Thuận An, thực dân Pháp ép triều đình Huế ký Hòa ước Giáp Thân (Patenôtre) gồm 19 điều khoản. Văn kiện này xóa bỏ nền độc lập chủ quyền của triều Nguyễn, chia cắt Việt Nam thành ba xứ với ba chế độ cai trị khác nhau và đánh dấu sự ra đời của chế độ thuộc địa nửa phong kiến kéo dài tới năm 1945.',
    categorySlug: 'hoi-nghi-hiep-uoc',
    topicSlug: 'khang-chien-chong-phap-1858-1896',
    dateText: '6/6/1884',
    startYear: 1884,
    endYear: 1884,
    coverImageUrl: img(0).url,
    coverCaption: img(0).caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Hòa ước Patenôtre 1884',
        'Hiệp ước Giáp Thân 6/6/1884',
        'Chế độ chia cắt ba kỳ',
        'Thuộc địa nửa phong kiến',
      ],
      sources: [
        'Viện Sử học, Lịch sử Việt Nam – Tập 6: Từ năm 1858 đến năm 1896, NXB Khoa học Xã hội.',
        'Nguyễn Thế Anh, Việt Nam thời Pháp đô hộ, NXB Văn học.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 11 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'gt-row-intro',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          calloutBlock(
            'gt-profile',
            'Hồ sơ văn kiện 6/6/1884',
            '<ul><li><strong>Tên văn kiện:</strong> Hòa ước Giáp Thân (Patenôtre)</li><li><strong>Ngày ký:</strong> 6/6/1884 tại Kinh đô Huế</li><li><strong>Đại diện Pháp:</strong> Công sứ Jules Patenôtre</li><li><strong>Quy mô:</strong> 19 điều khoản</li><li><strong>Hệ quả:</strong> Chia nước ta thành Bắc Kỳ, Trung Kỳ, Nam Kỳ</li></ul>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'gt-lead',
            '<p>Hơn hai thập kỷ kể từ tiếng súng đầu tiên ở Đà Nẵng năm 1858, thực dân Pháp từng bước hoàn tất quá trình chinh phục từ Nam ra Bắc bằng cả sức mạnh quân sự lẫn sức ép ngoại giao. Sau cuộc tấn công Bắc Kỳ lần hai (1882 – 1883) và đòn đánh trực diện vào cửa biển <strong>Thuận An</strong> (cách kinh đô Huế chỉ 12 km), triều đình nhà Nguyễn đã mất hoàn toàn khả năng kháng cự chính quy.</p><p>Hòa ước <strong>Giáp Thân (6/6/1884)</strong> — do đại diện Pháp Jules Patenôtre ký với triều đình Huế — là văn kiện mang tính chốt hạ về mặt pháp lý thuộc địa, chính thức khép lại kỷ nguyên độc lập của nhà nước phong kiến Việt Nam và biến đất nước thành một <strong>nước thuộc địa nửa phong kiến</strong>.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('gt-h-context', 2, '1. Từ biến cố Bắc Kỳ lần hai (1882 – 1883) đến Hòa ước Quý Mùi và Giáp Thân'),
      sectionRowWrap(
        'gt-wrap-left-gt',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('gt-carousel-mini', {
            title: 'Tư liệu biến cố 1882 – 1884',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.ARCHIVE,
            caption: 'Hình ảnh lịch sử về kinh thành Huế, Bắc Kỳ và buổi ký kết Hòa ước Patenôtre.',
            items: toGalleryItems('gt-mini', [img(0), img(1), img(2)]),
          }),
        ],
        [
          textBlock(
            'gt-context-text',
            '<p>Sau khi chiếm trọn Nam Kỳ năm 1867 và ép triều đình ký Hòa ước Giáp Tuất (1874), thực dân Pháp ráo riết mở rộng sang vùng đồng bằng sông Hồng để tìm con đường thông thương lên Tây Nam Trung Quốc. Tháng 4/1882, đại tá Henri Rivière đổ bộ đánh chiếm thành Hà Nội; Tổng đốc <strong>Hoàng Diệu</strong> anh dũng chỉ huy chiến đấu rồi tuẫn tiết theo thành ngày 25/4/1882. Tuy nhiên, cũng như lần thứ nhất năm 1873, quân dân Bắc Kỳ phối hợp với quân Cờ Đen lập chiến công vang dội tại <strong>Cầu Giấy lần thứ hai</strong> (19/5/1883), tiêu diệt Henri Rivière ngay trên chiến trường.</p><p>Cái chết của Rivière khiến giới cầm quyền Paris quyết tâm dứt điểm bằng hỏa lực mạnh hơn. Tháng 8/1883, giữa lúc triều đình Huế đang rơi vào rối ren cung đình sau khi vua Tự Đức qua đời (7/1883), hạm đội Pháp do Đô đốc Courbet chỉ huy bất ngờ nã pháo dữ dội và đánh chiếm cửa biển <strong>Thuận An</strong>. Kinh đô Huế hoàn toàn bị đe dọa trực tiếp. Ngày <strong>25/8/1883</strong>, triều đình Huế buộc phải ký <strong>Hòa ước Quý Mùi (Hòa ước Harmand)</strong> chấp nhận sự bảo hộ của Pháp trên toàn bộ lãnh thổ còn lại.</p><p>Tuy vậy, giới chính khách Pháp nhận thấy một số điều khoản quá hà khắc của Hòa ước Harmand (như cắt thêm tỉnh Bình Thuận sáp nhập vào Nam Kỳ và giao Thanh – Nghệ – Tĩnh cho Bắc Kỳ) gây phản ứng gay gắt trong triều đình Huế, đồng thời chưa giải quyết triệt để quan hệ tông – phiên giữa nhà Nguyễn với nhà Thanh. Sau khi ký Hiệp ước Thiên Tân (5/1884) để nhà Thanh rút quân khỏi Bắc Kỳ, chính phủ Pháp cử <strong>Jules Patenôtre</strong> vào Huế ký một bản hòa ước mới mềm mỏng hơn về câu chữ hình thức nhưng giữ nguyên toàn bộ thực chất quyền thống trị: đó chính là <strong>Hòa ước Giáp Thân ngày 6/6/1884</strong>.</p>',
          ),
        ],
        40,
      ),

      headingBlock('gt-h-divide', 2, '2. Chính sách “chia để trị” ba kỳ theo Hòa ước Patenôtre'),
      sectionRow3Col(
        'gt-3col-divide',
        [
          calloutBlock(
            'gt-part-1',
            'Nam Kỳ — Xứ thuộc địa',
            '<p>Đặt dưới quyền cai trị trực tiếp của <strong>Thống đốc người Pháp</strong>. Toàn bộ bộ máy hành chính, thuế khóa, pháp luật và tư pháp hoàn toàn tách khỏi triều đình Huế và chịu sự điều chỉnh trực tiếp từ Bộ Thuộc địa tại Paris.</p>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'gt-part-2',
            'Bắc Kỳ — Nửa bảo hộ',
            '<p>Trên danh nghĩa vẫn thuộc nhà Nguyễn nhưng thực quyền nằm hoàn toàn trong tay <strong>Thống sứ Pháp</strong> và hệ thống Công sứ Pháp tại từng tỉnh. Mọi quyết định của quan lại bản xứ đều phải thông qua sự chuẩn y của chính quyền bảo hộ.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'gt-part-3',
            'Trung Kỳ — Bảo hộ hình thức',
            '<p>Vùng đất giao cho triều đình Huế trực tiếp quản lý bề ngoài để duy trì vỏ bọc quân chủ, song quyền đối ngoại, tài chính, quân sự đều bị <strong>Khâm sứ Trung Kỳ</strong> đặt ngay tại Huế kiểm soát chặt chẽ.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'gt-impact-analysis',
        '<p>Dưới lăng kính lịch sử pháp lý và quan hệ quốc tế, việc ký kết Hòa ước Giáp Thân ngày 6/6/1884 tạo ra sự chuyển biến cấu trúc sâu sắc đối với toàn bộ bán đảo Đông Dương. Từ một vương triều độc lập có chủ quyền ngoại giao riêng, thiết lập quan hệ bang giao chính thức với nhiều quốc gia châu Á, Đại Nam bị tước đoạt hoàn toàn quyền tự quyết về đối ngoại, thuế quan, quân sự và khai thác tài nguyên. Một hệ quả chiến lược khác ít được chú ý hơn nhưng có tác động kéo dài suốt thế kỷ XX là việc chính quyền thực dân thiết lập <strong>Liên bang Đông Dương</strong> (1887), đặt ba kỳ của Việt Nam chung một khung cai trị với Lào và Campuchia, qua đó phục vụ tối đa cho mục tiêu khai thác thuộc địa quy mô lớn và kiểm soát an ninh toàn vùng. Những chính sách phân hóa hành chính, pháp luật và thuế khóa khác nhau giữa Bắc Kỳ, Trung Kỳ và Nam Kỳ không chỉ gây chia cắt về mặt tổ chức mà còn tạo ra sự khác biệt đáng kể trong tốc độ phát triển kinh tế – xã hội giữa các miền suốt thời kỳ Pháp thuộc.</p><p>Tuy nhiên, thực tế lịch sử đã chứng minh rằng văn kiện ký trên bàn ngoại giao dưới họng pháo tàu chiến không bao giờ có thể triệt tiêu ý chí độc lập của cả một dân tộc. Ngay trong lòng triều đình Huế, mâu thuẫn giữa phái chủ hòa cam chịu và phái chủ chiến kiên quyết chống giặc ngày càng gay gắt, bùng phát thành cuộc phản công đêm 4 rạng sáng 5/7/1885 và sự ra đời của <strong>Chiếu Cần Vương</strong> (13/7/1885). Bước ngoặt năm 1884 – 1885 đồng thời khép lại ảo tưởng dựa vào triều đình phong kiến cũ để bảo vệ độc lập, thúc đẩy các thế hệ sĩ phu, trí thức yêu nước Việt Nam bước sang giai đoạn tìm kiếm những con đường cứu nước mới mẻ hơn — từ phong trào Đông Du, Duy Tân đầu thế kỷ XX cho tới con đường cách mạng vô sản năm 1930.</p>',
      ),

      timelineBlock(
        'gt-timeline',
        'Chuỗi sự kiện dẫn tới Hòa ước Giáp Thân và phản kháng Cần Vương (1882 – 1885)',
        'Những cột mốc quyết định chấm dứt nền độc lập phong kiến và mở màn phong trào Cần Vương.',
        [
          {
            id: 'gt-n1',
            year: '1882',
            dateLabel: '25/4/1882',
            title: 'Pháp hạ thành Hà Nội lần hai',
            description:
              'Henri Rivière đánh chiếm thành Hà Nội; Tổng đốc Hoàng Diệu kiên cường giữ thành rồi tuẫn tiết nêu gương trung nghĩa.',
            locationName: 'Hà Nội',
          },
          {
            id: 'gt-n2',
            year: '1883',
            dateLabel: '19/5/1883',
            title: 'Chiến thắng Cầu Giấy lần thứ hai',
            description:
              'Lực lượng kháng chiến và quân Cờ Đen tiêu diệt Henri Rivière, khiến nước Pháp chấn động và tăng viện lớn.',
            locationName: 'Cầu Giấy (Hà Nội)',
          },
          {
            id: 'gt-n3',
            year: '1883',
            dateLabel: '25/8/1883',
            title: 'Hòa ước Quý Mùi (Harmand)',
            description:
              'Sau trận đánh cửa biển Thuận An, triều đình Huế ký hòa ước đầu tiên thừa nhận quyền bảo hộ của Pháp.',
            locationName: 'Huế',
          },
          {
            id: 'gt-n4',
            year: '1884',
            dateLabel: '6/6/1884',
            title: 'Hòa ước Giáp Thân (Patenôtre)',
            description:
              'Xác lập nền bảo hộ toàn diện gồm 19 điều khoản, chính thức biến Việt Nam thành nước thuộc địa nửa phong kiến.',
            locationName: 'Huế',
          },
          {
            id: 'gt-n5',
            year: '1885',
            dateLabel: '5 – 13/7/1885',
            title: 'Phản công kinh thành Huế & Chiếu Cần Vương',
            description:
              'Phái chủ chiến do Tôn Thất Thuyết đứng đầu đánh úp đồn Mang Cá bất thành, đưa vua Hàm Nghi xuất bôn phát động phong trào Cần Vương cả nước.',
            locationName: 'Huế & Tân Sở (Quảng Trị)',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showLocation: true,
        },
      ),

      headingBlock('gt-h-compare', 2, '3. Đối chiếu Hòa ước Quý Mùi (1883) và Hòa ước Giáp Thân (1884)'),
      comparisonTableBlock(
        'gt-compare',
        'Sự điều chỉnh mang tính xoa dịu nhưng giữ nguyên bản chất thống trị của Pháp',
        'Hòa ước Quý Mùi (25/8/1883)',
        'Hòa ước Giáp Thân (6/6/1884)',
        [
          {
            criteria: 'Số lượng điều khoản',
            colA: '27 điều khoản cứng rắn',
            colB: '19 điều khoản điều chỉnh mềm dẻo hơn về hình thức',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Phạm vi quản lý của triều đình Trung Kỳ',
            colA: 'Mất Bình Thuận (nhập Nam Kỳ) và Thanh – Nghệ – Tĩnh (nhập Bắc Kỳ)',
            colB: 'Được trả lại danh nghĩa quản lý Bình Thuận và Thanh – Nghệ – Tĩnh',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quan hệ đối ngoại',
            colA: 'Pháp hoàn toàn đại diện đối ngoại của Việt Nam',
            colB: 'Pháp hoàn toàn đại diện đối ngoại; chấm dứt quan hệ tông – phiên với nhà Thanh',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Bản chất chính trị',
            colA: 'Xóa bỏ chủ quyền độc lập của Việt Nam',
            colB: 'Hoàn tất cơ sở pháp lý thiết lập chế độ thuộc địa nửa phong kiến',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      galleryBlock('gt-gallery', {
        title: 'Dải ảnh bảo tàng: Kinh đô Huế và buổi chuyển giao lịch sử năm 1884',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Tư liệu kiến trúc hoàng cung và không gian lịch sử xung quanh biến cố Hòa ước Patenôtre.',
        items: toGalleryItems('gt', imgs),
      }),

      characterBlock('gt-char', {
        name: 'Tôn Thất Thuyết',
        years: '1839 – 1913',
        role: 'Thượng thư bộ Binh, người đứng đầu phái chủ chiến triều Nguyễn',
        summary:
          'Không chấp nhận sự đầu hàng nhục nhã sau hai bản hòa ước 1883 và 1884, Tôn Thất Thuyết bí mật tích trữ vũ khí, xây dựng sơn phòng Tân Sở và lãnh đạo cuộc phản công đêm 4 rạng sáng 5/7/1885 tại kinh thành Huế, mở đầu phong trào Cần Vương hào hùng.',
        avatarUrl: img(3).url,
        detailContent:
          '<p>Xuất thân từ hoàng tộc triều Nguyễn, Tôn Thất Thuyết từng tham gia nhiều trận chiến bảo vệ Bắc Kỳ trước khi trở về kinh giữ chức phụ chính đại thần. Ông đại diện cho ý chí kháng chiến cuối cùng trong nội bộ triều đình Huế trước sự nhu nhược của phe chủ hòa.</p>',
      }),

      quoteBlock(
        'gt-quote',
        'Từ xưa kế sách chống giặc không ngoài ba điều: đánh, giữ, hòa. Đánh không được thì giữ, giữ không được mới hòa — nhưng hòa để mất nước thì quyết không thể dung thứ.',
        'Tinh thần phái chủ chiến triều Nguyễn',
        'Phản ánh bối cảnh chính trị dẫn tới đêm phản công 5/7/1885 tại Huế',
      ),

      calloutBlock(
        'gt-seal-callout',
        'Chi tiết mang tính biểu tượng: Nghi thức nấu chảy chiếc ấn “Việt Nam Quốc vương chi ấn”',
        '<p>Ngay sau khi ký kết Hòa ước Giáp Thân ngày 6/6/1884, đại diện thực dân Pháp <strong>Jules Patenôtre</strong> yêu cầu triều đình Huế giao nộp chiếc ấn bạc mạ vàng hình lạc đà mà nhà Thanh đã ban phong cho vua Gia Long năm 1804 để đem ra <strong>nấu chảy</strong> ngay trước mặt quan lại hai bên. Hành động mang tính biểu tượng gay gắt này nhằm tuyên bố trước quốc tế rằng mối liên hệ tông – phiên truyền thống giữa Việt Nam và Trung Hoa chính thức chấm dứt, đồng thời xác nhận chỉ duy nhất chính quyền Pháp mới có quyền đại diện ngoại giao cho Đại Nam.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img(2).url,
            caption: 'Không gian ngoại giao lịch sử tại kinh thành Huế năm 1884.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'gt-term-collapse',
        'Tư liệu mở rộng: Hiểu đúng khái niệm “thuộc địa nửa phong kiến”',
        '<p>Sau Hòa ước Giáp Thân 1884, Việt Nam không bị xóa sổ hoàn toàn bộ máy vua quan cũ như một số thuộc địa khác, mà thực dân Pháp duy trì song song hai tầng cấu trúc: <em>quyền lực thực tế thuộc bộ máy thực dân Pháp</em> (thuộc địa), còn <em>vỏ bọc cai trị cấp trung và cơ sở làng xã vẫn giữ lại triều đình phong kiến tay sai cùng quan hệ bóc lột địa tô phong kiến</em> (nửa phong kiến). Chính đặc điểm cấu trúc này tạo nên hai mâu thuẫn cơ bản bao trùm xã hội Việt Nam đầu thế kỷ XX: mâu thuẫn dân tộc (giữa toàn thể nhân dân Việt Nam với thực dân Pháp) và mâu thuẫn giai cấp (giữa nông dân với địa chủ phong kiến).</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('gt-faq', 'Câu hỏi thường gặp về Hòa ước Giáp Thân (6/6/1884)', [
        {
          id: 'gt-faq-1',
          question: 'Vì sao Pháp phải ký thêm Hòa ước 1884 sau khi đã có Hòa ước 1883?',
          answer:
            'Pháp muốn xoa dịu phản ứng của triều đình Huế bằng cách điều chỉnh lại ranh giới Trung Kỳ (trả Bình Thuận và Thanh – Nghệ – Tĩnh về trên danh nghĩa), đồng thời chốt chặt tính pháp lý quốc tế để loại bỏ ảnh hưởng của nhà Thanh.',
        },
        {
          id: 'gt-faq-2',
          question: 'Chính sách “chia để trị” của Pháp sau 1884 gây hậu quả lâu dài gì?',
          answer:
            'Việc tách thành ba kỳ với ba chế độ pháp lý, hành chính và thuế khóa khác nhau làm suy yếu sự thống nhất kinh tế – văn hóa, đồng thời cản trở sự phối hợp liên vùng của phong trào yêu nước.',
        },
        {
          id: 'gt-faq-3',
          question: 'Người dân Việt Nam có chấp nhận Hòa ước Giáp Thân không?',
          answer:
            'Tuyệt đối không. Chưa đầy một năm sau, phái chủ chiến tổ chức phản công tại Huế (7/1885), phát động phong trào Cần Vương lan rộng khắp Bắc Kỳ và Trung Kỳ suốt hơn một thập kỷ.',
        },
      ]),

      quizBlock(
        'gt-quiz',
        'Hòa ước nào được ký ngày 6/6/1884 đánh dấu việc Việt Nam chính thức trở thành nước thuộc địa nửa phong kiến?',
        [
          { id: 'o1', text: 'Hòa ước Giáp Thân (Hòa ước Patenôtre)', isCorrect: true },
          { id: 'o2', text: 'Hòa ước Nhâm Tuất (1862)', isCorrect: false },
          { id: 'o3', text: 'Hòa ước Giáp Tuất (1874)', isCorrect: false },
          { id: 'o4', text: 'Hiệp định Genève (1954)', isCorrect: false },
        ],
        'Hòa ước Giáp Thân (Patenôtre) ký ngày 6/6/1884 gồm 19 điều khoản đã hoàn tất quá trình thiết lập nền bảo hộ của Pháp trên toàn lãnh thổ, biến Việt Nam thành nước thuộc địa nửa phong kiến.',
      ),
    ],
  };
}

function buildThanhLapDangArticle(): FlagshipArticleInput {
  const slug = 'thanh-lap-dang-cong-san-viet-nam-3-2-1930';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const img = (idx: number) => imgs[Math.min(idx, imgs.length - 1)];

  return {
    slug,
    title: 'Thành lập Đảng Cộng sản Việt Nam (3/2/1930): Bước ngoặt của cách mạng giải phóng dân tộc',
    summary:
      'Đầu năm 1930, trước tình trạng ba tổ chức cộng sản hoạt động riêng rẽ làm phân tán lực lượng cách mạng, Nguyễn Ái Quốc với tư cách phái viên Quốc tế Cộng sản đã chủ trì Hội nghị hợp nhất tại Cửu Long (Hương Cảng, Trung Quốc). Sự ra đời của Đảng Cộng sản Việt Nam cùng Cương lĩnh chính trị đầu tiên đã chấm dứt cuộc khủng hoảng kéo dài về đường lối cứu nước và giai cấp lãnh đạo từ cuối thế kỷ XIX.',
    categorySlug: 'su-kien',
    topicSlug: 'phong-trao-dan-toc-1919-1930',
    dateText: '3/2/1930',
    startYear: 1930,
    endYear: 1930,
    coverImageUrl: img(0).url,
    coverCaption: img(0).caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Hội nghị hợp nhất thành lập Đảng 1930',
        'Cương lĩnh chính trị đầu tiên 2/1930',
        'Chánh cương vắn tắt – Sách lược vắn tắt',
        'Nguyễn Ái Quốc hợp nhất ba tổ chức cộng sản',
      ],
      sources: [
        'Hồ Chí Minh Toàn tập – Tập 3 (1930 – 1945), NXB Chính trị Quốc gia Sự thật.',
        'Đảng Cộng sản Việt Nam, Văn kiện Đảng Toàn tập – Tập 2 (1930), NXB Chính trị Quốc gia.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'dcs-row-intro',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          singleImageBlock('dcs-lead-img', {
            url: img(0).url,
            title: img(0).title,
            caption: img(0).caption,
            credit: img(0).credit,
            yearLabel: img(0).yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          calloutBlock(
            'dcs-profile',
            'Hồ sơ sự kiện 3/2/1930',
            '<ul><li><strong>Thời gian hợp nhất:</strong> 6/1 – 7/2/1930 (lấy 3/2 làm ngày kỷ niệm)</li><li><strong>Địa điểm:</strong> Cửu Long, Hương Cảng (Hồng Kông)</li><li><strong>Người chủ trì:</strong> Nguyễn Ái Quốc</li><li><strong>Văn kiện gốc:</strong> Chánh cương, Sách lược, Chương trình, Điều lệ vắn tắt</li><li><strong>Ý nghĩa:</strong> Chấm dứt khủng hoảng đường lối cứu nước</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
          textBlock(
            'dcs-lead-short',
            '<p>Từ sau khi phong trào Cần Vương và khởi nghĩa Yên Thế thất bại, các con đường cứu nước theo hệ tư tưởng phong kiến và dân chủ tư sản đều lần lượt rơi vào bế tắc. Sự ra đời của <strong>Đảng Cộng sản Việt Nam</strong> đầu năm 1930 là kết quả tất yếu của sự kết hợp giữa chủ nghĩa Mác – Lênin với phong trào công nhân và phong trào yêu nước Việt Nam.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, verticalAlign: RowVerticalAlign.CENTER },
      ),

      headingBlock('dcs-h-context', 2, '1. Chuẩn bị của Nguyễn Ái Quốc và yêu cầu cấp bách hợp nhất năm 1929'),
      sectionRowWrap(
        'dcs-wrap-left-dcs',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('dcs-carousel-mini', {
            title: 'Tư liệu hành trình lập Đảng',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hình ảnh về Nguyễn Ái Quốc, báo Thanh Niên và bối cảnh cách mạng những năm 1925 – 1930.',
            items: toGalleryItems('dcs-mini', [img(0), img(1), img(2)]),
          }),
        ],
        [
          textBlock(
            'dcs-context-text',
            '<p>Sau hơn mười năm bôn ba qua nhiều châu lục để khảo sát thực tiễn các cuộc cách mạng lớn trên thế giới, tháng 7/1920 Nguyễn Ái Quốc tiếp cận bản <em>Sơ thảo lần thứ nhất những luận cương về vấn đề dân tộc và vấn đề thuộc địa</em> của V.I. Lênin. Từ đó, Người tìm thấy con đường cứu nước đúng đắn: <strong>cách mạng vô sản</strong> — giải phóng dân tộc gắn liền với giải phóng giai cấp và con người. Năm 1925, tại Quảng Châu (Trung Quốc), Người thành lập <strong>Hội Việt Nam Cách mạng Thanh niên</strong>, xuất bản tuần báo <em>Thanh Niên</em> (21/6/1925) và tập hợp các bài giảng thành tác phẩm <em>Đường Kách mệnh</em> (1927), chuẩn bị toàn diện về tư tưởng, chính trị và đội ngũ cán bộ nòng cốt cho sự ra đời của chính đảng kiểu mới.</p><p>Nhờ phong trào <em>“Vô sản hóa”</em> do Hội triển khai từ cuối năm 1928, cán bộ cách mạng thâm nhập sâu vào nhà máy, hầm mỏ, đồn điền ở cả ba kỳ, làm bùng nổ hàng loạt cuộc bãi công của công nhân kết hợp với phong trào nông dân và học sinh. Trước sự lớn mạnh vượt bậc của thực tiễn, một tổ chức quá độ như Hội Thanh niên không còn đủ sức đáp ứng vai trò lãnh đạo trực tiếp. Trong năm <strong>1929</strong>, ba tổ chức cộng sản lần lượt ra đời tại Việt Nam nhưng lại hoạt động tách biệt, công kích lẫn nhau và tranh giành ảnh hưởng trong quần chúng, đe dọa nghiêm trọng sự thống nhất của phong trào cách mạng cả nước.</p><p>Nhận được thông báo về tình trạng chia rẽ đó khi đang hoạt động tại Xiêm (Thái Lan), Nguyễn Ái Quốc chủ động sang Hương Cảng (Trung Quốc), triệu tập đại biểu của Đông Dương Cộng sản đảng và An Nam Cộng sản đảng tham dự <strong>Hội nghị hợp nhất</strong> (từ ngày 6/1 đến ngày 7/2/1930). Với uy tín cá nhân lớn lao, tầm nhìn chiến lược rộng mở và tác phong làm việc dân chủ, Người đã hóa giải triệt để mọi bất đồng cục bộ, thống nhất hai tổ chức thành một chính đảng duy nhất lấy tên là <strong>Đảng Cộng sản Việt Nam</strong>. Đến ngày 24/2/1930, Đông Dương Cộng sản Liên đoàn cũng chính thức gia nhập, hoàn tất quá trình thống nhất lực lượng cộng sản trên toàn quốc.</p>',
          ),
        ],
        40,
      ),

      headingBlock('dcs-h-three-orgs', 2, '2. Ba tổ chức cộng sản tiền thân ra đời năm 1929'),
      sectionRow3Col(
        'dcs-3col-orgs',
        [
          calloutBlock(
            'dcs-org-1',
            'Đông Dương Cộng sản đảng',
            '<p>Thành lập tháng <strong>6/1929</strong> tại số nhà 312 phố Khâm Thiên (Hà Nội) trên cơ sở phân hóa từ nhóm tiên tiến của Kỳ bộ Bắc Kỳ Hội Việt Nam Cách mạng Thanh niên. Phát hành báo <em>Búa liềm</em>, ảnh hưởng mạnh ở Bắc Kỳ.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'dcs-org-2',
            'An Nam Cộng sản đảng',
            '<p>Thành lập tháng <strong>8/1929</strong> từ các hội viên tiên tiến ở Nam Kỳ và tổng bộ Hội Thanh niên tại Trung Quốc. Phát hành tạp chí <em>Đỏ</em>, đóng vai trò nòng cốt thúc đẩy phong trào công nhân ở Sài Gòn – Chợ Lớn.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'dcs-org-3',
            'Đông Dương Cộng sản Liên đoàn',
            '<p>Thành lập tháng <strong>9/1929</strong> trên cơ sở sự chuyển biến tư tưởng của các hội viên cấp tiến trong Tân Việt Cách mạng đảng ở Trung Kỳ. Chính thức sáp nhập vào Đảng Cộng sản Việt Nam ngày <strong>24/2/1930</strong>.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'dcs-significance-deep',
        '<p>Nhìn rộng ra tiến trình lịch sử dân tộc nửa đầu thế kỷ XX, sự ra đời của Đảng Cộng sản Việt Nam ngày 3/2/1930 còn đánh dấu bước hội nhập tự chủ của cách mạng Việt Nam vào trào lưu giải phóng dân tộc và cách mạng thế giới thời hiện đại. Trước năm 1930, các cuộc khởi nghĩa và phong trào yêu nước trong nước thường diễn ra đơn lẻ, thiếu sự kết nối về tổ chức, thiếu phương pháp khoa học và chưa đặt đúng vị trí trong cục diện chính trị quốc tế. Sau khi Đảng ra đời, phong trào cách mạng Việt Nam nhanh chóng có được bộ tham mưu chiến lược thống nhất từ Bắc tới Nam, chỉ sau vài tháng đã dẫn dắt cao trào cách mạng 1930 – 1931 với đỉnh cao Xô viết Nghệ – Tĩnh — cuộc tổng diễn tập đầu tiên chuẩn bị trực tiếp cho thắng lợi vĩ đại của Cách mạng tháng Tám năm 1945.</p>',
      ),

      timelineBlock(
        'dcs-timeline',
        'Hành trình chuẩn bị, hợp nhất và định hình đường lối (1925 – 10/1930)',
        'Phong cách Bảo tàng (MUSEUM_SPLIT): theo dõi từng bước trưởng thành của cách mạng Việt Nam.',
        [
          {
            id: 'dcs-n1',
            year: '1925',
            dateLabel: '6/1925',
            title: 'Thành lập Hội Việt Nam Cách mạng Thanh niên',
            description:
              'Tổ chức tiền thân quan trọng nhất do Nguyễn Ái Quốc sáng lập tại Quảng Châu, mở các lớp huấn luyện chính trị và xuất bản báo Thanh Niên.',
            locationName: 'Quảng Châu (Trung Quốc)',
            role: 'Chuẩn bị tổ chức',
            thumbnailUrl: img(0).url,
            mediaCaption: 'Nguyễn Ái Quốc trong thời kỳ chuẩn bị thành lập Đảng.',
            detailContent:
              '<p>Các lớp đào tạo cán bộ do Nguyễn Ái Quốc trực tiếp giảng dạy đã cung cấp thế hệ lãnh đạo tiên phong như Trần Phú, Lê Hồng Phong, Nguyễn Thị Minh Khai, Phạm Văn Đồng...</p>',
          },
          {
            id: 'dcs-n2',
            year: '1929',
            dateLabel: '6 – 9/1929',
            title: 'Ba tổ chức cộng sản liên tiếp ra đời',
            description:
              'Đánh dấu bước nhảy vọt về chất của phong trào công nhân và yêu nước nhưng đồng thời làm nảy sinh nguy cơ chia rẽ lực lượng.',
            locationName: 'Bắc – Trung – Nam Kỳ',
            role: 'Tiền đề trực tiếp',
            thumbnailUrl: img(1).url,
            mediaCaption: 'Tư liệu hoạt động của các tổ chức cộng sản năm 1929.',
            detailContent:
              '<p>Sự xuất hiện đồng thời của ba tổ chức khiến quần chúng bối rối và đòi hỏi cấp bách phải có một hội nghị thống nhất để tập trung sức mạnh chung.</p>',
          },
          {
            id: 'dcs-n3',
            year: '1930',
            dateLabel: '6/1 – 7/2/1930',
            title: 'Hội nghị hợp nhất thành lập Đảng Cộng sản Việt Nam',
            description:
              'Dưới sự chủ trì của Nguyễn Ái Quốc, hội nghị thông qua các văn kiện hợp thành Cương lĩnh chính trị đầu tiên của Đảng.',
            locationName: 'Cửu Long (Hương Cảng)',
            role: 'Bước ngoặt lịch sử',
            thumbnailUrl: img(2).url,
            mediaCaption: 'Không gian tư liệu về Hội nghị thành lập Đảng đầu năm 1930.',
            detailContent:
              '<p>Đại hội đại biểu toàn quốc lần thứ III của Đảng (9/1960) quyết định lấy ngày 3/2 dương lịch hằng năm làm ngày kỷ niệm thành lập Đảng Cộng sản Việt Nam.</p>',
          },
          {
            id: 'dcs-n4',
            year: '1930',
            dateLabel: '10/1930',
            title: 'Hội nghị Trung ương lần thứ nhất & Luận cương chính trị',
            description:
              'Đổi tên Đảng thành Đảng Cộng sản Đông Dương và thông qua Luận cương chính trị do đồng chí Trần Phú soạn thảo.',
            locationName: 'Hương Cảng',
            role: 'Hoàn thiện tổ chức',
            thumbnailUrl: img(3).url,
            mediaCaption: 'Tư liệu văn kiện Đảng giai đoạn 1930.',
            detailContent:
              '<p>Luận cương tháng 10/1930 nhấn mạnh vai trò lãnh đạo của giai cấp công nhân, song lại đặt nặng đấu tranh giai cấp và chưa đánh giá đúng mức vai trò của khối đại đoàn kết dân tộc như Cương lĩnh tháng 2/1930.</p>',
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

      headingBlock('dcs-h-compare', 2, '3. Đối chiếu Cương lĩnh tháng 2/1930 và Luận cương tháng 10/1930'),
      comparisonTableBlock(
        'dcs-compare',
        'So sánh nội dung cơ bản giữa hai văn kiện nền tảng năm 1930',
        'Cương lĩnh chính trị đầu tiên (2/1930)',
        'Luận cương chính trị (10/1930)',
        [
          {
            criteria: 'Người khởi thảo',
            colA: 'Nguyễn Ái Quốc',
            colB: 'Trần Phú (Tổng Bí thư đầu tiên)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Nhiệm vụ chiến lược hàng đầu',
            colA: 'Đặt giải phóng dân tộc (đánh đổ đế quốc) lên hàng đầu, gắn với ruộng đất',
            colB: 'Đặt song song và nhấn mạnh nặng vấn đề đấu tranh giai cấp – thổ địa',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Lực lượng cách mạng',
            colA: 'Đoàn kết rộng rãi công – nông, tiểu tư sản, trí thức, trung nông, tranh thủ phú nông và địa chủ vừa – nhỏ yêu nước',
            colB: 'Chủ yếu xác định động lực là giai cấp công nhân và nông dân',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Phạm vi lãnh đạo',
            colA: 'Trong khuôn khổ dân tộc Việt Nam (Đảng Cộng sản Việt Nam)',
            colB: 'Phạm vi toàn Đông Dương (Đảng Cộng sản Đông Dương)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Phương hướng đi lên',
            colA: 'Làm tư sản dân quyền cách mạng và thổ địa cách mạng để đi tới xã hội cộng sản',
            colB: 'Đánh đổ phong kiến và đế quốc, tiến thẳng lên con đường xã hội chủ nghĩa',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      headingBlock('dcs-h-gallery', 2, '4. Lưới lưu trữ: Di sản tư liệu mùa xuân năm 1930'),
      galleryBlock('dcs-gallery', {
        title: 'Lưới ảnh lưu trữ: Mùa xuân lịch sử thành lập Đảng (1930)',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bấm vào từng ảnh để xem chi tiết tư liệu lịch sử và nguồn lưu trữ.',
        items: toGalleryItems('dcs', imgs),
      }),

      sectionRow2Col(
        'dcs-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('dcs-char', {
            name: 'Nguyễn Ái Quốc (Hồ Chí Minh)',
            years: '1890 – 1969',
            role: 'Người sáng lập Đảng Cộng sản Việt Nam',
            summary:
              'Vận dụng sáng tạo chủ nghĩa Mác – Lênin vào hoàn cảnh một nước thuộc địa nửa phong kiến phương Đông, trực tiếp chuẩn bị cả về tư tưởng, chính trị, tổ chức và chủ trì Hội nghị hợp nhất tháng 1 – 2/1930.',
            avatarUrl: img(0).url,
          }),
        ],
        [
          quoteBlock(
            'dcs-quote',
            'Đánh đổ đế quốc chủ nghĩa Pháp và bọn phong kiến. Làm cho nước Nam được hoàn toàn độc lập.',
            'Chánh cương vắn tắt của Đảng (2/1930)',
            'Trích Cương lĩnh chính trị đầu tiên do Nguyễn Ái Quốc soạn thảo',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'dcs-callout-media',
        'Vì sao Cương lĩnh chính trị đầu tiên (2/1930) được đánh giá rất đúng đắn và sáng tạo?',
        '<p>Điểm vượt trội của Cương lĩnh tháng 2/1930 là không sao chép máy móc mô hình đấu tranh giai cấp ở châu Âu công nghiệp hóa, mà xuất phát từ <em>mâu thuẫn cơ bản nhất của xã hội Việt Nam thuộc địa</em>: mâu thuẫn giữa toàn thể dân tộc Việt Nam với đế quốc Pháp xâm lược. Việc đặt nhiệm vụ <strong>độc lập dân tộc</strong> lên vị trí trung tâm và chủ trương tập hợp rộng rãi mọi tầng lớp yêu nước đã đặt nền tảng lý luận vững chắc cho chiến lược <strong>Mặt trận dân tộc thống nhất</strong> — bí quyết đưa Cách mạng tháng Tám (1945) và các cuộc kháng chiến sau này đi tới thắng lợi trọn vẹn.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img(3).url,
            caption: 'Tư liệu lịch sử về hệ thống văn kiện đầu tiên của Đảng Cộng sản Việt Nam.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'dcs-collapse',
        'Tư liệu mở rộng: Vì sao lấy ngày 3/2 dương lịch hằng năm làm ngày kỷ niệm?',
        '<p>Theo các biên bản lưu trữ quốc tế, Hội nghị hợp nhất tại Cửu Long (Hương Cảng) thực tế diễn ra trong khoảng thời gian từ ngày 6/1 đến ngày 7/2/1930 (nhằm dịp Tết Nguyên đán năm Canh Ngọ). Trước đó, một số tài liệu hồi ký nhớ mốc 3/2/1930. Đến tháng 9/1960, Đại hội đại biểu toàn quốc lần thứ III của Đảng đã quyết nghị chính thức lấy ngày <strong>3 tháng 2 dương lịch</strong> hằng năm làm ngày kỷ niệm thành lập Đảng Cộng sản Việt Nam trên toàn quốc.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('dcs-faq', 'Câu hỏi thường gặp về sự kiện 3/2/1930', [
        {
          id: 'dcs-faq-1',
          question: 'Quy luật đặc thù hình thành Đảng Cộng sản Việt Nam là gì?',
          answer:
            'Khác với nhiều nước tư bản phương Tây (chủ nghĩa Mác – Lênin kết hợp phong trào công nhân), ở Việt Nam Đảng ra đời từ sự kết hợp giữa ba yếu tố: chủ nghĩa Mác – Lênin, phong trào công nhân và phong trào yêu nước truyền thống.',
        },
        {
          id: 'dcs-faq-2',
          question: 'Vì sao sự ra đời của Đảng năm 1930 chấm dứt cuộc khủng hoảng đường lối?',
          answer:
            'Đảng mang lại một cương lĩnh khoa học xác định rõ mục tiêu độc lập dân tộc gắn liền chủ nghĩa xã hội, tập hợp được sức mạnh đại đoàn kết và có tổ chức chặt chẽ thống nhất trên toàn quốc — điều các phong trào trước đó chưa làm được.',
        },
        {
          id: 'dcs-faq-3',
          question: 'Cương lĩnh tháng 2/1930 gồm những văn kiện nào?',
          answer:
            'Gồm các văn kiện ngắn gọn, súc tích do Nguyễn Ái Quốc soạn thảo: Chánh cương vắn tắt, Sách lược vắn tắt, Chương trình tóm tắt và Điều lệ vắn tắt của Đảng.',
        },
      ]),

      quizBlock(
        'dcs-quiz',
        'Văn kiện nào sau đây đặt nhiệm vụ giải phóng dân tộc lên hàng đầu và chủ trương đoàn kết rộng rãi mọi tầng lớp yêu nước?',
        [
          { id: 'o1', text: 'Cương lĩnh chính trị đầu tiên của Đảng (2/1930)', isCorrect: true },
          { id: 'o2', text: 'Luận cương chính trị tháng 10/1930', isCorrect: false },
          { id: 'o3', text: 'Hòa ước Giáp Thân (6/6/1884)', isCorrect: false },
          { id: 'o4', text: 'Chiếu Cần Vương (13/7/1885)', isCorrect: false },
        ],
        'Cương lĩnh chính trị đầu tiên do Nguyễn Ái Quốc khởi thảo (2/1930) xác định đúng đắn mâu thuẫn chủ yếu của xã hội thuộc địa, đặt nhiệm vụ đánh đổ đế quốc giành độc lập lên trên hết và xây dựng khối đại đoàn kết rộng rãi.',
      ),
    ],
  };
}

function buildHienPhap1946Article(): FlagshipArticleInput {
  const slug = 'tong-tuyen-cu-va-hien-phap-1946';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const img = (idx: number) => imgs[Math.min(idx, imgs.length - 1)];

  return {
    slug,
    title: 'Tổng tuyển cử (6/1/1946) và Hiến pháp đầu tiên (9/11/1946): Khai sinh nền lập hiến Việt Nam',
    summary:
      'Chỉ bốn tháng sau ngày tuyên bố độc lập, ngày 6/1/1946, nhân dân cả nước lần đầu tiên đi bỏ phiếu phổ thông bầu Quốc hội khóa I giữa bối cảnh thù trong giặc ngoài gay gắt. Đến ngày 9/11/1946, Quốc hội thông qua Hiến pháp đầu tiên của nước Việt Nam Dân chủ Cộng hòa — văn kiện lập hiến mang tinh thần dân chủ, nhân quyền và đại đoàn kết vượt thời đại.',
    categorySlug: 'chinh-quyen-hien-dai',
    topicSlug: 'bao-ve-chinh-quyen-1945-1950',
    dateText: 'Năm 1946',
    startYear: 1946,
    endYear: 1946,
    coverImageUrl: img(0).url,
    coverCaption: img(0).caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Tổng tuyển cử đầu tiên 6/1/1946',
        'Quốc hội khóa I',
        'Hiến pháp năm 1946',
        'Ngày Pháp luật Việt Nam 9/11',
      ],
      sources: [
        'Quốc hội nước Cộng hòa Xã hội Chủ nghĩa Việt Nam, Lịch sử Quốc hội Việt Nam – Tập 1 (1946 – 1960), NXB Chính trị Quốc gia.',
        'Hồ Chí Minh Toàn tập – Tập 4 (1945 – 1946), NXB Chính trị Quốc gia Sự thật.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'hp46-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'hp46-profile',
            'Hồ sơ lập hiến năm 1946',
            '<ul><li><strong>Tổng tuyển cử:</strong> 6/1/1946 (bầu 333 đại biểu)</li><li><strong>Kỳ họp thứ nhất:</strong> 2/3/1946 (Nhà hát Lớn Hà Nội)</li><li><strong>Hiến pháp thông qua:</strong> 9/11/1946 (240/242 phiếu thuận)</li><li><strong>Cấu trúc Hiến pháp:</strong> Lời nói đầu, 7 chương, 70 điều</li><li><strong>Ý nghĩa:</strong> Khẳng định tính hợp hiến, hợp pháp của nhà nước mới</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'hp46-lead',
            '<p>Ngay sau Cách mạng tháng Tám năm 1945, chính quyền cách mạng non trẻ nước <strong>Việt Nam Dân chủ Cộng hòa</strong> phải đối diện tình thế <em>“ngàn cân treo sợi tóc”</em>: nạn đói hoành hành, hơn 90% dân số mù chữ, ngân khố trống rỗng, quân Tưởng Giới Thạch kéo vào miền Bắc cùng các đảng phái phản động chống phá, trong khi thực dân Pháp đã nổ súng tái chiếm Nam Bộ từ ngày 23/9/1945.</p><p>Trước thách thức sinh tử ấy, trong phiên họp đầu tiên của Chính phủ lâm thời (3/9/1945), Chủ tịch Hồ Chí Minh đã đặt ra sáu nhiệm vụ cấp bách, trong đó nhấn mạnh phải <strong>sớm tổ chức Tổng tuyển cử với chế độ phổ thông đầu phiếu và ban hành một bản Hiến pháp dân chủ</strong>. Hai sự kiện lớn của năm 1946 — ngày 6/1 và ngày 9/11 — đã tạo nên nền móng pháp lý vững chắc nhất cho nhà nước Việt Nam hiện đại.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('hp46-h-election', 2, '1. Cuộc Tổng tuyển cử ngày 6/1/1946 — Khẳng định tính chính danh của nhà nước nhân dân'),
      sectionRowWrap(
        'hp46-wrap-right-hp',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('hp46-archive-img', {
            url: img(1).url,
            title: img(1).title,
            caption: img(1).caption,
            credit: img(1).credit,
            yearLabel: img(1).yearLabel,
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'hp46-election-text',
            '<p>Ngày <strong>6/1/1946</strong> đi vào lịch sử dân tộc như một ngày hội dân chủ chưa từng có. Lần đầu tiên sau hàng nghìn năm dưới chế độ quân chủ và hơn tám mươi năm chịu ách thuộc địa, mọi công dân Việt Nam từ 18 tuổi trở lên — không phân biệt nam nữ, giàu nghèo, tôn giáo, dân tộc hay trình độ học vấn — đều được cầm trên tay lá phiếu trực tiếp, tự do và bình đẳng để lựa chọn người đại diện cho mình vào cơ quan quyền lực cao nhất của quốc gia.</p><p>Tại Bắc Bộ và Trung Bộ, không khí bầu cử diễn ra sôi nổi và trang nghiêm; tại Nam Bộ và Nam Trung Bộ, cuộc bỏ phiếu phải tiến hành ngay dưới làn bom đạn đánh phá ác liệt của thực dân Pháp — có hơn bốn mươi cán bộ, chiến sĩ đã anh dũng hy sinh khi bảo vệ hòm phiếu. Kết quả, tỷ lệ cử tri đi bỏ phiếu đạt trung bình <strong>89%</strong> trên cả nước (nhiều nơi lên đến 95%), bầu ra <strong>333 đại biểu</strong> đại diện cho mọi tầng lớp xã hội: công nhân, nông dân, trí thức, nhân sĩ yêu nước, phụ nữ, đồng bào dân tộc thiểu số và chức sắc tôn giáo.</p><p>Đặc biệt, nhằm giữ vững khối đại đoàn kết và giảm bớt áp lực chống phá của các thế lực ngoại bang đứng sau Việt Quốc và Việt Cách, Quốc hội khóa I tại kỳ họp thứ nhất ngày 2/3/1946 đã đồng thuận dành thêm <strong>70 ghế đại biểu không qua bầu cử</strong> cho hai tổ chức này, nâng tổng số lên 403 đại biểu. Quyết sách linh hoạt, đặt lợi ích dân tộc lên trên hết ấy đã chứng tỏ bản lĩnh chính trị sáng suốt của Chủ tịch Hồ Chí Minh và giúp Việt Nam nhanh chóng có được một <strong>Chính phủ liên hiệp kháng chiến</strong> hợp hiến, hợp pháp trước cộng đồng quốc tế.</p>',
          ),
        ],
        40,
      ),

      headingBlock('hp46-h-pillars', 2, '2. Ba cột mốc lập hiến và kiến thiết chính quyền năm 1946'),
      sectionRow3Col(
        'hp46-3col-pillars',
        [
          calloutBlock(
            'hp46-p1',
            'Tổng tuyển cử (6/1/1946)',
            '<p>Hiện thực hóa nguyên tắc quyền lực thuộc về nhân dân bằng lá phiếu phổ thông, trực tiếp và bỏ phiếu kín; đập tan luận điệu phủ nhận tính hợp pháp của nhà nước Việt Nam Dân chủ Cộng hòa.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'hp46-p2',
            'Quốc hội khóa I (2/3/1946)',
            '<p>Họp phiên đầu tiên tại Nhà hát Lớn Hà Nội, bầu Chủ tịch Hồ Chí Minh đứng đầu Chính phủ liên hiệp kháng chiến, cụ <strong>Nguyễn Văn Tố</strong> làm Trưởng ban Thường trực Quốc hội và lập Ủy ban dự thảo Hiến pháp 11 thành viên.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'hp46-p3',
            'Hiến pháp đầu tiên (9/11/1946)',
            '<p>Thông qua với 240/242 phiếu thuận tại kỳ họp thứ hai. Văn kiện gồm Lời nói đầu, 7 chương, 70 điều — xác lập chế độ dân chủ cộng hòa, bảo vệ quyền công dân và tinh thần phân công, kiểm soát quyền lực nhà nước.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'hp46-legal-analysis',
        '<p>Giá trị trường tồn của Tổng tuyển cử 6/1/1946 và Hiến pháp 9/11/1946 còn nằm ở cách nhà nước cách mạng giải quyết bài toán hợp pháp hóa quyền lực giữa vòng vây nghiệt ngã của chiến tranh và chia rẽ đảng phái. Vào đầu năm 1946, các thế lực chống đối trong và ngoài nước liên tục tung ra luận điệu cho rằng Chính phủ lâm thời chỉ là một chính quyền tự phong, không đại diện cho ý chí toàn dân. Cuộc Tổng tuyển cử với sự tham gia của gần 90% cử tri từ Lạng Sơn đến mũi Cà Mau — kể cả những người dân phải vượt qua đồn bốt giặc và làn đạn ở Nam Bộ để bỏ lá phiếu thiêng liêng — đã tạo nên câu trả lời thuyết phục nhất cả về phương diện đạo lý lẫn luật pháp quốc tế.</p><p>Khi Hiến pháp năm 1946 chính thức được thông qua, cơ cấu tổ chức nhà nước được thiết kế rất cô đọng, linh hoạt và minh bạch: xác lập <strong>Nghị viện nhân dân</strong> là cơ quan có quyền cao nhất, <strong>Chủ tịch nước</strong> được bầu trong số các nghị viên với cơ chế phối hợp quyền hành rõ ràng với Nội các (Chính phủ), đồng thời thành lập hệ thống <strong>Hội đồng nhân dân</strong> và <strong>Ủy ban hành chính</strong> ở các cấp địa phương theo nguyên tắc tự quản dân chủ. Đặc biệt, bản Hiến pháp không đặt tên riêng cho bất kỳ đảng phái nào, mà đặt lợi ích của toàn thể công dân và Tổ quốc lên trên hết — thể hiện trọn vẹn tư tưởng đại đoàn kết dân tộc và tinh thần nhà nước pháp quyền dân chủ mà Chủ tịch Hồ Chí Minh theo đuổi suốt cuộc đời.</p>',
      ),

      timelineBlock(
        'hp46-timeline',
        'Chuỗi sự kiện chính trị – lập hiến bản lề trong năm 1946',
        'Phong cách điện ảnh ngang (CINEMATIC_BACKDROP): theo dõi một năm đầy thử thách nhưng rực rỡ về lập hiến.',
        [
          {
            id: 'hp46-n1',
            year: '1946',
            dateLabel: '6/1/1946',
            title: 'Tổng tuyển cử đầu tiên trên cả nước',
            description:
              '89% cử tri cả nước đi bỏ phiếu bầu ra 333 đại biểu Quốc hội khóa I của nước Việt Nam Dân chủ Cộng hòa.',
            locationName: 'Toàn quốc',
            thumbnailUrl: img(0).url,
          },
          {
            id: 'hp46-n2',
            year: '1946',
            dateLabel: '2/3/1946',
            title: 'Kỳ họp thứ nhất Quốc hội khóa I',
            description:
              'Thành lập Chính phủ liên hiệp kháng chiến chính thức và Ban dự thảo Hiến pháp tại Nhà hát Lớn Hà Nội.',
            locationName: 'Hà Nội',
            thumbnailUrl: img(1).url,
          },
          {
            id: 'hp46-n3',
            year: '1946',
            dateLabel: '6/3/1946',
            title: 'Ký Hiệp định Sơ bộ Việt – Pháp',
            description:
              'Sách lược “hòa để tiến” giúp đẩy nhanh 20 vạn quân Tưởng về nước và tranh thủ thời gian củng cố lực lượng.',
            locationName: 'Hà Nội',
            thumbnailUrl: img(2).url,
          },
          {
            id: 'hp46-n4',
            year: '1946',
            dateLabel: '14/9/1946',
            title: 'Ký Tạm ước Việt – Pháp',
            description:
              'Nhân nhượng có nguyên tắc tại Pháp nhằm kéo dài hòa bình và tiếp tục chuẩn bị cho tình huống xấu nhất.',
            locationName: 'Fontainebleau / Paris',
            thumbnailUrl: img(3).url,
          },
          {
            id: 'hp46-n5',
            year: '1946',
            dateLabel: '9/11/1946',
            title: 'Thông qua Hiến pháp năm 1946',
            description:
              'Bản Hiến pháp dân chủ đầu tiên trong lịch sử Việt Nam chính thức ra đời với tỷ lệ tán thành gần như tuyệt đối.',
            locationName: 'Nhà hát Lớn Hà Nội',
            thumbnailUrl: img(0).url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      galleryBlock('hp46-gallery', {
        title: 'Bộ sưu tập tư liệu: Tổng tuyển cử và Quốc hội khóa I năm 1946',
        layout: MediaDisplayLayout.CAROUSEL,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Ảnh tư liệu về lá phiếu cử tri, Nhà hát Lớn Hà Nội và phiên họp lập hiến năm 1946.',
        items: toGalleryItems('hp46', imgs),
      }),

      headingBlock('hp46-h-compare', 2, '3. Bước chuyển lịch sử từ chế độ cũ sang Hiến pháp năm 1946'),
      comparisonTableBlock(
        'hp46-compare',
        'So sánh địa vị pháp lý của người dân trước năm 1945 và trong Hiến pháp 1946',
        'Thời phong kiến & thuộc địa (trước 1945)',
        'Theo Hiến pháp năm 1946',
        [
          {
            criteria: 'Chủ thể quyền lực nhà nước',
            colA: 'Quyền lực tập trung vào hoàng đế hoặc toàn quyền thực dân',
            colB: 'Tất cả quyền bính trong nước là của toàn thể nhân dân Việt Nam (Điều 1)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Địa vị người dân',
            colA: 'Thần dân hoặc dân thuộc địa, không có quyền bầu cử phổ thông',
            colB: 'Công dân bình đẳng trước pháp luật; nam nữ ngang quyền về mọi phương diện',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quyền tự do cơ bản',
            colA: 'Bị hạn chế nghiêm ngặt bởi chế độ kiểm duyệt và đàn áp thực dân',
            colB: 'Hiến định quyền tự do ngôn luận, xuất bản, hội họp, tín ngưỡng, đi lại',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cơ quan lập pháp & giám sát',
            colA: 'Không có quốc hội thực quyền đại diện toàn dân',
            colB: 'Nghị viện nhân dân do dân trực tiếp bầu ra, giữ quyền lập pháp tối cao',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      characterBlock('hp46-char', {
        name: 'Nguyễn Văn Tố',
        years: '1889 – 1947',
        role: 'Trưởng ban Thường trực Quốc hội khóa I (1946)',
        summary:
          'Là học giả uy tín lớn của giới trí thức Việt Nam đầu thế kỷ XX, nguyên Hội trưởng Hội Truyền bá chữ Quốc ngữ. Việc ông được tín nhiệm bầu đứng đầu Ban Thường trực Quốc hội khóa I (tương đương Chủ tịch Quốc hội đầu tiên) biểu trưng cho tinh thần đoàn kết rộng mở nhân sĩ, trí thức của chính quyền cách mạng.',
        avatarUrl: img(2).url,
        detailContent:
          '<p>Sinh tại Hà Nội, cụ Nguyễn Văn Tố từng là học giả nổi tiếng tại Viện Viễn Đông Bác cổ. Sau Cách mạng tháng Tám, cụ tham gia Chính phủ lâm thời làm Bộ trưởng Bộ Cứu tế xã hội, rồi giữ trọng trách Trưởng ban Thường trực Quốc hội khóa I và anh dũng hy sinh năm 1947 tại chiến khu Việt Bắc.</p>',
      }),

      quoteBlock(
        'hp46-quote',
        'Trong cuộc Tổng tuyển cử, hễ là những người muốn lo việc nước thì đều có quyền ra ứng cử; hễ là công dân thì đều có quyền đi bầu cử.',
        'Chủ tịch Hồ Chí Minh',
        'Lời phát biểu về ý nghĩa Tổng tuyển cử ngày 5/1/1946 tại Hà Nội',
      ),

      calloutBlock(
        'hp46-diplomacy',
        'Ngoại giao “hòa để tiến” — bảo vệ thành quả Tổng tuyển cử và Hiến pháp',
        '<p>Suốt năm 1946, để tạo không gian hòa bình quý giá cho việc củng cố Quốc hội, soạn thảo Hiến pháp và xây dựng lực lượng vũ trang, chính phủ Hồ Chí Minh thực thi nghệ thuật ngoại giao bậc thầy mang tên <strong>“hòa để tiến”</strong>. Thông qua <strong>Hiệp định Sơ bộ (6/3/1946)</strong> và <strong>Tạm ước (14/9/1946)</strong>, Việt Nam chấp nhận nhân nhượng có giới hạn để gạt bỏ thế lưỡng đầu thọ địch (tránh phải đánh cùng lúc cả quân Tưởng và quân Pháp), đưa 20 vạn quân Tưởng rút về nước và giữ vững ngọn cờ hòa bình, chính nghĩa trước dư luận quốc tế.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img(3).url,
            caption: 'Tư liệu hoạt động đối ngoại và nghị trường Việt Nam trong năm bản lề 1946.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'hp46-collapse',
        'Tư liệu mở rộng: Vì sao giới luật học đánh giá Hiến pháp 1946 tiến bộ vượt thời đại?',
        '<p>Dù ra đời giữa bối cảnh chiến tranh cận kề, Hiến pháp năm 1946 vẫn đạt trình độ kỹ thuật lập pháp rất cao: ngôn từ cô đọng, súc tích, không mang tính giáo điều dài dòng; quy định rõ quyền <em>phúc quyết</em> của nhân dân đối với những vấn đề quan trọng quốc gia và việc sửa đổi Hiến pháp (Điều 21, 70); khẳng định tính độc lập của tư pháp (<em>“Trong khi xét xử, các viên thẩm phán chỉ tuân theo pháp luật, các cơ quan khác không được can thiệp”</em> — Điều 69); và nêu rõ nguyên tắc bình đẳng giới trước nhiều quốc gia châu Âu thời đó.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('hp46-faq', 'Câu hỏi thường gặp về Tổng tuyển cử và Hiến pháp 1946', [
        {
          id: 'hp46-faq-1',
          question: 'Vì sao ngày 9/11 hằng năm được chọn là Ngày Pháp luật Việt Nam?',
          answer:
            'Ngày 9/11/1946 là ngày Quốc hội khóa I thông qua bản Hiến pháp đầu tiên của nước Việt Nam Dân chủ Cộng hòa — mở đầu truyền thống lập hiến và tôn vinh tinh thần thượng tôn pháp luật tại Việt Nam.',
        },
        {
          id: 'hp46-faq-2',
          question: 'Trong Hiến pháp 1946, cơ quan lập pháp có tên gọi là gì?',
          answer:
            'Cơ quan lập pháp tối cao trong Hiến pháp 1946 mang tên là Nghị viện nhân dân (đến Hiến pháp 1959 mới đổi tên chính thức thành Quốc hội).',
        },
        {
          id: 'hp46-faq-3',
          question: 'Vì sao cuộc Tổng tuyển cử 6/1/1946 vẫn diễn ra đúng hạn dù tình hình rất nguy cấp?',
          answer:
            'Chính quyền cách mạng cần nhanh chóng xác lập tính chính danh hợp hiến trước nhân dân và quốc tế, từ đó đoàn kết toàn dân để chuẩn bị cho cuộc kháng chiến lâu dài chống thực dân Pháp.',
        },
      ]),

      quizBlock(
        'hp46-quiz',
        'Bản Hiến pháp đầu tiên của nước Việt Nam Dân chủ Cộng hòa được Quốc hội khóa I thông qua vào ngày nào?',
        [
          { id: 'o1', text: 'Ngày 9/11/1946', isCorrect: true },
          { id: 'o2', text: 'Ngày 6/1/1946', isCorrect: false },
          { id: 'o3', text: 'Ngày 2/3/1946', isCorrect: false },
          { id: 'o4', text: 'Ngày 19/12/1946', isCorrect: false },
        ],
        'Ngày 6/1/1946 là ngày Tổng tuyển cử đầu tiên, ngày 2/3/1946 là kỳ họp thứ nhất Quốc hội khóa I, còn ngày 9/11/1946 là ngày thông qua Hiến pháp năm 1946 — nay được chọn làm Ngày Pháp luật Việt Nam.',
      ),
    ],
  };
}

function buildToanQuocKhangChienArticle(): FlagshipArticleInput {
  const slug = 'toan-quoc-khang-chien-19-12-1946';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const img = (idx: number) => imgs[Math.min(idx, imgs.length - 1)];

  return {
    slug,
    title: 'Toàn quốc kháng chiến (19/12/1946): “Chúng ta thà hy sinh tất cả, chứ nhất định không chịu mất nước”',
    summary:
      'Cuối năm 1946, thực dân Pháp liên tiếp bội ước Hiệp định Sơ bộ và Tạm ước, gây hấn ở Hải Phòng, Lạng Sơn, thảm sát tại Hà Nội và gửi tối hậu thư đòi tước vũ khí tự vệ Thủ đô. Đêm 19/12/1946, tiếng pháo từ pháo đài Láng mở màn cuộc Toàn quốc kháng chiến; Chủ tịch Hồ Chí Minh phát đi Lời kêu gọi lịch sử, mở ra 60 ngày đêm bảo vệ Hà Nội và đường lối kháng chiến trường kỳ, toàn dân, toàn diện.',
    categorySlug: 'khoi-nghia-cach-mang',
    topicSlug: 'bao-ve-chinh-quyen-1945-1950',
    dateText: '19/12/1946',
    startYear: 1946,
    endYear: 1947,
    coverImageUrl: img(0).url,
    coverCaption: img(0).caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Ngày Toàn quốc kháng chiến 19/12/1946',
        'Lời kêu gọi toàn quốc kháng chiến',
        '60 ngày đêm Hà Nội',
        'Trung đoàn Thủ đô',
      ],
      sources: [
        'Viện Lịch sử Quân sự Việt Nam, Lịch sử kháng chiến chống thực dân Pháp 1945 – 1954 (Tập 1), NXB Quân đội Nhân dân.',
        'Trường Chinh, Kháng chiến nhất định thắng lợi (1947), NXB Sự thật.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'tqkc-row-intro',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          calloutBlock(
            'tqkc-profile',
            'Hồ sơ lịch sử 19/12/1946',
            '<ul><li><strong>Thời điểm nổ súng:</strong> Khoảng 20 giờ ngày 19/12/1946</li><li><strong>Hiệu lệnh mở màn:</strong> Tắt điện nhà máy Yên Phụ & pháo đài Láng bắn</li><li><strong>Quyết định chiến lược:</strong> Hội nghị Vạn Phúc (18 – 19/12/1946)</li><li><strong>Tiêu điểm:</strong> 60 ngày đêm Hà Nội (19/12/1946 – 17/2/1947)</li><li><strong>Đường lối:</strong> Toàn dân, toàn diện, trường kỳ, tự lực cánh sinh</li></ul>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'tqkc-lead',
            '<p>Sau hơn một năm kiên trì thiện chí hòa bình để tránh một cuộc chiến tranh đẫm máu, nhân dân Việt Nam đã đi tới giới hạn cuối cùng khi thực dân Pháp bộc lộ rõ dã tâm tái chiếm toàn bộ đất nước bằng vũ lực. Những tối hậu thư ngang ngược giữa tháng 12/1946 không còn để lại bất kỳ khoảng trống nhượng bộ nào khác.</p><p>Quyết định phát động <strong>Toàn quốc kháng chiến</strong> đêm <strong>19/12/1946</strong> là sự lựa chọn lịch sử đầy bản lĩnh và tự chủ: chấp nhận bước vào cuộc trường chinh gian khổ để bảo vệ trọn vẹn nền độc lập non trẻ mà cả dân tộc vừa giành được mùa thu năm 1945.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('tqkc-h-context', 2, '1. Hành động bội ước của Pháp và đêm quyết định tại Vạn Phúc (18 – 19/12/1946)'),
      sectionRowWrap(
        'tqkc-wrap-left-tq',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('tqkc-carousel-mini', {
            title: 'Hà Nội mùa đông 1946',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.ARCHIVE,
            caption: 'Hình ảnh chiến lũy đường phố và tinh thần chiến đấu kiên cường của quân dân Thủ đô.',
            items: toGalleryItems('tqkc-mini', [img(0), img(1), img(2)]),
          }),
        ],
        [
          textBlock(
            'tqkc-context-text',
            '<p>Mặc dù đã ký Hiệp định Sơ bộ (6/3/1946) và Tạm ước (14/9/1946), giới cầm quyền thực dân Pháp vẫn không từ bỏ mưu đồ lập lại nền thống trị cũ trên toàn cõi Đông Dương. Từ tháng 11/1946, chúng liên tiếp mở rộng các hành động khiêu khích vũ trang ở miền Bắc: nổ súng đánh chiếm thành phố cảng <strong>Hải Phòng</strong> (20/11/1946) và thị xã <strong>Lạng Sơn</strong> (21/11/1946). Sang tháng 12/1946, xung đột lan thẳng vào trung tâm Thủ đô Hà Nội với vụ quân Pháp ngang ngược chiếm trụ sở Bộ Tài chính và gây ra cuộc thảm sát đẫm máu tại phố <strong>Hàng Bún – Yên Ninh</strong> (17/12/1946).</p><p>Đỉnh điểm khiêu khích diễn ra ngày <strong>18/12/1946</strong>, khi Pháp gửi liên tiếp hai tối hậu thư đòi Chính phủ Việt Nam phải giải tán lực lượng tự vệ chiến đấu, giao quyền kiểm soát trật tự an ninh Hà Nội cho quân Pháp và đe dọa sẽ trực tiếp hành động nếu không được đáp ứng trước sáng 20/12. Rõ ràng đây không còn là tranh chấp cục bộ mà là tối hậu thư buộc một quốc gia độc lập phải đầu hàng vô điều kiện.</p><p>Trước vận mệnh sống còn của Tổ quốc, trong hai ngày <strong>18 và 19/12/1946</strong>, Ban Thường vụ Trung ương Đảng đã họp hội nghị mở rộng tại làng <strong>Vạn Phúc (Hà Đông)</strong> dưới sự chủ trì của Chủ tịch Hồ Chí Minh. Hội nghị nhận định thời điểm hòa hoãn đã hoàn toàn chấm dứt và quyết định phát động cuộc kháng chiến trên phạm vi toàn quốc trước khi đối phương kịp ra tay trước. Tối <strong>19/12/1946</strong>, vào lúc khoảng 20 giờ, công nhân nhà máy điện Yên Phụ phá máy làm vụt tắt đèn toàn thành phố; ngay sau đó, loạt đại bác từ <strong>pháo đài Láng</strong> gầm vang bắn trúng các vị trí đóng quân Pháp trong thành Hà Nội, chính thức mở màn cuộc kháng chiến thần thánh của dân tộc.</p>',
          ),
        ],
        40,
      ),

      headingBlock('tqkc-h-strategy', 2, '2. Ba trụ cột đường lối kháng chiến chống thực dân Pháp'),
      sectionRow3Col(
        'tqkc-3col-strategy',
        [
          calloutBlock(
            'tqkc-st-1',
            'Toàn dân & Toàn diện',
            '<p>Mỗi người dân là một chiến sĩ, mỗi làng xã là một pháo đài. Đấu tranh diễn ra đồng bộ trên mọi mặt trận: quân sự, chính trị, kinh tế, văn hóa, giáo dục và ngoại giao nhằm phát huy sức mạnh tổng hợp của cả dân tộc.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'tqkc-st-2',
            'Kháng chiến trường kỳ',
            '<p>Địch mạnh lúc đầu và muốn <em>“đánh nhanh thắng nhanh”</em> để sớm kết thúc chiến tranh. Ta chủ động kéo dài chiến tranh qua ba giai đoạn (phòng ngự, cầm cự, tổng phản công) nhằm vừa đánh vừa xây dựng lực lượng, chuyển hóa so sánh thế trận.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'tqkc-st-3',
            'Tự lực cánh sinh',
            '<p>Trong giai đoạn đầu bị bao vây cô lập hoàn toàn, Việt Nam xác định phải dựa vào sức mạnh nội tại của chính nhân dân mình là chủ yếu, đồng thời tích cực tranh thủ sự ủng hộ chính nghĩa từ bạn bè quốc tế khi điều kiện chín muồi.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      timelineBlock(
        'tqkc-timeline',
        'Từ giờ nổ súng 19/12/1946 đến cuộc rút lui thần kỳ của Trung đoàn Thủ đô',
        'Phong cách Bảo tàng (MUSEUM_SPLIT): tái hiện 60 ngày đêm khói lửa bảo vệ Thủ đô Hà Nội.',
        [
          {
            id: 'tqkc-n1',
            year: '1946',
            dateLabel: '18 – 19/12/1946',
            title: 'Hội nghị Vạn Phúc & Lời kêu gọi toàn quốc kháng chiến',
            description:
              'Ban Thường vụ Trung ương Đảng quyết định phát động cả nước kháng chiến; Chủ tịch Hồ Chí Minh viết Lời kêu gọi bất hủ.',
            locationName: 'Vạn Phúc (Hà Đông)',
            role: 'Quyết sách tối cao',
            thumbnailUrl: img(0).url,
            mediaCaption: 'Bối cảnh ra đời Lời kêu gọi toàn quốc kháng chiến (12/1946).',
            detailContent:
              '<p>Sáng 20/12/1946, Lời kêu gọi toàn quốc kháng chiến của Chủ tịch Hồ Chí Minh được phát đi trên làn sóng Đài Tiếng nói Việt Nam từ hang Trầm (Chương Mỹ), hiệu triệu triệu người như một đứng lên bảo vệ Tổ quốc.</p>',
          },
          {
            id: 'tqkc-n2',
            year: '1946',
            dateLabel: '20 giờ 19/12/1946',
            title: 'Tắt điện Hà Nội, pháo đài Láng nổ súng',
            description:
              'Toàn thành phố chìm trong bóng tối, tạo bất ngờ lớn cho quân Pháp; hàng loạt ổ kháng chiến đồng loạt dựng chiến lũy khắp các phố phường.',
            locationName: 'Hà Nội',
            role: 'Giờ mở màn',
            thumbnailUrl: img(1).url,
            mediaCaption: 'Chiến lũy và trận địa phòng ngự tại các tuyến phố Thủ đô.',
            detailContent:
              '<p>Cùng lúc với Hà Nội, quân và dân tại các đô thị lớn như Bắc Ninh, Hải Dương, Nam Định, Vinh, Huế, Đà Nẵng cũng đồng loạt nổ súng kìm chân quân Pháp ngay từ đầu.</p>',
          },
          {
            id: 'tqkc-n3',
            year: '1947',
            dateLabel: '6/1/1947',
            title: 'Thành lập Trung đoàn Thủ đô',
            description:
              'Ra đời ngay giữa vòng vây Liên khu I với lời thề thiêng liêng “Quyết tử để Tổ quốc quyết sinh”, giữ vững từng ngôi nhà, góc phố.',
            locationName: 'Liên khu I (Hà Nội)',
            role: 'Nòng cốt chiến đấu',
            thumbnailUrl: img(2).url,
            mediaCaption: 'Chiến sĩ Trung đoàn Thủ đô trong 60 ngày đêm chiến đấu.',
            detailContent:
              '<p>Lực lượng chiến đấu sử dụng vũ khí sáng tạo như bom ba càng kết hợp cách đánh đục tường thông nhà để vô hiệu hóa xe tăng và bộ binh Pháp trong phố hẹp.</p>',
          },
          {
            id: 'tqkc-n4',
            year: '1947',
            dateLabel: '17/2/1947',
            title: 'Rút lui an toàn qua gầm cầu Long Biên',
            description:
              'Sau tròn 60 ngày đêm hoàn thành xuất sắc nhiệm vụ giam chân địch, Trung đoàn Thủ đô bí mật vượt sông Hồng ra căn cứ an toàn.',
            locationName: 'Sông Hồng – Hà Nội',
            role: 'Hoàn thành nhiệm vụ',
            thumbnailUrl: img(3).url,
            mediaCaption: 'Dấu ấn 60 ngày đêm bảo vệ Hà Nội mùa đông 1946 – xuân 1947.',
            detailContent:
              '<p>Cuộc rút quân ngoạn mục không mất một chiến sĩ nào qua gầm cầu Long Biên trong đêm 17/2/1947 làm thất bại hoàn toàn kế hoạch bao vây tiêu diệt của quân Pháp tại Hà Nội.</p>',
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

      galleryBlock('tqkc-gallery', {
        title: 'Dải ảnh lưu trữ: Không khí Toàn quốc kháng chiến và 60 ngày đêm Hà Nội',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Tư liệu lịch sử về những ngày đầu kháng chiến toàn quốc và chiến lũy trên đường phố Thủ đô.',
        items: toGalleryItems('tqkc', imgs),
      }),

      headingBlock('tqkc-h-compare', 2, '3. Đối chiếu chiến lược Pháp và đường lối kháng chiến của Việt Nam'),
      comparisonTableBlock(
        'tqkc-compare',
        'Sự đối lập giữa kế hoạch “đánh nhanh thắng nhanh” và chiến tranh nhân dân trường kỳ',
        'Chiến lược của thực dân Pháp',
        'Đường lối kháng chiến của Việt Nam',
        [
          {
            criteria: 'Mục tiêu chính trị',
            colA: 'Lập lại nền thống trị thuộc địa kiểu cũ trên toàn Đông Dương',
            colB: 'Bảo vệ nền độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Phương thức thời gian',
            colA: 'Đánh nhanh, thắng nhanh nhằm sớm áp đặt chính phủ bù nhìn',
            colB: 'Kháng chiến trường kỳ để bảo toàn lực lượng và làm hao mòn đối phương',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cơ sở lực lượng',
            colA: 'Quân đội nhà nghề hiện đại, ưu thế vũ khí cơ giới và không quân',
            colB: 'Toàn dân đoàn kết, kết hợp bộ đội chủ lực, địa phương và dân quân du kích',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tính chất cuộc chiến',
            colA: 'Chiến tranh xâm lược phi nghĩa, bị phản đối ngay tại nước Pháp',
            colB: 'Chiến tranh giải phóng dân tộc chính nghĩa, tự vệ hợp pháp',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      characterBlock('tqkc-char', {
        name: 'Vương Thừa Vũ',
        years: '1910 – 1980',
        role: 'Chỉ huy trưởng Mặt trận Hà Nội (1946 – 1947)',
        summary:
          'Là vị chỉ huy trực tiếp tổ chức thế trận chiến đấu 60 ngày đêm giữa lòng Hà Nội mùa đông 1946 – xuân 1947, phối hợp chặt chẽ với chính ủy Trần Độ chỉ huy Trung đoàn Thủ đô kìm chân quân Pháp và rút quân an toàn ra hậu phương.',
        avatarUrl: img(2).url,
        detailContent:
          '<p>Với tài nghệ tổ chức tác chiến đô thị linh hoạt, ông chỉ đạo xây dựng hệ thống chiến lũy bằng giường tủ, bao cát, tàu điện cũ và mạng lưới giao thông liên hoàn qua các dãy nhà phố cổ Hà Nội, giúp lực lượng mỏng hơn nhiều lần vẫn làm tiêu hao nặng sinh lực địch. Sau này ông là Đại đoàn trưởng đầu tiên của Đại đoàn 308 (Quân Tiên Phong).</p>',
      }),

      quoteBlock(
        'tqkc-quote',
        'Không! Chúng ta thà hy sinh tất cả, chứ nhất định không chịu mất nước, nhất định không chịu làm nô lệ.',
        'Chủ tịch Hồ Chí Minh',
        'Trích Lời kêu gọi toàn quốc kháng chiến (19/12/1946)',
      ),

      calloutBlock(
        'tqkc-hanoi-callout',
        'Giá trị chiến lược của 60 ngày đêm “Quyết tử để Tổ quốc quyết sinh”',
        '<p>Chiến dịch phòng ngự đô thị tại Hà Nội không nhằm giữ cố định từng con phố vô thời hạn trước hỏa lực xe tăng, máy bay Pháp mà mang mục tiêu chiến lược rất rõ ràng: <strong>giam chân khối quân chủ lực Pháp</strong> càng lâu càng tốt ngay tại trung tâm đồng bằng. Nhờ 60 ngày đêm kiên cường ấy, Trung ương Đảng, Chính phủ, Quốc hội cùng hàng vạn tấn máy móc, thiết bị, kho tàng và người dân Thủ đô đã kịp di chuyển an toàn lên căn cứ địa <strong>Việt Bắc</strong> — nơi trở thành đầu não kháng chiến suốt chín năm trường kỳ.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img(1).url,
            caption: 'Hình ảnh những chiến lũy biểu tượng trên đường phố Hà Nội cuối năm 1946.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'tqkc-collapse',
        'Tư liệu mở rộng: Hành trình di chuyển cơ quan Trung ương lên Thủ đô gió ngàn Việt Bắc',
        '<p>Ngay trong đêm 19/12/1946 và suốt những tuần kế tiếp, toàn bộ bộ máy hành chính kháng chiến đã rút dần khỏi Hà Nội theo các ngả đường qua Hà Đông, Sơn Tây, Phú Thọ, Tuyên Quang để tiến về vùng rừng núi <strong>An toàn khu (ATK) Định Hóa – Chiêm Hóa – Sơn Dương</strong>. Hơn 4 vạn tấn máy móc của các xưởng quân giới, nhà in tiền, trạm phát sóng Đài Tiếng nói Việt Nam và cơ sở giáo dục, y tế được tháo dỡ khiêng vác, vận chuyển bằng thuyền, xe bò lên núi rừng, bảo đảm bộ máy nhà nước vẫn vận hành thông suốt xuyên suốt cuộc kháng chiến.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('tqkc-faq', 'Câu hỏi thường gặp về Toàn quốc kháng chiến (19/12/1946)', [
        {
          id: 'tqkc-faq-1',
          question: 'Tác phẩm nào đã hệ thống hóa đầy đủ nhất đường lối kháng chiến năm 1946 – 1947?',
          answer:
            'Đó là tác phẩm “Kháng chiến nhất định thắng lợi” của Tổng Bí thư Trường Chinh (xuất bản năm 1947), giải thích rõ tính chất toàn dân, toàn diện, trường kỳ và tự lực cánh sinh.',
        },
        {
          id: 'tqkc-faq-2',
          question: 'Vì sao việc tắt điện nhà máy Yên Phụ lại được chọn làm hiệu lệnh nổ súng?',
          answer:
            'Khi cả Hà Nội đồng loạt mất điện vào khoảng 20 giờ tối 19/12/1946, hiệu lệnh dễ dàng được nhận biết ngay từ mọi khu phố, đồng thời gây bất ngờ và làm tê liệt thông tin chỉ huy ban đầu của đối phương.',
        },
        {
          id: 'tqkc-faq-3',
          question: 'Cuộc chiến đấu tại các đô thị cuối năm 1946 đã mở đường cho thắng lợi nào ngay năm sau?',
          answer:
            'Thời gian giam chân Pháp giúp Việt Nam xây dựng vững chắc căn cứ địa Việt Bắc, trực tiếp góp phần làm thất bại cuộc tấn công quy mô lớn của Pháp trong Chiến dịch Việt Bắc Thu – Đông 1947.',
        },
      ]),

      quizBlock(
        'tqkc-quiz',
        'Trong 60 ngày đêm chiến đấu bảo vệ Thủ đô (19/12/1946 – 17/2/1947), nhiệm vụ chiến lược quan trọng nhất của Trung đoàn Thủ đô là gì?',
        [
          {
            id: 'o1',
            text: 'Giam chân và tiêu hao sinh lực địch để Trung ương, kho tàng và nhân dân rút an toàn lên căn cứ Việt Bắc',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Đánh bật hoàn toàn lực lượng Pháp khỏi lãnh thổ Đông Dương ngay trong tháng 12/1946',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Phối hợp hải quân giải phóng cảng Hải Phòng trong vòng 48 giờ',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Đợi ký kết Hiệp định Genève ngay tại nội thành Hà Nội',
            isCorrect: false,
          },
        ],
        'Nhiệm vụ chiến lược hàng đầu của mặt trận Hà Nội và các đô thị là kìm chân quân Pháp dài ngày, tạo thời gian quý báu để các cơ quan đầu não kháng chiến di chuyển lên Việt Bắc an toàn.',
      ),
    ],
  };
}

function buildBienGioi1950Article(): FlagshipArticleInput {
  const slug = 'chien-dich-bien-gioi-thu-dong-1950';
  const imgs = pickArticleImages(VERIFIED_IMAGES, slug, 4);
  const img = (idx: number) => imgs[Math.min(idx, imgs.length - 1)];

  return {
    slug,
    title: 'Chiến dịch Biên giới Thu – Đông (9 – 10/1950): Bước ngoặt giành quyền chủ động chiến lược',
    summary:
      'Tháng 9 – 10/1950, Quân đội nhân dân Việt Nam chủ động mở Chiến dịch Biên giới (mật danh Trần Đình) trên tuyến Đường số 4 dọc biên giới Việt – Trung. Bằng chiến thuật “đánh điểm, diệt viện” sắc bén bắt đầu từ Đông Khê, quân ta đập tan hai binh đoàn cơ động của Pháp, phá sản hoàn toàn Kế hoạch Rơve, khai thông đường liên lạc quốc tế và lần đầu giành quyền chủ động chiến lược trên chiến trường chính Bắc Bộ.',
    categorySlug: 'chien-dich-tran-danh',
    topicSlug: 'bao-ve-chinh-quyen-1945-1950',
    dateText: '9 – 10/1950',
    startYear: 1950,
    endYear: 1950,
    coverImageUrl: img(0).url,
    coverCaption: img(0).caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Chiến dịch Biên giới 1950',
        'Chiến dịch Trần Đình',
        'Trận Đông Khê 1950',
        'Giải phóng Đường số 4',
      ],
      sources: [
        'Võ Nguyên Giáp, Đường tới Điện Biên Phủ, NXB Quân đội Nhân dân.',
        'Viện Lịch sử Quân sự Việt Nam, Lịch sử kháng chiến chống thực dân Pháp 1945 – 1954, NXB Quân đội Nhân dân.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'bg50-row-intro',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          singleImageBlock('bg50-lead-img', {
            url: img(0).url,
            title: img(0).title,
            caption: img(0).caption,
            credit: img(0).credit,
            yearLabel: img(0).yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          calloutBlock(
            'bg50-profile',
            'Hồ sơ chiến dịch (9 – 10/1950)',
            '<ul><li><strong>Thời gian:</strong> 16/9 – 22/10/1950</li><li><strong>Địa bàn:</strong> Đường số 4 (Cao Bằng – Lạng Sơn)</li><li><strong>Mật danh:</strong> Chiến dịch Trần Đình</li><li><strong>Trận mở màn:</strong> Đông Khê (16 – 18/9/1950)</li><li><strong>Vị thế lịch sử:</strong> Giành quyền chủ động chiến lược Bắc Bộ</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
          textBlock(
            'bg50-lead-short',
            '<p>Sau thắng lợi của Chiến dịch Việt Bắc (1947), cuộc kháng chiến chuyển sang thế cầm cự. Bước vào năm 1950, cục diện quốc tế thay đổi thuận lợi khi các nước xã hội chủ nghĩa chính thức thiết lập quan hệ ngoại giao với Việt Nam. <strong>Chiến dịch Biên giới Thu – Đông 1950</strong> là chiến dịch tiến công quy mô lớn đầu tiên do quân đội ta chủ động mở ra để bẻ gãy vòng vây biên giới.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, verticalAlign: RowVerticalAlign.CENTER },
      ),

      headingBlock('bg50-h-context', 2, '1. Kế hoạch Rơve và quyết sách đột phá chiến lược mùa hè 1950'),
      sectionRowWrap(
        'bg50-wrap-right-bg',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('bg50-map-img', {
            url: img(1).url,
            title: img(1).title,
            caption: img(1).caption,
            credit: img(1).credit,
            yearLabel: img(1).yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'bg50-context-text',
            '<p>Ngày 1/10/1949, nước Cộng hòa Nhân dân Trung Hoa ra đời làm thay đổi căn bản cán cân địa chính trị tại khu vực biên giới phía Bắc Việt Nam. Đầu năm 1950 (1/1950), Trung Quốc, Liên Xô và các nước dân chủ nhân dân ở Đông Âu lần lượt công nhận và đặt quan hệ ngoại giao chính thức với nước Việt Nam Dân chủ Cộng hòa. Về phía đối phương, để ngăn chặn nguy cơ căn cứ địa Việt Bắc nối liền với hậu phương quốc tế, thực dân Pháp với sự can thiệp tăng cường của Hoa Kỳ gấp rút triển khai <strong>Kế hoạch Rơve</strong> (Revers) nhằm khóa chặt toàn bộ tuyến biên giới Việt – Trung và thiết lập hành lang Đông – Tây (Hải Phòng – Hà Nội – Hòa Bình – Sơn La) để cô lập, bóp nghẹt vùng tự do Việt Bắc.</p><p>Hệ thống phòng thủ then chốt của Pháp ở biên giới trải dài trên tuyến <strong>Đường số 4</strong> hiểm trở với chuỗi cứ điểm dày đặc: Cao Bằng, Đông Khê, Thất Khê, Na Sầm, Đồng Đăng, Lạng Sơn. Tháng 6/1950, Trung ương Đảng quyết định chủ động mở <strong>Chiến dịch Biên giới</strong> (mật danh Trần Đình), trực tiếp cử Đại tướng Võ Nguyên Giáp làm Chỉ huy trưởng mặt trận và <strong>Chủ tịch Hồ Chí Minh</strong> đích thân ra sát trận địa quan sát, chỉ đạo và động viên bộ đội. Đây là lần đầu tiên trong cuộc kháng chiến chống Pháp, quân đội ta tự chọn thời điểm, địa bàn và phương thức tiến công quy mô lớn thay vì phải bị động ứng phó với các cuộc hành quân càn quét của đối phương.</p><p>Thay vì đánh thẳng vào Cao Bằng (nơi quân Pháp đồn trú đông và công sự kiên cố), Bộ Chỉ huy chiến dịch sáng suốt chọn <strong>Đông Khê</strong> làm điểm đột phá mở màn. Đông Khê nằm giữa Cao Bằng và Thất Khê: tuy phòng ngự tương đối yếu hơn nhưng lại giữ vị trí yết hầu. Nếu mất Đông Khê, toàn bộ cụm quân Pháp tại Cao Bằng sẽ bị cô lập hoàn toàn, buộc Bộ Chỉ huy Pháp phải rút quân hoặc tung quân ứng cứu qua địa hình núi rừng hiểm trở đúng vào thế trận phục kích đã giăng sẵn của ta.</p>',
          ),
        ],
        40,
      ),

      headingBlock('bg50-h-goals', 2, '2. Ba mục tiêu chiến lược của Chiến dịch Biên giới Thu – Đông 1950'),
      sectionRow3Col(
        'bg50-3col-goals',
        [
          calloutBlock(
            'bg50-g1',
            'Tiêu diệt sinh lực địch',
            '<p>Bẻ gãy hệ thống cứ điểm kiên cố của thực dân Pháp dọc tuyến Đường số 4, tiêu diệt bộ phận quan trọng lực lượng tinh nhuệ và quân cơ động của địch.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'bg50-g2',
            'Khai thông biên giới',
            '<p>Phá vỡ hoàn toàn vòng vây cô lập từ phía Bắc, mở rộng hành lang liên lạc và tiếp nhận sự chi viện quốc tế trực tiếp từ Trung Quốc, Liên Xô và các nước bạn.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'bg50-g3',
            'Mở rộng căn cứ Việt Bắc',
            '<p>Củng cố, liên hoàn hóa hậu phương kháng chiến rộng lớn từ biên giới phía Bắc về đồng bằng, tạo bàn đạp thuận lợi cho các chiến dịch tiến công quy mô lớn hơn về sau.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'bg50-logistics-analysis',
        '<p>Chiến thắng vang dội trên Đường số 4 mùa thu năm 1950 không chỉ bắt nguồn từ tài thao lược sắc bén của Bộ Chỉ huy mà còn là thành quả của cuộc tổng động viên hậu cần – chính trị sâu rộng chưa từng có kể từ đầu cuộc kháng chiến. Để nuôi sống hàng vạn bộ đội chủ lực tác chiến liên tục hơn một tháng trên vùng núi đá vôi hiểm trở Cao Bằng – Lạng Sơn, hậu phương đã huy động hơn <strong>12 vạn lượt dân công</strong>, gần 2.000 xe đạp thồ, ngựa thồ và thuyền bè các loại vận chuyển hơn 3.000 tấn lương thực, đạn dược và thuốc men. Ngay giữa những trận mưa rừng tầm tã và máy bay Pháp ném bom đánh phá các ngầm sông, đèo dốc, từng đoàn dân công vẫn bám chặt tuyến đường tiếp tế, tạo nên nền móng vững chắc cho bộ đội tuyến trước giữ vững nhịp độ truy kích liên tục.</p><p>Về mặt ngoại giao và tâm lý chiến tranh, thất bại nặng nề tại Đông Khê, Cốc Xá và Lạng Sơn đã gây chấn động dữ dội ngay tại nước Pháp và Hoa Kỳ. Dư luận Paris bàng hoàng khi hai binh đoàn tinh nhuệ nhất do hai sĩ quan giàu kinh nghiệm chỉ huy cùng toàn bộ hệ thống pháo binh, vũ khí hiện đại bị tiêu diệt và bắt sống chỉ trong vài ngày. Từ thời điểm tháng 10/1950 trở đi, nước Pháp phải đối diện sự thật rằng cuộc chiến tranh xâm lược Đông Dương không còn có thể giải quyết nhanh bằng một chiến dịch càn quét thông thường; ngược lại, Việt Nam từ thế bị động đối phó, bị bao vây cô lập hoàn toàn đã bước lên một tầm cao mới: có lực lượng chủ lực cấp đại đoàn tinh nhuệ, có hậu phương Việt Bắc mở rộng liên hoàn với hậu phương quốc tế và nắm vững quyền chủ động mở hàng loạt chiến dịch tiến công lớn như Trung Du, Đường 18, Hòa Bình, Tây Bắc và đỉnh cao là <strong>Điện Biên Phủ (1954)</strong>.</p>',
      ),

      timelineBlock(
        'bg50-timeline',
        'Diễn biến chính Chiến dịch Biên giới Thu – Đông (9 – 10/1950)',
        'Phong cách điện ảnh ngang (CINEMATIC_BACKDROP): theo dõi chuỗi trận đánh điểm diệt viện vang dội.',
        [
          {
            id: 'bg50-n1',
            year: '1950',
            dateLabel: '6/1950',
            title: 'Quyết định mở Chiến dịch Biên giới',
            description:
              'Trung ương Đảng phê duyệt kế hoạch tác chiến; huy động hơn 12 vạn dân công đảm bảo hậu cần vượt rừng núi.',
            locationName: 'Chiến khu Việt Bắc',
            thumbnailUrl: img(0).url,
          },
          {
            id: 'bg50-n2',
            year: '1950',
            dateLabel: '16 – 18/9/1950',
            title: 'Tiêu diệt cụm cứ điểm Đông Khê',
            description:
              'Sau hơn 2 ngày đêm chiến đấu quyết liệt, quân ta làm chủ Đông Khê, cắt đôi tuyến phòng thủ Cao Bằng – Lạng Sơn.',
            locationName: 'Đông Khê (Cao Bằng)',
            thumbnailUrl: img(1).url,
          },
          {
            id: 'bg50-n3',
            year: '1950',
            dateLabel: '1 – 8/10/1950',
            title: 'Đại thắng binh đoàn Lepage và Charton',
            description:
              'Pháp vội rút khỏi Cao Bằng và đưa quân cứu viện; ta phục kích tiêu diệt gọn cả hai binh đoàn tại Cốc Xá và điểm cao 477.',
            locationName: 'Đường số 4 (Đông Khê – Thất Khê)',
            thumbnailUrl: img(2).url,
          },
          {
            id: 'bg50-n4',
            year: '1950',
            dateLabel: '10 – 22/10/1950',
            title: 'Giải phóng hoàn toàn Đường số 4',
            description:
              'Hệ thống phòng ngự sụp đổ dây chuyền: địch hoảng loạn tháo chạy khỏi Thất Khê, Na Sầm, Đồng Đăng và Lạng Sơn.',
            locationName: 'Lạng Sơn',
            thumbnailUrl: img(3).url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      galleryBlock('bg50-gallery', {
        title: 'Lưới bảo tàng: Dấu ấn Chiến dịch Biên giới Thu – Đông 1950',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bấm vào từng ảnh để xem chi tiết tư liệu chiến dịch, bản đồ tác chiến và Chủ tịch Hồ Chí Minh tại mặt trận.',
        items: toGalleryItems('bg50', imgs),
      }),

      headingBlock('bg50-h-compare', 2, '3. Bước nhảy vọt từ Việt Bắc (1947) đến Biên giới (1950)'),
      comparisonTableBlock(
        'bg50-compare',
        'So sánh thế trận và quy mô giữa Chiến dịch Việt Bắc 1947 và Biên giới 1950',
        'Chiến dịch Việt Bắc (Thu – Đông 1947)',
        'Chiến dịch Biên giới (Thu – Đông 1950)',
        [
          {
            criteria: 'Tính chất chiến dịch',
            colA: 'Chiến dịch phản công, đập tan cuộc tiến công lớn của đối phương',
            colB: 'Chiến dịch tiến công quy mô lớn đầu tiên do ta chủ động phát động',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quyền chủ động chiến lược',
            colA: 'Địch còn giữ thế chủ động tiến công ban đầu',
            colB: 'Quân ta giành được quyền chủ động chiến lược trên chiến trường chính Bắc Bộ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Môi trường hậu phương quốc tế',
            colA: 'Hoàn toàn bị bao vây, tự lực cánh sinh trong cô lập',
            colB: 'Khai thông biên giới Việt – Trung, nối liền với phe xã hội chủ nghĩa',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Trình độ tác chiến bộ đội',
            colA: 'Chủ yếu đánh phân tán, phục kích cấp tiểu đoàn trở xuống',
            colB: 'Tác chiến tập trung cấp đại đoàn, hợp đồng bộ binh – pháo binh nhịp nhàng',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      sectionRow2Col(
        'bg50-row-hero',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('bg50-char', {
            name: 'Chủ tịch Hồ Chí Minh tại mặt trận 1950',
            years: '1890 – 1969',
            role: 'Lãnh tụ tối cao trực tiếp ra mặt trận Biên giới',
            summary:
              'Là chiến dịch duy nhất trong cuộc kháng chiến chống Pháp Chủ tịch Hồ Chí Minh trực tiếp ra sát tiền tuyến để thị sát trận địa Đông Khê, động viên thương binh, dân công và cổ vũ toàn quân quyết thắng.',
            avatarUrl: img(2).url,
          }),
        ],
        [
          quoteBlock(
            'bg50-quote',
            'Chiến dịch này là một trận thắng to về quân sự, mà cũng là một trận thắng to về chính trị.',
            'Chủ tịch Hồ Chí Minh',
            'Đánh giá ý nghĩa chiến lược của Chiến dịch Biên giới Thu – Đông 1950',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'bg50-art-callout',
        'Đỉnh cao nghệ thuật “Đánh điểm, diệt viện” tại Đông Khê – Cốc Xá',
        '<p>Chiến dịch Biên giới 1950 ghi dấu sự trưởng thành vượt bậc về nghệ thuật quân sự Việt Nam. Đánh hạ <strong>Đông Khê</strong> (16 – 18/9/1950) chỉ là bước tạo thế (“đánh điểm”). Thử thách cam go và thắng lợi lớn nhất diễn ra ngay sau đó trên dãy núi đá vôi hiểm trở giữa Đông Khê và Thất Khê (“diệt viện”): khi quân Pháp ở Cao Bằng do Đại tá <strong>Charton</strong> chỉ huy buộc phải rút lui để hội quân với binh đoàn ứng cứu của Trung tá <strong>Lepage</strong> từ Thất Khê lên, bộ đội ta đã bám sát, chia cắt và tiêu diệt, bắt sống cả hai binh đoàn tại khu vực <strong>Cốc Xá</strong> và <strong>điểm cao 477</strong> (1 – 8/10/1950). Cả hai viên chỉ huy đều bị bắt sống — một cú sốc nặng nề khiến phòng tuyến Pháp trên Đường số 4 tan rã hoàn toàn.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: img(3).url,
            caption: 'Tư liệu chiến thắng dọc tuyến Đường số 4 mùa thu năm 1950.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'bg50-collapse',
        'Tư liệu mở rộng: Hệ quả dây chuyền làm phá sản Kế hoạch Rơve',
        '<p>Kết thúc chiến dịch ngày 22/10/1950, ta đã loại khỏi vòng chiến đấu hơn <strong>8.000 quân địch</strong>, thu hàng nghìn tấn vũ khí, đạn dược và giải phóng một vùng biên giới rộng lớn dài khoảng 750 km với 35 vạn dân (gồm 5 thị xã: Cao Bằng, Lạng Sơn, Thái Nguyên bị uy hiếp, Lào Cai, Hòa Bình rút dần ngay sau đó). Kế hoạch Rơve cùng cả hành lang Đông – Tây của Pháp chính thức phá sản hoàn toàn. Chính từ bàn đạp chủ động này, chỉ hơn ba năm sau, quân và dân Việt Nam đã làm nên đại thắng <strong>Điện Biên Phủ</strong> năm 1954.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('bg50-faq', 'Câu hỏi thường gặp về Chiến dịch Biên giới Thu – Đông 1950', [
        {
          id: 'bg50-faq-1',
          question: 'Vì sao ta không đánh trực tiếp Cao Bằng mà lại chọn Đông Khê làm trận mở màn?',
          answer:
            'Cao Bằng phòng ngự rất kiên cố nhưng lại bị cô lập nếu mất cầu nối. Đông Khê phòng thủ mỏng hơn nhưng giữ vị trí yết hầu giữa Cao Bằng và Thất Khê; hạ Đông Khê sẽ buộc Pháp phải rút quân hoặc đưa viện binh vào thế phục kích của ta.',
        },
        {
          id: 'bg50-faq-2',
          question: 'Thắng lợi của Chiến dịch Biên giới 1950 tạo bước ngoặt lớn nhất nào cho cuộc kháng chiến?',
          answer:
            'Lần đầu tiên quân ta giành được quyền chủ động chiến lược trên chiến trường chính Bắc Bộ, đồng thời phá vỡ vòng vây cô lập để nối liền cách mạng Việt Nam với hậu phương quốc tế.',
        },
        {
          id: 'bg50-faq-3',
          question: 'Lực lượng dân công hỏa tuyến đã đóng góp như thế nào vào chiến dịch năm 1950?',
          answer:
            'Hơn 12 vạn lượt dân công ở Việt Bắc và Liên khu III, IV đã mở đường, gùi đạn, tải gạo và cứu chữa thương binh, đảm bảo hàng nghìn tấn vật chất hậu cần ngay trên địa hình núi rừng hiểm trở.',
        },
      ]),

      quizBlock(
        'bg50-quiz',
        'Trong Chiến dịch Biên giới Thu – Đông 1950, cứ điểm nào được ta lựa chọn đánh mở màn then chốt để thực hiện nghệ thuật “đánh điểm, diệt viện”?',
        [
          { id: 'o1', text: 'Đông Khê', isCorrect: true },
          { id: 'o2', text: 'Cao Bằng', isCorrect: false },
          { id: 'o3', text: 'Điện Biên Phủ', isCorrect: false },
          { id: 'o4', text: 'Lạng Sơn', isCorrect: false },
        ],
        'Quân ta chọn Đông Khê (16 – 18/9/1950) làm trận mở màn then chốt nhằm cắt đôi Đường số 4, cô lập Cao Bằng và dụ hai binh đoàn Pháp (Charton và Lepage) vào thế trận tiêu diệt tại Cốc Xá – điểm cao 477.',
      ),
    ],
  };
}

export function getPart3Articles(): FlagshipArticleInput[] {
  return [
    buildGiaLongArticle(),
    buildMinhMangArticle(),
    buildDaNangNamKyArticle(),
    buildHoaUoc1884Article(),
    buildThanhLapDangArticle(),
    buildHienPhap1946Article(),
    buildToanQuocKhangChienArticle(),
    buildBienGioi1950Article(),
  ];
}
