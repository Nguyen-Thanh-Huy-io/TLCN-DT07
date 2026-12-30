'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown } from 'lucide-react';
import { buildReviewDetailRoute } from '@/constants/routes';
import {
  DEFAULT_PAGE_SIZE_OPTIONS,
  TablePaginationBar,
  paginateItems,
} from '@/components/common/TablePaginationBar';
import { ReviewQueueType, type ReviewQueueItem } from '@/services/entities/dashboard.service';

export const REVIEW_TYPE_LABELS: Record<ReviewQueueType, string> = {
  [ReviewQueueType.REVISION]: 'Bản sửa',
  [ReviewQueueType.ARTICLE]: 'Bài viết',
  [ReviewQueueType.LESSON]: 'Bài học',
  [ReviewQueueType.LEARNING_PATH]: 'Lộ trình học',
  [ReviewQueueType.TIMELINE]: 'Dòng thời gian',
  [ReviewQueueType.BLOG]: 'Blog',
  [ReviewQueueType.REPORT]: 'Báo cáo cộng đồng',
};

export const TYPE_BADGE: Record<ReviewQueueType, string> = {
  [ReviewQueueType.REVISION]: 'bg-amber-100 text-amber-800',
  [ReviewQueueType.ARTICLE]: 'bg-sky-100 text-sky-800',
  [ReviewQueueType.LESSON]: 'bg-emerald-100 text-emerald-800',
  [ReviewQueueType.LEARNING_PATH]: 'bg-teal-100 text-teal-800',
  [ReviewQueueType.TIMELINE]: 'bg-indigo-100 text-indigo-800',
  [ReviewQueueType.BLOG]: 'bg-violet-100 text-violet-800',
  [ReviewQueueType.REPORT]: 'bg-rose-100 text-rose-800',
};

/** Chờ từ bấy nhiêu ngày trở lên thì tô đỏ. */
const OVERDUE_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_GROUPED_PAGE_SIZE = 10;

function getCalendarDayDiff(date: Date, nowDate: Date): number {
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const startOfNow = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
  return Math.max(0, Math.round((startOfNow - startOfDate) / DAY_MS));
}

export function waitingLabel(submittedAt: string, now: number): { text: string; overdue: boolean } {
  const date = new Date(submittedAt);
  const nowDate = new Date(now);
  if (!submittedAt || Number.isNaN(date.getTime()) || Number.isNaN(nowDate.getTime())) {
    return { text: '—', overdue: false };
  }
  const calendarDays = getCalendarDayDiff(date, nowDate);
  const text = calendarDays === 0 ? 'Hôm nay' : calendarDays === 1 ? 'Hôm qua' : `${calendarDays} ngày`;
  return { text, overdue: calendarDays >= OVERDUE_DAYS };
}

/** Định dạng thời điểm gửi duyệt theo ngày lịch địa phương, không chứa dấu `/`: vd `05:31 · Hôm nay`, `20:09 · Hôm qua`, `05:31 · 27 thg 12 (3 ngày)`. */
export function formatQueueSubmittedTime(submittedAt: string, now: number): { text: string; overdue: boolean } {
  const date = new Date(submittedAt);
  const nowDate = new Date(now);
  if (!submittedAt || Number.isNaN(date.getTime()) || Number.isNaN(nowDate.getTime())) {
    return { text: '—', overdue: false };
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const calendarDays = getCalendarDayDiff(date, nowDate);
  const overdue = calendarDays >= OVERDUE_DAYS;
  if (calendarDays === 0) {
    return { text: `${hh}:${mm} · Hôm nay`, overdue };
  }
  if (calendarDays === 1) {
    return { text: `${hh}:${mm} · Hôm qua`, overdue };
  }
  const day = date.getDate();
  const month = date.getMonth() + 1;
  return { text: `${hh}:${mm} · ${day} thg ${month} (${calendarDays} ngày)`, overdue };
}

export interface ReviewSubmitterGroup {
  key: string;
  submitterName: string;
  oldestSubmittedAt: string;
  oldestTimestamp: number;
  items: ReviewQueueItem[];
}

export function groupReviewQueueItems(items: ReviewQueueItem[]): ReviewSubmitterGroup[] {
  const groupMap = new Map<string, ReviewSubmitterGroup>();

  for (const item of items) {
    const key = item.submitterId || item.submitterName;
    const ts = new Date(item.submittedAt).getTime();
    const existing = groupMap.get(key);
    if (!existing) {
      groupMap.set(key, { key, submitterName: item.submitterName, oldestSubmittedAt: item.submittedAt, oldestTimestamp: ts, items: [item] });
      continue;
    }
    existing.items.push(item);
    if (ts < existing.oldestTimestamp) {
      existing.oldestTimestamp = ts;
      existing.oldestSubmittedAt = item.submittedAt;
    }
  }

  return Array.from(groupMap.values())
    .map((group) => ({
      ...group,
      items: [...group.items].sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()),
    }))
    .sort((a, b) => a.oldestTimestamp - b.oldestTimestamp);
}

export function getGroupTypeCounts(items: ReviewQueueItem[]): Array<{ type: ReviewQueueType; count: number }> {
  const counts = new Map<ReviewQueueType, number>();
  for (const item of items) counts.set(item.type, (counts.get(item.type) ?? 0) + 1);
  return Array.from(counts.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);
}

