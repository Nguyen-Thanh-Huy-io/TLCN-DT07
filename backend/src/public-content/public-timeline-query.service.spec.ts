import { NotFoundException } from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  PublicTimelineNodesSearchQueryDto,
  TimelineCompareMode,
} from './dto/public-timeline-query.dto';
import {
  PublicTimelineQueryService,
  formatCompareYearLabel,
} from './public-timeline-query.service';
import type { PrismaService } from '../common/services/prisma.service';

const TL_A = 'tl-a';
const TL_B = 'tl-b';

interface CompareArticleFixture {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  coverImageUrl: string | null;
  dateText: string | null;
  startYear: number | null;
  endYear: number | null;
  category: { name: string } | null;
}

function compareArticle(
  id: string,
  overrides: Partial<CompareArticleFixture> = {},
): CompareArticleFixture {
  return {
    id,
    slug: `art-${id}`,
    title: `Bài ${id}`,
    summary: `Tóm tắt ${id}`,
    coverImageUrl: `/images/${id}.jpg`,
    dateText: null,
    startYear: null,
    endYear: null,
    category: { name: 'Sự kiện' },
    ...overrides,
  };
}

function compareRow(
  id: string,
  timelineId: string,
  year: number,
  overrides: {
    endYear?: number | null;
    articles?: CompareArticleFixture[];
  } = {},
) {
  const articles = overrides.articles ?? [compareArticle(id)];
  return {
    id,
    title: `Mốc ${id}`,
    description: null,
    imageUrl: null,
    dateText: null,
    year,
    month: null,
    day: null,
    endYear: overrides.endYear ?? null,
    timelineId,
    timeline: {
      slug: `slug-${timelineId}`,
      title: `Title ${timelineId}`,
      topicId: 'topic-1',
      topic: { name: 'Topic 1' },
    },
    articles: articles.map((article) => ({ article })),
  };
}

function buildPrisma() {
  return {
    timeline: { findFirst: jest.fn(), findMany: jest.fn() },
    timelineNode: { findMany: jest.fn(), count: jest.fn() },
    topic: { findMany: jest.fn() },
  };
}

