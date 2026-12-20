import type { LearnerQuizAttemptHistoryItem } from '@/services/entities/learner.service';

export const QUIZ_ATTEMPT_HISTORY_PAGE_SIZE = 5;

const MIN_PERCENT = 0;
const MAX_PERCENT = 100;

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return MIN_PERCENT;
  return Math.max(MIN_PERCENT, Math.min(MAX_PERCENT, Math.round(value)));
}

/** Tính số thứ tự lượt làm (Lần #1 là lần đầu tiên) từ danh sách giảm dần theo thời gian. */
export function resolveAttemptNumber(total: number, indexInDescList: number): number {
  return Math.max(1, total - indexInDescList);
}

/** Tính điểm cao nhất từ các lượt đã tải kết hợp với điểm tổng hợp từ hồ sơ người học (nếu có). */
export function resolveBestAttemptScore(
  attempts: ReadonlyArray<Pick<LearnerQuizAttemptHistoryItem, 'scorePercent'>>,
  fallbackBestScore?: number | null,
): number | null {
  let best: number | null =
    typeof fallbackBestScore === 'number' && Number.isFinite(fallbackBestScore)
      ? clampPercent(fallbackBestScore)
      : null;

  for (const item of attempts) {
    const score = clampPercent(item.scorePercent);
    best = best === null ? score : Math.max(best, score);
  }
  return best;
}

/** Định dạng ngày giờ ngắn gọn kiểu Việt Nam cho danh sách lượt làm. */
export function formatAttemptTimestamp(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
