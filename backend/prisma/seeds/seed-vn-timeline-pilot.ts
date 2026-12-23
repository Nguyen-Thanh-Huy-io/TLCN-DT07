/**
 * Seed thử nghiệm (Pilot) 3 bài viết flagship nâng cao + 1 giai đoạn Timeline mẫu (`thoi-ky-tu-chu`)
 * lên local DB để kiểm tra trực quan bố cục & BST ảnh trước khi triển khai trọn gói 40 bài & 32 giai đoạn.
 *
 * Chạy:
 *   cd backend; npx ts-node --transpile-only prisma/seeds/seed-vn-timeline-pilot.ts
 */
import 'dotenv/config';
import { PrismaClient, ContentStatus, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getPilotFlagshipArticles } from './vn-timeline/articles-pilot-3';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

interface CuratedTimelineNodeSpec {
  year: number;
  endYear?: number;
  dateText: string;
  title: string;
  description: string;
  /** Danh sách slug bài viết thật ưu tiên gắn vào mốc này. */
  preferredSlugs: string[];
  /** Từ khóa dự phòng nếu thiếu slug (lọc trong `topic_id = thoi-ky-tu-chu`). */
  fallbackTitleKeyword?: string;
}

const PILOT_TIMELINE_SLUG = 'thoi-ky-tu-chu';

const PILOT_TIMELINE_NODES: CuratedTimelineNodeSpec[] = [
  {
    year: 905,
    endYear: 930,
    dateText: '905 – 930',
    title: 'Khúc Thừa Dụ giành quyền tự chủ',
    description:
      'Nhân lúc nhà Đường suy yếu, Khúc Thừa Dụ dựng chính quyền tự chủ ở Đại La, mở đầu thời kỳ thoát khỏi ách đô hộ phương Bắc hơn một nghìn năm.',
    preferredSlugs: ['khuc-thua-du-va-cong-cuoc-gianh-quyen-tu-chu'],
    fallbackTitleKeyword: 'Khúc Thừa Dụ',
  },
  {
    year: 938,
    endYear: 938,
    dateText: 'Năm 938',
    title: 'Chiến thắng Bạch Đằng của Ngô Quyền',
    description:
      'Ngô Quyền lợi dụng thủy triều sông Bạch Đằng bố trí trận địa cọc ngầm đánh tan quân Nam Hán, chấm dứt vĩnh viễn thời kỳ Bắc thuộc.',
    preferredSlugs: [
      'tran-dia-mai-phuc-song-bach-dang-938',
      'bo-tri-luc-luong-tran-bach-dang-938',
    ],
    fallbackTitleKeyword: 'Bạch Đằng năm 938',
  },
  {
    year: 939,
    endYear: 944,
    dateText: '939 – 944',
    title: 'Ngô Quyền xưng vương, định đô Cổ Loa',
    description:
      'Ngô Quyền xưng Ngô Vương, chọn Cổ Loa làm kinh đô để phục hưng biểu tượng nhà nước Âu Lạc cổ đại và xây dựng triều đình độc lập.',
    preferredSlugs: [
      'co-loa-kinh-do-thoi-ngo',
      'chinh-sach-tran-tri-vung-trong-yeu-thoi-ngo',
    ],
    fallbackTitleKeyword: 'Cổ Loa dưới thời Ngô Quyền',
  },
  {
    year: 944,
    endYear: 968,
    dateText: '944 – 968',
    title: 'Biến cố cung đình & Loạn 12 sứ quân',
    description:
      'Sau khi Ngô Quyền mất, triều đình Cổ Loa suy yếu và đất nước bị chia cắt bởi 12 sứ quân cát cứ. Đinh Bộ Lĩnh xây dựng căn cứ Hoa Lư, từng bước thống nhất giang sơn.',
    preferredSlugs: [
      'duong-tam-kha-va-bien-co-cung-dinh-944',
      'can-cu-dia-hoa-lu-thoi-ky-dau-cua-dinh-bo-linh',
    ],
    fallbackTitleKeyword: 'Dương Tam Kha',
  },
  {
    year: 968,
    endYear: 970,
    dateText: '968 – 970',
    title: 'Đinh Bộ Lĩnh lập Đại Cồ Việt & đúc tiền Thái Bình hưng bảo',
    description:
      'Đinh Tiên Hoàng lên ngôi Hoàng đế, đặt quốc hiệu Đại Cồ Việt, định đô tại Hoa Lư và năm 970 cho đúc đồng tiền Thái Bình hưng bảo — đồng tiền Việt đầu tiên.',
    preferredSlugs: [
      'dinh-bo-linh-lap-dai-co-viet-968',
      'kinh-do-hoa-lu-thoi-dinh-tien-le',
      'bang-giao-viet-tong-thoi-dinh',
    ],
    fallbackTitleKeyword: 'Đinh Bộ Lĩnh',
  },
  {
    year: 980,
    endYear: 981,
    dateText: '980 – 981',
    title: 'Lê Hoàn lập nhà Tiền Lê & đại thắng chống Tống (981)',
    description:
      'Trước nguy cơ xâm lược của nhà Tống, Lê Hoàn lên ngôi lập vương triều Tiền Lê và lãnh đạo quân dân Đại Cồ Việt đánh bại quân Tống năm 981.',
    preferredSlugs: [
      'thanh-lap-vuong-trieu-tien-le-980',
      'khang-chien-chong-tong-981',
      'tran-bach-dang-nam-981',
    ],
    fallbackTitleKeyword: 'Tiền Lê',
  },
];

