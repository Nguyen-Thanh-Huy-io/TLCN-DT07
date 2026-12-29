import { RagGroundingChunk } from '../../common/services/google-ai.service';
import { AI_ASSISTANT_LIMITS } from '../ai-assistant.constant';
import {
  AssistantInlineCitation,
  AssistantSuggestedLink,
} from '../ai-assistant.types';
import {
  ARTICLE_HREF_RE,
  extractGcsObjectPath,
  isWikipediaChunk,
  resolveRagGroundingAttachments,
} from './ai-rag-manifest.helper';

const MAX_GROUPED_SOURCE_CHARS = 2400;
const BRACKET_CITATION_GROUP_RE = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

export function resolveVerifiedLinkForHref(
  linksByHref: ReadonlyMap<string, AssistantSuggestedLink>,
  rawHref: string,
): AssistantSuggestedLink | undefined {
  const direct = linksByHref.get(rawHref);
  if (direct) return direct;
  const artMatch = ARTICLE_HREF_RE.exec(rawHref);
  if (!artMatch?.[1]) return undefined;
  return linksByHref.get(`/bai-viet/${decodeURIComponent(artMatch[1])}`);
}

function mergeChunkIntoGroupedSource(
  existing: RagGroundingChunk,
  seen: Set<string>,
  snippet: string,
): void {
  if (!snippet || seen.has(snippet)) return;
  if (existing.text.length >= MAX_GROUPED_SOURCE_CHARS) return;
  seen.add(snippet);
  existing.text = `${existing.text}\n...\n${snippet}`.slice(
    0,
    MAX_GROUPED_SOURCE_CHARS,
  );
}

/** Gom các chunk RAG trùng URI (bỏ Wikipedia) thành danh sách nguồn duy nhất đánh số 1..N cho prompt tổng hợp. */
export function groupUniqueHisgoRagSources(
  chunks: readonly RagGroundingChunk[],
  maxSources = AI_ASSISTANT_LIMITS.MAX_SUGGESTED_LINKS,
): RagGroundingChunk[] {
  const byUri = new Map<string, RagGroundingChunk>();
  const seenTexts = new Map<string, Set<string>>();

  for (const chunk of chunks) {
    if (chunk.isWeb || isWikipediaChunk(chunk)) continue;
    const key = (chunk.uri || chunk.title).toLowerCase().trim();
    if (!key) continue;
    const snippet = chunk.text?.trim() ?? '';

    const existing = byUri.get(key);
    if (existing) {
      mergeChunkIntoGroupedSource(existing, seenTexts.get(key)!, snippet);
      continue;
    }
    if (byUri.size >= maxSources) continue;
    byUri.set(key, {
      uri: chunk.uri,
      title: chunk.title,
      text: snippet.slice(0, MAX_GROUPED_SOURCE_CHARS),
    });
    seenTexts.set(key, new Set(snippet ? [snippet] : []));
  }

  return [...byUri.values()];
}

/** Định dạng danh sách nguồn RAG đã gom nhóm theo số thứ tự [1], [2]... để đưa trực tiếp vào prompt tổng hợp. */
export function formatNumberedRagSourcesForPrompt(
  sources: readonly RagGroundingChunk[],
): string {
  if (sources.length === 0) {
    return 'KHÔNG TÌM THẤY ĐOẠN TƯ LIỆU NÀO TRONG KHO HISGO.';
  }
  return sources
    .map((source, idx) => {
      const label = source.title || extractGcsObjectPath(source.uri);
      return `[${idx + 1}] ${label}\n${source.text.trim()}`;
    })
    .join('\n\n');
}

function resolveSingleBracketCitationTarget(
  source: RagGroundingChunk,
  linksByHref: ReadonlyMap<string, AssistantSuggestedLink>,
): { title: string; link?: AssistantSuggestedLink } | null {
  const { links, citations: documents } = resolveRagGroundingAttachments([
    source,
  ]);
  const link = resolveVerifiedLinkForHref(linksByHref, links[0]?.href ?? '');
  const isBook = extractGcsObjectPath(source.uri)
    .toLowerCase()
    .startsWith('books/');
  const title = link?.title ?? (isBook ? documents[0]?.title : undefined);
  if (!title) return null;
  return { title, ...(link ? { link } : {}) };
}

function parseLineBracketCitations(
  rawLine: string,
  lineIndex: number,
  sources: readonly RagGroundingChunk[],
  linksByHref: ReadonlyMap<string, AssistantSuggestedLink>,
  citations: Map<string, AssistantInlineCitation>,
  citedSet: Set<number>,
): string {
  const cleanedLine = rawLine.replace(
    BRACKET_CITATION_GROUP_RE,
    (fullMatch, group: string) => {
      const nums = group
        .split(',')
        .map((part) => Number.parseInt(part.trim(), 10));
      let hasValid = false;
      for (const num of nums) {
        if (!Number.isInteger(num) || num < 1 || num > sources.length) continue;
        hasValid = true;
        citedSet.add(num);
        const source = sources[num - 1];
        const target = resolveSingleBracketCitationTarget(source, linksByHref);
        if (!target) continue;
        const key = `${lineIndex}:${target.link?.href ?? source.uri}`;
        citations.set(key, {
          lineIndex,
          title: target.title,
          ...(target.link ? { href: target.link.href } : {}),
        });
      }
      return hasValid ? '' : fullMatch;
    },
  );

  return cleanedLine
    .replace(/[ \t]+([.,;:!?])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trimEnd();
}

/** Tách các dấu trích dẫn [1], [1][2], [1, 2] do LLM gắn theo nguồn đánh số thành inlineCitations và reply sạch. */
export function extractBracketCitationsFromReply(
  reply: string,
  sources: readonly RagGroundingChunk[],
  verifiedLinks: readonly AssistantSuggestedLink[],
): {
  cleanReply: string;
  inlineCitations: AssistantInlineCitation[];
  citedSourceIndices: number[];
} {
  const linksByHref = new Map(verifiedLinks.map((link) => [link.href, link]));
  const citations = new Map<string, AssistantInlineCitation>();
  const citedSet = new Set<number>();

  const cleanedLines = reply
    .split('\n')
    .map((rawLine, lineIndex) =>
      parseLineBracketCitations(
        rawLine,
        lineIndex,
        sources,
        linksByHref,
        citations,
        citedSet,
      ),
    );

  return {
    cleanReply: cleanedLines.join('\n'),
    inlineCitations: [...citations.values()],
    citedSourceIndices: [...citedSet].sort((a, b) => a - b),
  };
}
