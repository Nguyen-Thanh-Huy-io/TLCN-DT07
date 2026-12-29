import { ContentStatus } from '@prisma/client';
import { extractRagCandidateArticleSlugs } from '../../ai-assistant/ai-assistant.rag';
import {
  type AiProvenanceSummary,
  AiSourceKind,
} from '../../ai-sources/ai-source.constant';
import { type RagGroundingChunk } from '../../common/services/google-ai.service';
import { type PrismaService } from '../../common/services/prisma.service';
import { type SpatialWebSource } from '../concept-canvas.service';
import { GenerateMindmapDto } from '../dto/mindmap.dto';
import {
  MINDMAP_LIMITS,
  MindmapAiEngine,
  MindmapMapTheme,
  MindmapStructure,
  MindmapTemplateType,
} from '../mindmap.constant';
import type {
  MindmapEdgeData,
  MindmapGraphData,
  MindmapNodeData,
} from '../mindmap-template.strategy';
import {
  attachGroundingWebUrls,
  buildIndexedArticleMap,
  mapRawGeminiNode,
  type RawGeminiEdge,
  type RawGeminiNode,
} from './mindmap-ai-grounding.helper';
import {
  mergePreservingExistingGraph,
  type ExistingCanvasContext,
  type SourceArticleItem,
  type SourceLessonItem,
} from './mindmap-ai-merge.helper';
import {
  buildMindmapPipelineSteps,
  detectHeuristicStructure,
} from './mindmap-ai-prompt.helper';

export interface GeneratedMindmapPreview {
  title: string;
  periodLabel?: string;
  template: MindmapTemplateType;
  structure?: MindmapStructure;
  graph: MindmapGraphData;
  engine: MindmapAiEngine;
  noteCount: number;
  articleCount: number;
  lessonCount: number;
  usedGoogleSearch: boolean;
  webSources: SpatialWebSource[];
  webSearchQueries: string[];
  pipelineSteps: string[];
  provenance: AiProvenanceSummary;
}

export interface RawGeminiMindmapPayload {
  title?: unknown;
  periodLabel?: unknown;
  structure?: unknown;
  nodes?: RawGeminiNode[];
  edges?: RawGeminiEdge[];
}

export function resolveMindmapTitleFromParsed(
  parsedTitle: unknown,
  canvasCtx: ExistingCanvasContext,
  nodes: MindmapNodeData[],
  articles: SourceArticleItem[],
  lessons: SourceLessonItem[],
  prompt?: string,
): string {
  const existingRootTitle = !canvasCtx.isBlankDefault
    ? nodes[0]?.title
    : undefined;
  if (existingRootTitle) return existingRootTitle;
  if (typeof parsedTitle === 'string' && parsedTitle.trim()) {
    return parsedTitle.trim().slice(0, MINDMAP_LIMITS.MAX_TITLE_LENGTH);
  }
  const promptHead = prompt
    ?.split(/[\n.?!]/)[0]
    ?.trim()
    .slice(0, 80);
  return (
    promptHead || articles[0]?.title || lessons[0]?.title || 'Sơ đồ tư duy AI'
  );
}

export function limitPreviewBranches(
  graph: MindmapGraphData,
  canvas: ExistingCanvasContext,
  dto: GenerateMindmapDto,
): MindmapGraphData {
  if (!dto.applyMode && dto.maxBranches === undefined) return graph;

  const expanding = !canvas.isBlankDefault;
  const anchor = expanding ? canvas.focusNodeId : graph.nodes[0]?.id;
  if (!anchor) return graph;

  const seen = new Set(
    expanding ? canvas.nodes.map((node) => node.id) : [anchor],
  );
  const edges = expanding ? [...canvas.edges] : [];
  const nodesById = new Set(graph.nodes.map((node) => node.id));
  const childrenOf = (parentId: string, limit: number): string[] => {
    const children: string[] = [];
    for (const edge of graph.edges) {
      if (children.length === limit) break;
      if (
        edge.fromId !== parentId ||
        edge.isCrossLink ||
        seen.has(edge.toId) ||
        !nodesById.has(edge.toId)
      ) {
        continue;
      }
      seen.add(edge.toId);
      children.push(edge.toId);
      edges.push(edge);
    }
    return children;
  };

  const branches = childrenOf(
    anchor,
    dto.maxBranches ?? MINDMAP_LIMITS.DEFAULT_AI_BRANCHES,
  );
  if (!expanding) {
    for (const branch of branches) {
      childrenOf(branch, MINDMAP_LIMITS.MAX_AI_CHILDREN_PER_BRANCH);
    }
  }

  return {
    ...graph,
    nodes: graph.nodes.filter((node) => seen.has(node.id)),
    edges,
  };
}

