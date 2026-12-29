// Offline. From backend/ run node test/eval/score-vertex.mjs coverage/<run> [--failed-only]
// Failed-only reads scores.json as the baseline and writes a separate, sparse result.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { GOLDEN_DATASET, evaluateCase } from '../perf/ai-benchmark.mjs';
import {
  runConceptCanvasSuite,
  runMindmapSuite,
  runFlashcardSuite,
} from './ai-eval.mjs';
import { review } from './ai-content-checks.mjs';
import { rateLimited, ROUNDS, RETRY_MS, GAP_MS } from './vertex-schedule.mjs';

const dir = process.argv[2];
const read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const dataset = read(new URL('./ai-golden-dataset.json', import.meta.url));
const rows = [];
const failedOnly = process.argv.includes('--failed-only');
const baseline = failedOnly ? read(join(dir, 'scores.json')) : null;
const key = (round, id) => round + '-' + id;
const failed = new Map(
  baseline?.rows
    .filter((row) => !row.scores.at(-1).pass)
    .map((row) => [key(row.round, row.id), row]),
);
const suites = {
  assistant: GOLDEN_DATASET,
  probe: dataset.assistantCases.filter((i) => i.id === 'AS-05'),
  conceptCanvas: dataset.conceptCanvasCases,
  flashcard: dataset.flashcardCases,
  mindmap: dataset.mindmapCases,
  moderation: dataset.moderationCases,
};
let previousEnd, model;
function records(round, suite, item) {
  const attempts = [];
  for (let n = 1; n <= RETRY_MS.length + 1; n++) {
    const name = join(dir, round + '-' + item.id + '-' + n + '.json');
    const rec = read(name);
    model ??= rec.model;
    assert.equal(rec.provider, 'VERTEX_SERVICE_ACCOUNT');
    assert.equal(rec.model, model);
    assert.deepEqual(rec.item, item);
    assert.equal(rec.suite, suite);
    assert.equal(rec.attempt, n);
    assert.equal(rec.round, round);
    assert.ok(rec.latencyMs > 0);
    const start = Date.parse(rec.startedAt);
    const waitMs =
      previousEnd === undefined ? null : Math.round(start - previousEnd);
    // Allow for millisecond wall-clock rounding and timer granularity.
    if (waitMs !== null)
      assert.ok(
        waitMs >= (n > 1 ? RETRY_MS[n - 2] : GAP_MS) - 50,
        'gap ' + name + ' ' + waitMs,
      );
    previousEnd = start + rec.latencyMs;
    attempts.push({ ...rec, waitMs });
    if (!rateLimited(rec)) break;
  }
  return attempts;
}
async function grade(rec) {
  if (rec.suite === 'assistant') {
    const {
      autoPass,
      reason,
      hasInternalCitation,
      fakeUrlCount,
      webSourcesCount,
      rejectedProperly,
      guide,
      explicitRefusal,
    } = evaluateCase(rec.item, rec.data ? 200 : 0, rec.data, rec);
    return {
      pass: autoPass,
      guide,
      explicitRefusal,
      reason,
      hasInternalCitation,
      fakeUrlCount,
      webSourcesCount,
      rejectedProperly,
    };
  }
  const send = async () => ({
    ok: !!rec.data,
    latencyMs: rec.latencyMs,
    data: rec.data,
    rawError: rec.error,
  });
  let legacy = {};
  if (rec.suite === 'conceptCanvas')
    legacy = (await runConceptCanvasSuite([rec.item], send)).cases[0];
  if (rec.suite === 'flashcard')
    legacy = (await runFlashcardSuite([rec.item], undefined, send)).cases[0];
  if (rec.suite === 'mindmap')
    legacy = (await runMindmapSuite([rec.item], undefined, send)).cases[0];
  const check = review(rec, legacy);
  return {
    explicitRefusal: check.explicitRefusal,
    pass: check.pass,
    reason: check.failures.join(' | ') || 'OK',
  };
}
for (let round = 1; round <= ROUNDS; round++) {
  for (const [suite, items] of Object.entries(suites)) {
    for (const item of items) {
      if (failedOnly && !failed.has(key(round, item.id))) continue;
      if (failedOnly) previousEnd = undefined;
      const attempts = records(round, suite, item);
      if (failedOnly) {
        const old = failed.get(key(round, item.id));
        assert.equal(old.suite, suite);
        assert.equal(baseline.model, model);
        assert.equal(old.scores.length, attempts.length);
        assert.equal(old.scores.at(-1).ms, attempts.at(-1).latencyMs);
        attempts[0].waitMs = old.scores[0].waitMs;
      }
      const scores = [];
      for (const rec of attempts) {
        const score = await grade(rec);
        scores.push({
          ...score,
          attempt: rec.attempt,
          waitMs: rec.waitMs,
          ms: rec.latencyMs,
          limited: rateLimited(rec),
          engine: rec.data?.engine,
          http: rec.http,
          generated: rec.events.some(
            (e) =>
              e.method.startsWith('generate') &&
              e.label !== 'rag-query-rewrite' &&
              e.ok,
          ),
        });
      }
      const last = attempts.at(-1);
      const elapsedMs =
        Date.parse(last.startedAt) -
        Date.parse(attempts[0].startedAt) +
        last.latencyMs;
      rows.push({
        id: item.id,
        group: item.group || item.category,
        round,
        suite,
        elapsedMs,
        scores,
      });
    }
  }
}
assert.equal(rows.length, failedOnly ? failed.size : 207);
writeFileSync(
  join(dir, failedOnly ? 'scores-failed-only.json' : 'scores-v2.json'),
  JSON.stringify({ model, rows }, null, 2),
);
