'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { APP_ROUTES } from '@/constants/routes';
import { ContentStatus } from '@/constants/enums';
import { extractErrorMessage } from '@/services/api';
import {
  CmsAction,
  CmsResource,
  useCmsAccess,
} from '@/services/auth/use-cms-access';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import type { ContentStatusValue } from '@/services/entities/article.service';
import {
  TimelineApiService,
  TopicApiService,
  type TimelineItem,
} from '@/services/entities/topic.service';
import { appToast } from '@/components/common/AppToastHost';
import { useSmartBack } from '@/hooks/useSmartBack';
import {
  TIMELINE_DRAFT_KEY_PREFIX,
  readStoredDraft,
  useLocalDraftAutosave,
} from '@/hooks/useLocalDraftAutosave';
import {
  RETURN_TO_QUERY_PARAM,
  buildUrlWithReturnTo,
  readCurrentSearchParams,
} from '@/utils/navigation-state.util';
import type { PickedTopic } from '@/features/topics/components/TopicEditor';
import { validateTimelineEditor } from '../utils/timeline-editor-validation.util';
import type { TimelineNodeReference } from '../utils/timeline-map-pins.util';
import {
  TIMELINE_SAVE_ERROR_TITLE,
  TIMELINE_SAVE_FAILED_MSG,
  TimelineEditorTab,
  TimelineSaveAction,
  buildSaveSuccessNotice,
  buildTimelineSavePayload,
  buildUpdateToastSuccess,
  countVisibleNodeErrors,
  emptyNode,
  formatBlockingValidationSummary,
  mapTimelineNodesToDrafts,
  resolveCanEditTimeline,
  resolvePickedTopic,
  resolveTimelineSaveAction,
  type NodeDraft,
} from '../utils/timeline-editor.util';

function getTimelineToastTitles(action: TimelineSaveAction): {
  createLoading: string;
  createSuccess: string;
  updateLoading: string;
} {
  if (action === TimelineSaveAction.PUBLISHED) {
    return {
      createLoading: 'Đang xuất bản dòng thời gian...',
      createSuccess: 'Đã xuất bản dòng thời gian',
      updateLoading: 'Đang xuất bản dòng thời gian...',
    };
  }
  if (action === TimelineSaveAction.PENDING_REVIEW) {
    return {
      createLoading: 'Đang gửi duyệt dòng thời gian...',
      createSuccess: 'Đã gửi duyệt dòng thời gian',
      updateLoading: 'Đang lưu dòng thời gian...',
    };
  }
  return {
    createLoading: 'Đang tạo dòng thời gian...',
    createSuccess: 'Đã tạo dòng thời gian',
    updateLoading:
      action === TimelineSaveAction.ARCHIVE
        ? 'Đang cập nhật trạng thái lưu trữ...'
        : 'Đang lưu dòng thời gian...',
  };
}

interface TimelineDraftSnapshot {
  title: string;
  topic: PickedTopic | null;
  slug: string;
  description: string;
  coverImageUrl: string;
  displayOrder: number;
  nodes: NodeDraft[];
}

