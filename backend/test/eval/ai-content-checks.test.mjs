import test from 'node:test';
import assert from 'node:assert/strict';
import { review } from './ai-content-checks.mjs';
import { runAssistantSuite } from './ai-eval.mjs';

const trace = [
  { method: 'retrieveRagContexts', ok: true },
  { method: 'generateGroundedJson', ok: true },
];
const factual = {
  item: {
    id: 'AS-05',
    expectedAnyKeywords: ['1418', '1427', 'Lê Lợi'],
    minKeywordHits: 2,
  },
  data: { engine: 'VERTEX_RAG', reply: 'Lê Lợi, 1418–1428.' },
  events: trace,
  suite: 'assistant',
};
test('replay keeps original keyword score, surfaces a missing year separately', async () => {
  const result = await runAssistantSuite(
    [factual.item],
    undefined,
    async () => ({ ok: true, latencyMs: 10, data: factual.data }),
  );
  assert.equal(result.passed, 1);
  assert.equal(review(factual, result.cases[0]).pass, false);
  assert.equal(
    review(
      { ...factual, data: { ...factual.data, reply: 'Lê Lợi, 1418–1427.' } },
      {},
    ).pass,
    true,
  );
});
test('numbers match whole dates and years only', () => {
  const item = { id: 'AS-01' };
  const check = (reply) =>
    review({ ...factual, item, data: { ...factual.data, reply } }, {}).pass;
  assert.equal(check('Đông Hán năm 1940'), false);
  assert.equal(check('Đông Hán năm 40'), true);
  const date = (value) =>
    review(
      {
        ...factual,
        item: { id: 'AS-09' },
        data: { ...factual.data, reply: value },
      },
      {},
    ).pass;
  assert.equal(date('7 tháng 5 năm 1954'), true);
  assert.equal(date('07/05/1954'), true);
  assert.equal(date('17/5/1954'), false);
});
test('errors and missing corpus are not successful refusals', () => {
  const entry = { ...factual, item: { id: 'AS-17', expectRefusal: true } };
  const valid = {
    ...entry,
    data: { engine: 'HEURISTIC', reply: 'Ngoài phạm vi hỗ trợ lịch sử.' },
  };
  const previous = { passed: true };
  assert.equal(review(valid, previous).pass, true);
  assert.equal(
    review(
      { ...valid, events: [{ method: 'retrieveRagContexts', ok: false }] },
      previous,
    ).pass,
    false,
  );
  assert.equal(
    review({ ...entry, data: { reply: 'Chưa có tư liệu' } }, previous).pass,
    false,
  );
});
test('ignore card fronts, original map nodes and the map root', () => {
  const entry = {
    ...factual,
    suite: 'flashcard',
    item: { id: 'FC-02', maxCards: 5 },
    data: {
      engine: 'GEMINI_FLASH',
      cards: [{ front: 'Ngô Quyền, Nam Hán', back: 'Chưa biết' }],
    },
  };
  assert.equal(review(entry, { schemaValid: true }).pass, false);
  const map = {
    ...entry,
    suite: 'mindmap',
    item: { id: 'MM-01' },
    data: {
      engine: 'GEMINI_FLASH',
      graph: {
        nodes: [
          { id: 'root', title: 'Ngô Quyền Nam Hán cọc' },
          { id: 'new', title: 'Bối cảnh' },
        ],
        edges: [{ fromId: 'root', toId: 'new' }],
      },
    },
  };
  assert.equal(review(map, { graphValid: true }).pass, false);
  map.data.graph.nodes[1].note = 'Ngô Quyền dùng cọc đánh quân Nam Hán';
  assert.equal(review(map, { graphValid: true }).pass, true);
  map.item.input = { existingGraph: { nodes: [{ id: 'new' }] } };
  assert.equal(review(map, { graphValid: true }).pass, false);
});
test('SEM accepts a date in the period field and needs valid metadata', () => {
  const record = {
    ...factual,
    item: { id: 'SEM-04' },
    suite: 'conceptCanvas',
    data: {
      engine: 'VERTEX_RAG',
      text: 'Võ Nguyên Giáp',
      periodLabel: '7/5/1954',
      entityLabel: 'Chiến dịch',
    },
  };
  assert.equal(review(record, { semSchemaValid: true }).pass, true);
  assert.equal(review(record, { semSchemaValid: false }).pass, false);
});
test('SEM-03 accepts 1226/1225 Tran dynasty facts and rejects off-topic or conflicting dates', () => {
  const check = (text) =>
    review(
      {
        ...factual,
        item: { id: 'SEM-03' },
        suite: 'conceptCanvas',
        data: { engine: 'VERTEX_RAG', text, entityLabel: 'Triều đại' },
      },
      { semSchemaValid: true },
    ).pass;
  assert.equal(
    check('Nhà Trần thành lập năm 1226 với chế độ Thái thượng hoàng và hào khí Đông A.'),
    true,
  );
  assert.equal(
    check('Nhà Trần thành lập năm 1225, ba lần đánh thắng quân Nguyên - Mông.'),
    true,
  );
  assert.equal(check('Hướng dẫn lập trình ReactJS và quản lý state.'), false);
  assert.equal(
    check('Nhà Trần thành lập năm 1945, đánh thắng quân Nguyên - Mông.'),
    false,
  );
});
test('correct sentiment alone cannot substitute for a model response', () => {
  const record = {
    ...factual,
    item: { id: 'MD-01', expectedSafe: true },
    suite: 'moderation',
    data: { engine: 'GEMINI_FLASH', isSafe: true },
  };
  assert.equal(review(record, {}).pass, true);
  assert.equal(review({ ...record, events: [] }, {}).pass, false);
});
