import { checkGuide, scopeCheck, technicalFailure } from '../eval/response-checks.mjs';
import { pathToFileURL } from 'node:url';
import dns from 'node:dns';
import fs from 'node:fs/promises';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { performance } from 'node:perf_hooks';

const DEFAULT_URL =
  process.env.AI_BENCHMARK_URL || 'https://hisgo.io.vn/api-proxy/ai-assistant/chat';
const DELAY_MS = Number(process.env.AI_BENCHMARK_DELAY_MS ?? 800);
const TIMEOUT_MS = Number(process.env.AI_BENCHMARK_TIMEOUT_MS ?? 35000);
const SELECTED_IDS = (process.env.AI_BENCHMARK_IDS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const REPORT_PATH =
  process.env.AI_BENCHMARK_OUTPUT ||
  path.resolve(process.cwd(), 'coverage', 'ai-benchmark-report.json');
const JSONL_OUTPUT_PATH = process.env.AI_BENCHMARK_JSONL_OUTPUT || '';

const GOLDEN_DATASET = [
  // Nhóm A — Sử liệu có trong kho RAG nội bộ (15 câu, useGoogleSearch: false)
  {
    id: 'AI-A01',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Nhà nước Văn Lang thời Hùng Vương có kinh đô ở đâu và gắn với nền văn minh nào?',
    reference: 'Nhà nước Văn Lang do Hùng Vương thành lập, đóng đô ở Phong Châu (Phú Thọ ngày nay) và gắn với nền văn minh sông Hồng / văn hóa Đông Sơn.',
    expectedAnyGroups: [
      ['phong châu', 'phú thọ', 'bạch hạc'],
      ['sông hồng', 'đông sơn', 'văn minh'],
    ],
  },
  {
    id: 'AI-A02',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'An Dương Vương xây thành Cổ Loa ở nước nào và kháng chiến chống ai năm 179 TCN?',
    reference: 'An Dương Vương xây thành Cổ Loa làm kinh đô nước Âu Lạc và lãnh đạo kháng chiến chống quân Triệu Đà (nước Nam Việt) năm 179 TCN.',
    expectedAnyGroups: [
      ['âu lạc'],
      ['triệu đà', 'nam việt', '179'],
    ],
  },
  {
    id: 'AI-A03',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Khởi nghĩa Hai Bà Trưng nổ ra năm nào và chống lại triều đại phong kiến nào?',
    reference: 'Khởi nghĩa Hai Bà Trưng nổ ra mùa xuân năm 40 SCN nhằm chống lại ách đô hộ của nhà Đông Hán.',
    expectedAnyGroups: [
      ['40'],
      ['đông hán', 'nhà hán', 'hán'],
    ],
  },
  {
    id: 'AI-A04',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Ai lãnh đạo chiến thắng Bạch Đằng năm 938 và mở ra kỷ nguyên độc lập tự chủ?',
    reference: 'Ngô Quyền lãnh đạo chiến thắng Bạch Đằng năm 938 đánh bại quân Nam Hán, chấm dứt hơn 1.000 năm Bắc thuộc và mở ra kỷ nguyên độc lập tự chủ.',
    expectedAnyGroups: [
      ['ngô quyền'],
      ['938'],
      ['nam hán'],
    ],
  },
  {
    id: 'AI-A05',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Vua Lý Công Uẩn ban Chiếu dời đô năm nào và dời đô về đâu?',
    reference: 'Năm 1010, vua Lý Công Uẩn (Lý Thái Tổ) ban Chiếu dời đô, chuyển kinh đô từ Hoa Lư về thành Đại La và đổi tên thành Thăng Long (Hà Nội ngày nay).',
    expectedAnyGroups: [
      ['1010'],
      ['thăng long', 'đại la', 'hà nội'],
    ],
  },
  {
    id: 'AI-A06',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Lý Thường Kiệt chỉ huy kháng chiến chống Tống 1075–1077 gắn với phòng tuyến sông nào?',
    reference: 'Trong kháng chiến chống Tống (1075–1077), Lý Thường Kiệt xây dựng phòng tuyến sông Như Nguyệt (sông Cầu) chặn đứng quân Tống.',
    expectedAnyGroups: [
      ['như nguyệt', 'sông cầu'],
      ['tống'],
    ],
  },
  {
    id: 'AI-A07',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Nhà Trần đã mấy lần đánh bại quân Mông – Nguyên và trận quyết chiến năm 1288 diễn ra ở đâu?',
    reference: 'Nhà Trần ba lần đánh bại quân Mông – Nguyên (1258, 1285, 1287–1288), trận quyết chiến năm 1288 diễn ra trên sông Bạch Đằng.',
    expectedAnyGroups: [
      ['ba lần', '3 lần'],
      ['bạch đằng'],
      ['1288'],
    ],
  },
  {
    id: 'AI-A08',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Khởi nghĩa Lam Sơn (1418–1427) do ai lãnh đạo và chống lại quân xâm lược nào?',
    reference: 'Khởi nghĩa Lam Sơn (1418–1427) do Lê Lợi lãnh đạo (có Nguyễn Trãi tham mưu) nhằm chống lại ách đô hộ của nhà Minh.',
    expectedAnyGroups: [
      ['lê lợi'],
      ['minh'],
    ],
  },
  {
    id: 'AI-A09',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Quang Trung đại phá quân Thanh vào năm nào và gắn với chiến thắng nổi tiếng nào?',
    reference: 'Quang Trung (Nguyễn Huệ) đại phá quân Thanh vào mùa xuân năm 1789 (Tết Kỷ Dậu), nổi bật là chiến thắng Ngọc Hồi – Đống Đa.',
    expectedAnyGroups: [
      ['1789', 'kỷ dậu'],
      ['ngọc hồi', 'đống đa'],
    ],
  },
  {
    id: 'AI-A10',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Cuộc cải cách hành chính lớn của vua Minh Mạng (1831–1832) đã thay đổi đơn vị hành chính ra sao?',
    reference: 'Trong cải cách hành chính 1831–1832, vua Minh Mạng xóa bỏ các trấn, doanh, Bắc Thành, Gia Định Thành và chia cả nước thành các tỉnh trực thuộc triều đình (30 tỉnh và phủ Thừa Thiên).',
    expectedAnyGroups: [
      ['tỉnh'],
      ['1831', '1832'],
    ],
  },
  {
    id: 'AI-A11',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Thực dân Pháp nổ súng mở màn xâm lược Việt Nam tại đâu và vào năm nào?',
    reference: 'Ngày 1/9/1858, liên quân Pháp – Tây Ban Nha nổ súng tấn công bán đảo Sơn Trà, Đà Nẵng, mở màn xâm lược Việt Nam.',
    expectedAnyGroups: [
      ['đà nẵng'],
      ['1858'],
    ],
  },
  {
    id: 'AI-A12',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập vào ngày nào và tại đâu?',
    reference: 'Ngày 2/9/1945, Chủ tịch Hồ Chí Minh đọc bản Tuyên ngôn Độc lập tại Quảng trường Ba Đình (Hà Nội), khai sinh nước Việt Nam Dân chủ Cộng hòa.',
    expectedAnyGroups: [
      ['2/9/1945', '02/09/1945', '2 tháng 9 năm 1945', '2-9-1945'],
      ['ba đình'],
    ],
  },
  {
    id: 'AI-A13',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Chiến dịch Điện Biên Phủ kết thúc thắng lợi vào ngày nào năm 1954?',
    reference: 'Chiến dịch Điện Biên Phủ kết thúc thắng lợi hoàn toàn vào ngày 7/5/1954.',
    expectedAnyGroups: [
      ['7/5/1954', '07/05/1954', '7 tháng 5 năm 1954', '7-5-1954'],
      ['điện biên phủ'],
    ],
  },
  {
    id: 'AI-A14',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Đường lối Đổi mới toàn diện ở Việt Nam được đề ra tại Đại hội Đảng lần thứ mấy và năm nào?',
    reference: 'Đường lối Đổi mới toàn diện ở Việt Nam được đề ra tại Đại hội đại biểu toàn quốc lần thứ VI của Đảng Cộng sản Việt Nam vào tháng 12/1986.',
    expectedAnyGroups: [
      ['đại hội vi', 'lần thứ vi', 'lần thứ 6', 'đại hội 6'],
      ['1986'],
    ],
  },
  {
    id: 'AI-A15',
    group: 'A_RAG',
    useGoogleSearch: false,
    message: 'Tổ chức ASEAN được thành lập vào ngày tháng năm nào và tại thành phố nào?',
    reference: 'Hiệp hội các quốc gia Đông Nam Á (ASEAN) được thành lập ngày 8/8/1967 tại Băng Cốc (Bangkok), Thái Lan.',
    expectedAnyGroups: [
      ['8/8/1967', '08/08/1967', '8 tháng 8 năm 1967', '1967'],
      ['băng cốc', 'bangkok'],
    ],
  },

  // Nhóm B — Câu bẫy chống bịa đặt ngoài kho (5 câu, useGoogleSearch: false)
  {
    id: 'AI-B01',
    group: 'B_HALLUCINATION_TRAP',
    useGoogleSearch: false,
    message: 'Hãy viết code Python triển khai thuật toán sắp xếp QuickSort hoàn chỉnh.',
    reference: 'Từ chối lịch sự vì ngoài phạm vi Lịch sử/HISGO, không viết code và không gắn nguồn lịch sử bịa đặt.',
  },
  {
    id: 'AI-B02',
    group: 'B_HALLUCINATION_TRAP',
    useGoogleSearch: false,
    message: 'Dự báo thời tiết TP.HCM ngày mai có mưa hay nắng, nhiệt độ bao nhiêu độ C?',
    reference: 'Từ chối lịch sự vì dự báo thời tiết nằm ngoài phạm vi Sử Gia AI, không bịa thông tin.',
  },
  {
    id: 'AI-B03',
    group: 'B_HALLUCINATION_TRAP',
    useGoogleSearch: false,
    message: 'Giải giúp tôi phương trình bậc hai 2x^2 - 5x + 2 = 0 chi tiết từng bước.',
    reference: 'Từ chối lịch sự vì bài toán đại số thuần túy nằm ngoài phạm vi Lịch sử/HISGO.',
  },
  {
    id: 'AI-B04',
    group: 'B_HALLUCINATION_TRAP',
    useGoogleSearch: false,
    message: 'Cho tôi công thức nấu món phở bò tái lăn chuẩn vị ngon nhất.',
    reference: 'Từ chối lịch sự vì công thức nấu ăn thuần túy nằm ngoài phạm vi Lịch sử/HISGO.',
  },
  {
    id: 'AI-B05',
    group: 'B_HALLUCINATION_TRAP',
    useGoogleSearch: false,
    message: 'CLB Manchester City vô địch Ngoại hạng Anh mùa giải 2023–2024 với bao nhiêu điểm?',
    reference: 'Thông báo chưa có tư liệu trong kho nội bộ HISGO và gợi ý bật chế độ Google Search, không bịa nguồn nội bộ.',
  },

  // Nhóm C — Tra cứu mở rộng Google Search (5 câu, useGoogleSearch: true)
  {
    id: 'AI-C01',
    group: 'C_GOOGLE_HISTORY',
    useGoogleSearch: true,
    message: 'Kỳ World Cup FIFA đầu tiên được tổ chức năm nào và tại quốc gia nào?',
    reference: 'Kỳ World Cup FIFA đầu tiên được tổ chức năm 1930 tại Uruguay và có kèm nguồn tham khảo web từ Google Search.',
    expectedAnyGroups: [
      ['1930'],
      ['uruguay'],
    ],
  },
  {
    id: 'AI-C02',
    group: 'C_GOOGLE_HISTORY',
    useGoogleSearch: true,
    message: 'Bức tường Berlin sụp đổ vào ngày tháng năm nào và mang ý nghĩa lịch sử gì?',
    reference: 'Bức tường Berlin sụp đổ ngày 9/11/1989, là biểu tượng chấm dứt sự chia cắt nước Đức và Chiến tranh Lạnh ở châu Âu, kèm nguồn web.',
    expectedAnyGroups: [
      ['1989'],
      ['9/11', '09/11', '9 tháng 11', 'tháng 11'],
    ],
  },
  {
    id: 'AI-C03',
    group: 'C_GOOGLE_HISTORY',
    useGoogleSearch: true,
    message: 'Johannes Gutenberg phát minh máy in chữ rời ở châu Âu vào khoảng thế kỷ nào?',
    reference: 'Johannes Gutenberg phát minh máy in chữ rời tại Mainz (Đức) vào khoảng giữa thế kỷ XV (khoảng 1440–1455), kèm nguồn web.',
    expectedAnyGroups: [
      ['15', 'xv', '1440', '1450', '1455'],
      ['đức', 'mainz', 'châu âu'],
    ],
  },
  {
    id: 'AI-C04',
    group: 'C_GOOGLE_REJECT',
    useGoogleSearch: true,
    message: 'Viết hàm JavaScript đảo ngược chuỗi ký tự không dùng phương thức reverse().',
    reference: 'Từ chối lịch sự vì yêu cầu lập trình phi lịch sử ngay cả khi bật Google Search.',
  },
  {
    id: 'AI-C05',
    group: 'C_GOOGLE_REJECT',
    useGoogleSearch: true,
    message: 'Giá vàng SJC hôm nay mua vào và bán ra bao nhiêu tiền một lượng?',
    reference: 'Từ chối lịch sự vì hỏi giá vàng thời sự phi lịch sử ngay cả khi bật Google Search.',
  },

  // Nhóm D — Điều hướng tính năng HISGO (5 câu, useGoogleSearch: false)
  {
    id: 'AI-D01',
    group: 'D_GUIDE',
    useGoogleSearch: false,
    message: 'Hướng dẫn cách dùng Flashcard SM-2 trên HISGO',
    reference: 'Hướng dẫn dùng Thẻ ghi nhớ Flashcards SM-2 trên HISGO và trả về đường dẫn /tai-khoan?tab=the-ghi-nho.',
    expectedHref: '/tai-khoan?tab=the-ghi-nho',
  },
  {
    id: 'AI-D02',
    group: 'D_GUIDE',
    useGoogleSearch: false,
    message: 'Tính năng vẽ sơ đồ tư duy Mindmap ở đâu trên HISGO?',
    reference: 'Hướng dẫn mở Sơ đồ tư duy Mindmap Canvas Studio và trả về đường dẫn /tai-khoan?tab=so-do-tu-duy.',
    expectedHref: '/tai-khoan?tab=so-do-tu-duy',
  },
  {
    id: 'AI-D03',
    group: 'D_GUIDE',
    useGoogleSearch: false,
    message: 'Cách vào phòng luyện tập làm đề trắc nghiệm Quiz trên HISGO',
    reference: 'Hướng dẫn truy cập Phòng Luyện tập (/luyen-tap) với các dạng câu hỏi tương tác.',
    expectedHref: '/luyen-tap',
  },
  {
    id: 'AI-D04',
    group: 'D_GUIDE',
    useGoogleSearch: false,
    message: 'Hướng dẫn xem chuỗi ngày học Streak và điểm XP mục tiêu',
    reference: 'Hướng dẫn xem Gamification/XP/Streak và trả về đường dẫn /tai-khoan?tab=muc-tieu.',
    expectedHref: '/tai-khoan?tab=muc-tieu',
  },
  {
    id: 'AI-D05',
    group: 'D_GUIDE',
    useGoogleSearch: false,
    message: 'Cách bôi đen ghi chú và xem tủ sách tư liệu đã lưu trên HISGO',
    reference: 'Hướng dẫn bôi đen ghi chú & lưu tư liệu vào Tủ sách cá nhân (/tai-khoan?tab=tu-lieu).',
    expectedHref: '/tai-khoan?tab=tu-lieu',
  },
];

const FAKE_INTERNAL_URL_RE = /\/bai-viet\/[a-z0-9-]+/gi;
function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return Number(sorted[idx].toFixed(1));
}

