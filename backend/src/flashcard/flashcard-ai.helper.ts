import {
  LOW_TRUST_WEB_DOMAINS,
  TIER_1_DOMAINS,
  TIER_2_DOMAINS,
} from '../ai-assistant/ai-assistant.constant';
import { extractPlainTextFromBlocks } from '../ai-sources/ai-source-text.util';
import type { RagGroundingChunk } from '../common/services/google-ai.types';
import { QuizQuestionType } from '../quiz/types/quiz-question.types';
import {
  AiGeneratorEngine,
  FLASHCARD_LIMITS,
  FLASHCARD_MESSAGES,
  FLASHCARD_TOPIC_ANGLES,
} from './flashcard.constant';

export { extractPlainTextFromBlocks };

export interface FlashcardWebSource {
  title: string;
  uri: string;
  domain?: string;
}

export interface GeneratedCardDraft {
  front: string;
  back: string;
  sourceNoteId?: string;
  sourceHint?: string;
}

export interface SourceNoteItem {
  id: string;
  kind: string;
  title: string | null;
  content: string;
  highlightText: string | null;
}

export interface SourceArticleItem {
  id: string;
  slug?: string;
  title: string;
  summary: string | null;
  dateText: string | null;
  contentBlocks: unknown;
}

export interface SourceLessonItem {
  id: string;
  slug?: string;
  title: string;
  description: string | null;
  content: unknown;
}

export interface SourceWrongQuestion {
  id: string;
  type: string;
  prompt: string;
  explanation: string | null;
  data: unknown;
}

interface FormattedQuizQa {
  front: string;
  back: string;
}

const OPTION_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ANSWER_PREFIX = 'Đáp án đúng: ';
const EXPLANATION_PREFIX = 'Giải thích: ';

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function formatQuizBack(
  answerText: string,
  explanation: string | null,
): string {
  const explain = explanation?.trim()
    ? `${EXPLANATION_PREFIX}${explanation.trim()}`
    : '';
  return [`${ANSWER_PREFIX}${answerText}`, explain].filter(Boolean).join('\n');
}

function formatChoiceQa(
  prompt: string,
  data: Record<string, unknown>,
  explanation: string | null,
): FormattedQuizQa | null {
  const rawOptions = Array.isArray(data.options) ? data.options : [];
  const options = rawOptions.filter(
    (o): o is { id?: string; text?: string; isCorrect?: boolean } =>
      isPlainRecord(o),
  );
  if (options.length === 0) return null;

  const optionLines = options.map(
    (o, i) => `${OPTION_LETTERS[i] ?? i + 1}. ${String(o.text ?? '').trim()}`,
  );
  const correctTexts = options
    .map((o, i) =>
      o.isCorrect
        ? `${OPTION_LETTERS[i] ?? i + 1}. ${String(o.text ?? '').trim()}`
        : null,
    )
    .filter((v): v is string => Boolean(v));

  if (correctTexts.length === 0) return null;
  return {
    front: `${prompt}\n${optionLines.join('\n')}`,
    back: formatQuizBack(correctTexts.join(' | '), explanation),
  };
}

const QUIZ_FORMATTERS: Record<
  string,
  (
    prompt: string,
    data: Record<string, unknown>,
    explanation: string | null,
  ) => FormattedQuizQa | null
> = {
  [QuizQuestionType.SINGLE_CHOICE]: formatChoiceQa,
  [QuizQuestionType.MULTIPLE_CHOICE]: formatChoiceQa,
  [QuizQuestionType.TRUE_FALSE]: (prompt, data, explanation) => {
    if (typeof data.correctAnswer !== 'boolean') return null;
    const answerText = data.correctAnswer ? 'Đúng' : 'Sai';
    return {
      front: `${prompt}\n(Đúng / Sai)`,
      back: formatQuizBack(answerText, explanation),
    };
  },
  [QuizQuestionType.FILL_IN_BLANK]: (prompt, data, explanation) => {
    const accepted = Array.isArray(data.acceptedAnswers)
      ? data.acceptedAnswers.filter((a): a is string => typeof a === 'string')
      : [];
    if (accepted.length === 0) return null;
    return {
      front: prompt,
      back: formatQuizBack(accepted.join(' / '), explanation),
    };
  },
};

