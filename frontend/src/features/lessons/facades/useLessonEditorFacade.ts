'use client';
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { APP_ROUTES } from '@/constants/routes';
import { DifficultyLevel, ContentStatus, MediaType } from '@/constants/enums';
import { LessonApiService } from '@/services/entities/learner.service';
import { TopicApiService, TagApiService } from '@/services/entities/topic.service';
import { LearningPathApiService } from '@/services/entities/learner.service';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { RETURN_TO_QUERY_PARAM, buildUrlWithReturnTo, readCurrentSearchParams } from '@/utils/navigation-state.util';
import { UseLessonEditorFacadeReturn, LessonMediaItem, AutoSaveState } from '../types/editor.types';
import { LessonItem } from '@/types/models';
import { TagItem } from '@/types/models';
import { TopicItem } from '@/types/models';
import {
  isRevisionPending,
  withPendingDraft,
  type ContentRevisionItem,
} from '@/services/entities/content-revision.service';

const AUTO_SAVE_DEBOUNCE_MS = 1500;

interface LessonDraftPayload {
  title?: string;
  thumbnailUrl?: string;
  difficulty?: DifficultyLevel;
  sourceReferenceNote?: string;
  displayOrder?: number;
  selectedTopicId?: string;
  selectedTags?: TagItem[];
  savedAt?: string;
  contentRichText?: string;
}

interface ExtendedLessonDetail extends Omit<LessonItem, 'topic' | 'status' | 'lessonTags'> {
  topic?: { id?: string; name?: string; slug?: string; parentId?: string | null } | null;
  status?: ContentStatus;
  sourceReferenceNote?: string;
  tags?: TagItem[];
  lessonTags?: Array<{ tagId?: string; tag?: TagItem }>;
  media?: Array<{
    id?: string;
    type?: MediaType;
    url?: string;
    caption?: string;
    displayOrder?: number;
  }>;
}

function applyDraftData(
  draft: LessonDraftPayload,
  setTitle: (val: string) => void,
  setThumbnailUrl: (val: string) => void,
  setDifficulty: (val: DifficultyLevel) => void,
  setSourceReferenceNote: (val: string) => void,
  setDisplayOrder: (val: number) => void,
  setSelectedTopicId: (val: string) => void,
  setSelectedTags: (val: TagItem[]) => void,
) {
  if (draft.title !== undefined) setTitle(draft.title);
  if (draft.thumbnailUrl !== undefined) setThumbnailUrl(draft.thumbnailUrl);
  if (draft.difficulty !== undefined) setDifficulty(draft.difficulty);
  if (draft.sourceReferenceNote !== undefined) setSourceReferenceNote(draft.sourceReferenceNote);
  if (draft.displayOrder !== undefined) setDisplayOrder(draft.displayOrder);
  if (draft.selectedTopicId) setSelectedTopicId(draft.selectedTopicId);
  if (Array.isArray(draft.selectedTags)) setSelectedTags(draft.selectedTags);
}

function extractTagsFromLesson(lesson: ExtendedLessonDetail): TagItem[] {
  if (Array.isArray(lesson.tags) && lesson.tags.length > 0) {
    return lesson.tags;
  }
  if (Array.isArray(lesson.lessonTags)) {
    return lesson.lessonTags
      .map((lt) => lt.tag)
      .filter((t): t is TagItem => Boolean(t));
  }
  return [];
}

function extractMediaFromLesson(lesson: ExtendedLessonDetail): LessonMediaItem[] {
  if (Array.isArray(lesson.media) && lesson.media.length > 0) {
    return lesson.media.map((m, idx) => ({
      id: m.id || `media-${idx}`,
      type: m.type || MediaType.IMAGE,
      url: m.url || '',
      caption: m.caption,
      displayOrder: m.displayOrder ?? idx + 1,
    }));
  }
  return [];
}

const DEFAULT_NEW_LESSON_TITLE = '';
const DEFAULT_NEW_LESSON_CONTENT = '';
const DEFAULT_NEW_LESSON_NOTE = '';

