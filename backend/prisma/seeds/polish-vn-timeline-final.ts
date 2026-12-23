/**
 * Script idempotent hoàn thiện dữ liệu Timeline Việt Nam:
 *   1. Cập nhật mốc Văn hóa Sa Huỳnh tại `vuong-quoc-co-champa-phu-nam` để bao gồm
 *      Văn hóa Đồng Nai (1000 TCN – 0), khớp `vn-timeline-curated.ts`, giữ nguyên bài đính kèm.
 *   2. Xóa an toàn các mốc test thừa dạng `Mốc <số>` nếu tồn tại trên timeline gốc `lich-su-viet-nam`.
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/polish-vn-timeline-final.ts
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const CHAMPA_PHUNAM_TIMELINE_SLUG = 'vuong-quoc-co-champa-phu-nam';
const VN_ROOT_TIMELINE_SLUG = 'lich-su-viet-nam';

const OLD_SA_HUYNH_TITLE = 'Văn hóa Sa Huỳnh thời đại kim khí';
const NEW_SA_HUYNH_DONG_NAI_SPEC = {
  year: -1000,
  endYear: 100,
  dateText: 'Khoảng 1.000 TCN – thế kỷ I',
  title: 'Văn hóa Sa Huỳnh và Văn hóa Đồng Nai thời đại sắt',
  description:
    'Tại miền Trung, văn hóa Sa Huỳnh nổi bật với mộ chum, trang sức mã não – thủy tinh và hải thương Biển Đông; cùng thời, văn hóa Đồng Nai (1000 TCN – 0) ở Đông Nam Bộ phát triển nghề luyện kim, đàn đá và đặt tiền đề cư trú Nam Bộ.',
} as const;

const TEST_NODE_TITLE_REGEX = /^Mốc\s+\d+$/i;

async function run(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Thiếu biến môi trường DATABASE_URL.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    let updatedNodes = 0;
    let deletedTestNodes = 0;

    await prisma.$transaction(async (tx) => {
      const targetNode = await tx.timelineNode.findFirst({
        where: {
          timeline: { slug: CHAMPA_PHUNAM_TIMELINE_SLUG },
          title: {
            in: [OLD_SA_HUYNH_TITLE, NEW_SA_HUYNH_DONG_NAI_SPEC.title],
          },
        },
        select: {
          id: true,
          year: true,
          endYear: true,
          dateText: true,
          title: true,
          description: true,
          _count: { select: { articles: true } },
        },
      });

      if (!targetNode) {
        throw new Error(
          `Không tìm thấy mốc "${OLD_SA_HUYNH_TITLE}" trong timeline "${CHAMPA_PHUNAM_TIMELINE_SLUG}".`,
        );
      }

      const needsUpdate =
        targetNode.year !== NEW_SA_HUYNH_DONG_NAI_SPEC.year ||
        targetNode.endYear !== NEW_SA_HUYNH_DONG_NAI_SPEC.endYear ||
        targetNode.dateText !== NEW_SA_HUYNH_DONG_NAI_SPEC.dateText ||
        targetNode.title !== NEW_SA_HUYNH_DONG_NAI_SPEC.title ||
        targetNode.description !== NEW_SA_HUYNH_DONG_NAI_SPEC.description;

      if (needsUpdate) {
        await tx.timelineNode.update({
          where: { id: targetNode.id },
          data: {
            year: NEW_SA_HUYNH_DONG_NAI_SPEC.year,
            endYear: NEW_SA_HUYNH_DONG_NAI_SPEC.endYear,
            dateText: NEW_SA_HUYNH_DONG_NAI_SPEC.dateText,
            title: NEW_SA_HUYNH_DONG_NAI_SPEC.title,
            description: NEW_SA_HUYNH_DONG_NAI_SPEC.description,
          },
        });
        updatedNodes += 1;
        console.log(
          `   ✅ Đã cập nhật mốc "${NEW_SA_HUYNH_DONG_NAI_SPEC.title}" (giữ nguyên ${targetNode._count.articles} bài đính kèm).`,
        );
      } else {
        console.log(
          `   ℹ️ Mốc "${NEW_SA_HUYNH_DONG_NAI_SPEC.title}" đã đúng — không cần cập nhật (${targetNode._count.articles} bài đính kèm).`,
        );
      }

      const rootNodes = await tx.timelineNode.findMany({
        where: { timeline: { slug: VN_ROOT_TIMELINE_SLUG } },
        select: { id: true, title: true },
      });

      const testNodes = rootNodes.filter((node) =>
        TEST_NODE_TITLE_REGEX.test(node.title.trim()),
      );

      if (testNodes.length > 0) {
        const result = await tx.timelineNode.deleteMany({
          where: { id: { in: testNodes.map((n) => n.id) } },
        });
        deletedTestNodes = result.count;
        console.log(
          `   🧹 Đã xóa ${deletedTestNodes} mốc test trên "${VN_ROOT_TIMELINE_SLUG}": ${testNodes.map((n) => n.title).join(', ')}`,
        );
      } else {
        console.log(
          `   ℹ️ Timeline gốc "${VN_ROOT_TIMELINE_SLUG}" sạch (0 mốc test).`,
        );
      }
    });

    console.log(
      `\n=== TỔNG KẾT === updatedNodes=${updatedNodes}, deletedTestNodes=${deletedTestNodes}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Lỗi polish-vn-timeline-final:', err);
  process.exit(1);
});
