import * as fs from 'node:fs';
import * as path from 'node:path';
import { ContentStatus } from '@prisma/client';
import { cleanGroundedSegmentSnippet } from '../common/services/google-ai.helper';
import { RagGroundingChunk } from '../common/services/google-ai.service';
import { PrismaService } from '../common/services/prisma.service';
import {
  AI_ASSISTANT_LIMITS,
  AssistantLinkKind,
} from './ai-assistant.constant';
import {
  AssistantInlineCitation,
  AssistantSourceCitation,
  AssistantSuggestedLink,
  PageContentSnapshot,
} from './ai-assistant.types';

interface HisgoManifestItem {
  gcsDefaultPath: string;
  relativePath: string;
  kind: string;
  slug?: string;
  title: string;
  subtitle?: string;
  href: string;
  sources?: string[];
}

interface WikiManifestItem {
  gcsDefaultPath: string;
  relativePath: string;
  kind: string;
  slug?: string;
  title: string;
  subtitle?: string;
  href: string;
}

interface ExternalBookSourceItem {
  gcsPath: string;
  title: string;
  authorOrPublisher?: string;
  note?: string;
}

interface ManifestIndexSnapshot {
  byGcsPath: Map<string, HisgoManifestItem | WikiManifestItem>;
  byBasename: Map<string, HisgoManifestItem | WikiManifestItem>;
  bySlug: Map<string, HisgoManifestItem | WikiManifestItem>;
  booksByGcsPath: Map<string, ExternalBookSourceItem>;
  booksByBasename: Map<string, ExternalBookSourceItem>;
  loadedAtMs: number;
}

const MANIFEST_CACHE_TTL_MS = 60_000;
const DEFAULT_HISGO_SUBTITLE = 'Tư liệu trong hệ thống HISGO';
const CATEGORY_PREFIX_RE = /^[a-z0-9-]+--/;
let cachedIndex: ManifestIndexSnapshot | null = null;

const HISGO_KIND_MAP: Record<string, AssistantLinkKind> = {
  EVENT: AssistantLinkKind.EVENT,
  PERSON: AssistantLinkKind.PERSON,
  LOCATION: AssistantLinkKind.LOCATION,
  ARTICLE: AssistantLinkKind.ARTICLE,
  LESSON: AssistantLinkKind.LESSON,
  BLOG: AssistantLinkKind.BLOG,
  TIMELINE_NODE: AssistantLinkKind.TIMELINE,
  WIKIPEDIA: AssistantLinkKind.WIKIPEDIA,
};

function resolveManifestBucketFromKind(kind: string): string | null {
  switch (kind) {
    case 'EVENT':
    case 'PERSON':
    case 'LOCATION':
    case 'ARTICLE':
      return 'article';
    case 'LESSON':
      return 'lesson';
    case 'BLOG':
      return 'blog';
    case 'TIMELINE_NODE':
      return 'timeline';
    default:
      return null;
  }
}

function extractSlugLookupKey(rawPath: string): string | null {
  const lower = rawPath.replace(/\\/g, '/').toLowerCase().trim();
  if (!lower || lower.startsWith('wikipedia/') || lower.startsWith('books/')) {
    return null;
  }

  const base = path.basename(lower);
  if (!base) return null;

  let bucket: string | null = null;
  if (lower.includes('hisgo/articles/') || lower.startsWith('articles/')) {
    bucket = 'article';
  } else if (lower.includes('hisgo/lessons/') || lower.startsWith('lessons/')) {
    bucket = 'lesson';
  } else if (lower.includes('hisgo/blogs/') || lower.startsWith('blogs/')) {
    bucket = 'blog';
  } else if (
    lower.includes('hisgo/timelines/') ||
    lower.startsWith('timelines/')
  ) {
    bucket = 'timeline';
  } else if (base.startsWith('bai-hoc--')) {
    bucket = 'lesson';
  } else if (base.startsWith('blog--')) {
    bucket = 'blog';
  } else if (
    base.startsWith('timeline--') ||
    base.startsWith('dong-thoi-gian--')
  ) {
    bucket = 'timeline';
  } else if (CATEGORY_PREFIX_RE.test(base)) {
    bucket = 'article';
  }

  if (!bucket) return null;
  const slug = base
    .replace(/\.md$/i, '')
    .replace(CATEGORY_PREFIX_RE, '')
    .trim();
  return slug ? `${bucket}:${slug}` : null;
}

