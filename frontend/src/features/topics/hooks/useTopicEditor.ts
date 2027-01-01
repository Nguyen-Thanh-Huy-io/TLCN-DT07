'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isReviewerRole } from '@/services/auth/public-auth.service';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import type { TopicItem } from '@/types/models';
import {
  TOPIC_DEPENDENT_ACTION,
  TopicApiService,
  isTopicHasDependentsError,
  type TopicDependentAction,
  type TopicDependentsResponse,
} from '@/services/entities/topic.service';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { useSmartBack } from '@/hooks/useSmartBack';
import {
  isRevisionPending,
  withPendingDraft,
  type ContentRevisionItem,
} from '@/services/entities/content-revision.service';
import {
  PublishActionType,
  type TimelinePreviewItem,
} from '../components/TopicEditorParts';
import { flattenTopicTree } from '../components/TopicParentModalPicker';

export const LABEL_ROOT_TOPIC = 'Chủ đề gốc';
const LABEL_CHILD_TOPIC = 'Chủ đề trực thuộc';
const CURRENT_TOPIC_PREVIEW_ID = '__CURRENT__';

export interface ParentBreadcrumb {
  levelName: string;
  levelBadgeBg: string;
  pathText: string;
}

const byDisplayOrder = (a: TopicItem, b: TopicItem) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
const clampOrder = (order: number) => Math.max(1, Number(order || 1));

function buildParentBreadcrumb(parentId: string, allTopics: TopicItem[]): ParentBreadcrumb {
  if (!parentId) {
    return {
      levelName: LABEL_ROOT_TOPIC,
      levelBadgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
      pathText: 'Chủ đề gốc (Cấp cao nhất)',
    };
  }
  const byId = new Map(allTopics.map((t) => [t.id, t]));
  const path: string[] = [];
  const visited = new Set<string>();
  let current = byId.get(parentId);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    path.unshift(current.name);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return {
    levelName: LABEL_CHILD_TOPIC,
    levelBadgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
    pathText: path.join(' > '),
  };
}

/** Câu giải thích vị trí của chủ đề giữa các chủ đề cùng cấp (siblings đã sắp xếp). */
function explainOrder(siblings: TopicItem[], displayOrder: number): string {
  if (siblings.length === 0) return 'Là chủ đề đầu tiên trong nhánh này';
  const targetOrder = clampOrder(displayOrder);
  if (targetOrder === 1) return 'Xếp ở đầu lộ trình (ưu tiên học trước)';
  if (targetOrder > siblings.length) {
    return `Đứng sau: "${siblings[siblings.length - 1].name}" (cuối lộ trình)`;
  }
  return `Chèn sau: "${siblings[targetOrder - 2].name}"`;
}

/** Danh sách cùng cấp sau khi chèn chủ đề đang soạn vào vị trí `displayOrder`. */
function buildPreviewTimeline(siblings: TopicItem[], currentName: string, displayOrder: number): TimelinePreviewItem[] {
  const targetOrder = clampOrder(displayOrder);
  const insertAt = Math.min(targetOrder - 1, siblings.length);
  const current: TimelinePreviewItem = { id: CURRENT_TOPIC_PREVIEW_ID, name: currentName, displayOrder: 0, isCurrent: true };
  const ordered = [
    ...siblings.slice(0, insertAt).map((s) => ({ id: s.id, name: s.name, displayOrder: 0, isCurrent: false, isShifted: false })),
    current,
    ...siblings.slice(insertAt).map((s) => ({ id: s.id, name: s.name, displayOrder: 0, isCurrent: false, isShifted: true })),
  ];
  return ordered.map((item, index) => ({ ...item, displayOrder: index + 1 }));
}

