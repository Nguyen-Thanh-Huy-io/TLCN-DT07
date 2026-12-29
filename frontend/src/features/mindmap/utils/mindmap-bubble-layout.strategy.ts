import { MindmapBranchSide } from '../constants/mindmap.constants';
import type { MindmapNode } from '../services/mindmap.service';
import {
  buildNearestEdgeGeometry,
  routeTreeEdges,
} from './mindmap-edge-routing.util';
import {
  GAP,
  NodeVisualVariant,
  estimateNodeSize,
  placeStickyAndOrphans,
  resolveNodeVisualVariant,
  visibleChildren,
  type LayoutStrategyContext,
  type MindmapLayoutResult,
  type MindmapLayoutStrategy,
  type NodeLayoutPlacement,
  type NodeRectSize,
  type RoutedEdgeGeometry,
} from './mindmap-layout-geometry.util';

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

export class BubbleMapLayoutStrategy implements MindmapLayoutStrategy {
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
