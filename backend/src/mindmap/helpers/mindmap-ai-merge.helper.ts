import { BadRequestException } from '@nestjs/common';
import type {
  ResolvedSourceArticle,
  ResolvedSourceLesson,
  ResolvedSourceNote,
} from '../../ai-sources/ai-source.constant';
import { GenerateMindmapDto } from '../dto/mindmap.dto';
import {
  MINDMAP_LIMITS,
  MINDMAP_MESSAGES,
  MindmapApplyMode,
  MindmapBranchColor,
} from '../mindmap.constant';
import type {
  MindmapEdgeData,
  MindmapNodeData,
} from '../mindmap-template.strategy';

export type SourceNoteItem = Omit<ResolvedSourceNote, 'kind'> & {
  kind?: string;
};
export type SourceArticleItem = ResolvedSourceArticle;
export type SourceLessonItem = ResolvedSourceLesson;

export interface ExistingCanvasContext {
  isBlankDefault: boolean;
  nodes: MindmapNodeData[];
  edges: MindmapEdgeData[];
  rootId: string;
  focusNodeId: string;
  focusNodeTitle: string;
}

const DEFAULT_PLACEHOLDER_TITLES = new Set([
  'chủ đề mới',
  'chủ đề chính',
  'chủ đề trung tâm',
  'ý tưởng mới',
  'ghi chú nhanh',
]);

export const BRANCH_COLORS: readonly MindmapBranchColor[] = [
  MindmapBranchColor.GOLD,
  MindmapBranchColor.TEAL,
  MindmapBranchColor.INDIGO,
  MindmapBranchColor.STONE,
];

function isPlaceholderTitle(title: string): boolean {
  return DEFAULT_PLACEHOLDER_TITLES.has(title.trim().toLowerCase());
}

export function resolveBranchColor(
  rawColor: unknown,
  fallbackIdx: number,
): MindmapBranchColor {
  const valid = Object.values(MindmapBranchColor) as string[];
  if (typeof rawColor === 'string' && valid.includes(rawColor)) {
    return rawColor as MindmapBranchColor;
  }
  return BRANCH_COLORS[fallbackIdx % BRANCH_COLORS.length];
}

function parseRawCanvasNodes(rawNodes: unknown): MindmapNodeData[] {
  if (!Array.isArray(rawNodes)) return [];
  const nodes: MindmapNodeData[] = [];
  for (const item of rawNodes) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.id !== 'string' || typeof rec.title !== 'string') continue;
    nodes.push({
      ...(rec as unknown as MindmapNodeData),
      id: rec.id,
      title: rec.title.trim(),
      x: typeof rec.x === 'number' ? rec.x : 420,
      y: typeof rec.y === 'number' ? rec.y : 240,
      color: resolveBranchColor(rec.color, nodes.length),
    });
  }
  return nodes;
}

function parseRawCanvasEdges(
  rawEdges: unknown,
  nodeIds: Set<string>,
): MindmapEdgeData[] {
  if (!Array.isArray(rawEdges)) return [];
  const edges: MindmapEdgeData[] = [];
  for (const item of rawEdges) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id : '';
    const fromId = typeof rec.fromId === 'string' ? rec.fromId : '';
    const toId = typeof rec.toId === 'string' ? rec.toId : '';
    if (id && nodeIds.has(fromId) && nodeIds.has(toId)) {
      edges.push({ ...(rec as unknown as MindmapEdgeData), id, fromId, toId });
    }
  }
  return edges;
}

export function parseExistingCanvasContext(
  rawGraph: Record<string, unknown> | undefined,
  selectedNodeId?: string,
): ExistingCanvasContext {
  const empty: ExistingCanvasContext = {
    isBlankDefault: true,
    nodes: [],
    edges: [],
    rootId: 'n-root',
    focusNodeId: 'n-root',
    focusNodeTitle: '',
  };
  if (!rawGraph || typeof rawGraph !== 'object') return empty;

  const nodes = parseRawCanvasNodes(rawGraph.nodes);
  if (nodes.length === 0) return empty;

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges = parseRawCanvasEdges(rawGraph.edges, nodeIds);
  const isBlankDefault =
    nodes.length === 1 &&
    !nodes[0].note?.trim() &&
    isPlaceholderTitle(nodes[0].title);
  const focusNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[0];

  return {
    isBlankDefault,
    nodes,
    edges,
    rootId: nodes[0].id,
    focusNodeId: focusNode.id,
    focusNodeTitle: focusNode.title,
  };
}

