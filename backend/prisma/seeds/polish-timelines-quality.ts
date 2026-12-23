/**
 * Script idempotent hoàn thiện chất lượng toàn bộ hệ thống Timeline (4 bước, KHÔNG dùng AI):
 *   1. Mở rộng 3 dòng còn ít mốc bằng liên kết N-N từ bài viết nhánh cha/anh em:
 *      - `cach-mang-thang-tam` -> mục tiêu 17
 *      - `khang-chien-chong-tong-1075-1077` -> mục tiêu 17
 *      - `ba-lan-khang-chien-chong-nguyen-mong` -> mục tiêu 30
 *   2. Di dời 2 mốc lạc chuồng khỏi `lich-su-can-hien-dai` về đúng giai đoạn con.
 *   3. Thống nhất phạm vi thời gian -> `2025` cho 3 dòng (giữ nguyên `slug`).
 *   4. Chuẩn hóa `endYear === year` -> `null` và `dateText` trên toàn bộ mốc PUBLISHED.
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/polish-timelines-quality.ts --dry-run
 *   npx ts-node --transpile-only prisma/seeds/polish-timelines-quality.ts
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { ContentStatus, PrismaClient } from '@prisma/client';
import {
  ExistingTimelineNodeInput,
  ExpandableArticleInput,
  computeTitleJaccard,
  planTimelineNodeExpansion,
  sortTimelineNodesChronologically,
} from './timeline-corpus-expander.util';
import { normalizeTimelineNodeSchedule } from './timeline-date-normalizer.util';
import { tokenizeSearchText } from './world-timeline-matcher.util';

const DRY_RUN_FLAG = '--dry-run';
const TX_TIMEOUT_MS = 30000;
const NORMALIZE_BATCH_SIZE = 25;

interface SiblingExpansionRule {
  readonly timelineSlug: string;
  readonly sourceTopicSlugs: readonly string[];
  readonly minYear: number;
  readonly maxYear: number;
  readonly targetNodes: number;
  readonly articleFilter: (article: {
    startYear: number | null;
    title: string;
  }) => boolean;
}

const SIBLING_EXPANSION_RULES: readonly SiblingExpansionRule[] = [
  {
    timelineSlug: 'cach-mang-thang-tam',
    sourceTopicSlugs: ['cach-mang-thang-tam', 'van-dong-giai-phong-1930-1945'],
    minYear: 1945,
    maxYear: 1945,
    targetNodes: 17,
    articleFilter: (a) => a.startYear === 1945,
  },
  {
    timelineSlug: 'khang-chien-chong-tong-1075-1077',
    sourceTopicSlugs: [
      'khang-chien-chong-tong-1075-1077',
      'chinh-tri-kinh-te-van-hoa-ly',
      'nha-ly',
    ],
    minYear: 1070,
    maxYear: 1085,
    targetNodes: 17,
    articleFilter: (a) =>
      (a.startYear !== null && a.startYear >= 1072 && a.startYear <= 1080) ||
      /Tống|Như Nguyệt|Lý Thường Kiệt|Ung Châu|Khâm Châu|Liêm Châu|Tông Đản|Quyết Lý/i.test(
        a.title,
      ),
  },
  {
    timelineSlug: 'ba-lan-khang-chien-chong-nguyen-mong',
    sourceTopicSlugs: [
      'ba-lan-khang-chien-chong-nguyen-mong',
      'trieu-dai-nha-tran',
      'van-hoa-xa-hoi-thoi-tran',
    ],
    minYear: 1257,
    maxYear: 1289,
    targetNodes: 30,
    articleFilter: (a) =>
      (a.startYear !== null &&
        [1257, 1258, 1284, 1285, 1287, 1288].includes(a.startYear)) ||
      /Nguyên|Mông|Bạch Đằng|Trần Hưng Đạo|Trần Quốc Tuấn|Bình Than|Diên Hồng|Chương Dương|Hàm Tử|Tây Kết|Vạn Kiếp|Vân Đồn|Đông Bộ Đầu|Bình Lệ Nguyên/i.test(
        a.title,
      ),
  },
];

interface MisplacedNodeMoveRule {
  readonly titlePattern: RegExp;
  readonly targetTimelineSlug: string;
}

const MISPLACED_CAN_DAI_RULES: readonly MisplacedNodeMoveRule[] = [
  {
    titlePattern: /Alexandre de Rhodes/i,
    targetTimelineSlug: 'kinh-te-van-hoa-dang-trong-dang-ngoai',
  },
  {
    titlePattern: /Franklin D\. Roosevelt|ủy thác quốc tế Đông Dương/i,
    targetTimelineSlug: 'van-dong-giai-phong-1930-1945',
  },
];

interface ScopeMetadataUpdate {
  readonly slug: string;
  readonly title?: string;
  readonly description: string;
  readonly topicName?: string;
  readonly topicEyebrow?: string;
}

const SCOPE_UPDATES_2025: readonly ScopeMetadataUpdate[] = [
  {
    slug: 'lich-su-viet-nam',
    description:
      'Toàn cảnh lịch sử Việt Nam từ khởi thủy đến năm 2025, phát triển trên nền hệ thống 15 tập của Viện Sử học.',
  },
  {
    slug: 'lich-su-can-hien-dai',
    topicEyebrow: 'Tập 5 – Tập 15 (1802 – 2025)',
    description:
      'Từ triều Nguyễn độc lập, kháng chiến chống Pháp, chống Mỹ đến thời kỳ thống nhất, Đổi mới và hội nhập (1802 – 2025).',
  },
  {
    slug: 'thoi-ky-doi-moi-1986-2000',
    title: 'Công cuộc Đổi mới & Hội nhập quốc tế (1986 – 2025)',
    topicName: 'Công cuộc Đổi mới & Hội nhập quốc tế (1986 – 2025)',
    topicEyebrow: 'Tập 15+ · 1986 – 2025',
    description:
      'Đường lối Đổi mới từ Đại hội VI (1986), ổn định kinh tế vĩ mô, bình thường hóa quan hệ, gia nhập ASEAN – WTO và chuyển đổi số đến năm 2025.',
  },
];

interface CategoryNode {
  readonly id: string;
  readonly slug: string;
  readonly parentId: string | null;
}

function buildRootCategorySlugMap(
  categories: readonly CategoryNode[],
): Map<string, string> {
  const byId = new Map<string, CategoryNode>(categories.map((c) => [c.id, c]));
  const result = new Map<string, string>();
  for (const cat of categories) {
    let cur: CategoryNode | undefined = cat;
    const seen = new Set<string>();
    while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parentId);
    }
    result.set(cat.id, cur?.slug ?? cat.slug);
  }
  return result;
}

async function reorderTimelineNodes(
  tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
  timelineId: string,
): Promise<void> {
  const allNodes = await tx.timelineNode.findMany({
    where: { timelineId },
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
  for (let i = 0; i < sorted.length; i += 1) {
    if (sorted[i].displayOrder !== i) {
      await tx.timelineNode.update({
        where: { id: sorted[i].id },
        data: { displayOrder: i },
      });
    }
  }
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
      `[polish-timelines-quality] Mode: ${isDryRun ? 'DRY-RUN' : 'APPLY'}`,
    );

    const categories = await prisma.category.findMany({
      select: { id: true, slug: true, parentId: true },
    });
    const rootCatById = buildRootCategorySlugMap(categories);

    // === STEP 1: Mở rộng 3 dòng còn ít mốc bằng liên kết N-N từ nhánh cha/anh em ===
    console.log('\n--- Bước 1: Mở rộng 3 dòng còn ít mốc ---');
    let step1NodesAdded = 0;
    let step1LinksAdded = 0;

    for (const rule of SIBLING_EXPANSION_RULES) {
      const timeline = await prisma.timeline.findUnique({
        where: { slug: rule.timelineSlug },
        select: {
          id: true,
          slug: true,
          nodes: {
            select: {
              id: true,
              title: true,
              year: true,
              month: true,
              day: true,
              endYear: true,
              articles: {
                orderBy: { displayOrder: 'asc' },
                select: { articleId: true },
              },
            },
          },
        },
      });
      if (!timeline) {
        console.log(`   ⚠️ Không tìm thấy timeline "${rule.timelineSlug}".`);
        continue;
      }

      const rawArticles = await prisma.article.findMany({
        where: {
          status: ContentStatus.PUBLISHED,
          topic: { slug: { in: [...rule.sourceTopicSlugs] } },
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

      const filteredArticles: ExpandableArticleInput[] = rawArticles
        .filter(rule.articleFilter)
        .map((a) => ({
          id: a.id,
          slug: a.slug,
          title: a.title,
          summary: a.summary,
          startYear: a.startYear,
          endYear: a.endYear,
          dateText: a.dateText,
          isFeatured: a.isFeatured,
          coverImageUrl: a.coverImageUrl,
          rootCategorySlug: a.categoryId
            ? (rootCatById.get(a.categoryId) ?? null)
            : null,
        }));

      const existingNodes: ExistingTimelineNodeInput[] = timeline.nodes.map(
        (n) => ({
          id: n.id,
          title: n.title,
          year: n.year,
          month: n.month,
          day: n.day,
          endYear: n.endYear,
          articleIds: n.articles.map((l) => l.articleId),
        }),
      );

      const planned = planTimelineNodeExpansion(
        existingNodes,
        filteredArticles,
        {
          minYear: rule.minYear,
          maxYear: rule.maxYear,
          targetNodes: rule.targetNodes,
        },
      );

      const plannedLinks = planned.reduce(
        (s, n) => s + n.attachedArticleIds.length,
        0,
      );

      if (!isDryRun && planned.length > 0) {
        await prisma.$transaction(
          async (tx) => {
            const rows = planned.map((n) => ({
              id: randomUUID(),
              timelineId: timeline.id,
              title: n.title,
              description: n.description,
              imageUrl: n.imageUrl,
              dateText: n.dateText,
              year: n.year,
              month: null,
              day: null,
              endYear: n.endYear,
              displayOrder: 0,
            }));
            await tx.timelineNode.createMany({ data: rows });
            const links = rows.flatMap((row, idx) =>
              planned[idx].attachedArticleIds.map((articleId, orderIdx) => ({
                nodeId: row.id,
                articleId,
                displayOrder: orderIdx,
              })),
            );
            if (links.length > 0) {
              await tx.timelineNodeArticle.createMany({
                data: links,
                skipDuplicates: true,
              });
            }
            await reorderTimelineNodes(tx, timeline.id);
          },
          { timeout: TX_TIMEOUT_MS },
        );
      }

      step1NodesAdded += planned.length;
      step1LinksAdded += plannedLinks;
      console.log(
        `   • ${rule.timelineSlug}: ${existingNodes.length} -> ${existingNodes.length + planned.length} (mục tiêu ${rule.targetNodes}, +${planned.length} mốc, +${plannedLinks} liên kết, pool=${filteredArticles.length})`,
      );
    }

    // === STEP 2: Di dời 2 mốc lạc chuồng khỏi lich-su-can-hien-dai ===
    console.log('\n--- Bước 2: Dọn mốc lạc chuồng trên lich-su-can-hien-dai ---');
    let step2Moved = 0;
    let step2DeletedDup = 0;

    const canDai = await prisma.timeline.findUnique({
      where: { slug: 'lich-su-can-hien-dai' },
      select: {
        id: true,
        nodes: {
          select: {
            id: true,
            title: true,
            articles: {
              orderBy: { displayOrder: 'asc' },
              select: { articleId: true },
            },
          },
        },
      },
    });

    if (canDai && canDai.nodes.length > 0) {
      for (const node of canDai.nodes) {
        const rule = MISPLACED_CAN_DAI_RULES.find((r) =>
          r.titlePattern.test(node.title),
        );
        if (!rule) {
          console.log(`   ⚠️ Mốc không khớp quy tắc dời: "${node.title}"`);
          continue;
        }
        const targetTl = await prisma.timeline.findUnique({
          where: { slug: rule.targetTimelineSlug },
          select: {
            id: true,
            nodes: {
              select: {
                id: true,
                title: true,
                articles: {
                  orderBy: { displayOrder: 'asc' },
                  select: { articleId: true },
                },
              },
            },
          },
        });
        if (!targetTl) {
          throw new Error(
            `Không tìm thấy timeline đích "${rule.targetTimelineSlug}".`,
          );
        }

        const primaryArticleId = node.articles[0]?.articleId ?? null;
        const nodeTitleTokens = new Set(tokenizeSearchText(node.title));
        const hasDupOnTarget = targetTl.nodes.some((targetNode) => {
          const targetArticleIds = new Set(
            targetNode.articles.map((a) => a.articleId),
          );
          if (primaryArticleId && targetArticleIds.has(primaryArticleId)) {
            return true;
          }
          const targetTokens = new Set(tokenizeSearchText(targetNode.title));
          return computeTitleJaccard(nodeTitleTokens, targetTokens) >= 0.65;
        });

        if (hasDupOnTarget) {
          if (!isDryRun) {
            await prisma.timelineNode.delete({ where: { id: node.id } });
          }
          step2DeletedDup += 1;
          console.log(
            `   🧹 Xóa bản trùng "${node.title}" (đã có ở "${rule.targetTimelineSlug}")`,
          );
        } else {
          if (!isDryRun) {
            await prisma.$transaction(
              async (tx) => {
                await tx.timelineNode.update({
                  where: { id: node.id },
                  data: { timelineId: targetTl.id },
                });
                await reorderTimelineNodes(tx, targetTl.id);
              },
              { timeout: TX_TIMEOUT_MS },
            );
          }
          step2Moved += 1;
          console.log(
            `   ↪ Di dời "${node.title}" -> "${rule.targetTimelineSlug}"`,
          );
        }
      }
    } else {
      console.log('   ℹ️ lich-su-can-hien-dai đã sạch (0 mốc trực tiếp).');
    }

    // === STEP 3: Thống nhất phạm vi thời gian -> 2025 ===
    console.log('\n--- Bước 3: Thống nhất phạm vi thời gian -> 2025 ---');
    let step3Updated = 0;

    for (const spec of SCOPE_UPDATES_2025) {
      const timeline = await prisma.timeline.findUnique({
        where: { slug: spec.slug },
        select: {
          id: true,
          title: true,
          description: true,
          topic: {
            select: { id: true, name: true, eyebrow: true, description: true },
          },
        },
      });
      if (!timeline) {
        console.log(`   ⚠️ Không tìm thấy timeline "${spec.slug}".`);
        continue;
      }

      const tlData: { title?: string; description?: string } = {};
      if (spec.title && timeline.title !== spec.title) {
        tlData.title = spec.title;
      }
      if (timeline.description !== spec.description) {
        tlData.description = spec.description;
      }

      const topicData: {
        name?: string;
        eyebrow?: string;
        description?: string;
      } = {};
      if (timeline.topic) {
        if (spec.topicName && timeline.topic.name !== spec.topicName) {
          topicData.name = spec.topicName;
        }
        if (spec.topicEyebrow && timeline.topic.eyebrow !== spec.topicEyebrow) {
          topicData.eyebrow = spec.topicEyebrow;
        }
        if (timeline.topic.description !== spec.description) {
          topicData.description = spec.description;
        }
      }

      const hasTlChange = Object.keys(tlData).length > 0;
      const hasTopicChange = Object.keys(topicData).length > 0;

      if (hasTlChange || hasTopicChange) {
        if (!isDryRun) {
          await prisma.$transaction(async (tx) => {
            if (hasTlChange) {
              await tx.timeline.update({
                where: { id: timeline.id },
                data: tlData,
              });
            }
            if (hasTopicChange && timeline.topic) {
              await tx.topic.update({
                where: { id: timeline.topic.id },
                data: topicData,
              });
            }
          });
        }
        step3Updated += 1;
        console.log(
          `   ✅ Cập nhật "${spec.slug}": ${JSON.stringify({ tlData, topicData })}`,
        );
      } else {
        console.log(`   ℹ️ "${spec.slug}" đã thống nhất 2025.`);
      }
    }

    // === STEP 4: Chuẩn hóa ngày/năm toàn bộ mốc PUBLISHED ===
    console.log('\n--- Bước 4: Chuẩn hóa endYear & dateText toàn hệ thống ---');
    const allPublishedNodes = await prisma.timelineNode.findMany({
      where: { timeline: { status: ContentStatus.PUBLISHED } },
      select: {
        id: true,
        year: true,
        endYear: true,
        month: true,
        day: true,
        dateText: true,
      },
    });

    const nodeUpdates: Array<{
      id: string;
      endYear: number | null;
      dateText: string | null;
    }> = [];

    for (const node of allPublishedNodes) {
      const normalized = normalizeTimelineNodeSchedule(node);
      if (normalized.changed) {
        nodeUpdates.push({
          id: node.id,
          endYear: normalized.endYear,
          dateText: normalized.dateText,
        });
      }
    }

    if (!isDryRun && nodeUpdates.length > 0) {
      for (let i = 0; i < nodeUpdates.length; i += NORMALIZE_BATCH_SIZE) {
        const batch = nodeUpdates.slice(i, i + NORMALIZE_BATCH_SIZE);
        await Promise.all(
          batch.map((item) =>
            prisma.timelineNode.update({
              where: { id: item.id },
              data: { endYear: item.endYear, dateText: item.dateText },
            }),
          ),
        );
      }
    }

    console.log(
      `   • Tổng mốc đã quét: ${allPublishedNodes.length} | mốc cần chuẩn hóa: ${nodeUpdates.length}`,
    );

    console.log('\n=== TỔNG KẾT ===');
    console.log(
      `step1NodesAdded=${step1NodesAdded}, step1LinksAdded=${step1LinksAdded}, step2Moved=${step2Moved}, step2DeletedDup=${step2DeletedDup}, step3Updated=${step3Updated}, step4Normalized=${nodeUpdates.length}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Lỗi polish-timelines-quality:', err);
  process.exit(1);
});
