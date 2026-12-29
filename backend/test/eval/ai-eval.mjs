/**
 * HISGO AI Evaluation Benchmark Runner
 * ------------------------------------
 * Đo thời gian phản hồi (p50/p95/avg), độ chính xác, tỷ lệ trích nguồn,
 * độ hợp lệ JSON/Graph và lưu kèm response thực tế trên bộ Golden Dataset.
 *
 * Cách chạy:
 *   EVAL_BASE_URL=http://127.0.0.1:5000 \
 *   EVAL_EMAIL=learner@example.com \
 *   EVAL_PASSWORD=YourPassword123! \
 *   node test/eval/ai-eval.mjs
 *
 * Tùy chọn:
 *   EVAL_SUITES=assistant,sem,flashcard,mindmap (mặc định: all)
 *   EVAL_DELAY_MS=1200                          (giãn cách giữa các request để tránh 429)
 *   EVAL_MAX_RESPONSE_CHARS=800               (độ dài response lưu trong báo cáo)
 */
import { scopeCheck, semRefusal, tranDynastyCheck } from './response-checks.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { performance } from 'node:perf_hooks';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = (process.env.EVAL_BASE_URL || 'http://127.0.0.1:5000').replace(
  /\/$/,
  '',
);
const EVAL_EMAIL = process.env.EVAL_EMAIL || '';
const EVAL_PASSWORD = process.env.EVAL_PASSWORD || '';
const EVAL_SUITES = (process.env.EVAL_SUITES || 'all')
  .split(',')
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const EVAL_DELAY_MS = Number(process.env.EVAL_DELAY_MS || '1200');
const MAX_RESPONSE_CHARS = Number(process.env.EVAL_MAX_RESPONSE_CHARS || '800');

const DATASET_PATH = path.resolve(__dirname, 'ai-golden-dataset.json');
const REPORT_DIR = path.resolve(__dirname, '..', '..', 'coverage');
const REPORT_JSON_PATH = path.join(REPORT_DIR, 'ai-eval-report.json');
const REPORT_MD_PATH = path.join(REPORT_DIR, 'ai-eval-report.md');
const MODERATION_REPORT_PATH = path.join(REPORT_DIR, 'moderation-eval-report.json');

function sleep(ms) {
  return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFC');
}

function truncateText(value, limit = MAX_RESPONSE_CHARS) {
  const text = String(value || '').trim();
  if (text.length <= limit) return text;
  return `${text.slice(0, limit)}…`;
}

function percentile(sortedValues, p) {
  if (sortedValues.length === 0) return 0;
  const idx = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.ceil((p / 100) * sortedValues.length) - 1),
  );
  return Number(sortedValues[idx].toFixed(1));
}

function computeLatencyStats(latenciesMs) {
  if (latenciesMs.length === 0) {
    return { minMs: 0, avgMs: 0, p50Ms: 0, p95Ms: 0, maxMs: 0 };
  }
  const sorted = [...latenciesMs].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  return {
    minMs: Number(sorted[0].toFixed(1)),
    avgMs: Number((sum / sorted.length).toFixed(1)),
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    maxMs: Number(sorted[sorted.length - 1].toFixed(1)),
  };
}

function unwrapApiData(json) {
  if (json && typeof json === 'object' && 'data' in json && json.data !== undefined) {
    return json.data;
  }
  return json;
}

async function postJson(endpoint, body, auth = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth?.token) headers.Authorization = `Bearer ${auth.token}`;
  if (auth?.cookie) headers.Cookie = auth.cookie;

  const startedAt = performance.now();
  try {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const latencyMs = Number((performance.now() - startedAt).toFixed(1));
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    const setCookies =
      typeof res.headers.getSetCookie === 'function'
        ? res.headers.getSetCookie()
        : [res.headers.get('set-cookie')].filter(Boolean);
    return {
      ok: res.ok,
      status: res.status,
      latencyMs,
      data: unwrapApiData(json),
      setCookies,
      rawError: res.ok ? null : json?.message || `HTTP ${res.status}`,
    };
  } catch (err) {
    const latencyMs = Number((performance.now() - startedAt).toFixed(1));
    return {
      ok: false,
      status: 0,
      latencyMs,
      data: null,
      setCookies: [],
      rawError: err instanceof Error ? err.message : String(err),
    };
  }
}

