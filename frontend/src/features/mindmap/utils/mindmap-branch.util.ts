import {
  MindmapBranchSide,
  MindmapDirection,
  MindmapNodeShape,
  MindmapNodeSize,
  MindmapStructure,
  NODE_SIZE_MAX_WIDTH,
} from '../constants/mindmap.constants';
import type { MindmapGraph, MindmapNode } from '../services/mindmap.service';
import { type NodeLayoutPlacement, NodeVisualVariant } from './mindmap-layout.strategy';

type Placements = Map<string, NodeLayoutPlacement>;

const BRANCH_GAP = 30;
const BRANCH_WIDTH = NODE_SIZE_MAX_WIDTH[MindmapNodeSize.SM];
const BRANCH_HEIGHT = 72;
const SHAPE_BY_VARIANT: Partial<Record<NodeVisualVariant, MindmapNodeShape>> = {
  [NodeVisualVariant.BRANCH_CARD]: MindmapNodeShape.CARD,
  [NodeVisualVariant.PILL]: MindmapNodeShape.PILL,
  [NodeVisualVariant.UNDERLINE]: MindmapNodeShape.UNDERLINE,
  [NodeVisualVariant.CIRCLE]: MindmapNodeShape.CIRCLE,
  [NodeVisualVariant.PLAIN]: MindmapNodeShape.PLAIN,
};

/** Đồng bộ tọa độ đã tính toán vào node và giữ bố cục tự động (positionsLocked = false). */
export function syncMindmapPositions(graph: MindmapGraph, placements: Placements): MindmapGraph {
  return {
    ...graph,
    positionsLocked: false,
    nodes: graph.nodes.map((node) => {
      const position = placements.get(node.id);
      return position ? { ...node, x: position.x, y: position.y } : node;
    }),
  };
}

export function renameMindmapNode(
  graph: MindmapGraph,
  nodeId: string,
  title: string,
): MindmapGraph {
  return {
    ...graph,
    positionsLocked: false,
    nodes: graph.nodes.map((node) => (node.id === nodeId ? { ...node, title } : node)),
  };
}

function findNearestSibling(
  graph: MindmapGraph,
  parentId: string,
  placements: Placements,
  target: Pick<NodeLayoutPlacement, 'x' | 'y'>,
): MindmapNode | undefined {
  const siblingIds = new Set(graph.edges
    .filter((edge) => !edge.isCrossLink && edge.fromId === parentId)
    .map((edge) => edge.toId));
  const siblings = graph.nodes.filter((node) => siblingIds.has(node.id));
  return siblings.reduce<MindmapNode | undefined>((nearest, node) => {
    if (!nearest) return node;
    const a = placements.get(node.id) ?? node;
    const b = placements.get(nearest.id) ?? nearest;
    return Math.hypot(a.x - target.x, a.y - target.y) < Math.hypot(b.x - target.x, b.y - target.y)
      ? node
      : nearest;
  }, undefined);
}

function resolveBranchAppearance(
  parent: MindmapNode,
  sibling: MindmapNode | undefined,
  siblingPlacement: NodeLayoutPlacement | undefined,
) {
  if (!sibling) {
    return {
      color: parent.colorOverride ?? parent.color,
      colorOverride: undefined,
      shape: MindmapNodeShape.PILL,
      size: MindmapNodeSize.SM,
      style: undefined,
    };
  }
  const variantShape = siblingPlacement && SHAPE_BY_VARIANT[siblingPlacement.variant];
  const shape = sibling.shape && sibling.shape !== MindmapNodeShape.AUTO
    ? sibling.shape
    : variantShape ?? sibling.shape;
  return {
    color: sibling.color,
    colorOverride: sibling.colorOverride,
    shape,
    size: sibling.size ?? (sibling.imageUrl ? MindmapNodeSize.MD : undefined),
    style: sibling.style && { ...sibling.style },
  };
}