function buildLessonPayload(params: {
  title: string;
  slug: string;
  description: string;
  contentRichText: string;
  overrideContent?: unknown;
  thumbnailUrl?: string;
  difficulty: DifficultyLevel;
  status: ContentStatus;
  displayOrder: number;
  topicId: string;
}) {
  const resolvedContent =
    params.overrideContent !== undefined ? params.overrideContent : params.contentRichText.trim() || undefined;
  return {
    title: params.title.trim(),
    slug: params.slug.trim() || undefined,
    description: params.description.trim() || undefined,
    summary: params.description.trim() || undefined,
    content: resolvedContent,
    contentRichText: typeof resolvedContent === 'string' ? resolvedContent : JSON.stringify(resolvedContent),
    thumbnailUrl: params.thumbnailUrl?.trim() || undefined,
    difficulty: params.difficulty,
    status: params.status,
    displayOrder: Number(params.displayOrder) || 0,
    topicId: params.topicId,
  };
}

async function attachLessonRelations(savedId: string, tags: TagItem[], targetChapterId: string | null, isNew: boolean) {
  if (tags.length > 0) {
    try {
      await TagApiService.attachTagsToLesson(
        savedId,
        tags.map((t) => t.id),
      );
    } catch (tagErr) {
      console.warn('Could not attach tags to lesson:', tagErr);
    }
  }

  if (isNew && targetChapterId) {
    try {
      await LearningPathApiService.addLessonsToChapter(targetChapterId, [savedId]);
    } catch (chapterErr) {
      appToast.warning(
        'Chưa gắn được vào chương',
        extractErrorMessage(
          chapterErr,
          'Đã lưu bài học nhưng chưa gắn được vào chương — hãy thêm từ thư viện trong Studio.',
        ),
      );
    }
  }
}

function getLessonSaveToastCopy(nextStatus: ContentStatus): {
  loading: string;
  success: string;
} {
  if (nextStatus === ContentStatus.PUBLISHED) {
    return {
      loading: 'Đang xuất bản bài học...',
      success: 'Đã xuất bản bài học',
    };
  }
  if (nextStatus === ContentStatus.PENDING_REVIEW) {
    return {
      loading: 'Đang gửi duyệt bài học...',
      success: 'Đã gửi bài học vào hàng chờ duyệt',
    };
  }
  return {
    loading: 'Đang lưu bài học...',
    success: 'Đã lưu bài học',
  };
}

function clearDraftSafely(storageKey: string) {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Ignore
  }
}

