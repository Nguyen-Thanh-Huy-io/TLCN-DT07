'use client';

import { useState, type Dispatch, type SetStateAction } from 'react';
import {
  LearningPathApiService,
  type LearningPathItem,
  type LearningPathTypeValue,
} from '@/services/entities/learner.service';
import {
  isRevisionPending,
  type ContentRevisionItem,
} from '@/services/entities/content-revision.service';
import { appToast } from '@/components/common/AppToastHost';
import {
  ContentStatus,
  LearningPathType,
  NoticeTone,
} from '@/constants/enums';
import type {
  PendingConfirmState,
  StudioNotice,
} from './useStudioTrackActions';

const DEFAULT_PASS_SCORE = 70;

type PathEditSource = {
  title?: string;
  description?: string | null;
  coverImageUrl?: string | null;
  isSequential?: boolean;
  pathType?: LearningPathTypeValue;
  trackId?: string | null;
  prerequisitePathId?: string | null;
  stageExamQuizId?: string | null;
  stageExamPassScore?: number | null;
};

interface UseStudioPathFormsParams {
  currentPath: LearningPathItem | null;
  isReviewer: boolean;
  pathPending: {
    revision: ContentRevisionItem;
    draft: { title?: string; description?: string | null };
  } | null;
  selectPath: (id: string | null) => void;
  loadLearningPaths: () => Promise<void>;
  refreshPathPending: () => Promise<void>;
  setActionLoading: Dispatch<SetStateAction<boolean>>;
  setNotice: Dispatch<SetStateAction<StudioNotice>>;
  setRevisionNotice: Dispatch<SetStateAction<string | null>>;
  setPendingConfirm: Dispatch<SetStateAction<PendingConfirmState>>;
  showError: (err: unknown, fallback: string) => void;
}

function resolvePathTarget(
  target: LearningPathItem | undefined,
  currentPath: LearningPathItem | null,
): LearningPathItem | null {
  return target && typeof target === 'object' && 'id' in target
    ? target
    : currentPath;
}

