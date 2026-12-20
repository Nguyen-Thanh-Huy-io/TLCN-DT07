import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { ACCESS_MESSAGES } from './access.constant';

export type ManagedContentModel =
  'lesson' | 'article' | 'timeline' | 'topic' | 'learningPath' | 'chapter';

/** Nội dung biên tập dài bắt buộc đi qua quy trình gửi duyệt -> endpoint Review. */
export const EDITORIAL_REVIEW_MODELS: ReadonlySet<ManagedContentModel> =
  new Set(['lesson', 'article']);

export interface TransitionRule {
  readonly to: ContentStatus;
  readonly reviewerOnly: boolean;
  /** Chỉ áp dụng khi đi qua endpoint duyệt chuyên biệt (chặn đặt trực tiếp qua PATCH). */
  readonly reviewEndpointOnlyForEditorial?: boolean;
}

/**
 * Bảng chuyển trạng thái tập trung (State Machine) cho toàn bộ 6 nội dung CMS:
 *   DRAFT ──► PENDING_REVIEW ──► PUBLISHED ──► ARCHIVED
 *     ▲             │                             │
 *     │             ▼                             │
 *     └───────── REJECTED                         │
 *     ▲                                           │
 *     └───────────────────────────────────────────┘
 */
export const CONTENT_STATUS_TRANSITIONS: Readonly<
  Record<ContentStatus, readonly TransitionRule[]>
> = {
  [ContentStatus.DRAFT]: [
    { to: ContentStatus.PENDING_REVIEW, reviewerOnly: false },
    {
      to: ContentStatus.PUBLISHED,
      reviewerOnly: true,
      reviewEndpointOnlyForEditorial: true,
    },
  ],
  [ContentStatus.PENDING_REVIEW]: [
    { to: ContentStatus.DRAFT, reviewerOnly: false },
    {
      to: ContentStatus.PUBLISHED,
      reviewerOnly: true,
      reviewEndpointOnlyForEditorial: true,
    },
    {
      to: ContentStatus.REJECTED,
      reviewerOnly: true,
      reviewEndpointOnlyForEditorial: true,
    },
  ],
  [ContentStatus.REJECTED]: [
    { to: ContentStatus.DRAFT, reviewerOnly: false },
    { to: ContentStatus.PENDING_REVIEW, reviewerOnly: false },
  ],
  [ContentStatus.PUBLISHED]: [
    { to: ContentStatus.ARCHIVED, reviewerOnly: true },
  ],
  [ContentStatus.ARCHIVED]: [{ to: ContentStatus.DRAFT, reviewerOnly: true }],
};

export interface StatusTransitionContext {
  readonly model?: ManagedContentModel;
  readonly from: ContentStatus | null;
  readonly to: ContentStatus;
  readonly isReviewer: boolean;
  readonly viaReviewEndpoint?: boolean;
}

export function isContentStatus(value: unknown): value is ContentStatus {
  return (
    typeof value === 'string' &&
    Object.values<string>(ContentStatus).includes(value)
  );
}

function assertNewContentStatus(to: ContentStatus, isReviewer: boolean): void {
  if (to === ContentStatus.ARCHIVED) {
    throw new BadRequestException(ACCESS_MESSAGES.ARCHIVE_ONLY_PUBLISHED);
  }
  const allowedForEditor =
    to === ContentStatus.DRAFT || to === ContentStatus.PENDING_REVIEW;
  if (!isReviewer && !allowedForEditor) {
    throw new ForbiddenException(ACCESS_MESSAGES.EDITOR_CANNOT_PUBLISH);
  }
}

function assertArchiveTransition(
  from: ContentStatus,
  isReviewer: boolean,
): void {
  if (!isReviewer) {
    throw new ForbiddenException(ACCESS_MESSAGES.EDITOR_CANNOT_PUBLISH);
  }
  if (from !== ContentStatus.PUBLISHED) {
    throw new BadRequestException(ACCESS_MESSAGES.ARCHIVE_ONLY_PUBLISHED);
  }
}

/**
 * Kiểm tra chuyển trạng thái theo bảng State Machine tập trung.
 * - Khi tạo mới (`from === null`): Editor chỉ được DRAFT | PENDING_REVIEW;
 *   Editorial model không cho đặt PUBLISHED/REJECTED trực tiếp.
 * - Khi cập nhật (`from !== null`): đối chiếu trực tiếp `CONTENT_STATUS_TRANSITIONS[from]`.
 */
export function assertContentStatusTransition(
  ctx: StatusTransitionContext,
): void {
  const { model, from, to, isReviewer, viaReviewEndpoint = false } = ctx;
  const isEditorial = Boolean(model && EDITORIAL_REVIEW_MODELS.has(model));

  if (from === to) return;

  // Kiểm tra riêng vòng ARCHIVED trước để giữ thông điệp lỗi đúng bản chất.
  if (from === ContentStatus.ARCHIVED && to !== ContentStatus.DRAFT) {
    throw new BadRequestException(ACCESS_MESSAGES.ARCHIVED_RESTORE_TO_DRAFT);
  }

  // Chặn đặt PUBLISHED / REJECTED trực tiếp trên Editorial model (Lesson, Article) ngoài endpoint Review.
  const isEditorialReviewTarget =
    to === ContentStatus.PUBLISHED || to === ContentStatus.REJECTED;
  if (isEditorial && !viaReviewEndpoint && isEditorialReviewTarget) {
    throw new ForbiddenException(ACCESS_MESSAGES.EDITORIAL_PUBLISH_VIA_REVIEW);
  }

  if (from === null) {
    assertNewContentStatus(to, isReviewer);
    return;
  }

  if (to === ContentStatus.ARCHIVED) {
    assertArchiveTransition(from, isReviewer);
    return;
  }

  const rule = CONTENT_STATUS_TRANSITIONS[from]?.find((r) => r.to === to);
  if (!rule) {
    throw new BadRequestException(
      `Không thể chuyển trạng thái từ ${from} sang ${to}.`,
    );
  }

  if (rule.reviewerOnly && !isReviewer) {
    throw new ForbiddenException(ACCESS_MESSAGES.EDITOR_CANNOT_PUBLISH);
  }

  if (
    isEditorial &&
    rule.reviewEndpointOnlyForEditorial &&
    !viaReviewEndpoint
  ) {
    throw new ForbiddenException(ACCESS_MESSAGES.EDITORIAL_PUBLISH_VIA_REVIEW);
  }
}
