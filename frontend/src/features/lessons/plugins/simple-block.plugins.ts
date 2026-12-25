import { LessonBlockType, createDefaultQuestion, QuizQuestionType } from '../types/editor.types';
import {
  CharacterBlockData, ComparisonTableBlockData, DividerBlockData, DocumentDisplayMode,
  FaqBlockData,
  HeadingBlockData, ImageBlockData, LessonBlockItem, MapBlockData, MapDisplayMode, MapTilePreset, MediaAssetKind, QuizBlockData,
  QuoteBlockData, ResourceLinkBlockData,
  RowGapSize, RowLayoutMode, RowLayoutPresetId, RowSectionBlockData, RowVerticalAlign, TextBlockData,
  VideoBlockData,
} from '../types/block-builder.types';
import {
  FAQ_DEFAULT_TITLE,
  FAQ_INITIAL_VISIBLE_DEFAULT,
} from '../constants/lesson.constants';
import {
  INTERACTIVE_FAQ_PLACEHOLDER_ATTR,
  getValidFaqItems,
} from '../utils/faq-block.strategy';
import { BlockPlugin, BlockWidth, escapeHtml, renderSafeRichTextHtml, safeUrl, normalizeVideoEmbedUrl, renderCollapsibleDetail } from './block-plugin.registry';
import { SAMPLE_REMOTE_LINKS } from '@/constants/routes';
import { RowLayoutStrategy, createBlockUUID } from '../strategies/row-layout.strategy';
import { getInitials, sanitizeRichHtml } from '@/utils/common';
import {
  INTERACTIVE_MAP_PLACEHOLDER_ATTR,
  normalizeMapBlock,
} from '../utils/antique-map.strategy';
import {
  INTERACTIVE_COMPARISON_PLACEHOLDER_ATTR,
  isInteractiveComparisonTableBlock,
} from '../utils/comparison-table.strategy';
import {
  INTERACTIVE_IMAGE_PLACEHOLDER_ATTR,
  INTERACTIVE_VIDEO_PLACEHOLDER_ATTR,
  getValidMediaGalleryItems,
  isExternalEmbedVideoUrl,
  isMediaGalleryBlock,
  isUploadedOrInteractiveImageBlock,
  isUploadedVideoBlock,
  resolveMediaAssetKind,
} from '../utils/interactive-media.strategy';
import {
  LESSON_QUIZ_DEFAULT_TITLE,
  LESSON_QUIZ_PLACEHOLDER_ATTR,
  quizBlockQuestions,
} from '../utils/lesson-quiz.util';

// --- character-block.plugin.ts ---
const CHARACTER_CARD_CLASSES = {
  ROOT: 'hisgo-character-block',
  HEADER: 'hisgo-character-header',
  AVATAR: 'hisgo-character-avatar',
  META: 'hisgo-character-meta',
  BODY: 'hisgo-character-body',
} as const;

const CHARACTER_FALLBACK_ICON_SVG =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"></path></svg>';

function renderCharacterAvatar(name: string, avatarUrl?: string): {
  html: string;
  initialsAttr: string;
} {
  const trimmedName = name.trim();
  const initials = trimmedName ? getInitials(trimmedName) : '';
  const initialsAttr = initials ? ` data-initials="${escapeHtml(initials)}"` : '';
  const safeAvatarUrl = safeUrl(avatarUrl);
  if (safeAvatarUrl !== '#') {
    return {
      html: `<img src="${safeAvatarUrl}" alt="${escapeHtml(trimmedName || 'Nhân vật lịch sử')}" />`,
      initialsAttr,
    };
  }
  if (initials) {
    return {
      html: `<span class="hisgo-character-avatar-fallback" aria-hidden="true">${escapeHtml(initials)}</span>`,
      initialsAttr,
    };
  }
  return {
    html: CHARACTER_FALLBACK_ICON_SVG,
    initialsAttr: '',
  };
}

