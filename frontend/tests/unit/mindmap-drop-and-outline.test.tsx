import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  MindmapBranchColor,
  MindmapBranchSide,
  MindmapEdgeStyle,
  MindmapStructure,
} from '@/features/mindmap/constants/mindmap.constants';
import {
  MindmapOutlineTree,
  resolveOutlineDropPosition,
} from '@/features/mindmap/components/MindmapOutlineTree';
import type { MindmapGraph } from '@/features/mindmap/services/mindmap.service';
import {
  DROP_PREVIEW_CONFIG,
  resolveCanvasDropPreview,
} from '@/features/mindmap/utils/mindmap-drop-preview.strategy';
import { computeMindmapLayout } from '@/features/mindmap/utils/mindmap-layout.strategy';
import {
  MindmapDropPosition,
  buildMindmapTree,
  moveNodeInGraph,
  serializeMindmapOutlineMarkdown,
} from '@/features/mindmap/utils/mindmap-tree.util';

const NODE_ID = {
  ROOT: 'root',
  N1: 'n1',
  N2: 'n2',
  N3: 'n3',
  N3A: 'n3a',
} as const;

const TOPIC_TITLES = {
  ROOT: 'New Topic',
  N1: 'New Topic 1',
  N2: 'New Topic 2',
  N3: 'New Topic 3',
  N3A: 'Sub 3A',
} as const;

function makeSampleGraph(): MindmapGraph {
  return {
    structure: MindmapStructure.MIND_MAP,
    balancedBranches: true,
    nodes: [
      { id: NODE_ID.ROOT, x: 0, y: 0, title: TOPIC_TITLES.ROOT, color: MindmapBranchColor.CRIMSON },
      { id: NODE_ID.N1, x: 200, y: -120, title: TOPIC_TITLES.N1, color: MindmapBranchColor.GOLD },
      { id: NODE_ID.N2, x: 200, y: 0, title: TOPIC_TITLES.N2, color: MindmapBranchColor.NAVY },
      { id: NODE_ID.N3, x: 200, y: 120, title: TOPIC_TITLES.N3, color: MindmapBranchColor.TEAL },
      { id: NODE_ID.N3A, x: 400, y: 120, title: TOPIC_TITLES.N3A, color: MindmapBranchColor.TEAL },
    ],
    edges: [
      { id: 'e1', fromId: NODE_ID.ROOT, toId: NODE_ID.N1 },
      { id: 'e2', fromId: NODE_ID.ROOT, toId: NODE_ID.N2 },
      { id: 'e3', fromId: NODE_ID.ROOT, toId: NODE_ID.N3 },
      { id: 'e3a', fromId: NODE_ID.N3, toId: NODE_ID.N3A },
    ],
  };
}

