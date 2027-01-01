'use client';

import React from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  FolderOpen,
  Landmark,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import type { TimelineItem } from '@/services/entities/topic.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { StatusPill } from '@/features/articles/components/ArticleList';
import { PendingRevisionBadge } from '@/features/revisions/PendingRevisionBadge';
import {
  TimelineRowKind,
  type TimelineVisibleRow,
} from '../utils/timeline-hierarchy.util';

const DEPTH_PADDING_CLASSES = [
  'pl-0',
  'pl-6',
  'pl-12',
  'pl-16',
  'pl-20',
] as const;

const DEPTH_RAIL_LEFT_PX = [12, 36, 60, 76] as const;

const ICON_BTN_CLASS =
  'rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer';

export interface TimelineTreeRowProps {
  readonly row: TimelineVisibleRow;
  readonly pendingRevision?: ContentRevisionItem;
  readonly isReviewer?: boolean;
  readonly canCreate?: boolean;
  readonly currentUserId?: string | null;
  readonly isSuperAdmin?: boolean;
  readonly onToggleCollapse: (nodeId: string) => void;
  readonly onCreateUnderTopic: (topicId: string | null) => void;
  readonly onEditTimeline: (timelineId: string) => void;
  readonly onPreviewTimeline?: (timelineId: string) => void;
  readonly onDeleteTimeline: (timeline: TimelineItem) => void;
}

function getRowBgClass(isGroupOnly: boolean, isCollapsible: boolean): string {
  if (isGroupOnly) return 'bg-slate-50/80 hover:bg-slate-100/70';
  if (isCollapsible) return 'bg-slate-50/40 hover:bg-slate-50';
  return 'hover:bg-slate-50/70';
}

function getIconBoxClass(row: TimelineVisibleRow): string {
  if (row.timeline === null) {
    return 'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50';
  }
  if (row.rowKind === TimelineRowKind.EXTRA_TIMELINE) {
    return 'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#7A1F24]/20 bg-[#7A1F24]/5';
  }
  return 'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white';
}

function renderRowIcon(row: TimelineVisibleRow) {
  if (row.timeline === null) {
    return <FolderOpen size={15} className="text-amber-600" />;
  }
  if (row.isCollapsible) {
    return <Landmark size={15} className="text-[#7A1F24]" />;
  }
  const clockClass =
    row.rowKind === TimelineRowKind.EXTRA_TIMELINE
      ? 'text-[#7A1F24]'
      : 'text-slate-600';
  return <Clock size={15} className={clockClass} />;
}

