/**
 * Script idempotent khởi tạo nhánh thứ 3: `Lịch sử Địa phương Việt Nam` (#200–#243).
 *   - 1 gốc (`#200` lich-su-dia-phuong, PUBLISHED)
 *   - 6 vùng (`#201–#206`, PUBLISHED) + 6 bài Tổng quan lịch sử vùng mới (0 AI, startYear=null)
 *   - 34 tỉnh/thành sau sáp nhập 2025 (`#210–#243`): 14 PUBLISHED, 20 DRAFT
 *   - Mốc biên niên cho 14 tỉnh PUBLISHED: kết hợp mốc xương sống chuẩn sử liệu (8 loại mốc)
 *     + liên kết N-N (`TimelineNodeArticle`) từ kho 5.025 bài Sử Việt Nam có sẵn.
 *   - KHÔNG sửa `Article.topicId` của các bài Sử Việt Nam / Thế giới cũ.
 *   - KHÔNG gọi AI.
 *
 * Cách chạy từ `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/seed-local-history.ts --dry-run
 *   npx ts-node --transpile-only prisma/seeds/seed-local-history.ts
 */
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { ContentStatus, PrismaClient } from '@prisma/client';
import {
  LOCAL_HISTORY_ROOT,
  LOCAL_PROVINCE_SPECS,
  LOCAL_REGION_SPECS,
  PUBLISHED_PROVINCE_SPECS,
} from './local-history/local-history-structure.config';
import { LOCAL_CURATED_NODES } from './local-history/local-history-curated-nodes';
import { REGIONAL_OVERVIEW_ARTICLES } from './local-history/regional-overview-articles';
import {
  DEPRECATED_LOCAL_ARTICLE_SLUGS,
  DEPRECATED_LOCAL_CATEGORY_SLUGS,
  LOCAL_CULTURE_CHILD_CATEGORIES,
  PROVINCE_SHOWCASE_ARTICLES,
} from './local-history/province-showcase-articles';
import {
  selectAdditionalCorpusArticlesForProvince,
  validateLocalHistoryStructure,
  type LocalMatchableArticle,
} from './local-history/local-history-matcher.util';
import { sortTimelineNodesChronologically } from './timeline-corpus-expander.util';
import { normalizeTimelineNodeSchedule } from './timeline-date-normalizer.util';

const DRY_RUN_FLAG = '--dry-run';
const VN_ROOT_SLUG = 'lich-su-viet-nam';
const TX_TIMEOUT_MS = 30000;

interface TopicTreeRow {
  readonly id: string;
  readonly slug: string;
  readonly parentId: string | null;
}

function collectSubtreeTopicIds(
  topics: readonly TopicTreeRow[],
  rootSlug: string,
): Set<string> {
  const root = topics.find((t) => t.slug === rootSlug);
  if (!root) {
    throw new Error(`Không tìm thấy topic gốc "${rootSlug}".`);
  }
  const result = new Set<string>([root.id]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const topic of topics) {
      if (topic.parentId && result.has(topic.parentId) && !result.has(topic.id)) {
        result.add(topic.id);
        expanded = true;
      }
    }
  }
  return result;
}

function buildRootCategorySlugMap(
  categories: readonly { id: string; slug: string; parentId: string | null }[],
): Map<string, string> {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const result = new Map<string, string>();
  for (const cat of categories) {
    let cur = cat;
    const seen = new Set<string>();
    while (cur.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parentId)!;
    }
    result.set(cat.id, cur.slug);
  }
  return result;
}

