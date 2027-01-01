import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicTimeline, PublicTopicRef } from '@/services/public/public-content.service';
import type { PublicEventSummaryDto } from '@/services/entities/landing.dto';
import { buildPeriods } from '@/services/entities/landing-graph';
import { buildEraDataset } from '@/components/timeline/sk-adapter';
import { promoteRootEraToChildEras } from '@/components/timeline/TimelineRealmSwitch';
import { toTocNodes } from '@/components/timeline/timeline-explorer.util';
import {
  buildCompareScopeOptions,
  buildCompareScopeOptionsFromPeriods,
} from '@/components/timeline/timeline-compare.util';

const mockFetchTimelineRealmBundle = vi.fn();
const mockExtractEventCategories = vi.fn(() => []);

vi.mock('@/services/entities/landing.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/entities/landing.service')>();
  return {
    ...actual,
    fetchTimelineRealmBundle: (...args: unknown[]) => mockFetchTimelineRealmBundle(...args),
  };
});

vi.mock('@/services/public/public-content.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/public/public-content.service')>();
  return {
    ...actual,
    extractEventCategories: () => mockExtractEventCategories(),
  };
});

import { GET as getTimelineRealmRoute } from '@/app/bff/timeline-realm/route';

const TOPICS: PublicTopicRef[] = [
  { id: 'topic-vn', name: 'Lịch sử Việt Nam', slug: 'lich-su-viet-nam', parentId: null },
  {
    id: 'topic-ancient',
    name: 'Lịch sử Cổ đại & Trung đại',
    slug: 'co-dai-trung-dai',
    parentId: 'topic-vn',
  },
  {
    id: 'topic-primitive',
    name: 'Thời kỳ Nguyên thủy',
    slug: 'nguyen-thuy',
    parentId: 'topic-ancient',
  },
  { id: 'topic-world', name: 'Lịch sử Thế giới', slug: 'lich-su-the-gioi', parentId: null },
  { id: 'topic-europe', name: 'Châu Âu cổ đại', slug: 'chau-au-co-dai', parentId: 'topic-world' },
];

function makeTimeline(
  overrides: Partial<PublicTimeline> & Pick<PublicTimeline, 'id' | 'slug' | 'title'>,
): PublicTimeline {
  return {
    description: null,
    coverImageUrl: null,
    displayOrder: 1,
    topicId: null,
    topic: null,
    nodes: [],
    ...overrides,
  };
}

function makeEvent(id: string, periodSlug: string, year: number, title: string): PublicEventSummaryDto {
  return {
    id,
    slug: id,
    title,
    startYear: year,
    eventDateNote: null,
    location: null,
    description: null,
    imageUrl: null,
    category: 'su-kien',
    periodSlug,
    figures: [],
    locations: [],
  };
}

