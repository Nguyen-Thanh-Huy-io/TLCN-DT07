/**
 * Script idempotent tái cấu trúc Lịch sử & Văn minh Thế giới lên đầy đủ 58 dòng thời gian:
 *   - 1 dòng gốc (`#100` lich-su-the-gioi)
 *   - 4 dòng giai đoạn cha (`#101–#104`)
 *   - 20 dòng cũ giữ nguyên slug (`#110–#129`)
 *   - 33 dòng mới (`#130–#162`)
 * KHÔNG gọi AI, KHÔNG sửa Article.topicId / Lesson / Quiz / Question.
 * Các bài viết vào 33 dòng mới được nối qua quan hệ N-N `TimelineNodeArticle`.
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/restructure-world-timelines-58.ts --dry-run
 *   npx ts-node --transpile-only prisma/seeds/restructure-world-timelines-58.ts
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { ContentStatus, PrismaClient } from '@prisma/client';
import {
  EXISTING_WORLD_TIMELINE_UPDATES,
  NEW_WORLD_TIMELINE_SPECS,
  WORLD_PARENT_ERA_UPDATES,
  resolveRelocationTargetSlug,
} from './world-structure-58.config';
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
const WORLD_ROOT_SLUG = 'lich-su-the-gioi';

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
      `[restructure-world-timelines-58] Mode: ${isDryRun ? 'DRY-RUN' : 'APPLY'}`,
    );

    const worldRoot = await prisma.topic.findUnique({
      where: { slug: WORLD_ROOT_SLUG },
      select: { id: true, slug: true },
    });
    if (!worldRoot) {
      throw new Error(`Không tìm thấy topic gốc "${WORLD_ROOT_SLUG}".`);
    }

    // Load 4 parent eras (#101-#104)
    const parentEraIds = new Map<string, string>();
    let step1ParentsUpdated = 0;
    let step1ExistingUpdated = 0;
    let step1NewCreated = 0;

    console.log('\n--- Bước 1: Cập nhật 4 giai đoạn cha, 20 dòng cũ & tạo 33 dòng mới ---');
    for (const parentSpec of WORLD_PARENT_ERA_UPDATES) {
      const topic = await prisma.topic.findUnique({
        where: { slug: parentSpec.slug },
        select: {
          id: true,
          name: true,
          eyebrow: true,
          description: true,
          displayOrder: true,
          timelines: {
            select: {
              id: true,
              title: true,
              description: true,
              displayOrder: true,
            },
          },
        },
      });
      if (!topic) {
        throw new Error(`Không tìm thấy topic giai đoạn cha "${parentSpec.slug}".`);
      }
      parentEraIds.set(parentSpec.slug, topic.id);

      const topicNeedsUpdate =
        topic.name !== parentSpec.name ||
        topic.eyebrow !== parentSpec.eyebrow ||
        topic.description !== parentSpec.description ||
        topic.displayOrder !== parentSpec.displayOrder;
      const tl = topic.timelines[0];
      const tlNeedsUpdate =
        tl &&
        (tl.title !== parentSpec.name ||
          tl.description !== parentSpec.description ||
          tl.displayOrder !== parentSpec.displayOrder);

      if (topicNeedsUpdate || tlNeedsUpdate) {
        if (!isDryRun) {
          await prisma.$transaction(async (tx) => {
            if (topicNeedsUpdate) {
              await tx.topic.update({
                where: { id: topic.id },
                data: {
                  name: parentSpec.name,
                  eyebrow: parentSpec.eyebrow,
                  description: parentSpec.description,
                  displayOrder: parentSpec.displayOrder,
                },
              });
            }
            if (tl && tlNeedsUpdate) {
              await tx.timeline.update({
                where: { id: tl.id },
                data: {
                  title: parentSpec.name,
                  description: parentSpec.description,
                  displayOrder: parentSpec.displayOrder,
                },
              });
            }
          });
        }
        step1ParentsUpdated += 1;
      }
    }

    // Update 20 existing timelines (preserve slugs, ids, Article.topicId, Lesson, Quiz)
    for (const spec of EXISTING_WORLD_TIMELINE_UPDATES) {
      const tl = await prisma.timeline.findUnique({
        where: { slug: spec.slug },
        select: {
          id: true,
          title: true,
          description: true,
          displayOrder: true,
          topic: {
            select: {
              id: true,
              name: true,
              eyebrow: true,
              description: true,
              displayOrder: true,
            },
          },
        },
      });
      if (!tl) {
        throw new Error(`Không tìm thấy timeline cũ "${spec.slug}".`);
      }

      const tlChanged =
        tl.title !== spec.title ||
        tl.description !== spec.description ||
        tl.displayOrder !== spec.displayOrder;
      const topicChanged =
        tl.topic &&
        (tl.topic.name !== spec.title ||
          tl.topic.eyebrow !== spec.eyebrow ||
          tl.topic.description !== spec.description ||
          tl.topic.displayOrder !== spec.displayOrder);

      if (tlChanged || topicChanged) {
        if (!isDryRun) {
          await prisma.$transaction(async (tx) => {
            if (tlChanged) {
              await tx.timeline.update({
                where: { id: tl.id },
                data: {
                  title: spec.title,
                  description: spec.description,
                  displayOrder: spec.displayOrder,
                },
              });
            }
            if (tl.topic && topicChanged) {
              await tx.topic.update({
                where: { id: tl.topic.id },
                data: {
                  name: spec.title,
                  eyebrow: spec.eyebrow,
                  description: spec.description,
                  displayOrder: spec.displayOrder,
                },
              });
            }
          });
        }
        step1ExistingUpdated += 1;
      }
    }

    // Upsert 33 new Topics & Timelines (#130-#162)
    const newTimelineMetaMap = new Map<string, { id: string; topicId: string }>();
    for (const spec of NEW_WORLD_TIMELINE_SPECS) {
      const parentId = parentEraIds.get(spec.parentSlug);
      if (!parentId) {
        throw new Error(`Thiếu parentId cho "${spec.parentSlug}".`);
      }

      const existingTopic = await prisma.topic.findUnique({
        where: { slug: spec.slug },
        select: {
          id: true,
          parentId: true,
          name: true,
          eyebrow: true,
          description: true,
          displayOrder: true,
          timelines: {
            select: {
              id: true,
              title: true,
              description: true,
              displayOrder: true,
              status: true,
            },
          },
        },
      });
      const existingTimeline = existingTopic?.timelines[0] ?? (await prisma.timeline.findUnique({
        where: { slug: spec.slug },
        select: {
          id: true,
          topicId: true,
          title: true,
          description: true,
          displayOrder: true,
          status: true,
        },
      }));

      if (!existingTopic || !existingTimeline) {
        step1NewCreated += 1;
        if (!isDryRun) {
          const created = await prisma.$transaction(async (tx) => {
            const topic =
              existingTopic ??
              (await tx.topic.create({
                data: {
                  slug: spec.slug,
                  name: spec.title,
                  eyebrow: spec.eyebrow,
                  description: spec.description,
                  parentId,
                  displayOrder: spec.displayOrder,
                  status: ContentStatus.PUBLISHED,
                },
                select: { id: true },
              }));
            const timeline =
              existingTimeline ??
              (await tx.timeline.create({
                data: {
                  slug: spec.slug,
                  topicId: topic.id,
                  title: spec.title,
                  description: spec.description,
                  displayOrder: spec.displayOrder,
                  status: ContentStatus.PUBLISHED,
                },
                select: { id: true },
              }));
            return { id: timeline.id, topicId: topic.id };
          });
          newTimelineMetaMap.set(spec.slug, created);
        } else {
          newTimelineMetaMap.set(spec.slug, {
            id: `dry-${spec.slug}`,
            topicId: `dry-topic-${spec.slug}`,
          });
        }
      } else {
        newTimelineMetaMap.set(spec.slug, {
          id: existingTimeline.id,
          topicId: existingTopic.id,
        });
        const tChanged =
          existingTopic.parentId !== parentId ||
          existingTopic.name !== spec.title ||
          existingTopic.eyebrow !== spec.eyebrow ||
          existingTopic.description !== spec.description ||
          existingTopic.displayOrder !== spec.displayOrder;
        const tlChanged =
          existingTimeline.title !== spec.title ||
          existingTimeline.description !== spec.description ||
          existingTimeline.displayOrder !== spec.displayOrder ||
          existingTimeline.status !== ContentStatus.PUBLISHED;
        if ((tChanged || tlChanged) && !isDryRun) {
          await prisma.$transaction(async (tx) => {
            if (tChanged) {
              await tx.topic.update({
                where: { id: existingTopic.id },
                data: {
                  parentId,
                  name: spec.title,
                  eyebrow: spec.eyebrow,
                  description: spec.description,
                  displayOrder: spec.displayOrder,
                },
              });
            }
            if (tlChanged) {
              await tx.timeline.update({
                where: { id: existingTimeline.id },
                data: {
                  title: spec.title,
                  description: spec.description,
                  displayOrder: spec.displayOrder,
                  status: ContentStatus.PUBLISHED,
                },
              });
            }
          });
        }
      }
    }

    console.log(
      `   • Parents updated=${step1ParentsUpdated} | Existing 20 updated=${step1ExistingUpdated} | New 33 created=${step1NewCreated}`,
    );

    // Load all world PUBLISHED articles once (zero edits to article.topicId!)
    const [categories, rawWorldArticles] = await Promise.all([
      prisma.category.findMany({
        select: { id: true, slug: true, parentId: true },
      }),
      prisma.article.findMany({
        where: {
          status: ContentStatus.PUBLISHED,
          topic: {
            OR: [
              { id: worldRoot.id },
              { parentId: worldRoot.id },
              { parent: { parentId: worldRoot.id } },
            ],
          },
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
          topicId: true,
          topic: { select: { slug: true } },
        },
      }),
    ]);
    const rootCatById = buildRootCategorySlugMap(categories);

    const allWorldArticles: Array<
      ExpandableArticleInput & { topicId: string | null; topicSlug: string | null }
    > = rawWorldArticles.map((a) => ({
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
      topicId: a.topicId,
      topicSlug: a.topic?.slug ?? null,
    }));

    // === STEP 2: Relocate out-of-scope milestones from narrowed 20 existing timelines ===
    console.log('\n--- Bước 2: Phân bổ lại mốc lệch phạm vi từ 20 dòng cũ sang dòng mới ---');
    let step2Moved = 0;
    let step2DeletedDup = 0;
    const touchedReorderTimelineIds = new Set<string>();

    const allManagedSlugs = [
      ...EXISTING_WORLD_TIMELINE_UPDATES.map((u) => u.slug),
      ...NEW_WORLD_TIMELINE_SPECS.map((s) => s.slug),
    ];

    const reloadManagedTimelines = async () =>
      prisma.timeline.findMany({
        where: { slug: { in: allManagedSlugs } },
        select: {
          id: true,
          slug: true,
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
      });

    let managedTimelines = await reloadManagedTimelines();
    let tlBySlug = new Map(managedTimelines.map((t) => [t.slug, t]));

    for (const oldSpec of EXISTING_WORLD_TIMELINE_UPDATES) {
      const sourceTl = tlBySlug.get(oldSpec.slug);
      if (!sourceTl) continue;

      for (const node of sourceTl.nodes) {
        const targetSlug = resolveRelocationTargetSlug(oldSpec.slug, {
          title: node.title,
          year: node.year,
        });
        if (!targetSlug) continue;
        const targetTl = tlBySlug.get(targetSlug);
        if (!targetTl) continue; // dry-run when new timeline not created yet

        const primaryId = node.articles[0]?.articleId ?? null;
        const nodeTokens = new Set(tokenizeSearchText(node.title));
        const hasDup = targetTl.nodes.some((tn) => {
          const ids = new Set(tn.articles.map((a) => a.articleId));
          if (primaryId && ids.has(primaryId)) return true;
          return (
            computeTitleJaccard(nodeTokens, new Set(tokenizeSearchText(tn.title))) >=
            0.65
          );
        });

        if (hasDup) {
          step2DeletedDup += 1;
          if (!isDryRun) {
            await prisma.timelineNode.delete({ where: { id: node.id } });
            touchedReorderTimelineIds.add(sourceTl.id);
          }
        } else {
          step2Moved += 1;
          if (!isDryRun) {
            await prisma.timelineNode.update({
              where: { id: node.id },
              data: { timelineId: targetTl.id },
            });
            touchedReorderTimelineIds.add(sourceTl.id);
            touchedReorderTimelineIds.add(targetTl.id);
            // keep local snapshot in sync so duplicates inside the same run are caught
            targetTl.nodes.push(node);
          }
        }
      }
    }

    if (!isDryRun && touchedReorderTimelineIds.size > 0) {
      for (const tid of touchedReorderTimelineIds) {
        await prisma.$transaction(
          async (tx) => {
            await reorderTimelineNodes(tx, tid);
          },
          { timeout: TX_TIMEOUT_MS },
        );
      }
    }
    console.log(
      `   • Relocated=${step2Moved} | Duplicates removed=${step2DeletedDup}`,
    );

    // Refresh snapshots after relocation
    managedTimelines = await reloadManagedTimelines();
    tlBySlug = new Map(managedTimelines.map((t) => [t.slug, t]));

    // === STEP 3: Expand all 53 world content timelines ===
    console.log('\n--- Bước 3: Nạp mốc cho toàn bộ 53 dòng Thế giới (N-N, không AI) ---');
    let step3NodesAdded = 0;
    let step3LinksAdded = 0;
    const eraTotals = new Map<string, number>();

    // Helper to insert planned nodes (pre-normalized!) & reorder in 1 transaction
    const applyExpansionForTimeline = async (
      timelineId: string,
      planned: ReturnType<typeof planTimelineNodeExpansion>,
    ) => {
      if (isDryRun || planned.length === 0) return;
      await prisma.$transaction(
        async (tx) => {
          const rows = planned.map((n) => {
            const normalized = normalizeTimelineNodeSchedule({
              year: n.year,
              endYear: n.endYear,
              month: null,
              day: null,
              dateText: n.dateText,
            });
            return {
              id: randomUUID(),
              timelineId,
              title: n.title,
              description: n.description,
              imageUrl: n.imageUrl,
              dateText: normalized.dateText,
              year: normalized.year,
              month: null,
              day: null,
              endYear: normalized.endYear,
              displayOrder: 0,
            };
          });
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
          await reorderTimelineNodes(tx, timelineId);
        },
        { timeout: TX_TIMEOUT_MS },
      );
    };

    // 3A: 20 existing timelines (keep own topicId articles minus ones that belong to split-out timelines)
    for (const spec of EXISTING_WORLD_TIMELINE_UPDATES) {
      const tl = tlBySlug.get(spec.slug);
      if (!tl || !tl.topicId) continue;

      const ownCandidates = allWorldArticles.filter(
        (a) =>
          a.topicId === tl.topicId &&
          resolveRelocationTargetSlug(spec.slug, {
            title: a.title,
            year: a.startYear,
          }) === null,
      );
      const existingNodes: ExistingTimelineNodeInput[] = tl.nodes.map((n) => ({
        id: n.id,
        title: n.title,
        year: n.year,
        month: n.month,
        day: n.day,
        endYear: n.endYear,
        articleIds: n.articles.map((l) => l.articleId),
      }));

      const planned = planTimelineNodeExpansion(existingNodes, ownCandidates, {
        minYear: spec.minYear,
        maxYear: spec.maxYear,
        targetNodes: spec.targetNodes,
      });
      await applyExpansionForTimeline(tl.id, planned);

      const finalCount = existingNodes.length + planned.length;
      const linksCount = planned.reduce(
        (s, n) => s + n.attachedArticleIds.length,
        0,
      );
      step3NodesAdded += planned.length;
      step3LinksAdded += linksCount;
      eraTotals.set(spec.parentSlug, (eraTotals.get(spec.parentSlug) ?? 0) + finalCount);

      console.log(
        `   • [#${spec.displayOrder}] ${spec.slug}: ${existingNodes.length} -> ${finalCount} (mục tiêu ${spec.targetNodes}, +${planned.length}, pool=${ownCandidates.length})`,
      );
    }

    // 3B: 33 new timelines (#130-#162)
    for (const spec of NEW_WORLD_TIMELINE_SPECS) {
      const tl = tlBySlug.get(spec.slug);
      const existingNodes: ExistingTimelineNodeInput[] = tl
        ? tl.nodes.map((n) => ({
            id: n.id,
            title: n.title,
            year: n.year,
            month: n.month,
            day: n.day,
            endYear: n.endYear,
            articleIds: n.articles.map((l) => l.articleId),
          }))
        : [];

      const matched = allWorldArticles.filter((a) => {
        if (a.startYear === null) return false;
        if (a.startYear < spec.minYear || a.startYear > spec.maxYear) {
          return false;
        }
        return spec.matchPattern.test(`${a.title} ${a.summary ?? ''}`);
      });

      const preferredSet = new Set(spec.preferredSourceTopicSlugs);
      // Put preferred-topic articles first to guide deterministic tie-breaks
      const orderedPool = [...matched].sort((a, b) => {
        const aPref = a.topicSlug && preferredSet.has(a.topicSlug) ? 1 : 0;
        const bPref = b.topicSlug && preferredSet.has(b.topicSlug) ? 1 : 0;
        if (aPref !== bPref) return bPref - aPref;
        return a.slug.localeCompare(b.slug);
      });

      const planned = planTimelineNodeExpansion(existingNodes, orderedPool, {
        minYear: spec.minYear,
        maxYear: spec.maxYear,
        targetNodes: spec.targetNodes,
      });

      if (tl) {
        await applyExpansionForTimeline(tl.id, planned);
      }

      const finalCount = existingNodes.length + planned.length;
      const linksCount = planned.reduce(
        (s, n) => s + n.attachedArticleIds.length,
        0,
      );
      step3NodesAdded += planned.length;
      step3LinksAdded += linksCount;
      eraTotals.set(spec.parentSlug, (eraTotals.get(spec.parentSlug) ?? 0) + finalCount);

      console.log(
        `   • [#${spec.displayOrder}] ${spec.slug}: ${existingNodes.length} -> ${finalCount} (mục tiêu ${spec.targetNodes}, +${planned.length}, pool=${orderedPool.length})`,
      );
    }

    console.log('\n=== TỔNG HỢP THEO 4 GIAI ĐOẠN THẾ GIỚI ===');
    let grandWorldTotal = 0;
    for (const era of WORLD_PARENT_ERA_UPDATES) {
      const total = eraTotals.get(era.slug) ?? 0;
      grandWorldTotal += total;
      console.log(`   • ${era.name}: ${total} mốc`);
    }

    console.log('\n=== TỔNG KẾT ===');
    console.log(
      `step1NewCreated=${step1NewCreated}, step2Moved=${step2Moved}, step2DeletedDup=${step2DeletedDup}, step3NodesAdded=${step3NodesAdded}, step3LinksAdded=${step3LinksAdded}, grandWorldTotal=${grandWorldTotal}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('Lỗi restructure-world-timelines-58:', err);
  process.exit(1);
});
