'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { CurriculumTopicNode, AnyCurriculumNode, CurriculumNodeType } from '@/types/models';
import { CurriculumTree } from './CurriculumTreeParts';
import { ConfirmDeleteModal } from '@/components/common/CommonUi';
import { APP_ROUTES } from '@/constants/routes';
import { ContentStatus } from '@/constants/enums';
import {
  TOPIC_DEPENDENT_ACTION,
  TopicApiService,
  isTopicHasDependentsError,
  type TopicDependentAction,
  type TopicDependentsResponse,
} from '@/services/entities/topic.service';
import { LessonApiService } from '@/services/entities/learner.service';
import { TopicDependentsModal } from '@/features/topics/components/TopicDependentsModal';
import { extractErrorMessage } from '@/services/api';
import { CmsAction, CmsResource, useCmsAccess } from '@/services/auth/use-cms-access';
import { usePendingRevisionMap } from '@/features/revisions/usePendingRevisionMap';
import { mapBackendTopicTreeToCurriculum } from './useCurriculumTree';

export interface CurriculumExplorerProps {
  readonly isReviewer?: boolean;
}

function findTopicById(
  nodes: CurriculumTopicNode[],
  id: string,
): CurriculumTopicNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findTopicById(node.subTopics || node.children || [], id);
    if (found) return found;
  }
  return null;
}

