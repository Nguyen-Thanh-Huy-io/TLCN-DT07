import {
  MapDisplayMode,
  MapPinKind,
  MapRouteStyle,
  MediaAssetKind,
  MediaDisplayLayout,
  VideoCheckpointKind,
} from '@/features/lessons/types/block-builder.types';
import { MAP_PIN_KIND_META, MAP_ROUTE_STYLE_META } from '@/features/lessons/utils/antique-map.strategy';
import { getBlockLabel } from '@/constants/block-labels';
import { QUIZ_QUESTION_TYPE_META, QuizQuestionType } from '@/types/quiz.types';

export type DiffRow = Record<string, unknown>;

const MAP_MODE_LABELS: Readonly<Record<string, string>> = {
  [MapDisplayMode.GEO_MAP]: 'Bản đồ địa lý',
  [MapDisplayMode.IMAGE_MAP]: 'Lược đồ ảnh',
};

const MEDIA_KIND_LABELS: Readonly<Record<string, string>> = {
  [MediaAssetKind.IMAGE]: 'Ảnh',
  [MediaAssetKind.VIDEO]: 'Video',
  [MediaAssetKind.AUDIO]: 'Âm thanh',
  [MediaAssetKind.DOCUMENT]: 'Tài liệu',
};

const FALLBACK_IMAGE_LABEL = 'Ảnh đính kèm';
const FALLBACK_VIDEO_LABEL = 'Tệp video đính kèm';
const FALLBACK_AUDIO_LABEL = 'Tệp âm thanh đính kèm';
const MEDIA_ITEM_FALLBACK_LABELS: Readonly<Record<string, string>> = {
  [MediaAssetKind.IMAGE]: FALLBACK_IMAGE_LABEL,
  [MediaAssetKind.VIDEO]: FALLBACK_VIDEO_LABEL,
  [MediaAssetKind.AUDIO]: FALLBACK_AUDIO_LABEL,
  [MediaAssetKind.DOCUMENT]: 'Tài liệu đính kèm',
};

const INTERNAL_URL_PATTERN =
  /^(?:https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/|\/uploads\/|uploads\/|blob:|data:)/i;

export function sanitizeAssetRef(value: unknown, fallbackLabel: string): string {
  const str = readStr(value);
  if (!str) return '';
  if (INTERNAL_URL_PATTERN.test(str) || /\/uploads\//i.test(str)) return fallbackLabel;
  return str;
}

const MEDIA_LAYOUT_LABELS: Readonly<Record<string, string>> = {
  [MediaDisplayLayout.SINGLE]: 'Đơn lẻ',
  [MediaDisplayLayout.CAROUSEL]: 'Trình chiếu',
  [MediaDisplayLayout.STRIP]: 'Dãy ngang',
  [MediaDisplayLayout.GRID]: 'Lưới',
};

const TIMELINE_ORIENTATION_LABELS: Readonly<Record<string, string>> = {
  VERTICAL: 'Trục dọc',
  HORIZONTAL: 'Trục ngang',
};

const EMPHASIS_LABELS: Readonly<Record<string, string>> = {
  NEUTRAL: 'Trung lập',
  DIFFERENCE: 'Điểm khác biệt',
  SIMILARITY: 'Điểm tương đồng',
};

const VIDEO_CHECKPOINT_KIND_LABELS: Readonly<Record<string, string>> = {
  [VideoCheckpointKind.QUIZ]: 'Câu hỏi kiểm tra',
  [VideoCheckpointKind.NOTE]: 'Thẻ chú giải sử liệu',
};

function formatTimestamp(rawSec: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(rawSec) ? rawSec : 0));
  const h = Math.floor(total / 3600);
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

