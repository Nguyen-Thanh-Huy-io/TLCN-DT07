import appConfig from '../common/config/app.config';
import { GoogleAiProviderMode } from '../common/services/google-ai.types';
import {
  CONCEPT_CANVAS_MESSAGES,
  ConceptCanvasEngine,
} from './concept-canvas.constant';
import { ConceptCanvasService } from './concept-canvas.service';

const mockUrl = (host: string, path: string) =>
  ['https:/', host, path].join('/');

describe('ConceptCanvasService — Pure RAG & Google Search Grounding', () => {
  const originalCorpus = appConfig.google_cloud_rag_corpus;

  let mockPrisma: {
    article: { findFirst: jest.Mock; findMany: jest.Mock };
  };
  let mockGoogleAi: {
    isConfigured: jest.Mock;
    generateJson: jest.Mock;
    retrieveRagContexts: jest.Mock;
    generateGroundedJson: jest.Mock;
  };
  let service: ConceptCanvasService;

  beforeEach(() => {
    appConfig.google_cloud_rag_corpus =
      'projects/hisgo/locations/us-central1/ragCorpora/123';
    mockPrisma = {
      article: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    mockGoogleAi = {
      isConfigured: jest.fn().mockReturnValue(true),
      generateJson: jest.fn(),
      retrieveRagContexts: jest.fn().mockResolvedValue([]),
      generateGroundedJson: jest.fn(),
    };
    service = new ConceptCanvasService(
      mockPrisma as never,
      mockGoogleAi as never,
    );
  });

  afterAll(() => {
    appConfig.google_cloud_rag_corpus = originalCorpus;
  });

  it('Google OFF + chủ đề ngoài kho ("lịch sử Man Utd"): trả OUT_OF_CORPUS, KHÔNG quét DB và KHÔNG lấy ảnh bài rác', async () => {
    const res = await service.explore({
      prompt: 'lịch sử Man Utd',
      useGoogleSearch: false,
    });

    expect(res.engine).toBe(ConceptCanvasEngine.OUT_OF_CORPUS);
    expect(res.matchedArticles).toEqual([]);
    expect(mockGoogleAi.generateGroundedJson).not.toHaveBeenCalled();
    expect(res.imageUrl).toBeNull();
    expect(res.prompts).toEqual([]);
    expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
  });

  it('Google OFF + chủ đề có trong Vertex RAG: chỉ hydrate theo đúng slug bài viết từ groundingChunks', async () => {
    mockGoogleAi.retrieveRagContexts.mockResolvedValueOnce([
      {
        uri: 'gs://hisgo-rag/hisgo/articles/chien-thang-bach-dang-938.md',
        title: 'chien-thang-bach-dang-938.md',
        text: 'Chiến thắng Bạch Đằng năm 938.',
      },
    ]);
    mockGoogleAi.generateGroundedJson.mockResolvedValue({
      data: {
        groundedInCorpus: true,
        sourceIndices: [1],
        periodLabel: '938 · Thời Ngô',
        text: '**[Ngô Quyền](Ngô Quyền)** đại phá quân Nam Hán trên sông Bạch Đằng.',
        prompts: ['Trận địa cọc gỗ Bạch Đằng vận hành thế nào?'],
      },
      groundingChunks: [],
      webSearchQueries: [],
      usedRag: false,
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    });

    mockPrisma.article.findMany.mockResolvedValue([
      {
        id: 'art-938',
        slug: 'chien-thang-bach-dang-938',
        title: 'Chiến thắng Bạch Đằng năm 938',
        summary: 'Chấm dứt hơn 1.000 năm Bắc thuộc.',
        dateText: '938',
        coverImageUrl: mockUrl('cdn.example.com', 'bach-dang.jpg'),
        contentBlocks: [],
        category: { name: 'Chiến dịch & Trận đánh' },
        topic: { name: 'Buổi đầu độc lập' },
      },
    ]);

    const res = await service.explore({
      prompt: 'Chiến thắng Bạch Đằng 938',
      useGoogleSearch: false,
    });

    expect(mockGoogleAi.retrieveRagContexts).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'Chiến thắng Bạch Đằng 938' }),
    );
    expect(mockGoogleAi.generateGroundedJson).toHaveBeenCalledWith(
      expect.objectContaining({
        userPrompt: expect.stringContaining('Chiến thắng Bạch Đằng năm 938.'),
      }),
    );
    expect(
      mockGoogleAi.generateGroundedJson.mock.calls[0][0],
    ).not.toHaveProperty('ragCorpus');
    expect(res.engine).toBe(ConceptCanvasEngine.VERTEX_RAG);
    expect(mockPrisma.article.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          slug: { in: ['chien-thang-bach-dang-938'] },
          status: 'PUBLISHED',
        },
      }),
    );
    expect(res.matchedArticles).toHaveLength(1);
    expect(res.imageUrl).toBe(mockUrl('cdn.example.com', 'bach-dang.jpg'));
  });

  it('từ chối chỉ số nguồn ngoài danh sách khi không có bài ghim', async () => {
    mockGoogleAi.retrieveRagContexts.mockResolvedValue([
      {
        uri: 'gs://bucket/books/source.pdf',
        title: 'Sử liệu',
        text: 'Ngô Quyền',
      },
    ]);
    mockGoogleAi.generateGroundedJson.mockResolvedValue({
      data: { groundedInCorpus: true, text: 'Ngô Quyền', sourceIndices: [99] },
    });
    const result = await service.explore({ prompt: 'Ngô Quyền' });
    expect(result.engine).toBe(ConceptCanvasEngine.OUT_OF_CORPUS);
    expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
  });

  it('dùng bài ghim đã xuất bản nếu truy xuất tạm thời lỗi', async () => {
    mockGoogleAi.retrieveRagContexts.mockResolvedValue(null);
    mockPrisma.article.findFirst.mockResolvedValue({
      id: 'art-1',
      slug: 'lam-son',
      title: 'Khởi nghĩa Lam Sơn',
      summary: 'Lê Lợi dựng cờ khởi nghĩa năm 1418.',
      contentBlocks: [],
    });
    mockGoogleAi.generateGroundedJson.mockResolvedValue({
      data: {
        groundedInCorpus: true,
        sourceIndices: [],
        text: 'Lê Lợi dựng cờ khởi nghĩa năm 1418.',
      },
    });
    const result = await service.explore({
      prompt: 'Lê Lợi',
      articleSlug: 'lam-son',
    });
    expect(mockGoogleAi.generateGroundedJson).toHaveBeenCalledWith(
      expect.objectContaining({
        systemPrompt: expect.stringContaining(
          'Lê Lợi dựng cờ khởi nghĩa năm 1418.',
        ),
      }),
    );
    expect(result.matchedArticles.map((article) => article.slug)).toEqual([
      'lam-son',
    ]);
  });

  it('Google ON: trả về đầy đủ webSources & webSearchQueries từ groundingMetadata và chặn câu hỏi phi lịch sử', async () => {
    mockGoogleAi.generateGroundedJson.mockResolvedValueOnce({
      data: {
        isHistoricalScope: true,
        periodLabel: '1878 – Nay · Lịch sử Bóng đá Anh',
        text: 'Khởi đầu từ **[Newton Heath](Newton Heath LYR 1878)** năm 1878.',
        prompts: ['Thảm họa Munich 1958 đã thay đổi CLB thế nào?'],
      },
      groundingChunks: [
        {
          uri: mockUrl('www.manutd.com', 'en/history'),
          title: 'History by Decade | Manchester United',
          domain: 'manutd.com',
          text: 'Founded in 1878 as Newton Heath LYR.',
          isWeb: true,
        },
      ],
      webSearchQueries: ['history of Manchester United 1878'],
      usedRag: false,
      usedGoogleSearch: true,
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    });

    const validRes = await service.explore({
      prompt: 'lịch sử Man Utd',
      useGoogleSearch: true,
    });

    expect(validRes.engine).toBe(ConceptCanvasEngine.GOOGLE_GROUNDED);
    expect(validRes.webSearchQueries).toEqual([
      'history of Manchester United 1878',
    ]);
    expect(validRes.webSources).toEqual([
      {
        title: 'History by Decade | Manchester United',
        uri: mockUrl('www.manutd.com', 'en/history'),
        domain: 'manutd.com',
        snippet: 'Founded in 1878 as Newton Heath LYR.',
      },
    ]);

    mockGoogleAi.generateGroundedJson.mockResolvedValueOnce({
      data: {
        isHistoricalScope: false,
        periodLabel: '',
        text: '',
        prompts: [],
      },
      groundingChunks: [],
      webSearchQueries: [],
      usedRag: false,
      usedGoogleSearch: true,
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    });

    const rejectedRes = await service.explore({
      prompt: 'viết code quicksort bằng python',
      useGoogleSearch: true,
    });

    expect(rejectedRes.engine).toBe(ConceptCanvasEngine.OUT_OF_CORPUS);
    expect(rejectedRes.prompts).toEqual([]);
    expect(rejectedRes.entityLabel).toBeNull();
    expect(rejectedRes.relationLabel).toBeNull();
    expect(mockGoogleAi.retrieveRagContexts).not.toHaveBeenCalled();
  });

  it('Trả entityLabel & relationLabel tự do: ẩn relationLabel ở node gốc, giữ khi có parentTitle, và fallback entityLabel từ category.name', async () => {
    mockGoogleAi.retrieveRagContexts.mockResolvedValueOnce([
      {
        uri: 'gs://hisgo-rag/hisgo/articles/chien-thang-bach-dang-938.md',
        title: 'chien-thang-bach-dang-938.md',
        text: 'Chiến thắng Bạch Đằng năm 938.',
      },
    ]);
    mockGoogleAi.generateGroundedJson.mockResolvedValueOnce({
      data: {
        groundedInCorpus: true,
        sourceIndices: [1],
        periodLabel: '938 · Thời Ngô',
        entityLabel: '',
        relationLabel: 'Không được hiện ở node gốc',
        text: '**[Ngô Quyền](Ngô Quyền)** đánh tan quân Nam Hán.',
        prompts: ['Ngô Quyền đã bố trí bãi cọc như thế nào?'],
      },
      groundingChunks: [],
      webSearchQueries: [],
      usedRag: false,
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    });

    mockPrisma.article.findMany.mockResolvedValueOnce([
      {
        id: 'art-938',
        slug: 'chien-thang-bach-dang-938',
        title: 'Chiến thắng Bạch Đằng năm 938',
        summary: 'Chấm dứt Bắc thuộc.',
        dateText: '938',
        coverImageUrl: null,
        contentBlocks: [],
        category: { name: 'Chiến dịch & Trận đánh' },
        topic: { name: 'Buổi đầu độc lập' },
      },
    ]);

    const rootRes = await service.explore({
      prompt: 'Chiến thắng Bạch Đằng 938',
      useGoogleSearch: false,
    });

    expect(rootRes.entityLabel).toBe('Chiến dịch & Trận đánh');
    expect(rootRes.relationLabel).toBeNull();
    expect(rootRes.relationNote).toBeNull();

    mockGoogleAi.retrieveRagContexts.mockResolvedValueOnce([
      {
        uri: 'gs://hisgo-rag/hisgo/articles/ngo-quyen.md',
        title: 'ngo-quyen.md',
        text: 'Ngô Quyền.',
      },
    ]);
    mockGoogleAi.generateGroundedJson.mockResolvedValueOnce({
      data: {
        groundedInCorpus: true,
        sourceIndices: [1],
        periodLabel: '898 – 944',
        entityLabel: 'Nhân vật lịch sử',
        relationLabel: 'Chỉ huy trận đánh',
        relationNote:
          'Ngô Quyền là người trực tiếp bày trận địa cọc gỗ và chỉ huy quân dân đánh bại quân Nam Hán năm 938.',
        text: 'Ngô Quyền là vị vua mở đầu thời kỳ tự chủ.',
        prompts: ['Nhà Ngô sau năm 939 phát triển thế nào?'],
      },
      groundingChunks: [],
      webSearchQueries: [],
      usedRag: false,
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    });

    expect(mockGoogleAi.generateJson).not.toHaveBeenCalled();
    mockGoogleAi.generateJson.mockResolvedValueOnce({
      query: 'Vai trò Ngô Quyền trong trận Bạch Đằng 938',
    });
    mockPrisma.article.findMany.mockResolvedValueOnce([
      { id: 'art-1', title: 'Bài đã xuất bản' },
    ]);
    const childRes = await service.explore({
      prompt: 'Ngô Quyền',
      parentTitle: 'Chiến thắng Bạch Đằng 938',
      rootTitle: 'Lịch sử Việt Nam',
      parentPeriodLabel: '938',
      parentEntityLabel: 'Trận đánh',
      parentArticleIds: ['art-1', 'hidden'],
      parentText: 'Đánh bại quân Nam Hán',
      useGoogleSearch: false,
    });

    expect(mockGoogleAi.retrieveRagContexts).toHaveBeenLastCalledWith(
      expect.objectContaining({
        query: 'Vai trò Ngô Quyền trong trận Bạch Đằng 938',
      }),
    );
    expect(mockGoogleAi.generateGroundedJson).toHaveBeenLastCalledWith(
      expect.objectContaining({
        userPrompt: expect.stringContaining(
          'Chiến thắng Bạch Đằng 938 — Ngô Quyền',
        ),
      }),
    );
    expect(mockPrisma.article.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ['art-1', 'hidden'] }, status: 'PUBLISHED' },
        select: { id: true, title: true },
      }),
    );
    expect(mockGoogleAi.generateJson).toHaveBeenCalledWith(
      expect.objectContaining({
        userPrompt: expect.stringContaining('Bài đã xuất bản'),
      }),
    );
    expect(mockGoogleAi.generateGroundedJson).toHaveBeenLastCalledWith(
      expect.objectContaining({
        systemPrompt: expect.stringContaining('Đánh bại quân Nam Hán'),
      }),
    );
    expect(childRes.entityLabel).toBe('Nhân vật lịch sử');
    expect(childRes.relationLabel).toBe('Chỉ huy trận đánh');
    expect(childRes.relationNote).toContain('Ngô Quyền');
  });

  it('Google OFF: từ chối thẳng với NON_HISTORICAL_REJECTED khi isHistoricalScope=false', async () => {
    mockGoogleAi.retrieveRagContexts.mockResolvedValueOnce([
      {
        uri: 'gs://hisgo-rag/hisgo/articles/nha-tran.md',
        title: 'nha-tran.md',
        text: 'Tư liệu lịch sử không liên quan tới ReactJS.',
      },
    ]);
    mockGoogleAi.generateGroundedJson.mockResolvedValueOnce({
      data: {
        isHistoricalScope: false,
        groundedInCorpus: false,
        sourceIndices: [],
        periodLabel: '',
        entityLabel: null,
        relationLabel: null,
        relationNote: null,
        text: '',
        prompts: [],
      },
      groundingChunks: [],
      webSearchQueries: [],
      usedRag: false,
      usedGoogleSearch: false,
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    });

    const res = await service.explore({
      prompt: 'Hướng dẫn lập trình ReactJS cơ bản',
      useGoogleSearch: false,
    });

    expect(res.engine).toBe(ConceptCanvasEngine.OUT_OF_CORPUS);
    expect(res.periodLabel).toBe(
      CONCEPT_CANVAS_MESSAGES.OUT_OF_SCOPE_PERIOD_LABEL,
    );
    expect(res.text).toBe(CONCEPT_CANVAS_MESSAGES.NON_HISTORICAL_REJECTED);
    expect(res.matchedArticles).toEqual([]);
  });
});
