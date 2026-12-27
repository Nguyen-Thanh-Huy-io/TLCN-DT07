import { getSafeExternalHref } from '@/utils/common';
import { MAX_CARD_SIDE_LENGTH } from '../constants/flashcard.constants';

export enum FlashcardFormatAction {
  BOLD = 'BOLD',
  ITALIC = 'ITALIC',
  BULLET = 'BULLET',
  UPPERCASE = 'UPPERCASE',
}

export interface FlashcardFormatResult {
  nextValue: string;
  nextStart: number;
  nextEnd: number;
}

export interface FlashcardImageItem {
  alt: string;
  url: string;
}

export enum FlashcardInlineKind {
  TEXT = 'text',
  BOLD = 'bold',
  ITALIC = 'italic',
}

export enum FlashcardBlockKind {
  IMAGE = 'image',
  LINE = 'line',
}

export type FlashcardInlineSegment =
  | { kind: FlashcardInlineKind.TEXT; text: string }
  | { kind: FlashcardInlineKind.BOLD; text: string }
  | { kind: FlashcardInlineKind.ITALIC; text: string };

export type FlashcardRichBlock =
  | { kind: FlashcardBlockKind.IMAGE; alt: string; url: string }
  | { kind: FlashcardBlockKind.LINE; segments: FlashcardInlineSegment[] };

const DEFAULT_PLACEHOLDERS = {
  [FlashcardFormatAction.BOLD]: 'chữ đậm',
  [FlashcardFormatAction.ITALIC]: 'chữ nghiêng',
} as const;

const DEFAULT_IMAGE_ALT = 'Ảnh minh họa';
const BULLET_PREFIX = '• ';
const NESTED_BULLET_INDENT = '\u00A0\u00A0';
const BULLET_LINE_REGEX = /^((?:\u00A0| )*)• (.*)$/;
const TRAILING_SPACES_REGEX = /[ \t\r\n]+$/;
const LEADING_SPACES_REGEX = /^(?:\u00A0| )+/;
const CLOSE_LI_UL = '</li></ul>';
/** Hỗ trợ cả dòng ảnh chuẩn lẫn dòng ảnh vô tình bị bọc `**...**` / `*...*` ở editor cũ. */
const WRAPPED_IMAGE_LINE_REGEX = /^\*{0,2}!\[([^\]]*)\]\((\S+)\)\*{0,2}$/;
const INLINE_TOKEN_REGEX = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;

enum EditorHtmlTag {
  BR = 'BR',
  STRONG = 'STRONG',
  B = 'B',
  EM = 'EM',
  I = 'I',
  UL = 'UL',
  OL = 'OL',
  P = 'P',
  DIV = 'DIV',
}

const BOLD_TAGS = new Set<string>([EditorHtmlTag.STRONG, EditorHtmlTag.B]);
const ITALIC_TAGS = new Set<string>([EditorHtmlTag.EM, EditorHtmlTag.I]);
const LIST_TAGS = new Set<string>([EditorHtmlTag.UL, EditorHtmlTag.OL]);
const BLOCK_CONTAINER_TAGS = new Set<string>([EditorHtmlTag.P, EditorHtmlTag.DIV]);

function clampToMaxLength(
  value: string,
  nextStart: number,
  nextEnd: number,
  maxLength: number,
): FlashcardFormatResult {
  if (value.length <= maxLength) {
    return { nextValue: value, nextStart, nextEnd };
  }
  const clipped = value.slice(0, maxLength);
  return {
    nextValue: clipped,
    nextStart: Math.min(nextStart, maxLength),
    nextEnd: Math.min(nextEnd, maxLength),
  };
}

function wrapSelection(
  value: string,
  start: number,
  end: number,
  marker: string,
  placeholder: string,
  maxLength: number,
): FlashcardFormatResult {
  const before = value.slice(0, start);
  const selected = value.slice(start, end);
  const after = value.slice(end);
  const inner = selected || placeholder;
  const replacement = `${marker}${inner}${marker}`;
  if (before.length + replacement.length + after.length > maxLength) {
    return { nextValue: value, nextStart: start, nextEnd: end };
  }
  const innerStart = before.length + marker.length;
  return {
    nextValue: `${before}${replacement}${after}`,
    nextStart: innerStart,
    nextEnd: innerStart + inner.length,
  };
}