export const characterBlockPlugin: BlockPlugin<CharacterBlockData> = {
  type: LessonBlockType.CHARACTER,
  createDefault: (id: string, defaultWidth: BlockWidth): CharacterBlockData => ({
    id,
    type: LessonBlockType.CHARACTER,
    width: defaultWidth,
    name: '',
    years: '',
    summary: '',
    avatarUrl: '',
  }),
  toHtml: (block: CharacterBlockData): string => {
    const safeName = escapeHtml(block.name);
    const safeYears = escapeHtml(block.years);
    const safeSummary = renderSafeRichTextHtml(block.summary);
    const avatar = renderCharacterAvatar(block.name || '', block.avatarUrl);
    const bodyHtml =
      safeSummary || block.detailContent
        ? `<div class="${CHARACTER_CARD_CLASSES.BODY}">
            ${safeSummary ? `<div class="hisgo-character-summary hisgo-rich-inline">${safeSummary}</div>` : ''}
            ${renderCollapsibleDetail(block.detailContent)}
          </div>`
        : '';

    return `
      <div class="${CHARACTER_CARD_CLASSES.ROOT}">
        <div class="${CHARACTER_CARD_CLASSES.HEADER}">
          <div class="${CHARACTER_CARD_CLASSES.AVATAR}"${avatar.initialsAttr}>${avatar.html}</div>
          <div class="${CHARACTER_CARD_CLASSES.META}">
            <div class="hisgo-character-eyebrow">Nhân vật lịch sử</div>
            <h4 class="hisgo-character-name">${safeName}</h4>
            ${block.role ? `<div class="hisgo-character-role">${escapeHtml(block.role)}</div>` : ''}
            ${safeYears ? `<span class="hisgo-character-years">${safeYears}</span>` : ''}
          </div>
        </div>
        ${bodyHtml}
      </div>`;
  },
};

// --- comparison-table-block.plugin.ts ---
interface LegacyGenericTablePayload { title?: string; headers: unknown[]; rows: unknown[][] }

function extractLegacyGenericTable(block: ComparisonTableBlockData): LegacyGenericTablePayload | null {
  const candidate = (block as ComparisonTableBlockData & { data?: unknown }).data;
  if (!candidate || typeof candidate !== 'object') return null;
  const record = candidate as Record<string, unknown>;
  if (!Array.isArray(record.headers) || !Array.isArray(record.rows)) return null;
  return {
    title: typeof record.title === 'string' ? record.title : undefined,
    headers: record.headers,
    rows: record.rows.filter((r): r is unknown[] => Array.isArray(r)),
  };
}