export function stripDiffHtml(html: string): string {
  return html
    .replace(/<\/(p|h\d|li|div|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function readStr(val: unknown): string {
  return typeof val === 'string' ? val.trim() : '';
}

function readNum(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function readRowArray(val: unknown): DiffRow[] {
  if (!Array.isArray(val)) return [];
  return val.filter((item): item is DiffRow => Boolean(item && typeof item === 'object' && !Array.isArray(item)));
}

function pushIfPresent(lines: string[], label: string, value: unknown): void {
  if (typeof value === 'string') {
    const clean = stripDiffHtml(value);
    if (clean) lines.push(`${label}: ${clean}`);
    return;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    lines.push(`${label}: ${value}`);
    return;
  }
  if (typeof value === 'boolean') {
    lines.push(`${label}: ${value ? 'Có' : 'Không'}`);
  }
}

function formatPinCoords(pin: DiffRow): string {
  const lat = readNum(pin.lat);
  const lng = readNum(pin.lng);
  if (lat !== null && lng !== null) return `(${lat}, ${lng})`;
  const x = readNum(pin.xPercent);
  const y = readNum(pin.yPercent);
  if (x !== null && y !== null) return `(${x}%, ${y}%)`;
  return '';
}

function resolvePinRole(pin: DiffRow): string {
  const customRole = readStr(pin.roleLabel);
  if (customRole) return customRole;
  const kindKey = readStr(pin.kind) as MapPinKind;
  if (kindKey && MAP_PIN_KIND_META[kindKey]) return MAP_PIN_KIND_META[kindKey].label;
  return readStr(pin.kind);
}

function formatPinLine(pin: DiffRow, index: number): string {
  const label = readStr(pin.label) || readStr(pin.title) || `Mốc ${index + 1}`;
  const coords = formatPinCoords(pin);
  const role = resolvePinRole(pin);
  const yearText = readStr(pin.yearText);
  const desc = stripDiffHtml(readStr(pin.description));
  const head = coords ? `Điểm mốc: ${label} ${coords}` : `Điểm mốc: ${label}`;
  const withRole = role ? `${head} — ${role}` : head;
  const extras = [yearText ? `Niên đại: ${yearText}` : '', desc ? `Mô tả: ${desc}` : ''].filter(Boolean);
  return extras.length > 0 ? `${withRole} | ${extras.join(' | ')}` : withRole;
}

function formatTerritoryLine(territory: DiffRow, index: number): string {
  const label = readStr(territory.name) || readStr(territory.label) || `Vùng ${index + 1}`;
  const subtitle = readStr(territory.subtitle);
  const fillColor = readStr(territory.fillColor);
  const strokeColor = readStr(territory.strokeColor);
  const boundaryCount = Array.isArray(territory.boundaryIds) ? territory.boundaryIds.length : 0;
  const polygonCount = Array.isArray(territory.polygon) ? territory.polygon.length : 0;
  const extras = [
    subtitle,
    fillColor ? `Nền: ${fillColor}` : '',
    strokeColor ? `Viền: ${strokeColor}` : '',
    boundaryCount > 0 ? `${boundaryCount} ranh giới` : '',
    polygonCount > 0 ? `${polygonCount} đỉnh` : '',
  ].filter(Boolean);
  return extras.length > 0 ? `Vùng: ${label} (${extras.join(' · ')})` : `Vùng: ${label}`;
}

function formatRouteLine(edge: DiffRow, index: number, pinNameById: Map<string, string>): string {
  const fromLabel = pinNameById.get(readStr(edge.fromPinId)) ?? readStr(edge.fromPinId);
  const toLabel = pinNameById.get(readStr(edge.toPinId)) ?? readStr(edge.toPinId);
  const fallbackName = fromLabel && toLabel ? `${fromLabel} → ${toLabel}` : `Tuyến ${index + 1}`;
  const label = readStr(edge.label) || readStr(edge.name) || fallbackName;
  const styleKey = readStr(edge.style) as MapRouteStyle;
  const styleLabel =
    styleKey && MAP_ROUTE_STYLE_META[styleKey] ? MAP_ROUTE_STYLE_META[styleKey].label : readStr(edge.style);
  const extras = [styleLabel, readStr(edge.linePattern), edge.animated ? 'Hiệu ứng động' : ''].filter(Boolean);
  return extras.length > 0 ? `Tuyến: ${label} — ${extras.join(' · ')}` : `Tuyến: ${label}`;
}

function formatMapBlockLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Tên bản đồ', readStr(block.locationName) || readStr(block.title) || readStr(block.name));
  const modeKey = readStr(block.mode);
  if (modeKey) lines.push(`Chế độ bản đồ: ${MAP_MODE_LABELS[modeKey] ?? modeKey}`);
  pushIfPresent(lines, 'Niên đại', block.eraText);
  pushIfPresent(lines, 'Tọa độ', block.coordinatesText);
  const cLat = readNum(block.centerLat);
  const cLng = readNum(block.centerLng);
  const zoom = readNum(block.zoom);
  if (cLat !== null && cLng !== null) {
    lines.push(`Tâm & thu phóng: (${cLat}, ${cLng})${zoom !== null ? ` · zoom ${zoom}` : ''}`);
  }
  pushIfPresent(lines, 'Nền bản đồ', block.tilePreset);
  if (typeof block.showRoute === 'boolean') pushIfPresent(lines, 'Hiện tuyến', block.showRoute);
  pushIfPresent(lines, 'Ảnh bản đồ', sanitizeAssetRef(readStr(block.mapImageUrl) || readStr(block.imageUrl), 'Ảnh bản đồ đính kèm'));
  pushIfPresent(lines, 'Chú thích ảnh', block.mapImageCaption);
  pushIfPresent(lines, 'Mô tả', block.description);
  const pins = readRowArray(block.pins);
  const pinNameById = new Map<string, string>();
  pins.forEach((pin, idx) => {
    const id = readStr(pin.id);
    if (id) pinNameById.set(id, readStr(pin.label) || readStr(pin.title) || `Mốc ${idx + 1}`);
    lines.push(formatPinLine(pin, idx));
  });
  readRowArray(block.territories).forEach((t, idx) => lines.push(formatTerritoryLine(t, idx)));
  readRowArray(block.routeEdges ?? block.routes).forEach((edge, idx) => {
    lines.push(formatRouteLine(edge, idx, pinNameById));
  });
  return lines;
}

/* ---------- IMAGE / MEDIA_GALLERY ---------- */

function formatMediaItemLine(item: DiffRow, index: number, fallbackKind?: string): string {
  const kindKey = (readStr(item.kind) || readStr(fallbackKind)).toUpperCase();
  const kindLabel = MEDIA_KIND_LABELS[kindKey] ?? MEDIA_KIND_LABELS[MediaAssetKind.IMAGE];
  const fallbackAsset = MEDIA_ITEM_FALLBACK_LABELS[kindKey] ?? FALLBACK_IMAGE_LABEL;
  const safeAsset = sanitizeAssetRef(readStr(item.url) || readStr(item.src), fallbackAsset);
  const title =
    readStr(item.title) || readStr(item.alt) || readStr(item.fileName) || safeAsset || '(chưa đặt tên)';
  const caption = stripDiffHtml(readStr(item.caption));
  const source = readStr(item.credit) || readStr(item.source);
  const yearLabel = readStr(item.yearLabel);
  const parts = [`${kindLabel} #${index + 1}: ${title}`];
  if (caption) parts.push(`Chú thích: ${caption}`);
  if (source) parts.push(`Nguồn: ${source}`);
  if (yearLabel) parts.push(`Niên đại: ${yearLabel}`);
  return parts.join(' | ');
}

function formatMediaGalleryLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Bộ sưu tập', readStr(block.galleryTitle) || readStr(block.title));
  const layoutKey = readStr(block.mediaLayout);
  if (layoutKey) lines.push(`Bố cục: ${MEDIA_LAYOUT_LABELS[layoutKey] ?? layoutKey}`);
  const kindKey = readStr(block.mediaKind);
  if (kindKey) lines.push(`Loại tư liệu: ${MEDIA_KIND_LABELS[kindKey] ?? kindKey}`);
  pushIfPresent(lines, 'Khung ảnh', block.frameStyle);
  pushIfPresent(lines, 'Tương tác', block.interactionMode);
  pushIfPresent(lines, 'Hiển thị tài liệu', block.documentDisplayMode);
  pushIfPresent(lines, 'Tên tệp', block.fileName);
  const items = readRowArray(block.mediaItems ?? block.items ?? block.images);
  if (items.length > 0) {
    items.forEach((item, idx) => lines.push(formatMediaItemLine(item, idx, kindKey)));
  } else if (readStr(block.src) || readStr(block.url) || readStr(block.alt) || readStr(block.caption) || readStr(block.credit)) {
    lines.push(formatMediaItemLine(block, 0, kindKey));
  }
  readRowArray(block.hotspots).forEach((h, idx) => {
    const coords = formatPinCoords(h);
    const title = readStr(h.title) || `Điểm ${idx + 1}`;
    const desc = stripDiffHtml(readStr(h.description));
    lines.push(`Điểm chú thích: ${title}${coords ? ` ${coords}` : ''}${desc ? ` — ${desc}` : ''}`);
  });
  if (block.beforeAfter && typeof block.beforeAfter === 'object' && !Array.isArray(block.beforeAfter)) {
    const ba = block.beforeAfter as DiffRow;
    const beforeLabel = readStr(ba.beforeLabel) || 'Trước';
    const afterLabel = readStr(ba.afterLabel) || 'Sau';
    const compareRef = sanitizeAssetRef(ba.compareSrc, 'Ảnh so sánh đính kèm');
    lines.push(`So sánh Trước/Sau: ${beforeLabel} vs ${afterLabel}${compareRef ? ` (${compareRef})` : ''}`);
  }
  return lines;
}

/* ---------- Các khối biên tập còn lại ---------- */

function formatHeadingLines(block: DiffRow): string[] {
  const lines: string[] = [];
  if (block.level !== undefined) lines.push(`Cấp tiêu đề: H${String(block.level)}`);
  pushIfPresent(lines, 'Nội dung', block.text);
  return lines;
}

function formatOptionsText(rawOptions: unknown): string {
  return readRowArray(rawOptions)
    .map((o) => `${stripDiffHtml(readStr(o.text))}${o.isCorrect ? ' [Đúng]' : ''}`)
    .filter(Boolean)
    .join(' · ');
}

function mapLabelById(arr: unknown): Map<string, string> {
  return new Map(readRowArray(arr).map((it) => [readStr(it.id), readStr(it.label)]));
}

const QUESTION_TYPE_EXTRA_FORMATTERS: Readonly<Record<string, (q: DiffRow) => string | null>> = {
  [QuizQuestionType.ORDERING]: (q) => {
    const map = mapLabelById(q.items);
    const ordered = (Array.isArray(q.correctOrder) ? q.correctOrder : []).map((id) => map.get(String(id)) || String(id)).filter(Boolean);
    return ordered.length > 0 ? `Thứ tự đúng: ${ordered.join(' → ')}` : null;
  },
  [QuizQuestionType.MATCHING]: (q) => {
    const lMap = mapLabelById(q.leftItems), rMap = mapLabelById(q.rightItems);
    const pairs = readRowArray(q.correctPairs).map((p) => `${lMap.get(readStr(p.leftId)) || readStr(p.leftId)} ↔ ${rMap.get(readStr(p.rightId)) || readStr(p.rightId)}`);
    return pairs.length > 0 ? `Cặp ghép: ${pairs.join(' · ')}` : null;
  },
  [QuizQuestionType.PASSAGE_GROUP]: (q) => {
    const subs = readRowArray(q.subQuestions).map((s) => stripDiffHtml(readStr(s.prompt))).filter(Boolean);
    return subs.length > 0 ? `Câu hỏi con: ${subs.join(' | ')}` : null;
  },
};

function formatVideoQuestionParts(q: DiffRow): string[] {
  const parts: string[] = [];
  const qType = readStr(q.type) as QuizQuestionType;
  if (qType && QUIZ_QUESTION_TYPE_META[qType]) parts.push(QUIZ_QUESTION_TYPE_META[qType].label);
  const prompt = stripDiffHtml(readStr(q.prompt) || readStr(q.question));
  if (prompt) parts.push(`Câu hỏi: ${prompt}`);
  const opts = formatOptionsText(q.options);
  if (opts) parts.push(`Đáp án: ${opts}`);
  if (typeof q.correctAnswer === 'boolean') parts.push(`Đáp án đúng: ${q.correctAnswer ? 'Đúng' : 'Sai'}`);
  const accepted = Array.isArray(q.acceptedAnswers) ? q.acceptedAnswers.map((a) => stripDiffHtml(String(a))).filter(Boolean) : [];
  if (accepted.length > 0) parts.push(`Đáp án chấp nhận: ${accepted.join(' / ')}`);
  const extra = QUESTION_TYPE_EXTRA_FORMATTERS[qType]?.(q);
  if (extra) parts.push(extra);
  const exp = stripDiffHtml(readStr(q.explanation));
  if (exp) parts.push(`Giải thích: ${exp}`);
  return parts;
}

function formatVideoLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Nguồn video', sanitizeAssetRef(block.src, FALLBACK_VIDEO_LABEL));
  pushIfPresent(lines, 'Chú thích', block.caption);
  pushIfPresent(lines, 'Ảnh bìa', sanitizeAssetRef(block.posterUrl, 'Ảnh bìa đính kèm'));
  const start = readNum(block.startSeconds), end = readNum(block.endSeconds);
  if (start !== null || end !== null) lines.push(`Khoảng phát: ${formatTimestamp(start ?? 0)} → ${end !== null ? formatTimestamp(end) : 'hết'}`);
  readRowArray(block.chapters).forEach((ch) => lines.push(`Chương video: ${formatTimestamp(readNum(ch.atSeconds) ?? 0)} — ${readStr(ch.title)}`));
  readRowArray(block.checkpoints).forEach((cp) => {
    const head = `Điểm dừng: ${formatTimestamp(readNum(cp.atSeconds) ?? 0)} · ${VIDEO_CHECKPOINT_KIND_LABELS[readStr(cp.kind)] ?? readStr(cp.kind)}${cp.requiredToContinue ? ' · Bắt buộc' : ''}`;
    const details: string[] = [];
    const noteTitle = stripDiffHtml(readStr(cp.noteTitle)), noteBody = stripDiffHtml(readStr(cp.noteBody));
    if (noteTitle) details.push(`Tiêu đề: ${noteTitle}`);
    if (noteBody) details.push(`Nội dung: ${noteBody}`);
    if (cp.question && typeof cp.question === 'object' && !Array.isArray(cp.question)) details.push(...formatVideoQuestionParts(cp.question as DiffRow));
    lines.push(details.length > 0 ? `${head} | ${details.join(' | ')}` : head);
  });
  return lines;
}

function formatTimelineBlockLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Tiêu đề', block.title);
  pushIfPresent(lines, 'Phụ đề', block.subtitle);
  const orientation = readStr(block.orientation);
  if (orientation) lines.push(`Hướng hiển thị: ${TIMELINE_ORIENTATION_LABELS[orientation] ?? orientation}`);
  const cfg = block.displayConfig as DiffRow | undefined;
  if (cfg && typeof cfg === 'object') pushIfPresent(lines, 'Kiểu cảnh', cfg.sceneStyle);
  readRowArray(block.nodes).forEach((n, idx) => {
    const date = readStr(n.dateLabel) || readStr(n.year) || `Mốc ${idx + 1}`;
    const parts = [`Mốc: ${date} — ${readStr(n.title)}`];
    if (readStr(n.locationName)) parts.push(`Địa điểm: ${readStr(n.locationName)}`);
    if (readStr(n.role)) parts.push(`Vai trò: ${readStr(n.role)}`);
    const desc = stripDiffHtml(readStr(n.description));
    if (desc) parts.push(`Mô tả: ${desc}`);
    if (readStr(n.thumbnailUrl)) parts.push(`Ảnh: ${sanitizeAssetRef(n.thumbnailUrl, FALLBACK_IMAGE_LABEL)}`);
    lines.push(parts.join(' | '));
  });
  return lines;
}

function formatCharacterLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Nhân vật / Hồ sơ', block.name);
  pushIfPresent(lines, 'Niên đại', block.years);
  pushIfPresent(lines, 'Vai trò', block.role);
  pushIfPresent(lines, 'Tóm tắt', block.summary);
  pushIfPresent(lines, 'Chi tiết', block.detailContent);
  pushIfPresent(lines, 'Ảnh đại diện', sanitizeAssetRef(block.avatarUrl, 'Ảnh đại diện đính kèm'));
  pushIfPresent(lines, 'Nguồn tham khảo', sanitizeAssetRef(block.sourceUrl, 'Liên kết nội bộ'));
  return lines;
}

function formatComparisonTableLines(block: DiffRow): string[] {
  const lines: string[] = [];
  const colA = readStr(block.colAName) || 'Cột A';
  const colB = readStr(block.colBName) || 'Cột B';
  pushIfPresent(lines, 'Tiêu đề', block.title);
  lines.push(`Cột so sánh: ${colA} ⇄ ${colB}`);
  if (typeof block.enableSelfCheck === 'boolean') pushIfPresent(lines, 'Tự kiểm tra', block.enableSelfCheck);
  if (typeof block.highlightDifferences === 'boolean') pushIfPresent(lines, 'Tô đậm khác biệt', block.highlightDifferences);
  readRowArray(block.rows).forEach((row) => {
    const empKey = readStr(row.emphasis);
    const parts = [
      `Tiêu chí: ${readStr(row.criteria)}`,
      `${colA}: ${readStr(row.colA)}`,
      `${colB}: ${readStr(row.colB)}`,
    ];
    if (empKey) parts.push(`Nhấn mạnh: ${EMPHASIS_LABELS[empKey] ?? empKey}`);
    if (readStr(row.note)) parts.push(`Ghi chú: ${readStr(row.note)}`);
    lines.push(parts.join(' | '));
  });
  return lines;
}

function formatQuizLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Tiêu đề', block.title);
  const questions = readRowArray(block.questions);
  const list = questions.length > 0 ? questions : block.question ? [block] : [];
  list.forEach((q, idx) => {
    const prompt = stripDiffHtml(readStr(q.question) || readStr(q.prompt) || readStr(q.text));
    const options = formatOptionsText(q.options);
    const exp = stripDiffHtml(readStr(q.explanation));
    const parts = [`Câu #${idx + 1}: ${prompt}`];
    if (options) parts.push(`Đáp án: ${options}`);
    if (exp) parts.push(`Giải thích: ${exp}`);
    lines.push(parts.join(' | '));
  });
  return lines;
}

function formatFaqLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Tiêu đề', block.title);
  if (typeof block.allowMultipleOpen === 'boolean') pushIfPresent(lines, 'Mở nhiều câu cùng lúc', block.allowMultipleOpen);
  readRowArray(block.items).forEach((item) => {
    lines.push(`Hỏi: ${stripDiffHtml(readStr(item.question))} | Đáp: ${stripDiffHtml(readStr(item.answer))}`);
  });
  return lines;
}

function formatResourceLinkLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Tiêu đề', block.title);
  pushIfPresent(lines, 'Liên kết', sanitizeAssetRef(block.url, 'Liên kết nội bộ'));
  pushIfPresent(lines, 'Ghi chú', block.note);
  return lines;
}

