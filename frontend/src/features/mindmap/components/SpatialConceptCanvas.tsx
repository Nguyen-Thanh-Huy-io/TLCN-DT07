'use client';

import React, { useMemo, useState } from 'react';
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
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { SPATIAL_LAYOUT, type SpatialCanvasNode } from '../services/concept-canvas.service';
import type { MindmapArticleRef } from '../services/mindmap.service';
import {
  DEFAULT_DESKTOP_ZOOM,
  useSpatialConceptCanvas,
} from '../hooks/useSpatialConceptCanvas';
import { DrawerSide, MindmapReferenceDrawer } from './MindmapReferenceDrawer';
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

const SPATIAL_NODE_TYPE = 'spatialConcept';
const NODE_ROOT_COLOR = '#7A1F24';
const NODE_BRANCH_COLOR = '#8A6828';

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

export interface SpatialConceptCanvasProps {
  initialQuery?: string;
  initialArticleSlug?: string;
  topicSeeds: readonly SpatialSeedSuggestion[];
  categoryGroups: readonly SpatialCategorySeedGroup[];
}

function SpatialConceptCanvasInner({
  initialQuery,
  initialArticleSlug,
  topicSeeds,
  categoryGroups,
}: SpatialConceptCanvasProps) {
  const reactFlow = useReactFlow();
  const canvas = useSpatialConceptCanvas({ initialQuery, initialArticleSlug, reactFlow });
  const [hasOpenedDrawer, setHasOpenedDrawer] = useState(canvas.drawerOpen);
  if (canvas.drawerOpen && !hasOpenedDrawer) {
    setHasOpenedDrawer(true);
  }

  const flowNodes = useMemo<SpatialFlowNode[]>(
    () =>
      canvas.nodes.map((node, index) => {
        const measured = canvas.measuredMap.get(node.id);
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
            canDelete: canvas.nodes.length > 1,
            showSemLayer: canvas.showSemLayer,
            onToggleCollapse: canvas.handleToggleCollapseNode,
            onBranchPrompt: canvas.handleBranchPrompt,
            onRegenerate: (id: string) => void canvas.handleRegenerate(id),
            onSwitchVersion: canvas.handleSwitchVersion,
            onDeleteSubtree: canvas.handleDeleteSubtree,
            onOpenArticleInDrawer: canvas.handleOpenArticleInDrawer,
            onSearchConceptInDrawer: canvas.handleSearchConceptInDrawer,
          },
        };
      }),
    [canvas],
  );

  const flowEdges = useMemo<Edge[]>(() => {
    const titleById = new Map(canvas.nodes.map((n) => [n.id, n.prompt]));
    return canvas.nodes
      .filter((child) => Boolean(child.parentId))
      .map((child) =>
        buildSpatialEdgeConfig(
          child,
          titleById.get(child.parentId as string) ?? '',
          canvas.showSemLayer,
        ),
      );
  }, [canvas.nodes, canvas.showSemLayer]);

  const attachedArticles = useMemo<MindmapArticleRef[]>(() => {
    const map = new Map<string, MindmapArticleRef>();
    for (const node of canvas.nodes) {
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
  }, [canvas.nodes]);

  const activeDrawerNode = canvas.nodes.find((n) => n.id === canvas.drawerNodeId) ?? canvas.nodes[0];
  const hasReadyNodes = canvas.nodes.some((n) => n.versions.length > 0);
  const allCollapsed = canvas.nodes.length > 0 && canvas.nodes.every((n) => Boolean(n.collapsed));
  const sectionHeightClass = canvas.focusMode
    ? 'h-dvh min-h-[560px]'
    : canvas.nodes.length > 0
      ? 'h-[calc(100vh-76px)] min-h-[560px]'
      : 'min-h-[calc(100vh-76px)]';

  return (
    <section className={`relative flex w-full overflow-hidden bg-[#F5EEDC] ${sectionHeightClass}`}>
      {hasOpenedDrawer && (
        <div
          className={
            canvas.drawerOpen
              ? 'fixed inset-x-0 top-[68px] bottom-0 z-40 flex max-w-full select-text sm:static sm:inset-auto sm:h-full sm:shrink-0'
              : 'hidden'
          }
        >
          <MindmapReferenceDrawer
            isOpen={canvas.drawerOpen}
            side={DrawerSide.LEFT}
            requestedSource={canvas.requestedSource}
            requestedSearch={canvas.requestedSearch}
            attachedArticles={attachedArticles}
            selectedNodeTitle={activeDrawerNode?.prompt}
            onCreateBranchFromText={({ title, articleRef }) => {
              void canvas.spawnConceptNode(title, {
                parentId: activeDrawerNode?.id ?? null,
                articleSlug: articleRef?.slug,
              });
            }}
            onAppendToSelectedNote={(text, articleRef) => {
              void canvas.spawnConceptNode(text.slice(0, 120), {
                parentId: activeDrawerNode?.id ?? null,
                articleSlug: articleRef?.slug,
              });
            }}
            onClose={() => canvas.setDrawerOpen(false)}
          />
        </div>
      )}

      <div
        data-tour="explore-canvas"
        className="relative h-full min-h-[inherit] min-w-0 flex-1 overflow-hidden"
      >
        {canvas.nodes.length > 0 && (
          <SpatialCanvasToolbar
            drawerOpen={canvas.drawerOpen}
            focusMode={canvas.focusMode}
            quickPrompt={canvas.quickPrompt}
            useGoogleSearch={canvas.useGoogleSearch}
            showSemLayer={canvas.showSemLayer}
            allCollapsed={allCollapsed}
            zoom={canvas.zoom}
            hasReadyNodes={hasReadyNodes}
            exportingPng={canvas.exportingPng}
            savingMindmap={canvas.savingMindmap}
            isLoggedIn={Boolean(canvas.user)}
            confirmReset={canvas.confirmReset}
            onQuickPromptChange={canvas.setQuickPrompt}
            onSubmitNewRoot={canvas.handleSubmitNewRoot}
            onToggleGoogleSearch={canvas.setUseGoogleSearch}
            onToggleSemLayer={() => canvas.setShowSemLayer((v) => !v)}
            onToggleCollapseAll={canvas.handleToggleCollapseAll}
            onToggleFocusMode={() => canvas.setFocusMode((v) => !v)}
            onAutoLayout={canvas.handleAutoLayout}
            onToggleDrawer={() => canvas.setDrawerOpen((v) => !v)}
            onZoomOut={canvas.handleZoomOut}
            onZoomIn={canvas.handleZoomIn}
            onResetView={canvas.handleResetView}
            onExportPng={() => void canvas.handleExportPng()}
            onSaveStudio={() => void canvas.handleSaveAndOpenStudio()}
            onResetCanvasClick={canvas.handleResetCanvasClick}
          />
        )}

        {canvas.bannerError && (
          <div className="absolute top-20 left-1/2 z-40 -translate-x-1/2 rounded-lg border-2 border-[#1A120B] bg-[#FDF1F2] px-4 py-2 text-xs font-bold text-[#7A1F24] shadow-[3px_3px_0px_#1A120B]">
            {canvas.bannerError}
          </div>
        )}

        {canvas.nodes.length === 0 ? (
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
              useGoogleSearch={canvas.useGoogleSearch}
              onToggleGoogleSearch={canvas.setUseGoogleSearch}
              onStartExplore={(prompt, articleSlug) =>
                void canvas.spawnConceptNode(prompt, {
                  parentId: null,
                  articleSlug,
                  resetExisting: true,
                })
              }
            />
          </div>
        ) : (
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={NODE_TYPES}
            edgeTypes={EDGE_TYPES}
            onNodesChange={(changes) => canvas.handleFlowNodesChange(changes)}
            onNodeDragStart={() => canvas.setDragging(true)}
            onNodeDragStop={() => canvas.setDragging(false)}
            onMoveEnd={(_event, viewportState) => canvas.setZoom(viewportState.zoom)}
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
            <Panel position="bottom-left" data-testid="spatial-minimap" className="hidden md:block">
              <MiniMap
                pannable
                zoomable
                nodeColor={(n) => {
                  const sNode = (n.data as SpatialFlowNodeData | undefined)?.spatialNode;
                  if (canvas.showSemLayer && sNode) {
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
