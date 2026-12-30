'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { REVIEW_HUB_ALL_TAB, REVIEW_HUB_TAB_PARAM, buildReviewDetailRoute, reviewHubRoute } from '@/constants/routes';
import { DEFAULT_PAGE_SIZE_OPTIONS, TablePaginationBar, paginateItems } from '@/components/common/TablePaginationBar';
import { DashboardApiService, ReviewQueueType, type ReviewQueueData, type ReviewQueueItem } from '@/services/entities/dashboard.service';
import { extractErrorMessage } from '@/services/api';
import { BORDER_LIGHT, ContentBlockData, ReviewConfirmAction, ReviewPost } from '../review.shared';
import { LearningPathReviewList } from './LearningPathReviewList';
import { REVIEW_TYPE_LABELS, ReviewQueueGroupedView, TYPE_BADGE, formatQueueSubmittedTime } from './ReviewQueueGroupedView';
import { ReviewDirectModalHost } from './ReviewDirectModalHost';
import { ModerationDashboardView } from '@/features/moderation/components/ModerationDashboardView';

export { BORDER_LIGHT, REVIEW_TYPE_LABELS };
export type { ContentBlockData, ReviewConfirmAction, ReviewPost };

type HubTab = ReviewQueueType | typeof REVIEW_HUB_ALL_TAB;

/** Thứ tự tab = thứ tự xử lý gợi ý: bản sửa (đang ảnh hưởng nội dung công khai) trước. */
const QUEUE_TYPES: ReviewQueueType[] = [
  ReviewQueueType.REVISION,
  ReviewQueueType.ARTICLE,
  ReviewQueueType.LESSON,
  ReviewQueueType.LEARNING_PATH,
  ReviewQueueType.TIMELINE,
  ReviewQueueType.BLOG,
  ReviewQueueType.REPORT,
];

const EMPTY_QUEUE_MESSAGES: Record<HubTab, string> = {
  [REVIEW_HUB_ALL_TAB]: 'Không còn việc nào chờ duyệt.',
  [ReviewQueueType.REVISION]: 'Không có bản sửa nào đang chờ duyệt.',
  [ReviewQueueType.ARTICLE]: 'Không có bài viết nào đang chờ duyệt.',
  [ReviewQueueType.LESSON]: 'Không có bài học nào đang chờ duyệt.',
  [ReviewQueueType.LEARNING_PATH]: 'Không có lộ trình học nào đang chờ duyệt.',
  [ReviewQueueType.TIMELINE]: 'Không có dòng thời gian nào đang chờ duyệt.',
  [ReviewQueueType.BLOG]: 'Không có bài blog nào đang chờ duyệt.',
  [ReviewQueueType.REPORT]: 'Không có báo cáo cộng đồng nào đang chờ xử lý.',
};

export enum ReviewQueueViewMode {
  BY_SUBMITTER = 'BY_SUBMITTER',
  OLDEST_FIRST = 'OLDEST_FIRST',
}

const VIEW_MODE_OPTIONS: ReadonlyArray<{ mode: ReviewQueueViewMode; label: string }> = [
  { mode: ReviewQueueViewMode.BY_SUBMITTER, label: 'Theo người gửi' },
  { mode: ReviewQueueViewMode.OLDEST_FIRST, label: 'Chờ lâu nhất' },
];

const TYPE_PANEL: Partial<Record<ReviewQueueType, React.ComponentType<{ onChanged?: () => void }>>> = {
  [ReviewQueueType.LEARNING_PATH]: LearningPathReviewList,
  [ReviewQueueType.REPORT]: ModerationDashboardView,
};

const parseTab = (value: string | null): HubTab =>
  QUEUE_TYPES.find((type) => type === value) ?? REVIEW_HUB_ALL_TAB;

const DEFAULT_QUEUE_PAGE_SIZE = 10;

