import dagre from '@dagrejs/dagre';
import {
  Position,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
} from '@xyflow/react';
import {
  MINDMAP_CANVAS,
  MindmapBranchSide,
  MindmapDirection,
  MindmapEdgeStyle,
  MindmapNodeShape,
  MindmapStructure,
  NODE_SIZE_MAX_WIDTH,
  resolveEffectiveDirection,
} from '../constants/mindmap.constants';
import type { MindmapEdge, MindmapGraph, MindmapNode } from '../services/mindmap.service';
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

const GAP = {
  MIND_X: 88,
  MIND_Y: 34,
  MIND_ROOT_SIDE_GAP: 104,
  TREE_INDENT_X: 38,
  TREE_ROW_Y: 18,
  TREE_TRUNK_OFFSET: 24,
  ORG_X: 48,
  ORG_Y: 68,
  FISH_COL: 270,
  FISH_CHILD_Y: 52,
  BUBBLE_RING_GAP: 76,
  BUBBLE_ARC_PADDING: 38,
  BUBBLE_SUB_GAP: 64,
} as const;

const EDGE_LABEL_MIN_WIDTH = 76;
const EDGE_LABEL_CHAR_WIDTH = 6.8;
const EDGE_LABEL_PADDING_X = 24;
const EDGE_LABEL_EXTRA_GAP = 64;
const HORIZONTAL_TRUNK_OFFSET = 26;

export function estimateEdgeLabelWidth(label?: string | null): number {
  const trimmed = label?.trim();
  if (!trimmed) return 0;
  return Math.max(
    EDGE_LABEL_MIN_WIDTH,
    Math.round(trimmed.length * EDGE_LABEL_CHAR_WIDTH + EDGE_LABEL_PADDING_X),
  );
}

