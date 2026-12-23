/**
 * Script idempotent chuẩn hóa cây Chủ đề gốc HISGO về đúng 2 nhánh:
 *   1. Lịch sử Việt Nam (`lich-su-viet-nam`)
 *      - Lịch sử Cổ đại & Trung đại (`lich-su-co-trung-dai`)
 *      - Lịch sử Cận đại & Hiện đại (`lich-su-can-hien-dai`)
 *      - Di sản Văn hóa & Kiến trúc Dân tộc (`di-san-van-hoa-viet-nam`)
 *   2. Lịch sử & Văn minh Thế giới (`lich-su-the-gioi`)
 *
 * Gộp 3 chủ đề gốc trùng lặp từ curriculum-v1.seed.ts vào đúng chủ đề thời kỳ sẵn có:
 *   - `thoi-ky-dung-nuoc` -> `thoi-dung-nuoc`
 *   - `nghin-nam-bac-thuoc-dau-tranh` -> `bac-thuoc`
 *   - `thoi-ky-ly-tran` -> `trieu-dai-nha-tran`
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/seeds/reorganize-vn-topics.ts
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';

const VN_ROOT_SLUG = 'lich-su-viet-nam';
const HERITAGE_TOPIC_SLUG = 'di-san-van-hoa-viet-nam';
const MIN_HERITAGE_DISPLAY_ORDER = 3;

interface TopicMergeMapping {
  readonly sourceSlug: string;
  readonly targetSlug: string;
}

const MERGE_MAPPINGS: readonly TopicMergeMapping[] = [
  { sourceSlug: 'thoi-ky-dung-nuoc', targetSlug: 'thoi-dung-nuoc' },
  { sourceSlug: 'nghin-nam-bac-thuoc-dau-tranh', targetSlug: 'bac-thuoc' },
  { sourceSlug: 'thoi-ky-ly-tran', targetSlug: 'trieu-dai-nha-tran' },
];

interface ContentTotals {
  readonly lessons: number;
  readonly articles: number;
  readonly quizzes: number;
  readonly questions: number;
  readonly timelines: number;
}

async function getContentTotals(prisma: PrismaClient): Promise<ContentTotals> {
  const [lessons, articles, quizzes, questions, timelines] = await Promise.all([
    prisma.lesson.count(),
    prisma.article.count(),
    prisma.quiz.count(),
    prisma.question.count(),
    prisma.timeline.count(),
  ]);
  return { lessons, articles, quizzes, questions, timelines };
}

async function mergeTopicIntoTarget(
  tx: Prisma.TransactionClient,
  mapping: TopicMergeMapping,
): Promise<void> {
  const source = await tx.topic.findUnique({
    where: { slug: mapping.sourceSlug },
    include: {
      lessons: { select: { id: true } },
      articles: { select: { id: true } },
      timelines: { select: { id: true, slug: true } },
      children: { select: { id: true } },
      quizzes: { select: { id: true } },
      questions: { select: { id: true } },
    },
  });

  if (!source) {
    console.log(
      `   ℹ️ [${mapping.sourceSlug}] không còn tồn tại (đã gộp trước đó) — bỏ qua.`,
    );
    return;
  }

  const target = await tx.topic.findUnique({
    where: { slug: mapping.targetSlug },
    include: {
      timelines: { select: { id: true, slug: true } },
    },
  });

  if (!target) {
    throw new Error(
      `Không tìm thấy topic đích "${mapping.targetSlug}" để gộp "${mapping.sourceSlug}".`,
    );
  }

  const lessonsMoved = await tx.lesson.updateMany({
    where: { topicId: source.id },
    data: { topicId: target.id },
  });
  const articlesMoved = await tx.article.updateMany({
    where: { topicId: source.id },
    data: { topicId: target.id },
  });
  const childrenMoved = await tx.topic.updateMany({
    where: { parentId: source.id },
    data: { parentId: target.id },
  });

  if (source.timelines.length > 0) {
    if (target.timelines.length > 0) {
      throw new Error(
        `Không thể gộp "${mapping.sourceSlug}" vì cả nguồn (${source.timelines.map((t) => t.slug).join(', ')}) và đích (${target.timelines.map((t) => t.slug).join(', ')}) đều đang có Timeline.`,
      );
    }
    await tx.timeline.updateMany({
      where: { topicId: source.id },
      data: { topicId: target.id },
    });
  }

  for (const quiz of source.quizzes) {
    await tx.quiz.update({
      where: { id: quiz.id },
      data: {
        topics: {
          connect: { id: target.id },
          disconnect: { id: source.id },
        },
      },
    });
  }

  for (const question of source.questions) {
    await tx.question.update({
      where: { id: question.id },
      data: {
        topics: {
          connect: { id: target.id },
          disconnect: { id: source.id },
        },
      },
    });
  }

  const remaining = await tx.topic.findUnique({
    where: { id: source.id },
    include: {
      _count: {
        select: {
          lessons: true,
          articles: true,
          timelines: true,
          children: true,
          quizzes: true,
          questions: true,
        },
      },
    },
  });

  const c = remaining?._count;
  if (
    !c ||
    c.lessons > 0 ||
    c.articles > 0 ||
    c.timelines > 0 ||
    c.children > 0 ||
    c.quizzes > 0 ||
    c.questions > 0
  ) {
    throw new Error(
      `Topic nguồn "${mapping.sourceSlug}" vẫn còn bản ghi liên kết sau khi chuyển: ${JSON.stringify(c)}`,
    );
  }

  await tx.topic.delete({ where: { id: source.id } });
  console.log(
    `   ✅ Đã gộp "${mapping.sourceSlug}" -> "${mapping.targetSlug}" (lessons=${lessonsMoved.count}, articles=${articlesMoved.count}, children=${childrenMoved.count}, timelines=${source.timelines.length}, quizzes=${source.quizzes.length}, questions=${source.questions.length}).`,
  );
}

async function moveHeritageUnderVnRoot(
  tx: Prisma.TransactionClient,
): Promise<void> {
  const [vnRoot, heritage] = await Promise.all([
    tx.topic.findUnique({ where: { slug: VN_ROOT_SLUG }, select: { id: true } }),
    tx.topic.findUnique({
      where: { slug: HERITAGE_TOPIC_SLUG },
      select: { id: true, parentId: true, displayOrder: true },
    }),
  ]);

  if (!vnRoot) {
    throw new Error(`Không tìm thấy topic gốc "${VN_ROOT_SLUG}".`);
  }
  if (!heritage) {
    console.log(`   ℹ️ [${HERITAGE_TOPIC_SLUG}] không tồn tại — bỏ qua.`);
    return;
  }

  if (heritage.parentId === vnRoot.id) {
    console.log(
      `   ℹ️ [${HERITAGE_TOPIC_SLUG}] đã nằm dưới "${VN_ROOT_SLUG}" (displayOrder=${heritage.displayOrder}).`,
    );
    return;
  }

  const siblings = await tx.topic.findMany({
    where: {
      parentId: vnRoot.id,
      id: { not: heritage.id },
    },
    select: { displayOrder: true },
  });
  const maxOrder = siblings.reduce(
    (max, item) => Math.max(max, item.displayOrder),
    0,
  );
  const nextOrder = Math.max(maxOrder + 1, MIN_HERITAGE_DISPLAY_ORDER);

  await tx.topic.update({
    where: { id: heritage.id },
    data: {
      parentId: vnRoot.id,
      displayOrder: nextOrder,
    },
  });
  console.log(
    `   ✅ Đã chuyển "${HERITAGE_TOPIC_SLUG}" làm con của "${VN_ROOT_SLUG}" (displayOrder=${nextOrder}).`,
  );
}

async function main(): Promise<void> {
  const connectionString = (process.env.DATABASE_URL || '').trim();
  if (!connectionString) {
    throw new Error('Thiếu DATABASE_URL trong backend/.env.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const before = await getContentTotals(prisma);
    console.log('📊 Trước khi gộp:', JSON.stringify(before));

    await prisma.$transaction(async (tx) => {
      for (const mapping of MERGE_MAPPINGS) {
        await mergeTopicIntoTarget(tx, mapping);
      }
      await moveHeritageUnderVnRoot(tx);
    });

    const after = await getContentTotals(prisma);
    console.log('📊 Sau khi gộp:  ', JSON.stringify(after));

    if (
      before.lessons !== after.lessons ||
      before.articles !== after.articles ||
      before.quizzes !== after.quizzes ||
      before.questions !== after.questions ||
      before.timelines !== after.timelines
    ) {
      throw new Error(
        `Phát hiện lệch số lượng bản ghi! Trước=${JSON.stringify(before)} Sau=${JSON.stringify(after)}`,
      );
    }

    const roots = await prisma.topic.findMany({
      where: { parentId: null },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      select: {
        slug: true,
        name: true,
        _count: { select: { children: true } },
      },
    });
    console.log(`\n🌳 Các chủ đề gốc hiện tại (${roots.length}):`);
    for (const root of roots) {
      console.log(`   - ${root.slug} | "${root.name}" (${root._count.children} nhánh con)`);
    }

    const vnRoot = await prisma.topic.findUnique({
      where: { slug: VN_ROOT_SLUG },
      select: { id: true },
    });
    if (vnRoot) {
      const vnChildren = await prisma.topic.findMany({
        where: { parentId: vnRoot.id },
        orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
        select: {
          slug: true,
          name: true,
          displayOrder: true,
          _count: { select: { articles: true, lessons: true, quizzes: true, questions: true } },
        },
      });
      console.log(`\n📂 Nhánh cấp 1 dưới "${VN_ROOT_SLUG}" (${vnChildren.length}):`);
      for (const child of vnChildren) {
        console.log(
          `   - #${child.displayOrder} ${child.slug} | "${child.name}" (art=${child._count.articles}, les=${child._count.lessons}, qz=${child._count.quizzes}, q=${child._count.questions})`,
        );
      }
    }

    const checkTargets = await prisma.topic.findMany({
      where: {
        slug: {
          in: [
            ...MERGE_MAPPINGS.map((m) => m.targetSlug),
            HERITAGE_TOPIC_SLUG,
          ],
        },
      },
      orderBy: { displayOrder: 'asc' },
      select: {
        slug: true,
        name: true,
        _count: { select: { articles: true, lessons: true, quizzes: true, questions: true } },
      },
    });
    console.log('\n🎯 Kiểm tra các chủ đề đích sau gộp:');
    for (const t of checkTargets) {
      console.log(
        `   - ${t.slug} | "${t.name}" (art=${t._count.articles}, les=${t._count.lessons}, qz=${t._count.quizzes}, q=${t._count.questions})`,
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error(
      '❌ Lỗi reorganize-vn-topics:',
      err instanceof Error ? err.message : err,
    );
    process.exit(1);
  });
}
