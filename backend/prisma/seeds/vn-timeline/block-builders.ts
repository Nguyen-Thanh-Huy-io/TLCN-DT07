/**
 * Thư viện dựng khối nội dung (Block Builder) nâng cao cho các bài viết flagship HISGO.
 * Khớp 100% kiểu dữ liệu ở `frontend/src/features/lessons/types/block-builder.types.ts`
 * và `frontend/src/features/lessons/types/editor.types.ts`.
 *
 * Nguyên tắc: không magic string, tái sử dụng được cho cả đợt 3 bài mẫu và trọn gói 40 bài.
 */

export enum BlockType {
  TEXT = 'TEXT',
  HEADING = 'HEADING',
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  RESOURCE_LINK = 'RESOURCE_LINK',
  TIMELINE = 'TIMELINE',
  MAP = 'MAP',
  CHARACTER = 'CHARACTER',
  COMPARISON_TABLE = 'COMPARISON_TABLE',
  QUIZ = 'QUIZ',
  FAQ = 'FAQ',
  SECTION_ROW = 'SECTION_ROW',
  CALLOUT = 'CALLOUT',
  QUOTE = 'QUOTE',
  DIVIDER = 'DIVIDER',
}

export enum BlockWidthType {
  FULL = 'FULL',
  HALF = 'HALF',
  THIRD = 'THIRD',
  AUTO = 'AUTO',
}

export enum MediaAssetKind {
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  AUDIO = 'AUDIO',
  DOCUMENT = 'DOCUMENT',
}

export enum MediaDisplayLayout {
  SINGLE = 'SINGLE',
  CAROUSEL = 'CAROUSEL',
  STRIP = 'STRIP',
  GRID = 'GRID',
}

export enum ImageFrameStyle {
  CLEAN = 'CLEAN',
  MUSEUM = 'MUSEUM',
  ARCHIVE = 'ARCHIVE',
}

export enum CalloutVariant {
  HISTORICAL_NOTE = 'HISTORICAL_NOTE',
  INFO = 'INFO',
  WARNING = 'WARNING',
  SUCCESS = 'SUCCESS',
  NEUTRAL = 'NEUTRAL',
}

export enum CalloutBoxStyle {
  LEFT_ACCENT = 'LEFT_ACCENT',
  HEADER_BAR = 'HEADER_BAR',
  OUTLINED = 'OUTLINED',
}

export enum RowLayoutPresetId {
  MAGAZINE_4_8 = 'MAGAZINE_4_8',
  SYMMETRIC_6_6 = 'SYMMETRIC_6_6',
  MEDIA_LEAD_7_5 = 'MEDIA_LEAD_7_5',
  THREE_COLUMNS = 'THREE_COLUMNS',
}

export enum RowLayoutMode {
  GRID = 'GRID',
  WRAP_LEFT = 'WRAP_LEFT',
  WRAP_RIGHT = 'WRAP_RIGHT',
}

export enum TimelineSceneStyle {
  CHRONO_MINIMAL = 'CHRONO_MINIMAL',
  MUSEUM_SPLIT = 'MUSEUM_SPLIT',
  CINEMATIC_BACKDROP = 'CINEMATIC_BACKDROP',
}

export enum CalloutMediaAlign {
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
}

export enum RowGapSize {
  SM = 'SM',
  MD = 'MD',
  LG = 'LG',
}

export enum RowVerticalAlign {
  TOP = 'TOP',
  CENTER = 'CENTER',
  STRETCH = 'STRETCH',
}

export enum RowFrameStyle {
  NONE = 'NONE',
  OUTLINED = 'OUTLINED',
  TINTED = 'TINTED',
}

export enum ComparisonRowEmphasis {
  NEUTRAL = 'NEUTRAL',
  DIFFERENCE = 'DIFFERENCE',
  SIMILARITY = 'SIMILARITY',
}

export enum ComparisonTableStudyMode {
  STANDARD = 'STANDARD',
  SELF_CHECK = 'SELF_CHECK',
}

export enum TimelineOrientation {
  VERTICAL = 'VERTICAL',
  HORIZONTAL = 'HORIZONTAL',
}

export const ROW_PRESET_WIDTHS: Record<Exclude<RowLayoutPresetId, RowLayoutPresetId.THREE_COLUMNS>, [number, number]> = {
  [RowLayoutPresetId.MAGAZINE_4_8]: [33.33, 66.67],
  [RowLayoutPresetId.SYMMETRIC_6_6]: [50, 50],
  [RowLayoutPresetId.MEDIA_LEAD_7_5]: [58, 42],
};

