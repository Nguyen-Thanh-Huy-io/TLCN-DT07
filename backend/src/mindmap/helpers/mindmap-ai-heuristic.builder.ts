import {
  extractHeadingsFromBlocks,
  extractPlainTextFromBlocks,
} from '../../ai-sources/ai-source-text.util';
import {
  MINDMAP_LIMITS,
  MindmapBranchColor,
  MindmapMapTheme,
  MindmapStructure,
} from '../mindmap.constant';
import type {
  MindmapEdgeData,
  MindmapGraphData,
  MindmapNodeData,
} from '../mindmap-template.strategy';
import { toMindmapArticleRef } from './mindmap-ai-grounding.helper';
import {
  BRANCH_COLORS,
  mergePreservingExistingGraph,
  resolveHeuristicRootTitle,
  type ExistingCanvasContext,
  type SourceArticleItem,
  type SourceLessonItem,
  type SourceNoteItem,
} from './mindmap-ai-merge.helper';

function extractCleanRootTitle(prompt: string): string {
  const firstClause = prompt.split(/[:\n.?!]/)[0]?.trim() ?? '';
  const cleaned = firstClause
    .replace(
      /^(hãy|giúp tôi|tạo|vẽ|phân tích|tóm tắt|xây dựng|hệ thống hóa|sơ đồ tư duy về|sơ đồ về)\s+/i,
      '',
    )
    .trim();
  return (cleaned || firstClause || 'Chủ đề lịch sử').slice(0, 70);
}

function extractSentencesOrBullets(prompt: string): string[] {
  return prompt
    .split(/[\n;•]+|(?<=\.)\s+/)
    .map((s) => s.replace(/^[-*+\d.)]+\s*/, '').trim())
    .filter((s) => s.length >= 6)
    .slice(0, 9);
}

function appendArticleBranches(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  articles: SourceArticleItem[],
): void {
  articles.forEach((art, idx) => {
    const branchId = `n-art-${idx + 1}`;
    const color = BRANCH_COLORS[idx % BRANCH_COLORS.length];
    const angle = (idx / Math.max(1, articles.length)) * Math.PI * 2;
    const bx = Math.round(420 + Math.cos(angle) * 250);
    const by = Math.round(240 + Math.sin(angle) * 160);

    nodes.push({
      id: branchId,
      x: bx,
      y: by,
      title: art.title.slice(0, 70),
      badge: 'Tư liệu HISGO',
      dateLabel: art.dateText ?? undefined,
      note: art.summary?.slice(0, 240) ?? undefined,
      imageUrl: art.coverImageUrl ?? undefined,
      color,
      articleRef: toMindmapArticleRef(art),
    });
    edges.push({ id: `e-art-${idx + 1}`, fromId: 'n-root', toId: branchId });

    const headings = extractHeadingsFromBlocks(art.contentBlocks, 4);
    headings.slice(0, 3).forEach((h, hIdx) => {
      const subId = `${branchId}-sub-${hIdx + 1}`;
      nodes.push({
        id: subId,
        x: bx + (bx >= 420 ? 150 : -150),
        y: by + (hIdx - 1) * 65,
        title: h.slice(0, 65),
        color,
      });
      edges.push({ id: `e-${subId}`, fromId: branchId, toId: subId });
    });
  });
}

function appendLessonBranches(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  lessons: SourceLessonItem[],
): void {
  lessons.forEach((lesson, idx) => {
    const branchId = `n-les-${idx + 1}`;
    const color = BRANCH_COLORS[(idx + 1) % BRANCH_COLORS.length];
    const angle = ((idx + 0.5) / Math.max(1, lessons.length)) * Math.PI * 2;
    const bx = Math.round(420 + Math.cos(angle) * 240);
    const by = Math.round(240 + Math.sin(angle) * 160);

    nodes.push({
      id: branchId,
      x: bx,
      y: by,
      title: lesson.title.slice(0, 70),
      badge: 'Bài học HISGO',
      note:
        lesson.description?.slice(0, 240) ||
        extractPlainTextFromBlocks(lesson.content, 240) ||
        undefined,
      color,
    });
    edges.push({ id: `e-les-${idx + 1}`, fromId: 'n-root', toId: branchId });

    const headings = extractHeadingsFromBlocks(lesson.content, 4);
    headings.slice(0, 3).forEach((h, hIdx) => {
      const subId = `${branchId}-sub-${hIdx + 1}`;
      nodes.push({
        id: subId,
        x: bx + (bx >= 420 ? 150 : -150),
        y: by + (hIdx - 1) * 65,
        title: h.slice(0, 65),
        color,
      });
      edges.push({ id: `e-${subId}`, fromId: branchId, toId: subId });
    });
  });
}

