import { describe, expect, it } from 'vitest';
import { buildEraDataset, type TimeNode, type TimelineEvent } from '@/components/timeline/sk-adapter';
import {
  countNodeAttachedArticles,
  formatNodeAxisMetaLabel,
} from '@/components/timeline/TimelineNodes';
import {
  groupEventsByStage,
  groupEventsByYearBucket,
  orderEventsWithDirectFirst,
} from '@/features/period-detail/components/PeriodDetailParts';
import type {
  PublicEventSummaryDto,
  PublicPeriodDetailDto,
  PublicPeriodDto,
} from '@/services/entities/landing.dto';

const makePeriod = (overrides: Partial<PublicPeriodDto> & { id: string; slug: string; name: string }): PublicPeriodDto => ({
  parentId: null,
  topicId: null,
  timeLabel: '',
  startYear: 1,
  endYear: null,
  description: null,
  coverImageUrl: null,
  ...overrides,
});

const makeEvent = (
  overrides: Partial<PublicEventSummaryDto> & { id: string; title: string; startYear: number },
): PublicEventSummaryDto => ({
  slug: null,
  eventDateNote: null,
  location: null,
  description: null,
  imageUrl: null,
  category: 'Sự kiện',
  periodSlug: 'lich-su-viet-nam',
  figures: [],
  locations: [],
  ...overrides,
});

