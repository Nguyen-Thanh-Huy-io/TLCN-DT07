/**
 * Seed trọn gói 40 bài viết flagship Lịch sử Việt Nam (KHÔNG dùng Vertex AI)
 * và tái cấu trúc niên biểu xương sống cho toàn bộ 32 giai đoạn Lịch sử Việt Nam
 * (Tiền sử → 2025). Tuyệt đối không động vào các giai đoạn Lịch sử Thế giới.
 *
 * Chạy trên local DB:
 *   cd backend; npx ts-node --transpile-only prisma/seeds/seed-vn-timeline-flagship.ts
 */
import 'dotenv/config';
import { PrismaClient, ContentStatus, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { FlagshipArticleInput } from './vn-timeline/block-builders';
import { getPilotFlagshipArticles } from './vn-timeline/articles-pilot-3';
import { getPart1Articles } from './vn-timeline/articles-part-1-prehistory-to-ly';
import { getPart2Articles } from './vn-timeline/articles-part-2-ly-tran-le';
import { getPart3Articles } from './vn-timeline/articles-part-3-nguyen-to-1950';
import { getPart4Articles } from './vn-timeline/articles-part-4-1954-to-1977';
import { getPart5Articles } from './vn-timeline/articles-part-5-1977-to-2025';
import { VN_CURATED_TIMELINES } from './vn-timeline/vn-timeline-curated';

const MIN_WORDS_PER_ARTICLE = 1800;
const MIN_GALLERY_IMAGES = 4;

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

function stripHtml(raw: string): string {
  return String(raw || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function collectBlockText(block: unknown, out: string[]): void {
  if (!block || typeof block !== 'object') return;
  const b = block as Record<string, unknown>;
  const push = (v: unknown) => {
    if (typeof v === 'string' && v.trim()) out.push(stripHtml(v));
  };
  switch (b.type) {
    case 'HEADING':
      push(b.text);
      break;
    case 'TEXT':
      push(b.content);
      break;
    case 'CALLOUT':
      push(b.title);
      push(b.content);
      break;
    case 'QUOTE':
      push(b.quoteText);
      push(b.author);
      push(b.sourceContext);
      break;
    case 'CHARACTER':
      push(b.name);
      push(b.role);
      push(b.summary);
      push(b.detailContent);
      break;
    case 'IMAGE':
      push(b.galleryTitle);
      push(b.caption);
      for (const it of (b.mediaItems as Array<Record<string, unknown>> | undefined) ?? []) {
        push(it.title);
        push(it.caption);
      }
      break;
    case 'TIMELINE':
      push(b.title);
      push(b.subtitle);
      for (const n of (b.nodes as Array<Record<string, unknown>> | undefined) ?? []) {
        push(n.title);
        push(n.description);
        push(n.locationName);
        push(n.role);
        push(n.detailContent);
      }
      break;
    case 'COMPARISON_TABLE':
      push(b.title);
      push(b.colAName);
      push(b.colBName);
      for (const r of (b.rows as Array<Record<string, unknown>> | undefined) ?? []) {
        push(r.criteria);
        push(r.colA);
        push(r.colB);
        push(r.note);
      }
      break;
    case 'FAQ':
      push(b.title);
      for (const it of (b.items as Array<Record<string, unknown>> | undefined) ?? []) {
        push(it.question);
        push(it.answer);
      }
      break;
    case 'QUIZ':
      push(b.question);
      push(b.explanation);
      for (const o of (b.options as Array<Record<string, unknown>> | undefined) ?? []) {
        push(o.text);
      }
      break;
    case 'SECTION_ROW':
      for (const col of (b.columns as Array<Record<string, unknown>> | undefined) ?? []) {
        for (const inner of (col.blocks as unknown[] | undefined) ?? []) {
          collectBlockText(inner, out);
        }
      }
      break;
    default:
      break;
  }
}

function findMaxGalleryCount(blocks: unknown[]): number {
  let max = 0;
  for (const raw of blocks) {
    if (!raw || typeof raw !== 'object') continue;
    const b = raw as Record<string, unknown>;
    if (b.type === 'IMAGE' && Array.isArray(b.mediaItems)) {
      max = Math.max(max, b.mediaItems.length);
    } else if (b.type === 'SECTION_ROW' && Array.isArray(b.columns)) {
      for (const col of b.columns as Array<Record<string, unknown>>) {
        if (Array.isArray(col.blocks)) {
          max = Math.max(max, findMaxGalleryCount(col.blocks));
        }
      }
    }
  }
  return max;
}

function validateArticles(articles: FlagshipArticleInput[]): void {
  console.log(`=== 0. Kiểm tra chất lượng ${articles.length} bài flagship trước khi ghi DB ===`);
  const seenSlugs = new Set<string>();
  const errors: string[] = [];

  for (const a of articles) {
    if (seenSlugs.has(a.slug)) errors.push(`Trùng slug: ${a.slug}`);
    seenSlugs.add(a.slug);

    const texts: string[] = [];
    for (const block of a.contentBlocks) collectBlockText(block, texts);
    const words = texts.join(' ').split(/\s+/).filter(Boolean).length;
    const rawJson = JSON.stringify(a.contentBlocks);
    const mdHits = rawJson.match(/\*\*[^*]+\*\*/g) ?? [];
    const bulletHits = rawJson.match(/•\s/g) ?? [];
    const maxGallery = findMaxGalleryCount(a.contentBlocks);

    if (words < MIN_WORDS_PER_ARTICLE) {
      errors.push(`${a.slug}: chỉ có ${words} từ (< ${MIN_WORDS_PER_ARTICLE})`);
    }
    if (mdHits.length > 0) {
      errors.push(`${a.slug}: còn ${mdHits.length} lỗi Markdown **...**`);
    }
    if (bulletHits.length > 0) {
      errors.push(`${a.slug}: còn ${bulletHits.length} ký tự bullet • thô`);
    }
    if (maxGallery < MIN_GALLERY_IMAGES) {
      errors.push(`${a.slug}: BST ảnh chỉ có ${maxGallery} ảnh (< ${MIN_GALLERY_IMAGES})`);
    }
    if (!a.coverImageUrl || !a.coverImageUrl.startsWith('https://')) {
      errors.push(`${a.slug}: thiếu coverImageUrl hợp lệ`);
    }
    if (!Array.isArray(a.metadata.sources) || a.metadata.sources.length < 2) {
      errors.push(`${a.slug}: thiếu nguồn tham khảo (>= 2)`);
    }
    console.log(
      `  [CHK] ${a.slug.padEnd(56)} | ${String(words).padStart(4)} từ | gallery=${maxGallery} | blocks=${a.contentBlocks.length}`,
    );
  }

  if (errors.length > 0) {
    throw new Error(`Phát hiện ${errors.length} lỗi kiểm định trước khi seed:\n - ${errors.join('\n - ')}`);
  }
  console.log(`  => ĐẠT 100% (${articles.length}/${articles.length} bài)\n`);
}

async function main() {
  const articles: FlagshipArticleInput[] = [
    ...getPilotFlagshipArticles(),
    ...getPart1Articles(),
    ...getPart2Articles(),
    ...getPart3Articles(),
    ...getPart4Articles(),
    ...getPart5Articles(),
  ];

  validateArticles(articles);

  const [editor, reviewer, allCategories, allTopics] = await Promise.all([
    prisma.authUser.findUnique({ where: { email: 'editor@hisgo.edu.vn' }, select: { id: true } }),
    prisma.authUser.findUnique({ where: { email: 'reviewer@hisgo.edu.vn' }, select: { id: true } }),
    prisma.category.findMany({ select: { id: true, slug: true } }),
    prisma.topic.findMany({ select: { id: true, slug: true } }),
  ]);

  const catBySlug = new Map(allCategories.map((c) => [c.slug, c.id]));
  const topicBySlug = new Map(allTopics.map((t) => [t.slug, t.id]));

  console.log(`=== 1. Upsert ${articles.length} bài viết flagship ===`);
  for (const a of articles) {
    const categoryId = catBySlug.get(a.categorySlug);
    const topicId = topicBySlug.get(a.topicSlug);
    if (!categoryId) throw new Error(`Không tìm thấy category slug: ${a.categorySlug} (${a.slug})`);
    if (!topicId) throw new Error(`Không tìm thấy topic slug: ${a.topicSlug} (${a.slug})`);

    await prisma.article.upsert({
      where: { slug: a.slug },
      update: {
        title: a.title,
        summary: a.summary,
        categoryId,
        topicId,
        coverImageUrl: a.coverImageUrl,
        coverCaption: a.coverCaption,
        contentBlocks: a.contentBlocks as unknown as Prisma.InputJsonValue,
        metadata: a.metadata as unknown as Prisma.InputJsonValue,
        dateText: a.dateText,
        startYear: a.startYear,
        endYear: a.endYear,
        isFeatured: a.isFeatured,
        status: ContentStatus.PUBLISHED,
        createdBy: editor?.id ?? null,
        approvedBy: reviewer?.id ?? null,
      },
      create: {
        slug: a.slug,
        title: a.title,
        summary: a.summary,
        categoryId,
        topicId,
        coverImageUrl: a.coverImageUrl,
        coverCaption: a.coverCaption,
        contentBlocks: a.contentBlocks as unknown as Prisma.InputJsonValue,
        metadata: a.metadata as unknown as Prisma.InputJsonValue,
        dateText: a.dateText,
        startYear: a.startYear,
        endYear: a.endYear,
        isFeatured: a.isFeatured,
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date(),
        createdBy: editor?.id ?? null,
        approvedBy: reviewer?.id ?? null,
      },
    });
  }
  console.log(`  => Đã upsert thành công ${articles.length} bài PUBLISHED!\n`);

  console.log(`=== 2. Cập nhật ${VN_CURATED_TIMELINES.length} giai đoạn Timeline Lịch sử Việt Nam ===`);
  let totalNodes = 0;
  let totalLinks = 0;

  for (const tlSpec of VN_CURATED_TIMELINES) {
    const timeline = await prisma.timeline.findUnique({
      where: { slug: tlSpec.timelineSlug },
      select: { id: true, topicId: true, title: true, displayOrder: true },
    });
    if (!timeline) {
      throw new Error(`Không tìm thấy Timeline: ${tlSpec.timelineSlug}`);
    }
    if (timeline.displayOrder >= 100) {
      throw new Error(`Từ chối ghi đè timeline Lịch sử Thế giới: ${tlSpec.timelineSlug}`);
    }

    if (tlSpec.newTitle) {
      await prisma.timeline.update({
        where: { id: timeline.id },
        data: { title: tlSpec.newTitle },
      });
      if (timeline.topicId) {
        await prisma.topic.update({
          where: { id: timeline.topicId },
          data: { name: tlSpec.newTitle },
        });
      }
    }

    const resolvedNodes: Array<{
      spec: (typeof tlSpec.nodes)[number];
      articleIds: string[];
      imageUrl: string | null;
    }> = [];

    for (const nodeSpec of tlSpec.nodes) {
      const matched = nodeSpec.preferredSlugs.length
        ? await prisma.article.findMany({
            where: { slug: { in: nodeSpec.preferredSlugs }, status: ContentStatus.PUBLISHED },
            select: { id: true, slug: true, coverImageUrl: true },
          })
        : [];

      const ordered = nodeSpec.preferredSlugs
        .map((s) => matched.find((m) => m.slug === s))
        .filter((x): x is { id: string; slug: string; coverImageUrl: string | null } => Boolean(x));

      if (ordered.length === 0 && nodeSpec.fallbackKeywords?.length) {
        for (const kw of nodeSpec.fallbackKeywords) {
          const hit =
            (timeline.topicId
              ? await prisma.article.findFirst({
                  where: {
                    topicId: timeline.topicId,
                    status: ContentStatus.PUBLISHED,
                    title: { contains: kw, mode: 'insensitive' },
                  },
                  select: { id: true, slug: true, coverImageUrl: true },
                })
              : null) ??
            (await prisma.article.findFirst({
              where: {
                status: ContentStatus.PUBLISHED,
                title: { contains: kw, mode: 'insensitive' },
              },
              select: { id: true, slug: true, coverImageUrl: true },
            }));
          if (hit && !ordered.some((o) => o.id === hit.id)) {
            ordered.push(hit);
            break;
          }
        }
      }

      if (ordered.length === 0 && timeline.topicId) {
        const lastResort = await prisma.article.findFirst({
          where: { topicId: timeline.topicId, status: ContentStatus.PUBLISHED },
          orderBy: { isFeatured: 'desc' },
          select: { id: true, slug: true, coverImageUrl: true },
        });
        if (lastResort) ordered.push(lastResort);
      }

      if (ordered.length === 0) {
        throw new Error(`Timeline ${tlSpec.timelineSlug} / mốc "${nodeSpec.title}" không tìm thấy bài viết nào!`);
      }

      resolvedNodes.push({
        spec: nodeSpec,
        articleIds: ordered.slice(0, 3).map((x) => x.id),
        imageUrl: ordered.find((x) => x.coverImageUrl)?.coverImageUrl ?? null,
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.timelineNode.deleteMany({ where: { timelineId: timeline.id } });
      for (let i = 0; i < resolvedNodes.length; i++) {
        const { spec, articleIds, imageUrl } = resolvedNodes[i];
        const created = await tx.timelineNode.create({
          data: {
            timelineId: timeline.id,
            title: spec.title,
            description: spec.description,
            imageUrl,
            dateText: spec.dateText,
            year: spec.year,
            endYear: spec.endYear ?? null,
            displayOrder: i + 1,
          },
          select: { id: true },
        });
        for (let j = 0; j < articleIds.length; j++) {
          await tx.timelineNodeArticle.create({
            data: {
              nodeId: created.id,
              articleId: articleIds[j],
              displayOrder: j + 1,
            },
          });
        }
      }
    });

    const linkCount = resolvedNodes.reduce((s, n) => s + n.articleIds.length, 0);
    totalNodes += resolvedNodes.length;
    totalLinks += linkCount;
    console.log(`  [TL] ${tlSpec.timelineSlug.padEnd(40)} | ${resolvedNodes.length} mốc | ${linkCount} liên kết bài`);
  }

  console.log(`\nDONE: ${articles.length} bài flagship PUBLISHED + ${VN_CURATED_TIMELINES.length} timeline VN (${totalNodes} mốc, ${totalLinks} liên kết)!`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