export const comparisonTableBlockPlugin: BlockPlugin<ComparisonTableBlockData> = {
  type: LessonBlockType.COMPARISON_TABLE,
  createDefault: (id: string, defaultWidth: BlockWidth): ComparisonTableBlockData => ({
    id, type: LessonBlockType.COMPARISON_TABLE, width: defaultWidth,
    title: 'Bảng so sánh tương quan lực lượng',
    colAName: 'Quân đội Nhân dân Việt Nam',
    colBName: 'Quân đội Viễn chinh Pháp',
    rows: [
      { criteria: 'Quân số chủ lực', colA: 'Khoảng 55.000 quân', colB: '16.200 quân đồn trú' },
      { criteria: 'Phương châm tác chiến', colA: 'Đánh chắc, tiến chắc', colB: 'Pháo đài bất khả xâm phạm' },
    ],
  }),
  toHtml: (block: ComparisonTableBlockData): string => {
    const genericData = extractLegacyGenericTable(block);
    if (genericData) {
      const headersHtml = genericData.headers.map((h) => `<th>${escapeHtml(String(h))}</th>`).join('');
      const rowsHtml = genericData.rows
        .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`)
        .join('');
      const safeTitle = escapeHtml(block.title || genericData.title || 'Bảng niên biểu tư liệu');
      return `<div class="hisgo-table-wrap">${safeTitle ? `<p class="hisgo-table-title hisgo-table-title--display">${safeTitle}</p>` : ''}<table class="hisgo-table"><thead><tr>${headersHtml}</tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
    }
    if (isInteractiveComparisonTableBlock(block)) {
      return `<div class="hisgo-interactive-comparison-host" ${INTERACTIVE_COMPARISON_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}"></div>`;
    }
    const safeTitle = escapeHtml(block.title || 'Bảng so sánh tương quan:');
    const rowsHtml = (block.rows || [])
      .map((r) => `<tr><td><strong>${escapeHtml(r.criteria)}</strong></td><td>${escapeHtml(r.colA)}</td><td>${escapeHtml(r.colB)}</td></tr>`)
      .join('');
    return `<div class="hisgo-table-wrap"><p class="hisgo-table-title">${safeTitle}</p><table class="hisgo-table"><thead><tr><th>Tiêu chí</th><th>${escapeHtml(block.colAName)}</th><th>${escapeHtml(block.colBName)}</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
  },
};

// --- divider-block.plugin.ts ---
export const dividerBlockPlugin: BlockPlugin<DividerBlockData> = {
  type: LessonBlockType.DIVIDER,
  createDefault: (id: string, defaultWidth: BlockWidth): DividerBlockData => ({
    id,
    type: LessonBlockType.DIVIDER,
    width: defaultWidth,
  }),
  toHtml: (): string => `<hr class="hisgo-divider" />`,
};

// --- heading-block.plugin.ts ---
export const headingBlockPlugin: BlockPlugin<HeadingBlockData> = {
  type: LessonBlockType.HEADING,
  createDefault: (id: string, defaultWidth: BlockWidth): HeadingBlockData => ({
    id,
    type: LessonBlockType.HEADING,
    width: defaultWidth,
    level: 2,
    text: 'Tiêu đề phân mục mới',
  }),
  toHtml: (block: HeadingBlockData): string => {
    const level = block.level && block.level >= 1 && block.level <= 6 ? block.level : 2;
    const tag = `h${level}`;
    return `<${tag} class="hisgo-heading">${escapeHtml(block.text)}</${tag}>`;
  },
};

function compileSingleNonImageHtml(block: ImageBlockData, kind: MediaAssetKind): string {
  const safeCaption = escapeHtml(block.caption || block.fileName || '');
  const src = safeUrl(block.src);
  if (kind === MediaAssetKind.AUDIO) {
    return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><figure class="hisgo-media-audio"><audio controls preload="metadata" src="${src}"></audio>${safeCaption ? `<figcaption class="hisgo-image-caption">${safeCaption}</figcaption>` : ''}</figure></div>`;
  }
  if (kind === MediaAssetKind.DOCUMENT) {
    const label = safeCaption || 'Tài liệu đính kèm';
    const embedHtml =
      block.documentDisplayMode === DocumentDisplayMode.EMBED
        ? `<iframe src="${src}" title="${label}" class="hisgo-media-document-embed" style="width:100%;height:520px;border:0;border-radius:10px;margin-top:10px;"></iframe>`
        : '';
    return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><div class="hisgo-media-document"><a href="${src}" target="_blank" rel="noopener noreferrer">${label}</a>${embedHtml}</div></div>`;
  }
  if (isExternalEmbedVideoUrl(block.src)) {
    const embedUrl = normalizeVideoEmbedUrl(block.src);
    if (!embedUrl) return '';
    return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><div class="hisgo-video-wrap"><iframe src="${safeUrl(embedUrl)}" class="hisgo-video-iframe" allowfullscreen></iframe></div></div>`;
  }
  return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><figure class="hisgo-video-figure"><video controls preload="metadata" src="${src}" class="hisgo-video-native"></video>${safeCaption ? `<figcaption class="hisgo-image-caption">${safeCaption}</figcaption>` : ''}</figure></div>`;
}

function compileMediaGalleryFallbackHtml(block: ImageBlockData): string {
  const items = getValidMediaGalleryItems(block);
  if (items.length === 0) return '';
  const heading = block.galleryTitle?.trim()
    ? `<h4 class="hisgo-media-gallery-title">${escapeHtml(block.galleryTitle.trim())}</h4>`
    : '';
  const thumbs = items
    .map((item) => {
      if (item.kind === MediaAssetKind.IMAGE) {
        return `<img src="${safeUrl(item.url)}" alt="${escapeHtml(item.caption || item.title || '')}" class="hisgo-media-gallery-thumb" />`;
      }
      return `<a href="${safeUrl(item.url)}" target="_blank" rel="noopener noreferrer" class="hisgo-media-gallery-link">${escapeHtml(item.title || item.caption || item.fileName || item.kind)}</a>`;
    })
    .join('');
  return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><div class="hisgo-media-gallery-fallback">${heading}<div class="hisgo-media-gallery-strip">${thumbs}</div></div></div>`;
}

