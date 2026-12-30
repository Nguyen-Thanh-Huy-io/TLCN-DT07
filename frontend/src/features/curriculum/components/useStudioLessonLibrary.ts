'use client';

import {
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type DragEvent,
  type MouseEvent,
  type SetStateAction,
} from 'react';
import {
  LearningPathApiService,
  LessonApiService,
  type ChapterItem,
  type LearningPathItem,
} from '@/services/entities/learner.service';
import type { LessonItem } from '@/types/models';
import type { PickedTopic } from '@/features/topics/components/TopicEditor';
import { CommonFilterOption, SortDirection } from '@/constants/enums';
import { moveIdByDirection } from './useStudioTrackActions';

type ChapterLessonList = ChapterItem['chapterLessons'];

function applyReorderedChapterLessons(
  prevPaths: LearningPathItem[],
  currentPathId: string | undefined,
  chapterId: string,
  items: ChapterLessonList,
): LearningPathItem[] {
  return prevPaths.map((p) => {
    if (p.id !== currentPathId) return p;
    return {
      ...p,
      chapters: p.chapters.map((ch) => {
        if (ch.id !== chapterId) return ch;
        return {
          ...ch,
          chapterLessons: items.map((cl, idx) => ({
            ...cl,
            displayOrder: idx + 1,
          })),
        };
      }),
    };
  });
}

function registerChapterLessons(
  map: Map<string, string>,
  chapter: ChapterItem,
  label: string,
): void {
  for (const cl of chapter.chapterLessons ?? []) {
    if (!map.has(cl.lessonId)) {
      map.set(cl.lessonId, label);
    }
  }
}

function collectUsedLessonsInScope(
  learningPaths: LearningPathItem[],
  currentPath: LearningPathItem | null,
  excludeChapterId?: string,
): Map<string, string> {
  const map = new Map<string, string>();
  if (!currentPath) return map;

  for (const ch of currentPath.chapters ?? []) {
    if (ch.id === excludeChapterId) continue;
    registerChapterLessons(map, ch, `chương: ${ch.title}`);
  }

  if (!currentPath.trackId) return map;

  const siblingPaths = learningPaths.filter(
    (path) => path.trackId === currentPath.trackId && path.id !== currentPath.id,
  );
  for (const path of siblingPaths) {
    for (const ch of path.chapters ?? []) {
      registerChapterLessons(map, ch, `chặng: ${path.title} · ${ch.title}`);
    }
  }

  return map;
}

interface UseStudioLessonLibraryParams {
  currentPath: LearningPathItem | null;
  learningPaths: LearningPathItem[];
  setLearningPaths: Dispatch<SetStateAction<LearningPathItem[]>>;
  setActionLoading: Dispatch<SetStateAction<boolean>>;
  loadLearningPaths: () => Promise<void>;
  showError: (err: unknown, fallback: string) => void;
}

