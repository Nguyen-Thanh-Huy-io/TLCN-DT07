/**
 * Đồng bộ TỪ TỪ (incremental, throttled, có checkpoint) CHỈ 40 bài viết flagship
 * Lịch sử Việt Nam từ PostgreSQL local lên GCS & Vertex AI RAG Corpus.
 *
 * Tuyệt đối KHÔNG gọi import cả prefix `gs://<bucket>/hisgo/` để tránh 429/timeout.
 *
 * Cách chạy từ thư mục `backend/`:
 *   npx ts-node --transpile-only prisma/rag/rag-sync-flagship-40.ts --dry-run
 *   npx ts-node --transpile-only prisma/rag/rag-sync-flagship-40.ts
 *   npx ts-node --transpile-only prisma/rag/rag-sync-flagship-40.ts --batch-size=5 --delay-ms=8000 --max-rpm=120
 */
import 'dotenv/config';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { ContentStatus, PrismaClient } from '@prisma/client';
import config from '../../src/common/config/app.config';
import { GoogleAiService } from '../../src/common/services/google-ai.service';
import { formatArticleMarkdown } from './rag-export.formatter';
import {
  CategoryHierarchyNode,
  ExportableArticle,
  RagDocumentKind,
  RagExportArtifact,
  RagManifestDocument,
  RagManifestEntry,
} from './rag-export.types';

const VERTEX_HOST_SUFFIX = 'aiplatform.googleapis.com';
const GCS_UPLOAD_HOST = 'storage.googleapis.com';
const GCS_HISGO_PREFIX = 'hisgo/';
const MANIFEST_FILENAME = 'hisgo-manifest.json';
const VERIFIED_IMAGES_RELATIVE_PATH =
  'prisma/seeds/vn-timeline/verified-images.json';
const DEFAULT_CHECKPOINT_PATH =
  'C:/Users/ACER/.gemini/antigravity/brain/57fc370f-2e38-4944-bb49-a8f76dd66afa/scratch/rag-sync-40-progress.json';

const EXPECTED_FLAGSHIP_COUNT = 40;
const DEFAULT_BATCH_SIZE = 5;
const DEFAULT_BATCH_DELAY_MS = 8_000;
const DEFAULT_MAX_RPM = 120;
const UPLOAD_CONCURRENCY = 2;
const UPLOAD_FILE_DELAY_MS = 350;
const CHUNK_SIZE = 1024;
const CHUNK_OVERLAP = 256;
const LRO_POLL_INTERVAL_MS = 4_000;
const LRO_MAX_ATTEMPTS = 90;
const MAX_RETRY_ATTEMPTS = 3;
const MAX_LRO_RETRY_ATTEMPTS = 2;
const LRO_RETRY_DELAYS_MS: readonly number[] = [30_000, 60_000];
const RETRY_BASE_DELAY_MS = 10_000;
const UPLOAD_RETRY_BASE_DELAY_MS = 2_000;
const DEFAULT_RAG_LOCATION = 'us-central1';

const SMOKE_TEST_QUERIES: readonly string[] = [
  'Văn hóa Ngườm và kỹ nghệ mảnh tước thời đại đồ đá cũ Việt Nam',
  'Hiến pháp 2013 và sự kiện giàn khoan Hải Dương 981 năm 2014',
  'Hải chiến Hoàng Sa 1974 và sự kiện Gạc Ma 1988',
  'Khởi nghĩa Lam Sơn và chiến dịch Biên giới Thu Đông 1950',
];

interface SyncCliOptions {
  dryRun: boolean;
  skipUpload: boolean;
  batchSize: number;
  delayMs: number;
  maxRpm: number;
  resetCheckpoint: boolean;
  checkpointPath: string;
}

interface BatchProgressRecord {
  batchIndex: number;
  uris: string[];
  operationName: string;
  importedCount: number;
  failedCount: number;
  skippedCount: number;
  finishedAt: string;
  rawResponse?: unknown;
}

interface SyncCheckpoint {
  version: 1;
  corpus: string;
  bucket: string;
  updatedAt: string;
  importedUris: string[];
  batches: BatchProgressRecord[];
}