function safeReadJson<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

function indexManifestEntries<
  T extends {
    gcsDefaultPath: string;
    relativePath?: string;
    kind?: string;
    slug?: string;
  },
>(
  entries: T[] | undefined,
  byGcsPath: Map<string, T>,
  byBasename: Map<string, T>,
  bySlug: Map<string, T>,
): void {
  if (!Array.isArray(entries)) return;
  for (const item of entries) {
    if (item.gcsDefaultPath) {
      byGcsPath.set(item.gcsDefaultPath.toLowerCase(), item);
      byBasename.set(path.basename(item.gcsDefaultPath).toLowerCase(), item);
    }
    if (item.relativePath) {
      byBasename.set(path.basename(item.relativePath).toLowerCase(), item);
    }
    const bucket = resolveManifestBucketFromKind(item.kind ?? '');
    if (bucket) {
      const explicitSlug = item.slug?.trim().toLowerCase();
      const slugKey = explicitSlug
        ? `${bucket}:${explicitSlug}`
        : extractSlugLookupKey(item.gcsDefaultPath || item.relativePath || '');
      if (slugKey && !bySlug.has(slugKey)) {
        bySlug.set(slugKey, item);
      }
    }
  }
}

export function resetRagManifestCacheForTests(): void {
  cachedIndex = null;
}

export function seedRagManifestCacheForTests(
  entries: HisgoManifestItem[],
): void {
  const byGcsPath = new Map<string, HisgoManifestItem | WikiManifestItem>();
  const byBasename = new Map<string, HisgoManifestItem | WikiManifestItem>();
  const bySlug = new Map<string, HisgoManifestItem | WikiManifestItem>();
  indexManifestEntries(entries, byGcsPath, byBasename, bySlug);
  cachedIndex = {
    byGcsPath,
    byBasename,
    bySlug,
    booksByGcsPath: new Map(),
    booksByBasename: new Map(),
    loadedAtMs: Date.now(),
  };
}

function loadManifestIndex(): ManifestIndexSnapshot {
  if (
    cachedIndex &&
    Date.now() - cachedIndex.loadedAtMs < MANIFEST_CACHE_TTL_MS
  ) {
    return cachedIndex;
  }

  const root = process.cwd();
  const byGcsPath = new Map<string, HisgoManifestItem | WikiManifestItem>();
  const byBasename = new Map<string, HisgoManifestItem | WikiManifestItem>();
  const bySlug = new Map<string, HisgoManifestItem | WikiManifestItem>();
  const booksByGcsPath = new Map<string, ExternalBookSourceItem>();
  const booksByBasename = new Map<string, ExternalBookSourceItem>();

  const hisgoManifest = safeReadJson<{ entries?: HisgoManifestItem[] }>(
    path.resolve(root, 'rag-export', 'hisgo-manifest.json'),
  );
  indexManifestEntries(hisgoManifest?.entries, byGcsPath, byBasename, bySlug);

  const wikiManifest = safeReadJson<{ entries?: WikiManifestItem[] }>(
    path.resolve(root, 'rag-wiki', 'wiki-manifest.json'),
  );
  indexManifestEntries(wikiManifest?.entries, byGcsPath, byBasename, bySlug);

  const externalBooks = safeReadJson<{ sources?: ExternalBookSourceItem[] }>(
    path.resolve(root, 'rag-sources', 'external-sources.json'),
  );
  if (Array.isArray(externalBooks?.sources)) {
    for (const src of externalBooks.sources) {
      if (!src.gcsPath || !src.title) continue;
      booksByGcsPath.set(src.gcsPath.toLowerCase(), src);
      booksByBasename.set(path.basename(src.gcsPath).toLowerCase(), src);
    }
  }

  cachedIndex = {
    byGcsPath,
    byBasename,
    bySlug,
    booksByGcsPath,
    booksByBasename,
    loadedAtMs: Date.now(),
  };
  return cachedIndex;
}

