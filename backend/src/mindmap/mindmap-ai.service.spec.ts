import { BadRequestException } from '@nestjs/common';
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

  afterAll(() => {
    config.gemini_api_key = originalKey;
    config.google_cloud_service_account_json = originalSa;
    config.google_application_credentials = originalCreds;
    config.google_cloud_rag_corpus = originalRagCorpus;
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

  it('gọi Gemini Flash khi có gemini_api_key và gắn articleRef nếu khớp bài viết', async () => {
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
    mockPrisma.article.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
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
              color: MindmapBranchColor.TEAL,
            },
          ],
          edges: [{ id: 'e-1', fromId: 'n-root', toId: 'n-1' }],
        },
        groundingChunks: [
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
        ],
        webSearchQueries: [],
        usedRag: true,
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
    });

    expect(res.engine).toBe(MindmapAiEngine.GEMINI_FLASH);
    // Nhánh con mới phải có edge xuất phát từ 'n-branch-target' chứ không phải 'n-root-main'
    const edgesFromBranch = res.graph.edges.filter(
      (e) => e.fromId === 'n-branch-target',
    );
    expect(edgesFromBranch.length).toBeGreaterThanOrEqual(2);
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
});
