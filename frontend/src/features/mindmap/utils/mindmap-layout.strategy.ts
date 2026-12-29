import {
  MindmapBranchSide,
  MindmapDirection,
  MindmapStructure,
  resolveEffectiveDirection,
} from '../constants/mindmap.constants';
import { BubbleMapLayoutStrategy } from './mindmap-bubble-layout.strategy';
import {
  buildHorizontalEdgeGeometry,
  buildNearestEdgeGeometry,
  routeTreeEdges,
} from './mindmap-edge-routing.util';
import {
  GAP,
  NodeVisualVariant,
  SpanAxis,
  computeFitViewportFromPlacements,
  computeSubtreeSpan,
  estimateEdgeLabelWidth,
  estimateNodeSize,
  placeHorizontalSubtree,
  placeStickyAndOrphans,
  resolveHorizontalBranchGap,
  resolveNodeVisualVariant,
  splitSideBranches,
  visibleChildren,
  type LayoutStrategyContext,
  type MindmapLayoutResult,
  type MindmapLayoutStrategy,
  type NodeLayoutPlacement,
  type NodeRectSize,
  type RoutedEdgeGeometry,
} from './mindmap-layout-geometry.util';
import {
  FishboneLayoutStrategy,
  FreeformLayoutStrategy,
  TimelineLayoutStrategy,
} from './mindmap-linear-layout.strategy';
import {
  OrgChartLayoutStrategy,
  TreeChartLayoutStrategy,
} from './mindmap-org-tree-layout.strategy';

export {
  NodeVisualVariant,
  buildNearestEdgeGeometry,
  computeFitViewportFromPlacements,
  estimateEdgeLabelWidth,
  estimateNodeSize,
  resolveNodeVisualVariant,
};
export type {
  LayoutStrategyContext,
  MindmapLayoutResult,
  MindmapLayoutStrategy,
  NodeLayoutPlacement,
  NodeRectSize,
  RoutedEdgeGeometry,
};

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