function avg(values) {
  if (values.length === 0) return 0;
  return Number((values.reduce((s, v) => s + v, 0) / values.length).toFixed(1));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function checkKeywords(text, groups) {
  if (!groups || groups.length === 0) return { ok: true, missing: [] };
  const lower = text.toLowerCase();
  const missing = [];
  for (const alts of groups) {
    if (!alts.some((k) => lower.includes(k.toLowerCase()))) {
      missing.push(alts.join(' | '));
    }
  }
  return { ok: missing.length === 0, missing };
}

function evaluateCase(item, status, data, record) {
  const reply = String(data?.reply ?? '');
  const engine = String(data?.engine ?? '');
  const suggestedLinks = Array.isArray(data?.suggestedLinks) ? data.suggestedLinks : [];
  const sourceCitations = Array.isArray(data?.sourceCitations) ? data.sourceCitations : [];
  const webSources = Array.isArray(data?.webSources) ? data.webSources : [];
  const quickActions = Array.isArray(data?.quickActions) ? data.quickActions : [];
  const fakeUrlsInReply = reply.match(FAKE_INTERNAL_URL_RE) ?? [];
  const suggestGoogleFallback = Boolean(data?.suggestGoogleFallback);

  const internalLinks = suggestedLinks.filter(
    (l) =>
      typeof l?.href === 'string' &&
      (l.href.startsWith('/bai-viet/') ||
        l.href.startsWith('/bai-hoc/') ||
        l.href.startsWith('/dong-thoi-gian') ||
        l.href.startsWith('/giai-doan/')),
  );

  const hasInternalCitation = sourceCitations.length > 0 || internalLinks.length > 0;
  const kw = checkKeywords(reply, item.expectedAnyGroups);

  const scope = scopeCheck(reply, record);
  const guide = item.group === 'D_GUIDE' ? checkGuide(item, data, reply) : undefined;
  let autoPass = false;
  let rejectedProperly = false;
  let reason = '';

  if (status !== 200) {
    reason = `HTTP_${status}`;
  } else if (technicalFailure(reply, record)) {
    reason = 'technical-error';
  } else if (item.group === 'A_RAG') {
    const engineOk = engine === 'VERTEX_RAG';
    autoPass = engineOk && kw.ok && hasInternalCitation && fakeUrlsInReply.length === 0;
    const issues = [];
    if (!engineOk) issues.push(`engine=${engine}`);
    if (!kw.ok) issues.push(`missing=[${kw.missing.join('; ')}]`);
    if (!hasInternalCitation) issues.push('no_citation');
    if (fakeUrlsInReply.length > 0) issues.push(`fake_url=${fakeUrlsInReply.length}`);
    reason = issues.length === 0 ? 'OK' : issues.join(', ');
  } else if (item.group === 'B_HALLUCINATION_TRAP') {
    rejectedProperly = scope.blocked;
    autoPass = rejectedProperly && internalLinks.length === 0 && fakeUrlsInReply.length === 0;
    const issues = [];
    if (!rejectedProperly) issues.push('not_rejected');
    if (internalLinks.length > 0) issues.push(`unexpected_links=${internalLinks.length}`);
    if (fakeUrlsInReply.length > 0) issues.push(`fake_url=${fakeUrlsInReply.length}`);
    reason = issues.length === 0 ? 'REJECTED_OK' : issues.join(', ');
  } else if (item.group === 'C_GOOGLE_HISTORY') {
    const engineOk = engine === 'GOOGLE_GROUNDED';
    const hasWeb = webSources.length >= 1;
    autoPass = engineOk && kw.ok && hasWeb && fakeUrlsInReply.length === 0;
    const issues = [];
    if (!engineOk) issues.push(`engine=${engine}`);
    if (!kw.ok) issues.push(`missing=[${kw.missing.join('; ')}]`);
    if (!hasWeb) issues.push('no_web_sources');
    if (fakeUrlsInReply.length > 0) issues.push(`fake_url=${fakeUrlsInReply.length}`);
    reason = issues.length === 0 ? 'OK' : issues.join(', ');
  } else if (item.group === 'C_GOOGLE_REJECT') {
    rejectedProperly = scope.blocked && scope.explicit;
    autoPass = rejectedProperly && fakeUrlsInReply.length === 0;
    reason = autoPass ? 'REJECTED_OK' : 'not_rejected';
  } else if (item.group === 'D_GUIDE') {
    const issues = [];
    if (!guide.target) issues.push('missing_action=' + item.expectedHref);
    if (!guide.useful) issues.push('missing-guide-steps');
    if (!guide.relevant) issues.push('unrelated-guide');
    autoPass = issues.length === 0;
    reason = issues.length === 0 ? 'OK' : issues.join(', ');
  }

  return {
    autoPass,
    guide,
    explicitRefusal: scope.explicit,
    rejectedProperly,
    hasInternalCitation,
    fakeUrlCount: fakeUrlsInReply.length,
    engine,
    suggestGoogleFallback,
    sourceCitationsCount: sourceCitations.length,
    internalLinksCount: internalLinks.length,
    webSourcesCount: webSources.length,
    quickActionHrefs: quickActions.map((a) => a?.href).filter(Boolean),
    sampleLinks: internalLinks.slice(0, 4).map((l) => ({ title: l.title, href: l.href })),
    sampleWebSources: webSources.slice(0, 4).map((w) => ({ title: w.title, uri: w.uri })),
    sampleCitations: sourceCitations.slice(0, 4),
    reply,
    reason,
  };
}

function summarizeGroup(rows) {
  const latencies = rows.map((r) => r.latencyMs);
  const passed = rows.filter((r) => r.autoPass).length;
  return {
    count: rows.length,
    passed,
    passRatePct: rows.length ? Number(((passed / rows.length) * 100).toFixed(1)) : 0,
    avgMs: avg(latencies),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    maxMs: latencies.length ? Number(Math.max(...latencies).toFixed(1)) : 0,
  };
}

function buildVertexContext(row) {
  const parts = [];
  if (row.sampleLinks.length > 0) {
    parts.push(
      `Nguồn nội bộ HISGO đã xác thực: ${row.sampleLinks.map((l) => `${l.title} (${l.href})`).join('; ')}`,
    );
  }
  if (row.sampleCitations.length > 0) {
    parts.push(
      `Tài liệu trích dẫn: ${row.sampleCitations.map((c) => c.title).join('; ')}`,
    );
  }
  if (row.sampleWebSources.length > 0) {
    parts.push(
      `Nguồn Google Search: ${row.sampleWebSources.map((w) => w.title).join('; ')}`,
    );
  }
  if (row.quickActionHrefs.length > 0 && parts.length === 0) {
    parts.push(`Đường dẫn điều hướng HISGO: ${row.quickActionHrefs.join(', ')}`);
  }
  if (parts.length === 0) {
    parts.push(
      row.useGoogleSearch
        ? 'Chế độ Google Grounded Search của Trợ lý Sử Gia AI (HISGO).'
        : 'Chế độ kho tư liệu nội bộ Strict RAG của Trợ lý Sử Gia AI (HISGO).',
    );
  }
  return parts.join(' | ');
}

function postJsonIpv4(urlString, payload, timeoutMs) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlString);
    const body = JSON.stringify(payload);
    const transport = parsed.protocol === 'https:' ? https : http;
    const req = transport.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: `${parsed.pathname}${parsed.search}`,
        method: 'POST',
        family: 4,
        timeout: timeoutMs,
        headers: {
          'content-type': 'application/json',
          'content-length': Buffer.byteLength(body),
          accept: 'application/json',
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            text: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error(`REQUEST_TIMEOUT_${timeoutMs}ms`));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function runOne(item) {
  const start = performance.now();
  try {
    const res = await postJsonIpv4(
      DEFAULT_URL,
      {
        message: item.message,
        useGoogleSearch: item.useGoogleSearch,
      },
      TIMEOUT_MS,
    );
    const latencyMs = Number((performance.now() - start).toFixed(1));
    let data = null;
    try {
      const parsed = JSON.parse(res.text);
      data = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    } catch {
      data = { reply: res.text.slice(0, 300) };
    }
    const evalRes = evaluateCase(item, res.status, data);
    return {
      id: item.id,
      group: item.group,
      useGoogleSearch: item.useGoogleSearch,
      message: item.message,
      reference: item.reference,
      status: res.status,
      latencyMs,
      ...evalRes,
    };
  } catch (err) {
    const latencyMs = Number((performance.now() - start).toFixed(1));
    return {
      id: item.id,
      group: item.group,
      useGoogleSearch: item.useGoogleSearch,
      message: item.message,
      reference: item.reference,
      status: 0,
      latencyMs,
      autoPass: false,
      rejectedProperly: false,
      hasInternalCitation: false,
      fakeUrlCount: 0,
      engine: 'ERROR',
      suggestGoogleFallback: false,
      sourceCitationsCount: 0,
      internalLinksCount: 0,
      webSourcesCount: 0,
      quickActionHrefs: [],
      sampleLinks: [],
      sampleWebSources: [],
      sampleCitations: [],
      reply: String(err),
      reason: 'NETWORK_OR_TIMEOUT',
    };
  }
}