function QueueTable({
  items,
  emptyMessage,
  onOpenItem,
}: {
  items: ReviewQueueItem[];
  emptyMessage: string;
  onOpenItem: (item: ReviewQueueItem) => void;
}) {
  const [now] = useState(() => Date.now());
  const [pageSize, setPageSize] = useState(DEFAULT_QUEUE_PAGE_SIZE);
  const [pageState, setPageState] = useState<{ itemsRef: ReviewQueueItem[]; page: number }>({ itemsRef: items, page: 1 });
  const requestedPage = pageState.itemsRef === items ? pageState.page : 1;
  const pagination = useMemo(() => paginateItems(items, requestedPage, pageSize), [items, requestedPage, pageSize]);

  if (items.length === 0) {
    return <p className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">{emptyMessage}</p>;
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
              <th className="px-4 py-2.5">Nội dung</th>
              <th className="px-4 py-2.5">Loại</th>
              <th className="px-4 py-2.5">Người gửi</th>
              <th className="px-4 py-2.5">Thời gian chờ</th>
              <th className="px-4 py-2.5 text-right" />
            </tr>
          </thead>
          <tbody>
            {pagination.pageItems.map((item) => {
              const formattedTime = formatQueueSubmittedTime(item.submittedAt, now);
              const detailHref = buildReviewDetailRoute(item.type, item.id);
              return (
                <tr key={`${item.type}-${item.id}`} className="border-b border-slate-50 last:border-b-0 hover:bg-slate-50/60">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{item.title}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TYPE_BADGE[item.type]}`}>{REVIEW_TYPE_LABELS[item.type]}</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600">{item.submitterName}</td>
                  <td className={`px-4 py-2.5 text-xs font-semibold tabular-nums whitespace-nowrap ${formattedTime.overdue ? 'text-rose-700' : 'text-slate-600'}`}>{formattedTime.text}</td>
                  <td className="px-4 py-2.5 text-right">
                    {detailHref ? (
                      <Link
                        href={detailHref}
                        className="inline-block rounded-lg bg-[#8B261E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#731F18] whitespace-nowrap"
                      >
                        Xem &amp; duyệt
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenItem(item)}
                        className="rounded-lg bg-[#8B261E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#731F18] cursor-pointer whitespace-nowrap"
                      >
                        Xem &amp; duyệt
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {items.length > DEFAULT_QUEUE_PAGE_SIZE && (
        <TablePaginationBar
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          pageSize={pageSize}
          pageSizeOptions={DEFAULT_PAGE_SIZE_OPTIONS}
          itemLabel="mục chờ duyệt"
          onPageChange={(nextPage) => setPageState({ itemsRef: items, page: nextPage })}
          onPageSizeChange={(nextSize) => {
            setPageSize(nextSize);
            setPageState({ itemsRef: items, page: 1 });
          }}
        />
      )}
    </div>
  );
}

/** Hàng chờ duyệt thống nhất: 5 tab nội dung dùng chung bảng mới dẫn thẳng sang `/review/[type]/[id]`. */
export function ReviewHubView() {
  const router = useRouter();
  const pathname = usePathname();
  const tab = parseTab(useSearchParams().get(REVIEW_HUB_TAB_PARAM));
  const [queue, setQueue] = useState<ReviewQueueData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ReviewQueueViewMode>(ReviewQueueViewMode.BY_SUBMITTER);
  const [activeItem, setActiveItem] = useState<ReviewQueueItem | null>(null);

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

  const selectTab = useCallback(
    (next: HubTab) => router.replace(next === REVIEW_HUB_ALL_TAB ? pathname : reviewHubRoute(next)),
    [router, pathname],
  );
  const handleOpenItem = useCallback(
    (item: ReviewQueueItem) => {
      if (item.type === ReviewQueueType.REPORT) {
        selectTab(ReviewQueueType.REPORT);
        return;
      }
      setActiveItem(item);
    },
    [selectTab],
  );
  const closeActiveItem = useCallback(() => setActiveItem(null), []);

  const tabClass = (active: boolean, empty: boolean) =>
    `shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold cursor-pointer border ${
      active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
    } ${empty && !active ? 'opacity-50' : ''}`;
  const countBadge = (n: number | undefined) => {
    if (!loading && (!n || n <= 0)) return null;
    return <span className="rounded-full bg-black/10 px-1.5 text-xs">{loading ? '…' : n}</span>;
  };
  const visibleQueueItems =
    tab === REVIEW_HUB_ALL_TAB
      ? (queue?.items ?? [])
      : (queue?.items ?? []).filter((item) => item.type === tab);
  const visibleTotal = queue?.total;
  const Panel = tab === REVIEW_HUB_ALL_TAB ? null : TYPE_PANEL[tab] ?? null;
  const emptyMessage = EMPTY_QUEUE_MESSAGES[tab];

  return (
    <div className="space-y-4 min-w-0">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 min-w-0 items-center gap-2 overflow-x-auto pb-1">
          <button type="button" onClick={() => selectTab(REVIEW_HUB_ALL_TAB)} className={tabClass(tab === REVIEW_HUB_ALL_TAB, !visibleTotal)}>
            Tất cả {countBadge(visibleTotal)}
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
        queue && (
          <div className="space-y-3">
            <div className="flex items-center justify-end">
              <div role="tablist" aria-label="Chế độ xem hàng chờ duyệt" className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {VIEW_MODE_OPTIONS.map((option) => {
                  const active = viewMode === option.mode;
                  return (
                    <button
                      key={option.mode}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setViewMode(option.mode)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                        active ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
            {viewMode === ReviewQueueViewMode.BY_SUBMITTER ? (
              <ReviewQueueGroupedView
                key={`${tab}-${viewMode}`}
                items={visibleQueueItems}
                emptyMessage={emptyMessage}
                onOpenItem={handleOpenItem}
                onOpen={selectTab}
              />
            ) : (
              <QueueTable
                key={`${tab}-${viewMode}`}
                items={visibleQueueItems}
                emptyMessage={emptyMessage}
                onOpenItem={handleOpenItem}
              />
            )}
          </div>
        )
      )}

      <ReviewDirectModalHost item={activeItem} onClose={closeActiveItem} onChanged={load} onSwitchTab={selectTab} />
    </div>
  );
}
