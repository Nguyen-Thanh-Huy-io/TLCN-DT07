import { NotFoundException } from '@nestjs/common';
import {
  ContentStatus,
  DifficultyLevel,
  HistoricalMapPinKind,
} from '@prisma/client';
import { QuizQuestionType } from '../quiz/types/quiz-question.types';
import { PublicHistoricalMapService } from './public-historical-map.service';
import type { PrismaService } from '../common/services/prisma.service';

describe('PublicHistoricalMapService', () => {
  it('trả về đúng ghim đã xuất bản và chỉ lộ slug liên kết khi Topic/Timeline/Article PUBLISHED', async () => {
    const sampleUrl = ['https:', '', 'example.org', 'thang-long'].join('/');
    const sampleCoverUrl = [
      'https:',
      '',
      'cdn.example.org',
      'thang-long.jpg',
    ].join('/');
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'pin-1',
        slug: 'lich-su-ha-noi',
        title: 'Hà Nội',
        summary: 'Trung tâm lịch sử.',
        latitude: 21.0285,
        longitude: 105.8542,
        pinKind: HistoricalMapPinKind.PROVINCE,
        displayOrder: 1,
        metadata: {
          sourceText: 'Đại Việt sử ký toàn thư',
          sourceUrl: sampleUrl,
          precision: 'EXACT',
          roleLabel: '  Kinh đô  ',
          timeLabel: '  1010 – 1802  ',
          emoji: '  🏯  ',
        },
        topic: {
          id: 't-1',
          slug: 'lich-su-ha-noi',
          status: ContentStatus.PUBLISHED,
        },
        timeline: {
          id: 'tl-1',
          slug: 'lich-su-ha-noi',
          status: ContentStatus.PUBLISHED,
          _count: { nodes: 58 },
        },
        timelineNode: {
          id: 'node-1',
          title: 'Chiếu dời đô',
        },
        article: {
          id: 'a-1',
          slug: 'hoang-thanh-thang-long',
          title: 'Hoàng thành Thăng Long',
          coverImageUrl: sampleCoverUrl,
          status: ContentStatus.PUBLISHED,
        },
      },
      {
        id: 'pin-2',
        slug: 'lich-su-quang-ninh',
        title: 'Quảng Ninh',
        summary: 'Đang biên soạn.',
        latitude: 21.0064,
        longitude: 107.2925,
        pinKind: HistoricalMapPinKind.PROVINCE,
        displayOrder: 2,
        metadata: null,
        topic: {
          id: 't-2',
          slug: 'lich-su-quang-ninh',
          status: ContentStatus.DRAFT,
        },
        timeline: {
          id: 'tl-2',
          slug: 'lich-su-quang-ninh',
          status: ContentStatus.DRAFT,
          _count: { nodes: 5 },
        },
        article: {
          id: 'a-2',
          slug: 'draft-art',
          title: 'Bài nháp',
          status: ContentStatus.DRAFT,
        },
      },
    ]);

    const prisma = {
      historicalMapPin: { findMany },
    } as unknown as PrismaService;
    const service = new PublicHistoricalMapService(prisma);
    const result = await service.getPublishedPins();

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isPublished: true },
        orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
      }),
    );
    expect(result).toHaveLength(2);
    expect(result[0].pinKind).toBe(HistoricalMapPinKind.PROVINCE);
    expect('startYear' in result[0]).toBe(false);
    expect('endYear' in result[0]).toBe(false);
    expect('dateText' in result[0]).toBe(false);
    expect(result[0].timelineSlug).toBe('lich-su-ha-noi');
    expect(result[0].timelineNodeId).toBe('node-1');
    expect(result[0].timelineNodeTitle).toBe('Chiếu dời đô');
    expect(result[0].timelineNodeCount).toBe(58);
    expect(result[0].articleSlug).toBe('hoang-thanh-thang-long');
    expect(result[0].articleTitle).toBe('Hoàng thành Thăng Long');
    expect(result[0].linkedArticles).toEqual([
      {
        id: 'a-1',
        slug: 'hoang-thanh-thang-long',
        title: 'Hoàng thành Thăng Long',
        coverImageUrl: sampleCoverUrl,
      },
    ]);
    expect(result[0].topicSlug).toBe('lich-su-ha-noi');
    expect(result[0].metadata).toEqual({
      sourceText: 'Đại Việt sử ký toàn thư',
      sourceUrl: sampleUrl,
      precision: 'EXACT',
      roleLabel: 'Kinh đô',
      timeLabel: '1010 – 1802',
      emoji: '🏯',
      articleIds: null,
    });

    expect(result[1].timelineSlug).toBeNull();
    expect(result[1].timelineNodeCount).toBe(0);
    expect(result[1].articleSlug).toBeNull();
    expect(result[1].articleTitle).toBeNull();
    expect(result[1].linkedArticles).toEqual([]);
    expect(result[1].topicSlug).toBeNull();
    expect(result[1].metadata).toBeNull();
  });

  it('parsePinMetadata giữ metadata chỉ có roleLabel/timeLabel/articleIds và trả null khi toàn khoảng trắng', async () => {
    const articleFindMany = jest
      .fn()
      .mockResolvedValue([{ id: 'art-1', slug: 'bai-1', title: 'Bài 1' }]);
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'pin-role-only',
        slug: 'tan-trao',
        title: 'Tân Trào',
        summary: null,
        latitude: 21.72,
        longitude: 105.45,
        pinKind: HistoricalMapPinKind.LANDMARK,
        displayOrder: 1,
        metadata: {
          roleLabel: '  Thủ đô Khu giải phóng  ',
          timeLabel: '   ',
        },
        topic: null,
        timeline: null,
        timelineNode: null,
        article: null,
      },
      {
        id: 'pin-time-only',
        slug: 'ba-dinh',
        title: 'Ba Đình',
        summary: null,
        latitude: 21.03,
        longitude: 105.83,
        pinKind: HistoricalMapPinKind.LANDMARK,
        displayOrder: 2,
        metadata: {
          timeLabel: '  02/09/1945  ',
        },
        topic: null,
        timeline: null,
        timelineNode: null,
        article: null,
      },
      {
        id: 'pin-articles-only',
        slug: 'dien-bien',
        title: 'Điện Biên',
        summary: null,
        latitude: 21.38,
        longitude: 103.01,
        pinKind: HistoricalMapPinKind.BATTLE,
        displayOrder: 3,
        metadata: {
          articleIds: ['  art-1  ', 'art-1', ''],
        },
        topic: null,
        timeline: null,
        timelineNode: null,
        article: null,
      },
      {
        id: 'pin-blank',
        slug: 'blank-pin',
        title: 'Ghim trống',
        summary: null,
        latitude: 21.0,
        longitude: 105.0,
        pinKind: HistoricalMapPinKind.LANDMARK,
        displayOrder: 4,
        metadata: {
          roleLabel: '   ',
          timeLabel: '',
          articleIds: ['   ', ''],
        },
        topic: null,
        timeline: null,
        timelineNode: null,
        article: null,
      },
    ]);

    const prisma = {
      historicalMapPin: { findMany },
      article: { findMany: articleFindMany },
    } as unknown as PrismaService;
    const service = new PublicHistoricalMapService(prisma);
    const result = await service.getPublishedPins();

    expect(result[0].metadata).toEqual({
      sourceText: null,
      sourceUrl: null,
      precision: null,
      roleLabel: 'Thủ đô Khu giải phóng',
      timeLabel: null,
      emoji: null,
      articleIds: null,
    });
    expect(result[1].metadata).toEqual({
      sourceText: null,
      sourceUrl: null,
      precision: null,
      roleLabel: null,
      timeLabel: '02/09/1945',
      emoji: null,
      articleIds: null,
    });
    expect(result[2].metadata).toEqual({
      sourceText: null,
      sourceUrl: null,
      precision: null,
      roleLabel: null,
      timeLabel: null,
      emoji: null,
      articleIds: ['art-1'],
    });
    expect(result[3].metadata).toBeNull();
  });

  it('getPublishedPins hydrate linkedArticles bằng 1 query batch (chỉ PUBLISHED), giữ đúng thứ tự, tối đa 5 bài và đồng bộ articleSlug/articleTitle', async () => {
    const pinFindMany = jest.fn().mockResolvedValue([
      {
        id: 'pin-multi',
        slug: 'ba-dinh',
        title: 'Ba Đình',
        summary: null,
        latitude: 21.0369,
        longitude: 105.8347,
        pinKind: HistoricalMapPinKind.LANDMARK,
        displayOrder: 1,
        metadata: {
          articleIds: ['a-draft', 'a-2', 'a-1', 'a-2', 'a-3', 'a-4', 'a-5'],
        },
        topic: null,
        timeline: null,
        timelineNode: null,
        article: {
          id: 'a-draft',
          slug: 'bai-nhap',
          title: 'Bài nháp',
          status: ContentStatus.DRAFT,
        },
      },
      {
        id: 'pin-only-draft-ids',
        slug: 'chi-nhap',
        title: 'Chỉ có bài nháp',
        summary: null,
        latitude: 21.1,
        longitude: 105.8,
        pinKind: HistoricalMapPinKind.LANDMARK,
        displayOrder: 2,
        metadata: { articleIds: ['a-draft'] },
        topic: null,
        timeline: null,
        timelineNode: null,
        article: {
          id: 'a-legacy-pub',
          slug: 'bai-legacy-lech',
          title: 'Không fallback khi có articleIds',
          status: ContentStatus.PUBLISHED,
        },
      },
    ]);
    const bai1CoverUrl = ['https:', '', 'cdn.example.org', 'bai-1.jpg'].join(
      '/',
    );
    const articleFindMany = jest.fn().mockResolvedValue([
      {
        id: 'a-1',
        slug: 'bai-1',
        title: 'Bài 1',
        coverImageUrl: bai1CoverUrl,
      },
      { id: 'a-3', slug: 'bai-3', title: 'Bài 3', coverImageUrl: null },
      { id: 'a-2', slug: 'bai-2', title: 'Bài 2' },
    ]);

    const prisma = {
      historicalMapPin: { findMany: pinFindMany },
      article: { findMany: articleFindMany },
    } as unknown as PrismaService;
    const service = new PublicHistoricalMapService(prisma);

    const result = await service.getPublishedPins();

    expect(articleFindMany).toHaveBeenCalledTimes(1);
    expect(articleFindMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['a-draft', 'a-2', 'a-1', 'a-3', 'a-4'] },
        status: ContentStatus.PUBLISHED,
      },
      select: { id: true, title: true, slug: true, coverImageUrl: true },
    });
    expect(result[0].metadata?.articleIds).toEqual([
      'a-draft',
      'a-2',
      'a-1',
      'a-3',
      'a-4',
    ]);
    expect(result[0].linkedArticles).toEqual([
      { id: 'a-2', slug: 'bai-2', title: 'Bài 2', coverImageUrl: null },
      {
        id: 'a-1',
        slug: 'bai-1',
        title: 'Bài 1',
        coverImageUrl: bai1CoverUrl,
      },
      { id: 'a-3', slug: 'bai-3', title: 'Bài 3', coverImageUrl: null },
    ]);
    expect(result[0].articleSlug).toBe('bai-2');
    expect(result[0].articleTitle).toBe('Bài 2');

    expect(result[1].linkedArticles).toEqual([]);
    expect(result[1].articleSlug).toBeNull();
    expect(result[1].articleTitle).toBeNull();
  });

  it('lọc đúng theo timelineSlug khi được truyền vào', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      historicalMapPin: { findMany },
    } as unknown as PrismaService;
    const service = new PublicHistoricalMapService(prisma);

    await service.getPublishedPins('lich-su-ha-noi');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isPublished: true,
          timeline: {
            slug: 'lich-su-ha-noi',
            status: ContentStatus.PUBLISHED,
          },
        },
      }),
    );
  });

  it('getPublishedTerritories trải phẳng các vùng GeoJSON hợp lệ từ cả legacy array lẫn format { territories, routes }', async () => {
    const timelineFindMany = jest.fn().mockResolvedValue([
      {
        slug: 'hai-ba-trung',
        title: 'Khởi nghĩa Hai Bà Trưng',
        mapTerritories: [
          {
            id: 't-1',
            name: 'Trưng Vương',
            strokeColor: '#2B1B17',
            fillColor: '#E89B73',
            fillOpacity: 0.4,
            dashed: false,
            startYear: 40,
            endYear: 43,
            labelLat: 21.0,
            labelLng: 105.8,
            timelineNodeId: 'node-1',
            geoJson: { type: 'Polygon', coordinates: [] },
          },
          { id: 'invalid-no-geojson', name: 'Bỏ qua' },
        ],
      },
      {
        slug: 'cach-mang-thang-tam',
        title: 'Cách mạng Tháng Tám',
        mapTerritories: {
          territories: [
            {
              id: 't-2',
              name: 'Khu Giải phóng Việt Bắc',
              strokeColor: '#8B1E24',
              fillColor: '#E89B73',
              fillOpacity: 0.42,
              dashed: false,
              startYear: 1945,
              endYear: 1945,
              labelLat: 22.15,
              labelLng: 105.85,
              areaKm2: 9361,
              adminCenter: '  Thành phố Việt Trì  ',
              changeNote: 'Hợp nhất ba tỉnh từ 2025.',
              sourceText: 'Nghị quyết 202/2025/QH15',
              timelineNodeId: 'node-2',
              geoJson: { type: 'FeatureCollection', features: [] },
            },
          ],
          routes: [],
        },
      },
    ]);
    const prisma = {
      timeline: { findMany: timelineFindMany },
    } as unknown as PrismaService;
    const service = new PublicHistoricalMapService(prisma);

    const territories = await service.getPublishedTerritories();
    expect(territories).toHaveLength(2);
    expect(territories[0].timelineSlug).toBe('hai-ba-trung');
    expect(territories[0].name).toBe('Trưng Vương');
    expect(territories[0].timelineNodeId).toBe('node-1');
    expect(territories[0].areaKm2).toBeNull();
    expect(territories[0].adminCenter).toBeNull();
    expect(territories[0].changeNote).toBeNull();
    expect(territories[0].sourceText).toBeNull();
    expect(territories[1].timelineSlug).toBe('cach-mang-thang-tam');
    expect(territories[1].name).toBe('Khu Giải phóng Việt Bắc');
    expect(territories[1].timelineNodeId).toBe('node-2');
    expect(territories[1].areaKm2).toBe(9361);
    expect(territories[1].adminCenter).toBe('Thành phố Việt Trì');
    expect(territories[1].changeNote).toBe('Hợp nhất ba tỉnh từ 2025.');
    expect(territories[1].sourceText).toBe('Nghị quyết 202/2025/QH15');
    expect(territories[0].boundaryScope).toBeNull();
    expect(territories[0].boundaryIds).toBeNull();
    expect(territories[1].boundaryScope).toBeNull();
    expect(territories[1].boundaryIds).toBeNull();
  });

  it('getPublishedTerritories giữ vùng boundaryScope + boundaryIds khi geoJson null và loại bỏ vùng thiếu cả hai', async () => {
    const timelineFindMany = jest.fn().mockResolvedValue([
      {
        slug: 'viet-nam-hien-dai',
        title: 'Việt Nam hiện đại',
        mapTerritories: {
          territories: [
            {
              id: 't-catalog',
              name: 'Đồng bằng sông Hồng',
              strokeColor: '#8B1E24',
              fillColor: '#E89B73',
              boundaryScope: 'VIETNAM',
              boundaryIds: ['  vn-hn  ', '', 'vn-hp', 'vn-hn'],
              geoJson: null,
            },
            {
              id: 't-world',
              name: 'Đông Dương',
              strokeColor: '#2B1B17',
              fillColor: '#C5A059',
              boundaryScope: 'WORLD',
              boundaryIds: ['VN', 'LA', 'KH'],
            },
            {
              id: 't-invalid-empty',
              name: 'Bỏ qua vì trống',
              boundaryScope: 'VIETNAM',
              boundaryIds: ['   '],
              geoJson: null,
            },
            {
              id: 't-invalid-geojson',
              name: 'Bỏ qua vì geoJson sai type',
              geoJson: { type: 'Point', coordinates: [105, 21] },
            },
          ],
          routes: [],
        },
      },
    ]);
    const prisma = {
      timeline: { findMany: timelineFindMany },
    } as unknown as PrismaService;
    const service = new PublicHistoricalMapService(prisma);

    const territories = await service.getPublishedTerritories();
    expect(territories).toHaveLength(2);
    expect(territories[0]).toEqual(
      expect.objectContaining({
        id: 't-catalog',
        boundaryScope: 'VIETNAM',
        boundaryIds: ['vn-hn', 'vn-hp'],
        geoJson: null,
        timelineSlug: 'viet-nam-hien-dai',
      }),
    );
    expect(territories[1]).toEqual(
      expect.objectContaining({
        id: 't-world',
        boundaryScope: 'WORLD',
        boundaryIds: ['VN', 'LA', 'KH'],
        geoJson: null,
        timelineSlug: 'viet-nam-hien-dai',
      }),
    );
  });

  it('getPublishedRoutes giải mã routes từ Timeline PUBLISHED, gắn slug ghim đã xuất bản và bỏ qua tuyến có đầu mút chưa xuất bản', async () => {
    const timelineFindMany = jest.fn().mockResolvedValue([
      {
        id: 'tl-cmtt',
        slug: 'cach-mang-thang-tam',
        mapTerritories: {
          territories: [],
          routes: [
            {
              id: 'r-1',
              fromPinId: 'pin-a',
              toPinId: 'pin-b',
              style: 'ADVANCE',
              label: '  Tiến về Thái Nguyên  ',
              curved: true,
              timelineNodeId: 'node-20-8',
            },
            {
              id: 'r-skip-unpublished',
              fromPinId: 'pin-a',
              toPinId: 'pin-draft',
              style: 'SEQUENCE',
              label: 'Bỏ qua vì đầu mút chưa publish',
              curved: false,
              timelineNodeId: null,
            },
            {
              id: 'r-skip-self',
              fromPinId: 'pin-a',
              toPinId: 'pin-a',
              style: 'TRADE',
            },
          ],
        },
      },
      {
        id: 'tl-legacy',
        slug: 'hai-ba-trung',
        mapTerritories: [{ id: 't-legacy' }],
      },
    ]);
    const pinFindMany = jest.fn().mockResolvedValue([
      { id: 'pin-a', slug: 'cmtt-1945-tan-trao' },
      { id: 'pin-b', slug: 'cmtt-1945-thai-nguyen' },
    ]);

    const prisma = {
      timeline: { findMany: timelineFindMany },
      historicalMapPin: { findMany: pinFindMany },
    } as unknown as PrismaService;
    const service = new PublicHistoricalMapService(prisma);

    const routes = await service.getPublishedRoutes('cach-mang-thang-tam');
    expect(timelineFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: ContentStatus.PUBLISHED,
          slug: 'cach-mang-thang-tam',
        }),
      }),
    );
    expect(pinFindMany).toHaveBeenCalledWith({
      where: {
        isPublished: true,
        timelineId: { in: ['tl-cmtt'] },
      },
      select: { id: true, slug: true },
    });
    expect(routes).toEqual([
      {
        id: 'r-1',
        fromPinId: 'pin-a',
        toPinId: 'pin-b',
        fromPinSlug: 'cmtt-1945-tan-trao',
        toPinSlug: 'cmtt-1945-thai-nguyen',
        style: 'ADVANCE',
        color: null,
        linePattern: null,
        animated: false,
        label: 'Tiến về Thái Nguyên',
        curved: true,
        timelineSlug: 'cach-mang-thang-tam',
        timelineNodeId: 'node-20-8',
      },
    ]);
  });

  describe('Quick Check (Ôn nhanh từ Ngân hàng câu hỏi)', () => {
    it('getQuickCheckQuestions trả mảng rỗng khi topicSlug rỗng hoặc chỉ khoảng trắng mà không truy vấn DB', async () => {
      const questionFindMany = jest.fn();
      const prisma = {
        question: { findMany: questionFindMany },
      } as unknown as PrismaService;
      const service = new PublicHistoricalMapService(prisma);

      await expect(service.getQuickCheckQuestions('')).resolves.toEqual({
        topicSlug: '',
        total: 0,
        questions: [],
      });
      await expect(service.getQuickCheckQuestions('   ')).resolves.toEqual({
        topicSlug: '',
        total: 0,
        questions: [],
      });
      expect(questionFindMany).not.toHaveBeenCalled();
    });

    it('getQuickCheckQuestions trả mảng rỗng khi topic không tồn tại hoặc chưa xuất bản', async () => {
      const questionFindMany = jest.fn().mockResolvedValue([]);
      const prisma = {
        question: { findMany: questionFindMany },
      } as unknown as PrismaService;
      const service = new PublicHistoricalMapService(prisma);

      const res = await service.getQuickCheckQuestions('khong-ton-tai');
      expect(res).toEqual({
        topicSlug: 'khong-ton-tai',
        total: 0,
        questions: [],
      });
      expect(questionFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            type: {
              in: [
                QuizQuestionType.SINGLE_CHOICE,
                QuizQuestionType.MULTIPLE_CHOICE,
                QuizQuestionType.TRUE_FALSE,
              ],
            },
            topics: {
              some: {
                slug: 'khong-ton-tai',
                status: ContentStatus.PUBLISHED,
              },
            },
          },
          take: 30,
          orderBy: [{ createdAt: 'asc' }],
        }),
      );
    });

    it('getQuickCheckQuestions ẩn toàn bộ đáp án đúng và lời giải trước khi nộp', async () => {
      const questionFindMany = jest.fn().mockResolvedValue([
        {
          id: 'q-sc',
          type: QuizQuestionType.SINGLE_CHOICE,
          prompt: 'Chiếu dời đô ban hành năm nào?',
          explanation: 'Năm 1010 Lý Công Uẩn dời đô.',
          difficulty: DifficultyLevel.EASY,
          points: 10,
          data: {
            options: [
              { id: 'a', text: '1010', isCorrect: true, explanation: 'Đúng' },
              { id: 'b', text: '1009', isCorrect: false, explanation: 'Sai' },
            ],
          },
        },
        {
          id: 'q-mc',
          type: QuizQuestionType.MULTIPLE_CHOICE,
          prompt: 'Chọn các thắng lợi năm 1945:',
          explanation: 'Hà Nội, Huế, Sài Gòn.',
          difficulty: DifficultyLevel.MEDIUM,
          points: 10,
          data: {
            options: [
              { id: 'x', text: 'Hà Nội 19/8', isCorrect: true },
              { id: 'y', text: 'Huế 23/8', isCorrect: true },
              { id: 'z', text: 'Năm 1954', isCorrect: false },
            ],
          },
        },
        {
          id: 'q-tf',
          type: QuizQuestionType.TRUE_FALSE,
          prompt: 'Tuyên ngôn Độc lập đọc ngày 2/9/1945.',
          explanation: 'Tại Quảng trường Ba Đình.',
          difficulty: DifficultyLevel.EASY,
          points: 10,
          data: {
            correctAnswer: true,
          },
        },
      ]);
      const prisma = {
        question: { findMany: questionFindMany },
      } as unknown as PrismaService;
      const service = new PublicHistoricalMapService(prisma);

      const res = await service.getQuickCheckQuestions(
        '  cach-mang-thang-tam  ',
      );
      expect(res.topicSlug).toBe('cach-mang-thang-tam');
      expect(res.total).toBe(3);
      expect(res.questions[0]).toEqual({
        id: 'q-sc',
        type: QuizQuestionType.SINGLE_CHOICE,
        prompt: 'Chiếu dời đô ban hành năm nào?',
        options: [
          { id: 'a', text: '1010' },
          { id: 'b', text: '1009' },
        ],
        difficulty: DifficultyLevel.EASY,
      });
      expect(res.questions[1]).toEqual({
        id: 'q-mc',
        type: QuizQuestionType.MULTIPLE_CHOICE,
        prompt: 'Chọn các thắng lợi năm 1945:',
        options: [
          { id: 'x', text: 'Hà Nội 19/8' },
          { id: 'y', text: 'Huế 23/8' },
          { id: 'z', text: 'Năm 1954' },
        ],
        difficulty: DifficultyLevel.MEDIUM,
      });
      expect(res.questions[2]).toEqual({
        id: 'q-tf',
        type: QuizQuestionType.TRUE_FALSE,
        prompt: 'Tuyên ngôn Độc lập đọc ngày 2/9/1945.',
        difficulty: DifficultyLevel.EASY,
      });
      for (const q of res.questions) {
        expect('explanation' in q).toBe(false);
        expect('correctAnswer' in q).toBe(false);
        for (const opt of q.options ?? []) {
          expect('isCorrect' in opt).toBe(false);
          expect('explanation' in opt).toBe(false);
        }
      }
    });

    it('checkQuickCheckAnswer chấm đúng/sai SINGLE_CHOICE bằng quiz-grading', async () => {
      const findFirst = jest.fn().mockResolvedValue({
        id: 'q-sc',
        type: QuizQuestionType.SINGLE_CHOICE,
        prompt: 'Chiếu dời đô năm nào?',
        explanation: 'Lý Công Uẩn dời đô năm 1010.',
        data: {
          options: [
            { id: 'a', text: '1010', isCorrect: true },
            { id: 'b', text: '938', isCorrect: false },
          ],
        },
      });
      const prisma = {
        question: { findFirst },
      } as unknown as PrismaService;
      const service = new PublicHistoricalMapService(prisma);

      await expect(service.checkQuickCheckAnswer('q-sc', 'a')).resolves.toEqual(
        {
          questionId: 'q-sc',
          isCorrect: true,
          explanation: 'Lý Công Uẩn dời đô năm 1010.',
          correctOptionIds: ['a'],
          correctAnswer: null,
        },
      );
      await expect(service.checkQuickCheckAnswer('q-sc', 'b')).resolves.toEqual(
        {
          questionId: 'q-sc',
          isCorrect: false,
          explanation: 'Lý Công Uẩn dời đô năm 1010.',
          correctOptionIds: ['a'],
          correctAnswer: null,
        },
      );
    });

    it('checkQuickCheckAnswer chấm đúng/sai MULTIPLE_CHOICE', async () => {
      const findFirst = jest.fn().mockResolvedValue({
        id: 'q-mc',
        type: QuizQuestionType.MULTIPLE_CHOICE,
        prompt: 'Chọn 2 mốc tháng 8/1945:',
        explanation: 'Hà Nội (19/8) và Huế (23/8).',
        data: {
          options: [
            { id: 'x', text: 'Hà Nội', isCorrect: true },
            { id: 'y', text: 'Huế', isCorrect: true },
            { id: 'z', text: 'Điện Biên Phủ', isCorrect: false },
          ],
        },
      });
      const prisma = {
        question: { findFirst },
      } as unknown as PrismaService;
      const service = new PublicHistoricalMapService(prisma);

      await expect(
        service.checkQuickCheckAnswer('q-mc', ['y', 'x']),
      ).resolves.toEqual({
        questionId: 'q-mc',
        isCorrect: true,
        explanation: 'Hà Nội (19/8) và Huế (23/8).',
        correctOptionIds: ['x', 'y'],
        correctAnswer: null,
      });
      await expect(
        service.checkQuickCheckAnswer('q-mc', ['x']),
      ).resolves.toEqual({
        questionId: 'q-mc',
        isCorrect: false,
        explanation: 'Hà Nội (19/8) và Huế (23/8).',
        correctOptionIds: ['x', 'y'],
        correctAnswer: null,
      });
    });

    it('checkQuickCheckAnswer chấm đúng/sai TRUE_FALSE', async () => {
      const findFirst = jest.fn().mockResolvedValue({
        id: 'q-tf',
        type: QuizQuestionType.TRUE_FALSE,
        prompt: 'Tuyên ngôn Độc lập đọc ngày 2/9/1945.',
        explanation: null,
        data: {
          correctAnswer: true,
        },
      });
      const prisma = {
        question: { findFirst },
      } as unknown as PrismaService;
      const service = new PublicHistoricalMapService(prisma);

      await expect(
        service.checkQuickCheckAnswer('q-tf', true),
      ).resolves.toEqual({
        questionId: 'q-tf',
        isCorrect: true,
        explanation: null,
        correctOptionIds: [],
        correctAnswer: true,
      });
      await expect(
        service.checkQuickCheckAnswer('q-tf', false),
      ).resolves.toEqual({
        questionId: 'q-tf',
        isCorrect: false,
        explanation: null,
        correctOptionIds: [],
        correctAnswer: true,
      });
    });

    it('checkQuickCheckAnswer ném NotFoundException khi không tìm thấy câu hỏi', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      const prisma = {
        question: { findFirst },
      } as unknown as PrismaService;
      const service = new PublicHistoricalMapService(prisma);

      await expect(
        service.checkQuickCheckAnswer('missing-id', 'a'),
      ).rejects.toThrow(NotFoundException);
      await expect(service.checkQuickCheckAnswer('   ', 'a')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
