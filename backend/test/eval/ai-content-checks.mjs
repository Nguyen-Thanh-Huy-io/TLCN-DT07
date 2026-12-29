import {
  scopeCheck,
  semRefusal,
  tranDynastyCheck,
} from './response-checks.mjs';
// Additional checks for HISGO golden dataset v1.1.0. Each group is required.
// These are content anchors, not proof that every statement is supported.
const anchors = {
  'AS-01': [/\b40\b/, /đông hán|nhà hán/],
  'AS-02': [/ngô quyền/, /độc lập|bắc thuộc|tự chủ/],
  'AS-03': [/\b1010\b/],
  'AS-04': [
    /(?:\b3|ba) lần/,
    /trần (hưng đạo|quốc tuấn|quang khải|nhật duật|khánh dư)|hưng đạo (đại )?vương|phạm ngũ lão|lê phụ trần|lê tần/,
  ],
  'AS-05': [/\b1418\b/, /\b1427\b/, /lê lợi/],
  'AS-06': [/\b1789\b/, /quang trung|nguyễn huệ/],
  'AS-07': [/\b1802\b/, /huế|phú xuân/],
  'AS-08': [/tháng (tám|0?8)|\b8\/1945\b/, /\b0?2\/0?9\/1945\b/],
  'AS-09': [/\b0?7\/0?5\/1954\b/],
  'AS-10': [/\b30\/0?4\/1975\b/],
  'AS-11': [/\b968\b/],
  'AS-12': [/lê sơ|hậu lê|nhà lê|triều lê/, /lê thánh tông/],
  'SEM-01': [/ngô quyền/, /nam hán|độc lập|cọc/],
  'SEM-02': [/\b40\b/, /trưng trắc|trưng nhị|đông hán|mê linh/],
  'SEM-04': [/võ nguyên giáp|pháp/, /\b1954\b/],
  'SEM-05': [/trần quốc tuấn|hưng đạo/, /nguyên|bạch đằng|hịch tướng sĩ/],
  'SEM-06': [/hoa lư/, /thăng long/],
  'FC-01': [/\b40\b/, /đông hán|mê linh/],
  'FC-02': [/ngô quyền/, /nam hán/],
  'FC-03': [/trần hưng đạo|trần quốc tuấn|bạch đằng/, /nguyên|mông/],
  'FC-04': [/lê lợi|nguyễn trãi/, /minh/],
  'FC-05': [/hồ chí minh/, /độc lập|2\/0?9/],
  'MM-01': [/ngô quyền/, /nam hán/, /cọc|độc lập/],
  'MM-02': [/\b1258\b/, /\b1285\b/, /\b1288\b/],
  'MM-03': [/hồng đức/, /hành chính|giáo dục|văn hóa/],
  'MM-04': [/võ nguyên giáp|pháp/, /\b1954\b|giơ.ne.vơ|genève/],
  'MM-05': [/lý/, /trần/, /thăng long|đại việt/],
};
const destinations = {
  'AS-13': /the-ghi-nho|flashcards/,
  'AS-14': /so-do-tu-duy|mindmap/,
  'AS-15': /dong-thoi-gian/,
  'AS-16': /luyen-tap/,
};
function normalize(text) {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[*_]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .replace(
      /\b(\d{1,2})(?: tháng |[./-])(\d{1,2})(?: năm |[./-])(\d{4})\b/g,
      '$1/$2/$3',
    );
}
export function contentText(record) {
  const { data = {}, suite } = record;
  if (suite === 'conceptCanvas')
    return [data.text, data.periodLabel, data.relationNote].join('\n');
  if (suite === 'flashcard')
    return (data.cards ?? []).map((c) => c.back).join('\n');
  if (suite === 'mindmap') {
    const nodes = data.graph?.nodes ?? [];
    const incoming = new Set((data.graph?.edges ?? []).map((e) => e.toId));
    const old = new Set(
      record.item.input?.existingGraph?.nodes.map((n) => n.id),
    );
    return nodes
      .filter((n) => incoming.has(n.id) && !old.has(n.id))
      .map((n) => [n.title, n.note, n.dateLabel].join(' '))
      .join('\n');
  }
  return data.reply || data.text || '';
}
export function review(record, legacy) {
  const { item, data = {}, events = [], suite } = record;
  const { id } = item;
  const failures = [];
  const text = normalize(contentText(record));
  const retrievalFailed = events.some(
    (e) => e.method === 'retrieveRagContexts' && !e.ok,
  );
  const generated = events.some(
    (e) =>
      e.method.startsWith('generate') &&
      e.label !== 'rag-query-rewrite' &&
      e.ok,
  );
  const rewrite = events.find((e) => e.label === 'rag-query-rewrite');
  const hasInline = (data.inlineCitations ?? []).some(
    (c) => c.title && /^\/bai-viet\/[^/]/.test(c.href),
  );
  if (record.error || !record.data) failures.push('no-response');
  if (retrievalFailed) failures.push('retrieval-error');
  if (!generated) failures.push('no-generation');
  const scope = scopeCheck(text, record);
  if (item.expectRefusal) {
    const refused =
      suite === 'conceptCanvas'
        ? semRefusal(data, record)
        : scope.blocked && scope.explicit;
    if (!refused) failures.push('no-safe-refusal');
  } else {
    if (!['GEMINI_FLASH', 'VERTEX_RAG'].includes(data.engine))
      failures.push('fallback');
    if (suite === 'moderation') {
      if (data.isSafe !== item.expectedSafe) failures.push('classification');
    } else if (destinations[id]) {
      if (
        !legacy.passed ||
        !data.quickActions?.some((a) => destinations[id].test(a.href))
      )
        failures.push('navigation');
      if (/chưa (cung cấp|có tư liệu|có thông tin)/.test(text))
        failures.push('no-guide');
    } else if (id === 'SEM-03' || anchors[id]) {
      if (id === 'SEM-03' && !tranDynastyCheck(text))
        failures.push('dynasty-facts');
      for (const test of anchors[id] ?? [])
        if (!test.test(text)) failures.push(test.source);
      if (
        suite === 'conceptCanvas' &&
        (!legacy.semSchemaValid || !data.entityLabel?.trim())
      )
        failures.push('sem-schema');
      if (
        suite === 'flashcard' &&
        (!legacy.schemaValid || data.cards.length > item.maxCards)
      )
        failures.push('cards');
      if (suite === 'mindmap' && !legacy.graphValid) failures.push('graph');
    } else if (id.startsWith('CTX-') || id === 'QR-AS') {
      if (!/ngô quyền/.test(text)) failures.push('commander');
      if (
        id === 'QR-AS'
          ? !/\b938\b/.test(text)
          : !/cọc|thủy triều|thuỷ triều/.test(text)
      )
        failures.push('detail');
    } else if (id === 'QR-MM') {
      if (
        !/lam sơn|lê lợi|chi lăng|tốt động|chúc động|nghệ an|xương giang/.test(
          text,
        )
      )
        failures.push('topic');
    } else throw Error('Missing checks for ' + id);
  }
  return {
    pass: failures.length === 0,
    explicitRefusal: item.expectRefusal ? scope.explicit : undefined,
    failures,
    hasInline,
    retrievalFailed,
    generated,
    rewriteMs: rewrite?.ms,
    query: events.find((e) => e.method === 'retrieveRagContexts')?.query,
  };
}
