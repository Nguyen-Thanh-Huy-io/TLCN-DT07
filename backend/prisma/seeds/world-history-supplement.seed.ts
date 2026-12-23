/**
 * Seed bổ sung các bài viết chuyên sâu Lịch sử Thế giới (chuẩn 1.500 – 2.200 từ/bài,
 * tối ưu cho Vertex AI RAG chunk_size 1024 / overlap 256, kèm ảnh Wikimedia Commons & video YouTube).
 *
 * Chạy:
 *   cd backend; npx ts-node prisma/seeds/world-history-supplement.seed.ts
 *   cd backend; npx ts-node prisma/seeds/world-history-supplement.seed.ts --status=PENDING_REVIEW
 */
import 'dotenv/config';
import { ContentStatus, Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { toArticleMetadataJson } from '../../src/article/article-metadata';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL as string,
  }),
});

interface QuizOptionInput {
  id: string;
  text: string;
  isCorrect: boolean;
}

const textBlock = (id: string, html: string) => ({
  id,
  type: 'TEXT',
  width: 'FULL',
  content: html,
});

const headingBlock = (id: string, text: string, level: 2 | 3 = 2) => ({
  id,
  type: 'HEADING',
  width: 'FULL',
  level,
  text,
});

const imageBlock = (id: string, src: string, caption: string) => ({
  id,
  type: 'IMAGE',
  width: 'FULL',
  src,
  caption,
});

const videoBlock = (id: string, src: string, caption: string) => ({
  id,
  type: 'VIDEO',
  width: 'FULL',
  src,
  caption,
});

const quoteBlock = (
  id: string,
  quoteText: string,
  author: string,
  sourceContext?: string,
) => ({
  id,
  type: 'QUOTE',
  width: 'FULL',
  quoteText,
  author,
  ...(sourceContext ? { sourceContext } : {}),
});

const calloutBlock = (
  id: string,
  title: string,
  content: string,
  variant = 'HISTORICAL_NOTE',
) => ({
  id,
  type: 'CALLOUT',
  width: 'FULL',
  variant,
  title,
  content,
});

const quizBlock = (
  id: string,
  question: string,
  options: QuizOptionInput[],
  explanation: string,
) => ({
  id,
  type: 'QUIZ',
  width: 'FULL',
  question,
  options,
  explanation,
});

const footnote = (note: string) =>
  `<sup class="lesson-footnote-ref" data-footnote="${note.replace(/"/g, '&quot;')}">※</sup>`;

const wikiLink = (slug: string, label: string, tooltip: string) =>
  `<a href="/bai-viet/${slug}" data-tooltip="${tooltip.replace(/"/g, '&quot;')}">${label}</a>`;

interface SupplementArticleSeed {
  slug: string;
  title: string;
  summary: string;
  dateText: string;
  startYear: number;
  endYear: number | null;
  categorySlug: string;
  topicSlug: string;
  coverImageUrl: string;
  coverCaption: string;
  tags: string[];
  aliases: string[];
  sources: string[];
  blocks: Record<string, unknown>[];
}

