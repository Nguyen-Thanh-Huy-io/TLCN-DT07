import { LessonBlockType } from '@/features/lessons/types/editor.types';
import { formatStructuredBlockLines, readStr, sanitizeAssetRef, stripDiffHtml, type DiffRow } from './revision-block-formatters.util';

export type { DiffRow };
export { stripDiffHtml };

export function isDiffEmpty(v: unknown): boolean {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
}

export function stableStringify(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val as DiffRow).sort(([a], [b]) => a.localeCompare(b)))
      : val,
  );
}

/** Coi null, undefined, chuỗi rỗng '' và mảng rỗng [] là tương đương nhau. */
function areDiffValuesEquivalent(a: unknown, b: unknown): boolean {
  if (isDiffEmpty(a) && isDiffEmpty(b)) return true;
  if (isDiffEmpty(a) !== isDiffEmpty(b)) return false;
  return stableStringify(a) === stableStringify(b);
}

export function flattenObjectForDiff(value: unknown, prefix = ''): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? { [prefix]: value } : {};
  }
  return Object.entries(value as DiffRow).reduce<Record<string, unknown>>((acc, [k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const nested = flattenObjectForDiff(v, path);
      if (Object.keys(nested).length > 0) Object.assign(acc, nested);
    } else {
      acc[path] = v;
    }
    return acc;
  }, {});
}

export function getChangedObjectKeys(before: unknown, after: unknown): string[] {
  const b = flattenObjectForDiff(before);
  const a = flattenObjectForDiff(after);
  return [...new Set([...Object.keys(b), ...Object.keys(a)])].filter(
    (k) => !areDiffValuesEquivalent(b[k], a[k]),
  );
}

export function getStructuredBlockLines(block: DiffRow): string[] | null {
  return formatStructuredBlockLines(block);
}

const MEDIA_GALLERY_BLOCK_TYPE = 'MEDIA_GALLERY';

export function getBlockHeadline(block: DiffRow): string {
  const type = readStr(block.type).toUpperCase();
  if (type === LessonBlockType.HEADING) return stripDiffHtml(readStr(block.text));
  if (type === LessonBlockType.COMPARISON_TABLE) {
    const colA = readStr(block.colAName);
    const colB = readStr(block.colBName);
    return readStr(block.title) || (colA && colB ? `${colA} vs ${colB}` : '');
  }
  if (type === LessonBlockType.QUOTE) {
    return stripDiffHtml(readStr(block.quoteText) || readStr(block.text));
  }
  if (type === LessonBlockType.SECTION_ROW) {
    const count = typeof block.columnCount === 'number' ? block.columnCount : 0;
    return count > 0 ? `${count} cột` : '';
  }
  if (type === LessonBlockType.VIDEO) {
    return readStr(block.caption) || sanitizeAssetRef(block.src, 'Tệp video đính kèm');
  }
  if (type === LessonBlockType.IMAGE || type === MEDIA_GALLERY_BLOCK_TYPE) {
    return readStr(block.galleryTitle) || readStr(block.title) || readStr(block.caption) || readStr(block.alt);
  }
  return readStr(block.locationName) || readStr(block.galleryTitle) || readStr(block.title) || readStr(block.name);
}

export enum LineDiffKind {
  SAME = 'same',
  ADD = 'add',
  DEL = 'del',
}

export interface LineDiffItem {
  readonly kind: LineDiffKind;
  readonly text: string;
}

