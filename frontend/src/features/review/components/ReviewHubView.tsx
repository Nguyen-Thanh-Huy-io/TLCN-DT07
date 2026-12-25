'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { ContentStatus, KeyboardKey } from '@/constants/enums';
import { APP_ROUTES, REVIEW_HUB_ALL_TAB, REVIEW_HUB_TAB_PARAM, reviewHubRoute } from '@/constants/routes';
import {
  DashboardApiService,
  ReviewQueueType,
  type ReviewQueueData,
  type ReviewQueueItem,
} from '@/services/entities/dashboard.service';
import { TimelineApiService, type TimelineItem } from '@/services/entities/topic.service';
import {
  ContentRevisionApiService,
  REVISION_TYPE_LABELS,
  type ContentRevisionItem,
  type RevisionContentType,
} from '@/services/entities/content-revision.service';
import { RevisionDetailModal } from '@/features/revisions/RevisionPanels';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { buildUrlWithReturnTo, getCurrentRelativeUrl } from '@/utils/navigation-state.util';
import {
  ArticleReferenceData,
  BORDER_LIGHT,
  ContentBlockData,
  REVIEW_TABS,
  ReviewConfirmAction,
  ReviewPost,
  ReviewTabState,
} from '../review.shared';
import { ArticleReviewList } from './ArticleReviewList';
import { BlogReviewList } from './BlogReviewList';
import { ReviewList } from './ReviewList';
import { ModerationDashboardView } from '@/features/moderation/components/ModerationDashboardView';

export {
  BORDER_LIGHT,
  REVIEW_TABS,
  ReviewTabState,
};
export type {
  ArticleReferenceData,
  ContentBlockData,
  ReviewConfirmAction,
  ReviewPost,
};

// === Merged from RevisionReviewList.tsx ===
const EDIT_ROUTE: Record<RevisionContentType, (id: string) => string> = {
  LESSON: APP_ROUTES.LESSONS.DETAIL,
  ARTICLE: APP_ROUTES.ARTICLES.DETAIL,
  TOPIC: APP_ROUTES.TOPICS.DETAIL,
  TIMELINE: APP_ROUTES.TIMELINES.DETAIL,
  LEARNING_PATH: (id) => `${APP_ROUTES.CURRICULUM}?pathId=${id}`,
  CHAPTER: () => APP_ROUTES.CURRICULUM,
};

