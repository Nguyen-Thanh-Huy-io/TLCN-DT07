import { ContentStatus } from '@prisma/client';
import { BadRequestException } from '@nestjs/common';
import config from '../common/config/app.config';
import { GoogleAiService } from '../common/services/google-ai.service';
import { GoogleAiProviderMode } from '../common/services/google-ai.types';
import { QuizQuestionType } from '../quiz/types/quiz-question.types';
import { buildHeuristicFlashcardPreview } from './flashcard-ai.helper';
import { FlashcardAiService } from './flashcard-ai.service';
import {
  AiGeneratorEngine,
  FLASHCARD_AI_SYSTEM_PROMPT,
  FLASHCARD_LIMITS,
  FLASHCARD_MESSAGES,
} from './flashcard.constant';

describe('FlashcardAiService', () => {
  let service: FlashcardAiService;
  let mockPrisma: {
    note: { findMany: jest.Mock };
    article: { findMany: jest.Mock };
    lesson: { findMany: jest.Mock };
    savedMaterial: { findMany: jest.Mock };
    quizAttemptAnswer: { findMany: jest.Mock };
  };

  beforeEach(() => {
    config.gemini_api_key = '';
    config.google_cloud_rag_corpus = '';
    config.google_application_credentials = '';
    config.google_cloud_service_account_json = '';
    mockPrisma = {
      note: { findMany: jest.fn().mockResolvedValue([]) },
      article: { findMany: jest.fn().mockResolvedValue([]) },
      lesson: { findMany: jest.fn().mockResolvedValue([]) },
      savedMaterial: { findMany: jest.fn().mockResolvedValue([]) },
      quizAttemptAnswer: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new FlashcardAiService(mockPrisma as never);
  });

  it('ném BadRequestException khi không có topicHint lẫn nguồn dữ liệu nào', async () => {
    await expect(
      service.generatePreview('user-1', {
        includeNotes: true,
        includeWrongQuizzes: true,
        articleIds: [],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('tổng hợp thẻ bằng Heuristic từ ghi chú, bài viết và câu làm sai khi chưa cấu hình Gemini key', async () => {
    mockPrisma.note.findMany.mockResolvedValue([
      {
        id: 'note-1',
        kind: 'DEFINITION',
        title: 'Chiếu dời đô',
        content: 'Lý Công Uẩn ban hành năm 1010 dời đô về Đại La (Thăng Long).',
        highlightText: 'Chiếu dời đô (1010)',
      },
    ]);
    mockPrisma.article.findMany.mockResolvedValue([
      {
        id: 'art-1',
        title: 'Nhà Lý thành lập',
        summary: 'Mở ra kỷ nguyên văn minh Đại Việt hưng thịnh.',
        dateText: '1009',
        contentBlocks: [],
      },
    ]);
    mockPrisma.quizAttemptAnswer.findMany.mockResolvedValue([
      {
        question: {
          id: 'q-1',
          type: QuizQuestionType.SINGLE_CHOICE,
          prompt: 'Ai là vị vua đầu tiên của triều Lý?',
          explanation: 'Lý Thái Tổ (Lý Công Uẩn) lên ngôi năm 1009.',
          data: {
            options: [
              { id: 'o1', text: 'Lý Công Uẩn', isCorrect: true },
              { id: 'o2', text: 'Lý Thường Kiệt', isCorrect: false },
            ],
          },
        },
      },
    ]);

    const res = await service.generatePreview('user-1', {
      includeNotes: true,
      includeWrongQuizzes: true,
      articleIds: ['11111111-1111-4111-8111-111111111111'],
      maxCards: 10,
    });

    expect(res.engine).toBe(AiGeneratorEngine.HEURISTIC);
    expect(res.noteCount).toBe(1);
    expect(res.articleCount).toBe(1);
    expect(res.wrongQuizCount).toBe(1);
    expect(res.cards).toHaveLength(4);
    expect(res.cards[0].front).toContain('Ai là vị vua đầu tiên');
    expect(res.cards[1].sourceNoteId).toBe('note-1');
    expect(res.cards[2].front).toContain('Nhà Lý thành lập');
  });

  it('tạo được thẻ từ topicHint kèm khung ôn tập chi tiết nhiều ý ngay cả khi chưa có DB/AI', async () => {
    const res = await service.generatePreview('user-1', {
      topicHint: 'Chiến thắng Bạch Đằng năm 938',
      includeNotes: false,
      includeWrongQuizzes: false,
      articleIds: [],
      maxCards: 5,
    });

    expect(res.engine).toBe(AiGeneratorEngine.HEURISTIC);
    expect(res.deckTitle).toContain('Chiến thắng Bạch Đằng năm 938');
    expect(res.cards.length).toBeGreaterThanOrEqual(3);
    expect(res.cards[0].back).toContain('•');
  });

  it('cho phép độ dài linh hoạt theo câu hỏi và giữ yêu cầu về nguồn', () => {
    expect(FLASHCARD_AI_SYSTEM_PROMPT).toContain('Active Recall');
    expect(FLASHCARD_AI_SYSTEM_PROMPT).toContain(
      'Điều chỉnh độ dài theo câu hỏi',
    );
    expect(FLASHCARD_AI_SYSTEM_PROMPT).toContain('sourceHint');
    expect(FLASHCARD_AI_SYSTEM_PROMPT).not.toMatch(
      /Việt Nam|GDPT|3–5 câu|60–150 từ/,
    );
  });

  it('không cắt đoạn bài viết ở 400 ký tự', () => {
    const longSentenceOne =
      'Ngô Quyền đã chỉ huy quân dân Đại Việt bố trí trận địa cọc gỗ bịt sắt nhọn tại cửa biển sông Bạch Đằng vào cuối năm 938, tận dụng quy luật lên xuống của con nước thuỷ triều để đánh úp hạm đội thuyền chiến của Hoằng Tháo.';
    const longSentenceTwo =
      'Khi thuỷ triều dâng cao che lấp bãi cọc, thuỷ quân ta nhử chiến thuyền quân Nam Hán tiến sâu vào trận địa mai phục rồi đồng loạt phản công lúc nước rút khiến phần lớn binh lực địch bị tiêu diệt hoàn toàn.';
    const preview = buildHeuristicFlashcardPreview(
      undefined,
      [],
      [
        {
          id: 'art-long',
          title: 'Trận Bạch Đằng 938',
          summary: null,
          dateText: '938',
          contentBlocks: [{ text: `${longSentenceOne} ${longSentenceTwo}` }],
        },
      ],
      [],
      5,
    );

    const paragraphCard = preview.cards.find((c) =>
      c.front.includes('Luận điểm trọng tâm #1'),
    );
    expect(paragraphCard).toBeDefined();
    expect(paragraphCard?.back.length).toBeGreaterThan(400);
  });

  it('gọi Gemini Flash khi có gemini_api_key với prompt chi tiết và trả về thẻ AI', async () => {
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
                    deckTitle: 'Khởi nghĩa Lam Sơn (1418–1427)',
                    cards: [
                      {
                        front: 'Khởi nghĩa Lam Sơn bùng nổ vào năm nào?',
                        back: '• Khởi nghĩa bùng nổ đầu năm 1418 tại vùng núi Lam Sơn (Thanh Hoá) dưới ngọn cờ của Lê Lợi và Nguyễn Trãi.\n• Trong buổi đầu, nghĩa quân trải qua nhiều lần rút lên núi Chí Linh với lực lượng còn mỏng.\n• Thắng lợi sau 10 năm đã chấm dứt ách đô hộ nhà Minh và mở ra triều Hậu Lê.',
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    } as Response);

    const res = await service.generatePreview('user-1', {
      topicHint: 'Khởi nghĩa Lam Sơn',
      includeNotes: false,
      includeWrongQuizzes: false,
      maxCards: 5,
    });

    expect(res.engine).toBe(AiGeneratorEngine.GEMINI_FLASH);
    expect(res.deckTitle).toBe('Khởi nghĩa Lam Sơn (1418–1427)');
    expect(res.cards).toHaveLength(5);
    expect(res.cards[0].front).toBe('Khởi nghĩa Lam Sơn bùng nổ vào năm nào?');
    fetchSpy.mockRestore();
  });

  it('truy xuất trước khi sinh thẻ, dùng đúng nguồn đánh số và không tìm từ khóa DB', async () => {
    config.google_cloud_rag_corpus =
      'projects/demo/locations/us-central1/ragCorpora/999';
    const googleAi = new GoogleAiService();
    jest.spyOn(googleAi, 'isConfigured').mockReturnValue(true);
    const retrieve = jest
      .spyOn(googleAi, 'retrieveRagContexts')
      .mockResolvedValue([
        {
          uri: 'gs://hisgo-rag/books/history.pdf',
          title: 'Hội thề Đông Quan',
          text: 'Quân Minh rút về nước',
        },
      ]);
    const ragSpy = jest
      .spyOn(googleAi, 'generateGroundedJson')
      .mockResolvedValue({
        data: {
          deckTitle: 'Ôn tập Trận Đông Quan',
          cards: [
            {
              sourceHint: '[1]',
              front: 'Kết cục của vây thành Đông Quan (1426–1427) là gì?',
              back: 'Sau chiến thắng Chi Lăng – Xương Giang cuối năm 1427, Vương Thông buộc phải chấp nhận Hội thề Đông Quan, rút toàn bộ quân Minh về nước mà vẫn bảo toàn tính mạng cho hàng vạn tù binh theo tinh thần nhân nghĩa.',
            },
            {
              sourceHint: '[99]',
              front: 'Ai chỉ huy quân Minh tại Đông Quan?',
              back: 'Vương Thông.',
            },
          ],
        },
        groundingChunks: [],
        usedRag: false,
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      });

    const ragService = new FlashcardAiService(mockPrisma as never, googleAi);
    const res = await ragService.generatePreview('user-1', {
      topicHint: 'Trận thành Đông Quan',
      includeNotes: false,
      includeWrongQuizzes: false,
      maxCards: 3,
    });

    expect(res.cards[0].sourceHint).toBe('Hội thề Đông Quan');
    expect(res.cards[1].sourceHint).toBe(
      FLASHCARD_MESSAGES.UNKNOWN_SOURCE_HINT,
    );
    expect(res.engine).toBe(AiGeneratorEngine.GEMINI_FLASH);
    expect(retrieve).toHaveBeenCalledWith(
      expect.objectContaining({
        ragCorpus: config.google_cloud_rag_corpus,
        query: 'Trận thành Đông Quan',
      }),
    );
    expect(ragSpy.mock.calls[0][0]).not.toHaveProperty('ragCorpus');
    expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
    expect(ragSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        userPrompt: expect.stringContaining(
          '[1] Hội thề Đông Quan\nQuân Minh rút về nước',
        ),
        timeoutMs: FLASHCARD_LIMITS.AI_TIMEOUT_MS,
      }),
    );
    expect(FLASHCARD_LIMITS.AI_TIMEOUT_MS).toBeGreaterThanOrEqual(35000);
  });

  it.each([null, []])(
    'không gắn nhãn RAG khi truy xuất trả %j',
    async (result) => {
      config.google_cloud_rag_corpus = 'test-corpus';
      const googleAi = new GoogleAiService();
      jest.spyOn(googleAi, 'isConfigured').mockReturnValue(true);
      jest.spyOn(googleAi, 'retrieveRagContexts').mockResolvedValue(result);
      const generate = jest
        .spyOn(googleAi, 'generateGroundedJson')
        .mockResolvedValue(null);
      const preview = await new FlashcardAiService(
        mockPrisma as never,
        googleAi,
      ).generatePreview('user', { topicHint: 'Đông Quan' });
      expect(generate).not.toHaveBeenCalled();
      expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
      expect(preview.provenance.usedRag).toBe(false);
      expect(preview.engine).toBe(AiGeneratorEngine.HEURISTIC);
      expect(
        preview.cards.every((card) => !card.sourceHint?.includes('HISGO RAG')),
      ).toBe(true);
    },
  );

  it('cho phép chỉ chọn đích danh Bài học (không topicHint, tắt RAG) và bật strictSourceMode', async () => {
    config.google_cloud_rag_corpus =
      'projects/demo/locations/us-central1/ragCorpora/999';
    const googleAi = new GoogleAiService();
    const retrieve = jest
      .spyOn(googleAi, 'retrieveRagContexts')
      .mockResolvedValue([]);
    jest.spyOn(googleAi, 'isConfigured').mockReturnValue(true);
    const ragSpy = jest
      .spyOn(googleAi, 'generateGroundedJson')
      .mockResolvedValue({
        data: {
          deckTitle: 'Ôn tập: Chiến thắng Bạch Đằng 938',
          cards: [
            {
              front: 'Ngô Quyền sử dụng chiến thuật gì?',
              back: 'Đóng cọc gỗ bịt sắt nhọn ở cửa sông Bạch Đằng kết hợp thủy triều lên xuống để tiêu diệt quân Nam Hán năm 938.',
            },
          ],
        },
        groundingChunks: [],
        usedRag: false,
        providerMode: GoogleAiProviderMode.GEMINI_API_KEY,
      });

    mockPrisma.lesson.findMany.mockResolvedValue([
      {
        id: '22222222-2222-4222-8222-222222222222',
        slug: 'bach-dang-938',
        title: 'Chiến thắng Bạch Đằng 938',
        description: 'Mở đầu thời kỳ độc lập tự chủ lâu dài.',
        content: [
          { type: 'TEXT', content: '<p>Ngô Quyền đánh tan quân Nam Hán.</p>' },
        ],
      },
    ]);

    const strictService = new FlashcardAiService(mockPrisma as never, googleAi);
    const res = await strictService.generatePreview('user-1', {
      lessonIds: ['22222222-2222-4222-8222-222222222222'],
      useRagExpansion: false,
      maxCards: 5,
    });

    expect(retrieve).not.toHaveBeenCalled();
    expect(ragSpy).toHaveBeenCalledWith(
      expect.not.objectContaining({
        ragCorpus: expect.any(String),
      }),
    );
    expect(res.lessonCount).toBe(1);
    expect(res.usedGoogleSearch).toBe(false);
    expect(res.webSources).toEqual([]);
    expect(res.webSearchQueries).toEqual([]);
    expect(res.provenance.strictSourceMode).toBe(true);
    expect(res.provenance.usedRag).toBe(false);
    expect(res.provenance.usedGoogleSearch).toBe(false);
    expect(res.provenance.sources[0].title).toBe('Chiến thắng Bạch Đằng 938');
    expect(res.pipelineSteps.length).toBeGreaterThanOrEqual(3);
    expect(res.cards.every((c) => Boolean(c.sourceHint?.trim()))).toBe(true);
  });

  it('giữ thứ tự nguồn RAG, loại trùng và bỏ chỉ số sai mà không dịch các nguồn còn lại', async () => {
    config.google_cloud_rag_corpus =
      'projects/demo/locations/us-central1/ragCorpora/999';
    const google = service['googleAi'];
    jest.spyOn(google, 'isConfigured').mockReturnValue(true);
    const files = ['su-kien--bastille.md', 'an.md', 'necker.md'];
    jest.spyOn(google, 'retrieveRagContexts').mockResolvedValue(
      files.map((title) => ({
        title,
        uri: 'gs://demo/hisgo/articles/' + title,
        text: 'Xem thêm /bai-viet/bai-khac',
      })),
    );
    const first = 'Sự kiện phá ngục Bastille';
    const third =
      'Jacques Necker và khủng hoảng tài chính trước Cách mạng Pháp năm 1789 trong bối cảnh chính trị châu Âu';
    mockPrisma.article.findMany.mockResolvedValue([
      { slug: 'necker', title: third },
      { slug: 'bastille', title: first },
    ]);
    const hints = [
      '[3], [1], [3], [2], [99]',
      '[0][2][-1]',
      '[1, 3]',
      '[3][1]',
      '[1]',
    ];
    jest.spyOn(google, 'generateGroundedJson').mockResolvedValue({
      data: {
        deckTitle: 'Cách mạng Pháp',
        cards: hints.map((sourceHint, i) => ({
          front: 'Hỏi ' + i,
          back: 'Đáp ' + i,
          sourceHint,
        })),
      },
      groundingChunks: [],
      usedRag: false,
      usedGoogleSearch: false,
      providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    });
    const { cards } = await service.generatePreview('user-1', {
      topicHint: 'Cách mạng Pháp',
      maxCards: hints.length,
    });
    expect(mockPrisma.article.findMany).toHaveBeenCalledTimes(1);
    expect(mockPrisma.article.findMany).toHaveBeenCalledWith({
      where: {
        slug: { in: ['bastille', 'an', 'necker'] },
        status: ContentStatus.PUBLISHED,
      },
      select: { slug: true, title: true },
    });
    expect(cards[0].sourceTitles).toEqual([third, first]);
    expect(cards[0].sourceHint).toBe([third, first].join(' · '));
    expect(cards[1].sourceHint).toBe(FLASHCARD_MESSAGES.UNKNOWN_SOURCE_HINT);
    expect(cards[1].sourceTitles).toBeUndefined();
    expect(cards[2].sourceTitles).toEqual([first, third]);
    expect(cards[3].sourceTitles).toEqual([third, first]);
    expect(cards[4].sourceHint).toBe(first);
  });

  it('mặc định bật HISGO RAG ngay cả khi chỉ truyền lessonIds (không truyền useRagExpansion) và trả về pipelineSteps + sourceHint', async () => {
    config.google_cloud_rag_corpus =
      'projects/demo/locations/us-central1/ragCorpora/999';
    const googleAi = new GoogleAiService();
    jest.spyOn(googleAi, 'isConfigured').mockReturnValue(true);
    const retrieve = jest
      .spyOn(googleAi, 'retrieveRagContexts')
      .mockResolvedValue([
        {
          uri: 'gs://hisgo-rag/books/history.pdf',
          title: 'Hội nghị Diên Hồng',
          text: 'Bô lão đồng thanh hô Đánh!',
        },
      ]);
    const ragSpy = jest
      .spyOn(googleAi, 'generateGroundedJson')
      .mockResolvedValue({
        data: {
          deckTitle: 'Ôn tập: Hội nghị Diên Hồng',
          cards: [
            {
              sourceHint: 'Hội nghị Diên Hồng 1284',
              front: 'Hội nghị Diên Hồng diễn ra vào năm nào?',
              back: 'Tháng 12/1284 (âm lịch), Thượng hoàng Trần Thánh Tông triệu tập các bô lão về điện Diên Hồng bàn kế đánh giặc Nguyên Mông.',
            },
          ],
        },
        groundingChunks: [],
        usedRag: false,
        usedGoogleSearch: false,
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      });

    mockPrisma.lesson.findMany.mockResolvedValue([
      {
        id: '33333333-3333-4333-8333-333333333333',
        slug: 'hoi-nghi-dien-hong',
        title: 'Hội nghị Diên Hồng 1284',
        description: 'Biểu tượng đoàn kết toàn dân thời Trần.',
        content: [{ type: 'TEXT', content: '<p>Điện Diên Hồng năm 1284.</p>' }],
      },
    ]);

    const ragDefaultService = new FlashcardAiService(
      mockPrisma as never,
      googleAi,
    );
    const res = await ragDefaultService.generatePreview('user-1', {
      lessonIds: ['33333333-3333-4333-8333-333333333333'],
      maxCards: 3,
    });

    expect(retrieve).toHaveBeenCalledWith(
      expect.objectContaining({
        ragCorpus: config.google_cloud_rag_corpus,
        query: 'Hội nghị Diên Hồng 1284',
      }),
    );
    expect(ragSpy.mock.calls[0][0]).not.toHaveProperty('ragCorpus');
    expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
    expect(ragSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        enableGoogleSearch: false,
        userPrompt: expect.stringContaining(
          '[1] Hội nghị Diên Hồng\nBô lão đồng thanh hô Đánh!',
        ),
        contextLabel: 'flashcard-rag',
      }),
    );
    expect(res.usedGoogleSearch).toBe(false);
    expect(res.provenance.usedRag).toBe(true);
    expect(res.provenance.strictSourceMode).toBe(false);
    expect(res.pipelineSteps.some((step) => step.includes('HISGO RAG'))).toBe(
      true,
    );
    expect(res.cards.every((c) => Boolean(c.sourceHint?.trim()))).toBe(true);
    expect(res.cards[0].sourceHint).toBe('Hội nghị Diên Hồng 1284');
  });

  it('bật Google Search (useGoogleSearch: true): tắt ragCorpus, lọc webSources an toàn/uy tín, dedupe theo domain, trả về webSearchQueries + pipelineSteps + sourceHint', async () => {
    config.google_cloud_rag_corpus =
      'projects/demo/locations/us-central1/ragCorpora/999';
    const googleAi = new GoogleAiService();
    const retrieve = jest
      .spyOn(googleAi, 'retrieveRagContexts')
      .mockResolvedValue([]);
    jest.spyOn(googleAi, 'isConfigured').mockReturnValue(true);
    const ragSpy = jest
      .spyOn(googleAi, 'generateGroundedJson')
      .mockResolvedValue({
        data: {
          deckTitle: 'Chiến dịch Điện Biên Phủ 1954',
          cards: [
            {
              front: 'Chiến dịch Điện Biên Phủ kết thúc vào ngày nào?',
              back: 'Chiều 7/5/1954, quân đội nhân dân Việt Nam bắt sống tướng De Castries tại hầm chỉ huy, kết thúc thắng lợi 56 ngày đêm.',
              sourceHint: 'Bảo tàng Lịch sử Quốc gia',
            },
            {
              front:
                'Đợt tiến công thứ nhất vào Điện Biên Phủ bắt đầu khi nào?',
              back: 'Ngày 13/3/1954, quân ta mở màn đánh vào cụm cứ điểm Him Lam và đồi Độc Lập, mở toang cánh cửa phía Bắc.',
            },
            {
              front: 'Ý nghĩa quốc tế của thắng lợi 7/5/1954 là gì?',
              back: 'Cổ vũ mạnh mẽ phong trào giải phóng dân tộc ở châu Á, châu Phi và Mỹ Latinh, đánh dấu sự sụp đổ của chủ nghĩa thực dân cũ.',
            },
          ],
        },
        groundingChunks: [
          {
            uri: ['https:/', 'baotanglichsu.vn', 'dien-bien-phu'].join('/'),
            title: 'Bảo tàng Lịch sử Quốc gia',
            domain: 'baotanglichsu.vn',
            text: '',
            isWeb: true,
          },
          {
            uri: ['https:/', 'baotanglichsu.vn', 'bai-khac'].join('/'),
            title: 'Bài trùng domain',
            domain: 'baotanglichsu.vn',
            text: '',
            isWeb: true,
          },
          {
            uri: ['https:/', 'www.scribd.com', 'tai-lieu-tu-dang'].join('/'),
            title: 'Scribd low trust',
            domain: 'scribd.com',
            text: '',
            isWeb: true,
          },
          {
            uri: ['javascript', 'alert(1)'].join(':'),
            title: 'Unsafe URL',
            domain: 'evil.example',
            text: '',
            isWeb: true,
          },
          {
            uri: ['https:/', 'vi.wikipedia.org', 'wiki', 'Dien_Bien_Phu'].join(
              '/',
            ),
            title: 'Wikipedia - Điện Biên Phủ',
            domain: 'vi.wikipedia.org',
            text: '',
            isWeb: true,
          },
        ],
        webSearchQueries: [
          'chiến dịch Điện Biên Phủ 1954',
          'chiến dịch Điện Biên Phủ 1954',
          'diễn biến Him Lam 13/3/1954',
        ],
        usedRag: false,
        usedGoogleSearch: true,
        providerMode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      });

    const googleService = new FlashcardAiService(mockPrisma as never, googleAi);
    const res = await googleService.generatePreview('user-1', {
      topicHint: 'Chiến dịch Điện Biên Phủ 1954',
      useGoogleSearch: true,
      maxCards: 3,
    });

    expect(retrieve).not.toHaveBeenCalled();
    expect(ragSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        enableGoogleSearch: true,
        contextLabel: 'flashcard-google-search',
      }),
    );
    expect(res.usedGoogleSearch).toBe(true);
    expect(res.provenance.usedGoogleSearch).toBe(true);
    expect(res.provenance.usedRag).toBe(false);
    expect(res.provenance.strictSourceMode).toBe(false);
    expect(res.webSources).toHaveLength(2);
    expect(res.webSources[0].domain).toBe('baotanglichsu.vn');
    expect(res.webSources[1].domain).toBe('vi.wikipedia.org');
    expect(res.webSearchQueries).toEqual([
      'chiến dịch Điện Biên Phủ 1954',
      'diễn biến Him Lam 13/3/1954',
    ]);
    expect(
      res.pipelineSteps.some((step) => step.includes('Google Search')),
    ).toBe(true);
    expect(res.cards.every((c) => Boolean(c.sourceHint?.trim()))).toBe(true);
    expect(res.cards[0].sourceHint).toBe('Bảo tàng Lịch sử Quốc gia');
    expect(res.cards[1].sourceHint).toBe('Wikipedia - Điện Biên Phủ');
    expect(res.cards[2].sourceHint).toBe('Bảo tàng Lịch sử Quốc gia');
  });
});
