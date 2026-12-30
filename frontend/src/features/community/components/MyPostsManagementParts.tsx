'use client';

import Link from 'next/link';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Loader2,
  Pencil,
  ShieldAlert,
  Trash2,
  Undo2,
} from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { formatPublishedDate } from '@/utils/common';
import { CommunityPostType, PostModerationSource, type MyManagedPost } from '../api';
import { normalizeSearchText } from '../community-content.util';

export const MY_POSTS_PAGE_SIZE = 6;

export enum MyPostsFilter {
  ALL = 'ALL',
  PENDING_REVIEW = 'PENDING_REVIEW',
  REJECTED = 'REJECTED',
  AI_HIDDEN = 'AI_HIDDEN',
  ARCHIVED = 'ARCHIVED',
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
}

export enum MyPostsTypeFilter {
  ALL = 'ALL',
  LONG_FORM = 'LONG_FORM',
  QUICK_POST = 'QUICK_POST',
}

export const TYPE_FILTER_OPTIONS: readonly { readonly key: MyPostsTypeFilter; readonly label: string }[] = [
  { key: MyPostsTypeFilter.ALL, label: 'Tất cả' },
  { key: MyPostsTypeFilter.LONG_FORM, label: 'Bài Blog' },
  { key: MyPostsTypeFilter.QUICK_POST, label: 'Thảo luận' },
];

interface StatusBadgeMeta {
  readonly label: string;
  readonly className: string;
  readonly isShield?: boolean;
}

export const FILTER_OPTIONS: readonly { readonly key: MyPostsFilter; readonly label: string }[] = [
  { key: MyPostsFilter.ALL, label: 'Tất cả' },
  { key: MyPostsFilter.PENDING_REVIEW, label: 'Chờ duyệt' },
  { key: MyPostsFilter.REJECTED, label: 'Cần sửa' },
  { key: MyPostsFilter.AI_HIDDEN, label: 'AI tạm ẩn' },
  { key: MyPostsFilter.ARCHIVED, label: 'Đã bị gỡ' },
  { key: MyPostsFilter.DRAFT, label: 'Bản nháp' },
  { key: MyPostsFilter.PUBLISHED, label: 'Đã đăng' },
];

const STATUS_BADGE_MAP: Record<Exclude<MyPostsFilter, MyPostsFilter.ALL>, StatusBadgeMeta> = {
  [MyPostsFilter.PENDING_REVIEW]: { label: 'Chờ duyệt', className: 'border-amber-300 bg-amber-50 text-amber-800' },
  [MyPostsFilter.AI_HIDDEN]: { label: 'AI tạm ẩn', className: 'border-rose-300 bg-gradient-to-r from-rose-50 to-amber-50 text-rose-900', isShield: true },
  [MyPostsFilter.ARCHIVED]: { label: 'Đã bị gỡ', className: 'border-rose-300 bg-rose-100 text-rose-900' },
  [MyPostsFilter.REJECTED]: { label: 'Cần sửa', className: 'border-rose-300 bg-rose-50 text-rose-800' },
  [MyPostsFilter.DRAFT]: { label: 'Bản nháp', className: 'border-slate-300 bg-slate-100 text-slate-700' },
  [MyPostsFilter.PUBLISHED]: { label: 'Đã đăng', className: 'border-emerald-300 bg-emerald-50 text-emerald-800' },
};

const MODERATION_NOTICE_META: Record<PostModerationSource, { readonly prefix: string; readonly boxClass: string }> = {
  [PostModerationSource.AI_SCAN]: {
    prefix: 'AI Sentinel tạm ẩn:',
    boxClass: 'border-amber-300 bg-gradient-to-r from-rose-50/80 to-amber-50 text-[#5B2314]',
  },
  [PostModerationSource.REVIEWER]: {
    prefix: 'Cần sửa theo góp ý Người duyệt:',
    boxClass: 'border-rose-200 bg-rose-50 text-[#7A1F24]',
  },
};

