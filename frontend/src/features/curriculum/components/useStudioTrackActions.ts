'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import {
  LearningPathApiService,
  type BatchTrackTargetStatus,
  type CurriculumTrackItem,
  type LearningPathItem,
} from '@/services/entities/learner.service';
import { appToast } from '@/components/common/AppToastHost';
import {
  ContentStatus,
  NoticeTone,
  SortDirection,
} from '@/constants/enums';

export type StudioNotice = {
  tone: NoticeTone | 'error' | 'info';
  text: string;
} | null;

export type PendingConfirmState = {
  title: string;
  message: string;
  confirmLabel: string;
  tone?: 'danger' | 'primary' | 'warning';
  onConfirm: () => Promise<void>;
} | null;

export function moveIdByDirection(
  list: string[],
  id: string,
  direction: SortDirection | 'UP' | 'DOWN',
): string[] {
  const idx = list.indexOf(id);
  if (idx === -1) return list;
  const targetIdx = direction === SortDirection.UP ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= list.length) return list;
  const copy = [...list];
  [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
  return copy;
}

function summarizeBatchTransition(
  trackTitle: string,
  result: {
    updatedCount: number;
    totalDraftStages: number;
    autoSubmittedLessonCount?: number;
    skipped: Array<{ title: string; reason: string }>;
  },
  isPublishing: boolean,
): { tone: NoticeTone; text: string; isError: boolean; toastBody: string } {
  const actionVerb = isPublishing ? 'xuất bản' : 'gửi duyệt';
  const actionVerbCap = isPublishing ? 'Xuất bản' : 'Gửi duyệt';
  if (result.updatedCount === 0) {
    const firstReason =
      result.skipped[0]?.reason ?? 'Không có chặng nào đủ điều kiện.';
    return {
      tone: NoticeTone.ERROR,
      text: `Chưa ${actionVerb} được chặng nào trong mạch "${trackTitle}". ${firstReason}`,
      isError: true,
      toastBody: firstReason,
    };
  }
  const autoCount = result.autoSubmittedLessonCount ?? 0;
  const autoNote = autoCount > 0 ? ` (kèm ${autoCount} bài học nháp)` : '';
  if (result.skipped.length === 0) {
    const text = `Đã ${actionVerb} ${result.updatedCount}/${result.totalDraftStages} chặng${autoNote} trong mạch "${trackTitle}".`;
    return { tone: NoticeTone.SUCCESS, text, isError: false, toastBody: text };
  }
  const skippedNames = result.skipped.map((s) => s.title).join(', ');
  const text = `${actionVerbCap} hoàn tất ${result.updatedCount}/${result.totalDraftStages} chặng${autoNote} · bỏ qua ${result.skipped.length} chặng chưa có bài học: ${skippedNames}.`;
  return { tone: NoticeTone.SUCCESS, text, isError: false, toastBody: text };
}

interface UseStudioTrackActionsParams {
  tracks: CurriculumTrackItem[];
  setActionLoading: Dispatch<SetStateAction<boolean>>;
  loadLearningPaths: () => Promise<void>;
  setNotice: Dispatch<SetStateAction<StudioNotice>>;
  showError: (err: unknown, fallback: string) => void;
  setPendingConfirm: Dispatch<SetStateAction<PendingConfirmState>>;
}

