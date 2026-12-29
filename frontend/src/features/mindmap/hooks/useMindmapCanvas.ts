'use client';

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReactFlow } from '@xyflow/react';
import {
  MINDMAP_CANVAS,
  MindmapEdgeStyle,
  MindmapInspectorTab,
  MindmapStructure,
  MindmapToolMode,
  ReaderSourceKind,
  resolveEffectiveDirection,
} from '../constants/mindmap.constants';
import { useMeasuredNodeSizes } from './use-measured-node-sizes';
import { useMindmapHistory } from './use-mindmap-history';
import { useMindmapRecallSession } from './use-mindmap-recall-session';
import { useMindmapCanvasActions, type LatestCanvasSnapshot } from './useMindmapCanvasActions';
import {
  MindmapApiService,
  type MindmapArticleRef,
  type MindmapDetail,
  type MindmapGraph,
  type MindmapNode,
} from '../services/mindmap.service';
import { computeMindmapLayout } from '../utils/mindmap-layout.strategy';
import {
  buildMindmapTree,
  resolveEffectiveStructure,
  resolveEffectiveTheme,
} from '../utils/mindmap-tree.util';
import { nodeArticlesOf } from '../components/MindmapNodeCard';
import type { RequestedReaderSource } from '../components/MindmapReferenceDrawer';
import { MindmapSaveState } from '../components/MindmapTopBar';

export const FIT_VIEW_PADDING = 0.16;
export const FIT_VIEW_MAX_ZOOM = 1;
export const FIT_VIEW_DURATION_MS = 260;
export const FIT_VIEW_SETTLE_MS = 140;

function collectUniqueAttachedArticles(nodes: MindmapNode[]): MindmapArticleRef[] {
  const seen = new Map<string, MindmapArticleRef>();
  for (const node of nodes) {
    for (const art of nodeArticlesOf(node)) {
      if (!seen.has(art.id)) seen.set(art.id, art);
    }
  }
  return Array.from(seen.values());
}

export interface ExportFlashcardsConfig {
  targetNodeIds?: ReadonlySet<string>;
  defaultDeckTitle?: string;
  subtitle?: string;
}

interface UseMindmapCanvasParams {
  initialMindmap: MindmapDetail;
  initialAiPrompt: string | null;
  studioRef: React.RefObject<HTMLDivElement | null>;
}

