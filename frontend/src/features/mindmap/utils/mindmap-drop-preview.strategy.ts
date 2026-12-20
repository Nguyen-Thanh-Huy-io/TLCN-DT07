import { Position, getBezierPath } from '@xyflow/react';
import {
  MindmapBranchSide,
  MindmapDirection,
  MindmapStructure,
  resolveEffectiveDirection,
} from '../constants/mindmap.constants';
import type { MindmapLayoutResult, NodeLayoutPlacement } from './mindmap-layout.strategy';
import {
  MindmapDropPosition,
  collectDescendantIds,
  type MindmapTreeModel,
} from './mindmap-tree.util';

export const DROP_PREVIEW_CONFIG = {
  MAGNETIC_RADIUS_PX: 135,
  PILL_WIDTH: 74,
  PILL_HEIGHT: 26,
  CHILD_GAP_X: 48,
  SIBLING_GAP_Y: 10,
  ORG_CHILD_GAP_Y: 42,
  ORG_SIBLING_GAP_X: 16,
  BEFORE_RATIO: 0.28,
  AFTER_RATIO: 0.72,
  FILL_COLOR: '#38BDF8',
  STROKE_COLOR: '#7DD3FC',
} as const;

export interface CanvasDropPreview {
  readonly draggedId: string;
  readonly targetNodeId: string;
  readonly position: MindmapDropPosition;
  readonly parentId: string;
  readonly preferredSide?: MindmapBranchSide;
  readonly pillRect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly connectorPath: string;
}

export interface CanvasDropResolutionContext {
  readonly draggedId: string;
  readonly pointerX: number;
  readonly pointerY: number;
  readonly structure: MindmapStructure;
  readonly direction?: MindmapDirection;
  readonly tree: MindmapTreeModel;
  readonly layout: MindmapLayoutResult;
}

export interface CanvasDropResolverStrategy {
  resolve(ctx: CanvasDropResolutionContext): CanvasDropPreview | null;
}

function distancePointToBox(px: number, py: number, box: NodeLayoutPlacement): number {
  const clampedX = Math.max(box.x, Math.min(px, box.x + box.width));
  const clampedY = Math.max(box.y, Math.min(py, box.y + box.height));
  return Math.hypot(px - clampedX, py - clampedY);
}

function findNearestDropCandidate(
  ctx: CanvasDropResolutionContext,
): { id: string; placement: NodeLayoutPlacement } | null {
  const { draggedId, pointerX, pointerY, tree, layout } = ctx;
  if (draggedId === tree.rootId) return null;

  const excluded = collectDescendantIds(tree.childrenMap, draggedId);
  excluded.add(draggedId);

  let bestId: string | null = null;
  let bestPlacement: NodeLayoutPlacement | null = null;
  let bestDist: number = DROP_PREVIEW_CONFIG.MAGNETIC_RADIUS_PX;

  for (const [id, placement] of layout.placements.entries()) {
    if (excluded.has(id) || tree.stickyNodeIds.has(id)) continue;
    const dist = distancePointToBox(pointerX, pointerY, placement);
    if (dist < bestDist) {
      bestDist = dist;
      bestId = id;
      bestPlacement = placement;
    }
  }

  return bestId && bestPlacement ? { id: bestId, placement: bestPlacement } : null;
}

