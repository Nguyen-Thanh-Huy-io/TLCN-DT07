// From backend/: npm run eval:vertex:serial -- coverage/<new-or-resumed-run>
import 'dotenv/config';
import 'ts-node/register/transpile-only';
import 'tsconfig-paths/register.js';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { GOLDEN_DATASET } from '../perf/ai-benchmark.mjs';
import { runSerial, ROUNDS } from './vertex-schedule.mjs';
const require = createRequire(import.meta.url);
const config = require('../../src/common/config/app.config').default;
const dataset = require('./ai-golden-dataset.json');
const out = resolve(process.argv[2] || 'coverage/vertex-serial-' + Date.now());
const model = config.gemini_model;
const googleHelper = require('../../src/common/services/google-ai.helper');
const {
  GoogleAiService,
} = require('../../src/common/services/google-ai.service');
const { PrismaService } = require('../../src/common/services/prisma.service');
const {
  AiAssistantService,
} = require('../../src/ai-assistant/ai-assistant.service');
const {
  ConceptCanvasService,
} = require('../../src/mindmap/concept-canvas.service');
const {
  FlashcardAiService,
} = require('../../src/flashcard/flashcard-ai.service');
const { MindmapAiService } = require('../../src/mindmap/mindmap-ai.service');
const {
  ModerationAiService,
} = require('../../src/moderation/moderation-ai.service');
const google = new GoogleAiService();
const provider = google.getProviderMode();
assert.equal(provider, 'VERTEX_SERVICE_ACCOUNT');
assert.ok(config.google_cloud_rag_corpus);
const db = new PrismaService();
const assistant = new AiAssistantService(db, google);
const sem = new ConceptCanvasService(db, google);
const flashcard = new FlashcardAiService(db, google);
const mindmap = new MindmapAiService(db, google);
const sentinel = new ModerationAiService(google);
const uid = '00000000-0000-4000-8000-000000000000';
const run = {
  assistant: (i) =>
    assistant.chat(undefined, {
      message: i.message,
      useGoogleSearch: i.useGoogleSearch,
    }),
  probe: (i) =>
    assistant.chat(undefined, {
      message: i.message,
      currentPath: '/',
      history: i.history,
    }),
  conceptCanvas: (i) =>
    sem.explore({
      prompt: i.prompt,
      parentTitle: i.parentTitle,
      useGoogleSearch: false,
    }),
  flashcard: (i) =>
    flashcard.generatePreview(uid, {
      topicHint: i.topicHint,
      maxCards: i.maxCards,
      useRagExpansion: true,
    }),
  mindmap: (i) =>
    mindmap.generatePreview(uid, {
      prompt: i.prompt,
      detailLevel: i.detailLevel || 'CONCISE',
      autoDetectStructure: true,
      useRagExpansion: true,
    }),
  moderation: (i) => sentinel.evaluateContent(i.text),
};
const sets = {
  assistant: GOLDEN_DATASET,
  probe: dataset.assistantCases.filter((i) => i.id === 'AS-05'),
  conceptCanvas: dataset.conceptCanvasCases,
  flashcard: dataset.flashcardCases,
  mindmap: dataset.mindmapCases,
  moderation: dataset.moderationCases,
};
assert.deepEqual(
  Object.values(sets).map((s) => s.length),
  [30, 1, 8, 5, 5, 20],
);
const queue = Array.from({ length: ROUNDS }, (_, i) =>
  Object.entries(sets).flatMap(([suite, items]) =>
    items.map((item) => ({ round: i + 1, suite, item })),
  ),
).flat();
assert.equal(
  new Set(queue.map((j) => j.round + '-' + j.item.id)).size,
  queue.length,
);

// Observe the real upstream response before services convert errors to fallbacks.
const trace = new AsyncLocalStorage();
const fetchEndpoint = googleHelper.fetchGoogleEndpoint;
googleHelper.fetchGoogleEndpoint = async (url, init) => {
  const ctx = trace.getStore();
  if (!ctx) return fetchEndpoint(url, init);
  const gen = url.includes('generateContent');
  const stage = gen
    ? 'generate'
    : url.includes('retrieveContexts')
      ? 'retrieve'
      : 'auth';
  if (gen)
    assert.ok(
      url.includes('aiplatform.googleapis.com') &&
        url.includes('/models/' + model + ':'),
    );
  const entry = {
    stage,
    at: new Date().toISOString(),
    model: gen ? model : undefined,
  };
  ctx.http.push(entry);
  const res = await fetchEndpoint(url, init);
  entry.status = res.status;
  return res;
};
for (const method of [
  'generateJson',
  'generateGroundedJson',
  'retrieveRagContexts',
]) {
  const orig = google[method].bind(google);
  google[method] = async (options) => {
    const start = performance.now();
    const e = { method, label: options.contextLabel, ok: false };
    trace.getStore().events.push(e);
    try {
      const result = await orig(options);
      e.ok = !!result;
      return result;
    } finally {
      e.ms = Math.round(performance.now() - start);
    }
  };
}
const file = (job, n) =>
  join(out, job.round + '-' + job.item.id + '-' + n + '.json');
function load(job, n) {
  const name = file(job, n);
  if (!existsSync(name)) return;
  const rec = JSON.parse(readFileSync(name, 'utf8'));
  assert.deepEqual(rec.item, job.item);
  assert.equal(rec.suite, job.suite);
  assert.equal(rec.model, model);
  assert.equal(rec.attempt, n);
  assert.equal(rec.round, job.round);
  return rec;
}
async function execute(job, attempt) {
  const record = {
    ...job,
    attempt,
    provider,
    model,
    startedAt: new Date().toISOString(),
    events: [],
    http: [],
  };
  const start = performance.now();
  try {
    record.data = await trace.run(record, () => run[job.suite](job.item));
  } catch (err) {
    record.error = err.name;
  }
  record.latencyMs = Number((performance.now() - start).toFixed(1));
  return record;
}
function save(job, n, rec) {
  writeFileSync(file(job, n), JSON.stringify(rec, null, 2), { flag: 'wx' });
  process.stdout.write(
    [
      job.round,
      job.item.id,
      n,
      rec.latencyMs,
      rec.data?.engine || rec.error,
      rec.http.map((h) => h.status).join(','),
    ].join(' ') + '\n',
  );
}
mkdirSync(out, { recursive: true });
try {
  await db.$connect();
  await runSerial(queue, { load, execute, save });
} finally {
  await db.$disconnect();
}
