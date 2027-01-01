'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Archive, Eye, FileText, RefreshCw, RotateCcw, Search, Star, Trash2 } from 'lucide-react';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { ContentStatus } from '@/constants/enums';
import type { BlogPostItem } from '@/services/entities/dashboard.service';

export const BLOG_MANAGE_PAGE_SIZE = 12;
export const BLOG_DELETE_REASON_MAX_LENGTH = 500;

export type BlogManagementStatusTab = ContentStatus.PUBLISHED | ContentStatus.ARCHIVED;

const BLOG_STATUS_TABS: ReadonlyArray<{ readonly value: BlogManagementStatusTab; readonly label: string }> = [
  { value: ContentStatus.PUBLISHED, label: 'Đã xuất bản' },
  { value: ContentStatus.ARCHIVED, label: 'Đã gỡ' },
];

const BLOG_STATUS_BADGE: Record<ContentStatus, { readonly label: string; readonly className: string }> = {
  [ContentStatus.PUBLISHED]: { label: 'Đã xuất bản', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  [ContentStatus.PENDING_REVIEW]: { label: 'Chờ duyệt', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  [ContentStatus.REJECTED]: { label: 'Cần sửa', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  [ContentStatus.DRAFT]: { label: 'Bản nháp', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  [ContentStatus.ARCHIVED]: { label: 'Đã gỡ', className: 'bg-slate-100 text-slate-600 border-slate-300' },
};

export function resolveBlogAuthorName(post: BlogPostItem): string {
  return post.author?.displayName?.trim() || post.author?.username?.trim() || 'Ẩn danh';
}

export interface BlogManagementToolbarProps {
  readonly search: string;
  readonly onSearchChange: (value: string) => void;
  readonly statusFilter: BlogManagementStatusTab;
  readonly onStatusFilterChange: (value: BlogManagementStatusTab) => void;
  readonly featuredOnly: boolean;
  readonly onToggleFeaturedOnly: () => void;
  readonly loading: boolean;
  readonly onRefresh: () => void;
}

export function BlogManagementToolbar({
  search, onSearchChange, statusFilter, onStatusFilterChange,
  featuredOnly, onToggleFeaturedOnly, loading, onRefresh,
}: BlogManagementToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="flex flex-1 min-w-0 flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Tìm theo tiêu đề, slug hoặc tác giả..."
            aria-label="Tìm kiếm bài Blog"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-slate-400"
          />
        </div>
        <div
          role="tablist"
          aria-label="Lọc theo trạng thái"
          className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
        >
          {BLOG_STATUS_TABS.map((tab) => {
            const isActive = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onStatusFilterChange(tab.value)}
                className={`inline-flex h-full items-center rounded-md px-3 text-sm font-medium transition cursor-pointer ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {statusFilter === ContentStatus.PUBLISHED && (
          <button
            type="button"
            aria-pressed={featuredOnly}
            onClick={onToggleFeaturedOnly}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition cursor-pointer ${
              featuredOnly
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Star size={14} className={featuredOnly ? 'fill-amber-500 text-amber-500' : 'text-slate-400'} />
            <span>Chỉ bài nổi bật</span>
          </button>
        )}
      </div>
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Làm mới</span>
        </button>
      </div>
    </div>
  );
}

export interface BlogManagementRowProps {
  readonly post: BlogPostItem;
  readonly currentUserId?: string | null;
  readonly isTogglingFeature: boolean;
  readonly isRepublishing: boolean;
  readonly onToggleFeatured: (post: BlogPostItem) => void;
  readonly onPreview: (post: BlogPostItem) => void;
  readonly onRepublish: (post: BlogPostItem) => void;
  readonly onRequestDelete: (post: BlogPostItem) => void;
}

export function BlogManagementRow({
  post,
  currentUserId,
  isTogglingFeature,
  isRepublishing,
  onToggleFeatured,
  onPreview,
  onRepublish,
  onRequestDelete,
}: BlogManagementRowProps) {
  const statusMeta = BLOG_STATUS_BADGE[post.status] ?? BLOG_STATUS_BADGE[ContentStatus.DRAFT];
  const isPublished = post.status === ContentStatus.PUBLISHED;
  const isArchived = post.status === ContentStatus.ARCHIVED;
  const isSoftRemove = post.author?.id !== currentUserId && !isArchived;
  const authorName = resolveBlogAuthorName(post);
  const updatedLabel = post.updatedAt ? new Date(post.updatedAt).toLocaleDateString('vi-VN') : '—';

  return (
    <tr className="border-b border-slate-100 last:border-b-0 transition-colors hover:bg-slate-50/70">
      <td className="px-4 py-3 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
            {post.coverImageUrl ? (
              <Image src={resolveBackendAssetUrl(post.coverImageUrl)} alt={post.title} fill unoptimized sizes="64px" className="object-cover" />
            ) : (
              <FileText size={16} className="text-slate-400" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => onPreview(post)}
                title={post.title}
                className="cursor-pointer truncate text-left text-sm font-semibold text-slate-900 hover:text-[#8B261E] hover:underline"
              >
                {post.title}
              </button>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">Cập nhật {updatedLabel}</p>
            {isArchived && post.rejectionReason && (
              <p
                className="mt-0.5 truncate text-xs text-amber-700"
                title={`Lý do gỡ: ${post.rejectionReason}`}
              >
                Lý do gỡ: {post.rejectionReason}
              </p>
            )}
          </div>
        </div>
      </td>
      <td className="w-36 px-3 py-3 text-sm text-slate-700">
        <span className="block truncate" title={authorName}>{authorName}</span>
      </td>
      <td className="w-28 px-3 py-3 whitespace-nowrap">
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.className}`}>
          {statusMeta.label}
        </span>
      </td>
      <td className="w-60 px-3 py-3 text-right whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-1.5">
          {isPublished && (
            <button
              type="button"
              disabled={isTogglingFeature}
              aria-pressed={post.isFeatured}
              aria-label={post.isFeatured ? `Bỏ nổi bật bài ${post.title}` : `Đánh dấu nổi bật bài ${post.title}`}
              title={post.isFeatured ? 'Bỏ nổi bật' : 'Đánh dấu nổi bật'}
              onClick={() => onToggleFeatured(post)}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition cursor-pointer disabled:opacity-50 ${
                post.isFeatured
                  ? 'border-amber-300 bg-amber-50 text-amber-600 hover:bg-amber-100'
                  : 'border-slate-200 bg-white text-slate-400 hover:border-amber-200 hover:text-amber-600'
              }`}
            >
              <Star size={14} className={post.isFeatured ? 'fill-amber-500 text-amber-500' : ''} />
            </button>
          )}
          <button
            type="button"
            onClick={() => onPreview(post)}
            aria-label={`Xem bài viết ${post.title}`}
            title="Xem bài viết"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <Eye size={14} />
          </button>
          {isArchived && (
            <button
              type="button"
              disabled={isRepublishing}
              onClick={() => onRepublish(post)}
              aria-label={`Xuất bản lại ${post.title}`}
              title="Xuất bản lại bài viết"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw size={13} className={isRepublishing ? 'animate-spin' : ''} />
              <span>Xuất bản lại</span>
            </button>
          )}
          {isSoftRemove ? (
            <button
              type="button"
              onClick={() => onRequestDelete(post)}
              aria-label={`Gỡ bài ${post.title}`}
              title="Gỡ bài viết"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 cursor-pointer"
            >
              <Archive size={13} />
              <span>Gỡ bài</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(post)}
              aria-label={`Xóa ${post.title}`}
              title="Xóa bài viết"
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 size={13} />
              <span>Xóa</span>
            </button>
          )}
        </div>
      </td>
    </tr>
  );
}

export interface BlogDeleteReasonModalProps {
  readonly target: BlogPostItem | null;
  readonly onClose: () => void;
  readonly onConfirm: (target: BlogPostItem, reason: string) => void;
}

export function BlogDeleteReasonModal({ target, onClose, onConfirm }: BlogDeleteReasonModalProps) {
  const [reason, setReason] = useState('');
  if (!target) return null;
  const trimmedReason = reason.trim();
  const handleClose = () => {
    setReason('');
    onClose();
  };
  const handleConfirm = () => {
    if (!trimmedReason) return;
    onConfirm(target, trimmedReason);
    setReason('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={handleClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="blog-delete-reason-title"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="blog-delete-reason-title" className="text-lg font-bold text-slate-900">Gỡ bài viết</h2>
        <p className="mt-2 text-sm text-slate-600">
          Bài viết <strong>&ldquo;{target.title}&rdquo;</strong> của <strong>{resolveBlogAuthorName(target)}</strong> sẽ chuyển sang trạng thái <strong>Đã gỡ</strong> và tác giả sẽ nhận thông báo kèm lý do.
        </p>
        <div className="mt-4">
          <label htmlFor="blog-delete-reason" className="block text-sm font-semibold text-slate-800">
            Lý do gỡ bài <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="blog-delete-reason"
            rows={3}
            maxLength={BLOG_DELETE_REASON_MAX_LENGTH}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Ví dụ: vi phạm quy định cộng đồng, nội dung sao chép..."
            className="mt-1.5 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-400 focus:bg-white"
          />
          <p className="mt-1 text-right text-[11px] text-slate-400 tabular-nums">{reason.length}/{BLOG_DELETE_REASON_MAX_LENGTH}</p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={handleClose} className="secondary-button">Hủy bỏ</button>
          <button
            type="button"
            disabled={!trimmedReason}
            onClick={handleConfirm}
            className="danger-button disabled:cursor-not-allowed disabled:opacity-50"
          >
            Xác nhận gỡ bài
          </button>
        </div>
      </div>
    </div>
  );
}