export function RevisionReviewList({ onChanged }: { onChanged?: () => void }) {
  const [items, setItems] = useState<ContentRevisionItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(() => {
    ContentRevisionApiService.pending()
      .then((rows) => {
        setItems(rows);
        setError(null);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Không tải được danh sách bản sửa.')));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section className="panel management-panel mb-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">
            Bản sửa nội dung đã xuất bản{' '}
            <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">{items?.length ?? '…'}</span>
          </h2>
          <p className="text-xs text-slate-500">
            Biên tập viên sửa bài học, sự kiện, nhân vật đang xuất bản — người học vẫn thấy bản cũ tới khi được duyệt. Mở để xem
            đúng phần thay đổi.
          </p>
        </div>
      </div>

      {notice && <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</div>}
      {error && <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div>}

      {items && items.length === 0 && !error && (
        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">Không có bản sửa nào đang chờ duyệt.</p>
      )}

      {items && items.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-3 py-2">Nội dung</th>
                <th className="px-3 py-2">Loại</th>
                <th className="px-3 py-2">Phiên bản</th>
                <th className="px-3 py-2">Người sửa</th>
                <th className="px-3 py-2">Cập nhật</th>
                <th className="px-3 py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id} className="border-b border-slate-50 last:border-b-0">
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    <Link
                      href={buildUrlWithReturnTo(
                        EDIT_ROUTE[r.contentType](r.contentId),
                        getCurrentRelativeUrl(APP_ROUTES.REVIEW),
                      )}
                      className="hover:underline"
                    >
                      {r.title}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600">{REVISION_TYPE_LABELS[r.contentType]}</td>
                  <td className="px-3 py-2.5 font-mono text-xs">v{r.version}</td>
                  <td className="px-3 py-2.5 text-xs">{r.author?.username ?? '—'}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-500">{new Date(r.updatedAt).toLocaleString('vi-VN')}</td>
                  <td className="px-3 py-2.5 text-right">
                    <button type="button" onClick={() => setOpenId(r.id)} className="primary-button !h-8 !px-3 !text-xs">
                      Xem thay đổi
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {openId && (
        <RevisionDetailModal
          revisionId={openId}
          onClose={() => setOpenId(null)}
          onDone={(message) => {
            setOpenId(null);
            setNotice(message);
            appToast.success(message);
            load();
            onChanged?.();
          }}
        />
      )}
    </section>
  );
}

const TIMELINE_REVIEW_LIMIT = 50;
const TIMELINE_UPDATE_ERROR_MSG = 'Không cập nhật được trạng thái dòng thời gian.';

function TimelineRejectModal({
  item,
  busy,
  onClose,
  onConfirm,
}: {
  item: TimelineItem;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE && !busy) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [busy, onClose]);

  const handleSubmit = () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setValidationError('Vui lòng nhập lý do từ chối trước khi xác nhận.');
      return;
    }
    setValidationError(null);
    onConfirm(trimmed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="timeline-reject-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
      >
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
            Từ chối dòng thời gian
          </p>
          <h3 id="timeline-reject-modal-title" className="text-lg font-bold text-slate-900">
            {item.title}
          </h3>
          <p className="text-xs text-slate-500">
            Dòng thời gian sẽ được trả về bản nháp kèm lý do để biên tập viên chỉnh sửa.
          </p>
        </div>

        <div className="mt-4">
          <label
            htmlFor="timeline-reject-reason"
            className="mb-1.5 block text-xs font-semibold text-slate-800"
          >
            Lý do từ chối <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="timeline-reject-reason"
            rows={4}
            disabled={busy}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder="Vui lòng nêu rõ các mốc/thông tin cần chỉnh sửa hoặc lý do chưa đạt..."
            className="w-full resize-y rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-rose-400 focus:bg-white disabled:opacity-60"
          />
          {validationError && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
              {validationError}
            </p>
          )}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="secondary-button !h-9 !px-4 !text-xs disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleSubmit}
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-rose-700 px-4 text-xs font-bold text-white transition hover:bg-rose-800 disabled:opacity-50"
          >
            {busy ? 'Đang xử lý...' : 'Xác nhận từ chối'}
          </button>
        </div>
      </div>
    </div>
  );
}

function TimelineReviewRow({
  item,
  busy,
  onOpenReject,
  onPublish,
}: {
  item: TimelineItem;
  busy: boolean;
  onOpenReject: (item: TimelineItem) => void;
  onPublish: (item: TimelineItem) => void;
}) {
  const detailHref = buildUrlWithReturnTo(
    APP_ROUTES.TIMELINES.DETAIL(item.id),
    getCurrentRelativeUrl(APP_ROUTES.REVIEW),
  );
  const nodeCount = item._count?.nodes ?? item.nodes?.length ?? 0;

  return (
    <tr className="border-b border-slate-50 last:border-b-0">
      <td className="px-3 py-2.5 font-semibold text-slate-900">
        <Link href={detailHref} className="hover:underline">
          {item.title}
        </Link>
        {item.rejectionReason && (
          <p className="mt-0.5 text-xs font-normal text-rose-700">
            Lý do từ chối gần nhất: {item.rejectionReason}
          </p>
        )}
      </td>
      <td className="px-3 py-2.5 text-xs text-slate-600">{item.topic?.name ?? '—'}</td>
      <td className="px-3 py-2.5 text-xs">{item.author?.fullName || item.author?.username || '—'}</td>
      <td className="px-3 py-2.5 text-xs text-slate-600">{nodeCount} mốc</td>
      <td className="px-3 py-2.5 text-xs text-slate-500">
        {new Date(item.updatedAt).toLocaleString('vi-VN')}
      </td>
      <td className="px-3 py-2.5 text-right">
        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
          <Link href={detailHref} className="secondary-button !h-8 !px-3 !text-xs inline-flex items-center">
            Mở xem / Duyệt
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={() => onOpenReject(item)}
            className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
          >
            Từ chối
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onPublish(item)}
            className="primary-button !h-8 !px-3 !text-xs disabled:opacity-50"
          >
            Xuất bản
          </button>
        </div>
      </td>
    </tr>
  );
}

