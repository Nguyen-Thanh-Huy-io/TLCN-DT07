import { Injectable, Logger, Optional } from '@nestjs/common';
import config from '../common/config/app.config';
import {
  QUERY_REWRITE_LIMITS,
  decomposeRagQueries,
  rewriteRagQuery,
  shouldDecomposeRagQuery,
} from '../ai-sources/rag-query-rewrite';
import {
  GoogleAiService,
  RagGroundingChunk,
} from '../common/services/google-ai.service';
import { PrismaService } from '../common/services/prisma.service';
import {
  AI_ASSISTANT_LIMITS,
  AI_ASSISTANT_MESSAGES,
  ALLOWED_QUICK_ACTION_HREFS,
  AssistantEngine,
  AssistantLinkKind,
  HISGO_GOOGLE_GROUNDED_PROMPT,
  HISGO_SYSTEM_PROMPT,
  LOW_TRUST_WEB_DOMAINS,
  TIER_1_DOMAINS,
  TIER_2_DOMAINS,
  AssistantChatRole,
} from './ai-assistant.constant';
import {
  extractBracketCitationsFromReply,
  formatNumberedRagSourcesForPrompt,
  groupUniqueHisgoRagSources,
  mergeAssistantSuggestedLinks,
  mergeMultiQueryRagChunks,
  resolveRagGroundingAttachments,
  resolveVerifiedLinkForHref,
  verifyRagSuggestedLinksInDb,
} from './ai-assistant.rag';
import {
  LABEL_CURRICULUM,
  ROUTE_ARTICLES,
  ROUTE_CURRICULUM,
  ROUTE_FLASHCARDS,
  ROUTE_GAMIFICATION,
  ROUTE_MINDMAPS,
  ROUTE_PRACTICE,
  ROUTE_TIMELINE,
} from './ai-assistant.guide';
import {
  isAccountProgressIntent,
  isAskingCurrentPageSummary,
  isDeterministicSystemQuery,
  resolveCurrentPageSnapshot,
  shouldUseRagForMessage,
} from './ai-assistant.search';
import {
  AiAssistantChatResponse,
  AssistantQuickAction,
  AssistantSuggestedLink,
  AssistantWebSource,
  PageContentSnapshot,
  UserStudySnapshot,
} from './ai-assistant.types';
import { AskAiAssistantDto, ChatHistoryItemDto } from './dto/ai-assistant.dto';

export type {
  AiAssistantChatResponse,
  AssistantQuickAction,
  AssistantSuggestedLink,
  AssistantWebSource,
} from './ai-assistant.types';

