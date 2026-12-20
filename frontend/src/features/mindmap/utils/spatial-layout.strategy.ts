import dagre from '@dagrejs/dagre';
import type { FlowNodeDimensions } from '../hooks/use-flow-node-dimensions';
import {
  SPATIAL_LAYOUT,
  type SpatialCanvasNode,
} from '../services/concept-canvas.service';

export const SPATIAL_AUTO_LAYOUT = {
  COLUMN_GAP_X: 190,
  SIBLING_GAP_Y: 48,
  SAME_COLUMN_THRESHOLD_X: 260,
  FALLBACK_EXPANDED_HEIGHT: 460,
  FALLBACK_COLLAPSED_HEIGHT: 155,
  FALLBACK_LOADING_HEIGHT: 240,
} as const;

export enum SpatialLayoutMode {
  INCREMENTAL_REPULSION = 'INCREMENTAL_REPULSION',
  DAGRE_TREE = 'DAGRE_TREE',
}

export interface SpatialLayoutStrategy {
  compute(
    nodes: readonly SpatialCanvasNode[],
    measuredMap: ReadonlyMap<string, FlowNodeDimensions>,
  ): SpatialCanvasNode[];
}

export function resolveSpatialNodeSize(
  node: SpatialCanvasNode,
  measuredMap: ReadonlyMap<string, FlowNodeDimensions>,
): FlowNodeDimensions {
  const measured = measuredMap.get(node.id);
  if (measured && measured.width > 10 && measured.height > 10) {
    return measured;
  }
  if (node.collapsed) {
    return {
      width: SPATIAL_LAYOUT.CARD_WIDTH,
      height: SPATIAL_AUTO_LAYOUT.FALLBACK_COLLAPSED_HEIGHT,
    };
  }
  if (node.loading && node.versions.length === 0) {
    return {
      width: SPATIAL_LAYOUT.CARD_WIDTH,
      height: SPATIAL_AUTO_LAYOUT.FALLBACK_LOADING_HEIGHT,
    };
  }
  return {
    width: SPATIAL_LAYOUT.CARD_WIDTH,
    height: SPATIAL_AUTO_LAYOUT.FALLBACK_EXPANDED_HEIGHT,
  };
}

/**
 * Tính toạ độ cho node con mới dựa trên chiều cao thực tế đã đo (`measuredMap`),
 * thay vì dùng hằng số cứng gây đè thẻ khi thẻ phía trên dài.
 */
export function computeNextSpatialPositionMeasured(
  existingNodes: readonly SpatialCanvasNode[],
  parentNode: SpatialCanvasNode | null,
  siblingIndex: number,
  measuredMap: ReadonlyMap<string, FlowNodeDimensions>,
): { x: number; y: number } {
  if (!parentNode) {
    return { x: SPATIAL_LAYOUT.ROOT_X, y: SPATIAL_LAYOUT.ROOT_Y };
  }

  const parentSize = resolveSpatialNodeSize(parentNode, measuredMap);
  const targetX = Math.round(
    parentNode.x + parentSize.width + SPATIAL_AUTO_LAYOUT.COLUMN_GAP_X,
  );
  const centeredSlot = siblingIndex - 1;
  let targetY = Math.round(parentNode.y + centeredSlot * SPATIAL_LAYOUT.CHILD_SPREAD_Y);

  const sameColumnNodes = existingNodes
    .filter((n) => Math.abs(n.x - targetX) < SPATIAL_AUTO_LAYOUT.SAME_COLUMN_THRESHOLD_X)
    .sort((a, b) => a.y - b.y);

  const newCardHeight = SPATIAL_AUTO_LAYOUT.FALLBACK_LOADING_HEIGHT;
  for (const existing of sameColumnNodes) {
    const existingBottom =
      existing.y +
      resolveSpatialNodeSize(existing, measuredMap).height +
      SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y;
    const candidateBottom = targetY + newCardHeight + SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y;
    const overlaps = targetY < existingBottom && candidateBottom > existing.y;
    if (overlaps) {
      targetY = Math.round(existingBottom);
    }
  }

  return { x: targetX, y: targetY };
}

/**
 * Chiến lược 1: Đẩy dãn cục bộ các thẻ bị chồng lấn theo chiều dọc trong cùng cột.
 * Giữ nguyên tham chiếu mảng nếu không có thẻ nào bị đè (0 re-render thừa).
 */
