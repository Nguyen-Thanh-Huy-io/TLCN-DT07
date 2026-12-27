import type { GeneratedCardDraft } from '@/features/flashcards/services/flashcard.service';
import {
  MindmapRecallRating,
  MindmapStudyPhase,
} from '../constants/mindmap.constants';
import type {
  MindmapGraph,
  MindmapNode,
} from '../services/mindmap.service';
import type { MindmapTreeModel } from './mindmap-tree.util';

export interface GuidedStudySnapshot {
  readonly phase: MindmapStudyPhase;
  readonly activeNodeId: string | null;
  readonly queueIds: ReadonlySet<string>;
  readonly revealedIds: ReadonlySet<string>;
  readonly ratings: Readonly<Record<string, MindmapRecallRating>>;
}

export interface NodeRecallMask {
  readonly isRoot: boolean;
  readonly isActiveTarget: boolean;
  readonly isHiddenSlot: boolean;
  readonly isRevealed: boolean;
  readonly edgeHintLabel?: string;
  readonly rating?: MindmapRecallRating;
  readonly heatmapMode: boolean;
}

/**
 * Duyệt cây theo thứ tự DFS (cha -> con -> cháu rồi mới sang nhánh kế tiếp)
 * để tạo lộ trình ôn tập từng nút liền mạch từ gốc.
 */
export function buildDfsReviewOrder(
  tree: MindmapTreeModel,
  filterIds?: ReadonlySet<string>,
): string[] {
  if (!tree.rootId) return [];
  const order: string[] = [];
  const visited = new Set<string>([tree.rootId]);

  const walk = (parentId: string) => {
    const children = tree.childrenMap.get(parentId) ?? [];
    for (const childId of children) {
      if (visited.has(childId)) continue;
      visited.add(childId);
      const child = tree.nodeMap.get(childId);
      if (!child || child.isStickyNote) continue;
      if (!filterIds || filterIds.has(childId)) {
        order.push(childId);
      }
      walk(childId);
    }
  };

  walk(tree.rootId);
  return order;
}

/** Thu thập toàn bộ tổ tiên của tập node (dùng khi "Ôn lại nút yếu" để bung đường dẫn tới các nút yếu). */
export function collectAncestorsForNodes(
  nodeIds: ReadonlySet<string>,
  tree: MindmapTreeModel,
): Set<string> {
  const ancestors = new Set<string>();
  for (const id of nodeIds) {
    let cur = tree.parentMap.get(id);
    let guard = 0;
    while (cur && guard < 15) {
      if (!nodeIds.has(cur)) {
        ancestors.add(cur);
      }
      cur = tree.parentMap.get(cur);
      guard += 1;
    }
  }
  return ancestors;
}

/**
 * Tạo virtual graph cho luồng 7 bước:
 * - Trong khi ôn: Root luôn mở; mỗi nhánh chỉ bung tiếp con ở dạng `[?]` sau khi nút cha đã lộ đáp án.
 * - Ở màn Tổng kết: mở toàn bộ cây để tô màu bản đồ nhiệt (Xanh / Vàng / Đỏ).
 */
export function buildGuidedVirtualGraph(
  baseGraph: MindmapGraph,
  tree: MindmapTreeModel,
  revealedIds: ReadonlySet<string>,
  summaryMode: boolean,
): MindmapGraph {
  return {
    ...baseGraph,
    nodes: baseGraph.nodes.map((node) => {
      if (node.isStickyNote) return node;
      if (summaryMode || node.id === tree.rootId) {
        return node.collapsed === false ? node : { ...node, collapsed: false };
      }
      const hasChildren = (tree.childrenMap.get(node.id)?.length ?? 0) > 0;
      if (!hasChildren) {
        return node.collapsed === false ? node : { ...node, collapsed: false };
      }
      const shouldCollapse = !revealedIds.has(node.id);
      return node.collapsed === shouldCollapse ? node : { ...node, collapsed: shouldCollapse };
    }),
  };
}