function applyBulletFormat(
  value: string,
  start: number,
  end: number,
  maxLength: number,
): FlashcardFormatResult {
  const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const lineEndIndex = value.indexOf('\n', end);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split('\n');
  const allBulleted = lines.every((line) => line.startsWith(BULLET_PREFIX));
  const formatted = lines
    .map((line) => {
      if (allBulleted) return line.slice(BULLET_PREFIX.length);
      return line.startsWith(BULLET_PREFIX) ? line : `${BULLET_PREFIX}${line}`;
    })
    .join('\n');
  const nextValue = `${value.slice(0, lineStart)}${formatted}${value.slice(lineEnd)}`;
  if (nextValue.length > maxLength) {
    return { nextValue: value, nextStart: start, nextEnd: end };
  }
  return clampToMaxLength(
    nextValue,
    lineStart,
    lineStart + formatted.length,
    maxLength,
  );
}

function applyUppercaseToggle(
  value: string,
  start: number,
  end: number,
  maxLength: number,
): FlashcardFormatResult {
  const hasSelection = end > start;
  const targetStart = hasSelection ? start : 0;
  const targetEnd = hasSelection ? end : value.length;
  const target = value.slice(targetStart, targetEnd);
  if (!target) {
    return { nextValue: value, nextStart: start, nextEnd: end };
  }
  const upper = target.toLocaleUpperCase('vi');
  const transformed =
    target === upper ? target.toLocaleLowerCase('vi') : upper;
  const nextValue = `${value.slice(0, targetStart)}${transformed}${value.slice(targetEnd)}`;
  return clampToMaxLength(
    nextValue,
    targetStart,
    targetStart + transformed.length,
    maxLength,
  );
}

export function applyFlashcardTextFormat(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  action: FlashcardFormatAction,
  maxLength: number = MAX_CARD_SIDE_LENGTH,
): FlashcardFormatResult {
  const start = Math.max(0, Math.min(selectionStart, value.length));
  const end = Math.max(start, Math.min(selectionEnd, value.length));

  switch (action) {
    case FlashcardFormatAction.BOLD:
      return wrapSelection(
        value,
        start,
        end,
        '**',
        DEFAULT_PLACEHOLDERS[FlashcardFormatAction.BOLD],
        maxLength,
      );
    case FlashcardFormatAction.ITALIC:
      return wrapSelection(
        value,
        start,
        end,
        '*',
        DEFAULT_PLACEHOLDERS[FlashcardFormatAction.ITALIC],
        maxLength,
      );
    case FlashcardFormatAction.BULLET:
      return applyBulletFormat(value, start, end, maxLength);
    case FlashcardFormatAction.UPPERCASE:
      return applyUppercaseToggle(value, start, end, maxLength);
    default:
      return { nextValue: value, nextStart: start, nextEnd: end };
  }
}

export function appendFlashcardImageMarkdown(
  value: string,
  imageUrl: string,
  alt: string = DEFAULT_IMAGE_ALT,
  maxLength: number = MAX_CARD_SIDE_LENGTH,
): string {
  const safeUrl = getSafeExternalHref(imageUrl);
  if (!safeUrl) return value;
  const cleanAlt = alt.replace(/[\[\]\r\n]/g, ' ').trim() || DEFAULT_IMAGE_ALT;
  const snippet = `![${cleanAlt}](${safeUrl})`;
  const prefix = value.length === 0 ? '' : value.endsWith('\n') ? '' : '\n';
  const next = `${value}${prefix}${snippet}`;
  return next.length <= maxLength ? next : value;
}

