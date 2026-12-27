'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ContentStatus, KeyboardKey, NoticeTone } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { LearningPathApiService, LearningPathReviewDecision, type LearningPathItem } from '@/services/entities/learner.service';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';

const DEFAULT_TRACK_LABEL = 'Chuyên đề chuyên sâu';

function computePathStats(item: LearningPathItem) {
  const chapters = item.chapters ?? [];
  const allLessons = chapters.flatMap((c) => c.chapterLessons ?? []);
  const publishedLessons = allLessons.filter((cl) => cl.lesson?.status === ContentStatus.PUBLISHED).length;
  const totalLessons = allLessons.length;
  return {
    chapterCount: chapters.length,
    publishedLessons,
    totalLessons,
    allLessonsPublished: totalLessons > 0 && publishedLessons === totalLessons,
  };
}

function RejectPathModal({ target, submitting, onClose, onConfirm }: {
  target: LearningPathItem;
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
    if (!trimmed) return setValidationError('Vui lòng nhập lý do từ chối lộ trình.');
    setValidationError(null);
    await onConfirm(trimmed);
  };

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={`Từ chối lộ trình: ${target.title}`} onClick={() => !submitting && onClose()}>
      <div className="modal-container" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Từ chối lộ trình: &ldquo;{target.title}&rdquo;</h2>
          <button type="button" className="modal-close" aria-label="Đóng hộp thoại" disabled={submitting} onClick={onClose}>×</button>
        </div>
        <form className="modal-body" onSubmit={(e) => void handleSubmit(e)}>
          <label className="field">
            <span>Lý do từ chối <b>*</b></span>
            <textarea
              rows={4}
              value={reason}
              disabled={submitting}
              onChange={(e) => {
                setReason(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="Nêu rõ các điểm cần bổ sung hoặc chỉnh sửa trước khi gửi duyệt lại..."
            />
          </label>
          {validationError && <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">{validationError}</p>}
          <div className="modal-footer mt-4 flex justify-end gap-2">
            <button type="button" className="secondary-button" disabled={submitting} onClick={onClose}>Hủy</button>
            <button type="submit" className="danger-button" disabled={submitting}>
              {submitting ? 'Đang gửi...' : 'Xác nhận Từ chối'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LearningPathReviewRow({ item, isOwn, isBusy, onApprove, onOpenReject }: {
  item: LearningPathItem;
  isOwn: boolean;
  isBusy: boolean;
  onApprove: (target: LearningPathItem) => void;
  onOpenReject: (target: LearningPathItem) => void;
}) {
  const stats = computePathStats(item);
  const href = `${APP_ROUTES.CURRICULUM}?pathId=${encodeURIComponent(item.id)}`;
  const badgeClass = stats.allLessonsPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800';

  return (
    <tr className="border-b border-slate-50 last:border-b-0 hover:bg-slate-50/60">
      <td className="px-3 py-2.5 font-semibold text-slate-900"><Link href={href} className="hover:underline">{item.title}</Link></td>
      <td className="px-3 py-2.5 text-xs text-slate-600 whitespace-nowrap">{item.track?.title ?? DEFAULT_TRACK_LABEL}</td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
          {stats.chapterCount} chương · {stats.publishedLessons}/{stats.totalLessons} bài đã duyệt
        </span>
      </td>
      <td className="px-3 py-2.5 text-xs text-slate-500 whitespace-nowrap">{new Date(item.updatedAt).toLocaleString('vi-VN')}</td>
      <td className="px-3 py-2.5 text-right whitespace-nowrap">
        <div className="inline-flex items-center justify-end gap-2">
          <Link href={href} className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition">
            Xem chi tiết
          </Link>
          {isOwn ? (
            <span className="text-xs font-medium text-amber-700">Của bạn (cần người khác duyệt)</span>
          ) : (
            <>
              <button type="button" disabled={isBusy} onClick={() => onOpenReject(item)} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer disabled:opacity-50">
                Từ chối
              </button>
              <button type="button" disabled={isBusy} onClick={() => onApprove(item)} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 transition cursor-pointer disabled:opacity-50">
                Duyệt &amp; Xuất bản
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
}

/** Danh sách duyệt lộ trình học đang chờ kiểm duyệt (áp dụng quy tắc 4-Eyes). */
export function LearningPathReviewList({ onChanged }: { onChanged?: () => void }) {
  const currentUser = useAuthSession();
  const [items, setItems] = useState<LearningPathItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: NoticeTone; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<LearningPathItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const paths = await LearningPathApiService.getLearningPaths();
      setItems(paths.filter((p) => p.status === ContentStatus.PENDING_REVIEW));
      setError(null);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được danh sách lộ trình chờ duyệt.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const submitReview = async (target: LearningPathItem, decision: LearningPathReviewDecision, reason?: string): Promise<boolean> => {
    const isApprove = decision === LearningPathReviewDecision.APPROVE;
    setBusyId(target.id);
    try {
      await appToast.promise(LearningPathApiService.reviewLearningPath(target.id, { decision, reason }), {
        loading: { title: isApprove ? 'Đang duyệt lộ trình...' : 'Đang từ chối lộ trình...', message: target.title },
        success: { title: isApprove ? 'Đã duyệt & xuất bản lộ trình' : 'Đã từ chối lộ trình', message: target.title },
        error: (err) => ({ title: isApprove ? 'Duyệt lộ trình thất bại' : 'Từ chối lộ trình thất bại', message: extractErrorMessage(err, 'Không thể xử lý yêu cầu kiểm duyệt lộ trình.') }),
      });
      setNotice({ tone: NoticeTone.OK, text: isApprove ? `Đã duyệt & xuất bản lộ trình "${target.title}".` : `Đã từ chối lộ trình "${target.title}". Lý do: ${reason}` });
      await load();
      onChanged?.();
      return true;
    } catch (err) {
      setNotice({ tone: NoticeTone.ERROR, text: extractErrorMessage(err, 'Không thể xử lý yêu cầu kiểm duyệt lộ trình.') });
      return false;
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="panel management-panel mb-4 p-4 sm:p-5">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-slate-900">Kiểm duyệt Lộ trình học <span className="ml-1 rounded-full bg-teal-100 px-2 py-0.5 text-xs font-bold text-teal-800">{loading ? '…' : items.length}</span></h2>
        <p className="text-xs text-slate-500">Các lộ trình được biên tập viên gửi duyệt. Kiểm tra trạng thái bài học trong từng chương trước khi xuất bản.</p>
      </div>

      {notice && (
        <div role="status" className={`mt-4 rounded-lg border px-3 py-2 text-sm ${notice.tone === NoticeTone.OK ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
          {notice.text}
        </div>
      )}
      {error && <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div>}

      {loading ? (
        <p className="mt-4 py-8 text-center text-sm text-slate-500">Đang tải danh sách lộ trình chờ duyệt...</p>
      ) : !error && items.length === 0 ? (
        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">Không có lộ trình học nào đang chờ duyệt.</p>
      ) : !error ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-3 py-2">Tên lộ trình</th>
                <th className="px-3 py-2">Mạch / Chuyên đề</th>
                <th className="px-3 py-2">Chương &amp; Bài học</th>
                <th className="px-3 py-2">Cập nhật</th>
                <th className="px-3 py-2 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <LearningPathReviewRow
                  key={item.id}
                  item={item}
                  isOwn={Boolean(item.createdBy && currentUser?.id && item.createdBy === currentUser.id)}
                  isBusy={busyId === item.id}
                  onApprove={(target) => void submitReview(target, LearningPathReviewDecision.APPROVE)}
                  onOpenReject={(target) => setRejectTarget(target)}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {rejectTarget && (
        <RejectPathModal target={rejectTarget} submitting={busyId === rejectTarget.id} onClose={() => setRejectTarget(null)} onConfirm={async (reason) => {
          if (await submitReview(rejectTarget, LearningPathReviewDecision.REJECT, reason)) setRejectTarget(null);
        }} />
      )}
    </section>
  );
}