class IncrementalColumnRepulsionStrategy implements SpatialLayoutStrategy {
  compute(
    nodes: readonly SpatialCanvasNode[],
    measuredMap: ReadonlyMap<string, FlowNodeDimensions>,
  ): SpatialCanvasNode[] {
    if (nodes.length < 2) return nodes as SpatialCanvasNode[];

    const sorted = [...nodes].sort((a, b) => a.y - b.y || a.x - b.x);
    const adjustedY = new Map<string, number>();

    for (let i = 0; i < sorted.length; i += 1) {
      const current = sorted[i];
      const currentY = adjustedY.get(current.id) ?? current.y;
      const currentSize = resolveSpatialNodeSize(current, measuredMap);
      const minNextY = Math.round(
        currentY + currentSize.height + SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y,
      );

      for (let j = i + 1; j < sorted.length; j += 1) {
        const other = sorted[j];
        const horizontallyClose =
          Math.abs(other.x - current.x) < SPATIAL_AUTO_LAYOUT.SAME_COLUMN_THRESHOLD_X;
        if (!horizontallyClose) continue;

        const otherY = adjustedY.get(other.id) ?? other.y;
        if (otherY < minNextY) {
          adjustedY.set(other.id, minNextY);
        }
      }
    }

    if (adjustedY.size === 0) return nodes as SpatialCanvasNode[];

    return nodes.map((node) => {
      const nextY = adjustedY.get(node.id);
      return nextY !== undefined && nextY !== node.y ? { ...node, y: nextY } : node;
    });
  }
}

/**
 * Chiến lược 2: Sắp xếp lại toàn bộ cây khái niệm từ trái sang phải bằng Dagre
 * dựa trên kích thước thực tế từng thẻ, neo gốc ở (ROOT_X, ROOT_Y).
 */
class DagreTreeSpatialLayoutStrategy implements SpatialLayoutStrategy {
  compute(
    nodes: readonly SpatialCanvasNode[],
    measuredMap: ReadonlyMap<string, FlowNodeDimensions>,
  ): SpatialCanvasNode[] {
    if (nodes.length === 0) return [];
    if (nodes.length === 1) {
      const only = nodes[0];
      return [{ ...only, x: SPATIAL_LAYOUT.ROOT_X, y: SPATIAL_LAYOUT.ROOT_Y }];
    }

    const g = new dagre.graphlib.Graph();
    g.setDefaultEdgeLabel(() => ({}));
    g.setGraph({
      rankdir: 'LR',
      nodesep: SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y,
      ranksep: SPATIAL_AUTO_LAYOUT.COLUMN_GAP_X,
      marginx: 0,
      marginy: 0,
    });

    const nodeIds = new Set(nodes.map((n) => n.id));
    for (const node of nodes) {
      const size = resolveSpatialNodeSize(node, measuredMap);
      g.setNode(node.id, { width: size.width, height: size.height });
    }
    for (const node of nodes) {
      if (node.parentId && nodeIds.has(node.parentId)) {
        g.setEdge(node.parentId, node.id);
      }
    }

    dagre.layout(g);

    const rawTopLeft = new Map<string, { x: number; y: number }>();
    let minX = Infinity;
    let minY = Infinity;
    for (const node of nodes) {
      const laid = g.node(node.id);
      if (!laid) continue;
      const x = Math.round(laid.x - laid.width / 2);
      const y = Math.round(laid.y - laid.height / 2);
      rawTopLeft.set(node.id, { x, y });
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
    }

    const shiftX = Number.isFinite(minX) ? SPATIAL_LAYOUT.ROOT_X - minX : 0;
    const shiftY = Number.isFinite(minY) ? SPATIAL_LAYOUT.ROOT_Y - minY : 0;

    return nodes.map((node) => {
      const pos = rawTopLeft.get(node.id);
      return pos ? { ...node, x: pos.x + shiftX, y: pos.y + shiftY } : node;
    });
  }
}

const SPATIAL_LAYOUT_STRATEGIES: Record<SpatialLayoutMode, SpatialLayoutStrategy> = {
  [SpatialLayoutMode.INCREMENTAL_REPULSION]: new IncrementalColumnRepulsionStrategy(),
  [SpatialLayoutMode.DAGRE_TREE]: new DagreTreeSpatialLayoutStrategy(),
};

export function applySpatialLayoutStrategy(
  mode: SpatialLayoutMode,
  nodes: readonly SpatialCanvasNode[],
  measuredMap: ReadonlyMap<string, FlowNodeDimensions>,
): SpatialCanvasNode[] {
  return SPATIAL_LAYOUT_STRATEGIES[mode].compute(nodes, measuredMap);
}
