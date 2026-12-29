'use client';

import type React from 'react';
import { useCallback } from 'react';
import { appToast } from '@/components/common/AppToastHost';
import { extractErrorMessage } from '@/services/api';
import {
  MindmapApplyMode,
  MindmapBranchSide,
  type MindmapDirection,
  type MindmapEdgeStyle,
  type MindmapStructure,
} from '../constants/mindmap.constants';
import type {
  MindmapArticleRef,
  MindmapEdge,
  MindmapGraph,
  MindmapNode,
} from '../services/mindmap.service';
import type { useMindmapHistory } from './use-mindmap-history';
import type { useMindmapRecallSession } from './use-mindmap-recall-session';
import { useMindmapCanvasShortcuts } from './useMindmapCanvasShortcuts';
import { exportMindmapToPngFile } from '../utils/mindmap-export-image.util';
import {
  computeMindmapLayout,
  type MindmapLayoutResult,
  type NodeRectSize,
} from '../utils/mindmap-layout.strategy';
import { appendMindmapPreviewBranch, syncMindmapPositions } from '../utils/mindmap-branch.util';
import {
  addChildNodeToGraph,
  addSiblingNodeToGraph,
  deleteSubtreeFromGraph,
  moveNodeInGraph,
  nextMindmapId,
  type MindmapNodeMoveTarget,
  type MindmapTreeModel,
} from '../utils/mindmap-tree.util';
import type { AiMindmapApplyResult } from '../components/AiMindmapPromptModal';
import { nodeArticlesOf } from '../components/MindmapNodeCard';

export interface LatestCanvasSnapshot {
  graph: MindmapGraph;
  title: string;
  periodLabel: string;
  layout: MindmapLayoutResult;
  selectedNodeId: string | null;
}

interface UseMindmapCanvasActionsParams {
  studioRef: React.RefObject<HTMLDivElement | null>;
  latestCanvasRef: React.RefObject<LatestCanvasSnapshot>;
  userMovedViewportRef: React.RefObject<boolean>;
  initialPeriodLabel?: string | null;
  title: string;
  periodLabel: string;
  graph: MindmapGraph;
  baseTree: MindmapTreeModel;
  tree: MindmapTreeModel;
  sizes: Map<string, NodeRectSize>;
  layout: MindmapLayoutResult;
  structure: MindmapStructure;
  direction?: MindmapDirection;
  balancedBranches: boolean;
  edgeStyle: MindmapEdgeStyle;
  selectedNodeId: string | null;
  editingNodeId: string | null;
  linkFromId: string | null;
  isExportingPng: boolean;
  history: ReturnType<typeof useMindmapHistory>;
  recallSession: ReturnType<typeof useMindmapRecallSession>;
  setTitle: React.Dispatch<React.SetStateAction<string>>;
  setPeriodLabel: React.Dispatch<React.SetStateAction<string>>;
  setGraph: React.Dispatch<React.SetStateAction<MindmapGraph>>;
  setSelectedNodeId: React.Dispatch<React.SetStateAction<string | null>>;
  setEditingNodeId: React.Dispatch<React.SetStateAction<string | null>>;
  setLinkFromId: React.Dispatch<React.SetStateAction<string | null>>;
  setIsFullscreen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsExportingPng: React.Dispatch<React.SetStateAction<boolean>>;
  scheduleSave: (nextTitle: string, nextGraph: MindmapGraph, nextPeriod?: string) => void;
  commitGraph: (updater: (prev: MindmapGraph) => MindmapGraph, recordUndo?: boolean) => void;
  scheduleFitView: () => void;
}

