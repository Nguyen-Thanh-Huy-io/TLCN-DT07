import type { GeneratedCardDraft } from '@/features/flashcards/services/flashcard.service';
import type { MindmapGraph, MindmapNode } from '../services/mindmap.service';
import type { MindmapTreeModel } from './mindmap-tree.util';

export interface ExtractedMindmapFlashcard extends GeneratedCardDraft {
  id: string;
  selected: boolean;
  needsEnrichment: boolean;
}

function formatNodeBackDetails(node: MindmapNode, childNodes: MindmapNode[]): {
  back: string;
  needsEnrichment: boolean;
} {
  const parts: string[] = [];
  if (node.dateLabel?.trim()) {
    parts.push(`Niên đại / Thời điểm: ${node.dateLabel.trim()}`);
  }
  if (node.note?.trim()) {
    parts.push(node.note.trim());
  }
  if (childNodes.length > 0) {
    const childLines = childNodes
      .map((child) => {
        const cleanChildTitle = child.title.trim();
        const cleanDate = child.dateLabel?.trim() ?? '';
        const suffix =
          cleanDate && !cleanChildTitle.includes(cleanDate) ? ` (${cleanDate})` : '';
        const detail = child.note?.trim() ? ` — ${child.note.trim()}` : '';
        return `• ${cleanChildTitle}${suffix}${detail}`;
      })
      .join('\n');
    parts.push(childLines);
  }

  if (parts.length > 0) {
    return { back: parts.join('\n'), needsEnrichment: false };
  }

  return {
    back: `Ý trọng tâm thuộc sơ đồ (${node.title.trim()}) — bạn có thể nhập bổ sung chi tiết hoặc bấm "Nhờ AI làm giàu mặt sau".`,
    needsEnrichment: true,
  };
}

function buildQuestionFront(
  nodeTitle: string,
  parentTitle: string | null,
  rootTitle: string,
): string {
  if (!parentTitle || parentTitle === rootTitle) {
    return `Trong chủ đề "${rootTitle}", hãy trình bày nội dung & ý nghĩa của "${nodeTitle}"?`;
  }
  return `Thuộc nhánh "${parentTitle}" (${rootTitle}): "${nodeTitle}" có nội dung trọng tâm là gì?`;
}

/**
 * Chiến lược thuần rút trích danh sách thẻ ghi nhớ SM-2 từ cấu trúc cây Sơ đồ tư duy.
 * Không phụ thuộc UI để dễ kiểm thử đơn vị và mở rộng (SOLID / Strategy Pattern).
 */
export function extractFlashcardsFromMindmap(
  mindmapTitle: string,
  graph: MindmapGraph,
  tree: MindmapTreeModel,
): ExtractedMindmapFlashcard[] {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const rootNode = tree.rootId ? nodeById.get(tree.rootId) : graph.nodes[0];
  const rootTitle = (rootNode?.title || mindmapTitle || 'Lịch sử').trim();

  const cards: ExtractedMindmapFlashcard[] = [];
  for (const node of graph.nodes) {
    if (node.isStickyNote) continue;
    const cleanTitle = node.title.trim();
    if (!cleanTitle) continue;

    const childIds = tree.childrenMap.get(node.id) ?? [];
    const childNodes = childIds
      .map((cid) => nodeById.get(cid))
      .filter((c): c is MindmapNode => Boolean(c && !c.isStickyNote && c.title.trim()));

    // Bỏ qua node gốc nếu đã có các nhánh con đóng vai trò câu hỏi chi tiết
    if (node.id === rootNode?.id && childNodes.length > 0) {
      continue;
    }

    const parentId = tree.parentMap.get(node.id);
    const parentNode = parentId ? nodeById.get(parentId) : null;
    const front = buildQuestionFront(cleanTitle, parentNode?.title?.trim() ?? null, rootTitle);
    const { back, needsEnrichment } = formatNodeBackDetails(node, childNodes);

    cards.push({
      id: `mm-fc-${node.id}`,
      front,
      back,
      selected: true,
      needsEnrichment,
    });
  }

  return cards;
}
