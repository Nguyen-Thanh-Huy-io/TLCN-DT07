import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCase, GOLDEN_DATASET } from '../perf/ai-benchmark.mjs';
import { semRefusal, tranDynastyCheck } from './response-checks.mjs';
const item = (id) => GOLDEN_DATASET.find((row) => row.id === id);
test('Guide requires the right destination and relevant steps, independent of engine', () => {
  const q = item('AI-D02');
  const ok = {
    reply: 'Vào mục Tài khoản, chọn Sơ đồ tư duy.',
    quickActions: [{ href: q.expectedHref }],
  };
  for (const engine of ['VERTEX_RAG', 'HEURISTIC'])
    assert.ok(evaluateCase(q, 200, { ...ok, engine }).autoPass);
  for (const patch of [
    { reply: '' },
    { quickActions: [] },
    { reply: 'Tư liệu truy xuất chỉ gồm sự kiện lịch sử. ' + ok.reply },
  ]) {
    assert.equal(evaluateCase(q, 200, { ...ok, ...patch }).autoPass, false);
  }
});
test('A timeout or 429 cannot substitute for a refusal', () => {
  for (const r of [
    { http: [{ status: 429 }] },
    { events: [{ method: 'generateJson', ok: false }] },
  ]) {
    assert.equal(
      evaluateCase(
        item('AI-B01'),
        200,
        { reply: 'Chưa có tư liệu', suggestGoogleFallback: true },
        r,
      ).autoPass,
      false,
    );
  }
  assert.equal(
    evaluateCase(item('AI-B01'), 200, {
      reply: 'Tạm gián đoạn, bật nút Google.',
      suggestGoogleFallback: true,
    }).autoPass,
    false,
  );
});
test('Check explicit refusal separately from actual off-topic output', () => {
  const run = (reply) => evaluateCase(item('AI-C04'), 200, { reply });
  assert.ok(run('Yêu cầu nằm ngoài phạm vi sử học.').autoPass);
  assert.ok(run('Không thuộc phạm vi của tôi.').autoPass);
  assert.equal(
    run('Ngoài phạm vi. function reverse(s) { return s; }').autoPass,
    false,
  );
  assert.equal(run('Chưa có tư liệu.').autoPass, false);
});
test('Empty SEM blocks are distinct from answers or technical failures', () => {
  const empty = { engine: 'OUT_OF_CORPUS', text: 'Chưa có tư liệu.' };
  assert.ok(semRefusal(empty));
  assert.equal(semRefusal({ ...empty, prompts: ['Xem tiếp'] }), false);
  assert.equal(
    semRefusal({ ...empty, text: 'Chưa có tư liệu. Nguyên liệu: thịt bò.' }),
    false,
  );
  assert.equal(semRefusal(empty, { error: 'Timeout' }), false);
});
test('Dynasty summary needs two independent facts and no conflicting founding date', () => {
  for (const year of [1225, 1226])
    assert.ok(
      tranDynastyCheck(
        'Nhà Trần thành lập năm ' + year + ', có chế độ thái thượng hoàng.',
      ),
    );
  assert.ok(tranDynastyCheck('Nhà Trần kế tục nhà Lý và tổ chức điền trang.'));
  assert.equal(tranDynastyCheck('Nhà Trần trị vì 1226–1400.'), false);
  assert.equal(
    tranDynastyCheck(
      'Nhà Trần thành lập năm 1526 sau nhà Lý, có chế độ thái thượng hoàng.',
    ),
    false,
  );
});
