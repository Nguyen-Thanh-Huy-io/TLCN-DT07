'use client';

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ViewportPortal,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type EdgeTypes,
  type Node,
  type NodeProps,
  type NodeTypes,
  type OnNodeDrag,
  type OnNodesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  MINDMAP_CANVAS,
  MindmapBorderStyle,
  MindmapDirection,
  MindmapInspectorTab,
  MindmapStructure,
  MindmapToolMode,
  type MapThemeConfig,
} from '../constants/mindmap.constants';
import { useFlowNodeDimensions } from '../hooks/use-flow-node-dimensions';
import type { MindmapGraph, MindmapNode } from '../services/mindmap.service';
import {
  DROP_PREVIEW_CONFIG,
  resolveCanvasDropPreview,
  type CanvasDropPreview,
} from '../utils/mindmap-drop-preview.strategy';
import {
  estimateEdgeLabelWidth,
  type MindmapLayoutResult,
  type NodeLayoutPlacement,
} from '../utils/mindmap-layout.strategy';
import type { NodeRecallMask } from '../utils/mindmap-recall.strategy';
import {
  resolveNodePalette,
  type MindmapNodeMoveTarget,
  type MindmapTreeModel as MindmapTreeIndex,
} from '../utils/mindmap-tree.util';
import { MindmapNodeCard } from './MindmapNodeCard';

const MINDMAP_FLOW_NODE_TYPE = 'mindmapNode';
const MINDMAP_FLOW_EDGE_TYPE = 'mindmapEdge';
const NODE_CHANGE_POSITION = 'position';
const DEFAULT_NODE_Z_INDEX = 1;
const ELEVATED_NODE_Z_INDEX = 1000;

interface DragGhostState {
  readonly nodeId: string;
  readonly title: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly bg: string;
  readonly text: string;
}

function edgeStrokeDasharray(isCrossLink?: boolean, strokeStyle?: MindmapBorderStyle): string | undefined {
  if (isCrossLink || strokeStyle === MindmapBorderStyle.DASHED) return '6 4';
  if (strokeStyle === MindmapBorderStyle.DOTTED) return '2 4';
  return undefined;
}

interface MindmapFlowNodeData extends Record<string, unknown> {
  node: MindmapNode;
  placement: NodeLayoutPlacement;
  structure: MindmapStructure;
  direction?: MindmapDirection;
  theme: MapThemeConfig;
  palette: ReturnType<typeof resolveNodePalette>;
  isRoot: boolean;
  isSelected: boolean;
  isEditing: boolean;
  isLinkSource: boolean;
  isDropTarget: boolean;
  isDraggingOrigin: boolean;
  descendantCount: number;
  isStudyMode: boolean;
  isNoteOpen: boolean;
  recallMask?: NodeRecallMask;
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
  onNoteOpenChange: (open: boolean) => void;
  onOpenInspector: (tab: MindmapInspectorTab) => void;
  onToggleLink?: () => void;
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
  hasArrow?: boolean;
  label?: string;
  isStudyMode: boolean;
  onDeleteCrossLink?: () => void;
}

type MindmapFlowNode = Node<MindmapFlowNodeData, typeof MINDMAP_FLOW_NODE_TYPE>;
type MindmapFlowEdge = Edge<MindmapFlowEdgeData, typeof MINDMAP_FLOW_EDGE_TYPE>;

