import { describe, expect, it } from 'vitest';
import type { FlowNodeDimensions } from '@/features/mindmap/hooks/use-flow-node-dimensions';
import {
  SPATIAL_LAYOUT,
  type SpatialCanvasNode,
} from '@/features/mindmap/services/concept-canvas.service';
import {
  SPATIAL_AUTO_LAYOUT,
  SpatialLayoutMode,
  applySpatialLayoutStrategy,
  computeNextSpatialPositionMeasured,
} from '@/features/mindmap/utils/spatial-layout.strategy';

function makeSpatialNode(
  id: string,
  parentId: string | null,
  x: number,
  y: number,
  collapsed = false,
): SpatialCanvasNode {
  return {
    id,
    parentId,
    prompt: `Khái niệm ${id}`,
    x,
    y,
    loading: false,
    error: null,
    collapsed,
    versions: [],
    versionIndex: 0,
  };
}

describe('spatial-layout.strategy', () => {
  it('spawns new sibling below the actual measured bottom of tall cards', () => {
    const root = makeSpatialNode('n1', null, 120, 140);
    const tallSibling = makeSpatialNode('n2', 'n1', 750, 140);
    const measured = new Map<string, FlowNodeDimensions>([
      ['n1', { width: 440, height: 520 }],
      ['n2', { width: 440, height: 1180 }],
    ]);

    const nextPos = computeNextSpatialPositionMeasured(
      [root, tallSibling],
      root,
      1,
      measured,
    );

    expect(nextPos.x).toBe(120 + 440 + SPATIAL_AUTO_LAYOUT.COLUMN_GAP_X);
    expect(nextPos.y).toBeGreaterThanOrEqual(
      140 + 1180 + SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y,
    );
  });

  it('pushes overlapping cards in the same column apart using real measured heights', () => {
    const n1 = makeSpatialNode('n1', null, 120, 140);
    const n2 = makeSpatialNode('n2', 'n1', 750, 140);
    const n3 = makeSpatialNode('n3', 'n1', 750, 620);
    const n4 = makeSpatialNode('n4', 'n1', 750, 1100);
    const measured = new Map<string, FlowNodeDimensions>([
      ['n1', { width: 440, height: 500 }],
      ['n2', { width: 440, height: 920 }],
      ['n3', { width: 440, height: 780 }],
      ['n4', { width: 440, height: 420 }],
    ]);

    const laidOut = applySpatialLayoutStrategy(
      SpatialLayoutMode.INCREMENTAL_REPULSION,
      [n1, n2, n3, n4],
      measured,
    );

    const byId = new Map(laidOut.map((n) => [n.id, n]));
    expect(byId.get('n1')?.y).toBe(140);
    expect(byId.get('n2')?.y).toBe(140);
    expect(byId.get('n3')?.y).toBe(140 + 920 + SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y);
    expect(byId.get('n4')?.y).toBe(
      140 + 920 + SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y + 780 + SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y,
    );
  });

  it('returns the exact same array reference when no column overlaps exist', () => {
    const nodes = [
      makeSpatialNode('n1', null, 120, 140),
      makeSpatialNode('n2', 'n1', 750, 140),
      makeSpatialNode('n3', 'n1', 750, 900),
    ];
    const measured = new Map<string, FlowNodeDimensions>([
      ['n1', { width: 440, height: 420 }],
      ['n2', { width: 440, height: 460 }],
      ['n3', { width: 440, height: 460 }],
    ]);

    const result = applySpatialLayoutStrategy(
      SpatialLayoutMode.INCREMENTAL_REPULSION,
      nodes,
      measured,
    );
    expect(result).toBe(nodes);
  });

  it('computes a non-overlapping left-to-right Dagre tree layout anchored at ROOT_X/ROOT_Y', () => {
    const nodes = [
      makeSpatialNode('n1', null, 999, 999),
      makeSpatialNode('n2', 'n1', 100, 100),
      makeSpatialNode('n3', 'n1', 100, 120),
      makeSpatialNode('n4', 'n2', 100, 140, true),
    ];
    const measured = new Map<string, FlowNodeDimensions>([
      ['n1', { width: 440, height: 480 }],
      ['n2', { width: 440, height: 840 }],
      ['n3', { width: 440, height: 640 }],
      ['n4', { width: 440, height: 155 }],
    ]);

    const laidOut = applySpatialLayoutStrategy(
      SpatialLayoutMode.DAGRE_TREE,
      nodes,
      measured,
    );
    const byId = new Map(laidOut.map((n) => [n.id, n]));
    const r1 = byId.get('n1')!;
    const r2 = byId.get('n2')!;
    const r3 = byId.get('n3')!;
    const r4 = byId.get('n4')!;

    expect(Math.min(...laidOut.map((n) => n.x))).toBe(SPATIAL_LAYOUT.ROOT_X);
    expect(Math.min(...laidOut.map((n) => n.y))).toBe(SPATIAL_LAYOUT.ROOT_Y);
    expect(r2.x).toBeGreaterThanOrEqual(r1.x + 440 + SPATIAL_AUTO_LAYOUT.COLUMN_GAP_X - 2);
    expect(r4.x).toBeGreaterThanOrEqual(r2.x + 440 + SPATIAL_AUTO_LAYOUT.COLUMN_GAP_X - 2);

    const [topChild, bottomChild] = r2.y <= r3.y ? [r2, r3] : [r3, r2];
    const topHeight = measured.get(topChild.id)!.height;
    expect(bottomChild.y).toBeGreaterThanOrEqual(
      topChild.y + topHeight + SPATIAL_AUTO_LAYOUT.SIBLING_GAP_Y - 2,
    );
  });
});
