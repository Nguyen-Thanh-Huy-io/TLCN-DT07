/**
 * Seed idempotent cho Timeline "Biến động địa giới Phú Thọ (1891 – 2025)" (`bien-dong-dia-gioi-phu-tho`):
 * - Gắn vào Topic `lich-su-phu-tho` (không thay đổi Topic.status hay timeline `lich-su-phu-tho`).
 * - 4 mốc TimelineNode tương ứng 4 giai đoạn tách/nhập địa giới hành chính.
 * - 4 vùng lãnh thổ GeoJSON thật trích từ `frontend/public/geo/vietnam-provinces.geojson`
 *   kèm metadata `areaKm2`, `adminCenter`, `changeNote`, `sourceText`.
 * - 4 ghim trung tâm hành chính (1 ghim ở mốc 2, 3 ghim ở mốc 4; mốc 1 và mốc 3 cố ý chỉ có territory).
 *
 * Chạy tại backend/:
 *   npx ts-node prisma/seeds/seed-phu-tho-boundary-evolution.ts
 */

import 'dotenv/config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  ContentStatus,
  HistoricalMapPinKind,
  Prisma,
  PrismaClient,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const TOPIC_SLUG = 'lich-su-phu-tho';
const TIMELINE_SLUG = 'bien-dong-dia-gioi-phu-tho';
const TIMELINE_TITLE = 'Biến động địa giới Phú Thọ (1891 – 2025)';
const TIMELINE_DESCRIPTION =
  'Quá trình hình thành, tách nhập và mở rộng diện tích hành chính tỉnh Phú Thọ từ 1891 đến Nghị quyết 202/2025/QH15.';
const TIMELINE_DISPLAY_ORDER = 205;

interface NodeBlueprint {
  readonly key: 'node1' | 'node2' | 'node3' | 'node4';
  readonly title: string;
  readonly description: string;
  readonly year: number;
  readonly endYear: number | null;
  readonly dateText: string;
  readonly displayOrder: number;
}

interface TerritoryBlueprint {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly provinceNames: readonly string[];
  readonly startYear: number;
  readonly endYear: number | null;
  readonly areaKm2: number;
  readonly adminCenter: string;
  readonly changeNote: string;
  readonly sourceText: string;
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly fillOpacity: number;
  readonly dashed: boolean;
  readonly labelLat: number;
  readonly labelLng: number;
  readonly nodeKey: NodeBlueprint['key'];
}

interface PinBlueprint {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly pinKind: HistoricalMapPinKind;
  readonly dateText: string;
  readonly nodeKey: NodeBlueprint['key'];
  readonly displayOrder: number;
  readonly metadata: {
    readonly sourceText: string;
    readonly precision: 'EXACT' | 'APPROXIMATE';
    readonly historicalName: string;
    readonly modernName: string;
  };
}

interface GeoJsonFeature {
  readonly type: 'Feature';
  readonly properties?: Record<string, unknown>;
  readonly geometry: Record<string, unknown>;
}

interface GeoJsonCollection {
  readonly type: 'FeatureCollection';
  readonly features: readonly GeoJsonFeature[];
}

