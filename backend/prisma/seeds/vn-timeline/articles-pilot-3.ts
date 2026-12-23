/**
 * 3 bài viết flagship mẫu đại diện 3 thể loại & 6+ biến thể bố cục nâng cao native HISGO:
 * - Bài 1 (dinh-bo-linh-lap-dai-co-viet-968): MAGAZINE_4_8 + WRAP_LEFT (bao BST CAROUSEL) + THREE_COLUMNS + STRIP/ARCHIVE + CALLOUT media RIGHT + CALLOUT collapsible
 * - Bài 2 (chien-dich-dien-bien-phu-1954-toan-canh): WRAP_RIGHT (bao bản đồ SINGLE/MUSEUM) + CAROUSEL/MUSEUM + THREE_COLUMNS + TIMELINE MUSEUM_SPLIT (ảnh + xổ chi tiết) + SYMMETRIC_6_6 (CHARACTER + QUOTE) + CALLOUT collapsible
 * - Bài 3 (binh-thuong-hoa-viet-my-va-gia-nhap-asean-1995): WRAP_LEFT (bao BST CAROUSEL) + TIMELINE CINEMATIC_BACKDROP (HORIZONTAL) + GRID/MUSEUM + COMPARISON_TABLE + FAQ + CALLOUT media LEFT
 *
 * - KHÔNG sử dụng Vertex AI.
 * - Toàn bộ ảnh lấy từ `verified-images.json` (15/15 ảnh thật HTTP 200).
 * - Độ dài học thuật: 2.100 – 2.700 từ/bài.
 * - Mọi nội dung HTML chuẩn (KHÔNG dùng cú pháp Markdown **...**).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  AnyBlock,
  CalloutBoxStyle,
  CalloutMediaAlign,
  CalloutVariant,
  ComparisonRowEmphasis,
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
  quizBlock,
  quoteBlock,
  sectionRow2Col,
  sectionRow3Col,
  sectionRowWrap,
  singleImageBlock,
  textBlock,
  timelineBlock,
} from './block-builders';

export interface FlagshipArticleInput {
  slug: string;
  title: string;
  summary: string;
  categorySlug: string;
  topicSlug: string;
  dateText: string;
  startYear: number;
  endYear: number;
  coverImageUrl: string;
  coverCaption: string;
  metadata: {
    aliases: string[];
    sources: string[];
  };
  contentBlocks: AnyBlock[];
  isFeatured: boolean;
}

const VERIFIED_IMAGES_PATH = path.join(__dirname, 'verified-images.json');
const VERIFIED_IMAGES: Record<string, VerifiedImageEntry[]> = JSON.parse(
  fs.readFileSync(VERIFIED_IMAGES_PATH, 'utf-8'),
);

function getArticleImages(slug: string): VerifiedImageEntry[] {
  const imgs = VERIFIED_IMAGES[slug];
  if (!Array.isArray(imgs) || imgs.length < 4) {
    throw new Error(`Thiếu ảnh đã kiểm chứng (>= 4) cho bài viết mẫu: ${slug}`);
  }
  return imgs;
}

function toGalleryItems(prefix: string, imgs: VerifiedImageEntry[]) {
  return imgs.map((img, idx) => ({
    id: `${prefix}-img-${idx + 1}`,
    url: img.url,
    title: img.title,
    caption: img.caption,
    credit: img.credit,
    yearLabel: img.yearLabel,
  }));
}

function buildDinhBoLinhArticle(): FlagshipArticleInput {
  const slug = 'dinh-bo-linh-lap-dai-co-viet-968';
  const imgs = getArticleImages(slug);
  const cover = imgs[0];
  const coinImg = imgs[1];

  return {
    slug,
    title: 'Đinh Bộ Lĩnh xưng đế, lập quốc gia Đại Cồ Việt (968) và đồng tiền Thái Bình hưng bảo (970)',
    summary:
      'Năm 968, sau khi dẹp yên cục diện cát cứ Loạn 12 sứ quân, Đinh Bộ Lĩnh lên ngôi Hoàng đế, đặt quốc hiệu Đại Cồ Việt và định đô tại Hoa Lư. Đến năm 970, triều Đinh cho đúc đồng tiền Thái Bình hưng bảo — mở ra kỷ nguyên độc lập, thống nhất và tự chủ về tiền tệ của quốc gia phong kiến Việt Nam.',
    categorySlug: 'trieu-dai-phong-kien',
    topicSlug: 'thoi-ky-tu-chu',
    dateText: '968 – 970',
    startYear: 968,
    endYear: 970,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Nhà Đinh',
        'Đinh Tiên Hoàng',
        'Quốc hiệu Đại Cồ Việt',
        'Tiền Thái Bình hưng bảo',
      ],
      sources: [
        'Ngô Sĩ Liên và các sử thần nhà Hậu Lê, Đại Việt sử ký toàn thư (Bản kỷ, Quyển I – Kỷ nhà Đinh).',
        'Viện Sử học, Lịch sử Việt Nam – Tập 1: Từ khởi thủy đến thế kỷ X, NXB Khoa học Xã hội.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 10 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      sectionRow2Col(
        'dinh-row-intro',
        RowLayoutPresetId.MAGAZINE_4_8,
        [
          calloutBlock(
            'dinh-profile',
            'Hồ sơ nhanh',
            '<ul><li><strong>Niên đại:</strong> 968 – 970 (triều Đinh: 968 – 980)</li><li><strong>Quốc hiệu:</strong> Đại Cồ Việt</li><li><strong>Kinh đô:</strong> Hoa Lư (Ninh Bình)</li><li><strong>Niên hiệu:</strong> Thái Bình (từ năm 970)</li><li><strong>Dấu mốc kinh tế:</strong> Đồng tiền Thái Bình hưng bảo</li><li><strong>Vị thế:</strong> Nhà nước phong kiến tập quyền độc lập đầu tiên</li></ul>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          textBlock(
            'dinh-lead',
            '<p>Giữa thế kỷ X, sau khi triều Ngô suy yếu và tan rã, đất nước rơi vào tình trạng phân tán nghiêm trọng với sự trỗi dậy của mười hai thế lực quân sự địa phương. Trong bối cảnh thử thách ấy, <strong>Đinh Bộ Lĩnh</strong> từ vùng đất núi non Hoa Lư (Gia Viễn, Ninh Bình ngày nay) đã tập hợp lực lượng, lần lượt liên minh, thu phục và dẹp yên các sứ quân, khôi phục sự thống nhất quốc gia vào năm <strong>968</strong>.</p><p>Việc ông lên ngôi <em>Hoàng đế</em>, đặt quốc hiệu <strong>Đại Cồ Việt</strong>, định đô tại Hoa Lư và ban hành niên hiệu riêng không chỉ khép lại giai đoạn cát cứ kéo dài hơn hai thập kỷ mà còn xác lập hình hài đầu tiên của một nhà nước phong kiến tập quyền độc lập, tự chủ hoàn toàn trong lịch sử dân tộc Việt Nam.</p>',
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED },
      ),

      headingBlock('dinh-h-crisis', 2, '1. Từ Loạn 12 sứ quân đến căn cứ Hoa Lư và lễ xưng đế (968)'),
      sectionRowWrap(
        'dinh-wrap-left-intro',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('dinh-carousel-mini', {
            title: 'Cố đô Hoa Lư',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Di tích Đền vua Đinh và mô hình kinh đô Hoa Lư.',
            items: toGalleryItems('dinh-mini', [imgs[0], imgs[2], imgs[3]]),
          }),
        ],
        [
          textBlock(
            'dinh-crisis-wrap-text',
            '<p>Chiến thắng Bạch Đằng năm 938 và việc Ngô Quyền xưng vương tại Cổ Loa năm 939 đã mở ra nền độc lập quý giá sau hơn một thiên niên kỷ Bắc thuộc. Tuy nhiên, triều đình Cổ Loa vẫn chưa kịp xây dựng một bộ máy hành chính tập quyền vững chắc và hệ thống quan chế hoàn chỉnh. Sau khi Ngô Quyền qua đời năm 944, quyền lực trung ương nhanh chóng rơi vào khủng hoảng khi Dương Tam Kha đoạt quyền nhiếp chính của các hoàng tử họ Ngô.</p><p>Từ năm 950 trở đi, mặc dù Ngô Xương Văn và Ngô Xương Ngập khôi phục được ngôi vua trong thời gian ngắn, uy tín của Cổ Loa đã suy giảm rõ rệt. Các hào trưởng, tướng lĩnh và thủ lĩnh địa phương vốn nắm giữ ruộng đất và dân binh riêng lần lượt tự lập căn cứ, xây dựng thành lũy, thu thuế và kiểm soát từng vùng rộng lớn ở đồng bằng Bắc Bộ và trung du phía Bắc. Sử cũ gọi thời kỳ phân liệt này là <strong>Loạn 12 sứ quân</strong>, với những thế lực tiêu biểu như Kiều Công Hãn ở Phong Châu, Trần Lãm ở Bố Hải Khẩu (Thái Bình), Nguyễn Siêu ở Tây Phù Liệt, Phạm Bạch Hổ ở Đằng Châu, Đỗ Cảnh Thạc ở Đỗ Động Giang, Nguyễn Thủ Tiệp ở Tiên Du hay Lý Khuê ở Siêu Loại.</p><p>Hậu quả của tình trạng cát cứ là sản xuất nông nghiệp bị đình trệ, giao thương giữa các vùng bị chia cắt, đời sống nhân dân rơi vào cảnh bất an triền miên. Nguy hiểm hơn cả, sự chia rẽ bên trong tạo ra khoảng trống an ninh nghiêm trọng đúng vào lúc ở phương Bắc, <strong>triều Tống</strong> (thành lập năm 960) đang từng bước thống nhất Trung Hoa và sẵn sàng hướng mũi nhọn bành trướng xuống phía Nam.</p><p>Xuất thân là con trai thứ sử Hoan Châu Đinh Công Trứ tại động Hoa Lư, Đinh Bộ Lĩnh sớm bộc lộ tài năng tổ chức và uy tín vượt trội trong vùng Trường Yên. Khi triều đình Cổ Loa suy yếu, ông nhận thấy Hoa Lư là một địa bàn chiến lược đặc biệt: xung quanh được bao bọc bởi các dãy núi đá vôi dựng đứng xen kẽ thung lũng trũng và hệ thống sông Hoàng Long, sông Đáy uốn lượn. Chỉ cần đắp nối các đoạn tường thành đất ngắn vào những khe hở giữa các dãy núi là tạo thành một phòng tuyến tự nhiên kiên cố, công thủ toàn diện.</p><p>Đinh Bộ Lĩnh vận dụng khéo léo sách lược <strong>“đánh kết hợp với thu phục và liên minh”</strong>. Bước đi quyết định đầu tiên là việc ông liên kết với sứ quân mạnh nhất vùng hạ lưu là <strong>Trần Lãm</strong> ở Bố Hải Khẩu, nhờ đó bổ sung đáng kể nguồn lương thực, thủy binh và nhân tài (như Nguyễn Bặc, Đinh Điền, Lưu Cơ, Trịnh Tú). Sau khi Trần Lãm qua đời và giao lại toàn bộ binh quyền, Đinh Bộ Lĩnh lần lượt thu phục Phạm Bạch Hổ, đánh bại các sứ quân ngoan cố ở Siêu Loại, Đỗ Động Giang, Tây Phù Liệt, Tam Đái và hoàn tất công cuộc thống nhất đất nước vào cuối năm 967 – đầu năm 968.</p><p>Năm Mậu Thìn (<strong>968</strong>), Đinh Bộ Lĩnh chính thức lên ngôi Hoàng đế, tự xưng là <strong>Đại Thắng Minh Hoàng đế</strong> (sử gọi Đinh Tiên Hoàng), đặt quốc hiệu là <strong>Đại Cồ Việt</strong> và định đô tại <strong>Hoa Lư</strong>. Trong quốc hiệu mới, chữ <em>Đại</em> (lớn, chữ Hán) được đặt cạnh chữ <em>Cồ</em> (lớn, tiếng Việt cổ) vừa nhấn mạnh tầm vóc cường thịnh của đất nước, vừa thể hiện ý thức bản sắc riêng của cộng đồng người Việt.</p>',
          ),
        ],
        40,
      ),

      headingBlock('dinh-h-institutions', 2, '2. Ba trụ cột thể chế của nhà nước tập quyền Đại Cồ Việt'),
      sectionRow3Col(
        'dinh-3col-pillars',
        [
          calloutBlock(
            'dinh-pillar-1',
            'Thể chế & Tăng quan',
            '<p>Năm 971 triều đình định rõ cấp bậc văn võ và tăng quan: Định quốc công <strong>Nguyễn Bặc</strong>, Ngoại giáp <strong>Đinh Điền</strong>, Đô hộ phủ sĩ sư <strong>Lưu Cơ</strong>. Các cao tăng uy tín như <strong>Khuông Việt đại sư</strong> (Ngô Chân Lưu) và thiền sư <strong>Trương Ma Ni</strong> tham gia tư vấn chính sự và ngoại giao.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'dinh-pillar-2',
            'Thập đạo quân',
            '<p>Cả nước chia thành 10 đạo quân theo hệ thập phân chặt chẽ (đạo → quân → lữ → tốt → ngũ) dưới quyền Thập đạo tướng quân <strong>Lê Hoàn</strong>. Mô hình này giúp huy động nhanh khi có biến và gắn binh lính với sản xuất nông nghiệp thời bình.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        [
          calloutBlock(
            'dinh-pillar-3',
            'Pháp luật nghiêm minh',
            '<p>Triều Đinh áp dụng chế tài răn đe rất nghiêm khắc để dập tắt tận gốc mầm mống cát cứ và trộm cướp sau nhiều năm hỗn loạn. Nhờ kỷ cương thép, trật tự xã hội nhanh chóng ổn định, tạo điều kiện khôi phục canh tác và giao thương.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.HEADER_BAR,
          ),
        ],
        { frameStyle: RowFrameStyle.TINTED, showColumnDivider: true },
      ),

      comparisonTableBlock(
        'dinh-compare',
        'So sánh nhà nước thời Tự chủ (Khúc – Ngô) và Triều Đinh (Đại Cồ Việt)',
        'Thời Tự chủ (905 – 965)',
        'Triều Đinh – Đại Cồ Việt (968 – 980)',
        [
          {
            criteria: 'Danh xưng người đứng đầu',
            colA: 'Tiết độ sứ (họ Khúc), Vương (Ngô Quyền)',
            colB: 'Hoàng đế (Đinh Tiên Hoàng) — ngang hàng hoàng đế phương Bắc',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
            note: 'Chuyển từ danh xưng chư hầu/tiết độ sứ sang chủ quyền đế vương độc lập.',
          },
          {
            criteria: 'Quốc hiệu & Niên hiệu',
            colA: 'Chưa đặt quốc hiệu và niên hiệu riêng',
            colB: 'Quốc hiệu Đại Cồ Việt (968), niên hiệu Thái Bình (970)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Kinh đô',
            colA: 'Đại La / Cổ Loa (vùng đồng bằng)',
            colB: 'Hoa Lư (địa thế núi đá – sông nước hiểm trở)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Bộ máy & Quân đội',
            colA: 'Tương đối đơn giản, chủ yếu dựa vào hào tộc và thân binh',
            colB: 'Phân rõ ban văn – võ – tăng quan; tổ chức Thập đạo quân quy củ',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Tiền tệ quốc gia',
            colA: 'Chủ yếu dùng tiền Trung Hoa hoặc trao đổi hiện vật',
            colB: 'Đúc đồng tiền Thái Bình hưng bảo (970) — tiền Việt đầu tiên',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Mục tiêu xuyên suốt',
            colA: 'Giữ vững quyền tự chủ, chống âm mưu tái chiếm',
            colB: 'Củng cố độc lập, thống nhất lãnh thổ và ngoại giao mềm dẻo',
            emphasis: ComparisonRowEmphasis.SIMILARITY,
          },
        ],
      ),

      headingBlock('dinh-h-coin', 2, '3. Đồng tiền Thái Bình hưng bảo (970) và bộ sưu tập tư liệu'),
      galleryBlock('dinh-gallery', {
        title: 'Dải ảnh lưu trữ: Toàn cảnh di sản Cố đô Hoa Lư & triều Đinh',
        layout: MediaDisplayLayout.STRIP,
        frameStyle: ImageFrameStyle.ARCHIVE,
        caption: 'Bấm vào từng ảnh để xem chi tiết di tích Đền thờ Đinh Tiên Hoàng, mô hình quy hoạch Cố đô Hoa Lư và hiện vật đồng tiền Thái Bình hưng bảo.',
        items: toGalleryItems('dinh', imgs),
      }),

      calloutBlock(
        'dinh-coin-callout',
        'Ý nghĩa lịch sử kép của đồng tiền Thái Bình hưng bảo (970)',
        '<p>Năm Canh Ngọ (<strong>970</strong>), vua Đinh Tiên Hoàng đặt niên hiệu <em>Thái Bình</em> và cho đúc tiền đồng <strong>Thái Bình hưng bảo</strong>. Trước đó, nền kinh tế Giao Châu phụ thuộc lớn vào các loại tiền cổ của Trung Hoa hoặc trao đổi hàng đổi hàng bằng lúa gạo, lụa và vải vóc. Sự xuất hiện của đồng tiền do chính triều đình Đại Cồ Việt phát hành chứng tỏ nguồn đồng, kỹ nghệ đúc kim loại và năng lực quản lý tài chính của nhà nước non trẻ đã đạt bước trưởng thành rõ rệt.</p><p>Mặt trước đồng tiền đúc tròn lỗ vuông, khắc bốn chữ Hán <em>“Thái Bình hưng bảo”</em> (vật báu hưng thịnh thời Thái Bình); mặt sau thường in chữ <em>“Đinh”</em>. Đồng tiền vừa thúc đẩy giao thương giữa miền xuôi với miền núi, vừa đưa biểu tượng <strong>chủ quyền độc lập</strong> đến tận đời sống thường nhật của người dân — sánh ngang với quốc hiệu và niên hiệu riêng.</p>',
        CalloutVariant.HISTORICAL_NOTE,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: coinImg.url,
            caption: 'Hiện vật đồng tiền Thái Bình hưng bảo (970)',
            align: CalloutMediaAlign.RIGHT,
          },
        },
      ),

      textBlock(
        'dinh-diplomacy-text',
        '<p>Song song với việc khẳng định độc lập ở trong nước, Đinh Tiên Hoàng thực thi chính sách ngoại giao rất mềm dẻo và thực tế với nhà Tống. Sau khi nhà Tống tiêu diệt Nam Hán năm 971 và tiến sát biên giới phía Bắc, nhà Đinh cử sứ bộ sang thông hiếu, chấp nhận danh vị <em>Giao Chỉ Quận vương</em> trên văn bản bang giao để tránh một cuộc chiến tranh sớm trong lúc nội trị đang được củng cố. Lối ứng xử <em>“trong xưng đế, ngoài nhận phong vương”</em> ấy trở thành nguyên tắc ngoại giao khôn ngoan được hầu hết các triều đại phong kiến Việt Nam kế thừa suốt gần một nghìn năm sau đó.</p>',
      ),

      quoteBlock(
        'dinh-quote',
        'Vua tài năng sáng suốt hơn người, dũng lược nhất đời, dẹp yên các sứ quân, mở nước dựng đô, đổi xưng hoàng đế, đặt trăm quan, lập sáu quân, chế độ gần như đủ.',
        'Ngô Sĩ Liên',
        'Đại Việt sử ký toàn thư — Bản kỷ, Quyển I',
      ),

      headingBlock('dinh-h-legacy', 2, '4. Biến cố cung đình năm 979 và di sản đặt nền móng cho Đại Việt'),
      textBlock(
        'dinh-legacy-text',
        '<p>Triều Đinh chỉ tồn tại trong vòng mười hai năm (968 – 980). Cuối năm 979, biến cố cung đình nghiêm trọng xảy ra khi Đinh Tiên Hoàng và hoàng tử Đinh Liễn bị sát hại, để lại ngôi báu cho vị vua nhỏ tuổi Đinh Toàn (khi đó mới 6 tuổi). Lợi dụng tình thế bất ổn đó, triều đình nhà Tống ráo riết chuẩn bị lực lượng xâm lược Đại Cồ Việt năm 980 – 981. Trước vận mệnh tồn vong của đất nước, Thái hậu Dương Vân Nga cùng các tướng lĩnh và đại thần đã đồng thuận trao quyền chỉ huy và ngôi vua cho Thập đạo tướng quân <strong>Lê Hoàn</strong>, mở ra vương triều Tiền Lê kế tục sự nghiệp bảo vệ nền độc lập.</p><p>Dù ngắn ngủi về niên đại, di sản mà Đinh Bộ Lĩnh và nước Đại Cồ Việt để lại vô cùng sâu rộng. Nếu Ngô Quyền có công <em>mở nền độc lập</em> bằng chiến thắng Bạch Đằng 938, thì Đinh Tiên Hoàng là người <em>dựng nền thống nhất và thể chế đế vương</em> — tạo nên bộ khung chính trị, quân sự, tiền tệ và ngoại giao để các triều Tiền Lê, Lý, Trần kế thừa, mở rộng và đưa văn minh Đại Việt bước vào thời kỳ rực rỡ nhất trong lịch sử trung đại.</p>',
      ),

      calloutBlock(
        'dinh-expand-hoalu',
        'Tư liệu mở rộng: Vì sao Đinh Tiên Hoàng chọn Hoa Lư thay vì Cổ Loa?',
        '<p>Cổ Loa nằm giữa đồng bằng sông Hồng rộng mở, giàu tiềm lực kinh tế nhưng khó phòng thủ dài ngày khi triều đình mới vừa dẹp xong loạn lạc và phải đối diện áp lực quân sự lớn từ nhà Tống. Ngược lại, <strong>Hoa Lư</strong> có địa thế “bức tường đá tự nhiên” với hai vòng thành Nội – Ngoại ăn khớp giữa núi đá vôi và sông nước, giúp triều Đinh kiểm soát cả đường bộ Thiên Lý Bắc – Nam lẫn đường thủy xuống châu Ái, châu Hoan. Phải đến năm <strong>1010</strong>, khi thế nước đã vững và kinh tế hưng thịnh, Lý Công Uẩn mới dời đô ra <strong>Thăng Long</strong> để phát triển lâu dài.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      quizBlock(
        'dinh-quiz',
        'Vì sao việc Đinh Bộ Lĩnh đặt quốc hiệu Đại Cồ Việt (968) và đúc tiền Thái Bình hưng bảo (970) có ý nghĩa bước ngoặt trong lịch sử Việt Nam?',
        [
          {
            id: 'o1',
            text: 'Khẳng định chủ quyền quốc gia độc lập, thống nhất cả về chính trị lẫn kinh tế – tiền tệ',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Chuyển đổi toàn bộ bộ máy hành chính sang mô hình thương cảng biển',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Thiết lập kinh đô mới tại Thăng Long ngay trong năm 968',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Chấm dứt hoàn toàn việc sử dụng chữ Hán trong văn bản hành chính',
            isCorrect: false,
          },
        ],
        'Việc xưng Hoàng đế, đặt quốc hiệu Đại Cồ Việt, đặt niên hiệu Thái Bình và đúc đồng tiền riêng Thái Bình hưng bảo (970) khẳng định đầy đủ chủ quyền độc lập, tự chủ của nhà nước phong kiến Việt Nam sau thời kỳ Bắc thuộc và Loạn 12 sứ quân.',
      ),
    ],
  };
}

function buildDienBienPhuArticle(): FlagshipArticleInput {
  const slug = 'chien-dich-dien-bien-phu-1954-toan-canh';
  const imgs = getArticleImages(slug);
  const cover = imgs[0];
  const mapImg = imgs[1];

  return {
    slug,
    title: 'Chiến dịch Điện Biên Phủ (13/3 – 7/5/1954): Lừng lẫy năm châu, chấn động địa cầu',
    summary:
      'Chiến dịch Điện Biên Phủ diễn ra trong 56 ngày đêm (13/3 – 7/5/1954) là đỉnh cao của cuộc kháng chiến chống thực dân Pháp. Với quyết định lịch sử chuyển phương châm từ “đánh nhanh, giải quyết nhanh” sang “đánh chắc, tiến chắc”, quân và dân Việt Nam đã giành thắng lợi quyết định, mở đường cho Hiệp định Genève lập lại hòa bình ở Đông Dương.',
    categorySlug: 'chien-dich-tran-danh',
    topicSlug: 'khang-chien-chong-phap-1945-1954',
    dateText: '13/3 – 7/5/1954',
    startYear: 1954,
    endYear: 1954,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Trận Điện Biên Phủ',
        'Chiến thắng 7/5/1954',
        'Tập đoàn cứ điểm Mường Thanh',
      ],
      sources: [
        'Võ Nguyên Giáp, Điện Biên Phủ – Điểm hẹn lịch sử, NXB Quân đội Nhân dân.',
        'Viện Lịch sử Quân sự Việt Nam, Lịch sử kháng chiến chống thực dân Pháp 1945–1954, NXB Quân đội Nhân dân.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      headingBlock('dbp-h-overview', 2, '1. Kế hoạch Nava và cấu trúc lòng chảo Mường Thanh'),
      sectionRowWrap(
        'dbp-wrap-right-map',
        RowLayoutMode.WRAP_RIGHT,
        [
          singleImageBlock('dbp-map-single', {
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
            'dbp-overview-text',
            '<p>Bước vào năm 1953, sau tám năm sa lầy tại chiến trường Đông Dương, thực dân Pháp với sự viện trợ ngày càng lớn của Hoa Kỳ cử Đại tướng <strong>Henri Navarre</strong> sang làm Tổng Chỉ huy và triển khai <strong>Kế hoạch Nava</strong>. Kế hoạch này dự kiến trong vòng 18 tháng sẽ tập trung xây dựng một khối quân cơ động mạnh để xoay chuyển cục diện chiến tranh, giành lại thế chủ động chiến lược trên chiến trường miền Bắc.</p><p>Trước các đòn tiến công phối hợp Đông – Xuân 1953 – 1954 của Quân đội nhân dân Việt Nam ở Tây Bắc, Trung Lào, Thượng Lào và Tây Nguyên, khối quân cơ động của Pháp buộc phải phân tán ra nhiều hướng. Tháng 11/1953, khi quân ta tiến lên giải phóng Lai Châu, Bộ Chỉ huy Pháp quyết định nhảy dù chiếm giữ thung lũng <strong>Điện Biên Phủ</strong>, nhanh chóng biến nơi đây thành một <strong>tập đoàn cứ điểm liên hoàn mạnh nhất Đông Dương</strong> nhằm bảo vệ Thượng Lào và thu hút chủ lực đối phương vào một trận quyết chiến theo lợi thế hỏa lực của Pháp.</p><p>Tập đoàn cứ điểm Điện Biên Phủ có tổng chiều dài gần 18 km, rộng từ 6 đến 8 km, gồm <strong>49 cứ điểm</strong> được tổ chức chặt chẽ thành ba phân khu hỗ trợ lẫn nhau: <strong>Phân khu Bắc</strong> (Him Lam, Độc Lập, Bản Kéo), <strong>Phân khu Trung tâm</strong> (Sở chỉ huy Mường Thanh, sân bay Mường Thanh, trận địa pháo và các cao điểm phía Đông như A1, C1, D1, E1) và <strong>Phân khu Nam</strong> (Hồng Cúm cùng sân bay dã chiến phụ). Với khoảng 16.200 quân tinh nhuệ, hệ thống công sự dày đặc và cầu hàng không tiếp tế liên tục từ Hà Nội, các tướng lĩnh Pháp và cố vấn Mỹ từng đánh giá nơi đây là <em>“pháo đài bất khả xâm phạm”</em>.</p><p>Ngày 6/12/1953, Bộ Chính trị Trung ương Đảng và Chủ tịch Hồ Chí Minh quyết định mở <strong>Chiến dịch Điện Biên Phủ</strong>, trao trọng trách Tổng Chỉ huy mặt trận cho Đại tướng <strong>Võ Nguyên Giáp</strong>, xác định đây là trận quyết chiến chiến lược quyết định cục diện kháng chiến.</p>',
          ),
        ],
        40,
      ),

      galleryBlock('dbp-gallery', {
        title: 'Bộ sưu tập tư liệu: Toàn cảnh Chiến dịch Điện Biên Phủ (1954)',
        layout: MediaDisplayLayout.CAROUSEL,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Ảnh tư liệu lịch sử, bản đồ tập đoàn cứ điểm Mường Thanh, hiện vật tại Bảo tàng và Tượng đài Chiến thắng Điện Biên Phủ.',
        items: toGalleryItems('dbp', imgs),
      }),

      headingBlock('dbp-h-logistics', 2, '2. Ba kỳ tích chuẩn bị xoay chuyển thế trận'),
      sectionRow3Col(
        'dbp-3col-prep',
        [
          calloutBlock(
            'dbp-prep-1',
            '26 vạn dân công hỏa tuyến',
            '<p>Huy động sức người, sức của khắp vùng tự do Việt Bắc, Liên khu III, Liên khu IV và đồng bào Tây Bắc mở mới hàng trăm kilômét đường cơ giới, vận chuyển hơn <strong>25.000 tấn</strong> lương thực và đạn dược qua đèo Pha Đin, Lũng Lô.</p>',
            CalloutVariant.INFO,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'dbp-prep-2',
            '20.000+ xe đạp thồ',
            '<p>Những chiếc xe đạp được gia cố khung thép chở từ 150 đến hơn 300 kg hàng mỗi chuyến, đi đêm không bật đèn, đảo ngược hoàn toàn phán đoán của Pháp về khả năng tiếp tế đường bộ của ta.</p>',
            CalloutVariant.HISTORICAL_NOTE,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        [
          calloutBlock(
            'dbp-prep-3',
            'Bước ngoặt 26/1/1954',
            '<p>Chuyển phương châm từ <em>“đánh nhanh, giải quyết nhanh”</em> sang <strong>“đánh chắc, tiến chắc”</strong>: hoãn nổ súng, kéo pháo ra làm trận địa hầm kiên cố và chuẩn bị hệ thống giao thông hào bao vây toàn diện.</p>',
            CalloutVariant.SUCCESS,
            CalloutBoxStyle.OUTLINED,
          ),
        ],
        { frameStyle: RowFrameStyle.NONE, showColumnDivider: false },
      ),

      textBlock(
        'dbp-prep-deep',
        '<p>Bài toán lớn nhất đặt ra cho Quân đội nhân dân Việt Nam trước giờ nổ súng không chỉ nằm ở hỏa lực đối phương mà còn là <strong>tiếp tế hậu cần</strong> vượt hàng trăm kilômét núi rừng hiểm trở Tây Bắc dưới mưa bom đánh phá. Nhờ tổ chức khoa học giữa các đoàn xe vận tải quân sự, thuyền bè miền núi và hàng chục nghìn dân công xe đạp thồ, hậu phương đã bảo đảm liên tục từng cân gạo, từng viên đạn cho chiến dịch dài 56 ngày đêm. Khi quyết định hoãn nổ súng ngày <strong>26/1/1954</strong> được thông qua, toàn bộ mặt trận lập tức bước vào gần hai tháng chuẩn bị tỉ mỉ — đưa pháo binh vào sâu trong hầm núi và dự trữ đầy đủ vật chất cho thế trận bao vây từng bước.</p>',
      ),

      timelineBlock(
        'dbp-timeline',
        'Diễn biến 56 ngày đêm Chiến dịch Điện Biên Phủ (1954)',
        'Bố cục Bảo tàng (MUSEUM_SPLIT): mỗi chặng đi kèm ảnh tư liệu và mục bấm xổ chi tiết.',
        [
          {
            id: 'dbp-n1',
            year: '1954',
            dateLabel: '26/1/1954',
            title: 'Chuyển phương châm sang “Đánh chắc, tiến chắc”',
            description:
              'Đại tướng Võ Nguyên Giáp và Đảng ủy Mặt trận quyết định hoãn nổ súng, kéo pháo ra để xây dựng trận địa vững chắc, chuẩn bị đầy đủ hậu cần cho chiến dịch dài ngày.',
            locationName: 'Sở chỉ huy Mường Phăng',
            role: 'Bước ngoặt chỉ huy',
            thumbnailUrl: imgs[4].url,
            mediaCaption: 'Đại tướng Võ Nguyên Giáp — Chỉ huy trưởng Chiến dịch Điện Biên Phủ.',
            detailContent:
              '<p>Từ phương án dự kiến đánh gọn trong 2 ngày 3 đêm, Bộ Chỉ huy nhận thấy quân Pháp đã tăng viện lớn và củng cố công sự dày đặc. Việc chuyển sang “đánh chắc, tiến chắc” đã bảo toàn sinh lực, tạo điều kiện cho công tác hậu cần và xây dựng trận địa pháo hầm đạt độ an toàn cao nhất.</p>',
          },
          {
            id: 'dbp-n2',
            year: '1954',
            dateLabel: '13/3 – 17/3/1954',
            title: 'Đợt 1: Mở cửa phân khu Bắc',
            description:
              'Quân ta lần lượt làm chủ các cứ điểm Him Lam (13/3), Độc Lập (14–15/3) và bức hàng Bản Kéo (17/3), phá vỡ hệ thống phòng ngự phía Bắc và uy hiếp trực tiếp sân bay Mường Thanh.',
            locationName: 'Phân khu Bắc – Điện Biên Phủ',
            role: 'Đợt tiến công 1',
            thumbnailUrl: imgs[3].url,
            mediaCaption: 'Hiện vật pháo binh Pháp bị thu giữ tại Điện Biên Phủ.',
            detailContent:
              '<p>Chiều 13/3/1954, pháo binh ta bất ngờ nổ súng dồn dập đánh trúng cứ điểm Him Lam. Chỉ trong 5 ngày, toàn bộ lá chắn phía Bắc của tập đoàn cứ điểm bị vô hiệu hóa, khiến chỉ huy pháo binh Pháp tại Mường Thanh mất tinh thần và đường băng chính bị uy hiếp trực diện.</p>',
          },
          {
            id: 'dbp-n3',
            year: '1954',
            dateLabel: '30/3 – 30/4/1954',
            title: 'Đợt 2: Tiến công các cao điểm phía Đông & khép chặt giao thông hào',
            description:
              'Đợt tác chiến cam go nhất tập trung vào dãy đồi phía Đông (C1, D1, E1 và đặc biệt là đồi A1), đồng thời đào hàng trăm kilômét giao thông hào vây lấn, cắt đứt tiếp tế đường không của địch.',
            locationName: 'Phân khu Trung tâm',
            role: 'Đợt tiến công 2',
            thumbnailUrl: imgs[1].url,
            mediaCaption: 'Bản đồ phân khu Trung tâm và các điểm cao phía Đông.',
            detailContent:
              '<p>Nghệ thuật đào giao thông hào vây lấn giúp bộ đội ta tiến sát hàng rào dây thép gai, chia cắt các cứ điểm và bóp nghẹt dần đường băng Mường Thanh. Máy bay Pháp buộc phải thả dù từ độ cao lớn nên phần lớn hàng tiếp tế rơi lệch ra ngoài tầm kiểm soát.</p>',
          },
          {
            id: 'dbp-n4',
            year: '1954',
            dateLabel: '1/5 – 7/5/1954',
            title: 'Đợt 3: Tổng công kích, toàn thắng ngày 7/5/1954',
            description:
              'Sau khi làm chủ các điểm cao còn lại và đồi A1 (sáng 7/5), quân ta mở đợt tổng công kích qua cầu Mường Thanh. 17 giờ 30 phút ngày 7/5/1954, tướng De Castries và toàn bộ Bộ tham mưu Pháp đầu hàng.',
            locationName: 'Sở chỉ huy Mường Thanh',
            role: 'Kết thúc thắng lợi',
            thumbnailUrl: imgs[0].url,
            mediaCaption: 'Chiến sĩ Quân đội nhân dân Việt Nam vượt cầu Mường Thanh ngày 7/5/1954.',
            detailContent:
              '<p>Sáng 7/5/1954, sau tiếng nổ lớn của khối bộc phá gần một tấn trong lòng đồi A1, quân ta làm chủ điểm cao then chốt cuối cùng. Chiều cùng ngày, các cánh quân đồng loạt đánh vào trung tâm Mường Thanh, bắt sống toàn bộ Bộ tham mưu tập đoàn cứ điểm lúc 17h30; đêm 7/5 Phân khu Nam (Hồng Cúm) cũng buông súng.</p>',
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

      headingBlock('dbp-h-leader', 2, '3. Vai trò chỉ huy và tầm vóc nghệ thuật quân sự'),
      sectionRow2Col(
        'dbp-row-leader',
        RowLayoutPresetId.SYMMETRIC_6_6,
        [
          characterBlock('dbp-char-giap', {
            name: 'Đại tướng Võ Nguyên Giáp',
            years: '1911 – 2013',
            role: 'Tổng Tư lệnh, Chỉ huy trưởng Chiến dịch Điện Biên Phủ',
            summary:
              'Nhà quân sự kiệt xuất của Việt Nam, trực tiếp chỉ đạo toàn diện chiến dịch Điện Biên Phủ. Quyết định thay đổi phương châm tác chiến ngày 26/1/1954 được ông gọi là “quyết định khó khăn nhất trong cuộc đời chỉ huy”.',
            avatarUrl: imgs[4]?.url,
          }),
        ],
        [
          quoteBlock(
            'dbp-quote',
            'Kiên quyết giữ vững nguyên tắc: “Đánh chắc, tiến chắc”. Đánh chắc thì thắng, không chắc không đánh.',
            'Đại tướng Võ Nguyên Giáp',
            'Điện Biên Phủ – Điểm hẹn lịch sử (về quyết định ngày 26/1/1954)',
          ),
        ],
        { frameStyle: RowFrameStyle.OUTLINED, showColumnDivider: true },
      ),

      textBlock(
        'dbp-art-text',
        '<p>Dưới góc độ nghệ thuật quân sự, Điện Biên Phủ là sự kết tinh trọn vẹn giữa chiến tranh nhân dân và tác chiến hợp đồng binh chủng quy mô lớn. Lần đầu tiên Quân đội nhân dân Việt Nam tổ chức sử dụng đồng bộ nhiều đại đoàn bộ binh chủ lực, pháo binh hạng nặng, pháo cao xạ và công binh bao vây một tập đoàn cứ điểm hiện đại. Các giải pháp sáng tạo như <strong>kéo pháo bằng tay vượt núi</strong>, <strong>hầm pháo bí mật chống phản pháo</strong>, <strong>mạng lưới giao thông hào vây lấn</strong> và <strong>tiếp tế đường dài bằng xe đạp thồ</strong> đã vô hiệu hóa ưu thế tuyệt đối về không quân và cơ giới của đối phương.</p>',
      ),

      calloutBlock(
        'dbp-coord-collapse',
        'Tư liệu mở rộng: Phối hợp toàn chiến trường Đông Dương (1953 – 1954)',
        '<p>Chiến thắng Điện Biên Phủ gắn chặt với sự phối hợp nhịp nhàng của quân và dân các chiến trường đồng bằng Bắc Bộ, Bình – Trị – Thiên, Tây Nguyên, Nam Bộ cùng lực lượng kháng chiến Lào và Campuchia. Trong suốt 56 ngày đêm, các hướng chiến trường đồng loạt đánh vào tuyến giao thông và hậu phương đối phương, giữ chân lực lượng cơ động Pháp, không để đối phương rút quân tinh nhuệ chi viện cho Mường Thanh.</p><p>Chính thời điểm thắng lợi ngày 7/5/1954 đã tạo ra tiếng vang tức thì tại bàn đàm phán <strong>Hội nghị Genève</strong> (Thụy Sĩ) khi nội dung Đông Dương vừa khai mạc ngày 8/5/1954 — trực tiếp thúc đẩy việc ký kết <strong>Hiệp định Genève ngày 20/7/1954</strong> công nhận độc lập, chủ quyền và toàn vẹn lãnh thổ ba nước Đông Dương.</p>',
        CalloutVariant.NEUTRAL,
        CalloutBoxStyle.OUTLINED,
        { collapsible: true },
      ),

      calloutBlock(
        'dbp-significance',
        'Ý nghĩa lịch sử và tầm vóc quốc tế',
        '<ul><li><strong>Đối với Việt Nam:</strong> Đập tan hoàn toàn Kế hoạch Nava, kết thúc thắng lợi cuộc kháng chiến trường kỳ chống thực dân Pháp (1945 – 1954), mở ra giai đoạn xây dựng miền Bắc tiến lên chủ nghĩa xã hội và làm hậu phương vững chắc cho công cuộc thống nhất đất nước.</li><li><strong>Đối với thế giới:</strong> Chứng minh một dân tộc thuộc địa đất không rộng, người không đông vẫn có thể giành thắng lợi trước quân đội nhà nghề hiện đại nếu có đường lối đúng đắn và sức mạnh đoàn kết toàn dân; cổ vũ mạnh mẽ phong trào giải phóng dân tộc tại châu Á, châu Phi và Mỹ Latinh thế kỷ XX.</li></ul>',
        CalloutVariant.SUCCESS,
        CalloutBoxStyle.HEADER_BAR,
      ),

      quizBlock(
        'dbp-quiz',
        'Yếu tố chỉ huy nào được xem là bước ngoặt then chốt giúp Chiến dịch Điện Biên Phủ đi tới thắng lợi trọn vẹn?',
        [
          {
            id: 'o1',
            text: 'Chuyển phương châm từ “đánh nhanh, giải quyết nhanh” sang “đánh chắc, tiến chắc” ngày 26/1/1954',
            isCorrect: true,
          },
          {
            id: 'o2',
            text: 'Duy trì tấn công liên tục trong đúng 3 ngày 2 đêm không nghỉ',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Dựa hoàn toàn vào lực lượng hải quân ven biển Tây Bắc',
            isCorrect: false,
          },
          {
            id: 'o4',
            text: 'Chờ đợi đối phương tự rút quân khỏi Đông Dương',
            isCorrect: false,
          },
        ],
        'Quyết định chuyển sang “đánh chắc, tiến chắc” ngày 26/1/1954 giúp quân ta có đủ thời gian củng cố trận địa pháo, bảo đảm hậu cần và áp dụng chiến thuật vây lấn hiệu quả, tạo nên chiến thắng ngày 7/5/1954.',
      ),
    ],
  };
}

function buildUsAsean1995Article(): FlagshipArticleInput {
  const slug = 'binh-thuong-hoa-viet-my-va-gia-nhap-asean-1995';
  const imgs = getArticleImages(slug);
  const cover = imgs[0];

  return {
    slug,
    title: 'Bình thường hóa quan hệ Việt Nam – Hoa Kỳ (11/7/1995) và gia nhập ASEAN (28/7/1995)',
    summary:
      'Chỉ trong vòng chưa đầy ba tuần của tháng 7/1995, Việt Nam liên tiếp đạt hai dấu mốc đối ngoại lịch sử: bình thường hóa quan hệ ngoại giao với Hoa Kỳ (11/7/1995) và trở thành thành viên thứ 7 của ASEAN (28/7/1995). Hai sự kiện mở ra giai đoạn phá bỏ hoàn toàn thế bao vây, cấm vận và đẩy mạnh hội nhập khu vực – quốc tế sâu rộng.',
    categorySlug: 'quan-he-doi-ngoai',
    topicSlug: 'thoi-ky-doi-moi-1986-2000',
    dateText: 'Tháng 7/1995',
    startYear: 1995,
    endYear: 1995,
    coverImageUrl: cover.url,
    coverCaption: cover.caption,
    isFeatured: true,
    metadata: {
      aliases: [
        'Bình thường hóa Việt – Mỹ 1995',
        'Việt Nam gia nhập ASEAN',
        'Đối ngoại thời kỳ Đổi Mới',
      ],
      sources: [
        'Bộ Ngoại giao Việt Nam, Ngoại giao Việt Nam 1945–2000, NXB Chính trị Quốc gia.',
        'Văn kiện Đại hội đại biểu toàn quốc lần thứ VII (1991) & VIII (1996) của Đảng Cộng sản Việt Nam.',
        'Bộ Giáo dục và Đào tạo (2024), Sách giáo khoa Lịch sử 12 (Chương trình GDPT 2018), NXB Giáo dục Việt Nam.',
      ],
    },
    contentBlocks: [
      headingBlock('dip-h-context', 2, '1. Đường lối đối ngoại Đổi Mới và bước đột phá kép tháng 7/1995'),
      sectionRowWrap(
        'dip-wrap-left-carousel',
        RowLayoutMode.WRAP_LEFT,
        [
          galleryBlock('dip-carousel-mini', {
            title: 'Tư liệu 1995',
            layout: MediaDisplayLayout.CAROUSEL,
            frameStyle: ImageFrameStyle.MUSEUM,
            caption: 'Trụ sở ASEAN, quốc kỳ các nước thành viên và bản đồ vị trí Việt Nam – Hoa Kỳ.',
            items: toGalleryItems('dip-mini', [imgs[0], imgs[1], imgs[2]]),
          }),
        ],
        [
          textBlock(
            'dip-context-text',
            '<p>Bước sang cuối thập niên 1980 và đầu thập niên 1990, trật tự thế giới hai cực tan rã nhanh chóng với sự sụp đổ của hệ thống xã hội chủ nghĩa ở Đông Âu và Liên Xô (1991). Việt Nam khi đó đứng trước sức ép kép: vừa mất đi các đối tác viện trợ và thị trường truyền thống, vừa tiếp tục chịu lệnh bao vây, cấm vận thương mại kéo dài từ sau năm 1975. Tuy nhiên, quá trình tái cấu trúc địa chính trị toàn cầu cũng mở ra cơ hội lớn để chuyển dịch từ thế đối đầu sang đối thoại, hợp tác vì phát triển kinh tế.</p><p>Trên nền tảng công cuộc <strong>Đổi Mới khởi xướng từ Đại hội VI (12/1986)</strong>, Việt Nam từng bước đổi mới tư duy đối ngoại theo hướng <em>độc lập, tự chủ, rộng mở, đa phương hóa và đa dạng hóa quan hệ quốc tế</em>. Tháng 6/1991, Đại hội VII chính thức nêu phương châm nổi tiếng: <em>“Việt Nam muốn là bạn với tất cả các nước trong cộng đồng thế giới, phấn đấu vì hòa bình, độc lập và phát triển.”</em> Thay vì chỉ giới hạn trong một khối liên minh ý thức hệ, ngoại giao Việt Nam đặt lợi ích quốc gia – dân tộc và môi trường hòa bình ổn định lên hàng đầu.</p><p>Sau năm 1975, quan hệ giữa Việt Nam và Hoa Kỳ đóng băng hoàn toàn bởi lệnh cấm vận kinh tế cùng những di sản nặng nề của chiến tranh. Quá trình phá băng diễn ra từng bước thận trọng, kiên trì trong suốt nửa đầu thập niên 1990. Trước hết là sự hợp tác nhân đạo của Việt Nam trong việc tìm kiếm, kiểm đếm hài cốt quân nhân Hoa Kỳ mất tích (MIA/POW) cùng các cuộc đối thoại ngoại giao đều đặn nhằm xây dựng lòng tin tối thiểu giữa hai chính phủ.</p><p>Năm 1993, Hoa Kỳ bắt đầu nới lỏng lập trường khi không còn phản đối các tổ chức tài chính quốc tế (IMF, WB, ADB) nối lại nguồn vốn vay cho Việt Nam. Ngày <strong>3/2/1994</strong>, Tổng thống Bill Clinton dỡ bỏ hoàn toàn lệnh cấm vận thương mại. Đỉnh cao là ngày <strong>11/7/1995</strong>, khi Tổng thống Bill Clinton và Thủ tướng Võ Văn Kiệt chính thức tuyên bố <strong>bình thường hóa quan hệ ngoại giao Việt Nam – Hoa Kỳ</strong>. Ngày 5/8/1995, Ngoại trưởng Warren Christopher và Bộ trưởng Ngoại giao Nguyễn Mạnh Cầm ký nghị định thư thiết lập quan hệ cấp đại sứ tại Hà Nội.</p><p>Chỉ đúng 17 ngày sau tuyên bố Việt – Mỹ, ngày <strong>28/7/1995</strong>, tại Hội nghị Bộ trưởng Ngoại giao ASEAN lần thứ 28 ở thủ đô Bandar Seri Begawan (Brunei), Bộ trưởng Ngoại giao Nguyễn Mạnh Cầm chính thức ký văn kiện đưa <strong>Việt Nam trở thành thành viên thứ 7 của ASEAN</strong>. Từ một khu vực từng bị chia rẽ bởi Chiến tranh Lạnh, Đông Nam Á chính thức bước vào quỹ đạo đối thoại và hợp tác; tiếp đó Việt Nam tích cực thúc đẩy kết nạp Lào, Myanmar (1997) và Campuchia (1999) để hoàn thiện tầm nhìn <strong>ASEAN-10</strong>.</p>',
          ),
        ],
        40,
      ),

      headingBlock('dip-h-timeline', 2, '2. Lộ trình phá thế bao vây, cấm vận (1991 – 1995)'),
      timelineBlock(
        'dip-timeline',
        'Chuỗi bước ngoặt đối ngoại (1991 – 1995)',
        'Phong cách thẻ điện ảnh ngang (CINEMATIC_BACKDROP): cuộn ngang xem từng dấu mốc phá thế bao vây.',
        [
          {
            id: 'dip-n1',
            year: '1991',
            dateLabel: '7/11/1991',
            title: 'Bình thường hóa Việt Nam – Trung Quốc',
            description:
              'Khôi phục quan hệ láng giềng hữu nghị, mở lại giao thương biên giới và tạo môi trường khu vực ổn định.',
            locationName: 'Bắc Kinh',
            thumbnailUrl: imgs[3].url,
          },
          {
            id: 'dip-n2',
            year: '1992',
            dateLabel: '7/1992',
            title: 'Ký Hiệp ước TAC & quan sát viên ASEAN',
            description:
              'Việt Nam tham gia Hiệp ước Thân thiện và Hợp tác ở Đông Nam Á, đặt nền móng pháp lý trước khi gia nhập chính thức.',
            locationName: 'Manila (Philippines)',
            thumbnailUrl: imgs[0].url,
          },
          {
            id: 'dip-n3',
            year: '1994',
            dateLabel: '3/2/1994',
            title: 'Hoa Kỳ dỡ bỏ cấm vận thương mại',
            description:
              'Tổng thống Hoa Kỳ Bill Clinton tuyên bố chấm dứt lệnh cấm vận kéo dài gần 19 năm, mở đường đàm phán cấp cao.',
            locationName: 'Washington, D.C.',
            thumbnailUrl: imgs[4].url,
          },
          {
            id: 'dip-n4',
            year: '1995',
            dateLabel: '11/7/1995',
            title: 'Bình thường hóa quan hệ Việt – Mỹ',
            description:
              'Thiết lập quan hệ ngoại giao đầy đủ giữa hai nước với tinh thần gác lại quá khứ, hướng tới tương lai.',
            locationName: 'Hà Nội & Washington, D.C.',
            thumbnailUrl: imgs[2].url,
          },
          {
            id: 'dip-n5',
            year: '1995',
            dateLabel: '28/7/1995',
            title: 'Thành viên thứ 7 của ASEAN',
            description:
              'Lá cờ Việt Nam chính thức tung bay tại Brunei cùng 6 quốc gia Đông Nam Á, mở kỷ nguyên hội nhập khu vực.',
            locationName: 'Bandar Seri Begawan',
            thumbnailUrl: imgs[1].url,
          },
        ],
        TimelineOrientation.HORIZONTAL,
        {
          sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
          showImage: true,
          showLocation: true,
        },
      ),

      headingBlock('dip-h-gallery', 2, '3. Bộ sưu tập tư liệu: Hội nhập khu vực & đối tác toàn cầu'),
      galleryBlock('dip-gallery', {
        title: 'Lưới bảo tàng: Dấu ấn Việt Nam trong ASEAN và quan hệ Việt – Mỹ',
        layout: MediaDisplayLayout.GRID,
        frameStyle: ImageFrameStyle.MUSEUM,
        caption: 'Bố cục lưới bảo tàng: bấm vào bất kỳ ảnh nào để phóng to xem chi tiết chú thích và nguồn tư liệu.',
        items: toGalleryItems('dip', imgs),
      }),

      headingBlock('dip-h-compare', 2, '4. Chuyển biến vị thế quốc tế và động lực kinh tế sau năm 1995'),
      textBlock(
        'dip-impact-text',
        '<p>Tác động thực tiễn rõ rệt nhất của hai sự kiện tháng 7/1995 thể hiện ở sự bùng nổ của <strong>đầu tư trực tiếp nước ngoài (FDI)</strong>, thương mại quốc tế và tốc độ mở rộng mạng lưới đối ngoại. Khi rào cản bao vây cấm vận được gỡ bỏ hoàn toàn, Việt Nam nhanh chóng trở thành điểm đến hấp dẫn của các tập đoàn sản xuất, dịch vụ và tài chính từ châu Á, châu Âu và Bắc Mỹ. Trong ba thập kỷ tiếp theo, dấu ấn chủ động và có trách nhiệm của Việt Nam còn được ghi nhận qua ba lần đảm nhiệm thành công vai trò <strong>Chủ tịch ASEAN (1998, 2010, 2020)</strong> — từ <em>Chương trình Hành động Hà Nội (1998)</em>, thúc đẩy mở rộng Hội nghị Cấp cao Đông Á (2010) đến chủ đề <em>“Gắn kết và Chủ động thích ứng”</em> giữa đại dịch năm 2020.</p><p>Về dài hạn, mốc kép năm 1995 tạo bàn đạp vững chắc để Việt Nam tiếp tục gia nhập các thiết chế kinh tế lớn hơn của châu Á – Thái Bình Dương và toàn cầu như <strong>APEC (1998)</strong>, ký <strong>Hiệp định Thương mại Song phương Việt – Mỹ (BTA, 2000)</strong> và trở thành thành viên thứ 150 của <strong>Tổ chức Thương mại Thế giới (WTO, 2007)</strong>.</p>',
      ),

      comparisonTableBlock(
        'dip-compare',
        'Vị thế đối ngoại & kinh tế Việt Nam trước và sau tháng 7/1995',
        'Trước tháng 7/1995',
        'Sau tháng 7/1995',
        [
          {
            criteria: 'Môi trường đối ngoại',
            colA: 'Chịu bao vây, cấm vận kéo dài từ sau năm 1975',
            colB: 'Phá vỡ hoàn toàn thế bao vây; mở rộng quan hệ với các cường quốc',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Hội nhập khu vực',
            colA: 'Chưa là thành viên chính thức của ASEAN (từng ở thế đối đầu)',
            colB: 'Thành viên thứ 7 của ASEAN, thúc đẩy xây dựng Đông Nam Á hòa bình',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Quan hệ Việt Nam – Hoa Kỳ',
            colA: 'Không có quan hệ ngoại giao đầy đủ, mới gỡ cấm vận 2/1994',
            colB: 'Thiết lập đại sứ quán đầy đủ, mở đường ký BTA (2000) và nâng tầm đối tác',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
          {
            criteria: 'Đầu tư & Thương mại',
            colA: 'Thị trường xuất khẩu và nguồn vốn FDI còn hạn chế',
            colB: 'Thu hút mạnh vốn FDI, tạo tiền đề gia nhập APEC (1998) và WTO (2007)',
            emphasis: ComparisonRowEmphasis.DIFFERENCE,
          },
        ],
      ),

      faqBlock('dip-faq', 'Câu hỏi thường gặp về dấu mốc tháng 7/1995', [
        {
          id: 'dip-faq-1',
          question: 'Vì sao hai sự kiện tháng 7/1995 thường được đặt cạnh nhau khi học Lịch sử 12?',
          answer:
            'Cả hai đều diễn ra trong tháng 7/1995 (cách nhau đúng 17 ngày) và cùng là kết quả trực tiếp của đường lối đối ngoại Đổi Mới: bình thường hóa với Hoa Kỳ mở cửa hợp tác toàn cầu, còn gia nhập ASEAN củng cố nền tảng hòa bình và liên kết ngay tại khu vực Đông Nam Á.',
        },
        {
          id: 'dip-faq-2',
          question: 'Quan hệ Việt Nam – Hoa Kỳ phát triển tiếp ra sao sau năm 1995?',
          answer:
            'Từ năm 1995, hai nước ký Hiệp định Thương mại Song phương (BTA, 2000), nâng cấp lên Đối tác Toàn diện (7/2013) và Đối tác Chiến lược Toàn diện vì hòa bình, hợp tác và phát triển bền vững (9/2023).',
        },
        {
          id: 'dip-faq-3',
          question: 'Việt Nam đóng góp gì nổi bật sau khi gia nhập ASEAN?',
          answer:
            'Việt Nam đã thúc đẩy mở rộng thành ASEAN-10 (1999), đảm nhiệm thành công vai trò Chủ tịch ASEAN các năm 1998, 2010, 2020 và đóng góp tích cực vào việc xây dựng Hiến chương ASEAN (2007) cùng Cộng đồng ASEAN (2015).',
        },
        {
          id: 'dip-faq-4',
          question: 'Cột mốc năm 1995 gắn kết với các bước hội nhập kinh tế tiếp theo như thế nào?',
          answer:
            'Sau khi gia nhập ASEAN và bình thường hóa với Hoa Kỳ, Việt Nam tiếp tục gia nhập Khu vực Thương mại Tự do ASEAN (AFTA), Diễn đàn APEC (1998), Tổ chức Thương mại Thế giới WTO (2007) và tham gia nhiều hiệp định thương mại tự do thế hệ mới như CPTPP, EVFTA, RCEP.',
        },
      ]),

      calloutBlock(
        'dip-callout',
        'Ý nghĩa lâu dài đối với tiến trình Đổi Mới và phát triển đất nước',
        '<p>Mốc kép <strong>11/7 – 28/7/1995</strong> không chỉ mang ý nghĩa ngoại giao mà còn tạo cú hích trực tiếp cho tăng trưởng kinh tế Việt Nam cuối thế kỷ XX – đầu thế kỷ XXI. Bài học xuyên suốt rút ra từ giai đoạn này là sự kết hợp hài hòa giữa <strong>kiên định độc lập, tự chủ</strong> với <strong>tư duy linh hoạt, chủ động hội nhập quốc tế</strong> để nâng cao vị thế quốc gia.</p>',
        CalloutVariant.INFO,
        CalloutBoxStyle.LEFT_ACCENT,
        {
          media: {
            src: imgs[3].url,
            caption: 'Lãnh đạo các nước ASEAN tại Hội nghị Cấp cao khu vực.',
            align: CalloutMediaAlign.LEFT,
          },
        },
      ),

      quizBlock(
        'dip-quiz',
        'Việt Nam chính thức trở thành thành viên thứ mấy của Hiệp hội các quốc gia Đông Nam Á (ASEAN) vào ngày 28/7/1995?',
        [
          { id: 'o1', text: 'Thành viên thứ 7', isCorrect: true },
          { id: 'o2', text: 'Thành viên thứ 5', isCorrect: false },
          { id: 'o3', text: 'Thành viên thứ 8', isCorrect: false },
          { id: 'o4', text: 'Thành viên thứ 10', isCorrect: false },
        ],
        'Trước khi Việt Nam gia nhập ngày 28/7/1995, ASEAN có 6 nước thành viên (Indonesia, Malaysia, Philippines, Singapore, Thái Lan và Brunei). Việt Nam là thành viên thứ 7.',
      ),
    ],
  };
}

export function getPilotFlagshipArticles(): FlagshipArticleInput[] {
  return [
    buildDinhBoLinhArticle(),
    buildDienBienPhuArticle(),
    buildUsAsean1995Article(),
  ];
}
