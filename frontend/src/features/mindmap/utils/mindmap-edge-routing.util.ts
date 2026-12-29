import {
  Position,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
} from '@xyflow/react';
import {
  MindmapBranchSide,
  MindmapEdgeStyle,
} from '../constants/mindmap.constants';
import type { MindmapEdge } from '../services/mindmap.service';
import {
  GAP,
  NodeVisualVariant,
  type LayoutStrategyContext,
  type NodeLayoutPlacement,
  type RoutedEdgeGeometry,
} from './mindmap-layout-geometry.util';

const HORIZONTAL_TRUNK_OFFSET = 26;

function computeFlowEdgePath(
  sourceX: number,
  sourceY: number,
  sourcePosition: Position,
  targetX: number,
  targetY: number,
  targetPosition: Position,
  edgeStyle: MindmapEdgeStyle,
  defaultStep = false,
  centerY?: number,
): { d: string; midX: number; midY: number } {
  const params = { sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition };
  if (edgeStyle === MindmapEdgeStyle.STRAIGHT) {
    const [d, midX, midY] = getStraightPath(params);
    return { d, midX, midY };
  }
  if (edgeStyle === MindmapEdgeStyle.STEP || (defaultStep && edgeStyle === MindmapEdgeStyle.AUTO)) {
    const [d, midX, midY] = getSmoothStepPath({
      ...params,
      borderRadius: 6,
      ...(centerY !== undefined ? { centerY } : {}),
    });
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

export function buildHorizontalEdgeGeometry(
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

export function buildVerticalEdgeGeometry(
  from: NodeLayoutPlacement,
  to: NodeLayoutPlacement,
  edgeStyle: MindmapEdgeStyle,
  isUp = false,
  sharedBusY?: number,
  hasLabel = false,
): RoutedEdgeGeometry {
  const routed = computeFlowEdgePath(
    from.x + from.width / 2,
    isUp ? from.y : from.y + from.height,
    isUp ? Position.Top : Position.Bottom,
    to.x + to.width / 2,
    isUp ? to.y + to.height : to.y,
    isUp ? Position.Bottom : Position.Top,
    edgeStyle,
    true,
    sharedBusY,
  );
  if (!hasLabel) return routed;
  return {
    ...routed,
    midX: to.x + to.width / 2,
    midY: isUp ? to.y + to.height + GAP.ORG_LABEL_OFFSET_Y : to.y - GAP.ORG_LABEL_OFFSET_Y,
  };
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

export function resolveEdgeStyleForParent(
  fromId: string,
  ctx: LayoutStrategyContext,
): MindmapEdgeStyle {
  const override = ctx.tree.nodeMap.get(fromId)?.style?.childEdgeStyle;
  return override && override !== MindmapEdgeStyle.AUTO ? override : ctx.edgeStyle;
}

export function routeTreeEdges(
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
