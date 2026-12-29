import type { RagGroundingChunk } from '../../common/services/google-ai.service';
import { MindmapBranchColor, MindmapBranchSide } from '../mindmap.constant';
import type {
  MindmapArticleRef,
  MindmapNodeData,
} from '../mindmap-template.strategy';
import {
  resolveBranchColor,
  type SourceArticleItem,
} from './mindmap-ai-merge.helper';

export const ARTICLE_INDEX_PREFIX = 'A';
const MAX_NODE_ARTICLE_REFS = 2;

export interface RawGeminiNode {
  id?: unknown;
  x?: unknown;
  y?: unknown;
  title?: unknown;
  badge?: unknown;
  dateLabel?: unknown;
  note?: unknown;
  side?: unknown;
  color?: unknown;
  imageUrl?: unknown;
  externalUrl?: unknown;
  sourceIndices?: unknown;
  sourceIndex?: unknown;
}

export interface RawGeminiEdge {
  id?: unknown;
  fromId?: unknown;
  toId?: unknown;
  label?: unknown;
}

export function formatArticleIndexCode(indexZeroBased: number): string {
  return `${ARTICLE_INDEX_PREFIX}${indexZeroBased + 1}`;
}

export function buildIndexedArticleMap(
  articles: SourceArticleItem[],
): Map<string, SourceArticleItem> {
  const map = new Map<string, SourceArticleItem>();
  articles.forEach((article, idx) => {
    map.set(formatArticleIndexCode(idx), article);
  });
  return map;
}

export function toMindmapArticleRef(art: SourceArticleItem): MindmapArticleRef {
  return {
    id: art.id,
    slug: art.slug,
    title: art.title,
    coverImageUrl: art.coverImageUrl,
  };
}

function normalizeSourceIndexCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .trim()
    .replace(/^\[|\]$/g, '')
    .trim()
    .toUpperCase();
  return cleaned.length > 0 ? cleaned : null;
}

function collectRawSourceCodes(rawNode: RawGeminiNode): string[] {
  const rawList: unknown[] = Array.isArray(rawNode.sourceIndices)
    ? rawNode.sourceIndices
    : rawNode.sourceIndex !== undefined
      ? [rawNode.sourceIndex]
      : [];
  const codes: string[] = [];
  for (const item of rawList) {
    const code = normalizeSourceIndexCode(item);
    if (code) codes.push(code);
  }
  return codes;
}

export function resolveNodeArticleRefs(
  rawNode: RawGeminiNode,
  indexedMap: ReadonlyMap<string, SourceArticleItem>,
): { articleRef?: MindmapArticleRef; articleRefs?: MindmapArticleRef[] } {
  const refs: MindmapArticleRef[] = [];
  const seenIds = new Set<string>();

  for (const code of collectRawSourceCodes(rawNode)) {
    const art = indexedMap.get(code);
    if (!art || seenIds.has(art.id)) continue;
    seenIds.add(art.id);
    refs.push(toMindmapArticleRef(art));
    if (refs.length >= MAX_NODE_ARTICLE_REFS) break;
  }

  if (refs.length === 0) return {};
  return {
    articleRef: refs[0],
    ...(refs.length > 1 ? { articleRefs: refs } : {}),
  };
}

export function attachGroundingWebUrls(
  aiNodes: MindmapNodeData[],
  groundingChunks?: RagGroundingChunk[],
): void {
  const webChunks = (groundingChunks || []).filter(
    (c): c is RagGroundingChunk & { uri: string } =>
      typeof c.uri === 'string' && c.uri.startsWith('http'),
  );
  if (webChunks.length === 0) return;
  if (aiNodes[0] && !aiNodes[0].externalUrl) {
    aiNodes[0].externalUrl = webChunks[0].uri;
  }
  webChunks.slice(1, 4).forEach((chunk, chunkIdx) => {
    const targetNode = aiNodes[chunkIdx + 1];
    if (targetNode && !targetNode.externalUrl && !targetNode.articleRef) {
      targetNode.externalUrl = chunk.uri;
      if (chunk.title && !targetNode.badge) {
        targetNode.badge = chunk.title.slice(0, 35);
      }
    }
  });
}

export function mapRawGeminiNode(
  n: RawGeminiNode,
  i: number,
  indexedMap: ReadonlyMap<string, SourceArticleItem>,
): MindmapNodeData {
  const nodeTitle =
    typeof n.title === 'string' ? n.title.trim().slice(0, 120) : '';
  const { articleRef, articleRefs } = resolveNodeArticleRefs(n, indexedMap);
  const imageUrl =
    typeof n.imageUrl === 'string' && n.imageUrl.trim()
      ? n.imageUrl.trim()
      : articleRef?.coverImageUrl || undefined;
  return {
    id: typeof n.id === 'string' && n.id ? n.id : `n-${i}`,
    x: typeof n.x === 'number' ? Math.round(n.x) : 140 + (i % 4) * 200,
    y:
      typeof n.y === 'number' ? Math.round(n.y) : 100 + Math.floor(i / 4) * 140,
    title: nodeTitle,
    badge: typeof n.badge === 'string' ? n.badge.slice(0, 40) : undefined,
    dateLabel:
      typeof n.dateLabel === 'string' ? n.dateLabel.slice(0, 40) : undefined,
    note: typeof n.note === 'string' ? n.note.slice(0, 350) : undefined,
    side:
      n.side === MindmapBranchSide.LEFT || n.side === MindmapBranchSide.RIGHT
        ? n.side
        : undefined,
    imageUrl,
    color:
      i === 0 ? MindmapBranchColor.CRIMSON : resolveBranchColor(n.color, i),
    ...(articleRef ? { articleRef } : {}),
    ...(articleRefs ? { articleRefs } : {}),
  };
}
