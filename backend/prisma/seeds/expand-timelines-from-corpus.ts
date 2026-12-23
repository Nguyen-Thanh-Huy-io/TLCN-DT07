/**
 * Script idempotent mở rộng mật độ mốc biên niên cho toàn bộ 32 dòng thời gian
 * Việt Nam và 20 dòng thời gian Thế giới từ kho bài viết PUBLISHED sẵn có trong DB.
 * KHÔNG gọi AI, KHÔNG xóa hoặc sửa nội dung mốc biên tập cũ (chỉ sắp lại displayOrder).
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/expand-timelines-from-corpus.ts --dry-run
 *   npx ts-node --transpile-only prisma/seeds/expand-timelines-from-corpus.ts
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { ContentStatus, PrismaClient } from '@prisma/client';
import {
  ExistingTimelineNodeInput,
  ExpandableArticleInput,
  VN_TIMELINE_EXPANSION_SPECS,
  WORLD_TIMELINE_BOUNDS,
  planTimelineNodeExpansion,
  resolveTimelineExpansionSpec,
  sortTimelineNodesChronologically,
} from './timeline-corpus-expander.util';

const DRY_RUN_FLAG = '--dry-run';
const TRANSACTION_TIMEOUT_MS = 30000;
const DRY_RUN_PREVIEW_SLUGS: ReadonlySet<string> = new Set([
  'trieu-nguyen',
  'ba-lan-khang-chien-chong-nguyen-mong',
]);

interface CategoryNode {
  readonly id: string;
  readonly slug: string;
  readonly parentId: string | null;
}

function buildRootCategorySlugMap(
  categories: readonly CategoryNode[],
): Map<string, string> {
  const byId = new Map<string, CategoryNode>(categories.map((c) => [c.id, c]));
  const rootSlugById = new Map<string, string>();

  for (const cat of categories) {
    let cur: CategoryNode | undefined = cat;
    const seen = new Set<string>();
    while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parentId);
    }
    rootSlugById.set(cat.id, cur?.slug ?? cat.slug);
  }

  return rootSlugById;
}

async function run(): Promise<void> {
  const isDryRun = process.argv.includes(DRY_RUN_FLAG);
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Thiếu biến môi trường DATABASE_URL.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    console.log(
      `[expand-timelines-from-corpus] Mode: ${isDryRun ? 'DRY-RUN (chỉ xem trước)' : 'APPLY (ghi DB)'}`,
    );

    const [categories, timelines] = await Promise.all([
      prisma.category.findMany({
        select: { id: true, slug: true, parentId: true },
      }),
      prisma.timeline.findMany({
        where: { status: ContentStatus.PUBLISHED },
        orderBy: [{ displayOrder: 'asc' }, { slug: 'asc' }],
        select: {
          id: true,
          slug: true,
          title: true,
          topicId: true,
          nodes: {
            orderBy: [{ displayOrder: 'asc' }, { year: 'asc' }],
            select: {
              id: true,
              title: true,
              year: true,
              month: true,
              day: true,
              endYear: true,
              displayOrder: true,
              articles: {
                orderBy: { displayOrder: 'asc' },
                select: { articleId: true },
              },
            },
          },
        },
      }),
    ]);

    const rootCategorySlugById = buildRootCategorySlugMap(categories);

    let vnNodesBefore = 0;
    let vnNodesAdded = 0;
    let worldNodesBefore = 0;
    let worldNodesAdded = 0;
    let totalLinksAdded = 0;

    const finalCountBySlug = new Map<string, number>();

    for (const timeline of timelines) {
      const isVn = Object.prototype.hasOwnProperty.call(
        VN_TIMELINE_EXPANSION_SPECS,
        timeline.slug,
      );
      const isWorld = Object.prototype.hasOwnProperty.call(
        WORLD_TIMELINE_BOUNDS,
        timeline.slug,
      );
      if (!isVn && !isWorld) continue;

      if (!timeline.topicId) {
        console.log(`   ⚠️ [${timeline.slug}] thiếu topicId — bỏ qua.`);
        continue;
      }

      const rawArticles = await prisma.article.findMany({
        where: {
          topicId: timeline.topicId,
          status: ContentStatus.PUBLISHED,
        },
        select: {
          id: true,
          slug: true,
          title: true,
          summary: true,
          startYear: true,
          endYear: true,
          dateText: true,
          isFeatured: true,
          coverImageUrl: true,
          categoryId: true,
        },
      });

      const expandableArticles: ExpandableArticleInput[] = rawArticles.map(
        (article) => ({
          id: article.id,
          slug: article.slug,
          title: article.title,
          summary: article.summary,
          startYear: article.startYear,
          endYear: article.endYear,
          dateText: article.dateText,
          isFeatured: article.isFeatured,
          coverImageUrl: article.coverImageUrl,
          rootCategorySlug: article.categoryId
            ? (rootCategorySlugById.get(article.categoryId) ?? null)
            : null,
        }),
      );

      const spec = resolveTimelineExpansionSpec(
        timeline.slug,
        expandableArticles,
      );
      if (!spec) continue;

      const existingNodes: ExistingTimelineNodeInput[] = timeline.nodes.map(
        (node) => ({
          id: node.id,
          title: node.title,
          year: node.year,
          month: node.month,
          day: node.day,
          endYear: node.endYear,
          articleIds: node.articles.map((link) => link.articleId),
        }),
      );

      const planned = planTimelineNodeExpansion(
        existingNodes,
        expandableArticles,
        spec,
      );

      const plannedLinksCount = planned.reduce(
        (sum, node) => sum + node.attachedArticleIds.length,
        0,
      );

      if (!isDryRun && planned.length > 0) {
        await prisma.$transaction(
          async (tx) => {
            const newNodeRows = planned.map((node) => ({
              id: randomUUID(),
              timelineId: timeline.id,
              title: node.title,
              description: node.description,
              imageUrl: node.imageUrl,
              dateText: node.dateText,
              year: node.year,
              month: null,
              day: null,
              endYear: node.endYear,
              displayOrder: 0,
            }));

            await tx.timelineNode.createMany({ data: newNodeRows });

            const linkRows = newNodeRows.flatMap((row, nodeIdx) =>
              planned[nodeIdx].attachedArticleIds.map((articleId, orderIdx) => ({
                nodeId: row.id,
                articleId,
                displayOrder: orderIdx,
              })),
            );

            if (linkRows.length > 0) {
              await tx.timelineNodeArticle.createMany({
                data: linkRows,
                skipDuplicates: true,
              });
            }

            const allNodes = await tx.timelineNode.findMany({
              where: { timelineId: timeline.id },
              select: {
                id: true,
                year: true,
                month: true,
                day: true,
                endYear: true,
                title: true,
                displayOrder: true,
              },
            });

            const sorted = sortTimelineNodesChronologically(allNodes);
            const updates = sorted
              .map((node, idx) => ({ id: node.id, oldOrder: node.displayOrder, newOrder: idx }))
              .filter((u) => u.oldOrder !== u.newOrder);

            for (const u of updates) {
              await tx.timelineNode.update({
                where: { id: u.id },
                data: { displayOrder: u.newOrder },
              });
            }
          },
          { timeout: TRANSACTION_TIMEOUT_MS },
        );
      }

      const beforeCount = existingNodes.length;
      const afterCount = beforeCount + planned.length;
      finalCountBySlug.set(timeline.slug, afterCount);

      if (isVn) {
        vnNodesBefore += beforeCount;
        vnNodesAdded += planned.length;
      } else {
        worldNodesBefore += beforeCount;
        worldNodesAdded += planned.length;
      }
      totalLinksAdded += plannedLinksCount;

      const realmTag = isVn ? 'VN' : 'WORLD';
      console.log(
        `   • [${realmTag}] ${timeline.slug}: ${beforeCount} -> ${afterCount} (mục tiêu ${spec.targetNodes}, +${planned.length} mốc, +${plannedLinksCount} liên kết, pool=${expandableArticles.length})`,
      );

      if (isDryRun && DRY_RUN_PREVIEW_SLUGS.has(timeline.slug)) {
        const previewSorted = [...planned].sort(
          (a, b) => a.year - b.year || a.title.localeCompare(b.title, 'vi'),
        );
        for (const item of previewSorted.slice(0, 15)) {
          console.log(
            `      ↳ [${item.year}${item.endYear && item.endYear !== item.year ? `–${item.endYear}` : ''}] ${item.title} (${item.attachedArticleIds.length} bài)`,
          );
        }
        if (previewSorted.length > 15) {
          console.log(`      ... và ${previewSorted.length - 15} mốc khác.`);
        }
      }
    }

    const sumSlugs = (slugs: readonly string[]) =>
      slugs.reduce((s, slug) => s + (finalCountBySlug.get(slug) ?? 0), 0);

    console.log('\n=== TỔNG HỢP THEO NHÁNH LỚN VIỆT NAM ===');
    console.log(
      `   Nhà Lý (cả nhánh): ${sumSlugs(['nha-ly', 'chinh-tri-kinh-te-van-hoa-ly', 'khang-chien-chong-tong-1075-1077'])}`,
    );
    console.log(
      `   Nhà Trần (cả nhánh): ${sumSlugs(['trieu-dai-nha-tran', 'ba-lan-khang-chien-chong-nguyen-mong', 'van-hoa-xa-hoi-thoi-tran'])}`,
    );
    console.log(
      `   Chống Minh & Lê sơ (cả nhánh): ${sumSlugs(['khoi-nghia-lam-son', 'khang-chien-chong-minh-lam-son', 'the-che-kinh-te-van-hoa-le-so'])}`,
    );
    console.log(
      `   Đàng Ngoài – Đàng Trong: ${sumSlugs(['dang-ngoai-dang-trong', 'kinh-te-van-hoa-dang-trong-dang-ngoai'])}`,
    );
    console.log(
      `   Vận động giải phóng 1930–1945: ${sumSlugs(['van-dong-giai-phong-1930-1945', 'cach-mang-thang-tam'])}`,
    );
    console.log(
      `   Kháng chiến chống Mỹ 1954–1975: ${sumSlugs(['xay-dung-mien-bac-dong-khoi-1954-1965', 'khang-chien-chong-my-1954-1975'])}`,
    );

    console.log('\n=== TỔNG KẾT ===');
    console.log(
      `Việt Nam: ${vnNodesBefore} -> ${vnNodesBefore + vnNodesAdded} (+${vnNodesAdded} mốc)`,
    );
    console.log(
      `Thế giới: ${worldNodesBefore} -> ${worldNodesBefore + worldNodesAdded} (+${worldNodesAdded} mốc)`,
    );
    console.log(
      `Tổng mốc toàn hệ thống: ${vnNodesBefore + worldNodesBefore} -> ${vnNodesBefore + worldNodesBefore + vnNodesAdded + worldNodesAdded} (+${vnNodesAdded + worldNodesAdded})`,
    );
    console.log(
      `Liên kết N-N mới ${isDryRun ? 'dự kiến' : 'đã thêm'}: ${totalLinksAdded}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Lỗi expand-timelines-from-corpus:', err);
  process.exit(1);
});