interface RawGeminiAssistantPayload {
  isConversational?: unknown;
  groundedInCorpus?: unknown;
  isHistoricalScope?: unknown;
  reply?: unknown;
  quickActions?: Array<{ label?: unknown; href?: unknown }>;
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

export function matchesDomain(host: string, domain: string): boolean {
  const h = normalizeDomain(host);
  const d = normalizeDomain(domain).replace(/^\./, '');
  return Boolean(h && d) && (h === d || h.endsWith(`.${d}`));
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

function matchesAnyDomain(
  host: string | undefined,
  domains: readonly string[],
): boolean {
  if (!host) return false;
  return domains.some((domain) => matchesDomain(host, domain));
}

function resolveWebSourceTier(domain: string | undefined): number {
  if (matchesAnyDomain(domain, TIER_1_DOMAINS)) return 1;
  if (matchesAnyDomain(domain, TIER_2_DOMAINS)) return 2;
  return 3;
}

function dedupeWebSourcesByDomain(
  chunks: ReadonlyArray<RagGroundingChunk>,
): AssistantWebSource[] {
  const seenUris = new Set<string>();
  const seenDomains = new Set<string>();
  const sources: AssistantWebSource[] = [];

  for (const chunk of chunks) {
    if (!chunk.isWeb || !chunk.uri || seenUris.has(chunk.uri)) continue;
    const domain = resolveWebHostname(chunk.uri, chunk.domain, chunk.title);
    const domainKey = normalizeDomain(domain);
    if (domainKey && seenDomains.has(domainKey)) continue;

    seenUris.add(chunk.uri);
    if (domainKey) seenDomains.add(domainKey);

    const snippet = chunk.text?.trim() || undefined;
    sources.push({
      title: chunk.title || domain || chunk.uri,
      uri: chunk.uri,
      ...(domain ? { domain } : {}),
      ...(snippet ? { snippet } : {}),
    });
  }
  return sources;
}

export function extractAssistantWebSources(
  chunks: ReadonlyArray<RagGroundingChunk>,
): AssistantWebSource[] {
  const deduped = dedupeWebSourcesByDomain(chunks);
  const trustedPool = deduped.filter(
    (s) => !matchesAnyDomain(s.domain, LOW_TRUST_WEB_DOMAINS),
  );
  const pool = trustedPool.length > 0 ? trustedPool : deduped;

  const tier1 = pool.filter((s) => resolveWebSourceTier(s.domain) === 1);
  const tier2 = pool.filter((s) => resolveWebSourceTier(s.domain) === 2);
  const regular = pool.filter((s) => resolveWebSourceTier(s.domain) === 3);
  return [...tier1, ...tier2, ...regular].slice(
    0,
    AI_ASSISTANT_LIMITS.MAX_WEB_SOURCES,
  );
}

@Injectable()
export class AiAssistantService {
  private readonly logger = new Logger(AiAssistantService.name);
  private readonly googleAi: GoogleAiService;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() googleAi?: GoogleAiService,
  ) {
    this.googleAi = googleAi ?? new GoogleAiService();
  }

  async chat(
    userId: string | undefined,
    dto: AskAiAssistantDto,
  ): Promise<AiAssistantChatResponse> {
    const message = dto.message.trim();
    const currentPath = dto.currentPath?.trim();
    const pageContext = dto.pageContext?.trim();
    const history = dto.history ?? [];
    const useGoogleSearch = Boolean(dto.useGoogleSearch);

    const [pageSnapshot, userSnapshot] = await Promise.all([
      resolveCurrentPageSnapshot(this.prisma, currentPath, pageContext).catch(
        (err: unknown) => {
          this.logger.warn(`resolveCurrentPageSnapshot error: ${String(err)}`);
          return null;
        },
      ),
      this.fetchUserStudySnapshot(userId),
    ]);

    if (useGoogleSearch) {
      return this.handleGoogleGroundedChat(
        message,
        currentPath,
        history,
        pageSnapshot,
        userSnapshot,
      );
    }

    return this.handleStrictRagOrSystemChat(
      message,
      currentPath,
      history,
      pageSnapshot,
      userSnapshot,
    );
  }

  private async handleGoogleGroundedChat(
    message: string,
    currentPath: string | undefined,
    history: ChatHistoryItemDto[],
    pageSnapshot: PageContentSnapshot | null,
    userSnapshot: UserStudySnapshot | null,
  ): Promise<AiAssistantChatResponse> {
    if (!this.googleAi.isConfigured()) {
      return {
        reply: AI_ASSISTANT_MESSAGES.GOOGLE_UNAVAILABLE,
        engine: AssistantEngine.HEURISTIC,
        contextLabel: pageSnapshot?.title,
        suggestedLinks: [],
        sourceCitations: [],
        webSources: [],
        webSearchQueries: [],
        quickActions: [],
      };
    }

    const grounded = await this.googleAi.generateGroundedText({
      systemPrompt: this.buildContextualSystemPrompt(
        HISGO_GOOGLE_GROUNDED_PROMPT,
        message,
        currentPath,
        history.filter(
          (h) =>
            !h.content.includes('chưa có tư liệu trong kho dữ liệu lịch sử'),
        ),
        pageSnapshot,
        userSnapshot,
        true,
      ),
      userPrompt: message,
      enableGoogleSearch: true,
      temperature: 0.3,
      timeoutMs: AI_ASSISTANT_LIMITS.AI_TIMEOUT_MS,
      contextLabel: 'assistant-google',
    });

    if (!grounded) {
      return {
        reply: AI_ASSISTANT_MESSAGES.GOOGLE_UNAVAILABLE,
        engine: AssistantEngine.HEURISTIC,
        contextLabel: pageSnapshot?.title,
        suggestedLinks: [],
        sourceCitations: [],
        webSources: [],
        webSearchQueries: [],
        quickActions: [],
      };
    }

    const includeCurrentPage =
      Boolean(pageSnapshot) &&
      pageSnapshot?.kind !== AssistantLinkKind.ROUTE &&
      isAskingCurrentPageSummary(message);
    const suggestedLinks = mergeAssistantSuggestedLinks(
      includeCurrentPage ? pageSnapshot : null,
      [],
      [],
    );

    const isRefusal =
      grounded.text.includes('Sử Gia AI** chuyên hỗ trợ') ||
      grounded.text.includes('nằm ngoài phạm vi');
    const webSources = isRefusal
      ? []
      : extractAssistantWebSources(grounded.groundingChunks);
    const webSearchQueries = isRefusal ? [] : grounded.webSearchQueries;
    const missingSources =
      webSearchQueries.length === 0 && webSources.length === 0;
    const reply =
      missingSources &&
      !isRefusal &&
      !grounded.text.includes(AI_ASSISTANT_MESSAGES.GOOGLE_NO_SOURCES_NOTE)
        ? `${grounded.text}${AI_ASSISTANT_MESSAGES.GOOGLE_NO_SOURCES_NOTE}`
        : grounded.text;

    return {
      reply,
      engine: AssistantEngine.GOOGLE_GROUNDED,
      contextLabel: pageSnapshot?.title,
      suggestedLinks,
      sourceCitations: [],
      webSources,
      webSearchQueries,
      quickActions: [],
    };
  }

  private async handleStrictRagOrSystemChat(
    message: string,
    currentPath: string | undefined,
    history: ChatHistoryItemDto[],
    pageSnapshot: PageContentSnapshot | null,
    userSnapshot: UserStudySnapshot | null,
  ): Promise<AiAssistantChatResponse> {
    const useRagSearch = shouldUseRagForMessage(
      message,
      Boolean(pageSnapshot?.summary),
    );
    if (!useRagSearch && isDeterministicSystemQuery(message)) {
      return this.buildDirectHeuristicResponse(
        message,
        pageSnapshot,
        userSnapshot,
      );
    }
    const ragCorpus = useRagSearch
      ? config.google_cloud_rag_corpus?.trim()
      : '';

    if (useRagSearch && ragCorpus && this.googleAi.isConfigured()) {
      return this.handleTwoStepRagChat(
        message,
        currentPath,
        history,
        pageSnapshot,
        userSnapshot,
        ragCorpus,
      );
    }

    if (this.googleAi.isConfigured() && !useRagSearch) {
      const grounded =
        await this.googleAi.generateGroundedJson<RawGeminiAssistantPayload>({
          systemPrompt: this.buildContextualSystemPrompt(
            HISGO_SYSTEM_PROMPT,
            message,
            currentPath,
            history,
            pageSnapshot,
            userSnapshot,
            false,
          ),
          userPrompt: message,
          temperature: 0.1,
          timeoutMs: AI_ASSISTANT_LIMITS.AI_TIMEOUT_MS,
          contextLabel: 'assistant-page',
        });

      const parsed = grounded
        ? this.parseGeminiChatResponse(grounded.data)
        : null;
      if (parsed) {
        const isConv = grounded?.data?.isConversational === true;
        return {
          reply: parsed.reply,
          engine: AssistantEngine.GEMINI_FLASH,
          contextLabel: pageSnapshot?.title,
          suggestedLinks: isConv
            ? []
            : mergeAssistantSuggestedLinks(pageSnapshot, [], []),
          sourceCitations: [],
          inlineCitations: [],
          webSources: [],
          webSearchQueries: [],
          quickActions: parsed.quickActions,
        };
      }
    } else if (useRagSearch) {
      return this.buildOutOfCorpusRagReply(pageSnapshot);
    }

    return this.buildDirectHeuristicResponse(
      message,
      pageSnapshot,
      userSnapshot,
    );
  }

  private buildRagUnavailableReply(
    pageSnapshot: PageContentSnapshot | null,
  ): AiAssistantChatResponse {
    return {
      reply: AI_ASSISTANT_MESSAGES.RAG_TEMPORARILY_UNAVAILABLE,
      engine: AssistantEngine.HEURISTIC,
      contextLabel: pageSnapshot?.title,
      suggestGoogleFallback: true,
      suggestedLinks: [],
      sourceCitations: [],
      webSources: [],
      webSearchQueries: [],
      quickActions: [
        { label: 'Khám phá Kho bài viết', href: ROUTE_ARTICLES },
        { label: 'Bản đồ Khái niệm AI', href: '/kham-pha-khai-niem' },
      ],
    };
  }

  private async resolveChatQuery(
    message: string,
    history: ChatHistoryItemDto[],
  ): Promise<string> {
    const firstUser = history.findIndex(
      (item) => item.role === AssistantChatRole.USER,
    );
    if (firstUser < 0) return message;
    const recent = history
      .slice(firstUser)
      .slice(-QUERY_REWRITE_LIMITS.HISTORY_ITEMS);
    const previous = recent
      .filter((item) => item.role === AssistantChatRole.USER)
      .at(-1);
    const fallback = [
      message,
      previous?.content.slice(0, QUERY_REWRITE_LIMITS.FALLBACK_CONTEXT_CHARS),
    ]
      .filter(Boolean)
      .join('\n');
    return rewriteRagQuery(this.googleAi, {
      request: message,
      context: { history: recent },
      fallback,
    });
  }

  private async handleTwoStepRagChat(
    message: string,
    currentPath: string | undefined,
    history: ChatHistoryItemDto[],
    pageSnapshot: PageContentSnapshot | null,
    userSnapshot: UserStudySnapshot | null,
    ragCorpus: string,
  ): Promise<AiAssistantChatResponse> {
    const primaryQuery = await this.resolveChatQuery(message, history);
    const topK = Math.max(
      config.google_cloud_rag_top_k,
      AI_ASSISTANT_LIMITS.RAG_TOP_K,
    );
    const vectorDistanceThreshold =
      AI_ASSISTANT_LIMITS.STRICT_RAG_DISTANCE_THRESHOLD;
    const queries = shouldDecomposeRagQuery(primaryQuery)
      ? await decomposeRagQueries(this.googleAi, { query: primaryQuery })
      : [primaryQuery];

    let retrieved: RagGroundingChunk[] | null;
    if (queries.length > 1) {
      const results = await Promise.all(
        queries.map((q, idx) =>
          this.googleAi.retrieveRagContexts({
            ragCorpus,
            query: q,
            topK,
            vectorDistanceThreshold,
            timeoutMs: 12_000,
            contextLabel: `assistant-retrieve-${idx + 1}`,
          }),
        ),
      );
      const validLists = results.filter(
        (list): list is RagGroundingChunk[] => list !== null,
      );
      retrieved =
        validLists.length === 0
          ? null
          : mergeMultiQueryRagChunks(validLists, topK * 2);
    } else {
      retrieved = await this.googleAi.retrieveRagContexts({
        ragCorpus,
        query: queries[0] ?? primaryQuery,
        topK,
        vectorDistanceThreshold,
        timeoutMs: 12_000,
        contextLabel: 'assistant-retrieve',
      });
    }
    if (retrieved === null) {
      return this.buildRagUnavailableReply(pageSnapshot);
    }

    const hisgoSources = groupUniqueHisgoRagSources(
      retrieved,
      AI_ASSISTANT_LIMITS.MAX_SUGGESTED_LINKS,
    );
    const userPrompt = `CÂU HỎI CỦA NGƯỜI DÙNG:\n${message}\n\nTƯ LIỆU TRUY XUẤT TỪ KHO HISGO:\n${formatNumberedRagSourcesForPrompt(hisgoSources)}`;

    const grounded =
      await this.googleAi.generateGroundedJson<RawGeminiAssistantPayload>({
        systemPrompt: this.buildContextualSystemPrompt(
          HISGO_SYSTEM_PROMPT,
          message,
          currentPath,
          history,
          pageSnapshot,
          userSnapshot,
          false,
        ),
        userPrompt,
        temperature: 0.1,
        ragThinkingLevel: 'LOW',
        timeoutMs: AI_ASSISTANT_LIMITS.AI_TIMEOUT_MS,
        contextLabel: 'assistant-rag-synth',
      });

    if (!grounded) {
      return this.buildRagUnavailableReply(pageSnapshot);
    }

    return this.buildTwoStepRagReply(
      message,
      grounded.data,
      hisgoSources,
      pageSnapshot,
    );
  }

  private async buildTwoStepRagReply(
    message: string,
    rawPayload: RawGeminiAssistantPayload,
    hisgoSources: readonly RagGroundingChunk[],
    pageSnapshot: PageContentSnapshot | null,
  ): Promise<AiAssistantChatResponse> {
    if (rawPayload?.isHistoricalScope === false) {
      return this.buildNonHistoricalRejectedReply(pageSnapshot);
    }

    const parsed = this.parseGeminiChatResponse(rawPayload);
    if (rawPayload?.isConversational === true && parsed) {
      return {
        reply: parsed.reply,
        engine: AssistantEngine.GEMINI_FLASH,
        contextLabel: pageSnapshot?.title,
        suggestedLinks: [],
        sourceCitations: [],
        inlineCitations: [],
        webSources: [],
        webSearchQueries: [],
        quickActions: parsed.quickActions,
      };
    }

    if (
      rawPayload?.groundedInCorpus === false ||
      hisgoSources.length === 0 ||
      !parsed
    ) {
      return this.buildOutOfCorpusRagReply(pageSnapshot);
    }

    const ragAttachments = resolveRagGroundingAttachments([...hisgoSources]);
    const verifiedRagLinks = await verifyRagSuggestedLinksInDb(
      this.prisma,
      ragAttachments.links,
    );
    const { cleanReply, inlineCitations, citedSourceIndices } =
      extractBracketCitationsFromReply(
        parsed.reply,
        hisgoSources,
        verifiedRagLinks,
      );
    const ragLinksToShow = this.selectCitedRagLinks(
      citedSourceIndices,
      hisgoSources,
      verifiedRagLinks,
    );
    const includeCurrentPage =
      Boolean(pageSnapshot) &&
      pageSnapshot?.kind !== AssistantLinkKind.ROUTE &&
      (isAskingCurrentPageSummary(message) || ragLinksToShow.length === 0);

    return {
      reply: cleanReply,
      engine: AssistantEngine.VERTEX_RAG,
      contextLabel: pageSnapshot?.title,
      suggestedLinks: mergeAssistantSuggestedLinks(
        includeCurrentPage ? pageSnapshot : null,
        ragLinksToShow,
        [],
      ),
      sourceCitations: ragAttachments.citations,
      inlineCitations,
      webSources: [],
      webSearchQueries: [],
      quickActions: parsed.quickActions,
    };
  }

  private selectCitedRagLinks(
    citedSourceIndices: readonly number[],
    hisgoSources: readonly RagGroundingChunk[],
    verifiedRagLinks: readonly AssistantSuggestedLink[],
  ): AssistantSuggestedLink[] {
    if (citedSourceIndices.length === 0) {
      return verifiedRagLinks.slice(0, 3);
    }
    const citedChunks = citedSourceIndices
      .map((idx) => hisgoSources[idx - 1])
      .filter((chunk): chunk is RagGroundingChunk => Boolean(chunk));
    const citedAttachments = resolveRagGroundingAttachments(citedChunks);
    const linksByHref = new Map(verifiedRagLinks.map((l) => [l.href, l]));
    const ordered: AssistantSuggestedLink[] = [];
    const seenHrefs = new Set<string>();
    for (const link of citedAttachments.links) {
      const verified = resolveVerifiedLinkForHref(linksByHref, link.href);
      if (!verified || seenHrefs.has(verified.href)) continue;
      seenHrefs.add(verified.href);
      ordered.push(verified);
    }
    return ordered.length > 0 ? ordered : verifiedRagLinks.slice(0, 3);
  }

  private buildDirectHeuristicResponse(
    message: string,
    pageSnapshot: PageContentSnapshot | null,
    userSnapshot: UserStudySnapshot | null,
  ): AiAssistantChatResponse {
    const suggestedLinks = mergeAssistantSuggestedLinks(pageSnapshot, [], []);
    const fallback = this.buildHeuristicReply(
      message,
      pageSnapshot,
      suggestedLinks,
      userSnapshot,
    );
    return {
      reply: fallback.reply,
      engine: AssistantEngine.HEURISTIC,
      contextLabel: pageSnapshot?.title,
      suggestedLinks,
      sourceCitations: [],
      webSources: [],
      webSearchQueries: [],
      quickActions: fallback.quickActions,
    };
  }

  private buildNonHistoricalRejectedReply(
    pageSnapshot: PageContentSnapshot | null,
  ): AiAssistantChatResponse {
    return {
      reply: AI_ASSISTANT_MESSAGES.NON_HISTORICAL_REJECTED,
      engine: AssistantEngine.HEURISTIC,
      contextLabel: pageSnapshot?.title,
      suggestedLinks: [],
      sourceCitations: [],
      webSources: [],
      webSearchQueries: [],
      quickActions: [
        { label: 'Khám phá Bài viết', href: ROUTE_ARTICLES },
        { label: 'Bản đồ Khái niệm AI', href: '/kham-pha-khai-niem' },
      ],
    };
  }

  private buildOutOfCorpusRagReply(
    pageSnapshot: PageContentSnapshot | null,
  ): AiAssistantChatResponse {
    return {
      reply: AI_ASSISTANT_MESSAGES.NO_RAG_MATCH,
      engine: AssistantEngine.HEURISTIC,
      contextLabel: pageSnapshot?.title,
      suggestGoogleFallback: true,
      suggestedLinks: [],
      sourceCitations: [],
      webSources: [],
      webSearchQueries: [],
      quickActions: [
        { label: 'Khám phá Kho bài viết', href: ROUTE_ARTICLES },
        { label: 'Bản đồ Khái niệm AI', href: '/kham-pha-khai-niem' },
      ],
    };
  }

  private async fetchUserStudySnapshot(
    userId?: string,
  ): Promise<UserStudySnapshot | null> {
    if (!userId) return null;
    try {
      const [stats, dueFlashcards, mindmapCount, savedCount] =
        await Promise.all([
          this.prisma.userLearningStats?.findUnique
            ? this.prisma.userLearningStats.findUnique({
                where: { userId },
                select: { totalXp: true, currentDayStreak: true },
              })
            : Promise.resolve(null),
          this.prisma.flashcard?.count
            ? this.prisma.flashcard.count({
                where: { ownerId: userId, nextReviewAt: { lte: new Date() } },
              })
            : Promise.resolve(0),
          this.prisma.studyMindmap?.count
            ? this.prisma.studyMindmap.count({ where: { ownerId: userId } })
            : Promise.resolve(0),
          this.prisma.savedMaterial?.count
            ? this.prisma.savedMaterial.count({ where: { userId } })
            : Promise.resolve(0),
        ]);

      return {
        totalXp: stats?.totalXp ?? 0,
        currentDayStreak: stats?.currentDayStreak ?? 0,
        dueFlashcards,
        mindmapCount,
        savedCount,
      };
    } catch (err) {
      this.logger.warn(
        `fetchUserStudySnapshot failed (userId=${userId}): ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  private buildContextualSystemPrompt(
    baseSystemPrompt: string,
    message: string,
    currentPath: string | undefined,
    history: ChatHistoryItemDto[],
    pageSnapshot: PageContentSnapshot | null,
    userSnapshot: UserStudySnapshot | null,
    isGoogleMode: boolean,
  ): string {
    const isAskingAboutCurrentPage = isAskingCurrentPageSummary(message);
    const includeFullPage =
      Boolean(pageSnapshot) &&
      (!isGoogleMode ||
        isAskingAboutCurrentPage ||
        pageSnapshot?.kind !== AssistantLinkKind.ROUTE);

    const historyBlock =
      history.length > 0
        ? `LỊCH SỬ TRÒ CHUYỆN GẦN ĐÂY:\n${history
            .map((h) => `${h.role.toUpperCase()}: ${h.content}`)
            .join('\n')}`
        : '';

    const pageBlock =
      includeFullPage && pageSnapshot
        ? `BÀI NGƯỜI DÙNG ĐANG XEM TRÊN MÀN HÌNH (${currentPath}):\nTiêu đề: ${pageSnapshot.title}\nNội dung tóm tắt: ${pageSnapshot.summary}`
        : currentPath
          ? `TRANG HIỆN TẠI NGƯỜI DÙNG ĐANG ĐỨNG: ${currentPath}`
          : '';

    const userBlock = userSnapshot
      ? `TIẾN ĐỘ HỌC TẬP CÁ NHÂN CỦA NGƯỜI DÙNG ĐANG ĐĂNG NHẬP:\n- Tổng XP: ${userSnapshot.totalXp} XP | Streak: ${userSnapshot.currentDayStreak} ngày\n- Thẻ Flashcard đến hạn hôm nay: ${userSnapshot.dueFlashcards} thẻ | Mindmap: ${userSnapshot.mindmapCount} | Tư liệu đã lưu: ${userSnapshot.savedCount}`
      : 'Người dùng hiện chưa đăng nhập (khách vãng lai).';

    return [baseSystemPrompt, historyBlock, pageBlock, userBlock]
      .filter(Boolean)
      .join('\n\n');
  }

  private parseGeminiChatResponse(parsed: RawGeminiAssistantPayload): {
    reply: string;
    quickActions: AssistantQuickAction[];
  } | null {
    const reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
    if (!reply) return null;

    const quickActions: AssistantQuickAction[] = (
      Array.isArray(parsed.quickActions) ? parsed.quickActions : []
    )
      .map((a) => ({
        label: typeof a.label === 'string' ? a.label.trim().slice(0, 45) : '',
        href: typeof a.href === 'string' ? a.href.trim() : '',
      }))
      .filter((a) => a.label && ALLOWED_QUICK_ACTION_HREFS.has(a.href))
      .slice(0, AI_ASSISTANT_LIMITS.MAX_QUICK_ACTIONS);

    return { reply, quickActions };
  }

  private buildHeuristicReply(
    message: string,
    pageSnapshot: PageContentSnapshot | null,
    suggestedLinks: AssistantSuggestedLink[],
    userSnapshot: UserStudySnapshot | null,
  ): { reply: string; quickActions: AssistantQuickAction[] } {
    if (pageSnapshot && isAskingCurrentPageSummary(message)) {
      return {
        reply: `📜 **Tóm tắt trang bạn đang xem — "${pageSnapshot.title}"**:\n• ${pageSnapshot.summary}\n\nBạn muốn khám phá sâu mục nào trên trang này hay chuyển sang công cụ học tập AI?`,
        quickActions: [
          { label: 'Dòng thời gian Đa tầng', href: ROUTE_TIMELINE },
          { label: LABEL_CURRICULUM, href: ROUTE_CURRICULUM },
          { label: 'Tạo Flashcard AI', href: ROUTE_FLASHCARDS },
          { label: 'Sơ đồ tư duy AI', href: ROUTE_MINDMAPS },
        ],
      };
    }

    if (isAccountProgressIntent(message)) {
      if (userSnapshot) {
        return {
          reply: `📊 **Tổng quan học tập hiện tại của bạn trên HISGO**:\n• Chuỗi ngày học liên tiếp (Streak): **${userSnapshot.currentDayStreak} ngày** | Tổng điểm: **${userSnapshot.totalXp} XP**\n• Thẻ ghi nhớ (Flashcards) cần ôn hôm nay: **${userSnapshot.dueFlashcards} thẻ**\n• Sơ đồ tư duy đã dựng: **${userSnapshot.mindmapCount} sơ đồ** | Tư liệu đã lưu: **${userSnapshot.savedCount} mục**`,
          quickActions: [
            {
              label: `Ôn Flashcard (${userSnapshot.dueFlashcards})`,
              href: ROUTE_FLASHCARDS,
            },
            { label: 'Mục tiêu & XP', href: ROUTE_GAMIFICATION },
            { label: 'Sơ đồ tư duy', href: ROUTE_MINDMAPS },
          ],
        };
      }
      return {
        reply:
          'Bạn hãy **Đăng nhập** tài khoản để tôi kiểm tra chuỗi ngày học (Streak), điểm kinh nghiệm XP và số thẻ Flashcard cần ôn tập hôm nay của bạn nhé!',
        quickActions: [
          { label: 'Đăng nhập ngay', href: '/login' },
          { label: LABEL_CURRICULUM, href: ROUTE_CURRICULUM },
        ],
      };
    }

    if (suggestedLinks.length > 0) {
      const details = suggestedLinks
        .map(
          (l) =>
            `• **${l.title}**: ${l.subtitle || 'Tư liệu chuẩn trong kho tri thức HISGO'}`,
        )
        .join('\n');
      return {
        reply: `📚 **Các mục lịch sử liên quan đến câu hỏi của bạn**:\n${details}\n\nBạn hãy bấm trực tiếp vào các đường dẫn bên dưới để xem chi tiết nội dung và tư liệu nguồn nhé!`,
        quickActions: [
          { label: LABEL_CURRICULUM, href: ROUTE_CURRICULUM },
          { label: 'Luyện tập trắc nghiệm', href: ROUTE_PRACTICE },
        ],
      };
    }

    return {
      reply:
        'Xin chào! Tôi là **Sử Gia AI — Trợ lý tra cứu sử học & điều hướng của HISGO**. Bạn có thể hỏi về **Sự kiện, Nhân vật, Di tích Lịch sử Việt Nam & Thế giới**, hoặc yêu cầu tóm tắt bài viết bạn đang đọc để nhận đường dẫn chi tiết.',
      quickActions: [
        { label: 'Khám phá Bài viết', href: ROUTE_ARTICLES },
        { label: 'Thẻ ghi nhớ AI', href: ROUTE_FLASHCARDS },
        { label: 'Sơ đồ tư duy AI', href: ROUTE_MINDMAPS },
        { label: 'Phòng Luyện tập', href: ROUTE_PRACTICE },
      ],
    };
  }
}
