import type { LessonTocEntry } from '@/features/lessons/utils/lesson-toc.util';

export interface PreparedBlogHtml {
  htmlWithIds: string;
  tocItems: LessonTocEntry[];
  readingMinutes: number;
}

const WORDS_PER_MINUTE = 220;

const HTML_ENTITY_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/&amp;/g, '&'],
  [/&nbsp;/g, ' '],
  [/&quot;/g, '"'],
  [/&#39;/g, "'"],
  [/&lt;/g, '<'],
  [/&gt;/g, '>'],
];

function stripTagsAndDecode(raw: string): string {
  let clean = raw.replace(/<[^>]+>/g, ' ');
  for (const [pattern, replacement] of HTML_ENTITY_MAP) {
    clean = clean.replace(pattern, replacement);
  }
  return clean.replace(/\s+/g, ' ').trim();
}

function estimateReadingMinutes(html: string): number {
  const plain = stripTagsAndDecode(html);
  if (!plain) return 1;
  const wordCount = plain.split(' ').filter(Boolean).length;
  return Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE));
}

function resolveHeadingId(attrs: string, nextIndex: number): { id: string; nextAttrs: string } {
  const idMatch = attrs.match(/\bid\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
  const existingId = (idMatch?.[1] ?? idMatch?.[2] ?? '').trim();
  if (existingId) {
    return { id: existingId, nextAttrs: attrs };
  }
  const generatedId = `blog-sec-${nextIndex}`;
  return { id: generatedId, nextAttrs: `${attrs} id="${generatedId}"` };
}

export function prepareBlogArticleHtml(html: string): PreparedBlogHtml {
  if (!html.trim()) {
    return { htmlWithIds: '', tocItems: [], readingMinutes: 1 };
  }

  const tocItems: LessonTocEntry[] = [];
  let headingCounter = 0;

  const htmlWithIds = html.replace(
    /<h([123])(\s[^>]*)?>([\s\S]*?)<\/h\1>/gi,
    (fullMatch, levelRaw: string, attrsRaw: string | undefined, innerHtml: string) => {
      const text = stripTagsAndDecode(innerHtml);
      if (!text) return fullMatch;

      headingCounter += 1;
      const level = Math.min(3, Math.max(1, Number(levelRaw) || 2));
      const attrs = attrsRaw ?? '';
      const { id, nextAttrs } = resolveHeadingId(attrs, headingCounter);

      tocItems.push({ id, text, level });
      return `<h${level}${nextAttrs}>${innerHtml}</h${level}>`;
    },
  );

  return {
    htmlWithIds,
    tocItems,
    readingMinutes: estimateReadingMinutes(html),
  };
}