export function useMindmapCanvasActions({
  studioRef,
  latestCanvasRef,
  userMovedViewportRef,
  initialPeriodLabel,
  title,
  periodLabel,
  graph,
  baseTree,
  tree,
  sizes,
  layout,
  structure,
  direction,
  balancedBranches,
  edgeStyle,
  selectedNodeId,
  editingNodeId,
  linkFromId,
  isExportingPng,
  history,
  recallSession,
  setTitle,
  setPeriodLabel,
  setGraph,
  setSelectedNodeId,
  setEditingNodeId,
  setLinkFromId,
  setIsFullscreen,
  setIsExportingPng,
  scheduleSave,
  commitGraph,
  scheduleFitView,
}: UseMindmapCanvasActionsParams) {
  const handleArrange = () => {
    const arranged = computeMindmapLayout({
      graph: { ...graph, positionsLocked: false },
      tree: baseTree,
      sizes,
      structure,
      direction,
      balancedBranches,
      edgeStyle,
    });
    commitGraph((current) => syncMindmapPositions(current, arranged.placements));
    userMovedViewportRef.current = false;
    scheduleFitView();
  };

  const handleAiApply = ({ title: aiTitle, periodLabel: aiPeriod, preview, applyMode }: AiMindmapApplyResult) => {
    const current = latestCanvasRef.current;
    if (current.graph !== graph || current.title !== title || current.periodLabel !== periodLabel) {
      throw new Error('Sơ đồ đã thay đổi trong lúc AI xử lý. Hãy thử lại.');
    }

    if (applyMode === MindmapApplyMode.EXPAND_NODE) {
      if (current.selectedNodeId !== selectedNodeId) {
        throw new Error('Nút đang chọn đã thay đổi. Hãy gửi lại yêu cầu cho nút mới.');
      }
      const nextGraph = selectedNodeId
        ? appendMindmapPreviewBranch(graph, preview.graph, selectedNodeId, current.layout.placements)
        : graph;
      if (nextGraph === graph) throw new Error('AI chưa tạo được nhánh mới cho nút đang chọn.');
      history.recordSnapshot(graph);
      setGraph(nextGraph);
      scheduleSave(title, nextGraph, periodLabel);
      userMovedViewportRef.current = false;
      scheduleFitView();
      return;
    }

    const nextPeriod = aiPeriod || periodLabel;
    const nextGraph = {
      ...preview.graph,
      positionsLocked: false,
      ...(preview.structure ? { structure: preview.structure } : {}),
    };
    history.recordSnapshot(graph);
    setTitle(aiTitle);
    setPeriodLabel(nextPeriod);
    setGraph(nextGraph);
    scheduleSave(aiTitle, nextGraph, nextPeriod);
    setSelectedNodeId(nextGraph.nodes[0]?.id ?? null);
    userMovedViewportRef.current = false;
    scheduleFitView();
  };

  const insertBranchNode = useCallback(
    (
      targetId: string | undefined,
      mutate: (prev: MindmapGraph, id: string, title: string) => { graph: MindmapGraph; newId: string },
    ) => {
      const resolvedId = targetId ?? selectedNodeId ?? tree.rootId;
      if (!resolvedId) return;
      let createdId = '';
      commitGraph((prev) => {
        const res = mutate(prev, resolvedId, 'Ý tưởng mới');
        createdId = res.newId;
        return res.graph;
      });
      if (createdId) {
        setSelectedNodeId(createdId);
        setEditingNodeId(createdId);
      }
    },
    [commitGraph, selectedNodeId, setEditingNodeId, setSelectedNodeId, tree.rootId],
  );

  const handleAddChild = useCallback(
    (parentId?: string) => insertBranchNode(parentId, addChildNodeToGraph),
    [insertBranchNode],
  );

  const handleAddSibling = useCallback(
    (referenceId?: string) => insertBranchNode(referenceId, addSiblingNodeToGraph),
    [insertBranchNode],
  );

  const handleCreateBranchFromReader = useCallback(
    (payload: { title: string; note?: string; articleRef?: MindmapArticleRef }) => {
      const parentId = selectedNodeId ?? tree.rootId;
      if (!parentId) return;
      commitGraph((prev) => {
        const res = addChildNodeToGraph(prev, parentId, payload.title);
        if (!res.newId) return prev;
        return {
          ...res.graph,
          nodes: res.graph.nodes.map((n) =>
            n.id === res.newId
              ? {
                  ...n,
                  ...(payload.note ? { note: payload.note } : {}),
                  ...(payload.articleRef ? { articleRefs: [payload.articleRef] } : {}),
                }
              : n,
          ),
        };
      });
    },
    [commitGraph, selectedNodeId, tree.rootId],
  );

  const handleAppendToSelectedNote = useCallback(
    (text: string, articleRef?: MindmapArticleRef) => {
      const targetId = selectedNodeId ?? tree.rootId;
      if (!targetId) return;
      commitGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => {
          if (n.id !== targetId) return n;
          const existingArts = nodeArticlesOf(n);
          const nextArts =
            articleRef && !existingArts.some((a) => a.id === articleRef.id)
              ? [...existingArts, articleRef]
              : existingArts;
          const nextNote = n.note?.trim() ? `${n.note.trim()}\n\n${text}` : text;
          return {
            ...n,
            note: nextNote.slice(0, 600),
            ...(nextArts.length > 0 ? { articleRefs: nextArts, articleRef: undefined } : {}),
          };
        }),
      }));
    },
    [commitGraph, selectedNodeId, tree.rootId],
  );

  const handleDeleteNode = useCallback(
    (nodeId: string) => {
      let nextSelected: string | null = selectedNodeId;
      commitGraph((prev) => {
        const res = deleteSubtreeFromGraph(prev, nodeId);
        nextSelected = res.nextSelectedId;
        return res.graph;
      });
      setSelectedNodeId(nextSelected);
    },
    [commitGraph, selectedNodeId, setSelectedNodeId],
  );

  const handleUndo = useCallback(() => {
    const prevGraph = history.stepUndo(graph);
    if (!prevGraph) return;
    setGraph(prevGraph);
    scheduleSave(title, prevGraph);
  }, [graph, history, scheduleSave, setGraph, title]);

  const handleRedo = useCallback(() => {
    const nextGraph = history.stepRedo(graph);
    if (!nextGraph) return;
    setGraph(nextGraph);
    scheduleSave(title, nextGraph);
  }, [graph, history, scheduleSave, setGraph, title]);

  useMindmapCanvasShortcuts({
    tree,
    selectedNodeId,
    editingNodeId,
    linkFromId,
    recallSession,
    setEditingNodeId,
    setLinkFromId,
    commitGraph,
    handleAddChild,
    handleAddSibling,
    handleDeleteNode,
    handleUndo,
    handleRedo,
  });

  const updateNode = useCallback(
    (nodeId: string, patch: Partial<MindmapNode>) => {
      commitGraph((prev) => ({
        ...prev,
        nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, ...patch } : n)),
      }));
    },
    [commitGraph],
  );

  const handleNodeClick = useCallback(
    (nodeId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (recallSession.isStudyMode) {
        setSelectedNodeId(nodeId);
        recallSession.jumpToNode(nodeId);
        return;
      }
      if (linkFromId) {
        const alreadyLinked = graph.edges.some(
          (edge) =>
            (edge.fromId === linkFromId && edge.toId === nodeId) ||
            (edge.fromId === nodeId && edge.toId === linkFromId),
        );
        if (linkFromId !== nodeId && !alreadyLinked) {
          const newEdge: MindmapEdge = {
            id: nextMindmapId('edge'),
            fromId: linkFromId,
            toId: nodeId,
            isCrossLink: true,
          };
          commitGraph((prev) => ({ ...prev, edges: [...prev.edges, newEdge] }));
        }
        setLinkFromId(null);
        return;
      }
      setSelectedNodeId(nodeId);
    },
    [commitGraph, graph.edges, linkFromId, recallSession, setLinkFromId, setSelectedNodeId],
  );

  const handleNodeDoubleClick = useCallback(
    (nodeId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (recallSession.isStudyMode) return;
      setEditingNodeId(nodeId);
    },
    [recallSession.isStudyMode, setEditingNodeId],
  );

  const handleFreeNodeMove = useCallback(
    (nodeId: string, x: number, y: number, commit: boolean) => {
      setGraph((prev) => {
        const next = {
          ...prev,
          nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, x, y } : n)),
        };
        if (commit) scheduleSave(title, next);
        return next;
      });
    },
    [scheduleSave, setGraph, title],
  );

  const handleMoveNode = useCallback(
    (draggedId: string, target: MindmapNodeMoveTarget) => {
      const existingRootChildSides = new Map<string, MindmapBranchSide>();
      if (target.preferredSide && tree.rootId) {
        for (const childId of tree.childrenMap.get(tree.rootId) ?? []) {
          const placed = layout.placements.get(childId);
          if (placed?.side === MindmapBranchSide.LEFT || placed?.side === MindmapBranchSide.RIGHT) {
            existingRootChildSides.set(childId, placed.side);
          }
        }
      }
      commitGraph((prev) =>
        moveNodeInGraph(prev, draggedId, {
          ...target,
          ...(existingRootChildSides.size > 0 ? { existingRootChildSides } : {}),
        }),
      );
    },
    [commitGraph, layout.placements, tree.childrenMap, tree.rootId],
  );

  const handleToggleCollapseNode = useCallback(
    (nodeId: string) => {
      if (recallSession.isStudyMode) return;
      const target = tree.nodeMap.get(nodeId);
      updateNode(nodeId, { collapsed: !target?.collapsed });
    },
    [recallSession.isStudyMode, tree.nodeMap, updateNode],
  );

  const handleDeleteCrossLink = useCallback(
    (edgeId: string) => {
      commitGraph((prev) => ({
        ...prev,
        edges: prev.edges.filter((e) => e.id !== edgeId),
      }));
    },
    [commitGraph],
  );

  const handleExportPng = useCallback(async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    try {
      const exported = await appToast.promise(
        exportMindmapToPngFile({ title, periodLabel: initialPeriodLabel, graph, tree, layout }),
        {
          loading: {
            title: 'Đang kết xuất ảnh sơ đồ tư duy...',
            message: 'Hệ thống đang dựng ảnh PNG độ phân giải cao.',
          },
          success: (res) => ({
            title: 'Xuất ảnh PNG thành công',
            message: `Đã tải xuống "${res.file.name}".`,
          }),
          error: (err) => ({
            title: 'Xuất ảnh PNG thất bại',
            message: extractErrorMessage(err, 'Không thể kết xuất ảnh sơ đồ tư duy.'),
          }),
        },
      );
      const link = document.createElement('a');
      link.href = exported.previewUrl;
      link.download = exported.file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(exported.previewUrl), 2000);
    } catch {
      // Lỗi đã được hiển thị qua appToast.promise
    } finally {
      setIsExportingPng(false);
    }
  }, [graph, initialPeriodLabel, isExportingPng, layout, setIsExportingPng, title, tree]);

  const toggleFullscreen = async () => {
    if (!studioRef.current) return;
    if (!document.fullscreenElement) {
      await studioRef.current.requestFullscreen().catch(() => undefined);
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => undefined);
      setIsFullscreen(false);
    }
  };

  return {
    handleArrange,
    handleAiApply,
    handleAddChild,
    handleAddSibling,
    handleCreateBranchFromReader,
    handleAppendToSelectedNote,
    handleDeleteNode,
    handleUndo,
    handleRedo,
    updateNode,
    handleNodeClick,
    handleNodeDoubleClick,
    handleFreeNodeMove,
    handleMoveNode,
    handleToggleCollapseNode,
    handleDeleteCrossLink,
    handleExportPng,
    toggleFullscreen,
  };
}
