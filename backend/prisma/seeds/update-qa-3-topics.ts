/**
 * Cập nhật tại chỗ (idempotent) 6 bài viết phục vụ chuẩn hóa nội dung 3 chủ đề Q&A:
 *   (a) Chiếu dời đô & Lý Thái Tổ (Lý Công Uẩn):
 *       - chieu-doi-do-va-su-kien-dinh-do-thang-long-1010
 *   (b) Hiệp định Genève (1954) & so sánh với Hiệp định Paris (1973):
 *       - hiep-dinh-geneve-20-7-1954
 *       - hoi-nghi-geneva-1954-va-cuc-dien-dong-duong-thoi-chien-tranh-lanh
 *       - hiep-dinh-paris-27-1-1973
 *   (c) Nguyên nhân thắng lợi Cách mạng Tháng Tám 1945 (Chủ quan & Khách quan):
 *       - y-nghia-lich-su-cach-mang-thang-tam
 *       - thoi-co-cach-mang-thang-tam
 *
 * Tuyệt đối KHÔNG tạo bài viết mới.
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/update-qa-3-topics.ts
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';

type ContentBlock = Record<string, unknown> & { id?: string; type?: string };

const TARGET_SLUGS = {
  CHIEU_DOI_DO: 'chieu-doi-do-va-su-kien-dinh-do-thang-long-1010',
  GENEVE_1954: 'hiep-dinh-geneve-20-7-1954',
  GENEVA_COLD_WAR:
    'hoi-nghi-geneva-1954-va-cuc-dien-dong-duong-thoi-chien-tranh-lanh',
  PARIS_1973: 'hiep-dinh-paris-27-1-1973',
  CMT8_MEANING: 'y-nghia-lich-su-cach-mang-thang-tam',
  CMT8_OPPORTUNITY: 'thoi-co-cach-mang-thang-tam',
} as const;

const DOI_DO_SUMMARY =
  'Sự kiện vua Lý Thái Tổ (Lý Công Uẩn) ban Chiếu dời đô và quyết định chuyển kinh đô từ Hoa Lư ra Đại La (Thăng Long) năm 1010 là một bước ngoặt vĩ đại, mở ra kỷ nguyên phát triển rực rỡ của quốc gia Đại Việt thống nhất.';

const DOI_DO_REQUIRED_ALIASES = [
  'Lý Công Uẩn dời đô',
  'Lý Công Uẩn',
  'Chiếu dời đô 1010',
] as const;

const DOI_DO_SECTION_HEADING =
  'Vì sao Lý Thái Tổ (Lý Công Uẩn) dời đô từ Hoa Lư ra Đại La (Thăng Long) năm 1010?';

const DOI_DO_SECTION_HTML = [
  '<p>Quyết định dời đô của vua <strong>Lý Thái Tổ (Lý Công Uẩn)</strong> trong <strong>Chiếu dời đô</strong> năm 1010 xuất phát từ ba lý do cốt lõi mang tầm vóc chiến lược:</p>',
  '<ol>',
  '<li><strong>Hạn chế của kinh đô cũ Hoa Lư:</strong> Hoa Lư có địa thế núi non chật hẹp, ẩm thấp, chỉ phù hợp cho mục tiêu phòng thủ buổi đầu dựng nước thời Đinh và Tiền Lê, không tiện cho việc mở mang và phát triển đất nước lâu dài.</li>',
  '<li><strong>Ưu thế vượt trội của thành Đại La (đổi tên thành Thăng Long):</strong> Đại La nằm ở vị trí trung tâm đất nước, có thế đất <em>“rồng cuộn hổ ngồi”</em>, mặt đất rộng rãi bằng phẳng, cao ráo thoáng đãng, không chịu cảnh trũng thấp, đồng thời là đầu mối giao thông thủy bộ rất thuận tiện kết nối các vùng miền.</li>',
  '<li><strong>Tầm nhìn chiến lược lâu dài:</strong> Lý Thái Tổ muốn xây dựng kinh đô muôn đời vững bền cho triều đại và dân tộc Đại Việt, chuyển đất nước từ thế phòng thủ sang thế chủ động kiến thiết, phát triển kinh tế – văn hóa và mở rộng giao lưu.</li>',
  '</ol>',
].join('');

const GENEVE_VS_PARIS_HEADING =
  'So sánh Hiệp định Genève (1954) và Hiệp định Paris (1973)';

const GENEVE_VS_PARIS_HTML = [
  '<p><strong>Hiệp định Genève (20/7/1954)</strong> và <strong>Hiệp định Paris (27/1/1973)</strong> là hai cột mốc đỉnh cao của ngoại giao Việt Nam hiện đại, đồng thời có những điểm khác biệt mang tính bước ngoặt về pháp lý và quân sự:</p>',
  '<ul>',
  '<li><strong>Quy chế Bản Tuyên bố cuối cùng và lập trường của Hoa Kỳ:</strong> Tại Hội nghị Genève, <strong>Bản Tuyên bố cuối cùng của Hội nghị Genève (21/7/1954) không bên nào ký tên</strong> (được thông qua bằng tuyên bố miệng); trong đó <strong>Hoa Kỳ không tham gia Bản Tuyên bố cuối cùng mà ra tuyên bố riêng</strong> (cam kết không dùng vũ lực hoặc đe dọa dùng vũ lực cản trở việc thi hành), còn Quốc gia Việt Nam không chấp thuận/không ký hiệp định đình chiến và ra tuyên bố riêng. Trái lại, tại Hiệp định Paris (27/1/1973), Hoa Kỳ trực tiếp đặt bút ký văn kiện chính thức cùng ba bên Việt Nam và chịu đầy đủ nghĩa vụ pháp lý.</li>',
  '<li><strong>Thống nhất đất nước và quyền tự quyết:</strong> Hiệp định Genève (1954) quy định tổ chức <strong>tổng tuyển cử tự do tháng 7/1956</strong> trên toàn Việt Nam để thống nhất hai miền (tuy nhiên điều khoản này không được thực hiện). Trong khi đó, Hiệp định Paris (1973) khẳng định quyền tự quyết của nhân dân miền Nam tự quyết định tương lai chính trị thông qua tổng tuyển cử tự do dưới sự giám sát quốc tế.</li>',
  '<li><strong>Đối tượng ký kết và bối cảnh lịch sử:</strong> Hiệp định Genève (1954) được ký với Pháp ngay sau chiến thắng Điện Biên Phủ (1954), chấm dứt chiến tranh Đông Dương lần thứ nhất. Hiệp định Paris (1973) được ký trực tiếp giữa bốn bên liên quan gồm Hoa Kỳ (VNDCCH, CPCMLT miền Nam, Hoa Kỳ, VNCH) sau thắng lợi của cuộc tiến công chiến lược 1972 và chiến thắng <em>“Điện Biên Phủ trên không”</em> cuối tháng 12/1972.</li>',
  '<li><strong>Vấn đề quân sự và rút quân:</strong> Hiệp định Genève (1954) lấy <strong>vĩ tuyến 17</strong> (sông Bến Hải) làm giới tuyến quân sự tạm thời và tiến hành tập kết lực lượng về hai miền trong 300 ngày. Ngược lại, Hiệp định Paris (1973) buộc Hoa Kỳ và quân đồng minh phải rút hết toàn bộ quân đội khỏi miền Nam trong vòng 60 ngày (hoàn tất ngày 29/3/1973), trong khi lực lượng giải phóng miền Nam giữ nguyên vị trí tại chỗ.</li>',
  '</ul>',
].join('');

const CMT8_CAUSES_HEADING =
  'Nguyên nhân thắng lợi của Cách mạng Tháng Tám 1945 (Chủ quan và Khách quan)';

const CMT8_CAUSES_HTML = [
  '<p>Thắng lợi nhanh chóng và trọn vẹn của Cách mạng Tháng Tám năm 1945 là kết quả kết hợp chặt chẽ giữa hai nhóm nguyên nhân <strong>Chủ quan</strong> (giữ vai trò quyết định) và <strong>Khách quan</strong> (tạo thời cơ thuận lợi):</p>',
  '<h3>1. Nguyên nhân chủ quan</h3>',
  '<ul>',
  '<li><strong>Truyền thống yêu nước, kiên cường của dân tộc:</strong> Tinh thần bất khuất, khát vọng độc lập tự do được hun đúc qua hàng nghìn năm lịch sử và dâng cao mạnh mẽ dưới ách thống trị của thực dân Pháp và phát xít Nhật.</li>',
  '<li><strong>Sự lãnh đạo đúng đắn, sáng suốt của Đảng Cộng sản Đông Dương và Chủ tịch Hồ Chí Minh:</strong> Có quá trình 15 năm chuẩn bị công phu về đường lối, tổ chức và lực lượng (1930–1945), đồng thời thể hiện sự nhạy bén, quyết đoán chớp thời cơ — đặc biệt vào <strong>đêm 13/8/1945</strong>, Ủy ban Khởi nghĩa toàn quốc ban bố <strong>Quân lệnh số 1</strong>, phát lệnh Tổng khởi nghĩa trên cả nước <strong>trước</strong> khi Nhật hoàng chính thức tuyên bố đầu hàng Đồng minh ngày <strong>15/8/1945</strong>.</li>',
  '<li><strong>Khối đại đoàn kết toàn dân:</strong> Tập hợp rộng rãi các tầng lớp nhân dân trong <strong>Mặt trận Việt Minh</strong>, tạo thành sức mạnh áp đảo để giành chính quyền nhanh chóng, ít đổ máu.</li>',
  '</ul>',
  '<h3>2. Nguyên nhân khách quan</h3>',
  '<ul>',
  '<li><strong>Chiến thắng của phe Đồng minh:</strong> Phe Đồng minh (Liên Xô, Mỹ, Anh...) lần lượt đánh bại phát xít Đức (tháng 5/1945) và phát xít Nhật (tháng 8/1945), trực tiếp tạo ra thời cơ lịch sử thuận lợi <em>“ngàn năm có một”</em> cho nhân dân Việt Nam vùng lên tự giải phóng.</li>',
  '<li><strong>Sự suy yếu và tê liệt của kẻ thù tại Đông Dương:</strong> Trước đòn đánh của Đồng minh, quân đội Nhật tại Đông Dương rệu rã, mất tinh thần chiến đấu; chính quyền thân Nhật (Chính phủ Trần Trọng Kim) hoang mang, suy yếu và tê liệt trước làn sóng Tổng khởi nghĩa.</li>',
  '</ul>',
].join('');

function asBlockArray(raw: Prisma.JsonValue | null): ContentBlock[] {
  if (!Array.isArray(raw)) return [];
  const result: ContentBlock[] = [];
  for (const item of raw) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      result.push({ ...(item as Prisma.JsonObject) } as ContentBlock);
    }
  }
  return result;
}

function asJsonObject(raw: Prisma.JsonValue | null): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return { ...(raw as Prisma.JsonObject) };
  }
  return {};
}

function mergeAliases(
  existingRaw: unknown,
  additions: readonly string[],
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const push = (val: unknown) => {
    if (typeof val !== 'string') return;
    const trimmed = val.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    result.push(trimmed);
  };

  if (Array.isArray(existingRaw)) {
    for (const item of existingRaw) push(item);
  }
  for (const item of additions) push(item);
  return result;
}

function upsertSectionBeforeAnchor(
  blocks: ContentBlock[],
  headingBlock: ContentBlock,
  bodyBlock: ContentBlock,
  anchorPredicate: (b: ContentBlock) => boolean,
): ContentBlock[] {
  const targetIds = new Set([headingBlock.id, bodyBlock.id]);
  const existingIdx = blocks.findIndex((b) => b.id === headingBlock.id);
  const cleaned = blocks.filter((b) => !targetIds.has(b.id));

  if (existingIdx >= 0) {
    const clampedIdx = Math.min(existingIdx, cleaned.length);
    return [
      ...cleaned.slice(0, clampedIdx),
      headingBlock,
      bodyBlock,
      ...cleaned.slice(clampedIdx),
    ];
  }

  const anchorIdx = cleaned.findIndex(anchorPredicate);
  if (anchorIdx >= 0) {
    return [
      ...cleaned.slice(0, anchorIdx),
      headingBlock,
      bodyBlock,
      ...cleaned.slice(anchorIdx),
    ];
  }

  return [...cleaned, headingBlock, bodyBlock];
}

function fixGenevaFinalDeclarationText(text: string): string {
  return text
    .replaceAll(
      'phái đoàn <strong>Hoa Kỳ</strong> và phái đoàn <strong>Quốc gia Việt Nam</strong> đã không ký vào Bản Tuyên bố cuối cùng. Hoa Kỳ đưa ra tuyên bố đơn phương cam kết không sử dụng vũ lực để cản trở việc thi hành hiệp định nhưng bảo lưu quan điểm về việc không bị ràng buộc trực tiếp bởi toàn bộ văn kiện.',
      '<strong>Bản Tuyên bố cuối cùng của Hội nghị Genève (21/7/1954) không bên nào ký tên</strong> (được thông qua bằng tuyên bố miệng), trong đó <strong>Hoa Kỳ không tham gia Bản Tuyên bố cuối cùng mà ra tuyên bố riêng</strong> (cam kết không dùng vũ lực hoặc đe dọa dùng vũ lực cản trở việc thi hành). Riêng phái đoàn <strong>Quốc gia Việt Nam</strong> không chấp thuận/không ký hiệp định đình chiến và ra tuyên bố riêng.',
    )
    .replaceAll(
      'Hoa Kỳ và Quốc gia Việt Nam không ký Tuyên bố cuối cùng',
      'Bản Tuyên bố cuối cùng (21/7/1954) không bên nào ký tên (thông qua bằng tuyên bố miệng); Hoa Kỳ không tham gia Bản Tuyên bố cuối cùng mà ra tuyên bố riêng; Quốc gia Việt Nam không chấp thuận/không ký hiệp định đình chiến và ra tuyên bố riêng',
    )
    .replaceAll(
      'vì chính quyền Quốc gia Việt Nam không ký văn kiện',
      'vì chính quyền Quốc gia Việt Nam không chấp thuận/không ký hiệp định đình chiến và ra tuyên bố riêng',
    )
    .replaceAll(
      'trong khi đó, đại diện Hoa Kỳ Walter Bedell Smith ra tuyên bố đơn phương riêng rẽ, khẳng định Washington không ký văn kiện nhưng cam kết sẽ không dùng vũ lực hoặc đe dọa dùng vũ lực để cản trở các hiệp định.',
      'trong khi đó, <strong>Bản Tuyên bố cuối cùng của Hội nghị Genève (21/7/1954) không bên nào ký tên</strong> (thông qua bằng tuyên bố miệng), và đại diện Hoa Kỳ Walter Bedell Smith cho biết <strong>Hoa Kỳ không tham gia Bản Tuyên bố cuối cùng mà ra tuyên bố riêng</strong>, cam kết không dùng vũ lực hoặc đe dọa dùng vũ lực cản trở việc thi hành các hiệp định.',
    )
    .replaceAll(
      'viện dẫn lý do chính quyền miền Nam không ký Hiệp định Genève',
      'viện dẫn lý do chính quyền Quốc gia Việt Nam không chấp thuận/không ký hiệp định đình chiến và ra tuyên bố riêng',
    )
    .replaceAll(
      'bản Tuyên bố cuối cùng ngày 21 tháng 7 năm 1954 — nơi ghi nhận cam kết tổng tuyển cử thống nhất vào tháng 7/1956 — hoàn toàn không có chữ ký chính thức nào. Chính sự thiếu vắng chữ ký ràng buộc từ Hoa Kỳ và Quốc gia Việt Nam đã trở thành kẽ hở pháp lý mà chính quyền Ngô Đình Diệm sử dụng để bác bỏ nghĩa vụ hiệp thương năm 1955–1956.',
      '<strong>Bản Tuyên bố cuối cùng của Hội nghị Genève (21/7/1954) không bên nào ký tên</strong> (được thông qua bằng tuyên bố miệng) — trong đó ghi nhận cam kết tổng tuyển cử thống nhất vào tháng 7/1956; <strong>Hoa Kỳ không tham gia Bản Tuyên bố cuối cùng mà ra tuyên bố riêng</strong> (cam kết không dùng vũ lực hoặc đe dọa dùng vũ lực cản trở việc thi hành), còn Quốc gia Việt Nam không chấp thuận/không ký hiệp định đình chiến và ra tuyên bố riêng. Chính việc thiếu sự chấp thuận ràng buộc từ Quốc gia Việt Nam và Hoa Kỳ đã trở thành kẽ hở pháp lý mà chính quyền Ngô Đình Diệm sử dụng để bác bỏ nghĩa vụ hiệp thương năm 1955–1956.',
    )
    .replaceAll(
      'Hoa Kỳ không ký vào Bản Tuyên bố cuối cùng',
      'Bản Tuyên bố cuối cùng (21/7/1954) không bên nào ký tên (thông qua bằng tuyên bố miệng); Hoa Kỳ không tham gia Bản Tuyên bố cuối cùng mà ra tuyên bố riêng',
    );
}

function fixGenevaFinalDeclarationInValue(value: unknown): unknown {
  if (typeof value === 'string') return fixGenevaFinalDeclarationText(value);
  if (Array.isArray(value)) return value.map(fixGenevaFinalDeclarationInValue);
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      next[key] = fixGenevaFinalDeclarationInValue(entry);
    }
    return next;
  }
  return value;
}

function collectDuplicateBlockIds(blocks: ContentBlock[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  const walk = (items: unknown[]) => {
    for (const raw of items) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
      const obj = raw as Record<string, unknown>;
      if (typeof obj.id === 'string' && obj.id) {
        if (seen.has(obj.id)) {
          duplicates.add(obj.id);
        } else {
          seen.add(obj.id);
        }
      }
      if (Array.isArray(obj.columns)) {
        for (const col of obj.columns) {
          if (
            col &&
            typeof col === 'object' &&
            Array.isArray((col as Record<string, unknown>).blocks)
          ) {
            walk((col as Record<string, unknown>).blocks as unknown[]);
          }
        }
      }
    }
  };

  walk(blocks);
  return [...duplicates];
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const allSlugs = Object.values(TARGET_SLUGS);
    const existing = await prisma.article.findMany({
      where: { slug: { in: allSlugs } },
      select: {
        id: true,
        slug: true,
        summary: true,
        metadata: true,
        contentBlocks: true,
      },
    });
    const bySlug = new Map(existing.map((row) => [row.slug, row]));

    for (const slug of allSlugs) {
      if (!bySlug.has(slug)) {
        throw new Error(`Không tìm thấy bài viết bắt buộc trong DB: ${slug}`);
      }
    }

    // (a) Chiếu dời đô 1010
    const doiDo = bySlug.get(TARGET_SLUGS.CHIEU_DOI_DO)!;
    const doiDoMeta = asJsonObject(doiDo.metadata);
    doiDoMeta.aliases = mergeAliases(
      doiDoMeta.aliases,
      DOI_DO_REQUIRED_ALIASES,
    );
    const doiDoBlocks = upsertSectionBeforeAnchor(
      asBlockArray(doiDo.contentBlocks),
      {
        id: 'doido-ly-cong-uan-h',
        type: 'HEADING',
        level: 2,
        width: 'FULL',
        text: DOI_DO_SECTION_HEADING,
      },
      {
        id: 'doido-ly-cong-uan-p',
        type: 'TEXT',
        width: 'FULL',
        content: DOI_DO_SECTION_HTML,
      },
      (b) => b.id === 'b11' || b.type === 'CALLOUT',
    );
    await prisma.article.update({
      where: { id: doiDo.id },
      data: {
        summary: DOI_DO_SUMMARY,
        metadata: doiDoMeta as Prisma.InputJsonValue,
        contentBlocks: doiDoBlocks as Prisma.InputJsonValue,
      },
    });
    console.log(
      `✅ Updated ${TARGET_SLUGS.CHIEU_DOI_DO} (${doiDoBlocks.length} blocks, aliases=${(doiDoMeta.aliases as string[]).length})`,
    );

    // (b) 2 bài Genève 1954
    for (const slug of [
      TARGET_SLUGS.GENEVE_1954,
      TARGET_SLUGS.GENEVA_COLD_WAR,
    ]) {
      const row = bySlug.get(slug)!;
      const fixedSummary = row.summary
        ? fixGenevaFinalDeclarationText(row.summary)
        : row.summary;
      const fixedBlocks = fixGenevaFinalDeclarationInValue(
        asBlockArray(row.contentBlocks),
      ) as ContentBlock[];
      const updatedBlocks = upsertSectionBeforeAnchor(
        fixedBlocks,
        {
          id: 'geneve-vs-paris-h',
          type: 'HEADING',
          level: 2,
          width: 'FULL',
          text: GENEVE_VS_PARIS_HEADING,
        },
        {
          id: 'geneve-vs-paris-p',
          type: 'TEXT',
          width: 'FULL',
          content: GENEVE_VS_PARIS_HTML,
        },
        (b) =>
          b.id === 'gnv54-faq' ||
          b.id === 'b12' ||
          b.type === 'FAQ' ||
          b.type === 'QUIZ',
      );
      await prisma.article.update({
        where: { id: row.id },
        data: {
          summary: fixedSummary,
          contentBlocks: updatedBlocks as Prisma.InputJsonValue,
        },
      });
      console.log(`✅ Updated ${slug} (${updatedBlocks.length} blocks)`);
    }

    // (c) Hiệp định Paris 1973
    const paris = bySlug.get(TARGET_SLUGS.PARIS_1973)!;
    const parisSummary = paris.summary
      ? fixGenevaFinalDeclarationText(paris.summary)
      : paris.summary;
    const parisFixedBlocks = fixGenevaFinalDeclarationInValue(
      asBlockArray(paris.contentBlocks),
    ) as ContentBlock[];
    const parisBlocks = upsertSectionBeforeAnchor(
      parisFixedBlocks,
      {
        id: 'geneve-vs-paris-h',
        type: 'HEADING',
        level: 2,
        width: 'FULL',
        text: GENEVE_VS_PARIS_HEADING,
      },
      {
        id: 'geneve-vs-paris-p',
        type: 'TEXT',
        width: 'FULL',
        content: GENEVE_VS_PARIS_HTML,
      },
      (b) => b.id === 'prs73-row-leader' || b.id === 'prs73-faq',
    );
    await prisma.article.update({
      where: { id: paris.id },
      data: {
        summary: parisSummary,
        contentBlocks: parisBlocks as Prisma.InputJsonValue,
      },
    });
    console.log(
      `✅ Updated ${TARGET_SLUGS.PARIS_1973} (${parisBlocks.length} blocks)`,
    );

    // (d) 2 bài Cách mạng Tháng Tám 1945
    for (const slug of [
      TARGET_SLUGS.CMT8_MEANING,
      TARGET_SLUGS.CMT8_OPPORTUNITY,
    ]) {
      const row = bySlug.get(slug)!;
      const updatedBlocks = upsertSectionBeforeAnchor(
        asBlockArray(row.contentBlocks),
        {
          id: 'cmt8-nguyen-nhan-h',
          type: 'HEADING',
          level: 2,
          width: 'FULL',
          text: CMT8_CAUSES_HEADING,
        },
        {
          id: 'cmt8-nguyen-nhan-p',
          type: 'TEXT',
          width: 'FULL',
          content: CMT8_CAUSES_HTML,
        },
        (b) => b.id === 'b10' && slug === TARGET_SLUGS.CMT8_MEANING
          ? true
          : b.id === 'b14' || b.type === 'QUIZ',
      );
      await prisma.article.update({
        where: { id: row.id },
        data: {
          contentBlocks: updatedBlocks as Prisma.InputJsonValue,
        },
      });
      console.log(`✅ Updated ${slug} (${updatedBlocks.length} blocks)`);
    }

    // Verification pass
    const verified = await prisma.article.findMany({
      where: { slug: { in: allSlugs } },
      select: {
        slug: true,
        summary: true,
        metadata: true,
        contentBlocks: true,
      },
    });

    const forbiddenPhrases = [
      'không ký vào Bản Tuyên bố cuối cùng',
      'không ký Tuyên bố cuối cùng',
      'Washington không ký văn kiện',
    ];
    for (const row of verified) {
      const blocks = asBlockArray(row.contentBlocks);
      const dups = collectDuplicateBlockIds(blocks);
      if (dups.length > 0) {
        throw new Error(`Duplicate block IDs in ${row.slug}: ${dups.join(', ')}`);
      }
      const serialized = JSON.stringify({
        summary: row.summary,
        metadata: row.metadata,
        contentBlocks: blocks,
      });
      for (const bad of forbiddenPhrases) {
        if (serialized.includes(bad)) {
          throw new Error(`Found misleading phrase "${bad}" in ${row.slug}`);
        }
      }
      if (row.slug === TARGET_SLUGS.CHIEU_DOI_DO) {
        if (!serialized.includes('Lý Công Uẩn')) {
          throw new Error(`Missing "Lý Công Uẩn" in ${row.slug}`);
        }
      }
      if (
        row.slug === TARGET_SLUGS.GENEVE_1954 ||
        row.slug === TARGET_SLUGS.GENEVA_COLD_WAR ||
        row.slug === TARGET_SLUGS.PARIS_1973
      ) {
        for (const req of [
          'không bên nào ký tên',
          'không tham gia Bản Tuyên bố cuối cùng mà ra tuyên bố riêng',
          'tháng 7/1956',
        ]) {
          if (!serialized.includes(req)) {
            throw new Error(`Missing "${req}" in ${row.slug}`);
          }
        }
      }
      if (
        row.slug === TARGET_SLUGS.CMT8_MEANING ||
        row.slug === TARGET_SLUGS.CMT8_OPPORTUNITY
      ) {
        for (const req of ['13/8/1945', 'Chủ quan', 'Khách quan', 'Đồng minh']) {
          if (!serialized.includes(req)) {
            throw new Error(`Missing "${req}" in ${row.slug}`);
          }
        }
      }
    }
    console.log('🔍 Verification PASSED for all 6 articles (0 duplicate IDs, 0 misleading phrases).');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('❌ update-qa-3-topics failed:', err);
  process.exit(1);
});
