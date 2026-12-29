import { describe, expect, it } from 'vitest';
import {
  MindmapBranchColor,
  MindmapDirection,
  MindmapEdgeStyle,
  MindmapNodeShape,
  MindmapNodeSize,
  MindmapStructure,
} from '@/features/mindmap/constants/mindmap.constants';
import type { MindmapGraph } from '@/features/mindmap/services/mindmap.service';
import {
  appendMindmapPreviewBranch,
  renameMindmapNode,
  syncMindmapPositions,
} from '@/features/mindmap/utils/mindmap-branch.util';
import {
  computeMindmapLayout,
  type NodeRectSize,
} from '@/features/mindmap/utils/mindmap-layout.strategy';
import { buildMindmapTree } from '@/features/mindmap/utils/mindmap-tree.util';

const graph: MindmapGraph = {
  structure: MindmapStructure.BUBBLE_MAP,
  nodes: [
    { id: 'root', x: 0, y: 0, title: 'Root', color: MindmapBranchColor.GOLD },
    { id: 'parent', x: 0, y: 0, title: 'Parent', color: MindmapBranchColor.TEAL, note: 'Keep this' },
    { id: 'sibling', x: 0, y: 0, title: 'Sibling', color: MindmapBranchColor.CRIMSON },
  ],
  edges: [
    { id: 'e-parent', fromId: 'root', toId: 'parent' },
    { id: 'e-sibling', fromId: 'root', toId: 'sibling' },
  ],
};

function layoutFor(input: MindmapGraph, sizes = new Map<string, NodeRectSize>()) {
  return computeMindmapLayout({
    graph: input,
    tree: buildMindmapTree(input),
    sizes,
    structure: input.structure ?? MindmapStructure.MIND_MAP,
    direction: input.direction,
    balancedBranches: true,
    edgeStyle: MindmapEdgeStyle.AUTO,
  });
}

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

