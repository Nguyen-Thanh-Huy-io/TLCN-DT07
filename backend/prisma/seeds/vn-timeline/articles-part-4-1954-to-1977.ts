/**
 * Cụm bài viết lịch sử Việt Nam hiện đại giai đoạn 1954 – 1976 (8 bài flagship HISGO).
 * - KHÔNG sử dụng Vertex AI.
 * - Toàn bộ ảnh lấy động từ `verified-images.json` qua `loadVerifiedImagesMap` + `pickArticleImages`.
 * - Độ dài học thuật: ~2.000 – 2.300 từ/bài (không thẻ HTML, không cú pháp Markdown).
 * - Văn phong khách quan, trung tính, chuẩn mực sách giáo khoa.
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

function imgAt(imgs: VerifiedImageEntry[], idx: number): VerifiedImageEntry {
  return imgs[Math.min(idx, imgs.length - 1)];
}

function buildGeneva1954Article(imgs: VerifiedImageEntry[]): FlagshipArticleInput {
  const cover = imgAt(imgs, 0);
  const mapImg = imgAt(imgs, 1);
  const leaderImg = imgAt(imgs, 3);

  return {
    slug: 'hiep-dinh-geneve-20-7-1954',
    title: 'Hiệp định Genève (20/7/1954): Khép lại chiến tranh Đông Dương và mở ra bước ngoặt lịch sử hai miền',
    summary:
      'Ký kết ngày 20/7/1954 tại Thụy Sĩ ngay sau chiến thắng Điện Biên Phủ, Hiệp định Genève chấm dứt cuộc chiến tranh kéo dài gần chín năm của thực dân Pháp tại Đông Dương, công nhận độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của Việt Nam, Lào và Campuchia, đồng thời thiết lập giới tuyến quân sự tạm thời ở vĩ tuyến 17.',
    categorySlug: 'hoi-nghi-hiep-uoc',
    topicSlug: 'khang-chien-chong-phap-1945-1954',
    dateText: '20/7/1954',
    startYear: 1954,
    endYear: 1954,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Hội nghị Genève 1954',
        'Hiệp định Giơ-ne-vơ về Đông Dương',
        'Giới tuyến vĩ tuyến 17',
        'Văn kiện 20/7/1954',
      ],
      sources: [
        'Bộ Ngoại giao Việt Nam, Ngoại giao Việt Nam 1945–2000, NXB Chính trị Quốc gia.',
        'Viện Sử học, Lịch sử Việt Nam – Tập 11: Từ năm 1951 đến năm 1954, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
        'Văn kiện Hội nghị Genève về Đông Dương (20/7/1954), lưu trữ lịch sử ngoại giao quốc tế.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'gnv54-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'gnv54-profile',
            'Hồ sơ văn kiện',
            '<ul><li><strong>Thời gian ký:</strong> 20/7/1954 (rạng sáng 21/7)</li><li><strong>Địa điểm:</strong> Cung Liên Hợp Quốc, Genève (Thụy Sĩ)</li><li><strong>Trưởng đoàn VNDCCH:</strong> Phạm Văn Đồng</li><li><strong>Giới tuyến tạm thời:</strong> Vĩ tuyến 17 (sông Bến Hải)</li><li><strong>Thời hạn tập kết:</strong> 300 ngày</li><li><strong>Dự kiến tổng tuyển cử:</strong> Tháng 7/1956</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'gnv54-lead',
            '<p>Hiệp định Genève năm 1954 là kết quả trực tiếp của cục diện quân sự – ngoại giao biến chuyển sâu sắc trên bán đảo Đông Dương vào mùa xuân – hè năm 1954. Trong bối cảnh Chiến tranh Lạnh đang định hình trật tự lưỡng cực trên thế giới, các cường quốc nhóm họp tại Thụy Sĩ để tìm kiếm giải pháp chính trị cho hai điểm nóng lớn ở châu Á là Triều Tiên và Đông Dương.</p><p>Khi tiếng súng ở lòng chảo Mường Thanh vừa kết thúc ngày <strong>7/5/1954</strong>, nội dung Đông Dương chính thức được đưa lên bàn nghị sự ngày <strong>8/5/1954</strong>. Qua 75 ngày thương lượng căng thẳng, các bên đã đạt được một văn kiện quốc tế đa phương có giá trị pháp lý quan trọng, lần đầu tiên buộc cộng đồng quốc tế và chính phủ Pháp phải chính thức ghi nhận các quyền dân tộc cơ bản của nhân dân ba nước Việt Nam, Lào và Campuchia.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('gnv54-h-context', 2, '1. Bối cảnh quốc tế và bước ngoặt từ Điện Biên Phủ'),
      sectionRowWrap(
        'gnv54-wrap-left',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('gnv54-carousel', {
            title: 'Tư liệu Hội nghị Genève 1954',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hình ảnh Cung Liên Hợp Quốc tại Genève, các phái đoàn tham dự và bản đồ phân chia giới tuyến tạm thời năm 1954.',
            items: toGalleryItems('gnv54-mini', imgs.slice(0, Math.min(4, imgs.length))),
          }),
        ],
        [
          textBlock(
            'gnv54-context-text',
            '<p>Đầu năm 1954, cuộc kháng chiến chống thực dân Pháp của nhân dân Việt Nam bước vào năm thứ chín. Sau thất bại liên tiếp từ chiến dịch Biên giới (1950) đến các đòn tiến công chiến lược Đông – Xuân 1953 – 1954, nước Pháp phải gánh chịu sức ép nặng nề về ngân sách quốc phòng, nhân lực và phong trào phản chiến ngày càng lan rộng trong nước. Chính phủ Pháp buộc phải xem xét khả năng chấm dứt chiến tranh bằng con đường ngoại giao để giữ lại một phần ảnh hưởng kinh tế – văn hóa tại Đông Dương.</p><p>Trên bình diện quốc tế, sau khi Hiệp định đình chiến Triều Tiên được ký kết vào tháng 7/1953, cả Liên Xô và Trung Quốc đều bày tỏ mong muốn giảm bớt căng thẳng quân sự tại châu Á nhằm tập trung nguồn lực cho công cuộc khôi phục kinh tế trong nước. Tại Hội nghị Ngoại trưởng bốn nước (Liên Xô, Hoa Kỳ, Anh, Pháp) họp ở Berlin từ ngày 25/1 đến ngày 18/2/1954, các bên thống nhất triệu tập một hội nghị quốc tế tại <strong>Genève (Thụy Sĩ)</strong> khai mạc ngày 26/4/1954 để bàn về hòa bình ở Triều Tiên và lập lại hòa bình ở Đông Dương.</p><p>Tại bàn đàm phán Đông Dương, có chín phái đoàn tham dự gồm Liên Xô, Hoa Kỳ, Anh, Pháp, Trung Quốc, Việt Nam Dân chủ Cộng hòa, Quốc gia Việt Nam, Vương quốc Lào và Vương quốc Campuchia. Do tính chất phức tạp của mối quan hệ giữa các cường quốc, hội nghị diễn ra dưới sự đồng chủ tọa của Ngoại trưởng Liên Xô V. Molotov và Ngoại trưởng Anh A. Eden. Trước ngày 7/5/1954, lập trường của các bên còn cách biệt lớn khi chính phủ Pháp do ông Georges Bidault đại diện vẫn tìm cách tách vấn đề quân sự khỏi giải pháp chính trị toàn diện.</p><p>Thắng lợi tại <strong>Điện Biên Phủ</strong> ngày 7/5/1954 đã tạo ra chấn động ngoại giao tức thì. Chính phủ bảo thủ ở Pháp sụp đổ; ngày 17/6/1954, chính khách <strong>Pierre Mendès France</strong> được bầu làm Thủ tướng kiêm Ngoại trưởng Pháp với cam kết trước Quốc hội rằng ông sẽ từ chức nếu không đạt được thỏa thuận đình chiến trong vòng 30 ngày. Nhờ sức ép thực tế từ chiến trường và thời hạn chính trị cấp bách tại Paris, tiến trình thương lượng tại Genève chuyển sang giai đoạn thực chất và tăng tốc rõ rệt.</p><p>Về phía Việt Nam Dân chủ Cộng hòa, phái đoàn do Phó Thủ tướng kiêm Bộ trưởng Ngoại giao <strong>Phạm Văn Đồng</strong> dẫn đầu mang theo lập trường nhất quán dựa trên bốn nguyên tắc lớn: chấm dứt hoàn toàn chiến sự trên toàn Đông Dương, công nhận độc lập và toàn vẹn lãnh thổ ba nước, rút quân đội nước ngoài và tổ chức tổng tuyển cử tự do để thống nhất đất nước. Tuy nhiên, quá trình đàm phán cũng chịu tác động sâu sắc từ sự thỏa hiệp chiến lược giữa các cường quốc tham gia hội nghị.</p>',
          ),
        ],
        40,
      ),

      headingBlock('gnv54-h-contents', 2, '2. Ba nhóm nội dung cốt lõi của Hiệp định Genève'),
      sectionRow3Col(
        'gnv54-3col',
        [
          calloutBlock(
            'gnv54-col-1',
            'Quyền dân tộc cơ bản',
            '<p>Bản Tuyên bố cuối cùng ghi nhận các nước tham dự cam kết tôn trọng <strong>độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ</strong> của Việt Nam, Lào và Campuchia; không can thiệp vào công việc nội bộ của mỗi nước.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'gnv54-col-2',
            'Đình chiến & Tập kết',
            '<p>Ngừng bắn đồng loạt trên toàn Đông Dương. Tại Việt Nam, hai bên tập kết quân đội về hai phía <strong>vĩ tuyến 17</strong> (dọc sông Bến Hải, Quảng Trị) trong thời hạn <strong>300 ngày</strong>; khu phi quân sự được thiết lập hai bên giới tuyến.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'gnv54-col-3',
            'Tổng tuyển cử & Giám sát',
            '<p>Cấm đưa thêm quân đội, vũ khí và xây dựng căn cứ quân sự nước ngoài. Dự kiến tổ chức <strong>tổng tuyển cử tự do</strong> vào tháng <strong>7/1956</strong> để thống nhất đất nước dưới sự giám sát của Ủy ban Quốc tế gồm Ấn Độ, Ba Lan và Canada.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      textBlock(
        'gnv54-docs-deep',
        '<p>Về mặt cấu trúc pháp lý, hệ thống văn kiện Genève năm 1954 không phải một hiệp ước duy nhất mà bao gồm <strong>ba Hiệp định đình chỉ chiến sự</strong> ký riêng cho Việt Nam, Lào và Campuchia, cùng một <strong>Bản Tuyên bố cuối cùng</strong> gồm 13 điểm và các tuyên bố riêng của từng phái đoàn. Điểm cần lưu ý đặc biệt trong nghiên cứu lịch sử là tại Điều 6 của Bản Tuyên bố cuối cùng, hội nghị khẳng định rõ ràng: <em>“Đường giới tuyến quân sự chỉ có tính chất tạm thời và hoàn toàn không thể coi là một ranh giới chính trị hay lãnh thổ”</em>. Điều khoản này là cơ sở pháp lý khẳng định Việt Nam vẫn là một quốc gia thống nhất, đang chờ giải pháp bầu cử dân chủ sau hai năm chuyển tiếp.</p><p>Mặc dù vậy, do sự khác biệt sâu sắc về lợi ích địa chính trị, phái đoàn <strong>Hoa Kỳ</strong> và phái đoàn <strong>Quốc gia Việt Nam</strong> đã không ký vào Bản Tuyên bố cuối cùng. Hoa Kỳ đưa ra tuyên bố đơn phương cam kết không sử dụng vũ lực để cản trở việc thi hành hiệp định nhưng bảo lưu quan điểm về việc không bị ràng buộc trực tiếp bởi toàn bộ văn kiện. Thực tế này đã để lại những khoảng trống pháp lý và tạo điều kiện cho tình hình miền Nam Việt Nam diễn biến ngày càng phức tạp sau năm 1954.</p>',
      ),

      timelineBlock(
        'gnv54-timeline',
        'Tiến trình 75 ngày đàm phán và thực thi Hiệp định Genève (1954 – 1956)',
        'Các mốc ngoại giao từ lúc khai mạc hội nghị đến hạn chót tập kết quân sự và thời điểm dự kiến tổng tuyển cử.',
        [
          {
            id: 'gnv54-n1',
            year: '1954',
            dateLabel: '26/4/1954',
            title: 'Khai mạc Hội nghị Genève',
            description: 'Hội nghị quốc tế khai mạc tại Thụy Sĩ với chương trình nghị sự ban đầu về vấn đề thống nhất Triều Tiên.',
            locationName: 'Genève, Thụy Sĩ',
            role: 'Mở đầu',
          },
          {
            id: 'gnv54-n2',
            year: '1954',
            dateLabel: '8/5/1954',
            title: 'Bắt đầu thảo luận vấn đề Đông Dương',
            description: 'Một ngày sau chiến thắng Điện Biên Phủ, chín phái đoàn bước vào bàn thương lượng chính thức về hòa bình Đông Dương.',
            locationName: 'Cung Liên Hợp Quốc, Genève',
            role: 'Bước ngoặt',
          },
          {
            id: 'gnv54-n3',
            year: '1954',
            dateLabel: '20/7/1954',
            title: 'Ký kết Hiệp định đình chỉ chiến sự',
            description: 'Đại diện Bộ Tư lệnh Quân đội nhân dân Việt Nam và Bộ Tư lệnh quân đội Liên hiệp Pháp ký hiệp định ngừng bắn; hoàn tất rạng sáng 21/7.',
            locationName: 'Genève, Thụy Sĩ',
            role: 'Ký kết',
          },
          {
            id: 'gnv54-n4',
            year: '1954',
            dateLabel: '10/10/1954',
            title: 'Tiếp quản Thủ đô Hà Nội',
            description: 'Theo lộ trình 80 ngày, quân đội Pháp rút khỏi Hà Nội; chính quyền cách mạng tiếp quản thủ đô trong không khí trật tự, hòa bình.',
            locationName: 'Hà Nội',
            role: 'Thực thi',
          },
          {
            id: 'gnv54-n5',
            year: '1955',
            dateLabel: '16/5/1955',
            title: 'Hoàn tất rút quân khỏi miền Bắc',
            description: 'Đơn vị quân đội Pháp cuối cùng rời khỏi Hải Phòng và đảo Cát Bà, hoàn toàn giải phóng miền Bắc Việt Nam.',
            locationName: 'Hải Phòng',
            role: 'Hoàn tất tập kết',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showLocation: true,
          showRole: true,
        },
      ),

      headingBlock('gnv54-h-compare', 2, '3. Đối chiếu hai phương án đàm phán và giới hạn lịch sử'),
      comparisonTableBlock(
        'gnv54-compare',
        'So sánh mục tiêu ban đầu của Việt Nam Dân chủ Cộng hòa và kết quả Hiệp định Genève',
        'Đề xuất ban đầu (5/1954)',
        'Văn kiện ký kết (20/7/1954)',
        [
          {
            criteria: 'Giới tuyến tập kết quân sự',
            colA: 'Đề xuất phân vùng tạm thời quanh vĩ tuyến 13 (miền Nam Trung Bộ)',
            colB: 'Chốt tại vĩ tuyến 17 (sông Bến Hải, Quảng Trị)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Điểm thỏa hiệp quan trọng nhất trong phiên thương lượng cuối.',
          },
          {
            criteria: 'Thời hạn tổng tuyển cử thống nhất',
            colA: 'Tổ chức sớm trong vòng 6 tháng sau ngừng bắn',
            colB: 'Ấn định vào tháng 7/1956 (sau 2 năm)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Công nhận độc lập ba nước',
            colA: 'Yêu cầu công nhận đầy đủ độc lập, chủ quyền Việt Nam, Lào, Campuchia',
            colB: 'Được ghi nhận rõ trong Tuyên bố cuối cùng của hội nghị',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Cơ chế giám sát thực thi',
            colA: 'Ủy ban hỗn hợp hai bên kết hợp giám sát quốc tế trung lập',
            colB: 'Ủy ban Quốc tế Kiểm soát và Giám sát (Ấn Độ, Ba Lan, Canada)',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Ràng buộc pháp lý của các cường quốc',
            colA: 'Kỳ vọng toàn bộ các bên tham dự ký cam kết chung',
            colB: 'Hoa Kỳ và Quốc gia Việt Nam không ký Tuyên bố cuối cùng',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      sectionRow2Col(
        'gnv54-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('gnv54-char-pvd', {
            name: 'Phạm Văn Đồng',
            years: '1906 – 2000',
            role: 'Phó Thủ tướng, Bộ trưởng Ngoại giao, Trưởng đoàn đàm phán VNDCCH',
            summary:
              'Nhà ngoại giao và chính khách giàu kinh nghiệm, trực tiếp dẫn đầu phái đoàn Việt Nam Dân chủ Cộng hòa tại Hội nghị Genève 1954. Trong suốt 75 ngày đàm phán, ông kiên trì bảo vệ lập trường pháp lý về độc lập, chủ quyền và thống nhất đất nước.',
            avatarUrl: leaderImg.url,
          }),
        ],
        [
          quoteBlock(
            'gnv54-quote',
            'Nhân dân Việt Nam tha thiết yêu cầu hòa bình, độc lập, thống nhất và dân chủ. Hòa bình chỉ có thể vững bền trên cơ sở tôn trọng thực sự các quyền dân tộc cơ bản đó.',
            'Phạm Văn Đồng',
            'Diễn văn tại phiên họp bàn về Đông Dương, Hội nghị Genève (tháng 5/1954)',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      headingBlock('gnv54-h-impact', 2, '4. Ý nghĩa lịch sử và hệ quả đối với cục diện Việt Nam sau 1954'),
      calloutBlock(
        'gnv54-impact-callout',
        'Tác động hai mặt của thỏa thuận năm 1954',
        '<p>Hiệp định Genève đánh dấu thắng lợi to lớn về mặt pháp lý quốc tế của ngoại giao Việt Nam: lần đầu tiên kể từ thế kỷ XIX, các cường quốc thế giới chính thức công nhận quyền độc lập và chủ quyền lãnh thổ của Việt Nam. Miền Bắc được hoàn toàn giải phóng, trở thành hậu phương lớn để xây dựng kinh tế, giáo dục, y tế và củng cố lực lượng vũ trang hiện đại. Hiệp định đồng thời giáng một đòn quyết định vào hệ thống thuộc địa kiểu cũ của thực dân Pháp trên phạm vi toàn cầu.</p><p>Tuy nhiên, từ góc độ lịch sử khách quan, văn kiện này chưa phản ánh tương xứng toàn bộ ưu thế quân sự mà Việt Nam giành được trên chiến trường. Việc lùi giới tuyến ra vĩ tuyến 17 và kéo dài thời gian chờ tổng tuyển cử hai năm đã tạo điều kiện cho cục diện chính trị miền Nam đổi chiều nhanh chóng khi Hoa Kỳ từng bước thay thế Pháp hỗ trợ chính quyền Ngô Đình Diệm từ chối hiệp thương tổng tuyển cử năm 1956.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: mapImg.url,
            caption: 'Vĩ tuyến 17 (sông Bến Hải) — giới tuyến quân sự tạm thời theo Hiệp định Genève.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      faqBlock('gnv54-faq', 'Câu hỏi thường gặp về Hiệp định Genève 1954', [
        {
          id: 'gnv54-f1',
          question: 'Vĩ tuyến 17 có phải là biên giới chia đôi đất nước Việt Nam vĩnh viễn không?',
          answer:
            'Không. Điều 6 của Bản Tuyên bố cuối cùng tại Hội nghị Genève ghi rõ giới tuyến quân sự tạm thời ở vĩ tuyến 17 hoàn toàn không phải là biên giới chính trị hay lãnh thổ. Hai miền dự kiến sẽ được thống nhất qua cuộc tổng tuyển cử tự do vào tháng 7/1956.',
        },
        {
          id: 'gnv54-f2',
          question: 'Vì sao cuộc tổng tuyển cử tháng 7/1956 đã không diễn ra?',
          answer:
            'Với sự hậu thuẫn ngày càng tăng của Hoa Kỳ trong bối cảnh Chiến tranh Lạnh, chính quyền Việt Nam Cộng hòa do Tổng thống Ngô Đình Diệm đứng đầu tuyên bố không bị ràng buộc bởi Hiệp định Genève (vì chính quyền Quốc gia Việt Nam không ký văn kiện) và từ chối tham gia hiệp thương tổng tuyển cử với miền Bắc.',
        },
        {
          id: 'gnv54-f3',
          question: 'Ai là người trực tiếp ký Hiệp định đình chỉ chiến sự ở Việt Nam?',
          answer:
            'Về mặt kỹ thuật quân sự, văn kiện đình chỉ chiến sự tại Việt Nam được ký giữa Thứ trưởng Bộ Quốc phòng Tạ Quang Bửu (thay mặt Bộ Tư lệnh Quân đội nhân dân Việt Nam) và Chuẩn tướng Henri Delteil (thay mặt Bộ Tư lệnh quân đội Liên hiệp Pháp).',
        },
      ]),

      calloutBlock(
        'gnv54-expand',
        'Tư liệu mở rộng: Hoạt động của Ủy ban Quốc tế Kiểm soát và Giám sát (ICSC)',
        '<p>Để bảo đảm các điều khoản ngừng bắn, trao đổi tù binh, cấm tăng viện vũ khí và di chuyển dân cư diễn ra đúng lộ trình, Hội nghị Genève thành lập Ủy ban Quốc tế Kiểm soát và Giám sát gồm ba quốc gia: <strong>Ấn Độ</strong> (chủ tịch, đại diện nhóm trung lập), <strong>Ba Lan</strong> (đại diện khối xã hội chủ nghĩa) và <strong>Canada</strong> (đại diện khối phương Tây). Dù gặp nhiều hạn chế về quyền cưỡng chế thực thi và khác biệt quan điểm chính trị giữa các thành viên, Ủy ban đã ghi nhận nhiều báo cáo tư liệu quan trọng về giai đoạn chuyển tiếp 1954 – 1956 tại hai miền Việt Nam.</p><p>Tại Việt Nam, sông Bến Hải và cầu Hiền Lương (tỉnh Quảng Trị) trở thành biểu tượng trực quan của giai đoạn đất nước tạm thời bị chia cắt hơn hai thập kỷ trước khi thống nhất vào năm 1975 – 1976.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      textBlock(
        'gnv54-closing',
        '<p>Nhìn từ độ lùi hơn bảy thập kỷ, Hiệp định Genève ngày 20/7/1954 để lại nhiều bài học sâu sắc cho nền ngoại giao Việt Nam hiện đại: độc lập dân tộc phải luôn gắn liền với thực lực trên thực địa, hiểu rõ bàn cờ chiến lược của các cường quốc, giữ vững tính chủ động trong đàm phán đa phương và kiên trì bảo vệ cơ sở pháp lý quốc tế. Chính từ nền tảng miền Bắc hòa bình sau năm 1954 và kinh nghiệm rút ra tại Genève, Việt Nam đã bước vào giai đoạn lịch sử tiếp theo với sự chuẩn bị toàn diện hơn cả về ngoại giao lẫn quốc phòng, tiến tới Hiệp định Paris năm 1973 và ngày thống nhất đất nước.</p>',
      ),

      quizBlock(
        'gnv54-quiz',
        'Theo Bản Tuyên bố cuối cùng của Hiệp định Genève (20/7/1954), giới tuyến quân sự tại vĩ tuyến 17 có tính chất như thế nào?',
        [
          {
            id: 'o1',
            text: 'Chỉ là giới tuyến quân sự tạm thời, không được coi là biên giới chính trị hay lãnh thổ',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Là biên giới quốc tế cố định được hai miền thỏa thuận vĩnh viễn',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Là khu vực thuộc quyền quản lý hành chính trực tiếp của Liên Hợp Quốc trong 50 năm',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Là tuyến phân định chủ quyền biển đảo giữa Việt Nam và các nước láng giềng',
            isCorrect: false,
          },
        ],
        'Điều 6 của Bản Tuyên bố cuối cùng xác định rõ giới tuyến ở vĩ tuyến 17 chỉ mang tính tạm thời phục vụ việc tập kết lực lượng và hoàn toàn không phải là biên giới chính trị hay lãnh thổ.',
      ),
    ],
  };
}

function buildDongKhoiArticle(imgs: VerifiedImageEntry[]): FlagshipArticleInput {
  const cover = imgAt(imgs, 0);
  const photo1 = imgAt(imgs, 1);
  const photo2 = imgAt(imgs, 2);
  const leaderImg = imgAt(imgs, 3);

  return {
    slug: 'phong-trao-dong-khoi-1959-1960',
    title: 'Phong trào Đồng Khởi (1959 – 1960): Bước chuyển từ thế giữ gìn lực lượng sang thế tiến công ở miền Nam',
    summary:
      'Bùng nổ mạnh mẽ sau Nghị quyết Trung ương 15 (1959) và đạt đỉnh cao tại Bến Tre ngày 17/1/1960, phong trào Đồng Khởi đã làm lung lay tận gốc bộ máy cai trị cơ sở ở nhiều vùng nông thôn miền Nam, dẫn tới sự ra đời của Mặt trận Dân tộc Giải phóng miền Nam Việt Nam (20/12/1960) và làm phá sản bước đầu chiến lược can thiệp gián tiếp của Hoa Kỳ.',
    categorySlug: 'khoi-nghia-cach-mang',
    topicSlug: 'xay-dung-mien-bac-dong-khoi-1954-1965',
    dateText: '1959 – 1960',
    startYear: 1959,
    endYear: 1960,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Đồng Khởi Bến Tre 1960',
        'Đội quân tóc dài',
        'Nghị quyết 15 năm 1959',
        'Khởi nghĩa nông thôn miền Nam',
      ],
      sources: [
        'Viện Sử học, Lịch sử Việt Nam – Tập 12: Từ năm 1954 đến năm 1965, NXB Khoa học Xã hội.',
        'Nguyễn Thị Định, Không còn đường nào khác (Hồi ký lịch sử), NXB Phụ nữ.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      headingBlock('dk60-h-context', 2, '1. Tình thế miền Nam giai đoạn 1954 – 1959 và Luật 10/59'),
      sectionRowWrap(
        'dk60-wrap-right',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('dk60-single-cover', {
            url: cover.url,
            title: cover.title,
            caption: cover.caption,
            credit: cover.credit,
            yearLabel: cover.yearLabel,
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'dk60-context-text',
            '<p>Sau khi Hiệp định Genève có hiệu lực vào tháng 7/1954, trong khi miền Bắc bước vào thời kỳ khôi phục kinh tế và cải tạo xã hội, tình hình miền Nam diễn biến hết sức căng thẳng. Với sự hỗ trợ tài chính, quân sự và cố vấn từ Hoa Kỳ, chính quyền <strong>Ngô Đình Diệm</strong> từng bước gạt bỏ ảnh hưởng của Pháp, thiết lập chế độ Việt Nam Cộng hòa (tháng 10/1955) và từ chối tổ chức tổng tuyển cử thống nhất đất nước vào tháng 7/1956.</p><p>Để củng cố quyền kiểm soát đối với vùng nông thôn rộng lớn, chính quyền Sài Gòn triển khai chiến dịch mang tên <strong>“tố cộng, diệt cộng”</strong> trên quy mô lớn, kết hợp với việc dồn dân lập các khu trù mật nhằm cắt đứt mối liên hệ giữa người dân nông thôn với các cơ sở cách mạng cũ còn ở lại. Trong giai đoạn 1954 – 1958, do kiên trì đường lối đấu tranh chính trị hòa bình đòi thi hành Hiệp định Genève, nhiều tổ chức cơ sở của phong trào cách mạng tại miền Nam bị tổn thất nghiêm trọng.</p><p>Căng thẳng xã hội bị đẩy lên đỉnh điểm vào tháng <strong>5/1959</strong> khi chính quyền Sài Gòn ban hành <strong>Luật 10/59</strong>, cho phép thiết lập các tòa án quân sự đặc biệt có quyền xét xử lưu động và tuyên các mức án nặng nề đối với những người bị tình nghi tham gia hoạt động chống đối. Chính sách trấn áp gay gắt này làm suy giảm nghiêm trọng không gian đấu tranh pháp lý ôn hòa và thúc đẩy yêu cầu bức thiết của quần chúng nông thôn phải tìm phương thức tự vệ và giành quyền làm chủ mới.</p><p>Đáp ứng đòi hỏi thực tiễn từ chiến trường, vào tháng <strong>1/1959</strong>, Hội nghị lần thứ 15 Ban Chấp hành Trung ương Đảng Lao động Việt Nam họp tại Hà Nội (nghị quyết chính thức ban hành tháng 5/1959). Nghị quyết khẳng định con đường phát triển cơ bản của cách mạng miền Nam là <strong>khởi nghĩa giành chính quyền về tay nhân dân</strong>, lấy sức mạnh đấu tranh chính trị của quần chúng làm chủ yếu, đồng thời kết hợp chặt chẽ với lực lượng vũ trang tự vệ để đánh đổ ách cai trị ở cơ sở.</p>',
          ),
        ],
        40,
      ),

      sectionRow2Col(
        'dk60-media-lead',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          galleryBlock('dk60-strip', {
            title: 'Dải tư liệu: Phong trào Đồng Khởi và đất Bến Tre',
            layout: MediaDisplayLayout.STRIP,
            frameStyle: ImageFrameStyle.ARCHIVE,
            caption: 'Hình ảnh tư liệu về phong trào Đồng Khởi tại Bến Tre (1960), di tích Định Thủy và sự ra đời của Mặt trận Dân tộc Giải phóng.',
            items: toGalleryItems('dk60-strip', imgs.slice(0, Math.min(4, imgs.length))),
          }),
        ],
        [
          calloutBlock(
            'dk60-quick-stats',
            'Những con số tiêu biểu (1960)',
            '<ul><li><strong>Điểm bùng phát đỉnh cao:</strong> Huyện Mỏ Cày, Bến Tre (17/1/1960)</li><li><strong>Ba xã mở màn:</strong> Định Thủy, Phước Hiệp, Bình Khánh</li><li><strong>Nét sáng tạo nổi bật:</strong> Đội quân tóc dài (phụ nữ đấu tranh trực diện)</li><li><strong>Kết quả cuối 1960:</strong> Hơn 1.300/2.627 xã ở Nam Bộ giành quyền làm chủ ở các mức độ khác nhau</li><li><strong>Tổ chức thống nhất:</strong> Mặt trận Dân tộc Giải phóng miền Nam (20/12/1960)</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE },
      ),

      headingBlock('dk60-h-timeline', 2, '2. Diễn biến từ các cuộc nổi dậy lẻ tẻ đến cao trào toàn miền Nam'),
      timelineBlock(
        'dk60-timeline',
        'Các chặng phát triển của phong trào Đồng Khởi (1959 – 1960)',
        'Từ những tiếng súng tự vệ đầu tiên ở miền núi đến làn sóng nổi dậy rộng khắp đồng bằng sông Cửu Long.',
        [
          {
            id: 'dk60-n1',
            year: '1959',
            dateLabel: 'Tháng 2/1959',
            title: 'Cuộc nổi dậy tại Bác Ái (Ninh Thuận)',
            description: 'Đồng bào dân tộc Raglai tại huyện miền núi Bác Ái đồng loạt phá bỏ các khu dồn dân, mở đầu cho xu thế đấu tranh kết hợp tự vệ vũ trang.',
            locationName: 'Bác Ái, Ninh Thuận',
            role: 'Khởi đầu sớm',
            thumbnailUrl: photo1.url,
            mediaCaption: 'Địa bàn miền núi Nam Trung Bộ và Tây Nguyên tham gia nổi dậy sớm.',
            detailContent:
              '<p>Các cuộc nổi dậy ở vùng đồng bào dân tộc thiểu số tận dụng địa hình rừng núi hiểm trở để bảo vệ buôn làng và từ chối chính sách dồn dân cưỡng bức, tạo tiếng vang lớn khắp khu vực Khu 5.</p>',
          },
          {
            id: 'dk60-n2',
            year: '1959',
            dateLabel: 'Tháng 8/1959',
            title: 'Khởi nghĩa Trà Bồng (Quảng Ngãi)',
            description: 'Hàng nghìn đồng bào Cor và người Kinh vùng Trà Bồng nổi dậy phản đối bầu cử cưỡng ép, vô hiệu hóa bộ máy hành chính cơ sở tại nhiều xã vùng cao.',
            locationName: 'Trà Bồng, Quảng Ngãi',
            role: 'Tiền đề trực tiếp',
            thumbnailUrl: photo2.url,
            mediaCaption: 'Làn sóng đấu tranh lan mạnh dọc dãy Trường Sơn và ven biển miền Trung.',
            detailContent:
              '<p>Cuộc nổi dậy Trà Bồng cho thấy sự kết hợp chặt chẽ giữa quần chúng đông đảo với lực lượng tự vệ địa phương có thể làm tan rã nhanh chóng bộ máy kiểm soát tại cơ sở khi thiếu sự hỗ trợ kịp thời của quân chủ lực.</p>',
          },
          {
            id: 'dk60-n3',
            year: '1960',
            dateLabel: '17/1/1960',
            title: 'Bến Tre Đồng Khởi — đỉnh cao phong trào',
            description: 'Dưới sự lãnh đạo của Tỉnh ủy Bến Tre và bà Nguyễn Thị Định, nhân dân ba xã Định Thủy, Phước Hiệp, Bình Khánh (huyện Mỏ Cày) đồng loạt nổi dậy bằng “mũi giáp công” chính trị – vũ trang – binh vận.',
            locationName: 'Mỏ Cày, Bến Tre',
            role: 'Đỉnh cao lịch sử',
            thumbnailUrl: cover.url,
            mediaCaption: 'Bến Tre được xem là quê hương tiêu biểu của cao trào Đồng Khởi 1960.',
            detailContent:
              '<p>Chỉ trong vòng một tuần sau ngày 17/1/1960, phong trào lan ra toàn huyện Mỏ Cày và các huyện Giồng Trôm, Châu Thành, Ba Tri, Thạnh Phú. Hàng nghìn phụ nữ tay không kéo vào thị trấn đối thoại trực diện với chính quyền địa phương, hình thành nên danh xưng lịch sử “Đội quân tóc dài”.</p>',
          },
          {
            id: 'dk60-n4',
            year: '1960',
            dateLabel: '20/12/1960',
            title: 'Thành lập Mặt trận Dân tộc Giải phóng miền Nam Việt Nam',
            description: 'Từ vùng giải phóng ngày càng mở rộng, Đại hội đại biểu nhân dân miền Nam họp tại Tây Ninh đã thành lập Mặt trận Dân tộc Giải phóng do Luật sư Nguyễn Hữu Thọ làm Chủ tịch.',
            locationName: 'Tân Lập, Châu Thành, Tây Ninh',
            role: 'Kết tinh tổ chức',
            thumbnailUrl: leaderImg.url,
            mediaCaption: 'Sự ra đời của Mặt trận tạo ngọn cờ tập hợp rộng rãi các tầng lớp nhân dân miền Nam.',
            detailContent:
              '<p>Cương lĩnh 10 điểm của Mặt trận kêu gọi đoàn kết mọi tầng lớp xã hội, tôn giáo và dân tộc không phân biệt chính kiến nhằm hướng tới hòa bình, độc lập, dân chủ, trung lập và tiến tới hòa bình thống nhất Tổ quốc.</p>',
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

      headingBlock('dk60-h-methods', 2, '3. Ba mũi giáp công — nét đặc sắc về phương thức tổ chức'),
      sectionRow3Col(
        'dk60-3col',
        [
          calloutBlock(
            'dk60-m1',
            'Mũi Chính trị',
            '<p>Huy động hàng nghìn người dân — chủ lực là phụ nữ thuộc <strong>“Đội quân tóc dài”</strong> — biểu tình trực diện, đưa yêu sách hợp pháp đòi chấm dứt càn quét, giữ nguyên xóm làng và giải tán khu trù mật.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'dk60-m2',
            'Mũi Vũ trang',
            '<p>Các đội tự vệ nhỏ gọn với trang bị ban đầu thô sơ kết hợp nghi binh tâm lý (tạo tiếng nổ giả bằng ống tre, bẹ dừa) để hỗ trợ quần chúng vô hiệu hóa các đồn bốt nhỏ và bảo vệ vùng mới giải phóng.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'dk60-m3',
            'Mũi Binh vận',
            '<p>Phát huy tình làng nghĩa xóm và mối quan hệ gia đình để vận động binh lính địa phương bỏ ngũ, quay về với gia đình hoặc hạn chế nổ súng vào dân, làm suy yếu nội bộ đối phương mà không cần đối đầu quy mô lớn.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      sectionRow2Col(
        'dk60-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('dk60-char-ntd', {
            name: 'Nguyễn Thị Định',
            years: '1920 – 1992',
            role: 'Nhà lãnh đạo tiêu biểu của Đồng Khởi Bến Tre, nữ Thiếu tướng đầu tiên của QĐNDVN',
            summary:
              'Sinh ra tại Lương Hòa, Giồng Trôm (Bến Tre), bà là người trực tiếp tiếp thu Nghị quyết 15 và tổ chức cuộc nổi dậy tháng 1/1960 tại Mỏ Cày. Hình ảnh “Đội quân tóc dài” do bà xây dựng trở thành biểu tượng độc đáo về vai trò của phụ nữ Việt Nam trong lịch sử hiện đại.',
            avatarUrl: leaderImg.url,
          }),
        ],
        [
          quoteBlock(
            'dk60-quote',
            'Chúng tôi không có vũ khí hiện đại trong tay, nhưng chúng tôi có sức mạnh của hàng vạn trái tim đồng lòng và lẽ phải đứng về phía nhân dân.',
            'Nguyễn Thị Định',
            'Không còn đường nào khác (Hồi ký về những ngày Đồng Khởi ở Bến Tre năm 1960)',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'dk60-impact',
        'Ý nghĩa bước ngoặt đối với cục diện chiến tranh Việt Nam',
        '<p>Phong trào Đồng Khởi 1959 – 1960 đánh dấu sự thay đổi căn bản về chất của phong trào cách mạng miền Nam: chuyển từ thế <em>giữ gìn lực lượng và chịu đựng tổn thất</em> sang thế <em>tiến công chủ động</em>. Ở nhiều vùng nông thôn Nam Bộ, Tây Nguyên và Khu 5, hệ thống chính quyền tự quản được thiết lập, ruộng đất được phân phối lại cho nông dân nghèo, tạo ra cơ sở hậu phương tại chỗ quan trọng cho những năm tháng kháng chiến tiếp theo.</p><p>Trên bình diện đối ngoại và chiến lược, Đồng Khởi chứng minh hình thức thống trị gián tiếp thông qua chính quyền đơn phương và viện trợ cố vấn của Hoa Kỳ đã thất bại. Sang năm 1961, chính quyền Tổng thống John F. Kennedy buộc phải điều chỉnh chiến lược sang mô hình mới gọi là <strong>“Chiến tranh đặc biệt”</strong> (1961 – 1965).</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: photo1.url,
            caption: 'Bản đồ lan rộng của phong trào nổi dậy nông thôn miền Nam 1959 – 1960.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      faqBlock('dk60-faq', 'Câu hỏi thường gặp về phong trào Đồng Khởi', [
        {
          id: 'dk60-f1',
          question: 'Vì sao Nghị quyết Trung ương 15 (1959) có vai trò quyết định đối với Đồng Khởi?',
          answer:
            'Trước năm 1959, phong trào ở miền Nam chỉ giới hạn trong đấu tranh chính trị hợp pháp nên gặp bế tắc trước Luật 10/59. Nghị quyết 15 chính thức cho phép kết hợp đấu tranh chính trị với tự vệ vũ trang nhằm giành chính quyền cơ sở, tháo gỡ nút thắt chiến lược và tạo cơ sở thống nhất để quần chúng đồng loạt nổi dậy.',
        },
        {
          id: 'dk60-f2',
          question: 'Thuật ngữ “Đội quân tóc dài” bắt nguồn từ đâu?',
          answer:
            'Danh xưng này xuất hiện trong đợt Đồng Khởi tháng 1/1960 tại huyện Mỏ Cày (Bến Tre), khi hàng nghìn phụ nữ mặc bà ba đen chèo xuồng kéo lên quận lỵ đấu tranh chính trị trực diện để buộc đối phương rút quân càn quét khỏi các xã Định Thủy, Phước Hiệp, Bình Khánh.',
        },
      ]),

      calloutBlock(
        'dk60-expand',
        'Tư liệu mở rộng: Vai trò của tuyến chi viện Bắc – Nam bắt đầu hình thành từ 1959',
        '<p>Song song với quyết định ban hành Nghị quyết 15, tháng <strong>5/1959</strong> Trung ương thành lập <strong>Đoàn 559</strong> để mở tuyến đường vận tải bộ chiến lược dọc dãy Trường Sơn (đường Hồ Chí Minh), và tháng <strong>7/1959</strong> thành lập <strong>Đoàn 759</strong> (tiền thân đường Hồ Chí Minh trên biển). Sự phối hợp giữa lực lượng tại chỗ từ phong trào Đồng Khởi và tuyến chi viện chiến lược từ hậu phương miền Bắc đã tạo nên thế trận liên hoàn không thể chia cắt trong giai đoạn 1961 – 1975.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      textBlock(
        'dk60-closing',
        '<p>Từ những xóm ấp ven sông Hàm Luông và đại ngàn Trường Sơn, phong trào Đồng Khởi 1959 – 1960 đã chứng minh khả năng tổ chức linh hoạt của quần chúng khi đối diện hoàn cảnh ngặt nghèo. Di sản lớn nhất mà phong trào để lại là mô hình kết hợp sáng tạo giữa chính trị, binh vận và tự vệ vũ trang cùng sự hình thành Mặt trận Dân tộc Giải phóng miền Nam Việt Nam — nhân tố trực tiếp định hình bàn cờ quân sự và ngoại giao của cuộc chiến tranh Việt Nam trong suốt thập niên 1960.</p>',
      ),

      quizBlock(
        'dk60-quiz',
        'Kết quả tổ chức chính trị trực tiếp và nổi bật nhất từ thắng lợi của phong trào Đồng Khởi (1959 – 1960) là gì?',
        [
          {
            id: 'o1',
            text: 'Thành lập Mặt trận Dân tộc Giải phóng miền Nam Việt Nam ngày 20/12/1960',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Ký kết Hiệp định đình chiến tại Genève ngay trong năm 1960',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Hoàn tất Tổng tuyển cử thống nhất hai miền vào tháng 7/1960',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Mỹ rút toàn bộ lực lượng cố vấn khỏi miền Nam Việt Nam',
            isCorrect: false,
          },
        ],
        'Từ vùng giải phóng mở rộng sau Đồng Khởi, ngày 20/12/1960 Mặt trận Dân tộc Giải phóng miền Nam Việt Nam chính thức được thành lập tại Tây Ninh nhằm tập hợp rộng rãi các tầng lớp nhân dân.',
      ),
    ],
  };
}

function buildTet1968Article(imgs: VerifiedImageEntry[]): FlagshipArticleInput {
  const cover = imgAt(imgs, 0);
  const photo1 = imgAt(imgs, 1);
  const photo2 = imgAt(imgs, 2);
  const photo3 = imgAt(imgs, 3);

  return {
    slug: 'tong-tien-cong-tet-mau-than-1968',
    title: 'Tổng tiến công và nổi dậy Tết Mậu Thân (Xuân 1968): Bước ngoặt làm thay đổi chiến lược chiến tranh tại Việt Nam',
    summary:
      'Diễn ra đồng loạt trên khắp các đô thị và căn cứ trọng yếu của miền Nam vào dịp Tết Mậu Thân năm 1968, cuộc Tổng tiến công và nổi dậy tuy gặp tổn thất lớn về quân sự nhưng đã tạo ra cú sốc chính trị – tâm lý sâu sắc tại Hoa Kỳ, buộc Washington ngừng ném bom hạn chế miền Bắc, ngồi vào bàn đàm phán Paris và từ bỏ chiến lược “Chiến tranh cục bộ”.',
    categorySlug: 'chien-dich-tran-danh',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    dateText: 'Xuân 1968',
    startYear: 1968,
    endYear: 1968,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Sự kiện Tết Mậu Thân 1968',
        'Xuân Mậu Thân 1968',
        'Tet Offensive 1968',
      ],
      sources: [
        'Viện Lịch sử Quân sự Việt Nam, Lịch sử kháng chiến chống Mỹ, cứu nước 1954–1975 (Tập V), NXB Chính trị Quốc gia.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
        'George C. Herring, America’s Longest War: The United States and Vietnam 1950–1975, McGraw-Hill.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'tmt68-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'tmt68-profile',
            'Tổng quan chiến lược',
            '<ul><li><strong>Thời gian:</strong> Ba đợt trong năm 1968 (đỉnh điểm đêm 30 rạng sáng 31/1/1968)</li><li><strong>Phạm vi:</strong> Hầu hết tỉnh lỵ, thành phố lớn và căn cứ quân sự miền Nam</li><li><strong>Bối cảnh Mỹ:</strong> Hơn 500.000 quân Mỹ trực tiếp tham chiến</li><li><strong>Hệ quả ngoại giao:</strong> Khai mạc Hội nghị Paris (13/5/1968)</li><li><strong>Ý nghĩa bước ngoặt:</strong> Phá sản chiến lược “Chiến tranh cục bộ”</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'tmt68-lead',
            '<p>Đến cuối năm 1967, chiến tranh Việt Nam đã leo thang tới một trong những nấc thang căng thẳng nhất của thế kỷ XX. Dưới chiến lược <strong>“Chiến tranh cục bộ”</strong>, Hoa Kỳ huy động hơn nửa triệu quân viễn chinh cùng ưu thế vượt trội về không quân, hải quân và hỏa lực cơ giới tham chiến trực tiếp tại miền Nam, đồng thời tiến hành chiến tranh phá hoại bằng không quân ra miền Bắc.</p><p>Chính trong bối cảnh dư luận Mỹ đang được trấn an bằng những tuyên bố lạc quan về việc “cuộc chiến sắp đi đến hồi kết”, cuộc <strong>Tổng tiến công và nổi dậy Tết Mậu Thân năm 1968</strong> bất ngờ nổ ra đúng vào thời khắc giao thừa, làm thay đổi căn bản cách nhìn nhận của cả chính giới Hoa Kỳ lẫn cộng đồng quốc tế về cục diện chiến tranh Đông Dương.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('tmt68-h-context', 2, '1. Bối cảnh “Chiến tranh cục bộ” và yếu tố bất ngờ chiến lược'),
      sectionRowWrap(
        'tmt68-wrap-left',
        RowLayoutMode.WRAP_LEFT,
        [
          singleImageBlock('tmt68-single', {
            url: cover.url,
            title: cover.title,
            caption: cover.caption,
            credit: cover.credit,
            yearLabel: cover.yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'tmt68-context-text',
            '<p>Trong hai mùa khô 1965 – 1966 và 1966 – 1967, Bộ Chỉ huy quân sự Hoa Kỳ tại Sài Gòn (MACV) do Đại tướng <strong>William Westmoreland</strong> đứng đầu liên tiếp mở các cuộc hành quân quy mô lớn với chiến lược “tìm và diệt”. Tuy nhiên, mặc dù có ưu thế lớn về trang bị, lực lượng viễn chinh không đạt được mục tiêu làm suy sụp sức kháng cự của đối phương mà phải sa lầy trên một chiến trường trải rộng từ rừng núi Tây Nguyên đến đồng bằng sông Cửu Long.</p><p>Cuối năm 1967, nhằm tìm kiếm một đòn đánh có tính chất bước ngoặt trong năm bầu cử Tổng thống Mỹ (1968), Hội nghị lần thứ 14 Ban Chấp hành Trung ương Đảng Lao động Việt Nam thông qua quyết định chuyển chiến tranh vào tận hang ổ trung tâm của đối phương tại các đô thị miền Nam. Kế hoạch tận dụng ba yếu tố then chốt: <strong>thời điểm</strong> hưu chiến truyền thống dịp Tết Nguyên đán, <strong>địa điểm</strong> là các trung tâm chính trị – hành chính vốn được xem là an toàn tuyệt đối, và <strong>nghi binh chiến lược</strong> bằng việc thu hút sự chú ý của quân Mỹ vào vùng biên giới phía Bắc như căn cứ Khe Sanh (Quảng Trị).</p><p>Trước giờ nổ súng, hàng loạt vũ khí, hậu cần và lực lượng biệt động đô thị được bí mật vận chuyển, ẩn giấu an toàn ngay giữa lòng Sài Gòn, Huế, Đà Nẵng và nhiều thị xã lớn. Trong khi đó, Bộ Chỉ huy Mỹ vẫn tập trung phần lớn quân cơ động và máy bay ném bom chiến lược về khu vực Khe Sanh, tin rằng đối phương không đủ năng lực tổ chức tấn công đồng loạt vào hệ thống đô thị trên toàn miền Nam.</p>',
          ),
        ],
        40,
      ),

      galleryBlock('tmt68-grid', {
        title: 'Bộ sưu tập tư liệu: Sự kiện Tết Mậu Thân (1968)',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Hình ảnh tư liệu quốc tế và Việt Nam phản ánh quy mô của cuộc Tổng tiến công Xuân 1968 cùng làn sóng phản đối chiến tranh tại Hoa Kỳ.',
        items: toGalleryItems('tmt68', imgs.slice(0, Math.min(4, imgs.length))),
      }),

      headingBlock('tmt68-h-timeline', 2, '2. Diễn biến ba đợt tiến công và bước ngoặt tại Washington'),
      timelineBlock(
        'tmt68-timeline',
        'Trục thời gian năm 1968: Từ đêm giao thừa đến bàn đàm phán Paris',
        'Sự gắn kết trực tiếp giữa diễn biến thực địa tại miền Nam và chuyển biến chính trị tại Hoa Kỳ.',
        [
          {
            id: 'tmt68-n1',
            year: '1968',
            dateLabel: '30 – 31/1/1968',
            title: 'Đợt 1: Đồng loạt nổ súng toàn miền Nam',
            description: 'Gần như đồng thời tại hơn 40 tỉnh lỵ, thành phố lớn và nhiều căn cứ không quân; các mục tiêu biểu tượng tại Sài Gòn (khu vực Đại sứ quán Mỹ, Đài Phát thanh, Dinh Độc Lập) và cố đô Huế trở thành tâm điểm.',
            locationName: 'Sài Gòn, Huế & hơn 40 đô thị',
            role: 'Đợt 1',
            thumbnailUrl: photo1.url,
          },
          {
            id: 'tmt68-n2',
            year: '1968',
            dateLabel: '31/3/1968',
            title: 'Tổng thống L. B. Johnson tuyên bố xuống thang',
            description: 'Trước cú sốc dư luận Mỹ và đề nghị tăng thêm 206.000 quân từ MACV, Tổng thống Johnson tuyên bố ngừng ném bom hạn chế miền Bắc (từ vĩ tuyến 20 trở ra), từ chối tái tranh cử và đề nghị đàm phán.',
            locationName: 'Nhà Trắng, Washington D.C.',
            role: 'Bước ngoặt chính trị',
            thumbnailUrl: photo2.url,
          },
          {
            id: 'tmt68-n3',
            year: '1968',
            dateLabel: 'Tháng 5/1968',
            title: 'Khai mạc Hội nghị Paris & Đợt tiến công thứ 2',
            description: 'Ngày 13/5/1968, phái đoàn Việt Nam Dân chủ Cộng hòa và Hoa Kỳ bắt đầu tiếp xúc chính thức tại Paris; song song đó, các hoạt động quân sự đợt 2 diễn ra ở nhiều mặt trận nhằm duy trì sức ép chiến lược.',
            locationName: 'Paris & Miền Nam Việt Nam',
            role: 'Đợt 2 & Ngoại giao',
            thumbnailUrl: photo3.url,
          },
          {
            id: 'tmt68-n4',
            year: '1968',
            dateLabel: '8 – 11/1968',
            title: 'Đợt 3 & Mỹ ngừng hoàn toàn ném bom miền Bắc',
            description: 'Sau đợt hoạt động thứ 3 (tháng 8/1968), ngày 1/11/1968 Tổng thống Johnson chính thức ra lệnh chấm dứt toàn bộ các cuộc ném bom, bắn phá lãnh thổ miền Bắc Việt Nam.',
            locationName: 'Toàn miền Bắc Việt Nam',
            role: 'Chuyển hướng chiến lược',
            thumbnailUrl: cover.url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      headingBlock('tmt68-h-assess', 2, '3. Đánh giá đa chiều: Góc độ quân sự, chính trị và xã hội'),
      sectionRow3Col(
        'tmt68-3col',
        [
          calloutBlock(
            'tmt68-a1',
            'Góc độ quân sự',
            '<p>Do yếu tố bất ngờ chỉ duy trì được ở giai đoạn đầu và sự chênh lệch lớn về hỏa lực, lực lượng cách mạng không giữ được các đô thị lâu dài và chịu tổn thất nghiêm trọng về nhân lực, đặc biệt là trong các đợt tiến công tháng 5 và tháng 8/1968.</p>',
            CalloutVariant.WARNING,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'tmt68-a2',
            'Góc độ chính trị – tâm lý',
            '<p>Tác động truyền hình trực tiếp ngay vào phòng khách của hàng chục triệu gia đình Mỹ đã đập tan hình ảnh lạc quan về một chiến thắng cận kề. Tỷ lệ ủng hộ chiến tranh của công chúng Mỹ sụt giảm mạnh, tạo sức ép quyết định lên Nhà Trắng.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'tmt68-a3',
            'Hệ quả nhân đạo & đô thị',
            '<p>Giao tranh diễn ra ngay tại các khu dân cư đông đúc — đặc biệt kéo dài nhiều tuần ở Huế — đã gây ra những tổn thất nặng nề cho thường dân, làm hư hại nhiều di sản văn hóa, kiến trúc cổ và để lại ký ức đau thương cần nhìn nhận khách quan.</p>',
            CalloutVariant.NEUTRAL,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      comparisonTableBlock(
        'tmt68-compare',
        'Sự chuyển dịch cục diện trước và sau Tết Mậu Thân 1968',
        'Trước Tết Mậu Thân (1965 – 1967)',
        'Sau Tết Mậu Thân (1968 – 1969)',
        [
          {
            criteria: 'Chiến lược của Hoa Kỳ',
            colA: 'Leo thang “Chiến tranh cục bộ”, mở rộng quân viễn chinh',
            colB: 'Xuống thang, chấp nhận rút dần quân Mỹ theo “Việt Nam hóa chiến tranh”',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Đánh phá miền Bắc',
            colA: 'Oanh tạc quy mô lớn các hạ tầng giao thông và công nghiệp',
            colB: 'Ngừng ném bom hạn chế (31/3/1968), ngừng hoàn toàn (1/11/1968)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mặt trận ngoại giao',
            colA: 'Chưa có kênh đàm phán chính thức giữa các bên chủ chốt',
            colB: 'Khai mạc Hội nghị Paris (13/5/1968), mở mặt trận “vừa đánh, vừa đàm”',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Dư luận và nội bộ Hoa Kỳ',
            colA: 'Chính quyền còn duy trì được sự đồng thuận tương đối ở Quốc hội',
            colB: 'Chia rẽ sâu sắc; phong trào phản chiến lan rộng khắp nước Mỹ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tương quan hậu phương',
            colA: 'Hậu phương miền Bắc chịu sức ép phòng không liên tục',
            colB: 'Có điều kiện khôi phục hạ tầng và tổ chức lại chi viện chiến lược',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      calloutBlock(
        'tmt68-media-callout',
        'Truyền thông và bước ngoặt niềm tin tại Hoa Kỳ',
        '<p>Nhiều nhà sử học quốc tế xem Tết Mậu Thân năm 1968 là <em>“cuộc chiến tranh trên màn ảnh truyền hình”</em> tiêu biểu nhất thế kỷ XX. Hình ảnh các ký giả truyền hình phát sóng trực tiếp từ Sài Gòn và Huế khiến công chúng Mỹ nhận thấy sự mâu thuẫn rõ rệt giữa báo cáo của giới chỉ huy quân sự với thực tế trên chiến trường. Khi nhà báo uy tín <strong>Walter Cronkite</strong> nhận định chiến tranh đã rơi vào thế bế tắc vào cuối tháng 2/1968, Tổng thống Johnson được ghi nhận đã thừa nhận nếu mất sự tin cậy của giới truyền thông chủ lưu thì chính quyền cũng mất nền tảng ủng hộ của cử tri.</p>',
        CalloutVariant.INFO,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: photo2.url,
            caption: 'Sự kiện Xuân 1968 tạo làn sóng phản chiến và tranh luận sâu rộng trong xã hội Mỹ.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      quoteBlock(
        'tmt68-quote',
        'Hơn bao giờ hết, dường như chắc chắn rằng kinh nghiệm đẫm máu tại Việt Nam sẽ chỉ kết thúc bằng một thế bế tắc. Lối thoát hợp lý duy nhất là đàm phán như những người có trách nhiệm.',
        'Walter Cronkite',
        'Bản tin thời sự đặc biệt trên đài CBS (Hoa Kỳ), ngày 27/2/1968',
      ),

      calloutBlock(
        'tmt68-expand',
        'Tư liệu mở rộng: Vì sao hai đợt tiến công tháng 5 và tháng 8/1968 gây nhiều tranh luận?',
        '<p>Các nhà nghiên cứu lịch sử quân sự đều thống nhất đánh giá Đợt 1 (tháng 1 – 2/1968) đạt được cú sốc chiến lược và ngoại giao vượt xa dự tính ban đầu. Ngược lại, việc tiếp tục phát động Đợt 2 (tháng 5/1968) và Đợt 3 (tháng 8/1968) khi yếu tố bất ngờ không còn nữa và đối phương đã củng cố chặt chẽ hệ thống phòng thủ đô thị đã dẫn tới tiêu hao lớn lực lượng chủ lực và cơ sở cách mạng tại chỗ. Thực tế này đặt ra yêu cầu cấp bách cho giai đoạn 1969 – 1971 phải nhanh chóng xây dựng lại lực lượng, giữ vững vùng căn cứ nông thôn và kết hợp chặt chẽ hơn với mặt trận ngoại giao tại Paris.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('tmt68-faq', 'Câu hỏi thường gặp về Tết Mậu Thân 1968', [
        {
          id: 'tmt68-f1',
          question: 'Vì sao Tết Mậu Thân 1968 được gọi là bước ngoặt chiến lược dù không giữ được các đô thị?',
          answer:
            'Vì mục tiêu đạt được vượt ra ngoài phạm vi kiểm soát địa bàn ngắn hạn: sự kiện đã phá vỡ hoàn toàn luận điểm “thắng lợi gần kề” của chính quyền Mỹ, buộc Tổng thống Johnson tuyên bố ngừng ném bom hạn chế, từ bỏ tranh cử và chấp nhận mở bàn đàm phán hòa bình tại Paris.',
        },
        {
          id: 'tmt68-f2',
          question: 'Khe Sanh có vai trò gì trong kế hoạch Xuân 1968?',
          answer:
            'Mặt trận Khe Sanh (tây Quảng Trị) đóng vai trò nghi binh chiến lược quan trọng, thu hút sự chú ý và một lượng lớn lực lượng cơ động, hỏa lực không quân của Mỹ lên sát khu phi quân sự, giúp giảm sức ép phòng thủ tại các đô thị phía Nam trong đêm 30 rạng sáng 31/1/1968.',
        },
      ]),

      textBlock(
        'tmt68-closing',
        '<p>Tổng tiến công và nổi dậy Tết Mậu Thân 1968 là một trong những sự kiện lịch sử mang tính bước ngoặt lớn nhất của thế kỷ XX — nơi kết quả không chỉ được đo bằng diện tích kiểm soát lãnh thổ trên bản đồ quân sự mà còn bằng sự chuyển dịch sâu sắc về ý chí chính trị, dư luận xã hội và cục diện ngoại giao quốc tế. Từ đây, cuộc chiến chính thức bước vào cục diện <strong>“vừa đánh, vừa đàm”</strong> kéo dài năm năm cho tới ngày ký kết Hiệp định Paris năm 1973.</p>',
      ),

      quizBlock(
        'tmt68-quiz',
        'Tác động chính trị – ngoại giao quan trọng nhất từ sự kiện Tết Mậu Thân (Xuân 1968) đối với Hoa Kỳ là gì?',
        [
          {
            id: 'o1',
            text: 'Buộc chính quyền Mỹ ngừng ném bom hạn chế miền Bắc, không tăng thêm quân viễn chinh và chấp nhận đàm phán tại Paris',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Buộc Hoa Kỳ ký ngay Hiệp định Paris chấm dứt chiến tranh trong tháng 2/1968',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Dẫn tới việc mở rộng chiến lược “Chiến tranh cục bộ” sang tận năm 1975',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Làm chấm dứt hoàn toàn sự hỗ trợ quân sự của Mỹ cho chính quyền Sài Gòn',
            isCorrect: false,
          },
        ],
        'Ngày 31/3/1968, trước sức ép sau Tết Mậu Thân, Tổng thống Johnson tuyên bố ngừng ném bom hạn chế miền Bắc, từ chối tái tranh cử và chấp nhận đối thoại dẫn đến Hội nghị Paris (13/5/1968).',
      ),
    ],
  };
}

function buildDienBienPhuTrenKhongArticle(imgs: VerifiedImageEntry[]): FlagshipArticleInput {
  const cover = imgAt(imgs, 0);
  const samImg = imgAt(imgs, 1);
  const mapImg = imgAt(imgs, 2);
  const memorialImg = imgAt(imgs, 3);

  return {
    slug: 'dien-bien-phu-tren-khong-12-1972',
    title: 'Chiến dịch “Điện Biên Phủ trên không” (18 – 30/12/1972): 12 ngày đêm phòng không bảo vệ bầu trời Hà Nội',
    summary:
      'Trong 12 ngày đêm cuối tháng 12/1972, quân và dân miền Bắc Việt Nam đã tổ chức chiến dịch phòng không quy mô lớn chống lại đợt không kích chiến lược bằng máy bay B-52 (Chiến dịch Linebacker II) của Hoa Kỳ nhằm vào Hà Nội, Hải Phòng. Kết quả trận đánh đã buộc Washington chấm dứt ném bom từ vĩ tuyến 20 trở ra và quay lại bàn đàm phán ký kết Hiệp định Paris ngày 27/1/1973.',
    categorySlug: 'chien-dich-tran-danh',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    dateText: '18 – 30/12/1972',
    startYear: 1972,
    endYear: 1972,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        '12 ngày đêm Hà Nội 1972',
        'Chiến dịch phòng không Hà Nội – Hải Phòng 1972',
        'Chiến dịch Linebacker II',
        'Trận B-52 tháng 12/1972',
      ],
      sources: [
        'Viện Lịch sử Quân sự Việt Nam, Chiến thắng “Hà Nội – Điện Biên Phủ trên không” 1972, NXB Quân đội Nhân dân.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
        'Marshall L. Michel III, The Eleven Days of Christmas: America’s Last Vietnam Battle, Encounter Books.',
        'Bộ Ngoại giao Việt Nam, Ngoại giao Việt Nam 1945–2000, NXB Chính trị Quốc gia.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'dbpk72-media-lead',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          galleryBlock('dbpk72-carousel', {
            title: 'Tư liệu 12 ngày đêm tháng 12/1972',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hệ thống tên lửa phòng không, ra-đa cảnh giới, di tích lịch sử tại Hà Nội và tư liệu về Chiến dịch Linebacker II.',
            items: toGalleryItems('dbpk72-car', imgs.slice(0, Math.min(4, imgs.length))),
          }),
        ],
        [
          calloutBlock(
            'dbpk72-profile',
            'Hồ sơ chiến dịch',
            '<ul><li><strong>Thời gian:</strong> Đêm 18/12 đến sáng 30/12/1972</li><li><strong>Mật danh phía Mỹ:</strong> Linebacker II</li><li><strong>Trọng điểm:</strong> Hà Nội, Hải Phòng, Thái Nguyên</li><li><strong>Lực lượng phòng không:</strong> Tên lửa SAM-2, tiêm kích MiG-21, pháo cao xạ và dân quân tự vệ</li><li><strong>Bước ngoặt ngoại giao:</strong> Mỹ nối lại đàm phán, ký Hiệp định Paris (27/1/1973)</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('dbpk72-h-context', 2, '1. Vì sao bầu trời Hà Nội trở thành tâm điểm cuối năm 1972?'),
      sectionRowWrap(
        'dbpk72-wrap-right',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('dbpk72-single', {
            url: mapImg.url,
            title: mapImg.title,
            caption: mapImg.caption,
            credit: mapImg.credit,
            yearLabel: mapImg.yearLabel,
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'dbpk72-context-text',
            '<p>Năm 1972 là năm diễn ra những chuyển biến quyết định trên cả ba mặt trận quân sự, chính trị và ngoại giao của cuộc chiến tranh Việt Nam. Tại miền Nam, cuộc Tiến công chiến lược Xuân – Hè 1972 đã làm suy yếu đáng kể chiến lược <strong>“Việt Nam hóa chiến tranh”</strong>. Để đối phó, chính quyền Tổng thống Hoa Kỳ <strong>Richard Nixon</strong> phát động lại chiến tranh phá hoại lần thứ hai bằng không quân và hải quân nhằm vào miền Bắc từ tháng 4/1972, đồng thời thả thủy lôi phong tỏa cảng Hải Phòng.</p><p>Đến tháng 10/1972, tại bàn đàm phán bí mật ở Paris giữa cố vấn đặc biệt <strong>Lê Đức Thọ</strong> và cố vấn an ninh quốc gia Mỹ <strong>Henry Kissinger</strong>, hai bên cơ bản thống nhất được dự thảo Hiệp định chấm dứt chiến tranh, lập lại hòa bình ở Việt Nam. Tuy nhiên, ngay sau khi ông Nixon tái đắc cử Tổng thống Hoa Kỳ vào tháng 11/1972, phía Washington bất ngờ yêu cầu sửa đổi hàng loạt điều khoản then chốt nhằm đáp ứng đòi hỏi của chính quyền Sài Gòn và kéo dài thời gian thương lượng.</p><p>Khi đàm phán bế tắc vào giữa tháng 12/1972, Nhà Trắng quyết định mở <strong>Chiến dịch Linebacker II</strong> — đợt tập kích đường không chiến lược quy mô lớn nhất kể từ sau Thế chiến II — sử dụng gần 200 pháo đài bay chiến lược <strong>B-52</strong> kết hợp hơn 1.000 lượt máy bay chiến thuật (như F-4, F-111) đánh phá dồn dập vào Hà Nội, Hải Phòng và các đầu mối giao thông ở miền Bắc. Mục tiêu của Washington là gây áp lực tối đa về quân sự và tâm lý để buộc Việt Nam Dân chủ Cộng hòa nhượng bộ các điều khoản có lợi cho Mỹ trước khi trở lại bàn ký kết.</p><p>Về phía Việt Nam, từ nhiều năm trước, Chủ tịch Hồ Chí Minh và Bộ Quốc phòng đã sớm dự báo khả năng không quân Mỹ sẽ đưa B-52 ra đánh phá Thủ đô trước khi chịu rút khỏi cuộc chiến. Các lực lượng phòng không ba thứ quân (Quân chủng Phòng không – Không quân, pháo cao xạ và dân quân tự vệ) đã biên soạn riêng cuốn tài liệu hướng dẫn kỹ thuật mang tên <em>“Cách đánh B-52”</em>, tổ chức diễn tập nhiễu điện tử và sơ tán hàng trăm nghìn người dân nội thành về các vùng nông thôn an toàn ngay từ trước đêm 18/12/1972.</p>',
          ),
        ],
        40,
      ),

      headingBlock('dbpk72-h-timeline', 2, '2. Diễn biến 12 ngày đêm phòng không (18 – 30/12/1972)'),
      timelineBlock(
        'dbpk72-timeline',
        'Các mốc chính trong chiến dịch phòng không Hà Nội – Hải Phòng tháng 12/1972',
        'Từ đêm mở màn bất ngờ đến khi đối phương tuyên bố ngừng ném bom từ vĩ tuyến 20 trở ra.',
        [
          {
            id: 'dbpk72-n1',
            year: '1972',
            dateLabel: '18 – 20/12/1972',
            title: 'Những đêm mở màn và kinh nghiệm khắc chế nhiễu',
            description: 'Tối 18/12/1972, hàng chục tốp B-52 xuất kích từ đảo Guam và căn cứ U-Tapao (Thái Lan) tiến vào vùng trời Hà Nội. Các tiểu đoàn tên lửa SAM-2 nhanh chóng vượt qua màn nhiễu điện tử dày đặc và lập công ngay đêm đầu.',
            locationName: 'Hà Nội & Nội Bài',
            role: 'Giai đoạn 1',
            thumbnailUrl: samImg.url,
            mediaCaption: 'Tên lửa phòng không SAM-2 là lực lượng chủ công đánh tầm cao trong 12 ngày đêm.',
            detailContent:
              '<p>Rút kinh nghiệm từ các đợt oanh tạc sớm ở Hải Phòng và Vinh, kíp trắc thủ ra-đa và sĩ quan điều khiển tên lửa đã phát hiện quy luật nhiễu của đội hình B-52, chuyển từ bám bắt thủ công sang xác định chính xác dải nhiễu chủ lực để phóng đạn đúng tầm bay.</p>',
          },
          {
            id: 'dbpk72-n2',
            year: '1972',
            dateLabel: '21 – 24/12/1972',
            title: 'Điều chỉnh đội hình và bảo vệ trọng điểm',
            description: 'Không quân Mỹ thay đổi chiến thuật bay, mở rộng đánh phá các tuyến đường sắt, sân bay, nhà máy điện và cảng Hải Phòng; ta củng cố lại cơ số đạn tên lửa và bố trí tiêm kích MiG-21 cơ động đánh chặn từ xa.',
            locationName: 'Hà Nội, Hải Phòng, Thái Nguyên',
            role: 'Giai đoạn 2',
            thumbnailUrl: cover.url,
            mediaCaption: 'Hệ thống phòng không ba thứ quân tạo lưới lửa nhiều tầng bảo vệ Thủ đô.',
            detailContent:
              '<p>Đêm 24/12/1972 là một trong những thời điểm đánh chặn hiệu quả nhất. Sau đó, phía Mỹ tạm ngừng ném bom 36 giờ nhân dịp lễ Giáng sinh ngày 25/12/1972 để đánh giá lại thiệt hại và củng cố phi đoàn.</p>',
          },
          {
            id: 'dbpk72-n3',
            year: '1972',
            dateLabel: '26/12/1972',
            title: 'Đêm cao điểm nhất của chiến dịch',
            description: 'Mỹ huy động hơn 100 lượt B-52 đồng loạt tiến công nhiều mục tiêu tại Hà Nội, Hải Phòng và Thái Nguyên trong một khung thời gian ngắn; khu dân cư phố Khâm Thiên bị thiệt hại nặng nề về người và tài sản.',
            locationName: 'Phố Khâm Thiên, Hà Nội',
            role: 'Cao điểm',
            thumbnailUrl: memorialImg.url,
            mediaCaption: 'Đài tưởng niệm Khâm Thiên ghi dấu tổn thất dân sự và ký ức lịch sử tháng 12/1972.',
            detailContent:
              '<p>Đêm 26/12 được giới sử học cả hai phía ghi nhận là đêm giao chiến dữ dội nhất: mật độ bom rải thảm lớn nhất song cũng là đêm lực lượng phòng không Hà Nội bắn trúng nhiều máy bay chiến lược nhất, tạo áp lực nặng nề lên tinh thần phi công Mỹ.</p>',
          },
          {
            id: 'dbpk72-n4',
            year: '1972',
            dateLabel: '27 – 30/12/1972',
            title: 'Bẻ gãy đợt tập kích cuối và buộc đối phương ngừng ném bom',
            description: 'Phi công Phạm Tuân lái MiG-21 lập kỳ tích bắn hạ B-52 đêm 27/12; các đợt tấn công ngày 28 – 29/12 giảm dần cường độ. Sáng 30/12/1972, Tổng thống Nixon tuyên bố chấm dứt ném bom từ vĩ tuyến 20 trở ra.',
            locationName: 'Miền Bắc Việt Nam & Washington',
            role: 'Kết thúc thắng lợi',
            thumbnailUrl: mapImg.url,
            mediaCaption: 'Không kích thất bại trong việc ép Việt Nam thay đổi lập trường tại Hội nghị Paris.',
            detailContent:
              '<p>Ngay sau khi chấm dứt Linebacker II ngày 30/12/1972, phía Hoa Kỳ đề nghị nối lại ngay các cuộc họp kỹ thuật và cấp cao tại Paris trên cơ sở văn bản tháng 10/1972 đã cơ bản hoàn thiện.</p>',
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

      headingBlock('dbpk72-h-3col', 2, '3. Sức mạnh phòng không ba thứ quân và nghệ thuật khắc chế công nghệ'),
      sectionRow3Col(
        'dbpk72-3col',
        [
          calloutBlock(
            'dbpk72-c1',
            'Tên lửa phòng không SAM-2',
            '<p>Đóng vai trò lực lượng chủ công đánh mục tiêu tầm cao ban đêm. Nhờ sáng kiến cải tiến khí tài và phương pháp <em>“bắn trong nhiễu”</em>, bộ đội tên lửa đạt hiệu suất đánh chặn cao trước đội hình B-52 có trang bị gây nhiễu điện tử tối tân.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'dbpk72-c2',
            'Tiêm kích MiG-21 & Ra-đa',
            '<p>Các biên đội tiêm kích đánh đêm cơ động bám sát theo dẫn đường từ mặt đất, xuyên qua hàng rào máy bay hộ tống để áp sát đội hình B-52, phá vỡ thế trận gây nhiễu và mở đường cho tên lửa, pháo cao xạ hiệp đồng tác chiến.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'dbpk72-c3',
            'Pháo cao xạ & Tự vệ đô thị',
            '<p>Mạng lưới hỏa lực tầm thấp và tầm trung bố trí rộng khắp quanh nhà máy, cầu phà và trận địa tên lửa có nhiệm vụ đánh máy bay chiến thuật bay thấp (như F-111), bảo vệ an toàn cho các bệ phóng và cơ sở hạ tầng trọng yếu.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      comparisonTableBlock(
        'dbpk72-compare',
        'Đối chiếu hai chiến dịch mang tên “Điện Biên Phủ”: Năm 1954 và Tháng 12/1972',
        'Điện Biên Phủ (1954)',
        'Điện Biên Phủ trên không (12/1972)',
        [
          {
            criteria: 'Không gian & Lực lượng chủ đạo',
            colA: 'Chiến dịch lục quân quy mô lớn trên lòng chảo Tây Bắc',
            colB: 'Chiến dịch phòng không hiện đại trên bầu trời Hà Nội – Hải Phòng',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Đối thủ & Phương tiện trọng tâm',
            colA: 'Tập đoàn cứ điểm kiên cố của thực dân Pháp',
            colB: 'Pháo đài bay chiến lược B-52 và không quân hiện đại của Hoa Kỳ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Thời gian diễn ra',
            colA: '56 ngày đêm (13/3 – 7/5/1954)',
            colB: '12 ngày đêm (18 – 30/12/1972)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tác động trực tiếp lên bàn đàm phán',
            colA: 'Mở đường ký kết Hiệp định Genève (20/7/1954)',
            colB: 'Mở đường ký kết Hiệp định Paris (27/1/1973)',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      sectionRow2Col(
        'dbpk72-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('dbpk72-char-pt', {
            name: 'Phạm Tuân',
            years: 'Sinh năm 1947',
            role: 'Phi công tiêm kích MiG-21, Trung đoàn 921 (Sao Đỏ)',
            summary:
              'Trong đêm 27/12/1972, ông điều khiển máy bay MiG-21 vượt qua màn chắn tiêm kích hộ tống của đối phương và trở thành phi công Việt Nam đầu tiên bắn hạ máy bay ném bom chiến lược B-52 trên không. Sau này, năm 1980, ông trở thành người châu Á đầu tiên bay vào vũ trụ.',
            avatarUrl: cover.url,
          }),
        ],
        [
          quoteBlock(
            'dbpk72-quote',
            'Lực lượng không quân chiến lược đã không thể đánh gãy được ý chí kháng cự của Hà Nội. Thay vào đó, chính Washington phải tính toán lại chi phí chính trị và quân sự để trở về bàn đàm phán.',
            'Nhận định của giới sử học ngoại giao quốc tế',
            'Tổng hợp nghiên cứu về Chiến dịch Linebacker II (tháng 12/1972)',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'dbpk72-numbers-note',
        'Lưu ý học thuật về thống kê số lượng máy bay bị bắn rơi',
        '<p>Trong nghiên cứu lịch sử khách quan, số liệu thiệt hại máy bay trong 12 ngày đêm tháng 12/1972 có sự khác biệt giữa hai nguồn công bố chính thức. Theo số liệu của Việt Nam, quân và dân miền Bắc đã bắn rơi <strong>81 máy bay</strong> các loại, trong đó có <strong>34 chiếc B-52</strong> và 5 chiếc F-111. Theo tài liệu giải mật của Không quân Hoa Kỳ (USAF), Mỹ xác nhận mất <strong>15 chiếc B-52</strong> bị bắn rơi trong chiến dịch (không tính một số chiếc hư hại nặng phải loại biên hoặc rơi ngoài khu vực chiến sự) cùng 11 máy bay chiến thuật khác.</p><p>Bất kể sự khác biệt về phương pháp thống kê quân sự, cả hai phía đều thống nhất ở kết luận lịch sử quan trọng nhất: tỷ lệ tổn thất B-52 cao chưa từng có cùng làn sóng phản đối mạnh mẽ từ cộng đồng quốc tế đã khiến chiến dịch không đạt được mục tiêu khuất phục về mặt ngoại giao và buộc Hoa Kỳ phải nhanh chóng chấm dứt ném bom miền Bắc vào ngày 30/12/1972.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: samImg.url,
            caption: 'Sự khác biệt thống kê không làm thay đổi tác động chiến lược quyết định của trận đánh.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      calloutBlock(
        'dbpk72-expand',
        'Tư liệu mở rộng: Tổn thất dân sự và công tác sơ tán tại Hà Nội tháng 12/1972',
        '<p>Dù nhiều cơ quan, nhà máy và hơn nửa triệu cư dân nội thành Hà Nội đã được sơ tán trước đó theo kế hoạch phòng không nhân dân, việc ném bom rải thảm ban đêm với mật độ lớn vẫn gây ra thiệt hại nặng nề tại nhiều khu dân cư đông đúc và cơ sở dân sự. Riêng tại phố Khâm Thiên (đêm 26/12/1972), bệnh viện Bạch Mai và khu tập thể An Dương, hàng trăm thường dân đã thiệt mạng, hàng nghìn ngôi nhà bị phá hủy hoàn toàn. Tinh thần tương trợ, cứu hộ khẩn trương của người dân Thủ đô và làn sóng chia sẻ từ bạn bè quốc tế đã để lại dấu ấn nhân văn sâu sắc trong lịch sử hiện đại Việt Nam.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('dbpk72-faq', 'Câu hỏi thường gặp về chiến dịch 12 ngày đêm (1972)', [
        {
          id: 'dbpk72-f1',
          question: 'Vì sao trận phòng không tháng 12/1972 được gọi là “Điện Biên Phủ trên không”?',
          answer:
            'Bởi tương tự như chiến thắng Điện Biên Phủ năm 1954 đã đập tan ý chí quân sự cuối cùng của Pháp và dẫn tới Hiệp định Genève, thắng lợi của trận phòng không tháng 12/1972 đã vô hiệu hóa đòn gây sức ép không quân chiến lược mạnh nhất của Hoa Kỳ và mở đường trực tiếp cho Hiệp định Paris ngày 27/1/1973.',
        },
        {
          id: 'dbpk72-f2',
          question: 'Vì sao Mỹ lại mở Chiến dịch Linebacker II ngay khi dự thảo tháng 10/1972 đã gần hoàn tất?',
          answer:
            'Sau cuộc bầu cử Tổng thống Mỹ tháng 11/1972, chính quyền Nixon muốn giành thêm các điều khoản có lợi hơn cho chính quyền Sài Gòn và trấn an đồng minh về cam kết hỗ trợ của Hoa Kỳ. Chiến dịch ném bom 12 ngày đêm được sử dụng như công cụ gây áp lực tối đa trước khi ký kết.',
        },
      ]),

      textBlock(
        'dbpk72-closing',
        '<p>Chiến dịch phòng không cuối tháng 12/1972 là bài kiểm tra toàn diện về năng lực tổ chức phòng vệ, làm chủ khoa học kỹ thuật quân sự và bản lĩnh ngoại giao của Việt Nam trong bối cảnh đối đầu bất đối xứng. Từ bầu trời rực sáng ánh đèn phòng không của Hà Nội và Hải Phòng những ngày cuối năm 1972, cánh cửa hòa bình đã được mở ra bằng Hiệp định Paris lịch sử chỉ bốn tuần sau đó.</p>',
      ),

      quizBlock(
        'dbpk72-quiz',
        'Kết quả trực tiếp về mặt ngoại giao sau 12 ngày đêm phòng không cuối tháng 12/1972 là gì?',
        [
          {
            id: 'o1',
            text: 'Hoa Kỳ tuyên bố ngừng ném bom từ vĩ tuyến 20 trở ra (30/12/1972) và nối lại đàm phán dẫn tới Hiệp định Paris (27/1/1973)',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Các bên chuyển toàn bộ đàm phán sang Genève để ký lại Hiệp định năm 1954',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Quân đội Hoa Kỳ mở rộng cuộc đổ bộ bộ binh quy mô lớn ra miền Bắc Việt Nam',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Hội nghị Paris bị đình chỉ vô thời hạn cho đến năm 1975',
            isCorrect: false,
          },
        ],
        'Sáng 30/12/1972, Tổng thống Nixon tuyên bố chấm dứt ném bom từ vĩ tuyến 20 trở ra và đề nghị nối lại thương lượng tại Paris, dẫn tới lễ ký kết chính thức ngày 27/1/1973.',
      ),
    ],
  };
}

function buildParis1973Article(imgs: VerifiedImageEntry[]): FlagshipArticleInput {
  const cover = imgAt(imgs, 0);
  const docImg = imgAt(imgs, 2);
  const leaderImg = imgAt(imgs, 3);

  return {
    slug: 'hiep-dinh-paris-27-1-1973',
    title: 'Hiệp định Paris (27/1/1973): Đỉnh cao của nền ngoại giao Việt Nam hiện đại và dấu mốc “đánh cho Mỹ cút”',
    summary:
      'Được ký kết ngày 27/1/1973 tại Paris sau gần năm năm thương lượng với hơn 200 phiên họp công khai và hàng chục cuộc gặp bí mật, Hiệp định Paris chấm dứt sự dính líu quân sự trực tiếp của Hoa Kỳ tại Việt Nam, buộc toàn bộ quân đội nước ngoài rút khỏi miền Nam trong 60 ngày và mở ra thế cục thuận lợi cho công cuộc thống nhất đất nước năm 1975.',
    categorySlug: 'hoi-nghi-hiep-uoc',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    dateText: '27/1/1973',
    startYear: 1973,
    endYear: 1973,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Hội nghị Paris về Việt Nam',
        'Hiệp định chấm dứt chiến tranh, lập lại hòa bình ở Việt Nam',
        'Văn kiện 27/1/1973',
      ],
      sources: [
        'Bộ Ngoại giao Việt Nam, Ngoại giao Việt Nam 1945–2000, NXB Chính trị Quốc gia.',
        'Nguyễn Thị Bình, Gia đình, bạn bè và đất nước (Hồi ký), NXB Tri thức.',
        'Viện Sử học, Lịch sử Việt Nam – Tập 13: Từ năm 1965 đến năm 1975, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'prs73-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'prs73-profile',
            'Hồ sơ văn kiện',
            '<ul><li><strong>Ngày ký kết:</strong> 27/1/1973</li><li><strong>Địa điểm:</strong> Trung tâm Hội nghị Quốc tế Kléber, Paris (Pháp)</li><li><strong>Thời gian thương lượng:</strong> 13/5/1968 – 27/1/1973 (4 năm 9 tháng)</li><li><strong>Cấu trúc văn bản:</strong> 9 chương, 23 điều & 4 nghị định thư</li><li><strong>Bốn bên ký kết:</strong> VNDCCH, CPCMLT miền Nam, Hoa Kỳ, VNCH</li><li><strong>Mốc rút quân Mỹ:</strong> Hoàn tất ngày 29/3/1973</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'prs73-lead',
            '<p>Hiệp định Paris về chấm dứt chiến tranh, lập lại hòa bình ở Việt Nam được đánh giá là một trong những cuộc đàm phán ngoại giao dài nhất và phức tạp nhất trong lịch sử thế kỷ XX. Kéo dài gần năm năm giữa tiếng súng ác liệt trên chiến trường, bàn đàm phán Paris không chỉ là nơi ghi nhận thắng lợi quân sự mà còn là một mặt trận độc lập, đòi hỏi sự kiên trì nguyên tắc, bản lĩnh đối thoại và khả năng nắm bắt chính xác thời cơ quốc tế.</p><p>Lễ ký kết ngày <strong>27/1/1973</strong> đánh dấu bước ngoặt quyết định của cuộc kháng chiến: lần đầu tiên kể từ hơn một thế kỷ, trên đất nước Việt Nam chuẩn bị chấm dứt hoàn toàn sự hiện diện của quân đội viễn chinh nước ngoài — hiện thực hóa vế đầu trong mục tiêu chiến lược <em>“đánh cho Mỹ cút, đánh cho ngụy nhào”</em>.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('prs73-h-process', 2, '1. Cuộc đàm phán dài gần 5 năm theo thế trận “vừa đánh, vừa đàm”'),
      sectionRowWrap(
        'prs73-wrap-left',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('prs73-strip', {
            title: 'Dải ảnh lưu trữ: Hội nghị Paris (1968 – 1973)',
            layout: MediaDisplayLayout.STRIP,
            frameStyle: ImageFrameStyle.ARCHIVE,
            caption: 'Quang cảnh phòng họp Trung tâm Kléber, lễ ký kết Hiệp định Paris và các nhà ngoại giao tiêu biểu.',
            items: toGalleryItems('prs73-strip', imgs.slice(0, Math.min(4, imgs.length))),
          }),
        ],
        [
          textBlock(
            'prs73-process-text',
            '<p>Hội nghị Paris khởi đầu bằng cuộc tiếp xúc song phương giữa Việt Nam Dân chủ Cộng hòa (do Bộ trưởng <strong>Xuân Thủy</strong> làm Trưởng đoàn) và Hoa Kỳ vào ngày <strong>13/5/1968</strong>, ngay sau tác động chiến lược từ sự kiện Tết Mậu Thân. Bước tiến lớn đầu tiên diễn ra vào ngày 25/1/1969 khi hội nghị chuyển sang thể thức bốn bên với sự tham gia chính thức của Chính phủ Cách mạng Lâm thời Cộng hòa miền Nam Việt Nam (về sau do Bộ trưởng Ngoại giao <strong>Nguyễn Thị Bình</strong> làm Trưởng đoàn) và Việt Nam Cộng hòa.</p><p>Ngay cả những chi tiết nghi lễ như <em>hình dáng chiếc bàn họp</em> cũng phản ánh cuộc đấu tranh pháp lý gay gắt về địa vị đại diện: phải mất nhiều tháng thương lượng, các bên mới thống nhất dùng một chiếc <strong>bàn tròn lớn</strong> có hai chiếc bàn chữ nhật nhỏ đặt hai bên cho thư ký, vừa thể hiện tính bình đẳng bốn bên, vừa tránh sự công nhận lẫn nhau ngoài ý muốn.</p><p>Trong ba năm đầu (1969 – 1971), song song với các phiên họp công khai tại Kléber vốn chủ yếu mang tính tuyên truyền nguyên tắc, kênh <strong>đàm phán bí mật</strong> giữa Cố vấn đặc biệt <strong>Lê Đức Thọ</strong> và Cố vấn an ninh quốc gia Mỹ <strong>Henry Kissinger</strong> bắt đầu hình thành từ tháng 2/1970 tại một ngôi nhà nhỏ ngoại ô Paris. Mâu thuẫn lớn nhất xoay quanh hai vấn đề cốt lõi: Hoa Kỳ đòi “hai bên cùng rút quân”, trong khi phía Việt Nam kiên quyết khẳng định quân đội Mỹ phải rút hết đơn phương còn người Việt Nam không phải là lực lượng ngoại quốc trên chính đất nước mình.</p><p>Bước đột phá xuất hiện vào mùa thu năm <strong>1972</strong> sau cuộc Tiến công chiến lược Xuân – Hè 1972. Ngày 8/10/1972, Việt Nam chủ động đưa ra dự thảo hiệp định toàn diện, giữ nguyên nguyên tắc Mỹ phải rút hết quân nhưng linh hoạt chấp nhận cơ chế chính trị tạm thời ở miền Nam để tháo gỡ bế tắc. Đến cuối tháng 10/1972, dự thảo về cơ bản hoàn tất. Sau cuộc khủng hoảng ném bom 12 ngày đêm cuối tháng 12/1972 (Chiến dịch Linebacker II), hai bên quay lại bàn đàm phán đầu tháng 1/1973 và đi tới lễ ký kết chính thức ngày <strong>27/1/1973</strong>.</p>',
          ),
        ],
        40,
      ),

      headingBlock('prs73-h-timeline', 2, '2. Lộ trình ngoại giao từ 1968 đến ngày quân Mỹ rút hết (29/3/1973)'),
      timelineBlock(
        'prs73-timeline',
        'Trục thời gian Hội nghị Paris (1968 – 1973)',
        'Những cột mốc quyết định trên bàn đàm phán công khai và mật thất tại Pháp.',
        [
          {
            id: 'prs73-n1',
            year: '1968',
            dateLabel: '13/5/1968',
            title: 'Khai mạc đàm phán hai bên',
            description: 'Đại diện Việt Nam Dân chủ Cộng hòa và Hoa Kỳ bắt đầu tiếp xúc chính thức tại Paris.',
            locationName: 'Paris, Pháp',
            role: 'Khởi đầu',
          },
          {
            id: 'prs73-n2',
            year: '1969',
            dateLabel: '25/1/1969',
            title: 'Hội nghị bốn bên chính thức họp phiên đầu',
            description: 'Thể thức bàn tròn giải quyết xung đột nghi lễ, tạo diễn đàn pháp lý quốc tế cho cả bốn phái đoàn.',
            locationName: 'Trung tâm Kléber',
            role: 'Mở rộng',
          },
          {
            id: 'prs73-n3',
            year: '1970',
            dateLabel: '21/2/1970',
            title: 'Khởi động kênh gặp bí mật Lê Đức Thọ – Kissinger',
            description: 'Mở kênh thương lượng thực chất giải quyết trực tiếp các nút thắt quân sự và chính trị.',
            locationName: 'Ngoại ô Paris',
            role: 'Đàm phán kín',
          },
          {
            id: 'prs73-n4',
            year: '1972',
            dateLabel: '8/10/1972',
            title: 'Đưa ra dự thảo Hiệp định đột phá',
            description: 'Chủ động tháo gỡ bế tắc ngoại giao, tiến sát tới bản thỏa thuận cuối cùng.',
            locationName: 'Paris, Pháp',
            role: 'Bước ngoặt',
          },
          {
            id: 'prs73-n5',
            year: '1973',
            dateLabel: '27/1/1973',
            title: 'Lễ ký kết Hiệp định Paris',
            description: 'Bốn bộ trưởng ngoại giao chính thức đặt bút ký văn kiện lịch sử chấm dứt chiến tranh, lập lại hòa bình.',
            locationName: 'Trung tâm Kléber',
            role: 'Ký kết',
          },
          {
            id: 'prs73-n6',
            year: '1973',
            dateLabel: '29/3/1973',
            title: 'Lính Mỹ cuối cùng rời miền Nam Việt Nam',
            description: 'Hoa Kỳ hoàn tất việc rút toàn bộ quân đội viễn chinh và giải thể Bộ Chỉ huy MACV đúng thời hạn 60 ngày.',
            locationName: 'Sài Gòn / Tân Sơn Nhất',
            role: 'Thực thi',
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showLocation: true,
          showRole: true,
        },
      ),

      headingBlock('prs73-h-contents', 2, '3. Ba trụ cột nội dung cốt lõi của Hiệp định Paris'),
      sectionRow3Col(
        'prs73-3col',
        [
          calloutBlock(
            'prs73-c1',
            'Cam kết chủ quyền (Điều 1)',
            '<p>Hoa Kỳ và các nước cam kết tôn trọng <strong>độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ</strong> của Việt Nam như đã được ghi nhận trong Hiệp định Genève 1954.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'prs73-c2',
            'Rút quân & Ngừng bắn',
            '<p>Chấm dứt mọi hoạt động quân sự của Hoa Kỳ chống lại lãnh thổ miền Bắc; rút hết quân Mỹ, quân đồng minh và tháo dỡ căn cứ quân sự ở miền Nam trong vòng <strong>60 ngày</strong> kể từ ngày ký.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'prs73-c3',
            'Tự quyết & Hòa giải',
            '<p>Nhân dân miền Nam tự quyết định tương lai chính trị qua tổng tuyển cử tự do dưới sự giám sát quốc tế. Hoa Kỳ cam kết đóng góp vào việc hàn gắn vết thương chiến tranh và công cuộc tái thiết sau chiến tranh.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      comparisonTableBlock(
        'prs73-compare',
        'So sánh Hiệp định Genève (1954) và Hiệp định Paris (1973)',
        'Hiệp định Genève (20/7/1954)',
        'Hiệp định Paris (27/1/1973)',
        [
          {
            criteria: 'Số lượng & Thành phần tham gia',
            colA: '9 phái đoàn, chịu chi phối lớn từ thỏa hiệp giữa các cường quốc',
            colB: '4 bên trực tiếp liên quan, Việt Nam giữ quyền tự chủ cao hơn rõ rệt',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Vấn đề tập kết / rút quân',
            colA: 'Hai bên cùng tập kết về hai phía vĩ tuyến 17 trong 300 ngày',
            colB: 'Chỉ quân Mỹ và đồng minh rút hết trong 60 ngày; lực lượng tại chỗ giữ nguyên vị trí',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Điểm thắng lợi chiến lược cốt lõi nhất của Hiệp định Paris.',
          },
          {
            criteria: 'Ràng buộc của Hoa Kỳ',
            colA: 'Hoa Kỳ không ký vào Bản Tuyên bố cuối cùng',
            colB: 'Hoa Kỳ trực tiếp đặt bút ký và chịu trách nhiệm pháp lý đầy đủ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Nguyên tắc pháp lý nền tảng',
            colA: 'Công nhận độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ Việt Nam',
            colB: 'Tái khẳng định và củng cố các quyền dân tộc cơ bản của nhân dân Việt Nam',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      sectionRow2Col(
        'prs73-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('prs73-char-ntb', {
            name: 'Nguyễn Thị Bình',
            years: 'Sinh năm 1927',
            role: 'Bộ trưởng Ngoại giao Chính phủ Cách mạng Lâm thời CHMNVN, người phụ nữ duy nhất ký Hiệp định Paris',
            summary:
              'Với phong thái điềm tĩnh, lập luận sắc bén và khả năng sử dụng tiếng Pháp lưu loát, bà trở thành gương mặt tiêu biểu trên truyền thông quốc tế suốt hơn bốn năm Hội nghị Paris, góp phần tranh thủ sự đồng tình rộng rãi của dư luận thế giới.',
            avatarUrl: leaderImg.url,
          }),
        ],
        [
          quoteBlock(
            'prs73-quote',
            'Hiệp định Paris là một thắng lợi lịch sử của nhân dân Việt Nam, mở ra kỷ nguyên mới để chúng ta thực hiện hòa bình, độc lập và hòa hợp dân tộc.',
            'Nguyễn Thị Bình',
            'Phát biểu tại lễ ký kết Hiệp định Paris, ngày 27/1/1973',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'prs73-aftermath',
        'Vì sao hòa bình chưa lập lại ngay sau ngày 27/1/1973?',
        '<p>Dù quân đội Hoa Kỳ rút hoàn toàn khỏi miền Nam vào ngày <strong>29/3/1973</strong> và trao trả tù binh diễn ra theo lộ trình, điều khoản ngừng bắn tại chỗ và hòa giải chính trị giữa hai lực lượng Việt Nam vẫn không được thực thi đầy đủ trên thực tế. Chính quyền Sài Gòn tiếp tục mở rộng các chiến dịch lấn chiếm vùng kiểm soát của lực lượng cách mạng và phản đối thành lập Hội đồng quốc gia hòa giải và hòa hợp dân tộc.</p><p>Mặt khác, xét về tương quan chiến lược, khi quân đội Mỹ không còn trực tiếp tham chiến và viện trợ kinh tế – quân sự của Quốc hội Mỹ bắt đầu sụt giảm mạnh (đặc biệt sau vụ bê bối Watergate năm 1974), thế trận tại miền Nam đã chuyển hẳn sang bất lợi không thể đảo ngược đối với chính quyền Sài Gòn — đặt tiền đề trực tiếp cho cuộc Tổng tiến công và nổi dậy mùa Xuân năm 1975.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: docImg.url,
            caption: 'Lễ ký kết ngày 27/1/1973 đưa Việt Nam bước sang chặng quyết định cuối cùng.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'prs73-expand',
        'Tư liệu mở rộng: Giải Nobel Hòa bình năm 1973 và quyết định của ông Lê Đức Thọ',
        '<p>Tháng 10/1973, Ủy ban Nobel Na Uy quyết định trao chung Giải Nobel Hòa bình cho hai nhà đàm phán chính của kênh bí mật Paris là <strong>Lê Đức Thọ</strong> và <strong>Henry Kissinger</strong>. Tuy nhiên, ông Lê Đức Thọ đã lịch sự từ chối nhận giải với lý do rằng trên thực tế hòa bình thực sự vẫn chưa lập lại trọn vẹn trên đất nước Việt Nam khi tiếng súng vẫn còn tiếp diễn ở miền Nam. Hành động này gây sự chú ý lớn trong lịch sử giải thưởng Nobel và thể hiện nhất quán quan điểm của ngoại giao Việt Nam.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('prs73-faq', 'Câu hỏi thường gặp về Hiệp định Paris 1973', [
        {
          id: 'prs73-f1',
          question: 'Vì sao việc “chỉ có quân Mỹ rút, quân miền Bắc không rút” lại quan trọng đến vậy?',
          answer:
            'Nếu chấp nhận cơ chế “cùng rút quân”, tương quan lực lượng tại miền Nam sẽ thay đổi hoàn toàn bất lợi cho Chính phủ Cách mạng Lâm thời. Bằng việc kiên quyết tách bạch quân đội nước ngoài và người Việt Nam trên chính lãnh thổ Việt Nam, văn kiện 27/1/1973 tạo ra lợi thế chiến lược mang tính quyết định cho giai đoạn 1973 – 1975.',
        },
        {
          id: 'prs73-f2',
          question: 'Hiệp định Paris có bao gồm vấn đề Lào và Campuchia không?',
          answer:
            'Điều 20 của Hiệp định ghi nhận các bên phải tôn trọng độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của Lào và Campuchia, chấm dứt các hoạt động quân sự của nước ngoài trên lãnh thổ hai nước láng giềng này.',
        },
      ]),

      textBlock(
        'prs73-closing',
        '<p>Hiệp định Paris ngày 27/1/1973 là kết tinh mẫu mực của nghệ thuật phối hợp <em>ba mặt trận</em> quân sự, chính trị và ngoại giao trong lịch sử Việt Nam hiện đại. Thành công tại bàn họp Kléber khẳng định vị thế và trí tuệ của nền ngoại giao Việt Nam trên trường quốc tế, hoàn thành bước ngoặt đưa đất nước tiến gần hơn tới ngày hòa bình, thống nhất non sông vào mùa xuân năm 1975.</p>',
      ),

      quizBlock(
        'prs73-quiz',
        'Điểm khác biệt quan trọng nhất về mặt quân sự của Hiệp định Paris (1973) so với Hiệp định Genève (1954) là gì?',
        [
          {
            id: 'o1',
            text: 'Hoa Kỳ phải rút hết quân đội và đồng minh trong 60 ngày, trong khi lực lượng vũ trang cách mạng ở miền Nam được giữ nguyên vị trí',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Tất cả lực lượng hai miền phải tập kết về hai bờ sông Bến Hải ở vĩ tuyến 17 trong vòng 300 ngày',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Liên Hợp Quốc tiếp quản trực tiếp quyền quản lý an ninh miền Nam Việt Nam trong 5 năm',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Hoa Kỳ từ chối ký trực tiếp vào văn kiện chính thức',
            isCorrect: false,
          },
        ],
        'Khác với cơ chế tập kết hai phía năm 1954, Hiệp định Paris buộc toàn bộ quân đội Mỹ và đồng minh rút hoàn toàn trong 60 ngày (hoàn tất 29/3/1973) trong khi các lực lượng cách mạng tại miền Nam giữ nguyên vị trí.',
      ),
    ],
  };
}

function buildHoangSa1974Article(imgs: VerifiedImageEntry[]): FlagshipArticleInput {
  const cover = imgAt(imgs, 0);
  const mapImg = imgAt(imgs, 1);
  const islandImg = imgAt(imgs, 2);
  const docImg = imgAt(imgs, 3);

  return {
    slug: 'hai-chien-hoang-sa-19-1-1974',
    title: 'Hải chiến Hoàng Sa (19/1/1974): Ký ức bảo vệ chủ quyền biển đảo và cơ sở pháp lý quốc tế',
    summary:
      'Ngày 19/1/1974, tại nhóm đảo Lưỡi Liềm thuộc quần đảo Hoàng Sa của Việt Nam đã diễn ra cuộc đụng độ hải quân giữa bốn chiến hạm của chính quyền Việt Nam Cộng hòa và lực lượng hải quân Trung Quốc. Trận hải chiến dẫn tới việc Trung Quốc dùng vũ lực kiểm soát toàn bộ quần đảo Hoàng Sa — sự kiện khẳng định tầm quan trọng của việc ghi nhớ lịch sử và bảo vệ chủ quyền biển đảo theo luật pháp quốc tế.',
    categorySlug: 'chien-dich-tran-danh',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    dateText: '19/1/1974',
    startYear: 1974,
    endYear: 1974,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Trận hải chiến Hoàng Sa 1974',
        'Sự kiện Hoàng Sa 19/1/1974',
        'Bảo vệ chủ quyền quần đảo Hoàng Sa',
      ],
      sources: [
        'Bộ Ngoại giao nước CHXHCN Việt Nam, Sách trắng về Chủ quyền của Việt Nam đối với hai quần đảo Hoàng Sa và Trường Sa (1979, 1981, 1988).',
        'Nguyễn Nhã, Quá trình xác lập chủ quyền của Việt Nam tại quần đảo Hoàng Sa và Trường Sa, NXB Giáo dục Việt Nam.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
        'Monique Chemillier-Gendreau, Chủ quyền trên hai quần đảo Hoàng Sa và Trường Sa, NXB Chính trị Quốc gia.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'hs74-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'hs74-profile',
            'Hồ sơ sự kiện',
            '<ul><li><strong>Ngày diễn ra:</strong> 19/1/1974</li><li><strong>Địa điểm:</strong> Nhóm đảo Lưỡi Liềm (phía tây quần đảo Hoàng Sa, Việt Nam)</li><li><strong>Bối cảnh địa chính trị:</strong> Sau Hiệp định Paris (1973), quân Mỹ đã rút khỏi miền Nam</li><li><strong>Lực lượng phòng thủ tại chỗ:</strong> Hải quân Việt Nam Cộng hòa (4 chiến hạm)</li><li><strong>Hệ quả trực tiếp:</strong> Ngày 20/1/1974 Trung Quốc chiếm đóng toàn bộ quần đảo Hoàng Sa</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'hs74-lead',
            '<p>Quần đảo <strong>Hoàng Sa</strong> nằm ở phía bắc Biển Đông, án ngữ tuyến hàng hải quốc tế huyết mạch nối liền Ấn Độ Dương và Thái Bình Dương. Trong tiến trình lịch sử lâu dài từ ít nhất thế kỷ XVII, các nhà nước Việt Nam kế tiếp nhau — từ thời chúa Nguyễn, nhà Nguyễn, thời kỳ Pháp thuộc cho tới hai chính quyền sau năm 1954 — đã liên tục xác lập, thực thi và bảo vệ chủ quyền đối với quần đảo này một cách hòa bình và hợp pháp.</p><p>Tháng <strong>1/1974</strong>, lợi dụng thời điểm quân đội Hoa Kỳ đã rút khỏi miền Nam Việt Nam sau Hiệp định Paris và tình hình chiến sự trên đất liền đang diễn biến phức tạp, lực lượng hải quân Trung Quốc tiến hành chiến dịch vũ trang vào nhóm đảo phía tây (nhóm Lưỡi Liềm), dẫn tới <strong>trận hải chiến ngày 19/1/1974</strong> — một dấu mốc bi tráng trong lịch sử bảo vệ chủ quyền biển đảo của dân tộc Việt Nam.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('hs74-h-sovereignty', 2, '1. Cơ sở lịch sử chủ quyền của Việt Nam trước năm 1974'),
      sectionRowWrap(
        'hs74-wrap-right',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('hs74-map-single', {
            url: mapImg.url,
            title: mapImg.title,
            caption: mapImg.caption,
            credit: mapImg.credit,
            yearLabel: mapImg.yearLabel,
            frameStyle: ImageFrameStyle.ARCHIVE,
          }),
        ],
        [
          textBlock(
            'hs74-sov-text',
            '<p>Theo nguyên tắc <em>thụ đắc lãnh thổ hòa bình</em> của luật pháp quốc tế, chủ quyền của Việt Nam đối với quần đảo Hoàng Sa được chứng minh bằng hệ thống tư liệu lịch sử, địa chí và hành chính liền mạch suốt nhiều thế kỷ. Ngay từ thế kỷ XVII, chính quyền chúa Nguyễn ở Đàng Trong đã thành lập <strong>Đội Hoàng Sa</strong> (và sau đó là Đội Bắc Hải) ra khai thác sản vật, đo đạc thủy trình, dựng bia chủ quyền và cắm mốc khẳng định lãnh thổ. Các bộ sử chính thống như <em>Phủ biên tạp lục</em> (Lê Quý Đôn, 1776), <em>Đại Nam thực lục</em> và bản đồ <em>Đại Nam nhất thống toàn đồ</em> đều ghi nhận Hoàng Sa thuộc phạm vi quản lý của nước Việt Nam.</p><p>Đến thế kỷ XIX, dưới triều vua Gia Long (1816) và Minh Mạng (1836), nhà nước phong kiến Việt Nam liên tục cử phái bộ thủy quân ra đo đạc, vẽ bản đồ, dựng miếu thờ và trồng cây đánh dấu hàng hải trên các đảo thuộc quần đảo Hoàng Sa. Trong thời kỳ Pháp thuộc, chính quyền bảo hộ đại diện Việt Nam về đối ngoại tiếp tục xây dựng trạm khí tượng, đài vô tuyến điện, ngọn hải đăng và đồn trú hành chính tại đảo Hoàng Sa (Pattle) và đảo Phú Lâm (Woody Island).</p><p>Tại Hội nghị San Francisco năm 1951 (giải quyết hậu quả Thế chiến II với Nhật Bản), đại diện Quốc gia Việt Nam đã công khai tuyên bố chủ quyền lâu đời đối với cả Hoàng Sa và Trường Sa mà không vấp phải sự phản đối nào tại phiên họp toàn thể. Sau Hiệp định Genève năm 1954, do nằm ở phía nam vĩ tuyến 17, quần đảo Hoàng Sa thuộc phạm vi quản lý hành chính của chính quyền Việt Nam Cộng hòa. Năm 1956, lợi dụng lúc quân Pháp rút đi chuyển giao lực lượng, Trung Quốc đưa quân đóng giữ trái phép đảo Phú Lâm ở nhóm đảo phía đông (nhóm An Vĩnh); trong khi phía Việt Nam vẫn duy trì lực lượng đồn trú và trạm khí tượng thường trực tại nhóm đảo phía tây (nhóm Lưỡi Liềm).</p>',
          ),
        ],
        40,
      ),

      galleryBlock('hs74-grid', {
        title: 'Tư liệu bản đồ và di sản chủ quyền quần đảo Hoàng Sa',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bản đồ vị trí địa lý nhóm đảo Lưỡi Liềm, châu bản triều Nguyễn và tư liệu về quần đảo Hoàng Sa.',
        items: toGalleryItems('hs74', imgs.slice(0, Math.min(4, imgs.length))),
      }),

      headingBlock('hs74-h-timeline', 2, '2. Diễn biến sự kiện tháng 1/1974 tại nhóm đảo Lưỡi Liềm'),
      timelineBlock(
        'hs74-timeline',
        'Chuỗi sự kiện dẫn tới trận hải chiến ngày 19/1/1974',
        'Các mốc chính từ lúc phát hiện tàu lạ xâm phạm đến ngày 20/1/1974.',
        [
          {
            id: 'hs74-n1',
            year: '1974',
            dateLabel: '11 – 15/1/1974',
            title: 'Phát hiện tàu và lực lượng lạ đổ bộ nhóm Lưỡi Liềm',
            description: 'Bắc Kinh ra tuyên bố về quần đảo ngày 11/1/1974. Đến ngày 15/1, khu trục hạm Lý Thường Kiệt (HQ-16) khi tuần tra phát hiện tàu đánh cá vũ trang và lực lượng Trung Quốc dựng cờ trên các đảo Quang Hòa, Duy Mộng, Quang Ảnh.',
            locationName: 'Nhóm đảo Lưỡi Liềm, Hoàng Sa',
            role: 'Khởi phát căng thẳng',
            thumbnailUrl: islandImg.url,
            mediaCaption: 'Các đảo thuộc nhóm Lưỡi Liềm nằm ở phía tây quần đảo Hoàng Sa.',
            detailContent:
              '<p>Chính quyền Sài Gòn lập tức phát công hàm phản đối, đồng thời lệnh cho Hải quân vùng 1 Duyên hải điều thêm các tàu chiến gồm Trần Bình Trọng (HQ-5), Trần Khánh Dư (HQ-4) và hộ tống hạm Nhựt Tảo (HQ-10) tăng viện ra khu vực Hoàng Sa.</p>',
          },
          {
            id: 'hs74-n2',
            year: '1974',
            dateLabel: '17 – 18/1/1974',
            title: 'Đụng độ tiếp cận và yêu cầu rút lui hòa bình',
            description: 'Hai bên phát tín hiệu cảnh báo, đấu khẩu qua loa yêu cầu đối phương rời khỏi đảo. Một tốp lính thủy Việt Nam lên lại đảo Quang Hòa và Hữu Nhật để thu hồi cờ lạ và củng cố vị trí trú đóng.',
            locationName: 'Đảo Quang Hòa & Hữu Nhật',
            role: 'Đối đầu trực diện',
            thumbnailUrl: mapImg.url,
            mediaCaption: 'Tương quan lực lượng hải quân hai bên tăng nhanh trong ngày 18/1.',
            detailContent:
              '<p>Tới đêm 18/1/1974, phía Trung Quốc tiếp tục bổ sung thêm tàu tuần tra và tàu quét mìn trang bị hỏa lực bắn gần cơ động nhanh, nâng số lượng tàu chiến tại vùng biển Lưỡi Liềm lên đáng kể.</p>',
          },
          {
            id: 'hs74-n3',
            year: '1974',
            dateLabel: 'Sáng 19/1/1974',
            title: 'Trận hải chiến trên vùng biển Lưỡi Liềm',
            description: 'Sau nỗ lực đổ bộ của các toán lính Việt Nam lên đảo Quang Hòa gặp sức kháng cự từ đảo, cuộc giao chiến bằng pháo tàu nổ ra lúc 10 giờ 25 phút sáng giữa bốn chiến hạm dưới quyền Đại tá Hà Văn Ngạc và các tàu chiến Trung Quốc.',
            locationName: 'Vùng biển đảo Hoàng Sa',
            role: 'Giao chiến quyết liệt',
            thumbnailUrl: cover.url,
            mediaCaption: 'Cuộc đụng độ diễn ra trong điều kiện lực lượng phòng thủ Việt Nam thiếu hỗ trợ không quân.',
            detailContent:
              '<p>Mặc dù các tàu lớn của phía Việt Nam gây hư hại đáng kể cho tàu đối phương trong loạt bắn đầu, hỏa lực tập trung từ cự ly gần và sự xuất hiện của tàu tiếp viện đối phương đã khiến cả bốn chiến hạm Việt Nam trúng đạn; nặng nhất là hộ tống hạm HQ-10 (Nhựt Tảo) do Thiếu tá Hạm trưởng Ngụy Văn Thà chỉ huy bị chìm.</p>',
          },
          {
            id: 'hs74-n4',
            year: '1974',
            dateLabel: '20/1/1974',
            title: 'Trung Quốc chiếm đóng toàn bộ quần đảo Hoàng Sa',
            description: 'Lợi dụng khoảng trống phòng vệ và việc Hạm đội 7 của Hoa Kỳ giữ thái độ trung lập không can thiệp, hải quân – không quân Trung Quốc đổ bộ chiếm các đảo Hoàng Sa, Hữu Nhật và Quang Ảnh.',
            locationName: 'Toàn bộ quần đảo Hoàng Sa',
            role: 'Hệ quả pháp lý',
            thumbnailUrl: docImg.url,
            mediaCaption: 'Từ ngày 20/1/1974, toàn bộ quần đảo Hoàng Sa rơi vào sự kiểm soát bằng vũ lực của Trung Quốc.',
            detailContent:
              '<p>Ngay sau sự kiện, các tổ chức quốc tế và công luận Việt Nam đều bày tỏ quan ngại sâu sắc trước việc sử dụng vũ lực để thay đổi hiện trạng lãnh thổ trên biển Đông. Chính quyền Việt Nam Cộng hòa đã đề nghị đưa vấn đề ra Hội đồng Bảo an Liên Hợp Quốc nhưng không đạt được phiên họp do rào cản quyền phủ quyết.</p>',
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

      headingBlock('hs74-h-3col', 2, '3. Ý nghĩa và ba góc nhìn khách quan về sự kiện 1974'),
      sectionRow3Col(
        'hs74-3col',
        [
          calloutBlock(
            'hs74-c1',
            'Tưởng nhớ người ngã xuống',
            '<p>Trong trận hải chiến ngày 19/1/1974, <strong>74 binh sĩ</strong> (trong đó có Hạm trưởng HQ-10 Ngụy Văn Thà) đã hy sinh khi thực thi nhiệm vụ bảo vệ vùng biển và hải đảo của Tổ quốc. Tên tuổi của họ được lịch sử ghi nhận trong dòng chảy bảo vệ chủ quyền dân tộc.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'hs74-c2',
            'Nguyên tắc luật pháp quốc tế',
            '<p>Theo Hiến chương Liên Hợp Quốc (1945), việc <strong>sử dụng vũ lực để chiếm đóng lãnh thổ</strong> không bao giờ tạo ra danh nghĩa chủ quyền hợp pháp. Do đó, sự kiểm soát thực tế của Trung Quốc từ sau ngày 20/1/1974 không làm mất đi cơ sở chủ quyền của Việt Nam.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'hs74-c3',
            'Bối cảnh ngoại giao phức tạp',
            '<p>Trận hải chiến diễn ra giữa giai đoạn Hoa Kỳ đang xích lại gần Trung Quốc (sau chuyến thăm Bắc Kinh của Tổng thống Nixon năm 1972). Yếu tố đại cục của các cường quốc đã khiến Việt Nam đứng trước thế bất lợi đơn độc trên biển Đông.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      calloutBlock(
        'hs74-legal-callout',
        'Quan điểm nhất quán của Nhà nước Việt Nam về quần đảo Hoàng Sa',
        '<p>Sau ngày đất nước thống nhất (1975 – 1976), Nhà nước Cộng hòa Xã hội Chủ nghĩa Việt Nam kế thừa trọn vẹn các bằng chứng lịch sử và pháp lý từ mọi thời kỳ trước đó, nhiều lần công bố Sách trắng (1979, 1981, 1988) khẳng định chủ quyền không thể tranh cãi của Việt Nam đối với cả hai quần đảo <strong>Hoàng Sa</strong> và <strong>Trường Sa</strong>. Về phương diện hành chính, hiện nay Hoàng Sa là huyện đảo thuộc thành phố Đà Nẵng.</p><p>Lập trường xuyên suốt của Việt Nam trong thế kỷ XXI là kiên trì bảo vệ chủ quyền, quyền chủ quyền và quyền tài phán quốc gia bằng <strong>biện pháp hòa bình</strong>, dựa trên luật pháp quốc tế — đặc biệt là Hiến chương Liên Hợp Quốc và Công ước Liên Hợp Quốc về Luật Biển năm 1982 (UNCLOS 1982).</p>',
        CalloutVariant.SUCCESS,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: docImg.url,
            caption: 'Chủ quyền biển đảo được bảo vệ bền vững nhất bằng sự kết hợp giữa bằng chứng lịch sử, luật pháp quốc tế và sức mạnh đại đoàn kết.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      quoteBlock(
        'hs74-quote',
        'Không một quốc gia nào có thể dùng vũ lực để biến sự chiếm đóng bất hợp pháp thành chủ quyền hợp pháp. Chân lý lịch sử và luật pháp quốc tế luôn đứng về phía công lý.',
        'Nguyên tắc cơ bản của Hiến chương Liên Hợp Quốc & Luật pháp Quốc tế',
        'Áp dụng trong việc xem xét tư cách pháp lý của quần đảo Hoàng Sa sau năm 1974',
      ),

      faqBlock('hs74-faq', 'Câu hỏi thường gặp về Hải chiến Hoàng Sa 1974', [
        {
          id: 'hs74-f1',
          question: 'Trước tháng 1/1974, bên nào đang quản lý phần lớn quần đảo Hoàng Sa?',
          answer:
            'Từ năm 1956, Trung Quốc chiếm giữ đảo Phú Lâm thuộc nhóm An Vĩnh (phía đông). Toàn bộ nhóm đảo Lưỡi Liềm (phía tây, gồm đảo Hoàng Sa, Hữu Nhật, Quang Ảnh, Quang Hòa, Duy Mộng...) do chính quyền Việt Nam Cộng hòa kiểm soát hành chính, duy trì trạm khí tượng và đơn vị bảo vệ cho đến trước ngày 20/1/1974.',
        },
        {
          id: 'hs74-f2',
          question: 'Chiến sự ngày 19/1/1974 ảnh hưởng thế nào đến quần đảo Trường Sa?',
          answer:
            'Chính từ bài học mất Hoàng Sa đầu năm 1974, cả hai phía Việt Nam đều tăng cường chú trọng bảo vệ Trường Sa. Mùa xuân năm 1975, Hải quân nhân dân Việt Nam đã kịp thời giải phóng và tiếp quản các đảo thuộc quần đảo Trường Sa (như Song Tử Tây, Sơn Ca, Nam Yết, Sinh Tồn, Trường Sa Lớn) ngay trước ngày 30/4/1975.',
        },
      ]),

      calloutBlock(
        'hs74-expand',
        'Tư liệu mở rộng: Tư duy lịch sử khách quan khi tiếp cận sự kiện Hoàng Sa 1974',
        '<p>Trong sách giáo khoa Lịch sử hiện hành thuộc Chương trình GDPT 2018, sự kiện Hải chiến Hoàng Sa ngày 19/1/1974 được đưa vào giảng dạy một cách trang trọng, thẳng thắn và khách quan. Việc nghiên cứu sự kiện giúp thế hệ trẻ hiểu rõ hơn tính liên tục của chủ quyền lãnh thổ Việt Nam vượt lên trên sự khác biệt chế độ chính trị của từng thời kỳ lịch sử, đồng thời nâng cao ý thức tôn trọng sự thật lịch sử và trách nhiệm gìn giữ hòa bình, an ninh trên Biển Đông.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      textBlock(
        'hs74-closing',
        '<p>Hơn nửa thế kỷ đã trôi qua kể từ buổi sáng ngày 19/1/1974 trên vùng biển Lưỡi Liềm, sự kiện Hoàng Sa vẫn là một phần ký ức thiêng liêng trong lịch sử bảo vệ chủ quyền quốc gia của dân tộc Việt Nam. Việc lưu giữ đầy đủ tư liệu học thuật, giáo dục lòng yêu nước tỉnh táo và kiên trì con đường luật pháp quốc tế chính là cách thiết thực nhất để bảo toàn giá trị lịch sử của quần đảo Hoàng Sa đối với hôm nay và các thế hệ mai sau.</p>',
      ),

      quizBlock(
        'hs74-quiz',
        'Theo nguyên tắc cơ bản của luật pháp quốc tế (Hiến chương Liên Hợp Quốc 1945), việc sử dụng vũ lực để kiểm soát quần đảo Hoàng Sa vào tháng 1/1974 dẫn đến hệ quả pháp lý nào?',
        [
          {
            id: 'o1',
            text: 'Không tạo ra danh nghĩa chủ quyền hợp pháp và không làm mất đi quyền chủ quyền của Việt Nam',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Tự động chuyển giao vĩnh viễn chủ quyền hợp pháp cho bên thắng trận',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Chuyển quần đảo Hoàng Sa thành vùng biển tự do không thuộc bất kỳ quốc gia nào',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Làm vô hiệu hóa toàn bộ bằng chứng lịch sử từ thời chúa Nguyễn và nhà Nguyễn',
            isCorrect: false,
          },
        ],
        'Luật pháp quốc tế hiện đại nghiêm cấm việc sử dụng vũ lực để thụ đắc lãnh thổ; do đó sự kiểm soát thực tế phát sinh từ vũ lực ngày 20/1/1974 không tạo ra chủ quyền hợp pháp.',
      ),
    ],
  };
}

function buildHoChiMinhCampaign1975Article(imgs: VerifiedImageEntry[]): FlagshipArticleInput {
  const cover = imgAt(imgs, 0);
  const mapImg = imgAt(imgs, 1);
  const tankImg = imgAt(imgs, 2);
  const leaderImg = imgAt(imgs, 3);

  return {
    slug: 'chien-dich-ho-chi-minh-30-4-1975',
    title: 'Chiến dịch Hồ Chí Minh (26 – 30/4/1975): Kết thúc chiến tranh, thống nhất non sông sau 21 năm chia cắt',
    summary:
      'Là trận quyết chiến chiến lược cuối cùng của cuộc Tổng tiến công và nổi dậy mùa Xuân 1975, Chiến dịch Hồ Chí Minh diễn ra trong năm ngày thần tốc (26 – 30/4/1975) với năm cánh quân hợp vây Sài Gòn – Gia Định. Trưa 30/4/1975, lá cờ giải phóng tung bay trên nóc Dinh Độc Lập, khép lại hai thập kỷ chiến tranh và mở ra kỷ nguyên độc lập, thống nhất toàn vẹn đất nước.',
    categorySlug: 'chien-dich-tran-danh',
    topicSlug: 'khang-chien-chong-my-1954-1975',
    dateText: '26 – 30/4/1975',
    startYear: 1975,
    endYear: 1975,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Ngày 30/4/1975',
        'Giải phóng miền Nam, thống nhất đất nước',
        'Tổng tiến công mùa Xuân 1975',
        'Sự kiện 30 tháng 4',
      ],
      sources: [
        'Văn Tiến Dũng, Đại thắng mùa Xuân, NXB Quân đội Nhân dân.',
        'Viện Lịch sử Quân sự Việt Nam, Lịch sử kháng chiến chống Mỹ, cứu nước 1954–1975 (Tập VIII), NXB Chính trị Quốc gia.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
        'Viện Sử học, Lịch sử Việt Nam – Tập 13: Từ năm 1965 đến năm 1975, NXB Khoa học Xã hội.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'hcm75-media-lead',
        RowLayoutPresetId.MEDIA_LEAD_7_5,
        [
          galleryBlock('hcm75-carousel', {
            title: 'Bộ sưu tập tư liệu: Mùa Xuân 1975 và Chiến dịch Hồ Chí Minh',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Hình ảnh xe tăng tiến qua cổng Dinh Độc Lập ngày 30/4/1975, bản đồ 5 cánh quân hợp vây Sài Gòn và tư liệu ngày hòa bình.',
            items: toGalleryItems('hcm75-car', imgs.slice(0, Math.min(4, imgs.length))),
          }),
        ],
        [
          calloutBlock(
            'hcm75-profile',
            'Hồ sơ chiến dịch',
            '<ul><li><strong>Thời gian:</strong> 26 – 30/4/1975 (5 ngày đêm)</li><li><strong>Tên gọi chính thức:</strong> Quyết định ngày 14/4/1975</li><li><strong>Tư lệnh chiến dịch:</strong> Đại tướng Văn Tiến Dũng</li><li><strong>Chính ủy:</strong> Ông Phạm Hùng</li><li><strong>Lực lượng tham gia:</strong> 5 cánh quân chủ lực hợp đồng binh chủng</li><li><strong>Mốc kết thúc:</strong> 11 giờ 30 phút ngày 30/4/1975 tại Dinh Độc Lập</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('hcm75-h-context', 2, '1. Từ kế hoạch hai năm đến thời cơ lịch sử thần tốc 55 ngày đêm'),
      sectionRowWrap(
        'hcm75-wrap-left',
        RowLayoutMode.WRAP_LEFT,
        [
          singleImageBlock('hcm75-map-single', {
            url: mapImg.url,
            title: mapImg.title,
            caption: mapImg.caption,
            credit: mapImg.credit,
            yearLabel: mapImg.yearLabel,
            frameStyle: ImageFrameStyle.MUSEUM,
          }),
        ],
        [
          textBlock(
            'hcm75-context-text',
            '<p>Cuối năm 1974 – đầu năm 1975, tương quan lực lượng trên chiến trường miền Nam thay đổi nghiêng hẳn về phía cách mạng. Sau Hiệp định Paris năm 1973, quân đội Hoa Kỳ đã rút hoàn toàn; viện trợ tài chính và vũ khí của Quốc hội Mỹ dành cho chính quyền Sài Gòn bị cắt giảm đáng kể trong khi nền kinh tế miền Nam lâm vào khủng hoảng lạm phát nghiêm trọng. Thắng lợi của chiến dịch Đường 14 – Phước Long (tháng 12/1974 – tháng 1/1975) chứng minh quân đội Sài Gòn không đủ sức tái chiếm một tỉnh lỵ quan trọng, còn Hoa Kỳ cũng không còn khả năng quay lại can thiệp quân sự.</p><p>Từ thực tiễn ấy, Hội nghị Bộ Chính trị đầu tháng 1/1975 đề ra kế hoạch chiến lược giải phóng miền Nam trong <strong>hai năm 1975 – 1976</strong>, đồng thời nhấn mạnh nguyên tắc linh hoạt: <em>“Nếu thời cơ đến vào đầu hoặc cuối năm 1975 thì lập tức giải phóng miền Nam ngay trong năm 1975”</em>. Mục tiêu mở màn được lựa chọn chính xác là <strong>Tây Nguyên</strong> — địa bàn chiến lược hiểm yếu nhưng bị đối phương sơ hở phòng thủ ở thị xã Buôn Ma Thuột.</p><p>Ngày 10/3/1975, quân ta đánh chiếm <strong>Buôn Ma Thuột</strong>, làm sụp đổ hệ thống phòng ngự Tây Nguyên chỉ trong vài ngày. Trước quyết định rút lui hỗn loạn trên đường số 7 của chính quyền Sài Gòn, thế trận miền Trung tan vỡ nhanh chóng. Liên tiếp sau đó, Chiến dịch <strong>Huế – Đà Nẵng</strong> (21 – 29/3/1975) giải phóng cố đô Huế (26/3) và căn cứ liên hợp quân sự lớn thứ hai miền Nam là Đà Nẵng (29/3).</p><p>Nắm bắt thời cơ chín muồi chưa từng có, ngày 31/3/1975 Bộ Chính trị quyết định giải phóng Sài Gòn và toàn miền Nam trước mùa mưa (trong tháng 4/1975) với phương châm hành động <strong>“Thần tốc, táo bạo, bất ngờ, chắc thắng”</strong>. Ngày <strong>14/4/1975</strong>, chiến dịch giải phóng Sài Gòn – Gia Định được chính thức mang tên <strong>Chiến dịch Hồ Chí Minh</strong>.</p><p>Để thực hiện trận quyết chiến chiến lược này, hậu phương miền Bắc và tuyến vận tải Trường Sơn đã dốc toàn lực bảo đảm cơ động cho hàng chục vạn bộ đội, hàng nghìn xe tăng, pháo binh hạng nặng và hàng chục nghìn tấn đạn dược vượt hàng nghìn kilômét vào chiến trường Đông Nam Bộ đúng kế hoạch. Lực lượng tham gia được biên chế thành <strong>năm cánh quân hợp đồng binh chủng quy mô lớn</strong> tiến vào Sài Gòn từ năm hướng: <strong>hướng Bắc</strong> (Quân đoàn 1) đánh chiếm Bộ Tổng tham mưu và khu vực Gò Vấp; <strong>hướng Tây Bắc</strong> (Quân đoàn 3) đánh chiếm sân bay Tân Sơn Nhất và căn cứ Đồng Dù; <strong>hướng Đông</strong> (Quân đoàn 4) phá vỡ tuyến phòng thủ Xuân Lộc – Biên Hòa và tiến vào trung tâm; <strong>hướng Đông Nam</strong> (Quân đoàn 2) vượt cầu Đồng Nai, cầu Sài Gòn đánh thẳng vào Dinh Độc Lập; và <strong>hướng Tây – Tây Nam</strong> (Đoàn 232 tương đương quân đoàn) đánh chiếm Biệt khu Thủ đô và Tổng nha Cảnh sát.</p><p>Cách bố trí thế trận bao vây khép kín, đánh thẳng vào các cơ quan đầu não kết hợp với việc cô lập lực lượng đối phương tại vòng ngoài đã làm phá sản hoàn toàn ý đồ co cụm tử thủ tại khu vực nội đô. Nhờ đó, chiến dịch kết thúc nhanh gọn hơn nhiều so với dự báo quân sự của giới quan sát quốc tế, hạn chế đáng kể thương vong cho dân thường và bảo tồn được phần lớn diện mạo đô thị của thành phố lớn nhất miền Nam.</p>',
          ),
        ],
        40,
      ),

      headingBlock('hcm75-h-timeline', 2, '2. Trục thời gian 5 ngày thần tốc và giây phút trưa 30/4/1975'),
      timelineBlock(
        'hcm75-timeline',
        'Diễn biến Chiến dịch Hồ Chí Minh (26 – 30/4/1975)',
        'Sự phối hợp nhịp nhàng giữa năm cánh quân chủ lực trên bộ và lực lượng giải phóng quần đảo Trường Sa trên biển.',
        [
          {
            id: 'hcm75-n1',
            year: '1975',
            dateLabel: '14 – 29/4/1975',
            title: 'Giải phóng các đảo thuộc quần đảo Trường Sa',
            description: 'Song song với mũi tiến công đất liền, Hải quân nhân dân Việt Nam kịp thời cơ động tiếp quản các đảo Song Tử Tây, Sơn Ca, Nam Yết, Sinh Tồn và Trường Sa Lớn, bảo vệ chủ quyền biển đảo.',
            locationName: 'Quần đảo Trường Sa',
            role: 'Mặt trận biển',
            thumbnailUrl: mapImg.url,
          },
          {
            id: 'hcm75-n2',
            year: '1975',
            dateLabel: '26 – 28/4/1975',
            title: 'Phá vỡ tuyến phòng thủ vòng ngoài',
            description: 'Từ chiều 26/4, năm cánh quân đồng loạt nổ súng đột phá phòng tuyến từ xa tại Xuân Lộc, Trảng Bom, Nước Trong, Long Thành và Củ Chi, khép chặt vòng vây quanh nội đô Sài Gòn.',
            locationName: 'Ngoại vi Sài Gòn – Gia Định',
            role: 'Mở màn chiến dịch',
            thumbnailUrl: cover.url,
          },
          {
            id: 'hcm75-n3',
            year: '1975',
            dateLabel: '29/4/1975',
            title: 'Đánh tan và cô lập các cụm phòng ngự then chốt',
            description: 'Các quân đoàn thọc sâu tiến sát các cửa ngõ cầu Sài Gòn, xa lộ Biên Hòa, Hóc Môn, Phú Lâm; người Mỹ triển khai chiến dịch sơ tán trực thăng khẩn cấp khỏi trung tâm thành phố.',
            locationName: 'Các cửa ngõ Sài Gòn',
            role: 'Tổng công kích',
            thumbnailUrl: leaderImg.url,
          },
          {
            id: 'hcm75-n4',
            year: '1975',
            dateLabel: '11h30 ngày 30/4/1975',
            title: 'Tiến vào Dinh Độc Lập — toàn thắng',
            description: 'Các xe tăng Quân đoàn 2 tiến qua cổng Dinh Độc Lập lúc 10h45; Tổng thống Dương Văn Minh tuyên bố đầu hàng không điều kiện. 11h30 lá cờ Giải phóng tung bay trên nóc Dinh, kết thúc chiến tranh.',
            locationName: 'Dinh Độc Lập, Sài Gòn',
            role: 'Toàn thắng',
            thumbnailUrl: tankImg.url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      headingBlock('hcm75-h-3col', 2, '3. Đặc điểm nổi bật của chiến dịch kết thúc chiến tranh'),
      sectionRow3Col(
        'hcm75-3col',
        [
          calloutBlock(
            'hcm75-c1',
            'Năm mục tiêu then chốt',
            '<p>Năm cánh quân tiến thẳng vào năm cơ quan đầu não: <strong>Dinh Độc Lập</strong>, Bộ Tổng tham mưu, Biệt khu Thủ đô, Tổng nha Cảnh sát và sân bay Tân Sơn Nhất — làm tê liệt hoàn toàn bộ máy chỉ huy đối phương trong thời gian ngắn nhất.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'hcm75-c2',
            'Giảm thiểu tàn phá đô thị',
            '<p>Nhờ phối hợp nhịp nhàng giữa mũi thọc sâu thần tốc với lực lượng biệt động nội thành và nhân dân gìn giữ cầu cống, nhà máy điện – nước, trung tâm <strong>Sài Gòn – Gia Định</strong> gần như được bảo toàn nguyên vẹn khi hòa bình lập lại.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'hcm75-c3',
            'Khép lại chiến tranh miền Nam',
            '<p>Ngày <strong>2/5/1975</strong>, các tỉnh cuối cùng ở đồng bằng sông Cửu Long và các đảo ven bờ phía Nam được giải phóng hoàn toàn trong hòa bình, chấm dứt 21 năm chia cắt và 30 năm chiến tranh liên tiếp trên đất nước Việt Nam.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      comparisonTableBlock(
        'hcm75-compare',
        'Dự kiến kế hoạch ban đầu (1/1975) và thực tế diễn biến mùa Xuân 1975',
        'Kế hoạch hai năm (1/1975)',
        'Thực tế thần tốc (3 – 4/1975)',
        [
          {
            criteria: 'Thời gian hoàn thành',
            colA: 'Dự kiến trong hai năm 1975 – 1976',
            colB: 'Hoàn tất trong đúng 55 ngày đêm (4/3 – 30/4/1975)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Chiến dịch quyết định',
            colA: 'Tạo bàn đạp năm 1975, tổng công kích năm 1976',
            colB: 'Liên tiếp Tây Nguyên, Huế – Đà Nẵng và Chiến dịch Hồ Chí Minh',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mức độ bảo toàn cơ sở hạ tầng đô thị',
            colA: 'Đề cao yêu cầu tránh chiến tranh phá hủy lâu dài ở thành phố lớn',
            colB: 'Sài Gòn – Gia Định được tiếp quản tương đối nguyên vẹn',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
          {
            criteria: 'Mục tiêu cuối cùng',
            colA: 'Chấm dứt chiến tranh, hoàn toàn giải phóng miền Nam, thống nhất Tổ quốc',
            colB: 'Đạt trọn vẹn mục tiêu lịch sử vào ngày 30/4 – 2/5/1975',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      sectionRow2Col(
        'hcm75-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('hcm75-char-vtd', {
            name: 'Đại tướng Văn Tiến Dũng',
            years: '1917 – 2002',
            role: 'Tổng Tham mưu trưởng QĐNDVN, Tư lệnh Chiến dịch Hồ Chí Minh',
            summary:
              'Là người trực tiếp chỉ đạo mặt trận Tây Nguyên (3/1975) và giữ cương vị Tư lệnh Chiến dịch Hồ Chí Minh (4/1975). Ông đã cụ thể hóa xuất sắc phương châm “thần tốc, táo bạo, bất ngờ, chắc thắng” trong việc điều phối hiệp đồng binh chủng quy mô lớn.',
            avatarUrl: leaderImg.url,
          }),
        ],
        [
          quoteBlock(
            'hcm75-quote',
            'Thần tốc, thần tốc hơn nữa; táo bạo, táo bạo hơn nữa; tranh thủ từng giờ, từng phút, xốc tới mặt trận, giải phóng miền Nam.',
            'Đại tướng Võ Nguyên Giáp',
            'Bức điện mệnh lệnh lịch sử ngày 7/4/1975 gửi toàn thể các đơn vị trên đường tiến về Sài Gòn',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'hcm75-significance',
        'Ý nghĩa lịch sử và tinh thần hòa giải sau ngày 30/4/1975',
        '<p>Ngày 30/4/1975 khép lại chặng đường đầy hy sinh gian khổ của cả dân tộc trong thế kỷ XX, đồng thời mở ra kỷ nguyên độc lập, thống nhất và toàn vẹn lãnh thổ từ Mũi Cà Mau đến biên giới phía Bắc. Từ góc độ lịch sử nhân văn hiện đại, việc nhìn nhận ngày 30/4/1975 không chỉ dừng ở chiến thắng quân sự mà còn là <strong>ngày chấm dứt đau thương chiến tranh, mở đường cho hòa hợp dân tộc</strong> và khát vọng xây dựng đất nước hòa bình, phát triển.</p><p>Trên trường quốc tế, kết thúc cuộc chiến tranh Việt Nam năm 1975 tạo ra bước ngoặt sâu sắc trong trật tự địa chính trị Đông Nam Á thời kỳ cuối Chiến tranh Lạnh và để lại nhiều bài học sâu xa về giá trị của hòa bình, độc lập tự chủ và ngoại giao mềm dẻo.</p>',
        CalloutVariant.SUCCESS,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: tankImg.url,
            caption: 'Sự kiện trưa 30/4/1975 đánh dấu giây phút kết thúc 30 năm chiến tranh tại Việt Nam.',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      calloutBlock(
        'hcm75-expand',
        'Tư liệu mở rộng: Hai chiếc xe tăng 843 và 390 tại cổng Dinh Độc Lập',
        '<p>Sáng 30/4/1975, hai chiếc xe tăng thuộc Lữ đoàn tăng thiết giáp 203 (Quân đoàn 2) tiến vào khuôn viên Dinh Độc Lập là xe tăng số hiệu <strong>843</strong> (do đại đội trưởng Bùi Quang Thận chỉ huy, húc cổng phụ bên trái rồi mang cờ chạy lên nóc Dinh) và xe tăng số hiệu <strong>390</strong> (do chính trị viên Vũ Đăng Toàn chỉ huy, húc đổ cánh cổng chính). Hai hiện vật lịch sử này hiện được công nhận là Bảo vật Quốc gia tại Việt Nam.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      faqBlock('hcm75-faq', 'Câu hỏi thường gặp về Chiến dịch Hồ Chí Minh 1975', [
        {
          id: 'hcm75-f1',
          question: 'Chiến dịch Hồ Chí Minh kéo dài bao nhiêu ngày?',
          answer:
            'Chiến dịch Hồ Chí Minh (phần quyết chiến cuối cùng tại Sài Gòn – Gia Định) diễn ra trong 5 ngày đêm từ 17h ngày 26/4 đến 11h30 ngày 30/4/1975. Toàn bộ cuộc Tổng tiến công và nổi dậy mùa Xuân 1975 kéo dài 55 ngày đêm (từ 4/3 đến 30/4/1975).',
        },
        {
          id: 'hcm75-f2',
          question: 'Tỉnh cuối cùng ở miền Nam hoàn toàn giải phóng vào ngày nào?',
          answer:
            'Ngày 2/5/1975, các tỉnh cuối cùng ở khu vực đồng bằng sông Cửu Long (như Châu Đốc, Rạch Giá) và các đảo phía Nam hoàn toàn được giải phóng, khép lại trọn vẹn chiến dịch mùa Xuân 1975.',
        },
      ]),

      textBlock(
        'hcm75-closing',
        '<p>Chiến dịch Hồ Chí Minh là bản tổng kết sâu sắc nhất về nghệ thuật chỉ đạo chiến tranh kết hợp nắm bắt thời cơ chiến lược trong lịch sử Việt Nam hiện đại. Ngay sau ngày hòa bình 30/4/1975, nhiệm vụ trọng tâm của cả nước lập tức chuyển sang khôi phục kinh tế, hàn gắn vết thương chiến tranh và tiến hành <strong>thống nhất đất nước về mặt nhà nước</strong> trong năm 1975 – 1976.</p>',
      ),

      quizBlock(
        'hcm75-quiz',
        'Trong cuộc Tổng tiến công và nổi dậy mùa Xuân 1975, ba chiến dịch lớn nối tiếp nhau theo đúng trình tự thời gian nào?',
        [
          {
            id: 'o1',
            text: 'Chiến dịch Tây Nguyên → Chiến dịch Huế – Đà Nẵng → Chiến dịch Hồ Chí Minh',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Chiến dịch Hồ Chí Minh → Chiến dịch Tây Nguyên → Chiến dịch Huế – Đà Nẵng',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Chiến dịch Huế – Đà Nẵng → Chiến dịch Tây Nguyên → Chiến dịch Điện Biên Phủ',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Chiến dịch Phước Long → Chiến dịch Biên Giới → Chiến dịch Hồ Chí Minh',
            isCorrect: false,
          },
        ],
        'Cuộc Tổng tiến công và nổi dậy mùa Xuân 1975 diễn ra theo chuỗi liên hoàn: Tây Nguyên (4 – 24/3), Huế – Đà Nẵng (21 – 29/3) và trận quyết chiến cuối cùng là Chiến dịch Hồ Chí Minh (26 – 30/4/1975).',
      ),
    ],
  };
}

function buildReunification1976Article(imgs: VerifiedImageEntry[]): FlagshipArticleInput {
  const cover = imgAt(imgs, 0);
  const flagImg = imgAt(imgs, 2);
  const leaderImg = imgAt(imgs, 3);

  return {
    slug: 'tai-thong-nhat-nuoc-chxhcn-viet-nam-2-7-1976',
    title: 'Tái thống nhất đất nước về mặt nhà nước: Thành lập nước Cộng hòa Xã hội Chủ nghĩa Việt Nam (2/7/1976)',
    summary:
      'Sau ngày 30/4/1975, mặc dù đã thống nhất về mặt lãnh thổ, Việt Nam vẫn tạm thời tồn tại hai hệ thống nhà nước ở hai miền. Qua Hội nghị Hiệp thương chính trị (11/1975) và cuộc Tổng tuyển cử cả nước (25/4/1976), Quốc hội khóa VI đã quyết định thành lập nước Cộng hòa Xã hội Chủ nghĩa Việt Nam vào ngày 2/7/1976, hoàn tất trọn vẹn công cuộc thống nhất non sông.',
    categorySlug: 'chinh-quyen-hien-dai',
    topicSlug: 'thong-nhat-bao-ve-to-quoc-1975-1986',
    dateText: '2/7/1976',
    startYear: 1976,
    endYear: 1976,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Thống nhất Việt Nam 1976',
        'Kỳ họp thứ nhất Quốc hội khóa VI',
        'Nước CHXHCN Việt Nam ra đời',
        'Tổng tuyển cử 25/4/1976',
      ],
      sources: [
        'Văn phòng Quốc hội, Lịch sử Quốc hội Việt Nam – Tập 3 (1976–1992), NXB Chính trị Quốc gia.',
        'Viện Sử học, Lịch sử Việt Nam – Tập 14: Từ năm 1975 đến năm 1986, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'tn76-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'tn76-profile',
            'Hồ sơ hiến định',
            '<ul><li><strong>Ngày thông qua:</strong> 2/7/1976</li><li><strong>Cơ quan quyết định:</strong> Quốc hội khóa VI, kỳ họp thứ nhất</li><li><strong>Quốc hiệu mới:</strong> Cộng hòa Xã hội Chủ nghĩa Việt Nam</li><li><strong>Thủ đô:</strong> Hà Nội</li><li><strong>Quốc kỳ:</strong> Cờ đỏ sao vàng năm cánh</li><li><strong>Chủ tịch nước đầu tiên:</strong> Tôn Đức Thắng</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'tn76-lead',
            '<p>Chiến thắng ngày 30/4/1975 đã chấm dứt chiến tranh và khôi phục sự thống nhất về mặt lãnh thổ trên toàn dải đất Việt Nam. Tuy nhiên, trong hơn một năm chuyển tiếp đầu tiên (1975 – 1976), về phương diện pháp lý và tổ chức hành chính, đất nước vẫn còn tồn tại song song hai cơ cấu nhà nước khác nhau: <strong>Việt Nam Dân chủ Cộng hòa</strong> ở miền Bắc và <strong>Cộng hòa miền Nam Việt Nam</strong> ở miền Nam.</p><p>Để đáp ứng nguyện vọng tha thiết của nhân dân cả nước, khắc phục hậu quả chiến tranh và tạo một đại diện pháp lý duy nhất trên trường quốc tế, tiến trình <strong>thống nhất đất nước về mặt nhà nước</strong> được triển khai bài bản qua ba bước liên tiếp — kết tinh bằng nghị quyết lịch sử ngày <strong>2/7/1976</strong> khai sinh nước Cộng hòa Xã hội Chủ nghĩa Việt Nam.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('tn76-h-need', 2, '1. Vì sao cần thống nhất ngay về mặt nhà nước sau năm 1975?'),
      sectionRowWrap(
        'tn76-wrap-right',
        RowLayoutMode.WRAP_RIGHT,
        [
          galleryBlock('tn76-strip', {
            title: 'Dải ảnh lưu trữ: Quốc hội khóa VI & lễ chào cờ 1976',
            layout: MediaDisplayLayout.STRIP,
            frameStyle: ImageFrameStyle.ARCHIVE,
            caption: 'Hình ảnh Hội trường Ba Đình, cử tri cả nước đi bỏ phiếu ngày 25/4/1976 và phiên họp lịch sử ngày 2/7/1976.',
            items: toGalleryItems('tn76-strip', imgs.slice(0, Math.min(4, imgs.length))),
          }),
        ],
        [
          textBlock(
            'tn76-need-text',
            '<p>Sự tồn tại tạm thời của hai bộ máy chính quyền khác nhau ở hai miền sau tháng 5/1975 đã nảy sinh hàng loạt trở ngại thực tế. Về kinh tế, miền Bắc và miền Nam có hai hệ thống tiền tệ, cơ chế giá cả, thuế khóa và kế hoạch hóa hoàn toàn khác biệt, khiến việc lưu thông hàng hóa, phân bổ nguồn lực cứu trợ và tái thiết hạ tầng giao thông Bắc – Nam gặp nhiều ách tắc.</p><p>Về mặt xã hội và quốc phòng, công cuộc khôi phục ổn định trật tự, rà phá bom mìn, khôi phục đường sắt Thống Nhất và bảo vệ chủ quyền biên giới, hải đảo đòi hỏi một sự chỉ huy thống nhất và một hệ thống pháp luật đồng bộ trên phạm vi toàn quốc. Trên phương diện ngoại giao, việc tồn tại hai chính phủ khác nhau không còn phù hợp với thực tiễn đất nước đã liền một dải và làm phát sinh vướng mắc trong tiến trình gia nhập các tổ chức đa phương lớn, đặc biệt là <strong>Liên Hợp Quốc</strong>.</p><p>Chính vì vậy, tháng 8/1975, Hội nghị lần thứ 24 Ban Chấp hành Trung ương Đảng Lao động Việt Nam đề ra nhiệm vụ trọng tâm và cấp bách là <em>“hoàn thành thống nhất đất nước”</em> trên tất cả các lĩnh vực chính trị, hành chính, kinh tế, văn hóa và ngoại giao.</p>',
          ),
        ],
        40,
      ),

      galleryBlock('tn76-grid', {
        title: 'Biểu tượng quốc gia và tư liệu hiến định năm 1976',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Các biểu tượng quốc gia chính thức được Quốc hội khóa VI thông qua ngày 2/7/1976 tại Hà Nội.',
        items: toGalleryItems('tn76-grid', imgs.slice(0, Math.min(4, imgs.length))),
      }),

      headingBlock('tn76-h-timeline', 2, '2. Ba bước hoàn tất thống nhất nhà nước (1975 – 1977)'),
      timelineBlock(
        'tn76-timeline',
        'Lộ trình tái thống nhất thể chế và hội nhập Liên Hợp Quốc',
        'Từ Hội nghị Hiệp thương chính trị tại Sài Gòn đến ngày lá cờ Việt Nam tung bay tại trụ sở Liên Hợp Quốc.',
        [
          {
            id: 'tn76-n1',
            year: '1975',
            dateLabel: '15 – 21/11/1975',
            title: 'Hội nghị Hiệp thương chính trị tại Sài Gòn',
            description: 'Hai đoàn đại biểu miền Bắc (do ông Trường Chinh dẫn đầu) và miền Nam (do ông Phạm Hùng dẫn đầu) thống nhất hoàn toàn về chủ trương tổ chức tổng tuyển cử bầu Quốc hội chung cả nước.',
            locationName: 'Sài Gòn (Hội trường Thống Nhất)',
            role: 'Thỏa thuận chính trị',
          },
          {
            id: 'tn76-n2',
            year: '1976',
            dateLabel: '25/4/1976',
            title: 'Tổng tuyển cử chung toàn quốc',
            description: 'Hơn 23 triệu cử tri (đạt 98,77% tổng số cử tri) trên khắp cả nước nô nức đi bỏ phiếu bầu ra 492 đại biểu Quốc hội khóa VI — đại diện cho các dân tộc, tôn giáo và mọi tầng lớp nhân dân.',
            locationName: 'Toàn quốc',
            role: 'Ý chí cử tri',
          },
          {
            id: 'tn76-n3',
            year: '1976',
            dateLabel: '2/7/1976',
            title: 'Khai sinh nước Cộng hòa Xã hội Chủ nghĩa Việt Nam',
            description: 'Tại kỳ họp thứ nhất Quốc hội khóa VI ở Hà Nội, các đại biểu thông qua quyết định lịch sử về quốc hiệu, quốc kỳ, quốc ca, thủ đô và bộ máy lãnh đạo nhà nước thống nhất.',
            locationName: 'Hội trường Ba Đình, Hà Nội',
            role: 'Quyết định lịch sử',
          },
          {
            id: 'tn76-n4',
            year: '1976',
            dateLabel: '31/12/1976',
            title: 'Thông tuyến đường sắt Thống Nhất Bắc – Nam',
            description: 'Sau hơn một năm lao động khẩn trương khôi phục hơn 1.700 km đường ray bị hư hại trong chiến tranh, chuyến tàu Thống Nhất đầu tiên nối liền Hà Nội – TP. Hồ Chí Minh chính thức lăn bánh.',
            locationName: 'Hà Nội – TP. Hồ Chí Minh',
            role: 'Kết nối hạ tầng',
          },
          {
            id: 'tn76-n5',
            year: '1977',
            dateLabel: '20/9/1977',
            title: 'Gia nhập Liên Hợp Quốc',
            description: 'Nước CHXHCN Việt Nam chính thức trở thành thành viên thứ 149 của Liên Hợp Quốc, khẳng định tư cách pháp lý thống nhất và vị thế bình đẳng trong cộng đồng quốc tế.',
            locationName: 'New York, Hoa Kỳ',
            role: 'Hội nhập quốc tế',
          },
        ],
        TimelineOrientation.VERTICAL,
        {
          sceneStyle: TimelineSceneStyle.CHRONO_MINIMAL,
          showLocation: true,
          showRole: true,
        },
      ),

      headingBlock('tn76-h-3col', 2, '3. Các quyết nghị trọng đại ngày 2/7/1976'),
      sectionRow3Col(
        'tn76-3col',
        [
          calloutBlock(
            'tn76-c1',
            'Quốc hiệu & Thủ đô',
            '<p>Đặt tên nước là <strong>Cộng hòa Xã hội Chủ nghĩa Việt Nam</strong>. Quyết định Thủ đô là <strong>Hà Nội</strong>; thành phố Sài Gòn – Gia Định chính thức mang tên <strong>Thành phố Hồ Chí Minh</strong>.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'tn76-c2',
            'Quốc kỳ, Quốc huy, Quốc ca',
            '<p>Quốc kỳ là lá cờ đỏ sao vàng năm cánh; Quốc ca là bài <em>Tiến quân ca</em> (Văn Cao); Quốc huy hình tròn nền đỏ mang hình bông lúa, bánh xe răng cưa và ngôi sao vàng năm cánh ghi dòng chữ quốc hiệu mới.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'tn76-c3',
            'Nhân sự lãnh đạo cấp cao',
            '<p>Quốc hội bầu ông <strong>Tôn Đức Thắng</strong> làm Chủ tịch nước; ông Nguyễn Lương Bằng và ông Nguyễn Hữu Thọ làm Phó Chủ tịch nước; ông <strong>Trường Chinh</strong> làm Chủ tịch Ủy ban Thường vụ Quốc hội; ông <strong>Phạm Văn Đồng</strong> làm Thủ tướng Chính phủ.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      comparisonTableBlock(
        'tn76-compare',
        'Cơ cấu nhà nước Việt Nam trước và sau ngày 2/7/1976',
        'Trước ngày 2/7/1976 (1975 – giữa 1976)',
        'Từ ngày 2/7/1976 trở đi',
        [
          {
            criteria: 'Số lượng hệ thống chính quyền',
            colA: 'Hai bộ máy nhà nước tồn tại song song ở hai miền',
            colB: 'Một nhà nước thống nhất duy nhất trên phạm vi toàn quốc',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quốc hiệu sử dụng',
            colA: 'VNDCCH (miền Bắc) và Cộng hòa miền Nam Việt Nam (miền Nam)',
            colB: 'Cộng hòa Xã hội Chủ nghĩa Việt Nam',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Cơ quan quyền lực nhà nước cao nhất',
            colA: 'Quốc hội miền Bắc và Chính phủ Cách mạng Lâm thời miền Nam',
            colB: 'Quốc hội khóa VI gồm 492 đại biểu cả nước',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Đại diện tại Liên Hợp Quốc',
            colA: 'Vướng mắc về tư cách hai thực thể nhà nước riêng biệt',
            colB: 'Một tư cách pháp lý thống nhất (gia nhập ngày 20/9/1977)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Độc lập, chủ quyền lãnh thổ',
            colA: 'Hoàn toàn thống nhất về lãnh thổ từ sau 30/4/1975',
            colB: 'Củng cố toàn vẹn từ lãnh thổ đến thể chế pháp lý',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      sectionRow2Col(
        'tn76-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('tn76-char-tdt', {
            name: 'Tôn Đức Thắng',
            years: '1888 – 1980',
            role: 'Chủ tịch nước đầu tiên của nước Cộng hòa Xã hội Chủ nghĩa Việt Nam',
            summary:
              'Nhà cách mạng lão thành xuất thân từ miền Nam (An Giang), từng kế nhiệm Chủ tịch Hồ Chí Minh từ năm 1969. Việc Quốc hội khóa VI bầu ông giữ cương vị Chủ tịch nước thống nhất mang ý nghĩa biểu tượng sâu sắc về khối đại đoàn kết Bắc – Nam sum họp một nhà.',
            avatarUrl: leaderImg.url,
          }),
        ],
        [
          quoteBlock(
            'tn76-quote',
            'Nước Việt Nam là một, dân tộc Việt Nam là một. Sông có thể cạn, núi có thể mòn, song chân lý ấy không bao giờ thay đổi.',
            'Chủ tịch Hồ Chí Minh',
            'Tuyên ngôn bất hủ được nhắc lại trong kỳ họp lịch sử Quốc hội khóa VI (1976)',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      calloutBlock(
        'tn76-significance',
        'Ý nghĩa đối với tiến trình hiện đại hóa và những thách thức đầu tiên',
        '<p>Sự ra đời của nước Cộng hòa Xã hội Chủ nghĩa Việt Nam ngày 2/7/1976 là điều kiện tiên quyết để cả nước tập trung tổng lực khắc phục hậu quả chiến tranh, thống nhất hệ thống tiền tệ (tháng 5/1978), khôi phục công nghiệp – nông nghiệp và xây dựng Hiến pháp năm 1980. Đồng thời, một nhà nước thống nhất cũng giúp Việt Nam củng cố thế phòng thủ vững chắc trước những thử thách an ninh biên giới phức tạp cuối thập niên 1970.</p><p>Nhìn một cách khách quan, bên cạnh ý nghĩa lịch sử vĩ đại về chủ quyền và đoàn kết dân tộc, việc sớm mở rộng mô hình kinh tế kế hoạch hóa tập trung bao cấp trên cả nước sau năm 1976 về sau cũng bộc lộ nhiều hạn chế về hiệu quả sản xuất — trở thành bài học thực tiễn quan trọng thúc đẩy công cuộc <strong>Đổi Mới năm 1986</strong>.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: flagImg.url,
            caption: 'Sự kiện ngày 2/7/1976 mở đường cho Việt Nam bước vào Liên Hợp Quốc năm 1977.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      faqBlock('tn76-faq', 'Câu hỏi thường gặp về sự kiện tái thống nhất 1976', [
        {
          id: 'tn76-f1',
          question: 'Quốc hiệu “Cộng hòa Xã hội Chủ nghĩa Việt Nam” chính thức bắt đầu từ ngày nào?',
          answer:
            'Quốc hiệu này được Quốc hội khóa VI chính thức thông qua vào ngày 2/7/1976 tại kỳ họp thứ nhất họp ở Hà Nội, thay thế cho quốc hiệu Việt Nam Dân chủ Cộng hòa (ra đời từ năm 1945) và tên gọi Cộng hòa miền Nam Việt Nam.',
        },
        {
          id: 'tn76-f2',
          question: 'Thủ đô Sài Gòn – Gia Định được đổi tên thành Thành phố Hồ Chí Minh khi nào?',
          answer:
            'Cùng trong ngày 2/7/1976, Quốc hội khóa VI chính thức thông qua nghị quyết đổi tên thành phố Sài Gòn – Gia Định thành Thành phố Hồ Chí Minh.',
        },
      ]),

      calloutBlock(
        'tn76-expand',
        'Tư liệu mở rộng: Hành trình thống nhất hệ thống tiền tệ và Hiến pháp 1980',
        '<p>Sau ngày 2/7/1976, việc nhất thể hóa đất nước tiếp tục diễn ra mạnh mẽ trên các lĩnh vực pháp luật và tài chính. Ngày <strong>3/5/1978</strong>, Việt Nam tiến hành đổi tiền trên phạm vi cả nước để hợp nhất hai đồng tiền miền Bắc và miền Nam thành một đồng Việt Nam duy nhất. Đến ngày <strong>18/12/1980</strong>, Quốc hội khóa VI thông qua bản <strong>Hiến pháp năm 1980</strong> — bản hiến pháp đầu tiên của nước Việt Nam thống nhất sau chiến tranh.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      textBlock(
        'tn76-closing',
        '<p>Từ ngày 2/7/1976, giấc mơ về một nước Việt Nam độc lập, thống nhất, có một Quốc hội chung, một Chính phủ chung và một vị thế pháp lý duy nhất trên trường quốc tế đã trở thành hiện thực trọn vẹn. Cột mốc lịch sử ấy khép lại hai mươi mốt năm chia cắt, đặt viên gạch nền tảng vững chắc cho cả hành trình bảo vệ Tổ quốc, Đổi Mới kinh tế năm 1986 và hội nhập toàn cầu hôm nay.</p>',
      ),

      quizBlock(
        'tn76-quiz',
        'Quyết nghị nào sau đây được kỳ họp thứ nhất Quốc hội khóa VI thông qua vào ngày 2/7/1976?',
        [
          {
            id: 'o1',
            text: 'Quyết định quốc hiệu là Cộng hòa Xã hội Chủ nghĩa Việt Nam, Thủ đô là Hà Nội và đổi tên Sài Gòn – Gia Định thành Thành phố Hồ Chí Minh',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Phát động công cuộc Đổi Mới toàn diện nền kinh tế thị trường định hướng xã hội chủ nghĩa',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Chính thức kết nạp Việt Nam trở thành thành viên thứ 7 của ASEAN',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Tổ chức cuộc Tổng tuyển cử bầu Quốc hội đầu tiên của nước Việt Nam Dân chủ Cộng hòa',
            isCorrect: false,
          },
        ],
        'Ngày 2/7/1976, Quốc hội khóa VI thông qua quốc hiệu Cộng hòa Xã hội Chủ nghĩa Việt Nam, Quốc kỳ cờ đỏ sao vàng, Quốc ca Tiến quân ca, Thủ đô Hà Nội và đổi tên thành phố Sài Gòn – Gia Định thành Thành phố Hồ Chí Minh.',
      ),
    ],
  };
}

export function getPart4Articles(): FlagshipArticleInput[] {
  const verifiedImagesPath = path.join(__dirname, 'verified-images.json');
  const verifiedImages = loadVerifiedImagesMap(verifiedImagesPath);

  return [
    buildGeneva1954Article(pickArticleImages(verifiedImages, 'hiep-dinh-geneve-20-7-1954', 4)),
    buildDongKhoiArticle(pickArticleImages(verifiedImages, 'phong-trao-dong-khoi-1959-1960', 4)),
    buildTet1968Article(pickArticleImages(verifiedImages, 'tong-tien-cong-tet-mau-than-1968', 4)),
    buildDienBienPhuTrenKhongArticle(
      pickArticleImages(verifiedImages, 'dien-bien-phu-tren-khong-12-1972', 4),
    ),
    buildParis1973Article(pickArticleImages(verifiedImages, 'hiep-dinh-paris-27-1-1973', 4)),
    buildHoangSa1974Article(pickArticleImages(verifiedImages, 'hai-chien-hoang-sa-19-1-1974', 4)),
    buildHoChiMinhCampaign1975Article(
      pickArticleImages(verifiedImages, 'chien-dich-ho-chi-minh-30-4-1975', 4),
    ),
    buildReunification1976Article(
      pickArticleImages(verifiedImages, 'tai-thong-nhat-nuoc-chxhcn-viet-nam-2-7-1976', 4),
    ),
  ];
}
