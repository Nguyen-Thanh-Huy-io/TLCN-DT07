'use client';

import React, { useCallback, useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ViewportPortal,
  type Edge,
  type EdgeProps,
  type EdgeTypes,
  type Node,
  type NodeProps,
  type NodeTypes,
  type OnNodeDrag,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  MINDMAP_CANVAS,
  MindmapBorderStyle,
  MindmapInspectorTab,
  MindmapRecallRating,
  MindmapStructure,
  MindmapToolMode,
  type MapThemeConfig,
} from '../constants/mindmap.constants';
import type { MindmapGraph, MindmapNode } from '../services/mindmap.service';
import {
  estimateEdgeLabelWidth,
  type MindmapLayoutResult,
  type NodeLayoutPlacement,
} from '../utils/mindmap-layout.strategy';
import type { NodeRecallMask } from '../utils/mindmap-recall.strategy';
import { resolveNodePalette, type MindmapTreeModel as MindmapTreeIndex } from '../utils/mindmap-tree.util';
import { MindmapNodeCard } from './MindmapNodeCard';

const MINDMAP_FLOW_NODE_TYPE = 'mindmapNode';
const MINDMAP_FLOW_EDGE_TYPE = 'mindmapEdge';

function edgeStrokeDasharray(isCrossLink?: boolean, strokeStyle?: MindmapBorderStyle): string | undefined {
  if (isCrossLink || strokeStyle === MindmapBorderStyle.DASHED) return '6 4';
  if (strokeStyle === MindmapBorderStyle.DOTTED) return '2 4';
  return undefined;
}

function detectDropNodeId(clientX: number, clientY: number, draggedId: string): string | null {
  const els = document.elementsFromPoint(clientX, clientY);
  for (const el of els) {
    const nodeEl = el.closest<HTMLElement>('[data-mindmap-node-id]');
    const candidate = nodeEl?.dataset.mindmapNodeId;
    if (candidate && candidate !== draggedId) return candidate;
  }
  return null;
}

interface MindmapFlowNodeData extends Record<string, unknown> {
  node: MindmapNode;
  placement: NodeLayoutPlacement;
  structure: MindmapStructure;
  theme: MapThemeConfig;
  palette: ReturnType<typeof resolveNodePalette>;
  isRoot: boolean;
  isSelected: boolean;
  isEditing: boolean;
  isLinkSource: boolean;
  isDropTarget: boolean;
  descendantCount: number;
  isStudyMode: boolean;
  recallMask?: NodeRecallMask;
  onRateRecall: (rating: MindmapRecallRating) => void;
  onRegisterRef: (el: HTMLElement | null) => void;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
  onChangeTitle: (nextTitle: string) => void;
  onStopEditing: () => void;
  onAddChild: () => void;
  onAddSibling: () => void;
  onDelete: () => void;
  onToggleCollapse: () => void;
  onChangeNote: (note: string) => void;
  onOpenInspector: (tab: MindmapInspectorTab) => void;
  onOpenArticleInReader: (slug: string) => void;
}

interface MindmapFlowEdgeData extends Record<string, unknown> {
  d: string;
  underlineSegment?: string;
  midX: number;
  midY: number;
  stroke: string;
  strokeWidth: number;
  dash?: string;
  isCrossLink?: boolean;
  label?: string;
  isStudyMode: boolean;
  onDeleteCrossLink?: () => void;
}

type MindmapFlowNode = Node<MindmapFlowNodeData, typeof MINDMAP_FLOW_NODE_TYPE>;
type MindmapFlowEdge = Edge<MindmapFlowEdgeData, typeof MINDMAP_FLOW_EDGE_TYPE>;