export function resolveBucket(post: MyManagedPost): Exclude<MyPostsFilter, MyPostsFilter.ALL> | null {
  if (post.status === ContentStatus.ARCHIVED) return MyPostsFilter.ARCHIVED;
  if (post.aiAutoHidden) return MyPostsFilter.AI_HIDDEN;
  if (post.status === ContentStatus.REJECTED) return MyPostsFilter.REJECTED;
  if (post.status === ContentStatus.PENDING_REVIEW) return MyPostsFilter.PENDING_REVIEW;
  if (post.status === ContentStatus.DRAFT) return MyPostsFilter.DRAFT;
  if (post.status === ContentStatus.PUBLISHED) return MyPostsFilter.PUBLISHED;
  return null;
}

function getPostBadge(post: MyManagedPost): StatusBadgeMeta {
  const bucket = resolveBucket(post);
  return bucket ? STATUS_BADGE_MAP[bucket] : { label: 'Lưu trữ', className: 'border-slate-300 bg-slate-100 text-slate-600' };
}

export function resolveResubmitStatus(post: MyManagedPost): ContentStatus | undefined {
  if (post.status !== ContentStatus.REJECTED && post.status !== ContentStatus.DRAFT) return undefined;
  return post.postType === CommunityPostType.LONG_FORM ? ContentStatus.PENDING_REVIEW : ContentStatus.PUBLISHED;
}

export function matchesTypeFilter(post: MyManagedPost, typeFilter: MyPostsTypeFilter): boolean {
  if (typeFilter === MyPostsTypeFilter.ALL) return true;
  if (typeFilter === MyPostsTypeFilter.LONG_FORM) return post.postType === CommunityPostType.LONG_FORM;
  return post.postType !== CommunityPostType.LONG_FORM;
}

export function matchesSearch(post: MyManagedPost, rawQuery: string): boolean {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;
  return [post.title, post.excerpt, post.moderationReason].some((field) => normalizeSearchText(field).includes(q));
}

function ModerationNoticeBox({ post }: { readonly post: MyManagedPost }) {
  if (!post.moderationReason) return null;
  const isArchived = post.status === ContentStatus.ARCHIVED;
  const source = post.moderationSource === PostModerationSource.AI_SCAN ? PostModerationSource.AI_SCAN : PostModerationSource.REVIEWER;
  const meta = isArchived
    ? { prefix: 'Quản trị viên đã gỡ bài viết:', boxClass: 'border-rose-300 bg-rose-50 text-[#7A1F24]' }
    : MODERATION_NOTICE_META[source];
  const Icon = !isArchived && source === PostModerationSource.AI_SCAN ? ShieldAlert : AlertCircle;
  return (
    <div role="alert" className={`mt-3 flex items-start gap-2 rounded-[8px] border px-3.5 py-2.5 text-[13px] leading-relaxed ${meta.boxClass}`}>
      <Icon size={15} className="mt-0.5 shrink-0" />
      <p className="min-w-0 flex-1"><strong className="font-semibold">{meta.prefix}</strong> {post.moderationReason}</p>
    </div>
  );
}

const POST_EDIT_BTN_CLASS = 'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-[#D8C8AA] bg-[#FAF5E6] px-3 text-[12.5px] font-semibold text-[#14233F] transition-colors hover:border-[#7A1F24] hover:text-[#7A1F24]';

