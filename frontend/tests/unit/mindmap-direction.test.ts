import { describe, expect, it } from 'vitest';
import {
  MindmapBranchColor,
  MindmapBranchSide,
  MindmapDirection,
  MindmapEdgeStyle,
  MindmapStructure,
  STRUCTURE_DIRECTION_OPTIONS,
  resolveEffectiveDirection,
} from '@/features/mindmap/constants/mindmap.constants';
import type { MindmapGraph } from '@/features/mindmap/services/mindmap.service';
import { resolveCanvasDropPreview } from '@/features/mindmap/utils/mindmap-drop-preview.strategy';
import { computeMindmapLayout } from '@/features/mindmap/utils/mindmap-layout.strategy';
import { MindmapDropPosition, buildMindmapTree } from '@/features/mindmap/utils/mindmap-tree.util';

const NODE_ID = {
  ROOT: 'root',
  A: 'a',
  B: 'b',
} as const;

function makeGraph(structure: MindmapStructure, direction?: MindmapDirection): MindmapGraph {
  return {
    structure,
    direction,
    balancedBranches: true,
    nodes: [
      { id: NODE_ID.ROOT, x: 0, y: 0, title: 'Chủ đề gốc', color: MindmapBranchColor.CRIMSON },
      { id: NODE_ID.A, x: 0, y: 0, title: '1945 Cách mạng tháng Tám', color: MindmapBranchColor.GOLD },
      { id: NODE_ID.B, x: 0, y: 0, title: '1954 Điện Biên Phủ', color: MindmapBranchColor.NAVY },
    ],
    edges: [
      { id: 'e-a', fromId: NODE_ID.ROOT, toId: NODE_ID.A },
      { id: 'e-b', fromId: NODE_ID.ROOT, toId: NODE_ID.B },
    ],
  };
}

describe('STRUCTURE_DIRECTION_OPTIONS registry & resolveEffectiveDirection', () => {
  it('returns structure-specific valid directions and falls back to default when switching structures', () => {
    expect(STRUCTURE_DIRECTION_OPTIONS[MindmapStructure.FREEFORM]).toHaveLength(0);
    expect(resolveEffectiveDirection(MindmapStructure.FREEFORM, MindmapDirection.LEFT)).toBeUndefined();
    expect(resolveEffectiveDirection(MindmapStructure.MIND_MAP)).toBe(MindmapDirection.BOTH);
    expect(resolveEffectiveDirection(MindmapStructure.ORG_CHART, MindmapDirection.LEFT)).toBe(
      MindmapDirection.DOWN,
    );
    expect(resolveEffectiveDirection(MindmapStructure.ORG_CHART, MindmapDirection.UP)).toBe(
      MindmapDirection.UP,
    );
    expect(resolveEffectiveDirection(MindmapStructure.TIMELINE, MindmapDirection.VERTICAL)).toBe(
      MindmapDirection.VERTICAL,
    );
  });
});

describe('Mindmap layout & drop preview across directions', () => {
  it('places all branches on LEFT side in LOGIC_CHART LEFT and MIND_MAP LEFT', () => {
    for (const structure of [MindmapStructure.LOGIC_CHART, MindmapStructure.MIND_MAP]) {
      const graph = makeGraph(structure, MindmapDirection.LEFT);
      const tree = buildMindmapTree(graph);
      const layout = computeMindmapLayout({
        graph,
        tree,
        sizes: new Map(),
        structure,
        direction: MindmapDirection.LEFT,
        balancedBranches: true,
        edgeStyle: MindmapEdgeStyle.AUTO,
      });

      const rootBox = layout.placements.get(NODE_ID.ROOT)!;
      const aBox = layout.placements.get(NODE_ID.A)!;
      const bBox = layout.placements.get(NODE_ID.B)!;
      expect(aBox.side).toBe(MindmapBranchSide.LEFT);
      expect(bBox.side).toBe(MindmapBranchSide.LEFT);
      expect(aBox.x + aBox.width).toBeLessThan(rootBox.x);
    }
  });

  it('places children ABOVE root in ORG_CHART UP and snaps drop preview pill above target', () => {
    const graph = makeGraph(MindmapStructure.ORG_CHART, MindmapDirection.UP);
    const tree = buildMindmapTree(graph);
    const layout = computeMindmapLayout({
      graph,
      tree,
      sizes: new Map(),
      structure: MindmapStructure.ORG_CHART,
      direction: MindmapDirection.UP,
      balancedBranches: false,
      edgeStyle: MindmapEdgeStyle.AUTO,
    });

    const rootBox = layout.placements.get(NODE_ID.ROOT)!;
    const aBox = layout.placements.get(NODE_ID.A)!;
    expect(aBox.y + aBox.height).toBeLessThan(rootBox.y);

    const preview = resolveCanvasDropPreview({
      draggedId: NODE_ID.B,
      pointerX: aBox.x + aBox.width / 2,
      pointerY: aBox.y - 12,
      structure: MindmapStructure.ORG_CHART,
      direction: MindmapDirection.UP,
      tree,
      layout,
    });
    expect(preview?.position).toBe(MindmapDropPosition.INSIDE);
    expect(preview?.pillRect.y).toBeLessThan(aBox.y);
  });

  it('extends spine leftward in FISHBONE LEFT and draws vertical spine in TIMELINE VERTICAL', () => {
    const fishGraph = makeGraph(MindmapStructure.FISHBONE, MindmapDirection.LEFT);
    const fishLayout = computeMindmapLayout({
      graph: fishGraph,
      tree: buildMindmapTree(fishGraph),
      sizes: new Map(),
      structure: MindmapStructure.FISHBONE,
      direction: MindmapDirection.LEFT,
      balancedBranches: false,
      edgeStyle: MindmapEdgeStyle.AUTO,
    });
    expect(fishLayout.spineLine).toBeDefined();
    expect(fishLayout.spineLine!.x2).toBeLessThan(fishLayout.spineLine!.x1);

    const tlGraph = makeGraph(MindmapStructure.TIMELINE, MindmapDirection.VERTICAL);
    const tlLayout = computeMindmapLayout({
      graph: tlGraph,
      tree: buildMindmapTree(tlGraph),
      sizes: new Map(),
      structure: MindmapStructure.TIMELINE,
      direction: MindmapDirection.VERTICAL,
      balancedBranches: false,
      edgeStyle: MindmapEdgeStyle.AUTO,
    });
    expect(tlLayout.spineLine).toBeDefined();
    expect(tlLayout.spineLine!.x1).toBe(tlLayout.spineLine!.x2);
    expect(tlLayout.spineLine!.y2).toBeGreaterThan(tlLayout.spineLine!.y1);
    expect(tlLayout.placements.get(NODE_ID.A)?.side).toBe(MindmapBranchSide.LEFT);
    expect(tlLayout.placements.get(NODE_ID.B)?.side).toBe(MindmapBranchSide.RIGHT);
  });
});
