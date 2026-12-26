'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { type CommunityReferenceItem, type SharedBlogEmbed } from '../api';
import { MessageSquare, Check, Clock, MapPin, Share2, UserPlus, BookOpen, ExternalLink } from 'lucide-react';
import { getAuthorTint } from '../community-content.util';
import { UserAvatar } from '@/components/common/UserAvatar';
import { COMMUNITY_ROUTES } from '@/constants/routes';
import { buildUrlWithReturnTo } from '@/utils/navigation-state.util';

// --- PostAuthorHeader.tsx ---
export function formatVietnameseDate(iso?: string | null) {
  if (!iso) return 'Mới đăng';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Mới đăng';
  const diffMin = Math.max(1, Math.round((Date.now() - date.getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays <= 7) return `${diffDays} ngày trước`;
  return date.toLocaleDateString('vi-VN');
}

export function PostShareActionNote({
  isSharedBlog,
  isMediaPost = false,
}: {
  isSharedBlog: boolean;
  isMediaPost?: boolean;
}) {
  if (isSharedBlog) {
    return (
      <span className="text-[13px] text-[#5C4E3C]">
        đã chia sẻ một bài chuyên khảo từ <strong>HISGO Blog</strong>
      </span>
    );
  }
  if (isMediaPost) {
    return (
      <span className="text-[13px] text-[#5C4E3C]">
        đã chia sẻ <strong>tư liệu Ảnh / Video</strong>
      </span>
    );
  }
  return null;
}

export function PostTypeBadge({
  isSharedBlog,
  compact = false,
}: {
  isSharedBlog: boolean;
  compact?: boolean;
}) {
  if (!isSharedBlog) {
    return null;
  }

  const sizeCls = compact
    ? 'h-6 gap-1 rounded-[5px] px-2.5 text-[11px]'
    : 'h-7 gap-1.5 rounded-[6px] px-3 text-[12px] whitespace-nowrap';
  const iconSize = compact ? 11 : 12;

  return (
    <span className={`inline-flex items-center font-semibold bg-[#F2E5C9] text-[#6B4E16] ${sizeCls}`}>
      <Share2 size={iconSize} />
      <span>Chia sẻ bài Blog</span>
    </span>
  );
}

export interface PostAuthorHeaderProps {
  authorName: string;
  authorAvatarUrl?: string | null;
  authorProfileHref: string;
  publishedAt?: string | null;
  showFollowButton: boolean;
  isOwnPost: boolean;
  effectiveFollowed: boolean;
  followLoading: boolean;
  onToggleFollow: () => void;
  isSharedBlog: boolean;
  isMediaPost?: boolean;
  period?: string | null;
  locations?: string | null;
}

export function PostAuthorHeader({
  authorName,
  authorAvatarUrl,
  authorProfileHref,
  publishedAt,
  showFollowButton,
  isOwnPost,
  effectiveFollowed,
  followLoading,
  onToggleFollow,
  isSharedBlog,
  isMediaPost = false,
  period,
  locations,
}: PostAuthorHeaderProps) {
  const tint = getAuthorTint(authorName);

  return (
    <div className="flex flex-wrap items-start justify-between gap-3.5">
      <div className="flex items-center gap-3.5">
        <Link
          href={authorProfileHref}
          aria-label={`Xem trang cá nhân của ${authorName}`}
          className="shrink-0 rounded-full transition-opacity hover:opacity-85"
        >
          <UserAvatar
            src={authorAvatarUrl}
            name={authorName}
            alt=""
            fallbackStyle={{ backgroundColor: tint.bg, color: tint.ink }}
            className="h-11 w-11 text-[14px] font-semibold"
          />
        </Link>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={authorProfileHref}
              className="text-[15px] font-semibold text-[#14233F] hover:text-[#7A1F24]"
            >
              {authorName}
            </Link>
            {showFollowButton && !isOwnPost ? (
              <button
                type="button"
                onClick={onToggleFollow}
                disabled={followLoading}
                className={`inline-flex h-6 items-center gap-1 rounded-[5px] border px-2 text-[12px] font-semibold transition-colors ${
                  effectiveFollowed
                    ? 'border-[#D8C8AA] bg-[#F1E6D0] text-[#5C4E3C] hover:border-[#7A1F24] hover:text-[#7A1F24]'
                    : 'border-[#7A1F24]/30 bg-[#FAF5E6] text-[#7A1F24] hover:border-[#7A1F24] hover:bg-[#7A1F24] hover:text-[#FAF5E6]'
                }`}
              >
                {effectiveFollowed ? (
                  <>
                    <Check size={11} />
                    <span>Đang theo dõi</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={11} />
                    <span>Theo dõi</span>
                  </>
                )}
              </button>
            ) : null}
            <PostShareActionNote isSharedBlog={isSharedBlog} isMediaPost={isMediaPost} />
            <span className="text-[13px] text-[#5C4E3C]">·</span>
            <span suppressHydrationWarning className="text-[13px] text-[#5C4E3C]">
              {formatVietnameseDate(publishedAt)}
            </span>
          </div>

          {(period || locations) && (
            <div className="mt-1 flex flex-wrap items-center gap-3.5 text-[13px] text-[#6E5D4B]">
              {period ? (
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={13} />
                  <span>{period}</span>
                </span>
              ) : null}
              {locations ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} />
                  <span>{locations}</span>
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {isSharedBlog ? (
        <div className="flex items-center gap-2">
          <PostTypeBadge isSharedBlog />
        </div>
      ) : null}
    </div>
  );
}

// --- PostPreviewCommentBox.tsx ---
export interface PostPreviewCommentBoxProps {
  previewComment: {
    id: string;
    authorName: string;
    authorAvatarUrl?: string | null;
    content: string;
    createdAt: string;
  };
  commentCount: number;
  onOpenComments: () => void;
}

export function PostPreviewCommentBox({
  previewComment,
  commentCount,
  onOpenComments,
}: PostPreviewCommentBoxProps) {
  const tint = getAuthorTint(previewComment.authorName);

  return (
    <div className="mt-4 rounded-[8px] border border-[#E5DAC4] bg-[#F5EDE0] px-4 py-3 text-[13px] text-[#4A3F33]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <UserAvatar
              src={previewComment.authorAvatarUrl}
              name={previewComment.authorName}
              alt=""
              fallbackStyle={{ backgroundColor: tint.bg, color: tint.ink }}
              className="h-6 w-6 text-[10px] font-bold"
            />
            <span className="font-semibold text-[#14233F]">
              {previewComment.authorName}
            </span>
            <span suppressHydrationWarning className="text-[12px] text-[#5C4E3C]">
              · {formatVietnameseDate(previewComment.createdAt)}
            </span>
          </div>
          <p className="mt-1.5 line-clamp-2 pl-8 text-[13.5px] leading-relaxed text-[#3A3026]">
            {previewComment.content}
          </p>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between rounded-[6px] bg-[#EFE4CF] px-3 py-1.5 pl-8">
        <button
          type="button"
          onClick={onOpenComments}
          className="inline-flex items-center gap-1.5 font-semibold text-[#7A1F24] transition-colors hover:text-[#14233F] hover:underline"
        >
          <MessageSquare size={13} />
          <span>
            {commentCount > 1
              ? `Xem tất cả ${commentCount} bình luận`
              : 'Xem chi tiết & phản hồi'}
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenComments}
          className="font-medium text-[#6E5D4B] hover:text-[#14233F] hover:underline"
        >
          Viết bình luận
        </button>
      </div>
    </div>
  );
}

// --- PostQuestionContent.tsx ---
export interface PostQuestionContentProps {
  title: string;
  isDirectLongForm: boolean;
  summaryText: string;
  expandedText: boolean;
  paragraphs: string[];
  fullParagraphText: string;
  hasMoreContent: boolean;
  onExpandContent: () => void;
}

export function PostQuestionContent({
  title,
  isDirectLongForm,
  summaryText,
  expandedText,
  paragraphs,
  fullParagraphText,
  hasMoreContent,
  onExpandContent,
}: PostQuestionContentProps) {
  if (isDirectLongForm) {
    return (
      <p className="mt-3.5 text-[15px] leading-relaxed text-[#4A3F33]">
        Mời cộng đồng cùng đọc và thảo luận bài chuyên khảo lịch sử được xuất bản trên chuyên trang Blog của HISGO:
      </p>
    );
  }

  return (
    <div className="mt-4">
      <h3 className="text-[19px] font-bold leading-snug text-[#14233F] md:text-[21px]">
        {title}
      </h3>

      {summaryText && summaryText !== title ? (
        <div className="mt-2.5 max-w-[85ch] space-y-3 text-[15px] leading-[1.7] text-[#4A3F33]">
          {expandedText && fullParagraphText ? (
            paragraphs.map((p, idx) => <p key={idx}>{p}</p>)
          ) : (
            <p className="line-clamp-4">{summaryText}</p>
          )}
        </div>
      ) : null}

      {hasMoreContent ? (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={onExpandContent}
            className="text-[13px] font-semibold text-[#7A1F24] hover:text-[#14233F]"
          >
            {expandedText ? 'Thu gọn nội dung' : 'Xem thêm nội dung câu hỏi'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

// --- PostReferencesAndTags.tsx ---
export interface PostReferencesAndTagsProps {
  references: CommunityReferenceItem[];
  tags: string[];
  activeTag?: string | null;
  onSelectTag?: (tag: string) => void;
}

export function PostReferencesAndTags({
  references,
  tags,
  activeTag,
  onSelectTag,
}: PostReferencesAndTagsProps) {
  return (
    <>
      {references.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-[8px] border border-[#E2D5BC] bg-[#F2E8D5] px-4 py-2.5 text-[13px] text-[#4A3F33]">
          <span className="font-semibold text-[#8A5A19]">Sử liệu đối chiếu:</span>
          {references.map((ref, idx) => {
            const label = ref.source ? `${ref.title} (${ref.source})` : ref.title;
            return (
              <span key={`${ref.title}-${idx}`} className="inline-flex items-center gap-1.5">
                {idx > 0 && <span className="text-[#8A7963]">·</span>}
                {ref.href ? (
                  <Link
                    href={ref.href}
                    className="inline-flex items-center gap-1 font-semibold text-[#7A1F24] underline-offset-2 hover:underline"
                  >
                    <span>{label}</span>
                    <ExternalLink size={12} className="shrink-0" />
                  </Link>
                ) : (
                  <span>{label}</span>
                )}
              </span>
            );
          })}
        </div>
      ) : null}

      {tags.length > 0 ? (
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          {tags.map((tag) => {
            const isSelected = activeTag?.toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectTag?.(tag)}
                className={`h-7 rounded-[6px] border px-2.5 text-[13px] font-medium transition-colors ${
                  isSelected
                    ? 'border-[#7A1F24] bg-[#7A1F24] text-[#FAF5E6]'
                    : 'border-[#E2D5BC] bg-[#F3EAD8] text-[#5C4E3C] hover:border-[#8A5A19] hover:text-[#14233F]'
                }`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      ) : null}
    </>
  );
}

// --- PostSharedBlogCard.tsx ---
export interface PostSharedBlogCardProps {
  sharedBlog: SharedBlogEmbed;
  authorName: string;
  onTrackView: () => void;
  priorityLcp?: boolean;
}

export function PostSharedBlogCard({
  sharedBlog,
  authorName,
  onTrackView,
  priorityLcp = false,
}: PostSharedBlogCardProps) {
  const [sharedImgError, setSharedImgError] = useState(false);

  const sharedCoverImage =
    !sharedImgError &&
    sharedBlog.coverImageUrl &&
    !sharedBlog.coverImageUrl.includes('cld-sample-6.jpg')
      ? sharedBlog.coverImageUrl
      : null;

  return (
    <Link
      href={buildUrlWithReturnTo(`/blog/${sharedBlog.slug}`, COMMUNITY_ROUTES.FEED)}
      onClick={onTrackView}
      className="group mt-4 block overflow-hidden rounded-[10px] border border-[#D8C8AA] bg-[#F4ECDA] transition-colors hover:border-[#8A5A19]"
    >
      {sharedCoverImage ? (
        <div className="relative aspect-[16/8.5] max-h-[340px] w-full overflow-hidden bg-[#EADBC0]">
          <Image
            src={sharedCoverImage}
            alt={sharedBlog.title}
            fill
            sizes="(max-width: 768px) 100vw, 800px"
            loading={priorityLcp ? 'eager' : undefined}
            unoptimized
            onError={() => setSharedImgError(true)}
            className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
          <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-[5px] bg-[#14233F]/85 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#FAF5E6]">
            <BookOpen size={12} />
            <span>HISGO BLOG</span>
          </span>
        </div>
      ) : (
        <div className="relative flex h-36 w-full items-center justify-between overflow-hidden bg-[#2C1E16] px-6 py-5 text-[#FAF5E6]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#FAF5E6]">
              <BookOpen size={12} />
              <span>HISGO BLOG · CHUYÊN KHẢO LỊCH SỬ</span>
            </span>
            <p className="mt-2 line-clamp-1 text-[15px] font-medium text-[#F5EEDC]/90">
              Tác giả: {sharedBlog.authorName || authorName}
            </p>
          </div>
          <ExternalLink
            size={24}
            className="shrink-0 opacity-75 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </div>
      )}

      <div className="p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8A5A19]">
          <span>
            HISGO.VN/BLOG · {sharedBlog.authorName ? `TÁC GIẢ: ${sharedBlog.authorName}` : 'CHUYÊN KHẢO'}
          </span>
          <span className="inline-flex items-center gap-1 text-[#7A1F24] group-hover:underline">
            <span>Đọc toàn văn trên Blog</span>
            <ExternalLink size={12} />
          </span>
        </div>

        <h4 className="mt-1.5 text-[18px] font-bold leading-snug text-[#14233F] transition-colors group-hover:text-[#7A1F24] md:text-[20px]">
          {sharedBlog.title}
        </h4>

        {sharedBlog.excerpt ? (
          <p className="mt-1.5 line-clamp-2 text-[14px] leading-relaxed text-[#5C4E3C]">
            {sharedBlog.excerpt}
          </p>
        ) : null}
      </div>
    </Link>
  );
}

export function PostCardSkeletonList({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-5" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-[8px] border border-[#E5DAC4] bg-[#FDF9F0] p-6 md:p-8"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-[#EFE5D2]" />
            <div className="h-4 w-40 rounded-[4px] bg-[#EFE5D2]" />
          </div>
          <div className="mt-4 h-6 w-3/4 rounded-[4px] bg-[#EFE5D2]" />
          <div className="mt-3 h-4 w-full rounded-[4px] bg-[#F5EDE0]" />
          <div className="mt-2 h-4 w-2/3 rounded-[4px] bg-[#F5EDE0]" />
        </div>
      ))}
    </div>
  );
}
