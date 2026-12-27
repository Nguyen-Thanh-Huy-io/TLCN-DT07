import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { type AiProvenanceSummary } from '../ai-sources/ai-source.constant';
import { AiSourceResolverService } from '../ai-sources/ai-source-resolver.service';
import config from '../common/config/app.config';
import { GoogleAiService } from '../common/services/google-ai.service';
import { PrismaService } from '../common/services/prisma.service';
import { GenerateFlashcardsDto } from './dto/flashcard.dto';
import {
  buildFlashcardPipelineSteps,
  buildHeuristicFlashcardPreview,
  buildPromptContext,
  ensureCardsSourceHint,
  extractFlashcardWebQueries,
  extractFlashcardWebSources,
  type FlashcardWebSource,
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

export type {
  FlashcardWebSource,
  GeneratedCardDraft,
} from './flashcard-ai.helper';

export interface GeneratedFlashcardPreview {
  deckTitle: string;
  cards: GeneratedCardDraft[];
  engine: AiGeneratorEngine;
  noteCount: number;
  articleCount: number;
  lessonCount: number;
  wrongQuizCount: number;
  usedGoogleSearch: boolean;
  webSources: FlashcardWebSource[];
  webSearchQueries: string[];
  pipelineSteps: string[];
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
  const useGoogleSearch = Boolean(dto.useGoogleSearch);
  return {
    includeNotes: dto.includeNotes ?? (dto.noteIds === undefined && autoLegacy),
    includeWrongQuizzes:
      dto.includeWrongQuizzes ??
      (dto.wrongQuestionIds === undefined && autoLegacy),
    useGoogleSearch,
    effectiveUseRag: useGoogleSearch ? false : (dto.useRagExpansion ?? true),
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
    const {
      includeNotes,
      includeWrongQuizzes,
      useGoogleSearch,
      effectiveUseRag,
    } = resolveFlashcardFlags(dto, topicHint);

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

    const strictSourceMode =
      resolved.hasExplicitSources && !effectiveUseRag && !useGoogleSearch;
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
        useGoogleSearch,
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
        const cards = ensureCardsSourceHint(aiOutcome.result.cards, {
          articles,
          lessons,
          notes,
          webSources: aiOutcome.webSources,
          usedGoogleSearch: aiOutcome.usedGoogleSearch,
        });
        const pipelineSteps = buildFlashcardPipelineSteps({
          topicHint,
          articleCount: articles.length,
          lessonCount: lessons.length,
          noteCount: notes.length,
          wrongQuizCount: wrongQuestions.length,
          useGoogleSearch,
          usedGoogleSearch: aiOutcome.usedGoogleSearch,
          usedRag: aiOutcome.usedRag,
          strictSourceMode,
          ragChunkCount: aiOutcome.ragChunkCount,
          webSourceCount: aiOutcome.webSources.length,
          webSearchQueryCount: aiOutcome.webSearchQueries.length,
          cardCount: cards.length,
          engine: AiGeneratorEngine.GEMINI_FLASH,
        });
        return {
          deckTitle: aiOutcome.result.deckTitle,
          cards,
          engine: AiGeneratorEngine.GEMINI_FLASH,
          noteCount: notes.length,
          articleCount: articles.length,
          lessonCount: lessons.length,
          wrongQuizCount: wrongQuestions.length,
          usedGoogleSearch: aiOutcome.usedGoogleSearch,
          webSources: aiOutcome.webSources,
          webSearchQueries: aiOutcome.webSearchQueries,
          pipelineSteps,
          provenance: {
            sources: resolved.citations,
            usedRag: aiOutcome.usedRag,
            usedGoogleSearch: aiOutcome.usedGoogleSearch,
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
    const cards = ensureCardsSourceHint(fallback.cards, {
      articles,
      lessons,
      notes,
      webSources: [],
      usedGoogleSearch: false,
    });
    const pipelineSteps = buildFlashcardPipelineSteps({
      topicHint,
      articleCount: articles.length,
      lessonCount: lessons.length,
      noteCount: notes.length,
      wrongQuizCount: wrongQuestions.length,
      useGoogleSearch,
      usedGoogleSearch: false,
      usedRag: false,
      strictSourceMode,
      ragChunkCount: 0,
      webSourceCount: 0,
      webSearchQueryCount: 0,
      cardCount: cards.length,
      engine: AiGeneratorEngine.HEURISTIC,
    });
    return {
      deckTitle: fallback.deckTitle,
      cards,
      engine: AiGeneratorEngine.HEURISTIC,
      noteCount: notes.length,
      articleCount: articles.length,
      lessonCount: lessons.length,
      wrongQuizCount: wrongQuestions.length,
      usedGoogleSearch: false,
      webSources: [],
      webSearchQueries: [],
      pipelineSteps,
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
    useGoogleSearch: boolean,
    strictSourceMode: boolean,
    fallbackSourceTitle?: string,
  ): Promise<{
    result: { deckTitle: string; cards: GeneratedCardDraft[] };
    usedRag: boolean;
    usedGoogleSearch: boolean;
    ragChunkCount: number;
    webSources: FlashcardWebSource[];
    webSearchQueries: string[];
  } | null> {
    const ragCorpus =
      !useGoogleSearch &&
      effectiveUseRag &&
      (topicHint || articles.length > 0 || lessons.length > 0)
        ? config.google_cloud_rag_corpus
        : '';
    const systemPrompt = strictSourceMode
      ? `${FLASHCARD_AI_SYSTEM_PROMPT}\n${FLASHCARD_STRICT_SOURCE_DIRECTIVE}`
      : FLASHCARD_AI_SYSTEM_PROMPT;

    const grounded = await this.googleAi.generateGroundedJson<{
      deckTitle?: unknown;
      cards?: Array<{ front?: unknown; back?: unknown; sourceHint?: unknown }>;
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
      contextLabel: useGoogleSearch
        ? 'flashcard-google-search'
        : 'flashcard-rag',
      enableGoogleSearch: useGoogleSearch,
      ragCorpus: useGoogleSearch ? undefined : ragCorpus || undefined,
      ...(!useGoogleSearch && ragCorpus
        ? {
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

    const chunks = grounded.groundingChunks ?? [];
    const webSources = useGoogleSearch
      ? extractFlashcardWebSources(chunks)
      : [];
    const webSearchQueries = useGoogleSearch
      ? extractFlashcardWebQueries(grounded.webSearchQueries)
      : [];
    const ragChunkCount = chunks.filter((chunk) => !chunk.isWeb).length;
    const usedGoogleSearch =
      useGoogleSearch &&
      Boolean(
        grounded.usedGoogleSearch ||
        webSources.length > 0 ||
        webSearchQueries.length > 0,
      );

    return {
      result: parsed,
      usedRag: !useGoogleSearch && Boolean(grounded.usedRag),
      usedGoogleSearch,
      ragChunkCount,
      webSources,
      webSearchQueries,
    };
  }
}
