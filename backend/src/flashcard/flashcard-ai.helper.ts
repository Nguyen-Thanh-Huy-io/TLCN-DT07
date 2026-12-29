import { extractPlainTextFromBlocks } from '../ai-sources/ai-source-text.util';
import { FLASHCARD_LIMITS } from './flashcard.constant';
import {
  formatWrongQuestionToQa,
  type GeneratedCardDraft,
  type SourceArticleItem,
  type SourceLessonItem,
  type SourceNoteItem,
  type SourceWrongQuestion,
} from './helpers/flashcard-ai-heuristic.helper';

export { extractPlainTextFromBlocks };

export {
  formatWrongQuestionToQa,
  pushUniqueCard,
  buildHeuristicFlashcardPreview,
  type GeneratedCardDraft,
  type SourceNoteItem,
  type SourceArticleItem,
  type SourceLessonItem,
  type SourceWrongQuestion,
} from './helpers/flashcard-ai-heuristic.helper';

export {
  extractFlashcardWebSources,
  extractFlashcardWebQueries,
  ensureCardsSourceHint,
  buildFlashcardPipelineSteps,
  type FlashcardWebSource,
} from './helpers/flashcard-ai-sources.helper';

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
    `Hãy tạo tối đa ${maxCards} thẻ ghi nhớ. Có thể tạo ít hơn nếu tư liệu không đủ cho các thẻ khác nhau.`,
    topicHint ? `Chủ đề: ${topicHint}` : '',
    strictSourceMode
      ? 'Chỉ sử dụng thông tin trong tư liệu được cung cấp.'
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
