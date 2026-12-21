import { GamificationActivityType } from '@prisma/client';
import { QUIZ_XP_BY_RESULT } from '../gamification.constant';
import type { GamificationFacadeService } from '../services/gamification-facade.service';
import { GamificationEventListener } from './gamification.listener';

describe('GamificationEventListener', () => {
  const mockFacade = {
    processLearningActivity: jest.fn(),
  } as unknown as GamificationFacadeService;

  let listener: GamificationEventListener;

  beforeEach(() => {
    jest.clearAllMocks();
    (mockFacade.processLearningActivity as jest.Mock).mockResolvedValue(
      undefined,
    );
    listener = new GamificationEventListener(mockFacade);
  });

  it('xử lý sự kiện hoàn thành bài học với dedupKey chuẩn', async () => {
    await listener.onLessonCompleted({ userId: 'u1', lessonId: 'l1' });

    expect(mockFacade.processLearningActivity).toHaveBeenCalledWith({
      userId: 'u1',
      activityType: GamificationActivityType.LESSON_COMPLETED,
      entityType: 'LESSON',
      entityId: 'l1',
      dedupKey: 'LESSON:u1:l1',
    });
  });

  it('cấp đúng XP khi nộp bài kiểm tra đạt và chưa đạt', async () => {
    await listener.onQuizSubmitted({
      userId: 'u1',
      attemptId: 'att-pass',
      quizId: 'q1',
      scorePercent: 90,
      isPassed: true,
    });
    expect(mockFacade.processLearningActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        xpOverride: QUIZ_XP_BY_RESULT.PASSED,
        dedupKey: 'QUIZ_ATTEMPT:att-pass',
      }),
    );

    await listener.onQuizSubmitted({
      userId: 'u1',
      attemptId: 'att-fail',
      quizId: 'q1',
      scorePercent: 30,
      isPassed: false,
    });
    expect(mockFacade.processLearningActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        xpOverride: QUIZ_XP_BY_RESULT.FAILED,
        dedupKey: 'QUIZ_ATTEMPT:att-fail',
      }),
    );
  });

  it('xử lý sự kiện ôn thẻ SM-2, tạo sơ đồ tư duy và tạo ghi chú', async () => {
    await listener.onFlashcardReviewed({
      userId: 'u1',
      cardId: 'c1',
      rating: 'GOOD',
    });
    await listener.onMindmapCreated({
      userId: 'u1',
      mindmapId: 'mm1',
      title: 'Nhà Trần',
    });
    await listener.onNoteCreated({
      userId: 'u1',
      noteId: 'n1',
      targetType: 'ARTICLE',
      targetId: 'a1',
    });

    expect(mockFacade.processLearningActivity).toHaveBeenCalledTimes(3);
    expect(mockFacade.processLearningActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        activityType: GamificationActivityType.MINDMAP_CREATED,
        dedupKey: 'MINDMAP:mm1',
      }),
    );
    expect(mockFacade.processLearningActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        activityType: GamificationActivityType.NOTE_CREATED,
        dedupKey: 'NOTE:n1',
      }),
    );
  });

  it('không ném lỗi ra ngoài nếu facade gặp sự cố (safeProcess)', async () => {
    (mockFacade.processLearningActivity as jest.Mock).mockRejectedValueOnce(
      new Error('DB connection lost'),
    );

    await expect(
      listener.onLessonCompleted({ userId: 'u1', lessonId: 'l2' }),
    ).resolves.toBeUndefined();
  });
});
