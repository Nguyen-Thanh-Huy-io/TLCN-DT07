'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Loader2 } from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES, ReviewDetailRouteSegment } from '@/constants/routes';
import { STATUS_LABEL_MAP } from '@/constants/ui-theme';
import { appToast } from '@/components/common/AppToastHost';
import { SmartBackButton } from '@/components/common/SmartBackButton';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isReviewerRole } from '@/services/auth/public-auth.service';
import { CmsAction, useCmsAccess } from '@/services/auth/use-cms-access';
import {
  ContentRevisionApiService,
  RevisionStatus,
} from '@/services/entities/content-revision.service';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import { ContentReviewWorkspaceModal } from '@/features/revisions/ContentReviewWorkspaceModal';
import { RevisionDiff } from '@/features/revisions/RevisionDiff';
import { BlogArticlePreviewBody } from '@/features/blog/components/BlogArticlePreviewBody';
import { extractMetadataFromBlocks } from '@/features/blog/facades/useBlogCreateFacade';
import { renderBlogBlocksToHtml } from '@/features/blog/utils/blog-block.strategy';
import { normalizeBlogReviewPost, type ContentBlockData, type ReviewConfirmAction } from '../review.shared';
import { BlogReviewConfirmModal } from './BlogReviewParts';
import {
  describeRevisionBundle,
  formatShortReviewDate,
  loadBlogForReviewDetail,
  loadRevisionBundle,
  loadStandardReviewItem,
  parseReviewDetailSegment,
  type RevisionDetailBundle,
  type StandardReviewViewData,
} from './ReviewDetailLoaders';

function ReviewErrorCard({ message }: { readonly message: string }) {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-2xs">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <AlertCircle size={22} />
      </div>
      <h1 className="mt-4 text-lg font-bold text-slate-900">Không mở được mục kiểm duyệt</h1>
      <p className="mt-2 text-sm text-slate-600">{message}</p>
      <Link
        href={APP_ROUTES.REVIEW}
        className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#8B261E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#731F18]"
      >
        Quay lại Hàng chờ duyệt
      </Link>
    </div>
  );
}

function ReviewLoadingState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-sm text-slate-500">
      <Loader2 size={24} className="animate-spin text-[#7A1F24]" />
      <span>Đang tải nội dung kiểm duyệt...</span>
    </div>
  );
}

function resolveRevisionLabels(busy: boolean, canRestoreSnapshot: boolean, version: number) {
  return {
    approveLabel: busy ? 'Đang xử lý...' : 'Duyệt & áp dụng',
    restoreLabel: !canRestoreSnapshot
      ? undefined
      : busy
        ? 'Đang khôi phục...'
        : `Khôi phục phiên bản v${version}`,
  };
}

const REVISION_STATUS_BADGES: Record<string, { text: string; cls: string }> = {
  PENDING: { text: 'Chờ duyệt', cls: 'bg-amber-100 text-amber-800' },
  APPROVED: { text: 'Đã duyệt', cls: 'bg-emerald-100 text-emerald-800' },
  REJECTED: { text: 'Cần sửa', cls: 'bg-rose-100 text-rose-800' },
  ARCHIVED: { text: 'Phiên bản cũ', cls: 'bg-slate-100 text-slate-600' },
};

