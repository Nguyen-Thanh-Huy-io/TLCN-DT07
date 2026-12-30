'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  LearningPathApiService,
  type LearningPathItem,
  type CurriculumTrackItem,
} from '@/services/entities/learner.service';
import {
  QuizApiService,
  type StandaloneQuizItem,
} from '@/services/entities/quiz.service';
import { extractErrorMessage } from '@/services/api';
import {
  CmsAction,
  CmsResource,
  useCmsAccess,
} from '@/services/auth/use-cms-access';
import {
  ContentRevisionApiService,
  type ContentRevisionItem,
} from '@/services/entities/content-revision.service';
import { ContentStatus, StudioTab, NoticeTone } from '@/constants/enums';
import {
  useStudioTrackActions,
  type PendingConfirmState,
  type StudioNotice,
} from './useStudioTrackActions';
import { useStudioChapterActions } from './useStudioChapterActions';
import { useStudioLessonLibrary } from './useStudioLessonLibrary';
import { useStudioPathForms } from './useStudioPathForms';

export const LOCKED_STATUSES: string[] = [
  ContentStatus.PUBLISHED,
  ContentStatus.ARCHIVED,
];

export function useHisgoStudio() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<StudioTab>(StudioTab.CURRICULUM);
  const [tracks, setTracks] = useState<CurriculumTrackItem[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPathItem[]>([]);
  const [availableQuizzes, setAvailableQuizzes] = useState<
    StandaloneQuizItem[]
  >([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [notice, setNotice] = useState<StudioNotice>(null);
  const [pendingConfirm, setPendingConfirm] =
    useState<PendingConfirmState>(null);
  const [pathPending, setPathPending] = useState<{
    revision: ContentRevisionItem;
    draft: { title?: string; description?: string | null };
  } | null>(null);
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);

  const selectedPathId = searchParams.get('pathId') || '';
  const selectPath = useCallback(
    (id: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (id) params.set('pathId', id);
      else params.delete('pathId');
      router.push(`/curriculum?${params.toString()}`);
    },
    [router, searchParams],
  );

  const access = useCmsAccess();
  const isReviewer = access.can(CmsAction.ARCHIVE, CmsResource.LESSON);
  const currentUserId = access.user?.id ?? null;

  const showError = useCallback(
    (err: unknown, fallback: string) =>
      setNotice({
        tone: NoticeTone.ERROR,
        text: extractErrorMessage(err, fallback),
      }),
    [],
  );

  const closeConfirm = () => setPendingConfirm(null);

  const loadLearningPaths = useCallback(async () => {
    try {
      setLoading(true);
      const [paths, trackList, quizRes] = await Promise.all([
        LearningPathApiService.getLearningPaths(),
        LearningPathApiService.getTracks().catch(
          () => [] as CurriculumTrackItem[],
        ),
        QuizApiService.getAllQuizzes({ limit: 100 }).catch(() => ({
          items: [] as StandaloneQuizItem[],
        })),
      ]);
      setLearningPaths(paths);
      setTracks(trackList);
      setAvailableQuizzes(quizRes.items || []);
    } catch (err) {
      showError(err, 'Không tải được danh sách lộ trình.');
    } finally {
      setLoading(false);
    }
  }, [showError]);

  const currentPath = useMemo(
    () => learningPaths.find((p) => p.id === selectedPathId) || null,
    [learningPaths, selectedPathId],
  );

  const isCurrentPathOwner = Boolean(
    currentPath && currentUserId && currentPath.createdBy === currentUserId,
  );
  const structureLocked = Boolean(
    currentPath &&
      (!isCurrentPathOwner ||
        (!isReviewer && LOCKED_STATUSES.includes(currentPath.status))),
  );

  const refreshPathPending = useCallback(async () => {
    if (!currentPath || currentPath.status !== ContentStatus.PUBLISHED) {
      setPathPending(null);
      return;
    }
    try {
      setPathPending(
        await ContentRevisionApiService.openDraft(
          'LEARNING_PATH',
          currentPath.id,
        ),
      );
    } catch {
      setPathPending(null);
    }
  }, [currentPath]);

  const trackActions = useStudioTrackActions({
    tracks,
    setActionLoading,
    loadLearningPaths,
    setNotice,
    showError,
    setPendingConfirm,
  });

  const lessonLibrary = useStudioLessonLibrary({
    currentPath,
    learningPaths,
    setLearningPaths,
    setActionLoading,
    loadLearningPaths,
    showError,
  });

  const chapterActions = useStudioChapterActions({
    currentPath,
    libraryLessons: lessonLibrary.libraryLessons,
    isReviewer,
    setActionLoading,
    loadLearningPaths,
    setNotice,
    setRevisionNotice,
    showError,
  });

  const pathForms = useStudioPathForms({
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
  });

  const { loadLibraryLessons, ...lessonLibraryReturn } = lessonLibrary;

  useEffect(() => {
    void Promise.resolve().then(() => {
      loadLearningPaths();
      loadLibraryLessons();
    });
  }, [loadLearningPaths, loadLibraryLessons]);

  useEffect(() => {
    void Promise.resolve().then(() => {
      setRevisionNotice(null);
      void refreshPathPending();
    });
  }, [refreshPathPending]);

  return {
    router,
    activeTab,
    setActiveTab,
    learningPaths,
    selectPath,
    loading,
    actionLoading,
    isReviewer,
    notice,
    setNotice,
    tracks,
    availableQuizzes,
    pendingConfirm,
    closeConfirm,
    loadLearningPaths,
    currentPath,
    isCurrentPathOwner,
    structureLocked,
    pathPending,
    revisionNotice,
    setRevisionNotice,
    refreshPathPending,
    ...trackActions,
    ...lessonLibraryReturn,
    ...chapterActions,
    ...pathForms,
  };
}