function formatCalloutLines(block: DiffRow): string[] {
  const lines: string[] = [];
  pushIfPresent(lines, 'Loại hộp', block.variant);
  pushIfPresent(lines, 'Kiểu viền', block.boxStyle);
  if (typeof block.collapsible === 'boolean') pushIfPresent(lines, 'Thu gọn được', block.collapsible);
  pushIfPresent(lines, 'Tiêu đề', block.title);
  pushIfPresent(lines, 'Nội dung', block.content);
  const media = block.media as DiffRow | undefined;
  if (media && typeof media === 'object') {
    const src = sanitizeAssetRef(media.src, FALLBACK_IMAGE_LABEL);
    const caption = readStr(media.caption);
    if (src) lines.push(`Ảnh đính kèm: ${src}${caption ? ` (${caption})` : ''}`);
  }
  const audioUrl = sanitizeAssetRef(block.audioUrl, FALLBACK_AUDIO_LABEL);
  if (audioUrl) lines.push(`Âm thanh: ${readStr(block.audioLabel) || 'Audio'} (${audioUrl})`);
  return lines;
}

function formatQuoteLines(block: DiffRow): string[] {
  const lines: string[] = [];
  const quote = stripDiffHtml(readStr(block.quoteText) || readStr(block.text));
  if (quote) lines.push(`Trích dẫn: "${quote}"`);
  pushIfPresent(lines, 'Tác giả', block.author);
  pushIfPresent(lines, 'Nguồn / Bối cảnh', block.sourceContext);
  const audioUrl = sanitizeAssetRef(block.audioUrl, FALLBACK_AUDIO_LABEL);
  if (audioUrl) lines.push(`Âm thanh: ${readStr(block.audioLabel) || 'Audio'} (${audioUrl})`);
  return lines;
}