function resolveAiEdgeFromId(
  rawFromId: string,
  toId: string,
  existingNodeIds: Set<string>,
  branchTargetParentId?: string,
): string {
  if (
    branchTargetParentId &&
    !existingNodeIds.has(toId) &&
    existingNodeIds.has(rawFromId) &&
    rawFromId !== branchTargetParentId
  ) {
    return branchTargetParentId;
  }
  return rawFromId;
}

function appendAiEdgesToMerged(
  mergedEdges: MindmapEdgeData[],
  aiEdges: MindmapEdgeData[],
  idRemap: Map<string, string>,
  validNodeIds: Set<string>,
  existingNodeIds: Set<string>,
  seedSeq: number,
  branchTargetParentId?: string,
): void {
  const edgeKeys = new Set(mergedEdges.map((e) => `${e.fromId}->${e.toId}`));
  const incomingTreeTargets = new Set(
    mergedEdges.filter((e) => !e.isCrossLink).map((e) => e.toId),
  );
  let seq = seedSeq;

  for (const aiEdge of aiEdges) {
    const mappedFrom = idRemap.get(aiEdge.fromId) ?? aiEdge.fromId;
    const toId = idRemap.get(aiEdge.toId) ?? aiEdge.toId;
    const fromId = resolveAiEdgeFromId(
      mappedFrom,
      toId,
      existingNodeIds,
      branchTargetParentId,
    );
    const key = `${fromId}->${toId}`;
    const isInvalid =
      fromId === toId ||
      !validNodeIds.has(fromId) ||
      !validNodeIds.has(toId) ||
      (existingNodeIds.has(fromId) && existingNodeIds.has(toId)) ||
      (!aiEdge.isCrossLink && incomingTreeTargets.has(toId)) ||
      edgeKeys.has(key);
    if (isInvalid) continue;

    seq += 1;
    edgeKeys.add(key);
    if (!aiEdge.isCrossLink) incomingTreeTargets.add(toId);
    mergedEdges.push({ ...aiEdge, id: `e-ai-${seq}`, fromId, toId });
  }
}

function computeExpandedNodePlacement(
  aiNode: MindmapNodeData,
  idx: number,
  isBranchExpansion: boolean,
  targetParentNode: MindmapNodeData | undefined,
  totalChildren: number,
): { x: number; y: number; color: MindmapBranchColor } {
  if (!isBranchExpansion || !targetParentNode) {
    return { x: aiNode.x, y: aiNode.y, color: aiNode.color };
  }
  const parentX = targetParentNode.x ?? 420;
  const parentY = targetParentNode.y ?? 240;
  const childIdx = Math.max(0, idx - 1);
  const xOffset = parentX >= 420 ? 220 : -220;
  return {
    x: parentX + xOffset,
    y: parentY + Math.round((childIdx - (totalChildren - 1) / 2) * 75),
    color: targetParentNode.color ?? aiNode.color,
  };
}

function collectPreservedCanvasNodes(ctx: ExistingCanvasContext) {
  const mergedNodes = new Map<string, MindmapNodeData>();
  const existingTitles = new Map<string, string>();
  for (const existing of ctx.nodes) {
    mergedNodes.set(existing.id, existing);
    const cleanTitle = (existing.title || '').trim().toLowerCase();
    if (cleanTitle) existingTitles.set(cleanTitle, existing.id);
  }
  return { mergedNodes, existingTitles };
}