describe('AI expansion of an existing mindmap', () => {
  it('keeps existing graph settings, unlocks structured auto-layout, and inserts only direct children', () => {
    const oldLayout = layoutFor(graph);
    const preview: MindmapGraph = {
      structure: MindmapStructure.ORG_CHART,
      nodes: [
        { ...graph.nodes[1], title: 'AI rewrite', color: MindmapBranchColor.GOLD },
        { ...graph.nodes[1], id: 'new-child', title: 'Child', imageUrl: '/cover.png', showNoteInline: true },
        { ...graph.nodes[1], id: 'grandchild', title: 'Grandchild' },
        { ...graph.nodes[1], id: 'unrelated', title: 'Unrelated' },
      ],
      edges: [
        { id: 'e-new', fromId: 'parent', toId: 'new-child' },
        { id: 'e-deep', fromId: 'new-child', toId: 'grandchild' },
        { id: 'e-other', fromId: 'sibling', toId: 'unrelated' },
      ],
    };

    const next = appendMindmapPreviewBranch(graph, preview, 'parent', oldLayout.placements);
    expect(next.structure).toBe(graph.structure);
    expect(next.positionsLocked).toBe(false);
    expect(next.nodes.map((node) => node.id)).toEqual(['root', 'parent', 'sibling', 'new-child']);
    expect(next.nodes[1]).toMatchObject({
      title: 'Parent', color: MindmapBranchColor.TEAL, note: 'Keep this',
    });
    expect(next.nodes[3]).toMatchObject({
      title: 'Child',
      shape: MindmapNodeShape.PILL,
      size: MindmapNodeSize.SM,
      showNoteInline: false,
    });
    expect(next.nodes[3].showSourcesInline).not.toBe(false);
    expect(next.nodes[3].imageUrl).toBeUndefined();
    expect(graph.edges).toHaveLength(2);
    expect(next.edges).toEqual([...graph.edges, preview.edges[0]]);

    const newLayout = layoutFor(next);
    const placements = Array.from(newLayout.placements.values());
    for (let i = 0; i < placements.length; i += 1) {
      for (let j = i + 1; j < placements.length; j += 1) {
        expect(boxesOverlap(placements[i], placements[j])).toBe(false);
      }
    }
    expect(newLayout.routedEdges.has('e-new')).toBe(true);
  });

  it('places org-chart children below their selected parent with zero overlap', () => {
    const org = { ...graph, structure: MindmapStructure.ORG_CHART };
    const oldLayout = layoutFor(org);
    const preview: MindmapGraph = {
      nodes: [{ ...org.nodes[1], id: 'child' }],
      edges: [{ id: 'e-child', fromId: 'parent', toId: 'child' }],
    };
    const next = appendMindmapPreviewBranch(org, preview, 'parent', oldLayout.placements);
    expect(next.positionsLocked).toBe(false);
    const nextLayout = layoutFor(next);
    const parent = nextLayout.placements.get('parent')!;
    const child = nextLayout.placements.get('child')!;
    expect(child.y).toBeGreaterThan(parent.y + parent.height);
    expect(boxesOverlap(parent, child)).toBe(false);
  });

  it('preserves manual coordinates in FREEFORM when appending AI branches or renaming', () => {
    const freeform: MindmapGraph = {
      structure: MindmapStructure.FREEFORM,
      nodes: [
        { id: 'root', x: 50, y: 40, title: 'Root', color: MindmapBranchColor.GOLD },
        { id: 'parent', x: 320, y: 180, title: 'Parent', color: MindmapBranchColor.TEAL },
        { id: 'sibling', x: 320, y: 310, title: 'Sibling', color: MindmapBranchColor.CRIMSON },
      ],
      edges: [
        { id: 'e-parent', fromId: 'root', toId: 'parent' },
        { id: 'e-sibling', fromId: 'root', toId: 'sibling' },
      ],
    };
    const preview: MindmapGraph = {
      nodes: [{ id: 'new-child', x: 0, y: 0, title: 'New child', color: MindmapBranchColor.TEAL }],
      edges: [{ id: 'e-new', fromId: 'parent', toId: 'new-child' }],
    };

    const expanded = appendMindmapPreviewBranch(freeform, preview, 'parent', layoutFor(freeform).placements);
    const expandedLayout = layoutFor(expanded);
    expect(expandedLayout.placements.get('root')).toMatchObject({ x: 50, y: 40 });
    expect(expandedLayout.placements.get('parent')).toMatchObject({ x: 320, y: 180 });
    expect(expandedLayout.placements.get('sibling')).toMatchObject({ x: 320, y: 310 });

    const renamed = renameMindmapNode(freeform, 'parent', 'Tên mới rất dài trên bảng tự do',);
    const renamedLayout = layoutFor(renamed);
    expect(renamedLayout.placements.get('parent')).toMatchObject({ x: 320, y: 180 });
  });

  it('adds children using the nearest direct sibling style without copying its content', () => {
    const initial: MindmapGraph = {
      ...graph,
      structure: MindmapStructure.FREEFORM,
      nodes: [
        { ...graph.nodes[0], x: 0, y: 0 },
        { ...graph.nodes[1], x: 0, y: 200 },
        { ...graph.nodes[2], x: 400, y: 200, size: MindmapNodeSize.LG },
        {
          id: 'near', x: 0, y: 420, title: 'Already there', color: MindmapBranchColor.GOLD,
          shape: MindmapNodeShape.UNDERLINE, size: MindmapNodeSize.MD, style: { fontSize: 16, bold: true },
          note: 'Existing note', imageUrl: '/old.jpg',
        },
        {
          id: 'far', x: 650, y: 420, title: 'Further away', color: MindmapBranchColor.CRIMSON,
          shape: MindmapNodeShape.CARD, size: MindmapNodeSize.LG,
        },
      ],
      edges: [
        ...graph.edges,
        { id: 'e-near', fromId: 'parent', toId: 'near' },
        { id: 'e-far', fromId: 'parent', toId: 'far' },
      ],
    };
    const preview: MindmapGraph = {
      nodes: [{ ...graph.nodes[1], id: 'new', title: 'New child', note: 'New content' }],
      edges: [{ id: 'e-new', fromId: 'parent', toId: 'new' }],
    };
    const next = appendMindmapPreviewBranch(initial, preview, 'parent', layoutFor(initial).placements);

    expect(next.nodes.slice(0, initial.nodes.length)).toEqual(initial.nodes);
    expect(next.nodes.at(-1)).toMatchObject({
      id: 'new', title: 'New child', note: 'New content', color: MindmapBranchColor.GOLD,
      shape: MindmapNodeShape.UNDERLINE, size: MindmapNodeSize.MD, style: { fontSize: 16, bold: true },
    });
    expect(next.nodes.at(-1)?.imageUrl).toBeUndefined();
    expect(next.edges.at(-1)).toEqual(preview.edges[0]);
  });

  it('unlocks positions on rename and syncs arranged coordinates without re-locking', () => {
    const lockedGraph: MindmapGraph = { ...graph, positionsLocked: true };
    const renamed = renameMindmapNode(
      lockedGraph,
      'parent',
      'Tên mới dài hơn để bố cục tự động giãn khoảng cách hợp lý',
    );
    expect(renamed.positionsLocked).toBe(false);
    expect(renamed.nodes[1].title).toBe('Tên mới dài hơn để bố cục tự động giãn khoảng cách hợp lý');

    const synced = syncMindmapPositions(lockedGraph, layoutFor(lockedGraph).placements);
    expect(synced.positionsLocked).toBe(false);
  });

  it('leaves the graph untouched when the preview contains no valid new child', () => {
    const placements = layoutFor(graph).placements;
    expect(appendMindmapPreviewBranch(graph, graph, 'parent', placements)).toBe(graph);
    expect(appendMindmapPreviewBranch(graph, graph, 'missing', placements)).toBe(graph);
  });
});

