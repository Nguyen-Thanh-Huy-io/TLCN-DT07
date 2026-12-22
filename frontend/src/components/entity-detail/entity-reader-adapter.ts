import {
  PublicEntityDetailDto,
  PublicEntityMediaDto,
  PublicEntityRelatedArticleDto,
} from '@/services/entities/landing.service';
import {
  buildLessonTocAndHtml,
  normalizeContentToBlocks,
  LessonTocEntry,
} from '@/features/lessons/utils/lesson-toc.util';
import {
  collectInteractiveBlocks,
  type InteractiveBlockItem,
} from '@/features/lessons/utils/interactive-media.strategy';
import { ResourceLinkBlockData } from '@/features/lessons/types/block-builder.types';
import type { ReadingEntity } from '@/features/reading-aids/components/ReadingAidsPanel';
import {
  PUBLIC_ROUTES,
  type PublicAuthorInfo,
} from '@/services/public/public-content.service';

export type EntityIconName =
  | 'Crown'
  | 'Sparkles'
  | 'Building2'
  | 'Swords'
  | 'UserRound'
  | 'CalendarDays'
  | 'MapPin'
  | 'BookOpen';

export interface EntityTypeConfig {
  typeKey: string;
  badgeLabel: string;
  lifespanLabel: string;
  lifespanUnit: string;
  iconName: EntityIconName;
  themeColor: string;
  themeBg: string;
  routePrefix: string;
  previousLabel: string;
  nextLabel: string;
}

const GENERIC_ADJACENT = { previousLabel: 'Bài trước', nextLabel: 'Bài tiếp theo' } as const;

const STRATEGIES: Record<string, EntityTypeConfig> = {};

const DEFAULT_STRATEGY: EntityTypeConfig = {
  typeKey: 'bai-viet',
  badgeLabel: 'Bài viết lịch sử',
  lifespanLabel: 'Thời gian lưu dấu',
  lifespanUnit: 'năm',
  iconName: 'BookOpen',
  themeColor: '#5C4033',
  themeBg: '#FAF7F2',
  routePrefix: '/bai-viet',
  ...GENERIC_ADJACENT,
};

export function getEntityTypeStrategy(type: string | null | undefined, categoryName?: string | null): EntityTypeConfig {
  const key = (type || '').trim().toLowerCase();
  const matched = STRATEGIES[key] ?? DEFAULT_STRATEGY;
  if (categoryName?.trim()) {
    return { ...matched, badgeLabel: categoryName.trim() };
  }
  return matched;
}

/** Bài liên quan với bài đang đọc → danh sách bài viết gom động theo chuyên mục cho bảng "Trong bài". */
function toReadingEntities(related: PublicEntityRelatedArticleDto[]): ReadingEntity[] {
  return related.flatMap((item) => {
    if (!item.slug || !item.name) return [];
    return [
      {
        id: item.id,
        name: item.name,
        href: PUBLIC_ROUTES.ARTICLE(item.slug),
        kind: item.type,
        kindLabel: item.categoryName ?? undefined,
        note: item.dateLabel ?? item.categoryName,
        summary: item.summary,
      },
    ];
  });
}

export interface FastFactItem {
  id: string;
  label: string;
  value: string;
  href?: string;
}

export interface EntityQuickStat {
  id: string;
  value: string;
  label: string;
}

export interface EntityAdjacent {
  id: string;
  slug: string;
  name: string;
  dateLabel: string | null;
  href: string;
}