/** Rút object path sau `gs://<bucket>/` từ URI trả về bởi Vertex AI RAG. */
export function extractGcsObjectPath(uri: string): string {
  const trimmed = uri.trim();
  if (!trimmed.startsWith('gs://')) return trimmed.replace(/^\/+/, '');
  const withoutScheme = trimmed.slice('gs://'.length);
  const slashIdx = withoutScheme.indexOf('/');
  return slashIdx >= 0 ? withoutScheme.slice(slashIdx + 1) : '';
}

function resolveWikipediaFallback(
  rawObjectPath: string,
  rawTitle: string,
): AssistantSuggestedLink | null {
  if (!rawObjectPath.toLowerCase().startsWith('wikipedia/')) return null;
  const baseName = path.basename(rawObjectPath || rawTitle);
  const wikiSlug = baseName.replace(/\.(md|txt|json)$/i, '').trim();
  if (!wikiSlug) return null;

  const wikiHost = ['vi', 'wikipedia', 'org'].join('.');
  const href = new URL(
    `/wiki/${encodeURIComponent(wikiSlug)}`,
    ['https', wikiHost].join('://'),
  ).toString();
  return {
    kind: AssistantLinkKind.WIKIPEDIA,
    title: wikiSlug.replace(/_/g, ' '),
    subtitle: 'Wikipedia tiếng Việt',
    href,
    external: true,
  };
}

function resolveFallbackFromFilename(
  rawObjectPath: string,
  title: string,
): AssistantSuggestedLink | null {
  const wikiHit = resolveWikipediaFallback(rawObjectPath, title);
  if (wikiHit) return wikiHit;

  const base = path.basename(rawObjectPath || title).toLowerCase();
  const prefixRoutes: Array<[string, AssistantLinkKind, string]> = [
    ['su-kien--', AssistantLinkKind.EVENT, '/su-kien'],
    ['nhan-vat--', AssistantLinkKind.PERSON, '/nhan-vat'],
    ['di-tich--', AssistantLinkKind.LOCATION, '/di-tich'],
    ['bai-viet--', AssistantLinkKind.ARTICLE, '/bai-viet'],
    ['bai-hoc--', AssistantLinkKind.LESSON, '/bai-hoc'],
    ['blog--', AssistantLinkKind.BLOG, '/blog'],
  ];

  for (const [prefix, kind, routeBase] of prefixRoutes) {
    if (!base.startsWith(prefix)) continue;
    const slug = base.slice(prefix.length).replace(/\.md$/, '');
    if (!slug) continue;
    return {
      kind,
      title: slug.replace(/-/g, ' '),
      subtitle: DEFAULT_HISGO_SUBTITLE,
      href: `${routeBase}/${slug}`,
    };
  }

  const normalizedPath = rawObjectPath.toLowerCase();
  if (normalizedPath.startsWith('hisgo/articles/') && base.endsWith('.md')) {
    const slug = base.replace(/\.md$/, '').replace(CATEGORY_PREFIX_RE, '');
    if (slug) {
      return {
        kind: AssistantLinkKind.ARTICLE,
        title: slug.replace(/-/g, ' '),
        subtitle: DEFAULT_HISGO_SUBTITLE,
        href: `/bai-viet/${slug}`,
      };
    }
  }
  return null;
}

function formatFallbackBookTitle(objectPath: string, rawTitle: string): string {
  const name = path
    .basename(objectPath || rawTitle)
    .replace(/\.(pdf|docx|txt|md)$/i, '')
    .replace(/[-_]+/g, ' ')
    .trim();
  return name || rawTitle;
}