// --- image-block.plugin.ts ---
export const imageBlockPlugin: BlockPlugin<ImageBlockData> = {
  type: LessonBlockType.IMAGE,
  createDefault: (id: string, defaultWidth: BlockWidth): ImageBlockData => ({
    id,
    type: LessonBlockType.IMAGE,
    width: defaultWidth,
    src: '',
    alt: '',
    caption: '',
  }),
  toHtml: (block: ImageBlockData): string => {
    if (isMediaGalleryBlock(block)) {
      return compileMediaGalleryFallbackHtml(block);
    }
    if (!block.src) return '';
    const kind = resolveMediaAssetKind(block);
    if (kind !== MediaAssetKind.IMAGE) {
      return compileSingleNonImageHtml(block, kind);
    }
    const safeCaption = escapeHtml(block.caption);
    const figureHtml = `
      <figure class="hisgo-image-figure">
        <img src="${safeUrl(block.src)}" alt="${escapeHtml(block.alt)}" class="hisgo-image-img" />
        ${safeCaption ? `<figcaption class="hisgo-image-caption">${safeCaption}</figcaption>` : ''}
      </figure>`;
    if (!isUploadedOrInteractiveImageBlock(block)) {
      return figureHtml;
    }
    return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host">${figureHtml}</div>`;
  },
};

// --- map-block.plugin.ts ---
export const mapBlockPlugin: BlockPlugin<MapBlockData> = {
  type: LessonBlockType.MAP,
  createDefault: (id: string, defaultWidth: BlockWidth): MapBlockData => ({
    id,
    type: LessonBlockType.MAP,
    width: defaultWidth,
    locationName: '',
    description: '',
    mode: MapDisplayMode.GEO_MAP,
    tilePreset: MapTilePreset.ANTIQUE_TERRAIN,
    eraText: '',
    coordinatesText: '',
    centerLat: undefined,
    centerLng: undefined,
    zoom: 5,
    showRoute: false,
    pins: [],
  }),
  toHtml: (block: MapBlockData): string => {
    const norm = normalizeMapBlock(block);
    const metaParts: string[] = [];
    if (norm.eraText) metaParts.push(`<span class="hisgo-map-meta-pill">${escapeHtml(norm.eraText)}</span>`);
    if (norm.coordinatesText) metaParts.push(`<span class="hisgo-map-meta-coord">${escapeHtml(norm.coordinatesText)}</span>`);
    const pinsHtml = norm.pins.length > 0
      ? `<div class="hisgo-map-pin-strip">${norm.pins
          .map((p, i) => `<span class="hisgo-map-pin-chip">${i + 1}. ${escapeHtml(p.label)}</span>`)
          .join('')}</div>`
      : '';
    return `
      <div ${INTERACTIVE_MAP_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-map-host">
        <div class="hisgo-map-block">
          <div class="hisgo-map-header">
            <span class="hisgo-map-eyebrow">Đồ bản địa bàn</span>
            ${metaParts.join('')}
          </div>
          <div class="hisgo-map-title">${escapeHtml(block.locationName)}</div>
          <div class="hisgo-map-desc hisgo-rich-inline">${renderSafeRichTextHtml(block.description)}</div>
          ${pinsHtml}
        </div>
      </div>`;
  },
};

// --- quiz-block.plugin.ts ---
/**
 * Khối Ôn tập: HTML chỉ là chỗ giữ chỗ (câu dẫn, không đáp án); trang đọc / xem trước gắn phần làm bài
 * tương tác vào `[data-lesson-quiz]` (xem `public-curriculum/components/hub/LessonQuizIslands.tsx`).
 */
export const quizBlockPlugin: BlockPlugin<QuizBlockData> = {
  type: LessonBlockType.QUIZ,
  createDefault: (id: string, defaultWidth: BlockWidth): QuizBlockData => ({
    id,
    type: LessonBlockType.QUIZ,
    width: defaultWidth,
    title: LESSON_QUIZ_DEFAULT_TITLE,
    questions: [createDefaultQuestion(QuizQuestionType.SINGLE_CHOICE)],
  }),
  toHtml: (block: QuizBlockData): string => {
    const questions = quizBlockQuestions(block);
    const prompts = questions.map((q, i) => `<li class="hisgo-quiz-item">${i + 1}. ${escapeHtml(q.prompt)}</li>`).join('');
    return `
      <div ${LESSON_QUIZ_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-quiz-placeholder">
        <p class="hisgo-quiz-header">❓ ${escapeHtml(block.title || LESSON_QUIZ_DEFAULT_TITLE)} · ${questions.length} câu</p>
        <ol class="hisgo-quiz-list">${prompts}</ol>
      </div>`;
  },
};