export function useMindmapCanvas({
  initialMindmap,
  initialAiPrompt,
  studioRef,
}: UseMindmapCanvasParams) {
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
  const [exportFlashcardsConfig, setExportFlashcardsConfig] =
    useState<ExportFlashcardsConfig | null>(null);
  const prevSidebarOpenRef = useRef<boolean>(false);

  const [readerOpen, setReaderOpen] = useState(false);
  const [requestedReaderSource, setRequestedReaderSource] =
    useState<RequestedReaderSource | null>(null);
  const [activeTab, setActiveTab] = useState<MindmapInspectorTab>(MindmapInspectorTab.STYLE);
  const [toolMode, setToolMode] = useState<MindmapToolMode>(MindmapToolMode.POINTER);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [isExportingPng, setIsExportingPng] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fitRafRef = useRef<number | null>(null);
  const userMovedViewportRef = useRef(false);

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
      if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
      if (fitRafRef.current !== null) cancelAnimationFrame(fitRafRef.current);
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
    void reactFlow.fitView({
      padding: FIT_VIEW_PADDING,
      maxZoom: FIT_VIEW_MAX_ZOOM,
      duration: FIT_VIEW_DURATION_MS,
    });
  }, [reactFlow]);

  const scheduleFitView = useCallback(() => {
    if (fitTimerRef.current) clearTimeout(fitTimerRef.current);
    if (fitRafRef.current !== null) cancelAnimationFrame(fitRafRef.current);
    fitTimerRef.current = setTimeout(() => {
      fitRafRef.current = requestAnimationFrame(() => {
        fitRafRef.current = null;
        fitView();
      });
    }, FIT_VIEW_SETTLE_MS);
  }, [fitView]);

  const handleUserViewportInteraction = useCallback(() => {
    userMovedViewportRef.current = true;
    if (fitTimerRef.current) {
      clearTimeout(fitTimerRef.current);
      fitTimerRef.current = null;
    }
  }, []);

  const latestCanvasRef = useRef<LatestCanvasSnapshot>({
    graph,
    title,
    periodLabel,
    layout,
    selectedNodeId,
  });
  useEffect(() => {
    latestCanvasRef.current = { graph, title, periodLabel, layout, selectedNodeId };
  }, [graph, title, periodLabel, layout, selectedNodeId]);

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
    if (userMovedViewportRef.current || layout.placements.size === 0) return;
    scheduleFitView();
  }, [layout.placements.size, scheduleFitView, sizes]);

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

  const handleToggleOutline = useCallback(() => {
    if (sidebarOpen && activeTab === MindmapInspectorTab.OUTLINE) {
      setSidebarOpen(false);
      return;
    }
    setCopilotOpen(false);
    setActiveTab(MindmapInspectorTab.OUTLINE);
    setSidebarOpen(true);
  }, [activeTab, sidebarOpen]);

  const handleUpdateGraphMeta = useCallback(
    (patch: Partial<MindmapGraph>) => {
      const nextStructure = patch.structure ?? structure;
      const enteringFreeform =
        patch.structure === MindmapStructure.FREEFORM &&
        structure !== MindmapStructure.FREEFORM;
      const shouldRelayout = Boolean(
        patch.structure || patch.direction || patch.balancedBranches !== undefined,
      );
      commitGraph((prev) => ({
        ...prev,
        ...patch,
        ...(nextStructure !== MindmapStructure.FREEFORM ? { positionsLocked: false } : {}),
        ...(enteringFreeform
          ? {
              nodes: prev.nodes.map((n) => {
                const placed = layout.placements.get(n.id);
                return placed ? { ...n, x: placed.x, y: placed.y } : n;
              }),
            }
          : {}),
      }));
      if (shouldRelayout) {
        userMovedViewportRef.current = false;
        scheduleFitView();
      }
    },
    [commitGraph, layout.placements, scheduleFitView, structure],
  );

  const actions = useMindmapCanvasActions({
    studioRef,
    latestCanvasRef,
    userMovedViewportRef,
    initialPeriodLabel: initialMindmap.periodLabel,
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
  });

  const selectedNode = selectedNodeId ? tree.nodeMap.get(selectedNodeId) ?? null : null;
  const attachedArticles = useMemo(() => collectUniqueAttachedArticles(graph.nodes), [graph.nodes]);

  return {
    reactFlow,
    title,
    setTitle,
    periodLabel,
    graph,
    activeGraph,
    baseTree,
    tree,
    layout,
    structure,
    direction,
    theme,
    balancedBranches,
    edgeStyle,
    showGrid,
    canvasBg,
    selectedNodeId,
    setSelectedNodeId,
    selectedNode,
    editingNodeId,
    setEditingNodeId,
    linkFromId,
    setLinkFromId,
    dropTargetId,
    setDropTargetId,
    saveState,
    sidebarOpen,
    setSidebarOpen,
    copilotOpen,
    exportFlashcardsConfig,
    setExportFlashcardsConfig,
    readerOpen,
    setReaderOpen,
    requestedReaderSource,
    activeTab,
    setActiveTab,
    toolMode,
    setToolMode,
    isFullscreen,
    shareOpen,
    setShareOpen,
    zoom,
    setZoom,
    isExportingPng,
    history,
    recallSession,
    registerNodeRef,
    attachedArticles,
    scheduleSave,
    flushSaveNow,
    commitGraph,
    fitView,
    centerOnNode,
    handleUserViewportInteraction,
    handleSetCopilotOpen,
    handleToggleSidebar,
    handleToggleOutline,
    handleUpdateGraphMeta,
    openReaderWithAutoFit,
    openArticleInReader,
    ...actions,
  };
}