function applySingleGroundingChunk(
  chunk: RagGroundingChunk,
  index: ManifestIndexSnapshot,
  linkMap: Map<string, AssistantSuggestedLink>,
  citationMap: Map<string, AssistantSourceCitation>,
): void {
  const rawObjectPath = extractGcsObjectPath(chunk.uri);
  const objectPath = rawObjectPath.toLowerCase();
  const baseName = path.basename(objectPath || chunk.title).toLowerCase();

  const matchedBook =
    index.booksByGcsPath.get(objectPath) ?? index.booksByBasename.get(baseName);
  if (matchedBook) {
    citationMap.set(matchedBook.title.toLowerCase(), {
      title: matchedBook.title,
      authorOrPublisher: matchedBook.authorOrPublisher,
      note: matchedBook.note,
    });
    return;
  }

  if (objectPath.startsWith('books/')) {
    const bookTitle = formatFallbackBookTitle(objectPath, chunk.title);
    if (bookTitle) {
      citationMap.set(bookTitle.toLowerCase(), {
        title: bookTitle,
        note: 'Tài liệu sách / PDF trong kho tư liệu RAG',
      });
    }
    return;
  }

  const slugKey = extractSlugLookupKey(rawObjectPath || chunk.title);
  const manifestItem =
    index.byGcsPath.get(objectPath) ??
    index.byBasename.get(baseName) ??
    (slugKey ? index.bySlug.get(slugKey) : undefined);
  if (manifestItem) {
    const kind = HISGO_KIND_MAP[manifestItem.kind] ?? AssistantLinkKind.ARTICLE;
    const isExternal = kind === AssistantLinkKind.WIKIPEDIA;
    if (!linkMap.has(manifestItem.href)) {
      linkMap.set(manifestItem.href, {
        kind,
        title: manifestItem.title,
        subtitle: manifestItem.subtitle,
        href: manifestItem.href,
        ...(isExternal ? { external: true } : {}),
      });
    }
    return;
  }

  const fallbackLink = resolveFallbackFromFilename(rawObjectPath, chunk.title);
  if (fallbackLink && !linkMap.has(fallbackLink.href)) {
    linkMap.set(fallbackLink.href, fallbackLink);
  }
}

/** Kiểm tra chunk RAG có xuất phát từ nguồn Wikipedia bên ngoài hay không. */
export function isWikipediaChunk(
  chunk: Pick<RagGroundingChunk, 'uri'>,
): boolean {
  return extractGcsObjectPath(chunk.uri).toLowerCase().startsWith('wikipedia/');
}

/**
 * Ở chế độ Google OFF (chỉ dùng tư liệu kiểm chứng HISGO):
 * loại bỏ hoàn toàn các chunk Wikipedia để không trộn nguồn ngoài vào kết quả HISGO RAG.
 */
export function selectStrictHisgoRagChunks(
  chunks: ReadonlyArray<RagGroundingChunk>,
): {
  hisgoChunks: RagGroundingChunk[];
  relevantChunks: RagGroundingChunk[];
} {
  const hisgoChunks = chunks.filter((c) => !isWikipediaChunk(c));
  if (hisgoChunks.length === 0) {
    return { hisgoChunks: [], relevantChunks: [] };
  }
  const cited = hisgoChunks.filter((c) => c.cited);
  return {
    hisgoChunks,
    relevantChunks: cited.length > 0 ? cited : hisgoChunks.slice(0, 3),
  };
}

/** Ánh xạ groundingChunks từ Vertex RAG thành Link thật (HISGO/Wikipedia) + Trích dẫn sách tĩnh. */
export function resolveRagGroundingAttachments(chunks: RagGroundingChunk[]): {
  links: AssistantSuggestedLink[];
  citations: AssistantSourceCitation[];
} {
  if (chunks.length === 0) return { links: [], citations: [] };
  const index = loadManifestIndex();
  const linkMap = new Map<string, AssistantSuggestedLink>();
  const citationMap = new Map<string, AssistantSourceCitation>();

  for (const chunk of chunks) {
    applySingleGroundingChunk(chunk, index, linkMap, citationMap);
  }

  return {
    links: Array.from(linkMap.values()).slice(
      0,
      AI_ASSISTANT_LIMITS.MAX_SUGGESTED_LINKS,
    ),
    citations: Array.from(citationMap.values()).slice(
      0,
      AI_ASSISTANT_LIMITS.MAX_SOURCE_CITATIONS,
    ),
  };
}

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

function findUniqueMatchingLineIndex(
  lines: readonly string[],
  segment: string,
): number {
  const directMatches: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].includes(segment)) directMatches.push(i);
  }
  if (directMatches.length === 1) return directMatches[0];
  if (directMatches.length > 1 || segment.length < 24) return -1;

  const reverseMatches: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].length >= 24 && segment.includes(lines[i])) {
      reverseMatches.push(i);
    }
  }
  return reverseMatches.length === 1 ? reverseMatches[0] : -1;
}