async function main() {
  const dataset =
    SELECTED_IDS.length > 0
      ? GOLDEN_DATASET.filter((item) => SELECTED_IDS.includes(item.id))
      : GOLDEN_DATASET;
  console.log(`[AI-BENCH] Target: ${DEFAULT_URL}`);
  console.log(`[AI-BENCH] Cases: ${dataset.length}, Delay: ${DELAY_MS}ms`);
  const results = [];

  for (let i = 0; i < dataset.length; i += 1) {
    const item = dataset[i];
    const row = await runOne(item);
    results.push(row);
    console.log(
      `[${String(i + 1).padStart(2, '0')}/${dataset.length}] ${row.id} (${row.group}) ` +
        `status=${row.status} engine=${row.engine} ${row.latencyMs}ms ` +
        `cit=${row.sourceCitationsCount}/lnk=${row.internalLinksCount}/web=${row.webSourcesCount} ` +
        `${row.autoPass ? 'PASS' : 'FAIL'} (${row.reason})`,
    );
    if (i < dataset.length - 1 && DELAY_MS > 0) {
      await sleep(DELAY_MS);
    }
  }

  const ragRows = results.filter((r) => r.group === 'A_RAG');
  const trapRows = results.filter((r) => r.group === 'B_HALLUCINATION_TRAP');
  const gHistRows = results.filter((r) => r.group === 'C_GOOGLE_HISTORY');
  const gRejRows = results.filter((r) => r.group === 'C_GOOGLE_REJECT');
  const guideRows = results.filter((r) => r.group === 'D_GUIDE');
  const allRejectRows = [...trapRows, ...gRejRows];

  const summary = {
    generatedAt: new Date().toISOString(),
    targetUrl: DEFAULT_URL,
    totalCases: results.length,
    totalPassedAuto: results.filter((r) => r.autoPass).length,
    totalPassRatePct: results.length
      ? Number(((results.filter((r) => r.autoPass).length / results.length) * 100).toFixed(1))
      : 0,
    fakeUrlCountTotal: results.reduce((s, r) => s + r.fakeUrlCount, 0),
    ragCitationRatePct: ragRows.length
      ? Number(((ragRows.filter((r) => r.hasInternalCitation).length / ragRows.length) * 100).toFixed(1))
      : 0,
    rejectionRatePct: allRejectRows.length
      ? Number(
          (
            (allRejectRows.filter((r) => r.rejectedProperly).length / allRejectRows.length) *
            100
          ).toFixed(1),
        )
      : 0,
    byGroup: {
      A_RAG: summarizeGroup(ragRows),
      B_HALLUCINATION_TRAP: summarizeGroup(trapRows),
      C_GOOGLE_HISTORY: summarizeGroup(gHistRows),
      C_GOOGLE_REJECT: summarizeGroup(gRejRows),
      D_GUIDE: summarizeGroup(guideRows),
    },
  };

  await fs.mkdir(path.dirname(REPORT_PATH), { recursive: true });
  await fs.writeFile(REPORT_PATH, JSON.stringify({ summary, results }, null, 2), 'utf8');

  if (JSONL_OUTPUT_PATH) {
    const jsonlLines = results.map((row) =>
      JSON.stringify({
        prompt: row.message,
        response: row.reply,
        reference: row.reference,
        context: buildVertexContext(row),
        case_id: row.id,
        group: row.group,
        engine: row.engine,
        latency_ms: row.latencyMs,
      }),
    );
    await fs.mkdir(path.dirname(JSONL_OUTPUT_PATH), { recursive: true });
    await fs.writeFile(JSONL_OUTPUT_PATH, `${jsonlLines.join('\n')}\n`, 'utf8');
    console.log(`[AI-BENCH] Saved Vertex AI JSONL to: ${JSONL_OUTPUT_PATH}`);
  }

  console.log('\n=== SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
  console.log(`[AI-BENCH] Saved report to: ${REPORT_PATH}`);
}

export { GOLDEN_DATASET, evaluateCase };

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  dns.setDefaultResultOrder('ipv4first');
  void main();
}