function resolveHorizontalBranchGap(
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

function visibleChildren(tree: MindmapTreeModel, nodeId: string): string[] {
  const node = tree.nodeMap.get(nodeId);
  if (!node || node.collapsed) return [];
  return (tree.childrenMap.get(nodeId) ?? []).filter((id) => !tree.hiddenNodeIds.has(id));
}

enum SpanAxis {
  WIDTH = 'WIDTH',
  HEIGHT = 'HEIGHT',
}

function putPlacement(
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

function computeSubtreeSpan(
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

function placeHorizontalSubtree(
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

function splitSideBranches(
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

function computeFlowEdgePath(
  sourceX: number,
  sourceY: number,
  sourcePosition: Position,
  targetX: number,
  targetY: number,
  targetPosition: Position,
  edgeStyle: MindmapEdgeStyle,
  defaultStep = false,
): { d: string; midX: number; midY: number } {
  const params = { sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition };
  if (edgeStyle === MindmapEdgeStyle.STRAIGHT) {
    const [d, midX, midY] = getStraightPath(params);
    return { d, midX, midY };
  }
  if (edgeStyle === MindmapEdgeStyle.STEP || (defaultStep && edgeStyle === MindmapEdgeStyle.AUTO)) {
    const [d, midX, midY] = getSmoothStepPath({ ...params, borderRadius: 6 });
    return { d, midX, midY };
  }
  const [d, midX, midY] = getBezierPath(params);
  return { d, midX, midY };
}

function computeHorizontalStepEdge(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  isLeft: boolean,
): { d: string; midX: number; midY: number } {
  const spanX = Math.abs(tx - sx);
  const trunkOffset = Math.min(HORIZONTAL_TRUNK_OFFSET, Math.max(14, spanX * 0.25));
  const trunkX = isLeft ? sx - trunkOffset : sx + trunkOffset;
  const [d] = getSmoothStepPath({
    sourceX: sx,
    sourceY: sy,
    sourcePosition: isLeft ? Position.Left : Position.Right,
    targetX: tx,
    targetY: ty,
    targetPosition: isLeft ? Position.Right : Position.Left,
    borderRadius: 6,
    centerX: trunkX,
  });
  return { d, midX: (trunkX + tx) / 2, midY: ty };
}

function buildHorizontalEdgeGeometry(
  from: NodeLayoutPlacement,
  to: NodeLayoutPlacement,
  edgeStyle: MindmapEdgeStyle,
): RoutedEdgeGeometry {
  const isLeft = to.side === MindmapBranchSide.LEFT;
  const fromUnderline = from.variant === NodeVisualVariant.UNDERLINE;
  const toUnderline = to.variant === NodeVisualVariant.UNDERLINE;

  const sx = isLeft ? from.x : from.x + from.width;
  const sy = fromUnderline ? from.y + from.height : from.y + from.height / 2;
  const tx = isLeft ? to.x + to.width : to.x;
  const ty = toUnderline ? to.y + to.height : to.y + to.height / 2;

  const routed =
    edgeStyle === MindmapEdgeStyle.STEP
      ? computeHorizontalStepEdge(sx, sy, tx, ty, isLeft)
      : (() => {
          const computed = computeFlowEdgePath(
            sx,
            sy,
            isLeft ? Position.Left : Position.Right,
            tx,
            ty,
            isLeft ? Position.Right : Position.Left,
            edgeStyle,
          );
          return {
            d: computed.d,
            midX: sx + (tx - sx) * 0.58,
            midY: sy + (ty - sy) * 0.72,
          };
        })();

  const underlineSegment = toUnderline
    ? `M ${tx} ${ty} L ${isLeft ? to.x : to.x + to.width} ${ty}`
    : undefined;
  return { ...routed, underlineSegment };
}

function buildVerticalEdgeGeometry(
  from: NodeLayoutPlacement,
  to: NodeLayoutPlacement,
  edgeStyle: MindmapEdgeStyle,
  isUp = false,
): RoutedEdgeGeometry {
  return computeFlowEdgePath(
    from.x + from.width / 2,
    isUp ? from.y : from.y + from.height,
    isUp ? Position.Top : Position.Bottom,
    to.x + to.width / 2,
    isUp ? to.y + to.height : to.y,
    isUp ? Position.Bottom : Position.Top,
    edgeStyle,
    true,
  );
}

interface BoxAnchor {
  x: number;
  y: number;
  nx: number;
  ny: number;
  pos: Position;
}

function boxAnchors(box: NodeLayoutPlacement): BoxAnchor[] {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  return [
    { x: cx, y: box.y, nx: 0, ny: -1, pos: Position.Top },
    { x: box.x + box.width, y: cy, nx: 1, ny: 0, pos: Position.Right },
    { x: cx, y: box.y + box.height, nx: 0, ny: 1, pos: Position.Bottom },
    { x: box.x, y: cy, nx: -1, ny: 0, pos: Position.Left },
  ];
}

function pickNearestAnchorPair(
  from: NodeLayoutPlacement,
  to: NodeLayoutPlacement,
): { a: BoxAnchor; b: BoxAnchor } {
  const dirX = to.x + to.width / 2 - (from.x + from.width / 2);
  const dirY = to.y + to.height / 2 - (from.y + from.height / 2);

  const fromCandidates = boxAnchors(from).filter((a) => dirX * a.nx + dirY * a.ny >= -20);
  const toCandidates = boxAnchors(to).filter((b) => -dirX * b.nx - dirY * b.ny >= -20);
  const fList = fromCandidates.length > 0 ? fromCandidates : boxAnchors(from);
  const tList = toCandidates.length > 0 ? toCandidates : boxAnchors(to);

  let bestA = fList[0];
  let bestB = tList[0];
  let bestDist = Infinity;

  for (const a of fList) {
    for (const b of tList) {
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < bestDist) {
        bestDist = d;
        bestA = a;
        bestB = b;
      }
    }
  }
  return { a: bestA, b: bestB };
}

export function buildNearestEdgeGeometry(
  from: NodeLayoutPlacement,
  to: NodeLayoutPlacement,
  edgeStyle: MindmapEdgeStyle,
): RoutedEdgeGeometry {
  const { a, b } = pickNearestAnchorPair(from, to);
  return computeFlowEdgePath(a.x, a.y, a.pos, b.x, b.y, b.pos, edgeStyle);
}

function resolveEdgeStyleForParent(
  fromId: string,
  ctx: LayoutStrategyContext,
): MindmapEdgeStyle {
  const override = ctx.tree.nodeMap.get(fromId)?.style?.childEdgeStyle;
  return override && override !== MindmapEdgeStyle.AUTO ? override : ctx.edgeStyle;
}

function routeTreeEdges(
  treeEdges: MindmapEdge[],
  placements: Map<string, NodeLayoutPlacement>,
  ctx: LayoutStrategyContext,
  edgeBuilder: (from: NodeLayoutPlacement, to: NodeLayoutPlacement, style: MindmapEdgeStyle) => RoutedEdgeGeometry,
  out: Map<string, RoutedEdgeGeometry>,
): void {
  for (const edge of treeEdges) {
    const from = placements.get(edge.fromId);
    const to = placements.get(edge.toId);
    if (!from || !to) continue;
    out.set(edge.id, edgeBuilder(from, to, resolveEdgeStyleForParent(edge.fromId, ctx)));
  }
}

function placeStickyAndOrphans(ctx: LayoutStrategyContext, placements: Map<string, NodeLayoutPlacement>): void {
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

export interface MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult;
}

class MindMapSideLayoutStrategy implements MindmapLayoutStrategy {
  constructor(private readonly twoSided: boolean) {}

  compute(ctx: LayoutStrategyContext): MindmapLayoutResult {
    const placements = new Map<string, NodeLayoutPlacement>();
    const routedEdges = new Map<string, RoutedEdgeGeometry>();
    const { tree } = ctx;

    if (!tree.rootId) {
      placeStickyAndOrphans(ctx, placements);
      return { placements, routedEdges };
    }

    const rootNode = tree.nodeMap.get(tree.rootId)!;
    const rootSize = estimateNodeSize(rootNode, ctx.sizes);
    const rootX = -Math.round(rootSize.width / 2);
    const rootY = -Math.round(rootSize.height / 2);
    placements.set(tree.rootId, {
      x: rootX,
      y: rootY,
      width: rootSize.width,
      height: rootSize.height,
      side: MindmapBranchSide.AUTO,
      level: 0,
      variant: resolveNodeVisualVariant(ctx.structure, 0, rootNode),
    });

    const heightCache = new Map<string, number>();
    const rootChildren = visibleChildren(tree, tree.rootId);
    const effectiveDir = resolveEffectiveDirection(ctx.structure, ctx.direction);
    const { leftIds, rightIds } =
      effectiveDir === MindmapDirection.LEFT
        ? { leftIds: rootChildren, rightIds: [] }
        : effectiveDir === MindmapDirection.RIGHT || !this.twoSided
          ? { leftIds: [], rightIds: rootChildren }
          : splitSideBranches(rootChildren, ctx, heightCache);

    const placeSideList = (ids: string[], side: MindmapBranchSide) => {
      if (ids.length === 0) return;
      const totalH = ids.reduce(
        (acc, id, idx) =>
          acc + computeSubtreeSpan(id, ctx, SpanAxis.HEIGHT, GAP.MIND_Y * 1.4, heightCache) + (idx > 0 ? GAP.MIND_Y * 1.4 : 0),
        0,
      );
      let cursorY = -totalH / 2;
      const rootGapX = resolveHorizontalBranchGap(tree.rootId ?? '', ids, ctx, GAP.MIND_ROOT_SIDE_GAP);
      const anchorX =
        side === MindmapBranchSide.LEFT
          ? rootX - rootGapX
          : rootX + rootSize.width + rootGapX;

      for (const id of ids) {
        const subH = computeSubtreeSpan(id, ctx, SpanAxis.HEIGHT, GAP.MIND_Y * 1.4, heightCache);
        placeHorizontalSubtree(id, anchorX, cursorY + subH / 2, side, ctx, heightCache, placements);
        cursorY += subH + GAP.MIND_Y * 1.4;
      }
    };

    placeSideList(rightIds, MindmapBranchSide.RIGHT);
    placeSideList(leftIds, MindmapBranchSide.LEFT);
    placeStickyAndOrphans(ctx, placements);

    routeTreeEdges(
      tree.treeEdges,
      placements,
      ctx,
      buildHorizontalEdgeGeometry,
      routedEdges,
    );
    routeTreeEdges(
      tree.crossEdges,
      placements,
      ctx,
      buildNearestEdgeGeometry,
      routedEdges,
    );

    return { placements, routedEdges };
  }
}

function buildDagreOrgPlacements(
  ctx: LayoutStrategyContext,
  placements: Map<string, NodeLayoutPlacement>,
  isUp: boolean,
): void {
  if (!ctx.tree.rootId) return;
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: isUp ? 'BT' : 'TB', nodesep: GAP.ORG_X, ranksep: GAP.ORG_Y });

  const visited = new Set<string>();
  const queue = [ctx.tree.rootId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    const node = ctx.tree.nodeMap.get(id);
    if (!node) continue;
    const size = estimateNodeSize(node, ctx.sizes);
    g.setNode(id, { width: size.width, height: size.height });
    for (const childId of visibleChildren(ctx.tree, id)) {
      g.setEdge(id, childId);
      queue.push(childId);
    }
  }

  dagre.layout(g);
  for (const id of visited) {
    const pos = g.node(id);
    if (pos) {
      putPlacement(id, pos.x - pos.width / 2, pos.y - pos.height / 2, MindmapBranchSide.AUTO, ctx, placements);
    }
  }
}

class OrgChartLayoutStrategy implements MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult {
    const placements = new Map<string, NodeLayoutPlacement>();
    const routedEdges = new Map<string, RoutedEdgeGeometry>();
    const isUp = resolveEffectiveDirection(ctx.structure, ctx.direction) === MindmapDirection.UP;

    buildDagreOrgPlacements(ctx, placements, isUp);
    placeStickyAndOrphans(ctx, placements);
    routeTreeEdges(
      ctx.tree.treeEdges,
      placements,
      ctx,
      (from, to, style) => buildVerticalEdgeGeometry(from, to, style, isUp),
      routedEdges,
    );
    routeTreeEdges(ctx.tree.crossEdges, placements, ctx, buildNearestEdgeGeometry, routedEdges);
    return { placements, routedEdges };
  }
}

function computeHorizontalSubtreeWidth(
  nodeId: string,
  ctx: LayoutStrategyContext,
  cache: Map<string, number>,
): number {
  const cached = cache.get(nodeId);
  if (cached !== undefined) return cached;
  const node = ctx.tree.nodeMap.get(nodeId);
  const ownWidth = node ? estimateNodeSize(node, ctx.sizes).width : 120;
  const children = visibleChildren(ctx.tree, nodeId);
  if (children.length === 0) {
    cache.set(nodeId, ownWidth);
    return ownWidth;
  }
  const deepestChildWidth = children.reduce(
    (maxW, childId) => Math.max(maxW, computeHorizontalSubtreeWidth(childId, ctx, cache)),
    0,
  );
  const total = ownWidth + GAP.MIND_X + deepestChildWidth;
  cache.set(nodeId, total);
  return total;
}

function computeFishboneColumnOffsets(
  rootChildren: string[],
  rootWidth: number,
  isLeft: boolean,
  ctx: LayoutStrategyContext,
  horizWidthCache: Map<string, number>,
): number[] {
  const colWidths: number[] = [];
  rootChildren.forEach((childId, idx) => {
    const col = Math.floor(idx / 2);
    const childNode = ctx.tree.nodeMap.get(childId)!;
    const cSize = estimateNodeSize(childNode, ctx.sizes);
    const subW = computeHorizontalSubtreeWidth(childId, ctx, horizWidthCache);
    colWidths[col] = Math.max(colWidths[col] ?? 0, GAP.FISH_COL, cSize.width + 88, subW + 88);
  });

  const colOffsets: number[] = [];
  let cursorX = isLeft ? -130 : rootWidth + 130;
  for (let col = 0; col < colWidths.length; col += 1) {
    colOffsets[col] = cursorX;
    cursorX += isLeft ? -colWidths[col] : colWidths[col];
  }
  return colOffsets;
}

function routeFishboneTreeEdges(
  ctx: LayoutStrategyContext,
  placements: Map<string, NodeLayoutPlacement>,
  isLeft: boolean,
  routedEdges: Map<string, RoutedEdgeGeometry>,
): void {
  for (const edge of ctx.tree.treeEdges) {
    const from = placements.get(edge.fromId);
    const to = placements.get(edge.toId);
    if (!from || !to) continue;
    if (edge.fromId === ctx.tree.rootId) {
      const startX = isLeft ? to.x + to.width + 56 : to.x - 56;
      const endX = to.x + to.width / 2;
      const endY = to.y < 0 ? to.y + to.height : to.y;
      routedEdges.set(edge.id, {
        d: `M ${startX} 0 L ${endX} ${endY}`,
        midX: (startX + endX) / 2,
        midY: endY / 2,
      });
    } else {
      routedEdges.set(edge.id, buildHorizontalEdgeGeometry(from, to, MindmapEdgeStyle.STEP));
    }
  }
}

class FishboneLayoutStrategy implements MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult {
    const placements = new Map<string, NodeLayoutPlacement>();
    const routedEdges = new Map<string, RoutedEdgeGeometry>();
    const { tree } = ctx;
    const isLeft = resolveEffectiveDirection(ctx.structure, ctx.direction) === MindmapDirection.LEFT;
    const branchSide = isLeft ? MindmapBranchSide.LEFT : MindmapBranchSide.RIGHT;
    let spineExtentX = isLeft ? -520 : 520;

    if (tree.rootId) {
      const rootNode = tree.nodeMap.get(tree.rootId)!;
      const rootSize = estimateNodeSize(rootNode, ctx.sizes);
      placements.set(tree.rootId, {
        x: 0,
        y: -Math.round(rootSize.height / 2),
        width: rootSize.width,
        height: rootSize.height,
        side: branchSide,
        level: 0,
        variant: resolveNodeVisualVariant(ctx.structure, 0, rootNode),
      });

      const rootChildren = visibleChildren(tree, tree.rootId);
      const heightCache = new Map<string, number>();
      const horizWidthCache = new Map<string, number>();
      const colOffsets = computeFishboneColumnOffsets(
        rootChildren,
        rootSize.width,
        isLeft,
        ctx,
        horizWidthCache,
      );

      rootChildren.forEach((childId, idx) => {
        const col = Math.floor(idx / 2);
        const branchX = colOffsets[col] ?? (isLeft ? -130 : rootSize.width + 130);
        const subH = computeSubtreeSpan(childId, ctx, SpanAxis.HEIGHT, GAP.MIND_Y, heightCache);
        const subW = computeHorizontalSubtreeWidth(childId, ctx, horizWidthCache);
        const targetY = idx % 2 === 0 ? -(150 + subH / 2) : 150 + subH / 2;
        spineExtentX = isLeft
          ? Math.min(spineExtentX, branchX - subW - 60)
          : Math.max(spineExtentX, branchX + subW + 60);

        placeHorizontalSubtree(childId, branchX, targetY, branchSide, ctx, heightCache, placements);
      });
    }

    placeStickyAndOrphans(ctx, placements);
    routeFishboneTreeEdges(ctx, placements, isLeft, routedEdges);
    routeTreeEdges(tree.crossEdges, placements, ctx, buildNearestEdgeGeometry, routedEdges);

    const rootPlace = tree.rootId ? placements.get(tree.rootId) : undefined;
    const spineLine = rootPlace
      ? { x1: isLeft ? rootPlace.x : rootPlace.x + rootPlace.width, y1: 0, x2: spineExtentX, y2: 0 }
      : undefined;

    return { placements, routedEdges, spineLine };
  }
}