/** Toàn bộ state, dữ liệu và thao tác của màn soạn Chủ đề (tạo mới / sửa). */
export function useTopicEditor(topicId?: string) {
  const goBack = useSmartBack(APP_ROUTES.CURRICULUM);
  const searchParams = useSearchParams();
  const queryParentId = searchParams.get('parentId') || '';
  const isEditMode = Boolean(topicId);
  const user = useAuthSession();
  const isReviewer = Boolean(user && isReviewerRole(user.role));

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [savingAction, setSavingAction] = useState<PublishActionType | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [allTopics, setAllTopics] = useState<TopicItem[]>([]);
  const [childrenTopics, setChildrenTopics] = useState<TopicItem[]>([]);

  const [name, setName] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [parentId, setParentId] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ContentStatus>(ContentStatus.PUBLISHED);

  const [pendingRevision, setPendingRevision] = useState<ContentRevisionItem | null>(null);
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [createdAt, setCreatedAt] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [pendingDetachChild, setPendingDetachChild] = useState<{ id: string; name: string } | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [dependentsModal, setDependentsModal] = useState<{
    isOpen: boolean;
    action: TopicDependentAction;
    dependents: TopicDependentsResponse | null;
    loading: boolean;
    error: string | null;
  }>({
    isOpen: false,
    action: TOPIC_DEPENDENT_ACTION.ARCHIVE,
    dependents: null,
    loading: false,
    error: null,
  });

  const fetchTopicDetail = useCallback(
    async (id: string) => {
      try {
        const fetched = await TopicApiService.getTopicById(id);
        const { detail, pending } = fetched
          ? await withPendingDraft('TOPIC', id, fetched)
          : { detail: fetched, pending: null };
        setPendingRevision(pending);
        if (!detail) return;
        setName(detail.name || '');
        setCoverImageUrl(detail.coverImageUrl || '');
        setParentId(detail.parentId || '');
        setDisplayOrder(detail.displayOrder ?? 1);
        setDescription(detail.description || '');
        setStatus(detail.status || ContentStatus.PUBLISHED);
        setCreatedAt(detail.createdAt || '');
        setUpdatedAt(detail.updatedAt || '');
        if (Array.isArray(detail.children)) setChildrenTopics(detail.children);
      } catch (err) {
        appToast.error(
          'Không tải được chủ đề',
          extractErrorMessage(err, 'Không thể tải thông tin chi tiết chủ đề.'),
        );
        goBack();
      }
    },
    [goBack],
  );

  const reloadAllTopics = useCallback(async () => {
    const tree = await TopicApiService.getTopicTree();
    setAllTopics(flattenTopicTree(Array.isArray(tree) ? tree : []));
  }, []);

  useEffect(() => {
    let active = true;
    TopicApiService.getTopicTree()
      .then(async (tree) => {
        if (!active) return;
        setAllTopics(flattenTopicTree(Array.isArray(tree) ? tree : []));
        if (isEditMode && topicId) {
          await fetchTopicDetail(topicId);
        } else if (queryParentId) {
          setParentId(queryParentId);
        }
      })
      .catch((err) => {
        appToast.error(
          'Không tải được danh sách chủ đề',
          extractErrorMessage(err, 'Không thể tải danh sách chủ đề.'),
        );
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });
    return () => {
      active = false;
    };
  }, [isEditMode, topicId, queryParentId, fetchTopicDetail, reloadKey]);

  const siblings = useMemo(
    () =>
      allTopics
        .filter((t) => (t.parentId || '') === (parentId || '') && (!isEditMode || t.id !== topicId))
        .sort(byDisplayOrder),
    [allTopics, parentId, isEditMode, topicId],
  );

  const maxSiblingOrder = useMemo(
    () => (siblings.length > 0 ? Math.max(...siblings.map((s) => s.displayOrder ?? 0)) : 0),
    [siblings],
  );

  // Tạo mới / đổi chủ đề cha → mặc định xếp cuối nhánh.
  useEffect(() => {
    if (isEditMode) return;
    queueMicrotask(() => setDisplayOrder(maxSiblingOrder + 1));
  }, [parentId, maxSiblingOrder, isEditMode]);

  const parentBreadcrumb = useMemo(() => buildParentBreadcrumb(parentId, allTopics), [parentId, allTopics]);
  const orderExplanationText = useMemo(() => explainOrder(siblings, displayOrder), [siblings, displayOrder]);
  const previewTimeline = useMemo(() => {
    const currentName = name.trim() || (isEditMode ? 'Chủ đề hiện tại' : 'Chủ đề mới đang nhập');
    return buildPreviewTimeline(siblings, currentName, displayOrder);
  }, [siblings, name, displayOrder, isEditMode]);

  const unavailableToAttachIds = useMemo(() => {
    const blocked = new Set<string>();
    if (!isEditMode || !topicId) return blocked;
    blocked.add(topicId);
    for (const child of childrenTopics) {
      blocked.add(child.id);
    }
    const byId = new Map(allTopics.map((t) => [t.id, t]));
    let cur = byId.get(topicId)?.parentId ?? null;
    while (cur && !blocked.has(cur)) {
      blocked.add(cur);
      cur = byId.get(cur)?.parentId ?? null;
    }
    return blocked;
  }, [allTopics, isEditMode, topicId, childrenTopics]);

  /** Lưu form với trạng thái đích; trả về true khi đã lưu thẳng (không thành bản sửa chờ duyệt). */
  const saveWithStatus = async (targetStatus: ContentStatus): Promise<boolean> => {
    if (!name.trim()) {
      appToast.warning('Thiếu tên chủ đề', 'Vui lòng nhập tên chủ đề.');
      return false;
    }
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      coverImageUrl: coverImageUrl.trim() || undefined,
      parentId: parentId || null,
      displayOrder: Number(displayOrder || 0),
      status: targetStatus,
    };
    try {
      if (!isEditMode || !topicId) {
        await appToast.promise(
          TopicApiService.createTopic({ ...payload, parentId: payload.parentId || undefined }),
          {
            loading: { title: 'Đang tạo chủ đề...' },
            success: { title: 'Đã tạo chủ đề', message: payload.name },
            error: (err) => ({
              title: 'Lưu chủ đề thất bại',
              message: extractErrorMessage(err, 'Không thể lưu chủ đề lịch sử.'),
            }),
          },
        );
        return true;
      }
      const saved = await appToast.promise(TopicApiService.updateTopic(topicId, payload), {
        loading: { title: 'Đang lưu chủ đề...' },
        success: (result) =>
          isRevisionPending(result)
            ? { title: 'Đã gửi bản sửa chờ duyệt', message: result.message }
            : { title: 'Đã cập nhật chủ đề', message: payload.name },
        error: (err) => ({
          title: 'Lưu chủ đề thất bại',
          message: extractErrorMessage(err, 'Không thể lưu chủ đề lịch sử.'),
        }),
      });
      if (!isRevisionPending(saved)) return true;
      setPendingRevision(saved.revision);
      setRevisionNotice(saved.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return false;
    } catch {
      return false;
    }
  };

  const handleAction = async (action: PublishActionType) => {
    setSavingAction(action);
    const saved = await saveWithStatus(action === PublishActionType.DRAFT ? ContentStatus.DRAFT : ContentStatus.PUBLISHED);
    setSavingAction(null);
    if (saved) goBack();
  };

  const openDependentsForBlockedAction = async (
    id: string,
    action: TopicDependentAction,
    fallbackError: unknown,
    fallbackMessage: string,
  ) => {
    setDependentsModal({
      isOpen: true,
      action,
      dependents: null,
      loading: true,
      error: null,
    });
    try {
      const publishedOnly = action === TOPIC_DEPENDENT_ACTION.ARCHIVE;
      const deps = await TopicApiService.getDependents(id, publishedOnly);
      if (deps.total > 0) {
        setDependentsModal((prev) => ({
          ...prev,
          dependents: deps,
          loading: false,
          error: null,
        }));
        return;
      }
      setDependentsModal((prev) => ({ ...prev, isOpen: false, loading: false }));
      appToast.error('Thao tác bị chặn', extractErrorMessage(fallbackError, fallbackMessage));
    } catch (fetchErr) {
      setDependentsModal((prev) => ({
        ...prev,
        loading: false,
        error: extractErrorMessage(fetchErr, 'Không thể tải danh sách mục phụ thuộc.'),
      }));
    }
  };

  const closeDependentsModal = () => {
    setDependentsModal((prev) => ({ ...prev, isOpen: false }));
  };

function getTopicArchiveCopy(isArchiving: boolean) {
  return isArchiving
    ? {
        successTitle: 'Đã lưu trữ chủ đề',
        errorTitle: 'Lưu trữ chủ đề thất bại',
        errorFallback: 'Không thể lưu trữ chủ đề.',
      }
    : {
        successTitle: 'Đã xuất bản lại chủ đề',
        errorTitle: 'Xuất bản lại chủ đề thất bại',
        errorFallback: 'Không thể xuất bản lại chủ đề.',
      };
}

  /** Lưu trữ / xuất bản lại: gửi gọn `{ status, archiveReason? }`, ở lại trang và nạp lại trạng thái mới. */
  const changeArchiveStatus = async (next: ContentStatus, archiveReason?: string) => {
    if (!isEditMode || !topicId) return;
    const isArchiving = next === ContentStatus.ARCHIVED;
    const copy = getTopicArchiveCopy(isArchiving);
    const trimmedReason = archiveReason?.trim();
    const payload = trimmedReason ? { status: next, archiveReason: trimmedReason } : { status: next };

    setActionLoading(true);
    try {
      const saved = await TopicApiService.updateTopic(topicId, payload);
      if (isRevisionPending(saved)) {
        setPendingRevision(saved.revision);
        setRevisionNotice(saved.message);
        appToast.success('Đã gửi bản sửa chờ duyệt', saved.message);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        appToast.success(copy.successTitle, name.trim());
        setReloadKey((k) => k + 1);
      }
    } catch (err) {
      if (isArchiving && isTopicHasDependentsError(err)) {
        await openDependentsForBlockedAction(
          topicId,
          TOPIC_DEPENDENT_ACTION.ARCHIVE,
          err,
          'Không thể lưu trữ chủ đề do còn mục phụ thuộc.',
        );
      } else {
        appToast.error(copy.errorTitle, extractErrorMessage(err, copy.errorFallback));
      }
    } finally {
      setActionLoading(false);
    }
  };

  const openDeleteModal = () => setIsDeleteModalOpen(true);
  const closeDeleteModal = () => setIsDeleteModalOpen(false);

  const confirmDeleteTopic = async () => {
    if (!isEditMode || !topicId) return;
    setActionLoading(true);
    try {
      await TopicApiService.deleteTopic(topicId);
      appToast.success('Đã xóa chủ đề', name.trim());
      setIsDeleteModalOpen(false);
      goBack();
    } catch (err) {
      setIsDeleteModalOpen(false);
      if (isTopicHasDependentsError(err)) {
        await openDependentsForBlockedAction(
          topicId,
          TOPIC_DEPENDENT_ACTION.DELETE,
          err,
          'Không thể xóa chủ đề do còn mục phụ thuộc.',
        );
      } else {
        appToast.error('Xóa chủ đề thất bại', extractErrorMessage(err, 'Không thể xóa chủ đề.'));
      }
    } finally {
      setActionLoading(false);
    }
  };

  const retryDependentsAction = async () => {
    const action = dependentsModal.action;
    closeDependentsModal();
    if (action === TOPIC_DEPENDENT_ACTION.ARCHIVE) {
      await changeArchiveStatus(ContentStatus.ARCHIVED);
      return;
    }
    await confirmDeleteTopic();
  };

  /** Chạy 1 thao tác trên chủ đề con rồi nạp lại chi tiết + danh sách chủ đề. */
  const runChildAction = async (run: (id: string) => Promise<unknown>, errorMessage: string): Promise<boolean> => {
    if (!topicId) return false;
    try {
      setActionLoading(true);
      await run(topicId);
      await fetchTopicDetail(topicId);
      await reloadAllTopics();
      return true;
    } catch (err) {
      appToast.error('Thao tác thất bại', extractErrorMessage(err, errorMessage));
      return false;
    } finally {
      setActionLoading(false);
    }
  };

  const handleAttachChild = async (candidateId: string) => {
    if (!candidateId || unavailableToAttachIds.has(candidateId)) return;
    await runChildAction(
      (id) => TopicApiService.assignChildren(id, [candidateId]),
      'Không thể gắn chủ đề trực thuộc',
    );
  };

  const handleDetachChild = (childId: string, childName: string) => {
    setPendingDetachChild({ id: childId, name: childName });
  };

  const confirmDetachChild = async () => {
    const target = pendingDetachChild;
    if (!target) return;
    const ok = await runChildAction(
      (id) => TopicApiService.removeChild(id, target.id),
      'Không thể tách chủ đề trực thuộc',
    );
    if (ok) {
      appToast.success('Đã tách chủ đề trực thuộc', target.name);
    }
  };

  const cancelDetachChild = () => setPendingDetachChild(null);

  // Lỗi được ô tạo nhanh tự hiển thị nên không bắt ở đây.
  const handleQuickCreateChild = async (childName: string) => {
    if (!topicId) return;
    await TopicApiService.createTopic({
      name: childName,
      parentId: topicId,
      displayOrder: childrenTopics.length + 1,
      status: ContentStatus.PUBLISHED,
    });
    await fetchTopicDetail(topicId);
    await reloadAllTopics();
  };

  const onRevisionChanged = (message: string) => {
    setRevisionNotice(message);
    setReloadKey((k) => k + 1);
  };

  const applySnapshotToForm = (rev: ContentRevisionItem) => {
    const p = (rev.payload ?? {}) as Record<string, unknown>;
    if (typeof p.name === 'string') setName(p.name);
    if (p.description !== undefined) {
      setDescription(typeof p.description === 'string' ? p.description : '');
    }
    if (p.parentId !== undefined) {
      setParentId(typeof p.parentId === 'string' ? p.parentId : '');
    }
    if (p.coverImageUrl !== undefined) {
      setCoverImageUrl(typeof p.coverImageUrl === 'string' ? p.coverImageUrl : '');
    }
    if (typeof p.displayOrder === 'number') setDisplayOrder(p.displayOrder);
    setRevisionNotice(
      `Đã nạp nội dung từ phiên bản v${rev.version} — hãy chỉnh sửa thêm rồi bấm Lưu để gửi bản sửa chờ duyệt.`,
    );
    appToast.info('Đã nạp phiên bản cũ', `Phiên bản v${rev.version}`);
  };

  return {
    isEditMode,
    isReviewer,
    loadingInitial,
    savingAction,
    actionLoading,
    allTopics,
    childrenTopics,
    unavailableToAttachIds,
    form: { name, description, coverImageUrl, parentId, displayOrder, status, createdAt, updatedAt },
    setName,
    setDescription,
    setCoverImageUrl,
    setParentId,
    setDisplayOrder,
    pendingRevision,
    revisionNotice,
    onRevisionChanged,
    applySnapshotToForm,
    parentBreadcrumb,
    orderExplanationText,
    previewTimeline,
    handleAction,
    changeArchiveStatus,
    isDeleteModalOpen,
    openDeleteModal,
    closeDeleteModal,
    confirmDeleteTopic,
    dependentsModal,
    closeDependentsModal,
    retryDependentsAction,
    handleAttachChild,
    handleDetachChild,
    pendingDetachChild,
    confirmDetachChild,
    cancelDetachChild,
    handleQuickCreateChild,
  };
}