function MindmapFlowNodeRenderer({ data }: NodeProps<MindmapFlowNode>) {
  return (
    <div className="relative">
      <Handle type="target" position={Position.Left} className="!opacity-0 !pointer-events-none" />
      <Handle type="source" position={Position.Right} className="!opacity-0 !pointer-events-none" />
      <MindmapNodeCard
        managedByFlow
        node={data.node}
        placement={data.placement}
        structure={data.structure}
        theme={data.theme}
        palette={data.palette}
        isRoot={data.isRoot}
        isSelected={data.isSelected}
        isEditing={data.isEditing}
        isLinkSource={data.isLinkSource}
        isDropTarget={data.isDropTarget}
        descendantCount={data.descendantCount}
        isStudyMode={data.isStudyMode}
        recallMask={data.recallMask}
        onRateRecall={data.onRateRecall}
        onRegisterRef={data.onRegisterRef}
        onClick={data.onClick}
        onDoubleClick={data.onDoubleClick}
        onChangeTitle={data.onChangeTitle}
        onStopEditing={data.onStopEditing}
        onAddChild={data.onAddChild}
        onAddSibling={data.onAddSibling}
        onDelete={data.onDelete}
        onToggleCollapse={data.onToggleCollapse}
        onChangeNote={data.onChangeNote}
        onOpenInspector={data.onOpenInspector}
        onOpenArticleInReader={data.onOpenArticleInReader}
      />
    </div>
  );
}

function MindmapFlowEdgeRenderer({ data }: EdgeProps<MindmapFlowEdge>) {
  if (!data) return null;
  return (
    <g className="pointer-events-auto">
      <path
        d={data.d}
        fill="none"
        stroke={data.stroke}
        strokeWidth={data.strokeWidth}
        strokeDasharray={data.dash}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={data.isCrossLink ? 'url(#mindmap-cross-arrow)' : undefined}
      />
      {data.isCrossLink && data.onDeleteCrossLink && (
        <path
          d={data.d}
          fill="none"
          stroke="transparent"
          strokeWidth={12}
          className="cursor-pointer"
          onClick={() => {
            if (!data.isStudyMode) data.onDeleteCrossLink?.();
          }}
        >
          <title>Bấm để xoá đường nối chéo</title>
        </path>
      )}
      {data.underlineSegment && (
        <path
          d={data.underlineSegment}
          fill="none"
          stroke={data.stroke}
          strokeWidth={data.strokeWidth}
          strokeDasharray={data.dash}
          strokeLinecap="round"
        />
      )}
      {data.label && (() => {
        const pillWidth = estimateEdgeLabelWidth(data.label);
        return (
          <g transform={`translate(${data.midX}, ${data.midY})`}>
            <rect
              x={-pillWidth / 2}
              y={-11}
              width={pillWidth}
              height={22}
              rx={7}
              fill="#FFFFFF"
              stroke={data.stroke}
              strokeWidth={1}
            />
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={10.5}
              fontWeight={600}
              fill="#1E293B"
            >
              {data.label}
            </text>
          </g>
        );
      })()}
    </g>
  );
}

const NODE_TYPES: NodeTypes = {
  [MINDMAP_FLOW_NODE_TYPE]: MindmapFlowNodeRenderer,
};

const EDGE_TYPES: EdgeTypes = {
  [MINDMAP_FLOW_EDGE_TYPE]: MindmapFlowEdgeRenderer,
};

export interface MindmapFlowStageProps {
  activeGraph: MindmapGraph;
  tree: MindmapTreeIndex;
  layout: MindmapLayoutResult;
  structure: MindmapStructure;
  theme: MapThemeConfig;
  canvasBg: string;
  showGrid: boolean;
  toolMode: MindmapToolMode;
  selectedNodeId: string | null;
  editingNodeId: string | null;
  linkFromId: string | null;
  dropTargetId: string | null;
  isStudyMode: boolean;
  nodeMasks: Map<string, NodeRecallMask>;
  registerNodeRef: (nodeId: string) => (el: HTMLElement | null) => void;
  onViewportZoomChange: (zoom: number) => void;
  onDropTargetChange: (targetId: string | null) => void;
  onFreeNodeMove: (nodeId: string, x: number, y: number, commit: boolean) => void;
  onReparentNode: (draggedId: string, targetId: string) => void;
  onDeleteCrossLink: (edgeId: string) => void;
  onNodeClick: (nodeId: string, e: React.MouseEvent) => void;
  onNodeDoubleClick: (nodeId: string, e: React.MouseEvent) => void;
  onRateRecall: (nodeId: string, rating: MindmapRecallRating) => void;
  onChangeTitle: (nodeId: string, nextTitle: string) => void;
  onStopEditing: () => void;
  onAddChild: (nodeId: string) => void;
  onAddSibling: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onChangeNote: (nodeId: string, note: string) => void;
  onOpenInspector: (nodeId: string, tab: MindmapInspectorTab) => void;
  onOpenArticleInReader: (slug: string) => void;
}

