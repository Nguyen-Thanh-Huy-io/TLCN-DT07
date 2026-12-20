import { BlogCalloutTone, StoryBlockTypeEnum } from '@/constants/enums';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import type {
  CalloutBlockData,
  HeadingBlockData,
  ImageBlockData,
  LessonBlockItem,
  QuoteBlockData,
  TextBlockData,
  VideoBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockRegistry } from '@/features/lessons/plugins/block-plugin.registry';

export const BLOG_BASIC_BLOCK_TYPES: readonly LessonBlockType[] = [
  LessonBlockType.TEXT,
  LessonBlockType.HEADING,
  LessonBlockType.IMAGE,
  LessonBlockType.VIDEO,
  LessonBlockType.QUOTE,
  LessonBlockType.CALLOUT,
  LessonBlockType.DIVIDER,
];

const CMS_LESSON_BLOCK_VALUES = new Set<string>(Object.values(LessonBlockType));

export function isCmsLessonBlockType(value: unknown): value is LessonBlockType {
  return typeof value === 'string' && CMS_LESSON_BLOCK_VALUES.has(value);
}

const stripHtmlText = (value?: string): string =>
  (value || '').replace(/<[^>]+>/g, '').trim();

const CMS_NON_EMPTY_PREDICATES: Partial<
  Record<LessonBlockType, (block: LessonBlockItem) => boolean>
> = {
  [LessonBlockType.DIVIDER]: () => true,
  [LessonBlockType.TEXT]: (block) =>
    stripHtmlText((block as TextBlockData).content).length > 0,
  [LessonBlockType.HEADING]: (block) =>
    Boolean((block as HeadingBlockData).text?.trim()),
  [LessonBlockType.IMAGE]: (block) => {
    const img = block as ImageBlockData;
    const hasGalleryItem = Array.isArray(img.mediaItems)
      && img.mediaItems.some((item) => Boolean(item?.url?.trim()));
    return Boolean(img.src?.trim() || img.caption?.trim() || hasGalleryItem);
  },
  [LessonBlockType.VIDEO]: (block) => {
    const vid = block as VideoBlockData;
    return Boolean(vid.src?.trim() || vid.caption?.trim());
  },
  [LessonBlockType.QUOTE]: (block) =>
    Boolean((block as QuoteBlockData).quoteText?.trim()),
  [LessonBlockType.CALLOUT]: (block) => {
    const callout = block as CalloutBlockData;
    return Boolean(
      callout.title?.trim() || stripHtmlText(callout.content).length > 0,
    );
  },
};

export function isCmsLessonBlockNonEmpty(block: LessonBlockItem): boolean {
  const predicate = CMS_NON_EMPTY_PREDICATES[block.type];
  return predicate ? predicate(block) : true;
}

export interface BlogKeyPointItem {
  id: string;
  label?: string;
  text: string;
}

export interface StoryBlock {
  id: string;
  type: StoryBlockTypeEnum;
  heading?: string;
  text?: string;
  caption?: string;
  imageUrl?: string;
  quoteText?: string;
  quoteAuthor?: string;
  calloutTone?: BlogCalloutTone;
  items?: BlogKeyPointItem[];
}

let blogBlockSeq = 0;
export function nextBlogBlockId(prefix: string): string {
  blogBlockSeq += 1;
  return `${prefix}-${Date.now()}-${blogBlockSeq}`;
}

export function createKeyPointItem(): BlogKeyPointItem {
  return { id: nextBlogBlockId('kp'), label: '', text: '' };
}

export const BLOG_CALLOUT_TONE_META: Record<
  BlogCalloutTone,
  { label: string; borderClass: string; bgClass: string; titleClass: string }
> = {
  [BlogCalloutTone.NOTE]: {
    label: 'Ghi chú sử liệu',
    borderClass: 'border-[#8C6239]',
    bgClass: 'bg-[#FAF6EA]',
    titleClass: 'text-[#6B4E25]',
  },
  [BlogCalloutTone.HIGHLIGHT]: {
    label: 'Điểm nhấn quan trọng',
    borderClass: 'border-[#7A1F24]',
    bgClass: 'bg-[#FDF4F3]',
    titleClass: 'text-[#7A1F24]',
  },
  [BlogCalloutTone.INSIGHT]: {
    label: 'Góc nhìn sử học',
    borderClass: 'border-emerald-700',
    bgClass: 'bg-emerald-50/75',
    titleClass: 'text-emerald-900',
  },
};

export interface BlogBlockDefinition {
  readonly type: StoryBlockTypeEnum;
  readonly label: string;
  readonly buttonLabel: string;
  readonly createDefault: () => StoryBlock;
}

