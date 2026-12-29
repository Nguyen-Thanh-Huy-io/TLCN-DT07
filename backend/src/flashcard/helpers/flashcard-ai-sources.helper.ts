import {
  LOW_TRUST_WEB_DOMAINS,
  TIER_1_DOMAINS,
  TIER_2_DOMAINS,
} from '../../ai-assistant/ai-assistant.constant';
import type { RagGroundingChunk } from '../../common/services/google-ai.types';
import {
  AiGeneratorEngine,
  FLASHCARD_LIMITS,
  FLASHCARD_MESSAGES,
} from '../flashcard.constant';
import type {
  GeneratedCardDraft,
  SourceArticleItem,
  SourceLessonItem,
  SourceNoteItem,
} from './flashcard-ai-heuristic.helper';

export interface FlashcardWebSource {
  title: string;
  uri: string;
  domain?: string;
}

export interface FlashcardPipelineStepInput {
  topicHint?: string;
  articleCount: number;
  lessonCount: number;
  noteCount: number;
  wrongQuizCount: number;
  useGoogleSearch: boolean;
  usedGoogleSearch: boolean;
  usedRag: boolean;
  strictSourceMode: boolean;
  ragChunkCount: number;
  webSourceCount: number;
  webSearchQueryCount: number;
  cardCount: number;
  engine: AiGeneratorEngine;
}

const VERTEX_SEARCH_REDIRECT_HOST = 'vertexaisearch.cloud.google.com';
const HOSTNAME_LIKE_RE = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;

function normalizeDomain(domain: string | undefined): string {
  return (domain ?? '')
    .trim()
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/\.$/, '');
}

function matchesDomain(host: string, domain: string): boolean {
  const h = normalizeDomain(host);
  const d = normalizeDomain(domain).replace(/^\./, '');
  return Boolean(h && d) && (h === d || h.endsWith(`.${d}`));
}

function matchesAnyDomain(
  host: string | undefined,
  domains: readonly string[],
): boolean {
  if (!host) return false;
  return domains.some((domain) => matchesDomain(host, domain));
}

function isSafeHttpUrl(rawUri: string): boolean {
  try {
    const parsed = new URL(rawUri);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function resolveWebHostname(
  uri: string,
  explicitDomain?: string,
  title?: string,
): string {
  const explicit = normalizeDomain(explicitDomain);
  if (explicit && !matchesDomain(explicit, VERTEX_SEARCH_REDIRECT_HOST)) {
    return explicit;
  }

  try {
    const host = normalizeDomain(new URL(uri).hostname);
    if (host && !matchesDomain(host, VERTEX_SEARCH_REDIRECT_HOST)) {
      return host;
    }
  } catch {
    // fallback to title below
  }

  const candidateTitle = normalizeDomain(title);
  if (
    candidateTitle &&
    HOSTNAME_LIKE_RE.test(candidateTitle) &&
    !matchesDomain(candidateTitle, VERTEX_SEARCH_REDIRECT_HOST)
  ) {
    return candidateTitle;
  }

  return '';
}

function resolveWebSourceTier(domain: string | undefined): number {
  if (matchesAnyDomain(domain, TIER_1_DOMAINS)) return 1;
  if (matchesAnyDomain(domain, TIER_2_DOMAINS)) return 2;
  return 3;
}

export function extractFlashcardWebSources(
  chunks: ReadonlyArray<RagGroundingChunk>,
): FlashcardWebSource[] {
  const seenUris = new Set<string>();
  const seenDomains = new Set<string>();
  const filtered: FlashcardWebSource[] = [];

  for (const chunk of chunks) {
    const uri = chunk.uri?.trim() ?? '';
    if (!chunk.isWeb || !uri || !isSafeHttpUrl(uri) || seenUris.has(uri)) {
      continue;
    }
    const domain = resolveWebHostname(uri, chunk.domain, chunk.title);
    if (matchesAnyDomain(domain, LOW_TRUST_WEB_DOMAINS)) continue;

    const domainKey = normalizeDomain(domain);
    if (domainKey && seenDomains.has(domainKey)) continue;

    seenUris.add(uri);
    if (domainKey) seenDomains.add(domainKey);

    filtered.push({
      title: chunk.title?.trim() || domain || uri,
      uri,
      ...(domain ? { domain } : {}),
    });
  }

  const tier1 = filtered.filter((s) => resolveWebSourceTier(s.domain) === 1);
  const tier2 = filtered.filter((s) => resolveWebSourceTier(s.domain) === 2);
  const regular = filtered.filter((s) => resolveWebSourceTier(s.domain) === 3);
  return [...tier1, ...tier2, ...regular].slice(
    0,
    FLASHCARD_LIMITS.MAX_WEB_SOURCES,
  );
}

export function extractFlashcardWebQueries(
  rawQueries?: ReadonlyArray<string>,
): string[] {
  if (!Array.isArray(rawQueries) || rawQueries.length === 0) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const query of rawQueries) {
    const cleaned = typeof query === 'string' ? query.trim() : '';
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= FLASHCARD_LIMITS.MAX_WEB_QUERIES) break;
  }
  return result;
}

function normalizeMatchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findBestTitleMatch(
  cardText: string,
  candidates: ReadonlyArray<{ title: string }>,
): string | undefined {
  const cleanCard = normalizeMatchText(cardText);
  if (cleanCard.length < 3) return undefined;
  const cardTokens = new Set(cleanCard.split(' ').filter((w) => w.length >= 3));

  let bestTitle: string | undefined;
  let bestScore = 0;

  for (const candidate of candidates) {
    const title = candidate.title.trim();
    const cleanTitle = normalizeMatchText(title);
    if (!cleanTitle) continue;
    if (cleanCard.includes(cleanTitle)) return title;

    let overlap = 0;
    for (const token of cleanTitle.split(' ')) {
      if (token.length >= 3 && cardTokens.has(token)) overlap += 1;
    }
    if (overlap >= 2 && overlap > bestScore) {
      bestScore = overlap;
      bestTitle = title;
    }
  }
  return bestTitle;
}

export function ensureCardsSourceHint(
  cards: GeneratedCardDraft[],
  context: {
    articles: ReadonlyArray<SourceArticleItem>;
    lessons: ReadonlyArray<SourceLessonItem>;
    notes: ReadonlyArray<SourceNoteItem>;
    webSources: ReadonlyArray<FlashcardWebSource>;
    usedGoogleSearch: boolean;
  },
): GeneratedCardDraft[] {
  const internalTitles = [
    ...context.articles.map((a) => ({ title: a.title })),
    ...context.lessons.map((l) => ({ title: l.title })),
  ];
  const noteById = new Map(context.notes.map((n) => [n.id, n]));
  const primaryWebHint = context.webSources[0]
    ? context.webSources[0].title || context.webSources[0].domain
    : undefined;
  const fallbackHint =
    (context.articles.length === 1 && context.lessons.length === 0
      ? context.articles[0].title
      : undefined) ??
    (context.lessons.length === 1 && context.articles.length === 0
      ? context.lessons[0].title
      : undefined) ??
    primaryWebHint ??
    (context.usedGoogleSearch
      ? FLASHCARD_MESSAGES.DEFAULT_GOOGLE_SOURCE_HINT
      : FLASHCARD_MESSAGES.UNKNOWN_SOURCE_HINT);

  return cards.map((card) => {
    // Verified titles can exceed the raw Gemini hint limit.
    if (card.sourceTitles?.length) return card;
    const existing = card.sourceHint?.trim();
    if (existing) {
      return {
        ...card,
        sourceHint: existing.slice(0, FLASHCARD_LIMITS.MAX_SOURCE_HINT_LENGTH),
      };
    }

    const matchedNote = card.sourceNoteId
      ? noteById.get(card.sourceNoteId)
      : undefined;
    const noteHint = matchedNote
      ? matchedNote.title?.trim() || FLASHCARD_MESSAGES.DEFAULT_NOTE_SOURCE_HINT
      : undefined;
    const matchedTitle =
      noteHint ??
      findBestTitleMatch(`${card.front} ${card.back}`, internalTitles) ??
      findBestTitleMatch(
        `${card.front} ${card.back}`,
        context.webSources.map((s) => ({ title: s.title || s.domain || '' })),
      ) ??
      fallbackHint;

    return {
      ...card,
      sourceHint: matchedTitle.slice(
        0,
        FLASHCARD_LIMITS.MAX_SOURCE_HINT_LENGTH,
      ),
    };
  });
}

function buildInputSourceBreakdown(input: FlashcardPipelineStepInput): string {
  return [
    input.articleCount > 0 ? `${input.articleCount} bài viết` : '',
    input.lessonCount > 0 ? `${input.lessonCount} bài học` : '',
    input.noteCount > 0 ? `${input.noteCount} ghi chú` : '',
    input.wrongQuizCount > 0 ? `${input.wrongQuizCount} câu Quiz sai` : '',
  ]
    .filter(Boolean)
    .join(', ');
}

export function buildFlashcardPipelineSteps(
  input: FlashcardPipelineStepInput,
): string[] {
  const selectedSourceCount =
    input.articleCount +
    input.lessonCount +
    input.noteCount +
    input.wrongQuizCount;
  const breakdown = buildInputSourceBreakdown(input);
  const shortTopic = input.topicHint?.trim().slice(0, 80);

  const step1 =
    shortTopic && selectedSourceCount > 0
      ? `Phân tích chủ đề "${shortTopic}" cùng ${selectedSourceCount} nguồn đã chọn (${breakdown})`
      : shortTopic
        ? `Phân tích chủ đề "${shortTopic}"`
        : `Phân tích ${selectedSourceCount} nguồn đã chọn (${breakdown})`;

  let step2: string;
  if (input.useGoogleSearch && input.usedGoogleSearch) {
    const queryPart =
      input.webSearchQueryCount > 0
        ? `${input.webSearchQueryCount} truy vấn, `
        : '';
    step2 =
      input.webSourceCount > 0
        ? `Tra cứu Google Search (${queryPart}${input.webSourceCount} nguồn web uy tín đã lọc)`
        : `Tra cứu Google Search (${queryPart}chưa ghi nhận liên kết web đạt chuẩn)`;
  } else if (input.strictSourceMode) {
    step2 = `Bám sát chặt ${selectedSourceCount} tài liệu nguồn đã chọn (tắt mở rộng ngoài nguồn)`;
  } else if (input.usedRag) {
    step2 = `Truy xuất kho tri thức HISGO RAG (${input.ragChunkCount} đoạn tư liệu đối chiếu)`;
  } else if (input.engine === AiGeneratorEngine.GEMINI_FLASH) {
    step2 = 'Đối chiếu tri thức HISGO trên nền Gemini Flash';
  } else {
    step2 = 'Tổng hợp dự phòng cục bộ từ tài liệu & khung ôn tập HISGO';
  }

  const step3 = `Trích xuất ${input.cardCount} thẻ SM-2 kèm nhãn trích dẫn nguồn trên từng thẻ`;

  return [step1, step2, step3];
}