describe('moveNodeInGraph & serializeMindmapOutlineMarkdown', () => {
  it('reorders siblings BEFORE and AFTER target while keeping parent intact', () => {
    const graph = makeSampleGraph();

    const movedBefore = moveNodeInGraph(graph, NODE_ID.N3, {
      targetNodeId: NODE_ID.N1,
      position: MindmapDropPosition.BEFORE,
    });
    expect(buildMindmapTree(movedBefore).childrenMap.get(NODE_ID.ROOT)).toEqual([
      NODE_ID.N3,
      NODE_ID.N1,
      NODE_ID.N2,
    ]);

    const movedAfter = moveNodeInGraph(graph, NODE_ID.N1, {
      targetNodeId: NODE_ID.N2,
      position: MindmapDropPosition.AFTER,
    });
    expect(buildMindmapTree(movedAfter).childrenMap.get(NODE_ID.ROOT)).toEqual([
      NODE_ID.N2,
      NODE_ID.N1,
      NODE_ID.N3,
    ]);
  });

  it('reparents INSIDE collapsed node, auto-expands it, and prevents ancestor-to-descendant cycles', () => {
    const base = makeSampleGraph();
    base.nodes = base.nodes.map((n) => (n.id === NODE_ID.N1 ? { ...n, collapsed: true } : n));

    const movedInside = moveNodeInGraph(base, NODE_ID.N2, {
      targetNodeId: NODE_ID.N1,
      position: MindmapDropPosition.INSIDE,
    });
    expect(buildMindmapTree(movedInside).childrenMap.get(NODE_ID.N1)).toEqual([NODE_ID.N2]);
    expect(movedInside.nodes.find((n) => n.id === NODE_ID.N1)?.collapsed).toBe(false);

    const cyclicAttempt = moveNodeInGraph(base, NODE_ID.N3, {
      targetNodeId: NODE_ID.N3A,
      position: MindmapDropPosition.INSIDE,
    });
    expect(cyclicAttempt).toBe(base);
  });

  it('updates preferred side on root drop and snapshots existing Level-1 sides', () => {
    const graph = makeSampleGraph();
    const movedLeft = moveNodeInGraph(graph, NODE_ID.N3, {
      targetNodeId: NODE_ID.ROOT,
      position: MindmapDropPosition.INSIDE,
      preferredSide: MindmapBranchSide.LEFT,
      existingRootChildSides: new Map([
        [NODE_ID.N1, MindmapBranchSide.RIGHT],
        [NODE_ID.N2, MindmapBranchSide.LEFT],
      ]),
    });

    expect(movedLeft.balancedBranches).toBe(false);
    expect(movedLeft.nodes.find((n) => n.id === NODE_ID.N3)?.side).toBe(MindmapBranchSide.LEFT);
    expect(movedLeft.nodes.find((n) => n.id === NODE_ID.N1)?.side).toBe(MindmapBranchSide.RIGHT);
  });

  it('serializes outline tree as indented Markdown bullets', () => {
    const tree = buildMindmapTree(makeSampleGraph());
    const md = serializeMindmapOutlineMarkdown(tree);
    expect(md).toContain(
      `- ${TOPIC_TITLES.ROOT}\n  - ${TOPIC_TITLES.N1}\n  - ${TOPIC_TITLES.N2}\n  - ${TOPIC_TITLES.N3}\n    - ${TOPIC_TITLES.N3A}`,
    );
  });
});

describe('resolveCanvasDropPreview', () => {
  it('snaps sky-blue pill to child/sibling slots in horizontal layout and skips freeform', () => {
    const graph = makeSampleGraph();
    const tree = buildMindmapTree(graph);
    const layout = computeMindmapLayout({
      graph,
      tree,
      sizes: new Map(),
      structure: MindmapStructure.LOGIC_CHART,
      balancedBranches: false,
      edgeStyle: MindmapEdgeStyle.AUTO,
    });

    const n1Box = layout.placements.get(NODE_ID.N1)!;
    const childPreview = resolveCanvasDropPreview({
      draggedId: NODE_ID.N2,
      pointerX: n1Box.x + n1Box.width + 24,
      pointerY: n1Box.y + n1Box.height / 2,
      structure: MindmapStructure.LOGIC_CHART,
      tree,
      layout,
    });
    expect(childPreview).not.toBeNull();
    expect(childPreview?.position).toBe(MindmapDropPosition.INSIDE);
    expect(childPreview?.targetNodeId).toBe(NODE_ID.N1);
    expect(childPreview?.pillRect.x).toBeGreaterThanOrEqual(
      n1Box.x + n1Box.width + DROP_PREVIEW_CONFIG.CHILD_GAP_X - 1,
    );

    const beforePreview = resolveCanvasDropPreview({
      draggedId: NODE_ID.N2,
      pointerX: n1Box.x + n1Box.width / 2,
      pointerY: n1Box.y - 10,
      structure: MindmapStructure.LOGIC_CHART,
      tree,
      layout,
    });
    expect(beforePreview?.position).toBe(MindmapDropPosition.BEFORE);
    expect(beforePreview?.parentId).toBe(NODE_ID.ROOT);

    const freeformPreview = resolveCanvasDropPreview({
      draggedId: NODE_ID.N2,
      pointerX: n1Box.x + 10,
      pointerY: n1Box.y + 10,
      structure: MindmapStructure.FREEFORM,
      tree,
      layout,
    });
    expect(freeformPreview).toBeNull();
  });

  it('detects left vs right preferred side when dragging near root in MIND_MAP', () => {
    const graph = makeSampleGraph();
    const tree = buildMindmapTree(graph);
    const layout = computeMindmapLayout({
      graph,
      tree,
      sizes: new Map(),
      structure: MindmapStructure.MIND_MAP,
      balancedBranches: true,
      edgeStyle: MindmapEdgeStyle.AUTO,
    });
    const rootBox = layout.placements.get(NODE_ID.ROOT)!;
    const leftPreview = resolveCanvasDropPreview({
      draggedId: NODE_ID.N1,
      pointerX: rootBox.x - 20,
      pointerY: rootBox.y + rootBox.height / 2,
      structure: MindmapStructure.MIND_MAP,
      tree,
      layout,
    });
    expect(leftPreview?.targetNodeId).toBe(NODE_ID.ROOT);
    expect(leftPreview?.preferredSide).toBe(MindmapBranchSide.LEFT);
  });
});