/** So sánh hai danh sách dòng có thứ tự giữ nguyên ngữ cảnh thêm/bỏ/giữ. */
export function computeStructuredLineDiff(
  beforeLines: readonly string[],
  afterLines: readonly string[],
): LineDiffItem[] {
  const aLen = beforeLines.length;
  const bLen = afterLines.length;
  const dp: number[][] = Array.from({ length: aLen + 1 }, () => new Array(bLen + 1).fill(0));
  for (let i = aLen - 1; i >= 0; i -= 1) {
    for (let j = bLen - 1; j >= 0; j -= 1) {
      dp[i][j] =
        beforeLines[i] === afterLines[j]
          ? dp[i + 1][j + 1] + 1
          : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out: LineDiffItem[] = [];
  let i = 0;
  let j = 0;
  while (i < aLen && j < bLen) {
    if (beforeLines[i] === afterLines[j]) {
      out.push({ kind: LineDiffKind.SAME, text: beforeLines[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ kind: LineDiffKind.DEL, text: beforeLines[i] });
      i += 1;
    } else {
      out.push({ kind: LineDiffKind.ADD, text: afterLines[j] });
      j += 1;
    }
  }
  while (i < aLen) out.push({ kind: LineDiffKind.DEL, text: beforeLines[i++] });
  while (j < bLen) out.push({ kind: LineDiffKind.ADD, text: afterLines[j++] });
  return out;
}

const BLOCK_TEXT_KEYS = [
  'title',
  'name',
  'heading',
  'question',
  'years',
  'summary',
  'content',
  'text',
  'caption',
  'alt',
  'description',
] as const;
const SKIPPED_NESTED_KEYS: ReadonlySet<string> = new Set(['id']);
const TIMELINE_NODE_KEYS = ['dateText', 'year', 'endYear', 'articleIds', 'articleId'] as const;

export function blockText(block: unknown): string {
  if (!block || typeof block !== 'object') return typeof block === 'string' ? stripDiffHtml(block) : '';
  if (Array.isArray(block)) return block.map(blockText).filter(Boolean).join('\n');
  const b = block as DiffRow;
  const structured = getStructuredBlockLines(b);
  if (structured) return structured.join('\n');
  const own = BLOCK_TEXT_KEYS
    .map((k) => (typeof b[k] === 'string' ? stripDiffHtml(b[k] as string) : ''))
    .filter(Boolean);
  const nested = Object.entries(b)
    .filter(([k, v]) => typeof v === 'object' && v !== null && !SKIPPED_NESTED_KEYS.has(k))
    .map(([, v]) => blockText(v))
    .filter(Boolean);
  return [...own, ...nested].join('\n');
}

export function isTimelineNode(block: DiffRow): boolean {
  if (typeof block.type === 'string' && block.type.trim()) return false;
  return TIMELINE_NODE_KEYS.some((key) => key in block);
}

function formatTimelineDate(node: DiffRow): string {
  if (typeof node.dateText === 'string' && node.dateText.trim()) return node.dateText.trim();
  if (typeof node.year !== 'number') return '';
  const parts: string[] = [];
  if (typeof node.day === 'number') parts.push(String(node.day));
  if (typeof node.month === 'number') parts.push(String(node.month));
  parts.push(String(node.year));
  const start = parts.join('/');
  return typeof node.endYear === 'number' ? `${start} – ${node.endYear}` : start;
}

export function countTimelineArticles(node: DiffRow): number {
  if (Array.isArray(node.articleIds)) {
    const ids = node.articleIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0);
    return new Set(ids).size;
  }
  if (typeof node.articleId === 'string' && node.articleId.trim()) return 1;
  if (Array.isArray(node.articles)) return node.articles.length;
  return 0;
}

export function timelineNodeTitle(node: DiffRow): string {
  const title = typeof node.title === 'string' && node.title.trim() ? node.title.trim() : '(chưa đặt tiêu đề)';
  const date = formatTimelineDate(node);
  return date ? `Mốc: ${title} (${date})` : `Mốc: ${title}`;
}

function timelineNodeText(node: DiffRow): string {
  const lines: string[] = [];
  const date = formatTimelineDate(node);
  if (date) lines.push(`Thời gian: ${date}`);
  if (typeof node.title === 'string' && node.title.trim()) lines.push(`Tiêu đề: ${node.title.trim()}`);
  if (typeof node.description === 'string' && node.description.trim()) lines.push(stripDiffHtml(node.description));
  lines.push(`${countTimelineArticles(node)} bài viết`);
  return lines.join('\n');
}

export function entryText(block: unknown): string {
  if (block && typeof block === 'object' && !Array.isArray(block) && isTimelineNode(block as DiffRow)) {
    return timelineNodeText(block as DiffRow);
  }
  return blockText(block);
}
