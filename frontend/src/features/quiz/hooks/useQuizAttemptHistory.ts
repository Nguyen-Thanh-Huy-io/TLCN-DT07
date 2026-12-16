'use client';

import { useCallback, useEffect, useState } from 'react';
import { LearnerHistoryKindEnum } from '@/constants/enums';
import { extractErrorMessage } from '@/services/api';
import {
  LearnerApiService,
  type LearnerQuizAttemptHistoryItem,
} from '@/services/entities/learner.service';
import {
  QUIZ_ATTEMPT_HISTORY_PAGE_SIZE,
  resolveBestAttemptScore,
} from '../utils/quiz-attempt-history.util';

interface UseQuizAttemptHistoryOptions {
  readonly quizId: string;
  readonly enabled: boolean;
  readonly fallbackBestScore?: number | null;
  readonly refreshKey?: string | null;
}

export interface QuizAttemptHistoryState {
  readonly attempts: LearnerQuizAttemptHistoryItem[];
  readonly total: number;
  readonly bestScore: number | null;
  readonly hasMore: boolean;
  readonly loading: boolean;
  readonly loadingMore: boolean;
  readonly error: string | null;
  readonly loadMore: () => void;
  readonly reload: () => void;
}

function mergeUniqueAttempts(
  existing: ReadonlyArray<LearnerQuizAttemptHistoryItem>,
  incoming: ReadonlyArray<LearnerQuizAttemptHistoryItem>,
): LearnerQuizAttemptHistoryItem[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

/**
 * Facade tải & phân trang lịch sử các lần nộp bài của chính học viên trên một đề thi cụ thể.
 * Chỉ gọi API khi người dùng đã đăng nhập (`enabled = true`).
 */
export function useQuizAttemptHistory({
  quizId,
  enabled,
  fallbackBestScore = null,
  refreshKey = null,
}: UseQuizAttemptHistoryOptions): QuizAttemptHistoryState {
  const [attempts, setAttempts] = useState<LearnerQuizAttemptHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!enabled || !quizId) {
      queueMicrotask(() => {
        setAttempts([]);
        setTotal(0);
        setPage(1);
        setTotalPages(1);
        setLoading(false);
        setLoadingMore(false);
        setError(null);
      });
      return undefined;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setLoading(true);
      setError(null);
    });

    LearnerApiService.getHistory<LearnerQuizAttemptHistoryItem>({
      kind: LearnerHistoryKindEnum.QUIZ_ATTEMPTS,
      quizId,
      page: 1,
      limit: QUIZ_ATTEMPT_HISTORY_PAGE_SIZE,
    })
      .then((res) => {
        if (cancelled) return;
        setAttempts(res.items);
        setTotal(res.total);
        setPage(1);
        setTotalPages(Math.max(1, res.totalPages));
      })
      .catch((err) => {
        if (cancelled) return;
        setError(extractErrorMessage(err, 'Không tải được lịch sử làm đề này.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [quizId, enabled, refreshKey, reloadTick]);

  const loadMore = useCallback(() => {
    if (!enabled || !quizId || loadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    setError(null);

    LearnerApiService.getHistory<LearnerQuizAttemptHistoryItem>({
      kind: LearnerHistoryKindEnum.QUIZ_ATTEMPTS,
      quizId,
      page: nextPage,
      limit: QUIZ_ATTEMPT_HISTORY_PAGE_SIZE,
    })
      .then((res) => {
        setAttempts((prev) => mergeUniqueAttempts(prev, res.items));
        setTotal(res.total);
        setPage(nextPage);
        setTotalPages(Math.max(1, res.totalPages));
      })
      .catch((err) => {
        setError(extractErrorMessage(err, 'Không tải thêm được lịch sử làm bài.'));
      })
      .finally(() => {
        setLoadingMore(false);
      });
  }, [enabled, quizId, loadingMore, page, totalPages]);

  const reload = useCallback(() => {
    setReloadTick((n) => n + 1);
  }, []);

  const bestScore = resolveBestAttemptScore(attempts, fallbackBestScore);
  const hasMore = page < totalPages && attempts.length < total;

  return {
    attempts,
    total,
    bestScore,
    hasMore,
    loading,
    loadingMore,
    error,
    loadMore,
    reload,
  };
}
