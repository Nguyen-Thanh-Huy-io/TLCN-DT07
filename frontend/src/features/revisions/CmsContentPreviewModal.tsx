'use client';

import React, { useEffect, useState } from 'react';
import { ContentStatus, QuizScope, QuizStatusEnum } from '@/constants/enums';
import { LEARNING_ROUTES } from '@/constants/routes';
import api, { extractErrorMessage } from '@/services/api';
import { ArticleApiService, type ArticleItem } from '@/services/entities/article.service';
import {
  LearningPathApiService,
  LearningPathReviewDecision,
  LessonApiService,
  type LearningPathItem,
} from '@/services/entities/learner.service';
import { QuizApiService, type StandaloneQuizItem } from '@/services/entities/quiz.service';
import { TimelineApiService, type TimelineItem } from '@/services/entities/topic.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import type { LessonItem } from '@/types/models';
import { CmsAction, CmsResource, useCmsAccess } from '@/services/auth/use-cms-access';
import { appToast } from '@/components/common/AppToastHost';
import { ContentReviewWorkspaceModal } from './ContentReviewWorkspaceModal';
import { resolveReviewPreviewModel } from './review-preview.registry';
import { loadTimelineReviewBundle } from '@/features/review/components/ReviewDetailLoaders';

export enum CmsPreviewKind {
  LESSON = 'LESSON',
  ARTICLE = 'ARTICLE',
  TIMELINE = 'TIMELINE',
  LEARNING_PATH = 'LEARNING_PATH',
  QUIZ = 'QUIZ',
}

export type CmsPreviewKindValue = CmsPreviewKind | `${CmsPreviewKind}`;

export interface CmsContentPreviewModalProps {
  readonly isOpen: boolean;
  readonly kind: CmsPreviewKindValue;
  readonly contentId: string | null;
  readonly onClose: () => void;
  readonly onChanged?: () => void;
}

type PreviewPayload =
  | LessonItem
  | ArticleItem
  | TimelineItem
  | LearningPathItem
  | StandaloneQuizItem;

interface PreviewKindConfig {
  readonly resource: CmsResource;
  readonly label: string;
  readonly fetchDetail: (id: string) => Promise<PreviewPayload>;
  readonly approve?: (id: string) => Promise<unknown>;
  readonly reject?: (id: string, reason: string) => Promise<unknown>;
  readonly getPublicHref?: (detail: PreviewPayload) => string | null;
}

const TIMELINE_PUBLIC_ROUTE = '/dong-thoi-gian';

const PREVIEW_KIND_CONFIGS: Record<CmsPreviewKind, PreviewKindConfig> = {
  [CmsPreviewKind.LESSON]: {
    resource: CmsResource.LESSON,
    label: 'Bài học',
    fetchDetail: (id) => LessonApiService.getLessonById(id),
    approve: (id) =>
      api.patch(`/lessons/${id}/review`, { status: ContentStatus.PUBLISHED }),
    reject: (id, reason) =>
      api.patch(`/lessons/${id}/review`, {
        status: ContentStatus.REJECTED,
        rejectionReason: reason,
      }),
    getPublicHref: (detail) =>
      detail.status === ContentStatus.PUBLISHED ? LEARNING_ROUTES.CURRICULUM : null,
  },
  [CmsPreviewKind.ARTICLE]: {
    resource: CmsResource.ARTICLE,
    label: 'Bài viết',
    fetchDetail: (id) => ArticleApiService.get(id),
    approve: (id) =>
      ArticleApiService.review(id, { status: ContentStatus.PUBLISHED }),
    reject: (id, reason) =>
      ArticleApiService.review(id, {
        status: ContentStatus.REJECTED,
        rejectionReason: reason,
      }),
    getPublicHref: (detail) => {
      const slug = 'slug' in detail && typeof detail.slug === 'string' ? detail.slug : '';
      return detail.status === ContentStatus.PUBLISHED && slug
        ? PUBLIC_ROUTES.ARTICLE(slug)
        : null;
    },
  },
  [CmsPreviewKind.TIMELINE]: {
    resource: CmsResource.TIMELINE,
    label: 'Dòng thời gian',
    fetchDetail: (id) => loadTimelineReviewBundle(id),
    approve: (id) =>
      TimelineApiService.review(id, { status: ContentStatus.PUBLISHED }),
    reject: (id, reason) =>
      TimelineApiService.review(id, {
        status: ContentStatus.REJECTED,
        rejectionReason: reason,
      }),
    getPublicHref: (detail) =>
      detail.status === ContentStatus.PUBLISHED ? TIMELINE_PUBLIC_ROUTE : null,
  },
  [CmsPreviewKind.LEARNING_PATH]: {
    resource: CmsResource.LESSON,
    label: 'Lộ trình học',
    fetchDetail: (id) => LearningPathApiService.getLearningPathById(id),
    approve: (id) =>
      LearningPathApiService.reviewLearningPath(id, {
        decision: LearningPathReviewDecision.APPROVE,
      }),
    reject: (id, reason) =>
      LearningPathApiService.reviewLearningPath(id, {
        decision: LearningPathReviewDecision.REJECT,
        reason,
      }),
    getPublicHref: (detail) =>
      detail.status === ContentStatus.PUBLISHED ? LEARNING_ROUTES.CURRICULUM : null,
  },
  [CmsPreviewKind.QUIZ]: {
    resource: CmsResource.QUIZ,
    label: 'Đề kiểm tra',
    fetchDetail: (id) => QuizApiService.getQuizById(id),
    getPublicHref: (detail) => {
      const scope = 'scope' in detail ? detail.scope : undefined;
      return detail.status === QuizStatusEnum.ACTIVE && scope === QuizScope.PRACTICE
        ? LEARNING_ROUTES.PRACTICE
        : null;
    },
  },
};