function parseTimelineYear(node?: MindmapNode): number | null {
  if (!node) return null;
  const raw = `${node.dateLabel ?? ''} ${node.title}`;
  const tcnMatch = raw.match(/(\d{1,4})\s*(?:TCN|trước công nguyên)/i);
  if (tcnMatch) {
    return -parseInt(tcnMatch[1], 10);
  }
  const yearMatch = raw.match(/\b(\d{3,4})\b/);
  if (yearMatch) {
    return parseInt(yearMatch[1], 10);
  }
  return null;
}

function sortTimelineChildren(tree: MindmapTreeModel, rootId: string): string[] {
  return [...visibleChildren(tree, rootId)].sort((aId, bId) => {
    const yA = parseTimelineYear(tree.nodeMap.get(aId));
    const yB = parseTimelineYear(tree.nodeMap.get(bId));
    if (yA !== null && yB !== null) return yA - yB;
    if (yA !== null) return -1;
    if (yB !== null) return 1;
    return 0;
  });
}

function computeVerticalTimelineLayout(ctx: LayoutStrategyContext): MindmapLayoutResult {
  const placements = new Map<string, NodeLayoutPlacement>();
  const routedEdges = new Map<string, RoutedEdgeGeometry>();
  const { tree } = ctx;
  let spineMaxY = 420;

  if (tree.rootId) {
    const rootNode = tree.nodeMap.get(tree.rootId)!;
    const rootSize = estimateNodeSize(rootNode, ctx.sizes);
    placements.set(tree.rootId, {
      x: -Math.round(rootSize.width / 2),
      y: 0,
      width: rootSize.width,
      height: rootSize.height,
      side: MindmapBranchSide.AUTO,
      level: 0,
      variant: resolveNodeVisualVariant(ctx.structure, 0, rootNode),
    });

    const sortedChildren = sortTimelineChildren(tree, tree.rootId);
    const heightCache = new Map<string, number>();
    let currentY = rootSize.height + 84;

    sortedChildren.forEach((childId, idx) => {
      const isLeft = idx % 2 === 0;
      const side = isLeft ? MindmapBranchSide.LEFT : MindmapBranchSide.RIGHT;
      const subH = computeSubtreeSpan(childId, ctx, SpanAxis.HEIGHT, GAP.MIND_Y, heightCache);
      const centerY = currentY + subH / 2;
      const anchorX = isLeft ? -84 : 84;
      placeHorizontalSubtree(childId, anchorX, centerY, side, ctx, heightCache, placements);
      currentY += subH + 44;
      spineMaxY = Math.max(spineMaxY, currentY);
    });
  }

  placeStickyAndOrphans(ctx, placements);

  for (const edge of tree.treeEdges) {
    const from = placements.get(edge.fromId);
    const to = placements.get(edge.toId);
    if (!from || !to) continue;
    if (edge.fromId === tree.rootId) {
      const anchorY = to.y + Math.round(to.height / 2);
      const endX = to.side === MindmapBranchSide.LEFT ? to.x + to.width : to.x;
      routedEdges.set(edge.id, {
        d: `M 0 ${anchorY} L ${endX} ${anchorY}`,
        midX: endX / 2,
        midY: anchorY,
      });
    } else {
      routedEdges.set(edge.id, buildHorizontalEdgeGeometry(from, to, MindmapEdgeStyle.STEP));
    }
  }
  routeTreeEdges(tree.crossEdges, placements, ctx, buildNearestEdgeGeometry, routedEdges);

  const rootPlace = tree.rootId ? placements.get(tree.rootId) : undefined;
  const spineLine = rootPlace
    ? { x1: 0, y1: rootPlace.y + rootPlace.height, x2: 0, y2: spineMaxY + 32 }
    : undefined;
  return { placements, routedEdges, spineLine };
}

