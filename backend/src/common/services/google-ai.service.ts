import * as fs from 'node:fs';
import * as path from 'node:path';
import { Injectable, Logger } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import config from '../config/app.config';
import {
  buildGeminiApiGenerateEndpoint,
  buildVertexGenerateEndpoint,
  buildVertexRetrieveContextsEndpoint,
  extractCandidateText,
  extractGroundingMetadata,
  extractRetrievedRagChunks,
  fetchGoogleEndpoint,
  GCP_METADATA_HEADERS,
  GOOGLE_AI_ENDPOINTS,
  isCloudRunMetadataRuntime,
  parseAiJsonText,
  parseServiceAccountJsonText,
  resolveRagThinkingConfig,
} from './google-ai.helper';
import {
  CachedAccessToken,
  GenerateAiJsonOptions,
  GenerateGroundedJsonOptions,
  GoogleAiProviderMode,
  GoogleServiceAccountCredentials,
  GroundedJsonResult,
  GroundedTextResult,
  RagGroundingChunk,
  ResolvedEndpointRequest,
  RetrieveRagContextsOptions,
  VertexAuthSource,
  VertexResolvedConfig,
} from './google-ai.types';

export { GOOGLE_AI_ENDPOINTS } from './google-ai.helper';
export { GoogleAiProviderMode } from './google-ai.types';
export type {
  GenerateAiJsonOptions,
  GenerateGroundedJsonOptions,
  GroundedJsonResult,
  GroundedTextResult,
  RagGroundingChunk,
  RetrieveRagContextsOptions,
} from './google-ai.types';

const DEFAULT_VERTEX_LOCATION = 'us-central1';
const DEFAULT_GOOGLE_AI_MODEL = 'gemini-2.0-flash';
const JWT_GRANT_TYPE = 'urn:ietf:params:oauth:grant-type:jwt-bearer';
const JWT_LIFETIME_SEC = 3600;
const TOKEN_REFRESH_BUFFER_MS = 120_000;
const OAUTH_TIMEOUT_MS = 8_000;
const DEFAULT_GENERATE_TIMEOUT_MS = 12_000;
const DEFAULT_RAG_TIMEOUT_MS = 30_000;
const DEFAULT_TEMPERATURE = 0.35;
const ERROR_SNIPPET_MAX_CHARS = 300;
const JSON_MIME_TYPE = 'application/json';
const RANKER_FALLBACK_STATUSES = new Set([400, 403, 404]);

@Injectable()
export class GoogleAiService {
  private readonly logger = new Logger(GoogleAiService.name);
  private rankerUnavailable = false;
  private cachedToken: CachedAccessToken | null = null;
  private inFlightToken: Promise<string | null> | null = null;
  private cachedSa: {
    sourceKey: string;
    credentials: GoogleServiceAccountCredentials | null;
  } | null = null;

  getProviderMode(): GoogleAiProviderMode {
    if (this.resolveVertexConfig()) {
      return GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT;
    }
    if (config.gemini_api_key) {
      return GoogleAiProviderMode.GEMINI_API_KEY;
    }
    return GoogleAiProviderMode.NONE;
  }

  isConfigured(): boolean {
    return this.getProviderMode() !== GoogleAiProviderMode.NONE;
  }

  /** Cấp Access Token Vertex/Cloud Platform cho tác vụ quản trị & đồng bộ RAG nội bộ. */
  async getCloudAccessContext(): Promise<{
    accessToken: string;
    projectId: string;
  } | null> {
    const vertex = this.resolveVertexConfig();
    if (!vertex) return null;
    const accessToken = await this.getVertexAccessToken(vertex);
    return accessToken ? { accessToken, projectId: vertex.projectId } : null;
  }

  async generateJson<T>(options: GenerateAiJsonOptions): Promise<T | null> {
    const model = options.model?.trim() || undefined;
    const request = await this.resolveEndpointRequest('v1', model);
    if (!request) return null;

    const executed = await this.executeJsonCall<T>(request, {
      ...options,
      model,
      timeoutMs: options.timeoutMs ?? DEFAULT_GENERATE_TIMEOUT_MS,
    });
    return executed?.data ?? null;
  }