export interface VerifiedImageEntry {
  url: string;
  title: string;
  caption: string;
  credit: string;
  yearLabel?: string;
  source?: string;
}

export interface GalleryItemInput {
  id: string;
  url: string;
  title: string;
  caption: string;
  credit: string;
  yearLabel?: string;
}

export interface TimelineNodeInput {
  id: string;
  year: string;
  dateLabel?: string;
  title: string;
  description: string;
  locationName?: string;
  role?: string;
  thumbnailUrl?: string;
  mediaCaption?: string;
  detailContent?: string;
  confidence?: 'EXACT' | 'APPROXIMATE' | 'UNCERTAIN';
}

export interface TimelineDisplayConfigInput {
  sceneStyle?: TimelineSceneStyle;
  showImage?: boolean;
  showLocation?: boolean;
  showRole?: boolean;
  showDetailButton?: boolean;
}

export interface CalloutOptions {
  media?: {
    src: string;
    caption?: string;
    align: CalloutMediaAlign;
  };
  collapsible?: boolean;
}

export interface ComparisonRowInput {
  criteria: string;
  colA: string;
  colB: string;
  emphasis?: ComparisonRowEmphasis;
  note?: string;
}

export interface FaqItemInput {
  id: string;
  question: string;
  answer: string;
}

export interface QuizOptionInput {
  id: string;
  text: string;
  isCorrect: boolean;
}

export type AnyBlock = Record<string, unknown>;

export function headingBlock(id: string, level: 2 | 3 | 4, text: string): AnyBlock {
  return {
    id,
    type: BlockType.HEADING,
    width: BlockWidthType.FULL,
    level,
    text,
  };
}

export function textBlock(id: string, html: string): AnyBlock {
  return {
    id,
    type: BlockType.TEXT,
    width: BlockWidthType.FULL,
    content: html,
  };
}

export function dividerBlock(id: string): AnyBlock {
  return {
    id,
    type: BlockType.DIVIDER,
    width: BlockWidthType.FULL,
  };
}

export function galleryBlock(
  id: string,
  params: {
    title: string;
    layout: MediaDisplayLayout;
    frameStyle: ImageFrameStyle;
    caption?: string;
    items: GalleryItemInput[];
  },
): AnyBlock {
  const first = params.items[0];
  return {
    id,
    type: BlockType.IMAGE,
    width: BlockWidthType.FULL,
    src: first?.url ?? '',
    sourceType: 'URL',
    alt: first?.title ?? params.title,
    caption: params.caption ?? first?.caption ?? params.title,
    credit: first?.credit ?? 'Wikimedia Commons',
    yearLabel: first?.yearLabel,
    frameStyle: params.frameStyle,
    enableLightbox: true,
    mediaKind: MediaAssetKind.IMAGE,
    mediaLayout: params.layout,
    galleryTitle: params.title,
    mediaItems: params.items.map((item) => ({
      id: item.id,
      kind: MediaAssetKind.IMAGE,
      url: item.url,
      title: item.title,
      caption: item.caption,
      credit: item.credit,
      yearLabel: item.yearLabel,
    })),
  };
}

export function singleImageBlock(
  id: string,
  params: {
    url: string;
    title: string;
    caption?: string;
    credit?: string;
    yearLabel?: string;
    frameStyle?: ImageFrameStyle;
  },
): AnyBlock {
  return {
    id,
    type: BlockType.IMAGE,
    width: BlockWidthType.FULL,
    src: params.url,
    sourceType: 'URL',
    alt: params.title,
    caption: params.caption ?? params.title,
    credit: params.credit ?? 'Wikimedia Commons',
    yearLabel: params.yearLabel,
    frameStyle: params.frameStyle ?? ImageFrameStyle.MUSEUM,
    enableLightbox: true,
    mediaKind: MediaAssetKind.IMAGE,
    mediaLayout: MediaDisplayLayout.SINGLE,
    mediaItems: [],
  };
}

