'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Icon } from '@/components/icons/Icon';
import { UserCell } from '@/components/common/CommonUi';
import { appToast } from '@/components/common/AppToastHost';
import { APP_ROUTES } from '@/constants/routes';
import {
  buildUrlWithReturnTo,
  getCurrentRelativeUrl,
  readPositiveIntParam,
  replaceCurrentUrlParams,
} from '@/utils/navigation-state.util';
import {
  creatorInitials,
  creatorLabel,
  parseReviewPageLimit,
  parseReviewSubTab,
  REVIEW_PAGE_LIMIT_OPTIONS,
  REVIEW_TABS,
  REVIEW_TAB_STATUS,
  ReviewTabState,
} from '../review.shared';
import { ContentReviewWorkspaceModal } from '@/features/revisions/ContentReviewWorkspaceModal';
import {
  extractPlainSummaryFromContent,
  resolveReviewPreviewModel,
} from '@/features/revisions/review-preview.registry';
import { ContentStatus, IconName, NoticeTone } from '@/constants/enums';
import type { LessonItem } from '@/types/models';
import api, { extractErrorMessage, parsePaginatedResponse } from '@/services/api';
import { LessonApiService } from '@/services/entities/learner.service';
import { useAuthSession } from '@/services/auth/use-auth-session';

const SEARCH_DEBOUNCE_MS = 250;

export interface ReviewLessonRow {
  id: string;
  title: string;
  topic: string;
  author: string;
  date: string;
  summary: string;
  status: ReviewTabState;
  rawStatus?: string;
  rejectionReason?: string | null;
  isOwn: boolean;
}

const REVIEW_TAB_BY_STATUS: Partial<Record<string, ReviewTabState>> = {
  [ContentStatus.PENDING_REVIEW]: ReviewTabState.PENDING,
  [ContentStatus.PUBLISHED]: ReviewTabState.APPROVED,
  [ContentStatus.REJECTED]: ReviewTabState.REJECTED,
};

function mapLessonToRow(lesson: LessonItem, currentUserId: string | null): ReviewLessonRow {
  const rawStatus = lesson.status;
  const cleanSummary = extractPlainSummaryFromContent(
    lesson.content ?? lesson.contentRichText,
    lesson.summary,
    200,
  );
  const authorName = creatorLabel(lesson.creatorName);

  return {
    id: lesson.id,
    title: lesson.title || 'Không có tiêu đề',
    topic: cleanSummary,
    author: authorName,
    date: lesson.createdAt
      ? new Date(lesson.createdAt).toLocaleDateString('vi-VN')
      : '-',
    summary: cleanSummary,
    status: REVIEW_TAB_BY_STATUS[rawStatus] || ReviewTabState.PENDING,
    rawStatus,
    rejectionReason: lesson.rejectionReason || null,
    isOwn: Boolean(currentUserId && lesson.createdBy === currentUserId),
  };
}

