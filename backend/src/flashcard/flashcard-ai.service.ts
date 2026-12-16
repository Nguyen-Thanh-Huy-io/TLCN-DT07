import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { type AiProvenanceSummary } from '../ai-sources/ai-source.constant';
import { AiSourceResolverService } from '../ai-sources/ai-source-resolver.service';
import config from '../common/config/app.config';
import { GoogleAiService } from '../common/services/google-ai.service';
import { PrismaService } from '../common/services/prisma.service';
import { GenerateFlashcardsDto } from './dto/flashcard.dto';
import {
  buildHeuristicFlashcardPreview,
  buildPromptContext,
  type GeneratedCardDraft,
  parseGeminiCardsResponse,
  pushUniqueCard,
  type SourceArticleItem,
  type SourceLessonItem,
  type SourceNoteItem,
  type SourceWrongQuestion,
} from './flashcard-ai.helper';
import {
  AiGeneratorEngine,
  FLASHCARD_AI_SYSTEM_PROMPT,
  FLASHCARD_LIMITS,
  FLASHCARD_MESSAGES,
  FLASHCARD_STRICT_SOURCE_DIRECTIVE,
} from './flashcard.constant';

export type { GeneratedCardDraft } from './flashcard-ai.helper';

export interface GeneratedFlashcardPreview {
  deckTitle: string;
  cards: GeneratedCardDraft[];
  engine: AiGeneratorEngine;
  noteCount: number;
  articleCount: number;
  lessonCount: number;
  wrongQuizCount: number;
  provenance: AiProvenanceSummary;
}

function resolveFlashcardFlags(
  dto: GenerateFlashcardsDto,
  topicHint: string | undefined,
) {
  const hasExplicitIds = Boolean(
    dto.articleIds?.length ||
    dto.lessonIds?.length ||
    dto.noteIds?.length ||
    dto.wrongQuestionIds?.length,
  );
  const autoLegacy = !hasExplicitIds && !topicHint;
  return {
    includeNotes: dto.includeNotes ?? (dto.noteIds === undefined && autoLegacy),
    includeWrongQuizzes:
      dto.includeWrongQuizzes ??
      (dto.wrongQuestionIds === undefined && autoLegacy),
    effectiveUseRag:
      dto.useRagExpansion ?? (!hasExplicitIds || Boolean(topicHint)),
  };
}

function resolveSingleSourceTitle(
  articles: SourceArticleItem[],
  lessons: SourceLessonItem[],
): string | undefined {
  if (articles.length === 1 && lessons.length === 0) return articles[0].title;
  if (lessons.length === 1 && articles.length === 0) return lessons[0].title;
  return undefined;
}

