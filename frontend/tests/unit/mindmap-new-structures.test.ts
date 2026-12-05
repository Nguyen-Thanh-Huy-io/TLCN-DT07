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
import {
  NodeVisualVariant,
  computeMindmapLayout,
} from '@/features/mindmap/utils/mindmap-layout.strategy';
import { buildMindmapTree } from '@/features/mindmap/utils/mindmap-tree.util';

const ID = {
  ROOT: 'root',
  N1: 'n-1',
  N2: 'n-2',
  N3: 'n-3',
  N4: 'n-4',
  SUB: 'n-1-1',
} as const;

function buildSampleGraph(
  structure: MindmapStructure,
  direction?: MindmapDirection,
  sides?: Partial<Record<string, MindmapBranchSide>>,
): MindmapGraph {
  return {
    structure,
    direction,
    balancedBranches: false,
    nodes: [
      { id: ID.ROOT, x: 0, y: 0, title: 'Cách mạng tháng Tám 1945', color: MindmapBranchColor.CRIMSON },
      { id: ID.N1, x: 0, y: 0, title: 'Ách đô hộ Pháp - Nhật', side: sides?.[ID.N1], color: MindmapBranchColor.GOLD },
      { id: ID.N2, x: 0, y: 0, title: 'Lập nước VNDCCH', side: sides?.[ID.N2], color: MindmapBranchColor.TEAL },
      { id: ID.N3, x: 0, y: 0, title: 'Đảng lãnh đạo kịp thời', side: sides?.[ID.N3], color: MindmapBranchColor.INDIGO },
      { id: ID.N4, x: 0, y: 0, title: 'Mở ra kỷ nguyên độc lập', side: sides?.[ID.N4], color: MindmapBranchColor.ORANGE },
      { id: ID.SUB, x: 0, y: 0, title: 'Nạn đói 1945', color: MindmapBranchColor.GOLD },
    ],
    edges: [
      { id: 'e-1', fromId: ID.ROOT, toId: ID.N1 },
      { id: 'e-2', fromId: ID.ROOT, toId: ID.N2 },
      { id: 'e-3', fromId: ID.ROOT, toId: ID.N3 },
      { id: 'e-4', fromId: ID.ROOT, toId: ID.N4 },
      { id: 'e-sub', fromId: ID.N1, toId: ID.SUB },
    ],
  };
}

describe('TREE_CHART layout strategy', () => {
  it('supports RIGHT and LEFT directions and stacks branches vertically below root', () => {
    expect(STRUCTURE_DIRECTION_OPTIONS[MindmapStructure.TREE_CHART]).toHaveLength(2);
    expect(resolveEffectiveDirection(MindmapStructure.TREE_CHART)).toBe(MindmapDirection.RIGHT);

    const rightGraph = buildSampleGraph(MindmapStructure.TREE_CHART, MindmapDirection.RIGHT);
    const rightLayout = computeMindmapLayout({
      graph: rightGraph,
      tree: buildMindmapTree(rightGraph),
      sizes: new Map(),
      structure: MindmapStructure.TREE_CHART,
      direction: MindmapDirection.RIGHT,
      balancedBranches: false,
      edgeStyle: MindmapEdgeStyle.AUTO,
    });

    const rootBox = rightLayout.placements.get(ID.ROOT)!;
    const n1Box = rightLayout.placements.get(ID.N1)!;
    const subBox = rightLayout.placements.get(ID.SUB)!;
    const n2Box = rightLayout.placements.get(ID.N2)!;
    const rootTrunkX = rootBox.x + Math.round(rootBox.width / 2);

    expect(n1Box.x).toBeGreaterThan(rootTrunkX);
    expect(n1Box.y).toBeGreaterThan(rootBox.y + rootBox.height);
    expect(subBox.x).toBeGreaterThan(n1Box.x);
    expect(subBox.y).toBeGreaterThan(n1Box.y + n1Box.height);
    expect(n2Box.y).toBeGreaterThan(subBox.y + subBox.height);

    const leftGraph = buildSampleGraph(MindmapStructure.TREE_CHART, MindmapDirection.LEFT);
    const leftLayout = computeMindmapLayout({
      graph: leftGraph,
      tree: buildMindmapTree(leftGraph),
      sizes: new Map(),
      structure: MindmapStructure.TREE_CHART,
      direction: MindmapDirection.LEFT,
      balancedBranches: false,
      edgeStyle: MindmapEdgeStyle.AUTO,
    });

    const leftRoot = leftLayout.placements.get(ID.ROOT)!;
    const leftN1 = leftLayout.placements.get(ID.N1)!;
    expect(leftN1.side).toBe(MindmapBranchSide.LEFT);
    expect(leftN1.x + leftN1.width).toBeLessThan(leftRoot.x + Math.round(leftRoot.width / 2));
  });
});

describe('BUBBLE_MAP layout strategy', () => {
  it('renders circular root & surrounding bubbles in 360° ring without overlap', () => {
    expect(STRUCTURE_DIRECTION_OPTIONS[MindmapStructure.BUBBLE_MAP]).toHaveLength(0);

    const graph = buildSampleGraph(MindmapStructure.BUBBLE_MAP);
    const tree = buildMindmapTree(graph);
    const layout = computeMindmapLayout({
      graph,
      tree,
      sizes: new Map(),
      structure: MindmapStructure.BUBBLE_MAP,
      balancedBranches: false,
      edgeStyle: MindmapEdgeStyle.AUTO,
    });

    const rootBox = layout.placements.get(ID.ROOT)!;
    expect(rootBox.variant).toBe(NodeVisualVariant.CIRCLE);
    expect(rootBox.width).toBe(rootBox.height);

    const childrenBoxes = [ID.N1, ID.N2, ID.N3, ID.N4].map((id) => layout.placements.get(id)!);
    for (const box of childrenBoxes) {
      expect(box.variant).toBe(NodeVisualVariant.CIRCLE);
      expect(box.width).toBe(box.height);
      const distToRoot = Math.hypot(
        box.x + box.width / 2 - (rootBox.x + rootBox.width / 2),
        box.y + box.height / 2 - (rootBox.y + rootBox.height / 2),
      );
      expect(distToRoot).toBeGreaterThan(rootBox.width / 2 + box.width / 2);
    }

    for (let i = 0; i < childrenBoxes.length; i += 1) {
      for (let j = i + 1; j < childrenBoxes.length; j += 1) {
        const a = childrenBoxes[i];
        const b = childrenBoxes[j];
        const centerDist = Math.hypot(
          a.x + a.width / 2 - (b.x + b.width / 2),
          a.y + a.height / 2 - (b.y + b.height / 2),
        );
        expect(centerDist).toBeGreaterThan(a.width / 2 + b.width / 2);
      }
    }
  });
});
