import {
  MINDMAP_CANVAS,
  MindmapBranchSide,
  MindmapDirection,
  MindmapEdgeStyle,
  MindmapNodeShape,
  MindmapStructure,
  NODE_SIZE_MAX_WIDTH,
} from '../constants/mindmap.constants';
import type { MindmapGraph, MindmapNode } from '../services/mindmap.service';
import type { MindmapTreeModel } from './mindmap-tree.util';

export interface NodeRectSize {
  width: number;
  height: number;
}

export enum NodeVisualVariant {
  ROOT = 'ROOT',
  BRANCH_CARD = 'BRANCH_CARD',
  UNDERLINE = 'UNDERLINE',
  PILL = 'PILL',
  CIRCLE = 'CIRCLE',
  PLAIN = 'PLAIN',
  STICKY = 'STICKY',
}

export interface NodeLayoutPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  side: MindmapBranchSide;
  level: number;
  variant: NodeVisualVariant;
}

export interface RoutedEdgeGeometry {
  d: string;
  midX: number;
  midY: number;
  underlineSegment?: string;
  hasArrow?: boolean;
}

export interface MindmapLayoutResult {
  placements: Map<string, NodeLayoutPlacement>;
  routedEdges: Map<string, RoutedEdgeGeometry>;
  spineLine?: { x1: number; y1: number; x2: number; y2: number };
}

export interface LayoutStrategyContext {
  graph: MindmapGraph;
  tree: MindmapTreeModel;
  sizes: Map<string, NodeRectSize>;
  structure: MindmapStructure;
  direction?: MindmapDirection;
  balancedBranches: boolean;
  edgeStyle: MindmapEdgeStyle;
}

export interface MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult;
}

export const GAP = {
  MIND_X: 88,
  MIND_Y: 34,
  MIND_ROOT_SIDE_GAP: 104,
  TREE_INDENT_X: 38,
  TREE_ROW_Y: 18,
  TREE_TRUNK_OFFSET: 24,
  ORG_X: 56,
  ORG_Y: 88,
  ORG_LABELED_Y: 114,
  ORG_LABEL_OFFSET_Y: 22,
  ORG_BUS_MIN_CLEARANCE: 28,
  FISH_COL: 270,
  FISH_CHILD_Y: 52,
  BUBBLE_RING_GAP: 76,
  BUBBLE_ARC_PADDING: 38,
  BUBBLE_SUB_GAP: 64,
} as const;

export enum SpanAxis {
  WIDTH = 'WIDTH',
  HEIGHT = 'HEIGHT',
}

const EDGE_LABEL_MIN_WIDTH = 76;
const EDGE_LABEL_CHAR_WIDTH = 6.8;
const EDGE_LABEL_PADDING_X = 24;
const EDGE_LABEL_EXTRA_GAP = 64;

export function estimateEdgeLabelWidth(label?: string | null): number {
  const trimmed = label?.trim();
  if (!trimmed) return 0;
  return Math.max(
    EDGE_LABEL_MIN_WIDTH,
    Math.round(trimmed.length * EDGE_LABEL_CHAR_WIDTH + EDGE_LABEL_PADDING_X),
  );
}

export function resolveHorizontalBranchGap(
  parentId: string,
  childIds: string[],
  ctx: LayoutStrategyContext,
  baseGap: number,
): number {
  if (childIds.length === 0) return baseGap;
  const childSet = new Set(childIds);
  let maxLabelWidth = 0;
  for (const edge of ctx.graph.edges) {
    if (edge.fromId === parentId && childSet.has(edge.toId) && edge.label?.trim()) {
      maxLabelWidth = Math.max(maxLabelWidth, estimateEdgeLabelWidth(edge.label));
    }
  }
  return maxLabelWidth > 0 ? Math.max(baseGap, maxLabelWidth + EDGE_LABEL_EXTRA_GAP) : baseGap;
}

export function estimateNodeSize(
  node: MindmapNode,
  sizes: Map<string, NodeRectSize>,
): NodeRectSize {
  const measured = sizes.get(node.id);
  if (measured && measured.width > 10 && measured.height > 10) {
    return measured;
  }
  const maxW = node.size
    ? NODE_SIZE_MAX_WIDTH[node.size]
    : node.imageUrl
      ? NODE_SIZE_MAX_WIDTH.MD
      : NODE_SIZE_MAX_WIDTH.LG;
  const rawW = node.title.length * 8.5 + 40;
  const estW = Math.min(maxW, Math.max(110, rawW));
  const estimatedLines = Math.max(1, Math.ceil(rawW / maxW));
  const estH = node.imageUrl
    ? 170
    : Math.max(MINDMAP_CANVAS.DEFAULT_NODE_HEIGHT, estimatedLines * 22 + 18);
  return { width: estW, height: estH };
}