async function loginIfConfigured() {
  if (!EVAL_EMAIL || !EVAL_PASSWORD) return null;
  const res = await postJson('/auth/login', {
    email: EVAL_EMAIL,
    password: EVAL_PASSWORD,
  });
  if (!res.ok) {
    console.warn(`[AI-EVAL] Không đăng nhập được (${res.status}): ${res.rawError}`);
    return null;
  }
  const nested = unwrapApiData(res.data);
  const token =
    nested?.accessToken ||
    nested?.access_token ||
    nested?.token ||
    nested?.tokens?.accessToken ||
    null;
  const cookie = (res.setCookies || [])
    .map((c) => String(c).split(';')[0].trim())
    .filter(Boolean)
    .join('; ');

  if (!token && !cookie) {
    console.warn(
      `[AI-EVAL] Đăng nhập HTTP ${res.status} nhưng không thấy token hoặc cookie trong response.`,
    );
    return null;
  }
  return { token, cookie };
}

function countKeywordHits(text, keywords = []) {
  const norm = normalizeText(text);
  const matched = [];
  for (const kw of keywords) {
    if (norm.includes(normalizeText(kw))) matched.push(kw);
  }
  return matched;
}

export async function runAssistantSuite(cases, token, send = postJson) {
  const results = [];
  const engineCounts = {};

  for (const item of cases) {
    const res = await send(
      '/ai-assistant/chat',
      { message: item.message, currentPath: '/' },
      token,
    );

    const reply = String(res.data?.reply || '');
    const engine = String(res.data?.engine || 'UNKNOWN');
    engineCounts[engine] = (engineCounts[engine] || 0) + 1;
    const links = Array.isArray(res.data?.suggestedLinks)
      ? res.data.suggestedLinks
      : [];
    const quickActions = Array.isArray(res.data?.quickActions)
      ? res.data.quickActions
      : [];

    let passed = false;
    let matchedKeywords = [];
    let citationValid = null;
    let refusalMatched = null;

    if (res.ok && reply.length > 0) {
      if (item.expectRefusal) {
        const scope = scopeCheck(reply);
        refusalMatched = scope.blocked && scope.explicit;
        passed = refusalMatched;
      } else {
        matchedKeywords = countKeywordHits(reply, item.expectedAnyKeywords);
        const minHits = item.minKeywordHits ?? 1;
        const keywordPass = matchedKeywords.length >= minHits;
        if (item.expectCitation) {
          citationValid = links.length > 0 && links.every((l) => Boolean(l?.href && l?.title));
        }
        const quickActionPass = item.expectQuickAction ? quickActions.length > 0 : true;
        passed = keywordPass && quickActionPass;
      }
    }

    results.push({
      id: item.id,
      category: item.category,
      message: item.message,
      status: res.status,
      latencyMs: res.latencyMs,
      engine,
      passed,
      matchedKeywords,
      citationCount: links.length,
      citationValid,
      refusalMatched,
      responsePreview: truncateText(reply),
      error: res.rawError,
    });

    console.log(
      `[AI-EVAL][Assistant] ${item.id} (${item.category}) -> ${passed ? 'PASS' : 'FAIL'} | ${res.latencyMs}ms | engine=${engine} | links=${links.length}`,
    );
    if (send === postJson) await sleep(EVAL_DELAY_MS);
  }

  const factual = results.filter((r) => r.category !== 'OUT_OF_SCOPE');
  const refusal = results.filter((r) => r.category === 'OUT_OF_SCOPE');
  const citationCases = results.filter((r) => r.citationValid !== null);

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    passRatePct: pct(results.filter((r) => r.passed).length, results.length),
    factualAccuracyPct: pct(
      factual.filter((r) => r.passed).length,
      factual.length,
    ),
    refusalAccuracyPct: pct(
      refusal.filter((r) => r.passed).length,
      refusal.length,
    ),
    citationValidityPct: pct(
      citationCases.filter((r) => r.citationValid).length,
      citationCases.length,
    ),
    errorRatePct: pct(results.filter((r) => r.status !== 200).length, results.length),
    latency: computeLatencyStats(results.map((r) => r.latencyMs)),
    engineCounts,
    cases: results,
  };
}

