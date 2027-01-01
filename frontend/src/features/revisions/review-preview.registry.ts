import { DocumentPreviewKind } from '@/components/common/CmsFeatureSlots';
import { ContentStatus, LearningPathType } from '@/constants/enums';
import { STATUS_LABEL_MAP } from '@/constants/ui-theme';
import { BoundaryCatalogScope } from '@/features/historical-map/utils/province-picker.util';
import { MapRouteLinePattern, MapRouteStyle } from '@/features/lessons/types/block-builder.types';
import type { RevisionContentType, RevisionLabels } from '@/services/entities/content-revision.service';
import { TimelineMapPinKind } from '@/services/entities/topic.service';
import { buildQuizPreviewModel } from './quiz-preview.util';

export type PreviewContentType = RevisionContentType | 'QUIZ';

export enum ReviewViewMode { PREVIEW = 'PREVIEW', DIFF = 'DIFF' }
export enum ReviewPreviewSurface { DOCUMENT = 'DOCUMENT', ENTITY_CARD = 'ENTITY_CARD', TIMELINE = 'TIMELINE' }

export interface ReviewEntityMetaChip {
  readonly label: string;
  readonly value: string;
}

export interface ReviewEntityChildGroup {
  readonly title: string;
  readonly items: readonly string[];
}

export interface ReviewEntityPreviewCardModel {
  readonly surface: ReviewPreviewSurface.ENTITY_CARD;
  readonly eyebrow: string;
  readonly title: string;
  readonly summary: string;
  readonly coverImageUrl: string;
  readonly metaChips: readonly ReviewEntityMetaChip[];
  readonly childItems: readonly string[];
  readonly childGroups?: readonly ReviewEntityChildGroup[];
  readonly childGroupHeading?: string;
  readonly childGroupUnit?: string;
  readonly hideChildGroupPrefix?: boolean;
  readonly emptyChildItemLabel?: string;
}

export interface ReviewTimelineLinkedArticle {
  readonly id?: string;
  readonly title: string;
}

export interface ReviewTimelineNodePreview {
  readonly dateLabel: string;
  readonly title: string;
  readonly description: string;
  readonly imageUrl: string;
  readonly linkedArticles: readonly ReviewTimelineLinkedArticle[];
}

export interface ReviewTimelineMapPinPreview {
  readonly id: string;
  readonly title: string;
  readonly kindLabel: string;
  readonly pinKind: string;
  readonly nodeTitle: string;
  readonly sourceText: string;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly emoji: string;
  readonly dateLabel: string;
  readonly summary: string;
}

export interface ReviewTimelineTerritoryPreview {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly strokeColor: string;
  readonly fillColor: string;
  readonly fillOpacity?: number;
  readonly dashed?: boolean;
  readonly labelLat?: number | null;
  readonly labelLng?: number | null;
  readonly boundaryScope?: 'VIETNAM' | 'WORLD' | null;
  readonly boundaryIds?: readonly string[] | null;
  readonly geoJson?: Record<string, unknown> | null;
}

export interface ReviewTimelineRoutePreview {
  readonly id: string;
  readonly fromPinId: string;
  readonly toPinId: string;
  readonly style: MapRouteStyle;
  readonly color?: string | null;
  readonly linePattern?: MapRouteLinePattern | null;
  readonly animated?: boolean;
  readonly label?: string | null;
  readonly curved?: boolean;
}

export interface ReviewTimelinePreviewModel {
  readonly surface: ReviewPreviewSurface.TIMELINE;
  readonly eyebrow: string;
  readonly title: string;
  readonly summary: string;
  readonly coverImageUrl: string;
  readonly topicName: string;
  readonly nodes: readonly ReviewTimelineNodePreview[];
  readonly mapPins?: readonly ReviewTimelineMapPinPreview[];
  readonly territories?: readonly ReviewTimelineTerritoryPreview[];
  readonly routes?: readonly ReviewTimelineRoutePreview[];
}

export interface ReviewDocumentPreviewModel {
  readonly surface: ReviewPreviewSurface.DOCUMENT;
  readonly documentKind: DocumentPreviewKind;
  readonly record: Record<string, unknown>;
  readonly labels?: RevisionLabels;
}

