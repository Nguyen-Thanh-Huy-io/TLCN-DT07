'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronsDownUp, ChevronsUpDown, Plus, Search, X } from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import { ConfirmDeleteModal } from '@/components/common/CommonUi';
import { appToast } from '@/components/common/AppToastHost';
import { DEFAULT_PAGE_SIZE, TablePaginationBar, paginateItems } from '@/components/common/TablePaginationBar';
import { useRouteScrollRestoration } from '@/hooks/useSmartBack';
import { buildUrlWithReturnTo, getCurrentRelativeUrl, replaceCurrentUrlParams, saveRouteScroll } from '@/utils/navigation-state.util';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import { CmsAction, CmsResource, useCmsAccess } from '@/services/auth/use-cms-access';
import { CmsContentPreviewModal, CmsPreviewKind } from '@/features/revisions/CmsContentPreviewModal';
import { usePendingRevisionMap } from '@/features/revisions/usePendingRevisionMap';
import { TimelineApiService, TopicApiService, type TimelineItem } from '@/services/entities/topic.service';
import type { TopicItem } from '@/types/models';
import { TimelineStatusFilter, buildTimelineTree, collectCollapsibleNodeIds, filterTimelines, flattenTimelineTree } from '../utils/timeline-hierarchy.util';
import { TimelineTreeRow } from './TimelineTreeRow';

const STATUS_FILTER_TABS: ReadonlyArray<readonly [TimelineStatusFilter, string]> = [
  [TimelineStatusFilter.ALL, 'Tất cả'],
  [TimelineStatusFilter.PUBLISHED, 'Đã xuất bản'],
  [TimelineStatusFilter.PENDING_REVIEW, 'Chờ duyệt'],
  [TimelineStatusFilter.DRAFT, 'Bản nháp'],
  [TimelineStatusFilter.REJECTED, 'Cần sửa'],
  [TimelineStatusFilter.ARCHIVED, 'Đã lưu trữ'],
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

/** Chỉ tải dòng thời gian của chính người đăng nhập (lọc ở server, phân trang khi > 100). */
async function fetchMyTimelines(): Promise<TimelineItem[]> {
  const query = { mine: true, limit: TIMELINE_API_PAGE_LIMIT };
  const firstPage = await TimelineApiService.list({ ...query, page: 1 });
  if (firstPage.totalPages <= 1) return firstPage.items;
  const rest = await Promise.all(
    Array.from({ length: firstPage.totalPages - 1 }, (_, i) =>
      TimelineApiService.list({ ...query, page: i + 2 }),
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
  const canCreate = access.can(CmsAction.CREATE, CmsResource.TIMELINE);
  const canArchive = access.can(CmsAction.ARCHIVE, CmsResource.TIMELINE);
  const isSuperAdmin = user?.role === USER_ROLE.SUPERADMIN;
  const currentUserId = user?.id ?? null;
  const pendingRevisions = usePendingRevisionMap('TIMELINE');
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
  const [previewTimelineId, setPreviewTimelineId] = useState<string | null>(null);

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
    navigateWithReturn(
      topicId
        ? `${APP_ROUTES.TIMELINES.CREATE}?${TOPIC_ID_QUERY_PARAM}=${encodeURIComponent(topicId)}`
        : APP_ROUTES.TIMELINES.CREATE,
    );
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [allTimelines, treeRes] = await Promise.all([
        fetchMyTimelines(),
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
    if (!currentUserId) return [];
    return items.filter((t) => t.authorId === currentUserId);
  }, [items, currentUserId]);

  const stats = useMemo(() => {
    const nodeCounts = scopedItems.map((t) => t._count?.nodes ?? 0);
    return {
      totalTimelines: scopedItems.length,
      totalNodes: nodeCounts.reduce((sum, n) => sum + n, 0),
      emptyTimelines: nodeCounts.filter((n) => n === 0).length,
    };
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
    setCollapsedIds(
      areAllCollapsed ? {} : Object.fromEntries(collapsibleIds.map((id) => [id, true])),
    );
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
        {canCreate && (
          <button
            type="button"
            onClick={() => navigateToCreate()}
            className="primary-button !h-10 !px-4 !text-sm font-bold"
          >
            <Plus size={16} /> Tạo dòng thời gian
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { value: pad2(stats.totalTimelines), label: 'Dòng thời gian', tone: DEFAULT_STAT_TONE },
          { value: stats.totalNodes.toLocaleString('vi-VN'), label: 'Mốc sự kiện', tone: DEFAULT_STAT_TONE },
          { value: pad2(stats.emptyTimelines), label: 'Chưa có mốc', tone: stats.emptyTimelines > 0 ? 'text-amber-600' : DEFAULT_STAT_TONE },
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

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col gap-2.5 border-b border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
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
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-8 text-xs sm:text-sm text-slate-800 outline-none focus:border-slate-400 focus:bg-white"
            />
            {search && (
              <button
                type="button"
                aria-label="Xoá tìm kiếm"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as TimelineStatusFilter);
              setPage(1);
            }}
            className="h-9 shrink-0 rounded-lg border border-slate-200 bg-white px-3 text-xs sm:text-sm font-medium text-slate-700 outline-none focus:border-slate-400 cursor-pointer"
          >
            {STATUS_FILTER_TABS.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>

          {collapsibleIds.length > 0 && !search.trim() && (
            <button
              type="button"
              onClick={toggleAllGroups}
              className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              {areAllCollapsed ? <ChevronsUpDown size={14} /> : <ChevronsDownUp size={14} />}
              <span>{areAllCollapsed ? 'Mở rộng' : 'Thu gọn'}</span>
            </button>
          )}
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
              {loading || paginated.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">
                    {loading
                      ? 'Đang tải danh sách dòng thời gian…'
                      : scopedItems.length === 0
                        ? 'Chưa có dòng thời gian nào của bạn.'
                        : 'Không có dòng thời gian nào phù hợp.'}
                  </td>
                </tr>
              ) : (
                paginated.pageItems.map((row) => (
                  <TimelineTreeRow
                    key={row.key}
                    row={row}
                    pendingRevision={row.timeline ? pendingRevisions.get(row.timeline.id) : undefined}
                    isReviewer={canArchive}
                    canCreate={canCreate}
                    currentUserId={currentUserId}
                    isSuperAdmin={isSuperAdmin}
                    onToggleCollapse={toggleNodeCollapse}
                    onCreateUnderTopic={(topicId) => navigateToCreate(topicId)}
                    onEditTimeline={(id) => navigateWithReturn(APP_ROUTES.TIMELINES.DETAIL(id))}
                    onPreviewTimeline={(id) => setPreviewTimelineId(id)}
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
      <CmsContentPreviewModal
        isOpen={Boolean(previewTimelineId)}
        kind={CmsPreviewKind.TIMELINE}
        contentId={previewTimelineId}
        onClose={() => setPreviewTimelineId(null)}
        onChanged={() => {
          void load();
        }}
      />
    </div>
  );
}