function resolveAiRootMapping(
  aiRoot: MindmapNodeData | undefined,
  mergedNodes: Map<string, MindmapNodeData>,
  existingTitles: Map<string, string>,
  isBranchExpansion: boolean,
  targetParentId: string,
): Map<string, string> {
  const idRemap = new Map<string, string>();
  if (!aiRoot) return idRemap;
  const cleanTitle = (aiRoot.title || '').trim().toLowerCase();
  const matchedId =
    (mergedNodes.has(aiRoot.id) ? aiRoot.id : undefined) ??
    (cleanTitle ? existingTitles.get(cleanTitle) : undefined);

  const shouldPreserveRoot =
    isBranchExpansion && matchedId && matchedId !== targetParentId;
  idRemap.set(aiRoot.id, shouldPreserveRoot ? matchedId : targetParentId);
  return idRemap;
}

function mergeAiNodesIntoCanvas(
  aiNodes: MindmapNodeData[],
  aiRoot: MindmapNodeData | undefined,
  mergedNodes: Map<string, MindmapNodeData>,
  existingTitles: Map<string, string>,
  idRemap: Map<string, string>,
  isBranchExpansion: boolean,
  targetParentNode: MindmapNodeData | undefined,
  seedSeq: number,
): number {
  let newSeq = seedSeq;
  const totalChildren = isBranchExpansion ? Math.max(0, aiNodes.length - 1) : 0;

  for (let idx = 0; idx < aiNodes.length; idx++) {
    const aiNode = aiNodes[idx];
    if (isBranchExpansion && aiNode.id === aiRoot?.id) continue;

    const cleanAiTitle = (aiNode.title || '').trim().toLowerCase();
    const existingId =
      (mergedNodes.has(aiNode.id) ? aiNode.id : undefined) ??
      (cleanAiTitle ? existingTitles.get(cleanAiTitle) : undefined);
    if (existingId) {
      idRemap.set(aiNode.id, existingId);
      continue;
    }

    newSeq += 1;
    const safeId = `n-ai-${newSeq}`;
    idRemap.set(aiNode.id, safeId);
    const placement = computeExpandedNodePlacement(
      aiNode,
      idx,
      isBranchExpansion,
      targetParentNode,
      totalChildren,
    );
    mergedNodes.set(safeId, { ...aiNode, id: safeId, ...placement });
    if (cleanAiTitle) existingTitles.set(cleanAiTitle, safeId);
  }
  return newSeq;
}

export function mergePreservingExistingGraph(
  ctx: ExistingCanvasContext,
  aiNodes: MindmapNodeData[],
  aiEdges: MindmapEdgeData[],
): { nodes: MindmapNodeData[]; edges: MindmapEdgeData[] } {
  if (ctx.isBlankDefault) {
    return { nodes: aiNodes, edges: aiEdges };
  }

  const { mergedNodes, existingTitles } = collectPreservedCanvasNodes(ctx);
  const aiRoot = aiNodes[0];

  const isBranchExpansion =
    Boolean(ctx.focusNodeId) &&
    ctx.focusNodeId !== ctx.rootId &&
    mergedNodes.has(ctx.focusNodeId);
  const targetParentId = isBranchExpansion ? ctx.focusNodeId : ctx.rootId;
  const existingNodeIds = new Set(mergedNodes.keys());
  const idRemap = resolveAiRootMapping(
    aiRoot,
    mergedNodes,
    existingTitles,
    isBranchExpansion,
    targetParentId,
  );

  const newSeq = mergeAiNodesIntoCanvas(
    aiNodes,
    aiRoot,
    mergedNodes,
    existingTitles,
    idRemap,
    isBranchExpansion,
    mergedNodes.get(targetParentId),
    Date.now() % 100000,
  );

  const validNodeIds = new Set(mergedNodes.keys());
  const mergedEdges = ctx.edges.filter(
    (e) => validNodeIds.has(e.fromId) && validNodeIds.has(e.toId),
  );
  appendAiEdgesToMerged(
    mergedEdges,
    aiEdges,
    idRemap,
    validNodeIds,
    existingNodeIds,
    newSeq,
    isBranchExpansion ? targetParentId : undefined,
  );

  return { nodes: Array.from(mergedNodes.values()), edges: mergedEdges };
}

