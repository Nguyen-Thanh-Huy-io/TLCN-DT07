import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { NodeChange, ReactFlowInstance } from '@xyflow/react';
import { APP_ROUTES, mindmapStudioRoute } from '@/constants/routes';
import { KeyboardKey } from '@/constants/enums';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { ReaderSourceKind } from '../constants/mindmap.constants';
import {
  applyFlowDimensionChanges,
  useFlowNodeDimensions,
  type FlowNodeDimensions,
} from './use-flow-node-dimensions';
import {
  ConceptCanvasApiService,
  SPATIAL_LAYOUT,
  collectExploredPrompts,
  convertSpatialNodesToMindmapPayload,
  downloadSpatialCanvasAsPng,
  removeSpatialSubtree,
  type SpatialCanvasNode,
  type SpatialMatchedArticle,
  type SpatialNodeVersion,
} from '../services/concept-canvas.service';
import {
  SpatialLayoutMode,
  applySpatialLayoutStrategy,
  computeNextSpatialPositionMeasured,
} from '../utils/spatial-layout.strategy';
import { MindmapApiService } from '../services/mindmap.service';
import {
  buildSpatialCanvasCacheKey,
  clearSpatialCanvasCache,
  extractMaxSpatialNodeSeq,
  loadOrMigrateSpatialCanvasCache,
  saveSpatialCanvasCache,
} from '../utils/spatial-canvas-cache.util';
import type {
  RequestedReaderSearch,
  RequestedReaderSource,
} from './useMindmapReferenceDrawer';

export const DEFAULT_DESKTOP_ZOOM = 0.88;
const DEFAULT_MOBILE_ZOOM = 0.72;
const NODE_CHANGE_POSITION = 'position';
const EDITABLE_INPUT_TAGS: ReadonlySet<string> = new Set(['INPUT', 'TEXTAREA']);
const FOCUS_SHORTCUT_KEY = 'f';

function toNodeVersion(
  res: Awaited<ReturnType<typeof ConceptCanvasApiService.explore>>,
): SpatialNodeVersion {
  return {
    periodLabel: res.periodLabel,
    entityLabel: res.entityLabel ?? null,
    relationLabel: res.relationLabel ?? null,
    relationNote: res.relationNote ?? null,
    text: res.text,
    prompts: res.prompts,
    imageUrl: res.imageUrl,
    engine: res.engine,
    matchedArticles: res.matchedArticles,
    matchedTimelineNodes: res.matchedTimelineNodes,
    webSources: res.webSources ?? [],
    webSearchQueries: res.webSearchQueries ?? [],
    ragCitations: res.ragCitations ?? [],
    animateText: true,
  };
}

function resolveParentContextTitle(
  nodes: readonly SpatialCanvasNode[],
  parentId: string | null,
): string | undefined {
  if (!parentId) return undefined;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const parent = byId.get(parentId);
  if (!parent) return undefined;

  let root = parent;
  let guard = 0;
  while (root.parentId && byId.has(root.parentId) && guard < 12) {
    root = byId.get(root.parentId)!;
    guard += 1;
  }
  return root.id === parent.id ? parent.prompt : `${root.prompt} → ${parent.prompt}`;
}

export interface UseSpatialConceptCanvasParams {
  initialQuery?: string;
  initialArticleSlug?: string;
  reactFlow: ReactFlowInstance;
}