const SUPPLEMENT_ARTICLES: SupplementArticleSeed[] = [
  {
    slug: 'lien-hop-quoc-1945',
    title: 'Liên Hợp Quốc: Tổ chức quốc tế lớn nhất hành tinh',
    summary:
      'Chính thức thành lập ngày 24/10/1945 sau Chiến tranh Thế giới thứ II, Liên Hợp Quốc là tổ chức liên chính phủ lớn nhất toàn cầu, đóng vai trò trụ cột trong duy trì hòa bình, an ninh quốc tế, thúc đẩy phi thực dân hóa và hợp tác phát triển giữa các quốc gia.',
    dateText: '24/10/1945 – nay',
    startYear: 1945,
    endYear: null,
    categorySlug: 'quan-he-doi-ngoai',
    topicSlug: 'chien-tranh-lanh-phi-thuc-dan-hoa',
    coverImageUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Shore_of_the_East_River_with_Headquarters_of_the_United_Nations%2C_New_York_City%2C_20231005_1131_2226.jpg/1280px-Shore_of_the_East_River_with_Headquarters_of_the_United_Nations%2C_New_York_City%2C_20231005_1131_2226.jpg',
    coverCaption:
      'Trụ sở chính Liên Hợp Quốc bên bờ sông East River, thành phố New York (Wikimedia Commons).',
    tags: [
      'Liên Hợp Quốc',
      'Chiến tranh Lạnh',
      'Ngoại giao',
      'hiệp ước',
      'Liên Xô',
      'Trật tự thế giới',
      'Hội nghị San Francisco',
    ],
    aliases: [
      'United Nations',
      'UN',
      'LHQ',
      'Hiến chương Liên Hợp Quốc',
      'Ngày Liên Hợp Quốc',
    ],
    sources: [
      'SGK Lịch sử 12 (Chương trình GDPT 2018 — NXB Giáo dục Việt Nam)',
      'Lịch sử Thế giới Hiện đại (Nguyễn Anh Thái chủ biên, NXB Giáo dục Việt Nam)',
      'Charter of the United Nations (United Nations, 1945 — un.org)',
      'Encyclopaedia Britannica — United Nations',
    ],
    blocks: [
      textBlock(
        'un-1',
        `<p>Khi ${wikiLink('chien-tranh-the-gioi-lan-ii-1939-1945', 'Chiến tranh Thế giới thứ II', 'Cuộc chiến tranh toàn cầu khốc liệt nhất lịch sử nhân loại (1939–1945).')} bước vào giai đoạn kết thúc năm 1945, nhân loại phải đối diện với thảm họa khủng khiếp chưa từng có trong lịch sử: hàng chục triệu người thiệt mạng, hàng trăm thành phố ở châu Âu và châu Á bị san phẳng, nền kinh tế toàn cầu rơi vào kiệt quệ. Thảm họa ấy cũng phơi bày sự bất lực hoàn toàn của ${wikiLink('hoi-quoc-lien', 'Hội Quốc Liên', 'Tổ chức quốc tế thành lập năm 1920 sau Thế chiến I, tiền thân của Liên Hợp Quốc.')}${footnote('Hội Quốc Liên (League of Nations, 1920–1946): tổ chức liên chính phủ đầu tiên có mục tiêu duy trì hòa bình thế giới, nhưng thất bại vì thiếu sự tham gia của Mỹ và không có lực lượng chế tài thực tế.')} khi không có cơ chế chế tài thực chất để ngăn chặn các thế lực phát xít Đức, Ý, Nhật gây chiến. Từ bài học xương máu đó, nguyện vọng xây dựng một thiết chế đa phương mới đủ uy tín, bao trùm và có năng lực bảo vệ hòa bình thế giới trở thành đòi hỏi cấp thiết của cả các cường quốc Đồng minh lẫn các dân tộc bị áp bức.</p><p>Trong bối cảnh ấy, <strong>Liên Hợp Quốc (United Nations — UN)</strong> đã ra đời vào tháng 10 năm 1945. Không chỉ là sản phẩm của những thỏa thuận địa chính trị giữa các cường quốc thắng trận, Liên Hợp Quốc còn trở thành trung tâm điều phối quan hệ quốc tế lớn nhất hành tinh trong suốt gần tám thập kỷ qua, từ thời kỳ đối đầu căng thẳng của Chiến tranh Lạnh đến kỷ nguyên toàn cầu hóa và trật tự thế giới đa cực ngày nay.</p>`,
      ),
      headingBlock(
        'un-2',
        'Bối cảnh hình thành và quá trình ra đời của Liên Hợp Quốc (1941 – 1945)',
      ),
      imageBlock(
        'un-3',
        'https://upload.wikimedia.org/wikipedia/commons/2/28/UN_charter_logo.png',
        'Biểu trưng Hội nghị San Francisco và Hiến chương Liên Hợp Quốc năm 1945 — văn kiện đặt nền móng cho tổ chức đa phương lớn nhất hành tinh.',
      ),
      textBlock(
        'un-4',
        `<p>Quá trình thai nghén Liên Hợp Quốc diễn ra song song với tiến trình liên minh chống phát xít trong Chiến tranh Thế giới thứ II. Thuật ngữ <em>"United Nations"</em> (Các quốc gia liên hiệp) lần đầu tiên xuất hiện chính thức trong <strong>Tuyên bố về Liên Hợp Quốc</strong> ngày 1/1/1942 tại Washington, khi đại diện 26 quốc gia cam kết cùng chiến đấu chống lại phe Trục phát xít và không ký hòa ước riêng rẽ. Trước đó, bản Hiến chương Đại Tây Dương (8/1941)${footnote('Hiến chương Đại Tây Dương (Atlantic Charter, 14/8/1941): tuyên bố chung của Tổng thống Mỹ F. D. Roosevelt và Thủ tướng Anh W. Churchill nêu mục tiêu hậu chiến, trong đó nhấn mạnh quyền tự quyết dân tộc và từ bỏ mở rộng lãnh thổ.')} giữa Tổng thống Mỹ Franklin D. Roosevelt và Thủ tướng Anh Winston Churchill đã đặt những viên gạch tư tưởng đầu tiên về quyền tự quyết dân tộc và an ninh tập thể.</p><p>Bước ngoặt mang tính quyết định diễn ra qua chuỗi hội nghị thượng đỉnh của phe Đồng minh: tại <strong>Hội nghị Moskva (10/1943)</strong> và <strong>Hội nghị Tehran (11–12/1943)</strong>, các cường quốc thống nhất chủ trương lập một tổ chức quốc tế mới thay thế Hội Quốc Liên; tại <strong>Hội nghị Dumbarton Oaks (8–10/1944)</strong>, đại diện Mỹ, Liên Xô, Anh và Trung Quốc soạn thảo bản đề cương cơ cấu tổ chức; và tại ${wikiLink('hoi-nghi-yalta-va-trat-tu-the-gioi-moi', 'Hội nghị Yalta (2/1945)', 'Hội nghị thượng đỉnh tháng 2/1945 giữa Roosevelt, Churchill và Stalin định hình trật tự hậu chiến.')} ở Crimea, ba nhà lãnh đạo Roosevelt, Churchill và Stalin đã chốt cơ chế bỏ phiếu có quyền phủ quyết${footnote('Quyền phủ quyết (Veto): đặc quyền của 5 Ủy viên thường trực Hội đồng Bảo an (Mỹ, Liên Xô/Nga, Anh, Pháp, Trung Quốc); chỉ cần 1 trong 5 nước bỏ phiếu chống thì nghị quyết về vấn đề thực chất không được thông qua.')} tại Hội đồng Bảo an — chìa khóa tháo gỡ bế tắc cuối cùng để triệu tập hội nghị thành lập.</p><p>Từ ngày <strong>25/4 đến 26/6/1945</strong>, <strong>Hội nghị San Francisco (Mỹ)</strong> diễn ra với sự tham dự của đại diện 50 quốc gia nhằm thảo luận và thông qua <strong>Hiến chương Liên Hợp Quốc</strong>. Ngày <strong>26/6/1945</strong>, đại diện 50 nước đặt bút ký vào bản Hiến chương; đến ngày 15/10/1945, Ba Lan (vắng mặt tại hội nghị do đang thành lập chính phủ mới) ký bổ sung, nâng tổng số thành viên sáng lập lên <strong>51 quốc gia</strong>. Ngày <strong>24/10/1945</strong>, sau khi 5 nước lớn (Mỹ, Liên Xô, Anh, Pháp, Trung Quốc) cùng đa số các nước ký kết hoàn tất thủ tục phê chuẩn, Hiến chương Liên Hợp Quốc chính thức có hiệu lực. Từ đó, ngày <strong>24/10</strong> hằng năm được kỷ niệm là <strong>Ngày Liên Hợp Quốc</strong>, với trụ sở chính đặt tại thành phố New York (Mỹ).</p>`,
      ),
      headingBlock(
        'un-5',
        'Mục tiêu và nguyên tắc hoạt động trong Hiến chương Liên Hợp Quốc',
      ),
      textBlock(
        'un-6',
        '<p>Hiến chương Liên Hợp Quốc — văn kiện pháp lý nền tảng của tổ chức — xác định rõ bốn mục tiêu lớn xuyên suốt: thứ nhất, <strong>duy trì hòa bình và an ninh quốc tế</strong>, ngăn chặn và loại trừ các mối đe dọa đối với hòa bình, trấn áp các hành vi xâm lược; thứ hai, <strong>phát triển mối quan hệ hữu nghị giữa các dân tộc</strong> dựa trên sự tôn trọng quyền bình đẳng và quyền tự quyết của các dân tộc; thứ ba, <strong>thực hiện hợp tác quốc tế</strong> trong việc giải quyết các vấn đề kinh tế, xã hội, văn hóa và nhân đạo, thúc đẩy tôn trọng quyền con người và các quyền tự do cơ bản không phân biệt chủng tộc, giới tính, ngôn ngữ hay tôn giáo; thứ tư, trở thành <strong>trung tâm điều hòa hành động của các quốc gia</strong> vì những mục tiêu chung nói trên.</p><p>Để bảo đảm các mục tiêu ấy không bị các cường quốc thao túng đơn phương hay rơi vào hỗn loạn, Hiến chương quy định <strong>5 nguyên tắc hoạt động căn bản</strong>: (1) bình đẳng chủ quyền giữa tất cả các quốc gia thành viên; (2) tôn trọng toàn vẹn lãnh thổ và độc lập chính trị của tất cả các nước; (3) không can thiệp vào công việc nội bộ của bất kỳ nước nào; (4) giải quyết các tranh chấp quốc tế bằng biện pháp hòa bình; và (5) chung sống hòa bình cùng sự nhất trí giữa 5 nước lớn (Ủy viên thường trực Hội đồng Bảo an). Trong đó, nguyên tắc nhất trí của 5 cường quốc tuy phản ánh tương quan lực lượng thực tế sau năm 1945 nhưng đồng thời là "van an toàn" ngăn không cho một nhóm cường quốc dùng danh nghĩa Liên Hợp Quốc để phát động chiến tranh trực diện chống lại nhóm cường quốc còn lại.</p>',
      ),
      quoteBlock(
        'un-7',
        'Chúng tôi, nhân dân các nước Liên Hợp Quốc, quyết tâm cứu những thế hệ mai sau khỏi thảm họa chiến tranh đã hai lần trong đời chúng ta gây ra cho nhân loại những đau thương không thể tả xiết...',
        'Lời mở đầu Hiến chương Liên Hợp Quốc',
        'Thông qua tại San Francisco, ngày 26/6/1945',
      ),
      headingBlock(
        'un-8',
        'Cơ cấu bộ máy 6 cơ quan chính của Liên Hợp Quốc',
      ),
      imageBlock(
        'un-9',
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/United_Nations_General_Assembly_Hall_%282%29.jpg/1280px-United_Nations_General_Assembly_Hall_%282%29.jpg',
        'Hội trường Đại hội đồng Liên Hợp Quốc tại New York — diễn đàn đại diện bình đẳng cho toàn bộ các quốc gia thành viên.',
      ),
      textBlock(
        'un-10',
        '<p>Để vận hành quy mô toàn cầu, Hiến chương thiết lập <strong>6 cơ quan chính</strong> của Liên Hợp Quốc với chức năng phân định rõ ràng:</p><ul><li><strong>Đại hội đồng (General Assembly):</strong> Diễn đàn đại diện cho toàn bộ các quốc gia thành viên (từ 51 nước năm 1945 lên hơn 190 nước hiện nay), hoạt động theo nguyên tắc mỗi quốc gia có một phiếu bầu bình đẳng. Đại hội đồng họp thường kỳ mỗi năm một lần vào mùa thu để thảo luận các vấn đề lớn của thế giới, thông qua ngân sách và ra các nghị quyết mang tính khuyến nghị chính trị – đạo lý rộng lớn.</li><li><strong>Hội đồng Bảo an (Security Council):</strong> Cơ quan giữ trọng trách hàng đầu trong việc duy trì hòa bình và an ninh quốc tế, là cơ quan duy nhất có quyền ban hành các nghị quyết mang tính ràng buộc pháp lý, áp đặt trừng phạt hoặc cho phép triển khai lực lượng gìn giữ hòa bình. Hội đồng Bảo an gồm <strong>5 ủy viên thường trực</strong> (Mỹ, Liên Xô — nay là Liên bang Nga, Anh, Pháp, Trung Quốc) có quyền phủ quyết (veto) và <strong>10 ủy viên không thường trực</strong> (ban đầu là 6, mở rộng lên 10 từ năm 1965) được bầu theo nhiệm kỳ 2 năm.</li><li><strong>Hội đồng Kinh tế và Xã hội (ECOSOC):</strong> Điều phối các hoạt động hợp tác kinh tế, xã hội, giáo dục, y tế và phát triển bền vững, đồng thời liên kết với hàng loạt cơ quan chuyên môn như UNESCO, WHO, UNICEF, FAO, ILO.</li><li><strong>Hội đồng Quản thác (Trusteeship Council):</strong> Giám sát tiến trình trao trả độc lập cho các vùng lãnh thổ ủy trị sau Thế chiến II. Sau khi vùng lãnh thổ ủy trị cuối cùng là Palau tuyên bố độc lập vào năm <strong>1994</strong>, Hội đồng Quản thác đã hoàn thành sứ mệnh lịch sử và tạm ngừng hoạt động.</li><li><strong>Tòa án Công lý Quốc tế (ICJ):</strong> Cơ quan tư pháp tối cao của Liên Hợp Quốc, đặt trụ sở tại Cung điện Hòa bình ở La Hay (Hà Lan) — cơ quan chính duy nhất nằm ngoài nước Mỹ — chuyên xét xử tranh chấp pháp lý giữa các quốc gia và đưa ra ý kiến tư vấn pháp lý.</li><li><strong>Ban Thư ký (Secretariat):</strong> Bộ máy hành chính thường trực đảm bảo hoạt động hằng ngày của tổ chức, đứng đầu là <strong>Tổng Thư ký Liên Hợp Quốc</strong> do Đại hội đồng bổ nhiệm theo đề nghị của Hội đồng Bảo an với nhiệm kỳ 5 năm.</li></ul>',
      ),
      headingBlock(
        'un-11',
        'Vai trò lịch sử, đóng góp toàn cầu và thách thức của Liên Hợp Quốc',
      ),
      textBlock(
        'un-12',
        `<p>Nhìn lại gần tám thập kỷ vận hành, Liên Hợp Quốc đã để lại ba dấu ấn lịch sử nổi bật đối với tiến trình phát triển của nhân loại. Thứ nhất, trên phương diện <strong>hòa bình và an ninh</strong>, Liên Hợp Quốc góp phần quan trọng ngăn chặn một cuộc Chiến tranh Thế giới thứ III bùng nổ trong suốt thời kỳ Chiến tranh Lạnh, triển khai hàng chục phái bộ gìn giữ hòa bình (lực lượng "Mũ nồi xanh") tại các điểm nóng xung đột, đồng thời thúc đẩy các điều ước giải trừ quân bị và không phổ biến vũ khí hạt nhân.</p><p>Thứ hai, trên phương diện <strong>phi thực dân hóa và công pháp quốc tế</strong>, bản <em>Tuyên bố về trao trả độc lập cho các nước và các dân tộc thuộc địa</em> (1960) của Đại hội đồng đã tạo cơ sở pháp lý và ủng hộ chính trị to lớn cho phong trào giải phóng dân tộc ở châu Á, châu Phi và Mỹ Latinh, đưa hơn 80 vùng lãnh thổ thuộc địa trở thành quốc gia độc lập. Song song đó, Liên Hợp Quốc kiến tạo hệ thống chuẩn mực pháp lý toàn cầu như <em>Tuyên ngôn Quốc tế Nhân quyền</em> (1948) và <em>Công ước Liên Hợp Quốc về Luật Biển</em> (UNCLOS 1982)${footnote('UNCLOS 1982 (United Nations Convention on the Law of the Sea): văn kiện pháp lý quốc tế toàn diện nhất quy định quyền và nghĩa vụ của các quốc gia trong sử dụng biển và đại dương, có hiệu lực từ năm 1994.')}. Thứ ba, trên phương diện <strong>phát triển con người</strong>, các chương trình cứu trợ nhân đạo, xóa đói giảm nghèo, phòng chống dịch bệnh, bảo vệ di sản văn hóa và ứng phó biến đổi khí hậu (như <em>Các Mục tiêu Phát triển Bền vững — SDGs</em>${footnote('SDGs (Sustainable Development Goals): Chương trình nghị sự 2030 gồm 17 mục tiêu phát triển bền vững được 193 nước thành viên Liên Hợp Quốc thông qua năm 2015.')} đến năm 2030) đã cải thiện đời sống của hàng tỷ người.</p><p>Tuy vậy, bước vào thế kỷ XXI, Liên Hợp Quốc cũng bộc lộ không ít thách thức. Cơ cấu Hội đồng Bảo an phản ánh tương quan lực lượng năm 1945 khiến nhiều cường quốc mới nổi và các khu vực đang phát triển (như châu Phi, Mỹ Latinh, Ấn Độ, Nhật Bản, Đức) chưa có ghế thường trực; việc các nước lớn lạm dụng quyền phủ quyết nhiều lần làm tê liệt phản ứng tập thể trước các cuộc khủng hoảng khu vực. Bởi vậy, cải tổ Liên Hợp Quốc theo hướng dân chủ, minh bạch và hiệu quả hơn vẫn là chủ đề trung tâm của ngoại giao đa phương đương đại.</p>`,
      ),
      calloutBlock(
        'un-13',
        'Việt Nam và Liên Hợp Quốc: Từ hội nhập đến đóng góp tích cực',
        'Ngày 20/9/1977, nước Cộng hòa xã hội chủ nghĩa Việt Nam chính thức gia nhập Liên Hợp Quốc, trở thành thành viên thứ 149. Sau gần nửa thế kỷ đồng hành, Việt Nam đã hai lần trúng cử Ủy viên không thường trực Hội đồng Bảo an (nhiệm kỳ 2008–2009 và 2020–2021), hai lần đảm nhiệm vị trí thành viên Hội đồng Nhân quyền, và từ năm 2014 đã cử hàng trăm lượt sĩ quan, bệnh viện dã chiến cấp 2 và đội công binh tham gia lực lượng gìn giữ hòa bình Liên Hợp Quốc tại Nam Sudan và Cộng hòa Trung Phi.',
      ),
      videoBlock(
        'un-14',
        'https://www.youtube.com/embed/8oMOYLIJCE8',
        'Khoảnh khắc & Sự kiện (VNEWS): Ngày 24/10/1945 — Ngày thành lập Liên Hợp Quốc.',
      ),
      quizBlock(
        'un-15',
        'Sự kiện nào đánh dấu tổ chức Liên Hợp Quốc chính thức được thành lập theo luật pháp quốc tế?',
        [
          {
            id: 'o1',
            text: 'Hội nghị Yalta thống nhất chủ trương thành lập tổ chức quốc tế mới (2/1945).',
            isCorrect: false,
          },
          {
            id: 'o2',
            text: 'Đại diện 50 quốc gia ký Hiến chương tại Hội nghị San Francisco (26/6/1945).',
            isCorrect: false,
          },
          {
            id: 'o3',
            text: 'Hiến chương Liên Hợp Quốc chính thức có hiệu lực sau khi được các nước lớn và đa số thành viên phê chuẩn (24/10/1945).',
            isCorrect: true,
          },
          {
            id: 'o4',
            text: 'Đại hội đồng Liên Hợp Quốc họp phiên đầu tiên tại London (1/1946).',
            isCorrect: false,
          },
        ],
        'Hiến chương Liên Hợp Quốc được ký ngày 26/6/1945 nhưng chính thức có hiệu lực vào ngày 24/10/1945 — ngày này trở thành Ngày Liên Hợp Quốc (United Nations Day).',
      ),
    ],
  },
  {
    slug: 'tran-stalingrad-1942-1943',
    title: 'Trận Stalingrad (1942 – 1943): Bước ngoặt quyết định của Thế chiến II',
    summary:
      'Diễn ra suốt 200 ngày đêm ác liệt bên bờ sông Volga (17/7/1942 – 2/2/1943), Trận Stalingrad là thất bại chiến lược thảm khốc nhất của phát xít Đức trên Mặt trận phía Đông, tạo ra bước ngoặt căn bản xoay chuyển hoàn toàn cục diện Chiến tranh Thế giới thứ II.',
    dateText: '17/7/1942 – 2/2/1943',
    startYear: 1942,
    endYear: 1943,
    categorySlug: 'chien-dich-tran-danh',
    topicSlug: 'the-chien-thu-hai-1939-1945',
    coverImageUrl:
      'https://upload.wikimedia.org/wikipedia/commons/5/5e/%D0%A0%D0%B0%D1%81%D1%87%D0%B5%D1%82_%D1%81%D0%BE%D0%B2%D0%B5%D1%82%D1%81%D0%BA%D0%BE%D0%B9_76%2C2-%D0%BC%D0%BC_%D0%BF%D1%83%D1%88%D0%BA%D0%B8_%D0%97%D0%B8%D0%A1-3_%D0%B2%D0%B5%D0%B4%D0%B5%D1%82_%D0%BE%D0%B3%D0%BE%D0%BD%D1%8C_%D0%B2_%D0%A1%D1%82%D0%B0%D0%BB%D0%B8%D0%BD%D0%B3%D1%80%D0%B0%D0%B4%D0%B5._%D0%9D%D0%BE%D1%8F%D0%B1%D1%80%D1%8C_1942_%D0%B3.jpg',
    coverCaption:
      'Khẩu đội pháo ZiS-3 của Hồng quân Liên Xô chiến đấu tại Stalingrad, tháng 11/1942 (Wikimedia Commons).',
    tags: [
      'Thế chiến II',
      'Chiến tranh thế giới thứ hai',
      'Liên Xô',
      'Đức',
      'Đức Quốc Xã',
      'Trận Stalingrad',
      'Chiến dịch Sao Thiên Vương',
    ],
    aliases: [
      'Battle of Stalingrad',
      'Chiến dịch Stalingrad',
      'Volgograd',
      'Operation Uranus',
      'Tập đoàn quân số 6 Đức',
    ],
    sources: [
      'SGK Lịch sử 9 & Lịch sử 11 (Chương trình GDPT 2018 — NXB Giáo dục Việt Nam)',
      'Lịch sử Thế giới Hiện đại (Nguyễn Anh Thái chủ biên, NXB Giáo dục Việt Nam)',
      'Lược sử thế giới (Patricia S. Daniels, Stephen G. Hyslop — National Geographic)',
      'Encyclopaedia Britannica — Battle of Stalingrad',
    ],
    blocks: [
      textBlock(
        'st-1',
        '<p>Trong lịch sử quân sự hiện đại, hiếm có chiến dịch nào hội tụ mức độ khốc liệt, quy mô lực lượng và tầm vóc chiến lược lớn như <strong>Trận Stalingrad (17/7/1942 – 2/2/1943)</strong>. Diễn ra suốt 200 ngày đêm bên bờ Tây sông Volga, cuộc đọ sức sinh tử giữa Hồng quân Liên Xô và cỗ máy chiến tranh Đức Quốc xã đã biến thành phố công nghiệp Stalingrad (nay là Volgograd) thành biểu tượng của ý chí tử thủ lẫn đỉnh cao nghệ thuật tác chiến hợp đồng binh chủng.</p><p>Không chỉ đơn thuần là một thắng lợi cục bộ trên chiến trường, chiến thắng Stalingrad đã bẻ gãy hoàn toàn huyền thoại "bất khả chiến bại" của quân đội Đức Quốc xã, đánh dấu thời điểm thế chủ động chiến lược trong toàn bộ Chiến tranh Thế giới thứ II vĩnh viễn chuyển từ phe Trục phát xít sang phe Đồng minh chống phát xít.</p>',
      ),
      headingBlock(
        'st-2',
        'Bối cảnh Mặt trận Xô–Đức năm 1942 và mục tiêu chiến lược tại Stalingrad',
      ),
      textBlock(
        'st-3',
        `<p>Sau thất bại trong chiến dịch đánh chiếm Moskva cuối năm 1941, chiến lược ${wikiLink('chien-thuat-blitzkrieg-tan-cong-than-toc', '"chiến tranh chớp nhoáng" (Blitzkrieg)', 'Chiến thuật tiến công cơ động hiệp đồng xe tăng – không quân của Đức Quốc xã.')}${footnote('Blitzkrieg (Chiến tranh chớp nhoáng): học thuyết quân sự Đức Quốc xã kết hợp xe tăng, bộ binh cơ giới và không quân đánh thọc sâu thần tốc nhằm làm tê liệt đối phương trước khi họ kịp tổng động viên.')} của Adolf Hitler bị phá sản. Quân đội Đức không còn đủ tiềm lực để tổng tiến công trên toàn bộ mặt trận Xô–Đức trải dài hàng nghìn kilômét. Bước sang mùa hè năm 1942, Bộ Tổng tư lệnh tối cao Đức triển khai kế hoạch tiến công chiến lược mới mang mật danh <strong>Chiến dịch Xanh (Fall Blau)</strong>${footnote('Chiến dịch Xanh (Fall Blau): kế hoạch tấn công mùa hè năm 1942 của Đức Quốc xã nhằm chiếm các mỏ dầu vùng Kavkaz và cắt đứt huyết mạch sông Volga.')}, tập trung toàn bộ lực lượng chủ lực đánh xuống miền Nam Liên Xô.</p><p>Mục tiêu kinh tế và quân sự của Hitler vô cùng rõ ràng: chiếm lĩnh vựa lúa mì trù phú vùng sông Đông – Kuban và các mỏ dầu mỏ sống còn tại vùng Kavkaz (đặc biệt là Baku và Grozny) để tiếp nhiên liệu cho cỗ máy chiến tranh đang cạn kiệt, đồng thời cắt đứt tuyến đường thủy huyết mạch trên sông Volga nối miền Nam với trung tâm công nghiệp nước Nga. Nằm ngay khúc ngoặt chiến lược của sông Volga, <strong>Stalingrad</strong> là trung tâm công nghiệp chế tạo máy kéo – xe tăng trọng yếu và còn mang tên vị lãnh tụ tối cao Liên Xô Joseph Stalin. Ban đầu, Stalingrad chỉ đóng vai trò che chắn sườn Bắc cho mũi tiến công xuống Kavkaz, nhưng càng về sau Hitler càng ám ảnh bởi giá trị biểu tượng chính trị của thành phố này và ra lệnh dồn toàn lực chiếm bằng được.</p>`,
      ),
      headingBlock(
        'st-4',
        'Giai đoạn phòng ngự đẫm máu trong nội đô Stalingrad (7/1942 – 11/1942)',
      ),
      imageBlock(
        'st-5',
        'https://upload.wikimedia.org/wikipedia/commons/7/7c/Bundesarchiv_Bild_146-1978-093-03%2C_Stalingrad%2C_zert%C3%B6rte_Industrieanlage.jpg',
        'Khu công nghiệp Stalingrad tan hoang sau các đợt oanh tạc dữ dội năm 1942 — nơi diễn ra cuộc chiến giằng co từng căn nhà giữa Tập đoàn quân 62 Liên Xô và quân Đức.',
      ),
      textBlock(
        'st-6',
        `<p>Ngày <strong>17/7/1942</strong>, các trận đánh mở màn bùng nổ ở khúc quanh sông Đông khi Tập đoàn quân số 6 tinh nhuệ của Đức dưới quyền tướng <strong>Friedrich Paulus</strong> tiến về phía Stalingrad. Ngày 23/8/1942, Không quân Đức (Luftwaffe) mở trận oanh tạc rải thảm kinh hoàng, thả hàng nghìn tấn bom cháy biến phần lớn thành phố thành biển lửa và gạch vụn. Đối mặt với nguy cơ sụp đổ tuyến phòng thủ phía Nam, ngày 28/7/1942, Stalin ban hành <strong>Mệnh lệnh số 227</strong>${footnote('Mệnh lệnh số 227 ("Không lùi một bước!" — Ni shagu nazad!, 28/7/1942): mệnh lệnh của Bộ Quốc phòng Liên Xô cấm mọi hành vi rút lui tự phát khi chưa có lệnh cấp trên, siết chặt kỷ luật tử thủ trước đà tiến của Đức.')} nổi tiếng với khẩu hiệu <em>"Không lùi một bước!"</em>, yêu cầu giữ vững Stalingrad bằng mọi giá.</p><p>Từ tháng 9/1942, chiến sự chuyển vào nội đô với nhiệm vụ phòng ngự trực tiếp giao cho <strong>Tập đoàn quân số 62</strong> của Hồng quân do tướng <strong>Vasily Chuikov</strong> chỉ huy. Nhận thấy ưu thế tuyệt đối của Đức về không quân và pháo binh ngoài đồng trống, Chuikov sáng tạo chiến thuật cận chiến <em>"ôm chặt đối phương"</em> — duy trì khoảng cách giữa hai chiến tuyến chỉ còn vài chục mét để máy bay và pháo hạng nặng Đức không dám oanh kích vì sợ trúng quân nhà. Những đống đổ nát do bom Đức tạo ra lại trở thành lô cốt kiên cố cho các tổ xung kích, bắn tỉa Liên Xô. Suốt hai tháng trời, hai bên giành giật từng căn nhà, từng tầng lầu, từng phân xưởng tại Nhà máy Máy kéo, Nhà máy Tháng Mười Đỏ, Đồi Mamayev Kurgan hay "Ngôi nhà Pavlov"${footnote('Ngôi nhà Pavlov (Dom Pavlova): tòa chung cư 4 tầng tại trung tâm Stalingrad do một trung đội Hồng quân dưới quyền Trung sĩ Yakov Pavlov giữ vững suốt gần 2 tháng giữa vòng vây dày đặc của quân Đức.')}. Đến đầu tháng 11/1942, quân Đức chiếm được gần 90% diện tích thành phố nhưng hoàn toàn kiệt quệ, còn Hồng quân vẫn bám trụ kiên cường trên dải đất hẹp dọc bờ Tây sông Volga.</p>`,
      ),
      headingBlock(
        'st-7',
        'Chiến dịch Sao Thiên Vương và vòng vây gọng kìm tại Stalingrad (11/1942 – 2/1943)',
      ),
      imageBlock(
        'st-8',
        'https://upload.wikimedia.org/wikipedia/commons/c/c6/RIAN_archive_602770_Battle_of_Stalingrad.jpg',
        'Chiến sĩ Hồng quân Liên Xô trong Trận Stalingrad — lực lượng đã chuyển từ phòng ngự kiên cường sang đòn phản công gọng kìm quyết định.',
      ),
      textBlock(
        'st-9',
        '<p>Trong khi Tập đoàn quân số 6 của Paulus sa lầy trong trận đánh tiêu hao ở nội đô, hai cánh sườn dài hàng trăm kilômét ở phía Bắc và phía Nam Stalingrad lại bị quân Đức giao cho các tập đoàn quân đồng minh chư hầu (Romania, Ý, Hungary) trang bị kém hơn nhiều trấn giữ. Nhìn thấu tử huyệt đó, Bộ Tổng tư lệnh tối cao Liên Xô — với hai kiến trúc sư trưởng là tướng <strong>Georgy Zhukov</strong> và Tổng Tham mưu trưởng <strong>Aleksandr Vasilevsky</strong> — đã bí mật tập trung lực lượng dự bị chiến lược hùng hậu (hơn 1 triệu quân, hàng nghìn xe tăng, pháo và máy bay) để chuẩn bị một đòn phản công quyết định mang mật danh <strong>Chiến dịch Sao Thiên Vương (Operation Uranus)</strong>.</p><p>Sáng ngày <strong>19/11/1942</strong>, sau loạt pháo kích chấn động đất trời, các phương diện quân Tây Nam và Sông Đông của Hồng quân đồng loạt chọc thủng tuyến phòng ngự của Tập đoàn quân 3 Romania ở phía Bắc; ngày hôm sau (20/11), Phương diện quân Stalingrad đánh vỡ cánh sườn phía Nam. Chỉ sau bốn ngày cơ động thần tốc, ngày <strong>23/11/1942</strong>, hai mũi thiết giáp Liên Xô gặp nhau tại thị trấn <strong>Kalach-on-Don</strong>, khép kín vòng vây gọng kìm khổng lồ nhốt chặt gần <strong>300.000 quân</strong> của Tập đoàn quân số 6 cùng một phần Tập đoàn quân thiết giáp số 4 Đức bên trong "cái túi" Stalingrad.</p><p>Bất chấp đề nghị phá vây từ các tướng lĩnh, Hitler ra lệnh cho Paulus phải tử thủ tại chỗ và tin vào lời hứa không thực tế của Thống chế Hermann Göring rằng không quân có thể lập cầu hàng không tiếp tế đủ nhu yếu phẩm. Tháng 12/1942, chiến dịch giải vây mang tên <em>Bão Mùa Đông</em> do Thống chế Erich von Manstein chỉ huy bị Hồng quân chặn đứng cách vòng vây khoảng 48 km. Bị cô lập trong giá rét dưới -30°C, cạn kiệt đạn dược, lương thực và thuốc men, sức chiến đấu của quân Đức nhanh chóng tan rã. Ngày 30/1/1943, Hitler phong hàm Thống chế cho Paulus với hàm ý ép ông tự sát (vì trong lịch sử Đức chưa từng có Thống chế nào đầu hàng), nhưng ngày <strong>31/1/1943</strong>, Paulus cùng bộ tham mưu đã hạ vũ khí đầu hàng tại trung tâm Stalingrad. Đến ngày <strong>2/2/1943</strong>, cánh quân phía Bắc còn lại của Tập đoàn quân số 6 cũng đầu hàng, khép lại hoàn toàn Trận Stalingrad với hơn <strong>91.000 quân Đức</strong> bị bắt làm tù binh.</p>',
      ),
      calloutBlock(
        'st-10',
        'Tổn thất khủng khiếp của trận đánh đẫm máu bậc nhất lịch sử',
        'Trận Stalingrad là một trong những trận đánh có thương vong cao nhất lịch sử chiến tranh nhân loại. Tổng thiệt hại của phe Trục (Đức, Romania, Ý, Hungary) ước tính khoảng 800.000 quân (chết, bị thương, mất tích và bị bắt), kèm hàng nghìn xe tăng, pháo và máy bay bị phá hủy. Về phía Liên Xô, tổng thương vong quân sự lên tới hơn 1,1 triệu người (trong đó gần nửa triệu hy sinh hoặc mất tích), chưa kể hàng chục nghìn thường dân thiệt mạng trong các đợt ném bom tàn khốc.',
      ),
      headingBlock(
        'st-11',
        'Ý nghĩa lịch sử và tác động xoay chuyển cục diện Thế chiến II',
      ),
      textBlock(
        'st-12',
        `<p>Chiến thắng Stalingrad được sử học thế giới và chương trình Lịch sử Việt Nam thống nhất đánh giá là <strong>bước ngoặt căn bản nhất của Chiến tranh Xô–Đức và toàn bộ ${wikiLink('chien-tranh-the-gioi-lan-ii-1939-1945', 'Chiến tranh Thế giới thứ II', 'Toàn cảnh Chiến tranh Thế giới thứ II (1939–1945).')}</strong>. Về mặt quân sự, việc mất trắng Tập đoàn quân số 6 cùng lực lượng dự bị ở miền Nam nước Nga buộc Đức Quốc xã phải rút vội quân khỏi vùng Kavkaz để tránh bị cô lập và vĩnh viễn mất quyền chủ động chiến lược trên Mặt trận phía Đông. Từ sau tháng 2/1943, Hồng quân Liên Xô chuyển sang thế tổng phản công liên tiếp (tiếp nối bằng ${wikiLink('tran-kursk-tran-chien-xe-tang-lon-nhat', 'chiến thắng Kursk mùa hè 1943', 'Trận đánh xe tăng lớn nhất lịch sử quân sự diễn ra tháng 7–8/1943.')}), giải phóng lãnh thổ đất nước rồi tiến thẳng vào Berlin năm 1945.</p><p>Về mặt chính trị và ngoại giao, thảm bại tại Stalingrad giáng đòn chí mạng vào tinh thần nước Đức (chính quyền Berlin lần đầu tiên phải tuyên bố 3 ngày quốc tang) và làm lung lay tận gốc khối liên minh phe Trục: Thổ Nhĩ Kỳ kiên quyết giữ thái độ trung lập không tham chiến theo Đức, còn Nhật Bản từ bỏ ý định tấn công Liên Xô từ phía Viễn Đông. Đồng thời, chiến thắng này cổ vũ mạnh mẽ phong trào kháng chiến chống phát xít ở châu Âu và châu Á, củng cố niềm tin vững chắc vào thắng lợi tất yếu của phe Đồng minh.</p>`,
      ),
      videoBlock(
        'st-13',
        'https://www.youtube.com/embed/TVfzwBAjX6I',
        'Tóm tắt lịch sử Thế giới (EZ Sử): Cuộc chiến Stalingrad (1942 – 1943).',
      ),
      quizBlock(
        'st-14',
        'Chiến dịch phản công chiến lược của Hồng quân Liên Xô nhằm bao vây Tập đoàn quân số 6 của phát xít Đức tại Stalingrad (bắt đầu ngày 19/11/1942) mang mật danh gì?',
        [
          { id: 'o1', text: 'Chiến dịch Barbarossa', isCorrect: false },
          {
            id: 'o2',
            text: 'Chiến dịch Sao Thiên Vương (Operation Uranus)',
            isCorrect: true,
          },
          { id: 'o3', text: 'Chiến dịch Overlord', isCorrect: false },
          { id: 'o4', text: 'Chiến dịch Bagration', isCorrect: false },
        ],
        'Chiến dịch Sao Thiên Vương (Operation Uranus) mở màn ngày 19/11/1942, khép vòng vây ngày 23/11/1942 tại Kalach-on-Don, dẫn đến sự đầu hàng của Tập đoàn quân số 6 Đức vào đầu tháng 2/1943.',
      ),
    ],
  },
  {
    slug: 'de-quoc-mali-va-mansa-musa',
    title: 'Đế quốc Mali và Hoàng đế Mansa Musa: Đỉnh cao văn minh Tây Phi Trung đại',
    summary:
      'Thành lập khoảng năm 1235 bởi Sundiata Keita và đạt cực thịnh dưới thời Hoàng đế Mansa Musa (thế kỷ XIV), Đế quốc Mali là cường quốc thương mại vàng – muối giàu có bậc nhất và là trung tâm học thuật Hồi giáo rực rỡ của Tây Phi thời Trung đại.',
    dateText: '~1235 – 1670',
    startYear: 1235,
    endYear: 1670,
    categorySlug: 'trieu-dai-phong-kien',
    topicSlug: 'the-gioi-a-rap-hoi-giao',
    coverImageUrl:
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Djinguereber_Mosque%2C_Timbuktu.jpg/1280px-Djinguereber_Mosque%2C_Timbuktu.jpg',
    coverCaption:
      'Thánh đường Djinguereber bằng đất nung tại Timbuktu, công trình biểu tượng xây dựng dưới triều Hoàng đế Mansa Musa (Wikimedia Commons).',
    tags: [
      'Hồi giáo',
      'Thương mại',
      'Châu Phi',
      'Đế chế',
      'Đế quốc Mali',
      'Mansa Musa',
      'Timbuktu',
    ],
    aliases: [
      'Mali Empire',
      'Kankan Musa',
      'Sundiata Keita',
      'Vương quốc Mali',
      'Sankore',
      'Chuyến hành hương 1324',
    ],
    sources: [
      'Lịch sử Văn minh Thế giới (Vũ Dương Ninh chủ biên, NXB Giáo dục Việt Nam)',
      'OpenStax — World History, Volume 1: to 1500 (Rice University, CC BY 4.0)',
      'General History of Africa, Vol. IV: Africa from the Twelfth to the Sixteenth Century (UNESCO)',
      'Encyclopaedia Britannica — Mali Empire & Musa I of Mali',
    ],
    blocks: [
      textBlock(
        'ml-1',
        '<p>Trong nhận thức phổ thông cũ kỹ, châu Phi hạ Sahara thời Trung đại thường bị hình dung như một vùng đất biệt lập, chậm phát triển và đứng ngoài dòng chảy văn minh nhân loại. Tuy nhiên, các sử liệu Ả Rập trung đại cùng thành quả khảo cổ học hiện đại đã chứng minh điều hoàn toàn ngược lại: vào thế kỷ XIII–XV, ngay tại lưu vực thượng nguồn sông Niger ở Tây Phi, <strong>Đế quốc Mali (~1235 – 1670)</strong> đã vươn lên trở thành một trong những quốc gia rộng lớn, giàu có và có ảnh hưởng kinh tế sâu rộng nhất thế giới đương thời.</p><p>Nắm giữ các tuyến thương mại xuyên sa mạc Sahara trù phú với hai mặt hàng chiến lược là vàng và muối, Đế quốc Mali — đặc biệt dưới triều đại huyền thoại của <strong>Hoàng đế Mansa Musa</strong> — không chỉ cung ứng phần lớn lượng vàng lưu thông cho Bắc Phi, Trung Đông và châu Âu thời hậu kỳ Trung đại, mà còn kiến tạo nên <strong>Timbuktu</strong>, trung tâm đại học và thư viện lừng danh của thế giới Hồi giáo.</p>',
      ),
      headingBlock(
        'ml-2',
        'Sự ra đời của Đế quốc Mali dưới thời Sundiata Keita (~1235)',
      ),
      textBlock(
        'ml-3',
        `<p>Trước khi Mali trỗi dậy, vùng Tây Phi nằm dưới ảnh hưởng của Đế quốc Ghana cổ đại (không trùng biên giới với nước Ghana hiện đại). Khi Ghana suy yếu vào thế kỷ XII–XIII do biến đổi khí hậu, chiến tranh và sự dịch chuyển các tuyến mỏ vàng, các tiểu quốc địa phương rơi vào cảnh tranh chấp quyết liệt, nổi bật là vương quốc Sosso do vua Soumaoro Kanté cai trị.</p><p>Trong bối cảnh đó, <strong>Sundiata Keita</strong> — vị hoàng tử người Mandinka lưu vong — đã quy tụ liên minh các bộ tộc và giành thắng lợi quyết định trước quân Sosso trong <strong>trận Kirina</strong> (ước đoán vào khoảng năm <strong>1235</strong>). Chiến thắng này khai sinh ra <strong>Đế quốc Mali</strong>, được lưu truyền sâu rộng qua thiên sử thi truyền khẩu <em>Sử thi Sundiata</em> của các nghệ nhân <em>griot</em>${footnote('Griot (hay Jeli): tầng lớp nghệ nhân kể chuyện, nhạc sĩ và sử gia truyền khẩu tại Tây Phi, có vai trò lưu giữ phả hệ hoàng tộc, luật tục và lịch sử bộ tộc qua nhiều thế hệ.')} Tây Phi. Sundiata Keita xưng tước hiệu <strong>Mansa</strong>${footnote('Mansa: danh hiệu tiếng Mandinka có nghĩa là "Vua của các vị vua" hay "Hoàng đế", dùng để chỉ vị quân chủ tối cao của Đế quốc Mali.')} (nghĩa là "Vua của các vị vua" hay "Hoàng đế"), định đô tại <strong>Niani</strong> bên bờ sông Sankarani, thiết lập cơ cấu cai trị linh hoạt kết hợp giữa chính quyền trung ương vững mạnh với quyền tự trị tương đối của các tỉnh và bộ tộc chư hầu. Ông đặc biệt chú trọng phát triển nông nghiệp (lúa, kê, bông), đảm bảo an ninh tuyệt đối cho các đoàn thương nhân và kiểm soát trực tiếp ba vùng mỏ vàng lớn nhất Tây Phi (Bambuk, Buré và sau này là vùng ảnh hưởng Akan).</p>`,
      ),
      headingBlock(
        'ml-4',
        'Kinh tế thương mại xuyên Sahara và nền tảng thịnh vượng của Đế quốc Mali',
      ),
      imageBlock(
        'ml-5',
        'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Map_of_the_Mali_Empire.png/1280px-Map_of_the_Mali_Empire.png',
        'Bản đồ phạm vi lãnh thổ Đế quốc Mali thời cực thịnh tại Tây Phi, kiểm soát các tuyến thương mại vàng – muối xuyên Sahara và lưu vực sông Niger.',
      ),
      textBlock(
        'ml-6',
        '<p>Sức mạnh vật chất phi thường của Đế quốc Mali bắt nguồn từ vị trí trung chuyển chiến lược giữa vùng rừng nhiệt đới phía Nam (nơi dồi dào vàng sa khoáng, ngà voi, hạt kola) và vùng sa mạc Sahara khô hạn phía Bắc (nơi có các mỏ muối mỏ khổng lồ như Taghaza). Trong điều kiện khí hậu nóng bức của Tây Phi, muối là nhu yếu phẩm sống còn giúp bảo quản thực phẩm và bổ sung khoáng chất, nên giá trị trao đổi của muối có thời điểm ngang ngửa với vàng.</p><p>Triều đình Mali vận hành một chính sách tài chính thông minh: mọi khối vàng ròng tự nhiên (vàng cục) khai thác được đều thuộc độc quyền của Hoàng đế để kiểm soát cung tiền và giữ giá vàng không bị lạm phát, trong khi người dân và thương nhân được tự do giao dịch bằng vàng bụi. Nhà nước thu thuế nặng đối với mọi đoàn lạc đà chở muối, đồng, vải vóc, ngựa chiến và sách vở từ Bắc Phi đi vào lãnh thổ Mali cũng như hàng hóa xuất ngược lên Địa Trung Hải. Nhờ mạng lưới thương mại an toàn trải dài từ bờ Đại Tây Dương tới tận khu vực sông Niger mở rộng (với các đô thị sầm uất như Gao, Djenné và Timbuktu), Đế quốc Mali trở thành nguồn cung vàng quan trọng bậc nhất cho hệ thống đúc tiền của thế giới Hồi giáo lẫn các thành bang thương mại châu Âu như Venice và Genoa.</p>',
      ),
      headingBlock(
        'ml-7',
        'Hoàng đế Mansa Musa và chuyến hành hương Mecca lịch sử (1324 – 1325)',
      ),
      imageBlock(
        'ml-8',
        'https://upload.wikimedia.org/wikipedia/commons/c/c1/Mansa_Musa.jpg',
        'Hình vẽ Hoàng đế Mansa Musa ngồi trên ngai vàng, tay cầm khối vàng lớn trên tấm bản đồ hàng hải Catalan Atlas năm 1375.',
      ),
      textBlock(
        'ml-9',
        `<p>Đế quốc Mali bước vào thời kỳ hoàng kim rực rỡ nhất dưới triều đại của <strong>Mansa Musa</strong> (trị vì khoảng <strong>1312 – 1337</strong>), cháu gọi Sundiata Keita bằng ông chú. Dưới quyền cai trị của ông, lãnh thổ Mali mở rộng lên quy mô lớn nhất lịch sử, trở thành đế quốc lớn nhất châu Phi lúc bấy giờ (bên cạnh các trung tâm thương mại Nam Phi như ${wikiLink('vuong-quoc-great-zimbabwe', 'Vương quốc Great Zimbabwe', 'Vương quốc cổ nổi tiếng với kiến trúc thành đá lớn ở miền Nam châu Phi.')}) với dân số ước tính hàng triệu người và hệ thống hành chính – luật pháp ổn định.</p><p>Sự kiện đưa tên tuổi Mansa Musa và Đế quốc Mali chấn động khắp ${wikiLink('de-quoc-arap-cau-noi-van-minh-trung-dai', 'thế giới Ả Rập', 'Cầu nối thương mại và tri thức giữa Phương Đông và Phương Tây thời Trung đại.')} và châu Âu là <strong>chuyến hành hương Hajj${footnote('Hajj: cuộc hành hương tôn giáo tới thánh địa Mecca (Ả Rập Xê Út ngày nay), một trong Năm Cột Trụ (Ngũ Công) của Hồi giáo mà tín đồ có điều kiện cần thực hiện ít nhất một lần trong đời.')} tới thánh địa ${wikiLink('thanh-pho-mecca', 'Mecca', 'Thánh địa linh thiêng bậc nhất của Hồi giáo trên bán đảo Ả Rập.')} (1324 – 1325)</strong>. Là một tín đồ Hồi giáo sùng đạo, Mansa Musa tổ chức đoàn hành hương đi xuyên qua sa mạc Sahara tới Cairo (Ai Cập) rồi sang bán đảo Ả Rập với quy mô đồ sộ chưa từng thấy. Theo ghi chép của học giả Ả Rập đương thời <strong>Al-Umari</strong> (người tới Cairo khoảng một thập kỷ sau đó và phỏng vấn các nhân chứng trực tiếp), đoàn tùy tùng gồm hàng vạn người, hàng trăm lạc đà chở đầy vàng ròng và hàng hóa quý. Trên đường đi qua Cairo, Mansa Musa hào phóng ban phát vàng cho người nghèo, tặng quà cho quan chức triều đình Mamluk và chi tiêu mạnh tay đến mức lượng vàng dư thừa đột ngột đã làm <strong>sụt giá vàng tại Ai Cập suốt nhiều năm liền</strong>.</p><p>Tiếng vang của chuyến hành hương lớn đến mức các nhà vẽ bản đồ châu Âu đã đưa hình ảnh ông vào địa lý thế giới: trên tấm bản đồ hàng hải nổi tiếng <strong>Catalan Atlas (1375)</strong>${footnote('Catalan Atlas (1375): bộ bản đồ thế giới thời Trung đại nổi tiếng do hai cha con nhà vẽ bản đồ Abraham và Jehuda Cresques thực hiện tại đảo Mallorca (vương quốc Aragon), phản ánh hiểu biết địa lý của châu Âu về châu Phi và châu Á.')} vẽ tại Mallorca (Tây Ban Nha), hình ảnh Mansa Musa được khắc họa trang trọng ngồi trên ngai vàng, đội vương miện và tay cầm một khối vàng lớn, kèm chú thích ca ngợi ông là vị quân vương giàu có và quyền uy nhất vùng đất ấy.</p>`,
      ),
      headingBlock(
        'ml-10',
        'Timbuktu, trung tâm học thuật Sankore và sự suy tàn của Đế quốc Mali',
      ),
      textBlock(
        'ml-11',
        '<p>Di sản lâu bền nhất của Mansa Musa không chỉ nằm ở kho vàng mà ở tầm nhìn văn hóa – giáo dục. Trên hành trình trở về từ Mecca, ông mời nhiều học giả, luật gia và kiến trúc sư tài danh từ Andalusia (Tây Ban Nha Hồi giáo) và Ai Cập — trong đó có kiến trúc sư Abu Ishaq al-Sahili — tới Mali. Tại các thành phố thương mại trọng yếu mới sáp nhập như <strong>Gao</strong> và đặc biệt là <strong>Timbuktu</strong>, ông cho xây dựng những công trình kiến trúc đất nung – gỗ đặc sắc kiểu Tây Phi như <strong>Thánh đường Djinguereber</strong> và bảo trợ mạnh mẽ cho quần thể thánh đường – học viện <strong>Sankore</strong>.</p><p>Từ thế kỷ XIV đến thế kỷ XVI, Timbuktu phát triển thành một trong những trung tâm tri thức lớn nhất thế giới Hồi giáo. Dưới sự bảo trợ của Mali (và tiếp nối bởi Đế quốc Songhai sau này), khu học thuật Sankore cùng các trường học quanh Timbuktu quy tụ hàng nghìn sinh viên và học giả từ khắp Bắc Phi – Trung Đông đến nghiên cứu thần học Hồi giáo, luật học, thiên văn học, toán học, y học và lịch sử. Hoạt động sao chép và buôn bán bản thảo tại Timbuktu thịnh vượng đến mức sách trở thành mặt hàng có giá trị sinh lời cao bậc nhất trong thành phố, để lại kho tàng hàng trăm nghìn bản thảo cổ quý giá vẫn đang được bảo tồn tới ngày nay.</p><p>Tuy nhiên, sau thời kỳ cực thịnh của Mansa Musa và người em là Mansa Sulayman, Đế quốc Mali bắt đầu đối mặt với các cuộc tranh giành ngai vàng liên miên từ cuối thế kỷ XIV. Sự suy yếu của triều đình trung ương tạo điều kiện cho các tỉnh chư hầu ly khai, đặc biệt là sự vươn lên mạnh mẽ của <strong>Đế quốc Songhai</strong> ở phía Đông (chiếm Timbuktu năm 1468). Lãnh thổ Mali dần thu hẹp về vùng lõi Mandinka ban đầu và chính thức tan rã vào khoảng năm <strong>1670</strong>.</p>',
      ),
      calloutBlock(
        'ml-12',
        'Ý nghĩa của Đế quốc Mali trong bức tranh Lịch sử Thế giới Trung đại',
        'Sự hưng thịnh của Đế quốc Mali khẳng định vai trò chủ động của châu Phi hạ Sahara trong mạng lưới kinh tế – văn hóa liên lục địa thời Trung đại. Thay vì nằm ngoài lề lịch sử, Tây Phi thông qua Mali là một mắt xích huyết mạch kết nối thương mại Địa Trung Hải, thế giới Hồi giáo và lưu thông tiền tệ toàn cầu thế kỷ XIII–XV.',
      ),
      videoBlock(
        'ml-13',
        'https://www.youtube.com/embed/DOMR8NUq4P0',
        'Tư liệu lịch sử: Hoàng đế Mansa Musa và di sản của Đế quốc Mali tại Tây Phi.',
      ),
      quizBlock(
        'ml-14',
        'Dưới triều đại Hoàng đế Mansa Musa (thế kỷ XIV), thành phố nào của Đế quốc Mali trở thành trung tâm thương mại và học thuật Hồi giáo lừng danh bậc nhất Tây Phi với quần thể học viện Sankore?',
        [
          { id: 'o1', text: 'Carthage', isCorrect: false },
          { id: 'o2', text: 'Timbuktu', isCorrect: true },
          { id: 'o3', text: 'Alexandria', isCorrect: false },
          { id: 'o4', text: 'Great Zimbabwe', isCorrect: false },
        ],
        'Timbuktu được Mansa Musa phát triển mạnh mẽ sau năm 1325 cùng Thánh đường Djinguereber và khu học viện Sankore, trở thành trung tâm tri thức lừng danh của thế giới Hồi giáo Trung đại.',
      ),
    ],
  },
];