interface CloudContext {
  accessToken: string;
  projectId: string;
  ragLocation: string;
}

interface ImportOperationResponse {
  importedRagFilesCount?: string | number;
  failedRagFilesCount?: string | number;
  skippedRagFilesCount?: string | number;
  [key: string]: unknown;
}

interface VertexHttpResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  rawError: string;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseCliOptions(argv: string[]): SyncCliOptions {
  let dryRun = false;
  let skipUpload = false;
  let batchSize = DEFAULT_BATCH_SIZE;
  let delayMs = DEFAULT_BATCH_DELAY_MS;
  let maxRpm = DEFAULT_MAX_RPM;
  let resetCheckpoint = false;
  let checkpointPath = DEFAULT_CHECKPOINT_PATH;

  for (const arg of argv) {
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--skip-upload') {
      skipUpload = true;
    } else if (arg === '--reset-checkpoint') {
      resetCheckpoint = true;
    } else if (arg.startsWith('--batch-size=')) {
      batchSize = parsePositiveInt(
        arg.slice('--batch-size='.length),
        DEFAULT_BATCH_SIZE,
      );
    } else if (arg.startsWith('--delay-ms=')) {
      delayMs = parsePositiveInt(
        arg.slice('--delay-ms='.length),
        DEFAULT_BATCH_DELAY_MS,
      );
    } else if (arg.startsWith('--max-rpm=')) {
      maxRpm = parsePositiveInt(
        arg.slice('--max-rpm='.length),
        DEFAULT_MAX_RPM,
      );
    } else if (arg.startsWith('--checkpoint=')) {
      const custom = arg.slice('--checkpoint='.length).trim();
      if (custom) checkpointPath = custom;
    }
  }

  return {
    dryRun,
    skipUpload,
    batchSize: Math.min(batchSize, 25),
    delayMs,
    maxRpm,
    resetCheckpoint,
    checkpointPath,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

function resolveRagEndpointHost(location: string): string {
  return `https://${location}-${VERTEX_HOST_SUFFIX}/v1beta1`;
}

function toCount(value: string | number | undefined): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

async function vertexJsonFetch<T>(
  url: string,
  accessToken: string,
  method: 'GET' | 'POST',
  body?: unknown,
): Promise<VertexHttpResult<T>> {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if (!res.ok) {
    const rawError = await res.text();
    return { ok: false, status: res.status, data: null, rawError };
  }
  const data = (await res.json()) as T;
  return { ok: true, status: res.status, data, rawError: '' };
}

async function loadFlagshipSlugs(backendRoot: string): Promise<string[]> {
  const filePath = path.resolve(backendRoot, VERIFIED_IMAGES_RELATIVE_PATH);
  const raw = await fs.readFile(filePath, 'utf8');
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const slugs = Object.keys(parsed)
    .map((s) => s.trim())
    .filter(Boolean);
  if (slugs.length !== EXPECTED_FLAGSHIP_COUNT) {
    throw new Error(
      `Kỳ vọng đúng ${EXPECTED_FLAGSHIP_COUNT} flagship slugs trong ${VERIFIED_IMAGES_RELATIVE_PATH}, nhưng đọc được ${slugs.length}.`,
    );
  }
  return slugs;
}

async function fetchFlagshipData(slugs: string[]): Promise<{
  categoriesById: Map<string, CategoryHierarchyNode>;
  articles: ExportableArticle[];
}> {
  const connectionString = (process.env.DATABASE_URL || '').trim();
  if (!connectionString) {
    throw new Error('Thiếu DATABASE_URL trong backend/.env.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const [categories, articles] = await Promise.all([
      prisma.category.findMany({
        select: { id: true, parentId: true, name: true, slug: true },
      }),
      prisma.article.findMany({
        where: {
          slug: { in: slugs },
          status: ContentStatus.PUBLISHED,
        },
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          contentBlocks: true,
          metadata: true,
          dateText: true,
          startYear: true,
          endYear: true,
          status: true,
          categoryId: true,
          topic: { select: { name: true, slug: true } },
          articleTags: { select: { tag: { select: { name: true } } } },
        },
      }),
    ]);

    const foundSlugs = new Set(articles.map((a) => a.slug));
    const missing = slugs.filter((s) => !foundSlugs.has(s));
    if (missing.length > 0) {
      throw new Error(
        `Thiếu ${missing.length}/${slugs.length} bài PUBLISHED trong DB local: ${missing.join(', ')}`,
      );
    }

    const orderMap = new Map(slugs.map((s, idx) => [s, idx]));
    articles.sort(
      (a, b) => (orderMap.get(a.slug) ?? 0) - (orderMap.get(b.slug) ?? 0),
    );

    return {
      categoriesById: new Map(categories.map((c) => [c.id, c])),
      articles,
    };
  } finally {
    await prisma.$disconnect();
  }
}