// --- quote-block.plugin.ts ---
interface LegacyQuoteBlockFields {
  quote?: string;
  source?: string;
}

function normalizeQuoteFields(block: QuoteBlockData & LegacyQuoteBlockFields) {
  return {
    quoteText: block.quoteText || block.quote || '',
    author: block.author || 'Khuyết danh',
    sourceContext: block.sourceContext || block.source || '',
  };
}

export const quoteBlockPlugin: BlockPlugin<QuoteBlockData> = {
  type: LessonBlockType.QUOTE,
  createDefault: (id: string, defaultWidth: BlockWidth): QuoteBlockData => ({
    id,
    type: LessonBlockType.QUOTE,
    width: defaultWidth,
    quoteText: 'Đầu tôi chưa rơi xuống đất, xin bệ hạ đừng lo!',
    author: 'Thái sư Trần Thủ Độ',
    sourceContext: 'Kháng chiến chống Nguyên Mông lần thứ nhất (1258)',
  }),
  toHtml: (block: QuoteBlockData): string => {
    const normalized = normalizeQuoteFields(block);
    const safeSource = normalized.sourceContext ? escapeHtml(normalized.sourceContext) : '';
    const audioHtml = block.audioUrl?.trim()
      ? `<div class="hisgo-block-audio" style="margin-top:0.75rem;padding:0.5rem 0.75rem;border-radius:0.75rem;background:rgba(122,31,36,0.04);border:1px solid rgba(184,137,63,0.28);"><div style="font-size:0.75rem;font-weight:700;margin-bottom:0.35rem;color:#7A1F24;">🔊 ${escapeHtml((block.audioLabel || 'Nghe lời thoại / trích đoạn').trim())}</div><audio controls preload="metadata" src="${safeUrl(block.audioUrl.trim())}" style="width:100%;height:36px;"></audio></div>`
      : '';
    return `
      <blockquote class="hisgo-quote-block">
        <div class="hisgo-quote-text hisgo-rich-inline">${renderSafeRichTextHtml(normalized.quoteText)}</div>
        <div class="hisgo-quote-footer">
          — <span>${escapeHtml(normalized.author)}</span>
          ${safeSource ? `<span class="hisgo-quote-source"> (${safeSource})</span>` : ''}
        </div>
        ${audioHtml}
      </blockquote>`;
  },
};

// --- resource-link-block.plugin.ts ---
export const resourceLinkBlockPlugin: BlockPlugin<ResourceLinkBlockData> = {
  type: LessonBlockType.RESOURCE_LINK,
  createDefault: (id: string, defaultWidth: BlockWidth): ResourceLinkBlockData => ({
    id,
    type: LessonBlockType.RESOURCE_LINK,
    width: defaultWidth,
    title: 'Đại Việt Sử Ký Toàn Thư / Lịch sử Quân sự Việt Nam',
    url: SAMPLE_REMOTE_LINKS.DIEN_BIEN_PHU_WIKI,
    note: 'Tài liệu sử liệu tham khảo chuẩn (NXB Quân đội Nhân dân).',
  }),
  toHtml: (block: ResourceLinkBlockData): string => {
    const safeNote = block.note ? escapeHtml(block.note) : '';
    return `
      <div class="hisgo-resource-link">
        <strong>📄 Sử liệu tham khảo: </strong>
        <a href="${safeUrl(block.url)}" target="_blank" rel="noreferrer" class="hisgo-resource-anchor">${escapeHtml(block.title)}</a>
        ${safeNote ? `<p class="hisgo-resource-note">${safeNote}</p>` : ''}
      </div>`;
  },
};

// --- section-row-block.plugin.ts ---
let compilerFn: (block: LessonBlockItem) => string = () => '';
export function setRowSectionCompiler(fn: (block: LessonBlockItem) => string) {
  compilerFn = fn;
}