function buildHorizontalChildPreview(
  draggedId: string,
  targetId: string,
  targetBox: NodeLayoutPlacement,
  side: MindmapBranchSide,
  preferredSide?: MindmapBranchSide,
): CanvasDropPreview {
  const isLeft = side === MindmapBranchSide.LEFT;
  const pillX = isLeft
    ? Math.round(targetBox.x - DROP_PREVIEW_CONFIG.CHILD_GAP_X - DROP_PREVIEW_CONFIG.PILL_WIDTH)
    : Math.round(targetBox.x + targetBox.width + DROP_PREVIEW_CONFIG.CHILD_GAP_X);
  const pillY = Math.round(
    targetBox.y + targetBox.height / 2 - DROP_PREVIEW_CONFIG.PILL_HEIGHT / 2,
  );

  const sourceX = isLeft ? targetBox.x : targetBox.x + targetBox.width;
  const sourceY = targetBox.y + targetBox.height / 2;
  const targetX = isLeft ? pillX + DROP_PREVIEW_CONFIG.PILL_WIDTH : pillX;
  const targetY = pillY + DROP_PREVIEW_CONFIG.PILL_HEIGHT / 2;

  const [connectorPath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition: isLeft ? Position.Left : Position.Right,
    targetX,
    targetY,
    targetPosition: isLeft ? Position.Right : Position.Left,
  });

  return {
    draggedId,
    targetNodeId: targetId,
    position: MindmapDropPosition.INSIDE,
    parentId: targetId,
    preferredSide,
    pillRect: {
      x: pillX,
      y: pillY,
      width: DROP_PREVIEW_CONFIG.PILL_WIDTH,
      height: DROP_PREVIEW_CONFIG.PILL_HEIGHT,
    },
    connectorPath,
  };
}

function buildHorizontalSiblingPreview(
  draggedId: string,
  targetId: string,
  targetBox: NodeLayoutPlacement,
  parentId: string,
  parentBox: NodeLayoutPlacement | undefined,
  position: MindmapDropPosition.BEFORE | MindmapDropPosition.AFTER,
): CanvasDropPreview {
  const isLeft = targetBox.side === MindmapBranchSide.LEFT;
  const pillX = isLeft
    ? Math.round(targetBox.x + targetBox.width - DROP_PREVIEW_CONFIG.PILL_WIDTH)
    : Math.round(targetBox.x);
  const pillY =
    position === MindmapDropPosition.BEFORE
      ? Math.round(targetBox.y - DROP_PREVIEW_CONFIG.PILL_HEIGHT - DROP_PREVIEW_CONFIG.SIBLING_GAP_Y)
      : Math.round(targetBox.y + targetBox.height + DROP_PREVIEW_CONFIG.SIBLING_GAP_Y);

  const anchor = parentBox ?? targetBox;
  const sourceX = isLeft ? anchor.x : anchor.x + anchor.width;
  const sourceY = anchor.y + anchor.height / 2;
  const targetX = isLeft ? pillX + DROP_PREVIEW_CONFIG.PILL_WIDTH : pillX;
  const targetY = pillY + DROP_PREVIEW_CONFIG.PILL_HEIGHT / 2;

  const [connectorPath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition: isLeft ? Position.Left : Position.Right,
    targetX,
    targetY,
    targetPosition: isLeft ? Position.Right : Position.Left,
  });

  return {
    draggedId,
    targetNodeId: targetId,
    position,
    parentId,
    pillRect: {
      x: pillX,
      y: pillY,
      width: DROP_PREVIEW_CONFIG.PILL_WIDTH,
      height: DROP_PREVIEW_CONFIG.PILL_HEIGHT,
    },
    connectorPath,
  };
}

function classifyHorizontalDropZone(
  pointerX: number,
  pointerY: number,
  targetBox: NodeLayoutPlacement,
): MindmapDropPosition {
  const isLeft = targetBox.side === MindmapBranchSide.LEFT;
  const inOuterChildZone = isLeft
    ? pointerX < targetBox.x + targetBox.width * 0.25
    : pointerX > targetBox.x + targetBox.width * 0.75;
  if (inOuterChildZone) return MindmapDropPosition.INSIDE;

  const relY = (pointerY - targetBox.y) / Math.max(1, targetBox.height);
  if (relY < DROP_PREVIEW_CONFIG.BEFORE_RATIO) return MindmapDropPosition.BEFORE;
  if (relY > DROP_PREVIEW_CONFIG.AFTER_RATIO) return MindmapDropPosition.AFTER;
  return MindmapDropPosition.INSIDE;
}

