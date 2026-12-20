import { DocumentPreviewKind } from '@/components/common/CmsFeatureSlots';
import type { RevisionContentType, RevisionLabels } from '@/services/entities/content-revision.service';

export enum ReviewViewMode {
  PREVIEW = 'PREVIEW',
  SPLIT = 'SPLIT',
  DIFF = 'DIFF',
}

export enum ReviewPreviewSurface {
  DOCUMENT = 'DOCUMENT',
  ENTITY_CARD = 'ENTITY_CARD',
}

export interface ReviewEntityMetaChip {
  readonly label: string;
  readonly value: string;
}

export interface ReviewEntityPreviewCardModel {
  readonly surface: ReviewPreviewSurface.ENTITY_CARD;
  readonly eyebrow: string;
  readonly title: string;
  readonly summary: string;
  readonly coverImageUrl: string;
  readonly metaChips: readonly ReviewEntityMetaChip[];
  readonly childItems: readonly string[];
}

export interface ReviewDocumentPreviewModel {
  readonly surface: ReviewPreviewSurface.DOCUMENT;
  readonly documentKind: DocumentPreviewKind;
  readonly record: Record<string, unknown>;
  readonly labels?: RevisionLabels;
}

export type ReviewPreviewModel = ReviewDocumentPreviewModel | ReviewEntityPreviewCardModel;

export const QUICK_REJECTION_REASONS: readonly string[] = [
  'Thiếu nguồn sử liệu tham khảo',
  'Sai mốc niên đại hoặc sự kiện lịch sử',
  'Lỗi chính tả, trình bày hoặc khối nội dung hỏng',
  'Nội dung còn sơ sài, cần bổ sung chi tiết',
];

