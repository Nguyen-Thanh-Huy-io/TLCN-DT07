import type { GeneratedCardDraft } from '@/features/flashcards/services/flashcard.service';
import type { MindmapGraph, MindmapNode } from '../services/mindmap.service';
import type { MindmapTreeModel } from './mindmap-tree.util';

export interface ExtractedMindmapFlashcard extends GeneratedCardDraft {
  id: string;
  selected: boolean;
  needsEnrichment: boolean;
}

export interface ExtractMindmapFlashcardsOptions {
  targetNodeIds?: ReadonlySet<string>;
}

const MAX_MINDMAP_ARTICLE_IDS = 10;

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
    back: `Ý trọng tâm thuộc sơ đồ (${node.title.trim()}) — bạn có thể bổ sung chi tiết hoặc chèn ảnh minh họa.`,
    needsEnrichment: true,
  };
}

function buildQuestionFront(
  nodeTitle: string,
  parentTitle: string | null,
  rootTitle: string,
): string {
  if (!parentTitle && nodeTitle === rootTitle) {
    return `Hãy trình bày tổng quan nội dung & ý nghĩa của chủ đề "${nodeTitle}"?`;
  }
  if (!parentTitle || parentTitle === rootTitle) {
    return `Trong chủ đề "${rootTitle}", "${nodeTitle}" có nội dung trọng tâm là gì?`;
  }
  return `[${rootTitle} → ${parentTitle}] "${nodeTitle}" có nội dung trọng tâm là gì?`;
}

function getNodeArticleIds(node: MindmapNode): string[] {
  const refs = node.articleRefs ? [node.articleRef, ...node.articleRefs] : [node.articleRef];
  return refs
    .map((ref) => ref?.id?.trim() ?? '')
    .filter((id) => id.length > 0);
}

/**
 * Thu thập danh sách duy nhất các article ID gắn trên node (từ `articleRef.id` và `articleRefs[].id`),
 * bỏ qua sticky note, lọc theo `targetNodeIds` nếu được truyền và giới hạn tối đa 10 ID.
 */
export function collectMindmapArticleIds(
  graph: MindmapGraph,
  targetNodeIds?: ReadonlySet<string>,
): string[] {
  const seen = new Set<string>();

  for (const node of graph.nodes) {
    if (seen.size >= MAX_MINDMAP_ARTICLE_IDS) break;
    if (node.isStickyNote) continue;
    if (targetNodeIds && !targetNodeIds.has(node.id)) continue;

    for (const id of getNodeArticleIds(node)) {
      seen.add(id);
      if (seen.size >= MAX_MINDMAP_ARTICLE_IDS) break;
    }
  }

  return Array.from(seen);
}

/**
 * Chiến lược thuần rút trích danh sách thẻ ghi nhớ SM-2 từ cấu trúc cây Sơ đồ tư duy.
 * Không phụ thuộc UI để dễ kiểm thử đơn vị và mở rộng (SOLID / Strategy Pattern).
 */
export function extractFlashcardsFromMindmap(
  mindmapTitle: string,
  graph: MindmapGraph,
  tree: MindmapTreeModel,
  options?: ExtractMindmapFlashcardsOptions,
): ExtractedMindmapFlashcard[] {
  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
  const rootNode = tree.rootId ? nodeById.get(tree.rootId) : graph.nodes[0];
  const rootTitle = (rootNode?.title || mindmapTitle || 'Lịch sử').trim();
  const targetNodeIds = options?.targetNodeIds;

  const cards: ExtractedMindmapFlashcard[] = [];
  for (const node of graph.nodes) {
    if (targetNodeIds && !targetNodeIds.has(node.id)) continue;
    if (node.isStickyNote) continue;
    const cleanTitle = node.title.trim();
    if (!cleanTitle) continue;

    const childIds = tree.childrenMap.get(node.id) ?? [];
    const childNodes = childIds
      .map((cid) => nodeById.get(cid))
      .filter((c): c is MindmapNode => Boolean(c && !c.isStickyNote && c.title.trim()));

    // Bỏ qua node gốc khi xuất toàn sơ đồ nếu đã có các nhánh con đóng vai trò câu hỏi chi tiết;
    // vẫn giữ lại nếu người dùng chủ động chọn root trong targetNodeIds.
    if (!targetNodeIds && node.id === rootNode?.id && childNodes.length > 0) {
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