class TimelineLayoutStrategy implements MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult {
    if (resolveEffectiveDirection(ctx.structure, ctx.direction) === MindmapDirection.VERTICAL) {
      return computeVerticalTimelineLayout(ctx);
    }

    const placements = new Map<string, NodeLayoutPlacement>();
    const routedEdges = new Map<string, RoutedEdgeGeometry>();
    const { tree } = ctx;
    let spineMaxX = 520;

    if (tree.rootId) {
      const rootNode = tree.nodeMap.get(tree.rootId)!;
      const rootSize = estimateNodeSize(rootNode, ctx.sizes);
      placements.set(tree.rootId, {
        x: 0,
        y: -Math.round(rootSize.height / 2),
        width: rootSize.width,
        height: rootSize.height,
        side: MindmapBranchSide.RIGHT,
        level: 0,
        variant: resolveNodeVisualVariant(ctx.structure, 0, rootNode),
      });

      const sortedChildren = sortTimelineChildren(tree, tree.rootId);
      const heightCache = new Map<string, number>();
      const widthCache = new Map<string, number>();
      let currentX = rootSize.width + 120;

      sortedChildren.forEach((childId, idx) => {
        const isTop = idx % 2 === 0;
        const childNode = tree.nodeMap.get(childId)!;
        const cSize = estimateNodeSize(childNode, ctx.sizes);
        const subH = computeSubtreeSpan(childId, ctx, SpanAxis.HEIGHT, GAP.MIND_Y, heightCache);
        const subW = computeSubtreeSpan(childId, ctx, SpanAxis.WIDTH, GAP.MIND_X, widthCache);

        const targetY = isTop ? -(110 + subH / 2) : 110 + subH / 2;
        const branchX = currentX;

        placeHorizontalSubtree(
          childId,
          branchX,
          targetY,
          MindmapBranchSide.RIGHT,
          ctx,
          heightCache,
          placements,
        );

        const colSpan = Math.max(cSize.width, subW);
        currentX += colSpan + 80;
        spineMaxX = Math.max(spineMaxX, currentX);
      });
    }