function readStr(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function resolveLabel(value: unknown, labels?: RevisionLabels): string {
  const key = readStr(value);
  if (!key) return '';
  return labels?.[key] ?? key;
}

function extractReadableTextFromBlock(item: unknown): string {
  if (!item || typeof item !== 'object') {
    return typeof item === 'string' ? item.replace(/<[^>]*>/g, ' ').trim() : '';
  }
  if (Array.isArray(item)) {
    return item.map(extractReadableTextFromBlock).filter(Boolean).join(' ');
  }
  const rec = item as Record<string, unknown>;
  const direct = ['title', 'heading', 'text', 'content', 'caption', 'summary']
    .map((k) => (typeof rec[k] === 'string' ? (rec[k] as string).replace(/<[^>]*>/g, ' ').trim() : ''))
    .filter(Boolean);
  if (direct.length > 0) return direct.join(' ');
  const blockType = readStr(rec.type).toUpperCase();
  return blockType ? `[Khối ${blockType}]` : '';
}

/**
 * Trích xuất mô tả ngắn sạch từ `summary` hoặc nội dung JSON/HTML của Block Builder,
 * đảm bảo không bao giờ hiển thị chuỗi JSON thô (`[{"id":"video_..."}]`) trên bảng duyệt.
 */
export function extractPlainSummaryFromContent(
  rawContent: unknown,
  explicitSummary?: string | null,
  maxLength = 180,
): string {
  const cleanExplicit = readStr(explicitSummary);
  if (cleanExplicit) {
    return cleanExplicit.length > maxLength ? `${cleanExplicit.slice(0, maxLength - 1)}…` : cleanExplicit;
  }

  let plain = '';
  if (typeof rawContent === 'string') {
    const trimmed = rawContent.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        plain = extractReadableTextFromBlock(JSON.parse(trimmed));
      } catch {
        plain = trimmed.replace(/<[^>]*>/g, ' ');
      }
    } else {
      plain = trimmed.replace(/<[^>]*>/g, ' ');
    }
  } else if (rawContent && typeof rawContent === 'object') {
    plain = extractReadableTextFromBlock(rawContent);
  }

  const normalized = plain.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  if (!normalized) return 'Chưa có mô tả ngắn';
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength - 1)}…` : normalized;
}

type ReviewPreviewAdapter = (
  record: Record<string, unknown>,
  labels?: RevisionLabels,
) => ReviewPreviewModel;

function buildEntityCardAdapter(
  eyebrow: string,
  extraMeta: (rec: Record<string, unknown>, labels?: RevisionLabels) => ReviewEntityMetaChip[],
  extractChildren?: (rec: Record<string, unknown>) => string[],
): ReviewPreviewAdapter {
  return (record, labels) => ({
    surface: ReviewPreviewSurface.ENTITY_CARD,
    eyebrow: readStr(record.eyebrow) || eyebrow,
    title: readStr(record.title) || readStr(record.name) || 'Chưa có tiêu đề',
    summary: readStr(record.description) || readStr(record.summary) || 'Chưa có mô tả chi tiết.',
    coverImageUrl: readStr(record.coverImageUrl) || readStr(record.thumbnailUrl),
    metaChips: extraMeta(record, labels).filter((chip) => Boolean(chip.value)),
    childItems: extractChildren ? extractChildren(record) : [],
  });
}

function readTimelineNodesPreview(rec: Record<string, unknown>): string[] {
  if (!Array.isArray(rec.nodes)) return [];
  return rec.nodes
    .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
    .map((n) => [readStr(n.dateText) || (n.year !== undefined ? String(n.year) : ''), readStr(n.title)].filter(Boolean).join(' — '))
    .filter(Boolean);
}

function readChapterItemsPreview(rec: Record<string, unknown>): string[] {
  const list = Array.isArray(rec.chapters)
    ? rec.chapters
    : Array.isArray(rec.chapterLessons)
      ? rec.chapterLessons
      : [];
  return list
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const nestedLesson = item.lesson as Record<string, unknown> | undefined;
      return readStr(item.title) || readStr(nestedLesson?.title);
    })
    .filter(Boolean);
}

/**
 * Registry chiến lược chuyển đổi mọi loại nội dung sang mô hình Xem trước chuẩn hoá (OCP).
 */
export const REVIEW_PREVIEW_REGISTRY: Record<RevisionContentType, ReviewPreviewAdapter> = {
  LESSON: (record, labels) => ({
    surface: ReviewPreviewSurface.DOCUMENT,
    documentKind: DocumentPreviewKind.LESSON,
    record,
    labels,
  }),
  ARTICLE: (record, labels) => ({
    surface: ReviewPreviewSurface.DOCUMENT,
    documentKind: DocumentPreviewKind.ARTICLE,
    record,
    labels,
  }),
  TOPIC: buildEntityCardAdapter('Chủ đề / Thời kỳ lịch sử', (rec, labels) => [
    { label: 'Chủ đề cha', value: resolveLabel(rec.parentId, labels) },
    { label: 'Thứ tự hiển thị', value: rec.displayOrder !== undefined ? String(rec.displayOrder) : '' },
    { label: 'Đường dẫn', value: readStr(rec.slug) },
  ]),
  TIMELINE: buildEntityCardAdapter(
    'Dòng thời gian lịch sử',
    (rec, labels) => [
      { label: 'Chủ đề', value: resolveLabel(rec.topicId, labels) },
      { label: 'Thứ tự', value: rec.displayOrder !== undefined ? String(rec.displayOrder) : '' },
      { label: 'Số mốc sự kiện', value: Array.isArray(rec.nodes) ? `${rec.nodes.length} mốc` : '' },
    ],
    readTimelineNodesPreview,
  ),
  LEARNING_PATH: buildEntityCardAdapter(
    'Lộ trình học tập',
    (rec) => [
      { label: 'Loại lộ trình', value: readStr(rec.pathType) },
      { label: 'Chế độ học', value: readStr(rec.progressionMode) },
      { label: 'Thứ tự chặng', value: rec.stageOrder !== undefined ? String(rec.stageOrder) : '' },
    ],
    readChapterItemsPreview,
  ),
  CHAPTER: buildEntityCardAdapter(
    'Chương học',
    (rec, labels) => [
      { label: 'Thuộc lộ trình', value: resolveLabel(rec.learningPathId, labels) },
      { label: 'Thứ tự chương', value: rec.displayOrder !== undefined ? String(rec.displayOrder) : '' },
    ],
    readChapterItemsPreview,
  ),
};

export function resolveReviewPreviewModel(
  contentType: RevisionContentType,
  record: Record<string, unknown>,
  labels?: RevisionLabels,
): ReviewPreviewModel {
  return REVIEW_PREVIEW_REGISTRY[contentType](record, labels);
}
