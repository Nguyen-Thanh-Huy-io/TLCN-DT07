import { ForbiddenException } from '@nestjs/common';
import { ContentStatus, UserRole } from '@prisma/client';
import { ACCESS_MESSAGES, ROLE_GROUPS } from './access.constant';
import {
  isContentStatus,
  type ManagedContentModel,
} from './content-status.state-machine';

export interface ContentActor {
  userId?: string | null;
  role?: string | null;
}

export interface OwnedContentRecord {
  status: ContentStatus;
  createdBy: string | null;
}

/**
 * Các model CMS có cột `createdBy` và áp dụng cách ly quyền sở hữu tác giả:
 * - Bản nháp (`DRAFT`) riêng tư theo từng tác giả (chỉ tác giả & SUPERADMIN xem được).
 * - Chỉ tác giả gốc hoặc `SUPERADMIN` mới được chỉnh sửa / xóa / đề xuất bản sửa.
 */
const OWNERSHIP_ENFORCED_MODELS: ReadonlySet<ManagedContentModel> = new Set([
  'lesson',
  'article',
]);

const HTTP_PATCH_METHOD = 'PATCH';
const STATUS_FIELD_KEY = 'status';
const ARCHIVE_REASON_FIELD_KEY = 'archiveReason';

export function isOwnershipEnforcedModel(model?: ManagedContentModel): boolean {
  return Boolean(model && OWNERSHIP_ENFORCED_MODELS.has(model));
}

export function isSuperAdminActor(actor?: ContentActor): boolean {
  return Boolean(
    actor?.role &&
    (ROLE_GROUPS.SUPERADMIN as readonly string[]).includes(actor.role),
  );
}

export function isStaffActor(actor?: ContentActor): boolean {
  return Boolean(
    actor?.role &&
    (ROLE_GROUPS.STAFF as readonly string[]).includes(actor.role),
  );
}

export function isReviewerActor(actor?: ContentActor): boolean {
  return Boolean(
    actor?.role &&
    (ROLE_GROUPS.REVIEWERS as readonly string[]).includes(actor.role),
  );
}

export function isContentOwner(
  record: Pick<OwnedContentRecord, 'createdBy'>,
  actor?: ContentActor,
): boolean {
  return Boolean(actor?.userId && record.createdBy === actor.userId);
}

/**
 * Kiểm tra request PATCH chỉ đổi trạng thái lưu trữ (`PUBLISHED → ARCHIVED` hoặc `ARCHIVED → PUBLISHED`)
 * kèm `archiveReason` tùy chọn (chuỗi) mà không kèm theo trường nội dung nào khác —
 * thao tác kiểm duyệt được phép cho Người duyệt (`ADMIN`).
 */
export function isArchiveStatusOnlyPatch(
  method: string | undefined,
  body: unknown,
  currentStatus: ContentStatus | null,
): boolean {
  if ((method ?? '').toUpperCase() !== HTTP_PATCH_METHOD) {
    return false;
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return false;
  }
  const entries = Object.entries(body as Record<string, unknown>).filter(
    ([, value]) => value !== undefined,
  );
  if (entries.length === 0) {
    return false;
  }
  let hasStatus = false;
  let nextStatus: unknown;
  for (const [key, value] of entries) {
    if (key === STATUS_FIELD_KEY) {
      hasStatus = true;
      nextStatus = value;
      continue;
    }
    if (key === ARCHIVE_REASON_FIELD_KEY) {
      if (typeof value !== 'string') {
        return false;
      }
      continue;
    }
    return false;
  }
  if (!hasStatus || !isContentStatus(nextStatus)) {
    return false;
  }
  const isArchivingPublished =
    currentStatus === ContentStatus.PUBLISHED &&
    nextStatus === ContentStatus.ARCHIVED;
  const isRepublishingArchived =
    currentStatus === ContentStatus.ARCHIVED &&
    nextStatus === ContentStatus.PUBLISHED;
  return isArchivingPublished || isRepublishingArchived;
}

/**
 * Chặn đọc chi tiết nội dung CMS thuộc tác giả khác theo ma trận phân quyền:
 * - `SUPERADMIN`: xem tất cả.
 * - `ADMIN` (Người duyệt): xem bài của mình + mọi bài không phải `DRAFT` (phục vụ kiểm duyệt & lưu trữ).
 * - `MODERATOR` (Biên tập viên): xem bài của mình + bài đã `PUBLISHED` (chỉ đọc để tham khảo/ghép lộ trình).
 */
export function assertCanReadManagedContent(
  record: OwnedContentRecord,
  actor?: ContentActor,
): void {
  if (!actor?.userId || !actor?.role) {
    return;
  }
  if (isSuperAdminActor(actor) || isContentOwner(record, actor)) {
    return;
  }
  if (isReviewerActor(actor)) {
    if (record.status !== ContentStatus.DRAFT) {
      return;
    }
    throw new ForbiddenException(ACCESS_MESSAGES.PRIVATE_DRAFT_FORBIDDEN);
  }
  if (record.status === ContentStatus.PUBLISHED) {
    return;
  }
  throw new ForbiddenException(ACCESS_MESSAGES.PRIVATE_DRAFT_FORBIDDEN);
}