export function useLessonEditorFacade(
  explicitLessonId?: string,
): UseLessonEditorFacadeReturn & {
  rejectionReason: string | null;
  reviewerName: string | null;
  authorRole: string | null;
} {
  const router = useRouter();
  const searchParams = useSearchParams();
  const lessonId = explicitLessonId || searchParams.get('id');
  const queryTopicId = searchParams.get('topicId') || '';
  const targetChapterId = searchParams.get('chapterId');

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [topicLessons] = useState<LessonItem[]>([]);
  const [loadingTopicLessons] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingLesson, setLoadingLesson] = useState(false);

  const [selectedTopicId, setSelectedTopicId] = useState(queryTopicId);
  const [status, setStatus] = useState<ContentStatus>(ContentStatus.DRAFT);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [reviewerName, setReviewerName] = useState<string | null>(null);
  const [authorId, setAuthorId] = useState<string | null>(null);
  const [authorRole, setAuthorRole] = useState<string | null>(null);
  const [pendingRevision, setPendingRevision] = useState<ContentRevisionItem | null>(null);
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const clearFormError = useCallback(() => setFormError(null), []);
  const [reloadKey, setReloadKey] = useState(0);
  const [title, setTitle] = useState(() => (!lessonId ? DEFAULT_NEW_LESSON_TITLE : ''));
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [contentRichText, setContentRichText] = useState(() => (!lessonId ? DEFAULT_NEW_LESSON_CONTENT : ''));
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(DifficultyLevel.MEDIUM);
  const [sourceReferenceNote, setSourceReferenceNote] = useState(() => (!lessonId ? DEFAULT_NEW_LESSON_NOTE : ''));
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(() => (!lessonId ? 1 : 0));
  const [selectedTags, setSelectedTags] = useState<TagItem[]>([]);

  const draftStorageKey = useMemo(
    () => (lessonId ? `hisgo_draft_lesson_${lessonId}` : 'hisgo_draft_lesson_create'),
    [lessonId],
  );
  const [hasLocalDraft, setHasLocalDraft] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autoSaveState, setAutoSaveState] = useState<AutoSaveState>(AutoSaveState.IDLE);

  const [mediaList, setMediaList] = useState<LessonMediaItem[]>([]);
  const [initialBlockContent, setInitialBlockContent] = useState<unknown>(undefined);
  const [snapshotLoadSeq, setSnapshotLoadSeq] = useState(0);

  const addMediaItem = useCallback((item: LessonMediaItem) => {
    setMediaList((prev) => [...prev, item]);
  }, []);

  const removeMediaItem = useCallback((index: number) => {
    setMediaList((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const loadTopics = useCallback(async () => {
    try {
      const res = await TopicApiService.getTopics({ limit: 100 });
      const items = res?.items || [];
      setTopics(items);
    } catch {
      setTopics([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadTopics();
    });
    return () => {
      active = false;
    };
  }, [loadTopics]);

  useEffect(() => {
    try {
      const savedRaw = localStorage.getItem(draftStorageKey);
      if (savedRaw) {
        const parsed: LessonDraftPayload = JSON.parse(savedRaw);
        if (parsed.title || parsed.contentRichText) {
          void Promise.resolve().then(() => {
            setHasLocalDraft(true);
            setLastSavedTime(parsed.savedAt || null);
          });
        }
      }
    } catch {
      // Ignore
    }
  }, [draftStorageKey]);

  const restoreDraft = useCallback(() => {
    try {
      const savedRaw = localStorage.getItem(draftStorageKey);
      if (savedRaw) {
        const draft: LessonDraftPayload = JSON.parse(savedRaw);
        applyDraftData(
          draft,
          setTitle,
          setThumbnailUrl,
          setDifficulty,
          setSourceReferenceNote,
          setDisplayOrder,
          setSelectedTopicId,
          setSelectedTags,
        );
        setHasLocalDraft(false);
      }
    } catch {
      // Ignore
    }
  }, [draftStorageKey]);

  const dismissDraft = useCallback(() => {
    try {
      localStorage.removeItem(draftStorageKey);
    } catch {
      // Ignore
    }
    setHasLocalDraft(false);
  }, [draftStorageKey]);

  useEffect(() => {
    if (hasLocalDraft) return;
    if (!title && !contentRichText) return;

    const timer = setTimeout(() => {
      try {
        const now = new Date();
        const timeStr = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        const draftData: LessonDraftPayload = {
          title,
          contentRichText,
          thumbnailUrl,
          difficulty,
          sourceReferenceNote,
          displayOrder,
          selectedTopicId,
          selectedTags,
          savedAt: timeStr,
        };
        localStorage.setItem(draftStorageKey, JSON.stringify(draftData));
        setLastSavedTime(timeStr);
        setLastSavedAt(now);
        setAutoSaveState(AutoSaveState.SAVED);
      } catch {
        setAutoSaveState(AutoSaveState.ERROR);
      }
    }, AUTO_SAVE_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [title, contentRichText, thumbnailUrl, difficulty, sourceReferenceNote, displayOrder, selectedTopicId, selectedTags, draftStorageKey, hasLocalDraft]);

  const handleLessonDetailLoaded = useCallback(
    (lesson: ExtendedLessonDetail | null, pending: ContentRevisionItem | null) => {
      setPendingRevision(pending);
      if (!lesson) return;

      setTitle(lesson.title || '');
      setSlug(lesson.slug || '');
      setDescription(lesson.description || lesson.summary || '');
      setSelectedTopicId(lesson.topicId || lesson.topic?.id || '');
      setContentRichText(
        lesson.contentRichText || (typeof lesson.content === 'string' ? lesson.content : '') || '',
      );
      setInitialBlockContent(lesson.content ?? lesson.contentRichText ?? null);
      setDifficulty(lesson.difficulty || DifficultyLevel.MEDIUM);
      setSourceReferenceNote(lesson.sourceReferenceNote || '');
      setThumbnailUrl(lesson.thumbnailUrl || '');
      setDisplayOrder(lesson.displayOrder ?? 0);
      setStatus(lesson.status || ContentStatus.DRAFT);
      setRejectionReason(lesson.rejectionReason ?? null);
      setReviewerName(lesson.reviewerName ?? null);
      setAuthorId(lesson.createdBy ?? null);
      setAuthorRole(lesson.creatorRole ?? null);
      setSelectedTags(extractTagsFromLesson(lesson));
      setMediaList(extractMediaFromLesson(lesson));
    },
    [],
  );

  useEffect(() => {
    if (lessonId) {
      let active = true;
      void Promise.resolve().then(() => {
        if (active) setLoadingLesson(true);
      });
      LessonApiService.getLessonById(lessonId)
        .then((fetched) => withPendingDraft('LESSON', lessonId, fetched))
        .then(({ detail: lesson, pending }) => {
          if (active) {
            handleLessonDetailLoaded(lesson as ExtendedLessonDetail, pending);
          }
        })
        .catch((err: unknown) => {
          if (active) {
            setFormError(extractErrorMessage(err, 'Không thể tải bài học cần sửa.'));
          }
        })
        .finally(() => {
          if (active) setLoadingLesson(false);
        });
      return () => {
        active = false;
      };
    }
  }, [handleLessonDetailLoaded, lessonId, reloadKey]);

  const wordCount = useMemo(() => {
    if (!contentRichText) return 0;
    return contentRichText
      .replace(/<[^>]*>/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }, [contentRichText]);

  const estimatedReadMinutes = useMemo(() => Math.max(1, Math.ceil(wordCount / 200)), [wordCount]);

  const submitLesson = useCallback(
    async (nextStatus: ContentStatus, overrideContent?: unknown) => {
      setFormError(null);
      if (!title.trim()) {
        setFormError('Vui lòng nhập tiêu đề bài học trước khi lưu.');
        return;
      }
      if (!selectedTopicId) {
        setFormError('Vui lòng chọn Chủ đề chính cho bài học trước khi lưu.');
        return;
      }

      try {
        setSaving(true);
        const payload = buildLessonPayload({
          title,
          slug,
          description,
          contentRichText,
          overrideContent,
          thumbnailUrl,
          difficulty,
          status: nextStatus,
          displayOrder,
          topicId: selectedTopicId,
        });

        setAutoSaveState(AutoSaveState.SYNCING);
        const savePromise = lessonId
          ? LessonApiService.updateLesson(lessonId, payload)
          : LessonApiService.createLesson(payload);
        const toastCopy = getLessonSaveToastCopy(nextStatus);
        const saved = await appToast.promise(savePromise, {
          loading: { title: toastCopy.loading },
          success: (result) =>
            isRevisionPending(result)
              ? { title: 'Đã gửi bản sửa chờ duyệt', message: result.message }
              : { title: toastCopy.success, message: title.trim() },
          error: (err) => ({
            title: 'Lưu bài học thất bại',
            message: extractErrorMessage(err, 'Không thể lưu bài học. Vui lòng kiểm tra lại dữ liệu.'),
          }),
        });

        if (isRevisionPending(saved)) {
          setPendingRevision(saved.revision);
          setRevisionNotice(saved.message);
          setAutoSaveState(AutoSaveState.SAVED);
          clearDraftSafely(draftStorageKey);
          return;
        }

        const savedId = lessonId || saved?.id;
        if (savedId) {
          await attachLessonRelations(savedId, selectedTags, targetChapterId, !lessonId);
        }

        clearDraftSafely(draftStorageKey);
        setStatus(nextStatus);
        if (
          nextStatus === ContentStatus.PENDING_REVIEW ||
          nextStatus === ContentStatus.PUBLISHED
        ) {
          setRejectionReason(null);
        } else if (saved && 'rejectionReason' in saved) {
          setRejectionReason(saved.rejectionReason ?? null);
        }
        setAutoSaveState(AutoSaveState.SAVED);

        if (!lessonId && savedId) {
          const returnTo = readCurrentSearchParams().get(RETURN_TO_QUERY_PARAM);
          router.replace(buildUrlWithReturnTo(APP_ROUTES.LESSONS.DETAIL(savedId), returnTo));
        }
      } catch (err: unknown) {
        setAutoSaveState(AutoSaveState.ERROR);
        setFormError(extractErrorMessage(err, 'Không thể lưu bài học. Vui lòng kiểm tra lại dữ liệu.'));
      } finally {
        setSaving(false);
      }
    },
    [
      slug,
      description,
      title,
      contentRichText,
      thumbnailUrl,
      difficulty,
      displayOrder,
      selectedTopicId,
      selectedTags,
      lessonId,
      draftStorageKey,
      router,
      targetChapterId,
    ],
  );

  const changeArchiveStatus = useCallback(
    async (nextStatus: ContentStatus, archiveReason?: string) => {
      if (!lessonId) return;
      setFormError(null);
      try {
        setSaving(true);
        const payload = archiveReason
          ? { status: nextStatus, archiveReason }
          : { status: nextStatus };
        const saved = await appToast.promise(
          LessonApiService.updateLesson(lessonId, payload),
          {
            loading: {
              title:
                nextStatus === ContentStatus.ARCHIVED
                  ? 'Đang chuyển bài học vào lưu trữ...'
                  : 'Đang xuất bản lại bài học...',
            },
            success: (result) =>
              !isRevisionPending(result) && result.status === ContentStatus.ARCHIVED
                ? { title: 'Đã lưu trữ bài học' }
                : { title: 'Đã xuất bản lại bài học' },
            error: (err) => ({
              title: 'Đổi trạng thái thất bại',
              message: extractErrorMessage(err, 'Không thể đổi trạng thái lưu trữ bài học.'),
            }),
          },
        );
        if (!isRevisionPending(saved)) {
          setStatus(saved.status);
          setRejectionReason(saved.rejectionReason ?? null);
          setRevisionNotice(
            saved.status === ContentStatus.ARCHIVED
              ? 'Đã chuyển bài học vào lưu trữ.'
              : 'Đã xuất bản lại bài học.',
          );
        }
      } catch (err: unknown) {
        setFormError(extractErrorMessage(err, 'Không thể đổi trạng thái lưu trữ bài học.'));
      } finally {
        setSaving(false);
      }
    },
    [lessonId],
  );

  const applySnapshotToForm = useCallback((rev: ContentRevisionItem) => {
    const p = (rev.payload ?? {}) as Record<string, unknown>;
    const optStr = (v: unknown) => (typeof v === 'string' ? v : '');
    if (typeof p.title === 'string') setTitle(p.title);
    if (p.description !== undefined) setDescription(optStr(p.description));
    if (typeof p.topicId === 'string') setSelectedTopicId(p.topicId);
    if (typeof p.difficulty === 'string') setDifficulty(p.difficulty as DifficultyLevel);
    if (p.thumbnailUrl !== undefined) setThumbnailUrl(optStr(p.thumbnailUrl));
    if (p.sourceReferenceNote !== undefined) setSourceReferenceNote(optStr(p.sourceReferenceNote));
    if (typeof p.displayOrder === 'number') setDisplayOrder(p.displayOrder);
    if (p.content !== undefined) {
      setContentRichText(
        typeof p.content === 'string' ? p.content : JSON.stringify(p.content ?? []),
      );
      setInitialBlockContent(p.content);
      setSnapshotLoadSeq((seq) => seq + 1);
    }
    setRevisionNotice(
      `Đã nạp nội dung từ phiên bản v${rev.version} — hãy chỉnh sửa thêm rồi bấm Lưu để gửi bản sửa chờ duyệt.`,
    );
    appToast.info('Đã nạp phiên bản cũ', `Phiên bản v${rev.version}`);
  }, []);

  return {
    authorId,
    authorRole,
    title,
    setTitle,
    slug,
    setSlug,
    description,
    setDescription,
    selectedTopicId,
    setSelectedTopicId,
    contentRichText,
    setContentRichText,
    difficulty,
    setDifficulty,
    sourceReferenceNote,
    setSourceReferenceNote,
    thumbnailUrl,
    setThumbnailUrl,
    displayOrder,
    setDisplayOrder,
    status,
    rejectionReason,
    reviewerName,
    mediaList,
    addMediaItem,
    removeMediaItem,
    initialBlockContent,
    snapshotLoadSeq,
    applySnapshotToForm,
    topics,
    topicLessons,
    loadingTopicLessons,
    loadingLesson,
    saving,
    wordCount,
    estimatedReadMinutes,
    lessonId,
    hasLocalDraft,
    lastSavedTime,
    lastSavedAt,
    autoSaveState,
    restoreDraft,
    dismissDraft,
    selectedTags,
    setSelectedTags,
    submitLesson,
    changeArchiveStatus,
    formError,
    clearFormError,
    pendingRevision,
    revisionNotice,
    onRevisionChanged: (message: string) => {
      setRevisionNotice(message);
      setReloadKey((k) => k + 1);
    },
  };
}
