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
import {
  isRevisionPending,
  withPendingDraft,
  type ContentRevisionItem,
} from '@/services/entities/content-revision.service';
import type { TimelineMapRouteItem, TimelineMapTerritoryItem } from '@/services/entities/topic.service';
import type { PendingTimelineMapDraft } from '../utils/timeline-map-proposal.util';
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

function pickSnapshotMapOverride(
  override: PendingTimelineMapDraft | null,
): Record<string, unknown> {
  if (!override) return {};
  return {
    ...(Array.isArray(override.mapPins) ? { mapPins: [...override.mapPins] } : {}),
    ...(Array.isArray(override.territories) ? { territories: override.territories } : {}),
    ...(Array.isArray(override.routes) ? { routes: override.routes } : {}),
  };
}

function buildSnapshotMapOverride(
  p: Record<string, unknown>,
): PendingTimelineMapDraft | null {
  const hasMap =
    Array.isArray(p.mapPins) || Array.isArray(p.territories) || Array.isArray(p.routes);
  if (!hasMap) return null;
  return {
    ...(Array.isArray(p.mapPins)
      ? { mapPins: p.mapPins as ReadonlyArray<Record<string, unknown>> }
      : {}),
    ...(Array.isArray(p.territories)
      ? { territories: p.territories as TimelineMapTerritoryItem[] }
      : {}),
    ...(Array.isArray(p.routes) ? { routes: p.routes as TimelineMapRouteItem[] } : {}),
  };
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
  const [pendingRevision, setPendingRevision] = useState<ContentRevisionItem | null>(null);
  const [snapshotMapOverride, setSnapshotMapOverride] = useState<PendingTimelineMapDraft | null>(null);
  const [mapRefreshTick, setMapRefreshTick] = useState(0);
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
      const fetched = await TimelineApiService.get(id);
      const { detail, pending } = await withPendingDraft('TIMELINE', id, fetched);
      const localDraft = applyLocalDraft
        ? (readStoredDraft<TimelineDraftSnapshot>(draftStorageKey)?.data ?? null)
        : null;
      setPendingRevision(pending);
      setAuthor(fetched.author ?? null);
      setAuthorId(fetched.authorId ?? null);
      setReviewerName(fetched.reviewerName ?? null);
      setSavedSlug(fetched.slug);
      setStatus(detail.status);
      setRejectionReason(fetched.rejectionReason ?? null);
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
    const payload = {
      ...buildTimelineSavePayload({
        title,
        topicId: topic?.id ?? null,
        slug,
        description,
        coverImageUrl,
        displayOrder,
        nextStatus,
        nodes,
      }),
      ...pickSnapshotMapOverride(snapshotMapOverride),
    };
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
        success: (result) =>
          isRevisionPending(result)
            ? { title: 'Đã gửi bản sửa chờ duyệt', message: result.message }
            : buildUpdateToastSuccess(resolvedAction, savedSlug ?? payload.title),
        error: (err) => ({
          title: TIMELINE_SAVE_ERROR_TITLE,
          message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
        }),
      });
      autosave.clearDraft();
      setIsDirty(false);
      setSnapshotMapOverride(null);
      if (isRevisionPending(saved)) {
        setPendingRevision(saved.revision);
        setNotice(saved.message);
        return;
      }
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

  const changeArchiveStatus = useCallback(
    async (nextStatus: ContentStatusValue, archiveReason?: string) => {
      if (!timelineId) return;
      const isArchiving = nextStatus === ContentStatus.ARCHIVED;
      const trimmedReason = archiveReason?.trim();
      const payload = trimmedReason
        ? { status: nextStatus, archiveReason: trimmedReason }
        : { status: nextStatus };
      setSavingAction(TimelineSaveAction.ARCHIVE);
      setError(null);
      setNotice(null);
      try {
        const saved = await appToast.promise(
          TimelineApiService.update(timelineId, payload),
          {
            loading: {
              title: isArchiving
                ? 'Đang chuyển dòng thời gian vào lưu trữ...'
                : 'Đang xuất bản lại dòng thời gian...',
            },
            success: {
              title: isArchiving
                ? 'Đã lưu trữ dòng thời gian'
                : 'Đã xuất bản lại dòng thời gian',
            },
            error: (err) => ({
              title: 'Đổi trạng thái thất bại',
              message: extractErrorMessage(
                err,
                'Không thể đổi trạng thái lưu trữ dòng thời gian.',
              ),
            }),
          },
        );
        if ('status' in saved) {
          setStatus(saved.status);
          setRejectionReason(saved.rejectionReason ?? null);
          if (saved.author !== undefined) setAuthor(saved.author ?? null);
          if (saved.authorId !== undefined) setAuthorId(saved.authorId ?? null);
          setNotice(
            saved.status === ContentStatus.ARCHIVED
              ? 'Đã chuyển dòng thời gian vào lưu trữ.'
              : 'Đã xuất bản lại dòng thời gian.',
          );
        }
      } catch (err) {
        setError(
          extractErrorMessage(
            err,
            'Không thể đổi trạng thái lưu trữ dòng thời gian.',
          ),
        );
      } finally {
        setSavingAction(null);
      }
    },
    [timelineId],
  );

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
        createdByRole: author?.role ?? null,
      })
    : access.can(CmsAction.ARCHIVE, CmsResource.TIMELINE);

  const handleMapRevisionProposed = useCallback(
    (revision: ContentRevisionItem, message: string) => {
      setPendingRevision(revision);
      setSnapshotMapOverride(null);
      setNotice(message);
    },
    [],
  );

  const handleRevisionChanged = useCallback(
    (message: string) => {
      setNotice(message);
      setSnapshotMapOverride(null);
      setMapRefreshTick((tick) => tick + 1);
      if (timelineId) {
        void load(timelineId, false);
      }
    },
    [timelineId, load],
  );

  const applySnapshotToForm = useCallback(
    (rev: ContentRevisionItem) => {
      const p = (rev.payload ?? {}) as Record<string, unknown>;
      const optStr = (v: unknown) => (typeof v === 'string' ? v : '');
      if (typeof p.title === 'string') setTitleState(p.title);
      if (p.description !== undefined) setDescriptionState(optStr(p.description));
      if (p.coverImageUrl !== undefined) setCoverImageUrlState(optStr(p.coverImageUrl));
      if (typeof p.displayOrder === 'number') setDisplayOrder(p.displayOrder);
      if (Array.isArray(p.nodes)) {
        setNodes(mapTimelineNodesToDrafts(p.nodes as TimelineItem['nodes']));
      }
      if (p.topicId === null || p.topicId === '') {
        setTopicState(null);
      } else if (typeof p.topicId === 'string' && p.topicId !== topic?.id) {
        void TopicApiService.getTopicById(p.topicId)
          .then((t) => setTopicState({ id: t.id, name: t.name }))
          .catch(() => {});
      }
      const nextMapOverride = buildSnapshotMapOverride(p);
      if (nextMapOverride) {
        setSnapshotMapOverride(nextMapOverride);
        setMapRefreshTick((tick) => tick + 1);
      }
      setIsDirty(true);
      setNotice(
        `Đã nạp nội dung từ phiên bản v${rev.version} — hãy chỉnh sửa thêm rồi bấm Lưu để gửi bản sửa chờ duyệt.`,
      );
      appToast.info('Đã nạp phiên bản cũ', `Phiên bản v${rev.version}`);
    },
    [topic?.id],
  );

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
    pendingRevision,
    snapshotMapOverride,
    mapRefreshTick,
    handleMapRevisionProposed,
    handleRevisionChanged,
    applySnapshotToForm,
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
    changeArchiveStatus,
    restoredDraftAt: autosave.restoredAt,
    discardRestoredDraft,
  };
}