function appendNoteBranches(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  notes: SourceNoteItem[],
): void {
  if (notes.length === 0) return;
  const groupNodeId = 'n-notes-group';
  nodes.push({
    id: groupNodeId,
    x: 140,
    y: 380,
    title: 'Ghi chú & Đánh dấu cá nhân',
    badge: `${notes.length} ghi chú`,
    color: MindmapBranchColor.TEAL,
  });
  edges.push({ id: 'e-notes-group', fromId: 'n-root', toId: groupNodeId });

  notes.slice(0, 5).forEach((note, idx) => {
    const label = (note.title || note.highlightText || note.content)
      .trim()
      .slice(0, 65);
    if (!label) return;
    const noteId = `n-note-${idx + 1}`;
    nodes.push({
      id: noteId,
      x: 40,
      y: 280 + idx * 60,
      title: label,
      note: note.content.slice(0, 240),
      color: MindmapBranchColor.TEAL,
    });
    edges.push({ id: `e-note-${idx + 1}`, fromId: groupNodeId, toId: noteId });
  });
}

function appendFocusedBranchExpansion(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  prompt: string,
  attachToParentId: string,
): void {
  const parentNode = nodes.find((n) => n.id === attachToParentId);
  const parentColor = parentNode?.color ?? MindmapBranchColor.GOLD;
  const rawPoints = extractSentencesOrBullets(prompt);
  const branchItems =
    rawPoints.length > 1
      ? rawPoints.slice(1, 5)
      : rawPoints.length === 1
        ? [
            `${rawPoints[0]} — Ý chính 1`,
            `${rawPoints[0]} — Ý chính 2`,
            `${rawPoints[0]} — Ý nghĩa & Liên hệ`,
          ]
        : ['Chi tiết mở rộng 1', 'Chi tiết mở rộng 2'];

  const stamp = Date.now().toString(36).slice(-4);

  branchItems.forEach((item, idx) => {
    const childId = `${attachToParentId}-ext-${stamp}-${idx + 1}`;
    nodes.push({
      id: childId,
      x: (parentNode?.x ?? 420) + 180,
      y: (parentNode?.y ?? 240) + (idx - 1) * 70,
      title: item.slice(0, 65),
      note: item,
      color: parentColor,
    });
    edges.push({
      id: `e-${childId}`,
      fromId: attachToParentId,
      toId: childId,
    });
  });
}