function RevisionDetailPage({ id }: { readonly id: string }) {
  const router = useRouter();
  const user = useAuthSession();
  const isReviewer = Boolean(user && isReviewerRole(user.role));
  const [bundle, setBundle] = useState<RevisionDetailBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadRevisionBundle(id)
      .then((data) => alive && setBundle(data))
      .catch((err) => alive && setError(extractErrorMessage(err, 'Không tải được bản sửa.')));
    return () => {
      alive = false;
    };
  }, [id]);

  if (error && !bundle) return <ReviewErrorCard message={error} />;
  if (!bundle) return <ReviewLoadingState />;

  const meta = describeRevisionBundle(bundle);
  const rev = bundle.revision;
  const isOwn = Boolean(user?.id && rev.authorId === user.id);
  const canActOnProposal = Boolean(isReviewer && meta.isProposal && rev.status === RevisionStatus.PENDING);
  const canRestoreSnapshot = Boolean(isReviewer && !meta.isProposal);
  const actionLabels = resolveRevisionLabels(busy, canRestoreSnapshot, rev.version);

  const runAction = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      appToast.success(message);
      router.push(APP_ROUTES.REVIEW);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thực hiện được thao tác.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ContentReviewWorkspaceModal
      isOpen
      presentation="page"
      backHref={APP_ROUTES.REVIEW}
      eyebrow={meta.eyebrow}
      title={meta.title}
      subtitle={meta.subtitle}
      error={error}
      previewModel={meta.previewModel}
      diffSlot={
        <RevisionDiff
          changes={bundle.changes}
          labels={bundle.labels}
          contentType={rev.contentType}
          currentPayload={bundle.currentPayload}
          proposedPayload={rev.payload}
          beforeLabel="Bản hiện hành"
          afterLabel={meta.isProposal ? 'Bản chỉnh sửa' : `Phiên bản v${rev.version}`}
          headerTitle={`Bản hiện hành → ${meta.isProposal ? 'Bản chỉnh sửa' : `Phiên bản v${rev.version}`}`}
          statusBadge={REVISION_STATUS_BADGES[rev.status] ?? null}
        />
      }
      diffCount={meta.diffCount}
      diffNotice={meta.diffNotice}
      isPublished={!canActOnProposal}
      isOwn={isOwn}
      rejectionReason={meta.rejectionReason}
      busy={busy}
      approveLabel={actionLabels.approveLabel}
      showApprovalNote={canActOnProposal}
      restoreLabel={actionLabels.restoreLabel}
      restoreDisabled={meta.diffCount === 0}
      onClose={() => router.push(APP_ROUTES.REVIEW)}
      onApprove={
        canActOnProposal
          ? (note) => runAction(() => ContentRevisionApiService.approve(rev.id, note ?? ''), 'Đã duyệt — nội dung công khai đã cập nhật.')
          : undefined
      }
      onReject={
        canActOnProposal
          ? (reason) => runAction(() => ContentRevisionApiService.reject(rev.id, reason), 'Đã từ chối bản sửa.')
          : undefined
      }
      onRestore={
        canRestoreSnapshot
          ? () =>
              runAction(
                () => ContentRevisionApiService.restore(rev.id),
                `Đã khôi phục phiên bản v${rev.version} (bản hiện tại được lưu vào lịch sử).`,
              )
          : undefined
      }
    />
  );
}

function StandardReviewDetailPage({
  segment,
  id,
}: {
  readonly segment: Exclude<ReviewDetailRouteSegment, ReviewDetailRouteSegment.REVISION | ReviewDetailRouteSegment.BLOG>;
  readonly id: string;
}) {
  const router = useRouter();
  const access = useCmsAccess();
  const currentUserId = access.user?.id ?? null;
  const [data, setData] = useState<StandardReviewViewData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadStandardReviewItem(segment, id, currentUserId)
      .then((loaded) => alive && setData(loaded))
      .catch((err) => alive && setError(extractErrorMessage(err, 'Không tải được nội dung cần duyệt.')));
    return () => {
      alive = false;
    };
  }, [segment, id, currentUserId]);

  if (error && !data) return <ReviewErrorCard message={error} />;
  if (!data) return <ReviewLoadingState />;

  const allowedByPolicy = data.resource
    ? access.can(CmsAction.REVIEW, data.resource, data.subject)
    : true;
  const showApprove = !data.isOwn && data.canApprove && allowedByPolicy;
  const showReject = !data.isOwn && data.canReject && allowedByPolicy;

  const runAction = async (isApprove: boolean, reason?: string) => {
    setBusy(true);
    setError(null);
    try {
      await appToast.promise(isApprove ? data.approve() : data.reject(reason ?? ''), {
        loading: { title: `Đang ${isApprove ? 'duyệt' : 'từ chối'} ${data.actionLabel}...`, message: data.title },
        success: { title: `Đã ${isApprove ? 'duyệt' : 'từ chối'} ${data.actionLabel}`, message: data.title },
        error: (err) => ({ title: 'Thao tác thất bại', message: extractErrorMessage(err, 'Không thể xử lý yêu cầu.') }),
      });
      router.push(APP_ROUTES.REVIEW);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không thể xử lý yêu cầu.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ContentReviewWorkspaceModal
      isOpen
      presentation="page"
      backHref={APP_ROUTES.REVIEW}
      eyebrow={data.eyebrow}
      title={data.title}
      subtitle={data.subtitle}
      error={error}
      previewModel={data.previewModel}
      isPublished={data.isPublished}
      isOwn={data.isOwn}
      busy={busy}
      approveLabel={data.approveLabel}
      onClose={() => router.push(APP_ROUTES.REVIEW)}
      onApprove={showApprove ? () => runAction(true) : undefined}
      onReject={showReject ? (reason) => runAction(false, reason) : undefined}
    />
  );
}

