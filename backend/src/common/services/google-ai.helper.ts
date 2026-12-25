import * as http from 'node:http';
import * as https from 'node:https';
import * as path from 'node:path';
import {
  ExtractedGroundingMetadata,
  GenerateGroundedJsonOptions,
  GoogleServiceAccountCredentials,
  RagGroundingChunk,
} from './google-ai.types';

const GOOGLE_OAUTH2_HOST = 'oauth2.googleapis.com';
const GOOGLE_APIS_HOST = 'www.googleapis.com';
const VERTEX_API_DOMAIN = 'aiplatform.googleapis.com';
const GEMINI_API_HOST = 'generativelanguage.googleapis.com';
const VERTEX_GLOBAL_LOCATION = 'global';
const GCP_METADATA_HOST = 'metadata.google.internal';
const GCP_METADATA_TOKEN_PATH =
  '/computeMetadata/v1/instance/service-accounts/default/token';
const METADATA_ENABLE_FLAG = 'true';

export const GCP_METADATA_HEADERS = {
  FLAVOR_KEY: 'Metadata-Flavor',
  FLAVOR_VALUE: 'Google',
} as const;

export const GOOGLE_AI_ENDPOINTS = {
  OAUTH2_TOKEN_URL: `https://${GOOGLE_OAUTH2_HOST}/token`,
  CLOUD_PLATFORM_SCOPE: `https://${GOOGLE_APIS_HOST}/auth/cloud-platform`,
  METADATA_TOKEN_URL:
    process.env.GCP_METADATA_TOKEN_URL ||
    `http://${GCP_METADATA_HOST}${GCP_METADATA_TOKEN_PATH}`,
} as const;

/**
 * Phát hiện môi trường Cloud Run / GCE có attached Service Account qua GCP Metadata Server.
 * Cloud Run tự động nạp biến môi trường `K_SERVICE`; có thể bật chủ động bằng `GOOGLE_CLOUD_USE_METADATA_SERVER=true`.
 */
export function isCloudRunMetadataRuntime(): boolean {
  return Boolean(
    process.env.K_SERVICE?.trim() ||
    process.env.GOOGLE_CLOUD_USE_METADATA_SERVER?.trim().toLowerCase() ===
      METADATA_ENABLE_FLAG,
  );
}

export function stripMarkdownJsonFence(raw: string): string {
  return raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
}

export function parseAiJsonText<T>(rawText: string): T | null {
  const cleaned = stripMarkdownJsonFence(rawText);
  if (!cleaned) return null;

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace <= firstBrace) return null;
    try {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
    } catch {
      return null;
    }
  }
}

export function parseServiceAccountJsonText(
  rawText: string,
): GoogleServiceAccountCredentials | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const decodedJson = trimmed.startsWith('{')
    ? trimmed
    : Buffer.from(trimmed, 'base64').toString('utf8');

  const parsed: unknown = JSON.parse(decodedJson);
  if (!parsed || typeof parsed !== 'object') return null;

  const rec = parsed as Record<string, unknown>;
  const clientEmail =
    typeof rec.client_email === 'string' ? rec.client_email.trim() : '';
  const privateKey =
    typeof rec.private_key === 'string'
      ? rec.private_key.replace(/\\n/g, '\n').trim()
      : '';

  if (!clientEmail || !privateKey) return null;

  return {
    client_email: clientEmail,
    private_key: privateKey,
    private_key_id:
      typeof rec.private_key_id === 'string'
        ? rec.private_key_id.trim()
        : undefined,
    project_id:
      typeof rec.project_id === 'string' ? rec.project_id.trim() : undefined,
    token_uri:
      typeof rec.token_uri === 'string' && rec.token_uri.trim()
        ? rec.token_uri.trim()
        : GOOGLE_AI_ENDPOINTS.OAUTH2_TOKEN_URL,
  };
}