    placeStickyAndOrphans(ctx, placements);

    for (const edge of tree.treeEdges) {
      const from = placements.get(edge.fromId);
      const to = placements.get(edge.toId);
      if (!from || !to) continue;
      if (edge.fromId === tree.rootId) {
        const anchorX = to.x + Math.min(24, Math.round(to.width / 2));
        const endY = to.y < 0 ? to.y + to.height : to.y;
        routedEdges.set(edge.id, {
          d: `M ${anchorX} 0 L ${anchorX} ${endY}`,
          midX: anchorX,
          midY: endY / 2,
        });
      } else {
        routedEdges.set(edge.id, buildHorizontalEdgeGeometry(from, to, MindmapEdgeStyle.STEP));
      }
    }

    routeTreeEdges(
      tree.crossEdges,
      placements,
      ctx,
      buildNearestEdgeGeometry,
      routedEdges,
    );

    const rootPlace = tree.rootId ? placements.get(tree.rootId) : undefined;
    const spineLine = rootPlace
      ? { x1: rootPlace.x + rootPlace.width, y1: 0, x2: spineMaxX + 40, y2: 0 }
      : undefined;

    return { placements, routedEdges, spineLine };
  }
}

class FreeformLayoutStrategy implements MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult {
    const placements = new Map<string, NodeLayoutPlacement>();
    const routedEdges = new Map<string, RoutedEdgeGeometry>();

    for (const node of ctx.graph.nodes) {
      if (ctx.tree.hiddenNodeIds.has(node.id)) continue;
      const size = estimateNodeSize(node, ctx.sizes);
      const level = ctx.tree.depthMap.get(node.id) ?? 1;
      placements.set(node.id, {
        x: node.x,
        y: node.y,
        width: size.width,
        height: size.height,
        side: node.side ?? MindmapBranchSide.RIGHT,
        level,
        variant: resolveNodeVisualVariant(ctx.structure, level, node),
      });
    }

    routeTreeEdges(
      ctx.graph.edges,
      placements,
      ctx,
      buildNearestEdgeGeometry,
      routedEdges,
    );
    return { placements, routedEdges };
  }
}