/**
 * Chặn tạo mới nội dung biên tập (Lesson / Article) đối với tài khoản Quản trị hệ thống (`SUPERADMIN`).
 * Chỉ `MODERATOR` (Biên tập viên) và `ADMIN` (Quản lý nội dung) được tạo mới nội dung biên tập.
 */
export function assertCanCreateManagedContent(actor?: ContentActor): void {
  if (isSuperAdminActor(actor)) {
    throw new ForbiddenException(ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE);
  }
}

export function canArchiveOwnedContent(
  actor: ContentActor | undefined,
  ownerId: string | null | undefined,
  ownerRole?: string | null,
): boolean {
  if (isSuperAdminActor(actor)) {
    return false;
  }
  if (ownerId && actor?.userId && actor.userId === ownerId) {
    return true;
  }
  if (isReviewerActor(actor)) {
    return (
      !ownerId ||
      ownerRole === UserRole.MODERATOR ||
      ownerRole === UserRole.USER
    );
  }
  return false;
}

export interface OwnerRoleLookupClient {
  authUser?: {
    findUnique?: (args: {
      where: { id: string };
      select: { role: true };
    }) => Promise<{ role?: string | null } | null>;
  };
}

export async function resolveOwnerRoleForArchive(
  prisma: OwnerRoleLookupClient,
  actor: ContentActor | undefined,
  ownerId: string | null | undefined,
): Promise<string | null> {
  if (
    !ownerId ||
    isSuperAdminActor(actor) ||
    (actor?.userId && actor.userId === ownerId) ||
    !isReviewerActor(actor) ||
    typeof prisma.authUser?.findUnique !== 'function'
  ) {
    return null;
  }
  const owner = await prisma.authUser.findUnique({
    where: { id: ownerId },
    select: { role: true },
  });
  return owner?.role ?? null;
}

/**
 * Chặn ghi (`PATCH` / `DELETE` / đề xuất bản sửa `PROPOSE`) trên bài của tác giả khác:
 * - `SUPERADMIN` (Quản trị hệ thống): tách bạch biên tập — chỉ đọc giám sát, KHÔNG được tạo/sửa/lưu trữ/xóa nội dung biên tập.
 * - `ADMIN` (Quản lý nội dung): được sửa/xóa bài của chính mình, hoặc lưu trữ / khôi phục lưu trữ
 *   thuần trạng thái trên bài của `MODERATOR` / `USER` / legacy (`createdBy = null`).
 * - `MODERATOR` (Biên tập viên): chỉ được sửa/xóa/đề xuất bản sửa trên bài của chính mình.
 */
export function assertCanWriteManagedContent(
  record: OwnedContentRecord,
  actor: ContentActor | undefined,
  options?: { method?: string; body?: unknown; ownerRole?: string | null },
): void {
  const method = (options?.method ?? '').toUpperCase();
  const isArchiveToggle = isArchiveStatusOnlyPatch(
    method,
    options?.body,
    record.status,
  );
  if (isSuperAdminActor(actor)) {
    throw new ForbiddenException(ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE);
  }
  if (isContentOwner(record, actor)) {
    return;
  }
  if (isReviewerActor(actor) && isArchiveToggle) {
    if (canArchiveOwnedContent(actor, record.createdBy, options?.ownerRole)) {
      return;
    }
    throw new ForbiddenException(ACCESS_MESSAGES.ARCHIVE_HIERARCHY_FORBIDDEN);
  }
  throw new ForbiddenException(ACCESS_MESSAGES.NOT_CONTENT_OWNER);
}

export type ManagedContentVisibilityWhere =
  | { createdBy: string }
  | {
      OR: Array<
        | { createdBy: string }
        | { status: ContentStatus }
        | { status: { not: ContentStatus } }
      >;
    };

/**
 * Tạo điều kiện `where` cách ly tầm nhìn theo vai trò khi truy vấn danh sách CMS (`GET /lessons`, `GET /articles`).
 * Luôn gắn qua `AND` để không ghi đè điều kiện `OR` của ô tìm kiếm `search`.
 */
export function buildManagedContentVisibilityWhere(
  actor?: ContentActor,
  mineOnly?: boolean,
): ManagedContentVisibilityWhere | undefined {
  if (!actor?.userId || !actor?.role) {
    return undefined;
  }
  if (mineOnly) {
    return { createdBy: actor.userId };
  }
  if (isSuperAdminActor(actor)) {
    return undefined;
  }
  if (isReviewerActor(actor)) {
    return {
      OR: [
        { createdBy: actor.userId },
        { status: { not: ContentStatus.DRAFT } },
      ],
    };
  }
  return {
    OR: [{ createdBy: actor.userId }, { status: ContentStatus.PUBLISHED }],
  };
}
