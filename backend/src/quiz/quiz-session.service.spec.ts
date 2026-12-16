import { NotFoundException } from '@nestjs/common';
import { QuizSessionService } from './quiz-session.service';

describe('QuizSessionService', () => {
  let service: QuizSessionService;
  let mockPrisma: any;
  let mockRedis: any;

  beforeEach(() => {
    mockPrisma = {
      quiz: {
        findUnique: jest.fn(),
      },
    };
    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };
    service = new QuizSessionService(mockPrisma, mockRedis);
  });

  it('startOrResumeSession tạo phiên mới với expiresAt theo timeLimitMinutes', async () => {
    mockRedis.get.mockResolvedValue(null);
    mockPrisma.quiz.findUnique.mockResolvedValue({
      id: 'quiz-1',
      timeLimitMinutes: 30,
    });

    const res = await service.startOrResumeSession('user-1', 'quiz-1', {
      questionOrder: ['q1', 'q2'],
    });

    expect(res.session).not.toBeNull();
    expect(res.session?.quizId).toBe('quiz-1');
    expect(res.session?.questionOrder).toEqual(['q1', 'q2']);
    const durationMin =
      Math.round(
        ((res.session!.expiresAt - res.session!.startedAt) / 60_000) * 10,
      ) / 10;
    expect(durationMin).toBe(30);
    expect(mockRedis.set).toHaveBeenCalledTimes(1);
  });

  it('startOrResumeSession giữ nguyên expiresAt cũ khi F5 (chống reset giờ)', async () => {
    const existing = {
      quizId: 'quiz-1',
      startedAt: Date.now() - 600_000,
      expiresAt: Date.now() + 1_200_000,
      answers: { q1: 'opt-a' },
      touchedIds: ['q1'],
      questionOrder: ['q1', 'q2'],
      updatedAt: Date.now() - 10_000,
    };
    mockRedis.get.mockResolvedValue(existing);

    const res = await service.startOrResumeSession('user-1', 'quiz-1');

    expect(res.session).toEqual(existing);
    expect(mockPrisma.quiz.findUnique).not.toHaveBeenCalled();
    expect(mockRedis.set).not.toHaveBeenCalled();
  });

  it('saveDraft cập nhật đáp án mà không thay đổi expiresAt ban đầu', async () => {
    const existing = {
      quizId: 'quiz-1',
      startedAt: Date.now() - 300_000,
      expiresAt: Date.now() + 1_500_000,
      answers: {},
      touchedIds: [],
      questionOrder: ['q1', 'q2'],
      updatedAt: Date.now() - 300_000,
    };
    mockRedis.get.mockResolvedValue(existing);

    const res = await service.saveDraft('user-1', 'quiz-1', {
      answers: { q1: 'opt-b' },
      touchedIds: ['q1'],
    });

    expect(res.session?.expiresAt).toBe(existing.expiresAt);
    expect(res.session?.answers).toEqual({ q1: 'opt-b' });
    expect(res.session?.touchedIds).toEqual(['q1']);
    expect(mockRedis.set).toHaveBeenCalledTimes(1);
  });

  it('ném NotFoundException khi quiz không tồn tại', async () => {
    mockRedis.get.mockResolvedValue(null);
    mockPrisma.quiz.findUnique.mockResolvedValue(null);

    await expect(
      service.startOrResumeSession('user-1', 'missing-quiz'),
    ).rejects.toThrow(NotFoundException);
  });

  it('clearSession xóa key trên Redis', async () => {
    const res = await service.clearSession('user-1', 'quiz-1');
    expect(res).toEqual({ cleared: true });
    expect(mockRedis.del).toHaveBeenCalledTimes(1);
  });
});
