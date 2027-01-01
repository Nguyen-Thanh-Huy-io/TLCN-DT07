'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import { ExternalLink, Loader2, RotateCcw, X } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { SmartBackButton } from '@/components/common/SmartBackButton';
import { ReviewViewMode, type ReviewPreviewModel } from './review-preview.registry';
import { ReviewPreviewStage } from './RevisionPreviewStages';
import { ReviewActionFooter } from './ReviewWorkspaceFooter';

const PRESENTATION_PAGE = 'page' as const;
const PRESENTATION_MODAL = 'modal' as const;
type WorkspacePresentation = typeof PRESENTATION_MODAL | typeof PRESENTATION_PAGE;

export interface ContentReviewWorkspaceModalProps {
  isOpen: boolean;
  presentation?: WorkspacePresentation;
  backHref?: string;
  eyebrow: string;
  title: string;
  subtitle?: string;
  loading?: boolean;
  error?: string | null;
  previewModel: ReviewPreviewModel | null;
  /** Truyền vào khi đây là Bản sửa đổi (Revision) để bật thanh 2 tab (Thay đổi | Xem toàn bài). */
  diffSlot?: ReactNode;
  diffCount?: number;
  diffNotice?: string | null;
  isPublished?: boolean;
  isOwn?: boolean;
  rejectionReason?: string | null;
  busy?: boolean;
  approveLabel?: string;
  /** Hiện nút Khôi phục ngay trên thanh Header (dùng cho lịch sử phiên bản cũ). */
  restoreLabel?: string;
  restoreDisabled?: boolean;
  /** Hiện nút lấy lại nội dung bản cũ vào form chỉnh sửa (dùng cho biên tập viên). */
  useSnapshotLabel?: string;
  useSnapshotTitle?: string;
  onUseSnapshot?: () => void;
  showApprovalNote?: boolean;
  publicHref?: string | null;
  onClose: () => void;
  onEdit?: () => void;
  onApprove?: (note?: string) => void | Promise<void>;
  onReject?: (reason: string) => void | Promise<void>;
  onRestore?: () => void | Promise<void>;
}

const getInitialViewMode = (hasDiff: boolean, diffCount: number): ReviewViewMode =>
  hasDiff && diffCount > 0 ? ReviewViewMode.DIFF : ReviewViewMode.PREVIEW;

const getLayoutClasses = (isPage: boolean) => ({
  shell: isPage
    ? 'flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-slate-50 shadow-2xs'
    : 'flex h-[90dvh] w-[96vw] max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl',
  header: isPage
    ? 'flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3 sticky top-0 z-20 rounded-t-2xl bg-white/95 backdrop-blur-sm'
    : 'flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3',
  body: isPage ? 'min-w-0 flex-1' : 'min-h-0 flex-1 overflow-hidden',
  footer: isPage ? 'sticky bottom-0 z-20 overflow-hidden rounded-b-2xl bg-white/95 backdrop-blur-sm' : '',
});

