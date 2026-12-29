import { ContentStatus } from '@prisma/client';
import {
  QUERY_REWRITE_LIMITS,
  rewriteRagQuery,
} from '../../ai-sources/rag-query-rewrite';
import type { GoogleAiService } from '../../common/services/google-ai.service';
import type { PrismaService } from '../../common/services/prisma.service';
import { MINDMAP_LIMITS } from '../mindmap.constant';
import {
  attachedArticleIds,
  type ExistingCanvasContext,
  type SourceArticleItem,
} from './mindmap-ai-merge.helper';

function excerpt(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

async function loadArticleContext(
  prisma: PrismaService,
  verified: SourceArticleItem[],
  selectedIds: string[],
  parentIds: string[],
) {
  const articles = new Map<
    string,
    Pick<SourceArticleItem, 'title' | 'summary'>
  >(verified.map((article) => [article.id, article]));
  const missing = [...new Set([...selectedIds, ...parentIds])].filter(
    (id) => !articles.has(id),
  );
  if (missing.length) {
    const rows = await prisma.article.findMany({
      where: { id: { in: missing }, status: ContentStatus.PUBLISHED },
      select: { id: true, title: true, summary: true },
      take: missing.length,
    });
    for (const { id, title, summary } of rows)
      articles.set(id, { title, summary });
  }
  return {
    articles: selectedIds.flatMap((id) => {
      const article = articles.get(id);
      return article
        ? [{ title: article.title, summary: article.summary }]
        : [];
    }),
    parentArticleTitles: parentIds.flatMap(
      (id) => articles.get(id)?.title ?? [],
    ),
  };
}

export async function resolveBranchQuery(
  googleAi: GoogleAiService,
  prisma: PrismaService,
  canvas: ExistingCanvasContext,
  verified: SourceArticleItem[],
  prompt?: string,
): Promise<string> {
  const focus = canvas.nodes.find((node) => node.id === canvas.focusNodeId);
  const edge = canvas.edges.find(
    (item) => !item.isCrossLink && item.toId === canvas.focusNodeId,
  );
  const parent = canvas.nodes.find((node) => node.id === edge?.fromId);
  const attached = await loadArticleContext(
    prisma,
    verified,
    attachedArticleIds(focus, MINDMAP_LIMITS.MAX_BRANCH_ARTICLES),
    attachedArticleIds(parent, MINDMAP_LIMITS.MAX_PARENT_ARTICLES),
  );
  const note = excerpt(focus?.note, QUERY_REWRITE_LIMITS.NOTE_CHARS);
  const parentNote = excerpt(parent?.note, MINDMAP_LIMITS.MAX_PARENT_CONTEXT);
  const fallback = [
    prompt,
    canvas.focusNodeTitle,
    focus?.dateLabel,
    parent?.title,
    parent?.dateLabel,
    note.slice(0, QUERY_REWRITE_LIMITS.FALLBACK_CONTEXT_CHARS),
  ]
    .filter(Boolean)
    .join('\n');
  return rewriteRagQuery(googleAi, {
    request: prompt || canvas.focusNodeTitle,
    context: {
      nodeTitle: canvas.focusNodeTitle,
      note,
      dateLabel: focus?.dateLabel,
      entityLabel: focus?.entityLabel,
      parentTitle: parent?.title,
      parentNote,
      parentDateLabel: parent?.dateLabel,
      parentEntityLabel: parent?.entityLabel,
      relationLabel: edge?.relationLabel ?? edge?.label,
      relationNote: edge?.relationNote,
      ...attached,
    },
    fallback,
  });
}