function renderCreateAction(
  row: TimelineVisibleRow,
  onCreateUnderTopic: (topicId: string | null) => void,
) {
  if (row.rowKind !== TimelineRowKind.NODE || row.topicId === null) {
    return null;
  }
  const label = row.parentName ?? row.title;
  if (row.timeline === null) {
    return (
      <button
        type="button"
        title={`Thêm dòng thời gian trong "${label}"`}
        onClick={() => onCreateUnderTopic(row.topicId)}
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800 transition-colors hover:bg-amber-100 cursor-pointer"
      >
        <Plus size={13} />
        <span>Thêm dòng</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      title={`Thêm dòng thời gian khác trong "${label}"`}
      onClick={() => onCreateUnderTopic(row.topicId)}
      className="rounded-lg border border-slate-200 bg-white p-1.5 text-blue-600 transition-colors hover:bg-blue-50 cursor-pointer"
    >
      <Plus size={14} />
    </button>
  );
}

function renderCollapseControl(
  row: TimelineVisibleRow,
  onToggleCollapse: (nodeId: string) => void,
) {
  if (!row.isCollapsible) {
    return (
      <span
        aria-hidden="true"
        className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center"
      >
        {row.depth > 0 ? (
          <span className="flex items-center">
            <span className="h-px w-2.5 bg-slate-300" />
            <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
          </span>
        ) : null}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggleCollapse(row.nodeId);
      }}
      aria-label={row.isCollapsed ? 'Mở rộng nhánh' : 'Thu gọn nhánh'}
      className="mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
    >
      {row.isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
    </button>
  );
}

function renderStatusCell(
  tl: TimelineItem | null,
  directNodeCount: number,
  isCollapsed: boolean,
  pendingRevision?: ContentRevisionItem,
) {
  if (!tl) {
    return (
      <span className="text-xs font-medium text-slate-500">
        {isCollapsed ? 'Đang thu gọn' : 'Đang mở rộng'}
      </span>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <StatusPill status={tl.status} />
      <PendingRevisionBadge
        revision={pendingRevision}
        editHref={APP_ROUTES.TIMELINES.DETAIL(tl.id)}
      />
      {directNodeCount === 0 && (
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
          Chưa có mốc
        </span>
      )}
    </div>
  );
}

function renderNodeCountCell(
  tl: TimelineItem | null,
  directNodeCount: number,
  subtreeNodeCount: number,
  isCollapsible: boolean,
) {
  if (tl === null) {
    return (
      <div
        className="flex flex-col items-end leading-tight"
        title={`Tổng cộng ${subtreeNodeCount} mốc trong toàn bộ nhánh con`}
      >
        <span className="font-semibold tabular-nums text-slate-800">
          {subtreeNodeCount}
        </span>
        <span className="mt-0.5 text-[11px] font-normal text-slate-500">
          toàn nhánh
        </span>
      </div>
    );
  }

  if (isCollapsible && subtreeNodeCount !== directNodeCount) {
    return (
      <div
        className="flex flex-col items-end leading-tight"
        title={`${directNodeCount} mốc trực tiếp của dòng thời gian này · ${subtreeNodeCount} mốc tính cả nhánh con`}
      >
        <span className="font-semibold tabular-nums text-slate-800">
          {directNodeCount}
        </span>
        <span className="mt-0.5 text-[11px] font-normal text-slate-500">
          Tổng nhánh: {subtreeNodeCount}
        </span>
      </div>
    );
  }

  return (
    <span className="font-semibold tabular-nums text-slate-800">
      {directNodeCount}
    </span>
  );
}

function formatTimelineAuthorLabel(tl: TimelineItem | null): string | null {
  if (!tl?.author) return null;
  const name = tl.author.fullName || tl.author.username;
  return name ? `Người tạo: ${name}` : null;
}

function formatTimelineRejectionNote(tl: TimelineItem | null): string | null {
  if (!tl || tl.status !== ContentStatus.REJECTED || !tl.rejectionReason) {
    return null;
  }
  return tl.rejectionReason;
}

function canEditTimelineRow(
  tl: TimelineItem | null,
  canCreate: boolean,
  currentUserId: string | null | undefined,
): boolean {
  if (!tl) return false;
  return Boolean(canCreate && currentUserId && tl.authorId === currentUserId);
}

function renderTimelineRowActions(params: {
  tl: TimelineItem;
  publicHref: string | null;
  canEditRow: boolean;
  canDeleteRow: boolean;
  onPreviewTimeline?: (timelineId: string) => void;
  onEditTimeline: (timelineId: string) => void;
  onDeleteTimeline: (timeline: TimelineItem) => void;
}) {
  const { tl, publicHref, canEditRow, canDeleteRow, onPreviewTimeline, onEditTimeline, onDeleteTimeline } = params;
  const isPublished = tl.status === ContentStatus.PUBLISHED;
  return (
    <>
      {isPublished && publicHref && (
        <button
          type="button"
          title="Xem trang công khai"
          aria-label="Xem trang công khai"
          onClick={() => window.open(publicHref, '_blank', 'noopener,noreferrer')}
          className={ICON_BTN_CLASS}
        >
          <ExternalLink size={14} />
        </button>
      )}
      {onPreviewTimeline && (
        <button
          type="button"
          title="Xem trước"
          aria-label="Xem trước"
          onClick={() => onPreviewTimeline(tl.id)}
          className={ICON_BTN_CLASS}
        >
          <Eye size={14} />
        </button>
      )}
      {canEditRow && (
        <button
          type="button"
          title="Chỉnh sửa"
          aria-label="Chỉnh sửa"
          onClick={() => onEditTimeline(tl.id)}
          className={ICON_BTN_CLASS}
        >
          <Pencil size={14} />
        </button>
      )}
      {!canEditRow && !onPreviewTimeline && (
        <button
          type="button"
          title="Xem chi tiết"
          aria-label="Xem chi tiết"
          onClick={() => onEditTimeline(tl.id)}
          className={ICON_BTN_CLASS}
        >
          <Eye size={14} />
        </button>
      )}
      {canDeleteRow && (
        <button
          type="button"
          title="Xoá dòng thời gian"
          aria-label="Xoá dòng thời gian"
          onClick={() => onDeleteTimeline(tl)}
          className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
        >
          <Trash2 size={14} />
        </button>
      )}
    </>
  );
}

/** Một dòng trong bảng cây N tầng quản lý dòng thời gian CMS. */
export function TimelineTreeRow({
  row,
  pendingRevision,
  isReviewer = true,
  canCreate,
  currentUserId = null,
  isSuperAdmin = false,
  onToggleCollapse,
  onCreateUnderTopic,
  onEditTimeline,
  onPreviewTimeline,
  onDeleteTimeline,
}: TimelineTreeRowProps) {
  const indentClass =
    DEPTH_PADDING_CLASSES[Math.min(row.depth, DEPTH_PADDING_CLASSES.length - 1)];
  const tl = row.timeline;
  const publicHref = tl ? PUBLIC_ROUTES.TIMELINE(tl.slug) : null;
  const isPublished = tl?.status === ContentStatus.PUBLISHED;
  const directNodeCount = tl ? tl._count?.nodes ?? 0 : row.nodeCount;
  const rowBgClass = getRowBgClass(tl === null, row.isCollapsible);
  const authorLabel = formatTimelineAuthorLabel(tl);
  const rejectionNote = formatTimelineRejectionNote(tl);
  const effectiveCanCreate = canCreate ?? isReviewer;
  const canEditRow = canEditTimelineRow(tl, effectiveCanCreate, currentUserId);
  const canDeleteRow = Boolean(
    tl && tl.status !== ContentStatus.PUBLISHED && (isSuperAdmin || canEditRow),
  );

  const handleRowClick = () => {
    if (tl) {
      onEditTimeline(tl.id);
      return;
    }
    if (row.isCollapsible) {
      onToggleCollapse(row.nodeId);
    }
  };

  return (
    <tr
      onClick={handleRowClick}
      className={`${rowBgClass} transition-colors cursor-pointer`}
    >
      <td className="px-5 py-3">
        <div className={`relative flex items-start gap-2.5 ${indentClass}`}>
          {Array.from({ length: Math.min(row.depth, DEPTH_RAIL_LEFT_PX.length) }, (_, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              style={{ left: `${DEPTH_RAIL_LEFT_PX[idx]}px` }}
              className="pointer-events-none absolute -top-3 -bottom-3 w-px bg-slate-200"
            />
          ))}
          {renderCollapseControl(row, onToggleCollapse)}

          <span className={getIconBoxClass(row)}>
            {renderRowIcon(row)}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <strong
                className={
                  row.isCollapsible || tl === null
                    ? 'font-bold text-slate-900'
                    : 'font-semibold text-slate-900'
                }
              >
                {row.title}
              </strong>

              {row.rowKind === TimelineRowKind.EXTRA_TIMELINE && (
                <span className="rounded-md border border-[#7A1F24]/20 bg-[#7A1F24]/5 px-1.5 py-0.5 text-[10px] font-medium text-[#7A1F24]">
                  Dòng thời gian
                </span>
              )}

              {!row.isUncategorized &&
                row.displayOrder < Number.MAX_SAFE_INTEGER && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-500">
                    #{row.displayOrder}
                  </span>
                )}

              {row.showParentBadge && row.parentName && (
                <span className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  {row.parentName}
                </span>
              )}

              {row.isCollapsible && (
                <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  {row.totalTimelines} dòng thời gian
                </span>
              )}
            </div>

            {row.description && (
              <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                {row.description}
              </p>
            )}
            {authorLabel && (
              <p className="mt-0.5 text-[11px] text-slate-400">
                {authorLabel}
              </p>
            )}
            {rejectionNote && (
              <p
                title={`Cần sửa: ${rejectionNote}`}
                className="mt-0.5 line-clamp-1 text-[11px] font-medium text-rose-700"
              >
                Cần sửa: {rejectionNote}
              </p>
            )}
          </div>
        </div>
      </td>

      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
        {publicHref && isPublished ? (
          <a
            href={publicHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex max-w-[230px] items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700 hover:bg-slate-200/70 hover:text-slate-900"
          >
            <span className="truncate">{publicHref}</span>
            <ExternalLink size={11} className="shrink-0 text-slate-400" />
          </a>
        ) : publicHref ? (
          <span className="inline-flex max-w-[230px] items-center rounded-md bg-slate-100/70 px-2 py-1 font-mono text-xs text-slate-500">
            <span className="truncate">{publicHref}</span>
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        )}
      </td>

      <td className="px-4 py-3">
        {renderStatusCell(tl, directNodeCount, row.isCollapsed, pendingRevision)}
      </td>

      <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-800">
        {renderNodeCountCell(tl, directNodeCount, row.nodeCount, row.isCollapsible)}
      </td>

      <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-end gap-1.5">
          {effectiveCanCreate && renderCreateAction(row, onCreateUnderTopic)}
          {tl &&
            renderTimelineRowActions({
              tl,
              publicHref,
              canEditRow,
              canDeleteRow,
              onPreviewTimeline,
              onEditTimeline,
              onDeleteTimeline,
            })}
        </div>
      </td>
    </tr>
  );
}