export const BLOG_BLOCK_REGISTRY: Record<StoryBlockTypeEnum, BlogBlockDefinition> = {
  [StoryBlockTypeEnum.PARAGRAPH]: {
    type: StoryBlockTypeEnum.PARAGRAPH,
    label: 'Đoạn văn',
    buttonLabel: '+ Đoạn văn',
    createDefault: () => ({
      id: nextBlogBlockId('paragraph'),
      type: StoryBlockTypeEnum.PARAGRAPH,
      heading: '',
      text: '',
    }),
  },
  [StoryBlockTypeEnum.IMAGE]: {
    type: StoryBlockTypeEnum.IMAGE,
    label: 'Hình ảnh',
    buttonLabel: '+ Ảnh',
    createDefault: () => ({
      id: nextBlogBlockId('image'),
      type: StoryBlockTypeEnum.IMAGE,
      caption: '',
      imageUrl: '',
    }),
  },
  [StoryBlockTypeEnum.QUOTE]: {
    type: StoryBlockTypeEnum.QUOTE,
    label: 'Trích dẫn sử liệu',
    buttonLabel: '+ Trích dẫn',
    createDefault: () => ({
      id: nextBlogBlockId('quote'),
      type: StoryBlockTypeEnum.QUOTE,
      quoteText: '',
      quoteAuthor: '',
    }),
  },
  [StoryBlockTypeEnum.CALLOUT]: {
    type: StoryBlockTypeEnum.CALLOUT,
    label: 'Hộp nhấn mạnh',
    buttonLabel: '+ Hộp nhấn mạnh',
    createDefault: () => ({
      id: nextBlogBlockId('callout'),
      type: StoryBlockTypeEnum.CALLOUT,
      calloutTone: BlogCalloutTone.NOTE,
      heading: '',
      text: '',
    }),
  },
  [StoryBlockTypeEnum.KEY_POINTS]: {
    type: StoryBlockTypeEnum.KEY_POINTS,
    label: 'Điểm chính / Mốc ngắn',
    buttonLabel: '+ Điểm chính',
    createDefault: () => ({
      id: nextBlogBlockId('keypoints'),
      type: StoryBlockTypeEnum.KEY_POINTS,
      heading: '',
      items: [createKeyPointItem(), createKeyPointItem()],
    }),
  },
  [StoryBlockTypeEnum.DIVIDER]: {
    type: StoryBlockTypeEnum.DIVIDER,
    label: 'Đường phân cách',
    buttonLabel: '+ Phân cách',
    createDefault: () => ({
      id: nextBlogBlockId('divider'),
      type: StoryBlockTypeEnum.DIVIDER,
    }),
  },
};

export const BLOG_BLOCK_DEFINITIONS: readonly BlogBlockDefinition[] = [
  BLOG_BLOCK_REGISTRY[StoryBlockTypeEnum.PARAGRAPH],
  BLOG_BLOCK_REGISTRY[StoryBlockTypeEnum.IMAGE],
  BLOG_BLOCK_REGISTRY[StoryBlockTypeEnum.QUOTE],
  BLOG_BLOCK_REGISTRY[StoryBlockTypeEnum.CALLOUT],
  BLOG_BLOCK_REGISTRY[StoryBlockTypeEnum.KEY_POINTS],
  BLOG_BLOCK_REGISTRY[StoryBlockTypeEnum.DIVIDER],
];

export function isStoryBlockNonEmpty(block: StoryBlock): boolean {
  switch (block.type) {
    case StoryBlockTypeEnum.PARAGRAPH:
      return Boolean(block.text?.trim() || block.heading?.trim());
    case StoryBlockTypeEnum.IMAGE:
      return Boolean(block.caption?.trim() || block.imageUrl?.trim());
    case StoryBlockTypeEnum.QUOTE:
      return Boolean(block.quoteText?.trim());
    case StoryBlockTypeEnum.CALLOUT:
      return Boolean(block.text?.trim() || block.heading?.trim());
    case StoryBlockTypeEnum.KEY_POINTS:
      return Boolean(
        block.items?.some((it) => it.text?.trim() || it.label?.trim()),
      );
    case StoryBlockTypeEnum.DIVIDER:
      return true;
    default:
      return false;
  }
}

