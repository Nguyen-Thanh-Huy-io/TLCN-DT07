'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { ContentStatus, KeyboardKey } from '@/constants/enums';
import { STATUS_LABEL_MAP } from '@/constants/ui-theme';
import { extractErrorMessage } from '@/services/api';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import { BlogArticlePreviewBody } from '@/features/blog/components/BlogArticlePreviewBody';
import { extractMetadataFromBlocks } from '@/features/blog/facades/useBlogCreateFacade';
import { renderBlogBlocksToHtml } from '@/features/blog/utils/blog-block.strategy';
import type { ContentBlockData } from '@/features/review/review.shared';
import { resolveBlogAuthorName } from './BlogManagementParts';

const STATUS_BADGE_CLS: Record<ContentStatus, string> = {
  [ContentStatus.PUBLISHED]: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  [ContentStatus.PENDING_REVIEW]: 'bg-amber-50 text-amber-800 border-amber-200',
  [ContentStatus.REJECTED]: 'bg-rose-50 text-rose-700 border-rose-200',
  [ContentStatus.DRAFT]: 'bg-slate-100 text-slate-600 border-slate-200',
  [ContentStatus.ARCHIVED]: 'bg-slate-100 text-slate-600 border-slate-300',
};

function formatPreviewDate(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('vi-VN');
}

export interface BlogManagementPreviewModalProps {
  readonly post: BlogPostItem | null;
  readonly onClose: () => void;
}

export function BlogManagementPreviewModal({
  post,
  onClose,
}: BlogManagementPreviewModalProps) {
  const [loadedState, setLoadedState] = useState<{
    id: string;
    detail: BlogPostItem | null;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    if (!post) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === KeyboardKey.ESCAPE) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [post, onClose]);

  useEffect(() => {
    if (!post) return undefined;
    let alive = true;
    const postId = post.id;
    BlogApiService.getForEdit(postId)
      .then((loaded) => {
        if (alive) setLoadedState({ id: postId, detail: loaded ?? null, error: null });
      })
      .catch((err) => {
        if (alive) {
          setLoadedState({
            id: postId,
            detail: null,
            error: extractErrorMessage(err, 'Không tải được toàn bộ nội dung bài Blog.'),
          });
        }
      });
    return () => {
      alive = false;
    };
  }, [post]);

  if (!post) return null;

  const hasInitialContentBlocks =
    Array.isArray(post.contentBlocks) && post.contentBlocks.length > 0;
  const isCurrentLoaded = loadedState?.id === post.id;
  const loading = !isCurrentLoaded && !hasInitialContentBlocks;
  const error = isCurrentLoaded && !hasInitialContentBlocks ? loadedState.error : null;
  const active = (isCurrentLoaded && loadedState.detail) || post;
  const metadata = extractMetadataFromBlocks(active.contentBlocks);
  const bodyHtml = renderBlogBlocksToHtml(active.contentBlocks as ContentBlockData[] | undefined);
  const authorName = resolveBlogAuthorName(active);
  const dateLabel = formatPreviewDate(active.publishedAt || active.updatedAt || active.createdAt);
  const badgeCls = STATUS_BADGE_CLS[active.status] ?? STATUS_BADGE_CLS[ContentStatus.DRAFT];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-[1px] sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Xem trước bài Blog ${active.title}`}
        className="flex h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-violet-800">
                Xem trước bài Blog
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badgeCls}`}
              >
                {STATUS_LABEL_MAP[active.status] ?? active.status}
              </span>
            </div>
            <h2 className="mt-0.5 truncate text-base font-bold text-slate-900">
              {active.title}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng khung xem trước"
              className="grid size-8 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-[#FCF9F2] px-5 py-6 sm:px-8 sm:py-8">
          {active.status === ContentStatus.ARCHIVED && active.rejectionReason && (
            <div
              role="note"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
              <p className="min-w-0 break-words">
                <span className="font-semibold">Lý do gỡ bài:</span> {active.rejectionReason}
              </p>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
            >
              {error}
            </div>
          )}
          {loading && !bodyHtml ? (
            <div className="flex flex-col items-center justify-center gap-2 py-20 text-sm text-slate-500">
              <Loader2 size={22} className="animate-spin text-[#7A1F24]" />
              <span>Đang tải nội dung bài viết...</span>
            </div>
          ) : (
            <BlogArticlePreviewBody
              coverImageUrl={active.coverImageUrl}
              title={active.title}
              excerpt={active.excerpt}
              tags={metadata.tags}
              bodyHtml={bodyHtml}
              references={metadata.references}
              authorName={authorName}
              dateLabel={dateLabel}
              showEmptyReferences
            />
          )}
        </div>
      </div>
    </div>
  );
}