export function resolveNodeVisualVariant(
  structure: MindmapStructure,
  level: number,
  node: MindmapNode,
): NodeVisualVariant {
  if (node.isStickyNote) return NodeVisualVariant.STICKY;
  if (node.shape === MindmapNodeShape.PILL) return NodeVisualVariant.PILL;
  if (node.shape === MindmapNodeShape.CIRCLE) return NodeVisualVariant.CIRCLE;
  if (node.shape === MindmapNodeShape.PLAIN) return NodeVisualVariant.PLAIN;
  if (node.shape === MindmapNodeShape.UNDERLINE && !node.imageUrl) {
    return NodeVisualVariant.UNDERLINE;
  }
  const hasAttachedArticles =
    (Array.isArray(node.articleRefs) && node.articleRefs.length > 0) || Boolean(node.articleRef);
  const hasInlineNote = Boolean(node.showNoteInline && node.note?.trim());
  if (
    structure === MindmapStructure.BUBBLE_MAP &&
    node.shape !== MindmapNodeShape.CARD &&
    !node.imageUrl &&
    !hasAttachedArticles &&
    !hasInlineNote
  ) {
    return NodeVisualVariant.CIRCLE;
  }
  if (level === 0) return NodeVisualVariant.ROOT;
  if (node.imageUrl || node.shape === MindmapNodeShape.CARD || Boolean(node.dateLabel)) {
    return NodeVisualVariant.BRANCH_CARD;
  }
  const isHorizontalBranch =
    structure === MindmapStructure.MIND_MAP ||
    structure === MindmapStructure.TREE_CHART ||
    structure === MindmapStructure.LOGIC_CHART ||
    structure === MindmapStructure.FISHBONE ||
    structure === MindmapStructure.TIMELINE;
  if (level >= 2 && isHorizontalBranch) {
    return NodeVisualVariant.UNDERLINE;
  }
  return NodeVisualVariant.BRANCH_CARD;
}

export function visibleChildren(tree: MindmapTreeModel, nodeId: string): string[] {
  const node = tree.nodeMap.get(nodeId);
  if (!node || node.collapsed) return [];
  return (tree.childrenMap.get(nodeId) ?? []).filter((id) => !tree.hiddenNodeIds.has(id));
}

export function putPlacement(
  nodeId: string,
  x: number,
  y: number,
  side: MindmapBranchSide,
  ctx: LayoutStrategyContext,
  placements: Map<string, NodeLayoutPlacement>,
): NodeRectSize {
  const node = ctx.tree.nodeMap.get(nodeId)!;
  const size = estimateNodeSize(node, ctx.sizes);
  const level = ctx.tree.depthMap.get(nodeId) ?? 1;
  placements.set(nodeId, {
    x: Math.round(x),
    y: Math.round(y),
    width: size.width,
    height: size.height,
    side,
    level,
    variant: resolveNodeVisualVariant(ctx.structure, level, node),
  });
  return size;
}

export function computeSubtreeSpan(
  nodeId: string,
  ctx: LayoutStrategyContext,
  axis: SpanAxis,
  gap: number,
  cache: Map<string, number>,
): number {
  const cached = cache.get(nodeId);
  if (cached !== undefined) return cached;
  const node = ctx.tree.nodeMap.get(nodeId)!;
  const rect = estimateNodeSize(node, ctx.sizes);
  const selfSpan = axis === SpanAxis.WIDTH ? rect.width : rect.height;
  const children = visibleChildren(ctx.tree, nodeId);
  if (children.length === 0) {
    cache.set(nodeId, selfSpan);
    return selfSpan;
  }
  let sum = 0;
  for (let i = 0; i < children.length; i++) {
    sum += computeSubtreeSpan(children[i], ctx, axis, gap, cache);
    if (i > 0) sum += gap;
  }
  const total = Math.max(selfSpan, sum);
  cache.set(nodeId, total);
  return total;
}

