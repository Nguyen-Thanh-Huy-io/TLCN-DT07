'use client';

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ContentStatus } from '@/constants/enums';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { replaceCurrentUrlParams } from '@/utils/navigation-state.util';
import {
  NoticeTone,
  parseReviewSubTab,
  REVIEW_TAB_STATUS,
  ReviewTabState,
  STATUS_LABELS,
  type ReviewConfirmAction,
  type ReviewPost,
} from '../review.shared';
import { BlogReviewTable } from './BlogReviewParts';
import { BlogReviewPreviewModal } from './BlogReviewParts';
import { BlogReviewConfirmModal } from './BlogReviewParts';

const stripHtml = (value?: string | null) =>
  (value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalizePost = (item: BlogPostItem): ReviewPost => {
  const summarySource = item.excerpt || '';
  const summary = stripHtml(summarySource) || 'Bài viết chưa có mô tả.';
  const author = item.author?.username || 'Biên tập viên';

  return {
    id: item.id,
    title: item.title || 'Bài viết chưa có tiêu đề',
    summary: summary.length > 170 ? `${summary.slice(0, 167)}...` : summary,
    author,
    createdAt: item.createdAt ? new Date(item.createdAt).toLocaleDateString('vi-VN') : 'Mới',
    status: STATUS_LABELS[item.status] || ReviewTabState.PENDING,
    rawStatus: item.status,
    rejectionReason: (item as BlogPostItem & { rejectionReason?: string | null })?.rejectionReason || null,
  };
};

/** Gọi sau mỗi lần duyệt / từ chối thành công (Hàng chờ duyệt dùng để cập nhật số trên tab). */
export function BlogReviewList({ onChanged }: { onChanged?: () => void }) {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<ReviewTabState>(() =>
    parseReviewSubTab(searchParams.get('subTab')),
  );
  const [posts, setPosts] = useState<BlogPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');

  useEffect(() => {
    replaceCurrentUrlParams(
      { subTab: tab, q: search.trim() },
      { subTab: ReviewTabState.PENDING },
    );
  }, [tab, search]);
  const [notice, setNotice] = useState<{ tone: NoticeTone; text: string } | null>(null);
  const [selectedItem, setSelectedItem] = useState<ReviewPost | null>(null);
  const [previewArticle, setPreviewArticle] = useState<BlogPostItem | null>(null);
  const [confirmAction, setConfirmAction] = useState<ReviewConfirmAction | null>(null);

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        setLoading(true);
        const response = await BlogApiService.listForReview(REVIEW_TAB_STATUS[tab]);
        if (active) {
          setPosts(response);
        }
      } catch (error) {
        if (active) {
          setPosts([]);
          setNotice({
            tone: NoticeTone.ERROR,
            text: extractErrorMessage(error, 'Không thể tải danh sách bài viết.'),
          });
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void Promise.resolve().then(loadData);
    return () => {
      active = false;
    };
  }, [tab]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return posts.map(normalizePost).filter(
      (item) =>
        !query ||
        item.title.toLowerCase().includes(query) ||
        item.author.toLowerCase().includes(query) ||
        item.summary.toLowerCase().includes(query),
    );
  }, [posts, search]);

  const handleOpenPreview = (item: ReviewPost) => {
    setSelectedItem(item);
    setPreviewArticle(posts.find((post) => post.id === item.id) ?? null);
  };

  const handleReview = async (
    item: ReviewPost,
    status: ContentStatus.PUBLISHED | ContentStatus.REJECTED,
    reason?: string,
  ) => {
    try {
      await appToast.promise(
        BlogApiService.review(item.id, {
          status,
          rejectionReason: status === ContentStatus.REJECTED ? reason?.trim() || undefined : undefined,
        }),
        {
          loading: {
            title: status === ContentStatus.PUBLISHED ? 'Đang duyệt bài blog...' : 'Đang từ chối bài blog...',
            message: item.title,
          },
          success: {
            title: status === ContentStatus.PUBLISHED ? 'Đã duyệt bài blog' : 'Đã từ chối bài blog',
            message: item.title,
          },
          error: (error) => ({
            title: 'Cập nhật thất bại',
            message: extractErrorMessage(error, 'Không thể cập nhật trạng thái bài.'),
          }),
        },
      );

      // Bài đã chuyển trạng thái nên rời tab đang xem; tab đích tự tải lại khi được mở.
      setPosts((current) => current.filter((post) => post.id !== item.id));
      onChanged?.();

      setNotice({
        tone: NoticeTone.OK,
        text:
          status === ContentStatus.PUBLISHED
            ? `Đã duyệt bài "${item.title}".`
            : `Đã từ chối bài "${item.title}".`,
      });

      setSelectedItem(null);
      setPreviewArticle(null);
      setConfirmAction(null);
    } catch (error) {
      setNotice({
        tone: NoticeTone.ERROR,
        text: extractErrorMessage(error, 'Không thể cập nhật trạng thái bài.'),
      });
    }
  };

  return (
    <div className="min-w-0">
      {notice && (
        <div
          role="status"
          className={`mb-4 rounded-xl border px-3.5 py-2.5 text-sm ${
            notice.tone === NoticeTone.OK
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      <BlogReviewTable
        tab={tab}
        onChangeTab={setTab}
        search={search}
        onChangeSearch={setSearch}
        loading={loading}
        items={filtered}
        selectedItemId={selectedItem?.id}
        onSelectPost={handleOpenPreview}
      />

      <BlogReviewPreviewModal
        selectedItem={selectedItem}
        previewArticle={previewArticle}
        onClose={() => {
          setSelectedItem(null);
          setPreviewArticle(null);
        }}
        onApprove={(item) => setConfirmAction({ type: ContentStatus.PUBLISHED, item })}
        onReject={(item) => setConfirmAction({ type: ContentStatus.REJECTED, item })}
      />

      <BlogReviewConfirmModal
        confirmAction={confirmAction}
        onClose={() => setConfirmAction(null)}
        onConfirm={(item, type, reason) => void handleReview(item, type, reason)}
      />
    </div>
  );
}
