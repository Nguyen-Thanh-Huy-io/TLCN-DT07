import { AiSourceKind } from './ai-source.constant';
import { AiSourceResolverService } from './ai-source-resolver.service';
import { AiSourceStrategyRegistry } from './strategies/ai-source-strategy.registry';
import { ArticleSourceStrategy } from './strategies/article-source.strategy';
import { LessonSourceStrategy } from './strategies/lesson-source.strategy';
import { NoteSourceStrategy } from './strategies/note-source.strategy';
import { WrongQuizSourceStrategy } from './strategies/wrong-quiz-source.strategy';

describe('AiSourceResolverService & Catalog Strategies', () => {
  let resolver: AiSourceResolverService;
  let mockPrisma: {
    article: { findMany: jest.Mock };
    lesson: { findMany: jest.Mock };
    note: { findMany: jest.Mock };
    savedMaterial: { findMany: jest.Mock };
    lessonProgress: { findMany: jest.Mock };
    quizAttemptAnswer: { findMany: jest.Mock };
  };

  beforeEach(() => {
    mockPrisma = {
      article: { findMany: jest.fn().mockResolvedValue([]) },
      lesson: { findMany: jest.fn().mockResolvedValue([]) },
      note: { findMany: jest.fn().mockResolvedValue([]) },
      savedMaterial: { findMany: jest.fn().mockResolvedValue([]) },
      lessonProgress: { findMany: jest.fn().mockResolvedValue([]) },
      quizAttemptAnswer: { findMany: jest.fn().mockResolvedValue([]) },
    };
    resolver = new AiSourceResolverService(mockPrisma as never);
  });

  it('KHÔNG tự bốc Tủ sách (savedMaterial) khi articleIds rỗng — fix triệt để bug trộn nguồn cũ', async () => {
    mockPrisma.savedMaterial.findMany.mockResolvedValue([
      { targetId: 'saved-art-1' },
    ]);

    const res = await resolver.resolveForUser('user-1', {
      articleIds: [],
      lessonIds: [],
      noteIds: [],
      wrongQuestionIds: [],
      includeNotes: false,
      includeWrongQuizzes: false,
      allowKeywordArticleFallback: true,
    });

    expect(mockPrisma.savedMaterial.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
    expect(res.articles).toHaveLength(0);
    expect(res.hasExplicitSources).toBe(false);
  });

  it('bật strictSourceMode và bỏ qua keyword fallback khi user chỉ chọn đích danh Bài học & tắt RAG', async () => {
    mockPrisma.lesson.findMany.mockResolvedValue([
      {
        id: 'les-1',
        slug: 'bai-1-lam-son',
        title: 'Khởi nghĩa Lam Sơn',
        description: 'Chiến thuật vây thành diệt viện.',
        content: [
          { type: 'TEXT', content: '<p>Lê Lợi dựng cờ khởi nghĩa.</p>' },
        ],
      },
    ]);

    const res = await resolver.resolveForUser('user-1', {
      lessonIds: ['les-1'],
      keywordHint: 'Bạch Đằng',
      allowKeywordArticleFallback: true,
      useRagExpansion: false,
    });

    expect(res.hasExplicitSources).toBe(true);
    expect(res.strictSourceMode).toBe(true);
    expect(res.lessons).toHaveLength(1);
    expect(mockPrisma.article.findMany).not.toHaveBeenCalled();
    expect(res.citations).toEqual([
      {
        id: 'les-1',
        kind: AiSourceKind.LESSON,
        title: 'Khởi nghĩa Lam Sơn',
        slug: 'bai-1-lam-son',
      },
    ]);
  });

  it('lọc đúng noteIds và wrongQuestionIds được chọn thay vì lấy toàn bộ lịch sử', async () => {
    await resolver.resolveForUser('user-1', {
      noteIds: ['note-a'],
      wrongQuestionIds: ['q-x'],
    });

    expect(mockPrisma.note.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          id: { in: ['note-a'] },
        }),
      }),
    );
    expect(mockPrisma.quizAttemptAnswer.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          isCorrect: false,
          attempt: { userId: 'user-1' },
          questionId: { in: ['q-x'] },
        }),
      }),
    );
  });

  it('AiSourceStrategyRegistry tra cứu đúng Strategy cho 4 loại nguồn (ARTICLE, LESSON, NOTE, WRONG_QUIZ)', async () => {
    const registry = new AiSourceStrategyRegistry(
      new ArticleSourceStrategy(mockPrisma as never),
      new LessonSourceStrategy(mockPrisma as never),
      new NoteSourceStrategy(mockPrisma as never),
      new WrongQuizSourceStrategy(mockPrisma as never),
    );

    mockPrisma.savedMaterial.findMany.mockResolvedValue([
      { targetId: 'art-1' },
    ]);
    mockPrisma.article.findMany
      .mockResolvedValueOnce([
        {
          id: 'art-1',
          slug: 'bai-ghim',
          title: 'Bài đã ghim',
          summary: 'Tóm tắt',
          dateText: '1945',
        },
      ])
      .mockResolvedValueOnce([]);

    const items = await registry
      .get(AiSourceKind.ARTICLE)
      .searchCatalog('user-1', { limit: 10, onlySaved: false });
    expect(items[0]).toMatchObject({
      id: 'art-1',
      kind: AiSourceKind.ARTICLE,
      isSaved: true,
      badge: 'Đã ghim',
    });

    mockPrisma.lessonProgress.findMany.mockResolvedValue([
      { lessonId: 'les-done' },
    ]);
    mockPrisma.lesson.findMany.mockResolvedValue([
      {
        id: 'les-done',
        slug: 'les-slug',
        title: 'Bài học đã xong',
        description: null,
        topic: { name: 'Nhà Trần' },
      },
    ]);

    const lessonItems = await registry
      .get(AiSourceKind.LESSON)
      .searchCatalog('user-1', { limit: 10, onlySaved: false });
    expect(lessonItems[0]).toMatchObject({
      id: 'les-done',
      kind: AiSourceKind.LESSON,
      badge: 'Đã học',
    });
  });
});
