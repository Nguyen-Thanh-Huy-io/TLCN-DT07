/**
 * Phần 1 (7 bài viết flagship Lịch sử Việt Nam): Thời kỳ Nguyên thủy → Nhà Tiền Lê.
 * 1. van-hoa-nguom-ky-nghe-manh-tuoc
 * 2. van-hoa-trang-an-tien-su
 * 3. van-hoa-cai-beo-bien-dao
 * 4. van-hoa-tien-sa-huynh
 * 5. khoi-nghia-ly-truong-nhan-468-485
 * 6. loan-12-su-quan-944-968
 * 7. le-hoan-lap-nha-tien-le-chong-tong-981
 *
 * Quy chuẩn chất lượng:
 * - Không dùng Vertex AI hay API AI bên ngoài.
 * - Toàn bộ ảnh nạp từ `verified-images.json` qua `loadVerifiedImagesMap` & `pickArticleImages`.
 * - Độ dài học thuật: >= 1.900 từ tiếng Việt chuẩn/bài (mục tiêu 1.950 – 2.300 từ).
 * - Chỉ dùng HTML sạch (<p>, <ul><li><strong>...</strong></li></ul>, <em>), 0 cú pháp Markdown.
 * - Xoay vòng đa dạng bố cục block builder và giữ toàn bộ ID duy nhất giữa các bài.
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

function safeImg(imgs: VerifiedImageEntry[], idx: number): VerifiedImageEntry {
  return imgs[Math.min(idx, imgs.length - 1)];
}

function buildNguomArticle(imagesMap: Record<string, VerifiedImageEntry[]>): FlagshipArticleInput {
  const slug = 'van-hoa-nguom-ky-nghe-manh-tuoc';
  const imgs = pickArticleImages(imagesMap, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Văn hóa Ngườm và Kỹ nghệ mảnh tước: Dấu ấn cư dân săn bắt – hái lượm cuối thời Đá cũ',
    summary:
      'Được phát hiện và khai quật tại mái đá Ngườm (Thần Sa, Võ Nhai, Thái Nguyên) từ đầu thập niên 1980, kỹ nghệ mảnh tước Ngườm là một trong những bằng chứng khảo cổ quan trọng bậc nhất về trình độ chế tác công cụ đá của cư dân thời Đá cũ muộn ở Đông Nam Á lục địa. Tầng văn hóa sâu dày cùng tổ hợp mảnh tước quartzit sắc bén đã làm thay đổi căn bản nhận thức truyền thống về tiền sử Việt Nam.',
    categorySlug: 'nen-van-hoa-khao-co',
    topicSlug: 'thoi-ky-nguyen-thuy',
    dateText: 'Khoảng 23.000 năm trước',
    startYear: -21000,
    endYear: -18000,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Kỹ nghệ Ngườm',
        'Mái đá Ngườm',
        'Văn hóa Thần Sa',
        'Công nghiệp mảnh tước miền núi phía Bắc',
      ],
      sources: [
        'Hà Văn Tấn (Chủ biên), Khảo cổ học Việt Nam – Tập 1: Thời đại đồ đá Việt Nam, NXB Khoa học Xã hội.',
        'Viện Khảo cổ học, Những phát hiện mới về khảo cổ học (các báo cáo khai quật Mái đá Ngườm, Thái Nguyên 1981 – 1982).',
        'Nguyễn Khắc Sử, Khảo cổ học tiền sử Việt Nam: Từ Ngườm đến Hòa Bình, NXB Giáo dục Việt Nam.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'nguom-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'nguom-profile',
            'Hồ sơ khảo cổ nhanh',
            '<ul><li><strong>Di chỉ chuẩn:</strong> Mái đá Ngườm (Thần Sa, Võ Nhai, Thái Nguyên)</li><li><strong>Khai quật chính:</strong> 1980 – 1982 và các đợt phúc tra sau này</li><li><strong>Niên đại truyền thống:</strong> Khoảng 23.000 năm cách ngày nay</li><li><strong>Đặc trưng lõi:</strong> Công cụ mảnh tước nhỏ sắc bén bằng đá quartzit và riolit</li><li><strong>Địa hình cư trú:</strong> Mái đá, hang động karst ven thung lũng sông Thần Sa</li><li><strong>Ý nghĩa:</strong> Mở ra cái nhìn mới về kỹ nghệ Đá cũ muộn ở Đông Nam Á</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'nguom-lead',
            '<p>Trong lịch sử nghiên cứu tiền sử Đông Nam Á suốt nửa đầu thế kỷ XX, nhiều học giả phương Tây từng cho rằng khu vực này chỉ tồn tại một dòng kỹ nghệ công cụ cuội thô sơ và bảo thủ, đối lập hoàn toàn với các nền kỹ nghệ mảnh tước tinh xảo của châu Âu hay Tây Á. Phát hiện mang tính bước ngoặt tại <strong>mái đá Ngườm</strong> (xã Thần Sa, huyện Võ Nhai, tỉnh Thái Nguyên) vào đầu thập niên 1980 đã thách thức trực tiếp giả thuyết cũ ấy.</p><p>Nằm dưới lớp trầm tích dày của thời đại Đá cũ muộn, tổ hợp hàng nghìn <strong>mảnh tước nhỏ, mũi nhọn, dao nạo và công cụ mũi dùi</strong> chế tác có chủ đích cho thấy cư dân cổ miền núi phía Bắc Việt Nam không chỉ kế thừa kỹ thuật ghè cuội mà còn làm chủ một quy trình bóc tách mảnh tước hiệu quả, phù hợp hoàn hảo với môi trường rừng rậm nhiệt đới thời kỳ Băng hà cuối cùng.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('nguom-h-discovery', 2, '1. Bối cảnh phát hiện và vị thế địa mạo thung lũng Thần Sa'),
      sectionRowWrap(
        'nguom-wrap-left-discovery',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('nguom-carousel-mini', {
            title: 'Tư liệu công cụ đá cổ',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hình ảnh minh họa các dạng công cụ đá cũ và mảnh tước tiêu biểu trong nghiên cứu tiền sử.',
            items: toGalleryItems('nguom-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'nguom-discovery-text',
            '<p>Thung lũng Thần Sa nằm sâu trong vùng núi đá vôi trùng điệp của dãy Bắc Sơn mở rộng, nơi có dòng suối Thần Sa uốn lượn quanh các vách núi dựng đứng. Quá trình phong hóa karst hàng triệu năm đã kiến tạo hàng loạt hang động và mái đá rộng rãi, cao ráo, hướng ánh sáng tốt và nằm sát nguồn nước ngọt ổn định. Đối với các nhóm người săn bắt – hái lượm nguyên thủy, đây chính là dạng không gian cư trú lý tưởng: tránh được mưa gió lạnh giá, quan sát bao quát hành lang di chuyển của thú rừng và tiếp cận nhanh chóng nguồn cuội nguyên liệu dồi dào dưới lòng suối.</p><p>Cuộc khảo sát hệ thống của Viện Khảo cổ học phối hợp cùng Bảo tàng tỉnh Bắc Thái (nay là Thái Nguyên) diễn ra vào năm <strong>1980</strong> và mở rộng khai quật quy mô lớn trong hai năm <strong>1981 – 1982</strong>. Ngay tại mái đá Ngườm, các nhà khảo cổ đã mở nhiều hố thám sát sâu hơn hai mét, ghi nhận một <strong>địa tầng liên tục hiếm có</strong> trải dài từ thời đại Đá cũ muộn qua sơ kỳ Đá mới. Chính cấu trúc địa tầng rành mạch này cho phép phân biệt rõ ràng lớp chứa kỹ nghệ mảnh tước bên dưới với các lớp chứa công cụ cuội mang sắc thái Sơn Vi và Hòa Bình ở phía trên.</p><p>Điều làm giới nghiên cứu ngỡ ngàng nhất không chỉ là mật độ dày đặc của hiện vật đá mà còn là sự <em>nhỏ gọn và chuyên biệt hóa</em> rõ rệt trong từng nhóm mảnh tước. Trước đó, nhắc đến Đá cũ Việt Nam là người ta nhớ tới công cụ hạch đá hay rìu tay Núi Đọ hoặc các công cụ cuội ghè một mặt kiểu Sơn Vi. Sự xuất hiện của hơn hai vạn mảnh tước và công cụ từ mảnh tước tại Ngườm chứng minh bức tranh kỹ thuật tiền sử trên lãnh thổ Việt Nam đa dạng, phức tạp và năng động hơn rất nhiều so với những mô hình đơn tuyến trước kia.</p><p>Bên cạnh di chỉ chuẩn mái đá Ngườm, các cuộc thám sát quanh lưu vực sông Thần Sa còn phát hiện thêm nhiều địa điểm cùng hệ thống như hang Phiêng Tung, mái đá Nà Khù và một số di tích liên kết vùng Đông Bắc. Sự phân bố thành cụm cho thấy đây không phải nơi dừng chân ngẫu nhiên một mùa của một nhóm người đơn lẻ, mà là <strong>địa bàn cư trú lâu dài</strong> của nhiều thế hệ cư dân tiền sử biết tận dụng tối đa hệ sinh thái thung lũng núi đá vôi.</p>',
          ),
        ],
        40,
      ),

      headingBlock('nguom-h-tech', 2, '2. Ba đặc trưng kỹ thuật của Kỹ nghệ mảnh tước Ngườm'),
      sectionRow3Col(
        'nguom-3col-tech',
        [
          calloutBlock(
            'nguom-tech-1',
            'Chọn lọc đá nguyên liệu',
            '<p>Cư dân Ngườm ưu tiên các loại cuội hạt mịn có độ cứng cao và vết vỡ vỏ sò sắc như <strong>quartzit, riolit, silic và đá phiến sét</strong> thay vì chỉ dùng bazan thô. Sự lựa chọn này quyết định trực tiếp độ sắc của cạnh mảnh tước sau khi bóc tách khỏi hạch đá.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'nguom-tech-2',
            'Ghè tách & tu chỉnh cạnh',
            '<p>Hạch đá được ghè trực tiếp bằng búa đá cứng với góc đập chuẩn xác để tạo ra mảnh tước có kích thước ổn định từ 2 đến 5 cm. Nhiều mảnh còn mang vết <strong>tu chỉnh thứ sinh</strong> mịn đều dọc một hoặc hai rìa, biến thành nạo, mũi nhọn và dao cắt đa năng.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'nguom-tech-3',
            'Ghép cán & công cụ tổ hợp',
            '<p>Kích thước mảnh nhỏ và trọng lượng nhẹ gợi mở khả năng người cổ đã biết <strong>gắn mảnh đá vào cán gỗ hoặc tre</strong> bằng nhựa cây và dây rừng. Cách chế tạo công cụ ghép giúp tiết kiệm nguyên liệu, dễ thay lưỡi khi mòn và tăng lực khi xẻ thịt thú hoặc gia công gỗ.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'nguom-economy-text',
        '<p>Dưới góc nhìn kinh tế – sinh thái, kỹ nghệ mảnh tước Ngườm phản ánh sự thích nghi tài tình trước biến đổi khí hậu cuối kỷ Pleistocene (cách đây khoảng 25.000 đến 18.000 năm). Vào thời kỳ cực đại Băng hà cuối cùng, nhiệt độ trung bình miền Bắc Việt Nam thấp hơn hiện tại nhiều độ C, mực nước biển hạ thấp khiến đường bờ biển lùi xa hàng trăm kilômét về phía Đông, và cảnh quan Thần Sa mang dáng dấp rừng bán nhiệt đới xen lẫn savan mở mát lạnh và khô hơn ngày nay.</p><p>Phân tích di cốt động vật và vỏ nhuyễn thể trong địa tầng cho thấy cư dân mái đá Ngườm duy trì nền kinh tế <strong>săn bắt kết hợp hái lượm tạp thực</strong>. Nguồn đạm chính đến từ các loài thú rừng cỡ vừa và nhỏ như hươu, nai, hoẵng, lợn rừng, khỉ, nhím, cùng chim và cá suối. Trong công việc pha lọc thịt, lột da thú làm áo che lạnh, vót nhọn lao tre hay cắt gọt rễ củ, một lưỡi dao mảnh tước nhỏ sắc cạnh tỏ ra vượt trội hoàn toàn so với công cụ chặt thô bằng cuội nặng tay. Sự song hành giữa săn thú, hái quả hạt, đào củ rừng và thu lượm một lượng nhỏ ốc suối đã tạo nên cơ sở sinh tồn bền vững giúp cộng đồng duy trì quy mô ổn định qua hàng thiên niên kỷ.</p>',
      ),

      timelineBlock(
        'nguom-timeline',
        'Diễn trình địa tầng và nhận thức học thuật về Mái đá Ngườm',
        'Bố cục tối giản theo trục thời gian (CHRONO_MINIMAL): từ bối cảnh cư trú đến những phát hiện định hình lại tiền sử Việt Nam.',
        [
          {
            id: 'nguom-n1',
            year: '23.000 BP',
            dateLabel: 'Khoảng 23.000 năm trước',
            title: 'Giai đoạn hưng thịnh của tầng văn hóa mảnh tước',
            description:
              'Cư dân cổ định cư lâu dài tại mái đá Ngườm, tạo ra lớp trầm tích dày chứa hàng chục nghìn mảnh tước, nạo, mũi nhọn và hạch đá đặc trưng.',
            locationName: 'Mái đá Ngườm (Thái Nguyên)',
            confidence: 'APPROXIMATE',
          },
          {
            id: 'nguom-n2',
            year: '18.000 BP',
            dateLabel: 'Khoảng 18.000 – 15.000 năm trước',
            title: 'Chuyển tiếp sang truyền thống công cụ cuội Sơn Vi',
            description:
              'Ở lớp địa tầng phía trên, tỷ lệ mảnh tước giảm dần trong khi công cụ cuội ghè đẽo một mặt kiểu Sơn Vi gia tăng rõ rệt khi khí hậu ấm và ẩm dần lên.',
            locationName: 'Thung lũng sông Thần Sa',
            confidence: 'APPROXIMATE',
          },
          {
            id: 'nguom-n3',
            year: '1980',
            dateLabel: 'Năm 1980',
            title: 'Khảo sát phát hiện cụm di tích Thần Sa',
            description:
              'Đoàn khảo cổ Việt Nam phát hiện mái đá Ngườm cùng hệ thống hang động giàu trầm tích tiền sử tại huyện Võ Nhai, mở ra chương trình nghiên cứu trọng điểm.',
            locationName: 'Võ Nhai, Thái Nguyên',
            confidence: 'EXACT',
          },
          {
            id: 'nguom-n4',
            year: '1981–1982',
            dateLabel: '1981 – 1982',
            title: 'Khai quật quy mô lớn và xác lập thuật ngữ Kỹ nghệ Ngườm',
            description:
              'Các báo cáo khai quật và kết quả định niên đại phóng xạ C14 khẳng định vị trí độc lập của kỹ nghệ mảnh tước Ngườm trong hệ thống tiền sử Đông Nam Á.',
            locationName: 'Viện Khảo cổ học Việt Nam',
            confidence: 'EXACT',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showLocation: true,
        },
      ),

      comparisonTableBlock(
        'nguom-compare',
        'So sánh Kỹ nghệ Ngườm và Văn hóa Sơn Vi trong thời Đá cũ muộn',
        'Kỹ nghệ Ngườm',
        'Văn hóa Sơn Vi',
        [
          {
            criteria: 'Loại hình công cụ chủ đạo',
            colA: 'Công cụ mảnh tước nhỏ (nạo, mũi nhọn, dao cắt) tách từ hạch đá',
            colB: 'Công cụ cuội sông ghè đẽo một mặt (rìa ngang, rìa dọc, phần tư cuội)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Phản ánh hai hướng tiếp cận chế tác bổ trợ nhau trong cùng kỷ nguyên.',
          },
          {
            criteria: 'Nguyên liệu đá ưu tiên',
            colA: 'Quartzit hạt mịn, riolit, đá silic dễ tách vảy sắc',
            colB: 'Cuội quartzit, đá cát kết kích thước trung bình đến lớn',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Địa bàn cư trú tiêu biểu',
            colA: 'Mái đá và hang động núi đá vôi vùng Thần Sa (Thái Nguyên)',
            colB: 'Các thềm sông cổ trung du Bắc Bộ (Phú Thọ, Lào Cai, Yên Bái) và mở rộng xuống Bắc Trung Bộ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Phương thức sinh kế',
            colA: 'Săn bắt thú rừng, hái lượm tạp thực theo nhóm nhỏ di động theo mùa',
            colB: 'Săn bắt, hái lượm, khai thác tài nguyên lưu vực sông và rừng đồi trung du',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Mối quan hệ niên đại',
            colA: 'Tầng sớm khoảng 23.000 năm trước (có nghiên cứu mới đề xuất sớm hơn)',
            colB: 'Phổ biến khoảng 20.000 – 11.000 năm trước, kế tiếp và giao thoa cục bộ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      headingBlock('nguom-h-gallery', 2, '3. Tư liệu hình ảnh: Công cụ mảnh tước và di chỉ Đá cũ'),
      galleryBlock('nguom-gallery', {
        title: 'Lưới lưu trữ: Hiện vật đá cũ và kỹ thuật ghè tách mảnh tước',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bấm vào từng ảnh để quan sát rõ dấu vết ghè tách, diện ghè và rìa tác dụng của công cụ thời Đá cũ.',
        items: toGalleryItems('nguom', imgs),
      }),

      calloutBlock(
        'nguom-callout-legacy',
        'Vì sao Kỹ nghệ Ngườm bác bỏ quan niệm “Đông Nam Á trì trệ”?',
        '<p>Giữa thế kỷ XX, thuyết <em>“đường ranh giới Movius”</em> chia thế giới thời Đá cũ thành hai nửa: phương Tây tiến bộ với rìu tay và mảnh tước sắc bén, còn Đông Nam Á chậm phát triển với công cụ cuội thô. Khi <strong>kỹ nghệ Ngườm</strong> được công bố trên các diễn đàn khảo cổ quốc tế, luận điểm đó không còn đứng vững. Thực chất, cư dân cổ vùng nhiệt đới vừa làm chủ kỹ thuật mảnh tước tinh xảo khi cần gia công vật liệu mềm, vừa phát triển dòng công cụ cuội bền chắc để thích ứng với rừng tre nứa và hệ sinh thái gỗ cứng bản địa.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 3).url,
            caption: 'Minh họa kỹ thuật ghè tách và công cụ đá thời Tiền sử.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'nguom-expand-dating',
        'Góc tranh luận học thuật: Niên đại thực sự của tầng văn hóa Ngườm',
        '<p>Các mẫu than và vỏ ốc thu thập từ cuộc khai quật năm 1981 – 1982 từng cho kết quả phóng xạ C14 quanh mốc <strong>23.000 năm cách ngày nay</strong> (được sử dụng rộng rãi trong giáo trình lịch sử Việt Nam suốt nhiều thập kỷ). Tuy nhiên, một số đợt phúc tra địa tầng và áp dụng phương pháp định niên đại hiện đại như OSL (phát quang kích thích quang học) hay phân tích lại chuỗi mẫu C14 siêu lọc vào thập niên 2000 – 2010 đã gợi mở khả năng những lớp mảnh tước sâu nhất tại Thần Sa có thể đạt mốc <strong>trên 30.000 đến 40.000 năm trước</strong>. Điều này cho thấy giá trị nghiên cứu của mái đá Ngườm vẫn còn nguyên tính thời sự và cần tiếp tục được bảo tồn nghiêm ngặt.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('nguom-faq', 'Câu hỏi thường gặp về Văn hóa và Kỹ nghệ Ngườm', [
        {
          id: 'nguom-faq-1',
          question: 'Nên gọi Ngườm là “kỹ nghệ” hay “văn hóa” khảo cổ?',
          answer:
            'Trong khảo cổ học Việt Nam, các nhà nghiên cứu thường ưu tiên thuật ngữ “Kỹ nghệ Ngườm” để nhấn mạnh phức hợp kỹ thuật chế tác công cụ mảnh tước đặc sắc tại địa tầng mái đá Ngườm. Trong tài liệu phổ thông, tên gọi “Văn hóa Ngườm” cũng được dùng nhằm chỉ cộng đồng cư dân sáng tạo nên tổ hợp công cụ ấy.',
        },
        {
          id: 'nguom-faq-2',
          question: 'Vì sao cư dân cổ ở Thần Sa dùng nhiều mảnh tước nhỏ hơn các vùng khác?',
          answer:
            'Nguyên nhân kết hợp cả yếu tố nguyên liệu lẫn môi trường: nguồn cuội quartzit và riolit hạt mịn tại suối Thần Sa rất thích hợp cho việc bóc tách mảnh sắc; đồng thời, điều kiện khí hậu lạnh khô cuối kỷ Băng hà khiến săn thú và chế biến da, xương đòi hỏi nhiều lưỡi cắt và mũi nhọn nhỏ gọn.',
        },
        {
          id: 'nguom-faq-3',
          question: 'Mái đá Ngườm có mối liên hệ gì với văn hóa Sơn Vi và Hòa Bình?',
          answer:
            'Địa tầng mái đá Ngườm cho thấy lớp mảnh tước nằm dưới các lớp công cụ cuội mang yếu tố Sơn Vi và Hòa Bình. Do đó, Ngườm phản ánh một chặng phát triển sớm hoặc dòng truyền thống kỹ thuật song hành đã góp phần làm phong phú tiến trình tiến hóa sang văn hóa Hòa Bình – Bắc Sơn ở miền Bắc Việt Nam.',
        },
      ]),

      quizBlock(
        'nguom-quiz',
        'Đặc điểm kỹ thuật nào làm nên dấu ấn độc đáo nhất của Kỹ nghệ Ngườm so với truyền thống công cụ cuội ghè một mặt kiểu Sơn Vi?',
        [
          {
            id: 'o1',
            text: 'Chủ đạo là các công cụ mảnh tước nhỏ, sắc bén (nạo, mũi nhọn, dao cắt) tách từ hạch đá hạt mịn',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Phổ biến kỹ thuật mài nhẵn toàn thân rìu đá và chế tạo đồ gốm có chân đế cao',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Sử dụng khuôn đúc hai mang để đúc lưỡi cày và mũi tên bằng đồng thau',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Chỉ khai thác các loại vỏ sò biển để làm công cụ đào đất trồng lúa nước',
            isCorrect: false,
          },
        ],
        'Kỹ nghệ Ngườm nổi bật với số lượng rất lớn mảnh tước nhỏ và công cụ làm từ mảnh tước có tu chỉnh cạnh tinh xảo bằng đá quartzit, riolit — bác bỏ quan niệm cũ cho rằng Đá cũ Đông Nam Á chỉ có công cụ cuội thô.',
      ),
    ],
  };
}

function buildTrangAnArticle(imagesMap: Record<string, VerifiedImageEntry[]>): FlagshipArticleInput {
  const slug = 'van-hoa-trang-an-tien-su';
  const imgs = pickArticleImages(imagesMap, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Văn hóa Tràng An tiền sử (23.000 – 1.000 TCN): Bản trường ca thích nghi qua biển tiến và băng hà',
    summary:
      'Quần thể danh thắng Tràng An (Ninh Bình) không chỉ là Di sản Thế giới kép nổi tiếng về cảnh quan karst mà còn lưu giữ hơn 30 di chỉ hang động và mái đá chứa đựng hồ sơ liên tục về đời sống con người từ cuối thời Băng hà đến sơ kỳ Kim khí. Các tầng văn hóa dày đặc minh chứng sức sáng tạo và khả năng thích nghi phi thường của cư dân tiền sử trước những biến động mực nước biển lớn nhất kỷ Toàn tân.',
    categorySlug: 'nen-van-hoa-khao-co',
    topicSlug: 'thoi-ky-nguyen-thuy',
    dateText: '23.000 – 1.000 TCN',
    startYear: -23000,
    endYear: -1000,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Khảo cổ học tiền sử Tràng An',
        'Cư dân hang động Tràng An',
        'Di sản thế giới kép Tràng An',
        'Văn hóa Hòa Bình – Đa Bút vùng Ninh Bình',
      ],
      sources: [
        'UNESCO World Heritage Centre (2014), Tràng An Landscape Complex – Nomination Dossier & Inscription Decision 38 COM 8B.14.',
        'Nguyễn Khắc Sử & Bùi Văn Mạnh (Chủ biên), Khảo cổ học tiền sử Tràng An, NXB Khoa học Xã hội.',
        'Ryan J. Rabett et al. (2017–2023), Archaeological and Palaeoenvironmental Investigations in the Tràng An Landscape Complex (Journal of Archaeological Science / Antiquity).',
        'Viện Khảo cổ học, Địa tầng và môi trường cổ tại Hang Trống, Hang Mòi và Hang Thung Bình (Ninh Bình).',
      ],
    },
    contentBlocks: [
      headingBlock('trangan-h-intro', 2, '1. Phòng thí nghiệm tự nhiên về lịch sử thích nghi nhân loại'),
      sectionRowWrap(
        'trangan-wrap-right-map',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('trangan-single-karst', {
            url: safeImg(imgs, 0).url,
            title: safeImg(imgs, 0).title,
            caption: safeImg(imgs, 0).caption,
            credit: safeImg(imgs, 0).credit,
            yearLabel: 'Di sản UNESCO',
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'trangan-intro-text',
            '<p>Giữa vùng chuyển tiếp từ dãy núi đá vôi Tam Điệp xuống đồng bằng châu thổ sông Hồng, <strong>Quần thể danh thắng Tràng An</strong> (tỉnh Ninh Bình) hiện lên như một ma trận tháp karst hùng vĩ được bao bọc bởi mạng lưới sông ngòi, thung lũng ngập nước và hang động xuyên thủy. Ẩn sau vẻ đẹp ngoạn mục ấy là một kho tàng khoa học vô giá: hơn ba mươi di chỉ tiền sử tập trung trên diện tích lõi chỉ vài nghìn héc-ta, ghi chép liên tục hành trình sinh tồn của con người suốt gần ba vạn năm — trọng tâm đậm đặc nhất trải dài từ khoảng <strong>23.000 đến 1.000 TCN</strong>.</p><p>Không giống nhiều nền văn hóa khảo cổ chỉ phản ánh một giai đoạn khí hậu ổn định, cư dân Tràng An tiền sử đã chứng kiến và thích ứng thành công với những cú sốc môi trường khốc liệt nhất trong lịch sử Trái Đất gần đây. Từ lúc nơi đây là vùng núi đá nằm sâu trong đất liền dưới tiết trời khô lạnh của <em>thời kỳ Cực đại Băng hà cuối cùng</em>, đến khi băng tan đẩy <em>nước biển dâng cao</em> biến các thung lũng thành vụng vịnh nước mặn ngập kín, rồi rút dần để hình thành đồng bằng châu thổ màu mỡ, các nhóm người cổ vẫn tìm ra lời giải sinh thái mới để tiếp tục cư trú và phát triển.</p><p>Chính chuỗi bằng chứng hiếm có ấy đã góp phần quyết định giúp UNESCO ghi danh Tràng An là <strong>Di sản Văn hóa và Thiên nhiên Thế giới đầu tiên của Việt Nam và Đông Nam Á</strong> vào năm 2014. Hàng loạt hang động như <em>Hang Trống, Hang Mòi, Hang Bói, Mái đá Vàng, Hang Thung Bình</em> hay <em>Động Người Xưa</em> trở thành những “cuốn biên niên sử bằng đá và vỏ nhuyễn thể” giúp các nhà khảo cổ quốc tế giải mã quá trình con người Đông Nam Á vượt qua ngưỡng cửa thời đại Đá cũ sang thời đại Đá mới và sơ kỳ Kim khí.</p>',
          ),
        ],
        42,
      ),

      galleryBlock('trangan-gallery', {
        title: 'Bộ sưu tập tư liệu: Cảnh quan karst và không gian cư trú tiền sử Tràng An',
        layout: MediaDisplayLayout.CAROUSEL,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Các hang động, thung lũng ngập nước và tháp núi đá vôi nơi lưu giữ địa tầng cư trú hàng chục nghìn năm.',
        items: toGalleryItems('trangan', imgs),
      }),

      headingBlock('trangan-h-phases', 2, '2. Ba nhịp điệu môi trường và chiến lược sinh kế tại Tràng An'),
      sectionRow3Col(
        'trangan-3col-phases',
        [
          calloutBlock(
            'trangan-phase-1',
            'Thời kỳ Băng hà khô lạnh',
            '<p>Mực nước biển thấp hơn hiện nay hàng trăm mét, Tràng An nằm sâu trong nội địa. Cư dân cư trú tại các hang cao như <strong>Hang Trống, Mái đá Vàng</strong>, săn thú rừng, hái lượm củ quả và bắt ốc núi trên sườn đá vôi.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'trangan-phase-2',
            'Đỉnh cao biển tiến Toàn tân',
            '<p>Khoảng 9.000 – 5.000 năm trước, nước biển tràn sâu vào các thung lũng karst, tạo cảnh quan giống vịnh Hạ Long trên cạn. Cư dân <strong>Hang Mòi, Hang Bói</strong> nhanh chóng chuyển sang khai thác hàu, sò, cá biển và ốc nước lợ.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'trangan-phase-3',
            'Biển thoái & bình minh nông nghiệp',
            '<p>Sau khoảng 4.000 – 3.000 năm trước, phù sa sông Hồng – sông Đáy bồi đắp dần đồng bằng xung quanh. Con người rời hang cao xuống các gò đất thấp, phát triển <strong>đồ gốm văn thừng, rìu mài nhẵn</strong> và đặt tiền đề cho nghề trồng lúa.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, showColumnDivider: false },
      ),

      timelineBlock(
        'trangan-timeline',
        'Hành trình 22.000 năm cư trú liên tục tại Quần thể danh thắng Tràng An',
        'Bố cục Bảo tàng (MUSEUM_SPLIT): mỗi chặng phản ánh bước tiến trong kỹ thuật, tang lễ và sự biến chuyển của cảnh quan tự nhiên.',
        [
          {
            id: 'trangan-n1',
            year: '23.000–12.000 TCN',
            dateLabel: 'Cuối thời Đá cũ (Pleistocene muộn)',
            title: 'Cư trú săn bắt tại Hang Trống và tầng sớm Hang Mòi',
            description:
              'Các nhóm người cổ sử dụng công cụ cuội ghè đẽo theo truyền thống Hòa Bình sớm, đốt bếp sưởi ấm trong hang cao và thu lượm lượng lớn ốc núi Cyclophorus.',
            locationName: 'Hang Trống (Ninh Bình)',
            role: 'Thích nghi nội địa',
            thumbnailUrl: safeImg(imgs, 0).url,
            mediaCaption: 'Địa hình núi đá vôi cao ráo tạo thành nơi trú ẩn tự nhiên an toàn suốt thời kỳ lạnh khô.',
            detailContent:
              '<p>Phân tích trầm tích bếp lửa và hạt phấn cổ tại Hang Trống cho thấy cư dân đã biết lựa chọn những loại gỗ cháy bền, bảo quản nguồn thức ăn giàu năng lượng từ hạt rừng và chế tác công cụ cuội mang cả yếu tố ghè rìa lẫn mảnh tước nhỏ sắc bén phục vụ sinh hoạt hàng ngày.</p>',
            confidence: 'APPROXIMATE',
          },
          {
            id: 'trangan-n2',
            year: '10.000–6.000 TCN',
            dateLabel: 'Sơ kỳ Toàn tân (Holocene sớm)',
            title: 'Chế tác rìu mài lưỡi và phát triển cộng đồng văn hóa Hòa Bình',
            description:
              'Khí hậu ấm ẩm trở lại kéo theo rừng nhiệt đới rậm rạp. Công cụ cuội được hoàn thiện thành rìu ngắn, hình hạnh nhân, xuất hiện những lưỡi mài sơ khai và vết thổ hoàng trong nghi thức mai táng.',
            locationName: 'Hang Mòi & Hang Bói',
            role: 'Bước chuyển Đá mới',
            thumbnailUrl: safeImg(imgs, 1).url,
            mediaCaption: 'Cảnh quan sông nước và thung lũng karst xanh mướt đặc trưng thời kỳ ấm ẩm.',
            detailContent:
              '<p>Một số ngôi mộ cổ được phát hiện cho thấy cư dân đã có ý thức tâm linh rõ rệt: rắc bột thổ hoàng đỏ quanh thi hài, đặt kèm công cụ lao động và vỏ ốc lớn như lễ vật tiễn đưa sang thế giới bên kia — dấu ấn văn hóa sớm của tư duy cộng đồng.</p>',
            confidence: 'APPROXIMATE',
          },
          {
            id: 'trangan-n3',
            year: '6.000–3.000 TCN',
            dateLabel: 'Trung kỳ Toàn tân — Biển tiến',
            title: 'Thích ứng linh hoạt với hệ sinh thái vụng vịnh nước mặn – lợ',
            description:
              'Khi mực nước biển dâng cao hơn hiện tại vài mét, các thung lũng Tràng An biến thành hệ thống đầm phá thông biển. Cư dân chuyển hẳn khẩu phần sang nhuyễn thể nước lợ, cá biển và xuất hiện sớm đồ gốm Đa Bút.',
            locationName: 'Mái đá Vàng & thung lũng ngập nước',
            role: 'Kinh tế ven biển – đầm phá',
            thumbnailUrl: safeImg(imgs, 2).url,
            mediaCaption: 'Nước biển cổ từng tràn sâu vào các thung lũng đá vôi tương tự bức tranh sông nước Tràng An ngày nay.',
            detailContent:
              '<p>Thay vì bỏ chạy hàng loạt khỏi vùng đất ngập lụt, cư dân Tràng An đã tái tổ chức mạng lưới di chuyển bằng mảng, thuyền độc mộc giữa các đảo đá vôi. Những lớp vỏ hàu, sò huyết và trai biển dày hàng chục centimét là minh chứng sống động cho sự nhạy bén sinh thái tuyệt vời này.</p>',
            confidence: 'APPROXIMATE',
          },
          {
            id: 'trangan-n4',
            year: '3.000–1.000 TCN',
            dateLabel: 'Hậu kỳ Đá mới – Sơ kỳ Kim khí',
            title: 'Đồ gốm tinh xảo, di cốt cổ và bước ra khỏi hang động',
            description:
              'Kỹ nghệ gốm bàn xoay văn thừng và khắc vạch phát triển mạnh. Các nhóm cư dân mở rộng địa bàn cư trú sang chân núi, thềm phù sa thấp, kết nối giao lưu với lưu vực sông Hồng và sông Mã.',
            locationName: 'Hang Thung Bình & vùng ngoại vi',
            role: 'Chuyển tiếp Kim khí',
            thumbnailUrl: safeImg(imgs, 3).url,
            mediaCaption: 'Tràng An ngày nay giao hòa giữa vùng núi đá vôi cổ và đồng bằng trù phú Nam sông Hồng.',
            detailContent:
              '<p>Những phát hiện khảo cổ – nhân chủng học tại Hang Thung Bình và các điểm ven rìa phía Đông cho thấy cư dân đã có bước tiến quan trọng về kỹ thuật chế tác đồ đá mài toàn thân, trang sức vỏ nhuyễn thể, đồng thời mở đầu cho đời sống nông nghiệp ổn định gần vùng châu thổ.</p>',
            confidence: 'APPROXIMATE',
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

      comparisonTableBlock(
        'trangan-compare',
        'So sánh thích nghi sinh thái tại Tràng An giữa hai thái cực khí hậu',
        'Thời kỳ Băng hà cuối (lạnh – khô)',
        'Thời kỳ Biển tiến Toàn tân (ấm – ngập)',
        [
          {
            criteria: 'Cảnh quan tự nhiên bao quanh',
            colA: 'Khối núi đá vôi nằm sâu trong lục địa, thung lũng rừng cây khô thưa',
            colB: 'Hệ thống đảo đá vôi giữa vụng vịnh nước mặn, đầm phá và rừng ngập mặn',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Nguồn thực phẩm chủ đạo',
            colA: 'Thú rừng có vú, ốc núi sống trên cạn, rễ củ và quả hạt rừng',
            colB: 'Hàu, sò huyết, ốc nước lợ, cua, cá cửa sông và chim nước',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Không gian cư trú & di chuyển',
            colA: 'Hang động cao ráo, đi bộ theo hành lang thung lũng nối liền',
            colB: 'Các mái đá sát mực nước mới, di chuyển liên kết qua mặt nước',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tổ hợp công cụ tiêu biểu',
            colA: 'Công cụ cuội ghè đẽo, mảnh tước nhỏ, hạch đá thô',
            colB: 'Rìu mài lưỡi, công cụ xương/vỏ sò, xuất hiện gốm nung thấp',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Đặc tính xuyên suốt',
            colA: 'Khai thác khéo léo vi khí hậu hang động karst và bảo tồn nguồn nước ngọt',
            colB: 'Khai thác khéo léo vi khí hậu hang động karst và linh hoạt đổi thực đơn theo môi trường',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      quoteBlock(
        'trangan-quote',
        'Tràng An là minh chứng nổi bật toàn cầu về cách thức mà các xã hội săn bắt – hái lượm truyền thống đã tương tác, phản ứng và thích nghi bền bỉ trước những biến đổi môi trường cực đoan suốt hơn 30.000 năm.',
        'Hồ sơ đánh giá của ICOMOS / UNESCO',
        'Quyết định ghi danh Di sản Thế giới hỗn hợp Tràng An (2014)',
      ),

      textBlock(
        'trangan-heritage-text',
        '<p>Dưới góc độ lịch sử văn hóa Việt Nam, chuỗi di chỉ tiền sử ở Tràng An còn đóng vai trò như một <strong>cầu nối địa lý và văn hóa</strong> hết sức quan trọng giữa lưu vực sông Hồng với vùng Bắc Trung Bộ (văn hóa Đa Bút ở Thanh Hóa). Những lớp vỏ nhuyễn thể dày hàng mét, các mảnh gốm văn nan dập hay những bộ hài cốt cổ được bảo quản trong môi trường đá vôi giàu canxi cho phép giới khoa học hiện đại giải mã ADN cổ, chế độ dinh dưỡng, tuổi thọ trung bình và cả mối giao lưu trao đổi giữa các cộng đồng tiền sử.</p><p>Khi đặt bên cạnh lịch sử cố đô Hoa Lư thế kỷ X sau này, người học sẽ nhận ra một mạch ngầm xuyên suốt kỳ diệu: chính địa thế sơn kỳ thủy tú, hiểm trở nhưng giàu sức sống của Tràng An từng che chở cho những bầy người nguyên thủy vượt qua kỷ Băng hà và biển tiến, để rồi hàng chục nghìn năm sau tiếp tục làm pháo đài tự nhiên bảo vệ kinh đô đầu tiên của quốc gia Đại Cồ Việt độc lập.</p>',
      ),

      calloutBlock(
        'trangan-expand-discoveries',
        'Tư liệu mở rộng: Khoa học hiện đại giải mã đời sống cổ từ vỏ ốc và hạt phấn',
        '<p>Trong khảo cổ học tiền sử Tràng An, các nhà nghiên cứu không chỉ thu lượm rìu đá hay mảnh gốm mà còn áp dụng <em>phương pháp rây ướt trầm tích</em> để giữ lại những di vật siêu nhỏ như xương cá, hạt quả cháy đen, mảnh vỏ sò và hạt phấn thực vật hóa thạch. Bằng việc phân tích đồng vị ổn định trong răng động vật và mẫu đất hang, các chuyên gia có thể dựng lại chính xác nhiệt độ mùa đông cổ đại, ranh giới thủy triều mặn – ngọt tràn vào từng thung lũng và thậm chí cả chu kỳ săn bắt theo mùa của từng nhóm cư dân hàng nghìn năm trước.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      quizBlock(
        'trangan-quiz',
        'Điểm nổi bật nhất khiến Quần thể danh thắng Tràng An có giá trị khảo cổ tiền sử đặc biệt ở quy mô toàn cầu là gì?',
        [
          {
            id: 'o1',
            text: 'Lưu giữ chuỗi bằng chứng liên tục hàng chục nghìn năm về sự thích nghi của con người qua cả thời kỳ Băng hà và biển tiến Toàn tân',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Là trung tâm đúc tiền đồng và đóng chiến thuyền sắt sớm nhất Đông Nam Á thời kỳ Đá cũ',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Chứa hệ thống kim tự tháp bằng đá bazan duy nhất tại vùng đồng bằng sông Hồng',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Hoàn toàn không chịu ảnh hưởng của bất kỳ biến động mực nước biển nào trong 20.000 năm qua',
            isCorrect: false,
          },
        ],
        'Tràng An chứa hơn 30 di chỉ hang động và mái đá bảo tồn nguyên vẹn dấu tích sinh tồn, biến đổi chế độ ăn và kỹ nghệ của con người xuyên suốt từ thời Cực đại Băng hà lạnh khô sang biển tiến Toàn tân và hậu kỳ Đá mới.',
      ),
    ],
  };
}

function buildCaiBeoArticle(imagesMap: Record<string, VerifiedImageEntry[]>): FlagshipArticleInput {
  const slug = 'van-hoa-cai-beo-bien-dao';
  const imgs = pickArticleImages(imagesMap, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Văn hóa Cái Bèo (7.000 – 5.000 TCN): Cái nôi cư dân biển đảo tiền sử vùng vịnh Bắc Bộ',
    summary:
      'Phát hiện lần đầu năm 1938 trên đảo Cát Bà (Hải Phòng), di chỉ Cái Bèo đại diện cho bước ngoặt lịch sử khi cư dân tiền sử Việt Nam bước ra chinh phục môi trường biển đảo. Với lớp vỏ nhuyễn thể biển khổng lồ, chì lưới đá và xương cá mập, cá vược nước sâu, văn hóa Cái Bèo đặt nền móng trực tiếp cho sự ra đời rực rỡ của văn hóa Hạ Long.',
    categorySlug: 'nen-van-hoa-khao-co',
    topicSlug: 'thoi-ky-nguyen-thuy',
    dateText: '7.000 – 5.000 TCN',
    startYear: -7000,
    endYear: -5000,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Di chỉ khảo cổ Cái Bèo',
        'Văn hóa biển đảo Cát Bà',
        'Tiền thân văn hóa Hạ Long',
        'Cư dân đánh cá tiền sử vịnh Bắc Bộ',
      ],
      sources: [
        'Hà Văn Tấn (Chủ biên), Khảo cổ học Việt Nam – Tập 1: Thời đại đồ đá Việt Nam, NXB Khoa học Xã hội.',
        'Nguyễn Khắc Sử & Nguyễn Việt, Văn hóa Cái Bèo và truyền thống biển đảo Đông Bắc Việt Nam, Viện Khảo cổ học.',
        'Madeleine Colani (1938), Découvertes préhistoriques dans les parages de la Baie d’Along (Tài liệu khai quật ban đầu).',
        'Hồ sơ đề cử Di sản Thiên nhiên Thế giới Vịnh Hạ Long – Quần đảo Cát Bà (UNESCO, 2023).',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'caibeo-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'caibeo-profile',
            'Hồ sơ di chỉ biển đảo',
            '<ul><li><strong>Địa điểm:</strong> Thung lũng ven biển Cái Bèo, đảo Cát Bà (Hải Phòng)</li><li><strong>Phát hiện đầu tiên:</strong> Nhà khảo cổ học Pháp Madeleine Colani (1938)</li><li><strong>Khai quật hệ thống:</strong> 1972 – 1986 và các đợt nghiên cứu mở rộng thế kỷ XXI</li><li><strong>Niên đại cốt lõi:</strong> Khoảng 7.000 – 5.000 TCN (tiếp nối muộn đến ~3.000 TCN)</li><li><strong>Kinh tế đặc trưng:</strong> Đánh bắt cá biển khơi, khai thác nhuyễn thể ven đảo</li><li><strong>Vai trò lịch sử:</strong> Khởi đầu truyền thống hàng hải sớm vùng Đông Bắc</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'caibeo-lead',
            '<p>Từ trước đến nay, nhắc tới thời kỳ Đá mới Việt Nam, nhiều người thường hình dung cuộc sống trong các hang động núi đá vôi nội địa hay bên bờ sông đồng bằng. Tuy nhiên, trên <strong>đảo Cát Bà</strong> giữa làn nước xanh thẳm của vịnh Lan Hạ – vịnh Hạ Long ngày nay, di chỉ khảo cổ <strong>Cái Bèo</strong> lại mở ra một chân trời hoàn toàn khác: những cộng đồng cư dân dũng cảm đã chọn biển cả làm quê hương từ rất sớm.</p><p>Là một trong những di chỉ cư trú ngoài trời ven biển cổ xưa và quy mô lớn nhất ở Đông Nam Á, Cái Bèo chứng kiến hành trình tiến hóa ngoạn mục từ các nhóm hái lượm ven bờ sơ khai trở thành những <strong>ngư dân và thợ đóng thuyền lành nghề</strong>, tạo cầu nối trực tiếp sang <em>văn hóa Hạ Long</em> rực rỡ thiên niên kỷ III – II TCN.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('caibeo-h-landscape', 2, '1. Từ phát hiện năm 1938 đến giải mã địa tầng ba lớp Cái Bèo'),
      sectionRowWrap(
        'caibeo-wrap-left-catba',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('caibeo-carousel-mini', {
            title: 'Quần đảo Cát Bà – Hạ Long',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.ARCHIVE,
            caption: 'Không gian đảo đá vôi, vụng biển kín gió và bãi triều giàu thủy sản nơi cư dân Cái Bèo định cư.',
            items: toGalleryItems('caibeo-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'caibeo-landscape-text',
            '<p>Vào năm <strong>1938</strong>, khi điền dã quanh khu vực vịnh Hạ Long và đảo Cát Bà, nhà tiền sử học người Pháp <strong>Madeleine Colani</strong> đã phát hiện tại thung lũng Cái Bèo (nay thuộc đặc khu hành chính/huyện đảo Cát Hải, Hải Phòng) những tầng vỏ ốc, vỏ sò xen lẫn rìu đá mài và mảnh gốm thô nằm sát mép nước. Tuy nhiên, phải đợi đến các cuộc khai quật quy mô lớn của <strong>Viện Khảo cổ học Việt Nam</strong> trong những năm 1972, 1973, 1981 và 1986, toàn bộ quy mô và tầm vóc của nền văn hóa biển đảo này mới thực sự lộ diện.</p><p>Di chỉ Cái Bèo nằm trong một thung lũng nhỏ hình lòng chảo, ba mặt là núi đá vôi cao chắn gió bão, một mặt mở ra vịnh biển lặng sóng với bãi cát bồi thoải và rạn san hô trù phú. Đó là kiểu địa hình “bến đỗ thiên tạo” hoàn hảo cho cư dân săn bắt ven biển. Trên tầng văn hóa dày trung bình từ 1,2 đến hơn 2 mét, các nhà khảo cổ ghi nhận rõ rệt <strong>ba giai đoạn phát triển liên tục</strong> (Cái Bèo sớm, giữa và muộn), tương ứng với nhịp điệu chuyển dịch của mực nước biển toàn cầu.</p><p>Ở lớp sớm nhất, di vật mang nhiều nét giao thoa với truyền thống đá cũ – sơ kỳ đá mới: công cụ cuội ghè đẽo, chày nghiền và rìu mài lưỡi còn sơ lược, đi kèm đồ gốm nặn tay dày pha nhiều cát thô. Càng lên lớp giữa và lớp muộn, trình độ kỹ thuật nhảy vọt đáng kể: xuất hiện rìu đá có vai và tứ giác mài nhẵn tinh tế, đồ gốm thành mỏng trang trí hoa văn khắc vạch – chấm dải hình sóng nước, cùng mật độ <strong>chì lưới đá, bàn mài rãnh và xương cá biển lớn</strong> tăng lên rõ rệt. Chuỗi biến chuyển ngay trong một di chỉ đã cung cấp bằng chứng thép về quá trình tiến hóa nội sinh của cư dân biển vùng Đông Bắc Việt Nam.</p>',
          ),
        ],
        40,
      ),

      headingBlock('caibeo-h-pillars', 2, '2. Ba dấu ấn sinh hoạt tạo nên bản sắc văn hóa Cái Bèo'),
      sectionRow3Col(
        'caibeo-3col-pillars',
        [
          calloutBlock(
            'caibeo-pillar-1',
            'Kinh tế biển khơi sớm',
            '<p>Hơn 13 loài cá biển được nhận diện qua di cốt tại Cái Bèo, gồm cả những loài kích thước lớn như <strong>cá vược, cá tráp, cá đuối và thậm chí cá mập biển khơi</strong>. Điều này chứng minh cư dân đã có lưới đánh cá, lao xương và phương tiện vượt sóng ra xa bờ.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'caibeo-pillar-2',
            'Bộ công cụ đặc thù',
            '<p>Ngoài rìu, bôn mài dùng đục khoét gỗ đóng thuyền độc mộc, người Cái Bèo còn sáng tạo <strong>chì lưới có rãnh buộc, bàn mài rãnh và đá đập</strong> chuyên dụng cho việc tách vỏ hàu, bào ngư và chế biến hải sản hàng ngày.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'caibeo-pillar-3',
            'Gốm thô & giao lưu đảo',
            '<p>Đồ gốm Cái Bèo được nung ở nhiệt độ trung bình, thành pha vụn vỏ nhuyễn thể hoặc cát biển để chịu nhiệt tốt khi đun nấu. Dáng nồi đáy tròn và hoa văn thừng cho thấy sự kết nối văn hóa với cư dân các đảo lân cận quanh vịnh Bắc Bộ.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      headingBlock('caibeo-h-gallery', 2, '3. Dải ảnh lưu trữ: Không gian sinh thái Cát Bà – Hạ Long'),
      galleryBlock('caibeo-gallery', {
        title: 'Dải ảnh lưu trữ: Quần đảo Cát Bà và vịnh đá vôi tiền sử',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bấm vào từng ảnh để xem chi tiết hệ thống đảo đá vôi, vụng biển kín gió và di sản thiên nhiên liên kết văn hóa Cái Bèo – Hạ Long.',
        items: toGalleryItems('caibeo', imgs),
      }),

      comparisonTableBlock(
        'caibeo-compare',
        'So sánh Văn hóa Cái Bèo và Văn hóa Hạ Long (kế thừa trực tiếp)',
        'Văn hóa Cái Bèo (tiền thân sớm)',
        'Văn hóa Hạ Long (đỉnh cao Đá mới muộn)',
        [
          {
            criteria: 'Khung niên đại chính',
            colA: 'Khoảng 7.000 – 5.000 TCN (kéo dài lớp muộn đến ~3.000 TCN)',
            colB: 'Khoảng 2.500 – 1.000 TCN (Hậu kỳ Đá mới – sơ kỳ Đồng)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Kỹ thuật chế tác đá',
            colA: 'Từ cuội ghè đẽo, rìu mài lưỡi tiến lên rìu tứ giác/có vai sơ khai',
            colB: 'Rìu bôn có vai có nấc mài nhẵn toàn thân, bàn mài “dấu Hạ Long” sắc nét',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Nghệ thuật đồ gốm',
            colA: 'Gốm thô dày pha cát, trang trí văn thừng đơn giản',
            colB: 'Gốm xốp nhẹ pha vỏ sò, hoa văn chữ S và đường cong khắc vạch tinh xảo',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Không gian phân bố',
            colA: 'Tập trung chủ yếu trên đảo Cát Bà và một số điểm ven đảo gần bờ',
            colB: 'Mở rộng khắp ven biển và hải đảo Quảng Ninh – Hải Phòng',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Định hướng kinh tế cốt lõi',
            colA: 'Gắn chặt với khai thác hải sản, nhuyễn thể biển và giao thông đường thủy',
            colB: 'Tiếp tục nghề biển phát triển cao kết hợp trao đổi đá quý và nông nghiệp ven bờ',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      headingBlock('caibeo-h-timeline', 2, '4. Chuỗi tiến hóa biển đảo vùng Đông Bắc'),
      timelineBlock(
        'caibeo-timeline',
        'Từ cư dân ven bờ Cái Bèo đến truyền thống văn hóa Hạ Long',
        'Thẻ điện ảnh cuộn ngang (CINEMATIC_BACKDROP): theo dõi các chặng thích nghi và tiến bộ kỹ thuật của cư dân biển.',
        [
          {
            id: 'caibeo-n1',
            year: '7.000 TCN',
            dateLabel: 'Khoảng 7.000 – 6.000 TCN',
            title: 'Định cư đợt đầu tại thung lũng Cái Bèo',
            description:
              'Các nhóm cư dân sơ kỳ Đá mới tiến ra khu vực đảo Cát Bà khi mực nước biển dâng, thiết lập bãi cư trú ngoài trời ven vụng biển kín gió.',
            locationName: 'Đảo Cát Bà',
            thumbnailUrl: safeImg(imgs, 0).url,
          },
          {
            id: 'caibeo-n2',
            year: '5.500 TCN',
            dateLabel: 'Khoảng 5.500 – 4.500 TCN',
            title: 'Hoàn thiện nghề cá biển và gốm chịu nhiệt',
            description:
              'Tầng văn hóa dày vỏ hàu, sò huyết và xương cá lớn xác nhận bước chuyển hẳn sang nền kinh tế khai thác đại dương chuyên nghiệp.',
            locationName: 'Vịnh Lan Hạ – Cát Bà',
            thumbnailUrl: safeImg(imgs, 1).url,
          },
          {
            id: 'caibeo-n3',
            year: '3.500 TCN',
            dateLabel: 'Khoảng 4.000 – 3.000 TCN',
            title: 'Lớp Cái Bèo muộn chuyển tiếp sang Hạ Long',
            description:
              'Sự xuất hiện rìu bôn vai nấc và gốm trang trí phong phú đặt trực tiếp nền móng kỹ nghệ cho giai đoạn văn hóa Hạ Long rực rỡ.',
            locationName: 'Vùng biển Quảng Ninh – Hải Phòng',
            thumbnailUrl: safeImg(imgs, 2).url,
          },
          {
            id: 'caibeo-n4',
            year: '1938',
            dateLabel: 'Năm 1938',
            title: 'Madeleine Colani phát hiện di chỉ Cái Bèo',
            description:
              'Phát hiện đầu tiên đặt Cát Bà lên bản đồ khảo cổ học tiền sử quốc tế, khởi nguồn chuỗi nghiên cứu kéo dài gần một thế kỷ.',
            locationName: 'Cái Bèo, Hải Phòng',
            thumbnailUrl: safeImg(imgs, 3).url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      calloutBlock(
        'caibeo-callout-maritime',
        'Ý nghĩa đối với nhận thức lịch sử biển đảo Việt Nam',
        '<p><strong>Văn hóa Cái Bèo</strong> khẳng định một chân lý lịch sử sâu sắc: người Việt cổ không phải chỉ gắn bó với nền văn minh lúa nước nội lục mà còn sở hữu <em>truyền thống hướng biển liên tục hàng nghìn năm</em>. Tư duy vượt sóng bằng thuyền độc mộc, kỹ thuật đan lưới, bảo quản hải sản và ý thức cư trú hài hòa với nhịp thủy triều chính là di sản văn hóa biển đầu tiên được khắc ghi vào ký ức dân tộc từ vùng Đông Bắc.</p>',
        CalloutVariant.INFO,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 2).url,
            caption: 'Vùng biển đảo đá vôi Đông Bắc — cái nôi sớm của truyền thống hàng hải Việt Nam.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      textBlock(
        'caibeo-society-text',
        '<p>Ở tầng sống sâu rộng của di chỉ Cái Bèo, các nhà khảo cổ còn ghi nhận dấu vết <strong>sinh hoạt cộng đồng bền chặt và tín ngưỡng tiền sử sơ khai</strong> thông qua một số mộ táng đặt ngay gần khu cư trú. Thi hài thường được an táng theo tư thế nằm co hoặc nằm ngửa, xung quanh có kè đá và đặt kèm rìu đá mài, đồ gốm vỡ hoặc vỏ nhuyễn thể biển chọn lọc — cho thấy sự gắn bó tinh thần sâu sắc giữa người sống và không gian biển đảo nơi họ mưu sinh.</p><p>Bên cạnh đó, nguồn nguyên liệu đá dùng để chế tác một số công cụ bén tại Cát Bà không hoàn toàn có sẵn trên đảo, chứng tỏ cộng đồng Cái Bèo đã duy trì những <strong>tuyến giao lưu trao đổi sớm</strong> với các nhóm cư dân ven bờ lục địa Quảng Ninh, vùng núi đá vôi nội địa và cả các hòn đảo khác trong vịnh Bắc Bộ. Sự trao đổi nguyên liệu đá, đồ gốm và thủy sản khô ấy đã tạo thành mạng lưới liên kết xã hội đầu tiên trên vùng biển Đông Bắc, mở đường trực tiếp cho hệ thống thương cảng cổ và không gian cư trú sầm uất thời văn hóa Hạ Long hàng nghìn năm sau.</p>',
      ),

      calloutBlock(
        'caibeo-expand-context',
        'Tư liệu mở rộng: Giá trị di sản kép của không gian Cát Bà – Hạ Long',
        '<p>Khi UNESCO chính thức mở rộng Di sản Thiên nhiên Thế giới sang <strong>Vịnh Hạ Long – Quần đảo Cát Bà</strong> vào năm 2023, các giá trị địa chất, sinh thái rừng ngập mặn và hệ thống tháp karst ngập nước đã được tôn vinh ngang hàng với chiều sâu nhân văn hiếm có của vùng biển này. Di chỉ <strong>Cái Bèo</strong> nằm ngay trong không gian ấy như một chứng nhân sống động cho biết con người đã chung sống, khai thác bền vững và sáng tạo văn hóa trên quần đảo Cát Bà từ hơn bảy thiên niên kỷ trước. Việc bảo vệ nghiêm ngặt địa tầng khảo cổ Cái Bèo bên cạnh phát triển du lịch sinh thái có trách nhiệm vì thế mang ý nghĩa kép: giữ gìn bằng chứng khoa học về tổ tiên người Việt hướng biển và lan tỏa nhận thức chủ quyền biển đảo bền vững cho thế hệ trẻ hôm nay.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('caibeo-faq', 'Câu hỏi thường gặp về Văn hóa Cái Bèo', [
        {
          id: 'caibeo-faq-1',
          question: 'Vì sao xương cá mập và cá lớn lại có mặt trong hố khai quật Cái Bèo?',
          answer:
            'Sự xuất hiện xương cá nước sâu và cá kích thước lớn chứng tỏ cư dân Cái Bèo không chỉ mò cua bắt ốc sát bãi triều. Họ đã biết chế tạo công cụ đánh bắt xa bờ như lưới có chì đá, lao móc và phương tiện đi lại trên biển tương đối vững chắc.',
        },
        {
          id: 'caibeo-faq-2',
          question: 'Sự khác nhau giữa niên đại Cái Bèo trong sách cũ và nghiên cứu C14 hiện đại là gì?',
          answer:
            'Một số tài liệu phổ thông khái quát giai đoạn Cái Bèo khoảng 7.000 – 5.000 TCN theo tiến trình rộng của đá mới ven biển; trong khi các mẫu C14 trực tiếp từ lớp giữa và lớp muộn tại di chỉ thường rơi vào khoảng 6.500 – 4.000 năm cách ngày nay (tức khoảng 4.500 – 2.000 TCN). Cả hai cách trình bày đều thống nhất rằng Cái Bèo là tầng sớm trực tiếp dẫn tới văn hóa Hạ Long.',
        },
        {
          id: 'caibeo-faq-3',
          question: 'Vì sao cư dân Cái Bèo trộn vụn vỏ nhuyễn thể vào đất làm gốm?',
          answer:
            'Đây là bí quyết kỹ thuật rất thông minh của cư dân ven biển: bột vỏ sò, vỏ hàu giúp giảm độ co ngót khi phơi sấy, ngăn nứt vỡ lúc nung lửa trần ngoài trời và giúp nồi gốm truyền nhiệt đều hơn khi nấu nướng trực tiếp.',
        },
      ]),

      quizBlock(
        'caibeo-quiz',
        'Văn hóa Cái Bèo trên đảo Cát Bà (Hải Phòng) được xem là tiền thân trực tiếp của nền văn hóa khảo cổ nổi tiếng nào sau đây?',
        [
          { id: 'o1', text: 'Văn hóa Hạ Long', isCorrect: true },
          { id: 'o2', text: 'Văn hóa Sơn Vi', isCorrect: false },
          { id: 'o3', text: 'Văn hóa Sa Huỳnh', isCorrect: false },
          { id: 'o4', text: 'Văn hóa Óc Eo', isCorrect: false },
        ],
        'Địa tầng phát triển liên tục từ lớp sớm lên lớp muộn tại di chỉ Cái Bèo cho thấy sự chuyển tiếp trực tiếp về rìu mài, gốm xốp pha vỏ sò và kinh tế biển đảo để hình thành nên văn hóa Hạ Long.',
      ),
    ],
  };
}

function buildTienSaHuynhArticle(imagesMap: Record<string, VerifiedImageEntry[]>): FlagshipArticleInput {
  const slug = 'van-hoa-tien-sa-huynh';
  const imgs = pickArticleImages(imagesMap, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Văn hóa Tiền Sa Huỳnh (2.000 – 1.000 TCN): Cội nguồn tiền sử của cư dân duyên hải miền Trung',
    summary:
      'Trước khi văn hóa Sa Huỳnh thời đại Đồ sắt đạt tới đỉnh cao rực rỡ với mộ chum gốm và mạng lưới hàng hải Biển Đông, dải đất duyên hải và đảo ven bờ miền Trung Việt Nam đã trải qua giai đoạn phát triển bản địa bền bỉ mang tên Tiền Sa Huỳnh. Từ những di chỉ tiêu biểu như Long Thạnh, Bình Châu, Xóm Ốc đến Gò Mã Vôi, cư dân cổ đã làm chủ kỹ thuật chế tác rìu đá mài, đồ gốm hoa văn tô màu đỏ – đen và sơ kỳ luyện kim đồng.',
    categorySlug: 'nen-van-hoa-khao-co',
    topicSlug: 'vuong-quoc-co-champa-phu-nam',
    dateText: '2.000 – 1.000 TCN',
    startYear: -2000,
    endYear: -1000,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Giai đoạn Long Thạnh – Bình Châu',
        'Văn hóa Tiền Sa Huỳnh ven biển Trung Bộ',
        'Tiền thân văn hóa Sa Huỳnh cổ điển',
        'Sơ kỳ Kim khí miền Trung Việt Nam',
      ],
      sources: [
        'Hà Văn Tấn (Chủ biên), Khảo cổ học Việt Nam – Tập 2: Thời đại kim khí Việt Nam, NXB Khoa học Xã hội.',
        'Lâm Thị Mỹ Dung, Văn hóa Sa Huỳnh – Những nghiên cứu mới, NXB Đại học Quốc gia Hà Nội.',
        'Viện Khảo cổ học & Bảo tàng Tổng hợp Quảng Ngãi, Di chỉ Long Thạnh và Bình Châu trong tiến trình tiền sử miền Trung.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      headingBlock('tiensh-h-intro', 2, '1. Giải mã mắt xích bị bỏ quên giữa Đá mới và Đồ sắt miền Trung'),
      sectionRowWrap(
        'tiensh-wrap-right-intro',
        RowLayoutMode.WRAP_RIGHT,
        [
          galleryBlock('tiensh-carousel-mini', {
            title: 'Di sản khảo cổ Sa Huỳnh',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Không gian đầm nước ven biển, gốm cổ và hiện vật tiêu biểu phản ánh mạch nối từ Tiền Sa Huỳnh lên Sa Huỳnh.',
            items: toGalleryItems('tiensh-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'tiensh-intro-text',
            '<p>Dải đất miền Trung Việt Nam có địa hình đặc biệt hẹp theo chiều Đông – Tây nhưng kéo dài hơn một nghìn kilômét dọc bờ Biển Đông, với các đồng bằng nhỏ xen lẫn đồi cát cổ, đầm phá kín gió và những dãy núi đâm sát ra biển. Trước những năm 1970, giới học giả quốc tế từng ngỡ rằng <strong>văn hóa Sa Huỳnh</strong> (phát hiện từ năm 1909 tại Quảng Ngãi) chỉ xuất hiện đột ngột vào khoảng giữa thiên niên kỷ I TCN nhờ các đợt di cư vượt biển từ bên ngoài.</p><p>Thế nhưng, hàng loạt cuộc khai quật quy mô lớn của khảo cổ học Việt Nam sau năm 1975 tại <strong>Long Thạnh</strong> (Phổ Thạnh, Đức Phổ, Quảng Ngãi), <strong>Bình Châu</strong> (Bình Sơn, Quảng Ngãi), <strong>Bàu Trám</strong> (Quảng Nam) và các di chỉ trên đảo <strong>Lý Sơn</strong> (Xóm Ốc, Suối Chình) đã vẽ lại hoàn toàn bản đồ lịch sử. Dưới các lớp mộ chum Đồ sắt Sa Huỳnh tồn tại một chuỗi văn hóa bản địa lâu đời, nối tiếp nhau từ hậu kỳ Đá mới qua sơ kỳ Đồng thau — được giới chuyên môn định danh thống nhất là giai đoạn <strong>Tiền Sa Huỳnh</strong>.</p><p>Trong khung niên đại khái quát từ khoảng <strong>2.000 đến 1.000 TCN</strong> (với các tầng C14 cốt lõi tập trung đậm đặc từ cuối thiên niên kỷ II TCN như Long Thạnh, Bình Châu), cư dân Tiền Sa Huỳnh đã hoàn thiện ba nền tảng sống còn để tiến lên văn minh Sa Huỳnh và sau này là vương quốc cổ Champa: <em>làm chủ kỹ thuật gốm nung tinh xảo mang thẩm mỹ biển</em>, <em>bước vào luyện kim đồng thau</em> và <em>hình thành ý thức kết nối giao thương dọc bờ biển cũng như ra các hải đảo tiền tiêu</em>.</p>',
          ),
        ],
        40,
      ),

      headingBlock('tiensh-h-sites', 2, '2. Hai nhóm di chỉ trụ cột: Long Thạnh và Bình Châu'),
      sectionRow2Col(
        'tiensh-2col-sites',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          calloutBlock(
            'tiensh-site-longthanh',
            'Nhóm di chỉ Long Thạnh (cồn cát ven biển)',
            '<p>Nằm trên gò cát cổ sát đầm An Khê (Sa Huỳnh, Quảng Ngãi), Long Thạnh phản ánh đỉnh cao hậu kỳ Đá mới – sơ kỳ Đồng. Hiện vật nổi bật gồm <strong>bình gốm hình lọ hoa loe miệng, tô chân đế cao, hoa văn khắc vạch đối xứng tô thổ hoàng đỏ và chì than đen</strong>, cùng rìu đá tứ giác mài nhẵn và vòng trang sức vỏ sò. Đặc biệt, tại đây đã xuất hiện những <strong>mộ chum sớm bằng gốm thô</strong> — tiền thân trực tiếp của tục táng chum Sa Huỳnh.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'tiensh-site-binhchau',
            'Nhóm di chỉ Bình Châu (đồng bằng – cửa biển)',
            '<p>Phân bố ở vùng bắc Quảng Ngãi sát vịnh nước sâu, Bình Châu đánh dấu bước đột phá rõ rệt sang <strong>thời đại Đồng thau</strong>. Các hố khai quật thu được <em>khuôn đúc bằng sa thạch, mũi tên đồng, lưỡi câu đồng, nồi nấu đồng và xỉ đồng</em> ngay trong tầng cư trú. Gốm Bình Châu mang dáng đáy nhọn, chân đế loe cao với đường nét sắc gọn, chứng tỏ chuyên môn hóa thủ công nghiệp đã tiến một bước dài.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'tiensh-island-text',
        '<p>Một điểm sáng đặc biệt của giai đoạn Tiền Sa Huỳnh là dấu ấn cư trú sớm trên <strong>quần đảo Lý Sơn</strong> (tiền đồn trên Biển Đông cách đất liền khoảng 15 hải lý) với hai di chỉ nổi tiếng <strong>Xóm Ốc</strong> và <strong>Suối Chình</strong>. Trong những hố đất đỏ bazan giàu dưỡng chất ven chân núi lửa cổ, các nhà khảo cổ tìm thấy rìu đá mài, đồ gốm văn khắc vạch mang rõ mối liên hệ huyết thống với Long Thạnh và Bình Châu, xen lẫn dày đặc xương rùa biển, cá rạn san hô, vỏ ốc nón và những đồ trang sức cắt gọt công phu từ vỏ trai tai tượng.</p><p>Phát hiện trên đảo núi lửa chứng minh cư dân Tiền Sa Huỳnh không hề e sợ đại dương. Họ đã đóng được những chiếc thuyền vượt sóng ổn định (có thể là thuyền ván ghép hoặc thuyền độc mộc lắp phao cân bằng — tiền thân truyền thống hàng hải Nam Đảo), biết canh hướng gió mùa Đông Bắc – Tây Nam để qua lại thường xuyên giữa đất liền Quảng Ngãi với đảo Lý Sơn. Chính mạng lưới <em>“cư dân bờ biển – trạm trung chuyển hải đảo”</em> này đã chuẩn bị tâm thế và kỹ thuật đi biển để vài thế kỷ sau, người Sa Huỳnh vươn rộng giao lưu với Philippines, Đài Loan, Thái Lan và bán đảo Mã Lai.</p>',
      ),

      headingBlock('tiensh-h-gallery', 2, '3. Bộ sưu tập tư liệu: Không gian di sản Tiền Sa Huỳnh – Sa Huỳnh'),
      galleryBlock('tiensh-gallery', {
        title: 'Lưới bảo tàng: Hiện vật và cảnh quan khảo cổ duyên hải miền Trung',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bấm vào từng ảnh để xem chi tiết cấu trúc đồ gốm, mộ chum và không gian cư trú ven đầm phá miền Trung.',
        items: toGalleryItems('tiensh', imgs),
      }),

      headingBlock('tiensh-h-timeline', 2, '4. Diễn trình chuyển hóa từ Tiền Sa Huỳnh lên Sa Huỳnh cổ điển'),
      timelineBlock(
        'tiensh-timeline',
        'Chuỗi phát triển văn hóa Tiền Sa Huỳnh – Sa Huỳnh (2.000 TCN – thế kỷ I SCN)',
        'Bố cục Bảo tàng (MUSEUM_SPLIT): mỗi chặng phản ánh bước tiến về luyện kim, kỹ nghệ gốm và nghi thức mai táng.',
        [
          {
            id: 'tiensh-n1',
            year: '2.000–1.500 TCN',
            dateLabel: 'Cuối Đá mới – sơ kỳ chuyển tiếp',
            title: 'Định hình các cộng đồng gò cát ven biển & cửa sông',
            description:
              'Các nhóm cư dân nông nghiệp – ngư nghiệp kết hợp cư trú dọc cồn cát và rìa đầm phá miền Trung, hoàn thiện rìu đá tứ giác, bôn có vai và gốm văn thừng sớm.',
            locationName: 'Quảng Nam – Quảng Ngãi – Bình Định',
            role: 'Nền tảng Đá mới muộn',
            thumbnailUrl: safeImg(imgs, 0).url,
            mediaCaption: 'Địa hình đầm nước ngọt – lợ ven biển là vùng sinh kế cốt lõi của cư dân Tiền Sa Huỳnh.',
            detailContent:
              '<p>Hệ thống đầm phá và cồn cát ven biển cung cấp nguồn thủy sản dồi dào quanh năm, đồng thời cho phép cư dân canh tác nhỏ các loại cây lương thực nhiệt đới trên đất phù sa pha cát sau lưng đồi chắn gió.</p>',
            confidence: 'APPROXIMATE',
          },
          {
            id: 'tiensh-n2',
            year: '1.300–1.000 TCN',
            dateLabel: 'Giai đoạn Long Thạnh',
            title: 'Rực rỡ gốm tô màu thổ hoàng – chì than & mộ chum sớm',
            description:
              'Tại Long Thạnh (Sa Huỳnh), nghệ thuật tạo dáng bình gốm đối xứng đạt chuẩn mực thẩm mỹ cao; xuất hiện sớm nghi thức chôn cất trong chum gốm úp nắp.',
            locationName: 'Long Thạnh, Quảng Ngãi',
            role: 'Tiền Sa Huỳnh sớm',
            thumbnailUrl: safeImg(imgs, 1).url,
            mediaCaption: 'Phong cách gốm trang trí hoa văn khắc vạch đối xứng trở thành dấu ấn bản sắc miền Trung.',
            detailContent:
              '<p>Tổ hợp mộ chum sớm ở Long Thạnh tuy kích thước nhỏ và cấu trúc đơn giản hơn giai đoạn Đồ sắt nhưng lại mang ý nghĩa then chốt: nó khẳng định phong tục mai táng trong chum nảy sinh ngay trên đất miền Trung trước khi lan rộng ra toàn vùng.</p>',
            confidence: 'APPROXIMATE',
          },
          {
            id: 'tiensh-n3',
            year: '1.000–700 TCN',
            dateLabel: 'Giai đoạn Bình Châu',
            title: 'Làm chủ luyện kim đồng thau và mở rộng giao lưu biển đảo',
            description:
              'Khuôn đúc sa thạch, xỉ đồng và vũ khí đồng nhỏ xuất hiện trong tầng văn hóa Bình Châu; mạng lưới di chuyển giữa đất liền và đảo Lý Sơn (Xóm Ốc, Suối Chình) phát triển mạnh.',
            locationName: 'Bình Châu & đảo Lý Sơn',
            role: 'Tiền Sa Huỳnh muộn (Đồng thau)',
            thumbnailUrl: safeImg(imgs, 2).url,
            mediaCaption: 'Bước tiến luyện kim đồng thau thúc đẩy phân công lao động và mở rộng trao đổi hàng hải.',
            detailContent:
              '<p>Ngoài đồng thau, cư dân giai đoạn này còn khai thác rộng rãi nguyên liệu vỏ trai biển, đá mã não và thủy tinh sơ khai để chế tác trang sức — tiền đề của ngành kim hoàn và chế tác đá quý nổi tiếng thời Sa Huỳnh.</p>',
            confidence: 'APPROXIMATE',
          },
          {
            id: 'tiensh-n4',
            year: '500 TCN–100 SCN',
            dateLabel: 'Văn hóa Sa Huỳnh cổ điển',
            title: 'Đỉnh cao Đồ sắt, khuyên tai hai đầu thú & mạng lưới Biển Đông',
            description:
              'Từ bệ phóng Tiền Sa Huỳnh, cư dân bước sang thời đại Đồ sắt với các khu mộ chum khổng lồ, khuyên tai lingling-o bằng ngọc bích và giao thương nối liền Ấn Độ Dương – Biển Đông.',
            locationName: 'Duyên hải Trung Bộ & Đông Nam Bộ',
            role: 'Giai đoạn kế tiếp',
            thumbnailUrl: safeImg(imgs, 3).url,
            mediaCaption: 'Văn hóa Sa Huỳnh cổ điển là một trong ba đỉnh cao văn minh Kim khí cổ đại Việt Nam.',
            detailContent:
              '<p>Cùng với Đông Sơn ở miền Bắc và Đồng Nai ở miền Nam, Sa Huỳnh tạo nên kiềng ba chân rực rỡ của thời đại Kim khí Việt Nam — trực tiếp chuẩn bị cơ sở dân cư và kinh tế cho sự hình thành nhà nước Lâm Ấp – Champa từ thế kỷ II SCN.</p>',
            confidence: 'APPROXIMATE',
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

      comparisonTableBlock(
        'tiensh-compare',
        'So sánh giai đoạn Tiền Sa Huỳnh và Văn hóa Sa Huỳnh cổ điển',
        'Tiền Sa Huỳnh (2.000 – 1.000 TCN)',
        'Sa Huỳnh cổ điển (~500 TCN – thế kỷ I SCN)',
        [
          {
            criteria: 'Kỹ thuật luyện kim',
            colA: 'Chủ yếu đá mài kết hợp sơ kỳ đồng thau (đặc biệt ở Bình Châu)',
            colB: 'Thời đại Đồ sắt phát triển cao: dao, rìu, cuốc, kiếm sắt phổ biến rộng',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quy mô & hình thức mộ chum',
            colA: 'Mộ chum còn ít, kích thước vừa và nhỏ, xen lẫn mộ huyệt đất',
            colB: 'Khu mộ chum tập trung dày đặc hàng trăm chum lớn (hình trụ, hình cầu)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Trang sức đặc trưng',
            colA: 'Vòng tay vỏ nhuyễn thể biển, hạt chuỗi đá đơn giản và đất nung',
            colB: 'Khuyên tai hai đầu thú, khuyên tai lingling-o bằng ngọc nephrite và thủy tinh',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mạng lưới trao đổi',
            colA: 'Liên kết ven bờ miền Trung và các đảo gần (như Lý Sơn)',
            colB: 'Thương mại hàng hải xuyên Biển Đông tới Đông Nam Á hải đảo, Ấn Độ và Trung Hoa',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Bản sắc thẩm mỹ gốm & ý thức biển',
            colA: 'Ưa chuộng hoa văn khắc vạch đối xứng tô đỏ/đen và gắn bó chặt chẽ với đầm phá biển',
            colB: 'Kế thừa nghệ thuật gốm khắc vạch tô màu và phát huy mạnh mẽ năng lực hàng hải bản địa',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      calloutBlock(
        'tiensh-callout-continuity',
        'Vị thế của Tiền Sa Huỳnh trong bộ ba văn minh cổ Việt Nam',
        '<p>Nếu ở lưu vực sông Hồng có chuỗi <em>Phùng Nguyên – Đồng Đậu – Gò Mun</em> dẫn lên <strong>Đông Sơn</strong>, ở Đông Nam Bộ có <em>Cầu Sắt – Bến Đò – Dốc Chùa</em> tiến tới <strong>Óc Eo</strong>, thì ở dải đất duyên hải miền Trung chính chuỗi <strong>Long Thạnh – Bình Châu (Tiền Sa Huỳnh)</strong> đã dẫn lối cho <strong>Sa Huỳnh</strong> và sau đó là vương quốc cổ <strong>Champa</strong>. Ba dòng chảy nội sinh song hành ấy tạo nên chiều sâu đa dạng nhưng thống nhất của lịch sử dân tộc Việt Nam ngay từ buổi bình minh Kim khí.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 3).url,
            caption: 'Di vật minh chứng sự phát triển liên tục từ sơ kỳ Đồng lên thời đại Sắt miền Trung.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'tiensh-expand-debate',
        'Tư liệu mở rộng: Thảo luận về mốc niên đại 2.000 TCN và 1.300 TCN',
        '<p>Trong giới khảo cổ học, thuật ngữ <strong>Tiền Sa Huỳnh</strong> đôi khi được hiểu theo hai nghĩa hẹp và rộng. Theo <em>nghĩa hẹp</em> dựa trên các mẫu định niên đại phóng xạ C14 trực tiếp tại lớp dưới Long Thạnh và Bình Châu, giai đoạn này đậm đặc nhất vào khoảng <strong>1.300 – 500 TCN</strong> (tức 3.300 – 2.500 năm cách ngày nay). Theo <em>nghĩa rộng</em> đặt trong tiến trình hậu kỳ Đá mới miền Trung bao gồm cả các di chỉ sớm như Bàu Dũ muộn, Bàu Trám hay lớp dưới ven biển, quá trình chuẩn bị cho Sa Huỳnh kéo dài từ khoảng <strong>2.000 – 1.000 TCN</strong>. Việc kết hợp cả hai góc nhìn giúp hiểu rõ nguồn gốc lâu dài và tính liên tục của cư dân bản địa nơi đây.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      quoteBlock(
        'tiensh-quote',
        'Không có sự xuất hiện ngẫu nhiên từ bên ngoài nào có thể giải thích trọn vẹn sức sống của Sa Huỳnh nếu thiếu đi tầng móng Tiền Sa Huỳnh sâu dày ngay trên các cồn cát Long Thạnh và Bình Châu.',
        'Tổng kết nghiên cứu khảo cổ học miền Trung',
        'Theo dòng tổng hợp từ Hà Văn Tấn và Lâm Thị Mỹ Dung về tiến trình Sa Huỳnh',
      ),

      quizBlock(
        'tiensh-quiz',
        'Bằng chứng khảo cổ nào tại nhóm di chỉ Long Thạnh và Bình Châu bác bỏ giả thuyết cũ cho rằng văn hóa Sa Huỳnh xuất hiện đột ngột từ bên ngoài?',
        [
          {
            id: 'o1',
            text: 'Sự phát triển liên tục tại chỗ từ gốm tô màu, rìu đá mài, mộ chum sớm đến luyện kim đồng thau sơ khai',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Sự xuất hiện đồng loạt tiền vàng La Mã ngay trong lớp đất cổ nhất 2.000 TCN',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Các bản khắc bia chữ Phạn hoàn chỉnh được tìm thấy ở độ sâu hơn 10 mét',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Dấu vết thành quách bằng gạch nung lớn xây dựng hoàn toàn giống kinh thành Lạc Dương',
            isCorrect: false,
          },
        ],
        'Các cuộc khai quật tại Long Thạnh, Bình Châu và đảo Lý Sơn xác nhận yếu tố cốt lõi của Sa Huỳnh như mộ chum, gốm hoa văn khắc vạch tô màu và kinh tế biển đảo đã hình thành nội sinh ngay trong giai đoạn Tiền Sa Huỳnh.',
      ),
    ],
  };
}

function buildLyTruongNhanArticle(imagesMap: Record<string, VerifiedImageEntry[]>): FlagshipArticleInput {
  const slug = 'khoi-nghia-ly-truong-nhan-468-485';
  const imgs = pickArticleImages(imagesMap, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Khởi nghĩa Lý Trường Nhân – Lý Thúc Hiến (468 – 485): Gần hai thập kỷ tự chủ giữa đêm trường Bắc thuộc',
    summary:
      'Năm 468, tận dụng lúc triều Lưu Tống (Nam Triều) rối ren, anh em hào trưởng Giao Châu là Lý Trường Nhân và Lý Thúc Hiến đã phất cờ nổi dậy, loại bỏ các quan lại đô hộ từ phương Bắc và tự lập chính quyền cai quản bản địa. Cuộc đấu tranh kiên cường kết hợp mềm dẻo ngoại giao này đã bảo vệ quyền tự chủ thực tế cho đất nước suốt gần 18 năm (468 – 485), nối tiếp hào khí Hai Bà Trưng, Bà Triệu và mở đường cho khởi nghĩa Lý Bí.',
    categorySlug: 'khoi-nghia-cach-mang',
    topicSlug: 'bac-thuoc',
    dateText: '468 – 485',
    startYear: 468,
    endYear: 485,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Khởi nghĩa anh em họ Lý (468)',
        'Chính quyền tự chủ Lý Trường Nhân – Lý Thúc Hiến',
        'Phong trào kháng Tống – kháng Tề thế kỷ V',
        'Lý Thúc Hiến giữ Giao Châu',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Ngoại kỷ, Quyển IV – Thuộc Ngô, Tấn, Tống, Tề, Lương).',
        'Thẩm Ước, Tống thư (Quyển 97 – Di Man truyện) và Tiêu Tử Hiển, Nam Tề thư (Quyển 58 – Man Di truyện).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 1: Từ khởi thủy đến thế kỷ X, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'lytn-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'lytn-profile',
            'Hồ sơ khởi nghĩa',
            '<ul><li><strong>Thời gian:</strong> 468 – 485 (17–18 năm tự chủ thực tế)</li><li><strong>Địa bàn:</strong> Toàn cõi Giao Châu (trung tâm Long Biên / Luy Lâu)</li><li><strong>Lãnh đạo:</strong> Lý Trường Nhân, sau đó là em trai Lý Thúc Hiến</li><li><strong>Đối tượng đấu tranh:</strong> Chính quyền đô hộ Lưu Tống và Nam Tề (Nam Triều)</li><li><strong>Sách lược:</strong> Vũ trang chiếm quyền kết hợp ngoại giao giữ thế tự chủ</li><li><strong>Ý nghĩa:</strong> Bước tập dượt lớn trước khởi nghĩa Lý Bí (542)</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'lytn-lead',
            '<p>Giữa hai cột mốc chói lọi là khởi nghĩa <strong>Bà Triệu (248)</strong> và cuộc nổi dậy lập nước Vạn Xuân của <strong>Lý Bí (542)</strong>, lịch sử Việt Nam thời Bắc thuộc thường ít nhắc đến một khoảng sáng tự chủ kéo dài gần trọn hai thập kỷ: <strong>khởi nghĩa Lý Trường Nhân và Lý Thúc Hiến (468 – 485)</strong>.</p><p>Không chỉ bùng lên như một phản ứng tự vệ trước chế độ tô thuế nặng nề và chính sách quan lại ngoại lai tham tàn của triều đại <em>Lưu Tống</em>, phong trào do hai anh em họ Lý lãnh đạo còn thể hiện trình độ tổ chức chính trị rất chín muồi của tầng lớp <strong>hào trưởng bản địa Giao Châu thế kỷ V</strong>: vừa kiên quyết giữ quyền tự quản trong nước, vừa khôn khéo ứng đối trước sức ép quân sự liên tiếp từ cả hai triều đại phương Bắc là Lưu Tống và Nam Tề.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('lytn-h-context', 2, '1. Khủng hoảng Nam Triều và sự trỗi dậy của hào trưởng Giao Châu'),
      sectionRowWrap(
        'lytn-wrap-left-map',
        RowLayoutMode.WRAP_LEFT,
        [
          singleImageBlock('lytn-single-map', {
            url: safeImg(imgs, 0).url,
            title: safeImg(imgs, 0).title,
            caption: safeImg(imgs, 0).caption,
            credit: safeImg(imgs, 0).credit,
            yearLabel: 'Thế kỷ V',
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'lytn-context-text',
            '<p>Bước sang thế kỷ V, trung nguyên và phương Nam Trung Hoa rơi vào cục diện chia cắt kéo dài giữa Bắc Triều và Nam Triều. Giao Châu lúc bấy giờ nằm dưới sự thống trị trực tiếp của nhà <strong>Lưu Tống (420 – 479)</strong>. Trong khi triều đình Kiến Khang (Nam Kinh) liên tục chìm trong tranh đoạt cung đình, giết chóc nội tộc và chiến tranh tốn kém với Bắc Ngụy, gánh nặng cống nạp sản vật quý hiếm như sừng tê, ngà voi, đồi mồi, châu báu và lao dịch lại đổ dồn lên vai cư dân Giao Châu.</p><p>Nghiêm trọng hơn, chế độ bổ nhiệm quan lại thời Nam Triều mang nặng tính mua bán chức tước và vơ vét ngắn hạn. Các thứ sử từ phương Bắc xuống nhậm chức thường coi Giao Châu là vùng đất biên viễn xa xôi để nhanh chóng làm giàu rồi tìm đường quay về triều. Nhiều chính lệnh thuế khóa hà khắc đẩy nông dân vào cảnh phá sản, đồng thời gây mâu thuẫn gay gắt với tầng lớp <strong>thổ hào bản địa</strong> — những người thực sự nắm giữ uy tín dòng tộc, ruộng đất và dân binh tại các hương, huyện.</p><p>Chính vào tháng 3 năm <strong>468</strong>, một khoảng trống quyền lực xuất hiện khi Thứ sử Giao Châu là <strong>Lưu Mục</strong> qua đời. Nắm bắt thời cơ hiếm có ấy, <strong>Lý Trường Nhân</strong> — một thủ lĩnh bản địa có uy tín lớn và thế lực quân sự hùng hậu ở Giao Châu — đã lập tức phát động cuộc khởi nghĩa, tập hợp lực lượng thanh trừng toàn bộ bộ máy quan lại ngoại lai thân tín của Lưu Mục, tự xưng làm <em>Thứ sử</em> và nắm trọn quyền kiểm soát châu thành cùng các quận huyện chủ chốt. Sự kiện xảy ra chớp nhoáng và nhận được sự ủng hộ rộng rãi từ nhân dân địa phương đến mức tàn dư chính quyền Lưu Tống không kịp tổ chức bất kỳ cuộc phản kháng nào đáng kể.</p>',
          ),
        ],
        40,
      ),

      headingBlock('lytn-h-leaders', 2, '2. Bản lĩnh lãnh đạo của anh em họ Lý và thế trận ngoại giao khôn khéo'),
      sectionRow2Col(
        'lytn-row-lead',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          characterBlock('lytn-char-main', {
            name: 'Lý Trường Nhân & Lý Thúc Hiến',
            years: 'Hoạt động 468 – 485',
            role: 'Thủ lĩnh khởi nghĩa, người đứng đầu chính quyền tự chủ Giao Châu',
            summary:
              'Hai anh em hào trưởng Giao Châu tiêu biểu cho xu thế vươn lên làm chủ vận mệnh đất nước của tầng lớp tinh hoa bản địa thời Bắc thuộc. Lý Trường Nhân phát động khởi nghĩa năm 468, đánh bại các đợt can thiệp của nhà Lưu Tống; sau khi ông mất, Lý Thúc Hiến tiếp nối sự nghiệp và kiên trì giữ vững nền tự chủ trước cả nhà Nam Tề tới năm 485.',
            avatarUrl: safeImg(imgs, 1).url,
            detailContent:
              '<p>Điểm đáng khâm phục ở anh em họ Lý là sự tỉnh táo chính trị: họ hiểu rõ tương quan lực lượng chênh lệch nên không kích động một cuộc chiến tranh tổng lực bất lợi khi chưa đủ tiềm lực, đồng thời kiên quyết cự tuyệt mọi nỗ lực đưa quan cai trị ngoại lai trở lại áp bức nhân dân. Trong suốt gần hai thập kỷ, Giao Châu tự thu thuế, tự bổ nhiệm quan lại địa phương và tự bảo vệ an ninh trật tự.</p>',
          }),
        ],
        [
          textBlock(
            'lytn-diplomacy-box',
            '<p>Ngay sau khi giành quyền làm chủ Giao Châu năm 468, Lý Trường Nhân khéo léo dâng biểu lên Tống Minh Đế với nội dung xin <em>“hành Giao Châu sự”</em> (tạm trông coi việc châu) — vừa giữ danh nghĩa thần phục bề ngoài để kìm chân đại quân triều đình, vừa giữ thực quyền tuyệt đối bên trong.</p><p>Khi Tống Minh Đế cố tình phái <strong>Lưu Bột</strong> sang làm Thứ sử mới nhằm lật lại thế cờ, lực lượng của Lý Trường Nhân kiên quyết chống cự, khiến Lưu Bột nhanh chóng thất bại và bỏ mạng. Bất lực trước thực tế, nhà Lưu Tống đành chấp nhận phong Lý Trường Nhân giữ chức <em>Giao Châu Thứ sử</em> hợp pháp.</p><p>Đến khi Lý Trường Nhân qua đời, em trai ông là <strong>Lý Thúc Hiến</strong> tiếp quản toàn bộ quyền hành. Dù triều Lưu Tống từng phái <strong>Thẩm Hoán</strong> sang định thay thế, Lý Thúc Hiến lập tức điều quân chặn giữ các cửa ải hiểm yếu, không cho quan quân phương Bắc đặt chân sâu vào nội địa Giao Châu. Cục diện tự chủ cứ thế đứng vững bất chấp mọi biến động ở Nam Triều.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      headingBlock('lytn-h-timeline', 2, '3. Gần 18 năm đấu tranh bền bỉ trước hai triều đại Lưu Tống – Nam Tề'),
      timelineBlock(
        'lytn-timeline',
        'Diễn trình phong trào tự chủ Lý Trường Nhân – Lý Thúc Hiến (468 – 485)',
        'Phong cách thẻ điện ảnh ngang (CINEMATIC_BACKDROP): cuộn ngang theo dõi cuộc đấu trí kéo dài suốt hai triều đại Nam Triều.',
        [
          {
            id: 'lytn-n1',
            year: '468',
            dateLabel: 'Tháng 3/468',
            title: 'Khởi nghĩa bùng nổ tại Giao Châu',
            description:
              'Nhân khi Thứ sử Lưu Mục qua đời, Lý Trường Nhân khởi nghĩa, giết quan lại tùy tùng ngoại lai và nắm toàn bộ chính quyền địa phương.',
            locationName: 'Giao Châu (Long Biên)',
            thumbnailUrl: safeImg(imgs, 0).url,
          },
          {
            id: 'lytn-n2',
            year: '468–470',
            dateLabel: 'Cuối 468 – 470',
            title: 'Đập tan âm mưu tái chiếm của Lưu Bột',
            description:
              'Nhà Lưu Tống cử Lưu Bột đem quân sang tiếp quản nhưng bị đánh chặn thất bại; triều đình Kiến Khang buộc phải công nhận Lý Trường Nhân làm Thứ sử.',
            locationName: 'Biên giới phía Bắc Giao Châu',
            thumbnailUrl: safeImg(imgs, 1).url,
          },
          {
            id: 'lytn-n3',
            year: '479',
            dateLabel: 'Năm 479',
            title: 'Lưu Tống diệt vong, Lý Thúc Hiến chặn Nam Tề',
            description:
              'Nhà Nam Tề thay thế Lưu Tống ở phương Bắc. Sau khi Lý Trường Nhân mất, Lý Thúc Hiến nắm quyền, giữ chặt các cửa ải, khiến Thứ sử Thẩm Hoán không thể vào trị sở.',
            locationName: 'Hợp Phố – Giao Châu',
            thumbnailUrl: safeImg(imgs, 2).url,
          },
          {
            id: 'lytn-n4',
            year: '485',
            dateLabel: 'Năm 485',
            title: 'Lưu Khải đem đại quân uy hiếp, khép lại thời kỳ tự chủ',
            description:
              'Tề Vũ Đế sai Lưu Khải làm Thứ sử Giao Châu, huy động lực lượng lớn từ nhiều châu tiến đánh. Trước chênh lệch binh lực quá lớn, Lý Thúc Hiến chủ động quy phục vào triều để tránh đổ máu cho dân chúng.',
            locationName: 'Giao Châu & Kiến Khang',
            thumbnailUrl: safeImg(imgs, 3).url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      headingBlock('lytn-h-gallery', 2, '4. Dải ảnh tư liệu: Giao Châu và bối cảnh Nam Triều thế kỷ V'),
      galleryBlock('lytn-gallery', {
        title: 'Dải ảnh lưu trữ: Bản đồ và bối cảnh lịch sử Giao Châu thời Bắc thuộc',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bấm vào từng ảnh để quan sát vị trí địa chiến lược của Giao Châu trong cục diện Nam Triều thế kỷ V.',
        items: toGalleryItems('lytn', imgs),
      }),

      comparisonTableBlock(
        'lytn-compare',
        'So sánh cơ chế cai trị của Chính quyền tự chủ họ Lý với Chính quyền đô hộ Nam Triều',
        'Chính quyền tự chủ (468 – 485)',
        'Chính quyền đô hộ Lưu Tống – Nam Tề',
        [
          {
            criteria: 'Nguồn gốc người đứng đầu',
            colA: 'Hào trưởng người Việt bản địa (Lý Trường Nhân, Lý Thúc Hiến)',
            colB: 'Quan lại ngoại lai do triều đình phương Bắc luân chuyển từ Kiến Khang',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quyền kiểm soát tài chính & cống nạp',
            colA: 'Giữ lại phần lớn nguồn lực địa phương, hạn chế và chủ động ngắt cống nạp quá mức',
            colB: 'Tăng cường thu thuế nặng, vơ vét sản vật quý hiếm phục vụ chiến tranh Bắc – Nam',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Bổ nhiệm bộ máy cơ sở',
            colA: 'Dựa vào mạng lưới hào tộc, nhân sĩ địa phương am hiểu phong tục dân chúng',
            colB: 'Ưu tiên thân tín ngoại lai, tách biệt sâu sắc với xã hội người Việt',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Thái độ chính trị',
            colA: 'Giữ danh nghĩa mềm dẻo bên ngoài nhưng bảo vệ thực quyền tự trị bên trong',
            colB: 'Liên tục tìm cách xóa bỏ quyền lực bản địa để tái lập kiểm soát trực tiếp',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Di sản đối với tiến trình độc lập',
            colA: 'Củng cố niềm tin tự quản của người Việt, trực tiếp chuẩn bị thế lực cho Lý Bí',
            colB: 'Ngày càng bộc lộ sự suy yếu và bất lực trước ý thức tự chủ ngày một lớn mạnh',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      quoteBlock(
        'lytn-quote',
        'Thúc Hiến giữ Giao Châu, đóng chặt đường biển và biên ải, khiến triều đình nhiều năm không thể thông sứ; tuy mang danh thần phục nhưng thực chất tự trị một phương.',
        'Khái quát từ chính sử Nam Triều',
        'Tổng hợp theo Tống thư, Nam Tề thư và Đại Việt sử ký toàn thư (Ngoại kỷ, Quyển IV)',
      ),

      calloutBlock(
        'lytn-expand-hist',
        'Tư liệu mở rộng: Vì sao các triều đại phong kiến sau này đánh giá cao cách ứng xử năm 485?',
        '<p>Dưới góc nhìn sử học hiện đại, việc Lý Thúc Hiến chấp nhận rút lui và đi vào triều đình Nam Tề năm <strong>485</strong> khi Đại tướng <strong>Lưu Khải</strong> điều động lực lượng phối hợp từ nhiều châu phía Bắc không phải là sự khuất phục hèn nhát. Trong suốt hơn sáu năm dưới triều Nam Tề, ông đã trì hoãn thành công sự tái lập nền đô hộ trực tiếp, đồng thời nhận ra rằng cuộc xung đột quy mô lớn ngay lúc triều Nam Tề vừa ổn định ngai vàng sẽ khiến Giao Châu rơi vào biển lửa tàn phá. Quyết định ấy giúp bảo toàn lực lượng hào trưởng bản địa và dân khí — góp phần hun đúc nên làn sóng quật khởi mạnh mẽ hơn chỉ hơn nửa thế kỷ sau với <strong>khởi nghĩa Lý Bí và sự ra đời của nước Vạn Xuân (544)</strong>.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('lytn-faq', 'Câu hỏi thường gặp về Khởi nghĩa Lý Trường Nhân – Lý Thúc Hiến', [
        {
          id: 'lytn-faq-1',
          question: 'Khởi nghĩa Lý Trường Nhân khác gì so với khởi nghĩa Hai Bà Trưng hay Bà Triệu?',
          answer:
            'Nếu Hai Bà Trưng và Bà Triệu là những cuộc bạo động vũ trang quy mô lớn nhắm tới lật đổ nhanh chính quyền đô hộ Đông Hán – Đông Ngô, thì cuộc đấu tranh của anh em họ Lý (468 – 485) kết hợp chặt chẽ giữa hành động quân sự quyết đoán với sách lược ngoại giao mềm dẻo để duy trì thực quyền tự chủ lâu dài gần 18 năm.',
        },
        {
          id: 'lytn-faq-2',
          question: 'Hai triều đại nào của phương Bắc lần lượt đối đầu với anh em họ Lý?',
          answer:
            'Đầu tiên là nhà Lưu Tống (từ năm 468 đến 479), sau đó khi nhà Lưu Tống sụp đổ là nhà Nam Tề (từ năm 479 đến 485). Cả hai đều thuộc nhóm Nam Triều đóng đô tại Kiến Khang (Nam Kinh ngày nay).',
        },
        {
          id: 'lytn-faq-3',
          question: 'Tại sao phong trào này lại có ý nghĩa tiền đề cho thế kỷ VI?',
          answer:
            'Gần hai thập kỷ tự quản do người Việt nắm giữ đã chứng minh tầng lớp hào trưởng bản địa hoàn toàn đủ năng lực hành chính, quân sự và ngoại giao để điều hành đất nước độc lập — tạo cơ sở xã hội trực tiếp cho Lý Bí, Triệu Quang Phục và họ Khúc sau này.',
        },
      ]),

      quizBlock(
        'lytn-quiz',
        'Sách lược nổi bật nào giúp anh em Lý Trường Nhân và Lý Thúc Hiến duy trì quyền tự chủ ở Giao Châu suốt gần 18 năm (468 – 485)?',
        [
          {
            id: 'o1',
            text: 'Kiên quyết gạt bỏ quan lại ngoại lai bằng thực lực quân sự kết hợp ngoại giao mềm dẻo để giữ thực quyền tự trị',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Liên minh chặt chẽ với thủy quân Champa đánh chiếm kinh đô Kiến Khang',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Chuyển toàn bộ thủ phủ Giao Châu lên vùng núi cao phía Tây Bắc và cắt đứt hoàn toàn nông nghiệp',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Nhờ triều đình Bắc Ngụy cử hoàng tử sang làm vua tại Long Biên',
            isCorrect: false,
          },
        ],
        'Sau khi loại bỏ bộ máy của Thứ sử Lưu Mục và đánh bại các sứ quân do Lưu Tống – Nam Tề cử sang, anh em họ Lý khéo léo xin nhận danh vị tạm giữ châu để kìm chân chiến tranh lớn nhưng giữ trọn quyền tự quản thực tế suốt giai đoạn 468 – 485.',
      ),
    ],
  };
}

function buildLoan12SuQuanArticle(imagesMap: Record<string, VerifiedImageEntry[]>): FlagshipArticleInput {
  const slug = 'loan-12-su-quan-944-968';
  const imgs = pickArticleImages(imagesMap, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Loạn 12 sứ quân (944 – 968): Cuộc khủng hoảng cát cứ và bước ngoặt thống nhất Đại Cồ Việt',
    summary:
      'Sau khi Ngô Quyền qua đời năm 944, chính quyền trung ương tại Cổ Loa nhanh chóng suy yếu bởi nạn ngoại thích tiếm ngôi và sự phân hóa nội bộ. Suốt hơn hai thập kỷ, mười hai thế lực quân sự địa phương nổi lên cát cứ khắp Bắc Bộ và Bắc Trung Bộ, đẩy đất nước vào nguy cơ chia cắt trước áp lực nhà Tống. Công cuộc thu phục và dẹp loạn xuất sắc của Đinh Bộ Lĩnh đã kết thúc cuộc khủng hoảng ấy vào đầu năm 968.',
    categorySlug: 'su-kien',
    topicSlug: 'thoi-ky-tu-chu',
    dateText: '944 – 968',
    startYear: 944,
    endYear: 968,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Thập nhị sứ quân',
        'Thời kỳ cát cứ sau nhà Ngô',
        'Đinh Bộ Lĩnh dẹp loạn 12 sứ quân',
        'Khủng hoảng Cổ Loa 944 – 968',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Ngoại kỷ, Quyển V – Kỷ nhà Ngô; Bản kỷ, Quyển I – Kỷ nhà Đinh).',
        'Quốc sử quán triều Nguyễn, Khâm định Việt sử thông giám cương mục (Tiền biên, Quyển V).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 1: Từ khởi thủy đến thế kỷ X, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      headingBlock('suquan12-h-intro', 2, '1. Vì sao nền độc lập non trẻ nhanh chóng rơi vào cát cứ sau năm 944?'),
      sectionRowWrap(
        'suquan12-wrap-right-intro',
        RowLayoutMode.WRAP_RIGHT,
        [
          galleryBlock('suquan12-carousel-mini', {
            title: 'Thành Cổ Loa – trung tâm triều Ngô',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Di tích Cổ Loa và tư liệu gợi nhớ giai đoạn chuyển giao đầy biến động từ nhà Ngô sang nhà Đinh.',
            items: toGalleryItems('suquan12-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'suquan12-intro-text',
            '<p>Chiến thắng Bạch Đằng năm <strong>938</strong> và việc <strong>Ngô Quyền</strong> xưng vương tại Cổ Loa năm <strong>939</strong> là một mốc son vĩ đại, chấm dứt hơn một nghìn năm Bắc thuộc. Thế nhưng, sau sáu năm trị vì ngắn ngủi, Ngô Quyền qua đời vào năm <strong>944</strong> khi triều đình mới chỉ kịp dựng lên bộ khung sơ khai — chưa có luật pháp thống nhất, chưa hoàn chỉnh hệ thống hành chính địa phương và cũng chưa triệt tiêu được ảnh hưởng mạnh mẽ của các dòng tộc hào trưởng vốn nắm giữ ruộng đất và dân binh riêng từ thời cuối Đường – Ngũ Đại.</p><p>Di nguyện của Ngô Quyền gửi gắm con trưởng là <strong>Ngô Xương Ngập</strong> cho em vợ là <strong>Dương Tam Kha</strong> giúp đỡ đã sớm dẫn tới bi kịch cung đình. Nhân cơ hội triều chính chưa vững, Dương Tam Kha cướp ngôi tự xưng <em>Bình Vương</em>. Ngô Xương Ngập phải chạy trốn về Nam Sách nương nhờ Phạm Lệnh Công; còn con thứ là <strong>Ngô Xương Văn</strong> được Tam Kha nhận làm con nuôi. Năm <strong>950</strong>, Ngô Xương Văn giành lại được chính quyền và đón anh về đồng trị vì (<em>Thiên Sách Vương</em> và <em>Nam Tấn Vương</em>), nhưng uy tín của hoàng tộc Cổ Loa đã sụp đổ nghiêm trọng.</p><p>Từ sau khi Ngô Xương Ngập mất năm <strong>954</strong> và đặc biệt sau cái chết của Ngô Xương Văn trong trận đánh dẹp hai thôn Đường – Nguyễn năm <strong>965</strong>, quyền lực trung ương tan rã hoàn toàn. Các tướng lĩnh cũ, con cháu hoàng tộc họ Ngô và những hào trưởng hùng mạnh khắp vùng đồng bằng sông Hồng, trung du phía Bắc và châu Ái đồng loạt cát cứ, tự đắp lũy xây thành, tuyển mộ binh lính và thu thuế riêng. Sử sách Việt Nam gọi giai đoạn phân liệt đầy biến động này là <strong>Loạn 12 sứ quân</strong>.</p>',
          ),
        ],
        40,
      ),

      headingBlock('suquan12-h-groups', 2, '2. Phân bố và bản chất của ba nhóm thế lực cát cứ'),
      sectionRow3Col(
        'suquan12-3col-groups',
        [
          calloutBlock(
            'suquan12-grp-1',
            'Nhóm trung du & miền núi Bắc',
            '<p>Gồm những thế lực dựa vào địa thế đồi núi hiểm trở và kiểm soát cửa ngõ thượng nguồn sông Hồng – sông Lô: <strong>Kiều Công Hãn</strong> (Phong Châu – Phú Thọ), <strong>Kiều Thuận</strong> (Hồi Hồ – Phú Thọ) và <strong>Nguyễn Khoan</strong> (Tam Đái – Vĩnh Phúc). Họ nắm giữ huyết mạch giao thương với phương Bắc.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'suquan12-grp-2',
            'Nhóm trung tâm đồng bằng sông Hồng',
            '<p>Là khu vực cạnh tranh khốc liệt nhất quanh Cổ Loa: <strong>Đỗ Cảnh Thạc</strong> (Đỗ Động Giang – Hà Nội), <strong>Nguyễn Siêu</strong> (Tây Phù Liệt – Hà Nội), <strong>Lý Khuê</strong> (Siêu Loại – Bắc Ninh), <strong>Nguyễn Thủ Tiệp</strong> (Tiên Du – Bắc Ninh) và <strong>Lã Đường</strong> (Tế Giang – Hưng Yên).</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'suquan12-grp-3',
            'Nhóm hoàng tộc & cửa biển phía Nam',
            '<p>Gồm <strong>Ngô Xương Xí</strong> (Bình Kiều – Thanh Hóa), <strong>Ngô Nhật Khánh</strong> (Đường Lâm – Hà Nội), <strong>Phạm Bạch Hổ</strong> (Đằng Châu – Hưng Yên) và thế lực giàu mạnh bậc nhất vùng ven biển là <strong>Trần Lãm</strong> (Bố Hải Khẩu – Thái Bình), người có thủy binh và lương thảo dồi dào.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'suquan12-impact-text',
        '<p>Dưới lăng kính lịch sử xã hội, <strong>Loạn 12 sứ quân</strong> không chỉ là sự tranh giành quyền lực cá nhân mà phản ánh mâu thuẫn sâu sắc giữa mô hình <em>phân quyền cát cứ của giới hào trưởng địa phương</em> với nhu cầu cấp thiết phải hình thành một <em>nhà nước phong kiến tập quyền thống nhất</em>. Hơn hai mươi năm nội chiến âm ỉ đã tàn phá nặng nề sản xuất nông nghiệp: đê điều thiếu người tu sửa, ruộng đồng bỏ hoang, thương lái sợ cướp bóc không dám đi lại giữa các châu quận, còn dân chúng rơi vào cảnh đói khổ và bất an triền miên.</p><p>Nguy cơ lớn nhất lại đến từ bên ngoài: đúng vào năm <strong>960</strong>, ở phương Bắc Triệu Khuông Dẫn lập ra <strong>nhà Tống</strong> và ráo riết thu phục các nước nhỏ thời Ngũ Đại Thập Quốc. Nếu vùng đất Giao Chỉ phía Nam cứ tiếp tục chia năm xẻ bảy thành mười hai mảnh, thảm họa mất nước và rơi trở lại vòng Bắc thuộc gần như chắc chắn sẽ lặp lại.</p>',
      ),

      headingBlock('suquan12-h-timeline', 2, '3. Dòng chảy lịch sử từ năm 944 đến ngày thống nhất (968)'),
      timelineBlock(
        'suquan12-timeline',
        'Diễn biến Loạn 12 sứ quân và chiến dịch thu phục của Đinh Bộ Lĩnh',
        'Bố cục Bảo tàng (MUSEUM_SPLIT): từng chặng từ rạn nứt triều Ngô đến sự xác lập trật tự thống nhất tại Hoa Lư.',
        [
          {
            id: 'suquan12-n1',
            year: '944–950',
            dateLabel: '944 – 950',
            title: 'Dương Tam Kha tiếm ngôi & mầm mống phân liệt',
            description:
              'Ngô Quyền mất (944), Dương Tam Kha đoạt quyền. Các hào trưởng bất bình không chịu thần phục Cổ Loa; Đinh Bộ Lĩnh cũng bắt đầu tụ họp trai tráng vùng Hoa Lư.',
            locationName: 'Cổ Loa & Hoa Lư',
            role: 'Khởi phát khủng hoảng',
            thumbnailUrl: safeImg(imgs, 0).url,
            mediaCaption: 'Kinh đô Cổ Loa chứng kiến sự suy giảm uy quyền trung ương sau biến cố cung đình năm 944.',
            detailContent:
              '<p>Việc một người ngoại thích cướp ngôi đã làm đứt gãy tính chính danh vốn mong manh của triều Ngô. Nhiều tướng lĩnh trung thành với Ngô Quyền như Phạm Bạch Hổ hay Kiều Công Hãn không còn lý do để nghe lệnh trung ương Cổ Loa.</p>',
          },
          {
            id: 'suquan12-n2',
            year: '951–965',
            dateLabel: '951 – 965',
            title: 'Triều Ngô cố gắng chấn hưng bất thành và sụp đổ',
            description:
              'Ngô Xương Văn và Ngô Xương Ngập giành lại ngôi vua nhưng mâu thuẫn nội tại kéo dài. Khi Ngô Xương Văn tử trận năm 965, chính quyền Cổ Loa tan rã thành 12 sứ quân cát cứ.',
            locationName: 'Toàn vùng Bắc Bộ – Thanh Hóa',
            role: 'Đỉnh điểm cát cứ',
            thumbnailUrl: safeImg(imgs, 1).url,
            mediaCaption: 'Mười hai thế lực quân sự tự lập căn cứ, chia cắt hệ thống giao thông sông Hồng.',
            detailContent:
              '<p>Trong giai đoạn này, Lã Xử Bình còn định tranh quyền tại Cổ Loa nhưng nhanh chóng bị các thế lực khác lấn át. Đất nước rơi vào tình trạng “mỗi nơi một chúa”, đòi hỏi phải có một nhân vật kiệt xuất đủ tầm nhìn và uy tín để tái lập trật tự.</p>',
          },
          {
            id: 'suquan12-n3',
            year: '966–967',
            dateLabel: '966 – 967',
            title: 'Liên minh Hoa Lư – Bố Hải Khẩu & chiến dịch thần tốc',
            description:
              'Đinh Bộ Lĩnh liên kết với Trần Lãm (Bố Hải Khẩu), thu phục Phạm Bạch Hổ, Ngô Nhật Khánh, Ngô Xương Xí và đánh bại các sứ quân lớn như Đỗ Cảnh Thạc, Nguyễn Siêu, Lý Khuê, Kiều Công Hãn.',
            locationName: 'Đồng bằng sông Hồng & Trung du',
            role: 'Dẹp loạn thống nhất',
            thumbnailUrl: safeImg(imgs, 2).url,
            mediaCaption: 'Sự kết hợp khéo léo giữa đánh và thu phục giúp hạn chế thương vong cho dân chúng.',
            detailContent:
              '<p>Nắm trong tay hậu phương giàu lương thực vùng Bố Hải Khẩu (Thái Bình) cùng địa bàn hiểm yếu Hoa Lư (Ninh Bình), Đinh Bộ Lĩnh kết hợp tấn công quân sự dứt khoát với chính sách chiêu hàng mềm dẻo và thông gia chính trị. Chỉ trong khoảng hai năm, toàn bộ mười hai sứ quân lần lượt quy phục hoặc bị đánh tan.</p>',
          },
          {
            id: 'suquan12-n4',
            year: '968',
            dateLabel: 'Mùa xuân năm 968',
            title: 'Đinh Bộ Lĩnh lên ngôi Hoàng đế, chấm dứt hoàn toàn cát cứ',
            description:
              'Thống nhất non sông, Đinh Bộ Lĩnh xưng Đại Thắng Minh Hoàng đế, đặt quốc hiệu Đại Cồ Việt và định đô ở Hoa Lư, mở đầu kỷ nguyên nhà nước phong kiến tập quyền độc lập.',
            locationName: 'Cố đô Hoa Lư (Ninh Bình)',
            role: 'Kết thúc thời kỳ cát cứ',
            thumbnailUrl: safeImg(imgs, 3).url,
            mediaCaption: 'Thắng lợi năm 968 khép lại hai thập kỷ hỗn loạn và mở ra thời đại Đại Cồ Việt.',
            detailContent:
              '<p>Cục diện thống nhất hoàn tất trước khi nhà Tống kịp tiến công xuống phía Nam đã cứu nền độc lập dân tộc thoát khỏi thảm họa chia cắt.</p>',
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

      headingBlock('suquan12-h-gallery', 2, '4. Bộ sưu tập tư liệu: Cổ Loa và di sản thống nhất thế kỷ X'),
      galleryBlock('suquan12-gallery', {
        title: 'Băng chuyền tư liệu: Thành Cổ Loa và không gian thế kỷ X',
        layout: MediaDisplayLayout.CAROUSEL,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bấm chuyển ảnh để quan sát kiến trúc Cổ Loa và các di tích gắn liền với biến cố chuyển giao Ngô – Đinh.',
        items: toGalleryItems('suquan12', imgs),
      }),

      sectionRow2Col(
        'suquan12-row-hero',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('suquan12-char-dinh', {
            name: 'Đinh Bộ Lĩnh (Đinh Tiên Hoàng)',
            years: '924 – 979',
            role: 'Vạn Thắng Vương, người dẹp Loạn 12 sứ quân và lập nước Đại Cồ Việt',
            summary:
              'Sinh tại động Hoa Lư (Ninh Bình), xuất thân trong gia đình thứ sử Hoan Châu Đinh Công Trứ. Nhờ tài tổ chức, tầm nhìn liên minh vượt trội và sách lược “đánh kết hợp thu phục”, ông được nhân dân suy tôn là Vạn Thắng Vương, hoàn thành sứ mệnh thống nhất đất nước năm 968.',
            avatarUrl: safeImg(imgs, 3).url,
          }),
        ],
        [
          quoteBlock(
            'suquan12-quote',
            'Vua lấy lòng rộng rãi mà dung nạp, dùng uy nghiêm mà chế ngự; chưa đầy vài năm mà các sứ quân đều quy phục, thiên hạ nhất thống.',
            'Khái quát từ sử cũ về công nghiệp dẹp loạn',
            'Biên khảo theo tinh thần Đại Việt sử ký toàn thư — Bản kỷ, Quyển I',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      comparisonTableBlock(
        'suquan12-compare',
        'So sánh cục diện đất nước thời Loạn 12 sứ quân và sau khi thống nhất năm 968',
        'Loạn 12 sứ quân (944 – 967)',
        'Đại Cồ Việt thống nhất (từ 968)',
        [
          {
            criteria: 'Chủ quyền & quyền lực trung ương',
            colA: 'Trung ương Cổ Loa tan rã, 12 lãnh địa tự trị không nghe lệnh nhau',
            colB: 'Hoàng đế thống nhất nắm tối cao quyền lập pháp, quân sự và ngoại giao',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Kinh tế nông nghiệp & giao thương',
            colA: 'Ruộng đồng bị chiến sự tàn phá, sông ngòi và đường bộ bị chốt chặn thu thuế riêng',
            colB: 'Tái lập trật tự canh tác, mở thông giao thương và đúc tiền Thái Bình hưng bảo (970)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'An ninh trước phương Bắc',
            colA: 'Nội bộ suy yếu nghiêm trọng, tạo kẽ hở lớn trước âm mưu Nam tiến của nhà Tống',
            colB: 'Thống nhất sức mạnh toàn quốc, đủ tiềm lực phòng thủ và ngoại giao ngang hàng',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cấu trúc quân đội',
            colA: 'Dân binh cục bộ của từng hào trưởng, thiếu phối hợp chiến lược',
            colB: 'Tổ chức Thập đạo quân chính quy, thống nhất chỉ huy toàn quốc',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      calloutBlock(
        'suquan12-callout-lesson',
        'Bài học lịch sử đắt giá từ 24 năm phân liệt',
        '<p><strong>Loạn 12 sứ quân</strong> để lại một bài học mang tính quy luật cho suốt chiều dài lịch sử dựng nước và giữ nước của Việt Nam: <em>độc lập chưa thể bền vững nếu thiếu đi sự thống nhất và kỷ cương thể chế</em>. Sự chia rẽ nội bộ luôn là mối nguy hiểm từ bên trong nghiêm trọng nhất, đặc biệt khi đất nước nằm sát các đế chế lớn luôn chực chờ cơ hội bành trướng. Nhờ chiến thắng kịp thời của Đinh Bộ Lĩnh năm 968, dân tộc ta mới đứng vững trước thử thách xâm lược nhà Tống năm 981.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 2).url,
            caption: 'Di sản cảnh giác trước nguy cơ chia rẽ và ý thức thống nhất quốc gia.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'suquan12-expand-names',
        'Tư liệu mở rộng: Danh sách đầy đủ 12 sứ quân theo Đại Việt sử ký toàn thư',
        '<ul><li><strong>Đỗ Cảnh Thạc</strong> — Đỗ Động Giang (Thanh Oai, Hà Nội)</li><li><strong>Kiều Công Hãn</strong> — Phong Châu (Phú Thọ)</li><li><strong>Kiều Thuận</strong> — Hồi Hồ (Cẩm Khê, Phú Thọ)</li><li><strong>Lã Đường</strong> — Tế Giang (Văn Giang, Hưng Yên)</li><li><strong>Lý Khuê</strong> — Siêu Loại (Thuận Thành, Bắc Ninh)</li><li><strong>Ngô Nhật Khánh</strong> — Đường Lâm (Sơn Tây, Hà Nội)</li><li><strong>Ngô Xương Xí</strong> — Bình Kiều (Triệu Sơn, Thanh Hóa)</li><li><strong>Nguyễn Khoan</strong> — Tam Đái (Yên Lạc, Vĩnh Phúc)</li><li><strong>Nguyễn Siêu</strong> — Tây Phù Liệt (Thanh Trì, Hà Nội)</li><li><strong>Nguyễn Thủ Tiệp</strong> — Tiên Du (Bắc Ninh)</li><li><strong>Phạm Bạch Hổ</strong> — Đằng Châu (Hưng Yên)</li><li><strong>Trần Lãm</strong> — Bố Hải Khẩu (Thái Bình)</li></ul>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      quizBlock(
        'suquan12-quiz',
        'Liên minh chiến lược đầu tiên mang tính bước ngoặt giúp Đinh Bộ Lĩnh có đủ nguồn lương thực, thủy binh và nhân tài để đánh dẹp các sứ quân khác là với ai?',
        [
          {
            id: 'o1',
            text: 'Trần Lãm tại vùng Bố Hải Khẩu (Thái Bình)',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Kiều Công Hãn tại vùng Phong Châu (Phú Thọ)',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Nguyễn Siêu tại vùng Tây Phù Liệt (Hà Nội)',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Lý Khuê tại vùng Siêu Loại (Bắc Ninh)',
            isCorrect: false,
          },
        ],
        'Việc liên kết với sứ quân mạnh nhất vùng hạ lưu là Trần Lãm (Trần Minh Công) ở Bố Hải Khẩu giúp Đinh Bộ Lĩnh bổ sung nguồn lực kinh tế, thủy binh và đội ngũ tướng lĩnh tài ba để nhanh chóng thống nhất giang sơn.',
      ),
    ],
  };
}

function buildTienLe981Article(imagesMap: Record<string, VerifiedImageEntry[]>): FlagshipArticleInput {
  const slug = 'le-hoan-lap-nha-tien-le-chong-tong-981';
  const imgs = pickArticleImages(imagesMap, slug, 4);
  const cover = safeImg(imgs, 0);

  return {
    slug,
    title: 'Lê Hoàn lập nhà Tiền Lê (980) và đại phá quân Tống xâm lược (981)',
    summary:
      'Cuối năm 979, bi kịch cung đình Hoa Lư đẩy Đại Cồ Việt vào cơn khủng hoảng sống còn đúng lúc nhà Tống huy động đại quân Nam tiến. Trước vận mệnh dân tộc, Thái hậu Dương Vân Nga cùng tướng sĩ tôn Thập đạo tướng quân Lê Hoàn lên ngôi Hoàng đế năm 980, lập ra nhà Tiền Lê. Chỉ vài tháng sau, Lê Đại Hành đã lãnh đạo quân dân đánh tan quân xâm lược Tống trên sông Bạch Đằng và cửa ải Chi Lăng (981), bảo vệ vững chắc nền độc lập.',
    categorySlug: 'trieu-dai-phong-kien',
    topicSlug: 'thoi-ky-tu-chu',
    dateText: '980 – 981',
    startYear: 980,
    endYear: 981,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Nhà Tiền Lê',
        'Lê Đại Hành kháng Tống 981',
        'Chiến thắng Bạch Đằng – Chi Lăng 981',
        'Áo long cổn năm 980',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Bản kỷ, Quyển I – Kỷ nhà Lê).',
        'Thoát Thoát, Tống sử (Quyển 488 – Giao Chỉ truyện).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 1: Từ khởi thủy đến thế kỷ X, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'tienle-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'tienle-profile',
            'Hồ sơ triều đại & chiến dịch',
            '<ul><li><strong>Sáng lập:</strong> Lê Hoàn (Lê Đại Hành), lên ngôi tháng 7 âm lịch năm 980</li><li><strong>Niên hiệu đầu tiên:</strong> Thiên Phúc (980 – 988)</li><li><strong>Kinh đô:</strong> Hoa Lư (Ninh Bình)</li><li><strong>Triều đại Tiền Lê:</strong> 980 – 1009 (29 năm)</li><li><strong>Chiến dịch đỉnh cao:</strong> Kháng chiến chống Tống mùa xuân 981</li><li><strong>Mặt trận chính:</strong> Lục Đầu Giang, sông Bạch Đằng, Chi Lăng</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'tienle-lead',
            '<p>Năm <strong>980</strong> đánh dấu một trong những giây phút thử thách gay gắt nhất trong lịch sử trung đại Việt Nam. Chỉ hơn một thập kỷ sau ngày Đinh Tiên Hoàng thống nhất giang sơn, biến cố cung đình năm 979 đã để lại ngai vàng cho một vị vua mới lên sáu tuổi trong khi đại quân đế chế <strong>nhà Tống</strong> rầm rộ tiến sát biên giới phía Bắc.</p><p>Trước thế <em>“ngàn cân treo sợi tóc”</em>, quyết định trao áo long cổn của <strong>Thái hậu Dương Vân Nga</strong> và toàn thể tướng sĩ đưa Thập đạo tướng quân <strong>Lê Hoàn</strong> lên ngôi Hoàng đế đã đặt lợi ích tối thượng của dân tộc lên trên quyền lợi dòng họ. Thắng lợi vang dội mùa xuân năm <strong>981</strong> không chỉ giữ vững nền độc lập Đại Cồ Việt mà còn mở ra một triều đại giàu khí phách kiến thiết — <strong>nhà Tiền Lê</strong>.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('tienle-h-crisis', 2, '1. Từ bi kịch Hoa Lư (979) đến cuộc chuyển giao ngôi báu vì đại nghĩa (980)'),
      sectionRowWrap(
        'tienle-wrap-left-temple',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('tienle-carousel-mini', {
            title: 'Đền thờ Vua Lê Đại Hành',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Di tích Đền thờ vua Lê Đại Hành tại Cố đô Hoa Lư (Ninh Bình), nơi lưu giữ ký ức triều Tiền Lê.',
            items: toGalleryItems('tienle-mini', [safeImg(imgs, 0), safeImg(imgs, 1), safeImg(imgs, 2)]),
          }),
        ],
        [
          textBlock(
            'tienle-crisis-text',
            '<p>Cuối năm <strong>979</strong>, lợi dụng lúc vua Đinh Tiên Hoàng và Nam Việt vương Đinh Liễn đang nghỉ ngơi sau bữa tiệc trong cung Hoa Lư, kẻ nội thị <strong>Đỗ Thích</strong> đã ra tay sát hại cả hai cha con nhà vua. Biến cố đột ngột đẩy triều đình Đại Cồ Việt vào khoảng trống quyền lực nghiêm trọng khi người kế vị là <strong>Đinh Toàn</strong> mới lên sáu tuổi. Trong tình thế đó, Thập đạo tướng quân <strong>Lê Hoàn</strong> — vị võ tướng nắm giữ toàn bộ binh quyền của đất nước — đứng ra làm <em>Phó vương</em> nhiếp chính, nắm quyền điều hành việc nước.</p><p>Lo ngại Lê Hoàn sẽ chiếm đoạt ngai vàng của họ Đinh, một số đại thần trung nghĩa đời cũ gồm <strong>Nguyễn Bặc, Đinh Điền và Phạm Hạp</strong> đã hợp binh tiến đánh Hoa Lư để “dẹp loạn”. Cuộc nội chiến ngắn ngủi nhưng khốc liệt đã kết thúc với thắng lợi của Lê Hoàn nhờ sự kỷ luật của quân chủ lực và tài điều binh linh hoạt. Tuy chưa kịp hàn gắn hết những rạn nứt nội bộ, một mối đe dọa ngoại xâm khổng lồ đã ập đến từ phương Bắc.</p><p>Nhận được báo cáo từ viên tri châu Ung Châu là <strong>Hầu Nhân Bảo</strong> về tình hình “vua nhỏ, nội loạn” tại Giao Chỉ, vua <strong>Tống Thái Tông</strong> lập tức cho rằng đây là cơ hội vàng để tái lập nền thống trị như thời Đường. Mùa hè năm <strong>980</strong>, nhà Tống hạ chiếu xuất quân theo cả đường bộ lẫn đường thủy tiến xuống Đại Cồ Việt, dưới sự chỉ huy của các danh tướng <em>Hầu Nhân Bảo, Tôn Toàn Hưng, Trần Khâm Tộ</em> và <em>Lưu Trừng</em>. Trước làn sóng binh biến sắp đổ xuống biên ải, cả triều đình Hoa Lư hiểu rõ một đứa trẻ sáu tuổi không thể làm chủ soái dẫn dắt dân tộc vượt qua cơn binh lửa.</p>',
          ),
        ],
        40,
      ),

      sectionRow2Col(
        'tienle-row-character',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          characterBlock('tienle-char-lehoan', {
            name: 'Lê Hoàn (Lê Đại Hành)',
            years: '941 – 1005',
            role: 'Thập đạo tướng quân, Hoàng đế sáng lập nhà Tiền Lê (980 – 1005)',
            summary:
              'Sinh tại Bảo Thái (Thanh Liêm, Hà Nam / hoặc Trung Lập, Thanh Hóa theo các thư tịch cổ), lớn lên trong cảnh nghèo khó nhưng sớm nổi tiếng dũng lược và tài cầm quân. Từ chức Thập đạo tướng quân thời Đinh, ông được suy tôn làm Hoàng đế năm 980, lãnh đạo kháng chiến chống Tống toàn thắng năm 981 và đặt nền móng phát triển kinh tế – thủy lợi cho Đại Cồ Việt.',
            avatarUrl: safeImg(imgs, 2).url,
            detailContent:
              '<p>Điều làm nên tầm vóc kiệt xuất của Lê Hoàn không chỉ ở chiến công Bạch Đằng – Chi Lăng năm 981 mà còn ở năng lực trị quốc thời bình: đích thân cày ruộng Tịch điền khuyến nông (987), cho đào hàng loạt tuyến kênh nối kinh đô với vùng Thanh – Nghệ, đúc tiền Thiên Phúc trấn bảo và duy trì chính sách ngoại giao “trong xưng đế, ngoài mềm dẻo” đầy bản lĩnh với nhà Tống.</p>',
          }),
        ],
        [
          textBlock(
            'tienle-robe-analysis',
            '<p>Tháng 7 âm lịch năm <strong>980</strong>, tại doanh trại quân sự Hoa Lư chuẩn bị xuất quân ra Bắc, tướng quân <strong>Phạm Cự Lạng</strong> cùng đông đảo sĩ quan đã thẳng thắn bày tỏ ý nguyện với triều đình: <em>“Nay thưởng phạt chưa rõ, người lập công biết nhờ ai? Chi bằng trước hết hãy tôn Thập đạo tướng quân lên làm Thiên tử rồi sau hãy xuất quân!”</em></p><p>Khoảnh khắc ấy, <strong>Thái hậu Dương Vân Nga</strong> đã có một quyết định mang tầm vóc lịch sử: bà đích thân lấy chiếc <strong>áo long cổn</strong> khoác lên vai Lê Hoàn, trao lại ngôi báu của họ Đinh để thống nhất lòng quân dưới một ngọn cờ tối cao. Quyết định phi thường này đã hóa giải mọi nghi kỵ nội bộ, biến sức mạnh cả triều đình thành một khối thống nhất ra trận.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      headingBlock('tienle-h-timeline', 2, '2. Diễn biến cuộc kháng chiến chống Tống oanh liệt (980 – 981)'),
      timelineBlock(
        'tienle-timeline',
        'Từ lễ lên ngôi tại Hoa Lư đến đại thắng quân Tống mùa xuân 981',
        'Bố cục Bảo tàng (MUSEUM_SPLIT): từng mũi tiến công và đòn phản kích quyết định trên sông Bạch Đằng và ải Chi Lăng.',
        [
          {
            id: 'tienle-n1',
            year: '980',
            dateLabel: 'Tháng 7/980 (âm lịch)',
            title: 'Lên ngôi Hoàng đế, lập triều Tiền Lê & chuẩn bị phòng tuyến',
            description:
              'Được Dương Vân Nga và tướng sĩ suy tôn, Lê Hoàn lên ngôi, đặt niên hiệu Thiên Phúc, khẩn trương đắp lũy phòng thủ, đóng cọc ngầm trên cửa sông và cử sứ giả sang nhà Tống hòa hoãn để kéo dài thời gian chuẩn bị.',
            locationName: 'Kinh đô Hoa Lư',
            role: 'Thống nhất chỉ huy',
            thumbnailUrl: safeImg(imgs, 0).url,
            mediaCaption: 'Từ Hoa Lư, Lê Đại Hành gấp rút điều binh ra Bắc đón đánh quân Tống.',
            detailContent:
              '<p>Ngay khi lên ngôi, Lê Hoàn không hề ngồi yên chờ giặc mà chủ động triển khai thế trận phòng thủ từ xa dọc biên giới Lạng Sơn và vùng cửa sông Đông Bắc, kết hợp ngoại giao kéo dài thời gian để tuyển luyện thêm binh lính và tích trữ lương thảo.</p>',
          },
          {
            id: 'tienle-n2',
            year: '981',
            dateLabel: 'Tháng 1 – 2/981',
            title: 'Quân Tống vượt biên giới theo hai cánh thủy – bộ',
            description:
              'Cánh bộ binh của Hầu Nhân Bảo, Tôn Toàn Hưng tiến qua ải Chi Lăng xuống Lục Đầu Giang; cánh thủy quân của Lưu Trừng tiến theo đường biển vào cửa sông Bạch Đằng. Lê Hoàn trực tiếp ra chặn ở Bạch Đằng.',
            locationName: 'Lạng Sơn & Bạch Đằng',
            role: 'Đợt giao tranh đầu',
            thumbnailUrl: safeImg(imgs, 1).url,
            mediaCaption: 'Chiến địa sông nước Đông Bắc trở thành điểm quyết chiến chiến lược.',
            detailContent:
              '<p>Trong trận đụng độ mở màn trên sông Bạch Đằng, quân Đại Cồ Việt tạm lùi để bảo toàn chủ lực và nhử đối phương tiến sâu vào thế trận đã chuẩn bị sẵn, đồng thời dùng chiến thuật tập kích liên tục làm tiêu hao sinh lực và khiến các tướng Tống nảy sinh mâu thuẫn, nghi kỵ lẫn nhau.</p>',
          },
          {
            id: 'tienle-n3',
            year: '981',
            dateLabel: 'Tháng 3 – 4/981',
            title: 'Phản công quyết định: chém Hầu Nhân Bảo, bắt sống tướng giặc',
            description:
              'Lê Hoàn dùng kế trá hàng đánh lừa Hầu Nhân Bảo vào ổ phục kích tại vùng sông nước Chi Lăng / Lục Đầu Giang, tiêu diệt chủ tướng giặc. Các cánh quân Tôn Toàn Hưng, Trần Khâm Tộ và thủy quân Lưu Trừng hoảng loạn tháo chạy.',
            locationName: 'Chi Lăng – Tây Kết – Bạch Đằng',
            role: 'Toàn thắng kháng Tống',
            thumbnailUrl: safeImg(imgs, 2).url,
            mediaCaption: 'Chiến thắng đánh gãy hoàn toàn ý chí xâm lược của đế chế Bắc Tống.',
            detailContent:
              '<p>Hai tướng Tống là Quách Quân Biện và Triệu Phụng Huân bị bắt sống giải về Hoa Lư; hàng nghìn binh sĩ giặc bị tiêu diệt hoặc tan rã trên đường rút chạy. Nhà Tống chịu thất bại nặng nề ngay từ cuộc viễn chinh đầu tiên xuống phương Nam.</p>',
          },
          {
            id: 'tienle-n4',
            year: '982–987',
            dateLabel: '982 – 987',
            title: 'Bình định phương Nam, ngoại giao mềm dẻo & cày ruộng Tịch điền',
            description:
              'Lê Hoàn khéo léo trao trả tù binh và giữ quan hệ thông hiếu với nhà Tống để bảo đảm hòa bình lâu dài; đồng thời ổn định biên giới phía Nam và mở đầu lễ Tịch điền năm 987 khuyến khích sản xuất nông nghiệp.',
            locationName: 'Đọi Sơn (Hà Nam) & Hoa Lư',
            role: 'Kiến thiết thời bình',
            thumbnailUrl: safeImg(imgs, 3).url,
            mediaCaption: 'Sau chiến thắng, triều Tiền Lê nhanh chóng đưa đất nước bước vào giai đoạn phục hồi kinh tế.',
            detailContent:
              '<p>Bằng sự tỉnh táo tuyệt vời, Lê Hoàn hiểu rằng thắng một trận lớn không đồng nghĩa với việc gây thù chuốc oán triền miên. Ông gửi thư và trao trả tù binh, chấp nhận sắc phong <em>Giao Chỉ Quận vương</em> rồi <em>Nam Bình Vương</em> để giữ môi trường hòa bình ổn định suốt gần ba thập kỷ phát triển đất nước.</p>',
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

      headingBlock('tienle-h-governance', 2, '3. Ba trụ cột trị quốc của vương triều Tiền Lê (980 – 1009)'),
      sectionRow3Col(
        'tienle-3col-gov',
        [
          calloutBlock(
            'tienle-gov-1',
            'Kinh tế & Thủy lợi',
            '<p>Năm <strong>987</strong>, Lê Đại Hành đích thân cày luống đất đầu tiên tại núi Đọi trong lễ <strong>Tịch điền</strong> — mở ra truyền thống trọng nông kéo dài nhiều triều đại. Nhà nước còn cho đào hệ thống kênh mương giao thông – tưới tiêu vùng Thanh – Nghệ mang tên <em>kênh Nhà Lê</em>.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'tienle-gov-2',
            'Hành chính & Tiền tệ',
            '<p>Chia lại đất nước thành các <strong>lộ, phủ, châu</strong> trực thuộc trung ương thay thế dần cấu trúc quân quản thuần túy. Đúc đồng tiền <strong>Thiên Phúc trấn bảo</strong> nhằm thúc đẩy lưu thông hàng hóa, kế tiếp dấu ấn tiền tệ của nhà Đinh.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'tienle-gov-3',
            'Ngoại giao & Phật giáo',
            '<p>Thực thi sách lược mềm dẻo với nhà Tống (đón tiếp sứ thần Lý Giác bằng thi ca của thiền sư Đỗ Pháp Thuận, Khuông Việt đại sư), đồng thời giữ vững vị thế <em>hoàng đế độc lập</em> trong nước và bảo trợ mạnh mẽ giới tăng sĩ trí thức.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, showColumnDivider: false },
      ),

      headingBlock('tienle-h-gallery', 2, '4. Lưới tư liệu: Di sản đền đài và không gian Cố đô Hoa Lư thời Tiền Lê'),
      galleryBlock('tienle-gallery', {
        title: 'Lưới lưu trữ: Di tích vua Lê Đại Hành và quần thể Hoa Lư',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bấm vào từng ảnh để xem chi tiết kiến trúc đền thờ Lê Đại Hành và dấu ấn thời Tiền Lê tại Hoa Lư.',
        items: toGalleryItems('tienle', imgs),
      }),

      comparisonTableBlock(
        'tienle-compare',
        'So sánh kháng chiến chống Tống (981) và kháng chiến chống Nam Hán (938)',
        'Chống Nam Hán (938 — Ngô Quyền)',
        'Chống Tống (981 — Lê Hoàn)',
        [
          {
            criteria: 'Tầm vóc kẻ thù phương Bắc',
            colA: 'Nước Nam Hán — một chính quyền cát cứ địa phương thời Ngũ Đại',
            colB: 'Đế chế Bắc Tống hùng mạnh đang thống nhất toàn cõi Trung Hoa',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tư thế chính trị của nước ta',
            colA: 'Vừa giành quyền tự chủ chưa thành lập triều đình độc lập hoàn chỉnh',
            colB: 'Quốc gia Đại Cồ Việt đã có Hoàng đế, quốc hiệu, kinh đô và quân chính quy',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Không gian tác chiến',
            colA: 'Tập trung chủ yếu vào trận quyết chiến thủy quân trên cửa sông Bạch Đằng',
            colB: 'Phối hợp nhiều mặt trận cả đường thủy (Bạch Đằng) lẫn đường bộ (Chi Lăng, Lục Đầu)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Nghệ thuật mưu lược chung',
            colA: 'Tận dụng địa hình sông nước hiểm yếu, thủy triều và cọc ngầm đánh đòn quyết định',
            colB: 'Kết hợp địa hình hiểm trở, đóng cọc chặn thủy và trá hàng phục kích chém chủ tướng',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Hiệu quả chiến lược',
            colA: 'Mở ra kỷ nguyên độc lập lâu dài sau hơn 1.000 năm Bắc thuộc',
            colB: 'Khẳng định sức mạnh bảo vệ độc lập của nhà nước quân chủ tập quyền Đại Cồ Việt',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      quoteBlock(
        'tienle-quote',
        'Vua trừ nội gian mà lấy được nước, đánh giặc Tống mà yên được dân, sửa sang chính trị, khuyến khích nông tang — thật là bậc vua tài lược của buổi đầu dựng nước.',
        'Khái quát đánh giá của sử gia về Lê Đại Hành',
        'Tổng hợp theo tinh thần Đại Việt sử ký toàn thư — Bản kỷ, Quyển I',
      ),

      calloutBlock(
        'tienle-callout-diplomacy',
        'Ngoại giao văn hiến: Khúc đối đáp làm nể phục sứ thần Lý Giác (987)',
        '<p>Không chỉ đánh thắng trên chiến trường, triều Tiền Lê còn khiến đế chế Bắc Tống phải kiêng nể về trình độ văn hóa. Khi sứ thần <strong>Lý Giác</strong> sang Hoa Lư năm 987 và đọc hai câu thơ đầy ẩn ý khi thấy đôi ngỗng bơi trên sông, thiền sư <strong>Đỗ Pháp Thuận</strong> (đóng vai người chèo đò) đã lập tức ứng khẩu tiếp hai câu thơ uyên thâm đầy tự hào: <em>“Hồng mao phù lục thủy / Hồng trảo bát thanh ba”</em>. Sự ứng đối tao nhã ấy khẳng định Đại Cồ Việt hoàn toàn có nền học vấn và bản lĩnh ngoại giao bình đẳng với phương Bắc.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: safeImg(imgs, 1).url,
            caption: 'Không gian cổ kính nơi diễn ra những hoạt động bang giao đặc sắc thời Tiền Lê.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'tienle-expand-transfer',
        'Tư liệu mở rộng: Từ cuối nhà Tiền Lê đến cuộc chuyển giao êm thấm sang nhà Lý (1009)',
        '<p>Sau khi Lê Đại Hành băng hà năm <strong>1005</strong>, các hoàng tử tranh giành ngôi báu khiến triều chính bất ổn; tiếp đó vị vua cuối cùng là <strong>Lê Long Đĩnh</strong> qua đời năm <strong>1009</strong> khi còn rất trẻ. Nắm được sự tín nhiệm rộng rãi của giới tăng sĩ (như thiền sư Vạn Hạnh) và triều thần, Điện tiền chỉ huy sứ <strong>Lý Công Uẩn</strong> đã bước lên ngai vàng trong hòa bình, lập ra <strong>nhà Lý</strong> và dời đô từ Hoa Lư ra <strong>Thăng Long (1010)</strong>. Thành quả giữ nước và ổn định kinh tế của triều Đinh – Tiền Lê chính là bệ phóng vững chắc nhất cho thời kỳ vàng son của nền văn minh Đại Việt.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('tienle-faq', 'Câu hỏi thường gặp về Lê Hoàn và nhà Tiền Lê', [
        {
          id: 'tienle-faq-1',
          question: 'Vì sao việc Thái hậu Dương Vân Nga trao áo long cổn cho Lê Hoàn năm 980 được đánh giá cao?',
          answer:
            'Quyết định đó đặt vận mệnh tồn vong của toàn dân tộc trước nạn ngoại xâm nhà Tống lên trên quyền lợi kế vị của dòng họ Đinh, giúp thống nhất ngay lập tức quyền chỉ huy tối cao và tránh cho đất nước rơi vào nội chiến kép khi giặc đã cận kề.',
        },
        {
          id: 'tienle-faq-2',
          question: 'Chủ tướng nào của quân Tống tử trận trong cuộc kháng chiến năm 981?',
          answer:
            'Chính là Hầu Nhân Bảo — viên tri châu Ung Châu từng đề xuất kế hoạch xâm lược Đại Cồ Việt. Cái chết của Hầu Nhân Bảo cùng việc hai tướng khác bị bắt sống đã làm sụp đổ toàn bộ tinh thần và sự phối hợp giữa các cánh quân Tống.',
        },
        {
          id: 'tienle-faq-3',
          question: 'Lễ cày ruộng Tịch điền năm 987 của Lê Đại Hành có ý nghĩa gì?',
          answer:
            'Nghi lễ nhà vua trực tiếp xuống đồng cày ruộng thể hiện sự coi trọng tuyệt đối đối với sản xuất nông nghiệp và đời sống nông dân sau chiến tranh, mở ra nét đẹp truyền thống được các triều Lý, Trần, Lê, Nguyễn tiếp nối suốt hàng thế kỷ.',
        },
      ]),

      quizBlock(
        'tienle-quiz',
        'Thắng lợi của cuộc kháng chiến chống Tống năm 981 dưới sự lãnh đạo của Lê Hoàn có ý nghĩa lịch sử quan trọng nhất là gì?',
        [
          {
            id: 'o1',
            text: 'Bảo vệ vững chắc nền độc lập của quốc gia Đại Cồ Việt và dập tắt sớm tham vọng tái chiếm của đế chế Bắc Tống',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Dời ngay kinh đô từ Hoa Lư ra thành Thăng Long trong mùa hè năm 981',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Sát nhập toàn bộ vùng đất Nam Trung Hoa vào lãnh thổ Đại Cồ Việt',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Chấm dứt hoàn toàn mọi hoạt động bang giao thương mại với nhà Tống trong suốt 100 năm',
            isCorrect: false,
          },
        ],
        'Chiến thắng năm 981 đập tan ý chí xâm lược của đế chế Bắc Tống hùng mạnh, giữ vững chủ quyền độc lập vừa mới xác lập và tạo điều kiện hòa bình để Đại Cồ Việt phát triển kinh tế, chuẩn bị cho thời kỳ hưng thịnh Lý – Trần.',
      ),
    ],
  };
}

export function getPart1Articles(): FlagshipArticleInput[] {
  const verifiedImages = loadVerifiedImagesMap(path.join(__dirname, 'verified-images.json'));
  return [
    buildNguomArticle(verifiedImages),
    buildTrangAnArticle(verifiedImages),
    buildCaiBeoArticle(verifiedImages),
    buildTienSaHuynhArticle(verifiedImages),
    buildLyTruongNhanArticle(verifiedImages),
    buildLoan12SuQuanArticle(verifiedImages),
    buildTienLe981Article(verifiedImages),
  ];
}