function readOwnerId(detail: PreviewPayload | null): string | null {
  if (!detail) return null;
  if ('createdBy' in detail && typeof detail.createdBy === 'string' && detail.createdBy) {
    return detail.createdBy;
  }
  if ('authorId' in detail && typeof detail.authorId === 'string' && detail.authorId) {
    return detail.authorId;
  }
  return null;
}

function readCreatorName(detail: PreviewPayload | null): string | undefined {
  if (!detail) return undefined;
  if ('creatorName' in detail && detail.creatorName) return detail.creatorName;
  if ('author' in detail && detail.author) {
    if ('fullName' in detail.author && detail.author.fullName) {
      return detail.author.fullName;
    }
    if ('displayName' in detail.author && detail.author.displayName) {
      return detail.author.displayName;
    }
    return detail.author.username || undefined;
  }
  return undefined;
}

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

  const normalizedKind = kind as CmsPreviewKind;
  const config = PREVIEW_KIND_CONFIGS[normalizedKind];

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
      config
        .fetchDetail(contentId)
        .then((data) => {
          if (alive) setDetail(data);
        })
        .catch((err) => {
          if (alive) {
            setError(
              extractErrorMessage(
                err,
                `Không tải được nội dung ${config.label.toLowerCase()}.`,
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
  }, [isOpen, contentId, config]);

  if (!isOpen || !contentId) {
    return null;
  }

  const status = detail?.status ?? '';
  const isPublished =
    status === ContentStatus.PUBLISHED || status === QuizStatusEnum.ACTIVE;
  const isPending = status === ContentStatus.PENDING_REVIEW;
  const ownerId = readOwnerId(detail);
  const isOwn = Boolean(ownerId && access.user?.id && ownerId === access.user.id);
  const canReview =
    Boolean(detail && config.approve && config.reject) &&
    isPending &&
    access.can(CmsAction.REVIEW, config.resource, { createdBy: ownerId });

  const previewModel = detail
    ? resolveReviewPreviewModel(
        normalizedKind,
        detail as unknown as Record<string, unknown>,
      )
    : null;
  const publicHref = detail ? (config.getPublicHref?.(detail) ?? null) : null;
  const creatorName = readCreatorName(detail);

  const handleApprove = async () => {
    if (!detail || !config.approve) return;
    const title = detail.title ?? config.label;
    setBusy(true);
    try {
      await appToast.promise(config.approve(detail.id), {
        loading: {
          title: `Đang duyệt ${config.label.toLowerCase()}...`,
          message: title,
        },
        success: {
          title: `Đã phê duyệt ${config.label.toLowerCase()}`,
          message: title,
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
    if (!detail || !config.reject) return;
    const title = detail.title ?? config.label;
    setBusy(true);
    try {
      await appToast.promise(config.reject(detail.id, reason), {
        loading: {
          title: `Đang từ chối ${config.label.toLowerCase()}...`,
          message: title,
        },
        success: {
          title: `Đã từ chối ${config.label.toLowerCase()}`,
          message: title,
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
      eyebrow={`Xem trước ${config.label.toLowerCase()}`}
      title={detail?.title || `Đang tải ${config.label.toLowerCase()}...`}
      subtitle={creatorName ? `Tác giả: ${creatorName}` : undefined}
      loading={loading}
      error={error}
      previewModel={previewModel}
      publicHref={publicHref}
      isPublished={isPublished}
      isOwn={isOwn}
      busy={busy}
      approveLabel={`Duyệt ${config.label.toLowerCase()}`}
      onClose={onClose}
      onApprove={canReview ? handleApprove : undefined}
      onReject={canReview ? handleReject : undefined}
    />
  );
}
