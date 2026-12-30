'use client';

import React, { useState } from 'react';
import { Check, Loader2, Pencil, XCircle } from 'lucide-react';

export function ReviewActionFooter({
  isPublished,
  isOwn,
  rejectionReason,
  busy,
  approveLabel,
  showApprovalNote,
  onEdit,
  onApprove,
  onReject,
}: {
  isPublished: boolean;
  isOwn: boolean;
  rejectionReason?: string | null;
  busy: boolean;
  approveLabel: string;
  showApprovalNote: boolean;
  onEdit?: () => void;
  onApprove?: (note?: string) => void | Promise<void>;
  onReject?: (reason: string) => void | Promise<void>;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reasonDraft, setReasonDraft] = useState('');
  const [approvalNote, setApprovalNote] = useState('');

  const canReviewActions = Boolean(!isPublished && (onApprove || onReject));
  if (!rejectionReason && !canReviewActions && !onEdit) return null;

  return (
    <div className="shrink-0 space-y-2.5 border-t border-slate-200 bg-white px-5 py-3.5">
      {rejectionReason && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <strong>Lý do từ chối gần nhất:</strong> {rejectionReason}
        </div>
      )}
      {isOwn && canReviewActions && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          Đây là nội dung do bạn gửi — không thể tự phê duyệt.
        </div>
      )}

      {rejecting && onReject && (
        <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/50 p-3">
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
        <div className="flex min-w-[200px] flex-1 flex-wrap items-center gap-2">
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
