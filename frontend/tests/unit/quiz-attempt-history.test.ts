import { describe, it, expect } from 'vitest';
import {
  resolveAttemptNumber,
  resolveBestAttemptScore,
} from '@/features/quiz/utils/quiz-attempt-history.util';
import type { LearnerQuizAttemptHistoryItem } from '@/services/entities/learner.service';

function makeAttempt(
  indexFromOne: number,
  scorePercent: number,
  passingScorePercent = 70,
): LearnerQuizAttemptHistoryItem {
  return {
    id: `att-${indexFromOne}`,
    quizId: 'quiz-1',
    quizTitle: 'Kiểm tra lịch sử',
    topics: [],
    scorePercent,
    passingScorePercent,
    correctCount: Math.round(scorePercent / 10),
    totalQuestions: 10,
    timeSpentSeconds: 120,
    isPassed: scorePercent >= passingScorePercent,
    createdAt: `2026-12-16T01:${String(indexFromOne).padStart(2, '0')}:00.000Z`,
  };
}

describe('quiz-attempt-history.util', () => {
  it('resolveAttemptNumber đánh số đúng theo thứ tự mới nhất -> cũ nhất kể cả khi phân trang', () => {
    expect(resolveAttemptNumber(12, 0)).toBe(12);
    expect(resolveAttemptNumber(12, 4)).toBe(8);
    expect(resolveAttemptNumber(12, 11)).toBe(1);
    expect(resolveAttemptNumber(3, 10)).toBe(1);
  });

  it('resolveBestAttemptScore lấy điểm cao nhất hợp lệ giữa danh sách lượt làm và fallbackBestScore', () => {
    expect(resolveBestAttemptScore([], null)).toBeNull();
    expect(resolveBestAttemptScore([], 82)).toBe(82);
    expect(
      resolveBestAttemptScore([makeAttempt(1, 60), makeAttempt(2, 95)], 70),
    ).toBe(95);
    expect(resolveBestAttemptScore([makeAttempt(1, 130)], null)).toBe(100);
  });
});
