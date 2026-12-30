'use client';

import React, { useEffect, useState } from 'react';
import { ContentStatus } from '@/constants/enums';
import api, { extractErrorMessage } from '@/services/api';
import { ArticleApiService, type ArticleItem } from '@/services/entities/article.service';
import { LessonApiService } from '@/services/entities/learner.service';
import type { LessonItem } from '@/types/models';
import { CmsAction, CmsResource, useCmsAccess } from '@/services/auth/use-cms-access';
import { appToast } from '@/components/common/AppToastHost';
import { ContentReviewWorkspaceModal } from './ContentReviewWorkspaceModal';
import { resolveReviewPreviewModel } from './review-preview.registry';

export enum CmsPreviewKind {
  LESSON = 'LESSON',
  ARTICLE = 'ARTICLE',
}

export interface CmsContentPreviewModalProps {
  readonly isOpen: boolean;
  readonly kind: CmsPreviewKind | 'LESSON' | 'ARTICLE';
  readonly contentId: string | null;
  readonly onClose: () => void;
  readonly onChanged?: () => void;
}

type PreviewPayload = LessonItem | ArticleItem;

export function CmsContentPreviewModal({
  isOpen,
  kind,
  contentId,
  onClose,
  onChanged,
}: CmsContentPreviewModalProps) {
  const access = useCmsAccess();
  const [detail, setDetail] = useState<PreviewPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isLesson = kind === CmsPreviewKind.LESSON;
  const resource = isLesson ? CmsResource.LESSON : CmsResource.ARTICLE;
  const kindLabel = isLesson ? 'Bài học' : 'Bài viết';

  useEffect(() => {
    if (!isOpen || !contentId) {
      return;
    }
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive) return;
      setDetail(null);
      setError(null);
      setLoading(true);
      const req = isLesson
        ? LessonApiService.getLessonById(contentId)
        : ArticleApiService.get(contentId);
      req
        .then((data) => {
          if (alive) setDetail(data);
        })
        .catch((err) => {
          if (alive) {
            setError(
              extractErrorMessage(
                err,
                `Không tải được nội dung ${kindLabel.toLowerCase()}.`,
              ),
            );
          }
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    });
    return () => {
      alive = false;
    };
  }, [isOpen, contentId, isLesson, kindLabel]);

  if (!isOpen || !contentId) {
    return null;
  }

  const status = detail?.status ?? '';
  const isPending = status === ContentStatus.PENDING_REVIEW;
  const isOwn = Boolean(
    detail?.createdBy && access.user?.id && detail.createdBy === access.user.id,
  );
  const canReview =
    Boolean(detail) &&
    isPending &&
    access.can(CmsAction.REVIEW, resource, detail ?? undefined);

  const previewModel = detail
    ? resolveReviewPreviewModel(kind, detail as unknown as Record<string, unknown>)
    : null;

  const handleApprove = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      const action: Promise<unknown> = isLesson
        ? api.patch(`/lessons/${detail.id}/review`, {
            status: ContentStatus.PUBLISHED,
          })
        : ArticleApiService.review(detail.id, {
            status: ContentStatus.PUBLISHED,
          });
      await appToast.promise(action, {
        loading: {
          title: `Đang duyệt ${kindLabel.toLowerCase()}...`,
          message: detail.title,
        },
        success: {
          title: `Đã phê duyệt ${kindLabel.toLowerCase()}`,
          message: detail.title,
        },
        error: (err) => ({
          title: 'Phê duyệt thất bại',
          message: extractErrorMessage(err, 'Không thể duyệt nội dung.'),
        }),
      });
      onChanged?.();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể duyệt nội dung.'));
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (reason: string) => {
    if (!detail) return;
    setBusy(true);
    try {
      const action: Promise<unknown> = isLesson
        ? api.patch(`/lessons/${detail.id}/review`, {
            status: ContentStatus.REJECTED,
            rejectionReason: reason,
          })
        : ArticleApiService.review(detail.id, {
            status: ContentStatus.REJECTED,
            rejectionReason: reason,
          });
      await appToast.promise(action, {
        loading: {
          title: `Đang từ chối ${kindLabel.toLowerCase()}...`,
          message: detail.title,
        },
        success: {
          title: `Đã từ chối ${kindLabel.toLowerCase()}`,
          message: detail.title,
        },
        error: (err) => ({
          title: 'Từ chối thất bại',
          message: extractErrorMessage(err, 'Không thể từ chối nội dung.'),
        }),
      });
      onChanged?.();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể từ chối nội dung.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ContentReviewWorkspaceModal
      isOpen={isOpen}
      eyebrow={`Xem trước ${kindLabel.toLowerCase()}`}
      title={detail?.title || `Đang tải ${kindLabel.toLowerCase()}...`}
      subtitle={
        detail?.creatorName ? `Tác giả: ${detail.creatorName}` : undefined
      }
      loading={loading}
      error={error}
      previewModel={previewModel}
      isPublished={status === ContentStatus.PUBLISHED}
      isOwn={isOwn}
      busy={busy}
      approveLabel={`Duyệt ${kindLabel.toLowerCase()}`}
      onClose={onClose}
      onApprove={canReview ? handleApprove : undefined}
      onReject={canReview ? handleReject : undefined}
    />
  );
}