class HorizontalTreeDropStrategy implements CanvasDropResolverStrategy {
  resolve(ctx: CanvasDropResolutionContext): CanvasDropPreview | null {
    const candidate = findNearestDropCandidate(ctx);
    if (!candidate) return null;

    const { id: targetId, placement: targetBox } = candidate;
    const { draggedId, pointerX, pointerY, structure, tree, layout } = ctx;

    if (targetId === tree.rootId) {
      const effectiveDir = resolveEffectiveDirection(structure, ctx.direction);
      const targetCenterX = targetBox.x + targetBox.width / 2;
      const isTwoSidedRoot =
        effectiveDir === MindmapDirection.BOTH ||
        effectiveDir === MindmapDirection.VERTICAL ||
        structure === MindmapStructure.BUBBLE_MAP;
      const side =
        effectiveDir === MindmapDirection.LEFT
          ? MindmapBranchSide.LEFT
          : isTwoSidedRoot && pointerX < targetCenterX
            ? MindmapBranchSide.LEFT
            : MindmapBranchSide.RIGHT;
      const preferredSide =
        structure === MindmapStructure.MIND_MAP && effectiveDir === MindmapDirection.BOTH
          ? side
          : undefined;
      return buildHorizontalChildPreview(draggedId, targetId, targetBox, side, preferredSide);
    }

    const position = classifyHorizontalDropZone(pointerX, pointerY, targetBox);
    if (position === MindmapDropPosition.INSIDE) {
      const side =
        targetBox.side === MindmapBranchSide.LEFT
          ? MindmapBranchSide.LEFT
          : MindmapBranchSide.RIGHT;
      return buildHorizontalChildPreview(draggedId, targetId, targetBox, side);
    }

    const parentId = tree.parentMap.get(targetId) ?? tree.rootId;
    if (!parentId) return null;
    return buildHorizontalSiblingPreview(
      draggedId,
      targetId,
      targetBox,
      parentId,
      layout.placements.get(parentId),
      position,
    );
  }
}

function classifyVerticalOrgDropZone(
  pointerX: number,
  pointerY: number,
  targetBox: NodeLayoutPlacement,
  isRoot: boolean,
  isUp: boolean,
): MindmapDropPosition {
  if (isRoot) return MindmapDropPosition.INSIDE;
  const inChildBand = isUp
    ? pointerY < targetBox.y + targetBox.height * 0.35
    : pointerY > targetBox.y + targetBox.height * 0.65;
  if (inChildBand) return MindmapDropPosition.INSIDE;

  const relX = (pointerX - targetBox.x) / Math.max(1, targetBox.width);
  if (relX < DROP_PREVIEW_CONFIG.BEFORE_RATIO) return MindmapDropPosition.BEFORE;
  if (relX > DROP_PREVIEW_CONFIG.AFTER_RATIO) return MindmapDropPosition.AFTER;
  return MindmapDropPosition.INSIDE;
}

function buildOrgConnector(
  sourceBox: NodeLayoutPlacement,
  pillX: number,
  pillY: number,
  isUp: boolean,
): string {
  const [connectorPath] = getBezierPath({
    sourceX: sourceBox.x + sourceBox.width / 2,
    sourceY: isUp ? sourceBox.y : sourceBox.y + sourceBox.height,
    sourcePosition: isUp ? Position.Top : Position.Bottom,
    targetX: pillX + DROP_PREVIEW_CONFIG.PILL_WIDTH / 2,
    targetY: isUp ? pillY + DROP_PREVIEW_CONFIG.PILL_HEIGHT : pillY,
    targetPosition: isUp ? Position.Bottom : Position.Top,
  });
  return connectorPath;
}

