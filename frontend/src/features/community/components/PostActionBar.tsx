'use client';

import { useState } from 'react';
import { CommunityApi, extractCommunityContent, extractErrorMessage, type CommunityPost } from '../api';
import { useRouter } from 'next/navigation';
import { Bookmark, Eye, Flag, Heart, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { canDeleteCommunityPost, canEditCommunityPost } from '../community-content.util';
import { appToast } from '@/components/common/AppToastHost';
import { ReportDialog } from './PostSummaryPane';
import { CommunityPostMediaGallery } from './CommunityPostMediaGallery';
import { EditPostModal } from './EditPostModal';
import { PostCommentModal } from './PostCommentModal';
import { PostAuthorHeader, PostPreviewCommentBox, PostQuestionContent, PostReferencesAndTags, PostSharedBlogCard } from './PostCardParts';

// --- PostActionBar.tsx ---
export const DEFAULT_ACTION_BUTTON_STYLE =
  'border-[#E2D5BC] bg-[#FAF5E6] text-[#4A3F33] hover:border-[#8A5A19] hover:text-[#14233F]';

function DeletePostConfirmDialog({
  isOpen,
  postTitle,
  isDeleting,
  errorMsg,
  onCancel,
  onConfirm,
}: {
  readonly isOpen: boolean;
  readonly postTitle: string;
  readonly isDeleting: boolean;
  readonly errorMsg: string | null;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}) {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-post-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onCancel();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-[#7A1F24]">
            <Trash2 size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h3
              id="delete-post-dialog-title"
              className="font-serif text-lg font-bold text-[#14233F]"
            >
              Xác nhận gỡ bài viết?
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[#5C4E3C]">
              Bài viết <strong className="text-[#14233F]">&ldquo;{postTitle}&rdquo;</strong> sẽ bị gỡ khỏi bảng tin Cộng đồng và không thể khôi phục trực tiếp.
            </p>
          </div>
        </div>

        {errorMsg ? (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-[#7A1F24]"
          >
            {errorMsg}
          </p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onCancel}
            className="min-h-[40px] cursor-pointer rounded-xl border border-[#D8C8AA] bg-[#FAF5E6] px-4 py-2 text-xs font-bold text-[#4A3F33] transition hover:bg-[#F1E6D0] disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="min-h-[40px] cursor-pointer rounded-xl bg-[#7A1F24] px-4 py-2 text-xs font-bold text-[#FFF8EC] shadow-xs transition hover:bg-[#5E161A] disabled:opacity-50"
          >
            {isDeleting ? 'Đang gỡ bài...' : 'Xác nhận gỡ bài'}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface PostActionBarProps {
  postId: string;
  postTitle: string;
  likeCount: number;
  commentCount: number;
  viewCount: number;
  likedByMe?: boolean;
  bookmarkedByMe?: boolean;
  commentsOpen: boolean;
  onToggleComments: () => void;
  onLikeUpdate?: (postId: string, liked: boolean, likeCount: number) => void;
  onBookmarkUpdate?: (postId: string, bookmarked: boolean) => void;
  canEdit?: boolean;
  onRequestEdit?: () => void;
  canDelete?: boolean;
  onRequestDelete?: () => void;
}

export function PostActionBar({
  postId,
  postTitle,
  likeCount: initialLikeCount,
  commentCount,
  viewCount,
  likedByMe = false,
  bookmarkedByMe = false,
  commentsOpen,
  onToggleComments,
  onLikeUpdate,
  onBookmarkUpdate,
  canEdit = false,
  onRequestEdit,
  canDelete = false,
  onRequestDelete,
}: PostActionBarProps) {
  const router = useRouter();
  const user = useAuthSession();
  const [liked, setLiked] = useState(Boolean(likedByMe));
  const [likes, setLikes] = useState(Math.max(0, initialLikeCount));
  const [bookmarked, setBookmarked] = useState(Boolean(bookmarkedByMe));
  const [isLiking, setIsLiking] = useState(false);
  const [isBookmarking, setIsBookmarking] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reported, setReported] = useState(false);

  const [prevProps, setPrevProps] = useState({
    likeCount: initialLikeCount,
    likedByMe,
    bookmarkedByMe,
  });

  if (
    initialLikeCount !== prevProps.likeCount ||
    likedByMe !== prevProps.likedByMe ||
    bookmarkedByMe !== prevProps.bookmarkedByMe
  ) {
    setPrevProps({
      likeCount: initialLikeCount,
      likedByMe,
      bookmarkedByMe,
    });
    setLikes(Math.max(0, initialLikeCount));
    setLiked(Boolean(likedByMe));
    setBookmarked(Boolean(bookmarkedByMe));
  }

  const requireAuth = () => {
    if (!user?.id) {
      router.push('/login?redirect=/cong-dong');
      return false;
    }
    return true;
  };

  const handleToggleLike = async () => {
    if (!requireAuth() || isLiking) return;

    const prevLiked = liked;
    const prevLikes = likes;
    const nextLiked = !prevLiked;
    const nextLikes = Math.max(0, prevLikes + (nextLiked ? 1 : -1));

    setLiked(nextLiked);
    setLikes(nextLikes);
    onLikeUpdate?.(postId, nextLiked, nextLikes);

    if (postId.startsWith('seed-post-')) return;

    setIsLiking(true);
    try {
      const res = await CommunityApi.toggleLike(postId);
      setLiked(res.liked);
      setLikes(res.likeCount);
      onLikeUpdate?.(postId, res.liked, res.likeCount);
    } catch {
      setLiked(prevLiked);
      setLikes(prevLikes);
      onLikeUpdate?.(postId, prevLiked, prevLikes);
    } finally {
      setIsLiking(false);
    }
  };

  const handleToggleBookmark = async () => {
    if (!requireAuth() || isBookmarking) return;

    const prevBookmarked = bookmarked;
    const nextBookmarked = !prevBookmarked;

    setBookmarked(nextBookmarked);
    onBookmarkUpdate?.(postId, nextBookmarked);

    if (postId.startsWith('seed-post-')) return;

    setIsBookmarking(true);
    try {
      const res = await CommunityApi.toggleBookmark(postId);
      setBookmarked(res.bookmarked);
      onBookmarkUpdate?.(postId, res.bookmarked);
    } catch {
      setBookmarked(prevBookmarked);
      onBookmarkUpdate?.(postId, prevBookmarked);
    } finally {
      setIsBookmarking(false);
    }
  };

  const handleOpenReport = () => {
    if (!requireAuth()) return;
    setReportOpen(true);
  };

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFE5D2] pt-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleLike}
            aria-pressed={liked}
            className={`inline-flex h-9 items-center gap-2 rounded-[6px] border px-3.5 text-[14px] font-medium transition-colors ${
              liked
                ? 'border-[#7A1F24] bg-[#F9E8E6] text-[#7A1F24]'
                : DEFAULT_ACTION_BUTTON_STYLE
            }`}
          >
            <Heart size={15} className={liked ? 'fill-[#7A1F24] text-[#7A1F24]' : ''} />
            <span>Thích</span>
            <span className="tabular-nums font-semibold">{likes.toLocaleString('vi-VN')}</span>
          </button>

          <button
            type="button"
            onClick={onToggleComments}
            aria-expanded={commentsOpen}
            className={`inline-flex h-9 items-center gap-2 rounded-[6px] border px-3.5 text-[14px] font-medium transition-colors ${
              commentsOpen
                ? 'border-[#14233F] bg-[#14233F] text-[#FAF5E6]'
                : DEFAULT_ACTION_BUTTON_STYLE
            }`}
          >
            <MessageSquare size={15} />
            <span>Thảo luận</span>
            <span className="tabular-nums font-semibold">{commentCount.toLocaleString('vi-VN')}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-pressed={bookmarked}
            className={`inline-flex h-9 items-center gap-2 rounded-[6px] border px-3.5 text-[14px] font-medium transition-colors ${
              bookmarked
                ? 'border-[#8A5A19] bg-[#F2E5C9] text-[#6B4E16]'
                : DEFAULT_ACTION_BUTTON_STYLE
            }`}
          >
            <Bookmark size={15} className={bookmarked ? 'fill-[#6B4E16] text-[#6B4E16]' : ''} />
            <span>{bookmarked ? 'Đã lưu' : 'Lưu bài'}</span>
          </button>
        </div>

        <div className="flex items-center gap-3.5">
          <span
            className="inline-flex items-center gap-1.5 text-[13px] text-[#6E5D4B] tabular-nums"
            title="Lượt đọc bài viết"
          >
            <Eye size={15} />
            <span>{viewCount.toLocaleString('vi-VN')} lượt xem</span>
          </span>

          {canEdit && onRequestEdit ? (
            <button
              type="button"
              onClick={onRequestEdit}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[6px] border border-transparent px-3 text-[13px] font-semibold text-[#5C4E3C] transition-colors hover:border-[#D8C8AA] hover:bg-[#F3EAD8] hover:text-[#7A1F24]"
            >
              <Pencil size={14} />
              <span>Sửa bài</span>
            </button>
          ) : null}

          {canDelete && onRequestDelete ? (
            <button
              type="button"
              onClick={onRequestDelete}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[6px] border border-transparent px-3 text-[13px] font-semibold text-[#7A1F24] transition-colors hover:border-[#7A1F24]/30 hover:bg-[#F9E8E6]"
            >
              <Trash2 size={14} />
              <span>Gỡ bài</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={handleOpenReport}
            disabled={reported}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-transparent px-3 text-[13px] font-medium text-[#6E5D4B] transition-colors hover:border-[#E2D5BC] hover:bg-[#F3EAD8] hover:text-[#7A1F24] disabled:opacity-60"
          >
            <Flag size={14} />
            <span>{reported ? 'Đã báo cáo' : 'Báo cáo'}</span>
          </button>
        </div>
      </div>

      <ReportDialog
        postId={postId}
        postTitle={postTitle}
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        onReported={() => setReported(true)}
      />
    </>
  );
}

// === Merged from PostCard.tsx ===
export interface PostCardProps {
  post: CommunityPost;
  activeTag?: string | null;
  onSelectTag?: (tag: string) => void;
  onLikeUpdate?: (postId: string, liked: boolean, likeCount: number) => void;
  onBookmarkUpdate?: (postId: string, bookmarked: boolean) => void;
  isFollowedAuthor?: boolean;
  isOwnPost?: boolean;
  showFollowButton?: boolean;
  priorityLcp?: boolean;
  onFollowUpdate?: (authorIdentifier: string, following: boolean, followerCount?: number) => void;
  onPostUpdated?: (updated: CommunityPost) => void;
  onPostDeleted?: (postId: string) => void;
}

export function PostCard({
  post,
  activeTag,
  onSelectTag,
  onLikeUpdate,
  onBookmarkUpdate,
  isFollowedAuthor,
  isOwnPost = false,
  showFollowButton = true,
  priorityLcp = false,
  onFollowUpdate,
  onPostUpdated,
  onPostDeleted,
}: PostCardProps) {
  const user = useAuthSession();
  const [editedPost, setEditedPost] = useState<CommunityPost | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [expandedText, setExpandedText] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [viewTracked, setViewTracked] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isRemoved, setIsRemoved] = useState(false);

  const activePost = editedPost && editedPost.id === post.id ? editedPost : post;
  const effectiveIsOwnPost = isOwnPost || Boolean(user?.id && activePost.author?.id === user.id);
  const canEditPost = canEditCommunityPost(
    effectiveIsOwnPost,
    activePost.createdAt || activePost.publishedAt,
  );
  const canDeletePost = canDeleteCommunityPost(user, activePost.author, effectiveIsOwnPost);

  const [localCommentCount, setLocalCommentCount] = useState(post.commentCount);
  const [localPreviewComment, setLocalPreviewComment] = useState<{
    id: string;
    authorName: string;
    content: string;
    createdAt: string;
  } | null>(() => post.previewComment || null);

  const authorName = activePost.author?.username || 'Thành viên HISGO';
  const parsed = extractCommunityContent(activePost);
  const sharedBlog = parsed.sharedBlog ?? null;

  const galleryImages = !sharedBlog
    ? parsed.images.length > 0
      ? parsed.images
      : activePost.coverImageUrl
        ? [{ url: activePost.coverImageUrl, caption: null }]
        : []
    : [];
  const postVideos = !sharedBlog ? parsed.videos : [];
  const isMediaPost = Boolean(!sharedBlog && (galleryImages.length > 0 || postVideos.length > 0));

  const fullParagraphText = parsed.paragraphs.join('\n\n');
  const summaryText = activePost.excerpt || parsed.paragraphs[0] || '';
  const hasMoreContent = fullParagraphText.length > summaryText.length + 40;

  const trackViewOnce = () => {
    if (viewTracked) return;
    setViewTracked(true);
    void CommunityApi.incrementView(post.id);
  };

  const handleToggleComments = () => {
    trackViewOnce();
    setCommentsOpen((prev) => !prev);
  };

  const handleExpandContent = () => {
    trackViewOnce();
    setExpandedText((prev) => !prev);
  };

  const authorProfileHref = `/cong-dong/thanh-vien/${encodeURIComponent(authorName)}`;
  const effectiveFollowed = isFollowedAuthor ?? Boolean(post.author?.followedByMe);

  const handleToggleFollowAuthor = async () => {
    if (followLoading || isOwnPost) return;
    const identifier = post.author?.id || authorName;
    const nextState = !effectiveFollowed;
    onFollowUpdate?.(identifier, nextState);
    setFollowLoading(true);
    try {
      const res = await CommunityApi.toggleFollow(identifier);
      onFollowUpdate?.(identifier, res.following, res.followerCount);
    } catch {
      onFollowUpdate?.(identifier, !nextState);
    } finally {
      setFollowLoading(false);
    }
  };

  const handleConfirmDeletePost = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await CommunityApi.deletePost(post.id);
      setDeleteDialogOpen(false);
      setIsRemoved(true);
      onPostDeleted?.(post.id);
      appToast.success(
        'Đã gỡ bài viết',
        `Bài viết "${post.title}" đã được gỡ khỏi Cộng đồng.`,
      );
    } catch (err) {
      setDeleteError(extractErrorMessage(err, 'Không thể gỡ bài viết. Vui lòng thử lại.'));
    } finally {
      setIsDeleting(false);
    }
  };

  if (isRemoved) return null;

  return (
    <article className="rounded-[8px] border border-[#E5DAC4] bg-[#FDF9F0] p-6 transition-colors hover:border-[#D8C8AA] md:p-8">
      <PostAuthorHeader authorName={authorName} authorAvatarUrl={activePost.author?.avatarUrl} authorProfileHref={authorProfileHref} publishedAt={post.publishedAt || post.createdAt} showFollowButton={showFollowButton} isOwnPost={effectiveIsOwnPost} effectiveFollowed={effectiveFollowed} followLoading={followLoading} onToggleFollow={() => void handleToggleFollowAuthor()} isSharedBlog={Boolean(sharedBlog)} isMediaPost={isMediaPost} period={parsed.period} locations={parsed.locations} />

      <PostQuestionContent title={activePost.title} isDirectLongForm={false} summaryText={summaryText} expandedText={expandedText} paragraphs={parsed.paragraphs} fullParagraphText={fullParagraphText} hasMoreContent={hasMoreContent} onExpandContent={handleExpandContent} />

      {sharedBlog ? <PostSharedBlogCard sharedBlog={sharedBlog} authorName={authorName} onTrackView={trackViewOnce} priorityLcp={priorityLcp} /> : null}

      <CommunityPostMediaGallery images={galleryImages} videos={postVideos} postTitle={activePost.title} priorityLcp={priorityLcp} />

      <PostReferencesAndTags references={parsed.references} tags={parsed.tags} activeTag={activeTag} onSelectTag={onSelectTag} />

      <PostActionBar postId={activePost.id} postTitle={activePost.title} likeCount={activePost.likeCount} commentCount={localCommentCount} viewCount={activePost.viewCount} likedByMe={activePost.likedByMe} bookmarkedByMe={activePost.bookmarkedByMe} commentsOpen={commentsOpen} onToggleComments={handleToggleComments} onLikeUpdate={onLikeUpdate} onBookmarkUpdate={onBookmarkUpdate} canEdit={canEditPost} onRequestEdit={() => setEditDialogOpen(true)} canDelete={canDeletePost} onRequestDelete={() => { setDeleteError(null); setDeleteDialogOpen(true); }} />

      {localPreviewComment ? <PostPreviewCommentBox previewComment={localPreviewComment} commentCount={localCommentCount} onOpenComments={handleToggleComments} /> : null}

      <PostCommentModal isOpen={commentsOpen} onClose={() => setCommentsOpen(false)} post={{ ...activePost, commentCount: localCommentCount }} onLikeUpdate={onLikeUpdate} onBookmarkUpdate={onBookmarkUpdate} onCommentAdded={(_postId, updatedTotal, latestComment) => { setLocalCommentCount(updatedTotal); if (latestComment) setLocalPreviewComment(latestComment); }} />

      <EditPostModal
        isOpen={editDialogOpen}
        post={activePost}
        onClose={() => setEditDialogOpen(false)}
        onSaved={(updated) => {
          setEditedPost(updated);
          onPostUpdated?.(updated);
        }}
      />

      <DeletePostConfirmDialog isOpen={deleteDialogOpen} postTitle={post.title} isDeleting={isDeleting} errorMsg={deleteError} onCancel={() => setDeleteDialogOpen(false)} onConfirm={() => void handleConfirmDeletePost()} />
    </article>
  );
}
