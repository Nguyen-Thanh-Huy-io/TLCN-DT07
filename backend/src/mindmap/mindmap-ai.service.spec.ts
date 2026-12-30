import { BadRequestException } from '@nestjs/common';
import { GoogleAiService } from '../common/services/google-ai.service';
import config from '../common/config/app.config';
import { MindmapAiService } from './mindmap-ai.service';
import {
  MindmapAiEngine,
  MindmapApplyMode,
  MindmapBranchColor,
  MindmapStructure,
} from './mindmap.constant';

const mockUrl = (host: string, path: string) =>
  ['https:/', host, path].join('/');

describe('MindmapAiService', () => {
  let service: MindmapAiService;
  let mockPrisma: {
    note: { findMany: jest.Mock };
    article: { findMany: jest.Mock };
    lesson: { findMany: jest.Mock };
  };
  const originalKey = config.gemini_api_key;
  const originalSa = config.google_cloud_service_account_json;
  const originalCreds = config.google_application_credentials;
  const originalRagCorpus = config.google_cloud_rag_corpus;

  beforeEach(() => {
    config.gemini_api_key = '';
    config.google_application_credentials = '';
    config.google_cloud_service_account_json = '';
    config.google_cloud_rag_corpus = '';
    mockPrisma = {
      note: { findMany: jest.fn().mockResolvedValue([]) },
      article: { findMany: jest.fn().mockResolvedValue([]) },
      lesson: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new MindmapAiService(mockPrisma as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    config.gemini_api_key = originalKey;
    config.google_cloud_service_account_json = originalSa;
    config.google_application_credentials = originalCreds;
    config.google_cloud_rag_corpus = originalRagCorpus;
  });

  it('nối nhánh lấy nguồn từ nút được chọn và không tìm bài viết theo lời nhắc chung', async () => {
    const parentArticle = '11111111-1111-4111-8111-111111111111';
    const selectedArticle = '22222222-2222-4222-8222-222222222222';
    const existingGraph = {
      nodes: [
        {
          id: 'root',
          title: 'Lịch sử Việt Nam',
          articleRef: { id: parentArticle },
        },
        {
          id: 'focus',
          title: 'Văn Lang',
          articleRefs: [{ id: selectedArticle }],
        },
      ],
      edges: [{ id: 'e-root-focus', fromId: 'root', toId: 'focus' }],
    };

    const result = await service.generatePreview('user-1', {
      existingGraph,
      selectedNodeId: 'focus',
      applyMode: MindmapApplyMode.EXPAND_NODE,
      prompt: 'Mở rộng thêm',
      autoDetectStructure: true,
      structure: MindmapStructure.ORG_CHART,
    });

    expect(mockPrisma.article.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.article.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { in: [selectedArticle] } }),
      }),
    );
    expect(result.structure).toBe(MindmapStructure.ORG_CHART);
    const addedEdges = result.graph.edges.filter(
      (edge) => edge.id !== 'e-root-focus',
    );
    expect(addedEdges.length).toBeGreaterThan(0);
    expect(addedEdges.every((edge) => edge.fromId === 'focus')).toBe(true);
  });

  it('không tự tìm nguồn theo từ khóa chung hoặc chuyển sang gốc khi nối nhánh', async () => {
    const existingGraph = {
      nodes: [{ id: 'root', title: 'Văn Lang' }],
      edges: [],
    };
    await service.generatePreview('user-1', {
      existingGraph,
      selectedNodeId: 'root',
      applyMode: MindmapApplyMode.EXPAND_NODE,
      prompt: 'Mở rộng thêm',
    });
    expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
    await expect(
      service.generatePreview('user-1', {
        existingGraph,
        selectedNodeId: 'deleted',
        applyMode: MindmapApplyMode.EXPAND_NODE,
        prompt: 'Mở rộng thêm',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('ném BadRequestException khi không có prompt lẫn nguồn dữ liệu nào', async () => {
    await expect(
      service.generatePreview('user-1', {
        includeNotes: false,
        articleIds: [],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('dựng sơ đồ phân cấp 3 tầng bằng Heuristic từ prompt ("Bạn muốn xây dựng cái gì?") ngay cả khi DB chưa có dữ liệu', async () => {
    const res = await service.generatePreview('user-1', {
      prompt:
        'Khởi nghĩa Lam Sơn (1418–1427): Bối cảnh nhà Minh đô hộ; Lê Lợi dựng cờ tại Lam Sơn; Chiến thắng Chi Lăng - Xương Giang.',
      structure: MindmapStructure.LOGIC_CHART,
      includeNotes: false,
    });

    expect(res.engine).toBe(MindmapAiEngine.HEURISTIC);
    expect(res.title).toContain('Khởi nghĩa Lam Sơn');
    expect(res.graph.structure).toBe(MindmapStructure.LOGIC_CHART);
    expect(res.graph.nodes[0].id).toBe('n-root');
    expect(res.graph.nodes.length).toBeGreaterThanOrEqual(9);
    expect(res.graph.edges.length).toBeGreaterThanOrEqual(8);
  });

  it('kết hợp bài viết đã lưu (kèm articleRef) và ghi chú cá nhân vào sơ đồ', async () => {
    mockPrisma.article.findMany.mockResolvedValue([
      {
        id: 'art-1',
        slug: 'nha-tran',
        title: 'Vương triều Nhà Trần',
        summary: 'Ba lần đánh thắng quân Nguyên - Mông.',
        dateText: '1225 – 1400',
        contentBlocks: [{ type: 'HEADING', text: 'Hội nghị Diên Hồng' }],
      },
    ]);
    mockPrisma.note.findMany.mockResolvedValue([
      {
        id: 'note-1',
        title: 'Hịch tướng sĩ',
        content: 'Trần Quốc Tuấn soạn để khích lệ tướng sĩ.',
        highlightText: 'Hịch tướng sĩ',
      },
    ]);

    const res = await service.generatePreview('user-1', {
      includeNotes: true,
      articleIds: ['11111111-1111-4111-8111-111111111111'],
    });

    expect(res.engine).toBe(MindmapAiEngine.HEURISTIC);
    expect(res.articleCount).toBe(1);
    expect(res.noteCount).toBe(1);
    expect(res.graph.nodes.some((n) => n.articleRef?.slug === 'nha-tran')).toBe(
      true,
    );
  });

  it('gọi Gemini Flash khi có gemini_api_key và gắn articleRef theo mã bài viết đã chọn', async () => {
    config.gemini_api_key = 'test-gemini-key';
    mockPrisma.article.findMany.mockResolvedValue([
      {
        id: 'art-dbp',
        slug: 'chien-dich-dien-bien-phu',
        title: 'Chiến dịch Điện Biên Phủ',
        summary: 'Lừng lẫy năm châu, chấn động địa cầu.',
        dateText: '1954',
        contentBlocks: [],
      },
    ]);

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    title: 'Chiến dịch Điện Biên Phủ 1954',
                    periodLabel: '13/3 – 7/5/1954',
                    nodes: [
                      {
                        id: 'n-root',
                        x: 420,
                        y: 240,
                        title: 'Chiến dịch Điện Biên Phủ',
                        sourceIndices: ['A1'],
                        color: MindmapBranchColor.CRIMSON,
                      },
                      {
                        id: 'n-1',
                        x: 700,
                        y: 180,
                        title: '3 đợt tiến công',
                        note: 'Đánh chắc, tiến chắc',
                        color: MindmapBranchColor.GOLD,
                      },
                    ],
                    edges: [{ id: 'e-1', fromId: 'n-root', toId: 'n-1' }],
                  }),
                },
              ],
            },
          },
        ],
      }),
    } as Response);

    const res = await service.generatePreview('user-1', {
      prompt: 'Chiến dịch Điện Biên Phủ',
      articleIds: ['11111111-1111-4111-8111-111111111111'],
      useRagExpansion: false,
    });

    expect(res.engine).toBe(MindmapAiEngine.GEMINI_FLASH);
    expect(res.title).toBe('Chiến dịch Điện Biên Phủ 1954');
    expect(res.graph.nodes).toHaveLength(2);
    expect(res.graph.nodes[0].articleRef?.slug).toBe(
      'chien-dich-dien-bien-phu',
    );
    fetchSpy.mockRestore();
  });

  it('tự động gán imageUrl và trích xuất nguồn dẫn chứng (articleRef & externalUrl) cho các node', async () => {
    config.gemini_api_key = 'test-gemini-key';
    mockPrisma.article.findMany.mockResolvedValue([
      {
        id: 'art-lam-son',
        slug: 'khoi-nghia-lam-son',
        title: 'Khởi nghĩa Lam Sơn',
        summary: 'Cuộc khởi nghĩa chống quân Minh thắng lợi vẻ vang.',
        dateText: '1418 – 1427',
        coverImageUrl: mockUrl('hisgo.vn', 'images/lam-son.jpg'),
        contentBlocks: [],
      },
    ]);

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    title: 'Khởi nghĩa Lam Sơn (1418–1427)',
                    nodes: [
                      {
                        id: 'n-root',
                        x: 420,
                        y: 240,
                        title: 'Khởi nghĩa Lam Sơn',
                        sourceIndices: ['A1'],
                        color: MindmapBranchColor.CRIMSON,
                      },
                      {
                        id: 'n-1',
                        x: 700,
                        y: 180,
                        title: 'Chiến thắng Chi Lăng - Xương Giang',
                        color: MindmapBranchColor.GOLD,
                      },
                    ],
                    edges: [{ id: 'e-1', fromId: 'n-root', toId: 'n-1' }],
                  }),
                },
              ],
            },
            groundingMetadata: {
              webSearchQueries: ['khởi nghĩa Lam Sơn 1418 1427'],
              groundingChunks: [
                {
                  web: {
                    uri: mockUrl('vi.wikipedia.org', 'wiki/Khởi_nghĩa_Lam_Sơn'),
                    title: 'Khởi nghĩa Lam Sơn – Wikipedia',
                  },
                },
              ],
            },
          },
        ],
      }),
    } as Response);

    const res = await service.generatePreview('user-1', {
      prompt: 'Hãy phân tích cuộc Khởi nghĩa Lam Sơn',
      articleIds: ['11111111-1111-4111-8111-111111111111'],
      useRagExpansion: false,
      useGoogleSearch: true,
    });

    expect(res.engine).toBe(MindmapAiEngine.GEMINI_FLASH);
    expect(res.usedGoogleSearch).toBe(true);
    expect(res.webSearchQueries).toEqual(['khởi nghĩa Lam Sơn 1418 1427']);
    expect(res.webSources).toEqual([
      {
        title: 'Khởi nghĩa Lam Sơn – Wikipedia',
        uri: mockUrl('vi.wikipedia.org', 'wiki/Khởi_nghĩa_Lam_Sơn'),
        domain: 'vi.wikipedia.org',
      },
    ]);
    expect(res.provenance).toMatchObject({
      usedRag: false,
      usedGoogleSearch: true,
      strictSourceMode: false,
    });
    expect(res.pipelineSteps).toHaveLength(3);
    expect(res.pipelineSteps[1]).toContain('Google Search');
    expect(res.pipelineSteps[1]).toContain('1 truy vấn');
    expect(res.pipelineSteps[1]).toContain('1 nguồn web');
    expect(res.pipelineSteps[2]).toContain('2 nút, 1 liên kết');
    expect(res.pipelineSteps[2]).toContain('1 nguồn web');
    // Node gốc tự động có imageUrl từ coverImageUrl của bài viết khớp
    expect(res.graph.nodes[0].imageUrl).toBe(
      mockUrl('hisgo.vn', 'images/lam-son.jpg'),
    );
    // Node gốc có articleRef để mở Reader Drawer
    expect(res.graph.nodes[0].articleRef?.slug).toBe('khoi-nghia-lam-son');
    // Trích xuất nguồn dẫn chứng web URI vào externalUrl
    expect(res.graph.nodes[0].externalUrl).toBe(
      mockUrl('vi.wikipedia.org', 'wiki/Khởi_nghĩa_Lam_Sơn'),
    );
    fetchSpy.mockRestore();
  });

  it('ghi nhận pipelineSteps và provenance chính xác ở chế độ HISGO RAG kèm bài viết hydrate bổ sung', async () => {
    config.google_cloud_rag_corpus =
      'projects/hisgo/locations/us-central1/ragCorpora/history';
    const extraSlug = 'bach-dang-938';
    mockPrisma.article.findMany.mockResolvedValueOnce([
      {
        id: 'art-bach-dang',
        slug: extraSlug,
        title: 'Chiến thắng Bạch Đằng 938',
        summary: 'Ngô Quyền đánh tan quân Nam Hán.',
        dateText: '938',
        coverImageUrl: null,
        contentBlocks: [],
      },
    ]);

    const mockGoogleAi = {
      isConfigured: jest.fn().mockReturnValue(true),
      retrieveRagContexts: jest.fn().mockResolvedValue([
        {
          uri: mockUrl('hisgo.local', `bai-viet/${extraSlug}`),
          title: 'article-bach-dang-938.md',
          text: `Tư liệu /bai-viet/${extraSlug} về trận địa cọc ngầm sông Bạch Đằng.`,
          isWeb: false,
        },
        {
          uri: mockUrl('hisgo.local', 'rag/ngo-quyen'),
          title: 'ngo-quyen.md',
          text: 'Ngô Quyền lợi dụng thủy triều đánh thắng quân Nam Hán.',
          isWeb: false,
        },
      ]),
      generateGroundedJson: jest.fn().mockResolvedValue({
        data: {
          title: 'Chiến thắng Bạch Đằng 938',
          periodLabel: '938',
          nodes: [
            {
              id: 'n-root',
              x: 420,
              y: 240,
              title: 'Chiến thắng Bạch Đằng 938',
              color: MindmapBranchColor.CRIMSON,
            },
            {
              id: 'n-1',
              x: 700,
              y: 180,
              title: 'Trận địa cọc ngầm',
              sourceIndices: ['A1'],
              color: MindmapBranchColor.TEAL,
            },
          ],
          edges: [{ id: 'e-1', fromId: 'n-root', toId: 'n-1' }],
        },
        groundingChunks: [],
        webSearchQueries: [],
        usedRag: false,
        usedGoogleSearch: false,
      }),
      generateJson: jest.fn(),
    };

    const ragService = new MindmapAiService(
      mockPrisma as never,
      mockGoogleAi as never,
    );
    const res = await ragService.generatePreview('user-1', {
      prompt: 'Trận Bạch Đằng năm 938',
      useGoogleSearch: false,
      useRagExpansion: true,
    });

    expect(res.engine).toBe(MindmapAiEngine.GEMINI_FLASH);
    expect(res.usedGoogleSearch).toBe(false);
    expect(res.webSources).toEqual([]);
    expect(res.webSearchQueries).toEqual([]);
    expect(res.provenance).toMatchObject({
      usedRag: true,
      usedGoogleSearch: false,
      strictSourceMode: false,
    });
    expect(mockGoogleAi.generateJson).not.toHaveBeenCalled();
    expect(mockGoogleAi.retrieveRagContexts).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'Trận Bạch Đằng năm 938' }),
    );
    expect(mockPrisma.article.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.article.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: { in: [extraSlug] }, status: 'PUBLISHED' },
      }),
    );
    expect(mockGoogleAi.generateGroundedJson).toHaveBeenCalledWith(
      expect.objectContaining({
        userPrompt: expect.stringMatching(
          /\[A1\] Chiến thắng Bạch Đằng 938[\s\S]*lợi dụng thủy triều/,
        ),
      }),
    );
    expect(
      mockGoogleAi.generateGroundedJson.mock.calls[0][0],
    ).not.toHaveProperty('ragCorpus');
    expect(res.graph.nodes[0].articleRef).toBeUndefined();
    expect(res.graph.nodes[1].articleRef?.slug).toBe(extraSlug);
    expect(res.provenance.sources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'art-bach-dang',
          slug: extraSlug,
        }),
      ]),
    );
    expect(res.pipelineSteps).toHaveLength(3);
    expect(res.pipelineSteps[1]).toContain('HISGO RAG');
    expect(res.pipelineSteps[1]).toContain('2 đoạn tư liệu');
    expect(res.pipelineSteps[1]).toContain('1 bài viết');
    expect(res.pipelineSteps[2]).toContain('2 nút, 1 liên kết');
    expect(res.pipelineSteps[2]).toContain('1 nguồn nội bộ');
  });

  it('không báo usedGoogleSearch=true khi yêu cầu Google Search nhưng fallback sang direct Gemini', async () => {
    const mockGoogleAi = {
      isConfigured: jest.fn().mockReturnValue(true),
      generateGroundedJson: jest.fn().mockResolvedValue(null),
      generateJson: jest.fn().mockResolvedValue({
        title: 'Khởi nghĩa Hai Bà Trưng',
        nodes: [
          {
            id: 'n-root',
            x: 420,
            y: 240,
            title: 'Khởi nghĩa Hai Bà Trưng',
          },
        ],
        edges: [],
      }),
    };

    const fallbackService = new MindmapAiService(
      mockPrisma as never,
      mockGoogleAi as never,
    );
    const res = await fallbackService.generatePreview('user-1', {
      prompt: 'Khởi nghĩa Hai Bà Trưng năm 40',
      useGoogleSearch: true,
    });

    expect(res.usedGoogleSearch).toBe(false);
    expect(res.webSources).toEqual([]);
    expect(res.webSearchQueries).toEqual([]);
    expect(res.provenance.usedGoogleSearch).toBe(false);
    expect(res.pipelineSteps[1]).not.toContain('Google Search');
  });

  it('bảo toàn các node người học đã tự soạn trên Canvas và nối tiếp nhánh mới khi truyền existingGraph', async () => {
    const existingGraph = {
      nodes: [
        {
          id: 'n-root',
          x: 420,
          y: 240,
          title: 'Nhà Trần (1225–1400)',
          color: MindmapBranchColor.CRIMSON,
        },
        {
          id: 'n-user-1',
          x: 680,
          y: 160,
          title: 'Kháng chiến lần 1 (1258)',
          color: MindmapBranchColor.GOLD,
        },
      ],
      edges: [{ id: 'e-u1', fromId: 'n-root', toId: 'n-user-1' }],
    };

    const res = await service.generatePreview('user-1', {
      prompt: 'Bổ sung diễn biến trận Đông Bộ Đầu và kết quả thắng lợi',
      existingGraph,
      selectedNodeId: 'n-user-1',
    });

    // Giữ nguyên 100% node gốc và nhánh người dùng đã tự soạn
    expect(res.title).toBe('Nhà Trần (1225–1400)');
    expect(
      res.graph.nodes.some(
        (n) => n.id === 'n-user-1' && n.title === 'Kháng chiến lần 1 (1258)',
      ),
    ).toBe(true);
    // Đã sinh thêm các nhánh con mới nối trực tiếp vào node đang chọn 'n-user-1'
    expect(res.graph.edges.some((e) => e.fromId === 'n-user-1')).toBe(true);
    expect(res.graph.nodes.length).toBeGreaterThan(2);
  });

  it('tự động nhận diện cấu trúc tối ưu (autoDetectStructure) chuẩn xác theo ngữ nghĩa chủ đề', async () => {
    // 1. Phân tích nguyên nhân -> FISHBONE
    const fishboneRes = await service.generatePreview('user-1', {
      prompt:
        'Phân tích nguyên nhân thắng lợi của cuộc kháng chiến chống quân Minh',
      autoDetectStructure: true,
    });
    expect(fishboneRes.graph.structure).toBe(MindmapStructure.FISHBONE);
    expect(fishboneRes.structure).toBe(MindmapStructure.FISHBONE);

    // 2. Bộ máy nhà nước / tổ chức -> ORG_CHART
    const orgRes = await service.generatePreview('user-1', {
      prompt: 'Sơ đồ tổ chức bộ máy nhà nước thời vua Lê Thánh Tông',
      autoDetectStructure: true,
    });
    expect(orgRes.graph.structure).toBe(MindmapStructure.ORG_CHART);
    expect(orgRes.structure).toBe(MindmapStructure.ORG_CHART);

    // 3. Tiến trình / giai đoạn / mốc năm -> TIMELINE
    const timelineRes = await service.generatePreview('user-1', {
      prompt:
        'Các giai đoạn tiến trình lịch sử kháng chiến chống Mỹ (1954 - 1975)',
      autoDetectStructure: true,
    });
    expect(timelineRes.graph.structure).toBe(MindmapStructure.TIMELINE);
    expect(timelineRes.structure).toBe(MindmapStructure.TIMELINE);

    // 4. Đặc điểm nổi bật / Bong bóng -> BUBBLE_MAP
    const bubbleRes = await service.generatePreview('user-1', {
      prompt: 'Sơ đồ bong bóng mô tả đặc điểm nổi bật của Hào khí Đông A',
      autoDetectStructure: true,
    });
    expect(bubbleRes.graph.structure).toBe(MindmapStructure.BUBBLE_MAP);
    expect(bubbleRes.structure).toBe(MindmapStructure.BUBBLE_MAP);

    // 5. Sơ đồ cây / Phân loại -> TREE_CHART
    const treeRes = await service.generatePreview('user-1', {
      prompt: 'Sơ đồ cây phân loại thành tựu Văn minh Đại Việt',
      autoDetectStructure: true,
    });
    expect(treeRes.graph.structure).toBe(MindmapStructure.TREE_CHART);
    expect(treeRes.structure).toBe(MindmapStructure.TREE_CHART);
  });

  it('hỗ trợ cờ useGoogleSearch trong DTO preview', async () => {
    const res = await service.generatePreview('user-1', {
      prompt: 'Khởi nghĩa Hai Bà Trưng năm 40',
      useGoogleSearch: true,
    });
    expect(res.title).toBeDefined();
    expect(res.graph.nodes.length).toBeGreaterThan(0);
  });

  it('tự động fallback về heuristic an toàn khi Gemini AI gặp lỗi hoặc API trả dữ liệu lỗi', async () => {
    const fetchSpy = jest
      .spyOn(global, 'fetch')
      .mockRejectedValue(new Error('Gemini API 500 Network Error'));

    const res = await service.generatePreview('user-1', {
      prompt: 'Chiến dịch Điện Biên Phủ 1954',
    });

    expect(res).toBeDefined();
    expect(res.engine).toBe(MindmapAiEngine.HEURISTIC);
    expect(res.graph.nodes.length).toBeGreaterThan(0);
    expect(res.title).toContain('Chiến dịch Điện Biên Phủ 1954');
    fetchSpy.mockRestore();
  });

  it('nối tiếp chính xác nhánh con khi gọi Gemini AI có selectedNodeId', async () => {
    config.gemini_api_key = 'test-gemini-key';
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    title: 'Kháng chiến chống Tống',
                    nodes: [
                      {
                        id: 'n-root',
                        title: 'Phòng tuyến sông Như Nguyệt',
                        color: MindmapBranchColor.GOLD,
                      },
                      {
                        id: 'n-sub-1',
                        title: 'Bài thơ Nam quốc sơn hà',
                        color: MindmapBranchColor.GOLD,
                      },
                      {
                        id: 'n-sub-2',
                        title: 'Trận quyết chiến ven sông',
                        color: MindmapBranchColor.GOLD,
                      },
                    ],
                    edges: [
                      { id: 'e-1', fromId: 'n-root', toId: 'n-sub-1' },
                      { id: 'e-2', fromId: 'n-root', toId: 'n-sub-2' },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    } as Response);

    const existingGraph = {
      nodes: [
        {
          id: 'n-root-main',
          x: 420,
          y: 240,
          title: 'Triều Lý (1009 - 1225)',
          color: MindmapBranchColor.CRIMSON,
        },
        {
          id: 'n-branch-target',
          x: 650,
          y: 200,
          title: 'Phòng tuyến sông Như Nguyệt',
          color: MindmapBranchColor.INDIGO,
        },
      ],
      edges: [{ id: 'e-main', fromId: 'n-root-main', toId: 'n-branch-target' }],
    };

    const res = await service.generatePreview('user-1', {
      prompt: 'Mở rộng chi tiết diễn biến và ý nghĩa',
      existingGraph,
      selectedNodeId: 'n-branch-target',
      applyMode: MindmapApplyMode.EXPAND_NODE,
      maxBranches: 1,
    });

    expect(res.engine).toBe(MindmapAiEngine.GEMINI_FLASH);
    expect(res.graph.nodes).toHaveLength(existingGraph.nodes.length + 1);
    expect(res.graph.edges).toHaveLength(existingGraph.edges.length + 1);
    // Nhánh con mới phải có edge xuất phát từ 'n-branch-target' chứ không phải 'n-root-main'
    const edgesFromBranch = res.graph.edges.filter(
      (e) => e.fromId === 'n-branch-target',
    );
    expect(edgesFromBranch).toHaveLength(1);
    // Node cha gốc vẫn giữ nguyên
    expect(res.graph.nodes.some((n) => n.id === 'n-root-main')).toBe(true);
    fetchSpy.mockRestore();
  });

  it('không tạo dây nối chéo từ nhánh B/C sang gốc A hay các nhánh khác khi AI trả về cả sơ đồ cũ', async () => {
    config.gemini_api_key = 'test-gemini-key';
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: 'Triều Lý',
                      nodes: [
                        { id: 'n-a', title: 'Nhánh A gốc' },
                        { id: 'n-b', title: 'Nhánh B' },
                        { id: 'n-d', title: 'Nhánh D khác' },
                        { id: 'n-c', title: 'Nhánh C mới' },
                      ],
                      edges: [
                        { id: 'e-1', fromId: 'n-a', toId: 'n-b' },
                        { id: 'e-2', fromId: 'n-a', toId: 'n-d' },
                        { id: 'e-3', fromId: 'n-b', toId: 'n-c' },
                        // AI trả thừa cạnh nối C tới cả A và D
                        { id: 'e-4', fromId: 'n-a', toId: 'n-c' },
                        { id: 'e-5', fromId: 'n-d', toId: 'n-c' },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
    } as Response);

    const existingGraph = {
      nodes: [
        { id: 'n-a', x: 420, y: 240, title: 'Nhánh A gốc' },
        { id: 'n-b', x: 650, y: 200, title: 'Nhánh B' },
        { id: 'n-d', x: 200, y: 200, title: 'Nhánh D khác' },
      ],
      edges: [
        { id: 'e-ab', fromId: 'n-a', toId: 'n-b' },
        { id: 'e-ad', fromId: 'n-a', toId: 'n-d' },
      ],
    };

    const res = await service.generatePreview('user-1', {
      prompt: 'Tạo nhánh C từ nhánh B',
      existingGraph,
      selectedNodeId: 'n-b',
    });

    const nodeC = res.graph.nodes.find((n) => n.title === 'Nhánh C mới');
    expect(nodeC).toBeDefined();
    // Nhánh C chỉ có đúng 1 cạnh đi vào là từ B -> C
    const incomingToC = res.graph.edges.filter((e) => e.toId === nodeC?.id);
    expect(incomingToC).toHaveLength(1);
    expect(incomingToC[0].fromId).toBe('n-b');
    // Không sinh thêm cạnh nối chéo từ B sang D hay từ B sang A
    expect(
      res.graph.edges.some(
        (e) =>
          (e.fromId === 'n-b' && e.toId === 'n-d') ||
          (e.fromId === 'n-b' && e.toId === 'n-a'),
      ),
    ).toBe(false);
    fetchSpy.mockRestore();
  });

  it('limits a replacement to the requested main branches and two children per branch', async () => {
    config.gemini_api_key = 'test-gemini-key';
    const root = { id: 'root', title: 'Root' };
    const branches = ['a', 'b', 'c'].map((id) => ({ id, title: id }));
    const children = ['a1', 'a2', 'a3', 'deep'].map((id) => ({
      id,
      title: id,
    }));
    const links = [
      ...branches.map(({ id }) => ({ fromId: 'root', toId: id })),
      ...['a1', 'a2', 'a3'].map((id) => ({ fromId: 'a', toId: id })),
      { fromId: 'a1', toId: 'deep' },
    ];
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: 'Root',
                      nodes: [root, ...branches, ...children],
                      edges: links,
                    }),
                  },
                ],
              },
            },
          ],
        }),
    } as Response);

    const result = await service.generatePreview('user-1', {
      prompt: 'Vẽ sơ đồ theo tài liệu',
      applyMode: MindmapApplyMode.REPLACE_CANVAS,
      maxBranches: 1,
    });

    expect(result.graph.nodes.map((node) => node.title)).toEqual([
      'Root',
      'a',
      'a1',
      'a2',
    ]);
    expect(result.graph.edges).toHaveLength(3);
    fetchSpy.mockRestore();
  });

  it('an toàn tuyệt đối không văng lỗi khi existingGraph có node rỗng hoặc thiếu title', async () => {
    const brokenGraph = {
      nodes: [
        { id: 'n-root', x: 420, y: 240, title: '' },
        {
          id: 'n-empty',
          x: 600,
          y: 200,
          title: undefined as unknown as string,
        },
      ],
      edges: [],
    };

    const res = await service.generatePreview('user-1', {
      prompt: 'Triều Tây Sơn hào hùng',
      existingGraph: brokenGraph,
    });

    expect(res).toBeDefined();
    expect(res.graph.nodes.length).toBeGreaterThan(0);
  });

  it('hỗ trợ chỉ chọn đích danh Bài học không cần prompt và chế độ applyMode REPLACE_CANVAS xóa sơ đồ cũ', async () => {
    mockPrisma.lesson.findMany.mockResolvedValue([
      {
        id: '33333333-3333-4333-8333-333333333333',
        slug: 'cai-cach-ho-quy-ly',
        title: 'Cải cách Hồ Quý Ly',
        description: 'Cải cách kinh tế, tiền giấy và giáo dục.',
        content: [
          { type: 'HEADING', text: 'Phát hành tiền giấy Thông bảo hội sao' },
          { type: 'HEADING', text: 'Chính sách hạn điền & hạn nô' },
        ],
      },
    ]);

    const res = await service.generatePreview('user-1', {
      lessonIds: ['33333333-3333-4333-8333-333333333333'],
      useRagExpansion: false,
      applyMode: MindmapApplyMode.REPLACE_CANVAS,
      existingGraph: {
        nodes: [{ id: 'old-1', x: 100, y: 100, title: 'Sơ đồ cũ cần thay' }],
        edges: [],
      },
    });

    expect(res.lessonCount).toBe(1);
    expect(res.title).toContain('Cải cách Hồ Quý Ly');
    expect(res.usedGoogleSearch).toBe(false);
    expect(res.webSources).toEqual([]);
    expect(res.webSearchQueries).toEqual([]);
    expect(res.provenance.strictSourceMode).toBe(true);
    expect(res.pipelineSteps).toHaveLength(3);
    expect(res.pipelineSteps[1]).toContain('Heuristic');
    expect(res.graph.nodes.some((n) => n.title === 'Sơ đồ cũ cần thay')).toBe(
      false,
    );
    expect(
      res.graph.nodes.some((n) =>
        n.title.includes('Phát hành tiền giấy Thông bảo hội sao'),
      ),
    ).toBe(true);
  });

  it('gắn đúng articleRef theo sourceIndices [A2] kể cả khi tiêu đề nhánh ngắn không trùng từ khóa', async () => {
    config.gemini_api_key = 'test-gemini-key';
    mockPrisma.article.findMany.mockResolvedValue([
      {
        id: 'art-1',
        slug: 'nha-ly-thang-long',
        title: 'Chiếu dời đô và Thăng Long',
        summary: 'Tóm tắt 1',
        dateText: '1010',
        coverImageUrl: mockUrl('example.com', 'a1.jpg'),
        contentBlocks: [],
      },
      {
        id: 'art-2',
        slug: 'chi-lang-xuong-giang',
        title: 'Chiến thắng Chi Lăng – Xương Giang',
        summary: 'Tóm tắt 2',
        dateText: '1427',
        coverImageUrl: mockUrl('example.com', 'a2.jpg'),
        contentBlocks: [],
      },
    ]);
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: 'Khởi nghĩa Lam Sơn',
                      nodes: [
                        {
                          id: 'n-root',
                          title: 'Tổng quan',
                          sourceIndices: ['A1'],
                        },
                        {
                          id: 'n-short',
                          title: 'Bước ngoặt 1427',
                          sourceIndices: ['A2'],
                        },
                      ],
                      edges: [{ fromId: 'n-root', toId: 'n-short' }],
                    }),
                  },
                ],
              },
            },
          ],
        }),
    } as Response);

    const res = await service.generatePreview('user-1', {
      prompt: 'Khởi nghĩa Lam Sơn',
      articleIds: [
        '11111111-1111-4111-8111-111111111111',
        '22222222-2222-4222-8222-222222222222',
      ],
      useRagExpansion: false,
      applyMode: MindmapApplyMode.REPLACE_CANVAS,
    });

    const shortNode = res.graph.nodes.find((n) => n.id === 'n-short');
    expect(shortNode?.articleRef?.id).toBe('art-2');
    expect(shortNode?.articleRef?.slug).toBe('chi-lang-xuong-giang');
    fetchSpy.mockRestore();
  });

  it('bỏ qua mã sourceIndices ảo [A99] không có trong bản đồ nguồn (0% hallucination)', async () => {
    config.gemini_api_key = 'test-gemini-key';
    mockPrisma.article.findMany.mockResolvedValue([
      {
        id: 'art-1',
        slug: 'cuoc-khang-chien-nha-tran',
        title: 'Chiến thắng Bạch Đằng 1288',
        summary: 'Tóm tắt',
        dateText: '1288',
        coverImageUrl: mockUrl('example.com', 'a1.jpg'),
        contentBlocks: [],
      },
    ]);
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      title: 'Tổng quan',
                      nodes: [
                        {
                          id: 'n-root',
                          title: 'Chiến thắng Bạch Đằng 1288',
                          sourceIndices: [],
                        },
                        {
                          id: 'n-fake',
                          title: 'Chiến thắng Bạch Đằng 1288',
                          sourceIndices: ['A99'],
                        },
                      ],
                      edges: [{ fromId: 'n-root', toId: 'n-fake' }],
                    }),
                  },
                ],
              },
            },
          ],
        }),
    } as Response);

    const res = await service.generatePreview('user-1', {
      prompt: 'Chủ đề kiểm thử',
      articleIds: ['11111111-1111-4111-8111-111111111111'],
      useRagExpansion: false,
      applyMode: MindmapApplyMode.REPLACE_CANVAS,
    });

    expect(res.graph.nodes[0].articleRef).toBeUndefined();
    const fakeNode = res.graph.nodes.find((n) => n.id === 'n-fake');
    expect(fakeNode?.articleRef).toBeUndefined();
    expect(fakeNode?.articleRefs).toBeUndefined();
    fetchSpy.mockRestore();
  });

  it('giới hạn ghi chú, lấy nguồn theo ID từng nút và bỏ qua liên kết chéo', async () => {
    config.google_cloud_rag_corpus = 'test-corpus';
    const google = GoogleAiService.prototype;
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    jest.spyOn(google, 'retrieveRagContexts').mockResolvedValue([]);
    const rewrite = jest.spyOn(google, 'generateJson').mockResolvedValue(null);
    mockPrisma.article.findMany
      .mockResolvedValueOnce([
        { id: 'a2', title: 'Nguồn 2', summary: 'Tóm tắt 2' },
        { id: 'a1', title: 'Nguồn 1', summary: 'Tóm tắt 1' },
      ])
      .mockResolvedValueOnce([
        { id: 'b1', title: 'Nguồn cha', summary: 'Không gửi tóm tắt cha' },
      ]);
    await service.generatePreview('user', {
      applyMode: MindmapApplyMode.EXPAND_NODE,
      selectedNodeId: 'focus',
      prompt: 'Diễn biến',
      existingGraph: {
        nodes: [
          { id: 'other', title: 'Khác' },
          {
            id: 'parent',
            title: 'Nhà Trần',
            dateLabel: '1225–1400',
            note: 'b'.repeat(550),
            articleRefs: ['b1', 'b2', 'b3'].map((id) => ({ id })),
          },
          {
            id: 'focus',
            title: 'Bạch Đằng',
            dateLabel: '1288',
            note: 'a'.repeat(2500),
            articleRef: { id: 'a1', title: 'Giả' },
            articleRefs: ['a1', 'a2', 'a3', 'a4'].map((id) => ({ id })),
          },
        ],
        edges: [
          { id: 'cross', fromId: 'other', toId: 'focus', isCrossLink: true },
          {
            id: 'edge',
            fromId: 'parent',
            toId: 'focus',
            relationLabel: 'chiến thắng tại',
            relationNote: 'Quan hệ',
          },
        ],
      },
    });
    expect(mockPrisma.article.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: { in: ['a1', 'a2', 'a3'] }, status: 'PUBLISHED' },
      }),
    );
    const input = JSON.parse(rewrite.mock.calls[0][0].userPrompt);
    expect(input.context).toMatchObject({
      nodeTitle: 'Bạch Đằng',
      parentTitle: 'Nhà Trần',
      dateLabel: '1288',
      parentDateLabel: '1225–1400',
      note: 'a'.repeat(2400),
      parentNote: 'b'.repeat(500),
      relationLabel: 'chiến thắng tại',
      relationNote: 'Quan hệ',
      articles: [
        { title: 'Nguồn 1', summary: 'Tóm tắt 1' },
        { title: 'Nguồn 2', summary: 'Tóm tắt 2' },
      ],
      parentArticleTitles: ['Nguồn cha'],
    });
    expect(rewrite.mock.calls[0][0].userPrompt).not.toContain('Giả');
    expect(rewrite.mock.calls[0][0].userPrompt).not.toContain(
      'Không gửi tóm tắt cha',
    );
  });

  it('viết lại khi nối từ gốc, bỏ qua khi tắt RAG', async () => {
    config.google_cloud_rag_corpus = 'test-corpus';
    const google = GoogleAiService.prototype;
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const retrieve = jest
      .spyOn(google, 'retrieveRagContexts')
      .mockResolvedValue([]);
    const generate = jest
      .spyOn(google, 'generateJson')
      .mockResolvedValueOnce({ query: 'Nguyên nhân khởi nghĩa Lam Sơn' })
      .mockResolvedValue(null);
    const dto = {
      applyMode: MindmapApplyMode.EXPAND_NODE,
      selectedNodeId: 'focus',
      prompt: 'Nguyên nhân',
      existingGraph: { nodes: [{ id: 'focus', title: 'Lam Sơn' }], edges: [] },
    };
    await service.generatePreview('user', dto);
    expect(retrieve).toHaveBeenCalledWith(
      expect.objectContaining({ query: 'Nguyên nhân khởi nghĩa Lam Sơn' }),
    );
    await service.generatePreview('user', { ...dto, useRagExpansion: false });
    expect(retrieve).toHaveBeenCalledTimes(1);
    expect(
      generate.mock.calls.filter(
        ([options]) => options.contextLabel === 'rag-query-rewrite',
      ),
    ).toHaveLength(1);
  });

  it.each([null, []])(
    'giữ ngữ cảnh khi nối nhánh và không bịa nguồn khi truy xuất trả %j',
    async (result) => {
      const prevModel = config.gemini_model;
      const prevRewriteModel = config.gemini_query_rewrite_model;
      config.google_cloud_rag_corpus = 'test-corpus';
      config.gemini_model = 'gemini-3.5-flash-lite';
      config.gemini_query_rewrite_model = 'gemini-2.5-flash-lite';
      try {
        const google = GoogleAiService.prototype;
        jest.spyOn(google, 'isConfigured').mockReturnValue(true);
        jest.spyOn(google, 'retrieveRagContexts').mockResolvedValue(result);
        jest.spyOn(google, 'generateGroundedJson').mockResolvedValue(null);
        const rewriteSpy = jest
          .spyOn(google, 'generateJson')
          .mockResolvedValue(null);
        const preview = await service.generatePreview('user', {
          applyMode: MindmapApplyMode.EXPAND_NODE,
          selectedNodeId: 'focus',
          prompt: 'Diễn biến',
          existingGraph: {
            nodes: [
              { id: 'root', title: 'Đại Việt' },
              { id: 'focus', title: 'Lam Sơn', note: 'Lê Lợi' },
              { id: 'other', title: 'Nhà Trần' },
            ],
            edges: [{ id: 'edge', fromId: 'root', toId: 'focus' }],
          },
        });
        expect(google.retrieveRagContexts).toHaveBeenCalledWith(
          expect.objectContaining({
            query: 'Diễn biến\nLam Sơn\nĐại Việt\nLê Lợi',
          }),
        );
        expect(rewriteSpy).toHaveBeenCalledTimes(2);
        expect(rewriteSpy).toHaveBeenNthCalledWith(
          1,
          expect.objectContaining({
            model: config.gemini_query_rewrite_model,
            userPrompt: expect.stringContaining('Lê Lợi'),
          }),
        );
        expect(rewriteSpy.mock.calls[1][0]).not.toHaveProperty('model');
        expect(rewriteSpy).toHaveBeenNthCalledWith(
          2,
          expect.objectContaining({
            userPrompt: expect.stringContaining('Lê Lợi'),
          }),
        );
        expect(google.generateGroundedJson).not.toHaveBeenCalled();
        expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
        expect(preview.provenance.usedRag).toBe(false);
        expect(preview.graph.nodes.some((node) => node.articleRef)).toBe(false);
      } finally {
        config.gemini_model = prevModel;
        config.gemini_query_rewrite_model = prevRewriteModel;
      }
    },
  );
});
