'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { APP_ROUTES } from '@/constants/routes';
import { ContentStatus } from '@/constants/enums';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isTaxonomyManagerRole, USER_ROLE } from '@/services/auth/public-auth.service';
import type { ContentStatusValue } from '@/services/entities/article.service';
import {
  TimelineApiService,
  TopicApiService,
  type TimelineItem,
} from '@/services/entities/topic.service';
import { appToast } from '@/components/common/AppToastHost';
import { useSmartBack } from '@/hooks/useSmartBack';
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

export function useTimelineEditor(timelineId?: string) {
  const router = useRouter();
  const user = useAuthSession();
  const isReviewer = Boolean(user && isTaxonomyManagerRole(user.role));

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState<PickedTopic | null>(null);
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [status, setStatus] = useState<ContentStatusValue>(ContentStatus.DRAFT);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [nodes, setNodes] = useState<NodeDraft[]>([]);
  const [author, setAuthor] = useState<TimelineItem['author']>(null);
  const [authorId, setAuthorId] = useState<string | null>(null);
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

  const load = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const detail = await TimelineApiService.get(id);
      setAuthor(detail.author ?? null);
      setAuthorId(detail.authorId ?? null);
      setTitle(detail.title);
      setTopic(resolvePickedTopic(detail));
      setSlug(detail.slug);
      setSavedSlug(detail.slug);
      setDescription(detail.description ?? '');
      setCoverImageUrl(detail.coverImageUrl ?? '');
      setDisplayOrder(detail.displayOrder);
      setStatus(detail.status);
      setNodes(mapTimelineNodesToDrafts(detail.nodes));
    } catch (err) {
      setError(extractErrorMessage(err, 'Không tải được dòng thời gian.'));
    } finally {
      setLoading(false);
    }
  }, []);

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
        .then((t) => setTopic({ id: t.id, name: t.name }))
        .catch(() => {});
    }
  }, [timelineId, load]);

  const updateNode = (key: string, patch: Partial<NodeDraft>) =>
    setNodes((list) => list.map((n) => (n.key === key ? { ...n, ...patch } : n)));

  const addNode = () => setNodes((l) => [...l, emptyNode()]);

  const removeNode = (key: string) => setNodes((l) => l.filter((x) => x.key !== key));

  const moveNode = (index: number, delta: number) =>
    setNodes((list) => {
      const target = index + delta;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const sortByYear = () =>
    setNodes((list) =>
      [...list].sort(
        (a, b) =>
          (a.year ?? Infinity) - (b.year ?? Infinity) ||
          (a.month ?? 0) - (b.month ?? 0) ||
          (a.day ?? 0) - (b.day ?? 0),
      ),
    );

  const save = async (nextStatus?: ContentStatusValue, actionKey?: TimelineSaveAction) => {
    setSubmitted(true);
    const publishing = nextStatus === ContentStatus.PUBLISHED;
    setPublishAttempted(publishing);
    if (validation.hasBlockingErrors) {
      return setError(formatBlockingValidationSummary(validation.blockingErrors));
    }
    if (publishing && validation.publishTopicError) {
      return setError(validation.publishTopicError);
    }

    const resolvedAction = resolveTimelineSaveAction(nextStatus, actionKey);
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
            loading: { title: 'Đang tạo dòng thời gian...' },
            success: { title: 'Đã tạo dòng thời gian', message: payload.title },
            error: (err) => ({
              title: TIMELINE_SAVE_ERROR_TITLE,
              message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
            }),
          },
        );
        const returnTo = readCurrentSearchParams().get(RETURN_TO_QUERY_PARAM);
        router.replace(buildUrlWithReturnTo(APP_ROUTES.TIMELINES.DETAIL(created.id), returnTo));
        return;
      }
      const saved = await appToast.promise(TimelineApiService.update(timelineId, payload), {
        loading: {
          title:
            resolvedAction === TimelineSaveAction.ARCHIVE
              ? 'Đang cập nhật trạng thái lưu trữ...'
              : 'Đang lưu dòng thời gian...',
        },
        success: () => buildUpdateToastSuccess(resolvedAction, savedSlug ?? payload.title),
        error: (err) => ({
          title: TIMELINE_SAVE_ERROR_TITLE,
          message: extractErrorMessage(err, TIMELINE_SAVE_FAILED_MSG),
        }),
      });
      if (!('status' in saved)) return;
      setStatus(saved.status);
      setSavedSlug(saved.slug);
      if (saved.author !== undefined) setAuthor(saved.author ?? null);
      if (saved.authorId !== undefined) setAuthorId(saved.authorId ?? null);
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
  );
  const canEditCurrent = resolveCanEditTimeline({
    isEditMode: Boolean(timelineId),
    isReviewer,
    isSuperAdmin: user?.role === USER_ROLE.SUPERADMIN,
    currentUserId: user?.id ?? null,
    authorId,
  });

  return {
    isReviewer,
    title,
    setTitle,
    topic,
    setTopic,
    description,
    setDescription,
    coverImageUrl,
    setCoverImageUrl,
    status,
    savedSlug,
    nodes,
    author,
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
  };
}