function formatDividerLines(): string[] { return ['Đường phân cách']; }

function formatSectionRowLines(block: DiffRow): string[] {
  const lines: string[] = [];
  const colCount = readNum(block.columnCount) ?? readRowArray(block.columns).length;
  const layout = readStr(block.layoutPreset) || readStr(block.layoutMode);
  lines.push(`Bố cục: ${colCount} cột${layout ? ` (${layout})` : ''}`);
  pushIfPresent(lines, 'Khoảng cách', block.gapSize);
  pushIfPresent(lines, 'Khung', block.frameStyle);
  readRowArray(block.columns).forEach((col, colIdx) => {
    const pct = readNum(col.widthPercent);
    lines.push(`Cột #${colIdx + 1}${pct !== null ? ` (${pct}%)` : ''}`);
    readRowArray(col.blocks).forEach((child) => {
      const childType = readStr(child.type);
      const childLines = formatStructuredBlockLines(child) ?? [];
      const childHead = getBlockLabel(childType, childType);
      lines.push(`  • ${childHead}: ${childLines.join(' | ')}`);
    });
  });
  return lines;
}

const STRUCTURED_BLOCK_FORMATTERS: Readonly<Record<string, (block: DiffRow) => string[]>> = {
  HEADING: formatHeadingLines,
  IMAGE: formatMediaGalleryLines,
  MEDIA_GALLERY: formatMediaGalleryLines,
  VIDEO: formatVideoLines,
  TIMELINE: formatTimelineBlockLines,
  MAP: formatMapBlockLines,
  CHARACTER: formatCharacterLines,
  COMPARISON_TABLE: formatComparisonTableLines,
  QUIZ: formatQuizLines,
  FAQ: formatFaqLines,
  RESOURCE_LINK: formatResourceLinkLines,
  CALLOUT: formatCalloutLines,
  QUOTE: formatQuoteLines,
  SECTION_ROW: formatSectionRowLines,
  DIVIDER: formatDividerLines,
};

export function formatStructuredBlockLines(block: DiffRow): string[] | null {
  const formatter = STRUCTURED_BLOCK_FORMATTERS[readStr(block.type).toUpperCase()];
  return formatter ? formatter(block) : null;
}