export function CurriculumExplorer({ isReviewer }: CurriculumExplorerProps = {}) {
  const router = useRouter();
  const access = useCmsAccess();
  const effectiveIsReviewer =
    isReviewer ?? access.can(CmsAction.CREATE, CmsResource.TOPIC);
  const pendingTopicRevisions = usePendingRevisionMap('TOPIC');

  const [treeData, setTreeData] = useState<CurriculumTopicNode[]>([]);
  const [loading, setLoading] = useState(false);

  const [selectedNode, setSelectedNode] = useState<AnyCurriculumNode | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<AnyCurriculumNode | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [topicArchiveBusy, setTopicArchiveBusy] = useState(false);
  const [dependentsModal, setDependentsModal] = useState<{
    isOpen: boolean;
    topic: CurriculumTopicNode | null;
    action: TopicDependentAction;
    dependents: TopicDependentsResponse | null;
    loading: boolean;
    error: string | null;
  }>({
    isOpen: false,
    topic: null,
    action: TOPIC_DEPENDENT_ACTION.ARCHIVE,
    dependents: null,
    loading: false,
    error: null,
  });

  // Tải dữ liệu cây phân cấp thực tế từ Backend
  const loadTree = useCallback(async () => {
    try {
      setLoading(true);
      const res = await TopicApiService.getTopicTree();
      if (Array.isArray(res) && res.length > 0) {
        const mapped = mapBackendTopicTreeToCurriculum(res);
        setTreeData(mapped);
        setSelectedNode((prev) => {
          if (!prev) return mapped[0] || null;
          if (prev.type === CurriculumNodeType.TOPIC) {
            return findTopicById(mapped, prev.id) || mapped[0] || null;
          }
          const exists = mapped.some((m) => m.id === prev.id);
          return exists ? prev : mapped[0] || null;
        });
      } else {
        setTreeData([]);
      }
    } catch (err) {
      console.error('Lỗi tải cây chủ đề:', err);
      setTreeData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => {
      loadTree();
    });
  }, [loadTree]);

  const handleSelectNode = (node: AnyCurriculumNode) => {
    setSelectedNode(node);
  };

  const handleAddTopic = (parentId?: string) => {
    if (!effectiveIsReviewer) return;
    if (parentId) {
      router.push(`${APP_ROUTES.TOPICS.CREATE}?parentId=${parentId}`);
    } else {
      router.push(APP_ROUTES.TOPICS.CREATE);
    }
  };

  const handleAddChildLesson = (_parentId: string, topicId: string) => {
    router.push(`${APP_ROUTES.LESSONS.CREATE}?topicId=${topicId}`);
  };

  const handleEditNode = (node: AnyCurriculumNode) => {
    switch (node.type) {
      case CurriculumNodeType.TOPIC:
        router.push(APP_ROUTES.TOPICS.DETAIL(node.id));
        break;
      case CurriculumNodeType.LESSON:
        router.push(APP_ROUTES.LESSONS.DETAIL(node.id));
        break;
    }
  };

  const openDependentsForConflict = useCallback(
    async (
      topic: CurriculumTopicNode,
      action: TopicDependentAction,
      fallbackError: unknown,
      fallbackMessage: string,
    ) => {
      setDependentsModal({
        isOpen: true,
        topic,
        action,
        dependents: null,
        loading: true,
        error: null,
      });
      try {
        const publishedOnly = action === TOPIC_DEPENDENT_ACTION.ARCHIVE;
        const deps = await TopicApiService.getDependents(topic.id, publishedOnly);
        if (deps.total > 0) {
          setDependentsModal((prev) => ({ ...prev, dependents: deps, loading: false, error: null }));
          return;
        }
        setDependentsModal((prev) => ({ ...prev, isOpen: false, loading: false }));
        setDeleteError(extractErrorMessage(fallbackError, fallbackMessage));
      } catch (fetchErr) {
        setDependentsModal((prev) => ({
          ...prev,
          loading: false,
          error: extractErrorMessage(fetchErr, 'Không thể tải danh sách mục phụ thuộc.'),
        }));
      }
    },
    [],
  );

  const handleChangeTopicStatus = async (
    topic: CurriculumTopicNode,
    nextStatus: ContentStatus,
  ) => {
    if (!effectiveIsReviewer) return;
    setDeleteError(null);
    setTopicArchiveBusy(true);
    try {
      await TopicApiService.updateTopic(topic.id, { status: nextStatus });
      await loadTree();
    } catch (err) {
      if (nextStatus === ContentStatus.ARCHIVED && isTopicHasDependentsError(err)) {
        await openDependentsForConflict(
          topic,
          TOPIC_DEPENDENT_ACTION.ARCHIVE,
          err,
          'Không thể lưu trữ chủ đề do còn mục phụ thuộc.',
        );
      } else {
        setDeleteError(extractErrorMessage(err, 'Cập nhật trạng thái chủ đề thất bại.'));
      }
    } finally {
      setTopicArchiveBusy(false);
    }
  };

  const handleDeleteNode = (node: AnyCurriculumNode) => {
    if (!effectiveIsReviewer && node.type === CurriculumNodeType.TOPIC) return;
    setDeleteTarget(node);
  };

  const executeDeleteTopic = async (topic: CurriculumTopicNode) => {
    setDeleteError(null);
    try {
      await TopicApiService.deleteTopic(topic.id);
      setSelectedNode(null);
      await loadTree();
    } catch (err) {
      if (isTopicHasDependentsError(err)) {
        await openDependentsForConflict(
          topic,
          TOPIC_DEPENDENT_ACTION.DELETE,
          err,
          'Không thể xóa chủ đề do còn mục phụ thuộc.',
        );
      } else {
        setDeleteError(extractErrorMessage(err, 'Xoá thất bại.'));
      }
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setDeleteError(null);
    if (target.type === CurriculumNodeType.TOPIC) {
      await executeDeleteTopic(target as CurriculumTopicNode);
      return;
    }
    try {
      await LessonApiService.deleteLesson(target.id);
      setSelectedNode(null);
      await loadTree();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, 'Xoá thất bại.'));
    }
  };

  const handleRetryDependents = async () => {
    const { topic, action } = dependentsModal;
    setDependentsModal((prev) => ({ ...prev, isOpen: false }));
    if (!topic) return;
    if (action === TOPIC_DEPENDENT_ACTION.ARCHIVE) {
      await handleChangeTopicStatus(topic, ContentStatus.ARCHIVED);
      return;
    }
    await executeDeleteTopic(topic);
  };

  return (
    <div className="curriculum-explorer-view space-y-3">
      {deleteError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {deleteError}
        </div>
      ) : null}

      {/* Cây Chủ đề 1 cột rộng thoáng */}
      <div
        id="curriculum-workspace-container"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
        style={{
          height: 'calc(100dvh - 230px)',
          minHeight: '600px',
        }}
      >
        {loading && treeData.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm font-medium text-slate-500">
            Đang tải cây chủ đề…
          </div>
        ) : (
          <CurriculumTree
            data={treeData}
            selectedNode={selectedNode}
            onSelectNode={handleSelectNode}
            onAddTopic={handleAddTopic}
            onAddLesson={(topicId) => handleAddChildLesson('', topicId)}
            onEditNode={handleEditNode}
            onDeleteNode={handleDeleteNode}
            onChangeTopicStatus={effectiveIsReviewer ? handleChangeTopicStatus : undefined}
            topicArchiveBusy={topicArchiveBusy}
            isReviewer={effectiveIsReviewer}
            pendingRevisions={pendingTopicRevisions}
            framed={false}
          />
        )}
      </div>

      {deleteTarget ? (
        <ConfirmDeleteModal
          isOpen={!!deleteTarget}
          title={deleteTarget.name}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      ) : null}

      <TopicDependentsModal
        isOpen={dependentsModal.isOpen}
        action={dependentsModal.action}
        topicName={dependentsModal.topic?.name ?? ''}
        dependents={dependentsModal.dependents}
        loading={dependentsModal.loading}
        error={dependentsModal.error}
        onClose={() => setDependentsModal((prev) => ({ ...prev, isOpen: false }))}
        onRetry={() => void handleRetryDependents()}
      />
    </div>
  );
}