export function timelineBlock(
  id: string,
  title: string,
  subtitle: string,
  nodes: TimelineNodeInput[],
  orientation: TimelineOrientation = TimelineOrientation.VERTICAL,
  displayConfig?: TimelineDisplayConfigInput,
): AnyBlock {
  return {
    id,
    type: BlockType.TIMELINE,
    width: BlockWidthType.FULL,
    title,
    subtitle,
    orientation,
    sourceMode: 'MANUAL',
    ...(displayConfig ? { displayConfig } : {}),
    nodes: nodes.map((n) => ({
      ...n,
      isManual: true,
      confidence: n.confidence ?? 'EXACT',
    })),
  };
}

export function comparisonTableBlock(
  id: string,
  title: string,
  colAName: string,
  colBName: string,
  rows: ComparisonRowInput[],
): AnyBlock {
  return {
    id,
    type: BlockType.COMPARISON_TABLE,
    width: BlockWidthType.FULL,
    title,
    colAName,
    colBName,
    enableSelfCheck: true,
    defaultStudyMode: ComparisonTableStudyMode.STANDARD,
    highlightDifferences: true,
    rows: rows.map((r) => ({
      criteria: r.criteria,
      colA: r.colA,
      colB: r.colB,
      emphasis: r.emphasis ?? ComparisonRowEmphasis.NEUTRAL,
      ...(r.note ? { note: r.note } : {}),
    })),
  };
}

export function quoteBlock(
  id: string,
  quoteText: string,
  author: string,
  sourceContext: string,
): AnyBlock {
  return {
    id,
    type: BlockType.QUOTE,
    width: BlockWidthType.FULL,
    quoteText,
    author,
    sourceContext,
  };
}

export function calloutBlock(
  id: string,
  title: string,
  content: string,
  variant: CalloutVariant = CalloutVariant.HISTORICAL_NOTE,
  boxStyle: CalloutBoxStyle = CalloutBoxStyle.LEFT_ACCENT,
  options?: CalloutOptions,
): AnyBlock {
  return {
    id,
    type: BlockType.CALLOUT,
    width: BlockWidthType.FULL,
    variant,
    boxStyle,
    title,
    content,
    ...(options?.collapsible ? { collapsible: true } : {}),
    ...(options?.media ? { media: options.media } : {}),
  };
}

export function characterBlock(
  id: string,
  params: {
    name: string;
    years: string;
    role: string;
    summary: string;
    avatarUrl?: string;
    detailContent?: string;
  },
): AnyBlock {
  return {
    id,
    type: BlockType.CHARACTER,
    width: BlockWidthType.FULL,
    name: params.name,
    years: params.years,
    role: params.role,
    summary: params.summary,
    ...(params.avatarUrl ? { avatarUrl: params.avatarUrl } : {}),
    ...(params.detailContent ? { detailContent: params.detailContent } : {}),
  };
}

export function faqBlock(
  id: string,
  title: string,
  items: FaqItemInput[],
): AnyBlock {
  return {
    id,
    type: BlockType.FAQ,
    width: BlockWidthType.FULL,
    title,
    allowMultipleOpen: true,
    items,
  };
}

export function sectionRow2Col(
  id: string,
  preset: Exclude<RowLayoutPresetId, RowLayoutPresetId.THREE_COLUMNS>,
  leftBlocks: AnyBlock[],
  rightBlocks: AnyBlock[],
  options?: {
    frameStyle?: RowFrameStyle;
    gapSize?: RowGapSize;
    verticalAlign?: RowVerticalAlign;
    showColumnDivider?: boolean;
  },
): AnyBlock {
  const [leftW, rightW] = ROW_PRESET_WIDTHS[preset];
  return {
    id,
    type: BlockType.SECTION_ROW,
    width: BlockWidthType.FULL,
    columnCount: 2,
    layoutMode: RowLayoutMode.GRID,
    layoutPreset: preset,
    gapSize: options?.gapSize ?? RowGapSize.MD,
    verticalAlign: options?.verticalAlign ?? RowVerticalAlign.TOP,
    frameStyle: options?.frameStyle ?? RowFrameStyle.NONE,
    showColumnDivider: options?.showColumnDivider ?? false,
    columns: [
      { id: `${id}-col-0`, widthPercent: leftW, blocks: leftBlocks },
      { id: `${id}-col-1`, widthPercent: rightW, blocks: rightBlocks },
    ],
  };
}

/**
 * Bố cục bao chữ trái / phải (Britannica/Wikipedia float-wrap):
 * - WRAP_LEFT: cột float nằm trái (`columns[0]`), chữ chảy bao quanh bên phải và tràn xuống dưới.
 * - WRAP_RIGHT: cột float nằm phải (`columns[1]`), chữ chảy bao quanh bên trái và tràn xuống dưới.
 */
