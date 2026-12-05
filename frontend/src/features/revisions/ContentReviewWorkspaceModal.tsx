'use client';

import React, { useEffect, useState, type ReactNode } from 'react';
import {
  Check,
  Columns2,
  Eye,
  GitCompareArrows,
  Loader2,
  Pencil,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { ContentDocumentPreviewSlot } from '@/components/common/CmsFeatureSlots';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { KeyboardKey } from '@/constants/enums';
import {
  QUICK_REJECTION_REASONS,
  ReviewPreviewSurface,
  ReviewViewMode,
  type ReviewEntityPreviewCardModel,
  type ReviewPreviewModel,
} from './review-preview.registry';

export interface ContentReviewWorkspaceModalProps {
  isOpen: boolean;
  eyebrow: string;
  title: string;
  subtitle?: string;
  loading?: boolean;
  error?: string | null;
  previewModel: ReviewPreviewModel | null;
  /** Truyền vào khi đây là Bản sửa đổi (Revision) để bật thanh 3 chế độ [Bản cuối | Chia đôi | Đã sửa gì]. */
  diffSlot?: ReactNode;
  diffCount?: number;
  diffNotice?: string | null;
  isPublished?: boolean;
  isOwn?: boolean;
  rejectionReason?: string | null;
  busy?: boolean;
  approveLabel?: string;
  /** Hiện nút Khôi phục thay vì Duyệt/Từ chối (dùng cho lịch sử phiên bản cũ). */
  restoreLabel?: string;
  restoreDisabled?: boolean;
  showApprovalNote?: boolean;
  onClose: () => void;
  onEdit?: () => void;
  onApprove?: (note?: string) => void | Promise<void>;
  onReject?: (reason: string) => void | Promise<void>;
  onRestore?: () => void | Promise<void>;
}

function EntityCardPreviewStage({ model }: { model: ReviewEntityPreviewCardModel }) {
  const coverUrl = model.coverImageUrl
    ? resolveBackendAssetUrl(model.coverImageUrl) || model.coverImageUrl
    : '';
  return (
    <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
      {coverUrl && (
        <div className="overflow-hidden rounded-xl border border-slate-200 max-h-64">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={coverUrl} alt={model.title} className="h-full w-full object-cover max-h-64" />
        </div>
      )}
      <div>
        <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-800">
          {model.eyebrow}
        </span>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">{model.title}</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{model.summary}</p>
      </div>
      {model.metaChips.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {model.metaChips.map((chip) => (
            <span
              key={chip.label}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
            >
              <strong className="text-slate-900">{chip.label}:</strong> {chip.value}
            </span>
          ))}
        </div>
      )}
      {model.childItems.length > 0 && (
        <div className="border-t border-slate-100 pt-3">
          <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">
            Danh sách thành phần ({model.childItems.length})
          </div>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {model.childItems.map((item, idx) => (
              <li key={`${idx}-${item}`} className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-1.5">
                <span className="font-mono text-xs font-bold text-slate-400">{idx + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ReviewPreviewStage({ model, compact }: { model: ReviewPreviewModel; compact: boolean }) {
  if (model.surface === ReviewPreviewSurface.DOCUMENT) {
    return (
      <ContentDocumentPreviewSlot
        kind={model.documentKind}
        record={model.record}
        labels={model.labels}
        compact={compact}
      />
    );
  }
  return <EntityCardPreviewStage model={model} />;
}

function ViewModeSegmentedBar({
  mode,
  diffCount,
  onChange,
}: {
  mode: ReviewViewMode;
  diffCount: number;
  onChange: (next: ReviewViewMode) => void;
}) {
  const options: ReadonlyArray<{
    id: ReviewViewMode;
    label: string;
    icon: typeof Eye;
    hideOnMobile?: boolean;
  }> = [
    { id: ReviewViewMode.PREVIEW, label: 'Bản cuối cùng', icon: Eye },
    { id: ReviewViewMode.SPLIT, label: 'Chia đôi', icon: Columns2, hideOnMobile: true },
    { id: ReviewViewMode.DIFF, label: `Đã sửa gì (${diffCount})`, icon: GitCompareArrows },
  ];

  return (
    <div
      role="tablist"
      aria-label="Chế độ xem kiểm duyệt"
      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="tab"
            aria-selected={active}
            data-testid={`review-mode-${opt.id.toLowerCase()}`}
            onClick={() => onChange(opt.id)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
              opt.hideOnMobile ? 'hidden lg:inline-flex' : ''
            } ${
              active
                ? 'bg-white text-slate-900 shadow-2xs ring-1 ring-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon size={13} className={active ? 'text-[#7A1F24]' : 'text-slate-400'} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function ReviewActionFooter({
  isPublished,
  isOwn,
  rejectionReason,
  busy,
  approveLabel,
  restoreLabel,
  restoreDisabled,
  showApprovalNote,
  onEdit,
  onApprove,
  onReject,
  onRestore,
}: {
  isPublished: boolean;
  isOwn: boolean;
  rejectionReason?: string | null;
  busy: boolean;
  approveLabel: string;
  restoreLabel?: string;
  restoreDisabled?: boolean;
  showApprovalNote: boolean;
  onEdit?: () => void;
  onApprove?: (note?: string) => void | Promise<void>;
  onReject?: (reason: string) => void | Promise<void>;
  onRestore?: () => void | Promise<void>;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reasonDraft, setReasonDraft] = useState('');
  const [approvalNote, setApprovalNote] = useState('');

  const handleChipClick = (chip: string) => {
    setReasonDraft((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return chip;
      if (trimmed.includes(chip)) return trimmed;
      return `${trimmed}; ${chip}`;
    });
  };

  const canReviewActions = Boolean(!isPublished && (onApprove || onReject));

  return (
    <div className="shrink-0 space-y-2.5 border-t border-slate-200 bg-white px-5 py-3.5">
      {rejectionReason && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <strong>Lý do từ chối gần nhất:</strong> {rejectionReason}
        </div>
      )}
      {isOwn && canReviewActions && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          Quy trình duyệt 2 người: đây là nội dung do bạn gửi — cần một người kiểm duyệt khác phê duyệt.
        </div>
      )}

      {rejecting && onReject && (
        <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/50 p-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-rose-900">Lý do nhanh:</span>
            {QUICK_REJECTION_REASONS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleChipClick(chip)}
                className="cursor-pointer rounded-full border border-rose-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-rose-800 transition hover:bg-rose-100"
              >
                + {chip}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={reasonDraft}
            onChange={(e) => setReasonDraft(e.target.value)}
            placeholder="Nhập lý do từ chối cụ thể để biên tập viên biết cần chỉnh sửa điểm nào..."
            className="w-full rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-rose-500"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setRejecting(false);
                setReasonDraft('');
              }}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Huỷ
            </button>
            <button
              type="button"
              data-testid="review-confirm-reject"
              disabled={busy || !reasonDraft.trim()}
              onClick={() => void onReject(reasonDraft.trim())}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-45"
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />}
              Xác nhận từ chối
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[200px]">
          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Pencil size={13} /> Chỉnh sửa trước khi duyệt
            </button>
          )}
          {showApprovalNote && canReviewActions && !rejecting && (
            <input
              type="text"
              value={approvalNote}
              onChange={(e) => setApprovalNote(e.target.value)}
              placeholder="Ghi chú duyệt (tuỳ chọn)..."
              className="min-w-[200px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-amber-500 focus:bg-white"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {restoreLabel && onRestore && (
            <button
              type="button"
              disabled={busy || restoreDisabled}
              onClick={() => void onRestore()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#7A1F24] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:brightness-110 disabled:opacity-45"
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <RotateCcw size={13} />}
              {restoreLabel}
            </button>
          )}

          {canReviewActions && !rejecting && onReject && (
            <button
              type="button"
              data-testid="review-open-reject"
              disabled={busy}
              onClick={() => setRejecting(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-45"
            >
              <XCircle size={14} /> Từ chối phê duyệt
            </button>
          )}

          {canReviewActions && !rejecting && onApprove && (
            <button
              type="button"
              data-testid="review-approve-btn"
              disabled={busy || isOwn}
              onClick={() => void onApprove(approvalNote.trim() || undefined)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-45"
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={14} />}
              {approveLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ReviewWorkspaceBody({
  loading,
  error,
  effectiveMode,
  hasDiff,
  previewModel,
  diffSlot,
  diffCount,
  diffNotice,
}: {
  loading: boolean;
  error: string | null;
  effectiveMode: ReviewViewMode;
  hasDiff: boolean;
  previewModel: ReviewPreviewModel | null;
  diffSlot?: ReactNode;
  diffCount: number;
  diffNotice: string | null;
}) {
  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-slate-500">
        <Loader2 size={24} className="animate-spin text-[#7A1F24]" />
        <span>Đang dựng bản xem trước đầy đủ...</span>
      </div>
    );
  }

  const renderPreview = (compact: boolean) =>
    previewModel ? (
      <ReviewPreviewStage model={previewModel} compact={compact} />
    ) : (
      <p className="py-10 text-center text-sm text-slate-500">Chưa có dữ liệu xem trước.</p>
    );

  return (
    <div className="min-h-0 flex-1 overflow-hidden">
      {error && (
        <div className="m-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {effectiveMode === ReviewViewMode.SPLIT && hasDiff ? (
        <div className="grid h-full grid-cols-1 divide-y divide-slate-200 lg:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)] lg:divide-x lg:divide-y-0">
          <div className="min-h-0 overflow-y-auto p-4 sm:p-5">{renderPreview(true)}</div>
          <aside className="flex min-h-0 flex-col bg-white">
            <div className="shrink-0 border-b border-slate-100 bg-amber-50/70 px-4 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                <GitCompareArrows size={14} className="text-amber-700" />
                <span>Đã sửa gì ({diffCount} thay đổi)</span>
              </div>
              {diffNotice && <p className="mt-0.5 text-[11px] text-amber-900/80">{diffNotice}</p>}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">{diffSlot}</div>
          </aside>
        </div>
      ) : effectiveMode === ReviewViewMode.DIFF && hasDiff ? (
        <div className="h-full overflow-y-auto bg-white p-5">
          <div className="mx-auto max-w-4xl space-y-3">
            {diffNotice && <p className="text-xs text-slate-500">{diffNotice}</p>}
            {diffSlot}
          </div>
        </div>
      ) : (
        <div className="h-full overflow-y-auto p-4 sm:p-6">{renderPreview(false)}</div>
      )}
    </div>
  );
}

/**
 * Không gian Xem & Duyệt toàn màn hình rộng (95vw × 90vh) dùng chung cho Bài học, Bài viết và Bản sửa.
 * Hiển thị bản cuối cùng hoàn chỉnh như trang học viên; với bản sửa có thanh 3 chế độ [Bản cuối | Chia đôi | Đã sửa gì].
 */
export function ContentReviewWorkspaceModal({
  isOpen,
  eyebrow,
  title,
  subtitle,
  loading = false,
  error = null,
  previewModel,
  diffSlot,
  diffCount = 0,
  diffNotice = null,
  isPublished = false,
  isOwn = false,
  rejectionReason = null,
  busy = false,
  approveLabel = 'Duyệt & Xuất bản',
  restoreLabel,
  restoreDisabled = false,
  showApprovalNote = false,
  onClose,
  onEdit,
  onApprove,
  onReject,
  onRestore,
}: ContentReviewWorkspaceModalProps) {
  const hasDiff = Boolean(diffSlot);
  const [viewMode, setViewMode] = useState<ReviewViewMode>(() => {
    if (!hasDiff) return ReviewViewMode.PREVIEW;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return ReviewViewMode.PREVIEW;
    return ReviewViewMode.SPLIT;
  });

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const effectiveMode = hasDiff ? viewMode : ReviewViewMode.PREVIEW;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-2 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[92vh] w-[96vw] max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-2xl"
      >
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-amber-900">
                {eyebrow}
              </span>
              {subtitle && <span className="truncate text-xs text-slate-500">{subtitle}</span>}
            </div>
            <h2 className="mt-1 truncate text-base font-bold text-slate-900 sm:text-lg">
              {title || 'Đang tải nội dung...'}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {hasDiff && (
              <ViewModeSegmentedBar
                mode={effectiveMode}
                diffCount={diffCount}
                onChange={setViewMode}
              />
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng khung xem duyệt"
              className="grid size-8 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <X size={16} />
            </button>
          </div>
        </header>

        <ReviewWorkspaceBody
          loading={loading}
          error={error}
          effectiveMode={effectiveMode}
          hasDiff={hasDiff}
          previewModel={previewModel}
          diffSlot={diffSlot}
          diffCount={diffCount}
          diffNotice={diffNotice}
        />

        <ReviewActionFooter
          isPublished={isPublished}
          isOwn={isOwn}
          rejectionReason={rejectionReason}
          busy={busy}
          approveLabel={approveLabel}
          restoreLabel={restoreLabel}
          restoreDisabled={restoreDisabled}
          showApprovalNote={showApprovalNote}
          onEdit={onEdit}
          onApprove={onApprove}
          onReject={onReject}
          onRestore={onRestore}
        />
      </div>
    </div>
  );
}