async function writeMarkdownArtifacts(
  exportRoot: string,
  artifacts: RagExportArtifact[],
): Promise<number> {
  let totalBytes = 0;
  for (const artifact of artifacts) {
    const absPath = path.join(exportRoot, artifact.relativePath);
    await fs.mkdir(path.dirname(absPath), { recursive: true });
    const buf = Buffer.from(artifact.markdown, 'utf8');
    totalBytes += buf.byteLength;
    await fs.writeFile(absPath, buf);
  }
  return totalBytes;
}

function recalculateManifestCounts(
  entries: RagManifestEntry[],
): RagManifestDocument['counts'] {
  let articles = 0;
  let lessons = 0;
  let blogs = 0;
  let timelineNodes = 0;

  for (const entry of entries) {
    if (entry.sourceModel === 'Article') {
      articles += 1;
    } else if (entry.sourceModel === 'Lesson') {
      lessons += 1;
    } else if (entry.sourceModel === 'BlogPost') {
      blogs += 1;
    } else if (entry.sourceModel === 'TimelineNode') {
      timelineNodes += 1;
    } else if (entry.kind === RagDocumentKind.TIMELINE_NODE) {
      timelineNodes += 1;
    } else if (entry.kind === RagDocumentKind.LESSON) {
      lessons += 1;
    } else if (entry.kind === RagDocumentKind.BLOG) {
      blogs += 1;
    } else {
      articles += 1;
    }
  }

  return {
    articles,
    lessons,
    blogs,
    timelineNodes,
    total: entries.length,
  };
}