describe('timeline node display & direct-first ordering', () => {
  it('hiển thị đúng niên đại của mốc (1 TCN – 1) và không bị ghi đè bởi năm bài viết', () => {
    const periods: PublicPeriodDto[] = [
      makePeriod({ id: 'p-vn', slug: 'lich-su-viet-nam', name: 'Lịch sử Việt Nam', startYear: -400000 }),
    ];

    const eras = buildEraDataset(periods, [
      makeEvent({
        id: 'node-1',
        slug: '5-dieu-bac-ho-day-thieu-nien-nhi-dong-1961',
        title: 'Mốc 1',
        startYear: -1,
        endYear: 1,
        eventDateNote: null,
        relatedArticles: [
          {
            id: 'art-1',
            slug: '5-dieu-bac-ho-day-thieu-nien-nhi-dong-1961',
            title: '5 điều Bác Hồ dạy thiếu niên, nhi đồng (1961)',
            categoryName: 'Tư tưởng',
          },
        ],
      }),
    ]);

    expect(eras).toHaveLength(1);
    const node = eras[0].subEras[0].timeNodes[0];
    expect(node.dateLabel).toBe('1 TCN');
    expect(node.events[0].dateLabel).toBe('1 TCN');
    expect(node.events[0].spanLabel).toBe('1 TCN – 1 · 1 năm');
    expect(node.events[0].relatedArticles).toHaveLength(1);
  });

  it('giữ đủ cả 3 bài viết đính kèm trên cùng 1 TimelineEvent của Mốc 2', () => {
    const periods: PublicPeriodDto[] = [
      makePeriod({ id: 'p-vn', slug: 'lich-su-viet-nam', name: 'Lịch sử Việt Nam', startYear: -400000 }),
    ];

    const eras = buildEraDataset(periods, [
      makeEvent({
        id: 'node-2',
        slug: 'adolf-hitler-va-de-tam-cong-hoa-duc',
        title: 'Mốc 2',
        startYear: 2,
        endYear: 10,
        eventDateNote: '2/2/2 – 10',
        relatedArticles: [
          { id: 'a1', slug: 'adolf-hitler-va-de-tam-cong-hoa-duc', title: 'Adolf Hitler', categoryName: 'Nhân vật' },
          { id: 'a2', slug: 'bi-kich-gia-aeschylus', title: 'Aeschylus', categoryName: 'Nhân vật' },
          { id: 'a3', slug: 'dai-dich-covid-19', title: 'Đại dịch COVID-19', categoryName: 'Sự kiện' },
        ],
      }),
    ]);

    const ev = eras[0].subEras[0].timeNodes[0].events[0];
    expect(ev.title).toBe('Mốc 2');
    expect(ev.dateLabel).toBe('2/2/2 – 10');
    expect(ev.relatedArticles?.map((a) => a.title)).toEqual([
      'Adolf Hitler',
      'Aeschylus',
      'Đại dịch COVID-19',
    ]);
  });

  it('ưu tiên đưa mốc gắn trực tiếp thời kỳ lên đầu trước khi cắt phân trang 20 mục', () => {
    const period: PublicPeriodDetailDto = {
      ...makePeriod({ id: 'p-vn', slug: 'lich-su-viet-nam', name: 'Lịch sử Việt Nam', startYear: -400000 }),
      topics: [],
      figures: [],
      events: [],
      parent: null,
      children: [
        {
          ...makePeriod({
            id: 'child-1',
            parentId: 'p-vn',
            slug: 'lich-su-co-trung-dai',
            name: 'Lịch sử Cổ đại & Trung đại',
            startYear: -400000,
          }),
          eventCount: 25,
          figureCount: 0,
        },
      ],
      locations: [],
      concurrentPeriods: [],
      concurrentEvents: [],
    };

    const childEvents = Array.from({ length: 25 }, (_, i) =>
      makeEvent({
        id: `c-${i}`,
        title: `Sự kiện con ${i + 1}`,
        startYear: -400000 + i * 100,
        periodSlug: 'lich-su-co-trung-dai',
        stageId: 'child-1',
      }),
    );
    const directEvents = [
      makeEvent({ id: 'm1', title: 'Mốc 1', startYear: -1, endYear: 1, periodSlug: 'lich-su-viet-nam' }),
      makeEvent({ id: 'm2', title: 'Mốc 2', startYear: 2, endYear: 10, periodSlug: 'lich-su-viet-nam' }),
    ];

    const { ordered, directEvents: detectedDirect } = orderEventsWithDirectFirst(period, [
      ...childEvents,
      ...directEvents,
    ]);
    expect(detectedDirect.map((e) => e.id)).toEqual(['m1', 'm2']);

    const firstPage = ordered.slice(0, 20);
    const groups = groupEventsByStage(period, firstPage, ordered);
    expect(groups[0].title).toBe('Gắn trực tiếp thời kỳ');
    expect(groups[0].events.map((e) => e.title)).toEqual(['Mốc 1', 'Mốc 2']);
  });

  it('đếm đúng nhãn số mốc và số bài viết gắn trong mốc trên trục thời gian', () => {
    const makeTimelineEv = (overrides: Partial<TimelineEvent> & { id: string }): TimelineEvent => ({
      dateLabel: '400000 TCN',
      year: -400000,
      era: 'Lịch sử Việt Nam',
      subEra: 'Thời kỳ Nguyên thủy',
      category: 'Khảo cổ',
      categoryCode: 'khao-co',
      title: 'Di tích',
      summary: 'Tóm tắt',
      content: 'Chi tiết',
      tags: [],
      tagItems: [],
      ...overrides,
    });
    const makeTimeNode = (events: TimelineEvent[]): TimeNode => ({
      id: 'node-x',
      subEraId: 'sub-x',
      dateLabel: '400000 TCN',
      sortYear: -400000,
      events,
    });

    const nodeTwoAttached = makeTimeNode([
      makeTimelineEv({
        id: 'e1',
        slug: 'bai-1',
        relatedArticles: [
          { id: 'a1', slug: 'bai-1', title: 'Bài 1', categoryName: 'Di chỉ' },
          { id: 'a2', slug: 'bai-2', title: 'Bài 2', categoryName: 'Di chỉ' },
        ],
      }),
    ]);
    expect(countNodeAttachedArticles(nodeTwoAttached)).toBe(2);
    expect(formatNodeAxisMetaLabel(nodeTwoAttached)).toBe('2 bài viết');

    const nodeThreeAttached = makeTimeNode([
      makeTimelineEv({
        id: 'e2',
        slug: 'bai-1',
        relatedArticles: [
          { id: 'a1', slug: 'bai-1', title: 'Bài 1', categoryName: 'Di chỉ' },
          { id: 'a2', slug: 'bai-2', title: 'Bài 2', categoryName: 'Di chỉ' },
          { id: 'a3', slug: 'bai-3', title: 'Bài 3', categoryName: 'Di chỉ' },
        ],
      }),
    ]);
    expect(formatNodeAxisMetaLabel(nodeThreeAttached)).toBe('3 bài viết');

    const nodeSingleSameTitle = makeTimeNode([
      makeTimelineEv({ id: 'e3', slug: 'bai-1', relatedArticles: [] }),
    ]);
    expect(formatNodeAxisMetaLabel(nodeSingleSameTitle)).toBe('1 bài viết');

    const nodeNoArticle = makeTimeNode([
      makeTimelineEv({ id: 'e4', slug: null, relatedArticles: [] }),
    ]);
    expect(formatNodeAxisMetaLabel(nodeNoArticle)).toBe('1 mốc sự kiện');

    const multiNodesSameYear = makeTimeNode([
      makeTimelineEv({
        id: 'm1',
        slug: 'bai-1',
        relatedArticles: [
          { id: 'a1', slug: 'bai-1', title: 'Bài 1', categoryName: 'Di chỉ' },
          { id: 'a2', slug: 'bai-2', title: 'Bài 2', categoryName: 'Di chỉ' },
        ],
      }),
      makeTimelineEv({ id: 'm2', slug: 'bai-3', relatedArticles: [] }),
    ]);
    expect(formatNodeAxisMetaLabel(multiNodesSameYear)).toBe('2 mốc · 3 bài viết');
  });

  it('không tự ý gom 2 mốc CMS cùng năm 1945 trong buildEraDataset và groupEventsByYearBucket', () => {
    const periods: PublicPeriodDto[] = [
      makePeriod({ id: 'p-vn', slug: 'lich-su-viet-nam', name: 'Lịch sử Việt Nam', startYear: 1945 }),
    ];

    const eras = buildEraDataset(periods, [
      makeEvent({
        id: 'n-19-8',
        title: 'Tổng khởi nghĩa Hà Nội',
        startYear: 1945,
        eventDateNote: '19/8/1945',
        isCuratedNode: true,
      }),
      makeEvent({
        id: 'n-2-9',
        title: 'Tuyên ngôn Độc lập',
        startYear: 1945,
        eventDateNote: '2/9/1945',
        isCuratedNode: true,
      }),
    ]);

    const nodes = eras[0].subEras[0].timeNodes;
    expect(nodes).toHaveLength(2);
    expect(nodes.map((n) => n.dateLabel)).toEqual(['19/8/1945', '2/9/1945']);

    const buckets = groupEventsByYearBucket([
      makeEvent({ id: 'c1', title: 'Mốc A', startYear: 1945, eventDateNote: '19/8/1945', isCuratedNode: true }),
      makeEvent({ id: 'c2', title: 'Mốc B', startYear: 1945, eventDateNote: '2/9/1945', isCuratedNode: true }),
      makeEvent({ id: 'a1', title: 'Bài lẻ 1', startYear: 1945, isCuratedNode: false }),
      makeEvent({ id: 'a2', title: 'Bài lẻ 2', startYear: 1945, isCuratedNode: false }),
    ]);

    expect(buckets).toHaveLength(3);
    expect(buckets[0].yearLabel).toBe('19/8/1945');
    expect(buckets[0].events).toHaveLength(1);
    expect(buckets[1].yearLabel).toBe('2/9/1945');
    expect(buckets[1].events).toHaveLength(1);
    expect(buckets[2].key).toBe('year-1945');
    expect(buckets[2].events).toHaveLength(2);
  });
});
