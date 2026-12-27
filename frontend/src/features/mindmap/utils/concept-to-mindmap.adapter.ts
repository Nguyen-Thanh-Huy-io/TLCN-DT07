import {
  MindmapBranchColor,
  MindmapCanvasTheme,
  MindmapEdgeStyle,
  MindmapMapTheme,
  MindmapNodeShape,
  MindmapStructure,
  MindmapTemplateType,
} from '../constants/mindmap.constants';
import type {
  MindmapArticleRef,
  MindmapEdge,
  MindmapGraph,
  MindmapNode,
} from '../services/mindmap.service';
import type { SpatialCanvasNode } from '../services/concept-canvas.service';
import { stripConceptMarkdown } from './concept-canvas-poster.util';

const BRANCH_PALETTE: readonly MindmapBranchColor[] = [
  MindmapBranchColor.CRIMSON,
  MindmapBranchColor.GOLD,
  MindmapBranchColor.TEAL,
  MindmapBranchColor.NAVY,
  MindmapBranchColor.INDIGO,
  MindmapBranchColor.ORANGE,
];

function buildArticleRefs(node: SpatialCanvasNode): MindmapArticleRef[] {
  const active = node.versions[node.versionIndex];
  if (!active?.matchedArticles) return [];
  return active.matchedArticles.map((art) => ({
    id: art.id,
    slug: art.slug,
    title: art.title,
    coverImageUrl: art.coverImageUrl,
  }));
}

export function convertSpatialToSemanticMindmap(
  spatialNodes: readonly SpatialCanvasNode[],
): {
  title: string;
  periodLabel?: string;
  template: MindmapTemplateType;
  graph: MindmapGraph;
} {
  const validNodes = spatialNodes.filter((n) => n.versions.length > 0);
  const root = validNodes[0] ?? spatialNodes[0];
  const rootVersion = root?.versions[root.versionIndex];

  const nodes: MindmapNode[] = [];
  const edges: MindmapEdge[] = [];
  const allArticleRefs: MindmapArticleRef[] = [];

  validNodes.forEach((sn, nodeIdx) => {
    const active = sn.versions[sn.versionIndex];
    const primaryArticle = active?.matchedArticles[0];
    const articleRefs = buildArticleRefs(sn);
    allArticleRefs.push(...articleRefs);

    const baseColor = BRANCH_PALETTE[nodeIdx % BRANCH_PALETTE.length];
    const cleanNote = active ? stripConceptMarkdown(active.text) : undefined;

    nodes.push({
      id: sn.id,
      x: Math.round(sn.x * 0.75),
      y: Math.round(sn.y * 0.75),
      title: sn.prompt,
      dateLabel: active?.periodLabel || undefined,
      badge: primaryArticle?.categoryName ?? (nodeIdx === 0 ? 'Khái niệm trung tâm' : undefined),
      note: cleanNote,
      imageUrl: active?.imageUrl ?? undefined,
      shape: MindmapNodeShape.CARD,
      color: baseColor,
      articleRef: articleRefs[0],
      articleRefs: articleRefs.length > 0 ? articleRefs : undefined,
      tags: primaryArticle?.categoryName ? [primaryArticle.categoryName] : undefined,
    });

    if (sn.parentId && validNodes.some((n) => n.id === sn.parentId)) {
      edges.push({
        id: `e-spatial-${sn.parentId}-${sn.id}`,
        fromId: sn.parentId,
        toId: sn.id,
      });
    }
  });

  const dedupedArticles = Array.from(
    new Map(allArticleRefs.map((a) => [a.id, a])).values(),
  );

  if (nodes.length > 0 && dedupedArticles.length > 0) {
    nodes[0] = {
      ...nodes[0],
      articleRefs: dedupedArticles,
    };
  }

  return {
    title: root?.prompt || 'Sơ đồ khái niệm lịch sử',
    periodLabel: rootVersion?.periodLabel || undefined,
    template: MindmapTemplateType.TREE,
    graph: {
      nodes,
      edges,
      structure: MindmapStructure.LOGIC_CHART,
      mapTheme: MindmapMapTheme.HISGO_HERITAGE,
      theme: MindmapCanvasTheme.PAPER,
      edgeStyle: MindmapEdgeStyle.BEZIER,
      showGrid: true,
    },
  };
}
