'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight, Eye } from 'lucide-react';
import { ContentStatus, KeyboardKey } from '@/constants/enums';
import { buildReviewDetailRoute } from '@/constants/routes';
import { ReviewQueueType } from '@/services/entities/dashboard.service';
import type { LearningPathItem } from '@/services/entities/learner.service';
import { StatusPill } from '@/features/articles/components/ArticleList';

export interface StageStats {
  readonly chapterCount: number;
  readonly publishedLessons: number;
  readonly pendingLessons: number;
  readonly draftLessons: number;
  readonly totalLessons: number;
  readonly canBatchApprove: boolean;
}

export enum RejectTargetKind {
  PATH = 'PATH',
  TRACK = 'TRACK',
}

export type RejectTarget =
  | { kind: RejectTargetKind.PATH; item: LearningPathItem }
  | { kind: RejectTargetKind.TRACK; trackId: string; trackTitle: string };

export interface TrackGroup {
  trackId: string;
  trackTitle: string;
  trackCreatedBy: string | null;
  stages: LearningPathItem[];
}

export function computePathStats(item: LearningPathItem): StageStats {
  const chapters = item.chapters ?? [];
  const allLessons = chapters.flatMap((c) => c.chapterLessons ?? []);
  const publishedLessons = allLessons.filter((cl) => cl.lesson?.status === ContentStatus.PUBLISHED).length;
  const pendingLessons = allLessons.filter((cl) => cl.lesson?.status === ContentStatus.PENDING_REVIEW).length;
  const draftLessons = allLessons.filter((cl) => cl.lesson?.status === ContentStatus.DRAFT).length;
  const totalLessons = allLessons.length;
  return {
    chapterCount: chapters.length,
    publishedLessons,
    pendingLessons,
    draftLessons,
    totalLessons,
    canBatchApprove: totalLessons > 0 && draftLessons === 0 && publishedLessons + pendingLessons === totalLessons,
  };
}

export function RejectReasonModal({
  heading,
  submitting,
  onClose,
  onConfirm,
}: {
  heading: string;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE && !submitting) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) return setValidationError('Vui lòng nhập lý do từ chối.');
    setValidationError(null);
    await onConfirm(trimmed);
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      onClick={() => !submitting && onClose()}
    >
      <div className="modal-container" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{heading}</h2>
          <button type="button" className="modal-close" aria-label="Đóng hộp thoại" disabled={submitting} onClick={onClose}>
            ×
          </button>
        </div>
        <form className="modal-body" onSubmit={(e) => void handleSubmit(e)}>
          <label className="field">
            <span>
              Lý do từ chối <b>*</b>
            </span>
            <textarea
              rows={4}
              value={reason}
              disabled={submitting}
              onChange={(e) => {
                setReason(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Nêu rõ các điểm cần bổ sung hoặc chỉnh sửa..."
            />
          </label>
          {validationError && (
            <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
              {validationError}
            </p>
          )}
          <div className="modal-footer mt-4 flex justify-end gap-2">
            <button type="button" className="secondary-button" disabled={submitting} onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="danger-button" disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Xác nhận Từ chối'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function StageLessonSummaryBadge({ stats }: { stats: StageStats }) {
  const badgeClass =
    stats.totalLessons === 0 || stats.draftLessons > 0
      ? 'bg-rose-50 text-rose-700 border border-rose-200'
      : stats.pendingLessons > 0
        ? 'bg-amber-50 text-amber-800 border border-amber-200'
        : 'bg-emerald-50 text-emerald-800 border border-emerald-200';
  const parts: string[] = [`${stats.chapterCount} chương`];
  if (stats.publishedLessons > 0) parts.push(`${stats.publishedLessons} đã duyệt`);
  if (stats.pendingLessons > 0) parts.push(`${stats.pendingLessons} chờ duyệt`);
  if (stats.draftLessons > 0) parts.push(`${stats.draftLessons} còn nháp`);
  if (stats.totalLessons === 0) parts.push('chưa có bài');

  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${badgeClass}`}>
      {parts.join(' · ')}
    </span>
  );
}

export function StageReviewItem({
  item,
  orderLabel,
  prerequisiteTitle,
  isOwn,
  isBusy,
  expanded,
  onToggleExpand,
  onPreviewLesson,
  onApprove,
  onOpenReject,
  showSingleActions,
}: {
  item: LearningPathItem;
  orderLabel?: string;
  prerequisiteTitle?: string | null;
  isOwn: boolean;
  isBusy: boolean;
  expanded: boolean;
  onToggleExpand: () => void;
  onPreviewLesson: (lessonId: string) => void;
  onApprove: () => void;
  onOpenReject: () => void;
  showSingleActions: boolean;
}) {
  const stats = computePathStats(item);
  const allLessons = (item.chapters ?? []).flatMap((ch) =>
    (ch.chapterLessons ?? []).map((cl) => ({ chapterTitle: ch.title, lesson: cl.lesson })),
  );
  const detailHref = buildReviewDetailRoute(ReviewQueueType.LEARNING_PATH, item.id);

  return (
    <div className="border-t border-slate-100 first:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50/70 transition-colors">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={expanded ? `Thu gọn ${item.title}` : `Xem bài trong ${item.title}`}
            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {orderLabel && <span className="text-xs font-semibold tabular-nums text-slate-400">{orderLabel}</span>}
              {detailHref ? (
                <Link href={detailHref} className="text-sm font-semibold text-slate-900 hover:text-[#8B261E] hover:underline">
                  {item.title}
                </Link>
              ) : (
                <span className="text-sm font-semibold text-slate-900">{item.title}</span>
              )}
              <StageLessonSummaryBadge stats={stats} />
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {prerequisiteTitle ? `Sau: ${prerequisiteTitle}` : 'Bắt đầu tự do'}
              {' · '}
              {new Date(item.updatedAt).toLocaleDateString('vi-VN')}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {detailHref && (
            <Link
              href={detailHref}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <Eye size={12} />
              <span>Xem &amp; duyệt</span>
            </Link>
          )}
          <button
            type="button"
            onClick={onToggleExpand}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            {expanded ? 'Ẩn bài' : `Bài (${stats.totalLessons})`}
          </button>
          {showSingleActions &&
            (isOwn ? (
              <span className="text-xs font-medium text-amber-700">Của bạn</span>
            ) : (
              <>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onOpenReject}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer disabled:opacity-50"
                >
                  Từ chối
                </button>
                <button
                  type="button"
                  disabled={isBusy || !stats.canBatchApprove}
                  title={stats.canBatchApprove ? 'Duyệt lộ trình kèm bài học chờ duyệt' : 'Còn bài học nháp'}
                  onClick={onApprove}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 transition cursor-pointer disabled:opacity-50"
                >
                  Duyệt &amp; Xuất bản
                </button>
              </>
            ))}
        </div>
      </div>

      {expanded && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 pl-12">
          {allLessons.length === 0 ? (
            <p className="text-xs text-slate-400">Chặng này chưa có bài học nào.</p>
          ) : (
            <ul className="space-y-1.5">
              {allLessons.map(({ chapterTitle, lesson }) => (
                <li
                  key={lesson.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-semibold text-slate-900">{lesson.title}</span>
                    <span className="ml-2 text-slate-400">({chapterTitle})</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusPill status={lesson.status as ContentStatus} />
                    {lesson.status === ContentStatus.DRAFT ? (
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-500">
                        Chưa gửi duyệt
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPreviewLesson(lesson.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <Eye size={12} />
                        <span>Xem trước</span>
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
