/**
 * Cập nhật tại chỗ (idempotent) 4 bài viết ASEAN hiện có trong PostgreSQL local:
 *   1. hiep-hoi-cac-nuoc-dong-nam-a-asean
 *   2. cong-dong-asean-2015-va-ba-tru-cot-chinh-tri-kinh-te-van-hoa
 *   3. cong-dong-asean-2015-va-hoi-nhap-dong-nam-a
 *   4. viet-nam-gia-nhap-asean-1995
 *
 * Tuyệt đối KHÔNG tạo bài viết mới.
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/update-asean-articles.ts
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';

type ContentBlock = Record<string, unknown> & { id?: string; type?: string };

const TARGET_SLUGS = {
  ASEAN_1967: 'hiep-hoi-cac-nuoc-dong-nam-a-asean',
  COMMUNITY_PILLARS:
    'cong-dong-asean-2015-va-ba-tru-cot-chinh-tri-kinh-te-van-hoa',
  COMMUNITY_INTEGRATION: 'cong-dong-asean-2015-va-hoi-nhap-dong-nam-a',
  VN_ACCESSION_1995: 'viet-nam-gia-nhap-asean-1995',
} as const;

const ASEAN_1967_SUMMARY =
  'Hiệp hội các quốc gia Đông Nam Á (ASEAN) thành lập ngày 08/08/1967 theo Tuyên bố Băng Cốc với 5 nước sáng lập, mở rộng thành ASEAN-10 (1984–1999) và kết nạp Timor-Leste làm thành viên thứ 11 ngày 26/10/2025. Về pháp lý, ASEAN có tư cách pháp nhân quốc tế kể từ khi Hiến chương ASEAN (ký 20/11/2007) có hiệu lực ngày 15/12/2008; ngày 31/12/2015, tổ chức này nâng cấp mức độ liên kết lên Cộng đồng ASEAN trên ba trụ cột APSC, AEC và ASCC.';

const ASEAN_CHARTER_COMMUNITY_HEADING =
  'Hiến chương ASEAN (2007/2008) và bước chuyển lên Cộng đồng ASEAN (2015)';

const ASEAN_CHARTER_COMMUNITY_HTML = [
  '<p>Quá trình thể chế hóa của ASEAN đạt bước ngoặt pháp lý khi các nước thành viên ký <strong>Hiến chương ASEAN</strong> ngày 20/11/2007 và văn kiện chính thức có hiệu lực ngày <strong>15/12/2008</strong>. Kể từ mốc 15/12/2008, chính tổ chức <strong>ASEAN</strong> được trao <strong>tư cách pháp nhân quốc tế</strong> (không phải mới phát sinh vào năm 2015), vận hành trên khung luật lệ thống nhất cùng bộ máy Hội đồng Cộng đồng chuyên trách.</p>',
  '<p>Ngày 31/12/2015, <strong>Cộng đồng ASEAN</strong> chính thức đi vào hoạt động dựa trên ba trụ cột: Chính trị – An ninh (APSC), Kinh tế (AEC) và Văn hóa – Xã hội (ASCC). Cần nhấn mạnh rằng <strong>Cộng đồng ASEAN không phải tổ chức thứ hai</strong> tách rời khỏi ASEAN, mà là cấp độ liên kết cao hơn, sâu rộng hơn của chính tổ chức ASEAN. Cả trước và sau năm 2015, ASEAN vẫn là tổ chức hợp tác liên chính phủ (không phải liên minh siêu quốc gia như Liên minh châu Âu – EU), hoạt động dựa trên Phương thức ASEAN: tôn trọng chủ quyền, không can thiệp công việc nội bộ và ra quyết định bằng đồng thuận.</p>',
  '<p>Về quy mô thành viên, từ 5 nước sáng lập năm 1967, ASEAN mở rộng thành 10 thành viên giai đoạn 1984–1999 (Brunei, Việt Nam, Lào, Myanmar, Campuchia) — đây là quy mô tại thời điểm thành lập Cộng đồng ASEAN năm 2015. Tiếp đó, ngày <strong>26/10/2025</strong>, <strong>Timor-Leste</strong> chính thức trở thành thành viên thứ 11 của ASEAN, hoàn tất tiến trình hội nhập khu vực Đông Nam Á.</p>',
].join('');

const ASEAN_VS_COMMUNITY_HEADING =
  'Phân biệt ASEAN và Cộng đồng ASEAN: Mối quan hệ kế thừa và cơ sở pháp lý';

const ASEAN_VS_COMMUNITY_HTML = [
  '<p>Để hiểu chính xác mối quan hệ giữa <strong>ASEAN</strong> (thành lập ngày 08/08/1967) và <strong>Cộng đồng ASEAN</strong> (chính thức vận hành ngày 31/12/2015), cần nắm vững bốn điểm cốt lõi sau:</p>',
  '<ul>',
  '<li><strong>Một tổ chức ở hai giai đoạn phát triển:</strong> Cộng đồng ASEAN <strong>không phải tổ chức thứ hai</strong> tách rời mà là cấp độ liên kết cao hơn, sâu rộng hơn của chính tổ chức ASEAN. Vì vậy, không coi ASEAN và Cộng đồng ASEAN là hai tổ chức riêng biệt song song.</li>',
  '<li><strong>Tư cách pháp nhân quốc tế thuộc về tổ chức ASEAN:</strong> Thuộc tính <strong>tư cách pháp nhân quốc tế</strong> gắn liền với ASEAN kể từ khi Hiến chương ASEAN (ký ngày 20/11/2007) chính thức có hiệu lực ngày <strong>15/12/2008</strong> — không phải do sự kiện thành lập Cộng đồng ASEAN năm 2015 tạo ra.</li>',
  '<li><strong>Bản chất liên chính phủ và Phương thức ASEAN nhất quán:</strong> Cả trước và sau mốc 31/12/2015, ASEAN vẫn là tổ chức hợp tác liên chính phủ của các quốc gia có chủ quyền (không phải mô hình siêu quốc gia như Liên minh châu Âu – EU), vận hành theo Phương thức ASEAN gồm tôn trọng chủ quyền, không can thiệp công việc nội bộ và ra quyết định dựa trên đồng thuận.</li>',
  '<li><strong>Cập nhật quy mô thành viên:</strong> Tại thời điểm hình thành Cộng đồng ASEAN ngày 31/12/2015, tổ chức gồm <strong>10 nước thành viên</strong> (mở rộng từ ASEAN-5 năm 1967 trong giai đoạn 1984–1999). Đến ngày <strong>26/10/2025</strong>, <strong>Timor-Leste</strong> chính thức gia nhập và trở thành thành viên thứ 11 của ASEAN.</li>',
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

function replaceAccessionDateText(value: string): string {
  return value
    .replaceAll('27/07/1995', '28/07/1995')
    .replaceAll('27/7/1995', '28/7/1995')
    .replaceAll('27 tháng 7 năm 1995', '28 tháng 7 năm 1995');
}

function replaceAccessionDateInValue(value: unknown): unknown {
  if (typeof value === 'string') return replaceAccessionDateText(value);
  if (Array.isArray(value)) return value.map(replaceAccessionDateInValue);
  if (value && typeof value === 'object') {
    const next: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      next[key] = replaceAccessionDateInValue(entry);
    }
    return next;
  }
  return value;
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
        dateText: true,
        summary: true,
        contentBlocks: true,
      },
    });
    const bySlug = new Map(existing.map((row) => [row.slug, row]));

    for (const slug of allSlugs) {
      if (!bySlug.has(slug)) {
        throw new Error(`Không tìm thấy bài viết bắt buộc trong DB: ${slug}`);
      }
    }

    const asean1967 = bySlug.get(TARGET_SLUGS.ASEAN_1967)!;
    const asean1967Blocks = upsertSectionBeforeAnchor(
      asBlockArray(asean1967.contentBlocks),
      {
        id: 'asean-charter-community-h',
        type: 'HEADING',
        level: 2,
        width: 'FULL',
        text: ASEAN_CHARTER_COMMUNITY_HEADING,
      },
      {
        id: 'asean-charter-community-p',
        type: 'TEXT',
        width: 'FULL',
        content: ASEAN_CHARTER_COMMUNITY_HTML,
      },
      (b) => b.id === 'b8' || b.type === 'CALLOUT',
    );
    await prisma.article.update({
      where: { id: asean1967.id },
      data: {
        dateText: '08/08/1967 – nay',
        summary: ASEAN_1967_SUMMARY,
        contentBlocks: asean1967Blocks as Prisma.InputJsonValue,
      },
    });
    console.log(
      `✅ Updated ${TARGET_SLUGS.ASEAN_1967} (${asean1967Blocks.length} blocks)`,
    );

    for (const communitySlug of [
      TARGET_SLUGS.COMMUNITY_PILLARS,
      TARGET_SLUGS.COMMUNITY_INTEGRATION,
    ]) {
      const row = bySlug.get(communitySlug)!;
      const updatedBlocks = upsertSectionBeforeAnchor(
        asBlockArray(row.contentBlocks),
        {
          id: 'asean-vs-community-h',
          type: 'HEADING',
          level: 2,
          width: 'FULL',
          text: ASEAN_VS_COMMUNITY_HEADING,
        },
        {
          id: 'asean-vs-community-p',
          type: 'TEXT',
          width: 'FULL',
          content: ASEAN_VS_COMMUNITY_HTML,
        },
        (b) => b.id === 'b12' || b.type === 'CALLOUT',
      );
      await prisma.article.update({
        where: { id: row.id },
        data: {
          contentBlocks: updatedBlocks as Prisma.InputJsonValue,
        },
      });
      console.log(`✅ Updated ${communitySlug} (${updatedBlocks.length} blocks)`);
    }

    const vn1995 = bySlug.get(TARGET_SLUGS.VN_ACCESSION_1995)!;
    const vnBlocks = replaceAccessionDateInValue(
      asBlockArray(vn1995.contentBlocks),
    ) as ContentBlock[];
    const vnSummary = vn1995.summary
      ? replaceAccessionDateText(vn1995.summary)
      : vn1995.summary;
    await prisma.article.update({
      where: { id: vn1995.id },
      data: {
        dateText: '28/07/1995',
        summary: vnSummary,
        contentBlocks: vnBlocks as Prisma.InputJsonValue,
      },
    });
    console.log(
      `✅ Updated ${TARGET_SLUGS.VN_ACCESSION_1995} (dateText=28/07/1995, ${vnBlocks.length} blocks)`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('❌ update-asean-articles failed:', err);
  process.exit(1);
});
