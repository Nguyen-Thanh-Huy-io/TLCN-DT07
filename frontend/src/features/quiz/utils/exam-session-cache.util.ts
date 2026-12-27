import type { QuizQuestion } from '@/features/lessons/types/editor.types';
import type { UserQuizAnswer } from '@/features/public-curriculum/strategies/public-curriculum.strategies';
import { PublicAuthService } from '@/services/auth/public-auth.service';

const EXAM_SESSION_PREFIX = 'hisgo_exam_session_v1';
const EXPIRED_GRACE_MS = 5 * 60 * 1000;

export interface LocalExamSessionCache {
  quizId: string;
  startedAt: number;
  expiresAt: number;
  answers: Record<string, UserQuizAnswer>;
  touchedIds: string[];
  flaggedIds?: string[];
  sessionQuestions: QuizQuestion[];
  updatedAt: number;
}

function buildLocalExamKey(quizId: string): string {
  const userId = PublicAuthService.getCurrentUser()?.id ?? 'guest';
  return `${EXAM_SESSION_PREFIX}:${userId}:${quizId}`;
}

export function computeRemainingSeconds(expiresAt: number, clockOffsetMs = 0): number {
  const now = Date.now() + clockOffsetMs;
  return Math.max(0, Math.ceil((expiresAt - now) / 1000));
}

export function readLocalExamSession(quizId: string): LocalExamSessionCache | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(buildLocalExamKey(quizId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalExamSessionCache>;
    if (
      parsed.quizId !== quizId ||
      typeof parsed.expiresAt !== 'number' ||
      typeof parsed.startedAt !== 'number'
    ) {
      return null;
    }
    if (Date.now() > parsed.expiresAt + EXPIRED_GRACE_MS) {
      window.localStorage.removeItem(buildLocalExamKey(quizId));
      return null;
    }
    return {
      quizId,
      startedAt: parsed.startedAt,
      expiresAt: parsed.expiresAt,
      answers: parsed.answers ?? {},
      touchedIds: Array.isArray(parsed.touchedIds) ? parsed.touchedIds : [],
      flaggedIds: Array.isArray(parsed.flaggedIds)
        ? parsed.flaggedIds.filter((id): id is string => typeof id === 'string')
        : [],
      sessionQuestions: Array.isArray(parsed.sessionQuestions) ? parsed.sessionQuestions : [],
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : parsed.startedAt,
    };
  } catch {
    return null;
  }
}

export function writeLocalExamSession(session: LocalExamSessionCache): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(buildLocalExamKey(session.quizId), JSON.stringify(session));
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage hoặc đầy quota
  }
}

export function clearLocalExamSession(quizId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(buildLocalExamKey(quizId));
  } catch {
    // Ignore
  }
}

/** Sắp xếp lại danh sách câu hỏi theo thứ tự `questionOrder` đã lưu trên server (nếu khớp). */
export function reorderQuestionsByIds(
  baseQuestions: QuizQuestion[],
  questionOrder: string[],
): QuizQuestion[] {
  if (questionOrder.length === 0) return baseQuestions;
  const byId = new Map(baseQuestions.map((q) => [q.id, q]));
  const ordered: QuizQuestion[] = [];
  for (const id of questionOrder) {
    const found = byId.get(id);
    if (found) {
      ordered.push(found);
      byId.delete(id);
    }
  }
  for (const leftover of byId.values()) {
    ordered.push(leftover);
  }
  return ordered;
}
