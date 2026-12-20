import { describe, expect, it } from 'vitest';
import type { NodeChange } from '@xyflow/react';
import {
  applyFlowDimensionChanges,
  type FlowNodeDimensions,
} from '@/features/mindmap/hooks/use-flow-node-dimensions';

describe('applyFlowDimensionChanges', () => {
  it('captures positive node dimensions on initial measurement', () => {
    const initial = new Map<string, FlowNodeDimensions>();
    const changes: NodeChange[] = [
      { id: 'n1', type: 'dimensions', dimensions: { width: 240, height: 148 } },
      { id: 'n2', type: 'dimensions', dimensions: { width: 440, height: 612 } },
    ];

    const next = applyFlowDimensionChanges(initial, changes);
    expect(next).not.toBe(initial);
    expect(next.get('n1')).toEqual({ width: 240, height: 148 });
    expect(next.get('n2')).toEqual({ width: 440, height: 612 });
  });

  it('preserves exact Map reference during position-only drag frames', () => {
    const prev = new Map<string, FlowNodeDimensions>([
      ['n1', { width: 240, height: 148 }],
    ]);
    const dragChanges: NodeChange[] = [
      { id: 'n1', type: 'position', position: { x: 320, y: 180 }, dragging: true },
    ];

    const next = applyFlowDimensionChanges(prev, dragChanges);
    expect(next).toBe(prev);
  });

  it('ignores sub-pixel jitter and invalid non-positive dimensions', () => {
    const prev = new Map<string, FlowNodeDimensions>([
      ['n1', { width: 240, height: 148 }],
    ]);
    const jitterChanges: NodeChange[] = [
      { id: 'n1', type: 'dimensions', dimensions: { width: 240.3, height: 147.8 } },
      { id: 'n2', type: 'dimensions', dimensions: { width: 0, height: 100 } },
    ];

    const next = applyFlowDimensionChanges(prev, jitterChanges);
    expect(next).toBe(prev);
  });

  it('updates dimensions when a node expands/collapses and cleans up removed nodes', () => {
    const prev = new Map<string, FlowNodeDimensions>([
      ['n1', { width: 440, height: 612 }],
      ['n2', { width: 440, height: 500 }],
    ]);
    const changes: NodeChange[] = [
      { id: 'n1', type: 'dimensions', dimensions: { width: 440, height: 142 } },
      { id: 'n2', type: 'remove' },
    ];

    const next = applyFlowDimensionChanges(prev, changes);
    expect(next.get('n1')).toEqual({ width: 440, height: 142 });
    expect(next.has('n2')).toBe(false);
  });
});
