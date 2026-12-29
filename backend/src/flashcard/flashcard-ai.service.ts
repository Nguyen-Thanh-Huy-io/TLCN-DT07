import { ContentStatus } from '@prisma/client';
import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import {
  extractGcsObjectPath,
  extractRagCandidateArticleSlugs,
  groupUniqueHisgoRagSources,
  formatNumberedRagSourcesForPrompt,
} from '../ai-assistant/ai-assistant.rag';
import {
  AI_SOURCE_LIMITS,
  type AiProvenanceSummary,
} from '../ai-sources/ai-source.constant';
import { AiSourceResolverService } from '../ai-sources/ai-source-resolver.service';
import config from '../common/config/app.config';
import {
  GoogleAiService,
  type RagGroundingChunk,
  type GroundedJsonResult,
} from '../common/services/google-ai.service';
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

function resolveCardSourceTitles(
  hint: string | undefined,
  sourceTitles: readonly (string | undefined)[],
  selectedTitles: ReadonlySet<string | null>,
): string[] {
  if (!hint) return [];
  if (selectedTitles.has(hint)) return [hint];
  const titles = new Set<string>();
  for (const match of hint.matchAll(/\[([^[\]]+)\]/g)) {
    for (const token of match[1].split(',')) {
      const index = token.trim();
      if (!/^[1-9]\d*$/.test(index)) continue;
      const title = sourceTitles[Number(index) - 1];
      if (title) titles.add(title);
    }
  }
  return [...titles];
}

function assignCardSources(
  cards: GeneratedCardDraft[],
  sourceTitles: readonly (string | undefined)[],
  titles: ReadonlySet<string | null>,
): void {
  for (const card of cards) {
    const resolved = resolveCardSourceTitles(
      card.sourceHint,
      sourceTitles,
      titles,
    );
    if (resolved.length) card.sourceTitles = resolved;
    card.sourceHint =
      resolved.join(' · ') || FLASHCARD_MESSAGES.UNKNOWN_SOURCE_HINT;
  }
}

