import { QuizQuestionType } from '../quiz/types/quiz-question.types';
import { AiGeneratorEngine } from './flashcard.constant';
import {
  buildFlashcardPipelineSteps,
  buildHeuristicFlashcardPreview,
  buildPromptContext,
  ensureCardsSourceHint,
  extractFlashcardWebQueries,
  extractFlashcardWebSources,
  formatWrongQuestionToQa,
  parseGeminiCardsResponse,
  pushUniqueCard,
  type GeneratedCardDraft,
  type SourceArticleItem,
  type SourceLessonItem,
  type SourceNoteItem,
  type SourceWrongQuestion,
} from './flashcard-ai.helper';

const HTTPS_SCHEME = 'https';
const makeUrl = (hostAndPath: string) => `${HTTPS_SCHEME}://${hostAndPath}`;

describe('flashcard-ai.helper', () => {
  it('formatWrongQuestionToQa handles all 4 quiz types, fallbacks, and invalid data', () => {
    // SINGLE_CHOICE valid + invalid
    expect(
      formatWrongQuestionToQa({
        id: 'q1',
        type: QuizQuestionType.SINGLE_CHOICE,
        prompt: 'Ai lãnh đạo trận Bạch Đằng 938?',
        explanation: 'Ngô Quyền dùng cọc gỗ.',
        data: {
          options: [
            { text: 'Ngô Quyền', isCorrect: true },
            { text: 'Lê Lợi', isCorrect: false },
            'invalid-entry',
          ],
        },
      }),
    ).toEqual({
      front: 'Ai lãnh đạo trận Bạch Đằng 938?\nA. Ngô Quyền\nB. Lê Lợi',
      back: 'Đáp án đúng: A. Ngô Quyền\nGiải thích: Ngô Quyền dùng cọc gỗ.',
    });

    expect(
      formatWrongQuestionToQa({
        id: 'q2',
        type: QuizQuestionType.MULTIPLE_CHOICE,
        prompt: 'Empty options',
        explanation: null,
        data: { options: [] },
      }),
    ).toBeNull();

    expect(
      formatWrongQuestionToQa({
        id: 'q3',
        type: QuizQuestionType.MULTIPLE_CHOICE,
        prompt: 'No correct',
        explanation: null,
        data: { options: [{ text: 'A', isCorrect: false }] },
      }),
    ).toBeNull();

    // TRUE_FALSE
    expect(
      formatWrongQuestionToQa({
        id: 'q4',
        type: QuizQuestionType.TRUE_FALSE,
        prompt: 'Năm 1010 Lý Thái Tổ dời đô?',
        explanation: null,
        data: { correctAnswer: true },
      }),
    ).toEqual({
      front: 'Năm 1010 Lý Thái Tổ dời đô?\n(Đúng / Sai)',
      back: 'Đáp án đúng: Đúng',
    });
    expect(
      formatWrongQuestionToQa({
        id: 'q5',
        type: QuizQuestionType.TRUE_FALSE,
        prompt: 'False case',
        explanation: 'Sai rồi',
        data: { correctAnswer: false },
      })?.back,
    ).toContain('Sai');
    expect(
      formatWrongQuestionToQa({
        id: 'q6',
        type: QuizQuestionType.TRUE_FALSE,
        prompt: 'Invalid TF',
        explanation: null,
        data: { correctAnswer: 'yes' },
      }),
    ).toBeNull();

    // FILL_IN_BLANK
    expect(
      formatWrongQuestionToQa({
        id: 'q7',
        type: QuizQuestionType.FILL_IN_BLANK,
        prompt: 'Kinh đô nhà Lý là ___',
        explanation: null,
        data: { acceptedAnswers: ['Thăng Long', 123] },
      }),
    ).toEqual({
      front: 'Kinh đô nhà Lý là ___',
      back: 'Đáp án đúng: Thăng Long',
    });
    expect(
      formatWrongQuestionToQa({
        id: 'q8',
        type: QuizQuestionType.FILL_IN_BLANK,
        prompt: 'Empty fill',
        explanation: null,
        data: { acceptedAnswers: [] },
      }),
    ).toBeNull();

    // Unknown type with and without explanation
    expect(
      formatWrongQuestionToQa({
        id: 'q9',
        type: 'ESSAY',
        prompt: 'Tự luận',
        explanation: 'Gợi ý đáp án',
        data: null,
      }),
    ).toEqual({ front: 'Tự luận', back: 'Gợi ý đáp án' });
    expect(
      formatWrongQuestionToQa({
        id: 'q10',
        type: 'ESSAY',
        prompt: 'Tự luận rỗng',
        explanation: '   ',
        data: null,
      }),
    ).toBeNull();
  });

  it('pushUniqueCard skips null, duplicates, and stops at maxCards', () => {
    const cards: GeneratedCardDraft[] = [];
    pushUniqueCard(cards, null, 2);
    pushUniqueCard(cards, { front: 'Q1', back: 'A1' }, 2);
    pushUniqueCard(cards, { front: ' q1 ', back: 'A1 dup' }, 2);
    pushUniqueCard(cards, { front: 'Q2', back: 'A2' }, 2);
    pushUniqueCard(cards, { front: 'Q3', back: 'A3' }, 2);
    expect(cards).toHaveLength(2);
  });

  it('buildPromptContext combines topicHint, strictSourceMode, notes, articles, lessons, and wrongQuestions', () => {
    const notes: SourceNoteItem[] = [
      {
        id: 'n1',
        kind: 'NOTE',
        title: 'T1',
        content: 'C1',
        highlightText: 'H1',
      },
      {
        id: 'n2',
        kind: 'DEFINITION',
        title: null,
        content: '',
        highlightText: null,
      },
    ];
    const articles: SourceArticleItem[] = [
      {
        id: 'a1',
        title: 'Bạch Đằng 938',
        summary: 'Ngô Quyền đánh Nam Hán',
        dateText: '938',
        contentBlocks: [
          {
            type: 'text',
            content: 'Trận thủy chiến lịch sử trên sông Bạch Đằng.',
          },
        ],
      },
      {
        id: 'a2',
        title: 'Trống',
        summary: null,
        dateText: null,
        contentBlocks: [],
      },
    ];
    const lessons: SourceLessonItem[] = [
      {
        id: 'l1',
        title: 'Bài 1',
        description: 'Mô tả bài 1',
        content: [
          { type: 'text', content: 'Nội dung chi tiết bài học lịch sử.' },
        ],
      },
      { id: 'l2', title: 'Bài 2', description: null, content: [] },
    ];
    const wrongQuestions: SourceWrongQuestion[] = [
      {
        id: 'q1',
        type: QuizQuestionType.TRUE_FALSE,
        prompt: 'Đúng hay sai?',
        explanation: 'Giải thích',
        data: { correctAnswer: true },
      },
      {
        id: 'q2',
        type: 'UNKNOWN',
        prompt: 'No explain',
        explanation: null,
        data: {},
      },
    ];

    const strictPrompt = buildPromptContext(
      'Nhà Ngô',
      notes,
      articles,
      wrongQuestions,
      5,
      lessons,
      true,
    );
    expect(strictPrompt).toContain('BÀI VIẾT THAM KHẢO');
    expect(strictPrompt).toContain('BÀI HỌC CHƯƠNG TRÌNH');
    expect(strictPrompt).toContain('GHI CHÚ CỦA NGƯỜI HỌC');
    expect(strictPrompt).toContain('CÂU QUIZ TỪNG LÀM SAI');
    expect(strictPrompt).toContain('Chỉ sử dụng thông tin trong tư liệu');
    expect(strictPrompt).toContain('Chủ đề: Nhà Ngô');

    const topic = 'Cách mạng Pháp năm 1789';
    const prompt = buildPromptContext(topic, [], [], [], 5);
    expect(prompt).toContain(topic);
    expect(prompt).not.toMatch(/Việt Nam|SGK|3–5 câu|60–150 từ|Chỉ sử dụng/);

    const emptyPrompt = buildPromptContext(undefined, [], [], [], 3, [], false);
    expect(emptyPrompt).toContain('tối đa 3 thẻ');
    expect(emptyPrompt).not.toContain('Chủ đề:');
    expect(emptyPrompt).not.toContain('TƯ LIỆU NGƯỜI HỌC ĐÃ CHỌN');
  });

  it('parseGeminiCardsResponse handles valid cards, fallback titles, and empty responses', () => {
    expect(parseGeminiCardsResponse({ cards: [] }, 5)).toBeNull();
    expect(parseGeminiCardsResponse({}, 5)).toBeNull();

    const parsed1 = parseGeminiCardsResponse(
      {
        deckTitle: '  Custom Deck  ',
        cards: [
          { front: ' F1 ', back: ' B1 ', sourceHint: ' Hint 1 ' },
          { front: '', back: 'invalid' },
          { front: 'F2', back: 'B2', sourceHint: '   ' },
        ],
      },
      2,
    );
    expect(parsed1).toEqual({
      deckTitle: 'Custom Deck',
      cards: [
        { front: 'F1', back: 'B1', sourceHint: 'Hint 1' },
        { front: 'F2', back: 'B2' },
      ],
    });

    expect(
      parseGeminiCardsResponse(
        { cards: [{ front: 'Q', back: 'A' }] },
        5,
        'Lam Sơn',
      )?.deckTitle,
    ).toBe('Ôn tập: Lam Sơn');
    expect(
      parseGeminiCardsResponse(
        { cards: [{ front: 'Q', back: 'A' }] },
        5,
        undefined,
        'Bài 1',
      )?.deckTitle,
    ).toBe('Ôn tập: Bài 1');
    expect(
      parseGeminiCardsResponse({ cards: [{ front: 'Q', back: 'A' }] }, 5)
        ?.deckTitle,
    ).toBe('Bộ thẻ AI tổng hợp');
  });

  it('buildHeuristicFlashcardPreview builds cards from wrongQuestions, notes, articles, lessons, and topicHint', () => {
    const longText =
      'Ngô Quyền sinh năm 898 tại Đường Lâm và là người lãnh đạo nhân dân chống quân Nam Hán xâm lược. ' +
      'Ông đã khéo léo lợi dụng thủy triều lên xuống trên sông Bạch Đằng để đóng cọc gỗ bịt sắt nhọn dưới lòng sông. ' +
      'Khi thủy triều rút, chiến thuyền quân Nam Hán va vào bãi cọc và bị đánh tan hoàn toàn năm 938. ' +
      'Chiến thắng này chấm dứt hơn một nghìn năm Bắc thuộc và mở ra kỷ nguyên độc lập tự chủ lâu dài.';

    const combined = buildHeuristicFlashcardPreview(
      'Nhà Ngô và Nhà Đinh',
      [
        {
          id: 'n1',
          kind: 'DEFINITION',
          title: 'Định nghĩa',
          content: 'Nội dung 1',
          highlightText: 'Thuật ngữ',
        },
        {
          id: 'n2',
          kind: 'NOTE',
          title: 'Ghi chú',
          content: '',
          highlightText: 'Trùng nhau',
        },
        {
          id: 'n3',
          kind: 'NOTE',
          title: 'Ghi chú 2',
          content: 'Chi tiết 2',
          highlightText: null,
        },
      ],
      [
        {
          id: 'a1',
          title: 'Chiến thắng Bạch Đằng',
          summary: 'Tóm tắt chiến thắng',
          dateText: '938',
          contentBlocks: [{ type: 'text', content: longText }],
        },
      ],
      [
        {
          id: 'q1',
          type: QuizQuestionType.TRUE_FALSE,
          prompt: 'Ngô Quyền thắng năm 938?',
          explanation: 'Đúng.',
          data: { correctAnswer: true },
        },
      ],
      10,
      [
        {
          id: 'l1',
          title: 'Bài học Ngô Quyền',
          description: 'Mục tiêu bài học',
          content: [{ type: 'text', content: longText }],
        },
      ],
    );
    expect(combined.deckTitle).toBe('Ôn tập: Nhà Ngô và Nhà Đinh');
    expect(combined.cards.length).toBeGreaterThanOrEqual(5);

    // Single article title branch
    const singleArticle = buildHeuristicFlashcardPreview(
      undefined,
      [],
      [
        {
          id: 'a1',
          title: 'Chỉ 1 bài viết',
          summary: 'Tóm tắt',
          dateText: null,
          contentBlocks: [],
        },
      ],
      [],
      5,
    );
    expect(singleArticle.deckTitle).toBe('Ôn tập: Chỉ 1 bài viết');

    // Single lesson title branch
    const singleLesson = buildHeuristicFlashcardPreview(
      undefined,
      [],
      [],
      [],
      5,
      [{ id: 'l1', title: 'Chỉ 1 bài học', description: 'Mô tả', content: [] }],
    );
    expect(singleLesson.deckTitle).toBe('Ôn tập: Chỉ 1 bài học');

    // Only wrong questions title branch
    const onlyQuiz = buildHeuristicFlashcardPreview(
      undefined,
      [],
      [],
      [
        {
          id: 'q1',
          type: QuizQuestionType.TRUE_FALSE,
          prompt: 'P1',
          explanation: null,
          data: { correctAnswer: false },
        },
      ],
      5,
    );
    expect(onlyQuiz.deckTitle).toBe('Ôn lại câu Quiz từng làm sai');

    // Default mixed title branch
    const mixedDefault = buildHeuristicFlashcardPreview(
      undefined,
      [],
      [],
      [],
      5,
    );
    expect(mixedDefault.deckTitle).toBe('Bộ thẻ ôn tập từ Ghi chú & Tư liệu');
  });

  it('extractFlashcardWebSources & extractFlashcardWebQueries filter, dedupe, and rank web sources', () => {
    const sources = extractFlashcardWebSources([
      { uri: '', title: 'Empty', text: '', isWeb: true },
      {
        uri: makeUrl('vi.wikipedia.org/wiki/938'),
        title: 'Not web',
        text: '',
        isWeb: false,
      },
      { uri: 'javascript:alert(1)', title: 'Bad proto', text: '', isWeb: true },
      {
        uri: makeUrl('baochinhphu.vn/lich-su'),
        title: 'Báo Chính phủ',
        domain: 'www.baochinhphu.vn',
        text: '',
        isWeb: true,
      },
      {
        uri: makeUrl('baochinhphu.vn/dup-domain'),
        title: 'Dup domain',
        domain: 'baochinhphu.vn',
        text: '',
        isWeb: true,
      },
      {
        uri: makeUrl('vi.wikipedia.org/wiki/Ngo_Quyen'),
        title: 'Ngô Quyền - Wikipedia',
        text: '',
        isWeb: true,
      },
      {
        uri: makeUrl(
          'vertexaisearch.cloud.google.com/grounding-api-redirect/abc',
        ),
        title: 'vnexpress.net',
        domain: 'vertexaisearch.cloud.google.com',
        text: '',
        isWeb: true,
      },
      {
        uri: makeUrl(
          'vertexaisearch.cloud.google.com/grounding-api-redirect/def',
        ),
        title: 'Tiêu đề thường',
        text: '',
        isWeb: true,
      },
      {
        uri: makeUrl('facebook.com/post/123'),
        title: 'Low trust',
        domain: 'facebook.com',
        text: '',
        isWeb: true,
      },
    ]);
    expect(sources.length).toBeGreaterThanOrEqual(3);
    expect(sources[0].domain).toBe('baochinhphu.vn');

    expect(extractFlashcardWebQueries(undefined)).toEqual([]);
    expect(
      extractFlashcardWebQueries([
        '  Bạch Đằng 938  ',
        'bạch đằng 938',
        '',
        'Ngô Quyền',
        'Nam Hán',
        'Lý Thái Tổ',
        'Nhà Trần',
        'Lam Sơn',
        'Quang Trung',
      ]),
    ).toHaveLength(6);
  });

  it('ensureCardsSourceHint resolves existing, note, title-overlap, web, and fallback hints', () => {
    const cards: GeneratedCardDraft[] = [
      { front: 'Has hint', back: 'Back', sourceHint: '  Custom Hint  ' },
      { front: 'From note', back: 'Back', sourceNoteId: 'n1' },
      { front: 'From untitled note', back: 'Back', sourceNoteId: 'n2' },
      {
        front: 'Trận chiến thắng Bạch Đằng năm 938',
        back: 'Ngô Quyền đánh tan quân Nam Hán',
      },
      { front: 'Hỏi về nguồn web lịch sử', back: 'Chi tiết lịch sử cổ đại' },
      { front: 'ab', back: '' },
    ];

    const enriched = ensureCardsSourceHint(cards, {
      articles: [
        {
          id: 'a1',
          title: 'Chiến thắng Bạch Đằng',
          summary: null,
          dateText: null,
          contentBlocks: [],
        },
        {
          id: 'a2',
          title: '   ',
          summary: null,
          dateText: null,
          contentBlocks: [],
        },
      ],
      lessons: [],
      notes: [
        {
          id: 'n1',
          kind: 'NOTE',
          title: 'Sổ tay 938',
          content: 'C1',
          highlightText: null,
        },
        {
          id: 'n2',
          kind: 'NOTE',
          title: null,
          content: 'C2',
          highlightText: null,
        },
      ],
      webSources: [
        {
          title: 'Nguồn web lịch sử cổ đại',
          uri: makeUrl('example.edu.vn/ls'),
          domain: 'example.edu.vn',
        },
      ],
      usedGoogleSearch: false,
    });
    expect(enriched[0].sourceHint).toBe('Custom Hint');
    expect(enriched[1].sourceHint).toBe('Sổ tay 938');
    expect(enriched[2].sourceHint).toBeTruthy();
    expect(enriched[3].sourceHint).toBe('Chiến thắng Bạch Đằng');
    expect(enriched[4].sourceHint).toBe('Nguồn web lịch sử cổ đại');

    // Single lesson fallback & google fallback & rag fallback
    const lessonFallback = ensureCardsSourceHint([{ front: 'X', back: 'Y' }], {
      articles: [],
      lessons: [
        { id: 'l1', title: 'Bài học duy nhất', description: null, content: [] },
      ],
      notes: [],
      webSources: [],
      usedGoogleSearch: false,
    });
    expect(lessonFallback[0].sourceHint).toBe('Bài học duy nhất');

    const googleFallback = ensureCardsSourceHint([{ front: 'X', back: 'Y' }], {
      articles: [],
      lessons: [],
      notes: [],
      webSources: [],
      usedGoogleSearch: true,
    });
    expect(googleFallback[0].sourceHint).toBeTruthy();

    const ragFallback = ensureCardsSourceHint([{ front: 'X', back: 'Y' }], {
      articles: [],
      lessons: [],
      notes: [],
      webSources: [],
      usedGoogleSearch: false,
    });
    expect(ragFallback[0].sourceHint).toBeTruthy();
  });

  it('buildFlashcardPipelineSteps covers Google, strictSource, RAG, Gemini, and heuristic branches', () => {
    const base = {
      articleCount: 1,
      lessonCount: 1,
      noteCount: 1,
      wrongQuizCount: 1,
      useGoogleSearch: false,
      usedGoogleSearch: false,
      usedRag: false,
      strictSourceMode: false,
      ragChunkCount: 0,
      webSourceCount: 0,
      webSearchQueryCount: 0,
      cardCount: 5,
      engine: AiGeneratorEngine.HEURISTIC,
    };

    expect(
      buildFlashcardPipelineSteps({
        ...base,
        topicHint: 'Nhà Trần',
        useGoogleSearch: true,
        usedGoogleSearch: true,
        webSourceCount: 2,
        webSearchQueryCount: 3,
      })[1],
    ).toContain('2 nguồn web uy tín');

    expect(
      buildFlashcardPipelineSteps({
        ...base,
        useGoogleSearch: true,
        usedGoogleSearch: true,
        webSourceCount: 0,
        webSearchQueryCount: 0,
      })[1],
    ).toContain('chưa ghi nhận');

    expect(
      buildFlashcardPipelineSteps({
        ...base,
        topicHint: 'Chỉ chủ đề',
        articleCount: 0,
        lessonCount: 0,
        noteCount: 0,
        wrongQuizCount: 0,
        strictSourceMode: true,
      })[1],
    ).toContain('Bám sát chặt');

    expect(
      buildFlashcardPipelineSteps({
        ...base,
        usedRag: true,
        ragChunkCount: 4,
      })[1],
    ).toContain('HISGO RAG');

    expect(
      buildFlashcardPipelineSteps({
        ...base,
        engine: AiGeneratorEngine.GEMINI_FLASH,
      })[1],
    ).toContain('Gemini Flash');

    expect(buildFlashcardPipelineSteps(base)[1]).toContain('dự phòng cục bộ');
  });
});
