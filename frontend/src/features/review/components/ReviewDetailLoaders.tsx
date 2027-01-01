'use client';

import { ContentStatus } from '@/constants/enums';
import { ReviewDetailRouteSegment } from '@/constants/routes';
import api from '@/services/api';
import { ArticleApiService, type ArticleItem } from '@/services/entities/article.service';
import {
  ContentRevisionApiService,
  REVISION_TYPE_LABELS,
  RevisionKind,
  RevisionStatus,
  type ContentRevisionItem,
  type RevisionChange,
  type RevisionLabels,
} from '@/services/entities/content-revision.service';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import {
  LearningPathApiService,
  LearningPathReviewDecision,
  LessonApiService,
  type LearningPathItem,
} from '@/services/entities/learner.service';
import {
  TimelineApiService,
  type TimelineItem,
  type TimelineMapPinItem,
  type TimelineMapRouteItem,
  type TimelineMapTerritoryItem,
} from '@/services/entities/topic.service';
import type { LessonItem } from '@/types/models';
import { CmsResource } from '@/services/auth/cms-rbac.policy';
import { resolveReviewPreviewModel, type ReviewPreviewModel } from '@/features/revisions/review-preview.registry';
import { computePathStats } from './LearningPathReviewParts';

export interface RevisionDetailBundle {
  readonly revision: ContentRevisionItem;
  readonly changes: RevisionChange[];
  readonly labels: RevisionLabels;
  readonly currentPayload?: Record<string, unknown>;
}