const NODE_BLUEPRINTS: readonly NodeBlueprint[] = [
  {
    key: 'node1',
    title: 'Thành lập tỉnh Phú Thọ (1891 – 1967)',
    description:
      'Hình thành từ tỉnh Hưng Hóa (1891), đổi tên thành tỉnh Phú Thọ năm 1903; tỉnh lỵ đặt tại thị xã Phú Thọ rồi chuyển về thành phố Việt Trì từ năm 1962.',
    year: 1891,
    endYear: 1967,
    dateText: '1891 – 1967',
    displayOrder: 1,
  },
  {
    key: 'node2',
    title: 'Hợp nhất thành tỉnh Vĩnh Phú (1968 – 1996)',
    description:
      'Hợp nhất hai tỉnh Phú Thọ và Vĩnh Phúc thành tỉnh Vĩnh Phú theo Nghị quyết Quốc hội ngày 26/1/1968, đặt tỉnh lỵ tại thành phố Việt Trì.',
    year: 1968,
    endYear: 1996,
    dateText: '1968 – 1996',
    displayOrder: 2,
  },
  {
    key: 'node3',
    title: 'Tái lập tỉnh Phú Thọ (1997 – 2025)',
    description:
      'Tách tỉnh Vĩnh Phú để tái lập hai tỉnh Phú Thọ và Vĩnh Phúc từ ngày 1/1/1997 theo Nghị quyết Quốc hội khóa IX kỳ họp thứ 10.',
    year: 1997,
    endYear: 2025,
    dateText: '1997 – 2025',
    displayOrder: 3,
  },
  {
    key: 'node4',
    title: 'Hợp nhất Phú Thọ – Vĩnh Phúc – Hòa Bình (Từ 2025)',
    description:
      'Hợp nhất toàn bộ diện tích tự nhiên và dân số của ba tỉnh Phú Thọ, Vĩnh Phúc và Hòa Bình theo Nghị quyết 202/2025/QH15.',
    year: 2025,
    endYear: null,
    dateText: 'Từ 2025',
    displayOrder: 4,
  },
];

const TERRITORY_BLUEPRINTS: readonly TerritoryBlueprint[] = [
  {
    id: 'pt-1891',
    name: 'Tỉnh Phú Thọ (1891 – 1967)',
    subtitle: 'Địa giới tỉnh Phú Thọ trước khi hợp nhất Vĩnh Phú',
    provinceNames: ['Phú Thọ'],
    startYear: 1891,
    endYear: 1967,
    areaKm2: 3534,
    adminCenter: 'Thị xã Phú Thọ → Việt Trì (từ 1962)',
    changeNote:
      'Hình thành từ tỉnh Hưng Hóa (1891), đổi tên thành tỉnh Phú Thọ năm 1903. Ranh giới minh họa theo địa giới tỉnh Phú Thọ trước 2025.',
    sourceText: 'Nghị định Toàn quyền Đông Dương 1891 & 1903; Địa chí Phú Thọ',
    fillColor: '#D97706',
    strokeColor: '#92400E',
    fillOpacity: 0.38,
    dashed: false,
    labelLat: 21.35,
    labelLng: 105.15,
    nodeKey: 'node1',
  },
  {
    id: 'pt-1968',
    name: 'Tỉnh Vĩnh Phú (1968 – 1996)',
    subtitle: 'Phú Thọ · Vĩnh Phúc',
    provinceNames: ['Phú Thọ', 'Vĩnh Phúc'],
    startYear: 1968,
    endYear: 1996,
    areaKm2: 4770,
    adminCenter: 'Thành phố Việt Trì',
    changeNote:
      'Hợp nhất hai tỉnh Phú Thọ và Vĩnh Phúc thành tỉnh Vĩnh Phú theo Nghị quyết Quốc hội ngày 26/1/1968.',
    sourceText: 'Nghị quyết Quốc hội khóa III ngày 26/1/1968',
    fillColor: '#0F766E',
    strokeColor: '#115E59',
    fillOpacity: 0.36,
    dashed: false,
    labelLat: 21.38,
    labelLng: 105.35,
    nodeKey: 'node2',
  },
  {
    id: 'pt-1997',
    name: 'Tỉnh Phú Thọ tái lập (1997 – 2025)',
    subtitle: 'Địa giới tỉnh Phú Thọ sau khi tách tỉnh Vĩnh Phú',
    provinceNames: ['Phú Thọ'],
    startYear: 1997,
    endYear: 2025,
    areaKm2: 3534,
    adminCenter: 'Thành phố Việt Trì',
    changeNote:
      'Tách tỉnh Vĩnh Phú để tái lập hai tỉnh Phú Thọ và Vĩnh Phúc từ ngày 1/1/1997.',
    sourceText: 'Nghị quyết Quốc hội khóa IX kỳ họp thứ 10 (6/11/1996)',
    fillColor: '#B45309',
    strokeColor: '#78350F',
    fillOpacity: 0.38,
    dashed: false,
    labelLat: 21.35,
    labelLng: 105.15,
    nodeKey: 'node3',
  },
  {
    id: 'pt-2025',
    name: 'Tỉnh Phú Thọ hợp nhất (Từ 2025)',
    subtitle: 'Phú Thọ · Vĩnh Phúc · Hòa Bình',
    provinceNames: ['Phú Thọ', 'Vĩnh Phúc', 'Hòa Bình'],
    startYear: 2025,
    endYear: null,
    areaKm2: 9361,
    adminCenter: 'Thành phố Việt Trì',
    changeNote:
      'Hợp nhất toàn bộ diện tích tự nhiên và dân số của ba tỉnh Phú Thọ, Vĩnh Phúc và Hòa Bình — quy mô diện tích tăng hơn 2,6 lần.',
    sourceText:
      'Nghị quyết 202/2025/QH15 về sắp xếp đơn vị hành chính cấp tỉnh',
    fillColor: '#B91C2E',
    strokeColor: '#7A1F24',
    fillOpacity: 0.36,
    dashed: false,
    labelLat: 21.05,
    labelLng: 105.3,
    nodeKey: 'node4',
  },
];