export function buildVertexGenerateEndpoint(
  projectId: string,
  location: string,
  model: string,
  apiVersion: 'v1' | 'v1beta1' = 'v1',
): string {
  const host =
    location === VERTEX_GLOBAL_LOCATION
      ? VERTEX_API_DOMAIN
      : `${location}-${VERTEX_API_DOMAIN}`;

  return `https://${host}/${apiVersion}/projects/${encodeURIComponent(
    projectId,
  )}/locations/${encodeURIComponent(location)}/publishers/google/models/${encodeURIComponent(
    model,
  )}:generateContent`;
}

export function buildGeminiApiGenerateEndpoint(
  model: string,
  apiKey: string,
): string {
  return `https://${GEMINI_API_HOST}/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
}

export function buildVertexRetrieveContextsEndpoint(
  projectId: string,
  ragLocation: string,
): string {
  const host =
    ragLocation === VERTEX_GLOBAL_LOCATION
      ? VERTEX_API_DOMAIN
      : `${ragLocation}-${VERTEX_API_DOMAIN}`;
  return `https://${host}/v1beta1/projects/${encodeURIComponent(
    projectId,
  )}/locations/${encodeURIComponent(ragLocation)}:retrieveContexts`;
}

function toRetrievedRagContextChunk(item: unknown): RagGroundingChunk | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  const uri = typeof rec.sourceUri === 'string' ? rec.sourceUri.trim() : '';
  const displayName =
    typeof rec.sourceDisplayName === 'string'
      ? rec.sourceDisplayName.trim()
      : '';
  const text = typeof rec.text === 'string' ? rec.text.trim() : '';
  if (!uri && !text) return null;
  return {
    uri,
    title: displayName || (uri ? path.posix.basename(uri) : ''),
    text,
  };
}

export function extractRetrievedRagChunks(
  payload: unknown,
): RagGroundingChunk[] {
  if (!payload || typeof payload !== 'object') return [];
  const rawList = (payload as { contexts?: { contexts?: unknown } }).contexts
    ?.contexts;
  if (!Array.isArray(rawList)) return [];

  return rawList
    .map(toRetrievedRagContextChunk)
    .filter((chunk): chunk is RagGroundingChunk => chunk !== null);
}

function supportsRagThinkingConfig(
  options: GenerateGroundedJsonOptions,
  model: string,
): boolean {
  return (
    (Boolean(options.ragCorpus?.trim()) || Boolean(options.ragThinkingLevel)) &&
    !options.enableGoogleSearch &&
    /^gemini-3(?:\.\d+)?-flash(?:-|$)/i.test(model)
  );
}

export function shouldUseLowRagThinking(
  options: GenerateGroundedJsonOptions,
  model: string,
): boolean {
  if (!supportsRagThinkingConfig(options, model)) return false;
  if (options.ragThinkingLevel) return options.ragThinkingLevel === 'LOW';
  return options.useLowRagThinking !== false;
}

export function resolveRagThinkingConfig(
  options: GenerateGroundedJsonOptions,
  model: string,
): { thinkingLevel: 'LOW' | 'MEDIUM' } | null {
  if (!supportsRagThinkingConfig(options, model)) return null;
  if (options.ragThinkingLevel) {
    return { thinkingLevel: options.ragThinkingLevel };
  }
  return options.useLowRagThinking !== false ? { thinkingLevel: 'LOW' } : null;
}

export function extractCandidateText(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;

  const first = candidates[0] as {
    content?: { parts?: Array<{ text?: unknown; thought?: unknown }> };
  };
  const parts = first?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return null;

  const answerPart =
    parts.find(
      (part) =>
        part?.thought !== true &&
        typeof part?.text === 'string' &&
        part.text.trim().length > 0,
    ) ?? parts[parts.length - 1];
  const text = answerPart?.text;
  return typeof text === 'string' && text.trim() ? text : null;
}

function toRetrievedChunk(
  ctx: Record<string, unknown>,
): RagGroundingChunk | null {
  const uri = typeof ctx.uri === 'string' ? ctx.uri.trim() : '';
  const title = typeof ctx.title === 'string' ? ctx.title.trim() : '';
  const text = typeof ctx.text === 'string' ? ctx.text.trim() : '';
  return uri || title || text ? { uri, title, text } : null;
}

function toWebChunk(webRec: Record<string, unknown>): RagGroundingChunk | null {
  const uri = typeof webRec.uri === 'string' ? webRec.uri.trim() : '';
  const title = typeof webRec.title === 'string' ? webRec.title.trim() : '';
  const domain = typeof webRec.domain === 'string' ? webRec.domain.trim() : '';
  if (!uri) return null;
  return {
    uri,
    title: title || domain || uri,
    text: '',
    isWeb: true,
    ...(domain ? { domain } : {}),
  };
}

function toGroundingChunk(item: unknown): RagGroundingChunk | null {
  if (!item || typeof item !== 'object') return null;
  const record = item as { retrievedContext?: unknown; web?: unknown };
  if (record.retrievedContext && typeof record.retrievedContext === 'object') {
    return toRetrievedChunk(record.retrievedContext as Record<string, unknown>);
  }
  if (record.web && typeof record.web === 'object') {
    return toWebChunk(record.web as Record<string, unknown>);
  }
  return null;
}

const MIN_GROUNDING_SUPPORT_CONFIDENCE = 0.65;

interface RawGroundingSupport {
  segment?: { text?: unknown };
  groundingChunkIndices?: unknown;
  confidenceScores?: unknown;
}

function stripGroundedJsonEnvelope(rawSegment: string): string {
  let s = rawSegment.trim();
  if (!s) return '';

  const textFieldMatch = /"(?:text|reply)"\s*:\s*"/i.exec(s);
  if (textFieldMatch) {
    s = s.slice(textFieldMatch.index + textFieldMatch[0].length);
  }

  const tailFieldMatch = /"\s*,\s*"(?:prompts|quickActions|periodLabel)"/i.exec(
    s,
  );
  if (tailFieldMatch) {
    s = s.slice(0, tailFieldMatch.index);
  }
  return s;
}

export function cleanGroundedSegmentSnippet(rawSegment: string): string {
  let s = stripGroundedJsonEnvelope(rawSegment);
  if (!s) return '';

  s = s
    .replace(/\\n/g, ' ')
    .replace(/\\"/g, '"')
    .replace(/\*\*\[([^\]]+)\]\([^)]*\)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^\s*[-*•]+\s+/, '')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/^[\s"{}[\],:]+/, '')
    .replace(/[\s"{}[\],]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (
    s.length < 18 ||
    /"(?:isHistoricalScope|groundedInCorpus|periodLabel)"/i.test(s)
  ) {
    return '';
  }
  return s;
}

export function splitGroundedSegmentLines(rawSegment: string): string[] {
  const unwrapped = stripGroundedJsonEnvelope(rawSegment);
  if (!unwrapped) return [];
  const pieces = unwrapped
    .split(/\\n|\r?\n/)
    .map(cleanGroundedSegmentSnippet)
    .filter(Boolean);
  if (pieces.length > 0) return [...new Set(pieces)];
  const single = cleanGroundedSegmentSnippet(rawSegment);
  return single ? [single] : [];
}

function attachSupportMetadata(
  chunks: (RagGroundingChunk | null)[],
  rawSupports: unknown,
): void {
  if (!Array.isArray(rawSupports) || chunks.length === 0) return;
  for (const sup of rawSupports as RawGroundingSupport[]) {
    const rawSeg =
      typeof sup?.segment?.text === 'string' ? sup.segment.text : '';
    const cleanSeg = cleanGroundedSegmentSnippet(rawSeg);
    const ragLines = splitGroundedSegmentLines(rawSeg);
    const indices = Array.isArray(sup?.groundingChunkIndices)
      ? sup.groundingChunkIndices
      : [];
    const scores = Array.isArray(sup?.confidenceScores)
      ? sup.confidenceScores
      : [];
    indices.forEach((idx: unknown, pos: number) => {
      if (typeof idx !== 'number') return;
      const score = typeof scores[pos] === 'number' ? scores[pos] : undefined;
      if (score !== undefined && score < MIN_GROUNDING_SUPPORT_CONFIDENCE) {
        return;
      }
      const target = chunks[idx];
      if (!target) return;
      target.cited = true;
      if (target.isWeb && !target.text && cleanSeg) {
        target.text = cleanSeg;
      }
      if (!target.isWeb && ragLines.length > 0) {
        const list = (target.supportedSegments ??= []);
        for (const line of ragLines) {
          if (!list.includes(line)) list.push(line);
        }
      }
    });
  }
}

export function extractGroundingMetadata(
  payload: unknown,
): ExtractedGroundingMetadata {
  if (!payload || typeof payload !== 'object') {
    return { groundingChunks: [], webSearchQueries: [] };
  }
  const candidates = (payload as { candidates?: unknown }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return { groundingChunks: [], webSearchQueries: [] };
  }

  const meta = (candidates[0] as { groundingMetadata?: unknown })
    ?.groundingMetadata as
    | {
        groundingChunks?: unknown;
        webSearchQueries?: unknown;
        groundingSupports?: unknown;
      }
    | undefined;

  const rawChunks = Array.isArray(meta?.groundingChunks)
    ? meta.groundingChunks
    : [];
  const indexedChunks = rawChunks.map(toGroundingChunk);
  attachSupportMetadata(indexedChunks, meta?.groundingSupports);

  const groundingChunks = indexedChunks.filter(
    (chunk): chunk is RagGroundingChunk => chunk !== null,
  );

  const webSearchQueries = Array.isArray(meta?.webSearchQueries)
    ? meta.webSearchQueries
        .filter((q): q is string => typeof q === 'string')
        .map((q) => q.trim())
        .filter(Boolean)
    : [];

  return { groundingChunks, webSearchQueries };
}

export function extractGroundingChunks(payload: unknown): RagGroundingChunk[] {
  return extractGroundingMetadata(payload).groundingChunks;
}

export interface GoogleEndpointResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
}

export interface GoogleEndpointRequestInit {
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs: number;
}

function sendIpv4NodeRequest(
  url: string,
  init: GoogleEndpointRequestInit,
): Promise<GoogleEndpointResponse> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const transport = parsed.protocol === 'https:' ? https : http;
    const headers: Record<string, string> = { ...(init.headers ?? {}) };
    if (init.body !== undefined && !headers['Content-Length']) {
      headers['Content-Length'] = String(Buffer.byteLength(init.body));
    }

    const req = transport.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: init.method,
        family: 4,
        timeout: init.timeoutMs,
        headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const status = res.statusCode ?? 0;
          const rawBody = Buffer.concat(chunks).toString('utf8');
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: () => Promise.resolve(rawBody),
            json: () =>
              Promise.resolve().then(() => JSON.parse(rawBody) as unknown),
          });
        });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Google endpoint timeout (${init.timeoutMs}ms)`));
    });
    req.on('error', reject);
    if (init.body !== undefined) {
      req.write(init.body);
    }
    req.end();
  });
}

/**
 * Gọi endpoint Google AI / OAuth2 với `family: 4` (IPv4) ở runtime thật để tránh lỗi
 * `UND_ERR_CONNECT_TIMEOUT` khi DNS trả IPv6 nhưng mạng Windows không định tuyến IPv6.
 * Giữ nguyên `fetch()` khi `NODE_ENV === 'test'` hoặc khi gọi GCP Metadata Server.
 */
export async function fetchGoogleEndpoint(
  url: string,
  init: GoogleEndpointRequestInit,
): Promise<GoogleEndpointResponse> {
  const isTestEnv = process.env.NODE_ENV === 'test';
  const isMetadataHost = url.startsWith(`http://${GCP_METADATA_HOST}`);
  if (!isTestEnv && !isMetadataHost) {
    return sendIpv4NodeRequest(url, init);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), init.timeoutMs);
  try {
    return await fetch(url, {
      method: init.method,
      headers: init.headers,
      body: init.body,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}
