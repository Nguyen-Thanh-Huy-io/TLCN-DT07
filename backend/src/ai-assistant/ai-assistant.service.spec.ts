import { generateKeyPairSync } from 'node:crypto';
import config from '../common/config/app.config';
import {
  GoogleAiProviderMode,
  GoogleAiService,
} from '../common/services/google-ai.service';
import {
  AssistantChatRole,
  AssistantEngine,
  AssistantLinkKind,
  AI_ASSISTANT_MESSAGES,
} from './ai-assistant.constant';
import {
  extractBracketCitationsFromReply,
  extractGcsObjectPath,
  formatNumberedRagSourcesForPrompt,
  groupUniqueHisgoRagSources,
  mergeAssistantSuggestedLinks,
  resetRagManifestCacheForTests,
  resolveRagGroundingAttachments,
  seedRagManifestCacheForTests,
  selectStrictHisgoRagChunks,
} from './ai-assistant.rag';
import {
  isDeterministicSystemQuery,
  shouldUseRagForMessage,
} from './ai-assistant.search';
import {
  AiAssistantService,
  extractAssistantWebSources,
  matchesDomain,
} from './ai-assistant.service';

const mockUrl = (host: string, path: string) =>
  ['https:/', host, path].join('/');

describe('AiAssistantService — Strict RAG & Google Search Grounding', () => {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  let service: AiAssistantService;
  const envSnapshot = {
    project: config.google_cloud_project_id,
    credsPath: config.google_application_credentials,
    credsJson: config.google_cloud_service_account_json,
    apiKey: config.gemini_api_key,
    ragCorpus: config.google_cloud_rag_corpus,
    model: config.gemini_model,
  };

  let mockPrisma: {
    article: { findFirst: jest.Mock; findMany: jest.Mock };
    lesson: { findFirst: jest.Mock; findMany: jest.Mock };
    blogPost: { findFirst: jest.Mock; findMany: jest.Mock };
    userLearningStats: { findUnique: jest.Mock };
    flashcard: { count: jest.Mock };
    studyMindmap: { count: jest.Mock };
    savedMaterial: { count: jest.Mock };
  };

  beforeEach(() => {
    config.google_cloud_project_id = '';
    config.google_application_credentials = '';
    config.google_cloud_service_account_json = '';
    config.gemini_api_key = '';
    config.google_cloud_rag_corpus = '';
    config.gemini_model = 'gemini-2.0-flash';

    mockPrisma = {
      article: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      lesson: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      blogPost: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      userLearningStats: {
        findUnique: jest.fn().mockResolvedValue({
          totalXp: 350,
          currentDayStreak: 4,
        }),
      },
      flashcard: { count: jest.fn().mockResolvedValue(6) },
      studyMindmap: { count: jest.fn().mockResolvedValue(2) },
      savedMaterial: { count: jest.fn().mockResolvedValue(5) },
    };
    service = new AiAssistantService(mockPrisma as never);
  });

  afterAll(() => {
    config.google_cloud_project_id = envSnapshot.project;
    config.google_application_credentials = envSnapshot.credsPath;
    config.google_cloud_service_account_json = envSnapshot.credsJson;
    config.gemini_api_key = envSnapshot.apiKey;
    config.google_cloud_rag_corpus = envSnapshot.ragCorpus;
    config.gemini_model = envSnapshot.model;
  });

  it('Intent Gate bỏ qua RAG cho câu tiến độ và tóm tắt trang đang mở; các câu còn lại đi thẳng qua RAG', () => {
    expect(shouldUseRagForMessage('')).toBe(false);
    expect(shouldUseRagForMessage('Hôm nay tôi cần ôn gì?')).toBe(false);
    expect(
      isDeterministicSystemQuery('Tiến độ học hôm nay của tôi thế nào?'),
    ).toBe(true);
    expect(
      shouldUseRagForMessage('điểm giống và khác ASEAN và cộng đồng ASEAN'),
    ).toBe(true);
    expect(
      isDeterministicSystemQuery('điểm giống và khác ASEAN và cộng đồng ASEAN'),
    ).toBe(false);
    expect(
      shouldUseRagForMessage(
        'Ý nghĩa Cách mạng Tháng Tám với Việt Nam ngày hôm nay',
      ),
    ).toBe(true);
    expect(
      isDeterministicSystemQuery(
        'Ý nghĩa Cách mạng Tháng Tám với Việt Nam ngày hôm nay',
      ),
    ).toBe(false);
    expect(
      shouldUseRagForMessage('Chiến thắng Bạch Đằng năm 938 diễn ra sao?'),
    ).toBe(true);
    expect(shouldUseRagForMessage('Tóm tắt trang này giúp tôi', true)).toBe(
      false,
    );
    expect(shouldUseRagForMessage('Tóm tắt trang này giúp tôi', false)).toBe(
      true,
    );
    expect(shouldUseRagForMessage('Xin chào')).toBe(true);
  });

  it('báo cáo tiến độ học tập cá nhân khi người dùng đã đăng nhập hỏi "Hôm nay tôi cần ôn gì?"', async () => {
    const res = await service.chat('user-1', {
      message: 'Kiểm tra tiến độ hôm nay tôi cần ôn gì?',
    });

    expect(res.reply).toContain('350 XP');
    expect(res.reply).toContain('4 ngày');
    expect(res.reply).toContain('6 thẻ');
    expect(res.quickActions).toHaveLength(3);
  });

  it('nhận diện trang bài viết đang mở và giữ đường dẫn /bai-viet/<slug>', async () => {
    mockPrisma.article.findFirst.mockResolvedValue({
      title: 'Chiến thắng Bạch Đằng năm 938',
      slug: 'chien-thang-bach-dang-938',
      summary: 'Ngô Quyền đánh tan quân Nam Hán trên sông Bạch Đằng.',
      dateText: '938',
      contentBlocks: [],
    });

    const res = await service.chat('user-1', {
      message: 'Tóm tắt trang này giúp tôi',
      currentPath: '/su-kien/chien-thang-bach-dang-938',
    });

    expect(res.contextLabel).toBe('Chiến thắng Bạch Đằng năm 938');
    expect(res.suggestedLinks[0]).toEqual(
      expect.objectContaining({
        kind: AssistantLinkKind.ARTICLE,
        href: '/bai-viet/chien-thang-bach-dang-938',
      }),
    );
  });

  it('Google OFF + ngoài kho RAG (như "lịch sử Man Utd"): chặn cứng, KHÔNG quét ILIKE DB, KHÔNG gắn mác VERTEX_RAG', async () => {
    config.google_cloud_service_account_json = JSON.stringify({
      project_id: 'hisgo-rag-e2e',
      client_email: 'sa@hisgo-rag-e2e.iam.gserviceaccount.com',
      private_key: privateKey,
    });
    config.google_cloud_rag_corpus =
      'projects/hisgo-rag-e2e/locations/us-central1/ragCorpora/777';

    const originalFetch = global.fetch;
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'ya29.rag-e2e', expires_in: 3600 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ contexts: { contexts: [] } }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      isConversational: false,
                      groundedInCorpus: false,
                      reply: '',
                      quickActions: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }) as typeof fetch;

    try {
      const res = await service.chat('user-1', {
        message: 'Lịch sử CLB Man Utd như thế nào?',
        useGoogleSearch: false,
      });

      expect(res.engine).toBe(AssistantEngine.HEURISTIC);
      expect(res.reply).toContain('chưa có tư liệu trong kho');
      expect(res.suggestedLinks).toEqual([]);
      expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('Google ON: trả lời kèm webSources và webSearchQueries trích xuất từ groundingMetadata', async () => {
    config.google_cloud_service_account_json = JSON.stringify({
      project_id: 'hisgo-rag-e2e',
      client_email: 'sa@hisgo-rag-e2e.iam.gserviceaccount.com',
      private_key: privateKey,
    });

    const originalFetch = global.fetch;
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'ya29.gg-e2e', expires_in: 3600 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: 'Manchester United thành lập năm 1878 với tên Newton Heath LYR Football Club.',
                  },
                ],
              },
              groundingMetadata: {
                webSearchQueries: ['lịch sử hình thành Manchester United 1878'],
                groundingChunks: [
                  {
                    web: {
                      uri: mockUrl(
                        'vi.wikipedia.org',
                        'wiki/Manchester_United_F.C.',
                      ),
                      title: 'Manchester United F.C. – Wikipedia tiếng Việt',
                      domain: 'vi.wikipedia.org',
                    },
                  },
                ],
                groundingSupports: [
                  {
                    segment: {
                      text: 'Thành lập năm 1878 với tên Newton Heath.',
                    },
                    groundingChunkIndices: [0],
                  },
                ],
              },
            },
          ],
        }),
      }) as typeof fetch;

    try {
      const res = await service.chat('user-1', {
        message: 'Lịch sử CLB Man Utd như thế nào?',
        useGoogleSearch: true,
      });

      expect(res.engine).toBe(AssistantEngine.GOOGLE_GROUNDED);
      expect(res.webSearchQueries).toEqual([
        'lịch sử hình thành Manchester United 1878',
      ]);
      expect(res.webSources).toEqual([
        expect.objectContaining({
          title: 'Manchester United F.C. – Wikipedia tiếng Việt',
          uri: mockUrl('vi.wikipedia.org', 'wiki/Manchester_United_F.C.'),
          domain: 'vi.wikipedia.org',
          snippet: 'Thành lập năm 1878 với tên Newton Heath.',
        }),
      ]);
      expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('extractGcsObjectPath & resolveRagGroundingAttachments tách sách thành sourceCitations và HISGO thành link', () => {
    expect(
      extractGcsObjectPath(
        'gs://hisgo-bucket/books/openstax-world-history-vol-1.pdf',
      ),
    ).toBe('books/openstax-world-history-vol-1.pdf');

    const attachments = resolveRagGroundingAttachments([
      {
        uri: 'gs://hisgo-bucket/hisgo/articles/su-kien--hoi-nghi-dien-hong.md',
        title: 'su-kien--hoi-nghi-dien-hong.md',
        text: 'Hội nghị Diên Hồng năm 1284.',
      },
      {
        uri: 'gs://hisgo-bucket/books/custom-history-book.pdf',
        title: 'custom-history-book.pdf',
        text: 'Đoạn trích sách lịch sử.',
      },
      {
        uri: 'gs://hisgo-bucket/wikipedia/Trận_thành_Đông_Quan.md',
        title: 'Trận_thành_Đông_Quan.md',
        text: 'Trận bao vây Đông Quan.',
      },
    ]);

    expect(attachments.links).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: AssistantLinkKind.EVENT,
          href: '/su-kien/hoi-nghi-dien-hong',
        }),
        expect.objectContaining({
          kind: AssistantLinkKind.WIKIPEDIA,
          title: 'Trận thành Đông Quan',
          external: true,
        }),
      ]),
    );
    expect(attachments.citations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: 'custom history book',
        }),
      ]),
    );

    const merged = mergeAssistantSuggestedLinks(null, attachments.links, []);
    expect(merged).toHaveLength(2);
  });

  it('chạy 2 bước retrieveContexts -> synthesize với thinking LOW và temperature 0.1, tách [1] thành inlineCitations và lọc quickActions', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3.5-flash-lite';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const retrieve = jest
      .spyOn(google, 'retrieveRagContexts')
      .mockResolvedValue([
        {
          uri: 'gs://hisgo/hisgo/articles/su-kien--hiep-dinh-geneve-20-7-1954.md',
          title: 'su-kien--hiep-dinh-geneve-20-7-1954.md',
          text: 'Hiệp định Genève ký ngày 20/7/1954 với Pháp.',
        },
        {
          uri: 'gs://hisgo/hisgo/articles/su-kien--bai-nhieu-khong-trich-dan.md',
          title: 'su-kien--bai-nhieu-khong-trich-dan.md',
          text: 'Bài phụ không được trích dẫn.',
        },
      ]);
    mockPrisma.article.findMany.mockResolvedValue([
      {
        slug: 'hiep-dinh-geneve-20-7-1954',
        title: 'Hiệp định Genève (20/7/1954)',
        dateText: '20/7/1954',
        category: { name: 'Sự kiện' },
        topic: { name: 'Kháng chiến chống Pháp' },
      },
      {
        slug: 'bai-nhieu-khong-trich-dan',
        title: 'Bài nhiễu',
        dateText: '1954',
        category: { name: 'Sự kiện' },
        topic: { name: 'Khác' },
      },
    ]);
    const generate = jest
      .spyOn(google, 'generateGroundedJson')
      .mockResolvedValue({
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
        usedRag: false,
        groundingChunks: [],
        data: {
          isConversational: false,
          groundedInCorpus: true,
          reply: 'Hiệp định Genève ký ngày 20/7/1954 [1].',
          quickActions: [
            { label: 'Ung Châu', href: '/bai-viet/trai-co-van' },
            { label: 'Kho bài viết', href: '/bai-viet' },
          ],
        },
      });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const compareResult = await assistant.chat(undefined, {
      message: 'điểm giống và khác ASEAN và cộng đồng ASEAN',
    });
    const factResult = await assistant.chat(undefined, {
      message: 'ly thuong kiet danh tong nam nao',
    });

    expect(retrieve).toHaveBeenCalledTimes(2);
    expect(retrieve).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        ragCorpus,
        query: 'điểm giống và khác ASEAN và cộng đồng ASEAN',
      }),
    );
    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        temperature: 0.1,
        ragThinkingLevel: 'LOW',
      }),
    );
    expect(generate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        temperature: 0.1,
        ragThinkingLevel: 'LOW',
      }),
    );
    expect(compareResult.engine).toBe(AssistantEngine.VERTEX_RAG);
    expect(compareResult.reply).toBe('Hiệp định Genève ký ngày 20/7/1954.');
    expect(compareResult.inlineCitations).toEqual([
      {
        lineIndex: 0,
        title: 'Hiệp định Genève (20/7/1954)',
        href: '/bai-viet/hiep-dinh-geneve-20-7-1954',
      },
    ]);
    expect(compareResult.suggestedLinks).toEqual([
      expect.objectContaining({ href: '/bai-viet/hiep-dinh-geneve-20-7-1954' }),
    ]);
    expect(compareResult.quickActions).toEqual([
      { label: 'Kho bài viết', href: '/bai-viet' },
    ]);
    expect(factResult.quickActions).toEqual([
      { label: 'Kho bài viết', href: '/bai-viet' },
    ]);
  });

  it('chỉ viết lại lượt tiếp nối, giữ câu hỏi gốc khi tổng hợp và dùng ngữ cảnh gần nhất nếu lỗi', async () => {
    config.google_cloud_rag_corpus = 'test-corpus';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const rewrite = jest
      .spyOn(google, 'generateJson')
      .mockResolvedValueOnce({ query: 'Diễn biến khởi nghĩa Lam Sơn' })
      .mockRejectedValueOnce(new Error('timeout'));
    const retrieve = jest
      .spyOn(google, 'retrieveRagContexts')
      .mockResolvedValue([]);
    const synth = jest
      .spyOn(google, 'generateGroundedJson')
      .mockResolvedValue(null);
    const assistant = new AiAssistantService(mockPrisma as never, google);
    const greeting = { role: AssistantChatRole.ASSISTANT, content: 'Xin chào' };
    const topic = 'Khởi nghĩa Lam Sơn';
    await assistant.chat(undefined, { message: topic, history: [greeting] });
    expect(rewrite).not.toHaveBeenCalled();
    expect(retrieve).toHaveBeenCalledWith(
      expect.objectContaining({ query: topic }),
    );
    const history = [
      greeting,
      { role: AssistantChatRole.USER, content: topic },
      {
        role: AssistantChatRole.ASSISTANT,
        content: 'Lê Lợi lãnh đạo cuộc khởi nghĩa.',
      },
    ];
    await assistant.chat(undefined, { message: 'Diễn biến ra sao?', history });
    expect(rewrite.mock.calls[0][0].userPrompt).toContain('Lê Lợi');
    expect(retrieve).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: 'Diễn biến khởi nghĩa Lam Sơn' }),
    );
    expect(synth).toHaveBeenLastCalledWith(
      expect.objectContaining({
        userPrompt: expect.stringContaining('Diễn biến ra sao?'),
      }),
    );
    await assistant.chat(undefined, { message: 'Kết quả?', history });
    expect(retrieve).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: 'Kết quả?\nKhởi nghĩa Lam Sơn' }),
    );
  });

  it('lọc đúng suggestedLinks theo trích dẫn [1] ngay cả khi thiếu hisgo-manifest.json (fallback /su-kien/<slug> -> /bai-viet/<slug>)', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3.5-flash-lite';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    jest.spyOn(google, 'retrieveRagContexts').mockResolvedValue([
      {
        uri: 'gs://hisgo/hisgo/articles/su-kien--hiep-dinh-geneve-20-7-1954.md',
        title: 'su-kien--hiep-dinh-geneve-20-7-1954.md',
        text: 'Hiệp định Genève ký ngày 20/7/1954 với Pháp.',
      },
      {
        uri: 'gs://hisgo/hisgo/articles/su-kien--bai-nhieu-khong-trich-dan.md',
        title: 'su-kien--bai-nhieu-khong-trich-dan.md',
        text: 'Bài phụ không được trích dẫn.',
      },
    ]);
    mockPrisma.article.findMany.mockResolvedValue([
      {
        slug: 'hiep-dinh-geneve-20-7-1954',
        title: 'Hiệp định Genève (20/7/1954)',
        dateText: '20/7/1954',
        category: { name: 'Sự kiện' },
        topic: { name: 'Kháng chiến chống Pháp' },
      },
      {
        slug: 'bai-nhieu-khong-trich-dan',
        title: 'Bài nhiễu',
        dateText: '1954',
        category: { name: 'Sự kiện' },
        topic: { name: 'Khác' },
      },
    ]);
    jest.spyOn(google, 'generateGroundedJson').mockResolvedValue({
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      usedRag: false,
      groundingChunks: [],
      data: {
        isConversational: false,
        groundedInCorpus: true,
        reply: 'Hiệp định Genève ký ngày 20/7/1954 [1].',
        quickActions: [],
      },
    });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    seedRagManifestCacheForTests([]);
    try {
      const result = await assistant.chat(undefined, {
        message: 'Hiệp định Genève ký ngày nào?',
      });

      expect(result.inlineCitations).toEqual([
        {
          lineIndex: 0,
          title: 'Hiệp định Genève (20/7/1954)',
          href: '/bai-viet/hiep-dinh-geneve-20-7-1954',
        },
      ]);
      expect(result.suggestedLinks).toEqual([
        expect.objectContaining({
          href: '/bai-viet/hiep-dinh-geneve-20-7-1954',
        }),
      ]);
    } finally {
      resetRagManifestCacheForTests();
    }
  });

  it('câu hỏi chứa từ đa nghĩa ("cộng đồng ASEAN", "ngày hôm nay") đi thẳng qua AI/RAG, không bị chặn bởi rule cứng', async () => {
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const generate = jest
      .spyOn(google, 'generateGroundedText')
      .mockResolvedValue({
        text: 'ASEAN và Cộng đồng ASEAN khác nhau về mức độ liên kết.',
        groundingChunks: [],
        webSearchQueries: [],
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const aseanRes = await assistant.chat(undefined, {
      message: 'điểm giống và khác ASEAN và cộng đồng ASEAN',
      useGoogleSearch: true,
    });
    const todayRes = await assistant.chat(undefined, {
      message: 'Ý nghĩa Cách mạng Tháng Tám với Việt Nam ngày hôm nay',
      useGoogleSearch: true,
    });

    expect(generate).toHaveBeenCalledTimes(2);
    expect(aseanRes.reply).not.toContain('/cong-dong');
    expect(todayRes.reply).not.toContain('Tổng quan học tập');
  });

  it('Google ON trả trực tiếp phản hồi văn bản từ Gemini khi câu hỏi phi lịch sử (không dùng JSON/regex cứng)', async () => {
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const refusalText = AI_ASSISTANT_MESSAGES.NON_HISTORICAL_REJECTED;
    const generate = jest
      .spyOn(google, 'generateGroundedText')
      .mockResolvedValueOnce({
        text: refusalText,
        groundingChunks: [],
        webSearchQueries: [],
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const onRes = await assistant.chat(undefined, {
      message: 'Hãy viết code Python triển khai thuật toán QuickSort',
      useGoogleSearch: true,
    });

    expect(generate).toHaveBeenCalledTimes(1);
    expect(onRes.engine).toBe(AssistantEngine.GOOGLE_GROUNDED);
    expect(onRes.reply).toBe(refusalText);
  });

  it('không retry lần 2 khi câu ngoài kho không có tín hiệu lịch sử và lần 1 trả 0 chunk', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3-flash-preview';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const retrieve = jest
      .spyOn(google, 'retrieveRagContexts')
      .mockResolvedValueOnce([]);
    const generate = jest
      .spyOn(google, 'generateGroundedJson')
      .mockResolvedValueOnce({
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
        usedRag: false,
        data: { groundedInCorpus: false, reply: '' },
        groundingChunks: [],
      });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message:
        'CLB Manchester City vô địch Ngoại hạng Anh mùa giải 2023-2024 với bao nhiêu điểm?',
      useGoogleSearch: false,
    });

    expect(retrieve).toHaveBeenCalledTimes(1);
    expect(generate).toHaveBeenCalledTimes(1);
    expect(res.engine).toBe(AssistantEngine.HEURISTIC);
    expect(res.suggestGoogleFallback).toBe(true);
    expect(res.reply).toBe(AI_ASSISTANT_MESSAGES.NO_RAG_MATCH);
  });

  it('trả về lời chào thân thiện khi isConversational=true dù RAG trả 0 chunk', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3-flash-preview';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    jest.spyOn(google, 'retrieveRagContexts').mockResolvedValueOnce([]);
    const friendlyReply =
      'Chào bạn! Tôi là **Sử Gia AI**, sẵn sàng hỗ trợ bạn tra cứu lịch sử trên HISGO.';
    const generate = jest
      .spyOn(google, 'generateGroundedJson')
      .mockResolvedValueOnce({
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
        usedRag: false,
        data: {
          isConversational: true,
          groundedInCorpus: true,
          reply: friendlyReply,
          quickActions: [{ label: 'Kho bài viết', href: '/bai-viet' }],
        },
        groundingChunks: [],
      });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message: 'Chào bạn',
      useGoogleSearch: false,
    });

    expect(generate).toHaveBeenCalledTimes(1);
    expect(res.engine).toBe(AssistantEngine.GEMINI_FLASH);
    expect(res.reply).toBe(friendlyReply);
    expect(res.suggestedLinks).toEqual([]);
    expect(res.sourceCitations).toEqual([]);
    expect(res.inlineCitations).toEqual([]);
    expect(res.webSources).toEqual([]);
    expect(res.webSearchQueries).toEqual([]);
    expect(res.quickActions).toEqual([
      { label: 'Kho bài viết', href: '/bai-viet' },
    ]);
    expect(res.suggestGoogleFallback).toBeUndefined();
  });

  it('vẫn trả về NO_RAG_MATCH kèm suggestGoogleFallback=true khi isConversational=false và 0 RAG chunk', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3-flash-preview';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    jest.spyOn(google, 'retrieveRagContexts').mockResolvedValueOnce([]);
    const generate = jest
      .spyOn(google, 'generateGroundedJson')
      .mockResolvedValueOnce({
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
        usedRag: false,
        data: {
          isConversational: false,
          groundedInCorpus: false,
          reply: '',
          quickActions: [],
        },
        groundingChunks: [],
      });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message: 'Kể về trận sông Mã 1150',
      useGoogleSearch: false,
    });

    expect(generate).toHaveBeenCalledTimes(1);
    expect(res.engine).toBe(AssistantEngine.HEURISTIC);
    expect(res.reply).toBe(AI_ASSISTANT_MESSAGES.NO_RAG_MATCH);
    expect(res.suggestGoogleFallback).toBe(true);
  });

  it('selectStrictHisgoRagChunks loại bỏ nguồn Wikipedia khi Google OFF', () => {
    const strict = selectStrictHisgoRagChunks([
      {
        text: 'Nội dung sử liệu',
        uri: 'gs://hisgo-bucket/wikipedia/Mạc_Thái_Tổ.md',
        title: 'Mạc_Thái_Tổ.md',
        cited: true,
      },
      {
        text: 'Nội dung sử liệu',
        uri: 'gs://hisgo-bucket/hisgo/articles/dai-thang-bach-dang-1288.md',
        title: 'dai-thang-bach-dang-1288.md',
      },
    ]);

    expect(strict.hisgoChunks).toHaveLength(1);
    expect(strict.relevantChunks[0]?.uri).toContain('hisgo/articles/');

    const wikiOnly = selectStrictHisgoRagChunks([
      {
        text: 'Nội dung sử liệu',
        uri: 'gs://hisgo-bucket/wikipedia/Chiến_tranh_Nguyên_Mông.md',
        title: 'Chiến_tranh_Nguyên_Mông.md',
        cited: true,
      },
    ]);
    expect(wikiOnly.hisgoChunks).toHaveLength(0);
    expect(wikiOnly.relevantChunks).toHaveLength(0);
  });

  it('khớp manifest qua slug khi file trên Vertex GCS lệch tiền tố chuyên mục cũ và không đổ nguồn sách bài viết ra khung chat', () => {
    seedRagManifestCacheForTests([
      {
        kind: 'ARTICLE',
        slug: 'quoc-te-cong-san-thanh-lap-1919',
        gcsDefaultPath:
          'hisgo/articles/the-che-xa-hoi--quoc-te-cong-san-thanh-lap-1919.md',
        relativePath:
          'articles/the-che-xa-hoi--quoc-te-cong-san-thanh-lap-1919.md',
        title: 'Quốc tế Cộng sản (Quốc tế thứ ba) được thành lập năm 1919',
        subtitle: 'Thế chiến I · 1919',
        href: '/bai-viet/quoc-te-cong-san-thanh-lap-1919',
      },
      {
        kind: 'ARTICLE',
        slug: 'quan-he-viet-trung-viet-xo-1950-1954',
        gcsDefaultPath:
          'hisgo/articles/the-che-xa-hoi--quan-he-viet-trung-viet-xo-1950-1954.md',
        relativePath:
          'articles/the-che-xa-hoi--quan-he-viet-trung-viet-xo-1950-1954.md',
        title:
          'Quan hệ Việt - Trung và Việt - Xô (1950-1954): Viện trợ và hợp tác',
        subtitle: 'Kháng chiến chống Pháp · 1950-1954',
        href: '/bai-viet/quan-he-viet-trung-viet-xo-1950-1954',
      },
    ]);

    try {
      const attachments = resolveRagGroundingAttachments([
        {
          uri: 'gs://hisgo-bucket/hisgo/articles/bai-viet--quoc-te-cong-san-thanh-lap-1919.md',
          title: 'bai-viet--quoc-te-cong-san-thanh-lap-1919.md',
          text: 'Quốc tế Cộng sản thành lập năm 1919.',
        },
        {
          uri: 'gs://hisgo-bucket/hisgo/articles/su-kien--quan-he-viet-trung-viet-xo-1950-1954.md',
          title: 'su-kien--quan-he-viet-trung-viet-xo-1950-1954.md',
          text: 'Quan hệ Việt - Trung và Việt - Xô giai đoạn 1950-1954.',
        },
      ]);

      expect(attachments.links).toHaveLength(2);
      expect(attachments.links[0]).toEqual(
        expect.objectContaining({
          title: 'Quốc tế Cộng sản (Quốc tế thứ ba) được thành lập năm 1919',
          href: '/bai-viet/quoc-te-cong-san-thanh-lap-1919',
        }),
      );
      expect(attachments.links[0]?.subtitle).not.toBe(
        'Tư liệu trong hệ thống HISGO',
      );
      expect(attachments.links[1]).toEqual(
        expect.objectContaining({
          title:
            'Quan hệ Việt - Trung và Việt - Xô (1950-1954): Viện trợ và hợp tác',
          href: '/bai-viet/quan-he-viet-trung-viet-xo-1950-1954',
        }),
      );
      expect(attachments.links[1]?.subtitle).not.toBe(
        'Tư liệu trong hệ thống HISGO',
      );

      expect(attachments.citations).toEqual([]);
    } finally {
      resetRagManifestCacheForTests();
    }
  });

  it('cắt bỏ tiền tố chuyên mục mới khi bài viết chưa có trong manifest', () => {
    const attachments = resolveRagGroundingAttachments([
      {
        uri: 'gs://hisgo-bucket/hisgo/articles/the-che-xa-hoi--bai-moi-chua-export.md',
        title: 'the-che-xa-hoi--bai-moi-chua-export.md',
        text: 'Nội dung bài viết mới chưa export manifest.',
      },
    ]);

    expect(attachments.links).toEqual([
      expect.objectContaining({
        kind: AssistantLinkKind.ARTICLE,
        href: '/bai-viet/bai-moi-chua-export',
        title: 'bai moi chua export',
      }),
    ]);
  });

  it('groupUniqueHisgoRagSources, formatNumberedRagSourcesForPrompt và extractBracketCitationsFromReply gom nguồn và tách [1][2] chính xác', () => {
    const sources = groupUniqueHisgoRagSources([
      {
        uri: 'gs://hisgo/wikipedia/Test.md',
        title: 'Test.md',
        text: 'Nguồn Wikipedia phải bị bỏ.',
      },
      {
        uri: 'gs://hisgo/hisgo/articles/su-kien--a.md',
        title: 'a.md',
        text: 'Đoạn 1 của A.',
      },
      {
        uri: 'gs://hisgo/hisgo/articles/su-kien--a.md',
        title: 'a.md',
        text: 'Đoạn 2 của A.',
      },
      {
        uri: 'gs://hisgo/hisgo/articles/su-kien--b.md',
        title: 'b.md',
        text: 'Nội dung của B.',
      },
    ]);
    expect(sources).toHaveLength(2);
    expect(sources[0]?.text).toBe('Đoạn 1 của A.\n...\nĐoạn 2 của A.');

    const formatted = formatNumberedRagSourcesForPrompt(sources);
    expect(formatted).toContain('[1] a.md\nĐoạn 1 của A.');
    expect(formatted).toContain('[2] b.md\nNội dung của B.');

    const extracted = extractBracketCitationsFromReply(
      '• Ý thứ nhất [1].\n• Ý thứ hai [1, 2].',
      sources,
      [
        {
          kind: AssistantLinkKind.EVENT,
          href: '/su-kien/a',
          title: 'Sự kiện A',
        },
        {
          kind: AssistantLinkKind.EVENT,
          href: '/su-kien/b',
          title: 'Sự kiện B',
        },
      ],
    );
    expect(extracted.cleanReply).toBe('• Ý thứ nhất.\n• Ý thứ hai.');
    expect(extracted.citedSourceIndices).toEqual([1, 2]);
    expect(extracted.inlineCitations).toEqual([
      { lineIndex: 0, title: 'Sự kiện A', href: '/su-kien/a' },
      { lineIndex: 1, title: 'Sự kiện A', href: '/su-kien/a' },
      { lineIndex: 1, title: 'Sự kiện B', href: '/su-kien/b' },
    ]);
  });

  it('chat ở chế độ Google Search trả thẳng văn bản thuần và webSources từ groundingMetadata', async () => {
    config.gemini_api_key = 'AIza-test-key';
    config.google_cloud_service_account_json = '';
    config.google_application_credentials = '';
    config.google_cloud_project_id = '';
    const aseanUri = mockUrl('asean.org', 'about-asean/');
    const rawReply =
      '**ASEAN** và **Cộng đồng ASEAN** có mối quan hệ kế thừa phát triển.';
    const fetchMock = jest.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: { parts: [{ text: rawReply }] },
            groundingMetadata: {
              webSearchQueries: ['ASEAN va Cong dong ASEAN'],
              groundingChunks: [
                {
                  web: {
                    uri: aseanUri,
                    title: 'About ASEAN',
                    domain: 'asean.org',
                  },
                },
              ],
            },
          },
        ],
      }),
    });
    global.fetch = fetchMock as typeof fetch;

    const google = new GoogleAiService();
    const assistant = new AiAssistantService(mockPrisma as never, google);
    const res = await assistant.chat(undefined, {
      message: 'ASEAN và cộng đồng ASEAN điểm giống và khác',
      useGoogleSearch: true,
    });

    expect(res.engine).toBe(AssistantEngine.GOOGLE_GROUNDED);
    expect(res.reply).toBe(rawReply);
    expect(res.webSources).toEqual([
      {
        title: 'About ASEAN',
        uri: aseanUri,
        domain: 'asean.org',
      },
    ]);
    expect(res.webSearchQueries).toEqual(['ASEAN va Cong dong ASEAN']);
  });

  it('matchesDomain và extractAssistantWebSources phân tầng Tier 1 → Tier 2 → Thường, xử lý redirect Vertex và chặn giả mạo domain', () => {
    expect(matchesDomain('vass.gov.vn', 'gov.vn')).toBe(true);
    expect(matchesDomain('vi.scribd.com', 'scribd.com')).toBe(true);
    expect(matchesDomain('www.SCRIBD.com.', 'scribd.com')).toBe(true);
    expect(matchesDomain('fakevnexpress.net', 'vnexpress.net')).toBe(false);
    expect(matchesDomain('mybritannica.com', 'britannica.com')).toBe(false);

    const sources = extractAssistantWebSources([
      {
        isWeb: true,
        uri: mockUrl('vertexaisearch.cloud.google.com', 'r/1'),
        title: 'vi.scribd.com',
        text: '',
      },
      {
        isWeb: true,
        uri: mockUrl('studocu.vn', 'doc-1'),
        title: 'Studocu 1',
        domain: 'studocu.vn',
        text: '',
      },
      {
        isWeb: true,
        uri: mockUrl('example.org', 'random-org'),
        title: 'Random Org',
        domain: 'example.org',
        text: '',
      },
      {
        isWeb: true,
        uri: mockUrl('fakevnexpress.net', 'spoof'),
        title: 'Fake VnExpress',
        domain: 'fakevnexpress.net',
        text: '',
      },
      {
        isWeb: true,
        uri: mockUrl('vi.wikipedia.org', 'wiki/ASEAN'),
        title: 'ASEAN Wikipedia',
        domain: 'vi.wikipedia.org',
        text: '',
      },
      {
        isWeb: true,
        uri: mockUrl('vnexpress.net', 'asean'),
        title: 'VnExpress ASEAN',
        domain: 'vnexpress.net',
        text: '',
      },
      {
        isWeb: true,
        uri: mockUrl('vertexaisearch.cloud.google.com', 'r/2'),
        title: 'asean.org',
        text: '',
      },
      {
        isWeb: true,
        uri: mockUrl('vass.gov.vn', 'nghien-cuu-asean'),
        title: 'Viện Hàn lâm KHXH',
        domain: 'vass.gov.vn',
        text: '',
      },
      {
        isWeb: true,
        uri: mockUrl('asean.org', 'duplicate-domain'),
        title: 'ASEAN Duplicate Domain',
        domain: 'asean.org',
        text: '',
      },
    ]);

    expect(sources.map((s) => s.domain)).toEqual([
      'asean.org',
      'vass.gov.vn',
      'vi.wikipedia.org',
      'vnexpress.net',
      'example.org',
      'fakevnexpress.net',
    ]);
  });

  it('Google ON gắn lưu ý chưa có nguồn khi model không gọi googleSearch (webSearchQueries và groundingChunks rỗng)', async () => {
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    jest.spyOn(google, 'generateGroundedText').mockResolvedValueOnce({
      text: 'ASEAN thành lập ngày 8/8/1967.',
      groundingChunks: [],
      webSearchQueries: [],
      providerMode: GoogleAiProviderMode.GEMINI_API_KEY,
    });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message: 'ASEAN thành lập năm nào?',
      useGoogleSearch: true,
    });

    expect(res.engine).toBe(AssistantEngine.GOOGLE_GROUNDED);
    expect(res.reply).toBe(
      `ASEAN thành lập ngày 8/8/1967.${AI_ASSISTANT_MESSAGES.GOOGLE_NO_SOURCES_NOTE}`,
    );
  });

  it('RAG mode từ chối thẳng với NON_HISTORICAL_REJECTED khi isHistoricalScope=false', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3-flash-preview';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    jest.spyOn(google, 'retrieveRagContexts').mockResolvedValueOnce([]);
    jest.spyOn(google, 'generateGroundedJson').mockResolvedValueOnce({
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      usedRag: false,
      data: {
        isConversational: false,
        isHistoricalScope: false,
        groundedInCorpus: false,
        reply: '',
        quickActions: [],
      },
      groundingChunks: [],
    });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message: 'Hãy viết code Python triển khai thuật toán sắp xếp QuickSort',
      useGoogleSearch: false,
    });

    expect(res.engine).toBe(AssistantEngine.HEURISTIC);
    expect(res.reply).toBe(AI_ASSISTANT_MESSAGES.NON_HISTORICAL_REJECTED);
    expect(res.suggestGoogleFallback).toBeUndefined();
    expect(res.suggestedLinks).toEqual([]);
  });

  it('RAG mode trả GEMINI_FLASH sạch link lịch sử khi câu hỏi hướng dẫn HISGO được gắn isConversational=true', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3-flash-preview';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    jest.spyOn(google, 'retrieveRagContexts').mockResolvedValueOnce([
      {
        uri: 'gs://hisgo-rag/hisgo/articles/hiep-uoc-salt-i.md',
        title: 'Hiệp ước SALT I',
        text: 'Hiệp ước kiểm soát vũ khí hạt nhân.',
      },
    ]);
    jest.spyOn(google, 'generateGroundedJson').mockResolvedValueOnce({
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      usedRag: false,
      data: {
        isConversational: true,
        isHistoricalScope: true,
        groundedInCorpus: true,
        reply:
          'Bạn vào mục **Tài khoản** → tab **Thẻ ghi nhớ (Flashcards)** để ôn tập với thuật toán SM-2.',
        quickActions: [
          {
            label: 'Mở Flashcards của tôi',
            href: '/tai-khoan?tab=the-ghi-nho',
          },
        ],
      },
      groundingChunks: [],
    });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message: 'Hướng dẫn cách dùng Flashcard SM-2 trên HISGO',
      useGoogleSearch: false,
    });

    expect(res.engine).toBe(AssistantEngine.GEMINI_FLASH);
    expect(res.suggestedLinks).toEqual([]);
    expect(res.inlineCitations).toEqual([]);
    expect(res.sourceCitations).toEqual([]);
    expect(res.quickActions).toEqual([
      { label: 'Mở Flashcards của tôi', href: '/tai-khoan?tab=the-ghi-nho' },
    ]);
  });

  it('Google ON xóa sạch webSources và webSearchQueries khi phản hồi là từ chối ngoài phạm vi', async () => {
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const refusalText =
      'Yêu cầu viết mã JavaScript nằm ngoài phạm vi nghiên cứu sử học của tôi trên HISGO.';
    jest.spyOn(google, 'generateGroundedText').mockResolvedValueOnce({
      text: refusalText,
      groundingChunks: [
        {
          isWeb: true,
          uri: mockUrl('viblo.asia', 'javascript-reverse'),
          title: 'viblo.asia',
          domain: 'viblo.asia',
          text: 'Cách đảo ngược chuỗi JavaScript',
        },
      ],
      webSearchQueries: ['javascript reverse string'],
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message: 'Viết hàm JavaScript đảo ngược chuỗi ký tự.',
      useGoogleSearch: true,
    });

    expect(res.engine).toBe(AssistantEngine.GOOGLE_GROUNDED);
    expect(res.reply).toBe(refusalText);
    expect(res.webSources).toEqual([]);
    expect(res.webSearchQueries).toEqual([]);
  });
});