export interface ReviewQueueGroupedViewProps {
  items: ReviewQueueItem[];
  emptyMessage?: string;
  onOpenItem?: (item: ReviewQueueItem) => void;
  onOpen?: (type: ReviewQueueType) => void;
}

export function ReviewQueueGroupedView({
  items,
  emptyMessage = 'Không còn việc nào chờ duyệt.',
  onOpenItem,
  onOpen,
}: ReviewQueueGroupedViewProps) {
  const [now] = useState(() => Date.now());
  const [collapsedKeys, setCollapsedKeys] = useState<Set<string>>(() => new Set());
  const [pageSize, setPageSize] = useState(DEFAULT_GROUPED_PAGE_SIZE);
  const [pageState, setPageState] = useState<{ itemsRef: ReviewQueueItem[]; page: number }>({ itemsRef: items, page: 1 });

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()),
    [items],
  );
  const requestedPage = pageState.itemsRef === items ? pageState.page : 1;
  const pagination = useMemo(() => paginateItems(sortedItems, requestedPage, pageSize), [sortedItems, requestedPage, pageSize]);
  const groups = useMemo(() => groupReviewQueueItems(pagination.pageItems), [pagination.pageItems]);

  if (sortedItems.length === 0) {
    return (
      <p className="rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
        {emptyMessage}
      </p>
    );
  }

  const handleOpen = (item: ReviewQueueItem) => (onOpenItem ? onOpenItem(item) : onOpen?.(item.type));
  const toggleGroup = (key: string) =>
    setCollapsedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const allCollapsed = groups.every((group) => collapsedKeys.has(group.key));
  const toggleAllGroups = () => setCollapsedKeys(allCollapsed ? new Set() : new Set(groups.map((g) => g.key)));

  return (
    <div className="space-y-3">
      {groups.length > 1 && (
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-medium text-slate-500 tabular-nums">{groups.length} người gửi</span>
          <button
            type="button"
            onClick={toggleAllGroups}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
          >
            {allCollapsed ? <ChevronsUpDown size={14} aria-hidden="true" /> : <ChevronsDownUp size={14} aria-hidden="true" />}
            {allCollapsed ? 'Mở tất cả' : 'Thu gọn tất cả'}
          </button>
        </div>
      )}

      {groups.map((group) => {
        const isCollapsed = collapsedKeys.has(group.key);
        const oldestWaiting = waitingLabel(group.oldestSubmittedAt, now);
        const typeCounts = isCollapsed ? getGroupTypeCounts(group.items) : [];
        return (
          <section key={group.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => toggleGroup(group.key)}
              aria-expanded={!isCollapsed}
              className="flex w-full items-center justify-between gap-3 bg-slate-50/80 px-4 py-3 text-left transition hover:bg-slate-100/80 cursor-pointer"
            >
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                {isCollapsed ? (
                  <ChevronRight size={16} className="shrink-0 text-slate-500" aria-hidden="true" />
                ) : (
                  <ChevronDown size={16} className="shrink-0 text-slate-500" aria-hidden="true" />
                )}
                <span className="truncate text-sm font-bold text-slate-900">{group.submitterName}</span>
                {!isCollapsed ? (
                  <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">({group.items.length})</span>
                ) : (
                  <span className="flex flex-wrap items-center gap-1.5">
                    {typeCounts.map(({ type, count }) => (
                      <span key={type} className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${TYPE_BADGE[type]}`}>
                        {count} {REVIEW_TYPE_LABELS[type]}
                      </span>
                    ))}
                  </span>
                )}
              </div>
              {isCollapsed && (
                <span className={`shrink-0 text-xs font-semibold tabular-nums ${oldestWaiting.overdue ? 'text-rose-700' : 'text-slate-600'}`}>
                  Chờ lâu nhất: {oldestWaiting.text}
                </span>
              )}
            </button>

            {!isCollapsed && (
              <ul className="divide-y divide-slate-100">
                {group.items.map((item) => {
                  const formattedTime = formatQueueSubmittedTime(item.submittedAt, now);
                  const detailHref = buildReviewDetailRoute(item.type, item.id);
                  return (
                    <li key={`${item.type}-${item.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-slate-50/60">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{item.title}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${TYPE_BADGE[item.type]}`}>
                          {REVIEW_TYPE_LABELS[item.type]}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-4">
                        <span
                          className={`text-right text-xs font-semibold tabular-nums whitespace-nowrap ${formattedTime.overdue ? 'text-rose-700' : 'text-slate-500'}`}
                        >
                          {formattedTime.text}
                        </span>
                        {detailHref ? (
                          <Link
                            href={detailHref}
                            className="rounded-lg bg-[#8B261E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#731F18] whitespace-nowrap"
                          >
                            Xem &amp; duyệt
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpen(item)}
                            className="rounded-lg bg-[#8B261E] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#731F18] cursor-pointer whitespace-nowrap"
                          >
                            Xem &amp; duyệt
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      {sortedItems.length > DEFAULT_GROUPED_PAGE_SIZE && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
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
        </div>
      )}
    </div>
  );
}
