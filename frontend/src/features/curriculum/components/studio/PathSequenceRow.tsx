'use client';

import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronRight,
  Pencil,
  Trash2,
  Users,
} from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import type { LearningPathItem } from '@/services/entities/learner.service';
import { StatusPill } from '@/features/articles/components/ArticleList';
import { PendingRevisionBadge } from '@/features/revisions/PendingRevisionBadge';
import { ACTIVATE_KEYS, countPathMetrics } from './learning-path-list.util';

const DEFAULT_PASS_SCORE = 70;

export function PathSequenceRow({
  path,
  orderLabel,
  prerequisiteTitle,
  pendingRevision,
  onSelect,
  onEditPath,
  onDeletePath,
  canDeletePath,
  onMoveUp,
  onMoveDown,
  isFirst = true,
  isLast = true,
}: {
  readonly path: LearningPathItem;
  readonly orderLabel: string | null;
  readonly prerequisiteTitle?: string | null;
  readonly pendingRevision?: ContentRevisionItem;
  readonly onSelect: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly canDeletePath: boolean;
  readonly onMoveUp?: () => void;
  readonly onMoveDown?: () => void;
  readonly isFirst?: boolean;
  readonly isLast?: boolean;
}) {
  const { lessonCount } = countPathMetrics(path);
  const enrolledCount = path._count?.enrollments ?? 0;
  const passScore =
    path.stageExamPassScore ??
    path.stageExamQuiz?.passingScorePercent ??
    DEFAULT_PASS_SCORE;
  const showReorder = Boolean(onMoveUp && onMoveDown && !(isFirst && isLast));

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(path.id)}
      onKeyDown={(e) => {
        if (ACTIVATE_KEYS.has(e.key)) {
          e.preventDefault();
          onSelect(path.id);
        }
      }}
      className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/80 cursor-pointer"
    >
      <span className="flex w-5 shrink-0 items-center justify-center text-xs font-medium tabular-nums text-slate-400">
        {orderLabel ?? <BookOpen size={14} className="text-slate-400" />}
      </span>

      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-slate-900">
          {path.title}
        </div>
        {path.status === ContentStatus.REJECTED && path.rejectionReason && (
          <p
            title={`Lý do từ chối: ${path.rejectionReason}`}
            className="mt-0.5 line-clamp-1 text-xs font-medium text-rose-700"
          >
            Lý do từ chối: {path.rejectionReason}
          </p>
        )}
        {(prerequisiteTitle || path.description) && (
          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
            {prerequisiteTitle ? `Sau: ${prerequisiteTitle}` : ''}
            {prerequisiteTitle && path.description ? ' · ' : ''}
            {path.description ?? ''}
          </p>
        )}
      </div>

      <div className="hidden shrink-0 items-center gap-2 text-xs text-slate-400 tabular-nums md:flex">
        <span>{lessonCount} bài</span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
            enrolledCount > 0
              ? 'bg-slate-100 text-slate-700'
              : 'bg-slate-50 text-slate-400'
          }`}
        >
          <Users size={11} aria-hidden="true" />
          {enrolledCount} học viên
        </span>
        {path.stageExamQuiz && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-slate-600">Thi {passScore}%</span>
          </>
        )}
      </div>

      <div
        className="flex shrink-0 items-center gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        <StatusPill status={path.status} />
        <PendingRevisionBadge
          revision={pendingRevision}
          editHref={`${APP_ROUTES.CURRICULUM}?pathId=${encodeURIComponent(path.id)}`}
        />
        {showReorder && (
          <>
            <button
              type="button"
              disabled={isFirst}
              title="Đưa chặng lên"
              aria-label={`Đưa ${path.title} lên`}
              onClick={onMoveUp}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
            >
              <ArrowUp size={13} />
            </button>
            <button
              type="button"
              disabled={isLast}
              title="Đưa chặng xuống"
              aria-label={`Đưa ${path.title} xuống`}
              onClick={onMoveDown}
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
            >
              <ArrowDown size={13} />
            </button>
          </>
        )}
        {onEditPath && (
          <button
            type="button"
            title="Sửa thông tin lộ trình"
            aria-label={`Sửa ${path.title}`}
            onClick={() => onEditPath(path)}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <Pencil size={14} />
          </button>
        )}
        {canDeletePath && onDeletePath && (
          <button
            type="button"
            title="Xóa lộ trình"
            aria-label={`Xóa ${path.title}`}
            onClick={() => onDeletePath(path)}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        )}
        <ChevronRight size={15} className="ml-0.5 text-slate-400" />
      </div>
    </div>
  );
}
