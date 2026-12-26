import { describe, expect, it } from 'vitest';
import {
  MindmapBranchColor,
  MindmapCollapsePreset,
  MindmapRecallRating,
  MindmapStudyPhase,
} from '@/features/mindmap/constants/mindmap.constants';
import type { MindmapGraph } from '@/features/mindmap/services/mindmap.service';
import {
  buildDfsReviewOrder,
  buildEdgeHintMap,
  buildFlashcardsFromMindmapNodes,
  buildGuidedVirtualGraph,
  collectAncestorsForNodes,
  evaluateGuidedNodeMask,
} from '@/features/mindmap/utils/mindmap-recall.strategy';
import {
  collectMindmapArticleIds,
  extractFlashcardsFromMindmap,
} from '@/features/mindmap/utils/mindmap-to-flashcards.strategy';
import {
  applyCollapsePresetToGraph,
  buildMindmapTree,
} from '@/features/mindmap/utils/mindmap-tree.util';

function createSampleHistoryMindmap(): MindmapGraph {
  return {
    nodes: [
      { id: 'root', x: 0, y: 0, title: 'Cách mạng tháng Tám 1945', color: MindmapBranchColor.CRIMSON },
      { id: 'b1', x: 200, y: -80, title: 'Nguyên nhân thắng lợi', color: MindmapBranchColor.GOLD },
      {
        id: 'leaf-1',
        x: 420,
        y: -120,
        title: 'Truyền thống yêu nước',
        dateLabel: '8/1945',
        note: 'Sự lãnh đạo kịp thời, sáng suốt của Đảng.',
        color: MindmapBranchColor.GOLD,
      },
      { id: 'b2', x: 200, y: 80, title: 'Ý nghĩa lịch sử', color: MindmapBranchColor.TEAL },
      {
        id: 'sticky-1',
        x: -200,
        y: 120,
        title: 'Ghi chú ngoài luồng',
        isStickyNote: true,
        color: MindmapBranchColor.STONE,
      },
    ],
    edges: [
      { id: 'e1', fromId: 'root', toId: 'b1', label: 'nguyên nhân' },
      { id: 'e2', fromId: 'b1', toId: 'leaf-1' },
      { id: 'e3', fromId: 'root', toId: 'b2', label: 'ý nghĩa' },
    ],
  };
}

