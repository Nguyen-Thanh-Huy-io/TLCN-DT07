'use client';

import React, { useEffect, useState } from 'react';
import { ContentStatus } from '@/constants/enums';
import { BlogApiService, ReviewQueueType, type BlogPostItem, type ReviewQueueItem } from '@/services/entities/dashboard.service';
import { LearningPathApiService, LearningPathReviewDecision, type LearningPathItem } from '@/services/entities/learner.service';
import { TimelineApiService, type TimelineItem } from '@/services/entities/topic.service';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { RevisionDetailModal } from '@/features/revisions/RevisionPanels';
import { CmsContentPreviewModal, CmsPreviewKind } from '@/features/revisions/CmsContentPreviewModal';
import { ContentReviewWorkspaceModal } from '@/features/revisions/ContentReviewWorkspaceModal';
import { resolveReviewPreviewModel } from '@/features/revisions/review-preview.registry';
import { normalizeBlogReviewPost, type ReviewConfirmAction } from '../review.shared';
import { BlogReviewConfirmModal, BlogReviewPreviewModal } from './BlogReviewParts';
import { computePathStats } from './LearningPathReviewParts';

export interface ReviewDirectModalHostProps {
  item: ReviewQueueItem | null;
  onClose: () => void;
  onChanged: () => void;
  onSwitchTab: (type: ReviewQueueType) => void;
}

interface WorkspaceReviewStrategy<TDetail> {
  eyebrow: string;
  loadError: string;
  actionLabel: string;
  load: (id: string) => Promise<TDetail>;
  shouldSwitchTab?: (detail: TDetail) => ReviewQueueType | null;
  getTitle: (detail: TDetail) => string;
  getSubtitle: (detail: TDetail, fallback: string) => string | undefined;
  isOwn: (detail: TDetail, currentUserId: string | null) => boolean;
  canApprove: (detail: TDetail) => boolean;
  buildPreview: (detail: TDetail) => ReturnType<typeof resolveReviewPreviewModel>;
  approve: (id: string) => Promise<unknown>;
  reject: (id: string, reason: string) => Promise<unknown>;
}

const WORKSPACE_STRATEGIES: {
  [ReviewQueueType.TIMELINE]: WorkspaceReviewStrategy<TimelineItem>;
  [ReviewQueueType.LEARNING_PATH]: WorkspaceReviewStrategy<LearningPathItem>;
} = {
  [ReviewQueueType.TIMELINE]: {
    eyebrow: 'Dòng thời gian & Bản đồ',
    loadError: 'Không tải được chi tiết dòng thời gian.',
    actionLabel: 'dòng thời gian',
    load: async (id) => {
      const [detail, mapPins, territories] = await Promise.all([
        TimelineApiService.get(id),
        typeof TimelineApiService.listMapPins === 'function' ? TimelineApiService.listMapPins(id).catch(() => []) : Promise.resolve([]),
        typeof TimelineApiService.getMapTerritories === 'function' ? TimelineApiService.getMapTerritories(id).catch(() => []) : Promise.resolve([]),
      ]);
      return { ...detail, mapPins, territories } as TimelineItem;
    },
    getTitle: (d) => d.title,
    getSubtitle: (d, fallback) => `Người tạo: ${d.author?.fullName || d.author?.username || fallback}`,
    isOwn: (d, uid) => Boolean(d.authorId && uid && d.authorId === uid),
    canApprove: () => true,
    buildPreview: (d) => resolveReviewPreviewModel('TIMELINE', d as unknown as Record<string, unknown>),
    approve: (id) => TimelineApiService.review(id, { status: ContentStatus.PUBLISHED }),
    reject: (id, reason) => TimelineApiService.review(id, { status: ContentStatus.REJECTED, rejectionReason: reason }),
  },
  [ReviewQueueType.LEARNING_PATH]: {
    eyebrow: 'Lộ trình học',
    loadError: 'Không tải được chi tiết lộ trình học.',
    actionLabel: 'lộ trình học',
    load: (id) => LearningPathApiService.getLearningPathById(id),
    shouldSwitchTab: (d) => (d.trackId ? ReviewQueueType.LEARNING_PATH : null),
    getTitle: (d) => d.title,
    getSubtitle: (d, fallback) => {
      const stats = computePathStats(d);
      if (stats.canBatchApprove) return `Người gửi: ${fallback}`;
      return stats.totalLessons === 0 ? 'Chưa có bài học nào' : `Còn ${stats.draftLessons} bài học nháp — cần từ chối để gửi duyệt lại`;
    },
    isOwn: (d, uid) => Boolean(d.createdBy && uid && d.createdBy === uid),
    canApprove: (d) => computePathStats(d).canBatchApprove,
    buildPreview: (d) => resolveReviewPreviewModel('LEARNING_PATH', d as unknown as Record<string, unknown>),
    approve: (id) => LearningPathApiService.reviewLearningPath(id, { decision: LearningPathReviewDecision.APPROVE }),
    reject: (id, reason) => LearningPathApiService.reviewLearningPath(id, { decision: LearningPathReviewDecision.REJECT, reason }),
  },
};

