export enum GoogleAiProviderMode {
  VERTEX_SERVICE_ACCOUNT = 'VERTEX_SERVICE_ACCOUNT',
  GEMINI_API_KEY = 'GEMINI_API_KEY',
  NONE = 'NONE',
}

export enum VertexAuthSource {
  SERVICE_ACCOUNT_KEY = 'SERVICE_ACCOUNT_KEY',
  METADATA_SERVER = 'METADATA_SERVER',
}

export interface GenerateAiJsonOptions {
  systemPrompt: string;
  userPrompt: string;
  model?: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  contextLabel?: string;
}

export type RagThinkingLevel = 'LOW' | 'MEDIUM';

export interface GenerateGroundedJsonOptions extends GenerateAiJsonOptions {
  ragCorpus?: string;
  topK?: number;
  vectorDistanceThreshold?: number;
  enableGoogleSearch?: boolean;
  /** Mức suy luận tường minh khi gọi Vertex RAG trên Gemini 3 Flash. */
  ragThinkingLevel?: RagThinkingLevel;
  /** Đặt false để dùng suy luận mặc định của model khi gọi Vertex RAG trên Gemini 3 Flash. */
  useLowRagThinking?: boolean;
  /** Chặn tuyệt đối việc tự fallback về gọi LLM không gắn công cụ Grounding khi RAG/Google Search đang bật. */
  disableUngroundedFallback?: boolean;
}

export interface RetrieveRagContextsOptions {
  ragCorpus: string;
  query: string;
  topK?: number;
  vectorDistanceThreshold?: number;
  /** `false` tắt rerank cho lượt gọi; `undefined` dùng `config.google_cloud_rag_ranker_model`. */
  rankerModel?: string | false;
  timeoutMs?: number;
  contextLabel?: string;
}

export interface RagGroundingChunk {
  uri: string;
  title: string;
  text: string;
  domain?: string;
  isWeb?: boolean;
  /** Đánh dấu chunk thực sự được Gemini trích dẫn trong groundingSupports (nếu API có trả groundingSupports). */
  cited?: boolean;
  supportedSegments?: string[];
}

export interface ExtractedGroundingMetadata {
  groundingChunks: RagGroundingChunk[];
  webSearchQueries: string[];
}

export interface GroundedJsonResult<T> {
  data: T;
  groundingChunks: RagGroundingChunk[];
  webSearchQueries?: string[];
  usedRag: boolean;
  usedGoogleSearch?: boolean;
  providerMode: GoogleAiProviderMode;
}

export interface GroundedTextResult {
  text: string;
  groundingChunks: RagGroundingChunk[];
  webSearchQueries: string[];
  providerMode: GoogleAiProviderMode;
}

export interface GoogleServiceAccountCredentials {
  client_email: string;
  private_key: string;
  private_key_id?: string;
  project_id?: string;
  token_uri?: string;
}

export type VertexResolvedConfig =
  | {
      readonly authSource: VertexAuthSource.SERVICE_ACCOUNT_KEY;
      readonly projectId: string;
      readonly location: string;
      readonly credentials: GoogleServiceAccountCredentials;
    }
  | {
      readonly authSource: VertexAuthSource.METADATA_SERVER;
      readonly projectId: string;
      readonly location: string;
    };

export interface CachedAccessToken {
  cacheKey: string;
  accessToken: string;
  expiresAtMs: number;
}

export interface ResolvedEndpointRequest {
  url: string;
  headers: Record<string, string>;
  mode: GoogleAiProviderMode;
}