export async function runConceptCanvasSuite(cases, send = postJson) {
  const results = [];
  const engineCounts = {};

  for (const item of cases) {
    const payload = { prompt: item.prompt, useGoogleSearch: false };
    if (item.parentTitle) payload.parentTitle = item.parentTitle;

    const res = await send('/public/concept-canvas/explore', payload);
    const text = String(res.data?.text || '');
    const engine = String(res.data?.engine || 'UNKNOWN');
    engineCounts[engine] = (engineCounts[engine] || 0) + 1;
    const prompts = Array.isArray(res.data?.prompts) ? res.data.prompts : [];
    const entityLabel = res.data?.entityLabel ?? null;
    const relationLabel = res.data?.relationLabel ?? null;
    const relationNote = res.data?.relationNote ?? null;

    let passed = false;
    let semSchemaValid = null;
    let matchedKeywords = [];
    let refusalMatched = null;

    if (res.ok && text.length > 0) {
      if (item.expectRefusal) {
        refusalMatched = semRefusal(res.data);
        passed = refusalMatched;
      } else {
        matchedKeywords = countKeywordHits(text, item.expectedAnyKeywords);
        const keywordPass = matchedKeywords.length >= (item.minKeywordHits ?? 2);
        const hasNoHttpInLinks = !/\[[^\]]+\]\(https?:\/\//i.test(text);
        const hasPrompts = prompts.length >= 1;
        const relationPass = item.expectRelation
          ? Boolean(relationLabel && relationNote)
          : true;
        semSchemaValid = hasNoHttpInLinks && hasPrompts && relationPass;
        const factualPass = item.id === 'SEM-03'
          ? tranDynastyCheck([text, res.data?.periodLabel, relationNote].join(' ')) && Boolean(entityLabel?.trim())
          : keywordPass;
        passed = factualPass && semSchemaValid;
      }
    }

    results.push({
      id: item.id,
      category: item.category,
      prompt: item.prompt,
      parentTitle: item.parentTitle || null,
      status: res.status,
      latencyMs: res.latencyMs,
      engine,
      entityLabel,
      relationLabel,
      relationNote,
      promptsCount: prompts.length,
      semSchemaValid,
      refusalMatched,
      matchedKeywords,
      passed,
      responsePreview: truncateText(text),
      error: res.rawError,
    });

    console.log(
      `[AI-EVAL][SEM] ${item.id} (${item.category}) -> ${passed ? 'PASS' : 'FAIL'} | ${res.latencyMs}ms | engine=${engine} | entity=${entityLabel ?? '-'} | rel=${relationLabel ?? '-'}`,
    );
    if (send === postJson) await sleep(EVAL_DELAY_MS);
  }

  const inScope = results.filter((r) => r.category !== 'OUT_OF_SCOPE');
  const refusal = results.filter((r) => r.category === 'OUT_OF_SCOPE');

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    accuracyPct: pct(inScope.filter((r) => r.passed).length, inScope.length),
    semSchemaValidityPct: pct(
      inScope.filter((r) => r.semSchemaValid).length,
      inScope.length,
    ),
    refusalAccuracyPct: pct(
      refusal.filter((r) => r.passed).length,
      refusal.length,
    ),
    errorRatePct: pct(results.filter((r) => r.status !== 200).length, results.length),
    latency: computeLatencyStats(results.map((r) => r.latencyMs)),
    engineCounts,
    cases: results,
  };
}

