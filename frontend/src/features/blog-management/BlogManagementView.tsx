'use client';

import { useCallback, useEffect, useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { appToast } from '@/components/common/AppToastHost';
import { ConfirmDeleteModal } from '@/components/common/CommonUi';
import { TablePaginationBar } from '@/components/common/TablePaginationBar';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import {
  BLOG_MANAGE_PAGE_SIZE,
  BlogDeleteReasonModal,
  BlogManagementRow,
  BlogManagementToolbar,
  type BlogManagementStatusTab,
} from './BlogManagementParts';
import { BlogManagementPreviewModal } from './BlogManagementPreviewModal';

const SEARCH_DEBOUNCE_MS = 300;
const BLOG_POST_TYPE_LONG_FORM = 'LONG_FORM' as const;

export function BlogManagementView() {
  const currentUser = useAuthSession();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<BlogManagementStatusTab>(ContentStatus.PUBLISHED);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [republishingId, setRepublishingId] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<BlogPostItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BlogPostItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadPosts = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await BlogApiService.listForManagement({
        postType: BLOG_POST_TYPE_LONG_FORM,
        page,
        limit: BLOG_MANAGE_PAGE_SIZE,
        status: statusFilter,
        ...(statusFilter === ContentStatus.PUBLISHED && featuredOnly ? { featuredOnly: true } : {}),
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      });
      setPosts(result.items ?? []);
      setTotal(result.total ?? 0);
      setTotalPages(Math.max(1, result.totalPages ?? 1));
    } catch (err) {
      setPosts([]);
      setTotal(0);
      setTotalPages(1);
      setError(extractErrorMessage(err, 'Không thể tải danh sách bài Blog.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, featuredOnly, page, statusFilter]);

  useEffect(() => {
    void Promise.resolve().then(loadPosts);
  }, [loadPosts]);

  const handleStatusChange = (nextStatus: BlogManagementStatusTab) => {
    setStatusFilter(nextStatus);
    if (nextStatus === ContentStatus.ARCHIVED) {
      setFeaturedOnly(false);
    }
    setPage(1);
  };

  const handleToggleFeaturedOnly = () => {
    setFeaturedOnly((prev) => !prev);
    setPage(1);
  };

  const handleToggleFeatured = async (post: BlogPostItem) => {
    const nextFeatured = !post.isFeatured;
    setTogglingId(post.id);
    try {
      const updated = await BlogApiService.update(post.id, { isFeatured: nextFeatured });
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, isFeatured: updated?.isFeatured ?? nextFeatured }
            : item,
        ),
      );
      if (featuredOnly && !nextFeatured) {
        void loadPosts();
      }
      appToast.success(nextFeatured ? 'Đã ghim bài Blog nổi bật' : 'Đã bỏ ghim nổi bật', post.title);
    } catch (err) {
      appToast.error('Cập nhật thất bại', extractErrorMessage(err, 'Không thể cập nhật trạng thái nổi bật.'));
    } finally {
      setTogglingId(null);
    }
  };

  const handleRepublish = async (post: BlogPostItem) => {
    setRepublishingId(post.id);
    try {
      await appToast.promise(
        BlogApiService.update(post.id, { status: ContentStatus.PUBLISHED }),
        {
          loading: { title: 'Đang xuất bản lại bài viết...', message: post.title },
          success: { title: 'Đã xuất bản lại bài viết', message: post.title },
          error: (err) => ({
            title: 'Xuất bản lại thất bại',
            message: extractErrorMessage(err, 'Không thể xuất bản lại bài viết.'),
          }),
        },
      );
      if (posts.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        void loadPosts();
      }
    } catch {
      // Toast already reports the error to the user.
    } finally {
      setRepublishingId(null);
    }
  };

  const requiresSoftRemove = (target: BlogPostItem) =>
    target.author?.id !== currentUser?.id && target.status !== ContentStatus.ARCHIVED;

  const handleDelete = async (target: BlogPostItem, reason?: string) => {
    const isSoftRemove = Boolean(reason?.trim()) && requiresSoftRemove(target);
    try {
      await appToast.promise(BlogApiService.remove(target.id, reason), {
        loading: { title: isSoftRemove ? 'Đang gỡ bài viết...' : 'Đang xóa bài viết...', message: target.title },
        success: { title: isSoftRemove ? 'Đã gỡ bài viết.' : 'Đã xóa bài viết.', message: target.title },
        error: (err) => ({
          title: isSoftRemove ? 'Gỡ bài thất bại' : 'Xóa thất bại',
          message: extractErrorMessage(err, isSoftRemove ? 'Không thể gỡ bài viết.' : 'Không thể xóa bài viết.'),
        }),
      });
      setDeleteTarget(null);
      if (!isSoftRemove && posts.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        void loadPosts();
      }
    } catch {
      // Toast already reports the error to the user.
    }
  };

  const isSoftRemovingTarget = Boolean(deleteTarget && requiresSoftRemove(deleteTarget));
  const startIndex = total === 0 ? 0 : (page - 1) * BLOG_MANAGE_PAGE_SIZE + 1;
  const endIndex = Math.min(total, (page - 1) * BLOG_MANAGE_PAGE_SIZE + posts.length);

  return (
    <div className="space-y-4 min-w-0">
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <BlogManagementToolbar
          search={searchInput}
          onSearchChange={setSearchInput}
          statusFilter={statusFilter}
          onStatusFilterChange={handleStatusChange}
          featuredOnly={featuredOnly}
          onToggleFeaturedOnly={handleToggleFeaturedOnly}
          loading={loading}
          onRefresh={() => void loadPosts()}
        />

        {error && (
          <div
            role="alert"
            className="mx-5 mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadPosts()}
              className="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 size={22} className="animate-spin text-slate-400" />
            <span>Đang tải danh sách bài Blog...</span>
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <FileText size={20} />
            </div>
            <p className="text-sm font-semibold text-slate-800">Chưa có bài Blog nào phù hợp</p>
            <p className="text-xs text-slate-500">
              Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái để xem thêm bài viết.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="px-4 py-3">Bài Blog</th>
                  <th className="w-36 px-3 py-3">Tác giả</th>
                  <th className="w-28 px-3 py-3">Trạng thái</th>
                  <th className="w-60 px-3 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => (
                  <BlogManagementRow
                    key={post.id}
                    post={post}
                    currentUserId={currentUser?.id}
                    isTogglingFeature={togglingId === post.id}
                    isRepublishing={republishingId === post.id}
                    onToggleFeatured={(target) => void handleToggleFeatured(target)}
                    onPreview={setPreviewTarget}
                    onRepublish={(target) => void handleRepublish(target)}
                    onRequestDelete={setDeleteTarget}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        <TablePaginationBar
          currentPage={page}
          totalPages={totalPages}
          totalItems={total}
          startIndex={startIndex}
          endIndex={endIndex}
          pageSize={BLOG_MANAGE_PAGE_SIZE}
          itemLabel="bài Blog"
          onPageChange={setPage}
        />
      </section>

      <BlogManagementPreviewModal
        post={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />

      <BlogDeleteReasonModal
        target={isSoftRemovingTarget ? deleteTarget : null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={(target, reason) => void handleDelete(target, reason)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget && !isSoftRemovingTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            void handleDelete(deleteTarget);
          }
        }}
        title={deleteTarget?.title ?? ''}
        itemTypeLabel="bài Blog"
      />
    </div>
  );
}