describe('MindmapOutlineTree component & drop zones', () => {
  it('classifies top/middle/bottom zones on outline rows and forces INSIDE on root', () => {
    const rect = { top: 100, height: 40 };
    expect(resolveOutlineDropPosition(104, rect, false)).toBe(MindmapDropPosition.BEFORE);
    expect(resolveOutlineDropPosition(120, rect, false)).toBe(MindmapDropPosition.INSIDE);
    expect(resolveOutlineDropPosition(136, rect, false)).toBe(MindmapDropPosition.AFTER);
    expect(resolveOutlineDropPosition(104, rect, true)).toBe(MindmapDropPosition.INSIDE);
  });

  it('supports collapse toggle, inline rename, and drag-and-drop move callbacks', () => {
    const tree = buildMindmapTree(makeSampleGraph());
    const onSelect = vi.fn();
    const onToggleCollapse = vi.fn();
    const onAddChild = vi.fn();
    const onRenameNode = vi.fn();
    const onMoveNode = vi.fn();

    render(
      <MindmapOutlineTree
        tree={tree}
        totalNodes={5}
        selectedNodeId={NODE_ID.N2}
        onSelect={onSelect}
        onToggleCollapse={onToggleCollapse}
        onAddChild={onAddChild}
        onRenameNode={onRenameNode}
        onMoveNode={onMoveNode}
      />,
    );

    fireEvent.click(screen.getByTestId(`outline-toggle-${NODE_ID.N3}`));
    expect(onToggleCollapse).toHaveBeenCalledWith(NODE_ID.N3);

    fireEvent.doubleClick(screen.getByText(TOPIC_TITLES.N2));
    const input = screen.getByDisplayValue(TOPIC_TITLES.N2);
    fireEvent.change(input, { target: { value: 'Chủ đề 2 mới' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onRenameNode).toHaveBeenCalledWith(NODE_ID.N2, 'Chủ đề 2 mới');

    const sourceRow = screen.getByTestId(`outline-node-${NODE_ID.N2}`);
    const targetRow = screen.getByTestId(`outline-node-${NODE_ID.N1}`);
    vi.spyOn(targetRow, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      height: 40,
      bottom: 140,
      left: 0,
      right: 200,
      width: 200,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });

    const dataTransfer = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: vi.fn(),
      getData: vi.fn(),
    };
    fireEvent.dragStart(sourceRow, { dataTransfer });
    fireEvent.dragOver(targetRow, { clientY: 120, dataTransfer });
    fireEvent.drop(targetRow, { clientY: 120, dataTransfer });

    expect(onMoveNode).toHaveBeenCalledWith(NODE_ID.N2, {
      targetNodeId: NODE_ID.N1,
      position: MindmapDropPosition.INSIDE,
    });
  });
});