export function formatWrongQuestionToQa(
  q: SourceWrongQuestion,
): FormattedQuizQa | null {
  const data = isPlainRecord(q.data) ? q.data : {};
  const formatter = QUIZ_FORMATTERS[q.type];
  if (formatter) return formatter(q.prompt.trim(), data, q.explanation);
  if (!q.explanation?.trim()) return null;
  return { front: q.prompt.trim(), back: q.explanation.trim() };
}

export function pushUniqueCard(
  cards: GeneratedCardDraft[],
  card: GeneratedCardDraft | null,
  maxCards: number,
): void {
  if (!card || cards.length >= maxCards) return;
  const key = card.front.trim().toLowerCase();
  if (cards.some((c) => c.front.trim().toLowerCase() === key)) return;
  cards.push(card);
}

/** Gom các câu liên tiếp thành đoạn đủ đầy đặn (~260–900 ký tự) thay vì cắt cụt một câu lẻ. */
function buildParagraphsFromBlocks(blocks: unknown): string[] {
  const text = extractPlainTextFromBlocks(
    blocks,
    FLASHCARD_LIMITS.HEURISTIC_ARTICLE_EXTRACT_CHARS,
  );
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= FLASHCARD_LIMITS.MIN_SENTENCE_CHARS);

  const paragraphs: string[] = [];
  let buffer = '';
  for (const sentence of sentences) {
    const candidate = buffer ? `${buffer} ${sentence}` : sentence;
    if (
      buffer.length >= FLASHCARD_LIMITS.TARGET_HEURISTIC_CARD_CHARS ||
      candidate.length > FLASHCARD_LIMITS.HEURISTIC_ARTICLE_CARD_CHARS
    ) {
      paragraphs.push(
        buffer.slice(0, FLASHCARD_LIMITS.HEURISTIC_ARTICLE_CARD_CHARS),
      );
      buffer = sentence;
    } else {
      buffer = candidate;
    }
    if (paragraphs.length >= FLASHCARD_LIMITS.MAX_ARTICLE_PARAGRAPHS) break;
  }
  if (buffer && paragraphs.length < FLASHCARD_LIMITS.MAX_ARTICLE_PARAGRAPHS) {
    paragraphs.push(
      buffer.slice(0, FLASHCARD_LIMITS.HEURISTIC_ARTICLE_CARD_CHARS),
    );
  }
  return paragraphs;
}