function placeTreeChartChildren(
  parentId: string,
  trunkX: number,
  startY: number,
  isLeft: boolean,
  ctx: LayoutStrategyContext,
  placements: Map<string, NodeLayoutPlacement>,
): number {
  const children = visibleChildren(ctx.tree, parentId);
  const side = isLeft ? MindmapBranchSide.LEFT : MindmapBranchSide.RIGHT;
  let cursorY = startY;

  for (const childId of children) {
    const childNode = ctx.tree.nodeMap.get(childId);
    if (!childNode) continue;
    const childSize = estimateNodeSize(childNode, ctx.sizes);
    const childX = isLeft
      ? trunkX - GAP.TREE_INDENT_X - childSize.width
      : trunkX + GAP.TREE_INDENT_X;
    putPlacement(childId, childX, cursorY, side, ctx, placements);
    cursorY += childSize.height + GAP.TREE_ROW_Y;

    if (visibleChildren(ctx.tree, childId).length > 0) {
      const childTrunkX = isLeft
        ? childX + childSize.width - GAP.TREE_TRUNK_OFFSET
        : childX + GAP.TREE_TRUNK_OFFSET;
      cursorY = placeTreeChartChildren(childId, childTrunkX, cursorY, isLeft, ctx, placements);
    }
  }
  return cursorY;
}

function buildTreeChartElbowEdge(
  from: NodeLayoutPlacement,
  to: NodeLayoutPlacement,
  isRoot: boolean,
  isLeft: boolean,
): RoutedEdgeGeometry {
  const startX = isRoot
    ? from.x + Math.round(from.width / 2)
    : isLeft
      ? from.x + from.width - GAP.TREE_TRUNK_OFFSET
      : from.x + GAP.TREE_TRUNK_OFFSET;
  const startY = from.y + from.height;
  const endX = isLeft ? to.x + to.width : to.x;
  const toUnderline = to.variant === NodeVisualVariant.UNDERLINE;
  const endY = toUnderline ? to.y + to.height : to.y + Math.round(to.height / 2);
  const dirSign = isLeft ? -1 : 1;
  const cornerRadius = Math.min(10, Math.max(0, endY - startY) / 2, Math.abs(endX - startX) / 2);

  const d =
    cornerRadius > 0.5
      ? `M ${startX} ${startY} L ${startX} ${endY - cornerRadius} Q ${startX} ${endY} ${startX + dirSign * cornerRadius} ${endY} L ${endX} ${endY}`
      : `M ${startX} ${startY} L ${startX} ${endY} L ${endX} ${endY}`;

  const underlineSegment = toUnderline
    ? `M ${endX} ${endY} L ${isLeft ? to.x : to.x + to.width} ${endY}`
    : undefined;
  return {
    d,
    midX: Math.round((startX + endX) / 2),
    midY: endY,
    underlineSegment,
  };
}

class TreeChartLayoutStrategy implements MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult {
    const placements = new Map<string, NodeLayoutPlacement>();
    const routedEdges = new Map<string, RoutedEdgeGeometry>();
    const { tree } = ctx;
    const isLeft = resolveEffectiveDirection(ctx.structure, ctx.direction) === MindmapDirection.LEFT;
    const rootSide = isLeft ? MindmapBranchSide.LEFT : MindmapBranchSide.RIGHT;

    if (tree.rootId) {
      const rootNode = tree.nodeMap.get(tree.rootId)!;
      const rootSize = estimateNodeSize(rootNode, ctx.sizes);
      placements.set(tree.rootId, {
        x: 0,
        y: 0,
        width: rootSize.width,
        height: rootSize.height,
        side: rootSide,
        level: 0,
        variant: resolveNodeVisualVariant(ctx.structure, 0, rootNode),
      });
      const rootTrunkX = Math.round(rootSize.width / 2);
      placeTreeChartChildren(
        tree.rootId,
        rootTrunkX,
        rootSize.height + GAP.TREE_ROW_Y + 6,
        isLeft,
        ctx,
        placements,
      );
    }

    placeStickyAndOrphans(ctx, placements);

    for (const edge of tree.treeEdges) {
      const from = placements.get(edge.fromId);
      const to = placements.get(edge.toId);
      if (!from || !to) continue;
      routedEdges.set(
        edge.id,
        buildTreeChartElbowEdge(from, to, edge.fromId === tree.rootId, isLeft),
      );
    }
    routeTreeEdges(tree.crossEdges, placements, ctx, buildNearestEdgeGeometry, routedEdges);
    return { placements, routedEdges };
  }
}

const VARIANT_CORNER_RADIUS: Partial<Record<NodeVisualVariant, number>> = {
  [NodeVisualVariant.ROOT]: 12,
  [NodeVisualVariant.BRANCH_CARD]: 8,
  [NodeVisualVariant.STICKY]: 12,
};

interface BubbleNodeMetrics {
  width: number;
  height: number;
  variant: NodeVisualVariant;
}

function resolvePlacementCornerRadius(
  placement: Pick<NodeLayoutPlacement, 'width' | 'height' | 'variant'>,
): number {
  const maxR = Math.min(placement.width, placement.height) / 2;
  if (
    placement.variant === NodeVisualVariant.CIRCLE ||
    placement.variant === NodeVisualVariant.PILL
  ) {
    return maxR;
  }
  return Math.min(maxR, VARIANT_CORNER_RADIUS[placement.variant] ?? 0);
}

function computeRoundedBoxRayDistance(
  width: number,
  height: number,
  cornerRadius: number,
  ux: number,
  uy: number,
): number {
  const halfW = width / 2;
  const halfH = height / 2;
  const absUx = Math.abs(ux);
  const absUy = Math.abs(uy);
  const tX = absUx > 1e-6 ? halfW / absUx : Number.POSITIVE_INFINITY;
  const tY = absUy > 1e-6 ? halfH / absUy : Number.POSITIVE_INFINITY;
  const tBox = Math.min(tX, tY);

  const cr = Math.min(cornerRadius, halfW, halfH);
  if (cr <= 0.5) return tBox;

  const ix = Math.max(0, halfW - cr);
  const iy = Math.max(0, halfH - cr);
  const hitX = absUx * tBox;
  const hitY = absUy * tBox;
  if (hitX <= ix || hitY <= iy) return tBox;

  const proj = absUx * ix + absUy * iy;
  const c = ix * ix + iy * iy - cr * cr;
  const disc = proj * proj - c;
  if (disc < 0) return tBox;
  return proj + Math.sqrt(disc);
}

