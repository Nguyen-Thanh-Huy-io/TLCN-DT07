import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import {
  groupUniqueHisgoRagSources,
  formatNumberedRagSourcesForPrompt,
} from '../ai-assistant/ai-assistant.rag';
import { AiSourceResolverService } from '../ai-sources/ai-source-resolver.service';
import appConfig from '../common/config/app.config';
import {
  GoogleAiService,
  type GenerateAiJsonOptions,
  type RagGroundingChunk,
} from '../common/services/google-ai.service';
import { PrismaService } from '../common/services/prisma.service';
import {
  extractCanvasWebSources,
  type SpatialWebSource,
} from './concept-canvas.service';
import { GenerateMindmapDto, MindmapDetailLevel } from './dto/mindmap.dto';
import { resolveBranchQuery } from './helpers/mindmap-branch-query.helper';
import { buildHeuristicMindmapGraph } from './helpers/mindmap-ai-heuristic.builder';
import {
  resolveMindmapInputContext,
  type ExistingCanvasContext,
  type SourceArticleItem,
  type SourceLessonItem,
  type SourceNoteItem,
} from './helpers/mindmap-ai-merge.helper';
import {
  addBranchInstruction,
  buildAiSystemPrompt,
  buildMindmapPromptContext,
  detectHeuristicStructure,
} from './helpers/mindmap-ai-prompt.helper';
import {
  buildMindmapPreviewOutput,
  hydrateRagExtraArticles,
  parseGeminiMindmapResponse,
  resolveEffectiveStructure,
  type GeneratedMindmapPreview,
  type RawGeminiMindmapPayload,
} from './helpers/mindmap-ai-response.helper';
import {
  MINDMAP_LIMITS,
  MINDMAP_MESSAGES,
  MINDMAP_STRICT_SOURCE_DIRECTIVE,
  MindmapAiEngine,
  MindmapApplyMode,
  MindmapStructure,
} from './mindmap.constant';
import type { MindmapGraphData } from './mindmap-template.strategy';

export { buildAiSystemPrompt, detectHeuristicStructure };
export type { GeneratedMindmapPreview };

interface GeminiMindmapCallResult {
  title: string;
  periodLabel?: string;
  graph: MindmapGraphData;
  engine: MindmapAiEngine;
  combinedArticles: SourceArticleItem[];
  extraArticles: SourceArticleItem[];
  usedRag: boolean;
  usedGoogleSearch: boolean;
  ragChunkCount: number;
  webSources: SpatialWebSource[];
  webSearchQueries: string[];
}