const PIN_BLUEPRINTS: readonly PinBlueprint[] = [
  {
    slug: 'pt-geo-viet-tri-vinh-phu',
    title: 'Việt Trì — Tỉnh lỵ Vĩnh Phú',
    summary:
      'Thành phố Việt Trì giữ vai trò tỉnh lỵ của tỉnh Vĩnh Phú trong suốt 28 năm hợp nhất hai tỉnh Phú Thọ và Vĩnh Phúc (1968 – 1996).',
    latitude: 21.3227,
    longitude: 105.402,
    pinKind: HistoricalMapPinKind.CAPITAL,
    dateText: '1968 – 1996',
    nodeKey: 'node2',
    displayOrder: 1,
    metadata: {
      sourceText: 'Nghị quyết Quốc hội khóa III ngày 26/1/1968',
      precision: 'EXACT',
      historicalName: 'Thành phố Việt Trì, tỉnh Vĩnh Phú (1968 – 1996)',
      modernName: 'Thành phố Việt Trì, tỉnh Phú Thọ',
    },
  },
  {
    slug: 'pt-geo-viet-tri-2025',
    title: 'Việt Trì (Trung tâm hành chính mới)',
    summary:
      'Trung tâm chính trị – hành chính của tỉnh Phú Thọ mới sau khi hợp nhất ba tỉnh Phú Thọ, Vĩnh Phúc và Hòa Bình theo Nghị quyết 202/2025/QH15.',
    latitude: 21.3227,
    longitude: 105.402,
    pinKind: HistoricalMapPinKind.CAPITAL,
    dateText: 'Từ 2025',
    nodeKey: 'node4',
    displayOrder: 2,
    metadata: {
      sourceText:
        'Nghị quyết 202/2025/QH15 về sắp xếp đơn vị hành chính cấp tỉnh',
      precision: 'EXACT',
      historicalName: 'Thành phố Việt Trì, tỉnh Phú Thọ (trước 2025)',
      modernName: 'Trung tâm hành chính tỉnh Phú Thọ mới (từ 2025)',
    },
  },
  {
    slug: 'pt-geo-vinh-yen-2025',
    title: 'Vĩnh Yên (tỉnh lỵ Vĩnh Phúc cũ)',
    summary:
      'Đô thị tỉnh lỵ cũ của tỉnh Vĩnh Phúc trước khi toàn bộ địa bàn Vĩnh Phúc hợp nhất vào tỉnh Phú Thọ mới từ năm 2025.',
    latitude: 21.3089,
    longitude: 105.6049,
    pinKind: HistoricalMapPinKind.PROVINCE,
    dateText: 'Từ 2025',
    nodeKey: 'node4',
    displayOrder: 3,
    metadata: {
      sourceText:
        'Nghị quyết 202/2025/QH15 về sắp xếp đơn vị hành chính cấp tỉnh',
      precision: 'EXACT',
      historicalName: 'Thành phố Vĩnh Yên, tỉnh Vĩnh Phúc (1997 – 2025)',
      modernName: 'Khu vực Vĩnh Yên, tỉnh Phú Thọ (từ 2025)',
    },
  },
  {
    slug: 'pt-geo-hoa-binh-2025',
    title: 'Hòa Bình (tỉnh lỵ Hòa Bình cũ)',
    summary:
      'Đô thị tỉnh lỵ cũ của tỉnh Hòa Bình trước khi toàn bộ diện tích tự nhiên và dân số tỉnh Hòa Bình hợp nhất vào tỉnh Phú Thọ mới từ năm 2025.',
    latitude: 20.8133,
    longitude: 105.3383,
    pinKind: HistoricalMapPinKind.PROVINCE,
    dateText: 'Từ 2025',
    nodeKey: 'node4',
    displayOrder: 4,
    metadata: {
      sourceText:
        'Nghị quyết 202/2025/QH15 về sắp xếp đơn vị hành chính cấp tỉnh',
      precision: 'EXACT',
      historicalName: 'Thành phố Hòa Bình, tỉnh Hòa Bình (1991 – 2025)',
      modernName: 'Khu vực Hòa Bình, tỉnh Phú Thọ (từ 2025)',
    },
  },
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .replaceAll('đ', 'd')
    .replaceAll('Đ', 'D')
    .trim()
    .toLowerCase();
}

