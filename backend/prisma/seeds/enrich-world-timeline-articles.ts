/**
 * Script idempotent làm giàu bài viết đính kèm cho toàn bộ 20 dòng thời gian
 * Lịch sử Thế giới (`lich-su-the-gioi`) từ các bài viết PUBLISHED sẵn có trong DB.
 * KHÔNG gọi AI, KHÔNG tạo bài mới.
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/enrich-world-timeline-articles.ts --dry-run
 *   npx ts-node --transpile-only prisma/seeds/enrich-world-timeline-articles.ts
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { ContentStatus, PrismaClient } from '@prisma/client';
import {
  MatchableArticle,
  MatchableTimelineNode,
  TARGET_ARTICLES_PER_NODE,
  WORLD_ROOT_TOPIC_SLUG,
  planWorldTimelineEnrichment,
} from './world-timeline-matcher.util';

const DRY_RUN_FLAG = '--dry-run';
const PREHISTORY_TIMELINE_SLUG = 'tien-su-nguon-goc-van-minh';
const DRY_RUN_SAMPLE_TIMELINE_SLUGS: ReadonlySet<string> = new Set([
  'van-minh-ai-cap-co-dai',
  'phuc-hung-cai-cach-ton-giao',
  'the-chien-thu-hai-1939-1945',
]);

function isUnderWorldRoot(topic: {
  slug: string;
  parent: {
    slug: string;
    parent: { slug: string } | null;
  } | null;
} | null): boolean {
  if (!topic) return false;
  return (
    topic.slug === WORLD_ROOT_TOPIC_SLUG ||
    topic.parent?.slug === WORLD_ROOT_TOPIC_SLUG ||
    topic.parent?.parent?.slug === WORLD_ROOT_TOPIC_SLUG
  );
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
      `[enrich-world-timeline-articles] Mode: ${isDryRun ? 'DRY-RUN (chỉ xem trước)' : 'APPLY (ghi DB)'}, target=${TARGET_ARTICLES_PER_NODE} bài/mốc`,
    );

    const publishedTimelines = await prisma.timeline.findMany({
      where: {
        status: ContentStatus.PUBLISHED,
        nodes: { some: {} },
      },
      orderBy: [{ displayOrder: 'asc' }, { slug: 'asc' }],
      select: {
        id: true,
        slug: true,
        title: true,
        topicId: true,
        topic: {
          select: {
            slug: true,
            parent: {
              select: {
                slug: true,
                parent: { select: { slug: true } },
              },
            },
          },
        },
        nodes: {
          orderBy: [{ displayOrder: 'asc' }, { year: 'asc' }],
          select: {
            id: true,
            title: true,
            description: true,
            year: true,
            endYear: true,
            articles: {
              orderBy: { displayOrder: 'asc' },
              select: {
                articleId: true,
                displayOrder: true,
                article: { select: { slug: true, title: true } },
              },
            },
          },
        },
      },
    });

    const worldTimelines = publishedTimelines.filter((timeline) =>
      isUnderWorldRoot(timeline.topic),
    );

    let totalNodes = 0;
    let totalLinksBefore = 0;
    let totalLinksAdded = 0;
    let emptyBefore = 0;
    let emptyAfter = 0;

    for (const timeline of worldTimelines) {
      if (!timeline.topicId) {
        console.log(`   ⚠️ [${timeline.slug}] thiếu topicId — bỏ qua.`);
        continue;
      }

      const candidateArticles = await prisma.article.findMany({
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
          isFeatured: true,
          coverImageUrl: true,
        },
      });

      const articleById = new Map<string, MatchableArticle>(
        candidateArticles.map((article) => [article.id, article]),
      );

      const matchableNodes: MatchableTimelineNode[] = timeline.nodes.map(
        (node) => {
          const maxDisplayOrder = node.articles.reduce(
            (max, link) => Math.max(max, link.displayOrder),
            -1,
          );
          return {
            id: node.id,
            title: node.title,
            description: node.description,
            year: node.year,
            endYear: node.endYear,
            existingArticleIds: node.articles.map((link) => link.articleId),
            maxDisplayOrder,
          };
        },
      );

      const timelineBeforeCount = matchableNodes.reduce(
        (sum, node) => sum + node.existingArticleIds.length,
        0,
      );
      const timelineEmptyBefore = matchableNodes.filter(
        (node) => node.existingArticleIds.length === 0,
      ).length;

      const plannedLinks = planWorldTimelineEnrichment(
        matchableNodes,
        candidateArticles,
        TARGET_ARTICLES_PER_NODE,
      );

      const addedByNode = new Map<string, number>();
      for (const link of plannedLinks) {
        addedByNode.set(link.nodeId, (addedByNode.get(link.nodeId) ?? 0) + 1);
      }

      const timelineEmptyAfter = matchableNodes.filter(
        (node) =>
          node.existingArticleIds.length + (addedByNode.get(node.id) ?? 0) ===
          0,
      ).length;

      if (!isDryRun && plannedLinks.length > 0) {
        await prisma.$transaction(async (tx) => {
          await tx.timelineNodeArticle.createMany({
            data: plannedLinks.map((link) => ({
              nodeId: link.nodeId,
              articleId: link.articleId,
              displayOrder: link.displayOrder,
            })),
            skipDuplicates: true,
          });
        });
      }

      totalNodes += matchableNodes.length;
      totalLinksBefore += timelineBeforeCount;
      totalLinksAdded += plannedLinks.length;
      emptyBefore += timelineEmptyBefore;
      emptyAfter += timelineEmptyAfter;

      console.log(
        `   • ${timeline.slug}: ${matchableNodes.length} mốc | pool=${candidateArticles.length} | trước=${timelineBeforeCount} (+${plannedLinks.length}) -> sau=${timelineBeforeCount + plannedLinks.length} | rỗng ${timelineEmptyBefore}->${timelineEmptyAfter}`,
      );

      if (timeline.slug === PREHISTORY_TIMELINE_SLUG) {
        for (const node of timeline.nodes) {
          const addedForNode = plannedLinks.filter(
            (link) => link.nodeId === node.id,
          );
          if (node.articles.length === 0 || isDryRun) {
            const titles = [
              ...node.articles.map((a) => `[cũ] ${a.article.title}`),
              ...addedForNode.map((link) => {
                const art = articleById.get(link.articleId);
                return `[+${link.score.toFixed(1)}] ${art?.title ?? link.articleId}`;
              }),
            ];
            console.log(`      ↳ ${node.title} (${node.year}): ${titles.join(' | ')}`);
          }
        }
      } else if (isDryRun && DRY_RUN_SAMPLE_TIMELINE_SLUGS.has(timeline.slug)) {
        for (const node of timeline.nodes.slice(0, 2)) {
          const addedForNode = plannedLinks.filter(
            (link) => link.nodeId === node.id,
          );
          const titles = [
            ...node.articles.map((a) => `[cũ] ${a.article.title}`),
            ...addedForNode.map((link) => {
              const art = articleById.get(link.articleId);
              return `[+${link.score.toFixed(1)}] ${art?.title ?? link.articleId}`;
            }),
          ];
          console.log(`      ↳ ${node.title} (${node.year}): ${titles.join(' | ')}`);
        }
      }
    }

    const totalLinksAfter = totalLinksBefore + totalLinksAdded;
    const avgBefore = totalNodes > 0 ? totalLinksBefore / totalNodes : 0;
    const avgAfter = totalNodes > 0 ? totalLinksAfter / totalNodes : 0;

    console.log('\n=== TỔNG KẾT ===');
    console.log(`Timelines Thế giới: ${worldTimelines.length}`);
    console.log(`Tổng mốc: ${totalNodes}`);
    console.log(`Tổng liên kết trước: ${totalLinksBefore} (TB ${avgBefore.toFixed(2)} bài/mốc)`);
    console.log(`Liên kết mới ${isDryRun ? 'dự kiến' : 'đã thêm'}: ${totalLinksAdded}`);
    console.log(`Tổng liên kết sau: ${totalLinksAfter} (TB ${avgAfter.toFixed(2)} bài/mốc)`);
    console.log(`Mốc rỗng: ${emptyBefore} -> ${emptyAfter}`);
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Lỗi enrich-world-timeline-articles:', err);
  process.exit(1);
});