function parseInlineSegments(line: string): FlashcardInlineSegment[] {
  const segments: FlashcardInlineSegment[] = [];
  let cursor = 0;
  INLINE_TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_TOKEN_REGEX.exec(line)) !== null) {
    if (match.index > cursor) {
      segments.push({ kind: FlashcardInlineKind.TEXT, text: line.slice(cursor, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      segments.push({ kind: FlashcardInlineKind.BOLD, text: token.slice(2, -2) });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      segments.push({ kind: FlashcardInlineKind.ITALIC, text: token.slice(1, -1) });
    } else {
      segments.push({ kind: FlashcardInlineKind.TEXT, text: token });
    }
    cursor = match.index + token.length;
  }

  if (cursor < line.length) {
    segments.push({ kind: FlashcardInlineKind.TEXT, text: line.slice(cursor) });
  }
  return segments;
}

export function parseFlashcardRichSegments(raw: string): FlashcardRichBlock[] {
  if (!raw) return [];
  const lines = raw.split(/\r?\n/);
  const blocks: FlashcardRichBlock[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const imgMatch = WRAPPED_IMAGE_LINE_REGEX.exec(trimmed);
    if (imgMatch) {
      const safeUrl = getSafeExternalHref(imgMatch[2]);
      if (safeUrl) {
        blocks.push({
          kind: FlashcardBlockKind.IMAGE,
          alt: imgMatch[1].trim() || DEFAULT_IMAGE_ALT,
          url: safeUrl,
        });
      }
      continue;
    }
    blocks.push({
      kind: FlashcardBlockKind.LINE,
      segments: parseInlineSegments(line),
    });
  }

  return blocks;
}

/** Tách riêng phần chữ và danh sách ảnh minh họa an toàn (phục hồi cả ảnh bị bọc `**...**`). */
export function splitFlashcardTextAndImages(raw: string): {
  textContent: string;
  images: FlashcardImageItem[];
} {
  if (!raw) return { textContent: '', images: [] };
  const lines = raw.split(/\r?\n/);
  const textLines: string[] = [];
  const images: FlashcardImageItem[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const imgMatch = WRAPPED_IMAGE_LINE_REGEX.exec(trimmed);
    if (imgMatch) {
      const safeUrl = getSafeExternalHref(imgMatch[2]);
      if (safeUrl) {
        images.push({
          alt: imgMatch[1].trim() || DEFAULT_IMAGE_ALT,
          url: safeUrl,
        });
      }
      continue;
    }
    textLines.push(line);
  }

  return {
    textContent: textLines.join('\n').replace(/^\n+|\n+$/g, ''),
    images,
  };
}

/** Ghép lại chuỗi lưu trữ tương thích ngược (không cắt ngang URL ảnh khi chạm `maxLength`). */
export function composeFlashcardContent(
  textContent: string,
  images: readonly FlashcardImageItem[],
  maxLength: number = MAX_CARD_SIDE_LENGTH,
): string {
  const imageSnippets: string[] = [];
  let imagesLength = 0;

  for (const img of images) {
    const safeUrl = getSafeExternalHref(img.url);
    if (!safeUrl) continue;
    const cleanAlt = img.alt.replace(/[\[\]\r\n]/g, ' ').trim() || DEFAULT_IMAGE_ALT;
    const snippet = `![${cleanAlt}](${safeUrl})`;
    const sep = imageSnippets.length > 0 ? 1 : 0;
    if (imagesLength + sep + snippet.length > maxLength) continue;
    imageSnippets.push(snippet);
    imagesLength += sep + snippet.length;
  }

  const trimmedText = textContent.replace(/^\n+|\n+$/g, '');
  if (imageSnippets.length === 0) {
    return trimmedText.slice(0, maxLength);
  }

  const imageBlock = imageSnippets.join('\n');
  if (!trimmedText) {
    return imageBlock;
  }

  const availableForText = Math.max(0, maxLength - imageBlock.length - 1);
  if (availableForText === 0) {
    return imageBlock;
  }
  const clippedText = trimmedText.slice(0, availableForText).replace(/\n+$/g, '');
  return clippedText ? `${clippedText}\n${imageBlock}` : imageBlock;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inlineSegmentsToHtml(line: string): string {
  const segments = parseInlineSegments(line);
  return segments
    .map((seg) => {
      const escaped = escapeHtml(seg.text);
      if (seg.kind === FlashcardInlineKind.BOLD) return `<strong>${escaped}</strong>`;
      if (seg.kind === FlashcardInlineKind.ITALIC) return `<em>${escaped}</em>`;
      return escaped;
    })
    .join('');
}

function buildNestedBulletHtml(items: ReadonlyArray<{ depth: number; html: string }>): string {
  const parts: string[] = [];
  let currentDepth = -1;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (currentDepth === -1) {
      parts.push('<ul>');
      currentDepth = 0;
    }
    while (currentDepth < item.depth) {
      parts.push('<ul>');
      currentDepth += 1;
    }
    while (currentDepth > item.depth) {
      parts.push(CLOSE_LI_UL);
      currentDepth -= 1;
    }
    if (i > 0 && items[i - 1].depth === item.depth) {
      parts.push('</li>');
    } else if (i > 0 && items[i - 1].depth > item.depth) {
      parts.push('</li>');
    }
    parts.push(`<li><p>${item.html}</p>`);
  }

  while (currentDepth > 0) {
    parts.push(CLOSE_LI_UL);
    currentDepth -= 1;
  }
  if (currentDepth === 0) {
    parts.push(CLOSE_LI_UL);
  }
  return parts.join('');
}

/** Chuyển phần text lưu trữ sang HTML an toàn để nạp vào TipTap WYSIWYG. */
export function flashcardTextToEditorHtml(textContent: string): string {
  if (!textContent || !textContent.trim()) return '';
  const lines = textContent.split(/\r?\n/);
  const htmlParts: string[] = [];
  let listItems: Array<{ depth: number; html: string }> = [];

  const flushList = () => {
    if (listItems.length === 0) return;
    htmlParts.push(buildNestedBulletHtml(listItems));
    listItems = [];
  };

  for (const line of lines) {
    const bulletMatch = BULLET_LINE_REGEX.exec(line);
    if (bulletMatch) {
      const depth = Math.floor(bulletMatch[1].length / 2);
      listItems.push({ depth, html: inlineSegmentsToHtml(bulletMatch[2]) });
      continue;
    }
    flushList();
    if (!line.trim()) {
      htmlParts.push('<p></p>');
    } else {
      htmlParts.push(`<p>${inlineSegmentsToHtml(line)}</p>`);
    }
  }
  flushList();

  return htmlParts.join('');
}

function serializeInlineNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent ?? '';
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === EditorHtmlTag.BR) return '\n';

  const inner = Array.from(el.childNodes).map(serializeInlineNode).join('');
  if (!inner) return '';
  if (BOLD_TAGS.has(tag)) return `**${inner}**`;
  if (ITALIC_TAGS.has(tag)) return `*${inner}*`;
  return inner;
}