export function resolveHeuristicRootTitle(
  canvasCtx: ExistingCanvasContext,
  firstSentence: string,
  articles: SourceArticleItem[],
  lessons: SourceLessonItem[],
): string {
  if (!canvasCtx.isBlankDefault && canvasCtx.nodes[0]?.title) {
    return canvasCtx.nodes[0].title;
  }
  if (firstSentence) return firstSentence;
  if (articles.length === 1 && lessons.length === 0) return articles[0].title;
  if (lessons.length === 1 && articles.length === 0) return lessons[0].title;
  return 'Tổng hợp Lịch sử Việt Nam';
}

export function attachedArticleIds(
  node: MindmapNodeData | undefined,
  limit: number,
): string[] {
  const refs = Array.isArray(node?.articleRefs) ? node.articleRefs : [];
  const ids = [node?.articleRef, ...refs]
    .map((source) => source?.id)
    .filter((id): id is string => typeof id === 'string' && Boolean(id.trim()))
    .map((id) => id.trim());
  return [...new Set(ids)].slice(0, limit);
}

export function resolveBranchArticleIds(
  dto: GenerateMindmapDto,
  canvas: ExistingCanvasContext,
): string[] | undefined {
  if (
    dto.applyMode !== MindmapApplyMode.EXPAND_NODE ||
    dto.articleIds?.length ||
    dto.lessonIds?.length ||
    dto.noteIds?.length
  ) {
    return dto.articleIds;
  }

  const selected = canvas.nodes.find((node) => node.id === canvas.focusNodeId);
  const ids = attachedArticleIds(selected, MINDMAP_LIMITS.MAX_BRANCH_ARTICLES);
  return ids.length > 0 ? ids : undefined;
}

export function resolveMindmapInputContext(dto: GenerateMindmapDto) {
  const isReplaceCanvas = dto.applyMode === MindmapApplyMode.REPLACE_CANVAS;
  const canvasCtx = isReplaceCanvas
    ? parseExistingCanvasContext(undefined, undefined)
    : parseExistingCanvasContext(dto.existingGraph, dto.selectedNodeId);

  const expandSelected = dto.applyMode === MindmapApplyMode.EXPAND_NODE;
  if (
    expandSelected &&
    (!dto.selectedNodeId || canvasCtx.focusNodeId !== dto.selectedNodeId)
  ) {
    throw new BadRequestException(MINDMAP_MESSAGES.AI_BRANCH_TARGET_REQUIRED);
  }
  let prompt = dto.prompt?.trim();
  const canFocusExpand =
    !prompt &&
    Boolean(canvasCtx.focusNodeTitle) &&
    (expandSelected || canvasCtx.focusNodeId !== canvasCtx.rootId);
  if (canFocusExpand) {
    prompt = `Phân tích và mở rộng nhánh con chi tiết cho: "${canvasCtx.focusNodeTitle}"`;
  }

  const articleIds = resolveBranchArticleIds(dto, canvasCtx);
  const hasExplicitIds = Boolean(
    dto.articleIds?.length || dto.lessonIds?.length || dto.noteIds?.length,
  );
  const effectiveUseRag =
    dto.useRagExpansion ??
    (!hasExplicitIds || (!expandSelected && Boolean(prompt)));
  return {
    canvasCtx,
    prompt,
    effectiveUseRag,
    articleIds,
    expandSelected,
    autoDetectStructure: !expandSelected && Boolean(dto.autoDetectStructure),
    isBranchExpansion:
      expandSelected ||
      (!canvasCtx.isBlankDefault && canvasCtx.focusNodeId !== canvasCtx.rootId),
  };
}

export function isolateBranchContext(
  canvas: ExistingCanvasContext,
): ExistingCanvasContext {
  const edges = canvas.edges.filter(
    (edge) =>
      !edge.isCrossLink &&
      (edge.fromId === canvas.focusNodeId || edge.toId === canvas.focusNodeId),
  );
  const ids = new Set([
    canvas.focusNodeId,
    ...edges.flatMap((edge) => [edge.fromId, edge.toId]),
  ]);
  return {
    ...canvas,
    edges,
    nodes: canvas.nodes.filter((node) => ids.has(node.id)),
  };
}
