import { ForbiddenException } from '@nestjs/common';
import { QuizStatus, UserRole } from '@prisma/client';
import { ACCESS_MESSAGES } from '../common/access/access.constant';
import type { ContentActor } from '../common/access/content-ownership.policy';
import type { PrismaService } from '../common/services/prisma.service';
import { loadAuthorProfiles } from '../common/utils/author-names';

const NO_MATCH_OWNER_ID = '__none__';
const REVIEWER_READABLE_QUIZ_STATUSES: ReadonlySet<QuizStatus> = new Set([
  QuizStatus.ACTIVE,
  QuizStatus.ARCHIVED,
]);

/**
 * Quyền sở hữu tuyệt đối (owner-only) cho Đề thi & Câu hỏi:
 * - Không ai được sửa/xóa bản ghi của người khác hoặc bản ghi cũ chưa có `createdBy` (kể cả ADMIN / SUPERADMIN).
 * - Khi `actor` là `undefined` (gọi nội bộ service / unit test cũ) sẽ bỏ qua.
 */
export function assertCanMutateQuizAsset(
  createdBy: string | null | undefined,
  actor?: ContentActor,
): void {
  if (!actor) {
    return;
  }
  if (createdBy && actor.userId && createdBy === actor.userId) {
    return;
  }
  throw new ForbiddenException(ACCESS_MESSAGES.NOT_CONTENT_OWNER);
}

/**
 * Quyền xóa Đề thi & Câu hỏi:
 * - Chỉ người tạo (`MODERATOR` & `ADMIN`) mới được xóa bản ghi do chính mình tạo.
 */
export function assertCanDeleteQuizAsset(
  createdBy: string | null | undefined,
  actor?: ContentActor,
): void {
  assertCanMutateQuizAsset(createdBy, actor);
}

/**
 * Quyền xem chi tiết Đề thi & Câu hỏi trong CMS:
 * - `SUPERADMIN`: chỉ đọc giám sát toàn bộ.
 * - Chủ sở hữu (`createdBy === actor.userId`): luôn được đọc.
 * - `ADMIN`: được đọc đề thi ở trạng thái `ACTIVE` / `ARCHIVED` của tác giả khác (chặn `DRAFT` hoặc thiếu `status`).
 * - `MODERATOR`: chỉ xem được bản ghi do chính mình tạo.
 */
export function assertCanReadQuizAsset(
  createdBy: string | null | undefined,
  actor?: ContentActor,
  status?: QuizStatus,
): void {
  if (!actor || actor.role === UserRole.SUPERADMIN) {
    return;
  }
  if (createdBy && actor.userId && createdBy === actor.userId) {
    return;
  }
  if (
    actor.role === UserRole.ADMIN &&
    status !== undefined &&
    REVIEWER_READABLE_QUIZ_STATUSES.has(status)
  ) {
    return;
  }
  assertCanMutateQuizAsset(createdBy, actor);
}

/**
 * Bộ lọc danh sách Đề thi & Câu hỏi trên CMS theo chủ sở hữu:
 * - `SUPERADMIN`: `{}` (giám sát tổng thể, chỉ đọc).
 * - `MODERATOR` & `ADMIN`: `{ createdBy: actor.userId }` (chỉ thấy dữ liệu của chính mình).
 */
export function buildQuizOwnerWhere(actor?: ContentActor): {
  createdBy?: string;
} {
  if (!actor || actor.role === UserRole.SUPERADMIN) {
    return {};
  }
  return { createdBy: actor.userId || NO_MATCH_OWNER_ID };
}

/**
 * Giải tên hiển thị người tạo theo lô (1 query `authUser.findMany`, không N+1).
 * Trả `null` khi không có `createdBy` hoặc tài khoản không tồn tại.
 */
export async function resolveCreatorNameMap(
  prisma: PrismaService,
  ids: ReadonlyArray<string | null | undefined>,
): Promise<(id: string | null | undefined) => string | null> {
  if (typeof prisma.authUser?.findMany !== 'function') {
    return () => null;
  }
  const profileOf = await loadAuthorProfiles(prisma, [...ids]);
  return (id) => profileOf(id)?.displayName || null;
}