function ManagedPostActions({ post, isLongForm, hideEdit, requiresReReview, canWithdrawToDraft, isWithdrawing, onWithdrawToDraft, onEdit, onRequestDelete }: {
  readonly post: MyManagedPost; readonly isLongForm: boolean; readonly hideEdit: boolean;
  readonly requiresReReview: boolean; readonly canWithdrawToDraft: boolean; readonly isWithdrawing: boolean;
  readonly onWithdrawToDraft?: (post: MyManagedPost) => void;
  readonly onEdit: (post: MyManagedPost) => void;
  readonly onRequestDelete: (post: MyManagedPost) => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EDE3CE] pt-3">
      {hideEdit ? null : isLongForm ? (
        <Link href={`/blog/create?edit=${encodeURIComponent(post.id)}`} title={requiresReReview ? 'Sửa bài đã đăng sẽ gửi duyệt lại' : undefined} className={POST_EDIT_BTN_CLASS}>
          <Pencil size={13} /><span>Chỉnh sửa</span>
        </Link>
      ) : (
        <button type="button" onClick={() => onEdit(post)} className={POST_EDIT_BTN_CLASS}>
          <Pencil size={13} /><span>Chỉnh sửa</span>
        </button>
      )}
      {post.status === ContentStatus.PUBLISHED ? (
        <Link href={`/blog/${encodeURIComponent(post.slug)}`} className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#D8C8AA] bg-white px-3 text-[12.5px] font-semibold text-[#14233F] transition-colors hover:border-[#8A5A19] hover:text-[#8A5A19]">
          <ExternalLink size={13} /><span>Xem bài</span>
        </Link>
      ) : isLongForm ? (
        <Link href={`/blog/preview/${encodeURIComponent(post.id)}`} className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[#D8C8AA] bg-white px-3 text-[12.5px] font-semibold text-[#14233F] transition-colors hover:border-[#8A5A19] hover:text-[#8A5A19]">
          <Eye size={13} /><span>Xem trước</span>
        </Link>
      ) : null}
      {canWithdrawToDraft ? (
        <button type="button" disabled={isWithdrawing} onClick={() => onWithdrawToDraft?.(post)} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-amber-300 bg-amber-50 px-3 text-[12.5px] font-semibold text-amber-900 transition-colors hover:border-amber-500 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60">
          {isWithdrawing ? <Loader2 size={13} className="animate-spin" /> : <Undo2 size={13} />}
          <span>Thu hồi về nháp</span>
        </button>
      ) : null}
      <button type="button" onClick={() => onRequestDelete(post)} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[6px] border border-transparent px-3 text-[12.5px] font-semibold text-[#7A1F24] transition-colors hover:border-rose-200 hover:bg-rose-50">
        <Trash2 size={13} /><span>Xóa</span>
      </button>
      {requiresReReview ? <span className="text-[12px] text-[#6E5D4B] sm:ml-auto">Sửa bài đã đăng sẽ gửi duyệt lại</span> : null}
    </div>
  );
}

export function ManagedPostCard({ post, isReviewer = false, isWithdrawing = false, onWithdrawToDraft, onEdit, onRequestDelete }: {
  readonly post: MyManagedPost; readonly isReviewer?: boolean; readonly isWithdrawing?: boolean;
  readonly onWithdrawToDraft?: (post: MyManagedPost) => void;
  readonly onEdit: (post: MyManagedPost) => void;
  readonly onRequestDelete: (post: MyManagedPost) => void;
}) {
  const badge = getPostBadge(post);
  const isLongForm = post.postType === CommunityPostType.LONG_FORM;
  const hideEdit = post.status === ContentStatus.ARCHIVED || (isLongForm && post.status === ContentStatus.PENDING_REVIEW);
  const canWithdrawToDraft = isLongForm && post.status === ContentStatus.PENDING_REVIEW && Boolean(onWithdrawToDraft);
  const typeLabel = isLongForm ? 'Bài Blog' : 'Bài thảo luận';
  const updatedText = formatPublishedDate(post.updatedAt || post.createdAt);
  const coverUrl = post.coverImageUrl?.trim() || '';
  const requiresReReview = !isReviewer && post.status === ContentStatus.PUBLISHED && isLongForm;
  return (
    <article className="rounded-[8px] border border-[#E3D6BE] bg-[#FDF9F0] p-5 transition-colors hover:border-[#D4C2A0]">
      <div className="sm:flex sm:items-start sm:gap-4">
        {coverUrl ? (
          <div className="mb-3 h-28 w-full shrink-0 overflow-hidden rounded-[8px] border border-[#E3D6BE] bg-[#FAF5E6] sm:mb-0 sm:h-24 sm:w-36">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={coverUrl} alt={post.title} loading="lazy" className="h-full w-full object-cover" />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#5C4E3C]">
            <span className="rounded-[5px] border border-[#DFD1B8] bg-[#FAF5E6] px-2 py-0.5 font-semibold text-[#14233F]">{typeLabel}</span>
            <span className={`inline-flex items-center gap-1 rounded-[5px] border px-2 py-0.5 font-semibold ${badge.className}`}>
              {badge.isShield ? <ShieldAlert size={12} /> : null}
              <span>{badge.label}</span>
            </span>
            {updatedText ? (
              <span className="inline-flex items-center gap-1 text-[#6E5D4B]"><CalendarDays size={12} /><span>Cập nhật {updatedText}</span></span>
            ) : null}
          </div>
          <h3 className="mt-2.5 text-[16px] font-bold leading-snug text-[#14233F]">{post.title}</h3>
          {post.excerpt ? <p className="mt-1 line-clamp-2 text-[13.5px] leading-relaxed text-[#5C4E3C]">{post.excerpt}</p> : null}
          <ModerationNoticeBox post={post} />
        </div>
      </div>
      <ManagedPostActions
        post={post} isLongForm={isLongForm} hideEdit={hideEdit} requiresReReview={requiresReReview}
        canWithdrawToDraft={canWithdrawToDraft} isWithdrawing={isWithdrawing}
        onWithdrawToDraft={onWithdrawToDraft} onEdit={onEdit} onRequestDelete={onRequestDelete}
      />
    </article>
  );
}

export function MyPostsPagination({ currentPage, totalPages, rangeStart, rangeEnd, totalPosts, onPageChange }: {
  readonly currentPage: number;
  readonly totalPages: number;
  readonly rangeStart: number;
  readonly rangeEnd: number;
  readonly totalPosts: number;
  readonly onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1);
  return (
    <nav aria-label="Phân trang bài viết của tôi" className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#E3D6BE] bg-[#FAF5E6] px-4 py-3">
      <p className="text-[13px] text-[#5C4E3C] tabular-nums">
        Hiển thị <strong className="font-semibold text-[#14233F]">{rangeStart}–{rangeEnd}</strong> / {totalPosts} bài viết
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-[#D8C8AA] bg-[#FDF9F0] px-2.5 text-[12.5px] font-semibold text-[#14233F] transition-colors hover:border-[#7A1F24] hover:text-[#7A1F24] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft size={14} /><span>Trước</span>
        </button>
        {pages.map((page) => {
          const isCurrent = page === currentPage;
          return (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-current={isCurrent ? 'page' : undefined}
              className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-[6px] border px-2 text-[12.5px] font-semibold tabular-nums transition-colors ${
                isCurrent ? 'border-[#7A1F24] bg-[#7A1F24] text-[#FAF5E6]' : 'border-[#E3D6BE] bg-[#FDF9F0] text-[#14233F] hover:border-[#7A1F24]'
              }`}
            >
              {page}
            </button>
          );
        })}
        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-[#D8C8AA] bg-[#FDF9F0] px-2.5 text-[12.5px] font-semibold text-[#14233F] transition-colors hover:border-[#7A1F24] hover:text-[#7A1F24] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span>Sau</span><ChevronRight size={14} />
        </button>
      </div>
    </nav>
  );
}

export function DeleteManagedPostDialog({ post, isDeleting, errorMsg, onCancel, onConfirm }: {
  readonly post: MyManagedPost | null;
  readonly isDeleting: boolean;
  readonly errorMsg: string | null;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}) {
  if (!post) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Xác nhận xóa bài viết" className="fixed inset-0 z-[75] flex items-center justify-center bg-[#1C120C]/55 p-4 backdrop-blur-xs" onClick={(e) => { if (e.target === e.currentTarget && !isDeleting) onCancel(); }}>
      <div className="w-full max-w-md rounded-xl border border-[#E3D6BE] bg-[#FAF5E6] p-6 shadow-2xl">
        <h3 className="text-[17px] font-bold text-[#14233F]">Xác nhận xóa bài viết?</h3>
        <p className="mt-2 text-[13.5px] leading-relaxed text-[#5C4E3C]">Bài viết <strong className="text-[#14233F]">&ldquo;{post.title}&rdquo;</strong> sẽ bị xóa vĩnh viễn khỏi hệ thống.</p>
        {errorMsg ? <p role="alert" className="mt-3 rounded-[6px] border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] font-medium text-[#7A1F24]">{errorMsg}</p> : null}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button type="button" disabled={isDeleting} onClick={onCancel} className="h-9 cursor-pointer rounded-[6px] border border-[#D8C8AA] bg-[#FDF9F0] px-4 text-[12.5px] font-semibold text-[#14233F] disabled:opacity-50">Hủy</button>
          <button type="button" disabled={isDeleting} onClick={onConfirm} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[6px] bg-[#7A1F24] px-4 text-[12.5px] font-semibold text-[#FAF5E6] hover:bg-[#651A1E] disabled:opacity-50">
            {isDeleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
            <span>{isDeleting ? 'Đang xóa...' : 'Xóa bài'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