export function serializeStoryBlock(
  block: StoryBlock,
  fallbackCoverUrl?: string | null,
): Record<string, unknown> {
  switch (block.type) {
    case StoryBlockTypeEnum.PARAGRAPH:
      return {
        id: block.id,
        type: block.type,
        heading: block.heading?.trim() ?? '',
        text: block.text?.trim() ?? '',
      };
    case StoryBlockTypeEnum.IMAGE:
      return {
        id: block.id,
        type: block.type,
        caption: block.caption?.trim() ?? '',
        imageUrl: block.imageUrl || fallbackCoverUrl || null,
      };
    case StoryBlockTypeEnum.QUOTE:
      return {
        id: block.id,
        type: block.type,
        quoteText: block.quoteText?.trim() ?? '',
        quoteAuthor: block.quoteAuthor?.trim() ?? '',
      };
    case StoryBlockTypeEnum.CALLOUT:
      return {
        id: block.id,
        type: block.type,
        calloutTone: block.calloutTone ?? BlogCalloutTone.NOTE,
        heading: block.heading?.trim() ?? '',
        text: block.text?.trim() ?? '',
      };
    case StoryBlockTypeEnum.KEY_POINTS:
      return {
        id: block.id,
        type: block.type,
        heading: block.heading?.trim() ?? '',
        items: (block.items ?? [])
          .filter((it) => it.text?.trim() || it.label?.trim())
          .map((it) => ({
            id: it.id,
            ...(it.label?.trim() ? { label: it.label.trim() } : {}),
            text: it.text?.trim() ?? '',
          })),
      };
    case StoryBlockTypeEnum.DIVIDER:
      return { id: block.id, type: block.type };
  }
}

export const escapeBlogHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

export const splitBlogParagraphs = (value: string): string[] =>
  (value || '')
    .split(/\n{2,}|\r\n\r\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.replace(/\r\n/g, '\n'));

const buildParagraphHtml = (value: string): string =>
  splitBlogParagraphs(value)
    .map((paragraph) => `<p>${escapeBlogHtml(paragraph).replace(/\n/g, '<br />')}</p>`)
    .join('');

const META_TYPE = 'meta';
const METADATA_KIND = 'metadata';

const isMetadataBlock = (candidate: Record<string, unknown>): boolean =>
  (candidate.type === META_TYPE && candidate.kind === METADATA_KIND) ||
  candidate.type === METADATA_KIND ||
  candidate.kind === METADATA_KIND;

const CALLOUT_INLINE_STYLE: Record<BlogCalloutTone, string> = {
  [BlogCalloutTone.NOTE]: 'border-left:4px solid #8C6239;background:#FAF6EA;color:#2D1A10;',
  [BlogCalloutTone.HIGHLIGHT]: 'border-left:4px solid #7A1F24;background:#FDF4F3;color:#2D1A10;',
  [BlogCalloutTone.INSIGHT]: 'border-left:4px solid #047857;background:#ECFDF5;color:#14332A;',
};

type BlogBlockHtmlStrategy = (candidate: Record<string, unknown>) => string;

