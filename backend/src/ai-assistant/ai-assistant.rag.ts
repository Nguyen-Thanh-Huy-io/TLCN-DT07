import * as path from 'node:path';
import { ContentStatus } from '@prisma/client';
import type { RagGroundingChunk } from '../common/services/google-ai.service';
import { PrismaService } from '../common/services/prisma.service';
import { AI_ASSISTANT_LIMITS } from './ai-assistant.constant';
import {
  AssistantSuggestedLink,
  PageContentSnapshot,
} from './ai-assistant.types';
import {
  ARTICLE_HREF_RE,
  BLOG_HREF_RE,
  CATEGORY_PREFIX_RE,
  DEFAULT_HISGO_SUBTITLE,
  INLINE_ARTICLE_SLUG_RE,
  LESSON_HREF_RE,
  extractGcsObjectPath,
} from './helpers/ai-rag-manifest.helper';

export {
  resetRagManifestCacheForTests,
  seedRagManifestCacheForTests,
  extractGcsObjectPath,
  selectStrictHisgoRagChunks,
  resolveRagGroundingAttachments,
} from './helpers/ai-rag-manifest.helper';

export {
  resolveVerifiedLinkForHref,
  groupUniqueHisgoRagSources,
  formatNumberedRagSourcesForPrompt,
  extractBracketCitationsFromReply,
} from './helpers/ai-rag-citations.helper';

/** Hợp nhất link theo ưu tiên: Trang đang xem -> RAG Grounding -> Tìm kiếm đa thực thể DB. */
export function mergeAssistantSuggestedLinks(
  pageSnapshot: PageContentSnapshot | null,
  ragLinks: AssistantSuggestedLink[],
  dbLinks: AssistantSuggestedLink[],
): AssistantSuggestedLink[] {
  const map = new Map<string, AssistantSuggestedLink>();
  if (pageSnapshot) {
    map.set(pageSnapshot.href, {
      kind: pageSnapshot.kind,
      title: pageSnapshot.title,
      subtitle: 'Trang bạn đang xem',
      href: pageSnapshot.href,
    });
  }
  for (const item of [...ragLinks, ...dbLinks]) {
    if (!map.has(item.href)) {
      map.set(item.href, item);
    }
  }
  return Array.from(map.values()).slice(
    0,
    AI_ASSISTANT_LIMITS.MAX_SUGGESTED_LINKS,
  );
}

function extractArticleSlugFromChunkUri(uri: string): string | null {
  const objectPath = extractGcsObjectPath(uri).toLowerCase();
  if (
    !objectPath.startsWith('hisgo/articles/') ||
    !objectPath.endsWith('.md')
  ) {
    return null;
  }
  const base = path.basename(objectPath).replace(/\.md$/, '');
  const stripped = base.replace(CATEGORY_PREFIX_RE, '');
  return stripped || null;
}

function appendInlineArticleSlugs(
  text: string | undefined,
  slugs: Set<string>,
  maxCount: number,
): void {
  if (!text) return;
  for (const m of text.matchAll(INLINE_ARTICLE_SLUG_RE)) {
    if (m[1]) slugs.add(m[1].toLowerCase());
    if (slugs.size >= maxCount) return;
  }
}

/** Rút trích các slug bài viết ứng viên từ URI và đoạn văn RAG (bao gồm mục Liên kết lịch sử cũ). */
export function extractRagCandidateArticleSlugs(
  chunks: ReadonlyArray<{ uri: string; text?: string }>,
  maxCount = 8,
): string[] {
  const slugs = new Set<string>();
  for (const chunk of chunks) {
    const fromUri = extractArticleSlugFromChunkUri(chunk.uri);
    if (fromUri) slugs.add(fromUri);
    appendInlineArticleSlugs(chunk.text, slugs, maxCount);
    if (slugs.size >= maxCount) break;
  }
  return Array.from(slugs).slice(0, maxCount);
}

function collectInternalSlugsByKind(links: AssistantSuggestedLink[]): {
  articles: string[];
  lessons: string[];
  blogs: string[];
} {
  const articles = new Set<string>();
  const lessons = new Set<string>();
  const blogs = new Set<string>();

  for (const link of links) {
    if (link.external) continue;
    const artM = ARTICLE_HREF_RE.exec(link.href);
    const lesM = LESSON_HREF_RE.exec(link.href);
    const blgM = BLOG_HREF_RE.exec(link.href);
    if (artM?.[1]) articles.add(decodeURIComponent(artM[1]));
    else if (lesM?.[1]) lessons.add(decodeURIComponent(lesM[1]));
    else if (blgM?.[1]) blogs.add(decodeURIComponent(blgM[1]));
  }

  return {
    articles: Array.from(articles),
    lessons: Array.from(lessons),
    blogs: Array.from(blogs),
  };
}

interface VerifiedArticleRow {
  slug: string;
  title: string;
  dateText?: string | null;
  category?: { name: string } | null;
  topic?: { name: string } | null;
}

function formatVerifiedArticleSubtitle(row: VerifiedArticleRow): string {
  return [row.category?.name, row.dateText, row.topic?.name]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(' · ');
}