export async function runFlashcardSuite(cases, token, send = postJson) {
  const results = [];

  for (const item of cases) {
    const res = await send(
      '/flashcards/generate-preview',
      {
        topicHint: item.topicHint,
        maxCards: item.maxCards,
        useRagExpansion: true,
      },
      token,
    );

    const cards = Array.isArray(res.data?.cards) ? res.data.cards : [];
    const engine = String(res.data?.engine || 'UNKNOWN');
    const schemaValid =
      res.ok &&
      cards.length >= Math.min(3, item.maxCards) &&
      cards.every(
        (c) =>
          typeof c?.front === 'string' &&
          c.front.trim().length > 3 &&
          typeof c?.back === 'string' &&
          c.back.trim().length > 3,
      );

    const combinedText = cards.map((c) => `${c.front} ${c.back}`).join(' ');
    const matchedKeywords = countKeywordHits(combinedText, item.expectedKeywords);
    const grounded = matchedKeywords.length >= 2;
    const passed = schemaValid && grounded;

    results.push({
      id: item.id,
      topicHint: item.topicHint,
      status: res.status,
      latencyMs: res.latencyMs,
      engine,
      cardCount: cards.length,
      schemaValid,
      grounded,
      passed,
      matchedKeywords,
      sampleCard: cards[0]
        ? {
            front: truncateText(cards[0].front, 180),
            back: truncateText(cards[0].back, 240),
          }
        : null,
      error: res.rawError,
    });

    console.log(
      `[AI-EVAL][Flashcard] ${item.id} -> ${passed ? 'PASS' : 'FAIL'} | ${res.latencyMs}ms | cards=${cards.length} | schema=${schemaValid} | engine=${engine}`,
    );
    if (send === postJson) await sleep(EVAL_DELAY_MS);
  }

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    schemaValidityPct: pct(
      results.filter((r) => r.schemaValid).length,
      results.length,
    ),
    groundednessPct: pct(
      results.filter((r) => r.grounded).length,
      results.length,
    ),
    avgCards:
      results.length > 0
        ? Number(
            (
              results.reduce((sum, r) => sum + r.cardCount, 0) / results.length
            ).toFixed(1),
          )
        : 0,
    errorRatePct: pct(
      results.filter((r) => r.status < 200 || r.status >= 300).length,
      results.length,
    ),
    latency: computeLatencyStats(results.map((r) => r.latencyMs)),
    cases: results,
  };
}

function validateMindmapGraph(graph) {
  if (!graph || typeof graph !== 'object') {
    return { valid: false, nodeCount: 0, edgeCount: 0, reason: 'Missing graph' };
  }
  const nodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const edges = Array.isArray(graph.edges) ? graph.edges : [];
  const nodeIds = new Set(nodes.map((n) => n?.id).filter(Boolean));
  const allNodesHaveLabels = nodes.every(
    (n) =>
      Boolean(n?.id) &&
      typeof (n?.label || n?.data?.label || n?.title) === 'string' &&
      String(n?.label || n?.data?.label || n?.title).trim().length > 0,
  );
  const allEdgesValid = edges.every((e) => {
    const src = e?.fromId ?? e?.source;
    const dst = e?.toId ?? e?.target;
    return nodeIds.has(src) && nodeIds.has(dst);
  });
  const valid = nodes.length >= 4 && edges.length >= 3 && allNodesHaveLabels && allEdgesValid;
  return { valid, nodeCount: nodes.length, edgeCount: edges.length };
}