async function upsertTopicAndTimeline(
  prisma: PrismaClient,
  spec: {
    slug: string;
    name: string;
    eyebrow: string;
    description: string;
    displayOrder: number;
    status: ContentStatus;
    parentId: string | null;
  },
): Promise<{ topicId: string; timelineId: string }> {
  const topic = await prisma.topic.upsert({
    where: { slug: spec.slug },
    update: {
      name: spec.name,
      eyebrow: spec.eyebrow,
      description: spec.description,
      displayOrder: spec.displayOrder,
      parentId: spec.parentId,
      status: spec.status,
    },
    create: {
      id: randomUUID(),
      slug: spec.slug,
      name: spec.name,
      eyebrow: spec.eyebrow,
      description: spec.description,
      displayOrder: spec.displayOrder,
      parentId: spec.parentId,
      status: spec.status,
    },
    select: { id: true },
  });

  const existingTimeline = await prisma.timeline.findFirst({
    where: { OR: [{ slug: spec.slug }, { topicId: topic.id }] },
    select: { id: true },
  });

  if (existingTimeline) {
    const updated = await prisma.timeline.update({
      where: { id: existingTimeline.id },
      data: {
        topicId: topic.id,
        slug: spec.slug,
        title: spec.name,
        description: spec.description,
        displayOrder: spec.displayOrder,
        status: spec.status,
      },
      select: { id: true },
    });
    return { topicId: topic.id, timelineId: updated.id };
  }

  const created = await prisma.timeline.create({
    data: {
      id: randomUUID(),
      topicId: topic.id,
      slug: spec.slug,
      title: spec.name,
      description: spec.description,
      displayOrder: spec.displayOrder,
      status: spec.status,
    },
    select: { id: true },
  });
  return { topicId: topic.id, timelineId: created.id };
}

