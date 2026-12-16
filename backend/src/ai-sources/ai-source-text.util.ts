import { AI_SOURCE_LIMITS } from './ai-source.constant';

const BLOCK_TEXT_KEYS = [
  'content',
  'text',
  'title',
  'quote',
  'caption',
  'description',
  'label',
] as const;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function collectNestedArrayText(arr: unknown[], target: string[]): void {
  for (const item of arr) {
    if (typeof item === 'string') {
      const clean = stripHtmlTags(item);
      if (clean) target.push(clean);
      continue;
    }
    if (isPlainRecord(item)) {
      target.push(...extractTextFromSingleBlock(item));
    }
  }
}

export function extractTextFromSingleBlock(block: unknown): string[] {
  if (!isPlainRecord(block)) return [];
  const collected: string[] = [];

  for (const key of BLOCK_TEXT_KEYS) {
    const val = block[key];
    if (typeof val === 'string' && val.trim()) {
      const clean = stripHtmlTags(val);
      if (clean) collected.push(clean);
    }
  }

  for (const listKey of ['items', 'rows', 'columns', 'blocks', 'events']) {
    const nested = block[listKey];
    if (Array.isArray(nested)) {
      collectNestedArrayText(nested, collected);
    }
  }
  return collected;
}

/** Trích văn bản thuần từ contentBlocks JSONB của Article hoặc Lesson.content. */
export function extractPlainTextFromBlocks(
  blocks: unknown,
  maxChars: number = AI_SOURCE_LIMITS.ARTICLE_EXCERPT_CHARS,
): string {
  if (!Array.isArray(blocks)) return '';
  const parts: string[] = [];
  for (const block of blocks) {
    parts.push(...extractTextFromSingleBlock(block));
    if (parts.join(' ').length >= maxChars) break;
  }
  return parts.join(' ').slice(0, maxChars);
}

function extractHeadingsFromHtml(html: string): string[] {
  const headings: string[] = [];
  for (const match of html.matchAll(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/gi)) {
    const clean = match[1].replace(/<[^>]+>/g, '').trim();
    if (clean) headings.push(clean);
  }
  return headings;
}

/** Trích các tiêu đề mục (heading) từ JSONB block của Article hoặc Lesson. */
export function extractHeadingsFromBlocks(
  blocks: unknown,
  limit = 6,
): string[] {
  if (!Array.isArray(blocks)) return [];
  const headings: string[] = [];
  for (const rawBlock of blocks) {
    if (!isPlainRecord(rawBlock)) continue;
    if (
      rawBlock.type === 'HEADING' &&
      typeof rawBlock.text === 'string' &&
      rawBlock.text.trim()
    ) {
      headings.push(rawBlock.text.trim());
    }
    if (typeof rawBlock.title === 'string' && rawBlock.title.trim()) {
      headings.push(rawBlock.title.trim());
    }
    if (typeof rawBlock.content === 'string') {
      headings.push(...extractHeadingsFromHtml(rawBlock.content));
    }
    if (headings.length >= limit) break;
  }
  return Array.from(new Set(headings)).slice(0, limit);
}