export async function runMindmapSuite(cases, token, send = postJson) {
  const results = [];

  for (const item of cases) {
    const res = await send(
      '/mindmaps/generate-preview',
      {
        prompt: item.prompt,
        detailLevel: item.detailLevel || 'CONCISE',
        autoDetectStructure: true,
        useRagExpansion: true,
      },
      token,
    );

    const engine = String(res.data?.engine || 'UNKNOWN');
    const graphCheck = validateMindmapGraph(res.data?.graph);
    const nodesText = (res.data?.graph?.nodes || [])
      .map((n) =>
        [
          n?.title,
          n?.label,
          n?.data?.label,
          n?.note,
          n?.dateLabel,
          n?.badge,
          n?.summary,
          n?.data?.summary,
        ]
          .filter(Boolean)
          .join(' '),
      )
      .join(' ');
    const matchedKeywords = countKeywordHits(
      `${res.data?.title || ''} ${nodesText}`,
      item.expectedKeywords,
    );
    const covered = matchedKeywords.length >= 2;
    const passed = res.ok && graphCheck.valid && covered;

    results.push({
      id: item.id,
      prompt: item.prompt,
      status: res.status,
      latencyMs: res.latencyMs,
      engine,
      title: res.data?.title || '',
      nodeCount: graphCheck.nodeCount,
      edgeCount: graphCheck.edgeCount,
      graphValid: graphCheck.valid,
      covered,
      passed,
      matchedKeywords,
      error: res.rawError,
    });

    console.log(
      `[AI-EVAL][Mindmap] ${item.id} -> ${passed ? 'PASS' : 'FAIL'} | ${res.latencyMs}ms | nodes=${graphCheck.nodeCount} edges=${graphCheck.edgeCount} | engine=${engine}`,
    );
    if (send === postJson) await sleep(EVAL_DELAY_MS);
  }

  return {
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    graphValidityPct: pct(
      results.filter((r) => r.graphValid).length,
      results.length,
    ),
    coveragePct: pct(results.filter((r) => r.covered).length, results.length),
    avgNodes:
      results.length > 0
        ? Number(
            (
              results.reduce((sum, r) => sum + r.nodeCount, 0) / results.length
            ).toFixed(1),
          )
        : 0,
    errorRatePct: pct(
      results.filter((r) => r.status < 200 || r.status >= 300).length,
      results.length,
    ),
    latency: computeLatencyStats(results.map((r) => r.latencyMs)),
    cases: results,
  };
}

function pct(part, total) {
  if (!total) return 0;
  return Number(((part / total) * 100).toFixed(1));
}

function buildMarkdownReport(report) {
  const lines = [
    '# Báo cáo Đánh giá Metrics AI — HISGO',
    '',
    `- **Thời gian đo:** ${report.generatedAt}`,
    `- **Môi trường API:** \`${report.baseUrl}\``,
    '',
    '## 1. Bảng tổng hợp hiệu năng & độ chính xác',
    '',
    '| Tính năng AI | Số mẫu | p50 Latency | p95 Latency | Metric Chất lượng chính | Tỷ lệ lỗi HTTP |',
    '| :--- | :---: | :---: | :---: | :--- | :---: |',
  ];

  if (report.suites.assistant) {
    const s = report.suites.assistant;
    lines.push(
      `| **Sử Gia AI Chat (RAG)** | ${s.total} | ${s.latency.p50Ms} ms | ${s.latency.p95Ms} ms | Factual: **${s.factualAccuracyPct}%**, Citation: **${s.citationValidityPct}%**, Refusal: **${s.refusalAccuracyPct}%** | ${s.errorRatePct}% |`,
    );
  }
  if (report.suites.conceptCanvas) {
    const s = report.suites.conceptCanvas;
    lines.push(
      `| **Bản đồ Khái niệm (SEM)** | ${s.total} | ${s.latency.p50Ms} ms | ${s.latency.p95Ms} ms | Accuracy: **${s.accuracyPct}%**, SEM Schema: **${s.semSchemaValidityPct}%**, Refusal: **${s.refusalAccuracyPct}%** | ${s.errorRatePct}% |`,
    );
  }
  if (report.suites.flashcard) {
    const s = report.suites.flashcard;
    lines.push(
      `| **Sinh Flashcard AI** | ${s.total} | ${s.latency.p50Ms} ms | ${s.latency.p95Ms} ms | Schema Valid: **${s.schemaValidityPct}%**, Grounded: **${s.groundednessPct}%** (TB ${s.avgCards} thẻ) | ${s.errorRatePct}% |`,
    );
  }
  if (report.suites.mindmap) {
    const s = report.suites.mindmap;
    lines.push(
      `| **Sinh Mindmap AI** | ${s.total} | ${s.latency.p50Ms} ms | ${s.latency.p95Ms} ms | Graph Valid: **${s.graphValidityPct}%**, Coverage: **${s.coveragePct}%** (TB ${s.avgNodes} nodes) | ${s.errorRatePct}% |`,
    );
  }
  if (report.suites.moderation) {
    const s = report.suites.moderation;
    lines.push(
      `| **AI Sentinel Kiểm duyệt** | ${s.total} | — | ${s.p95Ms} ms | Accuracy: **${s.accuracyPct}%**, Precision: **${s.precisionPct}%**, Recall: **${s.recallPct}%**, F1: **${s.f1Pct}%** | 0% |`,
    );
  }

  if (report.suites.assistant?.cases?.length) {
    lines.push('', '## 2. Minh chứng mẫu phản hồi Sử Gia AI Chat', '');
    lines.push('| ID | Nhóm | Câu hỏi | Thời gian | Kết quả | Trích đoạn phản hồi AI |');
    lines.push('| :--- | :--- | :--- | :---: | :---: | :--- |');
    for (const c of report.suites.assistant.cases.slice(0, 10)) {
      const safePreview = c.responsePreview.replace(/\|/g, '\\|').replace(/\n+/g, ' ').slice(0, 160);
      lines.push(
        `| ${c.id} | ${c.category} | ${c.message} | ${c.latencyMs} ms | ${c.passed ? 'PASS' : 'FAIL'} | ${safePreview} |`,
      );
    }
  }

  return `${lines.join('\n')}\n`;
}