export function MindmapFlowStage({
  activeGraph,
  tree,
  layout,
  structure,
  theme,
  canvasBg,
  showGrid,
  toolMode,
  selectedNodeId,
  editingNodeId,
  linkFromId,
  dropTargetId,
  isStudyMode,
  nodeMasks,
  registerNodeRef,
  onViewportZoomChange,
  onDropTargetChange,
  onFreeNodeMove,
  onReparentNode,
  onDeleteCrossLink,
  onNodeClick,
  onNodeDoubleClick,
  onRateRecall,
  onChangeTitle,
  onStopEditing,
  onAddChild,
  onAddSibling,
  onDeleteNode,
  onToggleCollapse,
  onChangeNote,
  onOpenInspector,
  onOpenArticleInReader,
}: MindmapFlowStageProps) {
  const canDragNodes = toolMode !== MindmapToolMode.HAND && !isStudyMode;

  const flowNodes = useMemo<MindmapFlowNode[]>(() => {
    const result: MindmapFlowNode[] = [];
    for (const node of activeGraph.nodes) {
      const placement = layout.placements.get(node.id);
      if (!placement) continue;
      const palette = resolveNodePalette(node, tree, theme);
      result.push({
        id: node.id,
        type: MINDMAP_FLOW_NODE_TYPE,
        position: { x: placement.x, y: placement.y },
        draggable: canDragNodes && editingNodeId !== node.id,
        data: {
          node,
          placement,
          structure,
          theme,
          palette,
          isRoot: node.id === tree.rootId,
          isSelected: selectedNodeId === node.id,
          isEditing: editingNodeId === node.id && !isStudyMode,
          isLinkSource: linkFromId === node.id,
          isDropTarget: dropTargetId === node.id,
          descendantCount: tree.descendantCountMap.get(node.id) ?? 0,
          isStudyMode,
          recallMask: nodeMasks.get(node.id),
          onRateRecall: (rating) => onRateRecall(node.id, rating),
          onRegisterRef: registerNodeRef(node.id),
          onClick: (e) => onNodeClick(node.id, e),
          onDoubleClick: (e) => onNodeDoubleClick(node.id, e),
          onChangeTitle: (nextTitle) => onChangeTitle(node.id, nextTitle),
          onStopEditing,
          onAddChild: () => onAddChild(node.id),
          onAddSibling: () => onAddSibling(node.id),
          onDelete: () => onDeleteNode(node.id),
          onToggleCollapse: () => onToggleCollapse(node.id),
          onChangeNote: (note) => onChangeNote(node.id, note),
          onOpenInspector: (tab) => onOpenInspector(node.id, tab),
          onOpenArticleInReader,
        },
      });
    }
    return result;
  }, [
    activeGraph.nodes,
    canDragNodes,
    dropTargetId,
    editingNodeId,
    isStudyMode,
    layout.placements,
    linkFromId,
    nodeMasks,
    onAddChild,
    onAddSibling,
    onChangeNote,
    onChangeTitle,
    onDeleteNode,
    onNodeClick,
    onNodeDoubleClick,
    onOpenArticleInReader,
    onOpenInspector,
    onRateRecall,
    onStopEditing,
    onToggleCollapse,
    registerNodeRef,
    selectedNodeId,
    structure,
    theme,
    tree,
  ]);

  const flowEdges = useMemo<MindmapFlowEdge[]>(() => {
    const result: MindmapFlowEdge[] = [];
    for (const edge of activeGraph.edges) {
      const geom = layout.routedEdges.get(edge.id);
      const fromNode = tree.nodeMap.get(edge.fromId);
      const toNode = tree.nodeMap.get(edge.toId);
      if (!geom || !toNode) continue;
      const parentStyle = fromNode?.style;
      const stroke = parentStyle?.childStrokeColor || resolveNodePalette(toNode, tree, theme).stroke;
      const strokeWidth = parentStyle?.childStrokeWidth ?? (edge.isCrossLink ? 1.8 : 2);
      const dash = edgeStrokeDasharray(edge.isCrossLink, parentStyle?.childStrokeStyle);
      result.push({
        id: edge.id,
        source: edge.fromId,
        target: edge.toId,
        type: MINDMAP_FLOW_EDGE_TYPE,
        data: {
          d: geom.d,
          underlineSegment: geom.underlineSegment,
          midX: geom.midX,
          midY: geom.midY,
          stroke,
          strokeWidth,
          dash,
          isCrossLink: edge.isCrossLink,
          label: edge.label,
          isStudyMode,
          onDeleteCrossLink: edge.isCrossLink ? () => onDeleteCrossLink(edge.id) : undefined,
        },
      });
    }
    return result;
  }, [activeGraph.edges, isStudyMode, layout.routedEdges, onDeleteCrossLink, theme, tree]);

  const handleNodeDrag = useCallback<OnNodeDrag<MindmapFlowNode>>(
    (event, draggedNode) => {
      const modelNode = draggedNode.data.node;
      const isFree = structure === MindmapStructure.FREEFORM || Boolean(modelNode.isStickyNote);
      if (isFree) {
        onFreeNodeMove(
          modelNode.id,
          Math.round(draggedNode.position.x),
          Math.round(draggedNode.position.y),
          false,
        );
        return;
      }
      const point = 'touches' in event ? event.touches[0] : event;
      if (point) {
        onDropTargetChange(detectDropNodeId(point.clientX, point.clientY, modelNode.id));
      }
    },
    [onDropTargetChange, onFreeNodeMove, structure],
  );

  const handleNodeDragStop = useCallback<OnNodeDrag<MindmapFlowNode>>(
    (_event, draggedNode) => {
      const modelNode = draggedNode.data.node;
      const isFree = structure === MindmapStructure.FREEFORM || Boolean(modelNode.isStickyNote);
      if (isFree) {
        onFreeNodeMove(
          modelNode.id,
          Math.round(draggedNode.position.x),
          Math.round(draggedNode.position.y),
          true,
        );
      } else if (dropTargetId) {
        onReparentNode(modelNode.id, dropTargetId);
      }
      onDropTargetChange(null);
    },
    [dropTargetId, onDropTargetChange, onFreeNodeMove, onReparentNode, structure],
  );

  return (
    <ReactFlow
      nodes={flowNodes}
      edges={flowEdges}
      nodeTypes={NODE_TYPES}
      edgeTypes={EDGE_TYPES}
      nodesDraggable={canDragNodes}
      nodesConnectable={false}
      elementsSelectable={false}
      panOnDrag
      onNodeDrag={handleNodeDrag}
      onNodeDragStop={handleNodeDragStop}
      onMoveEnd={(_event, viewportState) => onViewportZoomChange(viewportState.zoom)}
      minZoom={MINDMAP_CANVAS.MIN_ZOOM}
      maxZoom={MINDMAP_CANVAS.MAX_ZOOM}
      proOptions={{ hideAttribution: true }}
      style={{ backgroundColor: canvasBg }}
      className={
        toolMode === MindmapToolMode.HAND ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
      }
    >
      <ViewportPortal>
        <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width={1} height={1}>
          <defs>
            <marker
              id="mindmap-cross-arrow"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="context-stroke" />
            </marker>
          </defs>
          {layout.spineLine && (
            <line
              x1={layout.spineLine.x1}
              y1={layout.spineLine.y1}
              x2={layout.spineLine.x2}
              y2={layout.spineLine.y2}
              stroke={theme.branchPalette[0].stroke}
              strokeWidth={2.5}
            />
          )}
        </svg>
      </ViewportPortal>

      {showGrid && (
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.2}
          bgColor={canvasBg}
          color={theme.gridDotColor}
        />
      )}

      <MiniMap
        pannable
        zoomable
        position="bottom-right"
        className="!hidden lg:!block"
        nodeColor={(n) =>
          (n.data as MindmapFlowNodeData | undefined)?.palette?.stroke ?? theme.branchPalette[0].stroke
        }
        style={{
          backgroundColor: 'rgba(255,255,255,0.92)',
          border: '1px solid #E2E8F0',
          borderRadius: 10,
        }}
      />
    </ReactFlow>
  );
}