/** Gọi sau mỗi lần duyệt / từ chối thành công (Hàng chờ duyệt dùng để cập nhật số trên tab). */
export function ReviewList({ onChanged }: { onChanged?: () => void }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<ReviewTabState>(() =>
    parseReviewSubTab(searchParams.get('subTab')),
  );
  const [selectedLesson, setSelectedLesson] = useState<ReviewLessonRow | null>(null);
  const [lessonDetail, setLessonDetail] = useState<LessonItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lessonsList, setLessonsList] = useState<ReviewLessonRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(() => readPositiveIntParam(searchParams, 'page', 1));
  const [limit, setLimit] = useState<number>(() =>
    parseReviewPageLimit(searchParams.get('limit')),
  );
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState(() =>
    (searchParams.get('q') ?? '').trim(),
  );
  const [notice, setNotice] = useState<{ tone: NoticeTone; text: string } | null>(null);
  const currentUserId = useAuthSession()?.id ?? null;

  useEffect(() => {
    replaceCurrentUrlParams(
      {
        subTab: tab,
        q: search.trim(),
        page,
        limit,
      },
      {
        subTab: ReviewTabState.PENDING,
        page: 1,
        limit: REVIEW_PAGE_LIMIT_OPTIONS[0],
      },
    );
  }, [tab, search, page, limit]);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return undefined;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [search, debouncedSearch]);

  const fetchLessonsForReview = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/lessons', {
        params: {
          page,
          limit,
          status: REVIEW_TAB_STATUS[tab],
          search: debouncedSearch || undefined,
        },
      });
      const parsed = parsePaginatedResponse<LessonItem>(response.data);
      const mapped = parsed.items.map((lesson) => mapLessonToRow(lesson, currentUserId));
      setLessonsList(mapped);
      setTotal(parsed.total ?? mapped.length);
    } catch (error) {
      setLessonsList([]);
      setTotal(0);
      setNotice({
        tone: NoticeTone.ERROR,
        text: extractErrorMessage(error, 'Không tải được danh sách bài học.'),
      });
    } finally {
      setLoading(false);
    }
  }, [tab, debouncedSearch, page, limit, currentUserId]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchLessonsForReview());
  }, [fetchLessonsForReview]);

  useEffect(() => {
    if (!selectedLesson) return undefined;
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive) return;
      setLessonDetail(null);
      setDetailError(null);
      setDetailLoading(true);
      LessonApiService.getLessonById(selectedLesson.id)
        .then((detail) => {
          if (alive) setLessonDetail(detail);
        })
        .catch((error) => {
          if (alive) {
            setDetailError(extractErrorMessage(error, 'Không tải được nội dung đầy đủ bài học.'));
          }
        })
        .finally(() => {
          if (alive) setDetailLoading(false);
        });
    });
    return () => {
      alive = false;
    };
  }, [selectedLesson]);

  const handleApprove = async (lesson: ReviewLessonRow) => {
    setSubmitting(true);
    try {
      await appToast.promise(
        api.patch(`/lessons/${lesson.id}/review`, {
          status: ContentStatus.PUBLISHED,
        }),
        {
          loading: { title: 'Đang phê duyệt bài học...', message: lesson.title },
          success: { title: 'Đã phê duyệt bài học', message: lesson.title },
          error: (error) => ({
            title: 'Phê duyệt thất bại',
            message: extractErrorMessage(error, 'Không thể duyệt bài học.'),
          }),
        },
      );
      setSelectedLesson(null);
      setNotice({ tone: NoticeTone.OK, text: `Đã phê duyệt bài học "${lesson.title}".` });
      void fetchLessonsForReview();
      onChanged?.();
    } catch (error) {
      setDetailError(extractErrorMessage(error, 'Không thể duyệt bài học.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (lesson: ReviewLessonRow, reason: string) => {
    setSubmitting(true);
    try {
      await appToast.promise(
        api.patch(`/lessons/${lesson.id}/review`, {
          status: ContentStatus.REJECTED,
          rejectionReason: reason,
        }),
        {
          loading: { title: 'Đang gửi phản hồi từ chối...', message: lesson.title },
          success: { title: 'Đã từ chối bài học', message: lesson.title },
          error: (error) => ({
            title: 'Từ chối thất bại',
            message: extractErrorMessage(error, 'Không thể từ chối bài học.'),
          }),
        },
      );
      setSelectedLesson(null);
      setNotice({ tone: NoticeTone.OK, text: `Đã từ chối bài học "${lesson.title}". Lý do: ${reason}` });
      void fetchLessonsForReview();
      onChanged?.();
    } catch (error) {
      setDetailError(extractErrorMessage(error, 'Không thể từ chối bài học.'));
    } finally {
      setSubmitting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="panel management-panel min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 mb-4">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900">Kiểm duyệt Bài học</h2>
          <p className="text-xs text-slate-500">
            Duyệt các bài học trong chương trình học ({total.toLocaleString('vi-VN')} bài)
          </p>
        </div>
        <div className="inline-flex self-start sm:self-auto flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {REVIEW_TABS.map((x) => (
            <button
              key={x}
              type="button"
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === x ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
              onClick={() => {
                setTab(x);
                setPage(1);
              }}
            >
              {x}
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`my-3 rounded-lg border px-3.5 py-2.5 text-sm ${
            notice.tone === NoticeTone.OK
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="toolbar">
        <label className="search-box">
          <Icon name={IconName.SEARCH} size={17} />
          <input
            placeholder="Tìm bài học theo tiêu đề..."
            aria-label="Tìm bài học"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      <div className="w-full min-w-0 overflow-x-auto">
        <table className="management-table">
          <thead>
            <tr>
              <th>BÀI HỌC</th>
              <th>MÔ TẢ NGẮN</th>
              <th>NGƯỜI TẠO</th>
              <th>NGÀY GỬI</th>
              <th>NGUỒN</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="text-center py-6 text-slate-500">
                  Đang tải dữ liệu bài học...
                </td>
              </tr>
            ) : lessonsList.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-6 text-slate-500">
                  Không có bài học nào trong danh sách &ldquo;{tab}&rdquo;.
                </td>
              </tr>
            ) : (
              lessonsList.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.title}</strong>
                  </td>
                  <td>{r.topic}</td>
                  <td className="whitespace-nowrap">
                    <UserCell initials={creatorInitials(r.author)} name={r.author} />
                  </td>
                  <td className="whitespace-nowrap">{r.date}</td>
                  <td className="whitespace-nowrap">
                    <span className="source-ok whitespace-nowrap">✓ Đã cung cấp</span>
                  </td>
                  <td className="whitespace-nowrap text-right">
                    {r.isOwn && r.status === ReviewTabState.PENDING ? (
                      <span className="text-xs text-amber-600" title="Quy trình 2 người: bài cần một người duyệt khác">
                        Bài của bạn — chờ người khác duyệt
                      </span>
                    ) : (
                      <button
                        type="button"
                        className={
                          r.status === ReviewTabState.PENDING
                            ? 'inline-flex items-center gap-1.5 rounded-lg bg-[#8B261E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#731F18] transition cursor-pointer whitespace-nowrap'
                            : 'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer whitespace-nowrap'
                        }
                        onClick={() => setSelectedLesson(r)}
                      >
                        <Icon name={IconName.EYE} size={14} />
                        <span>{r.status === ReviewTabState.PENDING ? 'Xem & duyệt' : 'Xem lại'}</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>
            Tổng <strong>{total.toLocaleString('vi-VN')}</strong> bài học
          </span>
          <select
            aria-label="Số bài học mỗi trang"
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
          >
            {REVIEW_PAGE_LIMIT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / trang
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            ‹ Trước
          </button>
          <span className="px-2 font-semibold tabular-nums">
            Trang {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            Sau ›
          </button>
        </div>
      </div>

      {selectedLesson && (
        <ContentReviewWorkspaceModal
          key={selectedLesson.id}
          isOpen
          eyebrow="Kiểm duyệt bài học"
          title={lessonDetail?.title || selectedLesson.title}
          subtitle={`Người tạo: ${selectedLesson.author} · Ngày gửi: ${selectedLesson.date}`}
          loading={detailLoading}
          error={detailError}
          previewModel={
            lessonDetail
              ? resolveReviewPreviewModel(
                  'LESSON',
                  lessonDetail as unknown as Record<string, unknown>,
                )
              : null
          }
          isPublished={selectedLesson.rawStatus === ContentStatus.PUBLISHED}
          isOwn={selectedLesson.isOwn}
          rejectionReason={selectedLesson.rejectionReason}
          busy={submitting}
          onClose={() => setSelectedLesson(null)}
          onEdit={
            selectedLesson.isOwn
              ? () =>
                  router.push(
                    buildUrlWithReturnTo(
                      APP_ROUTES.LESSONS.DETAIL(selectedLesson.id),
                      getCurrentRelativeUrl(APP_ROUTES.REVIEW),
                    ),
                  )
              : undefined
          }
          onApprove={() => handleApprove(selectedLesson)}
          onReject={(reason) => handleReject(selectedLesson, reason)}
        />
      )}
    </div>
  );
}