describe('Timeline neo theo cây Topic (Wave 4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('gom các timeline anh em ở Topic gốc (123 + ooo) thành 1 Realm "Lịch sử Việt Nam" và khối "Tổng quan Lịch sử Việt Nam"', () => {
    const timelines: PublicTimeline[] = [
      makeTimeline({ id: 'tl-123', slug: '123', title: '123', topicId: 'topic-vn', displayOrder: 1 }),
      makeTimeline({ id: 'tl-ooo', slug: 'ooo', title: 'ooo', topicId: 'topic-vn', displayOrder: 2 }),
      makeTimeline({ id: 'tl-333', slug: '333', title: '333', topicId: 'topic-ancient', displayOrder: 1 }),
      makeTimeline({ id: 'tl-456', slug: '456', title: '456', topicId: 'topic-ancient', displayOrder: 2 }),
      makeTimeline({
        id: 'tl-ancient-main',
        slug: 'co-dai-main',
        title: 'Lịch sử Cổ đại & Trung đại',
        topicId: 'topic-ancient',
        displayOrder: 3,
      }),
      makeTimeline({
        id: 'tl-prim',
        slug: 'nguyen-thuy',
        title: 'Thời kỳ Nguyên thủy',
        topicId: 'topic-primitive',
        displayOrder: 1,
      }),
    ];

    const events: PublicEventSummaryDto[] = [
      makeEvent('ev-123', '123', 100, 'Sự kiện 123'),
      makeEvent('ev-ooo', 'ooo', 200, 'Sự kiện ooo'),
      makeEvent('ev-333', '333', -500, 'Sự kiện 333'),
      makeEvent('ev-456', '456', -400, 'Sự kiện 456'),
      makeEvent('ev-anc', 'co-dai-main', -300, 'Sự kiện Cổ đại'),
      makeEvent('ev-prim', 'nguyen-thuy', -2000, 'Sự kiện Nguyên thủy'),
    ];

    const periods = buildPeriods(timelines, TOPICS);
    // Timeline anh em trỏ về parent của Topic cha, KHÔNG trỏ sang nhau
    expect(periods.find((p) => p.id === 'tl-123')?.parentId).toBeNull();
    expect(periods.find((p) => p.id === 'tl-ooo')?.parentId).toBeNull();
    expect(periods.find((p) => p.id === 'tl-333')?.parentId).toBe('tl-123');
    expect(periods.find((p) => p.id === 'tl-456')?.parentId).toBe('tl-123');

    const rootEras = buildEraDataset(periods, events);
    expect(rootEras).toHaveLength(1);
    const vnEra = rootEras[0];
    expect(vnEra.id).toBe('tl-123');
    expect(vnEra.topicId).toBe('topic-vn');
    expect(vnEra.title).toBe('Lịch sử Việt Nam');
    // ooo không được lọt thành Era cấp 2 giả
    expect(vnEra.tocSubEras?.some((s) => s.id === 'tl-ooo')).toBe(false);

    const promoted = promoteRootEraToChildEras(vnEra);
    expect(promoted[0].title).toBe('Tổng quan Lịch sử Việt Nam');
    expect(promoted[0].topicId).toBe('topic-vn');
    expect(promoted[0].subEras).toHaveLength(1);
    expect(promoted[0].subEras[0].alternateTimelines?.map((t) => t.title)).toEqual(['123', 'ooo']);

    // Era cấp 2 luôn dùng tên Topic "Lịch sử Cổ đại & Trung đại", không bị "333" ghi đè
    const ancientEra = promoted[1];
    expect(ancientEra.title).toBe('Lịch sử Cổ đại & Trung đại');
    expect(ancientEra.topicId).toBe('topic-ancient');
    const ancientDirectSub = ancientEra.subEras.find((s) => s.topicId === 'topic-ancient');
    expect(ancientDirectSub?.alternateTimelines?.map((t) => t.title)).toEqual([
      '333',
      '456',
      'Lịch sử Cổ đại & Trung đại',
    ]);
    expect(ancientEra.subEras.some((s) => s.title === 'Thời kỳ Nguyên thủy')).toBe(true);

    // TOC hiện đúng tên Topic cho node đại diện có alternateTimelines
    const toc = toTocNodes(promoted);
    expect(toc[1].title).toBe('Lịch sử Cổ đại & Trung đại');
    expect(toc[1].children?.map((c) => c.title)).toEqual(['Thời kỳ Nguyên thủy']);
  });

  it('tạo virtual Topic period khi Topic tổ tiên có 0 timeline trực tiếp', () => {
    const timelines: PublicTimeline[] = [
      makeTimeline({
        id: 'tl-europe',
        slug: 'chau-au-co-dai',
        title: 'Châu Âu cổ đại',
        topicId: 'topic-europe',
      }),
    ];
    const events: PublicEventSummaryDto[] = [
      makeEvent('ev-eu', 'chau-au-co-dai', -450, 'Hy Lạp cổ đại'),
    ];

    const periods = buildPeriods(timelines, TOPICS);
    const virtualWorld = periods.find((p) => p.id === 'topic-world');
    expect(virtualWorld).toBeDefined();
    expect(virtualWorld?.isVirtualTopic).toBe(true);
    expect(virtualWorld?.slug).toBe('');
    expect(virtualWorld?.topicName).toBe('Lịch sử Thế giới');
    expect(periods.find((p) => p.id === 'tl-europe')?.parentId).toBe('topic-world');

    const eras = buildEraDataset(periods, events);
    expect(eras).toHaveLength(1);
    expect(eras[0].id).toBe('topic-world');
    expect(eras[0].title).toBe('Lịch sử Thế giới');
    expect(eras[0].slug).toBe('');
    expect(eras[0].subEras.map((s) => s.title)).toEqual(['Châu Âu cổ đại']);
  });

  it('Compare scope options dùng rootScopeId = topicId và hiển thị đúng tên Topic', () => {
    const timelines: PublicTimeline[] = [
      makeTimeline({ id: 'tl-123', slug: '123', title: '123', topicId: 'topic-vn', displayOrder: 1 }),
      makeTimeline({ id: 'tl-ooo', slug: 'ooo', title: 'ooo', topicId: 'topic-vn', displayOrder: 2 }),
      makeTimeline({ id: 'tl-333', slug: '333', title: '333', topicId: 'topic-ancient', displayOrder: 1 }),
      makeTimeline({ id: 'tl-prim', slug: 'nguyen-thuy', title: 'Thời kỳ Nguyên thủy', topicId: 'topic-primitive', displayOrder: 1 }),
    ];
    const events = [
      makeEvent('ev-1', '123', 100, 'A'),
      makeEvent('ev-2', '333', -500, 'B'),
      makeEvent('ev-3', 'nguyen-thuy', -2000, 'C'),
    ];
    const periods = buildPeriods(timelines, TOPICS);
    const summaries = [
      {
        id: 'tl-123',
        slug: 'lich-su-viet-nam',
        title: 'Lịch sử Việt Nam',
        topicId: 'topic-vn',
        periodLabel: '',
        subEraCount: 3,
      },
    ];

    const fromPeriods = buildCompareScopeOptionsFromPeriods(periods, summaries);
    expect(fromPeriods.map((o) => [o.id, o.title, o.depth])).toEqual([
      ['topic-vn', 'Lịch sử Việt Nam', 0],
      ['tl-123', '123', 1],
      ['tl-ooo', 'ooo', 1],
      ['topic-ancient', 'Lịch sử Cổ đại & Trung đại', 1],
      ['topic-primitive', 'Thời kỳ Nguyên thủy', 2],
    ]);

    const eras = buildEraDataset(periods, events);
    const fromEras = buildCompareScopeOptions(eras, summaries);
    expect(fromEras[0].id).toBe('topic-vn');
    expect(fromEras[0].title).toBe('Lịch sử Việt Nam');
  });

  it('BFF /bff/timeline-realm khớp realm theo topicSlug khi slug timeline là "123"', async () => {
    const periods = buildPeriods(
      [makeTimeline({ id: 'tl-123', slug: '123', title: '123', topicId: 'topic-vn' })],
      TOPICS,
    );
    const events = [makeEvent('ev-123', '123', 938, 'Bạch Đằng')];
    mockFetchTimelineRealmBundle.mockResolvedValue({
      periods,
      summaryPeriods: periods,
      events,
      availableRealms: [],
      categories: [],
      resolvedRealmId: 'tl-123',
    });

    const req = new NextRequest('http://localhost/bff/timeline-realm?realm=lich-su-viet-nam');
    const res = await getTimelineRealmRoute(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.eras).toHaveLength(1);
    expect(json.eras[0].id).toBe('tl-123');
    expect(json.eras[0].title).toBe('Lịch sử Việt Nam');
    expect(json.eras[0].topicId).toBe('topic-vn');
  });
});