export type ReviewPreviewModel =
  | ReviewDocumentPreviewModel
  | ReviewEntityPreviewCardModel
  | ReviewTimelinePreviewModel;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PATH_TYPE_LABELS: Readonly<Record<string, string>> = {
  [LearningPathType.CHRONOLOGICAL]: 'Tiến trình lịch sử',
  [LearningPathType.THEMATIC]: 'Chuyên đề chuyên sâu',
};
const TIMELINE_PIN_KIND_LABELS: Readonly<Record<string, string>> = {
  [TimelineMapPinKind.PROVINCE]: 'Tỉnh / Vùng',
  [TimelineMapPinKind.CAPITAL]: 'Kinh đô',
  [TimelineMapPinKind.BATTLE]: 'Chiến trận',
  [TimelineMapPinKind.HERITAGE]: 'Di sản',
  [TimelineMapPinKind.LANDMARK]: 'Địa danh',
};
const DEFAULT_TERRITORY_STROKE_COLOR = '#7A1F24';
const DEFAULT_TERRITORY_FILL_COLOR = '#E89B73';
const VALID_ROUTE_STYLES = new Set<string>(Object.values(MapRouteStyle));
const VALID_ROUTE_LINE_PATTERNS = new Set<string>(Object.values(MapRouteLinePattern));

const readRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
const readNestedTitle = (value: unknown): string => {
  const rec = readRecord(value);
  return rec ? readStr(rec.title) || readStr(rec.name) : '';
};

