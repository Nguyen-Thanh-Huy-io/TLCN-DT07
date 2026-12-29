/**
 * Script idempotent chèn 1 khối Bản đồ di tích tương tác (`MAP`) có tọa độ GPS thật
 * và tuyến kết nối Thiền phái Trúc Lâm vào bài viết xuất bản sẵn về Yên Tử.
 *
 * Chạy bằng: npx ts-node prisma/seeds/seed-article-yen-tu-map.ts
 */
import * as path from 'path';
import * as dotenv from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const TARGET_ARTICLE_SLUG =
  'quan-the-di-tich-yen-tu-va-di-san-the-gioi-unesco-2025';
const MAP_BLOCK_ID = 'yen-tu-heritage-map-block';
const BLOCK_TYPE_MAP = 'MAP';
const BLOCK_TYPE_TIMELINE = 'TIMELINE';
const BLOCK_TYPE_FAQ = 'FAQ';
const BLOCK_TYPE_QUIZ = 'QUIZ';

const YEN_TU_HERITAGE_MAP_BLOCK: Prisma.InputJsonObject = {
  id: MAP_BLOCK_ID,
  type: BLOCK_TYPE_MAP,
  width: 'FULL',
  mode: 'GEO_MAP',
  tilePreset: 'ANTIQUE_LABELS',
  locationName:
    'Quần thể Di sản Thế giới Yên Tử – Vĩnh Nghiêm – Côn Sơn, Kiếp Bạc',
  eraText: 'Thế kỷ XIII – 2025 · Quảng Ninh – Bắc Giang – Hải Dương',
  coordinatesText: "21°09'B – 106°43'Đ",
  centerLat: 21.165,
  centerLng: 106.52,
  zoom: 10,
  showRoute: true,
  description:
    'Cụm di sản văn hóa liên tỉnh gắn với Phật hoàng Trần Nhân Tông, Thiền phái Trúc Lâm Yên Tử và không gian phòng tuyến Đông Bắc thời Trần, được UNESCO ghi danh là Di sản Văn hóa Thế giới ngày 12/7/2025 tại Kỳ họp lần thứ 47 (Paris).',
  pins: [
    {
      id: 'pin-yen-tu-chua-dong',
      label: 'Chùa Đồng – Đỉnh Yên Tử',
      yearText: '1299',
      kind: 'HERITAGE',
      roleLabel: 'Tổ đình Trúc Lâm',
      lat: 21.1608,
      lng: 106.7169,
      description:
        'Đỉnh thiêng cao 1.068m thuộc dãy Yên Tử (Quảng Ninh), biểu tượng hành hương và tu tập cao nhất của Thiền phái Trúc Lâm.',
    },
    {
      id: 'pin-yen-tu-hoa-yen',
      label: 'Chùa Hoa Yên & Vườn tháp Huệ Quang',
      yearText: '1308',
      kind: 'HERITAGE',
      roleLabel: 'Trung tâm tu hành',
      lat: 21.1487,
      lng: 106.7155,
      description:
        'Nơi lưu giữ tháp tổ Huệ Quang đặt xá lỵ Phật hoàng Trần Nhân Tông và từng là trung tâm hoằng pháp của dòng thiền Trúc Lâm.',
    },
    {
      id: 'pin-vinh-nghiem',
      label: 'Chùa Vĩnh Nghiêm (Bắc Giang)',
      yearText: 'Thế kỷ XIV',
      kind: 'HERITAGE',
      roleLabel: 'Trung tâm đào tạo & mộc bản',
      lat: 21.2248,
      lng: 106.3228,
      description:
        'Trung tâm đào tạo tăng ni và in khắc mộc bản kinh Phật lớn của Thiền phái Trúc Lâm; kho mộc bản đã được UNESCO công nhận Di sản Tư liệu khu vực châu Á – Thái Bình Dương.',
    },
    {
      id: 'pin-con-son-kiep-bac',
      label: 'Khu di tích Côn Sơn – Kiếp Bạc (Hải Dương)',
      yearText: '1285 – 1334',
      kind: 'HERITAGE',
      roleLabel: 'Chốn tổ & quân cứ Vạn Kiếp',
      lat: 21.1586,
      lng: 106.3867,
      description:
        'Kết nối không gian Phật giáo Trúc Lâm tại chùa Côn Sơn với di tích quân sự – tưởng niệm Hưng Đạo Đại vương Trần Quốc Tuấn tại đền Kiếp Bạc (Vạn Kiếp).',
    },
  ],
  routeEdges: [
    {
      id: 'edge-yen-tu-hoa-yen',
      fromPinId: 'pin-yen-tu-chua-dong',
      toPinId: 'pin-yen-tu-hoa-yen',
      style: 'MIGRATION',
      linePattern: 'DASHED',
      color: '#0F766E',
      animated: true,
      curved: true,
      label: 'Trục hành hương Yên Tử',
    },
    {
      id: 'edge-hoa-yen-vinh-nghiem',
      fromPinId: 'pin-yen-tu-hoa-yen',
      toPinId: 'pin-vinh-nghiem',
      style: 'MIGRATION',
      linePattern: 'DASHED',
      color: '#0F766E',
      animated: true,
      curved: true,
      label: 'Lan tỏa Thiền phái Trúc Lâm',
    },
    {
      id: 'edge-vinh-nghiem-con-son',
      fromPinId: 'pin-vinh-nghiem',
      toPinId: 'pin-con-son-kiep-bac',
      style: 'MIGRATION',
      linePattern: 'DASHED',
      color: '#0F766E',
      animated: true,
      curved: true,
      label: 'Liên kết Côn Sơn – Kiếp Bạc',
    },
  ],
};

