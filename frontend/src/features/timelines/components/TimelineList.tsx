'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import { ConfirmDeleteModal } from '@/components/common/CommonUi';
import { appToast } from '@/components/common/AppToastHost';
import {
  DEFAULT_PAGE_SIZE,
  TablePaginationBar,
  paginateItems,
} from '@/components/common/TablePaginationBar';
import { useRouteScrollRestoration } from '@/hooks/useSmartBack';
import {
  buildUrlWithReturnTo,
  getCurrentRelativeUrl,
  replaceCurrentUrlParams,
  saveRouteScroll,
} from '@/utils/navigation-state.util';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import {
  isTaxonomyManagerRole,
  USER_ROLE,
} from '@/services/auth/public-auth.service';
import {
  CmsOwnershipScope,
  useCmsAccess,
} from '@/services/auth/use-cms-access';
import {
  TimelineApiService,
  TopicApiService,
  type TimelineItem,
} from '@/services/entities/topic.service';
import type { TopicItem } from '@/types/models';
import {
  TimelineStatusFilter,
  buildTimelineTree,
  collectCollapsibleNodeIds,
  filterTimelines,
  flattenTimelineTree,
} from '../utils/timeline-hierarchy.util';
import { TimelineTreeRow } from './TimelineTreeRow';

const STATUS_FILTER_TABS: ReadonlyArray<readonly [TimelineStatusFilter, string]> = [
  [TimelineStatusFilter.ALL, 'Tất cả'],
  [TimelineStatusFilter.PUBLISHED, 'Đã xuất bản'],
  [TimelineStatusFilter.DRAFT, 'Bản nháp'],
  [TimelineStatusFilter.EMPTY_NODES, 'Chưa có mốc'],
];

const TOPIC_ID_QUERY_PARAM = 'topicId';
const DEFAULT_STAT_TONE = 'text-slate-900';
const TIMELINE_API_PAGE_LIMIT = 100;
const pad2 = (n: number) => String(n).padStart(2, '0');

function resolveInitialStatusFilter(raw: string | null): TimelineStatusFilter {
  if (!raw) return TimelineStatusFilter.ALL;
  const matched = Object.values(TimelineStatusFilter).find((v) => v === raw);
  return matched ?? TimelineStatusFilter.ALL;
}

async function fetchAllTimelines(): Promise<TimelineItem[]> {
  const firstPage = await TimelineApiService.list({
    page: 1,
    limit: TIMELINE_API_PAGE_LIMIT,
  });
  const totalPages = Math.max(1, firstPage.totalPages);
  if (totalPages === 1) return firstPage.items;

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, idx) =>
      TimelineApiService.list({
        page: idx + 2,
        limit: TIMELINE_API_PAGE_LIMIT,
      }),
    ),
  );
  return [firstPage, ...rest].flatMap((res) => res.items);
}