function readStr(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function stripTags(value: string): string {
  return value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function resolveLabel(value: unknown, labels?: RevisionLabels): string {
  const key = readStr(value);
  if (!key) return '';
  return labels?.[key] ?? key;
}

function resolveReadableLabel(value: unknown, labels?: RevisionLabels): string {
  const key = readStr(value);
  if (!key) return '';
  const mapped = labels?.[key];
  if (mapped) return mapped;
  return UUID_REGEX.test(key) ? '' : key;
}

function extractReadableTextFromBlock(item: unknown): string {
  if (!item || typeof item !== 'object') {
    return typeof item === 'string' ? stripTags(item) : '';
  }
  if (Array.isArray(item)) {
    return item.map(extractReadableTextFromBlock).filter(Boolean).join(' ');
  }
  const rec = item as Record<string, unknown>;
  const direct = ['title', 'heading', 'text', 'content', 'caption', 'summary']
    .map((k) => (typeof rec[k] === 'string' ? stripTags(rec[k] as string) : ''))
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
  extractChildGroups?: (rec: Record<string, unknown>) => ReviewEntityChildGroup[],
): ReviewPreviewAdapter {
  return (record, labels) => ({
    surface: ReviewPreviewSurface.ENTITY_CARD,
    eyebrow: readStr(record.eyebrow) || eyebrow,
    title: readStr(record.title) || readStr(record.name) || 'Chưa có tiêu đề',
    summary: readStr(record.description) || readStr(record.summary) || 'Chưa có mô tả chi tiết.',
    coverImageUrl: readStr(record.coverImageUrl) || readStr(record.thumbnailUrl),
    metaChips: extraMeta(record, labels).filter((chip) => Boolean(chip.value)),
    childItems: extractChildren ? extractChildren(record) : [],
    ...(extractChildGroups ? { childGroups: extractChildGroups(record) } : {}),
  });
}

function formatNodeDateLabel(node: Record<string, unknown>): string {
  const dateText = readStr(node.dateText);
  if (dateText) return dateText;
  if (typeof node.year === 'number' && Number.isFinite(node.year)) {
    const parts: string[] = [];
    if (typeof node.day === 'number') parts.push(String(node.day));
    if (typeof node.month === 'number') parts.push(String(node.month));
    parts.push(String(node.year));
    const start = parts.join('/');
    return typeof node.endYear === 'number' ? `${start} – ${node.endYear}` : start;
  }
  return readStr(node.year);
}

function isRealArticleTitle(title: string, id?: string): boolean {
  const trimmed = title.trim();
  if (!trimmed) return false;
  if (id && trimmed === id) return false;
  return !UUID_REGEX.test(trimmed);
}

function upsertLinkedArticle(
  map: Map<string, ReviewTimelineLinkedArticle>,
  entry: ReviewTimelineLinkedArticle,
): void {
  const id = entry.id?.trim() || undefined;
  const title = entry.title.trim();
  const dedupeKey = id || title;
  if (!dedupeKey) return;

  const existing = map.get(dedupeKey);
  if (!existing) {
    map.set(dedupeKey, { ...(id ? { id } : {}), title: title || id || '' });
    return;
  }

  const nextHasRealTitle = isRealArticleTitle(title, id);
  const existingHasRealTitle = isRealArticleTitle(existing.title, existing.id);
  const shouldUpgradeTitle = nextHasRealTitle && !existingHasRealTitle;
  const shouldAttachId = Boolean(id) && !existing.id;
  if (shouldUpgradeTitle || shouldAttachId) {
    const mergedId = id ?? existing.id;
    const mergedTitle = nextHasRealTitle ? title : existing.title;
    map.set(dedupeKey, { ...(mergedId ? { id: mergedId } : {}), title: mergedTitle });
  }
}

function parseArticleObject(
  item: Record<string, unknown>,
  labels?: RevisionLabels,
): ReviewTimelineLinkedArticle | null {
  const nested =
    item.article && typeof item.article === 'object'
      ? (item.article as Record<string, unknown>)
      : null;

  const id = readStr(nested?.id) || readStr(item.articleId) || readStr(item.id) || undefined;
  const explicitTitle =
    readStr(nested?.title) ||
    readStr(nested?.name) ||
    readStr(item.title) ||
    readStr(item.name);
  const title = explicitTitle || resolveReadableLabel(id, labels);
  if (!title) return null;

  return { ...(id ? { id } : {}), title };
}

function addLinkedArticleId(
  map: Map<string, ReviewTimelineLinkedArticle>,
  rawId: unknown,
  labels?: RevisionLabels,
): void {
  const id = readStr(rawId);
  if (!id) return;
  const title = resolveReadableLabel(id, labels);
  if (!title) return;
  upsertLinkedArticle(map, { id, title });
}

function resolveNodeLinkedArticles(
  node: Record<string, unknown>,
  labels?: RevisionLabels,
): ReviewTimelineLinkedArticle[] {
  const map = new Map<string, ReviewTimelineLinkedArticle>();

  if (Array.isArray(node.articles)) {
    for (const item of node.articles) {
      if (item && typeof item === 'object') {
        const parsed = parseArticleObject(item as Record<string, unknown>, labels);
        if (parsed) upsertLinkedArticle(map, parsed);
      }
    }
  }

  if (Array.isArray(node.articleIds)) {
    for (const rawId of node.articleIds) {
      addLinkedArticleId(map, rawId, labels);
    }
  }

  addLinkedArticleId(map, node.articleId, labels);

  return Array.from(map.values());
}

function parseTimelineMapPins(raw: unknown): ReviewTimelineMapPinPreview[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(readRecord).filter((pin): pin is Record<string, unknown> => Boolean(pin)).map((pin, index) => {
    const node = readRecord(pin.timelineNode);
    const metadata = readRecord(pin.metadata);
    const pinKind = readStr(pin.pinKind);
    return {
      id: readStr(pin.id) || `pin-${index}`,
      title: readStr(pin.title) || 'Điểm bản đồ',
      kindLabel: TIMELINE_PIN_KIND_LABELS[pinKind] ?? '',
      pinKind,
      nodeTitle: node ? readStr(node.title) : '',
      sourceText: metadata ? readStr(metadata.sourceText) : '',
      latitude: readFiniteNumber(pin.latitude),
      longitude: readFiniteNumber(pin.longitude),
      emoji: metadata ? readStr(metadata.emoji) : '',
      dateLabel: (metadata ? readStr(metadata.timeLabel) : '') || (node ? readStr(node.dateText) : ''),
      summary: readStr(pin.summary),
    };
  });
}

function parseTimelineTerritories(raw: unknown): ReviewTimelineTerritoryPreview[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(readRecord).filter((item): item is Record<string, unknown> => Boolean(item)).map((item, index) => {
    const fillOpacity = readFiniteNumber(item.fillOpacity);
    const labelLat = readFiniteNumber(item.labelLat);
    const labelLng = readFiniteNumber(item.labelLng);
    const rawScope = readStr(item.boundaryScope).toUpperCase();
    const boundaryScope: 'VIETNAM' | 'WORLD' | null =
      rawScope === BoundaryCatalogScope.VIETNAM || rawScope === BoundaryCatalogScope.WORLD
        ? rawScope
        : null;
    const rawBoundaryIds = Array.isArray(item.boundaryIds)
      ? item.boundaryIds.map(readStr).filter(Boolean)
      : [];
    const geoJson = readRecord(item.geoJson);
    return {
      id: readStr(item.id) || `territory-${index}`,
      name: readStr(item.name) || readStr(item.title) || 'Lãnh thổ',
      subtitle: readStr(item.subtitle) || readStr(item.periodLabel) || readStr(item.dateText),
      strokeColor: readStr(item.strokeColor) || DEFAULT_TERRITORY_STROKE_COLOR,
      fillColor: readStr(item.fillColor) || DEFAULT_TERRITORY_FILL_COLOR,
      ...(fillOpacity !== null ? { fillOpacity } : {}),
      ...(typeof item.dashed === 'boolean' ? { dashed: item.dashed } : {}),
      labelLat,
      labelLng,
      boundaryScope,
      boundaryIds: rawBoundaryIds.length > 0 ? rawBoundaryIds : null,
      geoJson,
    };
  });
}

function parseTimelineRoutes(raw: unknown): ReviewTimelineRoutePreview[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(readRecord)
    .filter((route): route is Record<string, unknown> => Boolean(route))
    .map((route, index): ReviewTimelineRoutePreview | null => {
      const fromPinId = readStr(route.fromPinId);
      const toPinId = readStr(route.toPinId);
      if (!fromPinId || !toPinId) return null;
      const rawStyle = readStr(route.style);
      const style = VALID_ROUTE_STYLES.has(rawStyle)
        ? (rawStyle as MapRouteStyle)
        : MapRouteStyle.SEQUENCE;
      const rawPattern = readStr(route.linePattern);
      const linePattern = VALID_ROUTE_LINE_PATTERNS.has(rawPattern)
        ? (rawPattern as MapRouteLinePattern)
        : null;
      return {
        id: readStr(route.id) || `route-${index}`,
        fromPinId,
        toPinId,
        style,
        color: readStr(route.color) || null,
        linePattern,
        ...(typeof route.animated === 'boolean' ? { animated: route.animated } : {}),
        label: readStr(route.label) || null,
        ...(typeof route.curved === 'boolean' ? { curved: route.curved } : {}),
      };
    })
    .filter((route): route is ReviewTimelineRoutePreview => route !== null);
}

function buildTimelinePreviewModel(record: Record<string, unknown>, labels?: RevisionLabels): ReviewTimelinePreviewModel {
  const topicRecord = readRecord(record.topic);
  const topicName = resolveReadableLabel(record.topicId, labels) || readStr(topicRecord?.name) || readStr(topicRecord?.title);
  const rawNodes = Array.isArray(record.nodes) ? record.nodes : [];
  const nodes: ReviewTimelineNodePreview[] = rawNodes.map(readRecord).filter((n): n is Record<string, unknown> => Boolean(n)).map((n) => ({
    dateLabel: formatNodeDateLabel(n),
    title: readStr(n.title) || 'Mốc chưa đặt tên',
    description: stripTags(readStr(n.description)),
    imageUrl: readStr(n.imageUrl) || readStr(n.thumbnailUrl),
    linkedArticles: resolveNodeLinkedArticles(n, labels),
  }));
  const mapPins = parseTimelineMapPins(record.mapPins);
  const territories = parseTimelineTerritories(record.territories);
  const routes = parseTimelineRoutes(record.routes);
  return {
    surface: ReviewPreviewSurface.TIMELINE,
    eyebrow: readStr(record.eyebrow) || 'Dòng thời gian lịch sử',
    title: readStr(record.title) || readStr(record.name) || 'Chưa có tiêu đề',
    summary: stripTags(readStr(record.description) || readStr(record.summary)),
    coverImageUrl: readStr(record.coverImageUrl) || readStr(record.thumbnailUrl),
    topicName,
    nodes,
    ...(mapPins.length > 0 ? { mapPins } : {}),
    ...(territories.length > 0 ? { territories } : {}),
    ...(routes.length > 0 ? { routes } : {}),
  };
}

function readChapterItemsPreview(rec: Record<string, unknown>): string[] {
  const list = Array.isArray(rec.chapters) ? rec.chapters : Array.isArray(rec.chapterLessons) ? rec.chapterLessons : [];
  return list.map(readRecord).filter((item): item is Record<string, unknown> => Boolean(item))
    .map((item) => readStr(item.title) || readNestedTitle(item.lesson)).filter(Boolean);
}

function formatStageExamChipValue(rec: Record<string, unknown>): string {
  const quizRec = readRecord(rec.stageExamQuiz);
  const title = quizRec ? readStr(quizRec.title) : '';
  if (!title) return '';
  const rawScore = rec.stageExamPassScore ?? quizRec?.passScore;
  return typeof rawScore === 'number' && Number.isFinite(rawScore) ? `${title} (Đạt ${rawScore}%)` : title;
}

function readLearningPathChapterGroups(rec: Record<string, unknown>): ReviewEntityChildGroup[] {
  if (!Array.isArray(rec.chapters)) return [];
  return rec.chapters.map(readRecord).filter((ch): ch is Record<string, unknown> => Boolean(ch)).map((ch, idx) => {
    const chTitle = readStr(ch.title) || `Chương ${idx + 1}`;
    const lessons = (Array.isArray(ch.chapterLessons) ? ch.chapterLessons : [])
      .map(readRecord).filter((cl): cl is Record<string, unknown> => Boolean(cl)).map((cl) => {
        const lesson = readRecord(cl.lesson);
        const title = readStr(lesson?.title) || readStr(cl.title);
        if (!title) return '';
        const statusText = STATUS_LABEL_MAP[readStr(lesson?.status) as ContentStatus];
        return statusText ? `${title} (${statusText})` : title;
      }).filter(Boolean);
    const rawQuizzes = Array.isArray(ch.chapterQuizzes) ? ch.chapterQuizzes : Array.isArray(ch.quizzes) ? ch.quizzes : [];
    const quizzes = rawQuizzes.map(readRecord).filter((cq): cq is Record<string, unknown> => Boolean(cq))
      .map((cq) => { const t = readNestedTitle(cq.quiz) || readStr(cq.title); return t ? `Bài kiểm tra: ${t}` : ''; }).filter(Boolean);
    return { title: chTitle, items: [...lessons, ...quizzes] };
  });
}

function resolveLearningPathMeta(rec: Record<string, unknown>, labels?: RevisionLabels): ReviewEntityMetaChip[] {
  const pathType = PATH_TYPE_LABELS[readStr(rec.pathType)] ?? '';
  const learningMode = typeof rec.isSequential === 'boolean'
    ? (rec.isSequential ? 'Học tuần tự' : 'Học tự do')
    : readStr(rec.progressionMode);
  const stageOrder = typeof rec.stageOrder === 'number' && rec.stageOrder > 0 ? `Chặng ${rec.stageOrder}` : '';
  return [
    { label: 'Loại lộ trình', value: pathType },
    { label: 'Chế độ học', value: learningMode },
    { label: 'Thuộc mạch', value: readNestedTitle(rec.track) || resolveReadableLabel(rec.trackId, labels) },
    { label: 'Chặng tiên quyết', value: readNestedTitle(rec.prerequisitePath) || resolveReadableLabel(rec.prerequisitePathId, labels) },
    { label: 'Bài thi cuối chặng', value: formatStageExamChipValue(rec) },
    { label: 'Thứ tự chặng', value: stageOrder },
  ];
}

/**
 * Registry chiến lược chuyển đổi mọi loại nội dung sang mô hình Xem trước chuẩn hoá (OCP).
 */
export const REVIEW_PREVIEW_REGISTRY: Record<PreviewContentType, ReviewPreviewAdapter> = {
  LESSON: (record, labels) => ({ surface: ReviewPreviewSurface.DOCUMENT, documentKind: DocumentPreviewKind.LESSON, record, labels }),
  ARTICLE: (record, labels) => ({ surface: ReviewPreviewSurface.DOCUMENT, documentKind: DocumentPreviewKind.ARTICLE, record, labels }),
  TOPIC: buildEntityCardAdapter('Chủ đề / Thời kỳ lịch sử', (rec, labels) => [
    { label: 'Chủ đề cha', value: resolveLabel(rec.parentId, labels) },
    { label: 'Thứ tự hiển thị', value: rec.displayOrder !== undefined ? String(rec.displayOrder) : '' },
    { label: 'Đường dẫn', value: readStr(rec.slug) },
  ]),
  TIMELINE: buildTimelinePreviewModel,
  LEARNING_PATH: buildEntityCardAdapter('Lộ trình học tập', resolveLearningPathMeta, readChapterItemsPreview, readLearningPathChapterGroups),
  CHAPTER: buildEntityCardAdapter('Chương học', (rec, labels) => [
    { label: 'Thuộc lộ trình', value: resolveLabel(rec.learningPathId, labels) },
    { label: 'Thứ tự chương', value: rec.displayOrder !== undefined ? String(rec.displayOrder) : '' },
  ], readChapterItemsPreview),
  QUIZ: (record) => buildQuizPreviewModel(record),
};

export function resolveReviewPreviewModel(
  contentType: PreviewContentType,
  record: Record<string, unknown>,
  labels?: RevisionLabels,
): ReviewPreviewModel {
  return REVIEW_PREVIEW_REGISTRY[contentType](record, labels);
}
