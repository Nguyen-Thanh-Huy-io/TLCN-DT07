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
const IMAGE_LINE_REGEX = /^!\[([^\]]*)\]\((\S+)\)$/;
const INLINE_TOKEN_REGEX = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;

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
    const imgMatch = IMAGE_LINE_REGEX.exec(trimmed);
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