export function formatShortReviewDate(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()} thg ${date.getMonth() + 1}`;
}

export function parseReviewDetailSegment(raw: string): ReviewDetailRouteSegment | null {
  const normalized = raw.trim().toLowerCase();
  return Object.values(ReviewDetailRouteSegment).includes(normalized as ReviewDetailRouteSegment)
    ? (normalized as ReviewDetailRouteSegment)
    : null;
}

export interface StandardReviewViewData {
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly previewModel: ReviewPreviewModel | null;
  readonly isPublished: boolean;
  readonly isOwn: boolean;
  readonly approveLabel: string;
  readonly canApprove: boolean;
  readonly canReject: boolean;
  readonly resource?: CmsResource;
  readonly subject?: { createdBy?: string | null; createdByRole?: string | null };
  readonly approve: () => Promise<unknown>;
  readonly reject: (reason: string) => Promise<unknown>;
  readonly actionLabel: string;
}

export function loadRevisionBundle(id: string): Promise<RevisionDetailBundle> {
  return ContentRevisionApiService.detail(id);
}

export function describeRevisionBundle(bundle: RevisionDetailBundle) {
  const { revision, changes, labels } = bundle;
  const isProposal = revision.kind === RevisionKind.PROPOSAL;
  const authorName = revision.author?.username ?? 'không rõ';
  const timeLabel = formatShortReviewDate(isProposal ? revision.updatedAt : revision.createdAt);
  return {
    isProposal,
    eyebrow: `${REVISION_TYPE_LABELS[revision.contentType]} · ${isProposal ? `Bản sửa v${revision.version}` : `Phiên bản v${revision.version}`}`,
    title: revision.title,
    subtitle: isProposal
      ? `Đề xuất bởi ${authorName}${timeLabel ? ` · ${timeLabel}` : ''}`
      : `Phiên bản cũ${timeLabel ? ` · ${timeLabel}` : ''} · ${authorName}`,
    diffNotice: isProposal
      ? null
      : `"Trước" là bản đang xuất bản, "Sau" là phiên bản v${revision.version} — khôi phục sẽ đưa nội dung về bản này.`,
    rejectionReason: revision.status === RevisionStatus.REJECTED ? revision.reviewNote : null,
    previewModel: resolveReviewPreviewModel(revision.contentType, revision.payload ?? {}, labels),
    diffCount: changes.length,
  };
}

export type TimelineReviewBundle = TimelineItem & {
  readonly mapPins: TimelineMapPinItem[];
  readonly territories: TimelineMapTerritoryItem[];
  readonly routes: TimelineMapRouteItem[];
};

export async function loadTimelineReviewBundle(id: string): Promise<TimelineReviewBundle> {
  const [detail, mapPins, territories, routes] = await Promise.all([
    TimelineApiService.get(id),
    typeof TimelineApiService.listMapPins === 'function'
      ? TimelineApiService.listMapPins(id).catch(() => [])
      : Promise.resolve([]),
    typeof TimelineApiService.getMapTerritories === 'function'
      ? TimelineApiService.getMapTerritories(id).catch(() => [])
      : Promise.resolve([]),
    typeof TimelineApiService.getMapRoutes === 'function'
      ? TimelineApiService.getMapRoutes(id).catch(() => [])
      : Promise.resolve([]),
  ]);
  return { ...detail, mapPins, territories, routes };
}

async function loadTimelineReviewItem(id: string, currentUserId: string | null): Promise<StandardReviewViewData> {
  const detail = await loadTimelineReviewBundle(id);
  const isPending = detail.status === ContentStatus.PENDING_REVIEW;
  return {
    eyebrow: 'Dòng thời gian & Bản đồ',
    title: detail.title,
    subtitle: `Người tạo: ${detail.author?.fullName || detail.author?.username || 'Không rõ'}`,
    previewModel: resolveReviewPreviewModel('TIMELINE', detail as unknown as Record<string, unknown>),
    isPublished: detail.status === ContentStatus.PUBLISHED,
    isOwn: Boolean(detail.authorId && currentUserId && detail.authorId === currentUserId),
    approveLabel: 'Duyệt & Xuất bản',
    canApprove: isPending,
    canReject: isPending,
    actionLabel: 'dòng thời gian',
    approve: () => TimelineApiService.review(detail.id, { status: ContentStatus.PUBLISHED }),
    reject: (reason) => TimelineApiService.review(detail.id, { status: ContentStatus.REJECTED, rejectionReason: reason }),
  };
}

export async function loadStandardReviewItem(
  segment: Exclude<ReviewDetailRouteSegment, ReviewDetailRouteSegment.REVISION | ReviewDetailRouteSegment.BLOG>,
  id: string,
  currentUserId: string | null,
): Promise<StandardReviewViewData> {
  switch (segment) {
    case ReviewDetailRouteSegment.ARTICLE: {
      const detail: ArticleItem = await ArticleApiService.get(id);
      const isPending = detail.status === ContentStatus.PENDING_REVIEW;
      return {
        eyebrow: 'Duyệt bài viết',
        title: detail.title,
        subtitle: detail.creatorName ? `Tác giả: ${detail.creatorName}` : undefined,
        previewModel: resolveReviewPreviewModel('ARTICLE', detail as unknown as Record<string, unknown>),
        isPublished: detail.status === ContentStatus.PUBLISHED,
        isOwn: Boolean(detail.createdBy && currentUserId && detail.createdBy === currentUserId),
        approveLabel: 'Duyệt bài viết',
        canApprove: isPending,
        canReject: isPending,
        resource: CmsResource.ARTICLE,
        subject: { createdBy: detail.createdBy },
        actionLabel: 'bài viết',
        approve: () => ArticleApiService.review(detail.id, { status: ContentStatus.PUBLISHED }),
        reject: (reason) => ArticleApiService.review(detail.id, { status: ContentStatus.REJECTED, rejectionReason: reason }),
      };
    }
    case ReviewDetailRouteSegment.LESSON: {
      const detail: LessonItem = await LessonApiService.getLessonById(id);
      const isPending = detail.status === ContentStatus.PENDING_REVIEW;
      return {
        eyebrow: 'Duyệt bài học',
        title: detail.title,
        subtitle: detail.creatorName ? `Tác giả: ${detail.creatorName}` : undefined,
        previewModel: resolveReviewPreviewModel('LESSON', detail as unknown as Record<string, unknown>),
        isPublished: detail.status === ContentStatus.PUBLISHED,
        isOwn: Boolean(detail.createdBy && currentUserId && detail.createdBy === currentUserId),
        approveLabel: 'Duyệt bài học',
        canApprove: isPending,
        canReject: isPending,
        resource: CmsResource.LESSON,
        subject: { createdBy: detail.createdBy },
        actionLabel: 'bài học',
        approve: () => api.patch(`/lessons/${detail.id}/review`, { status: ContentStatus.PUBLISHED }),
        reject: (reason) => api.patch(`/lessons/${detail.id}/review`, { status: ContentStatus.REJECTED, rejectionReason: reason }),
      };
    }
    case ReviewDetailRouteSegment.TIMELINE:
      return loadTimelineReviewItem(id, currentUserId);
    case ReviewDetailRouteSegment.LEARNING_PATH: {
      const detail: LearningPathItem = await LearningPathApiService.getLearningPathById(id);
      const stats = computePathStats(detail);
      const isPending = detail.status === ContentStatus.PENDING_REVIEW;
      return {
        eyebrow: 'Lộ trình học',
        title: detail.title,
        subtitle: stats.canBatchApprove
          ? undefined
          : stats.totalLessons === 0
            ? 'Chưa có bài học nào'
            : `Còn ${stats.draftLessons} bài học nháp — cần từ chối để gửi duyệt lại`,
        previewModel: resolveReviewPreviewModel('LEARNING_PATH', detail as unknown as Record<string, unknown>),
        isPublished: detail.status === ContentStatus.PUBLISHED,
        isOwn: Boolean(detail.createdBy && currentUserId && detail.createdBy === currentUserId),
        approveLabel: 'Duyệt & Xuất bản',
        canApprove: isPending && stats.canBatchApprove,
        canReject: isPending,
        actionLabel: 'lộ trình học',
        approve: () => LearningPathApiService.reviewLearningPath(detail.id, { decision: LearningPathReviewDecision.APPROVE }),
        reject: (reason) => LearningPathApiService.reviewLearningPath(detail.id, { decision: LearningPathReviewDecision.REJECT, reason }),
      };
    }
  }
}

export async function loadBlogForReviewDetail(id: string): Promise<BlogPostItem> {
  return BlogApiService.getForEdit(id);
}