export function countPreviewGraph(
  graph: MindmapGraphData,
  canvas: ExistingCanvasContext,
  isBranchExpansion: boolean,
): { nodeCount: number; edgeCount: number } {
  const previousGraph = isBranchExpansion ? canvas : { nodes: [], edges: [] };
  return {
    nodeCount: graph.nodes.length - previousGraph.nodes.length,
    edgeCount: graph.edges.length - previousGraph.edges.length,
  };
}

export function resolveEffectiveStructure(
  rawStructure: unknown,
  fallback: MindmapStructure,
  autoDetect: boolean,
  prompt?: string,
): MindmapStructure {
  if (!autoDetect) return fallback;
  const valid = Object.values(MindmapStructure) as string[];
  if (typeof rawStructure === 'string' && valid.includes(rawStructure)) {
    return rawStructure as MindmapStructure;
  }
  return detectHeuristicStructure(prompt);
}

export function parseGeminiMindmapResponse(
  parsed: RawGeminiMindmapPayload | null | undefined,
  structure: MindmapStructure,
  canvasCtx: ExistingCanvasContext,
  articles: SourceArticleItem[],
  lessons: SourceLessonItem[],
  prompt?: string,
  groundingChunks?: RagGroundingChunk[],
): {
  title: string;
  periodLabel?: string;
  graph: MindmapGraphData;
} | null {
  if (!parsed || typeof parsed !== 'object') return null;
  const rawNodes = Array.isArray(parsed.nodes) ? parsed.nodes : [];
  const indexedMap = buildIndexedArticleMap(articles);
  const aiNodes: MindmapNodeData[] = rawNodes
    .map((n, i) => mapRawGeminiNode(n, i, indexedMap))
    .filter((n) => n.title.length > 0);
  if (aiNodes.length === 0) return null;

  attachGroundingWebUrls(aiNodes, groundingChunks);

  const aiNodeIds = new Set(aiNodes.map((n) => n.id));
  const aiEdges: MindmapEdgeData[] = (
    Array.isArray(parsed.edges) ? parsed.edges : []
  )
    .map((e, i) => ({
      id: typeof e.id === 'string' && e.id ? e.id : `e-${i}`,
      fromId: typeof e.fromId === 'string' ? e.fromId : '',
      toId: typeof e.toId === 'string' ? e.toId : '',
      label: typeof e.label === 'string' ? e.label.slice(0, 40) : undefined,
    }))
    .filter((e) => aiNodeIds.has(e.fromId) && aiNodeIds.has(e.toId));

  const { nodes, edges } = mergePreservingExistingGraph(
    canvasCtx,
    aiNodes,
    aiEdges,
  );
  const title = resolveMindmapTitleFromParsed(
    parsed.title,
    canvasCtx,
    nodes,
    articles,
    lessons,
    prompt,
  );
  const periodLabel =
    typeof parsed.periodLabel === 'string' && parsed.periodLabel.trim()
      ? parsed.periodLabel.trim().slice(0, MINDMAP_LIMITS.MAX_PERIOD_LENGTH)
      : undefined;

  return {
    title,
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

export async function hydrateRagExtraArticles(
  prisma: PrismaService,
  ragChunks: RagGroundingChunk[],
  articles: SourceArticleItem[],
): Promise<{
  combinedArticles: SourceArticleItem[];
  extraArticles: SourceArticleItem[];
}> {
  const extraSlugs = extractRagCandidateArticleSlugs(ragChunks);
  if (extraSlugs.length === 0 || !prisma.article?.findMany) {
    return { combinedArticles: articles, extraArticles: [] };
  }
  const fetched = await prisma.article.findMany({
    where: { slug: { in: extraSlugs }, status: ContentStatus.PUBLISHED },
    take: MINDMAP_LIMITS.MAX_AI_ARTICLES,
    select: {
      id: true,
      slug: true,
      title: true,
      summary: true,
      dateText: true,
      coverImageUrl: true,
      contentBlocks: true,
    },
  });
  const existingIds = new Set(articles.map((a) => a.id));
  const extraArticles = fetched.filter((f) => !existingIds.has(f.id));
  extraArticles.sort(
    (a, b) => extraSlugs.indexOf(a.slug) - extraSlugs.indexOf(b.slug),
  );
  return {
    combinedArticles: [...articles, ...extraArticles],
    extraArticles,
  };
}

export function buildMindmapPreviewOutput(params: {
  title: string;
  periodLabel?: string;
  graph: MindmapGraphData;
  canvasCtx: ExistingCanvasContext;
  dto: GenerateMindmapDto;
  structure: MindmapStructure;
  engine: MindmapAiEngine;
  hasPrompt: boolean;
  articleCount: number;
  lessonCount: number;
  noteCount: number;
  isBranchExpansion: boolean;
  isReplaceCanvas: boolean;
  usedRag: boolean;
  usedGoogleSearch: boolean;
  strictSourceMode: boolean;
  ragChunkCount: number;
  extraArticles: SourceArticleItem[];
  webSources: SpatialWebSource[];
  webSearchQueries: string[];
  baseCitations: AiProvenanceSummary['sources'];
  autoDetectStructure: boolean;
}): GeneratedMindmapPreview {
  const sources = [
    ...params.baseCitations,
    ...params.extraArticles.map((art) => ({
      id: art.id,
      kind: AiSourceKind.ARTICLE,
      title: art.title,
      slug: art.slug,
    })),
  ];
  const graph = limitPreviewBranches(
    params.graph,
    params.canvasCtx,
    params.dto,
  );
  return {
    title: params.title,
    periodLabel: params.periodLabel,
    graph,
    template: MindmapTemplateType.SPIDER,
    structure: params.structure,
    engine: params.engine,
    noteCount: params.noteCount,
    articleCount: params.articleCount,
    lessonCount: params.lessonCount,
    usedGoogleSearch: params.usedGoogleSearch,
    webSources: params.webSources,
    webSearchQueries: params.webSearchQueries,
    pipelineSteps: buildMindmapPipelineSteps({
      hasPrompt: params.hasPrompt,
      articleCount: params.articleCount,
      lessonCount: params.lessonCount,
      noteCount: params.noteCount,
      isBranchExpansion: params.isBranchExpansion,
      isReplaceCanvas: params.isReplaceCanvas,
      usedRag: params.usedRag,
      usedGoogleSearch: params.usedGoogleSearch,
      strictSourceMode: params.strictSourceMode,
      ragChunkCount: params.ragChunkCount,
      extraArticleCount: params.extraArticles.length,
      webSearchQueryCount: params.webSearchQueries.length,
      webSourceCount: params.webSources.length,
      ...countPreviewGraph(graph, params.canvasCtx, params.isBranchExpansion),
      engine: params.engine,
      structure: params.structure,
      autoDetectStructure: params.autoDetectStructure,
      citationCount: sources.length,
    }),
    provenance: {
      sources,
      usedRag: params.usedRag,
      usedGoogleSearch: params.usedGoogleSearch,
      strictSourceMode: params.strictSourceMode,
    },
  };
}