/** Danh sách dòng thời gian dạng cây N tầng theo Thời kỳ / Chủ đề, hỗ trợ thu/mở nhánh con & phân trang. */
export function TimelineList() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthSession();
  const access = useCmsAccess();
  const isReviewer = Boolean(user && isTaxonomyManagerRole(user.role));
  const isSuperAdmin = user?.role === USER_ROLE.SUPERADMIN;
  const currentUserId = user?.id ?? null;
  const [scopeOverride, setScopeOverride] = useState<CmsOwnershipScope | null>(null);
  const mineOnly =
    isReviewer &&
    (scopeOverride ?? access.defaultScope()) === CmsOwnershipScope.MINE;
  const [items, setItems] = useState<TimelineItem[]>([]);
  const [topicTree, setTopicTree] = useState<TopicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [statusFilter, setStatusFilter] = useState<TimelineStatusFilter>(() =>
    resolveInitialStatusFilter(searchParams.get('status')),
  );
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [deleting, setDeleting] = useState<TimelineItem | null>(null);

  useRouteScrollRestoration(APP_ROUTES.TIMELINES.LIST, !loading);

  useEffect(() => {
    const statusParam =
      statusFilter === TimelineStatusFilter.ALL ? '' : statusFilter;
    replaceCurrentUrlParams({ q: search.trim(), status: statusParam });
  }, [search, statusFilter]);

  const navigateWithReturn = (targetHref: string) => {
    saveRouteScroll(APP_ROUTES.TIMELINES.LIST);
    router.push(
      buildUrlWithReturnTo(
        targetHref,
        getCurrentRelativeUrl(APP_ROUTES.TIMELINES.LIST),
      ),
    );
  };

  const navigateToCreate = (topicId?: string | null) => {
    const target = topicId
      ? `${APP_ROUTES.TIMELINES.CREATE}?${TOPIC_ID_QUERY_PARAM}=${encodeURIComponent(topicId)}`
      : APP_ROUTES.TIMELINES.CREATE;
    navigateWithReturn(target);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [allTimelines, treeRes] = await Promise.all([
        fetchAllTimelines(),
        TopicApiService.getTopicTree().catch(() => [] as TopicItem[]),
      ]);
      setItems(allTimelines);
      setTopicTree(treeRes);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được danh sách dòng thời gian.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const scopedItems = useMemo(() => {
    if (!mineOnly) return items;
    if (!currentUserId) return [];
    return items.filter((t) => t.authorId === currentUserId);
  }, [items, mineOnly, currentUserId]);

  const stats = useMemo(() => {
    const totalTimelines = scopedItems.length;
    const totalNodes = scopedItems.reduce((sum, t) => sum + (t._count?.nodes ?? 0), 0);
    const emptyTimelines = scopedItems.filter((t) => (t._count?.nodes ?? 0) === 0).length;
    return { totalTimelines, totalNodes, emptyTimelines };
  }, [scopedItems]);

  const filteredItems = useMemo(
    () => filterTimelines(scopedItems, topicTree, search, statusFilter),
    [scopedItems, topicTree, search, statusFilter],
  );

  const treeNodes = useMemo(
    () => buildTimelineTree(filteredItems, topicTree),
    [filteredItems, topicTree],
  );

  const collapsibleIds = useMemo(
    () => collectCollapsibleNodeIds(treeNodes),
    [treeNodes],
  );

  const effectiveCollapsed = useMemo(
    () => (search.trim() ? {} : collapsedIds),
    [search, collapsedIds],
  );

  const visibleRows = useMemo(
    () => flattenTimelineTree(treeNodes, effectiveCollapsed),
    [treeNodes, effectiveCollapsed],
  );

  const paginated = useMemo(
    () => paginateItems(visibleRows, page, pageSize),
    [visibleRows, page, pageSize],
  );

  const areAllCollapsed =
    collapsibleIds.length > 0 &&
    collapsibleIds.every((id) => Boolean(effectiveCollapsed[id]));

  const toggleNodeCollapse = (nodeId: string) => {
    setCollapsedIds((prev) => ({ ...prev, [nodeId]: !prev[nodeId] }));
  };

  const toggleAllGroups = () => {
    if (areAllCollapsed) {
      setCollapsedIds({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const id of collapsibleIds) {
      next[id] = true;
    }
    setCollapsedIds(next);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    try {
      await appToast.promise(TimelineApiService.remove(target.id), {
        loading: { title: 'Đang xóa dòng thời gian...', message: target.title },
        success: { title: 'Đã xóa dòng thời gian', message: target.title },
        error: (err) => ({
          title: 'Xóa dòng thời gian thất bại',
          message: extractErrorMessage(err, 'Xoá dòng thời gian thất bại.'),
        }),
      });
      void load();
    } catch (err) {
      setError(extractErrorMessage(err, 'Xoá dòng thời gian thất bại.'));
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Quản lý dòng thời gian
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tổ chức dòng thời gian theo cây Thời kỳ / Chủ đề và liên kết sự kiện lịch sử trên HISGO.
          </p>
        </div>
        {isReviewer && (
          <button
            type="button"
            onClick={() => navigateToCreate()}
            className="primary-button !h-10 !px-4 !text-sm font-bold"
          >
            <Plus size={16} /> Tạo dòng thời gian
          </button>
        )}
      </div>

      {/* 3 thẻ thống kê tổng quan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            value: pad2(stats.totalTimelines),
            label: 'Dòng thời gian',
            tone: DEFAULT_STAT_TONE,
          },
          {
            value: stats.totalNodes.toLocaleString('vi-VN'),
            label: 'Mốc sự kiện',
            tone: DEFAULT_STAT_TONE,
          },
          {
            value: pad2(stats.emptyTimelines),
            label: 'Chưa có mốc',
            tone: stats.emptyTimelines > 0 ? 'text-amber-600' : DEFAULT_STAT_TONE,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
          >
            <div className={`text-3xl font-bold tracking-tight tabular-nums ${card.tone}`}>
              {card.value}
            </div>
            <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
              {card.label}
            </div>
          </div>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Bảng cây phân cấp N tầng */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTER_TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setStatusFilter(key);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  statusFilter === key
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            {isReviewer && (
              <div
                role="group"
                aria-label="Phạm vi dòng thời gian"
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold"
              >
                <button
                  type="button"
                  onClick={() => {
                    setScopeOverride(CmsOwnershipScope.MINE);
                    setPage(1);
                  }}
                  className={`h-full rounded-md px-2.5 transition cursor-pointer ${
                    mineOnly
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Của tôi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScopeOverride(CmsOwnershipScope.ALL);
                    setPage(1);
                  }}
                  className={`h-full rounded-md px-2.5 transition cursor-pointer ${
                    !mineOnly
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tất cả
                </button>
              </div>
            )}
            {collapsibleIds.length > 0 && !search.trim() && (
              <button
                type="button"
                onClick={toggleAllGroups}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer whitespace-nowrap"
              >
                {areAllCollapsed ? (
                  <>
                    <ChevronsUpDown size={13} />
                    <span>Mở rộng</span>
                  </>
                ) : (
                  <>
                    <ChevronsDownUp size={13} />
                    <span>Thu gọn</span>
                  </>
                )}
              </button>
            )}
            <div className="relative w-full sm:w-72">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm tiêu đề, chủ đề..."
                className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-7 text-xs text-slate-800 outline-none focus:border-slate-400 focus:bg-white"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Xoá tìm kiếm"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3">Tên dòng thời gian</th>
                <th className="px-4 py-3">Đường dẫn</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Số mốc</th>
                <th className="px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    Đang tải danh sách dòng thời gian…
                  </td>
                </tr>
              ) : paginated.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    {items.length === 0
                      ? 'Chưa có dòng thời gian nào.'
                      : 'Không có dòng thời gian nào phù hợp.'}
                  </td>
                </tr>
              ) : (
                paginated.pageItems.map((row) => (
                  <TimelineTreeRow
                    key={row.key}
                    row={row}
                    isReviewer={isReviewer}
                    currentUserId={currentUserId}
                    isSuperAdmin={isSuperAdmin}
                    onToggleCollapse={toggleNodeCollapse}
                    onCreateUnderTopic={(topicId) => navigateToCreate(topicId)}
                    onEditTimeline={(id) =>
                      navigateWithReturn(APP_ROUTES.TIMELINES.DETAIL(id))
                    }
                    onDeleteTimeline={(tl) => setDeleting(tl)}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        <TablePaginationBar
          currentPage={paginated.currentPage}
          totalPages={paginated.totalPages}
          totalItems={paginated.totalItems}
          startIndex={paginated.startIndex}
          endIndex={paginated.endIndex}
          pageSize={pageSize}
          itemLabel="dòng trong cây"
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
        />
      </section>

      <ConfirmDeleteModal
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        title={deleting?.title || ''}
        itemTypeLabel="dòng thời gian"
      />
    </div>
  );
}