export function sectionRowWrap(
  id: string,
  mode: RowLayoutMode.WRAP_LEFT | RowLayoutMode.WRAP_RIGHT,
  floatBlocks: AnyBlock[],
  bodyBlocks: AnyBlock[],
  floatWidthPercent = 40,
  options?: {
    frameStyle?: RowFrameStyle;
    gapSize?: RowGapSize;
  },
): AnyBlock {
  const clampedFloat = Math.max(25, Math.min(50, floatWidthPercent));
  const bodyWidth = Number((100 - clampedFloat).toFixed(2));
  const columns =
    mode === RowLayoutMode.WRAP_LEFT
      ? [
          { id: `${id}-col-0`, widthPercent: clampedFloat, blocks: floatBlocks },
          { id: `${id}-col-1`, widthPercent: bodyWidth, blocks: bodyBlocks },
        ]
      : [
          { id: `${id}-col-0`, widthPercent: bodyWidth, blocks: bodyBlocks },
          { id: `${id}-col-1`, widthPercent: clampedFloat, blocks: floatBlocks },
        ];
  return {
    id,
    type: BlockType.SECTION_ROW,
    width: BlockWidthType.FULL,
    columnCount: 2,
    layoutMode: mode,
    gapSize: options?.gapSize ?? RowGapSize.MD,
    frameStyle: options?.frameStyle ?? RowFrameStyle.NONE,
    columns,
  };
}

export function sectionRow3Col(
  id: string,
  col1Blocks: AnyBlock[],
  col2Blocks: AnyBlock[],
  col3Blocks: AnyBlock[],
  options?: {
    frameStyle?: RowFrameStyle;
    gapSize?: RowGapSize;
    verticalAlign?: RowVerticalAlign;
    showColumnDivider?: boolean;
  },
): AnyBlock {
  return {
    id,
    type: BlockType.SECTION_ROW,
    width: BlockWidthType.FULL,
    columnCount: 3,
    layoutMode: RowLayoutMode.GRID,
    layoutPreset: RowLayoutPresetId.THREE_COLUMNS,
    gapSize: options?.gapSize ?? RowGapSize.MD,
    verticalAlign: options?.verticalAlign ?? RowVerticalAlign.STRETCH,
    frameStyle: options?.frameStyle ?? RowFrameStyle.TINTED,
    showColumnDivider: options?.showColumnDivider ?? true,
    columns: [
      { id: `${id}-col-0`, widthPercent: 33.33, blocks: col1Blocks },
      { id: `${id}-col-1`, widthPercent: 33.33, blocks: col2Blocks },
      { id: `${id}-col-2`, widthPercent: 33.34, blocks: col3Blocks },
    ],
  };
}

export function quizBlock(
  id: string,
  question: string,
  options: QuizOptionInput[],
  explanation: string,
): AnyBlock {
  return {
    id,
    type: BlockType.QUIZ,
    width: BlockWidthType.FULL,
    question,
    options,
    explanation,
  };
}

export interface FlagshipArticleInput {
  slug: string;
  title: string;
  summary: string;
  categorySlug: string;
  topicSlug: string;
  dateText: string;
  startYear: number;
  endYear: number;
  coverImageUrl: string;
  coverCaption: string;
  metadata: {
    aliases: string[];
    sources: string[];
  };
  contentBlocks: AnyBlock[];
  isFeatured: boolean;
}

export function loadVerifiedImagesMap(jsonPath: string): Record<string, VerifiedImageEntry[]> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('node:fs') as typeof import('node:fs');
  return JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as Record<string, VerifiedImageEntry[]>;
}

export function pickArticleImages(
  map: Record<string, VerifiedImageEntry[]>,
  slug: string,
  minCount = 4,
): VerifiedImageEntry[] {
  const imgs = map[slug];
  if (!Array.isArray(imgs) || imgs.length < minCount) {
    throw new Error(`Thiếu ảnh đã kiểm chứng (>= ${minCount}) cho bài viết: ${slug}`);
  }
  return imgs;
}

export function toGalleryItems(prefix: string, imgs: VerifiedImageEntry[]): GalleryItemInput[] {
  return imgs.map((img, idx) => ({
    id: `${prefix}-img-${idx + 1}`,
    url: img.url,
    title: img.title,
    caption: img.caption,
    credit: img.credit,
    yearLabel: img.yearLabel,
  }));
}