async function run(): Promise<void> {
  const isDryRun = process.argv.includes(DRY_RUN_FLAG);
  const structureCheck = validateLocalHistoryStructure();
  if (!structureCheck.valid) {
    throw new Error(`Cấu trúc Lịch sử địa phương lỗi: ${structureCheck.errors.join(' | ')}`);
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Thiếu biến môi trường DATABASE_URL.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    console.log(
      `[seed-local-history] Mode: ${isDryRun ? 'DRY-RUN' : 'APPLY'} | Cấu trúc: ${structureCheck.stats.totalBranches} nhánh (1 gốc + ${structureCheck.stats.regionCount} vùng + ${structureCheck.stats.publishedProvinceCount} PUBLISHED + ${structureCheck.stats.draftProvinceCount} DRAFT)`,
    );

    const [allTopics, allCategories, authorUser] = await Promise.all([
      prisma.topic.findMany({ select: { id: true, slug: true, parentId: true } }),
      prisma.category.findMany({ select: { id: true, slug: true, parentId: true } }),
      prisma.authUser.findFirst({
        where: { role: { in: ['ADMIN', 'SUPERADMIN', 'MODERATOR'] } },
        select: { id: true, email: true },
      }),
    ]);

    if (!authorUser) {
      throw new Error('Không tìm thấy tài khoản Staff/Admin để gắn tác giả bài tổng quan vùng.');
    }

    const vnTopicIds = collectSubtreeTopicIds(allTopics, VN_ROOT_SLUG);
    const rootCategorySlugByCatId = buildRootCategorySlugMap(allCategories);
    const categoryIdBySlug = new Map(allCategories.map((c) => [c.slug, c.id]));

    const vnArticlesRaw = await prisma.article.findMany({
      where: {
        status: ContentStatus.PUBLISHED,
        topicId: { in: [...vnTopicIds] },
      },
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        startYear: true,
        endYear: true,
        dateText: true,
        coverImageUrl: true,
        categoryId: true,
      },
    });

    const vnArticlesBySlug = new Map(vnArticlesRaw.map((a) => [a.slug, a]));
    const vnCandidates: LocalMatchableArticle[] = vnArticlesRaw.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      summary: a.summary,
      startYear: a.startYear,
      endYear: a.endYear,
      dateText: a.dateText,
      coverImageUrl: a.coverImageUrl,
      rootCategorySlug: a.categoryId ? (rootCategorySlugByCatId.get(a.categoryId) ?? 'su-kien') : 'su-kien',
    }));

    console.log(`Kho bài Sử Việt Nam sẵn sàng ghép N-N: ${vnCandidates.length} bài.`);

    // Compute plan per published province
    const provincePlans = PUBLISHED_PROVINCE_SPECS.map((prov) => {
      const curated = LOCAL_CURATED_NODES.filter((n) => n.provinceSlug === prov.slug);
      const curatedTitles = curated.map((n) => n.title);
      const additionalBudget = Math.max(0, prov.targetExpandedNodes - curated.length);
      const extraArticles = selectAdditionalCorpusArticlesForProvince(
        vnCandidates,
        prov,
        curatedTitles,
        additionalBudget,
      );
      return {
        prov,
        curated,
        extraArticles,
        totalPlannedNodes: curated.length + extraArticles.length,
      };
    });

    console.log('\n--- Kế hoạch mốc 14 tỉnh/thành PUBLISHED ---');
    let grandTotalPlanned = 0;
    for (const plan of provincePlans) {
      grandTotalPlanned += plan.totalPlannedNodes;
      console.log(
        `  #${plan.prov.displayOrder} ${plan.prov.name.padEnd(18)} | curated=${String(plan.curated.length).padStart(2)} | +corpus=${String(plan.extraArticles.length).padStart(2)} | tổng=${String(plan.totalPlannedNodes).padStart(2)}`,
      );
    }
    console.log(`Tổng số mốc dự kiến cho 14 tỉnh PUBLISHED: ${grandTotalPlanned}`);

    if (isDryRun) {
      console.log('\n[DRY-RUN] Không ghi DB. Chạy bỏ --dry-run để áp dụng.');
      return;
    }

    // 1. Upsert Root (#200)
    const rootIds = await upsertTopicAndTimeline(prisma, {
      ...LOCAL_HISTORY_ROOT,
      parentId: null,
    });

    // 2. Upsert duy nhất 1 chuyên mục con mới đúng chuẩn Sử học (`di-san-unesco`) dưới `van-hoa-khao-co`
    for (const catSpec of LOCAL_CULTURE_CHILD_CATEGORIES) {
      const parentId = categoryIdBySlug.get(catSpec.parentSlug);
      if (!parentId) {
        throw new Error(`Không tìm thấy chuyên mục cha "${catSpec.parentSlug}".`);
      }
      const upsertedCat = await prisma.category.upsert({
        where: { slug: catSpec.slug },
        update: {
          parentId,
          name: catSpec.name,
          description: catSpec.description,
          icon: catSpec.icon,
          displayOrder: catSpec.displayOrder,
          isActive: true,
        },
        create: {
          id: randomUUID(),
          slug: catSpec.slug,
          parentId,
          name: catSpec.name,
          description: catSpec.description,
          icon: catSpec.icon,
          displayOrder: catSpec.displayOrder,
          isActive: true,
        },
        select: { id: true },
      });
      categoryIdBySlug.set(catSpec.slug, upsertedCat.id);
    }

    // 3. Upsert 6 Regions (#201-#206) + 6 Regional Overview Articles
    const regionTopicIdBySlug = new Map<string, string>();
    const overviewArticleIdByRegionSlug = new Map<string, string>();

    for (const region of LOCAL_REGION_SPECS) {
      const ids = await upsertTopicAndTimeline(prisma, {
        ...region,
        parentId: rootIds.topicId,
      });
      regionTopicIdBySlug.set(region.slug, ids.topicId);
    }

    for (const articleSeed of REGIONAL_OVERVIEW_ARTICLES) {
      const topicId = regionTopicIdBySlug.get(articleSeed.regionSlug);
      const categoryId =
        categoryIdBySlug.get(articleSeed.categorySlug) ??
        categoryIdBySlug.get('to-chuc-xa-hoi') ??
        allCategories[0]?.id;
      if (!topicId || !categoryId) {
        throw new Error(`Thiếu topic/category cho bài tổng quan: ${articleSeed.slug}`);
      }

      const upserted = await prisma.article.upsert({
        where: { slug: articleSeed.slug },
        update: {
          title: articleSeed.title,
          summary: articleSeed.summary,
          categoryId,
          topicId,
          coverImageUrl: articleSeed.coverImageUrl,
          coverCaption: articleSeed.coverCaption,
          contentBlocks: articleSeed.contentBlocks as unknown as object,
          metadata: articleSeed.metadata as unknown as object,
          startYear: null,
          endYear: null,
          dateText: null,
          isFeatured: true,
          status: ContentStatus.PUBLISHED,
        },
        create: {
          id: randomUUID(),
          slug: articleSeed.slug,
          title: articleSeed.title,
          summary: articleSeed.summary,
          categoryId,
          topicId,
          coverImageUrl: articleSeed.coverImageUrl,
          coverCaption: articleSeed.coverCaption,
          contentBlocks: articleSeed.contentBlocks as unknown as object,
          metadata: articleSeed.metadata as unknown as object,
          startYear: null,
          endYear: null,
          dateText: null,
          isFeatured: true,
          status: ContentStatus.PUBLISHED,
          createdBy: authorUser.id,
          approvedBy: authorUser.id,
          publishedAt: new Date(),
        },
        select: { id: true },
      });
      overviewArticleIdByRegionSlug.set(articleSeed.regionSlug, upserted.id);
    }

    // 4. Upsert all 34 Provinces (#210-#243)
    const provinceTopicIdBySlug = new Map<string, string>();
    const provinceTimelineIdBySlug = new Map<string, string>();
    for (const prov of LOCAL_PROVINCE_SPECS) {
      const parentId = regionTopicIdBySlug.get(prov.regionSlug)!;
      const ids = await upsertTopicAndTimeline(prisma, {
        slug: prov.slug,
        name: prov.name,
        eyebrow: prov.eyebrow,
        description: prov.description,
        displayOrder: prov.displayOrder,
        status: prov.status,
        parentId,
      });
      provinceTopicIdBySlug.set(prov.slug, ids.topicId);
      provinceTimelineIdBySlug.set(prov.slug, ids.timelineId);
    }

    // 5. Upsert 9 showcase articles attached directly to 3 representative provinces (Bắc–Trung–Nam)
    const showcaseArticleBySlug = new Map<
      string,
      { id: string; coverImageUrl: string | null }
    >();
    for (const seed of PROVINCE_SHOWCASE_ARTICLES) {
      const topicId = provinceTopicIdBySlug.get(seed.provinceSlug);
      const categoryId = categoryIdBySlug.get(seed.categorySlug);
      if (!topicId || !categoryId) {
        throw new Error(`Thiếu topic/category cho bài mẫu tỉnh: ${seed.slug}`);
      }
      const upserted = await prisma.article.upsert({
        where: { slug: seed.slug },
        update: {
          title: seed.title,
          summary: seed.summary,
          categoryId,
          topicId,
          coverImageUrl: seed.coverImageUrl,
          coverCaption: seed.coverCaption,
          contentBlocks: seed.contentBlocks as unknown as object,
          metadata: seed.metadata as unknown as object,
          startYear: seed.startYear,
          endYear: seed.endYear,
          dateText: seed.dateText,
          isFeatured: true,
          status: ContentStatus.PUBLISHED,
        },
        create: {
          id: randomUUID(),
          slug: seed.slug,
          title: seed.title,
          summary: seed.summary,
          categoryId,
          topicId,
          coverImageUrl: seed.coverImageUrl,
          coverCaption: seed.coverCaption,
          contentBlocks: seed.contentBlocks as unknown as object,
          metadata: seed.metadata as unknown as object,
          startYear: seed.startYear,
          endYear: seed.endYear,
          dateText: seed.dateText,
          isFeatured: true,
          status: ContentStatus.PUBLISHED,
          createdBy: authorUser.id,
          approvedBy: authorUser.id,
          publishedAt: new Date(),
        },
        select: { id: true, coverImageUrl: true },
      });
      showcaseArticleBySlug.set(seed.slug, upserted);
    }

    // 5b. Dọn sạch các bài/chuyên mục ngoài phạm vi Sử học từ lần seed trước (nếu có)
    await prisma.article.deleteMany({
      where: { slug: { in: [...DEPRECATED_LOCAL_ARTICLE_SLUGS] } },
    });
    for (const oldCatSlug of DEPRECATED_LOCAL_CATEGORY_SLUGS) {
      const oldCat = await prisma.category.findUnique({
        where: { slug: oldCatSlug },
        select: { id: true, _count: { select: { articles: true } } },
      });
      if (oldCat && oldCat._count.articles === 0) {
        await prisma.category.delete({ where: { id: oldCat.id } });
        categoryIdBySlug.delete(oldCatSlug);
      }
    }

    // 6. Sync nodes idempotently for 14 PUBLISHED provinces
    for (const plan of provincePlans) {
      const timelineId = provinceTimelineIdBySlug.get(plan.prov.slug)!;
      const regionOverviewArticleId = overviewArticleIdByRegionSlug.get(plan.prov.regionSlug)!;

      const nodeDrafts: Array<{
        id: string;
        title: string;
        description: string;
        year: number;
        month: number | null;
        day: number | null;
        endYear: number | null;
        dateText: string | null;
        imageUrl: string | null;
        linkedArticleIds: string[];
      }> = [];

      for (const c of plan.curated) {
        const month = c.month ?? null;
        const day = c.day ?? null;
        const normalized = normalizeTimelineNodeSchedule({
          year: c.year,
          month,
          day,
          endYear: c.endYear ?? null,
          dateText: c.dateText ?? null,
        });
        const preferredIds = (c.preferredArticleSlugs ?? [])
          .map(
            (slug) =>
              showcaseArticleBySlug.get(slug)?.id ??
              vnArticlesBySlug.get(slug)?.id,
          )
          .filter((id): id is string => Boolean(id));
        const linkedIds = preferredIds.length > 0 ? preferredIds : [regionOverviewArticleId];
        const coverImage =
          (c.preferredArticleSlugs ?? [])
            .map(
              (slug) =>
                showcaseArticleBySlug.get(slug)?.coverImageUrl ??
                vnArticlesBySlug.get(slug)?.coverImageUrl,
            )
            .find((url): url is string => Boolean(url)) ?? null;

        nodeDrafts.push({
          id: randomUUID(),
          title: c.title,
          description: c.description,
          year: normalized.year ?? c.year,
          month,
          day,
          endYear: normalized.endYear,
          dateText: normalized.dateText,
          imageUrl: coverImage,
          linkedArticleIds: linkedIds,
        });
      }

      for (const a of plan.extraArticles) {
        const normalized = normalizeTimelineNodeSchedule({
          year: a.startYear,
          month: null,
          day: null,
          endYear: a.endYear,
          dateText: a.dateText,
        });
        if (!normalized.year || normalized.year === 0) continue;
        nodeDrafts.push({
          id: randomUUID(),
          title: a.title,
          description: a.summary ?? a.title,
          year: normalized.year,
          month: null,
          day: null,
          endYear: normalized.endYear,
          dateText: normalized.dateText,
          imageUrl: a.coverImageUrl,
          linkedArticleIds: [a.id],
        });
      }

      const sortedKeys = sortTimelineNodesChronologically(nodeDrafts);
      const draftById = new Map(nodeDrafts.map((d) => [d.id, d]));
      const sortedDrafts = sortedKeys.map((k) => draftById.get(k.id)!);

      await prisma.$transaction(
        async (tx) => {
          await tx.timelineNode.deleteMany({ where: { timelineId } });
          for (let idx = 0; idx < sortedDrafts.length; idx += 1) {
            const draft = sortedDrafts[idx];
            const nodeId = randomUUID();
            await tx.timelineNode.create({
              data: {
                id: nodeId,
                timelineId,
                title: draft.title,
                description: draft.description,
                imageUrl: draft.imageUrl,
                dateText: draft.dateText,
                year: draft.year,
                month: draft.month,
                day: draft.day,
                endYear: draft.endYear,
                displayOrder: idx,
              },
            });
            const uniqueArticleIds = [...new Set(draft.linkedArticleIds)];
            await tx.timelineNodeArticle.createMany({
              data: uniqueArticleIds.map((articleId, linkOrder) => ({
                nodeId,
                articleId,
                displayOrder: linkOrder,
              })),
              skipDuplicates: true,
            });
          }
        },
        { timeout: TX_TIMEOUT_MS },
      );
    }

    // 7. Final DB quality audit
    const localTopicIds = [
      rootIds.topicId,
      ...regionTopicIdBySlug.values(),
      ...provinceTopicIdBySlug.values(),
    ];
    const [
      totalTimelines,
      totalNodes,
      nullYear,
      zeroYear,
      emptyArticles,
      localPublishedTimelines,
      directLocalArticles,
    ] = await Promise.all([
      prisma.timeline.count(),
      prisma.timelineNode.count(),
      prisma.timelineNode.count({ where: { year: null } }),
      prisma.timelineNode.count({ where: { year: 0 } }),
      prisma.timelineNode.count({ where: { articles: { none: {} } } }),
      prisma.timeline.count({
        where: { displayOrder: { gte: 200, lte: 243 }, status: ContentStatus.PUBLISHED },
      }),
      prisma.article.count({ where: { topicId: { in: localTopicIds } } }),
    ]);

    console.log('\n=== HOÀN TẤT SEED LỊCH SỬ ĐỊA PHƯƠNG ===');
    console.log(
      `Toàn DB: ${totalTimelines} timelines · ${totalNodes} nodes | Local PUBLISHED (gốc+vùng+tỉnh): ${localPublishedTimelines}/21 | Bài gắn trực tiếp #200-#243: ${directLocalArticles}`,
    );
    console.log(
      `Chất lượng: nullYear=${nullYear}, zeroYear=${zeroYear}, emptyArticles=${emptyArticles}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((err) => {
  console.error('[seed-local-history] ERROR:', err);
  process.exit(1);
});
