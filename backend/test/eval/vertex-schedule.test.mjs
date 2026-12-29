import assert from 'node:assert/strict';
import test from 'node:test';
import { runSerial } from './vertex-schedule.mjs';
import { GOLDEN_DATASET } from '../perf/ai-benchmark.mjs';

function simulate(statuses, cached = new Map()) {
  const log = [];
  const jobs = Object.keys(statuses);
  return runSerial(jobs, {
    load: (j, n) => cached.get(j + n),
    wait: async (ms) => log.push(ms),
    execute: async (j, n) => {
      log.push(j + n);
      await Promise.resolve();
      return { http: [{ status: statuses[j][n - 1] }, { status: 200 }] };
    },
    save: (j, n, r) => cached.set(j + n, r),
  }).then(() => log);
}
test('One worker and a five-second pause across suites even after non-429 errors', async () => {
  assert.deepEqual(await simulate({ A: [500], B: [200], C: [200] }), [
    'A1',
    5000,
    'B1',
    5000,
    'C1',
  ]);
});
test('An upstream 429 is visible even when another call succeeds. Cap at three retries.', async () => {
  assert.deepEqual(await simulate({ A: [429, 429, 429, 429], B: [200] }), [
    'A1',
    15000,
    'A2',
    30000,
    'A3',
    60000,
    'A4',
    5000,
    'B1',
  ]);
});
test('Resume without repeating successful cases or dropping pending retries', async () => {
  const cache = new Map([
    ['A1', { http: [] }],
    ['B1', { http: [{ status: 429 }] }],
  ]);
  assert.deepEqual(await simulate({ A: [], B: [429, 200] }, cache), [
    15000,
    'B2',
  ]);
  assert.deepEqual(await simulate({ A: [], B: [] }, cache), []);
});
test('Original 30 KPI cases, including five Google cases; AS-05 is separate', () => {
  assert.equal(GOLDEN_DATASET.length, 30);
  assert.equal(GOLDEN_DATASET.filter((i) => i.useGoogleSearch).length, 5);
  assert.ok(!GOLDEN_DATASET.some((i) => i.id === 'AS-05'));
});
