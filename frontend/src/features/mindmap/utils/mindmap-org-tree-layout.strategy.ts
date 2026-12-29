import dagre from '@dagrejs/dagre';
import {
  MindmapBranchSide,
  MindmapDirection,
  resolveEffectiveDirection,
} from '../constants/mindmap.constants';
import type { MindmapTreeModel } from './mindmap-tree.util';
import {
  buildNearestEdgeGeometry,
  buildVerticalEdgeGeometry,
  resolveEdgeStyleForParent,
  routeTreeEdges,
} from './mindmap-edge-routing.util';
import {
  GAP,
  NodeVisualVariant,
  estimateNodeSize,
  placeStickyAndOrphans,
  putPlacement,
  resolveNodeVisualVariant,
  visibleChildren,
  type LayoutStrategyContext,
  type MindmapLayoutResult,
  type MindmapLayoutStrategy,
  type NodeLayoutPlacement,
  type RoutedEdgeGeometry,
} from './mindmap-layout-geometry.util';

function groupNodesByDepth(
  visited: Set<string>,
  placements: Map<string, NodeLayoutPlacement>,
  depthMap: ReadonlyMap<string, number>,
): Map<number, string[]> {
  const ranks = new Map<number, string[]>();
  for (const id of visited) {
    if (!placements.has(id)) continue;
    const depth = depthMap.get(id) ?? 0;
    const bucket = ranks.get(depth);
    if (bucket) bucket.push(id);
    else ranks.set(depth, [id]);
  }
  return ranks;
}

function alignOrgRanksByEdge(
  ctx: LayoutStrategyContext,
  visited: Set<string>,
  placements: Map<string, NodeLayoutPlacement>,
  isUp: boolean,
  rankGap: number,
): void {
  const rootId = ctx.tree.rootId;
  const rootPlace = rootId ? placements.get(rootId) : undefined;
  if (!rootPlace) return;

  const ranks = groupNodesByDepth(visited, placements, ctx.tree.depthMap);
  const depths = Array.from(ranks.keys()).sort((a, b) => a - b);
  let cursorY = isUp ? rootPlace.y + rootPlace.height : rootPlace.y;

  for (const depth of depths) {
    const ids = ranks.get(depth)!;
    const maxHeight = ids.reduce(
      (maxH, id) => Math.max(maxH, placements.get(id)!.height),
      0,
    );
    for (const id of ids) {
      const place = placements.get(id)!;
      placements.set(id, {
        ...place,
        y: Math.round(isUp ? cursorY - place.height : cursorY),
      });
    }
    cursorY = isUp ? cursorY - maxHeight - rankGap : cursorY + maxHeight + rankGap;
  }
}

function computeSingleParentBusY(
  parent: NodeLayoutPlacement,
  placedChildren: NodeLayoutPlacement[],
  isUp: boolean,
): number {
  if (isUp) {
    const fromTop = parent.y;
    const childBottom = Math.max(...placedChildren.map((c) => c.y + c.height));
    const rawBusY = Math.round(fromTop - (fromTop - childBottom) * 0.42);
    return Math.round(
      Math.min(fromTop - 12, Math.max(rawBusY, childBottom + GAP.ORG_BUS_MIN_CLEARANCE)),
    );
  }
  const fromBottom = parent.y + parent.height;
  const childTop = Math.min(...placedChildren.map((c) => c.y));
  const rawBusY = Math.round(fromBottom + (childTop - fromBottom) * 0.42);
  return Math.round(
    Math.max(fromBottom + 12, Math.min(rawBusY, childTop - GAP.ORG_BUS_MIN_CLEARANCE)),
  );
}

function computeOrgParentBusY(
  tree: MindmapTreeModel,
  placements: Map<string, NodeLayoutPlacement>,
  isUp: boolean,
): Map<string, number> {
  const busMap = new Map<string, number>();
  for (const [parentId, childIds] of tree.childrenMap) {
    const parent = placements.get(parentId);
    if (!parent) continue;
    const placedChildren = childIds
      .filter((id) => !tree.hiddenNodeIds.has(id))
      .map((id) => placements.get(id))
      .filter((p): p is NodeLayoutPlacement => Boolean(p));
    if (placedChildren.length === 0) continue;
    busMap.set(parentId, computeSingleParentBusY(parent, placedChildren, isUp));
  }
  return busMap;
}

function buildDagreOrgPlacements(
  ctx: LayoutStrategyContext,
  placements: Map<string, NodeLayoutPlacement>,
  isUp: boolean,
): void {
  if (!ctx.tree.rootId) return;
  const hasLabeledEdge = ctx.tree.treeEdges.some((edge) => Boolean(edge.label?.trim()));
  const rankGap = hasLabeledEdge ? GAP.ORG_LABELED_Y : GAP.ORG_Y;
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: isUp ? 'BT' : 'TB', nodesep: GAP.ORG_X, ranksep: rankGap });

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
  alignOrgRanksByEdge(ctx, visited, placements, isUp, rankGap);
}

export class OrgChartLayoutStrategy implements MindmapLayoutStrategy {
  compute(ctx: LayoutStrategyContext): MindmapLayoutResult {
    const placements = new Map<string, NodeLayoutPlacement>();
    const routedEdges = new Map<string, RoutedEdgeGeometry>();
    const isUp = resolveEffectiveDirection(ctx.structure, ctx.direction) === MindmapDirection.UP;

    buildDagreOrgPlacements(ctx, placements, isUp);
    placeStickyAndOrphans(ctx, placements);

    const parentBusY = computeOrgParentBusY(ctx.tree, placements, isUp);
    for (const edge of ctx.tree.treeEdges) {
      const from = placements.get(edge.fromId);
      const to = placements.get(edge.toId);
      if (!from || !to) continue;
      routedEdges.set(
        edge.id,
        buildVerticalEdgeGeometry(
          from,
          to,
          resolveEdgeStyleForParent(edge.fromId, ctx),
          isUp,
          parentBusY.get(edge.fromId),
          Boolean(edge.label?.trim()),
        ),
      );
    }
    routeTreeEdges(ctx.tree.crossEdges, placements, ctx, buildNearestEdgeGeometry, routedEdges);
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

export class TreeChartLayoutStrategy implements MindmapLayoutStrategy {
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