export interface EntityReaderModel {
  id: string;
  slug: string;
  name: string;
  hanziName: string | null;
  type: string;
  strategy: EntityTypeConfig;
  tagline: string | null;
  description: string | null;
  dateLabel: string;
  /** false = bài chưa có năm → ẩn mọi chỗ hiện ngày thay vì in "Chưa rõ niên đại". */
  hasKnownDate: boolean;
  author: PublicAuthorInfo | null;
  publishedAt: string | null;
  updatedAt: string | null;
  topicId: string | null;
  periodName: string | null;
  periodHref: string | null;
  imageUrl: string | null;
  imageCaption: string | null;
  aliases: string[];
  sources: string[];
  tags: Array<{ id: string; name: string; colorHex?: string | null }>;
  toc: LessonTocEntry[];
  html: string;
  resourceLinks: ResourceLinkBlockData[];
  interactiveBlocks: InteractiveBlockItem[];
  readMinutes: number;
  readingEntities: ReadingEntity[];
  relatedByTag: PublicEntityRelatedArticleDto[];
  facts: FastFactItem[];
  media: PublicEntityMediaDto[];
  quickStats: EntityQuickStat[];
  previous: EntityAdjacent | null;
  next: EntityAdjacent | null;
  /** Dòng thời gian làm nguồn cho bài trước / sau; null = cùng chuyên mục theo năm. */
  adjacentTimeline: { title: string; href: string } | null;
  previousLabel: string;
  nextLabel: string;
}