function resolveWebSources(
  enabled: boolean,
  grounded: GroundedJsonResult<unknown>,
) {
  if (!enabled)
    return { usedGoogleSearch: false, webSources: [], webSearchQueries: [] };
  const webSources = extractFlashcardWebSources(grounded.groundingChunks ?? []);
  const webSearchQueries = extractFlashcardWebQueries(
    grounded.webSearchQueries,
  );
  const usedGoogleSearch = Boolean(
    grounded.usedGoogleSearch || webSources.length || webSearchQueries.length,
  );
  return { usedGoogleSearch, webSources, webSearchQueries };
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
      useRagExpansion: effectiveUseRag,
    });

    const { articles, lessons, notes, wrongQuestions } = resolved;
    const hasAnyResolved =
      notes.length + articles.length + lessons.length + wrongQuestions.length >
      0;
    if (!topicHint && !hasAnyResolved) {
      throw new BadRequestException(FLASHCARD_MESSAGES.NO_AI_SOURCES);
    }

    const strictSourceMode = resolved.strictSourceMode && !useGoogleSearch;
    const fallbackSourceTitle = resolveSingleSourceTitle(articles, lessons);

    if (this.googleAi.isConfigured()) {
      const { sources, attempted } = await this.retrieveSources(
        effectiveUseRag,
        topicHint,
        articles,
        lessons,
      );
      const aiOutcome =
        attempted && !sources.length && !hasAnyResolved
          ? null
          : await this.callGemini(
              topicHint,
              notes,
              articles,
              lessons,
              wrongQuestions,
              maxCards,
              sources,
              useGoogleSearch,
              strictSourceMode || attempted,
              fallbackSourceTitle,
            );
      if (aiOutcome) {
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

  private async resolveRagTitles(
    sources: readonly RagGroundingChunk[],
  ): Promise<(string | undefined)[]> {
    // Only the source URI identifies this article, not links in its body.
    const slugs = sources.map(({ uri, title }) => {
      const path = extractGcsObjectPath(uri || title);
      const articlePath = path.startsWith('articles/') ? 'hisgo/' + path : path;
      const file = path.includes('/') ? articlePath : 'hisgo/articles/' + path;
      return extractRagCandidateArticleSlugs([{ uri: file }]).at(0);
    });
    const candidates = [...new Set(slugs.filter((slug) => slug !== undefined))];
    const articles = candidates.length
      ? await this.prisma.article.findMany({
          where: { slug: { in: candidates }, status: ContentStatus.PUBLISHED },
          select: { slug: true, title: true },
        })
      : [];
    const bySlug = new Map(
      articles.map(({ slug, title }) => [slug, title.trim()]),
    );
    // Keep missing entries in place to preserve the numbering sent to Gemini.
    return sources.map(({ title }, i) => {
      const slug = slugs[i];
      if (slug) return bySlug.get(slug);
      return /\.md$/i.test(title.trim()) ? undefined : title.trim();
    });
  }

  private async retrieveSources(
    effectiveUseRag: boolean,
    topicHint: string | undefined,
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
  ) {
    const ragCorpus = effectiveUseRag
      ? config.google_cloud_rag_corpus?.trim()
      : undefined;
    const query =
      topicHint ||
      [...articles, ...lessons].map((item) => item.title).join('\n');
    if (!ragCorpus || !query) return { sources: [], attempted: false };
    const retrieved = await this.googleAi.retrieveRagContexts({
      ragCorpus,
      query,
      topK: config.google_cloud_rag_top_k,
      vectorDistanceThreshold: config.google_cloud_rag_distance_threshold,
      timeoutMs: AI_SOURCE_LIMITS.RAG_RETRIEVE_TIMEOUT_MS,
      contextLabel: 'flashcard-retrieve',
    });
    const sources = groupUniqueHisgoRagSources(retrieved ?? []).filter(
      (item) => item.text,
    );
    return { sources, attempted: true };
  }

  private async callGemini(
    topicHint: string | undefined,
    notes: SourceNoteItem[],
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
    wrongQuestions: SourceWrongQuestion[],
    maxCards: number,
    sources: RagGroundingChunk[],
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
    const usedRag = sources.length > 0;
    const systemPrompt = [
      FLASHCARD_AI_SYSTEM_PROMPT,
      strictSourceMode && !usedRag ? FLASHCARD_STRICT_SOURCE_DIRECTIVE : '',
      usedRag
        ? 'Chỉ dùng tài liệu đã cho. Nếu thẻ dựa trên tư liệu HISGO đánh số, ghi sourceHint theo mẫu "[1]" hoặc "[1], [2]" khi có nhiều nguồn. Nếu dựa trên tài liệu người học chọn, ghi đúng tên tài liệu.'
        : '',
    ]
      .filter(Boolean)
      .join('\n');
    const context = buildPromptContext(
      topicHint,
      notes,
      articles,
      wrongQuestions,
      maxCards,
      lessons,
      strictSourceMode,
    );

    const grounded = await this.googleAi.generateGroundedJson<{
      deckTitle?: unknown;
      cards?: Array<{ front?: unknown; back?: unknown; sourceHint?: unknown }>;
    }>({
      systemPrompt,
      userPrompt: usedRag
        ? [
            context,
            'TƯ LIỆU HISGO:',
            formatNumberedRagSourcesForPrompt(sources),
          ].join('\n')
        : context,
      temperature: FLASHCARD_LIMITS.AI_TEMPERATURE,
      maxOutputTokens: FLASHCARD_LIMITS.AI_MAX_OUTPUT_TOKENS,
      timeoutMs: FLASHCARD_LIMITS.AI_TIMEOUT_MS,
      contextLabel: useGoogleSearch
        ? 'flashcard-google-search'
        : 'flashcard-rag',
      enableGoogleSearch: useGoogleSearch,
      ...(usedRag ? { ragThinkingLevel: 'LOW' } : {}),
    });

    if (!grounded) return null;
    const parsed = parseGeminiCardsResponse(
      grounded.data,
      maxCards,
      topicHint,
      fallbackSourceTitle,
    );
    if (!parsed) return null;

    if (usedRag) {
      const titles = new Set(
        [...articles, ...lessons, ...notes].map((item) => item.title),
      );
      const sourceTitles = await this.resolveRagTitles(sources);
      assignCardSources(parsed.cards, sourceTitles, titles);
    }
    if (parsed.cards.length < maxCards) {
      const topUp = buildHeuristicFlashcardPreview(
        topicHint,
        notes,
        articles,
        wrongQuestions,
        maxCards * 2,
        lessons,
      );
      for (const card of topUp.cards) {
        pushUniqueCard(parsed.cards, card, maxCards);
      }
    }
    return {
      result: parsed,
      usedRag,
      ragChunkCount: sources.length,
      ...resolveWebSources(useGoogleSearch, grounded),
    };
  }
}
