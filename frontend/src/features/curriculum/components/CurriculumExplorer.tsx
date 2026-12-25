'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { CurriculumTopicNode, AnyCurriculumNode, CurriculumNodeType } from '@/types/models';
import { CurriculumTree } from './CurriculumTreeParts';
import { ConfirmDeleteModal } from '@/components/common/CommonUi';
import { APP_ROUTES } from '@/constants/routes';
import { Icon } from '@/components/icons/Icon';
import { IconName } from '@/constants/enums';
import { TopicApiService } from '@/services/entities/topic.service';
import { LessonApiService } from '@/services/entities/learner.service';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isTaxonomyManagerRole } from '@/services/auth/public-auth.service';
import { mapBackendTopicTreeToCurriculum } from './useCurriculumTree';
import { NodeDetailStrategyFactory, DetailStrategyCallbacks } from '../strategies/node-detail.strategy';
import { findNodeAncestorPath } from '../utils/curriculum-metrics.util';

export interface CurriculumExplorerProps {
  readonly isReviewer?: boolean;
}

export function CurriculumExplorer({ isReviewer }: CurriculumExplorerProps = {}) {
  const router = useRouter();
  const sessionUser = useAuthSession();
  const effectiveIsReviewer =
    isReviewer ?? Boolean(sessionUser && isTaxonomyManagerRole(sessionUser.role));

  const [treeData, setTreeData] = useState<CurriculumTopicNode[]>([]);
  const [loading, setLoading] = useState(false);

  const [selectedNode, setSelectedNode] = useState<AnyCurriculumNode | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<AnyCurriculumNode | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Resizable Split Pane Logic
  const [treeWidth, setTreeWidth] = useState<number>(380);
  const [isDragging, setIsDragging] = useState<boolean>(false);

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

  useEffect(() => {
    void Promise.resolve().then(() => {
      const saved = localStorage.getItem('hisgo_curriculum_tree_width');
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (parsed >= 280 && parsed <= 720) {
          setTreeWidth(parsed);
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const container = document.getElementById(
        'curriculum-workspace-container',
      );
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const newWidth = e.clientX - rect.left;
      if (newWidth >= 280 && newWidth <= 720) {
        setTreeWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      localStorage.setItem('hisgo_curriculum_tree_width', String(treeWidth));
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, treeWidth]);

  const handleStartDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleResetWidth = () => {
    setTreeWidth(380);
    localStorage.setItem('hisgo_curriculum_tree_width', '380');
  };

  const ancestors = useMemo(
    () => (selectedNode ? findNodeAncestorPath(selectedNode, treeData) : []),
    [selectedNode, treeData],
  );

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

  const handleDeleteNode = (node: AnyCurriculumNode) => {
    if (!effectiveIsReviewer && node.type === CurriculumNodeType.TOPIC) return;
    setDeleteTarget(node);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      if (deleteTarget.type === CurriculumNodeType.TOPIC) {
        await TopicApiService.deleteTopic(deleteTarget.id);
      } else {
        await LessonApiService.deleteLesson(deleteTarget.id);
      }
      setSelectedNode(null);
      await loadTree();
    } catch (err) {
      setDeleteError(extractErrorMessage(err, 'Xoá thất bại.'));
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="curriculum-explorer-view space-y-3">
      {deleteError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {deleteError}
        </div>
      ) : null}

      {/* Khung Master-Detail 2 cột liền mạch chia đường kẻ 1px */}
      <div
        id="curriculum-workspace-container"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
        style={{
          display: 'grid',
          gridTemplateColumns: `${treeWidth}px 1px minmax(0, 1fr)`,
          height: 'calc(100dvh - 230px)',
          minHeight: '600px',
          userSelect: isDragging ? 'none' : 'auto',
        }}
      >
        {/* Cột trái: Cây Chủ đề */}
        <div
          className="min-h-0 overflow-hidden bg-slate-50/35"
          style={{
            height: '100%',
            width: `${treeWidth}px`,
          }}
        >
          {loading && treeData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs font-medium text-slate-500">
              Đang tải cây chủ đề…
            </div>
          ) : (
            <CurriculumTree
              data={treeData}
              selectedNode={selectedNode}
              onSelectNode={handleSelectNode}
              onAddTopic={handleAddTopic}
              onAddLesson={(topicId) => handleAddChildLesson('', topicId)}
              isReviewer={effectiveIsReviewer}
              framed={false}
            />
          )}
        </div>

        {/* Vách chia 1px hỗ trợ kéo giãn */}
        <div
          onMouseDown={handleStartDrag}
          onDoubleClick={handleResetWidth}
          title="Kéo trái/phải để điều chỉnh độ rộng (Nhấp đúp để đặt lại)"
          className={`relative bg-slate-200 cursor-col-resize select-none transition-colors ${
            isDragging ? 'bg-slate-400' : 'hover:bg-slate-300'
          }`}
        >
          <span className="absolute inset-y-0 -left-1 -right-1" />
        </div>

        {/* Cột phải: Khung chi tiết */}
        <div className="min-h-0 min-w-0 overflow-hidden bg-white">
          <CurriculumDetailPane
            selectedNode={selectedNode}
            ancestors={ancestors}
            callbacks={{
              onAddChildTopic: effectiveIsReviewer ? (parentId) => handleAddTopic(parentId) : undefined,
              onAddChildLesson: handleAddChildLesson,
              onSelectNode: handleSelectNode,
              onEditNode: handleEditNode,
              onDeleteNode: handleDeleteNode,
              isReviewer: effectiveIsReviewer,
            }}
          />
        </div>
      </div>

      {deleteTarget ? (
        <ConfirmDeleteModal
          isOpen={!!deleteTarget}
          title={deleteTarget.name}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      ) : null}
    </div>
  );
}

// --- CurriculumDetailPane.tsx ---
const BREADCRUMB_ICON_MAP: Record<CurriculumNodeType, IconName> = {
  [CurriculumNodeType.TOPIC]: IconName.FOLDER,
  [CurriculumNodeType.LESSON]: IconName.BOOK,
};

export interface CurriculumDetailPaneProps {
  selectedNode: AnyCurriculumNode | null;
  ancestors?: AnyCurriculumNode[];
  callbacks: DetailStrategyCallbacks;
}

export function CurriculumDetailPane({
  selectedNode,
  ancestors = [],
  callbacks,
}: CurriculumDetailPaneProps) {
  if (!selectedNode) {
    return (
      <div className="flex h-full min-h-[400px] flex-col items-center justify-center p-8 text-center">
        <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Icon name={IconName.FOLDER} size={20} />
        </div>
        <h3 className="text-sm font-semibold text-slate-900">
          Chưa chọn mục nào
        </h3>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
          Chọn một giai đoạn, chủ đề hoặc bài học ở cây bên trái để xem và chỉnh sửa thông tin.
        </p>
      </div>
    );
  }

  const strategy = NodeDetailStrategyFactory.create(selectedNode);

  return (
    <div className="flex h-full flex-col p-5">
      {ancestors.length > 0 && (
        <div className="ancestor-trail mb-3 flex flex-wrap items-center gap-1 border-b border-slate-100 pb-2.5 text-xs text-slate-500">
          {ancestors.map((item, index) => {
            const isLast = index === ancestors.length - 1;
            return (
              <React.Fragment key={item.id}>
                {index > 0 && (
                  <Icon
                    name={IconName.CHEVRON}
                    size={10}
                    className="text-slate-300"
                  />
                )}
                <button
                  type="button"
                  className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-xs transition-colors ${
                    isLast
                      ? 'bg-slate-100 font-semibold text-slate-900'
                      : 'text-slate-500 hover:text-slate-800 cursor-pointer'
                  }`}
                  onClick={() => !isLast && callbacks.onSelectNode(item)}
                >
                  <Icon
                    name={BREADCRUMB_ICON_MAP[item.type as CurriculumNodeType] || IconName.BOOK}
                    size={12}
                    className={isLast ? 'text-slate-900' : 'text-slate-400'}
                  />
                  <span>{item.name}</span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {strategy.renderHeader()}
      {strategy.renderOverview()}
      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto pr-1">
        {strategy.renderChildList(callbacks)}
      </div>
      {strategy.renderActionButtons(callbacks)}
    </div>
  );
}