function estimateBubbleDiameter(
  node: MindmapNode,
  isRoot: boolean,
  sizes: Map<string, NodeRectSize>,
): number {
  const minD = isRoot ? 136 : 98;
  const maxD = isRoot ? 176 : 144;
  const extra = Math.min(maxD - minD, Math.floor(node.title.length / 8) * 10);
  const estimated = minD + extra;
  const measured = sizes.get(node.id);
  if (
    measured &&
    measured.width > 10 &&
    measured.height > 10 &&
    Math.abs(measured.width - measured.height) <= 4
  ) {
    return Math.min(maxD + 44, Math.max(estimated, Math.round(Math.max(measured.width, measured.height))));
  }
  return estimated;
}

function resolveBubbleNodeMetrics(
  node: MindmapNode,
  isRoot: boolean,
  level: number,
  ctx: LayoutStrategyContext,
): BubbleNodeMetrics {
  const variant = resolveNodeVisualVariant(ctx.structure, level, node);
  if (variant === NodeVisualVariant.CIRCLE) {
    const d = estimateBubbleDiameter(node, isRoot, ctx.sizes);
    return { width: d, height: d, variant };
  }
  const rect = estimateNodeSize(node, ctx.sizes);
  return { width: rect.width, height: rect.height, variant };
}

function computeParentChildMinRadius(
  parentBox: BubbleNodeMetrics,
  parentCr: number,
  childBox: BubbleNodeMetrics,
  angle: number,
  radialGap: number,
  aabbGap: number,
): number {
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  const absUx = Math.abs(ux);
  const absUy = Math.abs(uy);
  const parentReach = computeRoundedBoxRayDistance(
    parentBox.width,
    parentBox.height,
    parentCr,
    ux,
    uy,
  );
  const childReach = computeRoundedBoxRayDistance(
    childBox.width,
    childBox.height,
    resolvePlacementCornerRadius(childBox),
    -ux,
    -uy,
  );
  const reqX = (parentBox.width + childBox.width) / 2 + aabbGap;
  const reqY = (parentBox.height + childBox.height) / 2 + aabbGap;
  const rParentAabb = Math.min(
    absUx > 1e-4 ? reqX / absUx : Number.POSITIVE_INFINITY,
    absUy > 1e-4 ? reqY / absUy : Number.POSITIVE_INFINITY,
  );
  return Math.max(
    parentReach + childReach + radialGap,
    Number.isFinite(rParentAabb) ? rParentAabb : 0,
  );
}

function computeSiblingPairMinRadius(
  boxA: BubbleNodeMetrics,
  angleA: number,
  boxB: BubbleNodeMetrics,
  angleB: number,
  siblingPadding: number,
): number {
  const absDcos = Math.abs(Math.cos(angleA) - Math.cos(angleB));
  const absDsin = Math.abs(Math.sin(angleA) - Math.sin(angleB));
  const reqX = (boxA.width + boxB.width) / 2 + siblingPadding;
  const reqY = (boxA.height + boxB.height) / 2 + siblingPadding;
  const pairMinR = Math.min(
    absDcos > 1e-4 ? reqX / absDcos : Number.POSITIVE_INFINITY,
    absDsin > 1e-4 ? reqY / absDsin : Number.POSITIVE_INFINITY,
  );
  return Number.isFinite(pairMinR) ? pairMinR : 0;
}

function computeNonOverlappingRadialDistance(
  parentBox: BubbleNodeMetrics,
  childBoxes: BubbleNodeMetrics[],
  angles: number[],
  radialGap: number,
  siblingPadding: number,
): number {
  const parentCr = resolvePlacementCornerRadius(parentBox);
  const aabbGap = Math.round(radialGap * 0.55);
  let radius = 0;

  for (let i = 0; i < childBoxes.length; i += 1) {
    radius = Math.max(
      radius,
      computeParentChildMinRadius(parentBox, parentCr, childBoxes[i], angles[i], radialGap, aabbGap),
    );
  }

  for (let i = 0; i < childBoxes.length; i += 1) {
    for (let j = i + 1; j < childBoxes.length; j += 1) {
      radius = Math.max(
        radius,
        computeSiblingPairMinRadius(
          childBoxes[i],
          angles[i],
          childBoxes[j],
          angles[j],
          siblingPadding,
        ),
      );
    }
  }

  return Math.ceil(radius);
}

function placeBubbleDescendants(
  parentId: string,
  parentCx: number,
  parentCy: number,
  parentAngle: number,
  parentBox: BubbleNodeMetrics,
  sectorSpan: number,
  ctx: LayoutStrategyContext,
  placements: Map<string, NodeLayoutPlacement>,
): void {
  const children = visibleChildren(ctx.tree, parentId);
  if (children.length === 0) return;

  const childCount = children.length;
  const childBoxes = children.map((id) => {
    const level = ctx.tree.depthMap.get(id) ?? 2;
    return resolveBubbleNodeMetrics(ctx.tree.nodeMap.get(id)!, false, level, ctx);
  });
  const spread = childCount === 1 ? 0 : Math.min(sectorSpan, Math.max(0.6, (childCount - 1) * 0.45));
  const angles = children.map((_, idx) => {
    const ratio = childCount === 1 ? 0 : idx / (childCount - 1) - 0.5;
    return parentAngle + ratio * spread;
  });
  const dist = computeNonOverlappingRadialDistance(
    parentBox,
    childBoxes,
    angles,
    GAP.BUBBLE_SUB_GAP,
    24,
  );

  children.forEach((childId, idx) => {
    const box = childBoxes[idx];
    const angle = angles[idx];
    const cx = parentCx + Math.cos(angle) * dist;
    const cy = parentCy + Math.sin(angle) * dist;
    const level = ctx.tree.depthMap.get(childId) ?? 2;
    placements.set(childId, {
      x: Math.round(cx - box.width / 2),
      y: Math.round(cy - box.height / 2),
      width: box.width,
      height: box.height,
      side: Math.cos(angle) < -0.1 ? MindmapBranchSide.LEFT : MindmapBranchSide.RIGHT,
      level,
      variant: box.variant,
    });

    placeBubbleDescendants(childId, cx, cy, angle, box, sectorSpan * 0.65, ctx, placements);
  });
}