function matchVerifiedInternalLink(
  link: AssistantSuggestedLink,
  artMap: ReadonlyMap<string, VerifiedArticleRow>,
  lesMap: ReadonlyMap<string, string>,
  blgMap: ReadonlyMap<string, string>,
): AssistantSuggestedLink | null {
  if (link.external) return link;

  const artM = ARTICLE_HREF_RE.exec(link.href);
  if (artM?.[1]) {
    const slug = decodeURIComponent(artM[1]);
    const row = artMap.get(slug);
    if (!row) return null;
    const shouldEnrichSubtitle =
      !link.subtitle?.trim() || link.subtitle === DEFAULT_HISGO_SUBTITLE;
    const enrichedSubtitle = shouldEnrichSubtitle
      ? formatVerifiedArticleSubtitle(row)
      : '';
    return {
      ...link,
      title: row.title,
      href: `/bai-viet/${slug}`,
      ...(enrichedSubtitle ? { subtitle: enrichedSubtitle } : {}),
    };
  }

  const lesM = LESSON_HREF_RE.exec(link.href);
  if (lesM?.[1]) {
    const title = lesMap.get(decodeURIComponent(lesM[1]));
    return title ? { ...link, title } : null;
  }

  const blgM = BLOG_HREF_RE.exec(link.href);
  if (blgM?.[1]) {
    const title = blgMap.get(decodeURIComponent(blgM[1]));
    return title ? { ...link, title } : null;
  }

  return link;
}

/** Xác thực batch các link nội bộ trích từ RAG qua PostgreSQL để chặn tuyệt đối link 404 của dữ liệu RAG cũ. */
export async function verifyRagSuggestedLinksInDb(
  prisma: PrismaService,
  links: AssistantSuggestedLink[],
): Promise<AssistantSuggestedLink[]> {
  if (links.length === 0) return [];
  const buckets = collectInternalSlugsByKind(links);

  const emptyRows: Array<{ slug: string; title: string }> = [];
  const emptyArticleRows: VerifiedArticleRow[] = [];
  const [articles, lessons, blogs] = await Promise.all([
    buckets.articles.length > 0 && prisma.article?.findMany
      ? prisma.article.findMany({
          where: {
            slug: { in: buckets.articles },
            status: ContentStatus.PUBLISHED,
          },
          select: {
            slug: true,
            title: true,
            dateText: true,
            category: { select: { name: true } },
            topic: { select: { name: true } },
          },
        })
      : Promise.resolve(emptyArticleRows),
    buckets.lessons.length > 0 && prisma.lesson?.findMany
      ? prisma.lesson.findMany({
          where: {
            slug: { in: buckets.lessons },
            status: ContentStatus.PUBLISHED,
          },
          select: { slug: true, title: true },
        })
      : Promise.resolve(emptyRows),
    buckets.blogs.length > 0 && prisma.blogPost?.findMany
      ? prisma.blogPost.findMany({
          where: {
            slug: { in: buckets.blogs },
            status: ContentStatus.PUBLISHED,
          },
          select: { slug: true, title: true },
        })
      : Promise.resolve(emptyRows),
  ]);

  const artMap = new Map<string, VerifiedArticleRow>(
    articles.map((a) => [a.slug, a]),
  );
  const lesMap = new Map<string, string>(lessons.map((l) => [l.slug, l.title]));
  const blgMap = new Map<string, string>(blogs.map((b) => [b.slug, b.title]));

  return links
    .map((link) => matchVerifiedInternalLink(link, artMap, lesMap, blgMap))
    .filter((item): item is AssistantSuggestedLink => item !== null);
}

export const RAG_RRF_K = 60;
const RRF_DEDUPE_TEXT_PREFIX_CHARS = 120;

function buildRagChunkDedupeKey(chunk: RagGroundingChunk): string {
  const textPrefix = (chunk.text ?? '')
    .trim()
    .slice(0, RRF_DEDUPE_TEXT_PREFIX_CHARS);
  return `${chunk.uri}::${textPrefix}`;
}

/** Hợp nhất kết quả từ nhiều truy vấn RAG bằng Reciprocal Rank Fusion (RRF), khử trùng và giữ thứ tự ổn định. */
export function mergeMultiQueryRagChunks(
  chunkLists: ReadonlyArray<readonly RagGroundingChunk[]>,
  maxChunks?: number,
): RagGroundingChunk[] {
  const entries = new Map<
    string,
    { chunk: RagGroundingChunk; score: number; firstSeen: number }
  >();
  let order = 0;

  for (const list of chunkLists) {
    for (let rank = 0; rank < list.length; rank += 1) {
      const chunk = list[rank];
      const key = buildRagChunkDedupeKey(chunk);
      const rrfContribution = 1 / (RAG_RRF_K + rank + 1);
      const existing = entries.get(key);
      if (existing) {
        existing.score += rrfContribution;
      } else {
        entries.set(key, { chunk, score: rrfContribution, firstSeen: order });
        order += 1;
      }
    }
  }

  const ranked = Array.from(entries.values())
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.firstSeen - b.firstSeen;
    })
    .map((entry) => entry.chunk);

  return typeof maxChunks === 'number' && maxChunks >= 0
    ? ranked.slice(0, maxChunks)
    : ranked;
}