export const sectionRowBlockPlugin: BlockPlugin<RowSectionBlockData> = {
  type: LessonBlockType.SECTION_ROW,
  createDefault: (id: string, defaultWidth: BlockWidth): RowSectionBlockData => ({
    id,
    type: LessonBlockType.SECTION_ROW,
    width: defaultWidth,
    columnCount: 2,
    layoutMode: RowLayoutMode.GRID,
    layoutPreset: RowLayoutPresetId.SYMMETRIC_6_6,
    gapSize: RowGapSize.MD,
    verticalAlign: RowVerticalAlign.TOP,
    showColumnDivider: false,
    columns: [
      {
        id: createBlockUUID('col'),
        widthPercent: 50,
        blocks: [],
      },
      {
        id: createBlockUUID('col'),
        widthPercent: 50,
        blocks: [],
      },
    ],
  }),
  toHtml: (block: RowSectionBlockData): string => RowLayoutStrategy.compileRowToHtml(block, (child) => compilerFn(child)),
};

// --- text-block.plugin.ts ---
export const textBlockPlugin: BlockPlugin<TextBlockData> = {
  type: LessonBlockType.TEXT,
  createDefault: (id: string, defaultWidth: BlockWidth): TextBlockData => ({
    id,
    type: LessonBlockType.TEXT,
    width: defaultWidth,
    content: '<h3>Đề mục nội dung mới</h3><p>Nhập nội dung văn bản chi tiết về diễn biến, phân tích hoặc đánh giá sự kiện lịch sử tại đây...</p>',
  }),
  toHtml: (block: TextBlockData): string => sanitizeRichHtml(block.content),
};

// --- video-block.plugin.ts ---
export const videoBlockPlugin: BlockPlugin<VideoBlockData> = {
  type: LessonBlockType.VIDEO,
  createDefault: (id: string, defaultWidth: BlockWidth): VideoBlockData => ({
    id,
    type: LessonBlockType.VIDEO,
    width: defaultWidth,
    src: '',
    sourceType: 'UPLOAD',
    caption: '',
  }),
  toHtml: (block: VideoBlockData): string => {
    if (!block.src?.trim()) return '';
    if (isUploadedVideoBlock(block)) {
      const safeCaption = escapeHtml(block.caption);
      return `<div ${INTERACTIVE_VIDEO_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-video-host">
        <figure class="hisgo-video-figure">
          <video controls preload="metadata" src="${safeUrl(block.src)}" class="hisgo-video-native"></video>
          ${safeCaption ? `<figcaption class="hisgo-image-caption">${safeCaption}</figcaption>` : ''}
        </figure>
      </div>`;
    }
    const embedUrl = normalizeVideoEmbedUrl(block.src);
    if (!embedUrl) return '';
    return `
      <div class="hisgo-video-wrap">
        <iframe src="${safeUrl(embedUrl)}" class="hisgo-video-iframe" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe>
      </div>`;
  },
};

// --- faq-block.plugin.ts ---
export const faqBlockPlugin: BlockPlugin<FaqBlockData> = {
  type: LessonBlockType.FAQ,
  createDefault: (id: string, defaultWidth: BlockWidth): FaqBlockData => ({
    id,
    type: LessonBlockType.FAQ,
    width: defaultWidth,
    title: FAQ_DEFAULT_TITLE,
    allowMultipleOpen: false,
    initialVisibleCount: FAQ_INITIAL_VISIBLE_DEFAULT,
    items: [
      {
        id: createBlockUUID('faq'),
        question: '',
        answer: '',
      },
    ],
  }),
  toHtml: (block: FaqBlockData): string => {
    const validItems = getValidFaqItems(block);
    if (validItems.length === 0) return '';
    const safeTitle = block.title?.trim() ? escapeHtml(block.title.trim()) : '';
    const itemsHtml = validItems
      .map(
        (item) =>
          `<details class="hisgo-faq-fallback-item"><summary>${escapeHtml(item.question)}</summary><div class="hisgo-rich-inline">${renderSafeRichTextHtml(item.answer)}</div></details>`,
      )
      .join('');
    return `<div ${INTERACTIVE_FAQ_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-faq-host">${
      safeTitle ? `<h4 class="hisgo-faq-fallback-title">${safeTitle}</h4>` : ''
    }${itemsHtml}</div>`;
  },
};