function ViewModeSegmentedBar({
  mode, diffCount, onChange,
}: {
  mode: ReviewViewMode;
  diffCount: number;
  onChange: (next: ReviewViewMode) => void;
}) {
  const options: ReadonlyArray<{ id: ReviewViewMode; label: string }> = [
    { id: ReviewViewMode.DIFF, label: diffCount > 0 ? `Thay đổi (${diffCount})` : 'Thay đổi' },
    { id: ReviewViewMode.PREVIEW, label: 'Xem toàn bài' },
  ];

  return (
    <div role="tablist" aria-label="Chế độ xem kiểm duyệt" className="inline-flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-100/80 p-0.5">
      {options.map((opt) => {
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            data-testid={`review-mode-${opt.id.toLowerCase()}`}
            onClick={() => onChange(opt.id)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
              active ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function HeaderRestoreControl({
  restoreLabel, restoreDisabled, busy, onRestore,
}: {
  restoreLabel?: string;
  restoreDisabled: boolean;
  busy: boolean;
  onRestore?: () => void | Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!restoreLabel || !onRestore) return null;

  if (restoreDisabled) {
    return (
      <span data-testid="review-restore-same-badge" className="inline-flex items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
        Đang giống bản hiện tại
      </span>
    );
  }
  if (confirming) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2 py-1">
        <button
          type="button"
          data-testid="review-restore-confirm-btn"
          disabled={busy}
          onClick={() => {
            setConfirming(false);
            void onRestore();
          }}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#7A1F24] px-2.5 py-1 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-45"
        >
          {busy ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />}
          Xác nhận khôi phục
        </button>
        <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50">
          Hủy
        </button>
      </div>
    );
  }
  return (
    <button
      type="button"
      data-testid="review-restore-btn"
      disabled={busy}
      onClick={() => setConfirming(true)}
      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#7A1F24] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-110 disabled:opacity-45"
    >
      {busy ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
      {restoreLabel}
    </button>
  );
}

function WorkspaceBodyContent({
  loading, error, isPage, effectiveMode, previewModel, diffSlot, diffNotice,
}: {
  loading: boolean;
  error: string | null;
  isPage: boolean;
  effectiveMode: ReviewViewMode;
  previewModel: ReviewPreviewModel | null;
  diffSlot?: ReactNode;
  diffNotice: string | null;
}) {
  if (loading) {
    return (
      <div className={`flex flex-col items-center justify-center gap-3 text-sm text-slate-500 ${isPage ? 'py-24' : 'h-full'}`}>
        <Loader2 size={24} className="animate-spin text-[#7A1F24]" />
        <span>Đang dựng bản xem trước đầy đủ...</span>
      </div>
    );
  }
  const scrollWrap = isPage ? 'p-4 sm:p-6' : 'h-full overflow-y-auto p-4 sm:p-6';
  const diffWrap = isPage ? 'bg-white p-4 sm:p-6' : 'h-full overflow-y-auto bg-white p-4 sm:p-6';
  return (
    <>
      {error && <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}
      {effectiveMode === ReviewViewMode.DIFF && diffSlot ? (
        <div className={diffWrap}>
          <div className="mx-auto w-full max-w-6xl space-y-3">
            {diffNotice && <p className="text-xs text-slate-500">{diffNotice}</p>}
            {diffSlot}
          </div>
        </div>
      ) : (
        <div className={scrollWrap}>
          {previewModel ? <ReviewPreviewStage model={previewModel} compact={false} /> : <p className="py-10 text-center text-sm text-slate-500">Chưa có dữ liệu xem trước.</p>}
        </div>
      )}
    </>
  );
}

/**
 * Không gian Xem & Duyệt rộng (modal hoặc toàn trang) dùng chung cho Bài học, Bài viết, Dòng thời gian, Lộ trình và Bản sửa.
 */
export function ContentReviewWorkspaceModal(props: ContentReviewWorkspaceModalProps) {
  const {
    isOpen, presentation = PRESENTATION_MODAL, backHref = APP_ROUTES.REVIEW,
    eyebrow, title, subtitle, loading = false, error = null,
    previewModel, diffSlot, diffCount = 0, diffNotice = null,
    isPublished = false, isOwn = false, rejectionReason = null,
    busy = false, approveLabel = 'Duyệt & Xuất bản', restoreLabel, restoreDisabled = false,
    useSnapshotLabel,
    useSnapshotTitle = 'Nạp nội dung phiên bản này vào trình soạn thảo để chỉnh sửa',
    onUseSnapshot,
    showApprovalNote = false,
    publicHref = null,
    onClose, onEdit, onApprove, onReject, onRestore,
  } = props;

  const hasDiffSlot = Boolean(diffSlot);
  const [selectedMode, setSelectedMode] = useState<ReviewViewMode | null>(null);
  const isPage = presentation === PRESENTATION_PAGE;

  useEffect(() => {
    if (!isOpen || isPage) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isPage, onClose]);

  if (!isOpen) return null;

  const effectiveMode = hasDiffSlot
    ? (selectedMode ?? getInitialViewMode(hasDiffSlot, diffCount))
    : ReviewViewMode.PREVIEW;
  const cls = getLayoutClasses(isPage);
  const dialogProps = isPage
    ? {}
    : { role: 'dialog' as const, 'aria-modal': true, 'aria-label': title, onClick: (e: React.MouseEvent) => e.stopPropagation() };

  const workspaceBody = (
    <div className={cls.shell} {...dialogProps}>
      <header className={cls.header}>
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {isPage && (
            <div className="shrink-0 border-r border-slate-200 pr-3">
              <SmartBackButton fallbackHref={backHref} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-amber-900">{eyebrow}</span>
              {subtitle && <span className="truncate text-xs text-slate-500">{subtitle}</span>}
            </div>
            <h2 className="mt-0.5 truncate text-base font-bold text-slate-900 sm:text-lg">{title || 'Đang tải nội dung...'}</h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {publicHref && (
            <a
              href={publicHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <ExternalLink size={13} />
              Mở trang công khai
            </a>
          )}
          {hasDiffSlot && <ViewModeSegmentedBar mode={effectiveMode} diffCount={diffCount} onChange={setSelectedMode} />}
          <HeaderRestoreControl restoreLabel={restoreLabel} restoreDisabled={restoreDisabled} busy={busy} onRestore={onRestore} />
          {!restoreLabel && useSnapshotLabel && onUseSnapshot && (
            <button
              type="button"
              data-testid="review-use-snapshot-btn"
              title={useSnapshotTitle}
              disabled={busy}
              onClick={onUseSnapshot}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 shadow-2xs transition hover:bg-amber-100 disabled:opacity-45"
            >
              <RotateCcw size={13} />
              {useSnapshotLabel}
            </button>
          )}
          {!isPage && (
            <button type="button" onClick={onClose} aria-label="Đóng khung xem duyệt" className="grid size-8 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900">
              <X size={16} />
            </button>
          )}
        </div>
      </header>
      <div className={cls.body}>
        <WorkspaceBodyContent
          loading={loading} error={error} isPage={isPage} effectiveMode={effectiveMode}
          previewModel={previewModel} diffSlot={diffSlot} diffNotice={diffNotice}
        />
      </div>
      <div className={cls.footer}>
        <ReviewActionFooter
          isPublished={isPublished} isOwn={isOwn} rejectionReason={rejectionReason} busy={busy}
          approveLabel={approveLabel} showApprovalNote={showApprovalNote}
          onEdit={onEdit} onApprove={onApprove} onReject={onReject}
        />
      </div>
    </div>
  );

  if (isPage) return workspaceBody;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-2 backdrop-blur-[1px] sm:p-4" onClick={onClose}>
      {workspaceBody}
    </div>
  );
}