export function useStudioPathForms({
  currentPath,
  isReviewer,
  pathPending,
  selectPath,
  loadLearningPaths,
  refreshPathPending,
  setActionLoading,
  setNotice,
  setRevisionNotice,
  setPendingConfirm,
  showError,
}: UseStudioPathFormsParams) {
  const [showCreatePathModal, setShowCreatePathModal] =
    useState<boolean>(false);
  const [newPathTitle, setNewPathTitle] = useState<string>('');
  const [newPathDesc, setNewPathDesc] = useState<string>('');
  const [newPathCover, setNewPathCover] = useState<string>('');
  const [newPathSequential, setNewPathSequential] = useState<boolean>(false);
  const [newPathType, setNewPathType] = useState<LearningPathTypeValue>(
    LearningPathType.CHRONOLOGICAL,
  );
  const [newPathTrackId, setNewPathTrackId] = useState<string>('');
  const [newPathStageOrder, setNewPathStageOrder] = useState<number>(0);
  const [newPathPrerequisiteId, setNewPathPrerequisiteId] =
    useState<string>('');
  const [newPathStageExamQuizId, setNewPathStageExamQuizId] =
    useState<string>('');
  const [newPathStageExamPassScore, setNewPathStageExamPassScore] =
    useState<number>(DEFAULT_PASS_SCORE);

  const [showEditPathModal, setShowEditPathModal] = useState<boolean>(false);
  const [editingPath, setEditingPath] = useState<LearningPathItem | null>(null);
  const [editPathTitle, setEditPathTitle] = useState<string>('');
  const [editPathDesc, setEditPathDesc] = useState<string>('');
  const [editPathCover, setEditPathCover] = useState<string>('');
  const [editPathSequential, setEditPathSequential] = useState<boolean>(false);
  const [editPathType, setEditPathType] = useState<LearningPathTypeValue>(
    LearningPathType.CHRONOLOGICAL,
  );
  const [editPathTrackId, setEditPathTrackId] = useState<string>('');
  const [editPathPrerequisiteId, setEditPathPrerequisiteId] =
    useState<string>('');
  const [editPathStageExamQuizId, setEditPathStageExamQuizId] =
    useState<string>('');
  const [editPathStageExamPassScore, setEditPathStageExamPassScore] =
    useState<number>(DEFAULT_PASS_SCORE);

  const resetCreatePathForm = (overrides?: {
    isSequential?: boolean;
    pathType?: LearningPathTypeValue;
    trackId?: string;
    stageOrder?: number;
    prerequisiteId?: string;
  }) => {
    setNewPathTitle('');
    setNewPathDesc('');
    setNewPathCover('');
    setNewPathSequential(overrides?.isSequential ?? false);
    setNewPathType(overrides?.pathType ?? LearningPathType.CHRONOLOGICAL);
    setNewPathTrackId(overrides?.trackId ?? '');
    setNewPathStageOrder(overrides?.stageOrder ?? 0);
    setNewPathPrerequisiteId(overrides?.prerequisiteId ?? '');
    setNewPathStageExamQuizId('');
    setNewPathStageExamPassScore(DEFAULT_PASS_SCORE);
  };

  const handleOpenCreateStageInTrack = (
    trackId: string,
    lastStageId: string | null,
    nextStageOrder: number,
  ) => {
    resetCreatePathForm({
      isSequential: true,
      pathType: LearningPathType.CHRONOLOGICAL,
      trackId,
      stageOrder: nextStageOrder,
      prerequisiteId: lastStageId || '',
    });
    setShowCreatePathModal(true);
  };

  const handleOpenCreateThematicPath = () => {
    resetCreatePathForm({
      isSequential: false,
      pathType: LearningPathType.THEMATIC,
    });
    setShowCreatePathModal(true);
  };

  const handleCreatePath = async () => {
    if (!newPathTitle.trim()) {
      alert('Vui lòng nhập tên lộ trình học!');
      return;
    }
    try {
      setActionLoading(true);
      const isThematic = newPathType === LearningPathType.THEMATIC;
      const created = await LearningPathApiService.createLearningPath({
        title: newPathTitle.trim(),
        description: newPathDesc.trim() || undefined,
        coverImageUrl: newPathCover.trim() || undefined,
        isSequential: newPathSequential,
        pathType: newPathType,
        trackId: isThematic ? null : newPathTrackId.trim() || null,
        stageOrder: isThematic ? 0 : newPathStageOrder,
        prerequisitePathId: isThematic
          ? null
          : newPathPrerequisiteId.trim() || null,
        stageExamQuizId: newPathStageExamQuizId.trim() || null,
        stageExamPassScore: newPathStageExamQuizId.trim()
          ? newPathStageExamPassScore
          : null,
      });
      await loadLearningPaths();
      selectPath(created.id);
      setShowCreatePathModal(false);
      resetCreatePathForm();
    } catch (err) {
      showError(err, 'Không thể tạo lộ trình. Vui lòng kiểm tra lại!');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenEditPathModal = (
    target?: LearningPathItem,
    snapshotOverride?: Record<string, unknown>,
  ) => {
    const resolvedTarget = resolvePathTarget(target, currentPath);
    if (!resolvedTarget) return;
    setEditingPath(resolvedTarget);
    const usePendingDraft =
      !isReviewer && pathPending && currentPath?.id === resolvedTarget.id;
    const source = (
      snapshotOverride ?? (usePendingDraft ? pathPending.draft : resolvedTarget)
    ) as PathEditSource;
    setEditPathTitle(source.title || resolvedTarget.title);
    setEditPathDesc(source.description || '');
    setEditPathCover(source.coverImageUrl ?? resolvedTarget.coverImageUrl ?? '');
    setEditPathSequential(
      Boolean(source.isSequential ?? resolvedTarget.isSequential),
    );
    setEditPathType(
      source.pathType ??
        resolvedTarget.pathType ??
        LearningPathType.CHRONOLOGICAL,
    );
    setEditPathTrackId(source.trackId ?? resolvedTarget.trackId ?? '');
    setEditPathPrerequisiteId(
      source.prerequisitePathId ?? resolvedTarget.prerequisitePathId ?? '',
    );
    setEditPathStageExamQuizId(
      source.stageExamQuizId ?? resolvedTarget.stageExamQuizId ?? '',
    );
    setEditPathStageExamPassScore(
      source.stageExamPassScore ??
        resolvedTarget.stageExamPassScore ??
        resolvedTarget.stageExamQuiz?.passingScorePercent ??
        DEFAULT_PASS_SCORE,
    );
    setShowEditPathModal(true);
  };

  const handleUpdatePath = async () => {
    const target = editingPath ?? currentPath;
    if (!target || !editPathTitle.trim()) {
      alert('Vui lòng nhập tên lộ trình học!');
      return;
    }
    try {
      setActionLoading(true);
      const isThematic = editPathType === LearningPathType.THEMATIC;
      const saved = await LearningPathApiService.updateLearningPath(target.id, {
        title: editPathTitle.trim(),
        description: editPathDesc.trim() || undefined,
        coverImageUrl: editPathCover.trim() || undefined,
        isSequential: editPathSequential,
        pathType: editPathType,
        trackId: isThematic ? null : editPathTrackId || null,
        prerequisitePathId: isThematic ? null : editPathPrerequisiteId || null,
        stageExamQuizId: editPathStageExamQuizId || null,
        stageExamPassScore: editPathStageExamQuizId
          ? editPathStageExamPassScore
          : null,
      });
      setShowEditPathModal(false);
      setEditingPath(null);
      if (isRevisionPending(saved)) {
        setRevisionNotice(saved.message);
        if (currentPath?.id === target.id) {
          await refreshPathPending();
        }
        appToast.success('Đã gửi bản sửa chờ duyệt', editPathTitle.trim());
        return;
      }
      await loadLearningPaths();
      appToast.success('Đã cập nhật lộ trình', editPathTitle.trim());
    } catch (err) {
      showError(err, 'Không thể lưu thay đổi. Vui lòng kiểm tra lại!');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeletePath = (target?: LearningPathItem) => {
    const pathSnapshot = resolvePathTarget(target, currentPath);
    if (!pathSnapshot) return;
    setPendingConfirm({
      title: 'Xóa vĩnh viễn lộ trình',
      message: `Xóa vĩnh viễn lộ trình "${pathSnapshot.title}"? Các bài học gốc trong thư viện vẫn được giữ nguyên.`,
      confirmLabel: 'Xóa lộ trình',
      onConfirm: async () => {
        try {
          setActionLoading(true);
          await LearningPathApiService.deleteLearningPath(pathSnapshot.id);
          if (currentPath?.id === pathSnapshot.id) {
            selectPath(null);
          }
          await loadLearningPaths();
          setNotice({
            tone: NoticeTone.SUCCESS,
            text: `Đã xóa lộ trình "${pathSnapshot.title}".`,
          });
          appToast.success('Đã xóa lộ trình', pathSnapshot.title);
        } catch (err) {
          showError(err, 'Không thể xóa lộ trình này. Vui lòng kiểm tra lại!');
        } finally {
          setActionLoading(false);
        }
      },
    });
  };

  const handleChangePathStatus = async (
    nextStatus: ContentStatus,
    archiveReason?: string,
  ) => {
    if (!currentPath) return;
    const trimmedReason = archiveReason?.trim();
    const payload = trimmedReason
      ? { status: nextStatus, archiveReason: trimmedReason }
      : { status: nextStatus };
    try {
      setActionLoading(true);
      await LearningPathApiService.updateLearningPath(currentPath.id, payload);
      await loadLearningPaths();
      const toastTitle =
        nextStatus === ContentStatus.PUBLISHED
          ? 'Đã xuất bản lộ trình'
          : nextStatus === ContentStatus.PENDING_REVIEW
            ? 'Đã gửi duyệt lộ trình'
            : nextStatus === ContentStatus.ARCHIVED
              ? 'Đã lưu trữ lộ trình'
              : 'Đã cập nhật trạng thái lộ trình';
      appToast.success(toastTitle, currentPath.title);
    } catch (err) {
      showError(err, 'Không đổi được trạng thái lộ trình.');
    } finally {
      setActionLoading(false);
    }
  };

  return {
    showCreatePathModal,
    setShowCreatePathModal,
    newPathTitle,
    setNewPathTitle,
    newPathDesc,
    setNewPathDesc,
    newPathCover,
    setNewPathCover,
    newPathSequential,
    setNewPathSequential,
    newPathType,
    newPathTrackId,
    setNewPathTrackId,
    newPathPrerequisiteId,
    setNewPathPrerequisiteId,
    newPathStageExamQuizId,
    setNewPathStageExamQuizId,
    newPathStageExamPassScore,
    setNewPathStageExamPassScore,
    showEditPathModal,
    setShowEditPathModal,
    editingPath,
    editPathTitle,
    setEditPathTitle,
    editPathDesc,
    setEditPathDesc,
    editPathCover,
    setEditPathCover,
    editPathSequential,
    setEditPathSequential,
    editPathType,
    editPathTrackId,
    setEditPathTrackId,
    editPathPrerequisiteId,
    setEditPathPrerequisiteId,
    editPathStageExamQuizId,
    setEditPathStageExamQuizId,
    editPathStageExamPassScore,
    setEditPathStageExamPassScore,
    handleOpenCreateStageInTrack,
    handleOpenCreateThematicPath,
    handleCreatePath,
    handleOpenEditPathModal,
    handleUpdatePath,
    handleDeletePath,
    handleChangePathStatus,
  };
}