function serializeListElement(listEl: HTMLElement, depth: number, outLines: string[]): void {
  const prefix = `${NESTED_BULLET_INDENT.repeat(depth)}${BULLET_PREFIX}`;
  for (const li of Array.from(listEl.children)) {
    const inlineParts: string[] = [];
    const nestedLists: HTMLElement[] = [];

    for (const child of Array.from(li.childNodes)) {
      if (child.nodeType === Node.ELEMENT_NODE && LIST_TAGS.has((child as HTMLElement).tagName.toUpperCase())) {
        nestedLists.push(child as HTMLElement);
        continue;
      }
      inlineParts.push(serializeInlineNode(child));
    }

    const liText = inlineParts
      .join('')
      .replace(/\n+/g, ' ')
      .replace(LEADING_SPACES_REGEX, '')
      .replace(TRAILING_SPACES_REGEX, '');
    outLines.push(`${prefix}${liText}`);
    for (const nested of nestedLists) {
      serializeListElement(nested, depth + 1, outLines);
    }
  }
}

function serializeBlockNodes(nodes: NodeListOf<ChildNode>): string[] {
  const outLines: string[] = [];
  for (const node of Array.from(nodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = node.textContent ?? '';
      if (txt) outLines.push(txt);
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (LIST_TAGS.has(tag)) {
      serializeListElement(el, 0, outLines);
      continue;
    }

    if (BLOCK_CONTAINER_TAGS.has(tag)) {
      outLines.push(serializeInlineNode(el).replace(TRAILING_SPACES_REGEX, ''));
      continue;
    }

    outLines.push(serializeInlineNode(el).replace(TRAILING_SPACES_REGEX, ''));
  }
  return outLines;
}

function decodeBasicEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function fallbackHtmlToFlashcardText(html: string): string {
  return decodeBasicEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>\s*(?:<p[^>]*>)?/gi, BULLET_PREFIX)
      .replace(/(?:<\/p>)?\s*<\/li>/gi, '\n')
      .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
      .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
      .replace(/<\/(p|div)>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/\n+$/g, '')
    .replace(/^\n+/g, '');
}

/** Chuyển HTML từ TipTap về định dạng chữ gọn lưu DB (`**bold**`, `*italic*`, `• `). */
export function editorHtmlToFlashcardText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return fallbackHtmlToFlashcardText(html);
  }
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const lines = serializeBlockNodes(doc.body.childNodes);
  return lines.join('\n').replace(/^\n+|\n+$/g, '');
}
