import {
  MindmapBranchSide,
  MindmapDirection,
  MindmapEdgeStyle,
  resolveEffectiveDirection,
} from '../constants/mindmap.constants';
import type { MindmapNode } from '../services/mindmap.service';
import type { MindmapTreeModel } from './mindmap-tree.util';
import {
  buildHorizontalEdgeGeometry,
  buildNearestEdgeGeometry,
  routeTreeEdges,
} from './mindmap-edge-routing.util';
import {
  GAP,
  SpanAxis,
  computeSubtreeSpan,
  estimateNodeSize,
  placeHorizontalSubtree,
  placeStickyAndOrphans,
  resolveNodeVisualVariant,
  visibleChildren,
  type LayoutStrategyContext,
  type MindmapLayoutResult,
  type MindmapLayoutStrategy,
  type NodeLayoutPlacement,
  type RoutedEdgeGeometry,
} from './mindmap-layout-geometry.util';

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

export class FishboneLayoutStrategy implements MindmapLayoutStrategy {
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

export class TimelineLayoutStrategy implements MindmapLayoutStrategy {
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

export class FreeformLayoutStrategy implements MindmapLayoutStrategy {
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