describe('Guided 7-Step DFS Active Recall Engine', () => {
  it('buildDfsReviewOrder walks parent -> child before moving to next sibling branch', () => {
    const graph = createSampleHistoryMindmap();
    const tree = buildMindmapTree(graph);
    expect(buildDfsReviewOrder(tree)).toEqual(['b1', 'leaf-1', 'b2']);
    expect(buildDfsReviewOrder(tree, new Set(['leaf-1', 'b2']))).toEqual(['leaf-1', 'b2']);
  });

  it('buildGuidedVirtualGraph keeps children hidden until parent is revealed, then reveals all in SUMMARY', () => {
    const graph = createSampleHistoryMindmap();
    const tree = buildMindmapTree(graph);

    const stepInit = buildGuidedVirtualGraph(graph, tree, new Set(), false);
    expect(stepInit.nodes.find((n) => n.id === 'root')?.collapsed).toBe(false);
    expect(stepInit.nodes.find((n) => n.id === 'b1')?.collapsed).toBe(true);

    const stepAfterB1 = buildGuidedVirtualGraph(graph, tree, new Set(['b1']), false);
    expect(stepAfterB1.nodes.find((n) => n.id === 'b1')?.collapsed).toBe(false);

    const stepSummary = buildGuidedVirtualGraph(graph, tree, new Set(), true);
    expect(stepSummary.nodes.every((n) => !n.collapsed)).toBe(true);
  });

  it('evaluateGuidedNodeMask highlights active slot with edge hint, then applies heatmap colors in SUMMARY', () => {
    const graph = createSampleHistoryMindmap();
    const tree = buildMindmapTree(graph);
    const hints = buildEdgeHintMap(graph);
    const b1 = graph.nodes.find((n) => n.id === 'b1')!;

    const hiddenMask = evaluateGuidedNodeMask(b1, tree, hints, {
      phase: MindmapStudyPhase.THINKING,
      activeNodeId: 'b1',
      queueIds: new Set(['b1', 'leaf-1', 'b2']),
      revealedIds: new Set(),
      ratings: {},
    });
    expect(hiddenMask.isHiddenSlot).toBe(true);
    expect(hiddenMask.isActiveTarget).toBe(true);
    expect(hiddenMask.edgeHintLabel).toBe('nguyên nhân');

    const summaryMask = evaluateGuidedNodeMask(b1, tree, hints, {
      phase: MindmapStudyPhase.SUMMARY,
      activeNodeId: null,
      queueIds: new Set(['b1', 'leaf-1', 'b2']),
      revealedIds: new Set(['b1', 'leaf-1', 'b2']),
      ratings: { b1: MindmapRecallRating.FORGOT },
    });
    expect(summaryMask.heatmapMode).toBe(true);
    expect(summaryMask.isHiddenSlot).toBe(false);
    expect(summaryMask.rating).toBe(MindmapRecallRating.FORGOT);

    const easyMask = evaluateGuidedNodeMask(b1, tree, hints, {
      phase: MindmapStudyPhase.SUMMARY,
      activeNodeId: null,
      queueIds: new Set(['b1', 'leaf-1', 'b2']),
      revealedIds: new Set(['b1', 'leaf-1', 'b2']),
      ratings: { b1: MindmapRecallRating.EASY },
    });
    expect(easyMask.heatmapMode).toBe(true);
    expect(easyMask.rating).toBe(MindmapRecallRating.EASY);
  });

  it('collectAncestorsForNodes opens ancestor path for weak review without exposing weak leaf itself', () => {
    const graph = createSampleHistoryMindmap();
    const tree = buildMindmapTree(graph);
    const ancestors = collectAncestorsForNodes(new Set(['leaf-1']), tree);
    expect(ancestors.has('b1')).toBe(true);
    expect(ancestors.has('leaf-1')).toBe(false);
  });

  it('buildFlashcardsFromMindmapNodes builds cards from node title, time chip, note and breadcrumb', () => {
    const graph = createSampleHistoryMindmap();
    const tree = buildMindmapTree(graph);
    const cards = buildFlashcardsFromMindmapNodes(
      'Cách mạng T8',
      graph,
      tree,
      new Set(['leaf-1', 'b2']),
    );
    expect(cards).toHaveLength(2);
    expect(cards[0].front).toContain('Truyền thống yêu nước');
    expect(cards[0].back).toContain('8/1945');
    expect(cards[0].back).toContain('Sự lãnh đạo kịp thời, sáng suốt của Đảng.');
  });

  it('buildFlashcardsFromMindmapNodes gives sibling weak nodes without time chips distinct fronts containing titles', () => {
    const graph: MindmapGraph = {
      nodes: [
        { id: 'root', x: 0, y: 0, title: 'Khởi nghĩa Lam Sơn', color: MindmapBranchColor.CRIMSON },
        { id: 'parent', x: 200, y: 0, title: 'Nguyên nhân thắng lợi', color: MindmapBranchColor.GOLD },
        { id: 'sib-a', x: 400, y: -60, title: 'Đường lối đúng đắn', color: MindmapBranchColor.GOLD },
        { id: 'sib-b', x: 400, y: 60, title: 'Tinh thần đoàn kết', color: MindmapBranchColor.GOLD },
      ],
      edges: [
        { id: 'e1', fromId: 'root', toId: 'parent' },
        { id: 'e2', fromId: 'parent', toId: 'sib-a' },
        { id: 'e3', fromId: 'parent', toId: 'sib-b' },
      ],
    };
    const tree = buildMindmapTree(graph);
    const cards = buildFlashcardsFromMindmapNodes(
      'Khởi nghĩa Lam Sơn',
      graph,
      tree,
      new Set(['sib-a', 'sib-b']),
    );
    expect(cards).toHaveLength(2);
    expect(cards[0].front).not.toBe(cards[1].front);
    expect(cards[0].front).toContain('Đường lối đúng đắn');
    expect(cards[1].front).toContain('Tinh thần đoàn kết');
    expect(cards[0].front).not.toContain('Trình bày ý kiến thức thuộc nhánh này?');
    expect(cards[1].front).not.toContain('Trình bày ý kiến thức thuộc nhánh này?');
  });

  it('extractFlashcardsFromMindmap filters by targetNodeIds, keeps explicitly targeted root, skips sticky/empty, and distinguishes siblings', () => {
    const graph: MindmapGraph = {
      nodes: [
        { id: 'root', x: 0, y: 0, title: 'Cách mạng tháng Tám 1945', color: MindmapBranchColor.CRIMSON },
        { id: 'b1', x: 200, y: -60, title: 'Nguyên nhân chủ quan', color: MindmapBranchColor.GOLD },
        { id: 'b1-a', x: 400, y: -90, title: 'Sự lãnh đạo của Đảng', color: MindmapBranchColor.GOLD },
        { id: 'b1-b', x: 400, y: -30, title: 'Lòng yêu nước nhân dân', color: MindmapBranchColor.GOLD },
        { id: 'empty', x: 200, y: 60, title: '   ', color: MindmapBranchColor.TEAL },
        { id: 'sticky', x: -160, y: 80, title: 'Nháp', isStickyNote: true, color: MindmapBranchColor.STONE },
      ],
      edges: [
        { id: 'e1', fromId: 'root', toId: 'b1' },
        { id: 'e2', fromId: 'b1', toId: 'b1-a' },
        { id: 'e3', fromId: 'b1', toId: 'b1-b' },
        { id: 'e4', fromId: 'root', toId: 'empty' },
      ],
    };
    const tree = buildMindmapTree(graph);

    const targeted = extractFlashcardsFromMindmap('Cách mạng T8', graph, tree, {
      targetNodeIds: new Set(['root', 'b1-a', 'b1-b', 'empty', 'sticky']),
    });
    expect(targeted.map((c) => c.id)).toEqual(['mm-fc-root', 'mm-fc-b1-a', 'mm-fc-b1-b']);

    const [rootCard, sibA, sibB] = targeted;
    expect(rootCard.front).toContain('Cách mạng tháng Tám 1945');
    expect(sibA.front).toContain('Sự lãnh đạo của Đảng');
    expect(sibB.front).toContain('Lòng yêu nước nhân dân');
    expect(sibA.front).toContain('Nguyên nhân chủ quan');
    expect(sibB.front).toContain('Nguyên nhân chủ quan');
    expect(sibA.front).not.toBe(sibB.front);

    const none = extractFlashcardsFromMindmap('Cách mạng T8', graph, tree, {
      targetNodeIds: new Set(),
    });
    expect(none).toEqual([]);
  });

  it('collectMindmapArticleIds collects unique articleRef/articleRefs IDs, skips sticky notes, respects targetNodeIds and caps at 10', () => {
    const makeRef = (id: string) => ({ id, slug: `slug-${id}`, title: `Article ${id}` });
    const graph: MindmapGraph = {
      nodes: [
        {
          id: 'n1',
          x: 0,
          y: 0,
          title: 'Root',
          color: MindmapBranchColor.CRIMSON,
          articleRef: makeRef('art-1'),
          articleRefs: [makeRef('art-2'), makeRef('art-1'), makeRef('   ')],
        },
        {
          id: 'n2',
          x: 100,
          y: 0,
          title: 'Child',
          color: MindmapBranchColor.GOLD,
          articleRef: makeRef('art-3'),
          articleRefs: [
            makeRef('art-4'),
            makeRef('art-5'),
            makeRef('art-6'),
            makeRef('art-7'),
            makeRef('art-8'),
            makeRef('art-9'),
            makeRef('art-10'),
            makeRef('art-11'),
            makeRef('art-12'),
          ],
        },
        {
          id: 'sticky',
          x: 200,
          y: 0,
          title: 'Sticky',
          isStickyNote: true,
          color: MindmapBranchColor.STONE,
          articleRef: makeRef('art-sticky'),
        },
      ],
      edges: [{ id: 'e1', fromId: 'n1', toId: 'n2' }],
    };

    const allIds = collectMindmapArticleIds(graph);
    expect(allIds).toEqual([
      'art-1',
      'art-2',
      'art-3',
      'art-4',
      'art-5',
      'art-6',
      'art-7',
      'art-8',
      'art-9',
      'art-10',
    ]);
    expect(allIds).toHaveLength(10);

    const filteredIds = collectMindmapArticleIds(graph, new Set(['n1', 'sticky']));
    expect(filteredIds).toEqual(['art-1', 'art-2']);
  });

  it('applyCollapsePresetToGraph still works properly', () => {
    const graph = createSampleHistoryMindmap();
    const level1 = applyCollapsePresetToGraph(graph, MindmapCollapsePreset.LEVEL_1);
    expect(level1.nodes.find((n) => n.id === 'root')?.collapsed).toBe(false);
    expect(level1.nodes.find((n) => n.id === 'b1')?.collapsed).toBe(true);
  });
});