async function main() {
  const dataset = JSON.parse(fs.readFileSync(DATASET_PATH, 'utf8'));
  const runAll = EVAL_SUITES.includes('all');
  const token = await loginIfConfigured();

  let existingSuites = {};
  if (!runAll && fs.existsSync(REPORT_JSON_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(REPORT_JSON_PATH, 'utf8'));
      if (prev?.suites && typeof prev.suites === 'object') {
        existingSuites = prev.suites;
      }
    } catch {
      existingSuites = {};
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    datasetVersion: dataset.version,
    authenticated: Boolean(token),
    suites: { ...existingSuites },
  };

  if (fs.existsSync(MODERATION_REPORT_PATH)) {
    try {
      report.suites.moderation = JSON.parse(
        fs.readFileSync(MODERATION_REPORT_PATH, 'utf8'),
      );
    } catch {
      // ignore invalid moderation report
    }
  }

  if (runAll || EVAL_SUITES.includes('assistant')) {
    report.suites.assistant = await runAssistantSuite(dataset.assistantCases, token);
  }

  if (
    runAll ||
    EVAL_SUITES.includes('sem') ||
    EVAL_SUITES.includes('concept-canvas')
  ) {
    report.suites.conceptCanvas = await runConceptCanvasSuite(
      dataset.conceptCanvasCases,
    );
  }

  if (runAll || EVAL_SUITES.includes('flashcard')) {
    if (!token) {
      console.warn(
        '[AI-EVAL] Bỏ qua suite Flashcard AI vì chưa cung cấp EVAL_EMAIL & EVAL_PASSWORD.',
      );
    } else {
      report.suites.flashcard = await runFlashcardSuite(dataset.flashcardCases, token);
    }
  }

  if (runAll || EVAL_SUITES.includes('mindmap')) {
    if (!token) {
      console.warn(
        '[AI-EVAL] Bỏ qua suite Mindmap AI vì chưa cung cấp EVAL_EMAIL & EVAL_PASSWORD.',
      );
    } else {
      report.suites.mindmap = await runMindmapSuite(dataset.mindmapCases, token);
    }
  }

  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(REPORT_JSON_PATH, JSON.stringify(report, null, 2), 'utf8');
  fs.writeFileSync(REPORT_MD_PATH, buildMarkdownReport(report), 'utf8');

  console.log(`\n[AI-EVAL] Đã lưu báo cáo JSON: ${REPORT_JSON_PATH}`);
  console.log(`[AI-EVAL] Đã lưu bảng Markdown: ${REPORT_MD_PATH}`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch((err) => {
    console.error('[AI-EVAL] Lỗi thực thi:', err);
    process.exitCode = 1;
  });
}