async function main() {
  const articles = getPilotFlagshipArticles();

  const [editor, reviewer] = await Promise.all([
    prisma.authUser.findUnique({ where: { email: 'editor@hisgo.edu.vn' }, select: { id: true } }),
    prisma.authUser.findUnique({ where: { email: 'reviewer@hisgo.edu.vn' }, select: { id: true } }),
  ]);

  console.log('=== 1. Upsert 3 bài viết flagship mẫu ===');
  for (const a of articles) {
    const [category, topic] = await Promise.all([
      prisma.category.findUnique({ where: { slug: a.categorySlug }, select: { id: true } }),
      prisma.topic.findUnique({ where: { slug: a.topicSlug }, select: { id: true } }),
    ]);

    if (!category) throw new Error(`Không tìm thấy Category: ${a.categorySlug}`);
    if (!topic) throw new Error(`Không tìm thấy Topic: ${a.topicSlug}`);

    const saved = await prisma.article.upsert({
      where: { slug: a.slug },
      update: {
        title: a.title,
        summary: a.summary,
        categoryId: category.id,
        topicId: topic.id,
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
        categoryId: category.id,
        topicId: topic.id,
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
      select: { id: true, slug: true, title: true },
    });
    console.log(`  [OK] /bai-viet/${saved.slug} (${a.contentBlocks.length} blocks)`);
  }

  console.log(`\n=== 2. Cập nhật Timeline mẫu: ${PILOT_TIMELINE_SLUG} ===`);
  const timeline = await prisma.timeline.findUnique({
    where: { slug: PILOT_TIMELINE_SLUG },
    select: { id: true, topicId: true, title: true },
  });
  if (!timeline) throw new Error(`Không tìm thấy Timeline: ${PILOT_TIMELINE_SLUG}`);

  const resolvedNodes: Array<{
    spec: CuratedTimelineNodeSpec;
    articleIds: string[];
    imageUrl: string | null;
  }> = [];

  for (const spec of PILOT_TIMELINE_NODES) {
    const foundArticles = await prisma.article.findMany({
      where: {
        slug: { in: spec.preferredSlugs },
        status: ContentStatus.PUBLISHED,
      },
      select: { id: true, slug: true, coverImageUrl: true },
    });

    const ordered = spec.preferredSlugs
      .map((s) => foundArticles.find((f) => f.slug === s))
      .filter((x): x is { id: string; slug: string; coverImageUrl: string | null } => Boolean(x));

    if (ordered.length === 0 && spec.fallbackTitleKeyword) {
      const fallback =
        (timeline.topicId
          ? await prisma.article.findFirst({
              where: {
                topicId: timeline.topicId,
                status: ContentStatus.PUBLISHED,
                title: { contains: spec.fallbackTitleKeyword, mode: 'insensitive' },
              },
              select: { id: true, slug: true, coverImageUrl: true },
            })
          : null) ??
        (await prisma.article.findFirst({
          where: {
            status: ContentStatus.PUBLISHED,
            title: { contains: spec.fallbackTitleKeyword, mode: 'insensitive' },
          },
          select: { id: true, slug: true, coverImageUrl: true },
        }));
      if (fallback) ordered.push(fallback);
    }

    if (ordered.length === 0) {
      throw new Error(`Mốc "${spec.title}" không tìm thấy bài viết nào để gắn!`);
    }

    resolvedNodes.push({
      spec,
      articleIds: ordered.map((x) => x.id),
      imageUrl: ordered.find((x) => x.coverImageUrl)?.coverImageUrl ?? null,
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.timelineNode.deleteMany({ where: { timelineId: timeline.id } });
    for (let idx = 0; idx < resolvedNodes.length; idx++) {
      const { spec, articleIds, imageUrl } = resolvedNodes[idx];
      const node = await tx.timelineNode.create({
        data: {
          timelineId: timeline.id,
          title: spec.title,
          description: spec.description,
          imageUrl,
          dateText: spec.dateText,
          year: spec.year,
          endYear: spec.endYear ?? null,
          displayOrder: idx + 1,
        },
        select: { id: true },
      });

      for (let aIdx = 0; aIdx < articleIds.length; aIdx++) {
        await tx.timelineNodeArticle.create({
          data: {
            nodeId: node.id,
            articleId: articleIds[aIdx],
            displayOrder: aIdx + 1,
          },
        });
      }
      console.log(`  [NODE ${idx + 1}] ${spec.dateText} | ${spec.title} (${articleIds.length} bài)`);
    }
  });

  console.log('\nDONE: Đã seed thành công 3 bài viết flagship mẫu + timeline mẫu thoi-ky-tu-chu!');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