export function useStudioLessonLibrary({
  currentPath,
  learningPaths,
  setLearningPaths,
  setActionLoading,
  loadLearningPaths,
  showError,
}: UseStudioLessonLibraryParams) {
  const [libraryLessons, setLibraryLessons] = useState<LessonItem[]>([]);
  const [showAddLessonModal, setShowAddLessonModal] = useState<boolean>(false);
  const [targetChapterForLessons, setTargetChapterForLessons] =
    useState<ChapterItem | null>(null);
  const [selectedLessonIdsForChapter, setSelectedLessonIdsForChapter] =
    useState<string[]>([]);
  const [modalSearchTerm, setModalSearchTerm] = useState<string>('');
  const [quickCreateTitle, setQuickCreateTitle] = useState<string>('');
  const [quickCreateTopic, setQuickCreateTopic] = useState<PickedTopic | null>(
    null,
  );
  const [isQuickCreating, setIsQuickCreating] = useState<boolean>(false);
  const [draggingLessonId, setDraggingLessonId] = useState<string | null>(null);
  const [dragOverLessonId, setDragOverLessonId] = useState<string | null>(null);
  const [librarySearchTerm, setLibrarySearchTerm] = useState<string>('');
  const [libraryStatusFilter, setLibraryStatusFilter] = useState<string>(
    CommonFilterOption.ALL,
  );
  const [deletingLibraryLesson, setDeletingLibraryLesson] =
    useState<LessonItem | null>(null);
  const [isDeletingLibraryLesson, setIsDeletingLibraryLesson] =
    useState<boolean>(false);

  const loadLibraryLessons = useCallback(async () => {
    try {
      const res = await LessonApiService.getLessons({
        limit: 100,
        mineOnly: true,
      });
      setLibraryLessons(res.items || []);
    } catch (err) {
      showError(err, 'Không tải được thư viện bài học.');
    }
  }, [showError]);

  const persistChapterLessonOrder = async (
    chapterId: string,
    items: ChapterLessonList,
  ) => {
    setLearningPaths((prevPaths) =>
      applyReorderedChapterLessons(
        prevPaths,
        currentPath?.id,
        chapterId,
        items,
      ),
    );
    try {
      await LearningPathApiService.reorderChapterLessons(
        chapterId,
        items.map((cl) => cl.lessonId),
      );
    } catch (err) {
      showError(err, 'Không lưu được thứ tự bài học.');
      await loadLearningPaths();
    }
  };

  const existingLessonIdsInTargetChapter = useMemo(() => {
    return new Set(
      (targetChapterForLessons?.chapterLessons || []).map((cl) => cl.lessonId),
    );
  }, [targetChapterForLessons]);

  const otherChapterTitleByLessonId = useMemo(
    () =>
      collectUsedLessonsInScope(
        learningPaths,
        currentPath,
        targetChapterForLessons?.id,
      ),
    [learningPaths, currentPath, targetChapterForLessons],
  );

  const pathChapterTitleByLessonId = useMemo(
    () => collectUsedLessonsInScope(learningPaths, currentPath),
    [learningPaths, currentPath],
  );

  const handleOpenAddLessonsModal = (chapter: ChapterItem) => {
    setTargetChapterForLessons(chapter);
    setSelectedLessonIdsForChapter([]);
    setModalSearchTerm('');
    setQuickCreateTitle('');
    setShowAddLessonModal(true);
  };

  const handleQuickCreateLesson = async () => {
    if (
      !quickCreateTitle.trim() ||
      !quickCreateTopic ||
      !targetChapterForLessons
    ) {
      return;
    }
    try {
      setIsQuickCreating(true);
      const created = await LessonApiService.createLesson({
        title: quickCreateTitle.trim(),
        topicId: quickCreateTopic.id,
      });
      await LearningPathApiService.addLessonsToChapter(
        targetChapterForLessons.id,
        [created.id],
      );
      setQuickCreateTitle('');
      await Promise.all([loadLearningPaths(), loadLibraryLessons()]);
    } catch (err) {
      showError(err, 'Không thể tạo bài học mới. Vui lòng thử lại!');
    } finally {
      setIsQuickCreating(false);
    }
  };

  const handleDeleteLibraryLesson = async () => {
    if (!deletingLibraryLesson) return;
    try {
      setIsDeletingLibraryLesson(true);
      await LessonApiService.deleteLesson(deletingLibraryLesson.id);
      setDeletingLibraryLesson(null);
      await Promise.all([loadLearningPaths(), loadLibraryLessons()]);
    } catch (err: unknown) {
      showError(err, 'Không thể xóa bài học.');
    } finally {
      setIsDeletingLibraryLesson(false);
    }
  };

  const handleToggleSelectLessonInModal = (lessonId: string) => {
    if (
      existingLessonIdsInTargetChapter.has(lessonId) ||
      otherChapterTitleByLessonId.has(lessonId)
    ) {
      return;
    }
    setSelectedLessonIdsForChapter((prev) =>
      prev.includes(lessonId)
        ? prev.filter((id) => id !== lessonId)
        : [...prev, lessonId],
    );
  };

  const handleMoveSelectedLessonInModal = (
    lessonId: string,
    direction: SortDirection | 'UP' | 'DOWN',
  ) => {
    setSelectedLessonIdsForChapter((prev) =>
      moveIdByDirection(prev, lessonId, direction),
    );
  };

  const handleConfirmAddLessonsToChapter = async () => {
    if (!targetChapterForLessons) return;
    if (selectedLessonIdsForChapter.length === 0) {
      setShowAddLessonModal(false);
      return;
    }
    try {
      setActionLoading(true);
      await LearningPathApiService.addLessonsToChapter(
        targetChapterForLessons.id,
        selectedLessonIdsForChapter,
      );
      await loadLearningPaths();
      setShowAddLessonModal(false);
    } catch (err) {
      showError(err, 'Không thể thêm bài học vào chương. Vui lòng thử lại!');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemoveLessonFromChapter = async (
    e: MouseEvent,
    chapterId: string,
    lessonId: string,
  ) => {
    e.stopPropagation();
    if (!confirm('Bạn có chắc chắn muốn bỏ bài học này khỏi chương?')) return;
    try {
      setActionLoading(true);
      await LearningPathApiService.removeLessonFromChapter(chapterId, lessonId);
      await loadLearningPaths();
    } catch (err) {
      showError(err, 'Không bỏ được bài học khỏi chương.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMoveLessonOrder = async (
    e: MouseEvent,
    chapter: ChapterItem,
    currentIndex: number,
    direction: SortDirection | 'UP' | 'DOWN',
  ) => {
    e.stopPropagation();
    const items = [...(chapter.chapterLessons || [])];
    const targetIndex =
      direction === SortDirection.UP ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= items.length) return;
    [items[currentIndex], items[targetIndex]] = [
      items[targetIndex],
      items[currentIndex],
    ];
    await persistChapterLessonOrder(chapter.id, items);
  };

  const handleDragStart = (lessonId: string) => setDraggingLessonId(lessonId);

  const handleDragOver = (e: DragEvent, lessonId: string) => {
    e.preventDefault();
    setDragOverLessonId(lessonId);
  };

  const handleDrop = async (chapter: ChapterItem, targetLessonId: string) => {
    if (!draggingLessonId || draggingLessonId === targetLessonId) {
      setDraggingLessonId(null);
      setDragOverLessonId(null);
      return;
    }
    const items = [...(chapter.chapterLessons || [])];
    const fromIndex = items.findIndex((cl) => cl.lessonId === draggingLessonId);
    const toIndex = items.findIndex((cl) => cl.lessonId === targetLessonId);
    setDraggingLessonId(null);
    setDragOverLessonId(null);
    if (fromIndex === -1 || toIndex === -1) return;
    const [moved] = items.splice(fromIndex, 1);
    items.splice(toIndex, 0, moved);
    await persistChapterLessonOrder(chapter.id, items);
  };

  const filteredLibraryLessons = useMemo(() => {
    const lowered = librarySearchTerm.toLowerCase();
    return libraryLessons.filter((l) => {
      const matchSearch =
        !librarySearchTerm ||
        l.title.toLowerCase().includes(lowered) ||
        l.slug.toLowerCase().includes(lowered);
      const matchStatus =
        libraryStatusFilter === CommonFilterOption.ALL ||
        l.status === libraryStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [libraryLessons, librarySearchTerm, libraryStatusFilter]);

  const modalFilteredLessons = useMemo(() => {
    if (!modalSearchTerm) return libraryLessons;
    const lowered = modalSearchTerm.toLowerCase();
    return libraryLessons.filter((l) =>
      l.title.toLowerCase().includes(lowered),
    );
  }, [libraryLessons, modalSearchTerm]);

  return {
    libraryLessons,
    loadLibraryLessons,
    showAddLessonModal,
    setShowAddLessonModal,
    targetChapterForLessons,
    selectedLessonIdsForChapter,
    modalSearchTerm,
    setModalSearchTerm,
    quickCreateTitle,
    setQuickCreateTitle,
    quickCreateTopic,
    setQuickCreateTopic,
    isQuickCreating,
    draggingLessonId,
    dragOverLessonId,
    librarySearchTerm,
    setLibrarySearchTerm,
    libraryStatusFilter,
    setLibraryStatusFilter,
    deletingLibraryLesson,
    setDeletingLibraryLesson,
    isDeletingLibraryLesson,
    handleOpenAddLessonsModal,
    handleQuickCreateLesson,
    handleDeleteLibraryLesson,
    handleToggleSelectLessonInModal,
    handleMoveSelectedLessonInModal,
    handleConfirmAddLessonsToChapter,
    handleRemoveLessonFromChapter,
    handleMoveLessonOrder,
    handleDragStart,
    handleDragOver,
    handleDrop,
    filteredLibraryLessons,
    modalFilteredLessons,
    existingLessonIdsInTargetChapter,
    otherChapterTitleByLessonId,
    pathChapterTitleByLessonId,
  };
}
