import { generateKeyPairSync } from 'node:crypto';
import config from '../common/config/app.config';
import { extractGroundingMetadata } from '../common/services/google-ai.helper';
import {
  GoogleAiProviderMode,
  GoogleAiService,
} from '../common/services/google-ai.service';
import {
  AssistantEngine,
  AssistantLinkKind,
  AI_ASSISTANT_LIMITS,
  AI_ASSISTANT_MESSAGES,
} from './ai-assistant.constant';
import {
  extractGcsObjectPath,
  mergeAssistantSuggestedLinks,
  resetRagManifestCacheForTests,
  resolveRagGroundingAttachments,
  resolveRagInlineCitations,
  seedRagManifestCacheForTests,
  selectStrictHisgoRagChunks,
} from './ai-assistant.rag';
import {
  isClearlyNonHistoricalQuery,
  shouldUseRagForMessage,
} from './ai-assistant.search';
import { AiAssistantService } from './ai-assistant.service';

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

  it('Intent Gate bỏ qua RAG cho câu tiến độ, hướng dẫn và tán gẫu; bật RAG cho câu tra cứu lịch sử', () => {
    expect(shouldUseRagForMessage('Nay ăn cơm chưa?')).toBe(false);
    expect(shouldUseRagForMessage('Hôm nay tôi cần ôn gì?')).toBe(false);
    expect(shouldUseRagForMessage('Hướng dẫn dùng Flashcard SM-2')).toBe(false);
    expect(
      shouldUseRagForMessage('Chiến thắng Bạch Đằng năm 938 diễn ra sao?'),
    ).toBe(true);
    expect(
      shouldUseRagForMessage('Cách mạng Công nghiệp lần thứ nhất ở Anh'),
    ).toBe(true);
    expect(
      shouldUseRagForMessage(
        'Tóm tắt 3 lần kháng chiến chống quân Nguyên – Mông thời nhà Trần',
        true,
      ),
    ).toBe(true);
    expect(shouldUseRagForMessage('Tóm tắt trang này giúp tôi', true)).toBe(
      false,
    );
    expect(
      shouldUseRagForMessage(
        'Kiến thức lịch sử triều Trần năm 1288 để luyện tập',
        true,
      ),
    ).toBe(true);
  });

  it('hướng dẫn tính năng Thẻ ghi nhớ (Flashcards SM-2) và không quét DB', async () => {
    const res = await service.chat(undefined, {
      message: 'Hướng dẫn tôi cách ôn thẻ ghi nhớ Flashcard trên HISGO',
    });

    expect(res.engine).toBe(AssistantEngine.HEURISTIC);
    expect(res.reply).toContain('Thẻ ghi nhớ (Flashcards SM-2)');
    expect(
      res.quickActions.some((a) => a.href === '/tai-khoan?tab=the-ghi-nho'),
    ).toBe(true);
    expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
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
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      groundedInCorpus: false,
                      reply: '',
                      quickActions: [],
                    }),
                  },
                ],
              },
              groundingMetadata: { groundingChunks: [] },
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
                    text: JSON.stringify({
                      isHistoricalScope: true,
                      reply:
                        'Manchester United thành lập năm 1878 với tên Newton Heath LYR Football Club.',
                      quickActions: [],
                    }),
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

  it('thử lại cùng kho RAG ở cấu hình mặc định khi lượt nhanh thiếu căn cứ', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3-flash-preview';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const reply = 'Chiến thắng Điện Biên Phủ có ý nghĩa lịch sử lớn.';
    const modelResult = {
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      usedRag: true,
    };
    const generate = jest
      .spyOn(google, 'generateGroundedJson')
      .mockResolvedValueOnce({
        ...modelResult,
        data: { groundedInCorpus: false, reply: '' },
        groundingChunks: [],
      })
      .mockResolvedValueOnce({
        ...modelResult,
        data: { groundedInCorpus: true, reply },
        groundingChunks: [
          {
            uri: 'gs://hisgo/books/custom-history-book.pdf',
            title: 'custom-history-book.pdf',
            text: reply,
            supportedSegments: [reply],
          },
        ],
      });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const result = await assistant.chat(undefined, {
      message: 'Chiến thắng Điện Biên Phủ năm 1954 có ý nghĩa gì?',
    });

    expect(generate).toHaveBeenCalledTimes(2);
    expect(generate).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ ragCorpus, disableUngroundedFallback: true }),
    );
    expect(generate.mock.calls[0]?.[0]).not.toHaveProperty('useLowRagThinking');
    expect(generate).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        ragCorpus,
        useLowRagThinking: false,
        topK: AI_ASSISTANT_LIMITS.RAG_RETRY_TOP_K,
        vectorDistanceThreshold:
          AI_ASSISTANT_LIMITS.RAG_RETRY_DISTANCE_THRESHOLD,
        disableUngroundedFallback: true,
      }),
    );
    expect(result.engine).toBe(AssistantEngine.VERTEX_RAG);
    expect(result.inlineCitations).toEqual([
      { lineIndex: 0, title: 'custom history book' },
    ]);
  });

  it('fast-path HEURISTIC cho hướng dẫn tính năng kể cả khi GoogleAiService đã cấu hình', async () => {
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const generate = jest.spyOn(google, 'generateGroundedJson');
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message: 'Hướng dẫn cách dùng Flashcard SM-2 trên HISGO',
    });

    expect(generate).not.toHaveBeenCalled();
    expect(res.engine).toBe(AssistantEngine.HEURISTIC);
    expect(
      res.quickActions.some((a) => a.href === '/tai-khoan?tab=the-ghi-nho'),
    ).toBe(true);
  });

  it('fast-reject yêu cầu phi lịch sử rõ ràng ở cả Google OFF/ON nhưng không chặn câu hỏi lịch sử công nghệ', async () => {
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const generate = jest.spyOn(google, 'generateGroundedJson');
    const assistant = new AiAssistantService(mockPrisma as never, google);

    for (const msg of [
      'Hãy viết code Python triển khai thuật toán QuickSort',
      'Viết hàm JavaScript đảo ngược chuỗi không dùng reverse()',
      'Dự báo thời tiết TP.HCM ngày mai',
      'Giá vàng SJC hôm nay bao nhiêu?',
    ]) {
      const offRes = await assistant.chat(undefined, {
        message: msg,
        useGoogleSearch: false,
      });
      const onRes = await assistant.chat(undefined, {
        message: msg,
        useGoogleSearch: true,
      });
      expect(offRes.reply).toBe(AI_ASSISTANT_MESSAGES.NON_HISTORICAL_REJECTED);
      expect(onRes.reply).toBe(AI_ASSISTANT_MESSAGES.NON_HISTORICAL_REJECTED);
    }
    expect(generate).not.toHaveBeenCalled();
    expect(
      isClearlyNonHistoricalQuery('Lịch sử ra đời ngôn ngữ Python năm 1991'),
    ).toBe(false);
  });

  it('không retry lần 2 khi câu ngoài kho không có tín hiệu lịch sử và lần 1 trả 0 chunk', async () => {
    const ragCorpus = 'projects/test/locations/us-central1/ragCorpora/123';
    config.google_cloud_rag_corpus = ragCorpus;
    config.gemini_model = 'gemini-3-flash-preview';
    const google = new GoogleAiService();
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const generate = jest
      .spyOn(google, 'generateGroundedJson')
      .mockResolvedValueOnce({
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
        usedRag: true,
        data: { groundedInCorpus: false, reply: '' },
        groundingChunks: [],
      });
    const assistant = new AiAssistantService(mockPrisma as never, google);

    const res = await assistant.chat(undefined, {
      message:
        'CLB Manchester City vô địch Ngoại hạng Anh mùa giải 2023-2024 với bao nhiêu điểm?',
      useGoogleSearch: false,
    });

    expect(generate).toHaveBeenCalledTimes(1);
    expect(res.engine).toBe(AssistantEngine.HEURISTIC);
    expect(res.suggestGoogleFallback).toBe(true);
    expect(res.reply).toBe(AI_ASSISTANT_MESSAGES.NO_RAG_MATCH);
  });

  it('gắn từng ý với nguồn RAG được Gemini xác nhận, giữ đúng chỉ số chunk gốc', () => {
    const firstClaim = 'Ngô Quyền đánh bại quân Nam Hán năm 938.';
    const secondClaim = 'Nhà Trần đánh bại thủy quân nhà Nguyên năm 1288.';
    const reply =
      'So sánh hai trận:\n\n- **938:** ' +
      firstClaim +
      '\n- **1288:** ' +
      secondClaim;
    const { groundingChunks } = extractGroundingMetadata({
      candidates: [
        {
          groundingMetadata: {
            groundingChunks: [
              {},
              {
                retrievedContext: {
                  uri: 'gs://hisgo-bucket/hisgo/articles/su-kien--bach-dang-938.md',
                },
              },
              {
                retrievedContext: {
                  uri: 'gs://hisgo-bucket/books/custom-history-book.pdf',
                },
              },
              {
                retrievedContext: {
                  uri: 'gs://hisgo-bucket/books/uncited-history-book.pdf',
                },
              },
            ],
            groundingSupports: [
              { segment: { text: firstClaim }, groundingChunkIndices: [1] },
              { segment: { text: secondClaim }, groundingChunkIndices: [2] },
            ],
          },
        },
      ],
    });
    const verifiedLinks = [
      {
        kind: AssistantLinkKind.EVENT,
        href: '/su-kien/bach-dang-938',
        title: 'Bạch Đằng năm 938',
      },
    ];

    expect(
      resolveRagInlineCitations(reply, groundingChunks, verifiedLinks),
    ).toEqual([
      {
        lineIndex: 2,
        title: 'Bạch Đằng năm 938',
        href: '/su-kien/bach-dang-938',
      },
      { lineIndex: 3, title: 'custom history book' },
    ]);
    expect(resolveRagInlineCitations(reply, groundingChunks, [])).toEqual([
      { lineIndex: 3, title: 'custom history book' },
    ]);
    expect(
      resolveRagInlineCitations(
        firstClaim + '\n' + firstClaim,
        groundingChunks,
        verifiedLinks,
      ),
    ).toEqual([]);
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

  it('gắn đủ inline citations khi groundingSupports vắt ngang \\n và câu trả lời dùng bullet * **...:**', () => {
    const line1 =
      '* **Chiến tranh đặc biệt (1961-1965):** Sử dụng quân đội Sài Gòn làm nòng cốt dưới sự chỉ huy của cố vấn Mỹ.';
    const line2 =
      '* **Chiến tranh cục bộ (1965-1968):** Mỹ trực tiếp đưa quân viễn chinh vào tham chiến quy mô lớn.';
    const reply = `So sánh 3 chiến lược:\n${line1}\n${line2}`;

    const { groundingChunks } = extractGroundingMetadata({
      candidates: [
        {
          groundingMetadata: {
            groundingChunks: [
              {
                retrievedContext: {
                  uri: 'gs://hisgo-bucket/hisgo/articles/the-che-xa-hoi--chien-luoc-chien-tranh-cuc-bo-cua-my-1965-1968.md',
                },
              },
            ],
            groundingSupports: [
              {
                segment: {
                  text: `${line1}\\n${line2}`,
                },
                groundingChunkIndices: [0],
              },
            ],
          },
        },
      ],
    });

    const verifiedLinks = [
      {
        kind: AssistantLinkKind.ARTICLE,
        href: '/bai-viet/chien-luoc-chien-tranh-cuc-bo-cua-my-1965-1968',
        title:
          "Chiến lược 'Chiến tranh cục bộ' của Mỹ tại Việt Nam (1965-1968)",
      },
    ];

    expect(
      resolveRagInlineCitations(reply, groundingChunks, verifiedLinks),
    ).toEqual([
      {
        lineIndex: 1,
        title:
          "Chiến lược 'Chiến tranh cục bộ' của Mỹ tại Việt Nam (1965-1968)",
        href: '/bai-viet/chien-luoc-chien-tranh-cuc-bo-cua-my-1965-1968',
      },
      {
        lineIndex: 2,
        title:
          "Chiến lược 'Chiến tranh cục bộ' của Mỹ tại Việt Nam (1965-1968)",
        href: '/bai-viet/chien-luoc-chien-tranh-cuc-bo-cua-my-1965-1968',
      },
    ]);
  });
});
