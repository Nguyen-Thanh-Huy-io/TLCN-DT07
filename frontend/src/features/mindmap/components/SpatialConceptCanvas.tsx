'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Background,
  BackgroundVariant,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type EdgeTypes,
  type Node,
  type NodeProps,
  type NodeTypes,
  type OnNodesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { APP_ROUTES, mindmapStudioRoute } from '@/constants/routes';
import { extractErrorMessage } from '@/services/api';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { ReaderSourceKind } from '../constants/mindmap.constants';
import {
  applyFlowDimensionChanges,
  useFlowNodeDimensions,
  type FlowNodeDimensions,
} from '../hooks/use-flow-node-dimensions';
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
import { MindmapApiService, type MindmapArticleRef } from '../services/mindmap.service';
import {
  DrawerSide,
  MindmapReferenceDrawer,
  type RequestedReaderSearch,
  type RequestedReaderSource,
} from './MindmapReferenceDrawer';
import {
  SpatialCanvasToolbar,
  SpatialDiscoveryHero,
  type SpatialCategorySeedGroup,
  type SpatialSeedSuggestion,
} from './SpatialCanvasParts';
import {
  SPATIAL_DRAG_HANDLE_CLASS,
  SpatialNodeCard,
  type SpatialNodeCardProps,
} from './SpatialNodeCard';
import { SpatialRelationEdge } from './SpatialRelationEdge';
import {
  SPATIAL_RELATION_EDGE_TYPE,
  buildSpatialEdgeConfig,
  resolveSemTone,
} from '../utils/concept-sem.strategy';
import {
  buildSpatialCanvasCacheKey,
  clearSpatialCanvasCache,
  extractMaxSpatialNodeSeq,
  loadSpatialCanvasCache,
  saveSpatialCanvasCache,
} from '../utils/spatial-canvas-cache.util';

const SPATIAL_NODE_TYPE = 'spatialConcept';
const DEFAULT_DESKTOP_ZOOM = 0.88;
const DEFAULT_MOBILE_ZOOM = 0.72;
const NODE_ROOT_COLOR = '#7A1F24';
const NODE_BRANCH_COLOR = '#8A6828';
const NODE_CHANGE_POSITION = 'position';

type SpatialFlowNodeData = Omit<SpatialNodeCardProps, 'node'> & {
  spatialNode: SpatialCanvasNode;
};

type SpatialFlowNode = Node<SpatialFlowNodeData, typeof SPATIAL_NODE_TYPE>;

function SpatialFlowNodeRenderer({ data }: NodeProps<SpatialFlowNode>) {
  return (
    <SpatialNodeCard
      index={data.index}
      node={data.spatialNode}
      canDelete={data.canDelete}
      showSemLayer={data.showSemLayer}
      onToggleCollapse={data.onToggleCollapse}
      onBranchPrompt={data.onBranchPrompt}
      onRegenerate={data.onRegenerate}
      onSwitchVersion={data.onSwitchVersion}
      onDeleteSubtree={data.onDeleteSubtree}
      onOpenArticleInDrawer={data.onOpenArticleInDrawer}
      onSearchConceptInDrawer={data.onSearchConceptInDrawer}
    />
  );
}

const NODE_TYPES: NodeTypes = {
  [SPATIAL_NODE_TYPE]: SpatialFlowNodeRenderer,
};

const EDGE_TYPES: EdgeTypes = {
  [SPATIAL_RELATION_EDGE_TYPE]: SpatialRelationEdge,
};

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

export interface SpatialConceptCanvasProps {
  initialQuery?: string;
  initialArticleSlug?: string;
  topicSeeds: readonly SpatialSeedSuggestion[];
  categoryGroups: readonly SpatialCategorySeedGroup[];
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

  if (root.id === parent.id) return parent.prompt;
  return `${root.prompt} → ${parent.prompt}`;
}