@Injectable()
export class MindmapAiService {
  private readonly logger = new Logger(MindmapAiService.name);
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
    dto: GenerateMindmapDto,
  ): Promise<GeneratedMindmapPreview> {
    try {
      const {
        canvasCtx,
        prompt,
        effectiveUseRag,
        articleIds,
        autoDetectStructure,
        isBranchExpansion,
      } = resolveMindmapInputContext(dto);

      const resolved = await this.sourceResolver.resolveForUser(userId, {
        articleIds,
        lessonIds: dto.lessonIds,
        noteIds: dto.noteIds,
        includeNotes: dto.includeNotes ?? false,
        maxNotes: MINDMAP_LIMITS.MAX_AI_NOTES,
        useRagExpansion: effectiveUseRag,
      });

      const { articles, lessons, notes } = resolved;
      if (!prompt && notes.length + articles.length + lessons.length === 0) {
        throw new BadRequestException(MINDMAP_MESSAGES.NO_AI_SOURCES);
      }

      const fallbackTopicText =
        prompt || articles[0]?.title || lessons[0]?.title;
      const structure = autoDetectStructure
        ? detectHeuristicStructure(fallbackTopicText)
        : (dto.structure ?? MindmapStructure.MIND_MAP);
      const strictSourceMode =
        resolved.hasExplicitSources && !effectiveUseRag && !dto.useGoogleSearch;

      const aiResult = await this.tryGenerateAiResult(
        prompt,
        structure,
        canvasCtx,
        notes,
        articles,
        lessons,
        dto,
        effectiveUseRag,
        strictSourceMode,
      );
      const isReplaceCanvas = dto.applyMode === MindmapApplyMode.REPLACE_CANVAS;

      if (aiResult) {
        return buildMindmapPreviewOutput({
          title: aiResult.title,
          periodLabel: aiResult.periodLabel,
          graph: aiResult.graph,
          canvasCtx,
          dto,
          structure: aiResult.graph.structure ?? structure,
          engine: aiResult.engine,
          hasPrompt: Boolean(prompt),
          articleCount: aiResult.combinedArticles.length,
          lessonCount: lessons.length,
          noteCount: notes.length,
          isBranchExpansion,
          isReplaceCanvas,
          usedRag: aiResult.usedRag,
          usedGoogleSearch: aiResult.usedGoogleSearch,
          strictSourceMode,
          ragChunkCount: aiResult.ragChunkCount,
          extraArticles: aiResult.extraArticles,
          webSources: aiResult.webSources,
          webSearchQueries: aiResult.webSearchQueries,
          baseCitations: resolved.citations,
          autoDetectStructure,
        });
      }

      const fallback = buildHeuristicMindmapGraph(
        prompt,
        structure,
        canvasCtx,
        notes,
        articles,
        lessons,
      );
      return buildMindmapPreviewOutput({
        title: fallback.title,
        periodLabel: fallback.periodLabel,
        graph: fallback.graph,
        canvasCtx,
        dto,
        structure,
        engine: MindmapAiEngine.HEURISTIC,
        hasPrompt: Boolean(prompt),
        articleCount: articles.length,
        lessonCount: lessons.length,
        noteCount: notes.length,
        isBranchExpansion,
        isReplaceCanvas,
        usedRag: false,
        usedGoogleSearch: false,
        strictSourceMode,
        ragChunkCount: 0,
        extraArticles: [],
        webSources: [],
        webSearchQueries: [],
        baseCitations: resolved.citations,
        autoDetectStructure,
      });
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      this.logger.error(
        `Critical unexpected error in generatePreview: ${err instanceof Error ? err.stack : String(err)}`,
      );
      return this.buildSafeEmergencyFallback(dto);
    }
  }

  private async tryGenerateAiResult(
    prompt: string | undefined,
    structure: MindmapStructure,
    canvasCtx: ExistingCanvasContext,
    notes: SourceNoteItem[],
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
    dto: GenerateMindmapDto,
    effectiveUseRag: boolean,
    strictSourceMode: boolean,
  ): Promise<GeminiMindmapCallResult | null> {
    if (!this.googleAi.isConfigured()) return null;
    try {
      return await this.callGeminiWithGrounding(
        prompt,
        structure,
        canvasCtx,
        notes,
        articles,
        lessons,
        dto,
        effectiveUseRag,
        strictSourceMode,
      );
    } catch (error) {
      this.logger.warn(
        `Gemini AI generation failed for prompt: "${prompt?.slice(0, 80)}". Gracefully falling back to heuristic graph. Reason: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  private buildSafeEmergencyFallback(
    dto: GenerateMindmapDto,
  ): GeneratedMindmapPreview {
    const { canvasCtx: safeCanvas } = resolveMindmapInputContext(dto);
    const safeFallback = buildHeuristicMindmapGraph(
      dto.prompt?.trim() || safeCanvas.focusNodeTitle || 'Sơ đồ tư duy',
      MindmapStructure.MIND_MAP,
      safeCanvas,
      [],
      [],
      [],
    );
    return buildMindmapPreviewOutput({
      title: safeFallback.title,
      periodLabel: safeFallback.periodLabel,
      graph: safeFallback.graph,
      canvasCtx: safeCanvas,
      dto,
      structure: MindmapStructure.MIND_MAP,
      engine: MindmapAiEngine.HEURISTIC,
      hasPrompt: Boolean(dto.prompt?.trim() || safeCanvas.focusNodeTitle),
      articleCount: 0,
      lessonCount: 0,
      noteCount: 0,
      isBranchExpansion:
        !safeCanvas.isBlankDefault &&
        safeCanvas.focusNodeId !== safeCanvas.rootId,
      isReplaceCanvas: dto.applyMode === MindmapApplyMode.REPLACE_CANVAS,
      usedRag: false,
      usedGoogleSearch: false,
      strictSourceMode: false,
      ragChunkCount: 0,
      extraArticles: [],
      webSources: [],
      webSearchQueries: [],
      baseCitations: [],
      autoDetectStructure: false,
    });
  }

  private async retrieveMindmapSources(
    ragCorpus: string | undefined,
    canvasCtx: ExistingCanvasContext,
    dto: GenerateMindmapDto,
    articles: SourceArticleItem[],
    fallbackQuery: string | null | undefined,
  ): Promise<RagGroundingChunk[]> {
    if (!ragCorpus) return [];
    const query =
      dto.applyMode === MindmapApplyMode.EXPAND_NODE
        ? await resolveBranchQuery(
            this.googleAi,
            this.prisma,
            canvasCtx,
            articles,
            dto.prompt?.trim(),
          )
        : fallbackQuery;
    const retrieved = query
      ? await this.googleAi.retrieveRagContexts({
          ragCorpus,
          query,
          topK: Math.max(
            appConfig.google_cloud_rag_top_k,
            MINDMAP_LIMITS.RAG_TOP_K,
          ),
          vectorDistanceThreshold: MINDMAP_LIMITS.RAG_DISTANCE_THRESHOLD,
          timeoutMs: MINDMAP_LIMITS.RAG_RETRIEVE_TIMEOUT_MS,
          contextLabel: 'mindmap-retrieve',
        })
      : [];
    return groupUniqueHisgoRagSources(retrieved ?? []).filter(
      (source) => source.text,
    );
  }

  private async callGeminiWithGrounding(
    prompt: string | undefined,
    structure: MindmapStructure,
    canvasCtx: ExistingCanvasContext,
    notes: SourceNoteItem[],
    articles: SourceArticleItem[],
    lessons: SourceLessonItem[],
    dto: GenerateMindmapDto,
    effectiveUseRag: boolean,
    strictSourceMode: boolean,
  ): Promise<GeminiMindmapCallResult | null> {
    const expandSelected = dto.applyMode === MindmapApplyMode.EXPAND_NODE;
    const autoDetect = !expandSelected && Boolean(dto.autoDetectStructure);
    const useGoogleSearch = !strictSourceMode && Boolean(dto.useGoogleSearch);
    const detailLevel = dto.detailLevel ?? MindmapDetailLevel.DETAILED;
    const ragCorpus =
      effectiveUseRag && !useGoogleSearch
        ? appConfig.google_cloud_rag_corpus?.trim()
        : '';
    const sources = await this.retrieveMindmapSources(
      ragCorpus,
      canvasCtx,
      dto,
      articles,
      prompt || articles[0]?.title || lessons[0]?.title || notes[0]?.title,
    );
    const usedRag = sources.length > 0;
    const hasLocalSources = articles.length + lessons.length + notes.length > 0;
    if (ragCorpus && !usedRag && !hasLocalSources) return null;

    const { combinedArticles, extraArticles } = await hydrateRagExtraArticles(
      this.prisma,
      sources,
      articles,
    );
    const baseSystemPrompt = buildAiSystemPrompt(
      structure,
      autoDetect,
      detailLevel,
    );
    const systemPrompt = usedRag
      ? `${baseSystemPrompt}\nChỉ dùng dữ kiện từ tư liệu HISGO và tài liệu được cung cấp. Chỉ dùng mã A của danh sách bài viết cho sourceIndices. Số thứ tự đoạn trích không phải mã bài viết.`
      : strictSourceMode || (ragCorpus && hasLocalSources)
        ? `${baseSystemPrompt}\n${MINDMAP_STRICT_SOURCE_DIRECTIVE}`
        : baseSystemPrompt;
    const promptContext = buildMindmapPromptContext(
      prompt,
      canvasCtx,
      notes,
      combinedArticles,
      lessons,
      expandSelected,
    );
    const context = usedRag
      ? `${promptContext}\nTƯ LIỆU HISGO TRUY XUẤT:\n${formatNumberedRagSourcesForPrompt(sources)}`
      : promptContext;
    const userPrompt = addBranchInstruction(context, canvasCtx, dto);
    const options = {
      systemPrompt,
      userPrompt,
      temperature: 0.35,
      timeoutMs: MINDMAP_LIMITS.AI_TIMEOUT_MS,
    };
    const grounded = await this.generateMindmap(
      options,
      useGoogleSearch,
      usedRag,
      strictSourceMode,
    );
    if (!grounded) return null;
    const resolvedStructure = resolveEffectiveStructure(
      grounded.data.structure,
      structure,
      autoDetect,
      prompt,
    );
    const parsed = parseGeminiMindmapResponse(
      grounded.data,
      resolvedStructure,
      canvasCtx,
      combinedArticles,
      lessons,
      prompt,
      grounded.groundingChunks,
    );
    return parsed
      ? {
          ...parsed,
          engine: MindmapAiEngine.GEMINI_FLASH,
          combinedArticles,
          extraArticles,
          usedRag,
          usedGoogleSearch: Boolean(grounded.usedGoogleSearch),
          ragChunkCount: sources.length,
          webSources: extractCanvasWebSources(grounded.groundingChunks ?? []),
          webSearchQueries: grounded.webSearchQueries ?? [],
        }
      : null;
  }

  private async generateMindmap(
    options: GenerateAiJsonOptions,
    useGoogleSearch: boolean,
    usedRag: boolean,
    strictSourceMode: boolean,
  ) {
    if (useGoogleSearch || usedRag) {
      const grounded =
        await this.googleAi.generateGroundedJson<RawGeminiMindmapPayload>({
          ...options,
          enableGoogleSearch: useGoogleSearch,
          ...(usedRag ? { ragThinkingLevel: 'LOW' } : {}),
          contextLabel: useGoogleSearch
            ? 'mindmap-google-search'
            : 'mindmap-rag-synth',
        });
      if (grounded || usedRag) return grounded;
    }
    const directResult =
      await this.googleAi.generateJson<RawGeminiMindmapPayload>({
        ...options,
        contextLabel: strictSourceMode
          ? 'mindmap-strict-source'
          : 'mindmap-direct',
      });
    return directResult
      ? {
          data: directResult,
          groundingChunks: [],
          usedGoogleSearch: false,
          webSearchQueries: [],
        }
      : null;
  }
}