export function useStudioTrackActions({
  tracks,
  setActionLoading,
  loadLearningPaths,
  setNotice,
  showError,
  setPendingConfirm,
}: UseStudioTrackActionsParams) {
  const [showTrackModal, setShowTrackModal] = useState<boolean>(false);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [trackTitle, setTrackTitle] = useState<string>('');
  const [trackDesc, setTrackDesc] = useState<string>('');

  const handleOpenCreateTrackModal = () => {
    setEditingTrackId(null);
    setTrackTitle('');
    setTrackDesc('');
    setShowTrackModal(true);
  };

  const handleOpenEditTrackModal = (track: CurriculumTrackItem) => {
    setEditingTrackId(track.id);
    setTrackTitle(track.title);
    setTrackDesc(track.description || '');
    setShowTrackModal(true);
  };

  const handleSaveTrack = async () => {
    const trimmed = trackTitle.trim();
    if (!trimmed) return;
    try {
      setActionLoading(true);
      const description = trackDesc.trim() || undefined;
      if (editingTrackId) {
        await LearningPathApiService.updateTrack(editingTrackId, {
          title: trimmed,
          description,
        });
        setNotice({
          tone: NoticeTone.SUCCESS,
          text: `Đã cập nhật mạch "${trimmed}".`,
        });
      } else {
        await LearningPathApiService.createTrack({
          title: trimmed,
          description,
          displayOrder: tracks.length + 1,
        });
        setNotice({
          tone: NoticeTone.SUCCESS,
          text: `Đã tạo mạch tiến trình "${trimmed}".`,
        });
      }
      setShowTrackModal(false);
      await loadLearningPaths();
    } catch (err) {
      showError(err, 'Không thể lưu mạch tiến trình.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteTrack = (track: CurriculumTrackItem, stageCount = 0) => {
    const message =
      stageCount > 0
        ? `Xóa vĩnh viễn mạch "${track.title}" cùng ${stageCount} chặng học bên trong? Hành động này không thể hoàn tác.`
        : `Xóa mạch "${track.title}"?`;
    const successText =
      stageCount > 0
        ? `Đã xóa mạch "${track.title}" cùng ${stageCount} chặng học.`
        : `Đã xóa mạch "${track.title}".`;
    setPendingConfirm({
      title: 'Xóa mạch tiến trình',
      message,
      confirmLabel: 'Xóa mạch',
      tone: 'danger',
      onConfirm: async () => {
        try {
          setActionLoading(true);
          await LearningPathApiService.deleteTrack(track.id);
          await loadLearningPaths();
          setNotice({
            tone: NoticeTone.SUCCESS,
            text: successText,
          });
          appToast.success(
            'Đã xóa mạch tiến trình',
            stageCount > 0
              ? `${track.title} (${stageCount} chặng học)`
              : track.title,
          );
        } catch (err) {
          showError(err, 'Không thể xóa mạch tiến trình.');
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  const handleArchiveTrack = async (
    track: CurriculumTrackItem,
    nextStatus: ContentStatus,
    archiveReason?: string,
  ) => {
    const isArchiving = nextStatus === ContentStatus.ARCHIVED;
    const payload = archiveReason
      ? { status: nextStatus, archiveReason }
      : { status: nextStatus };
    try {
      setActionLoading(true);
      await LearningPathApiService.updateTrack(track.id, payload);
      await loadLearningPaths();
      const text = isArchiving
        ? `Đã lưu trữ mạch "${track.title}".`
        : `Đã xuất bản lại mạch "${track.title}".`;
      setNotice({ tone: NoticeTone.SUCCESS, text });
      appToast.success(
        isArchiving
          ? 'Đã lưu trữ mạch tiến trình'
          : 'Đã xuất bản lại mạch tiến trình',
        track.title,
      );
    } catch (err) {
      showError(
        err,
        isArchiving
          ? 'Không thể lưu trữ mạch tiến trình.'
          : 'Không thể xuất bản lại mạch tiến trình.',
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleBatchTransitionTrack = (
    track: CurriculumTrackItem,
    draftCount: number,
    draftLessonCount = 0,
    targetStatus: BatchTrackTargetStatus = ContentStatus.PENDING_REVIEW,
  ) => {
    const isPublishing = targetStatus === ContentStatus.PUBLISHED;
    const batchTitle = isPublishing ? 'Xuất bản mạch' : 'Gửi duyệt mạch';
    const confirmLabel = isPublishing ? 'Xuất bản mạch' : 'Gửi duyệt';
    const lessonNote =
      draftLessonCount > 0 ? ` và ${draftLessonCount} bài học nháp` : '';
    const message = isPublishing
      ? draftLessonCount > 0
        ? `Xuất bản ${draftCount} chặng cùng ${draftLessonCount} bài học nháp của bạn?`
        : `Xuất bản ${draftCount} chặng trong mạch "${track.title}"?`
      : track.status === ContentStatus.DRAFT
        ? `Gửi duyệt mạch "${track.title}" gồm ${draftCount} chặng${lessonNote}?`
        : `Gửi duyệt ${draftCount} chặng mới${lessonNote.replace('và ', 'kèm ')} trong mạch "${track.title}"?`;
    setPendingConfirm({
      title: batchTitle,
      message,
      confirmLabel,
      tone: 'primary',
      onConfirm: async () => {
        try {
          setActionLoading(true);
          const result = await LearningPathApiService.batchTransitionTrackStages(
            track.id,
            targetStatus,
          );
          await loadLearningPaths();
          const summary = summarizeBatchTransition(
            track.title,
            result,
            isPublishing,
          );
          setNotice({ tone: summary.tone, text: summary.text });
          if (summary.isError) {
            appToast.error(batchTitle, summary.toastBody);
          } else {
            appToast.success(batchTitle, summary.toastBody);
          }
        } catch (err) {
          showError(
            err,
            isPublishing
              ? 'Không thể xuất bản cả mạch.'
              : 'Không thể gửi duyệt cả mạch.',
          );
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  const handleMoveTrack = async (
    trackId: string,
    direction: -1 | 1,
    orderedTracks: readonly CurriculumTrackItem[],
  ) => {
    const idx = orderedTracks.findIndex((t) => t.id === trackId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= orderedTracks.length) return;
    try {
      setActionLoading(true);
      await Promise.all([
        LearningPathApiService.updateTrack(orderedTracks[idx].id, {
          displayOrder: targetIdx + 1,
        }),
        LearningPathApiService.updateTrack(orderedTracks[targetIdx].id, {
          displayOrder: idx + 1,
        }),
      ]);
      await loadLearningPaths();
    } catch (err) {
      showError(err, 'Không thể đổi thứ tự mạch.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMoveStage = async (
    stageId: string,
    direction: -1 | 1,
    orderedStages: readonly LearningPathItem[],
  ) => {
    const idx = orderedStages.findIndex((p) => p.id === stageId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= orderedStages.length) return;
    try {
      setActionLoading(true);
      await Promise.all([
        LearningPathApiService.updateLearningPath(orderedStages[idx].id, {
          stageOrder: targetIdx + 1,
        }),
        LearningPathApiService.updateLearningPath(orderedStages[targetIdx].id, {
          stageOrder: idx + 1,
        }),
      ]);
      await loadLearningPaths();
    } catch (err) {
      showError(err, 'Không thể đổi thứ tự chặng.');
    } finally {
      setActionLoading(false);
    }
  };

  return {
    showTrackModal,
    setShowTrackModal,
    editingTrackId,
    trackTitle,
    setTrackTitle,
    trackDesc,
    setTrackDesc,
    handleOpenCreateTrackModal,
    handleOpenEditTrackModal,
    handleSaveTrack,
    handleDeleteTrack,
    handleArchiveTrack,
    handleBatchTransitionTrack,
    handleMoveTrack,
    handleMoveStage,
  };
}