function resolveSeedStatus(argv: string[]): ContentStatus {
  const statusArg = argv
    .find((a) => a.startsWith('--status='))
    ?.slice('--status='.length)
    .trim()
    .toUpperCase();
  if (statusArg === ContentStatus.PENDING_REVIEW) {
    return ContentStatus.PENDING_REVIEW;
  }
  if (statusArg === ContentStatus.DRAFT) {
    return ContentStatus.DRAFT;
  }
  return ContentStatus.PUBLISHED;
}

async function seedArticle(
  item: SupplementArticleSeed,
  status: ContentStatus,
): Promise<void> {
  const [category, topic] = await Promise.all([
    prisma.category.findUnique({ where: { slug: item.categorySlug } }),
    prisma.topic.findUnique({ where: { slug: item.topicSlug } }),
  ]);

  if (!category) {
    throw new Error(`Không tìm thấy Category với slug="${item.categorySlug}"`);
  }
  if (!topic) {
    throw new Error(`Không tìm thấy Topic với slug="${item.topicSlug}"`);
  }

  const metadata = toArticleMetadataJson({
    aliases: item.aliases,
    sources: item.sources,
  });

  const payload = {
    title: item.title,
    summary: item.summary,
    dateText: item.dateText,
    startYear: item.startYear,
    endYear: item.endYear,
    categoryId: category.id,
    topicId: topic.id,
    coverImageUrl: item.coverImageUrl,
    coverCaption: item.coverCaption,
    contentBlocks: item.blocks as unknown as Prisma.InputJsonValue,
    metadata: metadata as unknown as Prisma.InputJsonValue,
    status,
    ...(status === ContentStatus.PUBLISHED
      ? { publishedAt: new Date() }
      : { publishedAt: null }),
  };

  const article = await prisma.article.upsert({
    where: { slug: item.slug },
    update: payload,
    create: {
      slug: item.slug,
      ...payload,
    },
  });

  for (const tagName of item.tags) {
    const tag = await prisma.tag.upsert({
      where: { name: tagName },
      update: {},
      create: { name: tagName },
    });
    await prisma.articleTag.upsert({
      where: {
        articleId_tagId: { articleId: article.id, tagId: tag.id },
      },
      update: {},
      create: { articleId: article.id, tagId: tag.id },
    });
  }

  console.log(
    `✅ [${status}] ${article.slug} — "${article.title}" (Topic: ${topic.name} | Category: ${category.name} | ${item.blocks.length} blocks)`,
  );
}

async function main(): Promise<void> {
  const status = resolveSeedStatus(process.argv.slice(2));
  console.log(
    `🚀 Bắt đầu seed ${SUPPLEMENT_ARTICLES.length} bài viết bổ sung Lịch sử Thế giới (status=${status})...`,
  );

  for (const item of SUPPLEMENT_ARTICLES) {
    await seedArticle(item, status);
  }

  const totalPublished = await prisma.article.count({
    where: { status: ContentStatus.PUBLISHED },
  });
  console.log(
    `🎉 Hoàn tất! Tổng số Article PUBLISHED trong DB local: ${totalPublished}`,
  );
}

main()
  .catch((err: unknown) => {
    console.error('❌ Lỗi seed bài viết bổ sung:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