const VI_CITATION_STOPWORDS: ReadonlySet<string> = new Set([
  'của',
  'và',
  'là',
  'các',
  'trong',
  'cho',
  'với',
  'được',
  'từ',
  'đã',
  'này',
  'khi',
  'để',
  'về',
  'trên',
  'theo',
  'một',
  'những',
  'không',
  'cũng',
  'như',
  'nhưng',
  'hay',
  'hoặc',
  'bằng',
  'tại',
  'vào',
  'ra',
  'lại',
  'nên',
  'do',
  'vì',
  'có',
  'đến',
  'ở',
  'sẽ',
  'bị',
  'sau',
  'trước',
  'đó',
  'thì',
  'còn',
  'nhiều',
  'rất',
  'hơn',
]);

function extractCitationContentTokens(text: string): Set<string> {
  const matches = text
    .toLowerCase()
    .normalize('NFC')
    .match(/[\p{L}\p{N}]{2,}/gu);
  const tokens = new Set<string>();
  if (!matches) return tokens;
  for (const token of matches) {
    if (!VI_CITATION_STOPWORDS.has(token)) {
      tokens.add(token);
    }
  }
  return tokens;
}

function hasChunkLineLexicalSupport(line: string, chunkText?: string): boolean {
  if (!chunkText?.trim()) return true;
  const lineTokens = extractCitationContentTokens(line);
  if (lineTokens.size === 0) return true;
  const chunkTokens = extractCitationContentTokens(chunkText);
  let overlap = 0;
  for (const token of lineTokens) {
    if (chunkTokens.has(token)) {
      overlap += 1;
    }
  }
  return overlap >= Math.min(2, lineTokens.size);
}

function appendChunkInlineCitations(
  chunk: RagGroundingChunk,
  lines: readonly string[],
  linksByHref: ReadonlyMap<string, AssistantSuggestedLink>,
  citations: Map<string, AssistantInlineCitation>,
): void {
  if (chunk.isWeb || !chunk.supportedSegments?.length) return;

  const { links, citations: documents } = resolveRagGroundingAttachments([
    chunk,
  ]);
  const link = resolveVerifiedLinkForHref(linksByHref, links[0]?.href ?? '');
  const isBook = extractGcsObjectPath(chunk.uri)
    .toLowerCase()
    .startsWith('books/');
  const title = link?.title ?? (isBook ? documents[0]?.title : undefined);
  if (!title) return;

  for (const segment of chunk.supportedSegments) {
    const lineIndex = findUniqueMatchingLineIndex(lines, segment);
    if (lineIndex < 0) continue;
    if (!hasChunkLineLexicalSupport(lines[lineIndex], chunk.text)) continue;

    citations.set(`${lineIndex}:${link?.href ?? chunk.uri}`, {
      lineIndex,
      title,
      ...(link ? { href: link.href } : {}),
    });
  }
}

const MAX_GROUPED_SOURCE_CHARS = 2400;
const BRACKET_CITATION_GROUP_RE = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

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

export function resolveRagInlineCitations(
  reply: string,
  chunks: readonly RagGroundingChunk[],
  verifiedLinks: readonly AssistantSuggestedLink[],
): AssistantInlineCitation[] {
  const lines = reply.split('\n').map(cleanGroundedSegmentSnippet);
  const linksByHref = new Map(verifiedLinks.map((link) => [link.href, link]));
  const citations = new Map<string, AssistantInlineCitation>();

  for (const chunk of chunks) {
    appendChunkInlineCitations(chunk, lines, linksByHref, citations);
  }

  return [...citations.values()];
}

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

const ARTICLE_HREF_RE =
  /^\/(?:bai-viet|su-kien|nhan-vat|di-tich|thuc-the)\/([^/?#]+)$/i;
const LESSON_HREF_RE = /^\/bai-hoc\/([^/?#]+)$/i;
const BLOG_HREF_RE = /^\/blog\/([^/?#]+)$/i;
const INLINE_ARTICLE_SLUG_RE = /\/bai-viet\/([a-z0-9-]{3,160})/gi;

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