export interface GenericContentBlock {
  type?: string;
  title?: string;
  data?: {
    rows?: unknown[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

const UNKNOWN_DATE_LABEL = 'Chưa rõ niên đại';

function formatYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} TCN` : `${year}`;
}

export function cleanPeriodName(name: string | null | undefined): string {
  if (!name) return '';
  return name.replace(/^dòng thời gian\s+/i, '').trim();
}

export function buildEntityDateLabel(entity: PublicEntityDetailDto): string {
  if (entity.dateText) return entity.dateText;
  if (entity.startYear != null && entity.endYear != null) {
    return `${formatYear(entity.startYear)} – ${formatYear(entity.endYear)}`;
  }
  if (entity.startYear != null) {
    return `Từ năm ${formatYear(entity.startYear)}`;
  }
  if (entity.endYear != null) {
    return `Đến năm ${formatYear(entity.endYear)}`;
  }
  return UNKNOWN_DATE_LABEL;
}

function wordCount(...texts: Array<string | null | undefined>): number {
  return texts.reduce((n, t) => n + (t ? t.trim().split(/\s+/).length : 0), 0);
}

function extractHanziName(text: string | null | undefined): string | null {
  if (!text) return null;
  const hanziRegex = /(?:chữ Hán:\s*([\u4e00-\u9fa5]+)|huý là[^(]*\(([\u4e00-\u9fa5]+)\))/i;
  const match = text.match(hanziRegex);
  if (match) {
    return match[1] || match[2] || null;
  }
  const generalHanzi = /\(([\u4e00-\u9fa5]{1,6})\)/;
  const generalMatch = text.match(generalHanzi);
  return generalMatch ? generalMatch[1] : null;
}

/** Ngày và thời kỳ đã hiện ở đầu trang nên chỉ còn khoảng thời gian (bỏ khi bằng 0). */
function extractQuickStats(entity: PublicEntityDetailDto, strategy: EntityTypeConfig): EntityQuickStat[] {
  if (entity.startYear == null || entity.endYear == null) return [];
  const diff = Math.abs(entity.endYear - entity.startYear);
  return diff > 0 ? [{ id: 'stat-duration', value: `${diff} ${strategy.lifespanUnit}`, label: strategy.lifespanLabel }] : [];
}

function extractMetadataFastFacts(meta: Record<string, unknown>): FastFactItem[] {
  const facts: FastFactItem[] = [];
  if (meta.capital) {
    facts.push({ id: 'meta-capital', label: 'Kinh đô', value: String(meta.capital) });
  }
  if (meta.founder) {
    facts.push({ id: 'meta-founder', label: 'Vị vua / Người sáng lập', value: String(meta.founder) });
  }
  if (meta.dynasty) {
    facts.push({ id: 'meta-dynasty', label: 'Triều đại liên thuộc', value: String(meta.dynasty) });
  }
  if (meta.location) {
    facts.push({ id: 'meta-location', label: 'Địa điểm / Hiện trạng', value: String(meta.location) });
  }
  return facts;
}

/** Loại bài, ngày và thời kỳ đã hiện ở đầu trang → hồ sơ chỉ giữ thông tin chưa có ở đó. */
function extractEntityFastFacts(entity: PublicEntityDetailDto): FastFactItem[] {
  const facts: FastFactItem[] = [];

  if (entity.aliases && entity.aliases.length > 0) {
    facts.push({
      id: 'entity-aliases',
      label: 'Tên gọi khác / Danh xưng',
      value: entity.aliases.join(', '),
    });
  }

  const meta = (entity.metadata || {}) as Record<string, unknown>;
  facts.push(...extractMetadataFastFacts(meta));

  return facts;
}

function buildAdjacentNavigation(
  adjacent: PublicEntityDetailDto['previous'],
  hrefOf: (slug: string) => string,
): EntityAdjacent | null {
  if (!adjacent) return null;
  return {
    id: adjacent.id,
    slug: adjacent.slug,
    name: adjacent.name,
    dateLabel: adjacent.dateLabel,
    href: hrefOf(adjacent.slug),
  };
}

const TIMELINE_ADJACENT_LABELS = { previousLabel: 'Mốc trước', nextLabel: 'Mốc tiếp theo' } as const;

export function buildEntityReaderModel(entity: PublicEntityDetailDto): EntityReaderModel {
  const strategy = getEntityTypeStrategy(entity.type, entity.categoryName);
  const dateLabel = buildEntityDateLabel(entity);

  const normalized = normalizeContentToBlocks(entity.contentBlocks);
  const { tocItems, html } = buildLessonTocAndHtml(normalized.blocks);
  const cleanHtml = html ? html.normalize('NFC') : '';
  const cleanToc = (tocItems || []).map((item) => ({
    ...item,
    text: item.text.normalize('NFC'),
  }));

  const facts = extractEntityFastFacts(entity);

  const plainTextLength = wordCount(entity.description, entity.tagline, html.replace(/<[^>]*>/g, ''));
  const readMinutes = Math.max(2, Math.ceil(plainTextLength / 220));

  const quickStats = extractQuickStats(entity, strategy);

  const timeline = entity.adjacentTimeline ?? null;
  const adjacentHref = PUBLIC_ROUTES.ARTICLE;
  const previous = buildAdjacentNavigation(entity.previous, adjacentHref);
  const next = buildAdjacentNavigation(entity.next, adjacentHref);
  const adjacentLabels = timeline ? TIMELINE_ADJACENT_LABELS : strategy;

  const hanziName =
    extractHanziName(entity.name) ||
    extractHanziName(entity.description) ||
    extractHanziName(entity.tagline);

  const relatedByTag = entity.relatedByTag ?? [];

  return {
    id: entity.id,
    slug: entity.slug,
    name: entity.name,
    hanziName,
    type: entity.type,
    strategy,
    tagline: entity.tagline,
    description: entity.description,
    dateLabel,
    hasKnownDate: dateLabel !== UNKNOWN_DATE_LABEL,
    author: entity.author ?? null,
    publishedAt: entity.publishedAt ?? null,
    updatedAt: entity.updatedAt ?? null,
    topicId: entity.topicId ?? null,
    periodName: entity.period?.name ? cleanPeriodName(entity.period.name) : null,
    periodHref: entity.period ? `/giai-doan/${entity.period.slug}` : null,
    imageUrl: entity.imageUrl,
    imageCaption: entity.imageCaption,
    aliases: entity.aliases ?? [],
    sources: entity.sources ?? [],
    tags: entity.tags ?? [],
    toc: cleanToc,
    html: cleanHtml,
    resourceLinks: normalized.resourceLinks,
    interactiveBlocks: collectInteractiveBlocks(normalized.blocks),
    readMinutes,
    readingEntities: toReadingEntities(relatedByTag),
    relatedByTag,
    facts,
    media: entity.media ?? [],
    quickStats,
    previous,
    next,
    adjacentTimeline: timeline ? { title: timeline.title, href: PUBLIC_ROUTES.TIMELINE(timeline.slug) } : null,
    previousLabel: adjacentLabels.previousLabel,
    nextLabel: adjacentLabels.nextLabel,
  };
}
