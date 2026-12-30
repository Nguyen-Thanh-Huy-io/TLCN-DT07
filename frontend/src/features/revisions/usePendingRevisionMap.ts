'use client';

import { useEffect, useState } from 'react';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isReviewerRole } from '@/services/auth/public-auth.service';
import {
  ContentRevisionApiService,
  type ContentRevisionItem,
  type RevisionContentType,
} from '@/services/entities/content-revision.service';

const EMPTY_REVISION_MAP: ReadonlyMap<string, ContentRevisionItem> = new Map();

/**
 * Tải map `contentId -> ContentRevisionItem` của các bản sửa đang chờ duyệt theo `contentType`.
 * Bắt lỗi êm về Map rỗng để không làm gián đoạn việc tải danh sách CMS chính.
 */
export function usePendingRevisionMap(
  contentType: RevisionContentType,
): ReadonlyMap<string, ContentRevisionItem> {
  const user = useAuthSession();
  const userId = user?.id ?? null;
  const isReviewer = Boolean(user && isReviewerRole(user.role));
  const [map, setMap] = useState<ReadonlyMap<string, ContentRevisionItem>>(EMPTY_REVISION_MAP);

  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    ContentRevisionApiService.pending()
      .then((items) => {
        if (!alive) return;
        const next = new Map<string, ContentRevisionItem>();
        const safeItems = Array.isArray(items) ? items : [];
        for (const item of safeItems) {
          if (!item || item.contentType !== contentType) continue;
          if (!isReviewer && item.authorId !== userId) continue;
          if (!next.has(item.contentId)) {
            next.set(item.contentId, item);
          }
        }
        setMap(next);
      })
      .catch(() => {
        if (alive) setMap(EMPTY_REVISION_MAP);
      });
    return () => {
      alive = false;
    };
  }, [contentType, isReviewer, user, userId]);

  return map;
}