export function useTimelineEditor(timelineId?: string) {
  const router = useRouter();
  const access = useCmsAccess();
  const user = access.user;
  const isSuperAdmin = user?.role === USER_ROLE.SUPERADMIN;
  const canPublish = access.can(CmsAction.REVIEW, CmsResource.TIMELINE);
  const draftStorageKey = `${TIMELINE_DRAFT_KEY_PREFIX}${timelineId ?? 'new'}`;

  const [initialCreateDraft] = useState<TimelineDraftSnapshot | null>(() =>
    timelineId ? null : (readStoredDraft<TimelineDraftSnapshot>(draftStorageKey)?.data ?? null),
  );
  const [title, setTitleState] = useState(() => initialCreateDraft?.title ?? '');
  const [topic, setTopicState] = useState<PickedTopic | null>(() => initialCreateDraft?.topic ?? null);
  const [slug, setSlug] = useState(() => initialCreateDraft?.slug ?? '');
  const [description, setDescriptionState] = useState(() => initialCreateDraft?.description ?? '');
  const [coverImageUrl, setCoverImageUrlState] = useState(() => initialCreateDraft?.coverImageUrl ?? '');
  const [displayOrder, setDisplayOrder] = useState(() => initialCreateDraft?.displayOrder ?? 0);
  const [status, setStatus] = useState<ContentStatusValue>(ContentStatus.DRAFT);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [nodes, setNodes] = useState<NodeDraft[]>(() => initialCreateDraft?.nodes ?? []);
  const [author, setAuthor] = useState<TimelineItem['author']>(null);
  const [authorId, setAuthorId] = useState<string | null>(null);
  const [reviewerName, setReviewerName] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loading, setLoading] = useState(Boolean(timelineId));
  const [savingAction, setSavingAction] = useState<TimelineSaveAction | null>(null);
  const saving = savingAction !== null;
  const goBack = useSmartBack(APP_ROUTES.TIMELINES.LIST);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [publishAttempted, setPublishAttempted] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<TimelineEditorTab>(TimelineEditorTab.CONTENT);
  const [isDirty, setIsDirty] = useState(false);

  const setTitle = useCallback((next: string) => {
    setIsDirty(true);
    setTitleState(next);
  }, []);
  const setTopic = useCallback((next: PickedTopic | null) => {
    setIsDirty(true);
    setTopicState(next);
  }, []);
  const setDescription = useCallback((next: string) => {
    setIsDirty(true);
    setDescriptionState(next);
  }, []);
  const setCoverImageUrl = useCallback((next: string) => {
    setIsDirty(true);
    setCoverImageUrlState(next);
  }, []);

  const markTouched = useCallback((fieldKey: string) => {
    setTouchedFields((prev) => (prev[fieldKey] ? prev : { ...prev, [fieldKey]: true }));
  }, []);

  const validation = useMemo(
    () => validateTimelineEditor({ title, slug, topic, nodes }),
    [title, slug, topic, nodes],
  );

  const timelineNodeRefs: TimelineNodeReference[] = useMemo(
    () =>
      nodes
        .filter((n) => n.title.trim().length > 0)
        .map((n) => ({
          key: n.key,
          id: n.id,
          title: n.title.trim(),
          dateText: n.dateText ?? null,
          year: n.year ?? null,
          month: n.month ?? null,
          day: n.day ?? null,
          endYear: n.endYear ?? null,
          description: n.description ?? null,
          firstArticle: n.linkedArticles[0]
            ? { id: n.linkedArticles[0].id, title: n.linkedArticles[0].title }
            : null,
        })),
    [nodes],
  );

  const load = useCallback(async (id: string, applyLocalDraft = true) => {
    setLoading(true);
    setError(null);
    try {
      const detail = await TimelineApiService.get(id);
      const localDraft = applyLocalDraft
        ? (readStoredDraft<TimelineDraftSnapshot>(draftStorageKey)?.data ?? null)
        : null;
      setAuthor(detail.author ?? null);
      setAuthorId(detail.authorId ?? null);
      setReviewerName(detail.reviewerName ?? null);
      setSavedSlug(detail.slug);
      setStatus(detail.status);
      setRejectionReason(detail.rejectionReason ?? null);
      if (localDraft) {
        setTitleState(localDraft.title);
        setTopicState(localDraft.topic);
        setSlug(localDraft.slug);
        setDescriptionState(localDraft.description);
        setCoverImageUrlState(localDraft.coverImageUrl);
        setDisplayOrder(localDraft.displayOrder);
        setNodes(localDraft.nodes);
      } else {
        setTitleState(detail.title);
        setTopicState(resolvePickedTopic(detail));
        setSlug(detail.slug);
        setDescriptionState(detail.description ?? '');
        setCoverImageUrlState(detail.coverImageUrl ?? '');
        setDisplayOrder(detail.displayOrder);
        setNodes(mapTimelineNodesToDrafts(detail.nodes));
      }
      setIsDirty(false);
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được dòng thời gian.'));
    } finally {
      setLoading(false);
    }
  }, [draftStorageKey]);

  useEffect(() => {
    if (timelineId) {
      queueMicrotask(() => {
        void load(timelineId);
      });
      return;
    }
    const preselectTopicId = readCurrentSearchParams().get('topicId');
    if (preselectTopicId) {
      void TopicApiService.getTopicById(preselectTopicId)
        .then((t) => setTopicState({ id: t.id, name: t.name }))
        .catch(() => {});
    }
  }, [timelineId, load]);

  const updateNode = (key: string, patch: Partial<NodeDraft>) => {
    setIsDirty(true);
    setNodes((list) => list.map((n) => (n.key === key ? { ...n, ...patch } : n)));
  };

  const addNode = () => {
    setIsDirty(true);
    setNodes((l) => [...l, emptyNode()]);
  };

  const removeNode = (key: string) => {
    setIsDirty(true);
    setNodes((l) => l.filter((x) => x.key !== key));
  };

  const moveNode = (index: number, delta: number) => {
    setIsDirty(true);
    setNodes((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const sortByYear = () => {
    setIsDirty(true);
    setNodes((list) =>
      [...list].sort(
        (a, b) =>
          (a.year ?? Infinity) - (b.year ?? Infinity) ||
          (a.month ?? 0) - (b.month ?? 0) ||
          (a.day ?? 0) - (b.day ?? 0),
      ),
    );
  };

  const canEditCurrent = resolveCanEditTimeline({
    isEditMode: Boolean(timelineId),
    role: user?.role ?? null,
    currentUserId: user?.id ?? null,
    authorId,
  });

  const draftSnapshot = useMemo<TimelineDraftSnapshot>(
    () => ({ title, topic, slug, description, coverImageUrl, displayOrder, nodes }),
    [title, topic, slug, description, coverImageUrl, displayOrder, nodes],
  );

  const autosave = useLocalDraftAutosave<TimelineDraftSnapshot>({
    storageKey: draftStorageKey,
    data: draftSnapshot,
    enabled: canEditCurrent && status !== ContentStatus.ARCHIVED && !loading,
    isDirty,
  });

  const discardRestoredDraft = useCallback(() => {
    autosave.discardRestoredDraft();
    setIsDirty(false);
    if (!timelineId) {
      setTitleState('');
      setTopicState(null);
      setSlug('');
      setDescriptionState('');
      setCoverImageUrlState('');
      setDisplayOrder(0);
      setNodes([]);
      return;
    }
    void load(timelineId, false);
  }, [autosave, timelineId, load]);

  const save = async (nextStatus?: ContentStatusValue, actionKey?: TimelineSaveAction) => {
    setSubmitted(true);
    const publishing =
      nextStatus === ContentStatus.PENDING_REVIEW ||
      nextStatus === ContentStatus.PUBLISHED;
    setPublishAttempted(publishing);
    if (validation.hasBlockingErrors) {
      return setError(formatBlockingValidationSummary(validation.blockingErrors));
    }
    if (publishing) {
      const reviewBlockingErrors = [
        ...(validation.publishTopicError ? [validation.publishTopicError] : []),
        ...validation.publishNodeDateErrors,
      ];
      if (reviewBlockingErrors.length > 0) {
        return setError(formatBlockingValidationSummary(reviewBlockingErrors));
      }
    }

    const resolvedAction = resolveTimelineSaveAction(nextStatus, actionKey);
    const toastTitles = getTimelineToastTitles(resolvedAction);
    setSavingAction(resolvedAction);
    setError(null);
    setNotice(null);
    const payload = buildTimelineSavePayload({
      title,
      topicId: topic?.id ?? null,
      slug,
      description,
      coverImageUrl,
      displayOrder,
      nextStatus,
      nodes,
    });
    try {
      if (!timelineId) {
        const created = await appToast.promise(
          TimelineApiService.create({ ...payload, status: nextStatus ?? ContentStatus.DRAFT }),
          {
            loading: { title: toastTitles.createLoading },
            success: { title: toastTitles.createSuccess, message: payload.title },
            error: (err) => ({
              title: TIMELINE_SAVE_ERROR_TITLE,
              message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
            }),
          },
        );
        autosave.clearDraft();
        setIsDirty(false);
        const returnTo = readCurrentSearchParams().get(RETURN_TO_QUERY_PARAM);
        router.replace(buildUrlWithReturnTo(APP_ROUTES.TIMELINES.DETAIL(created.id), returnTo));
        return;
      }
      const saved = await appToast.promise(TimelineApiService.update(timelineId, payload), {
        loading: { title: toastTitles.updateLoading },
        success: () => buildUpdateToastSuccess(resolvedAction, savedSlug ?? payload.title),
        error: (err) => ({
          title: TIMELINE_SAVE_ERROR_TITLE,
          message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
        }),
      });
      if (!('status' in saved)) return;
      autosave.clearDraft();
      setIsDirty(false);
      setStatus(saved.status);
      setRejectionReason(saved.rejectionReason ?? null);
      setSavedSlug(saved.slug);
      if (saved.author !== undefined) setAuthor(saved.author ?? null);
      if (saved.authorId !== undefined) setAuthorId(saved.authorId ?? null);
      if (saved.reviewerName !== undefined) setReviewerName(saved.reviewerName ?? null);
      if (Array.isArray(saved.nodes)) {
        setNodes((prev) => mapTimelineNodesToDrafts(saved.nodes, prev));
      }
      setNotice(buildSaveSuccessNotice(saved.status, Boolean(topic)));
    } catch (err) {
      setError(extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG));
    } finally {
      setSavingAction(null);
    }
  };

  const visibleNodeErrorCount = countVisibleNodeErrors(
    nodes,
    validation.nodesByKey,
    submitted,
    touchedFields,
    publishAttempted,
  );
  const canArchive = timelineId
    ? access.can(CmsAction.ARCHIVE, CmsResource.TIMELINE, {
        createdBy: authorId,
      })
    : access.can(CmsAction.ARCHIVE, CmsResource.TIMELINE);

  return {
    isReviewer: canArchive,
    canPublish,
    canArchive,
    isSuperAdmin,
    title,
    setTitle,
    topic,
    setTopic,
    description,
    setDescription,
    coverImageUrl,
    setCoverImageUrl,
    status,
    rejectionReason,
    savedSlug,
    nodes,
    author,
    reviewerName,
    historyOpen,
    setHistoryOpen,
    loading,
    savingAction,
    saving,
    goBack,
    error,
    setError,
    notice,
    setNotice,
    submitted,
    publishAttempted,
    touchedFields,
    activeTab,
    setActiveTab,
    markTouched,
    validation,
    visibleNodeErrorCount,
    timelineNodeRefs,
    canEditCurrent,
    isReadOnly: !canEditCurrent,
    isArchived: status === ContentStatus.ARCHIVED,
    load,
    updateNode,
    addNode,
    removeNode,
    moveNode,
    sortByYear,
    save,
    restoredDraftAt: autosave.restoredAt,
    discardRestoredDraft,
  };
}