function appendPromptStructuredBranches(
  nodes: MindmapNodeData[],
  edges: MindmapEdgeData[],
  prompt: string,
  rootTitle: string,
  attachToParentId = 'n-root',
): void {
  if (attachToParentId !== 'n-root') {
    appendFocusedBranchExpansion(nodes, edges, prompt, attachToParentId);
    return;
  }
  const pillars: Array<{
    id: string;
    title: string;
    badge: string;
    note: string;
    color: MindmapBranchColor;
    children: Array<{ title: string; note: string }>;
  }> = [
    {
      id: 'n-p1',
      title: 'Bối cảnh & Nguyên nhân',
      badge: 'Trụ cột 1',
      note: `Điều kiện lịch sử, xã hội và nguyên nhân trực tiếp dẫn đến ${rootTitle}.`,
      color: MindmapBranchColor.GOLD,
      children: [
        {
          title: 'Tình hình trong nước & khu vực',
          note: 'Bối cảnh chính trị, kinh tế và xã hội trước khi sự kiện diễn ra.',
        },
        {
          title: 'Nguyên nhân sâu xa & trực tiếp',
          note: 'Mâu thuẫn cơ bản hoặc yêu cầu lịch sử đặt ra.',
        },
      ],
    },
    {
      id: 'n-p2',
      title: 'Nhân vật & Lực lượng',
      badge: 'Trụ cột 2',
      note: `Các nhân vật lãnh đạo chủ chốt và lực lượng tham gia trong ${rootTitle}.`,
      color: MindmapBranchColor.INDIGO,
      children: [
        {
          title: 'Lãnh đạo & Chỉ huy tiêu biểu',
          note: 'Vai trò quyết sách và nghệ thuật tổ chức, chỉ đạo.',
        },
        {
          title: 'Sức mạnh đoàn kết toàn dân',
          note: 'Sự tham gia và đóng góp của các tầng lớp nhân dân.',
        },
      ],
    },
    {
      id: 'n-p3',
      title: 'Diễn biến trọng tâm',
      badge: 'Trụ cột 3',
      note: `Các giai đoạn, mốc sự kiện và bước ngoặt quyết định của ${rootTitle}.`,
      color: MindmapBranchColor.TEAL,
      children: [
        {
          title: 'Mở đầu & Các mốc chính',
          note: 'Khởi phát sự kiện và các đợt hoạt động tiêu biểu.',
        },
        {
          title: 'Bước ngoặt quyết định',
          note: 'Đỉnh cao hoặc thắng lợi then chốt xoay chuyển cục diện.',
        },
      ],
    },
    {
      id: 'n-p4',
      title: 'Kết quả & Ý nghĩa lịch sử',
      badge: 'Trụ cột 4',
      note: `Thành quả đạt được, tác động lâu dài và bài học lịch sử từ ${rootTitle}.`,
      color: MindmapBranchColor.STONE,
      children: [
        {
          title: 'Kết quả & Tác động thực tế',
          note: 'Chuyển biến về độc lập, chủ quyền hoặc phát triển đất nước.',
        },
        {
          title: 'Ý nghĩa & Bài học kinh nghiệm',
          note: 'Giá trị lịch sử đối với dân tộc và hậu thế.',
        },
      ],
    },
  ];

  const extractedPoints = extractSentencesOrBullets(prompt);

  pillars.forEach((pillar, pIdx) => {
    nodes.push({
      id: pillar.id,
      x: pIdx % 2 === 0 ? 150 : 700,
      y: pIdx < 2 ? 110 : 370,
      title: pillar.title,
      badge: pillar.badge,
      note: pillar.note,
      color: pillar.color,
    });
    edges.push({
      id: `e-${pillar.id}`,
      fromId: attachToParentId,
      toId: pillar.id,
    });

    pillar.children.forEach((child, cIdx) => {
      const customPoint = extractedPoints[pIdx * 2 + cIdx + 1];
      const childTitle = customPoint ? customPoint.slice(0, 65) : child.title;
      const subId = `${pillar.id}-c${cIdx + 1}`;
      nodes.push({
        id: subId,
        x: pIdx % 2 === 0 ? 30 : 840,
        y: (pIdx < 2 ? 80 : 340) + cIdx * 70,
        title: childTitle,
        note: customPoint || child.note,
        color: pillar.color,
      });
      edges.push({ id: `e-${subId}`, fromId: pillar.id, toId: subId });
    });
  });
}

export function buildHeuristicMindmapGraph(
  prompt: string | undefined,
  structure: MindmapStructure,
  canvasCtx: ExistingCanvasContext,
  notes: SourceNoteItem[],
  articles: SourceArticleItem[],
  lessons: SourceLessonItem[] = [],
): {
  title: string;
  periodLabel?: string;
  graph: MindmapGraphData;
} {
  const firstSentence = prompt ? extractCleanRootTitle(prompt) : '';
  const rootTitle = resolveHeuristicRootTitle(
    canvasCtx,
    firstSentence,
    articles,
    lessons,
  );
  const periodLabel = articles[0]?.dateText ?? undefined;
  const aiNodes: MindmapNodeData[] = [
    {
      id: 'n-root',
      x: 420,
      y: 240,
      title: rootTitle,
      badge: periodLabel || 'Chủ đề trung tâm',
      dateLabel: periodLabel,
      note: prompt ? prompt.slice(0, 280) : undefined,
      color: MindmapBranchColor.CRIMSON,
    },
  ];
  const aiEdges: MindmapEdgeData[] = [];

  const isExpandedChild =
    !canvasCtx.isBlankDefault && canvasCtx.focusNodeId !== canvasCtx.rootId;
  const attachParentId = isExpandedChild ? canvasCtx.focusNodeId : 'n-root';
  const focusNode = isExpandedChild
    ? canvasCtx.nodes.find((n) => n.id === attachParentId)
    : undefined;
  if (focusNode) aiNodes.push(focusNode);

  if (prompt) {
    appendPromptStructuredBranches(
      aiNodes,
      aiEdges,
      prompt,
      firstSentence || rootTitle,
      attachParentId,
    );
  }
  if (articles.length > 0) appendArticleBranches(aiNodes, aiEdges, articles);
  if (lessons.length > 0) appendLessonBranches(aiNodes, aiEdges, lessons);
  if (notes.length > 0) appendNoteBranches(aiNodes, aiEdges, notes);

  const { nodes, edges } = mergePreservingExistingGraph(
    canvasCtx,
    aiNodes,
    aiEdges,
  );

  return {
    title: rootTitle.slice(0, MINDMAP_LIMITS.MAX_TITLE_LENGTH),
    periodLabel,
    graph: {
      nodes,
      edges,
      structure,
      mapTheme: MindmapMapTheme.HISGO_HERITAGE,
      balancedBranches: true,
    },
  };
}