describe('PublicTimelineQueryService', () => {
  let prisma: ReturnType<typeof buildPrisma>;
  let service: PublicTimelineQueryService;

  beforeEach(() => {
    prisma = buildPrisma();
    service = new PublicTimelineQueryService(
      prisma as unknown as PrismaService,
    );
  });

  describe('getTimelineNodes', () => {
    it('ném 404 khi timeline không tồn tại hoặc chưa xuất bản', async () => {
      prisma.timeline.findFirst.mockResolvedValue(null);
      await expect(
        service.getTimelineNodes('missing', {}),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.timelineNode.findMany).not.toHaveBeenCalled();
    });

    it('phân trang và tính hasMore, sort displayOrder giữ mốc year: null', async () => {
      prisma.timeline.findFirst.mockResolvedValue({ id: TL_A, slug: 'a' });
      prisma.timelineNode.findMany.mockResolvedValue([
        {
          id: 'n1',
          year: null,
          month: null,
          day: null,
          endYear: null,
          dateText: 'Thời tiền sử',
          articles: [],
        },
      ]);
      prisma.timelineNode.count.mockResolvedValue(5);

      const res = await service.getTimelineNodes('a', { offset: 2, limit: 1 });

      expect(prisma.timelineNode.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 2,
          take: 1,
          orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }],
        }),
      );
      expect(res).toMatchObject({
        timelineId: TL_A,
        slug: 'a',
        offset: 2,
        limit: 1,
        total: 5,
        hasMore: true,
      });
      expect(res.items[0]).toMatchObject({
        id: 'n1',
        year: null,
        dateLabel: 'Thời tiền sử',
        article: null,
      });
    });

    it('hasMore=false ở trang cuối', async () => {
      prisma.timeline.findFirst.mockResolvedValue({ id: TL_A, slug: 'a' });
      prisma.timelineNode.findMany.mockResolvedValue([]);
      prisma.timelineNode.count.mockResolvedValue(0);
      const res = await service.getTimelineNodes('a', {});
      expect(res.hasMore).toBe(false);
      expect(res.limit).toBe(20);
    });
  });

  describe('searchTimelineNodes', () => {
    it('giải nhánh topic con khi có rootTopicId', async () => {
      prisma.topic.findMany.mockResolvedValue([
        { id: 'root', parentId: null },
        { id: 'child', parentId: 'root' },
        { id: 'grand', parentId: 'child' },
        { id: 'other', parentId: null },
      ]);
      prisma.timelineNode.findMany.mockResolvedValue([]);
      prisma.timelineNode.count.mockResolvedValue(0);

      await service.searchTimelineNodes({
        rootTopicId: 'root',
        q: ' Trần ',
        categoryIds: 'c1, c2',
        yearFrom: 1200,
        yearTo: 1400,
      });

      const arg = prisma.timelineNode.findMany.mock.calls[0][0];
      const topicIn = arg.where.timeline.topicId.in as string[];
      expect(topicIn.sort()).toEqual(['child', 'grand', 'root']);
      expect(arg.orderBy).toEqual([
        { year: { sort: 'asc', nulls: 'last' } },
        { displayOrder: 'asc' },
      ]);
      expect(JSON.stringify(arg.where.AND)).toContain('Trần');
      expect(JSON.stringify(arg.where.AND)).toContain('"gte":1200');
      expect(JSON.stringify(arg.where.AND)).toContain('c2');
    });

    it('trả mốc year: null khi tìm theo q/dateText mà không lọc yearFrom/yearTo', async () => {
      prisma.timelineNode.findMany.mockResolvedValue([
        {
          id: 'n-null',
          year: null,
          month: null,
          day: null,
          endYear: null,
          dateText: 'Khoảng thời kỳ đồ đá',
          articles: [],
        },
      ]);
      prisma.timelineNode.count.mockResolvedValue(1);

      const res = await service.searchTimelineNodes({ q: 'đồ đá' });

      const arg = prisma.timelineNode.findMany.mock.calls[0][0];
      expect(arg.orderBy).toEqual([
        { year: { sort: 'asc', nulls: 'last' } },
        { displayOrder: 'asc' },
      ]);
      expect(JSON.stringify(arg.where.AND)).not.toContain('"year"');
      expect(res.items[0]).toMatchObject({
        id: 'n-null',
        year: null,
        dateLabel: 'Khoảng thời kỳ đồ đá',
      });
    });

    it('DTO chấp nhận năm tiền sử sâu (-500000)', async () => {
      const dto = plainToInstance(PublicTimelineNodesSearchQueryDto, {
        yearFrom: '-500000',
        yearTo: '-1000',
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
      expect(dto.yearFrom).toBe(-500000);
    });

    it('trả hasMore và không truy vấn topic khi không lọc topic', async () => {
      prisma.timelineNode.findMany.mockResolvedValue([
        {
          id: 'n1',
          year: 5,
          month: null,
          day: null,
          endYear: null,
          dateText: null,
          articles: [],
        },
        {
          id: 'n2',
          year: 6,
          month: null,
          day: null,
          endYear: null,
          dateText: null,
          articles: [],
        },
      ]);
      prisma.timelineNode.count.mockResolvedValue(3);
      const res = await service.searchTimelineNodes({ limit: 2 });
      expect(prisma.topic.findMany).not.toHaveBeenCalled();
      expect(res).toMatchObject({
        total: 3,
        offset: 0,
        limit: 2,
        hasMore: true,
      });
      expect(res.items).toHaveLength(2);
    });
  });

  describe('compareTimelines', () => {
    function mockNodes() {
      prisma.timeline.findFirst.mockImplementation(
        ({
          where,
        }: {
          where: { AND: Array<{ OR?: Array<{ id?: string }> }> };
        }) => {
          const id = where.AND[1].OR?.[0].id;
          return Promise.resolve(id === TL_A || id === TL_B ? { id } : null);
        },
      );
      prisma.timelineNode.findMany.mockImplementation(
        ({ where }: { where: { timelineId: { in: string[] } } }) =>
          Promise.resolve(
            where.timelineId.in[0] === TL_A
              ? [compareRow('a1', TL_A, -200), compareRow('a2', TL_A, 1000)]
              : [compareRow('b1', TL_B, 1000), compareRow('b2', TL_B, 1500)],
          ),
      );
    }

    it('ALL_YEARS trả hợp các năm, đếm overlap, phân trang', async () => {
      mockNodes();
      const res = await service.compareTimelines({
        leftScopeId: TL_A,
        rightScopeId: TL_B,
        mode: TimelineCompareMode.ALL_YEARS,
        limit: 2,
      });
      expect(res.totalYears).toBe(3);
      expect(res.overlapYearsCount).toBe(1);
      expect(res.hasMore).toBe(true);
      expect(res.rows.map((r) => r.year)).toEqual([-200, 1000]);
      expect(res.rows[0].yearLabel).toBe('200 TCN');
      expect(res.rows[1].left[0].primaryArticleSlug).toBe('art-a2');
      expect(res.rows[1].right[0].timelineId).toBe(TL_B);
    });

    it('OVERLAP_ONLY chỉ giữ các năm trùng nhưng vẫn trả totalYears là tổng năm cả hai bên', async () => {
      mockNodes();
      const res = await service.compareTimelines({
        leftScopeId: TL_A,
        rightScopeId: TL_B,
        mode: TimelineCompareMode.OVERLAP_ONLY,
      });
      expect(res.totalYears).toBe(3);
      expect(res.overlapYearsCount).toBe(1);
      expect(res.hasMore).toBe(false);
      expect(res.rows).toHaveLength(1);
      expect(res.rows[0].yearLabel).toBe('Năm 1000');
      expect(res.rows[0].left).toHaveLength(1);
      expect(res.rows[0].right).toHaveLength(1);
    });

    it('trả toàn bộ articles[] cho node nhiều bài, articleCount, primaryArticleSlug, endYear và không take: 1', async () => {
      const sharedArticle = compareArticle('shared', {
        title: 'Chiến thắng Bạch Đằng',
        dateText: 'Mùa đông năm 938',
        startYear: 938,
        endYear: 939,
        category: { name: 'Chiến dịch' },
      });
      const secondArticle = compareArticle('a2-second', {
        title: 'Ngô Quyền xưng vương',
        summary: null,
        coverImageUrl: null,
        dateText: null,
        startYear: -179,
        endYear: 43,
        category: null,
      });

      prisma.timeline.findFirst.mockImplementation(
        ({
          where,
        }: {
          where: { AND: Array<{ OR?: Array<{ id?: string }> }> };
        }) => {
          const id = where.AND[1].OR?.[0].id;
          return Promise.resolve(id === TL_A || id === TL_B ? { id } : null);
        },
      );
      prisma.timelineNode.findMany.mockImplementation(
        ({ where }: { where: { timelineId: { in: string[] } } }) =>
          Promise.resolve(
            where.timelineId.in[0] === TL_A
              ? [
                  compareRow('a1', TL_A, 938, {
                    endYear: 944,
                    articles: [sharedArticle, secondArticle],
                  }),
                  compareRow('a2', TL_A, 939, {
                    articles: [sharedArticle],
                  }),
                ]
              : [
                  compareRow('b1', TL_B, 938, {
                    articles: [],
                  }),
                ],
          ),
      );

      const res = await service.compareTimelines({
        leftScopeId: TL_A,
        rightScopeId: TL_B,
        mode: TimelineCompareMode.ALL_YEARS,
      });

      const selectArg = prisma.timelineNode.findMany.mock.calls[0][0].select;
      expect(selectArg.articles).toEqual({
        where: { article: { status: ContentStatus.PUBLISHED } },
        orderBy: { displayOrder: 'asc' },
        select: {
          article: {
            select: {
              id: true,
              slug: true,
              title: true,
              summary: true,
              coverImageUrl: true,
              dateText: true,
              startYear: true,
              endYear: true,
              category: { select: { name: true } },
            },
          },
        },
      });
      expect(selectArg.articles).not.toHaveProperty('take');

      expect(res.rows.map((r) => r.year)).toEqual([938, 939]);

      const leftNode938 = res.rows[0].left[0];
      expect(leftNode938.endYear).toBe(944);
      expect(leftNode938.articleCount).toBe(2);
      expect(leftNode938.primaryArticleSlug).toBe('art-shared');
      expect(leftNode938.articles).toEqual([
        {
          id: 'shared',
          slug: 'art-shared',
          title: 'Chiến thắng Bạch Đằng',
          categoryName: 'Chiến dịch',
          imageUrl: '/images/shared.jpg',
          dateLabel: 'Mùa đông năm 938',
          summary: 'Tóm tắt shared',
        },
        {
          id: 'a2-second',
          slug: 'art-a2-second',
          title: 'Ngô Quyền xưng vương',
          categoryName: null,
          imageUrl: null,
          dateLabel: '179 TCN – 43',
          summary: null,
        },
      ]);

      const leftNode939 = res.rows[1].left[0];
      expect(leftNode939.id).toBe('a2');
      expect(leftNode939.articleCount).toBe(1);
      expect(leftNode939.primaryArticleSlug).toBe('art-shared');
      expect(leftNode939.articles[0].id).toBe('shared');

      const rightNode938 = res.rows[0].right[0];
      expect(rightNode938.endYear).toBeNull();
      expect(rightNode938.articleCount).toBe(0);
      expect(rightNode938.primaryArticleSlug).toBeNull();
      expect(rightNode938.articles).toEqual([]);
    });

    it('phạm vi là topic: lấy timeline của cả nhánh', async () => {
      prisma.timeline.findFirst.mockResolvedValue(null);
      prisma.topic.findMany.mockResolvedValue([
        { id: 'root', parentId: null },
        { id: 'kid', parentId: 'root' },
      ]);
      prisma.timeline.findMany.mockResolvedValue([{ id: TL_A }]);
      prisma.timelineNode.findMany.mockResolvedValue([]);

      const res = await service.compareTimelines({
        leftScopeId: 'root',
        rightScopeId: 'root',
      });

      const arg = prisma.timeline.findMany.mock.calls[0][0];
      expect((arg.where.topicId.in as string[]).sort()).toEqual([
        'kid',
        'root',
      ]);
      expect(res.totalYears).toBe(0);
      expect(res.rows).toEqual([]);
    });
  });

  it('formatCompareYearLabel', () => {
    expect(formatCompareYearLabel(-479)).toBe('479 TCN');
    expect(formatCompareYearLabel(938)).toBe('Năm 938');
  });
});
