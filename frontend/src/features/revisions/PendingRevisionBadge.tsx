'use client';

import Link from 'next/link';
import { buildReviewDetailRoute } from '@/constants/routes';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isReviewerRole } from '@/services/auth/public-auth.service';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import { ReviewQueueType } from '@/services/entities/dashboard.service';

export interface PendingRevisionBadgeProps {
  readonly revision?: ContentRevisionItem | null;
  readonly editHref?: string;
}

const BADGE_CLASS_NAME =
  'inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 whitespace-nowrap transition-colors hover:bg-amber-100';

/**
 * Nhãn phụ màu hổ phách báo nội dung đã xuất bản đang có bản sửa chờ duyệt.
 * Admin/SuperAdmin mở thẳng trang duyệt bản sửa; Editor mở trang chỉnh sửa nội dung.
 */
export function PendingRevisionBadge({ revision, editHref }: PendingRevisionBadgeProps) {
  const user = useAuthSession();
  if (!revision) return null;

  const isReviewer = Boolean(user && isReviewerRole(user.role));
  const targetHref = isReviewer
    ? buildReviewDetailRoute(ReviewQueueType.REVISION, revision.id)
    : editHref || null;
  const title = isReviewer
    ? `Mở trang xem & duyệt bản sửa v${revision.version}`
    : `Mở bài đang có bản sửa v${revision.version} chờ duyệt`;

  if (targetHref) {
    return (
      <Link
        href={targetHref}
        title={title}
        onClick={(event) => event.stopPropagation()}
        className={BADGE_CLASS_NAME}
      >
        Có bản sửa chờ duyệt
      </Link>
    );
  }

  return (
    <span title={title} className={BADGE_CLASS_NAME}>
      Có bản sửa chờ duyệt
    </span>
  );
}
