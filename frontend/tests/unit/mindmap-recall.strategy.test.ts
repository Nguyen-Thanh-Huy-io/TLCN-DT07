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

  it('applyCollapsePresetToGraph still works properly', () => {
    const graph = createSampleHistoryMindmap();
    const level1 = applyCollapsePresetToGraph(graph, MindmapCollapsePreset.LEVEL_1);
    expect(level1.nodes.find((n) => n.id === 'root')?.collapsed).toBe(false);
    expect(level1.nodes.find((n) => n.id === 'b1')?.collapsed).toBe(true);
  });
});