function MindmapFlowNodeRenderer({ data }: NodeProps<MindmapFlowNode>) {
  return (
    <div
      className={
        data.isDraggingOrigin
          ? 'relative rounded-lg opacity-45 ring-2 ring-[#38BDF8] ring-offset-1 transition-opacity'
          : 'relative'
      }
    >
      <Handle type="target" position={Position.Left} className="!opacity-0 !pointer-events-none" />
      <Handle type="source" position={Position.Right} className="!opacity-0 !pointer-events-none" />
      <MindmapNodeCard
        managedByFlow
        node={data.node}
        placement={data.placement}
        structure={data.structure}
        direction={data.direction}
        theme={data.theme}
        palette={data.palette}
        isRoot={data.isRoot}
        isSelected={data.isSelected}
        isEditing={data.isEditing}
        isLinkSource={data.isLinkSource}
        isDropTarget={data.isDropTarget}
        descendantCount={data.descendantCount}
        isStudyMode={data.isStudyMode}
        isNoteOpen={data.isNoteOpen}
        recallMask={data.recallMask}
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
        onNoteOpenChange={data.onNoteOpenChange}
        onOpenInspector={data.onOpenInspector}
        onToggleLink={data.onToggleLink}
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
        markerEnd={
          data.isCrossLink
            ? 'url(#mindmap-cross-arrow)'
            : data.hasArrow
              ? 'url(#mindmap-flow-arrow)'
              : undefined
        }
      />
      {(data.isCrossLink || data.onDeleteCrossLink) && data.onDeleteCrossLink && (
        <path
          d={data.d}
          fill="none"
          stroke="transparent"
          strokeWidth={14}
          className="cursor-pointer"
          onClick={() => {
            data.onDeleteCrossLink?.();
          }}
        >
          <title>{data.isCrossLink ? 'Bấm để xoá đường nối chéo' : 'Bấm để xoá dây vừa nối'}</title>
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

function buildFlowEdgesList(params: {
  graphEdges: MindmapGraph['edges'];
  layout: MindmapLayoutResult;
  tree: MindmapTreeIndex;
  theme: MapThemeConfig;
  isStudyMode: boolean;
  onDeleteCrossLink: (edgeId: string) => void;
}): MindmapFlowEdge[] {
  const { graphEdges, layout, tree, theme, isStudyMode, onDeleteCrossLink } = params;
  const result: MindmapFlowEdge[] = [];

  for (const edge of graphEdges) {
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
        onDeleteCrossLink:
          edge.isCrossLink && !isStudyMode ? () => onDeleteCrossLink(edge.id) : undefined,
      },
    });
  }
  return result;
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
  direction?: MindmapDirection;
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
  onUserViewportInteraction?: () => void;
  onDropTargetChange: (targetId: string | null) => void;
  onFreeNodeMove: (nodeId: string, x: number, y: number, commit: boolean) => void;
  onMoveNode: (draggedId: string, target: MindmapNodeMoveTarget) => void;
  onDeleteCrossLink: (edgeId: string) => void;
  onNodeClick: (nodeId: string, e: React.MouseEvent) => void;
  onNodeDoubleClick: (nodeId: string, e: React.MouseEvent) => void;
  onChangeTitle: (nodeId: string, nextTitle: string) => void;
  onStopEditing: () => void;
  onAddChild: (nodeId: string) => void;
  onAddSibling: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onChangeNote: (nodeId: string, note: string) => void;
  onOpenInspector: (nodeId: string, tab: MindmapInspectorTab) => void;
  onToggleLink?: (nodeId: string) => void;
  onOpenArticleInReader: (slug: string) => void;
}

export function MindmapFlowStage({
  activeGraph,
  tree,
  layout,
  structure,
  direction,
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
  onUserViewportInteraction,
  onDropTargetChange,
  onFreeNodeMove,
  onMoveNode,
  onDeleteCrossLink,
  onNodeClick,
  onNodeDoubleClick,
  onChangeTitle,
  onStopEditing,
  onAddChild,
  onAddSibling,
  onDeleteNode,
  onToggleCollapse,
  onChangeNote,
  onOpenInspector,
  onToggleLink,
  onOpenArticleInReader,
}: MindmapFlowStageProps) {
  const reactFlow = useReactFlow();
  const canDragNodes = toolMode !== MindmapToolMode.HAND && !isStudyMode;
  const { measuredMap, captureDimensionChanges } = useFlowNodeDimensions();
  const [dragGhost, setDragGhost] = useState<DragGhostState | null>(null);
  const [dropPreview, setDropPreview] = useState<CanvasDropPreview | null>(null);
  const [noteOpenNodeId, setNoteOpenNodeId] = useState<string | null>(null);
  const dropPreviewRef = useRef<CanvasDropPreview | null>(null);

  const activeNoteOpenNodeId = isStudyMode ? null : noteOpenNodeId;
  const draggingNodeId = dragGhost?.nodeId ?? null;
  const hasDropPreview = Boolean(dropPreview);

  const flowNodes = useMemo<MindmapFlowNode[]>(() => {
    const result: MindmapFlowNode[] = [];
    for (const node of activeGraph.nodes) {
      const placement = layout.placements.get(node.id);
      if (!placement) continue;
      const palette = resolveNodePalette(node, tree, theme);
      const measured = measuredMap.get(node.id);
      const isFreeNode = structure === MindmapStructure.FREEFORM || Boolean(node.isStickyNote);
      const isSelected = selectedNodeId === node.id;
      const isNoteOpen = activeNoteOpenNodeId === node.id;
      result.push({
        id: node.id,
        type: MINDMAP_FLOW_NODE_TYPE,
        position: { x: placement.x, y: placement.y },
        initialWidth: placement.width,
        initialHeight: placement.height,
        ...(measured ? { measured } : {}),
        zIndex: isSelected || isNoteOpen ? ELEVATED_NODE_Z_INDEX : DEFAULT_NODE_Z_INDEX,
        draggable: canDragNodes && editingNodeId !== node.id && (isFreeNode || node.id !== tree.rootId),
        data: {
          node,
          placement,
          structure,
          direction,
          theme,
          palette,
          isRoot: node.id === tree.rootId,
          isSelected,
          isEditing: editingNodeId === node.id && !isStudyMode,
          isLinkSource: linkFromId === node.id,
          isDropTarget: dropTargetId === node.id && !hasDropPreview,
          isDraggingOrigin: draggingNodeId === node.id,
          descendantCount: tree.descendantCountMap.get(node.id) ?? 0,
          isStudyMode,
          isNoteOpen,
          recallMask: nodeMasks.get(node.id),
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
          onNoteOpenChange: (open) =>
            setNoteOpenNodeId((prev) => (open ? node.id : prev === node.id ? null : prev)),
          onOpenInspector: (tab) => onOpenInspector(node.id, tab),
          onToggleLink: onToggleLink ? () => onToggleLink(node.id) : undefined,
          onOpenArticleInReader,
        },
      });
    }
    return result;
  }, [
    activeGraph.nodes,
    activeNoteOpenNodeId,
    canDragNodes,
    direction,
    draggingNodeId,
    dropTargetId,
    editingNodeId,
    hasDropPreview,
    isStudyMode,
    layout.placements,
    linkFromId,
    measuredMap,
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
    onStopEditing,
    onToggleCollapse,
    onToggleLink,
    registerNodeRef,
    selectedNodeId,
    structure,
    theme,
    tree,
  ]);

  const flowEdges = useMemo<MindmapFlowEdge[]>(
    () =>
      buildFlowEdgesList({
        graphEdges: activeGraph.edges,
        layout,
        tree,
        theme,
        isStudyMode,
        onDeleteCrossLink,
      }),
    [activeGraph.edges, isStudyMode, layout, onDeleteCrossLink, theme, tree],
  );

  const handleNodesChange = useCallback<OnNodesChange<MindmapFlowNode>>(
    (changes) => {
      captureDimensionChanges(changes);

      for (const change of changes) {
        if (change.type !== NODE_CHANGE_POSITION || !change.position) continue;
        const modelNode = tree.nodeMap.get(change.id);
        const isFree = structure === MindmapStructure.FREEFORM || Boolean(modelNode?.isStickyNote);
        if (isFree) {
          onFreeNodeMove(
            change.id,
            Math.round(change.position.x),
            Math.round(change.position.y),
            false,
          );
        }
      }
    },
    [captureDimensionChanges, onFreeNodeMove, structure, tree.nodeMap],
  );

  const handleNodeDrag = useCallback<OnNodeDrag<MindmapFlowNode>>(
    (event, draggedNode) => {
      const modelNode = draggedNode.data.node;
      const isFree = structure === MindmapStructure.FREEFORM || Boolean(modelNode.isStickyNote);
      if (isFree) return;

      const point = 'touches' in event ? event.touches[0] : event;
      if (!point) return;

      const flowPointer = reactFlow.screenToFlowPosition({
        x: point.clientX,
        y: point.clientY,
      });
      const placement = draggedNode.data.placement;
      const palette = draggedNode.data.palette;
      const ghostW = placement.width;
      const ghostH = placement.height;

      setDragGhost({
        nodeId: modelNode.id,
        title: modelNode.title || 'Chưa đặt tên',
        x: Math.round(flowPointer.x - ghostW / 2),
        y: Math.round(flowPointer.y - ghostH / 2),
        width: ghostW,
        height: ghostH,
        bg: modelNode.style?.fillColor || palette.nodeBg,
        text: modelNode.style?.textColor || palette.nodeText,
      });

      const preview = resolveCanvasDropPreview({
        draggedId: modelNode.id,
        pointerX: flowPointer.x,
        pointerY: flowPointer.y,
        structure,
        direction,
        tree,
        layout,
      });
      dropPreviewRef.current = preview;
      setDropPreview(preview);
      onDropTargetChange(preview?.targetNodeId ?? null);
    },
    [direction, layout, onDropTargetChange, reactFlow, structure, tree],
  );

  const handleNodeDragStop = useCallback<OnNodeDrag<MindmapFlowNode>>(
    (_event, draggedNode) => {
      const modelNode = draggedNode.data.node;
      const isFree = structure === MindmapStructure.FREEFORM || Boolean(modelNode.isStickyNote);
      const preview = dropPreviewRef.current;

      dropPreviewRef.current = null;
      setDragGhost(null);
      setDropPreview(null);

      if (isFree) {
        onFreeNodeMove(
          modelNode.id,
          Math.round(draggedNode.position.x),
          Math.round(draggedNode.position.y),
          true,
        );
      } else if (preview) {
        onMoveNode(modelNode.id, {
          targetNodeId: preview.targetNodeId,
          position: preview.position,
          preferredSide: preview.preferredSide,
        });
      }
      onDropTargetChange(null);
    },
    [onDropTargetChange, onFreeNodeMove, onMoveNode, structure],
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
      onNodesChange={handleNodesChange}
      onNodeDrag={handleNodeDrag}
      onNodeDragStop={handleNodeDragStop}
      onMoveStart={(event) => {
        if (event) onUserViewportInteraction?.();
      }}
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
            <marker
              id="mindmap-flow-arrow"
              viewBox="0 0 10 10"
              refX="8.8"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto"
            >
              <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="context-stroke" />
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
          {dropPreview && (
            <path
              data-testid="mindmap-drop-preview-connector"
              d={dropPreview.connectorPath}
              fill="none"
              stroke={DROP_PREVIEW_CONFIG.STROKE_COLOR}
              strokeWidth={2.6}
              strokeLinecap="round"
            />
          )}
        </svg>

        {dropPreview && (
          <div
            data-testid="mindmap-drop-preview-pill"
            style={{
              left: dropPreview.pillRect.x,
              top: dropPreview.pillRect.y,
              width: dropPreview.pillRect.width,
              height: dropPreview.pillRect.height,
              backgroundColor: DROP_PREVIEW_CONFIG.FILL_COLOR,
            }}
            className="pointer-events-none absolute z-40 rounded-lg shadow-[0_2px_12px_rgba(56,189,248,0.45)]"
          />
        )}

        {dragGhost && (
          <div
            data-testid="mindmap-drag-ghost"
            style={{
              left: dragGhost.x,
              top: dragGhost.y,
              width: dragGhost.width,
              minHeight: dragGhost.height,
              backgroundColor: dragGhost.bg,
              color: dragGhost.text,
            }}
            className="pointer-events-none absolute z-50 flex items-center justify-center rounded-lg px-3 py-2 text-center text-xs font-semibold opacity-65 shadow-md ring-1 ring-slate-300/70"
          >
            <span className="line-clamp-2 leading-snug">{dragGhost.title}</span>
          </div>
        )}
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