function BlogReviewDetailPage({ id }: { readonly id: string }) {
  const router = useRouter();
  const [post, setPost] = useState<BlogPostItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<ReviewConfirmAction | null>(null);

  useEffect(() => {
    let alive = true;
    loadBlogForReviewDetail(id)
      .then((loaded) => alive && setPost(loaded))
      .catch((err) => alive && setError(extractErrorMessage(err, 'Không tải được bài Blog cần duyệt.')));
    return () => {
      alive = false;
    };
  }, [id]);

  if (error) return <ReviewErrorCard message={error} />;
  if (!post) return <ReviewLoadingState />;

  const reviewItem = normalizeBlogReviewPost(post);
  const metadata = extractMetadataFromBlocks(post.contentBlocks);
  const bodyHtml = renderBlogBlocksToHtml(post.contentBlocks as ContentBlockData[] | undefined);
  const isPending = post.status === ContentStatus.PENDING_REVIEW;
  const authorName = post.author?.displayName?.trim() || post.author?.username?.trim() || 'Tác giả';
  const dateLabel = formatShortReviewDate(post.publishedAt || post.updatedAt || post.createdAt);

  const handleConfirm = async (status: ContentStatus.PUBLISHED | ContentStatus.REJECTED, reason?: string) => {
    const isApprove = status === ContentStatus.PUBLISHED;
    try {
      await appToast.promise(
        BlogApiService.review(post.id, { status, rejectionReason: isApprove ? undefined : reason?.trim() || undefined }),
        {
          loading: { title: `Đang ${isApprove ? 'duyệt' : 'từ chối'} bài Blog...`, message: post.title },
          success: { title: `Đã ${isApprove ? 'duyệt' : 'từ chối'} bài Blog`, message: post.title },
          error: (err) => ({ title: 'Cập nhật thất bại', message: extractErrorMessage(err, 'Không thể cập nhật trạng thái bài.') }),
        },
      );
      setConfirmAction(null);
      router.push(APP_ROUTES.REVIEW);
    } catch {
      // Toast already notifies user
    }
  };

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white shadow-2xs">
      <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-slate-200 bg-white/95 px-5 py-3 backdrop-blur-sm">
        <div className="flex min-w-0 items-center gap-3">
          <div className="shrink-0 border-r border-slate-200 pr-3">
            <SmartBackButton fallbackHref={APP_ROUTES.REVIEW} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-violet-800">
                Duyệt bài Blog
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {STATUS_LABEL_MAP[post.status] ?? post.status}
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm font-bold text-slate-900">{post.title}</p>
          </div>
        </div>
      </header>

      <div className="px-5 py-8 sm:px-8 sm:py-10">
        <BlogArticlePreviewBody
          coverImageUrl={post.coverImageUrl}
          title={post.title}
          excerpt={post.excerpt}
          tags={metadata.tags}
          bodyHtml={bodyHtml}
          references={metadata.references}
          authorName={authorName}
          dateLabel={dateLabel}
          showEmptyReferences
        />
      </div>

      <footer className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-slate-200 bg-white/95 px-5 py-3.5 backdrop-blur-sm">
        {isPending ? (
          <>
            <p className="text-xs text-slate-500">Kiểm tra nội dung, trích dẫn và hình ảnh trước khi xuất bản.</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction({ type: ContentStatus.REJECTED, item: reviewItem })}
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100 cursor-pointer"
              >
                Từ chối
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction({ type: ContentStatus.PUBLISHED, item: reviewItem })}
                className="rounded-lg bg-[#8B261E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#731F18] cursor-pointer"
              >
                Duyệt &amp; Xuất bản
              </button>
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-500">
            Bài viết hiện ở trạng thái <strong>{STATUS_LABEL_MAP[post.status] ?? post.status}</strong>.
          </p>
        )}
      </footer>

      <BlogReviewConfirmModal
        confirmAction={confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={(_item, type, reason) => void handleConfirm(type, reason)}
      />
    </div>
  );
}

export function ReviewDetailPageView({ type, id }: { readonly type: string; readonly id: string }) {
  const segment = parseReviewDetailSegment(type);
  if (!segment || !id.trim()) {
    return <ReviewErrorCard message="Loại nội dung kiểm duyệt không hợp lệ hoặc thiếu mã định danh." />;
  }
  if (segment === ReviewDetailRouteSegment.REVISION) {
    return <RevisionDetailPage id={id} />;
  }
  if (segment === ReviewDetailRouteSegment.BLOG) {
    return <BlogReviewDetailPage id={id} />;
  }
  return <StandardReviewDetailPage segment={segment} id={id} />;
}