function WorkspaceDirectModal<TDetail>({
  item,
  strategy,
  currentUserId,
  onClose,
  onChanged,
  onSwitchTab,
}: {
  item: ReviewQueueItem;
  strategy: WorkspaceReviewStrategy<TDetail>;
  currentUserId: string | null;
  onClose: () => void;
  onChanged: () => void;
  onSwitchTab: (type: ReviewQueueType) => void;
}) {
  const [detail, setDetail] = useState<TDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    strategy
      .load(item.id)
      .then((data) => {
        if (!alive) return;
        const redirectTab = strategy.shouldSwitchTab?.(data);
        if (redirectTab) {
          onClose();
          onSwitchTab(redirectTab);
          return;
        }
        setDetail(data);
      })
      .catch((err) => alive && setError(extractErrorMessage(err, strategy.loadError)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [item.id, strategy, onClose, onSwitchTab]);

  const runAction = async (isApprove: boolean, reason?: string) => {
    setBusy(true);
    try {
      await appToast.promise(
        isApprove ? strategy.approve(item.id) : strategy.reject(item.id, reason ?? ''),
        {
          loading: { title: `Đang ${isApprove ? 'duyệt' : 'từ chối'} ${strategy.actionLabel}...`, message: item.title },
          success: { title: `Đã ${isApprove ? 'duyệt & xuất bản' : 'từ chối'} ${strategy.actionLabel}`, message: item.title },
          error: (err) => ({ title: `${isApprove ? 'Duyệt' : 'Từ chối'} thất bại`, message: extractErrorMessage(err, 'Không thể xử lý yêu cầu kiểm duyệt.') }),
        },
      );
      onChanged();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể xử lý yêu cầu kiểm duyệt.'));
    } finally {
      setBusy(false);
    }
  };

  const isOwn = detail ? strategy.isOwn(detail, currentUserId) : false;
  const allowApprove = Boolean(detail && !isOwn && strategy.canApprove(detail));

  return (
    <ContentReviewWorkspaceModal
      isOpen eyebrow={strategy.eyebrow}
      title={detail ? strategy.getTitle(detail) : item.title}
      subtitle={detail ? strategy.getSubtitle(detail, item.submitterName) : undefined}
      loading={loading} error={error}
      previewModel={detail ? strategy.buildPreview(detail) : null}
      isOwn={isOwn} busy={busy} approveLabel="Duyệt & Xuất bản"
      onClose={onClose}
      onApprove={allowApprove ? () => runAction(true) : undefined}
      onReject={detail && !isOwn ? (reason) => runAction(false, reason) : undefined}
    />
  );
}

function BlogDirectModal({ item, onClose, onChanged, onSwitchTab }: Omit<ReviewDirectModalHostProps, 'item'> & { item: ReviewQueueItem }) {
  const [post, setPost] = useState<BlogPostItem | null>(null);
  const [confirmAction, setConfirmAction] = useState<ReviewConfirmAction | null>(null);

  useEffect(() => {
    let alive = true;
    BlogApiService.listForReview(ContentStatus.PENDING_REVIEW)
      .then((rows) => {
        if (!alive) return;
        const found = rows.find((row) => row.id === item.id);
        if (found) setPost(found);
        else {
          appToast.error('Không tìm thấy bài blog chờ duyệt, đang mở tab Blog.');
          onClose();
          onSwitchTab(ReviewQueueType.BLOG);
        }
      })
      .catch(() => {
        if (!alive) return;
        onClose();
        onSwitchTab(ReviewQueueType.BLOG);
      });
    return () => {
      alive = false;
    };
  }, [item.id, onClose, onSwitchTab]);

  if (!post) return null;
  const selectedItem = normalizeBlogReviewPost(post);

  const handleReview = async (status: ContentStatus.PUBLISHED | ContentStatus.REJECTED, reason?: string) => {
    const isApprove = status === ContentStatus.PUBLISHED;
    try {
      await appToast.promise(
        BlogApiService.review(post.id, { status, rejectionReason: isApprove ? undefined : reason?.trim() || undefined }),
        {
          loading: { title: `Đang ${isApprove ? 'duyệt' : 'từ chối'} bài blog...`, message: selectedItem.title },
          success: { title: `Đã ${isApprove ? 'duyệt' : 'từ chối'} bài blog`, message: selectedItem.title },
          error: (err) => ({ title: 'Cập nhật thất bại', message: extractErrorMessage(err, 'Không thể cập nhật trạng thái bài.') }),
        },
      );
      setConfirmAction(null);
      onChanged();
      onClose();
    } catch {
      // Toast lỗi đã được hiển thị bởi appToast.promise
    }
  };

  return (
    <>
      <BlogReviewPreviewModal
        selectedItem={selectedItem} previewArticle={post} onClose={onClose}
        onApprove={(target) => setConfirmAction({ type: ContentStatus.PUBLISHED, item: target })}
        onReject={(target) => setConfirmAction({ type: ContentStatus.REJECTED, item: target })}
      />
      <BlogReviewConfirmModal
        confirmAction={confirmAction} onClose={() => setConfirmAction(null)}
        onConfirm={(_target, type, reason) => void handleReview(type, reason)}
      />
    </>
  );
}

/** Mở thẳng modal kiểm duyệt tương ứng ngay trên tab "Tất cả" mà không phải chuyển tab. */
export function ReviewDirectModalHost({ item, onClose, onChanged, onSwitchTab }: ReviewDirectModalHostProps) {
  const currentUserId = useAuthSession()?.id ?? null;
  if (!item) return null;

  const key = `${item.type}-${item.id}`;
  switch (item.type) {
    case ReviewQueueType.REVISION:
      return <RevisionDetailModal key={key} revisionId={item.id} onClose={onClose} onDone={(message) => { appToast.success(message); onChanged(); onClose(); }} />;
    case ReviewQueueType.ARTICLE:
    case ReviewQueueType.LESSON:
      return <CmsContentPreviewModal key={key} isOpen kind={item.type === ReviewQueueType.ARTICLE ? CmsPreviewKind.ARTICLE : CmsPreviewKind.LESSON} contentId={item.id} onClose={onClose} onChanged={onChanged} />;
    case ReviewQueueType.TIMELINE:
      return <WorkspaceDirectModal key={key} item={item} strategy={WORKSPACE_STRATEGIES[ReviewQueueType.TIMELINE]} currentUserId={currentUserId} onClose={onClose} onChanged={onChanged} onSwitchTab={onSwitchTab} />;
    case ReviewQueueType.LEARNING_PATH:
      return <WorkspaceDirectModal key={key} item={item} strategy={WORKSPACE_STRATEGIES[ReviewQueueType.LEARNING_PATH]} currentUserId={currentUserId} onClose={onClose} onChanged={onChanged} onSwitchTab={onSwitchTab} />;
    case ReviewQueueType.BLOG:
      return <BlogDirectModal key={key} item={item} onClose={onClose} onChanged={onChanged} onSwitchTab={onSwitchTab} />;
    default:
      return null;
  }
}