async function mergeIntoManifest(
  exportRoot: string,
  newEntries: RagManifestEntry[],
): Promise<{ previousTotal: number; nextTotal: number; addedCount: number }> {
  const manifestPath = path.join(exportRoot, MANIFEST_FILENAME);
  let existing: RagManifestDocument = {
    version: 1,
    exportedAt: new Date().toISOString(),
    includeDrafts: false,
    counts: { articles: 0, lessons: 0, blogs: 0, timelineNodes: 0, total: 0 },
    entries: [],
  };

  try {
    const raw = await fs.readFile(manifestPath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<RagManifestDocument>;
    if (!Array.isArray(parsed.entries)) {
      throw new Error(
        `Cấu trúc ${MANIFEST_FILENAME} không hợp lệ (thiếu mảng entries).`,
      );
    }
    existing = {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      exportedAt: parsed.exportedAt || new Date().toISOString(),
      includeDrafts: Boolean(parsed.includeDrafts),
      counts: parsed.counts ?? existing.counts,
      entries: parsed.entries,
    };
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') throw err;
  }

  const previousTotal = existing.entries.length;
  const mergedEntries = [...existing.entries];
  const indexById = new Map<string, number>();
  const indexByRelPath = new Map<string, number>();

  for (let i = 0; i < mergedEntries.length; i++) {
    const item = mergedEntries[i];
    if (item.sourceId) {
      indexById.set(`${item.sourceModel}:${item.sourceId}`, i);
    }
    if (item.relativePath) {
      indexByRelPath.set(item.relativePath.toLowerCase(), i);
    }
  }

  let addedCount = 0;
  for (const incoming of newEntries) {
    const idKey = `${incoming.sourceModel}:${incoming.sourceId}`;
    const relKey = incoming.relativePath.toLowerCase();
    const existingIdx = indexById.get(idKey) ?? indexByRelPath.get(relKey);
    if (existingIdx !== undefined) {
      mergedEntries[existingIdx] = incoming;
    } else {
      const nextIdx = mergedEntries.length;
      mergedEntries.push(incoming);
      indexById.set(idKey, nextIdx);
      indexByRelPath.set(relKey, nextIdx);
      addedCount += 1;
    }
  }

  const updated: RagManifestDocument = {
    ...existing,
    exportedAt: new Date().toISOString(),
    counts: recalculateManifestCounts(mergedEntries),
    entries: mergedEntries,
  };

  await fs.mkdir(exportRoot, { recursive: true });
  await fs.writeFile(
    manifestPath,
    `${JSON.stringify(updated, null, 2)}\n`,
    'utf8',
  );

  return {
    previousTotal,
    nextTotal: mergedEntries.length,
    addedCount,
  };
}

async function getFreshCloudContext(
  aiService: GoogleAiService,
): Promise<CloudContext> {
  const authCtx = await aiService.getCloudAccessContext();
  if (!authCtx) {
    throw new Error(
      'Chưa cấu hình Service Account Vertex AI hợp lệ trong backend/.env.',
    );
  }
  return {
    accessToken: authCtx.accessToken,
    projectId: authCtx.projectId,
    ragLocation: config.google_cloud_rag_location || DEFAULT_RAG_LOCATION,
  };
}

async function uploadSingleFileToGcs(
  aiService: GoogleAiService,
  bucket: string,
  absPath: string,
  gcsObjectKey: string,
): Promise<void> {
  const bytes = await fs.readFile(absPath);
  const uploadUrl = new URL(
    `/upload/storage/v1/b/${encodeURIComponent(bucket)}/o`,
    ['https', GCS_UPLOAD_HOST].join('://'),
  );
  uploadUrl.searchParams.set('uploadType', 'media');
  uploadUrl.searchParams.set('name', gcsObjectKey);

  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
    const ctx = await getFreshCloudContext(aiService);
    const res = await fetch(uploadUrl.toString(), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ctx.accessToken}`,
        'Content-Type': 'text/markdown; charset=utf-8',
      },
      body: bytes,
    });

    if (res.ok) return;

    const errText = await res.text();
    if (isRetryableStatus(res.status) && attempt < MAX_RETRY_ATTEMPTS) {
      const waitMs = UPLOAD_RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
      console.warn(
        `   ⚠️ Retry upload (${attempt}/${MAX_RETRY_ATTEMPTS}) cho ${gcsObjectKey} sau ${waitMs}ms (HTTP ${res.status})`,
      );
      await sleep(waitMs);
      continue;
    }

    throw new Error(
      `Upload GCS thất bại (${gcsObjectKey}): HTTP ${res.status} ${errText}`,
    );
  }
}

async function uploadArtifactsThrottled(
  aiService: GoogleAiService,
  bucket: string,
  exportRoot: string,
  artifacts: RagExportArtifact[],
): Promise<string[]> {
  const uploadedUris: string[] = new Array(artifacts.length);
  let cursor = 0;
  let completed = 0;

  const worker = async () => {
    while (cursor < artifacts.length) {
      const idx = cursor++;
      const artifact = artifacts[idx];
      const absPath = path.join(exportRoot, artifact.relativePath);
      const gcsObjectKey = `${GCS_HISGO_PREFIX}${artifact.relativePath}`;
      await uploadSingleFileToGcs(aiService, bucket, absPath, gcsObjectKey);
      uploadedUris[idx] = `gs://${bucket}/${gcsObjectKey}`;
      completed += 1;
      if (completed % 10 === 0 || completed === artifacts.length) {
        console.log(`   ☁️ Đã upload GCS: ${completed}/${artifacts.length}`);
      }
      if (cursor < artifacts.length) {
        await sleep(UPLOAD_FILE_DELAY_MS);
      }
    }
  };

  const workers = Array.from(
    { length: Math.min(UPLOAD_CONCURRENCY, artifacts.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return uploadedUris;
}

async function loadCheckpoint(
  checkpointPath: string,
  corpus: string,
  bucket: string,
  reset: boolean,
): Promise<SyncCheckpoint> {
  if (!reset) {
    try {
      const raw = await fs.readFile(checkpointPath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<SyncCheckpoint>;
      if (
        parsed.corpus === corpus &&
        parsed.bucket === bucket &&
        Array.isArray(parsed.importedUris)
      ) {
        return {
          version: 1,
          corpus,
          bucket,
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          importedUris: parsed.importedUris,
          batches: Array.isArray(parsed.batches) ? parsed.batches : [],
        };
      }
    } catch (err: unknown) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'ENOENT') throw err;
    }
  }

  return {
    version: 1,
    corpus,
    bucket,
    updatedAt: new Date().toISOString(),
    importedUris: [],
    batches: [],
  };
}

async function saveCheckpoint(
  checkpointPath: string,
  checkpoint: SyncCheckpoint,
): Promise<void> {
  checkpoint.updatedAt = new Date().toISOString();
  await fs.mkdir(path.dirname(checkpointPath), { recursive: true });
  await fs.writeFile(
    checkpointPath,
    `${JSON.stringify(checkpoint, null, 2)}\n`,
    'utf8',
  );
}

async function pollOperation(
  aiService: GoogleAiService,
  operationName: string,
): Promise<Record<string, unknown>> {
  const cleanOp = operationName.replace(/^\/+/, '');
  for (let attempt = 1; attempt <= LRO_MAX_ATTEMPTS; attempt++) {
    const ctx = await getFreshCloudContext(aiService);
    const opUrl = `${resolveRagEndpointHost(ctx.ragLocation)}/${cleanOp}`;
    const res = await vertexJsonFetch<Record<string, unknown>>(
      opUrl,
      ctx.accessToken,
      'GET',
    );
    if (!res.ok || !res.data) {
      if (isRetryableStatus(res.status) && attempt < LRO_MAX_ATTEMPTS) {
        await sleep(LRO_POLL_INTERVAL_MS);
        continue;
      }
      throw new Error(
        `Không kiểm tra được LRO (${res.status}): ${res.rawError}`,
      );
    }
    if (res.data.done === true) {
      if (res.data.error) {
        throw new Error(`LRO lỗi: ${JSON.stringify(res.data.error)}`);
      }
      return res.data;
    }
    await sleep(LRO_POLL_INTERVAL_MS);
  }
  throw new Error(
    `Hết thời gian chờ LRO ${operationName} (${LRO_MAX_ATTEMPTS * (LRO_POLL_INTERVAL_MS / 1000)}s).`,
  );
}

async function submitImportBatchWithRetry(
  aiService: GoogleAiService,
  corpus: string,
  batchUris: string[],
  maxRpm: number,
  batchLabel: string,
): Promise<{ operationName: string }> {
  const payload = {
    import_rag_files_config: {
      gcs_source: { uris: batchUris },
      rag_file_transformation_config: {
        rag_file_chunking_config: {
          chunk_size: CHUNK_SIZE,
          chunk_overlap: CHUNK_OVERLAP,
        },
      },
      max_embedding_requests_per_min: maxRpm,
    },
  };

  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
    const ctx = await getFreshCloudContext(aiService);
    const importUrl = `${resolveRagEndpointHost(ctx.ragLocation)}/${corpus.replace(/^\/+/, '')}/ragFiles:import`;
    const res = await vertexJsonFetch<{ name?: string }>(
      importUrl,
      ctx.accessToken,
      'POST',
      payload,
    );

    if (res.ok && res.data?.name) {
      return { operationName: res.data.name };
    }

    if (isRetryableStatus(res.status) && attempt < MAX_RETRY_ATTEMPTS) {
      const waitMs = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
      console.warn(
        `   ⚠️ [${batchLabel}] HTTP ${res.status}, retry (${attempt}/${MAX_RETRY_ATTEMPTS}) sau ${waitMs / 1000}s...`,
      );
      await sleep(waitMs);
      continue;
    }

    throw new Error(
      `[${batchLabel}] ragFiles:import thất bại HTTP ${res.status}: ${res.rawError}`,
    );
  }

  throw new Error(`[${batchLabel}] ragFiles:import vượt quá số lần retry.`);
}