function loadProvinceCollection(): GeoJsonCollection {
  const geoPath = path.resolve(
    __dirname,
    '../../../frontend/public/geo/vietnam-provinces.geojson',
  );
  const raw = fs.readFileSync(geoPath, 'utf8');
  return JSON.parse(raw) as GeoJsonCollection;
}

function buildTerritoryGeoJson(
  collection: GeoJsonCollection,
  provinceNames: readonly string[],
): { geoJson: Record<string, unknown>; matchedCount: number } {
  const wanted = new Set(provinceNames.map(normalizeText));
  const matched = collection.features.filter((feature) => {
    const rawName = String(feature.properties?.name ?? '');
    return wanted.has(normalizeText(rawName));
  });
  if (matched.length !== provinceNames.length) {
    throw new Error(
      `Chỉ khớp ${matched.length}/${provinceNames.length} tỉnh cho danh sách: ${provinceNames.join(', ')}`,
    );
  }
  return {
    geoJson: {
      type: 'FeatureCollection',
      features: matched,
    },
    matchedCount: matched.length,
  };
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Thiếu DATABASE_URL trong môi trường.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const topic = await prisma.topic.findUnique({
      where: { slug: TOPIC_SLUG },
      select: { id: true, slug: true, name: true },
    });
    if (!topic) {
      throw new Error(`Không tìm thấy Topic slug="${TOPIC_SLUG}".`);
    }

    const timeline = await prisma.timeline.upsert({
      where: { slug: TIMELINE_SLUG },
      create: {
        slug: TIMELINE_SLUG,
        title: TIMELINE_TITLE,
        description: TIMELINE_DESCRIPTION,
        topicId: topic.id,
        status: ContentStatus.PUBLISHED,
        displayOrder: TIMELINE_DISPLAY_ORDER,
      },
      update: {
        title: TIMELINE_TITLE,
        description: TIMELINE_DESCRIPTION,
        topicId: topic.id,
        status: ContentStatus.PUBLISHED,
        displayOrder: TIMELINE_DISPLAY_ORDER,
      },
      select: { id: true, slug: true, topicId: true },
    });

    const existingNodes = await prisma.timelineNode.findMany({
      where: { timelineId: timeline.id },
      select: { id: true, title: true },
    });
    const existingByTitle = new Map(existingNodes.map((n) => [n.title, n.id]));
    const wantedTitles = new Set(NODE_BLUEPRINTS.map((n) => n.title));

    const staleNodeIds = existingNodes
      .filter((n) => !wantedTitles.has(n.title))
      .map((n) => n.id);
    if (staleNodeIds.length > 0) {
      await prisma.timelineNode.deleteMany({
        where: { id: { in: staleNodeIds } },
      });
    }

    const nodeIdByKey = new Map<NodeBlueprint['key'], string>();
    for (const nb of NODE_BLUEPRINTS) {
      const existingId = existingByTitle.get(nb.title);
      if (existingId) {
        await prisma.timelineNode.update({
          where: { id: existingId },
          data: {
            description: nb.description,
            year: nb.year,
            endYear: nb.endYear,
            dateText: nb.dateText,
            displayOrder: nb.displayOrder,
          },
        });
        nodeIdByKey.set(nb.key, existingId);
      } else {
        const created = await prisma.timelineNode.create({
          data: {
            timelineId: timeline.id,
            title: nb.title,
            description: nb.description,
            year: nb.year,
            endYear: nb.endYear,
            dateText: nb.dateText,
            displayOrder: nb.displayOrder,
          },
          select: { id: true },
        });
        nodeIdByKey.set(nb.key, created.id);
      }
    }

    const provinceCollection = loadProvinceCollection();
    const territoriesPayload = TERRITORY_BLUEPRINTS.map((tb) => {
      const { geoJson, matchedCount } = buildTerritoryGeoJson(
        provinceCollection,
        tb.provinceNames,
      );
      const timelineNodeId = nodeIdByKey.get(tb.nodeKey) ?? null;
      console.log(
        `[Territory] ${tb.id} (${tb.name}): ${matchedCount} provinces, areaKm2=${tb.areaKm2}, nodeId=${timelineNodeId ?? 'null'}`,
      );
      return {
        id: tb.id,
        name: tb.name,
        subtitle: tb.subtitle,
        strokeColor: tb.strokeColor,
        fillColor: tb.fillColor,
        fillOpacity: tb.fillOpacity,
        dashed: tb.dashed,
        startYear: tb.startYear,
        endYear: tb.endYear,
        labelLat: tb.labelLat,
        labelLng: tb.labelLng,
        areaKm2: tb.areaKm2,
        adminCenter: tb.adminCenter,
        changeNote: tb.changeNote,
        sourceText: tb.sourceText,
        timelineNodeId,
        geoJson,
      };
    });

    await prisma.timeline.update({
      where: { id: timeline.id },
      data: {
        mapTerritories: JSON.parse(
          JSON.stringify({
            territories: territoriesPayload,
            routes: [],
          }),
        ) as Prisma.InputJsonValue,
      },
    });

    const wantedPinSlugs = PIN_BLUEPRINTS.map((p) => p.slug);
    await prisma.historicalMapPin.deleteMany({
      where: {
        timelineId: timeline.id,
        slug: { notIn: wantedPinSlugs },
      },
    });

    for (const bp of PIN_BLUEPRINTS) {
      const timelineNodeId = nodeIdByKey.get(bp.nodeKey) ?? null;
      const metadataPayload = JSON.parse(
        JSON.stringify({
          ...bp.metadata,
          timeLabel: bp.dateText,
        }),
      ) as Prisma.InputJsonValue;

      await prisma.historicalMapPin.upsert({
        where: { slug: bp.slug },
        create: {
          slug: bp.slug,
          title: bp.title,
          summary: bp.summary,
          latitude: bp.latitude,
          longitude: bp.longitude,
          pinKind: bp.pinKind,
          topicId: topic.id,
          timelineId: timeline.id,
          timelineNodeId,
          articleId: null,
          isPublished: true,
          displayOrder: bp.displayOrder,
          metadata: metadataPayload,
        },
        update: {
          title: bp.title,
          summary: bp.summary,
          latitude: bp.latitude,
          longitude: bp.longitude,
          pinKind: bp.pinKind,
          topicId: topic.id,
          timelineId: timeline.id,
          timelineNodeId,
          isPublished: true,
          displayOrder: bp.displayOrder,
          metadata: metadataPayload,
        },
      });
    }

    const [nodeCount, pinCount] = await Promise.all([
      prisma.timelineNode.count({ where: { timelineId: timeline.id } }),
      prisma.historicalMapPin.count({ where: { timelineId: timeline.id } }),
    ]);

    console.log(
      `Done: timeline=${timeline.slug}, topic=${topic.slug}, nodes=${nodeCount}/${NODE_BLUEPRINTS.length}, territories=${territoriesPayload.length}, pins=${pinCount}/${PIN_BLUEPRINTS.length}`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main();