export function placeHorizontalSubtree(
  nodeId: string,
  anchorX: number,
  centerY: number,
  side: MindmapBranchSide,
  ctx: LayoutStrategyContext,
  heightCache: Map<string, number>,
  placements: Map<string, NodeLayoutPlacement>,
): void {
  const node = ctx.tree.nodeMap.get(nodeId)!;
  const size = estimateNodeSize(node, ctx.sizes);
  const x = side === MindmapBranchSide.LEFT ? anchorX - size.width : anchorX;
  const y = centerY - size.height / 2;
  putPlacement(nodeId, x, y, side, ctx, placements);

  const children = visibleChildren(ctx.tree, nodeId);
  if (children.length === 0) return;

  const totalH = children.reduce(
    (acc, id, idx) =>
      acc + computeSubtreeSpan(id, ctx, SpanAxis.HEIGHT, GAP.MIND_Y, heightCache) + (idx > 0 ? GAP.MIND_Y : 0),
    0,
  );
  let cursorY = centerY - totalH / 2;
  const branchGapX = resolveHorizontalBranchGap(nodeId, children, ctx, GAP.MIND_X);
  const nextAnchorX = side === MindmapBranchSide.LEFT ? x - branchGapX : x + size.width + branchGapX;

  for (const childId of children) {
    const childH = computeSubtreeSpan(childId, ctx, SpanAxis.HEIGHT, GAP.MIND_Y, heightCache);
    placeHorizontalSubtree(childId, nextAnchorX, cursorY + childH / 2, side, ctx, heightCache, placements);
    cursorY += childH + GAP.MIND_Y;
  }
}

export function splitSideBranches(
  rootChildren: string[],
  ctx: LayoutStrategyContext,
  heightCache: Map<string, number>,
): { leftIds: string[]; rightIds: string[] } {
  const leftIds: string[] = [];
  const rightIds: string[] = [];

  if (!ctx.balancedBranches) {
    for (const id of rootChildren) {
      const node = ctx.tree.nodeMap.get(id);
      if (node?.side === MindmapBranchSide.LEFT) leftIds.push(id);
      else rightIds.push(id);
    }
    return { leftIds, rightIds };
  }

  let leftSum = 0;
  let rightSum = 0;
  for (const id of rootChildren) {
    const h = computeSubtreeSpan(id, ctx, SpanAxis.HEIGHT, GAP.MIND_Y, heightCache);
    if (rightSum <= leftSum) {
      rightIds.push(id);
      rightSum += h + GAP.MIND_Y;
    } else {
      leftIds.push(id);
      leftSum += h + GAP.MIND_Y;
    }
  }
  return { leftIds, rightIds };
}

export function placeStickyAndOrphans(
  ctx: LayoutStrategyContext,
  placements: Map<string, NodeLayoutPlacement>,
): void {
  for (const id of ctx.tree.stickyNodeIds) {
    const node = ctx.tree.nodeMap.get(id)!;
    const size = estimateNodeSize(node, ctx.sizes);
    placements.set(id, {
      x: node.x,
      y: node.y,
      width: size.width,
      height: size.height,
      side: MindmapBranchSide.RIGHT,
      level: 1,
      variant: NodeVisualVariant.STICKY,
    });
  }

  let orphanOffset = 0;
  for (const id of ctx.tree.orphanNodeIds) {
    const node = ctx.tree.nodeMap.get(id)!;
    const size = estimateNodeSize(node, ctx.sizes);
    placements.set(id, {
      x: -200 + orphanOffset * 240,
      y: 360,
      width: size.width,
      height: size.height,
      side: MindmapBranchSide.RIGHT,
      level: 1,
      variant: resolveNodeVisualVariant(ctx.structure, 1, node),
    });
    orphanOffset += 1;
  }
}

export function computeFitViewportFromPlacements(
  placements: Iterable<NodeLayoutPlacement>,
  viewportWidth: number,
  viewportHeight: number,
): { pan: { x: number; y: number }; zoom: number } {
  const list = Array.from(placements);
  if (list.length === 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { pan: { x: Math.round(viewportWidth / 2), y: Math.round(viewportHeight / 2) }, zoom: 1 };
  }
  const minX = Math.min(...list.map((p) => p.x));
  const minY = Math.min(...list.map((p) => p.y));
  const maxX = Math.max(...list.map((p) => p.x + p.width));
  const maxY = Math.max(...list.map((p) => p.y + p.height));

  const contentW = Math.max(1, maxX - minX);
  const contentH = Math.max(1, maxY - minY);
  const padTop = 56;
  const padRight = 56;
  const padBottom = 132;
  const padLeft = 84;

  const availW = Math.max(120, viewportWidth - padLeft - padRight);
  const availH = Math.max(120, viewportHeight - padTop - padBottom);

  const scaleX = availW / contentW;
  const scaleY = availH / contentH;
  const zoom = Math.max(
    MINDMAP_CANVAS.MIN_ZOOM,
    Math.min(1, Number(Math.min(scaleX, scaleY).toFixed(2))),
  );

  const panX = Math.round(padLeft + (availW - contentW * zoom) / 2 - minX * zoom);
  const panY = Math.round(padTop + (availH - contentH * zoom) / 2 - minY * zoom);
  return { pan: { x: panX, y: panY }, zoom };
}