function buildBubbleRadialEdge(
  from: NodeLayoutPlacement,
  to: NodeLayoutPlacement,
): RoutedEdgeGeometry {
  const fx = from.x + from.width / 2;
  const fy = from.y + from.height / 2;
  const tx = to.x + to.width / 2;
  const ty = to.y + to.height / 2;
  const dx = tx - fx;
  const dy = ty - fy;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const rf = computeRoundedBoxRayDistance(
    from.width,
    from.height,
    resolvePlacementCornerRadius(from),
    ux,
    uy,
  );
  const rt = computeRoundedBoxRayDistance(
    to.width,
    to.height,
    resolvePlacementCornerRadius(to),
    -ux,
    -uy,
  );
  const effectiveRf = rf + rt < dist ? rf : Math.min(rf, dist / 2);
  const effectiveRt = rf + rt < dist ? rt : Math.min(rt, dist / 2);

  const sx = Math.round(fx + ux * effectiveRf);
  const sy = Math.round(fy + uy * effectiveRf);
  const ex = Math.round(tx - ux * effectiveRt);
  const ey = Math.round(ty - uy * effectiveRt);
  return {
    d: `M ${sx} ${sy} L ${ex} ${ey}`,
    midX: Math.round((sx + ex) / 2),
    midY: Math.round((sy + ey) / 2),
  };
}

class BubbleMapLayoutStrategy implements MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult {
    const placements = new Map<string, NodeLayoutPlacement>();
    const routedEdges = new Map<string, RoutedEdgeGeometry>();
    const { tree } = ctx;

    if (!tree.rootId) {
      placeStickyAndOrphans(ctx, placements);
      return { placements, routedEdges };
    }

    const rootNode = tree.nodeMap.get(tree.rootId)!;
    const rootBox = resolveBubbleNodeMetrics(rootNode, true, 0, ctx);
    placements.set(tree.rootId, {
      x: -Math.round(rootBox.width / 2),
      y: -Math.round(rootBox.height / 2),
      width: rootBox.width,
      height: rootBox.height,
      side: MindmapBranchSide.AUTO,
      level: 0,
      variant: rootBox.variant,
    });

    const rootChildren = visibleChildren(tree, tree.rootId);
    if (rootChildren.length > 0) {
      const childBoxes = rootChildren.map((id) =>
        resolveBubbleNodeMetrics(tree.nodeMap.get(id)!, false, 1, ctx),
      );
      const count = rootChildren.length;
      const angles = rootChildren.map((_, idx) => -Math.PI / 2 + (idx * 2 * Math.PI) / count);
      const ringRadius = computeNonOverlappingRadialDistance(
        rootBox,
        childBoxes,
        angles,
        GAP.BUBBLE_RING_GAP,
        GAP.BUBBLE_ARC_PADDING,
      );
      const sectorSpan = Math.min(Math.PI / 1.8, (2 * Math.PI) / Math.max(1, count));

      rootChildren.forEach((childId, idx) => {
        const box = childBoxes[idx];
        const angle = angles[idx];
        const cx = Math.cos(angle) * ringRadius;
        const cy = Math.sin(angle) * ringRadius;
        placements.set(childId, {
          x: Math.round(cx - box.width / 2),
          y: Math.round(cy - box.height / 2),
          width: box.width,
          height: box.height,
          side: Math.cos(angle) < -0.1 ? MindmapBranchSide.LEFT : MindmapBranchSide.RIGHT,
          level: 1,
          variant: box.variant,
        });

        placeBubbleDescendants(childId, cx, cy, angle, box, sectorSpan, ctx, placements);
      });
    }

    placeStickyAndOrphans(ctx, placements);
    routeTreeEdges(tree.treeEdges, placements, ctx, buildBubbleRadialEdge, routedEdges);
    routeTreeEdges(tree.crossEdges, placements, ctx, buildNearestEdgeGeometry, routedEdges);
    return { placements, routedEdges };
  }
}

const LAYOUT_STRATEGIES: Record<MindmapStructure, MindmapLayoutStrategy> = {
  [MindmapStructure.MIND_MAP]: new MindMapSideLayoutStrategy(true),
  [MindmapStructure.TREE_CHART]: new TreeChartLayoutStrategy(),
  [MindmapStructure.ORG_CHART]: new OrgChartLayoutStrategy(),
  [MindmapStructure.LOGIC_CHART]: new MindMapSideLayoutStrategy(false),
  [MindmapStructure.FISHBONE]: new FishboneLayoutStrategy(),
  [MindmapStructure.BUBBLE_MAP]: new BubbleMapLayoutStrategy(),
  [MindmapStructure.TIMELINE]: new TimelineLayoutStrategy(),
  [MindmapStructure.FREEFORM]: new FreeformLayoutStrategy(),
};

export function computeMindmapLayout(ctx: LayoutStrategyContext): MindmapLayoutResult {
  const strategy = LAYOUT_STRATEGIES[ctx.structure] ?? LAYOUT_STRATEGIES[MindmapStructure.MIND_MAP];
  return strategy.compute(ctx);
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