function getBranchPlacement(
  graph: MindmapGraph,
  parent: NodeLayoutPlacement,
  placements: Placements,
  width = BRANCH_WIDTH,
  height = BRANCH_HEIGHT,
) {
  const vertical = graph.structure === MindmapStructure.ORG_CHART;
  const onLeft = parent.side === MindmapBranchSide.LEFT;
  const { x: pinnedX, y: pinnedY } = {
    x: onLeft ? parent.x - width - BRANCH_GAP : parent.x + parent.width + BRANCH_GAP,
    y: graph.direction === MindmapDirection.UP
      ? parent.y - height - BRANCH_GAP
      : parent.y + parent.height + BRANCH_GAP,
  };
  const nearby = Array.from(placements.values())
    .filter((box) => vertical
      ? box.y < pinnedY + height + BRANCH_GAP && box.y + box.height + BRANCH_GAP > pinnedY
      : box.x < pinnedX + width + BRANCH_GAP && box.x + box.width + BRANCH_GAP > pinnedX)
    .map((box) => vertical
      ? { start: box.x, length: box.width }
      : { start: box.y, length: box.height })
    .sort((a, b) => a.start - b.start);
  const extent = vertical ? width : height;
  const offset = vertical ? parent.x + (parent.width - width) / 2 : parent.y;
  return { vertical, pinnedX, pinnedY, nearby, extent, offset };
}

function findFreeBranchOffset(
  nearby: ReadonlyArray<{ start: number; length: number }>,
  offset: number,
  extent: number,
): number {
  let current = offset;
  for (const box of nearby) {
    const end = box.start + box.length + BRANCH_GAP;
    if (box.start < current + extent + BRANCH_GAP && end > current) current = end;
  }
  return current;
}

export function appendMindmapPreviewBranch(
  graph: MindmapGraph,
  preview: MindmapGraph,
  parentId: string,
  placements: Placements,
): MindmapGraph {
  const parent = placements.get(parentId);
  const parentNode = graph.nodes.find((node) => node.id === parentId);
  if (!parent || !parentNode) return graph;

  const nodeIds = new Set(graph.nodes.map((node) => node.id));
  const edgeIds = new Set(graph.edges.map((edge) => edge.id));
  const previewNodes = new Map(preview.nodes.map((node) => [node.id, node]));
  const isFreeform = graph.structure === MindmapStructure.FREEFORM;
  const next: MindmapGraph = {
    ...graph,
    positionsLocked: false,
    nodes: graph.nodes.map((node) => ({ ...node })),
    edges: [...graph.edges],
  };
  const initial = getBranchPlacement(graph, parent, placements);
  const sibling = findNearestSibling(graph, parentId, placements, {
    x: initial.vertical ? initial.offset : initial.pinnedX,
    y: initial.vertical ? initial.pinnedY : initial.offset,
  });
  const siblingPlacement = sibling && placements.get(sibling.id);
  const appearance = resolveBranchAppearance(parentNode, sibling, siblingPlacement);
  const { vertical, pinnedX, pinnedY, nearby, extent, offset: start } = getBranchPlacement(
    graph,
    parent,
    placements,
    siblingPlacement?.width ?? NODE_SIZE_MAX_WIDTH[appearance.size ?? MindmapNodeSize.LG],
    Math.max(BRANCH_HEIGHT, siblingPlacement?.height ?? 0),
  );
  let offset = start;

  for (const edge of preview.edges) {
    const child = previewNodes.get(edge.toId);
    if (!child || edge.fromId !== parentId || edge.isCrossLink ||
      nodeIds.has(child.id) || edgeIds.has(edge.id)) continue;

    offset = isFreeform ? findFreeBranchOffset(nearby, offset, extent) : offset;
    next.nodes.push({
      ...child,
      ...appearance,
      imageUrl: undefined,
      showNoteInline: false,
      x: vertical ? offset : pinnedX,
      y: vertical ? pinnedY : offset,
    });
    next.edges.push(edge);
    nodeIds.add(child.id);
    edgeIds.add(edge.id);
    offset += extent + BRANCH_GAP;
  }

  return next.edges.length === graph.edges.length ? graph : next;
}
