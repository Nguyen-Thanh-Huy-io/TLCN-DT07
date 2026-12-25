'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isReviewerRole } from '@/services/auth/public-auth.service';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import type { TopicItem } from '@/types/models';
import { TopicApiService } from '@/services/entities/topic.service';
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
  const [selectedCandidateId, setSelectedCandidateId] = useState('');

  const [name, setName] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [parentId, setParentId] = useState('');
  const [displayOrder, setDisplayOrder] = useState<number>(1);
  const [description, setDescription] = useState('');
  const [isSequential, setIsSequential] = useState(false);
  const [status, setStatus] = useState<ContentStatus>(ContentStatus.PUBLISHED);

  const [pendingRevision, setPendingRevision] = useState<ContentRevisionItem | null>(null);
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [createdAt, setCreatedAt] = useState('');
  const [updatedAt, setUpdatedAt] = useState('');
  const [pendingDetachChild, setPendingDetachChild] = useState<{ id: string; name: string } | null>(null);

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
        setIsSequential(Boolean(detail.isSequential));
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

  const availableCandidatesToAttach = useMemo(() => {
    if (!isEditMode || !topicId) return [];
    const childIds = new Set(childrenTopics.map((c) => c.id));
    return allTopics.filter((t) => t.id !== topicId && t.parentId !== topicId && !childIds.has(t.id));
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
      isSequential,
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

  /** Lưu trữ / khôi phục về nháp: ở lại trang và nạp lại trạng thái mới. */
  const changeArchiveStatus = async (next: ContentStatus) => {
    setActionLoading(true);
    const saved = await saveWithStatus(next);
    setActionLoading(false);
    if (saved) setReloadKey((k) => k + 1);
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

  const handleAttachChild = async () => {
    if (!selectedCandidateId) return;
    const attached = await runChildAction(
      (id) => TopicApiService.assignChildren(id, [selectedCandidateId]),
      'Không thể gắn chủ đề trực thuộc',
    );
    if (attached) setSelectedCandidateId('');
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

  return {
    isEditMode,
    isReviewer,
    loadingInitial,
    savingAction,
    actionLoading,
    allTopics,
    childrenTopics,
    selectedCandidateId,
    setSelectedCandidateId,
    availableCandidatesToAttach,
    form: { name, description, coverImageUrl, parentId, displayOrder, isSequential, status, createdAt, updatedAt },
    setName,
    setDescription,
    setCoverImageUrl,
    setParentId,
    setDisplayOrder,
    setIsSequential,
    pendingRevision,
    revisionNotice,
    onRevisionChanged,
    parentBreadcrumb,
    orderExplanationText,
    previewTimeline,
    handleAction,
    changeArchiveStatus,
    handleAttachChild,
    handleDetachChild,
    pendingDetachChild,
    confirmDetachChild,
    cancelDetachChild,
    handleQuickCreateChild,
  };
}