  private resolveActiveRankerModel(rankerModel?: string | false): string {
    if (this.rankerUnavailable || rankerModel === false) return '';
    if (typeof rankerModel === 'string') return rankerModel.trim();
    return config.google_cloud_rag_ranker_model?.trim() ?? '';
  }

  private buildRetrieveContextsPayload(
    ragCorpus: string,
    query: string,
    topK: number,
    threshold: number | undefined,
    rankerModel: string,
  ): string {
    return JSON.stringify({
      vertexRagStore: { ragResources: [{ ragCorpus }] },
      query: {
        text: query,
        ragRetrievalConfig: {
          topK,
          ...(typeof threshold === 'number'
            ? { filter: { vectorDistanceThreshold: threshold } }
            : {}),
          ...(rankerModel
            ? { ranking: { rankService: { modelName: rankerModel } } }
            : {}),
        },
      },
    });
  }

  /** Truy xuất trực tiếp các đoạn tư liệu từ Vertex AI RAG Engine (`:retrieveContexts`). */
  async retrieveRagContexts(
    options: RetrieveRagContextsOptions,
  ): Promise<RagGroundingChunk[] | null> {
    const ragCorpus = options.ragCorpus?.trim();
    const query = options.query?.trim();
    if (!ragCorpus || !query) return [];

    const auth = await this.getCloudAccessContext();
    if (!auth) return null;

    const ragLocation =
      config.google_cloud_rag_location?.trim() || DEFAULT_VERTEX_LOCATION;
    const url = buildVertexRetrieveContextsEndpoint(
      auth.projectId,
      ragLocation,
    );
    const effectiveThreshold =
      options.vectorDistanceThreshold ??
      config.google_cloud_rag_distance_threshold;
    const effectiveTopK = options.topK ?? config.google_cloud_rag_top_k;
    const label = options.contextLabel || 'rag-retrieve';
    const activeRanker = this.resolveActiveRankerModel(options.rankerModel);

    const executeRetrieve = (rankerModel: string) =>
      fetchGoogleEndpoint(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${auth.accessToken}`,
          'Content-Type': JSON_MIME_TYPE,
        },
        body: this.buildRetrieveContextsPayload(
          ragCorpus,
          query,
          effectiveTopK,
          effectiveThreshold,
          rankerModel,
        ),
        timeoutMs: options.timeoutMs ?? DEFAULT_GENERATE_TIMEOUT_MS,
      });

    try {
      let response = await executeRetrieve(activeRanker);
      if (
        !response.ok &&
        activeRanker &&
        RANKER_FALLBACK_STATUSES.has(response.status)
      ) {
        this.logger.warn(
          `[${label}] Semantic Ranker (${activeRanker}) không khả dụng (HTTP ${response.status}), fallback truy xuất vector thường.`,
        );
        this.rankerUnavailable = true;
        response = await executeRetrieve('');
      }

      if (!response.ok) {
        const errBody =
          typeof response.text === 'function'
            ? (await response.text()).slice(0, ERROR_SNIPPET_MAX_CHARS)
            : '';
        this.logger.warn(
          `[${label}] HTTP ${response.status}${errBody ? `: ${errBody}` : ''}`,
        );
        return null;
      }

      return extractRetrievedRagChunks(await response.json());
    } catch (err) {
      this.logger.warn(
        `[${label}] lỗi truy xuất Vertex RAG: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  /**
   * Gọi Google Search Grounding trả thẳng văn bản thuần + `groundingMetadata` (không ép JSON mode).
   */
  async generateGroundedText(
    options: GenerateGroundedJsonOptions,
  ): Promise<GroundedTextResult | null> {
    if (this.getProviderMode() === GoogleAiProviderMode.NONE) return null;
    const model = options.model?.trim() || undefined;
    const request = await this.resolveEndpointRequest('v1beta1', model);
    if (!request) return null;

    const label = options.contextLabel || 'google-ai-text';
    const requestOptions: GenerateGroundedJsonOptions = {
      ...options,
      model,
      ragCorpus: undefined,
      enableGoogleSearch: true,
    };

    try {
      const response = await fetchGoogleEndpoint(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify(this.buildRequestPayload(requestOptions, true)),
        timeoutMs: options.timeoutMs ?? DEFAULT_RAG_TIMEOUT_MS,
      });

      if (!response.ok) {
        const errBody =
          typeof response.text === 'function'
            ? (await response.text()).slice(0, ERROR_SNIPPET_MAX_CHARS)
            : '';
        this.logger.warn(
          `[${label}] ${request.mode}+GoogleSearch HTTP ${response.status}${errBody ? `: ${errBody}` : ''}`,
        );
        return null;
      }

      const payload: unknown = await response.json();
      const rawText = extractCandidateText(payload)?.trim();
      if (!rawText) return null;

      const meta = extractGroundingMetadata(payload);
      return {
        text: rawText,
        groundingChunks: meta.groundingChunks,
        webSearchQueries: meta.webSearchQueries,
        providerMode: request.mode,
      };
    } catch (error) {
      this.logger.warn(
        `[${label}] ${request.mode}+GoogleSearch fallback: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  /**
   * Gọi Vertex AI kèm tool RAG Engine (`vertexRagStore`) khi có `ragCorpus` và Service Account.
   * Tự động fallback về `generateJson` trực tiếp nếu RAG chưa bật hoặc gặp sự cố tạm thời.
   */
  async generateGroundedJson<T>(
    options: GenerateGroundedJsonOptions,
  ): Promise<GroundedJsonResult<T> | null> {
    const ragCorpus = options.ragCorpus?.trim();
    const useGoogleSearch = Boolean(options.enableGoogleSearch);
    const providerMode = this.getProviderMode();
    const canUseGroundingTools =
      (Boolean(ragCorpus) &&
        providerMode === GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT) ||
      (useGoogleSearch && providerMode !== GoogleAiProviderMode.NONE);

    const model = options.model?.trim() || undefined;
    if (canUseGroundingTools) {
      const request = await this.resolveEndpointRequest('v1beta1', model);
      if (request) {
        const groundedResult = await this.executeJsonCall<T>(request, {
          ...options,
          model,
          ragCorpus: useGoogleSearch ? undefined : ragCorpus,
          enableGoogleSearch: useGoogleSearch,
          timeoutMs: options.timeoutMs ?? DEFAULT_RAG_TIMEOUT_MS,
        });
        if (groundedResult) {
          const hasRagChunks = groundedResult.groundingChunks.some(
            (chunk) => !chunk.isWeb,
          );
          return {
            data: groundedResult.data,
            groundingChunks: groundedResult.groundingChunks,
            webSearchQueries: groundedResult.webSearchQueries,
            usedRag: !useGoogleSearch && Boolean(ragCorpus) && hasRagChunks,
            usedGoogleSearch: useGoogleSearch,
            providerMode: request.mode,
          };
        }
      }
    }

    if (options.disableUngroundedFallback) {
      return null;
    }

    const directRequest = await this.resolveEndpointRequest('v1', model);
    if (!directRequest) return null;

    const directResult = await this.executeJsonCall<T>(directRequest, {
      ...options,
      model,
      ragCorpus: undefined,
      enableGoogleSearch: false,
      timeoutMs: options.timeoutMs ?? DEFAULT_GENERATE_TIMEOUT_MS,
    });
    if (!directResult) return null;

    return {
      data: directResult.data,
      groundingChunks: [],
      webSearchQueries: [],
      usedRag: false,
      usedGoogleSearch: false,
      providerMode: directRequest.mode,
    };
  }

  private buildGroundingTools(
    options: GenerateGroundedJsonOptions,
  ): Array<Record<string, unknown>> {
    if (options.enableGoogleSearch) {
      return [{ googleSearch: {} }];
    }
    const ragCorpus = options.ragCorpus?.trim();
    if (!ragCorpus) return [];
    const effectiveThreshold =
      options.vectorDistanceThreshold ??
      config.google_cloud_rag_distance_threshold;
    const ragFilter =
      typeof effectiveThreshold === 'number'
        ? {
            filter: {
              vectorDistanceThreshold: effectiveThreshold,
            },
          }
        : {};
    return [
      {
        retrieval: {
          vertexRagStore: {
            ragResources: [{ ragCorpus }],
            ragRetrievalConfig: {
              topK: options.topK ?? config.google_cloud_rag_top_k,
              ...ragFilter,
            },
          },
        },
      },
    ];
  }

  private buildRequestPayload(
    options: GenerateGroundedJsonOptions,
    plainText = false,
  ): Record<string, unknown> {
    const tools = this.buildGroundingTools(options);
    const useGoogleSearch = Boolean(options.enableGoogleSearch);
    const systemText =
      useGoogleSearch && !plainText
        ? `${options.systemPrompt}\nBẮT BUỘC: Chỉ xuất ra duy nhất 1 JSON object hợp lệ, không thêm lời dẫn hay markdown.`
        : options.systemPrompt;

    const thinkingConfig = resolveRagThinkingConfig(
      options,
      this.resolveModel(options.model),
    );

    return {
      systemInstruction: { parts: [{ text: systemText }] },
      contents: [{ role: 'user', parts: [{ text: options.userPrompt }] }],
      ...(tools.length > 0 ? { tools } : {}),
      generationConfig: {
        temperature: options.temperature ?? DEFAULT_TEMPERATURE,
        ...(typeof options.maxOutputTokens === 'number'
          ? { maxOutputTokens: options.maxOutputTokens }
          : {}),
        ...(!useGoogleSearch && !plainText
          ? { responseMimeType: JSON_MIME_TYPE }
          : {}),
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
    };
  }

  private async executeJsonCall<T>(
    request: ResolvedEndpointRequest,
    options: GenerateGroundedJsonOptions & { timeoutMs: number },
  ): Promise<{
    data: T;
    groundingChunks: RagGroundingChunk[];
    webSearchQueries: string[];
  } | null> {
    const label = options.contextLabel || 'google-ai';

    try {
      const response = await fetchGoogleEndpoint(request.url, {
        method: 'POST',
        headers: request.headers,
        body: JSON.stringify(this.buildRequestPayload(options)),
        timeoutMs: options.timeoutMs,
      });

      if (!response.ok) {
        const errBody =
          typeof response.text === 'function'
            ? (await response.text()).slice(0, ERROR_SNIPPET_MAX_CHARS)
            : '';
        const modeTag = options.enableGoogleSearch
          ? '+GoogleSearch'
          : options.ragCorpus
            ? '+RAG'
            : '';
        this.logger.warn(
          `[${label}] ${request.mode}${modeTag} HTTP ${response.status}${errBody ? `: ${errBody}` : ''}`,
        );
        return null;
      }

      const payload: unknown = await response.json();
      const rawText = extractCandidateText(payload);
      if (!rawText) return null;

      const parsed = parseAiJsonText<T>(rawText);
      if (!parsed) {
        this.logger.warn(`[${label}] ${request.mode} invalid JSON response`);
        return null;
      }

      const meta = extractGroundingMetadata(payload);
      return {
        data: parsed,
        groundingChunks: meta.groundingChunks,
        webSearchQueries: meta.webSearchQueries,
      };
    } catch (error) {
      this.logger.warn(
        `[${label}] ${request.mode} fallback: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  private resolveVertexConfig(): VertexResolvedConfig | null {
    const credentials = this.loadServiceAccountCredentials();
    const location = config.google_cloud_location || DEFAULT_VERTEX_LOCATION;

    if (credentials) {
      const projectId =
        config.google_cloud_project_id || credentials.project_id || '';
      if (!projectId) {
        this.logger.warn(
          'Đã cấu hình Service Account nhưng thiếu GOOGLE_CLOUD_PROJECT_ID (và file JSON không có project_id).',
        );
        return null;
      }

      return {
        authSource: VertexAuthSource.SERVICE_ACCOUNT_KEY,
        projectId,
        location,
        credentials,
      };
    }

    if (isCloudRunMetadataRuntime() && config.google_cloud_project_id) {
      return {
        authSource: VertexAuthSource.METADATA_SERVER,
        projectId: config.google_cloud_project_id,
        location,
      };
    }

    return null;
  }

  private loadServiceAccountCredentials(): GoogleServiceAccountCredentials | null {
    const inlineJson = config.google_cloud_service_account_json;
    const credPath = config.google_application_credentials;
    const sourceKey = `${inlineJson}::${credPath}`;

    if (this.cachedSa && this.cachedSa.sourceKey === sourceKey) {
      return this.cachedSa.credentials;
    }

    if (inlineJson) {
      try {
        const credentials = parseServiceAccountJsonText(inlineJson);
        this.cachedSa = { sourceKey, credentials };
        return credentials;
      } catch (error) {
        this.logger.warn(
          `GOOGLE_CLOUD_SERVICE_ACCOUNT_JSON không hợp lệ: ${error instanceof Error ? error.message : String(error)}`,
        );
        this.cachedSa = { sourceKey, credentials: null };
        return null;
      }
    }

    if (!credPath) {
      this.cachedSa = { sourceKey, credentials: null };
      return null;
    }

    try {
      const resolvedPath = path.isAbsolute(credPath)
        ? credPath
        : path.resolve(process.cwd(), credPath);
      const fileContent = fs.readFileSync(resolvedPath, 'utf8');
      const credentials = parseServiceAccountJsonText(fileContent);
      this.cachedSa = { sourceKey, credentials };
      return credentials;
    } catch (error) {
      this.logger.warn(
        `Không thể đọc GOOGLE_APPLICATION_CREDENTIALS (${credPath}): ${error instanceof Error ? error.message : String(error)}`,
      );
      this.cachedSa = { sourceKey, credentials: null };
      return null;
    }
  }

  private resolveModel(modelOverride?: string): string {
    return (
      modelOverride?.trim() || config.gemini_model || DEFAULT_GOOGLE_AI_MODEL
    );
  }

  private async resolveEndpointRequest(
    vertexApiVersion: 'v1' | 'v1beta1',
    modelOverride?: string,
  ): Promise<ResolvedEndpointRequest | null> {
    const model = this.resolveModel(modelOverride);
    const vertex = this.resolveVertexConfig();

    if (vertex) {
      const accessToken = await this.getVertexAccessToken(vertex);
      if (!accessToken) return null;

      return {
        url: buildVertexGenerateEndpoint(
          vertex.projectId,
          vertex.location,
          model,
          vertexApiVersion,
        ),
        headers: {
          'Content-Type': JSON_MIME_TYPE,
          Authorization: `Bearer ${accessToken}`,
        },
        mode: GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
      };
    }

    if (config.gemini_api_key) {
      return {
        url: buildGeminiApiGenerateEndpoint(model, config.gemini_api_key),
        headers: { 'Content-Type': JSON_MIME_TYPE },
        mode: GoogleAiProviderMode.GEMINI_API_KEY,
      };
    }

    return null;
  }

  private buildTokenCacheKey(vertex: VertexResolvedConfig): string {
    if (vertex.authSource === VertexAuthSource.METADATA_SERVER) {
      return `${vertex.projectId}:${VertexAuthSource.METADATA_SERVER}`;
    }
    return `${vertex.projectId}:${vertex.credentials.client_email}:${vertex.credentials.private_key_id ?? ''}`;
  }

  private async getVertexAccessToken(
    vertex: VertexResolvedConfig,
  ): Promise<string | null> {
    const cacheKey = this.buildTokenCacheKey(vertex);
    if (
      this.cachedToken &&
      this.cachedToken.cacheKey === cacheKey &&
      this.cachedToken.expiresAtMs > Date.now()
    ) {
      return this.cachedToken.accessToken;
    }

    if (this.inFlightToken) {
      return this.inFlightToken;
    }

    const tokenPromise =
      vertex.authSource === VertexAuthSource.METADATA_SERVER
        ? this.fetchMetadataServerToken(cacheKey)
        : this.fetchFreshAccessToken(cacheKey, vertex.credentials);

    this.inFlightToken = tokenPromise.finally(() => {
      this.inFlightToken = null;
    });

    return this.inFlightToken;
  }

  private cacheAccessToken(
    cacheKey: string,
    data: { access_token?: unknown; expires_in?: unknown },
  ): string | null {
    const accessToken =
      typeof data.access_token === 'string' ? data.access_token.trim() : '';
    if (!accessToken) return null;

    const expiresInSec =
      typeof data.expires_in === 'number' && data.expires_in > 0
        ? data.expires_in
        : JWT_LIFETIME_SEC;
    const ttlMs = Math.max(
      expiresInSec * 1000 - TOKEN_REFRESH_BUFFER_MS,
      60_000,
    );

    this.cachedToken = {
      cacheKey,
      accessToken,
      expiresAtMs: Date.now() + ttlMs,
    };
    return accessToken;
  }

  private async fetchMetadataServerToken(
    cacheKey: string,
  ): Promise<string | null> {
    try {
      const response = await fetchGoogleEndpoint(
        GOOGLE_AI_ENDPOINTS.METADATA_TOKEN_URL,
        {
          method: 'GET',
          headers: {
            [GCP_METADATA_HEADERS.FLAVOR_KEY]:
              GCP_METADATA_HEADERS.FLAVOR_VALUE,
          },
          timeoutMs: OAUTH_TIMEOUT_MS,
        },
      );

      if (!response.ok) {
        const errBody =
          typeof response.text === 'function'
            ? (await response.text()).slice(0, ERROR_SNIPPET_MAX_CHARS)
            : '';
        this.logger.warn(
          `GCP Metadata Server token error HTTP ${response.status}${errBody ? `: ${errBody}` : ''}`,
        );
        return null;
      }

      const data = (await response.json()) as {
        access_token?: unknown;
        expires_in?: unknown;
      };
      return this.cacheAccessToken(cacheKey, data);
    } catch (error) {
      this.logger.warn(
        `GCP Metadata Server token fetch failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  private async fetchFreshAccessToken(
    cacheKey: string,
    credentials: GoogleServiceAccountCredentials,
  ): Promise<string | null> {
    const tokenUri =
      credentials.token_uri || GOOGLE_AI_ENDPOINTS.OAUTH2_TOKEN_URL;
    const nowSec = Math.floor(Date.now() / 1000);
    const assertion = jwt.sign(
      {
        iss: credentials.client_email,
        sub: credentials.client_email,
        aud: tokenUri,
        scope: GOOGLE_AI_ENDPOINTS.CLOUD_PLATFORM_SCOPE,
        iat: nowSec,
        exp: nowSec + JWT_LIFETIME_SEC,
      },
      credentials.private_key,
      {
        algorithm: 'RS256',
        ...(credentials.private_key_id
          ? { keyid: credentials.private_key_id }
          : {}),
      },
    );

    try {
      const response = await fetchGoogleEndpoint(tokenUri, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeoutMs: OAUTH_TIMEOUT_MS,
        body: new URLSearchParams({
          grant_type: JWT_GRANT_TYPE,
          assertion,
        }).toString(),
      });

      if (!response.ok) {
        const errBody =
          typeof response.text === 'function'
            ? (await response.text()).slice(0, ERROR_SNIPPET_MAX_CHARS)
            : '';
        this.logger.warn(
          `Vertex OAuth2 token error HTTP ${response.status}${errBody ? `: ${errBody}` : ''}`,
        );
        return null;
      }

      const data = (await response.json()) as {
        access_token?: unknown;
        expires_in?: unknown;
      };
      return this.cacheAccessToken(cacheKey, data);
    } catch (error) {
      this.logger.warn(
        `Vertex OAuth2 token exchange failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }
}