function toCardsFromArticle(article: SourceArticleItem): GeneratedCardDraft[] {
  const result: GeneratedCardDraft[] = [];
  const dateHint = article.dateText ? ` (${article.dateText})` : '';
  const bodyExcerpt = extractPlainTextFromBlocks(
    article.contentBlocks,
    FLASHCARD_LIMITS.HEURISTIC_ARTICLE_CARD_CHARS,
  );
  const summaryParts = [
    article.summary?.trim() || '',
    article.summary &&
    bodyExcerpt &&
    !bodyExcerpt.startsWith(article.summary.trim().slice(0, 30))
      ? bodyExcerpt
      : '',
  ].filter(Boolean);
  const summary = (summaryParts.join('\n') || bodyExcerpt).slice(
    0,
    FLASHCARD_LIMITS.HEURISTIC_ARTICLE_CARD_CHARS,
  );

  if (summary) {
    result.push({
      front: `Nội dung trọng tâm của "${article.title}"${dateHint} là gì?`,
      back: summary,
      sourceHint: article.title,
    });
  }
  if (article.dateText) {
    result.push({
      front: `"${article.title}" diễn ra vào thời gian nào và gắn với bối cảnh gì?`,
      back: [
        `• Mốc thời gian: ${article.dateText}.`,
        article.summary?.trim()
          ? `• Nội dung chính: ${article.summary.trim()}`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
      sourceHint: article.title,
    });
  }
  buildParagraphsFromBlocks(article.contentBlocks).forEach((paragraph, idx) => {
    result.push({
      front: `Luận điểm trọng tâm #${idx + 1} trong "${article.title}" là gì?`,
      back: paragraph,
      sourceHint: article.title,
    });
  });
  return result;
}

function toCardsFromLesson(lesson: SourceLessonItem): GeneratedCardDraft[] {
  const result: GeneratedCardDraft[] = [];
  const bodyExcerpt = extractPlainTextFromBlocks(
    lesson.content,
    FLASHCARD_LIMITS.HEURISTIC_ARTICLE_CARD_CHARS,
  );
  const intro = [lesson.description?.trim() || '', bodyExcerpt]
    .filter(Boolean)
    .join('\n')
    .slice(0, FLASHCARD_LIMITS.HEURISTIC_ARTICLE_CARD_CHARS);

  if (intro) {
    result.push({
      front: `Mục tiêu và nội dung cốt lõi của bài học "${lesson.title}" là gì?`,
      back: intro,
      sourceHint: lesson.title,
    });
  }
  buildParagraphsFromBlocks(lesson.content).forEach((paragraph, idx) => {
    result.push({
      front: `Ý trọng tâm #${idx + 1} trong bài học "${lesson.title}" là gì?`,
      back: paragraph,
      sourceHint: lesson.title,
    });
  });
  return result;
}

function splitTopicHint(topic: string): string[] {
  const subTopics = topic
    .split(/[,;\n]|\s+và\s+/i)
    .map((s) => s.trim())
    .filter((s) => s.length >= 3);
  return [topic, ...subTopics.filter((s) => s !== topic)];
}

export function buildPromptContext(
  topicHint: string | undefined,
  notes: SourceNoteItem[],
  articles: SourceArticleItem[],
  wrongQuestions: SourceWrongQuestion[],
  maxCards: number,
  lessons: SourceLessonItem[] = [],
  strictSourceMode = false,
): string {
  const noteLines = notes.map((n, i) =>
    [
      `[Ghi chú #${i + 1} | ${n.kind}]`,
      n.title ? `Tiêu đề: ${n.title}` : '',
      n.highlightText ? `Trích dẫn: "${n.highlightText}"` : '',
      n.content ? `Nội dung: ${n.content}` : '',
    ]
      .filter(Boolean)
      .join(' — '),
  );

  const articleLines = articles.map((a, i) => {
    const excerpt = extractPlainTextFromBlocks(
      a.contentBlocks,
      FLASHCARD_LIMITS.AI_ARTICLE_EXCERPT_CHARS,
    );
    return [
      `[Bài viết #${i + 1}] ${a.title}`,
      a.dateText ? `Niên đại: ${a.dateText}` : '',
      a.summary ? `Tóm tắt: ${a.summary}` : '',
      excerpt ? `Nội dung: ${excerpt}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
  });

  const lessonLines = lessons.map((l, i) => {
    const excerpt = extractPlainTextFromBlocks(
      l.content,
      FLASHCARD_LIMITS.AI_ARTICLE_EXCERPT_CHARS,
    );
    return [
      `[Bài học #${i + 1}] ${l.title}`,
      l.description ? `Mô tả: ${l.description}` : '',
      excerpt ? `Nội dung bài giảng: ${excerpt}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
  });

  const quizLines = wrongQuestions
    .map((q, i) => {
      const qa = formatWrongQuestionToQa(q);
      return qa
        ? `[Câu Quiz sai #${i + 1}]\nHỏi: ${qa.front}\nĐáp: ${qa.back}`
        : '';
    })
    .filter(Boolean);

  const hasAttachedMaterials =
    noteLines.length > 0 ||
    articleLines.length > 0 ||
    lessonLines.length > 0 ||
    quizLines.length > 0;

  return [
    `Hãy tạo ĐÚNG ${maxCards} thẻ flashcard Lịch sử Việt Nam chuyên sâu (không ít hơn, không nhiều hơn). Yêu cầu mỗi thẻ có mặt sau (back) giải thích ĐẦY ĐỦ 3–5 câu hoặc gạch đầu dòng chi tiết (nêu rõ mốc thời gian, nhân vật, diễn biến/nguyên nhân, kết quả và ý nghĩa lịch sử), TUYỆT ĐỐI không viết cụt ngủn 1 dòng.`,
    topicHint
      ? `\n--- CHỦ ĐỀ / YÊU CẦU TRỌNG TÂM ---\n"${topicHint}" (${strictSourceMode ? 'Ưu tiên lọc và tổng hợp đúng theo góc nhìn này từ tài liệu đã chọn bên dưới' : 'Hãy vận dụng tri thức chuẩn SGK Lịch sử Việt Nam kết hợp với tư liệu bên dưới nếu có'}).`
      : '',
    hasAttachedMaterials ? `\n--- TƯ LIỆU NGƯỜI HỌC ĐÃ CHỌN ---` : '',
    articleLines.length
      ? `\n--- BÀI VIẾT THAM KHẢO ---\n${articleLines.join('\n')}`
      : '',
    lessonLines.length
      ? `\n--- BÀI HỌC CHƯƠNG TRÌNH ---\n${lessonLines.join('\n')}`
      : '',
    noteLines.length
      ? `\n--- GHI CHÚ CỦA NGƯỜI HỌC ---\n${noteLines.join('\n')}`
      : '',
    quizLines.length
      ? `\n--- CÂU QUIZ TỪNG LÀM SAI ---\n${quizLines.join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function parseGeminiCardsResponse(
  parsed: {
    deckTitle?: unknown;
    cards?: Array<{ front?: unknown; back?: unknown; sourceHint?: unknown }>;
  },
  maxCards: number,
  topicHint?: string,
  fallbackSourceTitle?: string,
): { deckTitle: string; cards: GeneratedCardDraft[] } | null {
  const cards = (Array.isArray(parsed.cards) ? parsed.cards : [])
    .map((c) => {
      const sourceHint =
        typeof c.sourceHint === 'string' && c.sourceHint.trim()
          ? c.sourceHint
              .trim()
              .slice(0, FLASHCARD_LIMITS.MAX_SOURCE_HINT_LENGTH)
          : undefined;
      return {
        front: typeof c.front === 'string' ? c.front.trim() : '',
        back: typeof c.back === 'string' ? c.back.trim() : '',
        ...(sourceHint ? { sourceHint } : {}),
      };
    })
    .filter((c) => c.front && c.back)
    .slice(0, maxCards);

  if (cards.length === 0) return null;
  const fallbackTitle = topicHint
    ? `Ôn tập: ${topicHint}`
    : fallbackSourceTitle
      ? `Ôn tập: ${fallbackSourceTitle}`
      : 'Bộ thẻ AI tổng hợp';
  const deckTitle =
    typeof parsed.deckTitle === 'string' && parsed.deckTitle.trim()
      ? parsed.deckTitle.trim().slice(0, FLASHCARD_LIMITS.MAX_DECK_TITLE_LENGTH)
      : fallbackTitle.slice(0, FLASHCARD_LIMITS.MAX_DECK_TITLE_LENGTH);
  return { deckTitle, cards };
}

function appendCardsFromWrongQuestions(
  cards: GeneratedCardDraft[],
  wrongQuestions: SourceWrongQuestion[],
  maxCards: number,
): void {
  for (const q of wrongQuestions) {
    if (cards.length >= maxCards) return;
    const qa = formatWrongQuestionToQa(q);
    if (qa) {
      cards.push({
        ...qa,
        sourceHint: FLASHCARD_MESSAGES.DEFAULT_QUIZ_SOURCE_HINT,
      });
    }
  }
}

function appendCardsFromNotes(
  cards: GeneratedCardDraft[],
  notes: SourceNoteItem[],
  maxCards: number,
): void {
  for (const note of notes) {
    if (cards.length >= maxCards) return;
    const front = (note.highlightText || note.title || '').trim();
    const back = (note.content || note.highlightText || '').trim();
    if (!front || !back || (front === back && !note.content)) continue;
    cards.push({
      front:
        note.kind === 'DEFINITION'
          ? `Khái niệm / Thuật ngữ: "${front}" là gì?`
          : front,
      back,
      sourceNoteId: note.id,
      sourceHint:
        note.title?.trim().slice(0, FLASHCARD_LIMITS.MAX_SOURCE_HINT_LENGTH) ||
        FLASHCARD_MESSAGES.DEFAULT_NOTE_SOURCE_HINT,
    });
  }
}

function appendCardsFromArticles(
  cards: GeneratedCardDraft[],
  articles: SourceArticleItem[],
  maxCards: number,
): void {
  const perArticle = articles.map(toCardsFromArticle);
  const longest = Math.max(0, ...perArticle.map((list) => list.length));
  for (let i = 0; i < longest; i++) {
    for (const list of perArticle) {
      if (cards.length >= maxCards) return;
      pushUniqueCard(cards, list[i] ?? null, maxCards);
    }
  }
}

function appendCardsFromLessons(
  cards: GeneratedCardDraft[],
  lessons: SourceLessonItem[],
  maxCards: number,
): void {
  const perLesson = lessons.map(toCardsFromLesson);
  const longest = Math.max(0, ...perLesson.map((list) => list.length));
  for (let i = 0; i < longest; i++) {
    for (const list of perLesson) {
      if (cards.length >= maxCards) return;
      pushUniqueCard(cards, list[i] ?? null, maxCards);
    }
  }
}

function appendCardsFromTopicHint(
  cards: GeneratedCardDraft[],
  topicHint: string | undefined,
  maxCards: number,
): void {
  const topic = topicHint?.trim();
  if (!topic) return;
  for (const angle of FLASHCARD_TOPIC_ANGLES) {
    for (const sub of splitTopicHint(topic)) {
      if (cards.length >= maxCards) return;
      pushUniqueCard(
        cards,
        {
          front: angle.front.replace('{t}', sub),
          back: angle.back.replaceAll('{t}', sub),
        },
        maxCards,
      );
    }
  }
}

function resolveHeuristicDeckTitle(
  topicHint: string | undefined,
  notes: SourceNoteItem[],
  articles: SourceArticleItem[],
  wrongQuestions: SourceWrongQuestion[],
  lessons: SourceLessonItem[] = [],
): string {
  if (topicHint?.trim()) {
    return `Ôn tập: ${topicHint.trim()}`.slice(
      0,
      FLASHCARD_LIMITS.MAX_DECK_TITLE_LENGTH,
    );
  }
  if (
    articles.length === 1 &&
    lessons.length === 0 &&
    notes.length === 0 &&
    wrongQuestions.length === 0
  ) {
    return `Ôn tập: ${articles[0].title}`.slice(
      0,
      FLASHCARD_LIMITS.MAX_DECK_TITLE_LENGTH,
    );
  }
  if (
    lessons.length === 1 &&
    articles.length === 0 &&
    notes.length === 0 &&
    wrongQuestions.length === 0
  ) {
    return `Ôn tập: ${lessons[0].title}`.slice(
      0,
      FLASHCARD_LIMITS.MAX_DECK_TITLE_LENGTH,
    );
  }
  if (
    wrongQuestions.length > 0 &&
    notes.length === 0 &&
    articles.length === 0 &&
    lessons.length === 0
  ) {
    return 'Ôn lại câu Quiz từng làm sai';
  }
  return 'Bộ thẻ ôn tập từ Ghi chú & Tư liệu';
}

/** Bộ tổng hợp dự phòng khi chưa cấu hình AI hoặc API tạm thời gián đoạn. */
export function buildHeuristicFlashcardPreview(
  topicHint: string | undefined,
  notes: SourceNoteItem[],
  articles: SourceArticleItem[],
  wrongQuestions: SourceWrongQuestion[],
  maxCards: number,
  lessons: SourceLessonItem[] = [],
): { deckTitle: string; cards: GeneratedCardDraft[] } {
  const cards: GeneratedCardDraft[] = [];

  appendCardsFromWrongQuestions(cards, wrongQuestions, maxCards);
  appendCardsFromNotes(cards, notes, maxCards);
  appendCardsFromArticles(cards, articles, maxCards);
  appendCardsFromLessons(cards, lessons, maxCards);
  appendCardsFromTopicHint(cards, topicHint, maxCards);

  const deckTitle = resolveHeuristicDeckTitle(
    topicHint,
    notes,
    articles,
    wrongQuestions,
    lessons,
  );
  return { deckTitle, cards };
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
      : FLASHCARD_MESSAGES.DEFAULT_RAG_SOURCE_HINT);

  return cards.map((card) => {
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
