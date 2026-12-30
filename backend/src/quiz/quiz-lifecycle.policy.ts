import { BadRequestException } from '@nestjs/common';
import { QuizStatus, UserRole } from '@prisma/client';

/** Thông báo lỗi tập trung cho vòng đời & toàn vẹn xóa đề Quiz (không magic string). */
export const QUIZ_LIFECYCLE_MESSAGES = {
  PUBLISH_EMPTY:
    'Đề thi cần có ít nhất 1 câu hỏi trước khi phát hành. Hãy lưu bản nháp nếu chưa soạn xong.',
  DRAFT_HAS_ATTEMPTS:
    'Đề thi đã có lượt làm bài nên không thể chuyển về bản nháp. Hãy dùng chức năng Lưu trữ để giữ lịch sử điểm.',
  DRAFT_IN_PUBLISHED_PATH: (titles: readonly string[]) =>
    `Đề thi đang gắn trong lộ trình đã xuất bản (${titles.join(', ')}) nên không thể chuyển về bản nháp. Hãy gỡ khỏi lộ trình trước.`,
  ARCHIVE_IN_PUBLISHED_PATH: (titles: readonly string[]) =>
    `Đề thi đang gắn trong lộ trình đã xuất bản (${titles.join(', ')}) nên không thể lưu trữ. Hãy gỡ khỏi lộ trình trước.`,
  DELETE_IN_CURRICULUM: (titles: readonly string[]) =>
    `Không thể xóa đề thi vì đang gắn trong lộ trình học (${titles.join(', ')}). Hãy gỡ đề khỏi lộ trình trước.`,
  DELETE_HAS_ATTEMPTS:
    'Đề thi đã có học viên làm bài nên không thể xóa để tránh mất lịch sử điểm. Hãy chuyển sang trạng thái Lưu trữ.',
  SUBMIT_INACTIVE:
    'Đề thi hiện không ở trạng thái hoạt động nên chưa thể nộp bài.',
} as const;

export interface QuizTransitionContext {
  currentStatus: QuizStatus;
  questionCount: number;
  attemptsCount: number;
  publishedCurriculumTitles: readonly string[];
}

export interface QuizDeleteContext {
  attemptsCount: number;
  curriculumTitles: readonly string[];
  actorRole?: string;
}

/** Kiểm tra điều kiện hợp lệ trước khi tạo hoặc cập nhật trạng thái `Quiz.status`. */
export function assertCanTransitionQuizStatus(
  targetStatus: QuizStatus,
  ctx: QuizTransitionContext,
): void {
  if (targetStatus === QuizStatus.ACTIVE && ctx.questionCount === 0) {
    throw new BadRequestException(QUIZ_LIFECYCLE_MESSAGES.PUBLISH_EMPTY);
  }

  if (
    ctx.currentStatus === QuizStatus.ACTIVE &&
    targetStatus === QuizStatus.DRAFT
  ) {
    if (ctx.attemptsCount > 0) {
      throw new BadRequestException(QUIZ_LIFECYCLE_MESSAGES.DRAFT_HAS_ATTEMPTS);
    }
    if (ctx.publishedCurriculumTitles.length > 0) {
      throw new BadRequestException(
        QUIZ_LIFECYCLE_MESSAGES.DRAFT_IN_PUBLISHED_PATH(
          ctx.publishedCurriculumTitles,
        ),
      );
    }
  }

  if (
    targetStatus === QuizStatus.ARCHIVED &&
    ctx.publishedCurriculumTitles.length > 0
  ) {
    throw new BadRequestException(
      QUIZ_LIFECYCLE_MESSAGES.ARCHIVE_IN_PUBLISHED_PATH(
        ctx.publishedCurriculumTitles,
      ),
    );
  }
}

/** Kiểm tra ràng buộc toàn vẹn trước khi xóa đề thi (`DELETE /quizzes/:id`). */
export function assertCanDeleteQuizByLifecycle(ctx: QuizDeleteContext): void {
  if (ctx.curriculumTitles.length > 0) {
    throw new BadRequestException(
      QUIZ_LIFECYCLE_MESSAGES.DELETE_IN_CURRICULUM(ctx.curriculumTitles),
    );
  }
  if (ctx.attemptsCount > 0 && ctx.actorRole !== UserRole.SUPERADMIN) {
    throw new BadRequestException(QUIZ_LIFECYCLE_MESSAGES.DELETE_HAS_ATTEMPTS);
  }
}