export function buildEdgeHintMap(graph: MindmapGraph): Map<string, string> {
  const map = new Map<string, string>();
  for (const edge of graph.edges) {
    if (!edge.isCrossLink && edge.label?.trim()) {
      map.set(edge.toId, edge.label.trim());
    }
  }
  return map;
}

export function evaluateGuidedNodeMask(
  node: MindmapNode,
  tree: MindmapTreeModel,
  edgeHints: ReadonlyMap<string, string>,
  snapshot: GuidedStudySnapshot,
): NodeRecallMask {
  const isRoot = node.id === tree.rootId;
  const heatmapMode = snapshot.phase === MindmapStudyPhase.SUMMARY;

  if (isRoot || node.isStickyNote) {
    return {
      isRoot,
      isActiveTarget: false,
      isHiddenSlot: false,
      isRevealed: true,
      heatmapMode,
    };
  }

  const inCurrentQueue = snapshot.queueIds.has(node.id);
  const isRevealed = heatmapMode || snapshot.revealedIds.has(node.id) || !inCurrentQueue;
  const isActiveTarget = !heatmapMode && snapshot.activeNodeId === node.id;

  return {
    isRoot: false,
    isActiveTarget,
    isHiddenSlot: !isRevealed,
    isRevealed,
    edgeHintLabel: edgeHints.get(node.id),
    rating: snapshot.ratings[node.id],
    heatmapMode,
  };
}

export function buildAncestorBreadcrumb(
  nodeId: string,
  tree: MindmapTreeModel,
): string {
  const parts: string[] = [];
  let cur = tree.parentMap.get(nodeId);
  let guard = 0;
  while (cur && guard < 8) {
    const parentNode = tree.nodeMap.get(cur);
    if (parentNode?.title?.trim()) {
      parts.unshift(parentNode.title.trim());
    }
    cur = tree.parentMap.get(cur);
    guard += 1;
  }
  return parts.join(' → ');
}

function buildFlashcardBackContent(node: MindmapNode): string {
  const lines: string[] = [node.title.trim() || 'Ý kiến thức'];
  const timeChip = node.dateLabel?.trim() || node.badge?.trim();
  if (timeChip) {
    lines.push(`Mốc thời gian / Nhãn: ${timeChip}`);
  }
  if (node.note?.trim()) {
    lines.push(`Chi tiết: ${node.note.trim()}`);
  }
  return lines.join('\n');
}

/**
 * Xuất danh sách các nút yếu thành Flashcard SM-2 trực tiếp từ nội dung nhánh
 * (Tiêu đề, Mốc thời gian / Nhãn, Ghi chú) cùng ngữ cảnh đường dẫn từ gốc.
 */
export function buildFlashcardsFromMindmapNodes(
  mindmapTitle: string,
  graph: MindmapGraph,
  tree: MindmapTreeModel,
  targetNodeIds: ReadonlySet<string>,
): GeneratedCardDraft[] {
  const cleanMapTitle = mindmapTitle.trim() || 'Sơ đồ tư duy Lịch sử';
  const cards: GeneratedCardDraft[] = [];

  for (const node of graph.nodes) {
    if (!targetNodeIds.has(node.id)) continue;
    const cleanTitle = node.title.trim() || 'Ý kiến thức';
    const breadcrumb = buildAncestorBreadcrumb(node.id, tree) || cleanMapTitle;
    const hasTimeChip = Boolean(node.dateLabel?.trim() || node.badge?.trim());
    const front = hasTimeChip
      ? `[${breadcrumb}] Sự kiện "${cleanTitle}" gắn với mốc thời gian & nội dung trọng tâm nào?`
      : `[${breadcrumb}] "${cleanTitle}" có nội dung trọng tâm là gì?`;

    cards.push({
      front: front.slice(0, 480),
      back: buildFlashcardBackContent(node).slice(0, 1800),
    });
  }

  return cards;
}
