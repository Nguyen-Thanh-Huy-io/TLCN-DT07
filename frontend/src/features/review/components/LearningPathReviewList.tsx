'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import { ContentStatus, NoticeTone } from '@/constants/enums';
import {
  LearningPathApiService,
  LearningPathReviewDecision,
  type LearningPathItem,
} from '@/services/entities/learner.service';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { CmsContentPreviewModal } from '@/features/revisions/CmsContentPreviewModal';
import {
  RejectReasonModal,
  RejectTargetKind,
  StageReviewItem,
  computePathStats,
  type RejectTarget,
  type TrackGroup,
} from './LearningPathReviewParts';

/** Danh sách duyệt Lộ trình học gom theo Mạch tiến trình (hỗ trợ duyệt lô cả mạch). */
export function LearningPathReviewList({ onChanged }: { onChanged?: () => void }) {
  const currentUserId = useAuthSession()?.id ?? null;
  const [items, setItems] = useState<LearningPathItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: NoticeTone; text: string } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [previewLessonId, setPreviewLessonId] = useState<string | null>(null);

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

  const { trackGroups, standalonePaths } = useMemo(() => {
    const groups = new Map<string, TrackGroup>();
    const standalone: LearningPathItem[] = [];
    for (const item of items) {
      if (item.trackId && item.track) {
        const existing = groups.get(item.trackId) ?? {
          trackId: item.trackId,
          trackTitle: item.track.title,
          trackCreatedBy: item.track.createdBy ?? null,
          stages: [],
        };
        existing.stages.push(item);
        groups.set(item.trackId, existing);
      } else {
        standalone.push(item);
      }
    }
    for (const group of groups.values()) {
      group.stages.sort((a, b) => (a.stageOrder || 0) - (b.stageOrder || 0));
    }
    return { trackGroups: Array.from(groups.values()), standalonePaths: standalone };
  }, [items]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const submitPathReview = async (
    target: LearningPathItem,
    decision: LearningPathReviewDecision,
    reason?: string,
  ): Promise<boolean> => {
    const isApprove = decision === LearningPathReviewDecision.APPROVE;
    setBusyKey(`path:${target.id}`);
    try {
      await appToast.promise(
        LearningPathApiService.reviewLearningPath(target.id, { decision, reason }),
        {
          loading: { title: isApprove ? 'Đang duyệt lộ trình...' : 'Đang từ chối lộ trình...', message: target.title },
          success: { title: isApprove ? 'Đã duyệt & xuất bản lộ trình' : 'Đã từ chối lộ trình', message: target.title },
          error: (err) => ({ title: 'Xử lý thất bại', message: extractErrorMessage(err, 'Không thể xử lý yêu cầu kiểm duyệt.') }),
        },
      );
      setNotice({
        tone: NoticeTone.OK,
        text: isApprove ? `Đã duyệt & xuất bản "${target.title}".` : `Đã từ chối "${target.title}". Lý do: ${reason}`,
      });
      await load();
      onChanged?.();
      return true;
    } catch (err) {
      setNotice({ tone: NoticeTone.ERROR, text: extractErrorMessage(err, 'Không thể xử lý yêu cầu kiểm duyệt.') });
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  const submitTrackReview = async (
    group: TrackGroup,
    decision: LearningPathReviewDecision,
    reason?: string,
  ): Promise<boolean> => {
    const isApprove = decision === LearningPathReviewDecision.APPROVE;
    setBusyKey(`track:${group.trackId}`);
    try {
      const result = await appToast.promise(
        LearningPathApiService.reviewTrack(group.trackId, { decision, reason }),
        {
          loading: { title: isApprove ? 'Đang duyệt cả mạch...' : 'Đang từ chối cả mạch...', message: group.trackTitle },
          success: { title: isApprove ? 'Đã duyệt & xuất bản cả mạch' : 'Đã từ chối cả mạch', message: group.trackTitle },
          error: (err) => ({ title: 'Xử lý thất bại', message: extractErrorMessage(err, 'Không thể xử lý kiểm duyệt cả mạch.') }),
        },
      );
      const lessonNote = result.publishedLessonCount > 0 ? ` và ${result.publishedLessonCount} bài học` : '';
      setNotice({
        tone: NoticeTone.OK,
        text: isApprove
          ? `Đã duyệt ${result.reviewedCount} chặng${lessonNote} trong mạch "${group.trackTitle}".`
          : `Đã từ chối ${result.reviewedCount} chặng trong mạch "${group.trackTitle}". Lý do: ${reason}`,
      });
      await load();
      onChanged?.();
      return true;
    } catch (err) {
      setNotice({ tone: NoticeTone.ERROR, text: extractErrorMessage(err, 'Không thể xử lý kiểm duyệt cả mạch.') });
      return false;
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="panel management-panel mb-4 p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-bold text-slate-900">Lộ trình học chờ duyệt</h2>
        <span className="rounded-full bg-teal-100 px-2 py-0.5 text-xs font-bold text-teal-800">{loading ? '…' : items.length}</span>
      </div>

      {notice && (
        <div
          role="status"
          className={`mt-4 rounded-lg border px-3 py-2 text-sm ${
            notice.tone === NoticeTone.OK ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {notice.text}
        </div>
      )}
      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-4 py-8 text-center text-sm text-slate-500">Đang tải danh sách lộ trình chờ duyệt...</p>
      ) : !error && items.length === 0 ? (
        <p className="mt-4 rounded-lg bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">Không có lộ trình học nào đang chờ duyệt.</p>
      ) : !error ? (
        <div className="mt-4 space-y-4">
          {trackGroups.map((group) => {
            const isOwnTrack = Boolean(
              currentUserId &&
                ((group.trackCreatedBy && group.trackCreatedBy === currentUserId) || group.stages.some((s) => s.createdBy === currentUserId)),
            );
            const allStagesReady = group.stages.every((s) => computePathStats(s).canBatchApprove);
            const isTrackBusy = busyKey === `track:${group.trackId}`;

            return (
              <div key={group.trackId} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Layers size={15} className="text-slate-600" />
                    <h3 className="text-sm font-bold text-slate-900">{group.trackTitle}</h3>
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      {group.stages.length} chặng chờ duyệt
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {isOwnTrack ? (
                      <span className="text-xs font-medium text-amber-700">Mạch của bạn (cần người khác duyệt)</span>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isTrackBusy}
                          onClick={() => setRejectTarget({ kind: RejectTargetKind.TRACK, trackId: group.trackId, trackTitle: group.trackTitle })}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition cursor-pointer disabled:opacity-50"
                        >
                          Từ chối cả mạch
                        </button>
                        <button
                          type="button"
                          disabled={isTrackBusy || !allStagesReady}
                          title={allStagesReady ? 'Duyệt toàn bộ chặng & bài học trong mạch' : 'Còn chặng chưa đủ bài học hoặc còn bài nháp'}
                          onClick={() => void submitTrackReview(group, LearningPathReviewDecision.APPROVE)}
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 transition cursor-pointer disabled:opacity-50"
                        >
                          Duyệt cả mạch
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {!isOwnTrack && !allStagesReady && (
                  <div className="border-b border-amber-200/70 bg-amber-50/90 px-4 py-2 text-xs text-amber-900">
                    Còn bài học nháp — từ chối cả mạch để tác giả gửi duyệt lại đồng bộ.
                  </div>
                )}

                <div>
                  {group.stages.map((stage, idx) => (
                    <StageReviewItem
                      key={stage.id}
                      item={stage}
                      orderLabel={`${idx + 1}.`}
                      prerequisiteTitle={stage.prerequisitePath?.title ?? null}
                      isOwn={Boolean(currentUserId && stage.createdBy === currentUserId)}
                      isBusy={busyKey === `path:${stage.id}` || isTrackBusy}
                      expanded={Boolean(expandedIds[stage.id])}
                      onToggleExpand={() => toggleExpand(stage.id)}
                      onPreviewLesson={setPreviewLessonId}
                      onApprove={() => void submitPathReview(stage, LearningPathReviewDecision.APPROVE)}
                      onOpenReject={() => setRejectTarget({ kind: RejectTargetKind.PATH, item: stage })}
                      showSingleActions={false}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          {standalonePaths.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3">
                <h3 className="text-sm font-bold text-slate-900">Chuyên đề độc lập ({standalonePaths.length})</h3>
              </div>
              <div>
                {standalonePaths.map((item) => (
                  <StageReviewItem
                    key={item.id}
                    item={item}
                    prerequisiteTitle={item.prerequisitePath?.title ?? null}
                    isOwn={Boolean(currentUserId && item.createdBy === currentUserId)}
                    isBusy={busyKey === `path:${item.id}`}
                    expanded={Boolean(expandedIds[item.id])}
                    onToggleExpand={() => toggleExpand(item.id)}
                    onPreviewLesson={setPreviewLessonId}
                    onApprove={() => void submitPathReview(item, LearningPathReviewDecision.APPROVE)}
                    onOpenReject={() => setRejectTarget({ kind: RejectTargetKind.PATH, item })}
                    showSingleActions
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}

      {rejectTarget && (
        <RejectReasonModal
          heading={
            rejectTarget.kind === RejectTargetKind.TRACK
              ? `Từ chối cả mạch: "${rejectTarget.trackTitle}"`
              : `Từ chối lộ trình: "${rejectTarget.item.title}"`
          }
          submitting={
            rejectTarget.kind === RejectTargetKind.TRACK
              ? busyKey === `track:${rejectTarget.trackId}`
              : busyKey === `path:${rejectTarget.item.id}`
          }
          onClose={() => setRejectTarget(null)}
          onConfirm={async (reason) => {
            const ok =
              rejectTarget.kind === RejectTargetKind.TRACK
                ? await submitTrackReview(
                    { trackId: rejectTarget.trackId, trackTitle: rejectTarget.trackTitle, trackCreatedBy: null, stages: [] },
                    LearningPathReviewDecision.REJECT,
                    reason,
                  )
                : await submitPathReview(rejectTarget.item, LearningPathReviewDecision.REJECT, reason);
            if (ok) setRejectTarget(null);
          }}
        />
      )}

      <CmsContentPreviewModal
        isOpen={Boolean(previewLessonId)}
        kind="LESSON"
        contentId={previewLessonId}
        onClose={() => setPreviewLessonId(null)}
        onChanged={() => {
          void load();
          onChanged?.();
        }}
      />
    </section>
  );
}
