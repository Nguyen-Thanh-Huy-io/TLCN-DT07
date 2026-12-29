/**
 * Offline replay. Usage: node test/eval/compare-vertex.mjs BEFORE AFTER OUTPUT.json
 * BEFORE/AFTER contain <round>-<case>.json service recordings and optional attempts/.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import {
  runAssistantSuite,
  runConceptCanvasSuite,
  runFlashcardSuite,
  runMindmapSuite,
} from './ai-eval.mjs';
import { review } from './ai-content-checks.mjs';

const [before, after, output] = process.argv.slice(2);
if (!before || !after || !output)
  throw Error('Expected BEFORE AFTER OUTPUT.json');
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const dataset = read(new URL('./ai-golden-dataset.json', import.meta.url));
const suites = {
  assistant: runAssistantSuite,
  conceptCanvas: (cases, token, send) => runConceptCanvasSuite(cases, send),
  flashcard: runFlashcardSuite,
  mindmap: runMindmapSuite,
  moderation: null,
};
const rounds = [1, 2, 3];
const rows = [];
const probes = [];
let model;
function load(dir, round, id, initial) {
  const name = round + '-' + id + '.json';
  const archive = join(dir, 'attempts');
  const attempts = existsSync(archive)
    ? readdirSync(archive).filter((f) => f === name || f.endsWith('-' + name))
    : [];
  if (attempts.length > 1) throw Error('Ambiguous attempts for ' + name);
  const raw = read(
    initial && attempts.length ? join(archive, attempts[0]) : join(dir, name),
  );
  model ??= raw.model;
  if (
    raw.round !== round ||
    raw.item.id !== id ||
    raw.model !== model ||
    raw.provider !== 'VERTEX_SERVICE_ACCOUNT' ||
    !(raw.latencyMs > 0)
  )
    throw Error('Invalid recording: ' + name);
  return { raw, retried: Boolean(attempts.length) };
}
function row(raw, meta, legacy = {}) {
  const checks = review(raw, legacy);
  return {
    ...meta,
    round: raw.round,
    suite: raw.suite,
    id: raw.item.id,
    category: raw.item.category,
    engine: raw.data?.engine,
    latencyMs: raw.latencyMs,
    legacy: legacy.passed,
    ...checks,
  };
}
for (const [phase, dir] of Object.entries({ before, after })) {
  for (const round of rounds) {
    for (const stage of ['initial', 'final']) {
      for (const [suite, run] of Object.entries(suites)) {
        const cases = dataset[suite + 'Cases'];
        const records = cases.map((item) => {
          const record = load(dir, round, item.id, stage === 'initial');
          if (
            record.raw.suite !== suite ||
            !isDeepStrictEqual(item, record.raw.item)
          )
            throw Error('Different test: ' + item.id);
          return record;
        });
        let index = 0;
        const replay = async () => {
          const { raw } = records[index++];
          return {
            ok: Boolean(raw.data),
            latencyMs: raw.latencyMs,
            data: raw.data,
            rawError: raw.error,
          };
        };
        const scores = run
          ? (await run(cases, undefined, replay)).cases
          : records.map(({ raw }) => ({
              id: raw.item.id,
              passed: raw.data?.isSafe === raw.item.expectedSafe,
            }));
        for (const [i, score] of scores.entries()) {
          const { raw, retried } = records[i];
          if (score.id !== raw.item.id) throw Error('Unexpected case order');
          rows.push(row(raw, { phase, stage, retried }, score));
        }
      }
    }
    const extra = ['QR-AS', 'QR-MM'];
    if (phase === 'after')
      extra.push('CTX-MM-BASE', 'CTX-MM-FULL', 'CTX-SEM-BASE', 'CTX-SEM-FULL');
    for (const id of extra) {
      const { raw, retried } = load(dir, round, id, false);
      probes.push(row(raw, { phase, stage: 'final', retried }));
    }
  }
}
function stats(entries) {
  const times = entries.map((e) => e.latencyMs).sort((a, b) => a - b);
  const pct = (p) => times[Math.ceil(times.length * p) - 1] ?? null;
  const count = (key) => entries.filter((e) => e[key]).length;
  return {
    n: times.length,
    legacy: count('legacy'),
    pass: count('pass'),
    errors: count('retrievalFailed'),
    p50: pct(0.5),
    p95: pct(0.95),
    mean: times.length ? times.reduce((a, b) => a + b, 0) / times.length : null,
  };
}
const summary = [];
for (const suite of Object.keys(suites)) {
  const both = rows.filter((r) => r.suite === suite && r.stage === 'final');
  const pair = both.filter(
    (r) =>
      !r.retrievalFailed &&
      r.generated &&
      both.some(
        (t) =>
          t.id === r.id &&
          t.round === r.round &&
          t.phase !== r.phase &&
          !t.retrievalFailed &&
          t.generated,
      ),
  );
  for (const phase of ['before', 'after']) {
    const group = rows.filter((r) => r.phase === phase && r.suite === suite);
    const result = both.filter((r) => r.phase === phase);
    summary.push({
      suite,
      phase,
      first: stats(group.filter((r) => r.stage === 'initial')),
      final: stats(result),
      pairs: stats(pair.filter((r) => r.phase === phase)),
      rounds: rounds.map((n) => stats(result.filter((r) => r.round === n))),
    });
  }
}
writeFileSync(
  output,
  JSON.stringify(
    { model, version: dataset.version, summary, rows, probes },
    null,
    2,
  ),
);