const BLOG_BLOCK_HTML_STRATEGIES: Partial<Record<StoryBlockTypeEnum, BlogBlockHtmlStrategy>> = {
  [StoryBlockTypeEnum.PARAGRAPH]: (candidate) => {
    const heading = typeof candidate.heading === 'string' ? candidate.heading.trim() : '';
    const text = typeof candidate.text === 'string' ? candidate.text.trim() : '';
    const headingHtml = heading ? `<h3>${escapeBlogHtml(heading)}</h3>` : '';
    const textHtml = text ? buildParagraphHtml(text) : '';
    return `${headingHtml}${textHtml}`;
  },
  [StoryBlockTypeEnum.IMAGE]: (candidate) => {
    const imageUrl = typeof candidate.imageUrl === 'string' ? candidate.imageUrl.trim() : '';
    if (!imageUrl) return '';
    const caption = typeof candidate.caption === 'string' ? candidate.caption.trim() : '';
    const figureCaption = caption ? `<figcaption>${escapeBlogHtml(caption)}</figcaption>` : '';
    return `<figure><img src="${escapeBlogHtml(imageUrl)}" alt="${escapeBlogHtml(caption || 'Hình ảnh trong bài viết')}" />${figureCaption}</figure>`;
  },
  [StoryBlockTypeEnum.QUOTE]: (candidate) => {
    const quoteText = typeof candidate.quoteText === 'string' ? candidate.quoteText.trim() : '';
    if (!quoteText) return '';
    const quoteAuthor =
      typeof candidate.quoteAuthor === 'string' ? candidate.quoteAuthor.trim() : '';
    const citeHtml = quoteAuthor
      ? `<footer style="margin-top:0.5rem;font-size:0.875rem;font-style:normal;font-weight:600;color:#6B4E25;">— ${escapeBlogHtml(quoteAuthor)}</footer>`
      : '';
    return `<blockquote>${escapeBlogHtml(quoteText).replace(/\n/g, '<br />')}${citeHtml}</blockquote>`;
  },
  [StoryBlockTypeEnum.CALLOUT]: (candidate) => {
    const heading = typeof candidate.heading === 'string' ? candidate.heading.trim() : '';
    const text = typeof candidate.text === 'string' ? candidate.text.trim() : '';
    if (!heading && !text) return '';
    const rawTone = candidate.calloutTone as BlogCalloutTone;
    const tone = Object.values(BlogCalloutTone).includes(rawTone)
      ? rawTone
      : BlogCalloutTone.NOTE;
    const headingHtml = heading
      ? `<div style="font-weight:700;font-size:0.95rem;margin-bottom:0.35rem;">${escapeBlogHtml(heading)}</div>`
      : '';
    const bodyHtml = text ? buildParagraphHtml(text) : '';
    return `<aside style="margin:1.5rem 0;border-radius:14px;padding:1rem 1.25rem;${CALLOUT_INLINE_STYLE[tone]}">${headingHtml}${bodyHtml}</aside>`;
  },
  [StoryBlockTypeEnum.KEY_POINTS]: (candidate) => {
    const rawItems = Array.isArray(candidate.items) ? candidate.items : [];
    const items = rawItems.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object') &&
        Boolean(
          (typeof (item as Record<string, unknown>).text === 'string' &&
            String((item as Record<string, unknown>).text).trim()) ||
            (typeof (item as Record<string, unknown>).label === 'string' &&
              String((item as Record<string, unknown>).label).trim()),
        ),
    );
    if (items.length === 0) return '';
    const heading = typeof candidate.heading === 'string' ? candidate.heading.trim() : '';
    const headingHtml = heading ? `<h3>${escapeBlogHtml(heading)}</h3>` : '';
    const listHtml = items
      .map((item) => {
        const label = typeof item.label === 'string' ? item.label.trim() : '';
        const text = typeof item.text === 'string' ? item.text.trim() : '';
        const labelHtml = label
          ? `<strong style="color:#7A1F24;margin-right:0.4rem;">${escapeBlogHtml(label)}:</strong>`
          : '';
        return `<li style="margin-bottom:0.45rem;">${labelHtml}${escapeBlogHtml(text)}</li>`;
      })
      .join('');
    return `<div style="margin:1.5rem 0;border:1px solid #E2D5B8;border-radius:16px;background:#FAF7F0;padding:1.1rem 1.35rem;">${headingHtml}<ul style="margin:0.5rem 0 0;padding-left:1.25rem;list-style:disc;">${listHtml}</ul></div>`;
  },
  [StoryBlockTypeEnum.DIVIDER]: () =>
    '<hr style="margin:2rem auto;border:0;border-top:1px solid #D8C8AA;width:65%;" />',
};

function renderLegacyFallbackHtml(candidate: Record<string, unknown>): string {
  if (typeof candidate.content === 'string' && candidate.content.trim()) {
    return buildParagraphHtml(candidate.content);
  }
  const heading = typeof candidate.heading === 'string' ? candidate.heading.trim() : '';
  const text = typeof candidate.text === 'string' ? candidate.text.trim() : '';
  if (heading || text) {
    return BLOG_BLOCK_HTML_STRATEGIES[StoryBlockTypeEnum.PARAGRAPH]!(candidate);
  }
  if (typeof candidate.quoteText === 'string' && candidate.quoteText.trim()) {
    return BLOG_BLOCK_HTML_STRATEGIES[StoryBlockTypeEnum.QUOTE]!(candidate);
  }
  if (typeof candidate.imageUrl === 'string' && candidate.imageUrl.trim()) {
    return BLOG_BLOCK_HTML_STRATEGIES[StoryBlockTypeEnum.IMAGE]!(candidate);
  }
  return '';
}

export function renderBlogBlocksToHtml(contentBlocks: unknown): string {
  if (!Array.isArray(contentBlocks)) return '';

  return contentBlocks
    .map((block) => {
      if (!block || typeof block !== 'object') return '';
      const candidate = block as Record<string, unknown>;
      if (isMetadataBlock(candidate)) return '';

      if (isCmsLessonBlockType(candidate.type)) {
        return LessonBlockRegistry.blockToHtml(candidate as unknown as LessonBlockItem);
      }

      const blockType = candidate.type as StoryBlockTypeEnum;
      const strategy = BLOG_BLOCK_HTML_STRATEGIES[blockType];
      return strategy ? strategy(candidate) : renderLegacyFallbackHtml(candidate);
    })
    .filter(Boolean)
    .join('');
}
