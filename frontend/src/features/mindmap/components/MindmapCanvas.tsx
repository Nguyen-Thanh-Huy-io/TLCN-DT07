'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlowProvider, useReactFlow } from '@xyflow/react';
import { Sparkles, X } from 'lucide-react';
import { appToast } from '@/components/common/AppToastHost';
import { extractErrorMessage } from '@/services/api';
import { KeyboardKey } from '@/constants/enums';
import {
  MINDMAP_CANVAS,
  MindmapBranchSide,
  MindmapEdgeStyle,
  MindmapInspectorTab,
  MindmapRecallRating,
  MindmapShortcutKey,
  MindmapStructure,
  MindmapStudyPhase,
  MindmapToolMode,
  ReaderSourceKind,
  resolveEffectiveDirection,
} from '../constants/mindmap.constants';
import { useMeasuredNodeSizes } from '../hooks/use-measured-node-sizes';
import { useMindmapHistory } from '../hooks/use-mindmap-history';
import { useMindmapRecallSession } from '../hooks/use-mindmap-recall-session';
import {
  MindmapApiService,
  type MindmapArticleRef,
  type MindmapDetail,
  type MindmapEdge,
  type MindmapGraph,
  type MindmapNode,
} from '../services/mindmap.service';
import { exportMindmapToPngFile } from '../utils/mindmap-export-image.util';
import { computeMindmapLayout } from '../utils/mindmap-layout.strategy';
import {
  addChildNodeToGraph,
  addSiblingNodeToGraph,
  buildMindmapTree,
  deleteSubtreeFromGraph,
  moveNodeInGraph,
  nextMindmapId,
  resolveEffectiveStructure,
  resolveEffectiveTheme,
  type MindmapNodeMoveTarget,
} from '../utils/mindmap-tree.util';
import { AiMindmapPromptModal } from './AiMindmapPromptModal';
import { ExportMindmapFlashcardsModal } from './ExportMindmapFlashcardsModal';
import { MindmapFlowStage } from './MindmapFlowStage';
import { MindmapGuidedStudySidebar } from './MindmapGuidedStudyBar';
import { MindmapLeftToolbar } from './MindmapLeftToolbar';
import { nodeArticlesOf } from './MindmapNodeCard';
import {
  MindmapReferenceDrawer,
  type RequestedReaderSource,
} from './MindmapReferenceDrawer';
import { MindmapStyleSidebar } from './MindmapStyleSidebar';
import { MindmapSaveState, MindmapTopBar } from './MindmapTopBar';
import { ShareMindmapCommunityModal } from './ShareMindmapCommunityModal';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return EDITABLE_TAGS.has(target.tagName) || target.isContentEditable;
}

function collectUniqueAttachedArticles(nodes: MindmapNode[]): MindmapArticleRef[] {
  const seen = new Map<string, MindmapArticleRef>();
  for (const node of nodes) {
    for (const art of nodeArticlesOf(node)) {
      if (!seen.has(art.id)) seen.set(art.id, art);
    }
  }
  return Array.from(seen.values());
}

interface MindmapCanvasProps {
  initialMindmap: MindmapDetail;
  initialAiPrompt?: string | null;
  onBack: () => void;
}