function extractFailedUrisFromOp(
  doneOp: Record<string, unknown>,
  batchUris: string[],
): {
  failedUris: Set<string>;
  hasQuotaError: boolean;
  failureMessages: string[];
} {
  const failedUris = new Set<string>();
  const failureMessages: string[] = [];
  let hasQuotaError = false;

  const metadata = doneOp.metadata as
    | {
        genericMetadata?: {
          partialFailures?: Array<{ code?: number; message?: string }>;
        };
      }
    | undefined;
  const partialFailures = metadata?.genericMetadata?.partialFailures;
  if (!Array.isArray(partialFailures)) {
    return { failedUris, hasQuotaError, failureMessages };
  }

  const batchSet = new Set(batchUris);
  for (const pf of partialFailures) {
    const msg = typeof pf.message === 'string' ? pf.message : '';
    if (msg) failureMessages.push(msg);
    if (pf.code === 8 || /429|quota exceeded/i.test(msg)) {
      hasQuotaError = true;
    }
    const matches = msg.match(/gs:\/\/[^\s"']+/g) ?? [];
    for (const rawUri of matches) {
      const cleaned = rawUri.replace(/[.,;)]+$/, '');
      if (batchSet.has(cleaned)) {
        failedUris.add(cleaned);
      }
    }
  }

  return { failedUris, hasQuotaError, failureMessages };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function runSmokeTests(
  aiService: GoogleAiService,
  corpus: string,
): Promise<void> {
  console.log('\n🔍 Chạy kiểm tra truy hồi (:retrieveContexts)...');
  for (const query of SMOKE_TEST_QUERIES) {
    const ctx = await getFreshCloudContext(aiService);
    const retrieveUrl = `${resolveRagEndpointHost(ctx.ragLocation)}/projects/${encodeURIComponent(ctx.projectId)}/locations/${encodeURIComponent(ctx.ragLocation)}:retrieveContexts`;
    const res = await vertexJsonFetch<{
      contexts?: {
        contexts?: Array<{
          sourceUri?: string;
          distance?: number;
          text?: string;
        }>;
      };
    }>(retrieveUrl, ctx.accessToken, 'POST', {
      vertexRagStore: { ragResources: [{ ragCorpus: corpus }] },
      query: { text: query },
    });

    if (!res.ok) {
      console.warn(`   ⚠️ Query "${query}" lỗi HTTP ${res.status}: ${res.rawError}`);
      continue;
    }

    const hits = res.data?.contexts?.contexts ?? [];
    console.log(`   • Query: "${query}" (${hits.length} chunks)`);
    hits.slice(0, 3).forEach((hit, idx) => {
      const dist =
        typeof hit.distance === 'number' ? hit.distance.toFixed(4) : '?';
      console.log(`     ${idx + 1}. [dist=${dist}] ${hit.sourceUri || 'unknown'}`);
    });
  }
}

async function main(): Promise<void> {
  const options = parseCliOptions(process.argv.slice(2));
  const backendRoot = process.cwd();
  const exportRoot = path.resolve(backendRoot, 'rag-export');

  const bucket = (config.google_cloud_rag_bucket || '').trim();
  const corpus = (config.google_cloud_rag_corpus || '').trim();

  if (!options.dryRun && (!bucket || !corpus)) {
    throw new Error(
      'Thiếu GOOGLE_CLOUD_RAG_BUCKET hoặc GOOGLE_CLOUD_RAG_CORPUS trong backend/.env.',
    );
  }

  console.log('1) Đọc danh sách 40 flagship slugs từ verified-images.json...');
  const slugs = await loadFlagshipSlugs(backendRoot);
  console.log(`   ✅ Đã tải ${slugs.length} slugs.`);

  console.log('2) Truy vấn 40 bài viết PUBLISHED từ PostgreSQL local...');
  const { categoriesById, articles } = await fetchFlagshipData(slugs);
  console.log(`   ✅ Đã tìm thấy ${articles.length}/40 bài PUBLISHED.`);

  console.log('3) Chuyển đổi Markdown & gộp vào hisgo-manifest.json...');
  const artifacts = articles.map((article) =>
    formatArticleMarkdown(article, categoriesById),
  );
  const totalBytes = await writeMarkdownArtifacts(exportRoot, artifacts);
  const manifestResult = await mergeIntoManifest(
    exportRoot,
    artifacts.map((a) => a.manifestEntry),
  );
  console.log(
    `   ✅ Đã ghi ${artifacts.length} file .md (${(totalBytes / 1024).toFixed(1)} KB).`,
  );
  console.log(
    `   ✅ Manifest: ${manifestResult.previousTotal} -> ${manifestResult.nextTotal} entries (+${manifestResult.addedCount} mới).`,
  );

  const displayBucket = bucket || '<GOOGLE_CLOUD_RAG_BUCKET>';
  const allUris = artifacts.map(
    (a) => `gs://${displayBucket}/${GCS_HISGO_PREFIX}${a.relativePath}`,
  );

  if (options.dryRun) {
    console.log('\n🧪 [DRY-RUN] Danh sách 40 GCS URIs sẽ đồng bộ:');
    allUris.forEach((uri, idx) => console.log(`   ${idx + 1}. ${uri}`));
    console.log(
      `\n🧪 [DRY-RUN] Hoàn tất! Số lô dự kiến: ${Math.ceil(allUris.length / options.batchSize)} lô (batchSize=${options.batchSize}, delayMs=${options.delayMs}, maxRpm=${options.maxRpm}).`,
    );
    return;
  }

  const aiService = new GoogleAiService();

  let uploadedUris: string[];
  if (options.skipUpload) {
    console.log(
      `\n4) Bỏ qua upload GCS (--skip-upload), dùng lại ${allUris.length} GCS URIs.`,
    );
    uploadedUris = allUris;
  } else {
    console.log(
      `\n4) Upload ${artifacts.length} file lên gs://${bucket}/${GCS_HISGO_PREFIX}... (concurrency=${UPLOAD_CONCURRENCY}, delay=${UPLOAD_FILE_DELAY_MS}ms)`,
    );
    uploadedUris = await uploadArtifactsThrottled(
      aiService,
      bucket,
      exportRoot,
      artifacts,
    );
    console.log(
      `   ✅ Upload hoàn tất ${uploadedUris.length}/${artifacts.length} file.`,
    );
  }

  const checkpoint = await loadCheckpoint(
    options.checkpointPath,
    corpus,
    bucket,
    options.resetCheckpoint,
  );
  const alreadyImported = new Set(checkpoint.importedUris);
  const pendingUris = uploadedUris.filter((uri) => !alreadyImported.has(uri));

  console.log(
    `\n5) Import vào Vertex AI RAG Corpus (${corpus}): ${pendingUris.length} file cần nạp (${alreadyImported.size} đã nạp từ checkpoint).`,
  );

  if (pendingUris.length > 0) {
    const batches = chunkArray(pendingUris, options.batchSize);
    let totalImported = 0;
    let totalFailed = 0;
    let totalSkipped = 0;

    for (let i = 0; i < batches.length; i++) {
      const batchLabel = `Batch ${i + 1}/${batches.length}`;
      let remainingUris = [...batches[i]];
      let batchImported = 0;
      let batchSkipped = 0;
      let batchFailed = 0;

      for (let lroAttempt = 0; lroAttempt <= MAX_LRO_RETRY_ATTEMPTS; lroAttempt++) {
        const attemptSuffix =
          lroAttempt > 0 ? ` (retry ${lroAttempt}/${MAX_LRO_RETRY_ATTEMPTS})` : '';
        console.log(
          `\n📥 [${batchLabel}${attemptSuffix}] Gửi ${remainingUris.length} file (maxRpm=${options.maxRpm}, chunk=${CHUNK_SIZE}/${CHUNK_OVERLAP})...`,
        );
        remainingUris.forEach((uri) => console.log(`      - ${uri}`));

        const { operationName } = await submitImportBatchWithRetry(
          aiService,
          corpus,
          remainingUris,
          options.maxRpm,
          `${batchLabel}${attemptSuffix}`,
        );
        console.log(`   ⏳ [${batchLabel}${attemptSuffix}] LRO: ${operationName}`);

        const doneOp = await pollOperation(aiService, operationName);
        const resp = (doneOp.response ?? {}) as ImportOperationResponse;
        const importedCount = toCount(resp.importedRagFilesCount);
        const failedCount = toCount(resp.failedRagFilesCount);
        const skippedCount = toCount(resp.skippedRagFilesCount);
        const { failedUris, hasQuotaError, failureMessages } =
          extractFailedUrisFromOp(doneOp, remainingUris);

        batchImported += importedCount;
        batchSkipped += skippedCount;
        batchFailed = failedCount;

        console.log(
          `   ✅ [${batchLabel}${attemptSuffix}] Xong: imported=${importedCount}, failed=${failedCount}, skipped=${skippedCount}`,
        );

        let nextRemaining: string[] = [];
        if (failedCount === 0) {
          for (const uri of remainingUris) {
            alreadyImported.add(uri);
          }
          checkpoint.importedUris = Array.from(alreadyImported);
        } else if (failedUris.size === failedCount) {
          for (const uri of remainingUris) {
            if (!failedUris.has(uri)) {
              alreadyImported.add(uri);
            }
          }
          checkpoint.importedUris = Array.from(alreadyImported);
          nextRemaining = remainingUris.filter((uri) => failedUris.has(uri));
        } else {
          nextRemaining = [...remainingUris];
        }

        if (failedCount > 0) {
          console.warn(
            `   ⚠️ [${batchLabel}${attemptSuffix}] partialFailures (${failureMessages.length}): ${failureMessages.join(' | ') || JSON.stringify(resp)}`,
          );
        }

        checkpoint.batches.push({
          batchIndex: i + 1,
          uris: remainingUris,
          operationName,
          importedCount,
          failedCount,
          skippedCount,
          finishedAt: new Date().toISOString(),
          ...(failedCount > 0 ? { rawResponse: { resp, failureMessages } } : {}),
        });
        await saveCheckpoint(options.checkpointPath, checkpoint);

        if (failedCount === 0) {
          remainingUris = [];
          break;
        }

        if (hasQuotaError && lroAttempt < MAX_LRO_RETRY_ATTEMPTS) {
          const waitMs =
            LRO_RETRY_DELAYS_MS[lroAttempt] ??
            LRO_RETRY_DELAYS_MS[LRO_RETRY_DELAYS_MS.length - 1];
          remainingUris = nextRemaining;
          console.log(
            `   💤 [${batchLabel}] Gặp lỗi 429 quota, nghỉ ${waitMs / 1000}s trước khi thử lại ${remainingUris.length} file lỗi...`,
          );
          await sleep(waitMs);
          continue;
        }

        remainingUris = nextRemaining;
        break;
      }

      totalImported += batchImported;
      totalSkipped += batchSkipped;
      totalFailed += batchFailed;

      if (i < batches.length - 1) {
        console.log(
          `   💤 Nghỉ ${options.delayMs / 1000}s trước khi gửi lô tiếp theo...`,
        );
        await sleep(options.delayMs);
      }
    }

    console.log(
      `\n📊 Tổng kết import: imported=${totalImported}, failed=${totalFailed}, skipped=${totalSkipped} | checkpoint=${checkpoint.importedUris.length}/${uploadedUris.length} (${options.checkpointPath})`,
    );

    if (totalFailed > 0) {
      throw new Error(
        `Có ${totalFailed} file import thất bại. Vui lòng kiểm tra checkpoint và log trước khi tiếp tục.`,
      );
    }
  } else {
    console.log('   ℹ️ Toàn bộ 40 file đã được import trước đó theo checkpoint.');
  }

  await runSmokeTests(aiService, corpus);
  console.log('\n🎉 Hoàn tất đồng bộ tăng dần 40 bài flagship lên RAG!');
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error(
      '❌ Lỗi rag-sync-flagship-40:',
      err instanceof Error ? err.message : err,
    );
    process.exit(1);
  });
}
