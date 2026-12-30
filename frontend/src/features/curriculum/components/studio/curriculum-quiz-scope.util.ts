import type { LearningPathItem } from '@/services/entities/learner.service';

export interface QuizScopeOptions {
  readonly pathId?: string | null;
  readonly trackId?: string | null;
  readonly excludeChapterId?: string | null;
  readonly excludeStageExamPathId?: string | null;
}

function registerQuizLabel(
  map: Map<string, string>,
  quizId: string | null | undefined,
  label: string,
): void {
  const normalized = quizId?.trim();
  if (!normalized || map.has(normalized)) return;
  map.set(normalized, label);
}

function resolveScopedPaths(
  learningPaths: readonly LearningPathItem[],
  pathId?: string | null,
  trackId?: string | null,
): readonly LearningPathItem[] {
  if (trackId) {
    return learningPaths.filter((p) => p.trackId === trackId);
  }
  if (pathId) {
    return learningPaths.filter((p) => p.id === pathId);
  }
  return [];
}

function registerPathQuizzes(
  map: Map<string, string>,
  path: LearningPathItem,
  options: QuizScopeOptions,
): void {
  if (path.id !== options.excludeStageExamPathId) {
    registerQuizLabel(map, path.stageExamQuizId, `đề vượt cấp: ${path.title}`);
  }

  const isSamePath = Boolean(options.pathId && path.id === options.pathId);
  for (const ch of path.chapters ?? []) {
    if (options.excludeChapterId && ch.id === options.excludeChapterId) continue;
    const label = isSamePath
      ? `chương: ${ch.title}`
      : `chặng: ${path.title} · ${ch.title}`;
    for (const cq of ch.chapterQuizzes ?? []) {
      registerQuizLabel(map, cq.quizId, label);
    }
  }
}

/**
 * Thu thập toàn bộ đề thi (`stageExamQuizId` và `chapterQuizzes`) đang được gắn
 * trong phạm vi cùng 1 Mạch (`trackId`) hoặc cùng 1 Lộ trình (khi chưa gắn mạch),
 * để khóa không cho chọn trùng làm sai lệch trạng thái đạt/vượt cấp.
 */
export function collectUsedQuizzesInScope(
  learningPaths: readonly LearningPathItem[],
  options: QuizScopeOptions,
): Map<string, string> {
  const map = new Map<string, string>();
  const scopedPaths = resolveScopedPaths(
    learningPaths,
    options.pathId,
    options.trackId,
  );
  for (const path of scopedPaths) {
    registerPathQuizzes(map, path, options);
  }
  return map;
}