function SpatialConceptCanvasInner({
  initialQuery,
  initialArticleSlug,
  topicSeeds,
  categoryGroups,
}: SpatialConceptCanvasProps) {
  const router = useRouter();
  const user = useAuthSession();
  const reactFlow = useReactFlow();

  const [nodes, setNodes] = useState<SpatialCanvasNode[]>([]);
  const { measuredMap, captureDimensionChanges } = useFlowNodeDimensions();
  const [zoom, setZoom] = useState<number>(DEFAULT_DESKTOP_ZOOM);
  const [quickPrompt, setQuickPrompt] = useState<string>('');
  const [useGoogleSearch, setUseGoogleSearch] = useState<boolean>(false);
  const [showSemLayer, setShowSemLayer] = useState<boolean>(true);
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
  const cacheUserId = user?.id ?? null;
  const cacheKey = buildSpatialCanvasCacheKey(cacheUserId);
  const hydratedCacheKeyRef = useRef<string | null>(null);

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
          const quietHistory = n.versions.map((v) => ({ ...v, animateText: false }));
          const nextVersions = [...quietHistory, version];
          return {
            ...n,
            loading: false,
            error: null,
            versions: nextVersions,
            versionIndex: nextVersions.length - 1,
          };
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
    setRequestedSource({
      kind: ReaderSourceKind.ARTICLE,
      slug: art.slug,
      seq: drawerSeqRef.current,
    });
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
      const payload = convertSpatialNodesToMindmapPayload(nodesRef.current);
      const created = await MindmapApiService.create(payload);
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
          ? {
              ...n,
              versions: n.versions.map((v) => ({ ...v, animateText: false })),
              versionIndex: nextIdx,
            }
          : n,
      ),
    );
  }, []);

  const handleDeleteSubtree = useCallback((id: string) => {
    setNodes((prev) => removeSpatialSubtree(prev, id));
  }, []);

  const handleToggleCollapseNode = useCallback((nodeId: string) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, collapsed: !n.collapsed } : n)),
    );
  }, []);

  const handleToggleCollapseAll = useCallback(() => {
    setNodes((prev) => {
      const shouldExpand = prev.length > 0 && prev.every((n) => Boolean(n.collapsed));
      return prev.map((n) => ({ ...n, collapsed: !shouldExpand }));
    });
  }, []);

  const handleAutoLayout = useCallback(() => {
    setNodes((prev) =>
      applySpatialLayoutStrategy(
        SpatialLayoutMode.DAGRE_TREE,
        prev,
        measuredMapRef.current,
      ),
    );
    window.requestAnimationFrame(() => {
      void reactFlow.fitView({ padding: 0.22, duration: 320 });
    });
  }, [reactFlow]);

  const handleFlowNodesChange = useCallback<OnNodesChange<SpatialFlowNode>>(
    (changes) => {
      const nextMeasured = applyFlowDimensionChanges(measuredMapRef.current, changes);
      if (nextMeasured !== measuredMapRef.current) {
        measuredMapRef.current = nextMeasured;
        captureDimensionChanges(changes);
        if (!isDraggingRef.current) {
          setNodes((prev) =>
            applySpatialLayoutStrategy(
              SpatialLayoutMode.INCREMENTAL_REPULSION,
              prev,
              nextMeasured,
            ),
          );
        }
      }

      const movedMap = new Map<string, { x: number; y: number }>();
      for (const change of changes) {
        if (change.type === NODE_CHANGE_POSITION && change.position) {
          movedMap.set(change.id, {
            x: Math.round(change.position.x),
            y: Math.round(change.position.y),
          });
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

  useEffect(() => {
    const seed = initialQuery?.trim();
    if (!seed || bootTriggeredRef.current) return;
    bootTriggeredRef.current = true;
    hydratedCacheKeyRef.current = cacheKey;
    void Promise.resolve().then(() =>
      spawnConceptNode(seed, {
        parentId: null,
        articleSlug: initialArticleSlug,
        resetExisting: true,
      }),
    );
  }, [cacheKey, initialArticleSlug, initialQuery, spawnConceptNode]);

  useEffect(() => {
    if (user === undefined || initialQuery?.trim()) return;
    if (hydratedCacheKeyRef.current === cacheKey) return;
    hydratedCacheKeyRef.current = cacheKey;

    const cached = loadSpatialCanvasCache(cacheUserId);
    if (!cached) return;

    void Promise.resolve().then(() => {
      if (nodesRef.current.length > 0 && bootTriggeredRef.current) return;
      seqRef.current = Math.max(seqRef.current, extractMaxSpatialNodeSeq(cached.nodes));
      setNodes(cached.nodes);
      setUseGoogleSearch(cached.useGoogleSearch);
      setShowSemLayer(cached.showSemLayer);
      window.requestAnimationFrame(() => {
        void reactFlow.fitView({ padding: 0.24, duration: 250 });
      });
    });
  }, [cacheKey, cacheUserId, initialQuery, reactFlow, user]);

  useEffect(() => {
    if (hydratedCacheKeyRef.current !== cacheKey && nodes.length === 0) return;
    saveSpatialCanvasCache({ nodes, useGoogleSearch, showSemLayer }, cacheUserId);
  }, [cacheKey, cacheUserId, nodes, showSemLayer, useGoogleSearch]);

  const flowNodes = useMemo<SpatialFlowNode[]>(
    () =>
      nodes.map((node, index) => {
        const measured = measuredMap.get(node.id);
        return {
          id: node.id,
          type: SPATIAL_NODE_TYPE,
          position: { x: node.x, y: node.y },
          initialWidth: SPATIAL_LAYOUT.CARD_WIDTH,
          initialHeight: SPATIAL_LAYOUT.CARD_CENTER_Y_OFFSET * 2,
          ...(measured ? { measured } : {}),
          dragHandle: `.${SPATIAL_DRAG_HANDLE_CLASS}`,
          data: {
            index,
            spatialNode: node,
            canDelete: nodes.length > 1,
            showSemLayer,
            onToggleCollapse: handleToggleCollapseNode,
            onBranchPrompt: handleBranchPrompt,
            onRegenerate: (id: string) => void handleRegenerate(id),
            onSwitchVersion: handleSwitchVersion,
            onDeleteSubtree: handleDeleteSubtree,
            onOpenArticleInDrawer: handleOpenArticleInDrawer,
            onSearchConceptInDrawer: handleSearchConceptInDrawer,
          },
        };
      }),
    [
      handleBranchPrompt,
      handleDeleteSubtree,
      handleOpenArticleInDrawer,
      handleRegenerate,
      handleSearchConceptInDrawer,
      handleSwitchVersion,
      handleToggleCollapseNode,
      measuredMap,
      nodes,
      showSemLayer,
    ],
  );

  const flowEdges = useMemo<Edge[]>(() => {
    const titleById = new Map(nodes.map((n) => [n.id, n.prompt]));
    return nodes
      .filter((child) => Boolean(child.parentId))
      .map((child) =>
        buildSpatialEdgeConfig(
          child,
          titleById.get(child.parentId as string) ?? '',
          showSemLayer,
        ),
      );
  }, [nodes, showSemLayer]);

  const attachedArticles = useMemo<MindmapArticleRef[]>(() => {
    const map = new Map<string, MindmapArticleRef>();
    for (const node of nodes) {
      const active = node.versions[node.versionIndex];
      for (const art of active?.matchedArticles ?? []) {
        map.set(art.id, {
          id: art.id,
          slug: art.slug,
          title: art.title,
          coverImageUrl: art.coverImageUrl,
        });
      }
    }
    return Array.from(map.values());
  }, [nodes]);

  const activeDrawerNode = nodes.find((n) => n.id === drawerNodeId) ?? nodes[0];
  const hasReadyNodes = nodes.some((n) => n.versions.length > 0);
  const allCollapsed = nodes.length > 0 && nodes.every((n) => Boolean(n.collapsed));

  return (
    <section
      className={`relative flex w-full overflow-hidden bg-[#F5EEDC] ${
        nodes.length > 0 ? 'h-[calc(100vh-76px)] min-h-[560px]' : 'min-h-[calc(100vh-76px)]'
      }`}
    >
      <div
        data-tour="explore-canvas"
        className="relative h-full min-h-[inherit] min-w-0 flex-1 overflow-hidden"
      >
        {nodes.length > 0 && (
          <SpatialCanvasToolbar
            drawerOpen={drawerOpen}
            quickPrompt={quickPrompt}
            useGoogleSearch={useGoogleSearch}
            showSemLayer={showSemLayer}
            allCollapsed={allCollapsed}
            zoom={zoom}
            hasReadyNodes={hasReadyNodes}
            exportingPng={exportingPng}
            savingMindmap={savingMindmap}
            isLoggedIn={Boolean(user)}
            confirmReset={confirmReset}
            onQuickPromptChange={setQuickPrompt}
            onSubmitNewRoot={() => {
              if (quickPrompt.trim().length >= 2) {
                setConfirmReset(false);
                void spawnConceptNode(quickPrompt, { parentId: null, resetExisting: true });
                setQuickPrompt('');
              }
            }}
            onToggleGoogleSearch={setUseGoogleSearch}
            onToggleSemLayer={() => setShowSemLayer((v) => !v)}
            onToggleCollapseAll={handleToggleCollapseAll}
            onAutoLayout={handleAutoLayout}
            onToggleDrawer={() => setDrawerOpen((v) => !v)}
            onZoomOut={() => {
              void reactFlow.zoomOut({ duration: 180 });
            }}
            onZoomIn={() => {
              void reactFlow.zoomIn({ duration: 180 });
            }}
            onResetView={() => {
              void reactFlow.fitView({ padding: 0.28, duration: 300 });
            }}
            onExportPng={() => void handleExportPng()}
            onSaveStudio={() => void handleSaveAndOpenStudio()}
            onResetCanvasClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              setConfirmReset(false);
              clearSpatialCanvasCache(cacheUserId);
              setNodes([]);
              setDrawerOpen(false);
              setBannerError(null);
            }}
          />
        )}

        {bannerError && (
          <div className="absolute top-20 left-1/2 z-40 -translate-x-1/2 rounded-lg border-2 border-[#1A120B] bg-[#FDF1F2] px-4 py-2 text-xs font-bold text-[#7A1F24] shadow-[3px_3px_0px_#1A120B]">
            {bannerError}
          </div>
        )}

        {nodes.length === 0 ? (
          <div
            style={{
              backgroundImage: 'radial-gradient(rgba(26, 18, 11, 0.22) 1.25px, transparent 1.25px)',
              backgroundSize: '24px 24px',
            }}
            className="min-h-[inherit] w-full"
          >
            <SpatialDiscoveryHero
              topicSeeds={topicSeeds}
              categoryGroups={categoryGroups}
              useGoogleSearch={useGoogleSearch}
              onToggleGoogleSearch={setUseGoogleSearch}
              onStartExplore={(prompt, articleSlug) =>
                void spawnConceptNode(prompt, { parentId: null, articleSlug, resetExisting: true })
              }
            />
          </div>
        ) : (
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            onNodesChange={handleFlowNodesChange}
            onNodeDragStart={() => {
              isDraggingRef.current = true;
            }}
            onNodeDragStop={() => {
              isDraggingRef.current = false;
            }}
            onMoveEnd={(_event, viewportState) => setZoom(viewportState.zoom)}
            minZoom={SPATIAL_LAYOUT.MIN_ZOOM}
            maxZoom={SPATIAL_LAYOUT.MAX_ZOOM}
            defaultViewport={{ x: 48, y: 112, zoom: DEFAULT_DESKTOP_ZOOM }}
            proOptions={{ hideAttribution: true }}
            nodesDraggable
            nodesConnectable={false}
            elementsSelectable={false}
            style={{ backgroundColor: '#F5EEDC' }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={24}
              size={1.4}
              bgColor="#F5EEDC"
              color="rgba(26, 18, 11, 0.22)"
            />
            <Panel
              position="bottom-left"
              data-testid="spatial-minimap"
              className="hidden md:block"
            >
              <MiniMap
                pannable
                zoomable
                nodeColor={(n) => {
                  const sNode = (n.data as SpatialFlowNodeData | undefined)?.spatialNode;
                  if (showSemLayer && sNode) {
                    const active = sNode.versions[sNode.versionIndex];
                    const semTone = resolveSemTone(active?.entityLabel);
                    if (semTone) return semTone.minimapColor;
                  }
                  return sNode?.parentId ? NODE_BRANCH_COLOR : NODE_ROOT_COLOR;
                }}
                maskColor="rgba(26, 18, 11, 0.08)"
                style={{
                  position: 'static',
                  margin: 0,
                  backgroundColor: '#FFFBEA',
                  border: '2px solid #1A120B',
                  borderRadius: 8,
                  boxShadow: '4px 4px 0px #1A120B',
                }}
              />
            </Panel>
          </ReactFlow>
        )}
      </div>

      {drawerOpen && (
        <div className="fixed inset-x-0 top-[68px] bottom-0 z-40 flex max-w-full select-text sm:static sm:inset-auto sm:h-full sm:shrink-0">
          <MindmapReferenceDrawer
            side={DrawerSide.RIGHT}
            requestedSource={requestedSource}
            requestedSearch={requestedSearch}
            attachedArticles={attachedArticles}
            selectedNodeTitle={activeDrawerNode?.prompt}
            onCreateBranchFromText={({ title, articleRef }) => {
              void spawnConceptNode(title, {
                parentId: activeDrawerNode?.id ?? null,
                articleSlug: articleRef?.slug,
              });
            }}
            onAppendToSelectedNote={(text, articleRef) => {
              void spawnConceptNode(text.slice(0, 120), {
                parentId: activeDrawerNode?.id ?? null,
                articleSlug: articleRef?.slug,
              });
            }}
            onClose={() => setDrawerOpen(false)}
          />
        </div>
      )}
    </section>
  );
}

export function SpatialConceptCanvas(props: SpatialConceptCanvasProps) {
  return (
    <ReactFlowProvider>
      <SpatialConceptCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