export function TimelineReviewList({ onChanged }: { onChanged?: () => void }) {
  const [items, setItems] = useState<TimelineItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<TimelineItem | null>(null);

  const load = useCallback(() => {
    TimelineApiService.list({ status: ContentStatus.PENDING_REVIEW, limit: TIMELINE_REVIEW_LIMIT })
      .then((res) => {
        setItems(res.items);
        setError(null);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Không tải được danh sách dòng thời gian chờ duyệt.')));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handlePublish = async (item: TimelineItem) => {
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await appToast.promise(
        TimelineApiService.update(item.id, { status: ContentStatus.PUBLISHED }),
        {
          loading: { title: 'Đang xuất bản dòng thời gian...', message: item.title },
          success: { title: 'Đã xuất bản dòng thời gian', message: item.title },
          error: (err) => ({
            title: 'Cập nhật thất bại',
            message: extractErrorMessage(err, TIMELINE_UPDATE_ERROR_MSG),
          }),
        },
      );
      setNotice(`Đã xuất bản dòng thời gian "${item.title}".`);
      load();
      onChanged?.();
    } catch (err) {
      setError(extractErrorMessage(err, TIMELINE_UPDATE_ERROR_MSG));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (item: TimelineItem, reason: string) => {
    const trimmed = reason.trim();
    setBusyId(item.id);
    setError(null);
    setNotice(null);
    try {
      await appToast.promise(
        TimelineApiService.update(item.id, {
          status: ContentStatus.DRAFT,
          rejectionReason: trimmed,
        }),
        {
          loading: { title: 'Đang từ chối dòng thời gian...', message: item.title },
          success: { title: 'Đã từ chối dòng thời gian', message: item.title },
          error: (err) => ({
            title: 'Từ chối thất bại',
            message: extractErrorMessage(err, TIMELINE_UPDATE_ERROR_MSG),
          }),
        },
      );
      setRejectTarget(null);
      setNotice(`Đã từ chối dòng thời gian "${item.title}". Lý do: ${trimmed}`);
      load();
      onChanged?.();
    } catch (err) {
      setError(extractErrorMessage(err, TIMELINE_UPDATE_ERROR_MSG));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="panel management-panel mb-4 p-4 sm:p-5">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-slate-900">
          Dòng thời gian chờ duyệt{' '}
          <span className="ml-1 rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-800">
            {items?.length ?? '…'}
          </span>
        </h2>
        <p className="text-xs text-slate-500">
          Kiểm tra các mốc sự kiện, bản đồ và nội dung liên kết trước khi xuất bản hoặc từ chối kèm lý do.
        </p>
      </div>

      {notice && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </div>
      )}

      {items && items.length === 0 && !error && (
        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
          Không có dòng thời gian nào đang chờ duyệt.
        </p>
      )}

      {items && items.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-3 py-2">Dòng thời gian</th>
                <th className="px-3 py-2">Chủ đề</th>
                <th className="px-3 py-2">Người đề xuất</th>
                <th className="px-3 py-2">Số mốc</th>
                <th className="px-3 py-2">Cập nhật</th>
                <th className="px-3 py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <TimelineReviewRow
                  key={item.id}
                  item={item}
                  busy={busyId === item.id}
                  onOpenReject={setRejectTarget}
                  onPublish={(target) => void handlePublish(target)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {rejectTarget && (
        <TimelineRejectModal
          key={rejectTarget.id}
          item={rejectTarget}
          busy={busyId === rejectTarget.id}
          onClose={() => setRejectTarget(null)}
          onConfirm={(reason) => void handleReject(rejectTarget, reason)}
        />
      )}
    </section>
  );
}

type HubTab = ReviewQueueType | typeof REVIEW_HUB_ALL_TAB;

/** Thứ tự tab = thứ tự xử lý gợi ý: bản sửa (đang ảnh hưởng nội dung công khai) trước. */
const QUEUE_TYPES: ReviewQueueType[] = [
  ReviewQueueType.REVISION,
  ReviewQueueType.ARTICLE,
  ReviewQueueType.LESSON,
  ReviewQueueType.TIMELINE,
  ReviewQueueType.BLOG,
  ReviewQueueType.REPORT,
];

export const REVIEW_TYPE_LABELS: Record<ReviewQueueType, string> = {
  [ReviewQueueType.REVISION]: 'Bản sửa',
  [ReviewQueueType.ARTICLE]: 'Bài viết',
  [ReviewQueueType.LESSON]: 'Bài học',
  [ReviewQueueType.TIMELINE]: 'Dòng thời gian',
  [ReviewQueueType.BLOG]: 'Blog',
  [ReviewQueueType.REPORT]: 'Báo cáo cộng đồng',
};

const TYPE_BADGE: Record<ReviewQueueType, string> = {
  [ReviewQueueType.REVISION]: 'bg-amber-100 text-amber-800',
  [ReviewQueueType.ARTICLE]: 'bg-sky-100 text-sky-800',
  [ReviewQueueType.LESSON]: 'bg-emerald-100 text-emerald-800',
  [ReviewQueueType.TIMELINE]: 'bg-indigo-100 text-indigo-800',
  [ReviewQueueType.BLOG]: 'bg-violet-100 text-violet-800',
  [ReviewQueueType.REPORT]: 'bg-rose-100 text-rose-800',
};

/** Danh sách duyệt chi tiết của từng loại (giữ nguyên thao tác duyệt sẵn có). */
const TYPE_PANEL: Record<ReviewQueueType, React.ComponentType<{ onChanged?: () => void }>> = {
  [ReviewQueueType.REVISION]: RevisionReviewList,
  [ReviewQueueType.ARTICLE]: ArticleReviewList,
  [ReviewQueueType.LESSON]: ReviewList,
  [ReviewQueueType.TIMELINE]: TimelineReviewList,
  [ReviewQueueType.BLOG]: BlogReviewList,
  [ReviewQueueType.REPORT]: ModerationDashboardView,
};

/** Chờ từ bấy nhiêu ngày trở lên thì tô đỏ. */
const OVERDUE_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

const parseTab = (value: string | null): HubTab =>
  QUEUE_TYPES.find((type) => type === value) ?? REVIEW_HUB_ALL_TAB;

function waitingLabel(submittedAt: string, now: number): { text: string; overdue: boolean } {
  const days = Math.floor((now - new Date(submittedAt).getTime()) / DAY_MS);
  return { text: days < 1 ? 'Hôm nay' : `${days} ngày`, overdue: days >= OVERDUE_DAYS };
}

function QueueTable({ items, onOpen }: { items: ReviewQueueItem[]; onOpen: (type: ReviewQueueType) => void }) {
  const [now] = useState(() => Date.now());
  if (items.length === 0) {
    return <p className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">Không còn việc nào chờ duyệt.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
            <th className="px-4 py-2.5">Nội dung</th>
            <th className="px-4 py-2.5">Loại</th>
            <th className="px-4 py-2.5">Người gửi</th>
            <th className="px-4 py-2.5">Gửi lúc</th>
            <th className="px-4 py-2.5">Đã chờ</th>
            <th className="px-4 py-2.5 text-right" />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const waiting = waitingLabel(item.submittedAt, now);
            return (
              <tr key={`${item.type}-${item.id}`} className="border-b border-slate-50 last:border-b-0 hover:bg-slate-50/60">
                <td className="px-4 py-2.5 font-semibold text-slate-900">{item.title}</td>
                <td className="px-4 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TYPE_BADGE[item.type]}`}>{REVIEW_TYPE_LABELS[item.type]}</span>
                </td>
                <td className="px-4 py-2.5 text-slate-600">{item.submitterName}</td>
                <td className="px-4 py-2.5 text-xs text-slate-500">{new Date(item.submittedAt).toLocaleString('vi-VN')}</td>
                <td className={`px-4 py-2.5 text-xs font-semibold ${waiting.overdue ? 'text-rose-700' : 'text-slate-600'}`}>{waiting.text}</td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    onClick={() => onOpen(item.type)}
                    className="rounded-lg bg-[#8B261E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#731F18] cursor-pointer"
                  >
                    Xem &amp; duyệt
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Hàng chờ duyệt: một nơi cho mọi việc duyệt (bản sửa, bài viết, bài học, dòng thời gian, blog, báo cáo cộng đồng).
 * Tab "Tất cả" là danh sách chung chờ lâu nhất trước; tab từng loại mở danh sách duyệt chi tiết của loại đó.
 */
export function ReviewHubView() {
  const router = useRouter();
  const pathname = usePathname();
  const tab = parseTab(useSearchParams().get(REVIEW_HUB_TAB_PARAM));
  const [queue, setQueue] = useState<ReviewQueueData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    DashboardApiService.getReviewQueue()
      .then(setQueue)
      .catch((err) => setError(extractErrorMessage(err, 'Không tải được hàng chờ duyệt.')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const selectTab = (next: HubTab) => router.replace(next === REVIEW_HUB_ALL_TAB ? pathname : reviewHubRoute(next));
  const tabClass = (active: boolean, empty: boolean) =>
    `shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold cursor-pointer border ${
      active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
    } ${empty && !active ? 'opacity-50' : ''}`;
  const countBadge = (n: number | undefined) => (
    <span className="rounded-full bg-black/10 px-1.5 text-xs">{loading ? '…' : n ?? 0}</span>
  );
  const Panel = tab === REVIEW_HUB_ALL_TAB ? null : TYPE_PANEL[tab];

  return (
    <div className="space-y-4 min-w-0">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 min-w-0 items-center gap-2 overflow-x-auto pb-1">
          <button type="button" onClick={() => selectTab(REVIEW_HUB_ALL_TAB)} className={tabClass(tab === REVIEW_HUB_ALL_TAB, !queue?.total)}>
            Tất cả {countBadge(queue?.total)}
          </button>
          {QUEUE_TYPES.map((type) => (
            <button key={type} type="button" onClick={() => selectTab(type)} className={tabClass(tab === type, !queue?.counts[type])}>
              {REVIEW_TYPE_LABELS[type]} {countBadge(queue?.counts[type])}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer pb-1 disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> <span className="hidden sm:inline">Làm mới</span>
        </button>
      </div>

      {error && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div>}

      {Panel ? (
        <Panel onChanged={load} />
      ) : loading ? (
        <p className="py-10 text-center text-sm text-slate-500">Đang tải hàng chờ duyệt...</p>
      ) : (
        queue && <QueueTable items={queue.items} onOpen={selectTab} />
      )}
    </div>
  );
}
