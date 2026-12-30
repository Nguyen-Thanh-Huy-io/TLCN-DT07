'use client';

import {
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type MouseEvent,
  type SetStateAction,
} from 'react';
import {
  LearningPathApiService,
  type ChapterItem,
  type ChapterQuizInputDto,
  type LearningPathItem,
} from '@/services/entities/learner.service';
import type { LessonItem } from '@/types/models';
import {
  ContentRevisionApiService,
  isRevisionPending,
} from '@/services/entities/content-revision.service';
import {
  ContentStatus,
  NoticeTone,
  SortDirection,
} from '@/constants/enums';
import {
  moveIdByDirection,
  type StudioNotice,
} from './useStudioTrackActions';

const DEFAULT_PASS_SCORE = 70;

interface UseStudioChapterActionsParams {
  currentPath: LearningPathItem | null;
  libraryLessons: LessonItem[];
  isReviewer: boolean;
  setActionLoading: Dispatch<SetStateAction<boolean>>;
  loadLearningPaths: () => Promise<void>;
  setNotice: Dispatch<SetStateAction<StudioNotice>>;
  setRevisionNotice: Dispatch<SetStateAction<string | null>>;
  showError: (err: unknown, fallback: string) => void;
}

export function useStudioChapterActions({
  currentPath,
  libraryLessons,
  isReviewer,
  setActionLoading,
  loadLearningPaths,
  setNotice,
  setRevisionNotice,
  showError,
}: UseStudioChapterActionsParams) {
  const [expandedChapters, setExpandedChapters] = useState<
    Record<string, boolean>
  >({});
  const [editChapter, setEditChapter] = useState<{
    id: string;
    title: string;
    description: string;
  } | null>(null);
  const [showCreateChapterModal, setShowCreateChapterModal] =
    useState<boolean>(false);
  const [newChapterTitle, setNewChapterTitle] = useState<string>('');
  const [newChapterDesc, setNewChapterDesc] = useState<string>('');
  const [newChapterSearchTerm, setNewChapterSearchTerm] = useState<string>('');
  const [newChapterSelectedLessonIds, setNewChapterSelectedLessonIds] =
    useState<string[]>([]);
  const [newChapterQuizItems, setNewChapterQuizItems] = useState<
    ChapterQuizInputDto[]
  >([]);
  const [showChapterQuizzesModal, setShowChapterQuizzesModal] =
    useState<boolean>(false);
  const [targetChapterForQuizzes, setTargetChapterForQuizzes] =
    useState<ChapterItem | null>(null);
  const [chapterQuizItemsDraft, setChapterQuizItemsDraft] = useState<
    ChapterQuizInputDto[]
  >([]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      if (currentPath?.chapters) {
        const defaultState: Record<string, boolean> = {};
        currentPath.chapters.forEach((ch) => {
          defaultState[ch.id] = true;
        });
        setExpandedChapters((prev) => ({ ...defaultState, ...prev }));
      }
    });
  }, [currentPath]);

  const toggleChapterExpand = (chapterId: string) => {
    setExpandedChapters((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  };

  const handleOpenEditChapter = async (chapter: {
    id: string;
    title: string;
    description?: string | null;
    status?: string;
  }) => {
    let source = { title: chapter.title, description: chapter.description ?? '' };
    if (!isReviewer && chapter.status === ContentStatus.PUBLISHED) {
      try {
        const open = await ContentRevisionApiService.openDraft<{
          title?: string;
          description?: string | null;
        }>('CHAPTER', chapter.id);
        if (open) {
          source = {
            title: open.draft.title ?? chapter.title,
            description: open.draft.description ?? '',
          };
        }
      } catch {
        // Không tải được bản sửa: mở bản hiện tại.
      }
    }
    setEditChapter({ id: chapter.id, ...source });
  };

  const handleUpdateChapter = async () => {
    if (!editChapter || !editChapter.title.trim()) {
      alert('Vui lòng nhập tên chương!');
      return;
    }
    try {
      setActionLoading(true);
      const saved = await LearningPathApiService.updateChapter(editChapter.id, {
        title: editChapter.title.trim(),
        description: editChapter.description.trim() || undefined,
      });
      setEditChapter(null);
      if (isRevisionPending(saved)) {
        setRevisionNotice(`Chương: ${saved.message}`);
        return;
      }
      await loadLearningPaths();
    } catch (err) {
      showError(err, 'Không thể lưu chương. Vui lòng kiểm tra lại!');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateChapter = async () => {
    if (!newChapterTitle.trim() || !currentPath) {
      alert('Vui lòng nhập tên chương!');
      return;
    }
    try {
      setActionLoading(true);
      const createdChapter = await LearningPathApiService.createChapter({
        learningPathId: currentPath.id,
        title: newChapterTitle.trim(),
        description: newChapterDesc.trim() || undefined,
        displayOrder: (currentPath.chapters?.length || 0) + 1,
        quizItems:
          newChapterQuizItems.length > 0 ? newChapterQuizItems : undefined,
      });
      if (newChapterSelectedLessonIds.length > 0) {
        await LearningPathApiService.addLessonsToChapter(
          createdChapter.id,
          newChapterSelectedLessonIds,
        );
      }
      await loadLearningPaths();
      setShowCreateChapterModal(false);
      setNewChapterTitle('');
      setNewChapterDesc('');
      setNewChapterSearchTerm('');
      setNewChapterSelectedLessonIds([]);
      setNewChapterQuizItems([]);
    } catch (err) {
      showError(err, 'Không thể tạo chương. Vui lòng kiểm tra lại!');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenManageChapterQuizzes = (chapter: ChapterItem) => {
    setTargetChapterForQuizzes(chapter);
    const existing: ChapterQuizInputDto[] = (chapter.chapterQuizzes ?? []).map(
      (cq) => ({
        quizId: cq.quizId,
        passScore:
          cq.passScore ?? cq.quiz?.passingScorePercent ?? DEFAULT_PASS_SCORE,
        isRequired: cq.isRequired,
      }),
    );
    setChapterQuizItemsDraft(existing);
    setShowChapterQuizzesModal(true);
  };

  const handleConfirmChapterQuizzes = async () => {
    if (!targetChapterForQuizzes) return;
    try {
      setActionLoading(true);
      await LearningPathApiService.setChapterQuizzes(
        targetChapterForQuizzes.id,
        chapterQuizItemsDraft,
      );
      await loadLearningPaths();
      setShowChapterQuizzesModal(false);
      setNotice({
        tone: NoticeTone.SUCCESS,
        text: `Đã cập nhật ${chapterQuizItemsDraft.length} đề kiểm tra cho "${targetChapterForQuizzes.title}".`,
      });
    } catch (err) {
      showError(err, 'Không thể lưu danh sách đề kiểm tra cho chương.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleLessonForNewChapter = (lessonId: string) => {
    setNewChapterSelectedLessonIds((prev) =>
      prev.includes(lessonId)
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId],
    );
  };

  const handleMoveNewChapterLessonOrder = (
    lessonId: string,
    direction: SortDirection | 'UP' | 'DOWN',
  ) => {
    setNewChapterSelectedLessonIds((prev) =>
      moveIdByDirection(prev, lessonId, direction),
    );
  };

  const handleDeleteChapter = async (
    e: MouseEvent,
    chapterId: string,
    chapterTitle: string,
  ) => {
    e.stopPropagation();
    if (!confirm(`Bạn có chắc chắn muốn xóa "${chapterTitle}" không?`)) return;
    try {
      setActionLoading(true);
      await LearningPathApiService.deleteChapter(chapterId);
      await loadLearningPaths();
    } catch (err) {
      showError(err, 'Không xóa được chương.');
    } finally {
      setActionLoading(false);
    }
  };

  const newChapterFilteredLessons = useMemo(() => {
    if (!newChapterSearchTerm) return libraryLessons;
    const lowered = newChapterSearchTerm.toLowerCase();
    return libraryLessons.filter((l) =>
      l.title.toLowerCase().includes(lowered),
    );
  }, [libraryLessons, newChapterSearchTerm]);

  return {
    expandedChapters,
    editChapter,
    setEditChapter,
    showCreateChapterModal,
    setShowCreateChapterModal,
    newChapterTitle,
    setNewChapterTitle,
    newChapterDesc,
    setNewChapterDesc,
    newChapterSearchTerm,
    setNewChapterSearchTerm,
    newChapterSelectedLessonIds,
    setNewChapterSelectedLessonIds,
    newChapterQuizItems,
    setNewChapterQuizItems,
    showChapterQuizzesModal,
    setShowChapterQuizzesModal,
    targetChapterForQuizzes,
    chapterQuizItemsDraft,
    setChapterQuizItemsDraft,
    toggleChapterExpand,
    handleOpenEditChapter,
    handleUpdateChapter,
    handleCreateChapter,
    handleOpenManageChapterQuizzes,
    handleConfirmChapterQuizzes,
    handleToggleLessonForNewChapter,
    handleMoveNewChapterLessonOrder,
    handleDeleteChapter,
    newChapterFilteredLessons,
  };
}