function buildOrgPillRect(x: number, y: number) {
  return {
    x,
    y,
    width: DROP_PREVIEW_CONFIG.PILL_WIDTH,
    height: DROP_PREVIEW_CONFIG.PILL_HEIGHT,
  };
}

class VerticalOrgDropStrategy implements CanvasDropResolverStrategy {
  resolve(ctx: CanvasDropResolutionContext): CanvasDropPreview | null {
    const candidate = findNearestDropCandidate(ctx);
    if (!candidate) return null;

    const { id: targetId, placement: targetBox } = candidate;
    const { draggedId, pointerX, pointerY, structure, direction, tree, layout } = ctx;
    const isUp = resolveEffectiveDirection(structure, direction) === MindmapDirection.UP;
    const position = classifyVerticalOrgDropZone(
      pointerX,
      pointerY,
      targetBox,
      targetId === tree.rootId,
      isUp,
    );

    if (position === MindmapDropPosition.INSIDE) {
      const pillX = Math.round(
        targetBox.x + targetBox.width / 2 - DROP_PREVIEW_CONFIG.PILL_WIDTH / 2,
      );
      const pillY = isUp
        ? Math.round(targetBox.y - DROP_PREVIEW_CONFIG.ORG_CHILD_GAP_Y - DROP_PREVIEW_CONFIG.PILL_HEIGHT)
        : Math.round(targetBox.y + targetBox.height + DROP_PREVIEW_CONFIG.ORG_CHILD_GAP_Y);
      return {
        draggedId,
        targetNodeId: targetId,
        position,
        parentId: targetId,
        pillRect: buildOrgPillRect(pillX, pillY),
        connectorPath: buildOrgConnector(targetBox, pillX, pillY, isUp),
      };
    }

    const parentId = tree.parentMap.get(targetId) ?? tree.rootId;
    if (!parentId) return null;
    const parentBox = layout.placements.get(parentId) ?? targetBox;
    const pillX =
      position === MindmapDropPosition.BEFORE
        ? Math.round(targetBox.x - DROP_PREVIEW_CONFIG.PILL_WIDTH - DROP_PREVIEW_CONFIG.ORG_SIBLING_GAP_X)
        : Math.round(targetBox.x + targetBox.width + DROP_PREVIEW_CONFIG.ORG_SIBLING_GAP_X);
    const pillY = Math.round(
      targetBox.y + targetBox.height / 2 - DROP_PREVIEW_CONFIG.PILL_HEIGHT / 2,
    );
    return {
      draggedId,
      targetNodeId: targetId,
      position,
      parentId,
      pillRect: buildOrgPillRect(pillX, pillY),
      connectorPath: buildOrgConnector(parentBox, pillX, pillY, isUp),
    };
  }
}

const HORIZONTAL_STRATEGY = new HorizontalTreeDropStrategy();
const VERTICAL_ORG_STRATEGY = new VerticalOrgDropStrategy();

const DROP_STRATEGIES: Record<MindmapStructure, CanvasDropResolverStrategy | null> = {
  [MindmapStructure.MIND_MAP]: HORIZONTAL_STRATEGY,
  [MindmapStructure.TREE_CHART]: HORIZONTAL_STRATEGY,
  [MindmapStructure.LOGIC_CHART]: HORIZONTAL_STRATEGY,
  [MindmapStructure.FISHBONE]: HORIZONTAL_STRATEGY,
  [MindmapStructure.BUBBLE_MAP]: HORIZONTAL_STRATEGY,
  [MindmapStructure.TIMELINE]: HORIZONTAL_STRATEGY,
  [MindmapStructure.ORG_CHART]: VERTICAL_ORG_STRATEGY,
  [MindmapStructure.FREEFORM]: null,
};

export function resolveCanvasDropPreview(
  ctx: CanvasDropResolutionContext,
): CanvasDropPreview | null {
  const strategy = DROP_STRATEGIES[ctx.structure];
  return strategy ? strategy.resolve(ctx) : null;
}