@Injectable()
export class FlashcardAiService {
  private readonly googleAi: GoogleAiService;
  private readonly sourceResolver: AiSourceResolverService;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() googleAi?: GoogleAiService,
    @Optional() sourceResolver?: AiSourceResolverService,
  ) {
    this.googleAi = googleAi ?? new GoogleAiService();
    this.sourceResolver =
      sourceResolver ?? new AiSourceResolverService(this.prisma);
  }

  async generatePreview(
    userId: string,
    dto: GenerateFlashcardsDto,
  ): Promise<GeneratedFlashcardPreview> {
    const maxCards = dto.maxCards ?? FLASHCARD_LIMITS.DEFAULT_AI_CARDS;
    const topicHint = dto.topicHint?.trim();
    const { includeNotes, includeWrongQuizzes, effectiveUseRag } =
      resolveFlashcardFlags(dto, topicHint);

    const resolved = await this.sourceResolver.resolveForUser(userId, {
      articleIds: dto.articleIds,
      lessonIds: dto.lessonIds,
      noteIds: dto.noteIds,
      wrongQuestionIds: dto.wrongQuestionIds,
      includeNotes,
      includeWrongQuizzes,
      maxNotes: FLASHCARD_LIMITS.MAX_AI_NOTES,
      maxWrongQuizzes: maxCards,
      keywordHint: topicHint,
      allowKeywordArticleFallback: true,
      keywordArticleLimit: 5,
      useRagExpansion: effectiveUseRag,
    });

    const { articles, lessons, notes, wrongQuestions } = resolved;
    const hasAnyResolved =
      notes.length + articles.length + lessons.length + wrongQuestions.length >
      0;
    if (!topicHint && !hasAnyResolved) {
      throw new BadRequestException(FLASHCARD_MESSAGES.NO_AI_SOURCES);
    }

    const strictSourceMode = resolved.hasExplicitSources && !effectiveUseRag;
    const fallbackSourceTitle = resolveSingleSourceTitle(articles, lessons);

    if (this.googleAi.isConfigured()) {
      const aiOutcome = await this.callGemini(
        topicHint,
        notes,
        articles,
        lessons,
        wrongQuestions,
        maxCards,
        effectiveUseRag,
        strictSourceMode,
        fallbackSourceTitle,
      );
      if (aiOutcome && aiOutcome.result.cards.length > 0) {
        if (aiOutcome.result.cards.length < maxCards) {
          const topUp = buildHeuristicFlashcardPreview(
            topicHint,
            notes,
            articles,
            wrongQuestions,
            maxCards * 2,
            lessons,
          );
          for (const card of topUp.cards) {
            pushUniqueCard(aiOutcome.result.cards, card, maxCards);
          }
        }
        return {
          ...aiOutcome.result,
          engine: AiGeneratorEngine.GEMINI_FLASH,
          noteCount: notes.length,
          articleCount: articles.length,
          lessonCount: lessons.length,
          wrongQuizCount: wrongQuestions.length,
          provenance: {
            sources: resolved.citations,
            usedRag: aiOutcome.usedRag,
            usedGoogleSearch: false,
            strictSourceMode,
          },
        };
      }
    }

    const fallback = buildHeuristicFlashcardPreview(
      topicHint,
      notes,
      articles,
      wrongQuestions,
      maxCards,
      lessons,
    );
    return {
      ...fallback,
      engine: AiGeneratorEngine.HEURISTIC,
      noteCount: notes.length,
      articleCount: articles.length,
      lessonCount: lessons.length,
      wrongQuizCount: wrongQuestions.length,
      provenance: {
        sources: resolved.citations,
        usedRag: false,
        usedGoogleSearch: false,
        strictSourceMode,
      },
    };
  }

  private async callGemini(
    topicHint: string | undefined,
    notes: SourceNoteItem[],
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
    wrongQuestions: SourceWrongQuestion[],
    maxCards: number,
    effectiveUseRag: boolean,
    strictSourceMode: boolean,
    fallbackSourceTitle?: string,
  ): Promise<{
    result: { deckTitle: string; cards: GeneratedCardDraft[] };
    usedRag: boolean;
  } | null> {
    const ragCorpus =
      effectiveUseRag &&
      (topicHint || articles.length > 0 || lessons.length > 0)
        ? config.google_cloud_rag_corpus
        : '';
    const systemPrompt = strictSourceMode
      ? `${FLASHCARD_AI_SYSTEM_PROMPT}\n${FLASHCARD_STRICT_SOURCE_DIRECTIVE}`
      : FLASHCARD_AI_SYSTEM_PROMPT;

    const grounded = await this.googleAi.generateGroundedJson<{
      deckTitle?: unknown;
      cards?: Array<{ front?: unknown; back?: unknown }>;
    }>({
      systemPrompt,
      userPrompt: buildPromptContext(
        topicHint,
        notes,
        articles,
        wrongQuestions,
        maxCards,
        lessons,
        strictSourceMode,
      ),
      temperature: FLASHCARD_LIMITS.AI_TEMPERATURE,
      maxOutputTokens: FLASHCARD_LIMITS.AI_MAX_OUTPUT_TOKENS,
      timeoutMs: FLASHCARD_LIMITS.AI_TIMEOUT_MS,
      contextLabel: 'flashcard',
      ...(ragCorpus
        ? {
            ragCorpus,
            topK: config.google_cloud_rag_top_k,
            vectorDistanceThreshold: config.google_cloud_rag_distance_threshold,
          }
        : {}),
    });

    if (!grounded) return null;
    const parsed = parseGeminiCardsResponse(
      grounded.data,
      maxCards,
      topicHint,
      fallbackSourceTitle,
    );
    if (!parsed) return null;
    return {
      result: parsed,
      usedRag: Boolean(grounded.usedRag),
    };
  }
}