/** Mindmap Studio toàn màn hình (lõi viewport bằng @xyflow/react). */
function MindmapCanvasInner({
  initialMindmap,
  initialAiPrompt = null,
  onBack,
}: MindmapCanvasProps) {
  const reactFlow = useReactFlow();
  const hasInitialAiPrompt = Boolean(initialAiPrompt?.trim());
  const [title, setTitle] = useState(initialMindmap.title);
  const [periodLabel, setPeriodLabel] = useState(initialMindmap.periodLabel ?? '');
  const [graph, setGraph] = useState<MindmapGraph>(initialMindmap.graph);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    initialMindmap.graph.nodes[0]?.id ?? null,
  );
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [linkFromId, setLinkFromId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const [saveState, setSaveState] = useState<MindmapSaveState>(MindmapSaveState.SAVED);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    hasInitialAiPrompt ? false : typeof window === 'undefined' ? true : window.innerWidth >= 1024,
  );
  const [copilotOpen, setCopilotOpen] = useState<boolean>(hasInitialAiPrompt);
  const [exportFlashcardsConfig, setExportFlashcardsConfig] = useState<{
    targetNodeIds?: ReadonlySet<string>;
    defaultDeckTitle?: string;
    subtitle?: string;
  } | null>(null);
  const prevSidebarOpenRef = useRef<boolean>(false);

  const [readerOpen, setReaderOpen] = useState(false);
  const [requestedReaderSource, setRequestedReaderSource] = useState<RequestedReaderSource | null>(null);
  const [activeTab, setActiveTab] = useState<MindmapInspectorTab>(MindmapInspectorTab.STYLE);
  const [toolMode, setToolMode] = useState<MindmapToolMode>(MindmapToolMode.POINTER);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [zoom, setZoom] = useState(1);

  const studioRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialFitDoneRef = useRef(false);

  const handleSetCopilotOpen = useCallback((nextOpen: boolean) => {
    if (nextOpen) {
      setSidebarOpen((currentSidebar) => {
        prevSidebarOpenRef.current = currentSidebar;
        return false;
      });
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setReaderOpen(false);
      }
      setCopilotOpen(true);
    } else {
      setCopilotOpen(false);
      if (prevSidebarOpenRef.current) {
        setSidebarOpen(true);
      }
    }
  }, []);

  const handleToggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => {
      const next = !prev;
      if (next) {
        prevSidebarOpenRef.current = false;
        setCopilotOpen(false);
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setReaderOpen(false);
        }
      }
      return next;
    });
  }, []);

  const history = useMindmapHistory();
  const structure = resolveEffectiveStructure(graph);
  const direction = resolveEffectiveDirection(structure, graph.direction);
  const theme = resolveEffectiveTheme(graph);
  const balancedBranches = graph.balancedBranches ?? true;
  const edgeStyle = graph.edgeStyle ?? MindmapEdgeStyle.AUTO;
  const showGrid = graph.showGrid ?? false;
  const canvasBg = graph.customBgColor || theme.canvasBg;

  const baseTree = useMemo(() => buildMindmapTree(graph), [graph]);

  const scheduleSave = useCallback(
    (nextTitle: string, nextGraph: MindmapGraph, nextPeriod = periodLabel) => {
      setSaveState(MindmapSaveState.SAVING);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void MindmapApiService.update(initialMindmap.id, {
          title: nextTitle.trim() || initialMindmap.title,
          periodLabel: nextPeriod.trim() || undefined,
          graph: nextGraph,
        })
          .then(() => setSaveState(MindmapSaveState.SAVED))
          .catch(() => setSaveState(MindmapSaveState.ERROR));
      }, MINDMAP_CANVAS.AUTOSAVE_DELAY_MS);
    },
    [initialMindmap.id, initialMindmap.title, periodLabel],
  );

  const focusNodeRef = useRef<(nodeId: string) => void>(() => undefined);
  const fitSummaryRef = useRef<() => void>(() => undefined);

  const recallSession = useMindmapRecallSession({
    baseGraph: graph,
    baseTree,
    onFocusNode: (nodeId) => focusNodeRef.current(nodeId),
    onFitSummary: () => fitSummaryRef.current(),
    onAfterModeChange: () => {
      setEditingNodeId(null);
      setLinkFromId(null);
      setCopilotOpen(false);
    },
  });

  const activeGraph = recallSession.effectiveGraph;
  const tree = useMemo(() => buildMindmapTree(activeGraph), [activeGraph]);
  const nodeSignature = useMemo(
    () =>
      `${structure}|` +
      activeGraph.nodes
        .map(
          (n) =>
            `${n.id}:${n.title.length}:${n.shape ?? ''}:${n.style?.fontSize ?? 13}:${Boolean(n.style?.bold)}:${(n.tags ?? []).length}:${(n.articleRefs ?? []).length}:${Boolean(n.imageUrl)}:${Boolean(n.collapsed)}`,
        )
        .join('|'),
    [activeGraph.nodes, structure],
  );
  const { sizes, registerNodeRef } = useMeasuredNodeSizes(nodeSignature);

  const layout = useMemo(
    () =>
      computeMindmapLayout({
        graph: activeGraph,
        tree,
        sizes,
        structure,
        direction,
        balancedBranches,
        edgeStyle,
      }),
    [activeGraph, balancedBranches, direction, edgeStyle, sizes, structure, tree],
  );

  useEffect(
    () => () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    [],
  );

  const flushSaveNow = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setSaveState(MindmapSaveState.SAVING);
    try {
      await MindmapApiService.update(initialMindmap.id, {
        title: title.trim() || initialMindmap.title,
        periodLabel: periodLabel.trim() || undefined,
        graph,
      });
      setSaveState(MindmapSaveState.SAVED);
    } catch (err) {
      setSaveState(MindmapSaveState.ERROR);
      throw err;
    }
  }, [graph, initialMindmap.id, initialMindmap.title, periodLabel, title]);

  const commitGraph = useCallback(
    (updater: (prev: MindmapGraph) => MindmapGraph, recordUndo = true) => {
      setGraph((prev) => {
        if (recordUndo) history.recordSnapshot(prev);
        const next = updater(prev);
        scheduleSave(title, next);
        return next;
      });
    },
    [history, scheduleSave, title],
  );

  const fitView = useCallback(() => {
    void reactFlow.fitView({ padding: 0.28, duration: 250 });
  }, [reactFlow]);

  const centerOnNode = useCallback(
    (nodeId: string) => {
      const p = layout.placements.get(nodeId);
      if (!p) return;
      void reactFlow.setCenter(p.x + p.width / 2, p.y + p.height / 2, {
        zoom: Math.max(zoom, 0.9),
        duration: 250,
      });
    },
    [layout.placements, reactFlow, zoom],
  );

  useEffect(() => {
    focusNodeRef.current = centerOnNode;
    fitSummaryRef.current = fitView;
  }, [centerOnNode, fitView]);

  useEffect(() => {
    if (initialFitDoneRef.current || layout.placements.size === 0) return;
    const raf = requestAnimationFrame(() => {
      fitView();
      initialFitDoneRef.current = true;
    });
    return () => cancelAnimationFrame(raf);
  }, [fitView, layout.placements.size]);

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
    [commitGraph, selectedNodeId, tree.rootId],
  );

  const handleAddChild = useCallback(
    (parentId?: string) => insertBranchNode(parentId, addChildNodeToGraph),
    [insertBranchNode],
  );

  const handleAddSibling = useCallback(
    (referenceId?: string) => insertBranchNode(referenceId, addSiblingNodeToGraph),
    [insertBranchNode],
  );

  const openReaderWithAutoFit = useCallback(() => {
    setReaderOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1200) {
      setSidebarOpen(false);
      setCopilotOpen(false);
    }
  }, []);

  const openArticleInReader = useCallback(
    (slug: string) => {
      setRequestedReaderSource({ kind: ReaderSourceKind.ARTICLE, slug, seq: Date.now() });
      openReaderWithAutoFit();
    },
    [openReaderWithAutoFit],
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
    [commitGraph, selectedNodeId],
  );

  const handleUndo = useCallback(() => {
    const prevGraph = history.stepUndo(graph);
    if (!prevGraph) return;
    setGraph(prevGraph);
    scheduleSave(title, prevGraph);
  }, [graph, history, scheduleSave, title]);

  const handleRedo = useCallback(() => {
    const nextGraph = history.stepRedo(graph);
    if (!nextGraph) return;
    setGraph(nextGraph);
    scheduleSave(title, nextGraph);
  }, [graph, history, scheduleSave, title]);

  const tryHandleEscapeShortcut = useCallback(
    (e: KeyboardEvent): boolean => {
      if (e.key !== MindmapShortcutKey.ESCAPE && e.key !== KeyboardKey.ESCAPE) {
        return false;
      }
      if (linkFromId) {
        e.preventDefault();
        e.stopPropagation();
        setLinkFromId(null);
        return true;
      }
      if (editingNodeId) {
        e.preventDefault();
        e.stopPropagation();
        setEditingNodeId(null);
        return true;
      }
      if (recallSession.isStudyMode) {
        e.preventDefault();
        recallSession.exitStudyMode();
        return true;
      }
      return false;
    },
    [editingNodeId, linkFromId, recallSession],
  );

  const tryHandleHistoryShortcut = useCallback(
    (e: KeyboardEvent): boolean => {
      if (!(e.ctrlKey || e.metaKey)) return false;
      const lower = e.key.toLowerCase();
      if (lower === MindmapShortcutKey.UNDO) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return true;
      }
      if (lower === MindmapShortcutKey.REDO) {
        e.preventDefault();
        handleRedo();
        return true;
      }
      return false;
    },
    [handleRedo, handleUndo],
  );

  const tryHandleStudyShortcut = useCallback(
    (e: KeyboardEvent): boolean => {
      if (!recallSession.isStudyMode) return false;
      if (
        recallSession.phase === MindmapStudyPhase.THINKING &&
        (e.key === KeyboardKey.SPACE || e.key === MindmapShortcutKey.ENTER)
      ) {
        e.preventDefault();
        recallSession.revealCurrent();
        return true;
      }
      if (recallSession.phase === MindmapStudyPhase.REVEALED) {
        const ratingMap: Record<string, MindmapRecallRating | undefined> = {
          '1': MindmapRecallRating.FORGOT,
          '2': MindmapRecallRating.FUZZY,
          '3': MindmapRecallRating.REMEMBERED,
          '4': MindmapRecallRating.EASY,
        };
        const chosen = ratingMap[e.key];
        if (chosen) {
          e.preventDefault();
          recallSession.rateCurrent(chosen);
        }
      }
      return true;
    },
    [recallSession],
  );

  const tryHandleNodeEditShortcut = useCallback(
    (e: KeyboardEvent, nodeId: string) => {
      if (e.key === KeyboardKey.SPACE && (tree.childrenMap.get(nodeId)?.length ?? 0) > 0) {
        e.preventDefault();
        const current = tree.nodeMap.get(nodeId);
        commitGraph((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) =>
            n.id === nodeId ? { ...n, collapsed: !current?.collapsed } : n,
          ),
        }));
        return;
      }
      if (e.key === MindmapShortcutKey.TAB) {
        e.preventDefault();
        handleAddChild(nodeId);
        return;
      }
      if (e.key === MindmapShortcutKey.ENTER) {
        e.preventDefault();
        handleAddSibling();
        return;
      }
      const isDelete =
        e.key === MindmapShortcutKey.DELETE || e.key === MindmapShortcutKey.BACKSPACE;
      if (isDelete && nodeId !== tree.rootId) {
        e.preventDefault();
        handleDeleteNode(nodeId);
      }
    },
    [
      commitGraph,
      handleAddChild,
      handleAddSibling,
      handleDeleteNode,
      tree.childrenMap,
      tree.nodeMap,
      tree.rootId,
    ],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (tryHandleEscapeShortcut(e)) return;
      if (isEditableElement(e.target)) return;
      if (tryHandleStudyShortcut(e)) return;
      if (tryHandleHistoryShortcut(e)) return;
      if (!selectedNodeId) return;
      tryHandleNodeEditShortcut(e, selectedNodeId);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    selectedNodeId,
    tryHandleEscapeShortcut,
    tryHandleHistoryShortcut,
    tryHandleNodeEditShortcut,
    tryHandleStudyShortcut,
  ]);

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
    [commitGraph, graph.edges, linkFromId, recallSession],
  );

  const handleNodeDoubleClick = useCallback(
    (nodeId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (recallSession.isStudyMode) return;
      setEditingNodeId(nodeId);
    },
    [recallSession.isStudyMode],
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
    [scheduleSave, title],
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

  const handleToggleOutline = useCallback(() => {
    if (sidebarOpen && activeTab === MindmapInspectorTab.OUTLINE) {
      setSidebarOpen(false);
      return;
    }
    setCopilotOpen(false);
    setActiveTab(MindmapInspectorTab.OUTLINE);
    setSidebarOpen(true);
  }, [activeTab, sidebarOpen]);

  const handleDeleteCrossLink = useCallback(
    (edgeId: string) => {
      commitGraph((prev) => ({
        ...prev,
        edges: prev.edges.filter((e) => e.id !== edgeId),
      }));
    },
    [commitGraph],
  );

  const [isExportingPng, setIsExportingPng] = useState(false);

  const handleExportPng = useCallback(async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    try {
      const exported = await appToast.promise(
        exportMindmapToPngFile({
          title,
          periodLabel: initialMindmap.periodLabel,
          graph,
          tree,
          layout,
        }),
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
  }, [graph, initialMindmap.periodLabel, isExportingPng, layout, title, tree]);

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

  const selectedNode = selectedNodeId ? tree.nodeMap.get(selectedNodeId) ?? null : null;
  const attachedArticles = useMemo(() => collectUniqueAttachedArticles(graph.nodes), [graph.nodes]);

  return (
    <div
      ref={studioRef}
      data-fullscreen-studio="true"
      className="fixed inset-0 z-[70] flex h-[100dvh] flex-col bg-white text-slate-900"
    >
      <MindmapTopBar
        title={title}
        saveState={saveState}
        canUndo={history.canUndo && !recallSession.isStudyMode}
        canRedo={history.canRedo && !recallSession.isStudyMode}
        recallTriggerSlot={
          <button
            type="button"
            id="btn-mindmap-study-toggle"
            data-testid="btn-start-mindmap-study"
            onClick={() => {
              if (recallSession.isStudyMode) {
                recallSession.exitStudyMode();
                setTimeout(() => fitView(), 60);
              } else {
                setSidebarOpen(false);
                setReaderOpen(false);
                recallSession.startFullReview();
              }
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition cursor-pointer sm:px-3 ${
              recallSession.isStudyMode
                ? 'border-[#7A1F24] bg-[#7A1F24] text-white shadow-xs'
                : 'border-[#E6D5B8] bg-[#FDF9F2] text-[#7A1F24] hover:border-[#B8893F] hover:bg-[#FAF5E6]'
            }`}
          >
            <Sparkles size={13} className={recallSession.isStudyMode ? 'text-amber-200' : 'text-[#B8893F]'} />
            <span>{recallSession.isStudyMode ? 'Thoát ôn tập' : 'Ôn tập'}</span>
          </button>
        }
        readerOpen={readerOpen}
        sidebarOpen={sidebarOpen && !recallSession.isStudyMode}
        onBack={onBack}
        onTitleChange={(next) => {
          setTitle(next);
          scheduleSave(next, graph);
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleReader={() => {
          if (readerOpen) setReaderOpen(false);
          else openReaderWithAutoFit();
        }}
        onToggleSidebar={handleToggleSidebar}
        onPrint={() => window.print()}
        onExportPng={() => void handleExportPng()}
        isExportingPng={isExportingPng}
        onExportFlashcards={() => setExportFlashcardsConfig({})}
        onShareToCommunity={() => setShareOpen(true)}
      />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {readerOpen && (
          <MindmapReferenceDrawer
            requestedSource={requestedReaderSource}
            attachedArticles={attachedArticles}
            selectedNodeTitle={selectedNode?.title}
            onCreateBranchFromText={handleCreateBranchFromReader}
            onAppendToSelectedNote={handleAppendToSelectedNote}
            onClose={() => setReaderOpen(false)}
          />
        )}

        <div
          data-tour="mindmap-canvas-stage"
          className="relative flex-1 overflow-hidden"
        >
          <MindmapFlowStage
            activeGraph={activeGraph}
            tree={tree}
            layout={layout}
            structure={structure}
            direction={direction}
            theme={theme}
            canvasBg={canvasBg}
            showGrid={showGrid}
            toolMode={toolMode}
            selectedNodeId={selectedNodeId}
            editingNodeId={editingNodeId}
            linkFromId={linkFromId}
            dropTargetId={dropTargetId}
            isStudyMode={recallSession.isStudyMode}
            nodeMasks={recallSession.nodeMasks}
            registerNodeRef={registerNodeRef}
            onViewportZoomChange={setZoom}
            onDropTargetChange={setDropTargetId}
            onFreeNodeMove={handleFreeNodeMove}
            onMoveNode={handleMoveNode}
            onDeleteCrossLink={handleDeleteCrossLink}
            onNodeClick={handleNodeClick}
            onNodeDoubleClick={handleNodeDoubleClick}
            onChangeTitle={(nodeId, nextTitle) => updateNode(nodeId, { title: nextTitle })}
            onStopEditing={() => setEditingNodeId(null)}
            onAddChild={handleAddChild}
            onAddSibling={handleAddSibling}
            onDeleteNode={handleDeleteNode}
            onToggleCollapse={handleToggleCollapseNode}
            onChangeNote={(nodeId, note) => updateNode(nodeId, { note })}
            onOpenInspector={(nodeId, tab) => {
              setSelectedNodeId(nodeId);
              setActiveTab(tab);
              setCopilotOpen(false);
              setSidebarOpen(true);
            }}
            onToggleLink={(nodeId) => setLinkFromId((prev) => (prev === nodeId ? null : nodeId))}
            onOpenArticleInReader={openArticleInReader}
          />

          <MindmapLeftToolbar
            toolMode={toolMode}
            isFullscreen={isFullscreen}
            outlineOpen={sidebarOpen && activeTab === MindmapInspectorTab.OUTLINE && !recallSession.isStudyMode}
            zoom={zoom}
            onChangeToolMode={setToolMode}
            onToggleOutline={recallSession.isStudyMode ? undefined : handleToggleOutline}
            onFitView={fitView}
            onCenterRoot={() => tree.rootId && centerOnNode(tree.rootId)}
            onZoomIn={() => {
              void reactFlow.zoomIn({ duration: 180 });
            }}
            onZoomOut={() => {
              void reactFlow.zoomOut({ duration: 180 });
            }}
            onResetZoom={() => {
              void reactFlow.zoomTo(1, { duration: 180 });
            }}
            onToggleFullscreen={() => void toggleFullscreen()}
          />

          {!recallSession.isStudyMode && (
            <AiMindmapPromptModal
              open={copilotOpen}
              onOpenChange={handleSetCopilotOpen}
              initialPrompt={initialAiPrompt ?? undefined}
              structure={structure}
              existingGraph={graph}
              selectedNodeId={selectedNodeId}
              onApply={({ title: aiTitle, periodLabel: aiPeriod, preview }) => {
                const nextPeriod = aiPeriod || periodLabel;
                setTitle(aiTitle);
                if (aiPeriod) setPeriodLabel(aiPeriod);
                const nextGraph = {
                  ...preview.graph,
                  ...(preview.structure ? { structure: preview.structure } : {}),
                };
                history.recordSnapshot(graph);
                setGraph(nextGraph);
                scheduleSave(aiTitle, nextGraph, nextPeriod);
                setSelectedNodeId(selectedNodeId ?? preview.graph.nodes[0]?.id ?? null);
                setTimeout(() => fitView(), 80);
              }}
            />
          )}

          {linkFromId && (
            <div className="absolute top-3 left-1/2 z-30 flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2 rounded-full border border-blue-200 bg-white/95 px-3 py-1.5 shadow-lg backdrop-blur-sm sm:top-4 sm:gap-2.5 sm:px-4 sm:py-2 animate-in fade-in slide-in-from-top-2">
              <span className="flex h-2 w-2 shrink-0 rounded-full bg-blue-500 animate-ping" />
              <span className="truncate text-[11px] font-semibold text-slate-800 sm:text-xs">
                Đang chọn node đích để nối dây liên kết
              </span>
              <kbd className="hidden sm:inline-block rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                Esc
              </kbd>
              <button
                type="button"
                onClick={() => setLinkFromId(null)}
                className="ml-1 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                title="Hủy nối dây (Esc)"
              >
                <X size={14} />
              </button>
            </div>
          )}
        </div>

        {recallSession.isStudyMode ? (
          <MindmapGuidedStudySidebar
            context={recallSession.dockContext}
            onReveal={recallSession.revealCurrent}
            onRate={recallSession.rateCurrent}
            onRestartFull={recallSession.startFullReview}
            onStartWeak={recallSession.startWeakReview}
            onExportWeakFlashcards={() => {
              const weakNodes = recallSession.dockContext.weakNodes;
              const cleanTitle = title.trim() || 'Sơ đồ tư duy';
              setExportFlashcardsConfig({
                targetNodeIds: new Set(weakNodes.map((w) => w.node.id)),
                defaultDeckTitle: `Ôn nút yếu: ${cleanTitle}`,
                subtitle: `Đã lọc sẵn ${weakNodes.length} nhánh bạn chấm Quên / Khó.`,
              });
            }}
            onFocusNode={(nodeId) => centerOnNode(nodeId)}
            onExit={() => {
              recallSession.exitStudyMode();
              setTimeout(() => fitView(), 60);
            }}
          />
        ) : (
          sidebarOpen && (
            <MindmapStyleSidebar
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            structure={structure}
            direction={direction}
            mapTheme={theme.id}
            balancedBranches={balancedBranches}
            edgeStyle={edgeStyle}
            customBgColor={graph.customBgColor}
            showGrid={showGrid}
            selectedNode={selectedNode}
            graph={graph}
            tree={tree}
            onUpdateGraphMeta={(patch) => {
              const enteringFreeform =
                patch.structure === MindmapStructure.FREEFORM &&
                structure !== MindmapStructure.FREEFORM;
              commitGraph((prev) => ({
                ...prev,
                ...patch,
                ...(enteringFreeform
                  ? {
                      nodes: prev.nodes.map((n) => {
                        const placed = layout.placements.get(n.id);
                        return placed ? { ...n, x: placed.x, y: placed.y } : n;
                      }),
                    }
                  : {}),
              }));
              if (patch.structure || patch.direction) {
                setTimeout(() => fitView(), 60);
              }
            }}
            onUpdateNode={updateNode}
            onAddChild={handleAddChild}
            onDeleteNode={handleDeleteNode}
            onMoveNode={handleMoveNode}
            onToggleCollapseNode={handleToggleCollapseNode}
            onUpdateEdge={(edgeId, label) =>
              commitGraph((prev) => ({
                ...prev,
                edges: prev.edges.map((e) => (e.id === edgeId ? { ...e, label } : e)),
              }))
            }
            onDeleteEdge={(edgeId) =>
              commitGraph((prev) => ({
                ...prev,
                edges: prev.edges.filter((e) => e.id !== edgeId),
              }))
            }
            onSelectAndFocus={(id) => {
              setSelectedNodeId(id);
              centerOnNode(id);
            }}
            onOpenArticleInReader={openArticleInReader}
            onClose={() => setSidebarOpen(false)}
          />
          )
        )}
      </div>

      {shareOpen && (
        <ShareMindmapCommunityModal
          isOpen={shareOpen}
          mindmapTitle={title}
          periodLabel={periodLabel || null}
          graph={graph}
          tree={tree}
          layout={layout}
          onFlushSave={flushSaveNow}
          onClose={() => setShareOpen(false)}
        />
      )}

      {exportFlashcardsConfig && (
        <ExportMindmapFlashcardsModal
          isOpen
          mindmapTitle={title}
          graph={graph}
          tree={baseTree}
          targetNodeIds={exportFlashcardsConfig.targetNodeIds}
          defaultDeckTitle={exportFlashcardsConfig.defaultDeckTitle}
          subtitle={exportFlashcardsConfig.subtitle}
          onClose={() => setExportFlashcardsConfig(null)}
        />
      )}
    </div>
  );
}

export function MindmapCanvas(props: MindmapCanvasProps) {
  return (
    <ReactFlowProvider>
      <MindmapCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