export function useSpatialConceptCanvas({
  initialQuery,
  initialArticleSlug,
  reactFlow,
}: UseSpatialConceptCanvasParams) {
  const router = useRouter();
  const user = useAuthSession();

  const [nodes, setNodes] = useState<SpatialCanvasNode[]>([]);
  const { measuredMap, captureDimensionChanges } = useFlowNodeDimensions();
  const [zoom, setZoom] = useState<number>(DEFAULT_DESKTOP_ZOOM);
  const [quickPrompt, setQuickPrompt] = useState<string>('');
  const [useGoogleSearch, setUseGoogleSearch] = useState<boolean>(false);
  const [showSemLayer, setShowSemLayer] = useState<boolean>(true);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [savingMindmap, setSavingMindmap] = useState<boolean>(false);
  const [exportingPng, setExportingPng] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerNodeId, setDrawerNodeId] = useState<string | null>(null);
  const [requestedSource, setRequestedSource] = useState<RequestedReaderSource | null>(null);
  const [requestedSearch, setRequestedSearch] = useState<RequestedReaderSearch | null>(null);

  const seqRef = useRef<number>(0);
  const drawerSeqRef = useRef<number>(0);
  const nodesRef = useRef<SpatialCanvasNode[]>([]);
  const measuredMapRef = useRef<ReadonlyMap<string, FlowNodeDimensions>>(new Map());
  const isDraggingRef = useRef<boolean>(false);
  const googleSearchRef = useRef<boolean>(false);
  const bootTriggeredRef = useRef<boolean>(false);
  const hydratedCacheKeyRef = useRef<string | null>(null);
  const prevCacheUserIdRef = useRef<string | null | undefined>(undefined);
  const cacheUserId = user?.id ?? null;
  const cacheKey = buildSpatialCanvasCacheKey(cacheUserId);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.body.classList.toggle('ue-focus-mode-body', focusMode);
    return () => document.body.classList.remove('ue-focus-mode-body');
  }, [focusMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isTyping = Boolean(
        target && (EDITABLE_INPUT_TAGS.has(target.tagName) || target.isContentEditable),
      );
      if (event.key === KeyboardKey.ESCAPE && focusMode) {
        setFocusMode(false);
        return;
      }
      if (!isTyping && event.key.toLowerCase() === FOCUS_SHORTCUT_KEY && nodesRef.current.length > 0) {
        setFocusMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusMode]);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  useEffect(() => {
    measuredMapRef.current = measuredMap;
  }, [measuredMap]);

  useEffect(() => {
    googleSearchRef.current = useGoogleSearch;
  }, [useGoogleSearch]);

  useEffect(() => {
    if (!confirmReset) return undefined;
    const timer = window.setTimeout(() => setConfirmReset(false), 3200);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  const focusNodeCoords = useCallback(
    (worldX: number, worldY: number) => {
      const targetZoom =
        typeof window !== 'undefined' && window.innerWidth < 640
          ? DEFAULT_MOBILE_ZOOM
          : DEFAULT_DESKTOP_ZOOM;
      window.requestAnimationFrame(() => {
        void reactFlow.setCenter(
          worldX + SPATIAL_LAYOUT.CARD_WIDTH / 2,
          worldY + SPATIAL_LAYOUT.CARD_CENTER_Y_OFFSET,
          { zoom: targetZoom, duration: 350 },
        );
        setZoom(targetZoom);
      });
    },
    [reactFlow],
  );

  const spawnConceptNode = useCallback(
    async (
      prompt: string,
      options: {
        parentId: string | null;
        slotIndex?: number;
        articleSlug?: string;
        resetExisting?: boolean;
      },
    ) => {
      const cleanPrompt = prompt.trim();
      if (cleanPrompt.length < 2) return;

      setBannerError(null);
      seqRef.current += 1;
      const newId = `sc-node-${seqRef.current}`;
      const baseList = options.resetExisting ? [] : nodesRef.current;
      const parentNode = options.parentId
        ? (baseList.find((n) => n.id === options.parentId) ?? null)
        : null;
      const coords = computeNextSpatialPositionMeasured(
        baseList,
        parentNode,
        options.slotIndex ?? 1,
        measuredMapRef.current,
      );
      const placeholder: SpatialCanvasNode = {
        id: newId,
        parentId: options.parentId,
        prompt: cleanPrompt,
        x: coords.x,
        y: coords.y,
        loading: true,
        error: null,
        versions: [],
        versionIndex: 0,
      };
      setNodes((prev) => (options.resetExisting ? [placeholder] : [...prev, placeholder]));
      focusNodeCoords(coords.x, coords.y);

      try {
        const res = await ConceptCanvasApiService.explore({
          prompt: cleanPrompt,
          parentTitle: resolveParentContextTitle(baseList, options.parentId),
          articleSlug: options.articleSlug,
          excludePrompts: collectExploredPrompts(baseList),
          useGoogleSearch: googleSearchRef.current,
        });
        const version = toNodeVersion(res);
        setNodes((prev) =>
          prev.map((item) =>
            item.id === newId
              ? { ...item, loading: false, error: null, versions: [version], versionIndex: 0 }
              : item,
          ),
        );
      } catch (err) {
        const msg = extractErrorMessage(err, 'Không thể kết nối máy chủ phân tích khái niệm.');
        setNodes((prev) =>
          prev.map((item) => (item.id === newId ? { ...item, loading: false, error: msg } : item)),
        );
      }
    },
    [focusNodeCoords],
  );

  const handleRegenerate = useCallback(async (nodeId: string) => {
    const target = nodesRef.current.find((n) => n.id === nodeId);
    if (!target) return;
    const parentContext = resolveParentContextTitle(nodesRef.current, target.parentId);
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, loading: true, error: null } : n)));

    try {
      const res = await ConceptCanvasApiService.explore({
        prompt: target.prompt,
        parentTitle: parentContext,
        excludePrompts: collectExploredPrompts(nodesRef.current),
        useGoogleSearch: googleSearchRef.current,
      });
      const version = toNodeVersion(res);
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== nodeId) return n;
          const nextVersions = [...n.versions.map((v) => ({ ...v, animateText: false })), version];
          return { ...n, loading: false, error: null, versions: nextVersions, versionIndex: nextVersions.length - 1 };
        }),
      );
    } catch (err) {
      const msg = extractErrorMessage(err, 'Không thể làm mới nhánh khái niệm này.');
      setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, loading: false, error: msg } : n)));
    }
  }, []);

  const handleOpenArticleInDrawer = useCallback((nodeId: string, art: SpatialMatchedArticle) => {
    drawerSeqRef.current += 1;
    setDrawerNodeId(nodeId);
    setDrawerOpen(true);
    setRequestedSearch(null);
    setRequestedSource({ kind: ReaderSourceKind.ARTICLE, slug: art.slug, seq: drawerSeqRef.current });
  }, []);

  const handleSearchConceptInDrawer = useCallback((nodeId: string, conceptQuery: string) => {
    drawerSeqRef.current += 1;
    setDrawerNodeId(nodeId);
    setDrawerOpen(true);
    setRequestedSource(null);
    setRequestedSearch({ query: conceptQuery, seq: drawerSeqRef.current });
  }, []);

  const handleSaveAndOpenStudio = useCallback(async () => {
    if (!user) {
      router.push(APP_ROUTES.LOGIN);
      return;
    }
    if (!nodesRef.current.some((n) => n.versions.length > 0)) return;
    setSavingMindmap(true);
    setBannerError(null);
    try {
      const created = await MindmapApiService.create(convertSpatialNodesToMindmapPayload(nodesRef.current));
      router.push(mindmapStudioRoute(created.id));
    } catch (err) {
      setBannerError(extractErrorMessage(err, 'Không thể lưu sang Mindmap Studio lúc này.'));
    } finally {
      setSavingMindmap(false);
    }
  }, [router, user]);

  const handleExportPng = useCallback(async () => {
    if (!nodesRef.current.some((n) => n.versions.length > 0)) return;
    setExportingPng(true);
    setBannerError(null);
    try {
      await downloadSpatialCanvasAsPng(nodesRef.current);
    } catch (err) {
      setBannerError(extractErrorMessage(err, 'Không thể xuất ảnh PNG lúc này.'));
    } finally {
      setExportingPng(false);
    }
  }, []);

  const handleBranchPrompt = useCallback(
    (parentId: string, prompt: string, slotIdx: number) => {
      void spawnConceptNode(prompt, { parentId, slotIndex: slotIdx });
    },
    [spawnConceptNode],
  );

  const handleSwitchVersion = useCallback((nodeId: string, nextIdx: number) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId && nextIdx >= 0 && nextIdx < n.versions.length
          ? { ...n, versions: n.versions.map((v) => ({ ...v, animateText: false })), versionIndex: nextIdx }
          : n,
      ),
    );
  }, []);

  const handleDeleteSubtree = useCallback((id: string) => {
    setNodes((prev) => removeSpatialSubtree(prev, id));
  }, []);

  const handleToggleCollapseNode = useCallback((nodeId: string) => {
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, collapsed: !n.collapsed } : n)));
  }, []);

  const handleToggleCollapseAll = useCallback(() => {
    setNodes((prev) => {
      const shouldExpand = prev.length > 0 && prev.every((n) => Boolean(n.collapsed));
      return prev.map((n) => ({ ...n, collapsed: !shouldExpand }));
    });
  }, []);

  const handleAutoLayout = useCallback(() => {
    setNodes((prev) =>
      applySpatialLayoutStrategy(SpatialLayoutMode.DAGRE_TREE, prev, measuredMapRef.current),
    );
    window.requestAnimationFrame(() => {
      void reactFlow.fitView({ padding: 0.22, duration: 320 });
    });
  }, [reactFlow]);

  const handleFlowNodesChange = useCallback(
    (changes: Iterable<NodeChange>) => {
      const nextMeasured = applyFlowDimensionChanges(measuredMapRef.current, changes);
      if (nextMeasured !== measuredMapRef.current) {
        measuredMapRef.current = nextMeasured;
        captureDimensionChanges(changes);
        if (!isDraggingRef.current) {
          setNodes((prev) =>
            applySpatialLayoutStrategy(SpatialLayoutMode.INCREMENTAL_REPULSION, prev, nextMeasured),
          );
        }
      }
      const movedMap = new Map<string, { x: number; y: number }>();
      for (const change of changes) {
        if (change.type === NODE_CHANGE_POSITION && change.position) {
          movedMap.set(change.id, { x: Math.round(change.position.x), y: Math.round(change.position.y) });
        }
      }
      if (movedMap.size === 0) return;
      setNodes((prev) =>
        prev.map((item) => {
          const nextPos = movedMap.get(item.id);
          return nextPos ? { ...item, x: nextPos.x, y: nextPos.y } : item;
        }),
      );
    },
    [captureDimensionChanges],
  );

  const handleSubmitNewRoot = useCallback(() => {
    if (quickPrompt.trim().length < 2) return;
    setConfirmReset(false);
    void spawnConceptNode(quickPrompt, { parentId: null, resetExisting: true });
    setQuickPrompt('');
  }, [quickPrompt, spawnConceptNode]);

  const handleResetCanvasClick = useCallback(() => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    clearSpatialCanvasCache(cacheUserId);
    setNodes([]);
    setDrawerOpen(false);
    setBannerError(null);
  }, [cacheUserId, confirmReset]);

  const handleZoomOut = useCallback(() => void reactFlow.zoomOut({ duration: 180 }), [reactFlow]);
  const handleZoomIn = useCallback(() => void reactFlow.zoomIn({ duration: 180 }), [reactFlow]);
  const handleResetView = useCallback(() => void reactFlow.fitView({ padding: 0.28, duration: 300 }), [reactFlow]);
  const setDragging = useCallback((dragging: boolean) => {
    isDraggingRef.current = dragging;
  }, []);

  useEffect(() => {
    const seed = initialQuery?.trim();
    if (!seed || bootTriggeredRef.current) return;
    bootTriggeredRef.current = true;
    hydratedCacheKeyRef.current = cacheKey;
    void Promise.resolve().then(() =>
      spawnConceptNode(seed, { parentId: null, articleSlug: initialArticleSlug, resetExisting: true }),
    );
  }, [cacheKey, initialArticleSlug, initialQuery, spawnConceptNode]);

  useEffect(() => {
    if (user === undefined || initialQuery?.trim()) return;
    if (hydratedCacheKeyRef.current === cacheKey) return;
    const prevUserId = prevCacheUserIdRef.current;
    prevCacheUserIdRef.current = cacheUserId;
    hydratedCacheKeyRef.current = cacheKey;

    const cached = loadOrMigrateSpatialCanvasCache(cacheUserId);
    void Promise.resolve().then(() => {
      if (cached) {
        if (nodesRef.current.length > 0 && bootTriggeredRef.current) return;
        seqRef.current = Math.max(seqRef.current, extractMaxSpatialNodeSeq(cached.nodes));
        setNodes(cached.nodes);
        setUseGoogleSearch(cached.useGoogleSearch);
        setShowSemLayer(cached.showSemLayer);
        window.requestAnimationFrame(() => void reactFlow.fitView({ padding: 0.24, duration: 250 }));
        return;
      }
      if (prevUserId && !cacheUserId) {
        setNodes([]);
        setFocusMode(false);
      }
    });
  }, [cacheKey, cacheUserId, initialQuery, reactFlow, user]);

  useEffect(() => {
    if (hydratedCacheKeyRef.current !== cacheKey && nodes.length === 0) return;
    saveSpatialCanvasCache({ nodes, useGoogleSearch, showSemLayer }, cacheUserId);
  }, [cacheKey, cacheUserId, nodes, showSemLayer, useGoogleSearch]);

  return {
    user, nodes, measuredMap, zoom, setZoom, quickPrompt, setQuickPrompt,
    useGoogleSearch, setUseGoogleSearch, showSemLayer, setShowSemLayer,
    focusMode, setFocusMode, savingMindmap, exportingPng, confirmReset,
    bannerError, drawerOpen, setDrawerOpen, drawerNodeId, requestedSource,
    requestedSearch, spawnConceptNode, handleRegenerate,
    handleOpenArticleInDrawer, handleSearchConceptInDrawer,
    handleSaveAndOpenStudio, handleExportPng, handleBranchPrompt,
    handleSwitchVersion, handleDeleteSubtree, handleToggleCollapseNode,
    handleToggleCollapseAll, handleAutoLayout, handleFlowNodesChange,
    handleSubmitNewRoot, handleResetCanvasClick, handleZoomOut,
    handleZoomIn, handleResetView, setDragging,
  };
}
