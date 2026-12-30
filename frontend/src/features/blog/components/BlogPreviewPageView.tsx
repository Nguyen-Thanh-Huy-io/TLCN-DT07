'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Loader2, Pencil } from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { SmartBackButton } from '@/components/common/SmartBackButton';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { ContentStatus, UserRole } from '@/constants/enums';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { extractErrorMessage } from '@/services/api';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import { renderBlogBlocksToHtml } from '../utils/blog-block.strategy';
import { extractMetadataFromBlocks } from '../utils/blog-metadata.util';
import { BlogArticlePreviewBody } from './BlogArticlePreviewBody';

const STATUS_BADGE_META: Record<ContentStatus, { readonly label: string; readonly className: string }> = {
  [ContentStatus.DRAFT]: { label: 'Bản nháp', className: 'border-slate-300 bg-slate-100 text-slate-700' },
  [ContentStatus.PENDING_REVIEW]: { label: 'Chờ duyệt', className: 'border-amber-300 bg-amber-50 text-amber-800' },
  [ContentStatus.PUBLISHED]: { label: 'Đã xuất bản', className: 'border-emerald-300 bg-emerald-50 text-emerald-800' },
  [ContentStatus.REJECTED]: { label: 'Cần sửa', className: 'border-rose-300 bg-rose-50 text-rose-800' },
  [ContentStatus.ARCHIVED]: { label: 'Đã bị gỡ', className: 'border-rose-300 bg-rose-100 text-rose-900' },
};

const REVIEWER_ROLES: ReadonlySet<string> = new Set([UserRole.ADMIN, UserRole.SUPERADMIN]);

function formatVietnameseShortDate(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('vi-VN', {
    day: 'numeric',
    month: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).formatToParts(date);
  const partMap = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return partMap.day && partMap.month ? `${partMap.day} thg ${partMap.month}` : '';
}

function canEditPreviewPost(post: BlogPostItem, isReviewer: boolean): boolean {
  if (post.status === ContentStatus.ARCHIVED) return false;
  if (!isReviewer && post.status === ContentStatus.PENDING_REVIEW) return false;
  return true;
}

export function BlogPreviewPageView({ postId }: { readonly postId: string }) {
  const currentUser = useAuthSession();
  const isReviewer = Boolean(currentUser?.role && REVIEWER_ROLES.has(currentUser.role));
  const [post, setPost] = useState<BlogPostItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const fetchPost = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const data = await BlogApiService.getForEdit(postId);
      setPost(data);
    } catch (err) {
      setPost(null);
      setErrorMsg(extractErrorMessage(err, 'Không thể tải bản xem trước bài Blog.'));
    } finally {
      setIsLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      await fetchPost();
    });
    return () => {
      active = false;
    };
  }, [fetchPost, reloadKey]);

  const metadata = useMemo(
    () => extractMetadataFromBlocks(post?.contentBlocks),
    [post?.contentBlocks],
  );
  const bodyHtml = useMemo(
    () => renderBlogBlocksToHtml(post?.contentBlocks),
    [post?.contentBlocks],
  );

  const statusMeta = post ? STATUS_BADGE_META[post.status] : null;
  const authorName = post?.author?.displayName?.trim() || post?.author?.username || null;
  const dateLabel = formatVietnameseShortDate(post?.publishedAt || post?.updatedAt || post?.createdAt);
  const editable = post ? canEditPreviewPost(post, isReviewer) : false;

  return (
    <main className="flex min-h-screen flex-col bg-[#F6F1E7] text-[#1F2A2B]">
      <Header activeTab="blog" />

      <AuthRequiredGate
        title="Đăng nhập để xem trước bài Blog"
        description="Vui lòng đăng nhập tài khoản HISGO để xem bản xem trước bài viết của bạn."
      >
        <div className="sticky top-0 z-30 border-b border-[#E2D6C3] bg-[#F6F1E7]/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <SmartBackButton
                fallbackHref="/me?tab=manage"
                label="Quay lại"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D7C7B2] bg-[#FFFDF9] px-3.5 py-1.5 text-xs font-medium text-[#1F2A2B] transition-colors hover:border-[#C5A059]"
              />
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7A6F60]">
                Xem trước Blog
              </span>
              {statusMeta ? (
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}>
                  {statusMeta.label}
                </span>
              ) : null}
            </div>

            {post && editable ? (
              <Link
                href={`/blog/create?edit=${encodeURIComponent(post.id)}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#7A1F24] px-4 py-1.5 text-xs font-semibold text-[#FFFDF9] shadow-sm transition-colors hover:bg-[#5E161A]"
              >
                <Pencil size={13} />
                <span>Chỉnh sửa</span>
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-8 md:px-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-[24px] border border-[#DFD2BC] bg-[#FFFDF9] p-14 text-center shadow-sm">
              <Loader2 size={24} className="animate-spin text-[#7A1F24]" />
              <p className="text-sm font-medium text-[#5C5347]">Đang tải bản xem trước bài Blog...</p>
            </div>
          ) : errorMsg || !post ? (
            <div className="rounded-[24px] border border-rose-200 bg-[#FFFDF9] p-10 text-center shadow-sm">
              <AlertCircle size={28} className="mx-auto mb-3 text-rose-600" />
              <h1 className="mb-2 font-[family-name:var(--font-heading)] text-2xl font-bold text-[#1F2A2B]">
                Không thể mở bản xem trước
              </h1>
              <p className="mb-6 text-sm text-rose-800">{errorMsg || 'Không tìm thấy bài viết.'}</p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="cursor-pointer rounded-full bg-[#7A1F24] px-5 py-2 text-xs font-semibold text-[#FFFDF9] transition hover:bg-[#5E161A]"
                >
                  Thử tải lại
                </button>
                <Link
                  href="/me?tab=manage"
                  className="rounded-full border border-[#D7C7B2] bg-[#FAF6EE] px-5 py-2 text-xs font-semibold text-[#1F2A2B] transition hover:border-[#C5A059]"
                >
                  Về Bài viết của tôi
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-[26px] border border-[#DED2BE] bg-[#FFFDF9] p-6 shadow-[0_14px_40px_rgba(31,42,43,0.06)] md:p-10">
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
          )}
        </div>
      </AuthRequiredGate>

      <Footer />
    </main>
  );
}
