'use client';

import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ContentStatus, UserRole } from '@/constants/enums';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { BlogApiService } from '@/services/entities/dashboard.service';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { CommunityApi, type MyManagedPost } from '../api';
import { EditPostModal } from './EditPostModal';
import {
  DeleteManagedPostDialog,
  FILTER_OPTIONS,
  MY_POSTS_PAGE_SIZE,
  ManagedPostCard,
  MyPostsFilter,
  MyPostsPagination,
  MyPostsTypeFilter,
  TYPE_FILTER_OPTIONS,
  matchesSearch,
  matchesTypeFilter,
  resolveBucket,
  resolveResubmitStatus,
} from './MyPostsManagementParts';

interface MyPostsManagementTabProps {
  readonly posts: MyManagedPost[];
  readonly isLoading: boolean;
  readonly searchQuery?: string;
  readonly onClearSearch?: () => void;
  readonly onRefresh: () => Promise<void>;
}

export function MyPostsManagementTab({
  posts,
  isLoading,
  searchQuery = '',
  onClearSearch,
  onRefresh,
}: MyPostsManagementTabProps) {
  const currentUser = useAuthSession();
  const isReviewer =
    currentUser?.role === UserRole.ADMIN || currentUser?.role === UserRole.SUPERADMIN;
  const [filter, setFilter] = useState<MyPostsFilter>(MyPostsFilter.ALL);
  const [typeFilter, setTypeFilter] = useState<MyPostsTypeFilter>(MyPostsTypeFilter.ALL);
  const filterKey = `${filter}:${typeFilter}:${searchQuery.trim()}`;
  const [prevFilterKey, setPrevFilterKey] = useState(filterKey);
  const [currentPage, setCurrentPage] = useState(1);
  const [editingPost, setEditingPost] = useState<MyManagedPost | null>(null);
  const [deletingPost, setDeletingPost] = useState<MyManagedPost | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);

  if (filterKey !== prevFilterKey) {
    setPrevFilterKey(filterKey);
    setCurrentPage(1);
  }

  const filteredPosts = useMemo(
    () =>
      posts.filter(
        (p) =>
          (filter === MyPostsFilter.ALL || resolveBucket(p) === filter) &&
          matchesTypeFilter(p, typeFilter) &&
          matchesSearch(p, searchQuery),
      ),
    [filter, posts, searchQuery, typeFilter],
  );

  const totalPosts = filteredPosts.length;
  const totalPages = Math.max(1, Math.ceil(totalPosts / MY_POSTS_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * MY_POSTS_PAGE_SIZE;
  const paginatedPosts = filteredPosts.slice(startIndex, startIndex + MY_POSTS_PAGE_SIZE);
  const rangeStart = totalPosts === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + MY_POSTS_PAGE_SIZE, totalPosts);

  const handleConfirmDelete = async () => {
    if (!deletingPost || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await CommunityApi.deletePost(deletingPost.id);
      appToast.success('Đã xóa bài viết', `Bài viết "${deletingPost.title}" đã được xóa.`);
      setDeletingPost(null);
      await onRefresh();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, 'Không thể xóa bài viết. Vui lòng thử lại.'));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleWithdrawToDraft = async (post: MyManagedPost) => {
    if (withdrawingId) return;
    setWithdrawingId(post.id);
    try {
      await BlogApiService.update(post.id, { status: ContentStatus.DRAFT });
      appToast.success('Đã thu hồi về bản nháp', `Bài Blog "${post.title}" đã được rút khỏi hàng chờ duyệt.`);
      await onRefresh();
    } catch (err) {
      appToast.error('Thu hồi thất bại', extractErrorMessage(err, 'Không thể thu hồi bài viết. Vui lòng thử lại.'));
    } finally {
      setWithdrawingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[10px] border border-[#E3D6BE] bg-[#FAF5E6] p-3">
        <div role="group" aria-label="Lọc theo loại bài viết" className="flex flex-wrap items-center gap-1.5">
          {TYPE_FILTER_OPTIONS.map((option) => {
            const isActive = typeFilter === option.key;
            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => setTypeFilter(option.key)}
                className={`inline-flex h-8 cursor-pointer items-center rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors ${
                  isActive ? 'border-[#14233F] bg-[#14233F] text-[#FAF5E6]' : 'border-[#D8C8AA] bg-[#FDF9F0] text-[#5C4E3C] hover:border-[#14233F] hover:text-[#14233F]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <select
          aria-label="Lọc theo trạng thái"
          value={filter}
          onChange={(e) => setFilter(e.target.value as MyPostsFilter)}
          className="h-8 min-w-[168px] cursor-pointer rounded-[8px] border border-[#D8C8AA] bg-[#FDF9F0] px-2.5 text-[12.5px] font-medium text-[#14233F] outline-none transition-colors focus:border-[#7A1F24]"
        >
          {FILTER_OPTIONS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.key === MyPostsFilter.ALL ? 'Tất cả trạng thái' : option.label}
            </option>
          ))}
        </select>
      </div>

      {isLoading && posts.length === 0 ? (
        <div className="flex items-center justify-center gap-2 rounded-[8px] border border-[#E3D6BE] bg-[#FDF9F0] p-10 text-[14px] text-[#5C4E3C]">
          <Loader2 size={16} className="animate-spin text-[#7A1F24]" />
          <span>Đang tải danh sách bài viết của bạn...</span>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-[8px] border border-dashed border-[#D8C8AA] bg-[#FDF9F0] p-8 text-center">
          <h2 className="text-[16px] font-semibold text-[#14233F]">
            {posts.length === 0 ? 'Bạn chưa có bài viết nào' : 'Không có bài viết nào khớp với bộ lọc hiện tại'}
          </h2>
          {posts.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                setFilter(MyPostsFilter.ALL);
                setTypeFilter(MyPostsTypeFilter.ALL);
                onClearSearch?.();
              }}
              className="mt-3 h-9 cursor-pointer rounded-[6px] border border-[#D8C8AA] bg-[#FAF5E6] px-4 text-[13px] font-semibold text-[#14233F]"
            >
              Xem tất cả bài viết
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          {paginatedPosts.map((post) => (
            <ManagedPostCard
              key={post.id}
              post={post}
              isReviewer={isReviewer}
              isWithdrawing={withdrawingId === post.id}
              onWithdrawToDraft={(target) => void handleWithdrawToDraft(target)}
              onEdit={setEditingPost}
              onRequestDelete={(target) => {
                setDeleteError(null);
                setDeletingPost(target);
              }}
            />
          ))}
          <MyPostsPagination
            currentPage={safePage}
            totalPages={totalPages}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            totalPosts={totalPosts}
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      {editingPost ? (
        <EditPostModal isOpen post={editingPost} resubmitStatus={resolveResubmitStatus(editingPost)} onClose={() => setEditingPost(null)} onSaved={() => void onRefresh()} />
      ) : null}
      <DeleteManagedPostDialog post={deletingPost} isDeleting={isDeleting} errorMsg={deleteError} onCancel={() => setDeletingPost(null)} onConfirm={() => void handleConfirmDelete()} />
    </div>
  );
}