function isJsonRecord(value: Prisma.JsonValue): value is Prisma.JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function findInsertIndex(blocks: Prisma.JsonArray): number {
  const timelineIdx = blocks.findIndex(
    (block) => isJsonRecord(block) && block.type === BLOCK_TYPE_TIMELINE,
  );
  if (timelineIdx >= 0) return timelineIdx;

  const fallbackIdx = blocks.findIndex(
    (block) =>
      isJsonRecord(block) &&
      (block.type === BLOCK_TYPE_FAQ || block.type === BLOCK_TYPE_QUIZ),
  );
  return fallbackIdx >= 0 ? fallbackIdx : blocks.length;
}

function upsertMapBlock(existingBlocks: Prisma.JsonArray): {
  nextBlocks: Prisma.InputJsonValue[];
  action: 'updated' | 'inserted';
  index: number;
} {
  const existingIdx = existingBlocks.findIndex(
    (block) => isJsonRecord(block) && block.id === MAP_BLOCK_ID,
  );

  const nextBlocks = [...existingBlocks] as Prisma.InputJsonValue[];
  if (existingIdx >= 0) {
    nextBlocks[existingIdx] = YEN_TU_HERITAGE_MAP_BLOCK;
    return { nextBlocks, action: 'updated', index: existingIdx };
  }

  const insertIdx = findInsertIndex(existingBlocks);
  nextBlocks.splice(insertIdx, 0, YEN_TU_HERITAGE_MAP_BLOCK);
  return { nextBlocks, action: 'inserted', index: insertIdx };
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured in backend/.env');
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    const article = await prisma.article.findUnique({
      where: { slug: TARGET_ARTICLE_SLUG },
      select: { id: true, slug: true, title: true, contentBlocks: true },
    });

    if (!article) {
      throw new Error(`Article not found for slug: ${TARGET_ARTICLE_SLUG}`);
    }

    if (!Array.isArray(article.contentBlocks)) {
      throw new Error(
        `Unexpected contentBlocks shape for ${TARGET_ARTICLE_SLUG}: expected array`,
      );
    }

    const { nextBlocks, action, index } = upsertMapBlock(article.contentBlocks);

    await prisma.article.update({
      where: { id: article.id },
      data: { contentBlocks: nextBlocks },
    });

    console.log(
      `[seed-article-yen-tu-map] ${action.toUpperCase()} block "${MAP_BLOCK_ID}" at index ${index} (total blocks: ${nextBlocks.length}, pins: 4, routeEdges: 3) on "${article.slug}"`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error('[seed-article-yen-tu-map] Failed:', err);
  process.exit(1);
});