describe('OrgChart auto-layout with mixed tall cards, pills, and labeled edges', () => {
  it('top-aligns siblings, shares a single horizontal bus, avoids overlaps, and ignores stale positionsLocked', () => {
    const childIds = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'] as const;
    const mixedOrg: MindmapGraph = {
      structure: MindmapStructure.ORG_CHART,
      direction: MindmapDirection.DOWN,
      positionsLocked: true,
      nodes: [
        { id: 'root', x: 0, y: 0, title: 'Lịch sử Việt Nam', imageUrl: 'https://example.com/root.jpg', color: MindmapBranchColor.CRIMSON },
        { id: 'l1-card', x: 0, y: 0, title: 'Văn Lang – Âu Lạc', imageUrl: 'https://example.com/vl.jpg', color: MindmapBranchColor.GOLD },
        { id: 'l1-p1', x: 0, y: 0, title: 'Thời đại Hồ Chí Minh', shape: MindmapNodeShape.PILL, color: MindmapBranchColor.INDIGO },
        { id: 'l1-p2', x: 0, y: 0, title: 'Kỷ nguyên độc lập tự chủ', shape: MindmapNodeShape.PILL, color: MindmapBranchColor.TEAL },
        ...childIds.map((id, idx) => ({
          id,
          x: 0,
          y: 0,
          title: `Ý chính nhánh con ${idx + 1}`,
          shape: MindmapNodeShape.PILL,
          color: MindmapBranchColor.GOLD,
        })),
      ],
      edges: [
        { id: 'e-card', fromId: 'root', toId: 'l1-card', label: 'Tổ chức & Xã hội' },
        { id: 'e-p1', fromId: 'root', toId: 'l1-p1', label: 'Nguyên nhân hình thành' },
        { id: 'e-p2', fromId: 'root', toId: 'l1-p2', label: 'Ý nghĩa giữ gìn văn hóa' },
        ...childIds.map((id, idx) => ({
          id: `e-${id}`,
          fromId: 'l1-card',
          toId: id,
        })),
      ],
    };

    const sizes = new Map<string, NodeRectSize>([
      ['root', { width: 240, height: 380 }],
      ['l1-card', { width: 230, height: 280 }],
      ['l1-p1', { width: 250, height: 44 }],
      ['l1-p2', { width: 250, height: 44 }],
      ...childIds.map((id): [string, NodeRectSize] => [id, { width: 250, height: 44 }]),
    ]);

    const layout = layoutFor(mixedOrg, sizes);
    const list = Array.from(layout.placements.values());
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        expect(boxesOverlap(list[i], list[j])).toBe(false);
      }
    }

    const l1Card = layout.placements.get('l1-card')!;
    const l1P1 = layout.placements.get('l1-p1')!;
    const l1P2 = layout.placements.get('l1-p2')!;
    expect(l1Card.y).toBe(l1P1.y);
    expect(l1P1.y).toBe(l1P2.y);

    const c1 = layout.placements.get('c1')!;
    expect(c1.y).toBeGreaterThanOrEqual(l1Card.y + l1Card.height + 88);

    const labelMidYs = ['e-card', 'e-p1', 'e-p2'].map((id) => layout.routedEdges.get(id)!.midY);
    expect(labelMidYs[0]).toBe(labelMidYs[1]);
    expect(labelMidYs[1]).toBe(labelMidYs[2]);
    expect(labelMidYs[0]).toBeLessThan(l1Card.y);

    const rootBottom = layout.placements.get('root')!.y + layout.placements.get('root')!.height;
    const extractFirstHorizY = (d: string): number | null => {
      const tokens = [...d.matchAll(/([MLQ])\s*(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)(?:[,\s]+(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?))?/gi)];
      let prevY: number | null = null;
      for (const tok of tokens) {
        const cmd = tok[1].toUpperCase();
        const currY = cmd === 'Q' && tok[5] !== undefined ? Number(tok[5]) : Number(tok[3]);
        if (cmd === 'L' && prevY !== null && Math.abs(currY - prevY) < 0.01 && currY > rootBottom && currY < l1Card.y) {
          return Math.round(currY);
        }
        prevY = currY;
      }
      return null;
    };
    const busEntries = (['e-card', 'e-p1', 'e-p2'] as const).map((id) => ({
      id,
      y: extractFirstHorizY(layout.routedEdges.get(id)!.d),
    }));
    const horizontalBuses = busEntries.filter((entry): entry is { id: 'e-card' | 'e-p1' | 'e-p2'; y: number } => entry.y !== null);
    expect(horizontalBuses.length).toBeGreaterThanOrEqual(2);
    for (const entry of horizontalBuses) {
      expect(entry.y).toBe(horizontalBuses[0].y);
    }
    const rootCenterX = layout.placements.get('root')!.x + layout.placements.get('root')!.width / 2;
    for (const straight of busEntries.filter((entry) => entry.y === null)) {
      const targetId = mixedOrg.edges.find((e) => e.id === straight.id)!.toId;
      const target = layout.placements.get(targetId)!;
      expect(Math.abs(target.x + target.width / 2 - rootCenterX)).toBeLessThanOrEqual(2);
    }
  });
});
