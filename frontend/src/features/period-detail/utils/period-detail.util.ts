import type {
  PublicEventSummaryDto,
  PublicPeriodDetailDto,
} from '@/services/entities/landing.service';
import { formatYear, shortPeriodName } from '@/features/landing/landing.adapter';
import { normalizeSearch } from '@/features/search/search-index';
import type { EventCategoryItem } from '@/hooks/useEventCategories';

export const PERIOD_ROUTES = {
  PERIOD: (slug: string) => `/giai-doan/${slug}`,
  EVENT: (slug: string) => `/bai-viet/${slug}`,
  ARTICLE: (slug: string) => `/bai-viet/${slug}`,
  TIMELINE: '/dong-thoi-gian',
} as const;

export const INITIAL_EVENTS_VISIBLE = 20;
export const EVENTS_PAGE_STEP = 20;
export const INITIAL_CARDS_PER_YEAR = 2;
export const STEP_CARDS_PER_YEAR = 3;
export const ALL_STAGES_FILTER = 'ALL';
export const DIRECT_STAGE_FILTER = '__DIRECT__';

const CHRONOLOGICAL_NOTE_RE = /(\d|TCN|thế\s*kỷ|năm|khoảng)/i;

export function eventYearLabel(event: PublicEventSummaryDto): string {
  const note = event.eventDateNote?.trim();
  if (note && note.length <= 24 && CHRONOLOGICAL_NOTE_RE.test(note)) {
    return note;
  }
  if (event.endYear !== null && event.endYear !== undefined && event.endYear !== event.startYear) {
    return `${formatYear(event.startYear)} – ${formatYear(event.endYear)}`;
  }
  return formatYear(event.startYear);
}

export interface YearEventBucket {
  key: string;
  startYear: number;
  yearLabel: string;
  events: PublicEventSummaryDto[];
}

export function groupEventsByYearBucket(events: PublicEventSummaryDto[]): YearEventBucket[] {
  const result: YearEventBucket[] = [];
  const articleBucketsByYear = new Map<number, YearEventBucket>();

  for (const event of events) {
    if (event.isCuratedNode) {
      result.push({
        key: `curated-${event.id}`,
        startYear: event.startYear,
        yearLabel: eventYearLabel(event),
        events: [event],
      });
      continue;
    }

    const existing = articleBucketsByYear.get(event.startYear);
    if (existing) {
      existing.events.push(event);
    } else {
      const bucket: YearEventBucket = {
        key: `year-${event.startYear}`,
        startYear: event.startYear,
        yearLabel: event.startYear ? formatYear(event.startYear) : eventYearLabel(event),
        events: [event],
      };
      articleBucketsByYear.set(event.startYear, bucket);
      result.push(bucket);
    }
  }

  return result;
}

export function resolveCardDatePill(
  event: PublicEventSummaryDto,
  bucketYearLabel: string,
): string | null {
  const note = event.eventDateNote?.trim();
  if (note && note !== bucketYearLabel) {
    return note;
  }
  if (event.endYear !== null && event.endYear !== undefined && event.endYear !== event.startYear) {
    return `${formatYear(event.startYear)} – ${formatYear(event.endYear)}`;
  }
  return null;
}

export interface EventGroup {
  id: string;
  title: string;
  years: string;
  href: string | null;
  totalInStage: number;
  events: PublicEventSummaryDto[];
}

export function belongsToChildStage(
  event: PublicEventSummaryDto,
  child: PublicPeriodDetailDto['children'][number],
): boolean {
  return event.stageId === child.id || event.periodSlug === child.slug;
}

export function orderEventsWithDirectFirst(
  period: Pick<PublicPeriodDetailDto, 'children'>,
  events: PublicEventSummaryDto[],
): {
  ordered: PublicEventSummaryDto[];
  directEvents: PublicEventSummaryDto[];
  childEvents: PublicEventSummaryDto[];
} {
  if (period.children.length === 0) {
    return { ordered: events, directEvents: [], childEvents: events };
  }
  const directEvents: PublicEventSummaryDto[] = [];
  const childEvents: PublicEventSummaryDto[] = [];
  for (const event of events) {
    const inChild = period.children.some((child) => belongsToChildStage(event, child));
    if (inChild) childEvents.push(event);
    else directEvents.push(event);
  }
  return {
    ordered: [...directEvents, ...childEvents],
    directEvents,
    childEvents,
  };
}

export function groupEventsByStage(
  period: PublicPeriodDetailDto,
  visibleEvents: PublicEventSummaryDto[],
  allFilteredEvents: PublicEventSummaryDto[] = visibleEvents,
): EventGroup[] {
  const groups: EventGroup[] = period.children.map((child) => {
    const totalInStage = allFilteredEvents.filter((e) => belongsToChildStage(e, child)).length;
    return {
      id: child.id,
      title: shortPeriodName(child.name),
      years: child.timeLabel,
      href: PERIOD_ROUTES.PERIOD(child.slug),
      totalInStage,
      events: visibleEvents.filter((e) => belongsToChildStage(e, child)),
    };
  });
  const isChildMatched = (e: PublicEventSummaryDto) =>
    period.children.some((child) => belongsToChildStage(e, child));
  const direct = visibleEvents.filter((e) => !isChildMatched(e));
  const totalDirect = allFilteredEvents.filter((e) => !isChildMatched(e)).length;
  if (direct.length) {
    groups.unshift({
      id: period.id,
      title: period.children.length ? 'Gắn trực tiếp thời kỳ' : shortPeriodName(period.name),
      years: period.timeLabel,
      href: null,
      totalInStage: totalDirect,
      events: direct,
    });
  }
  return groups.filter((g) => g.events.length);
}

export function resolvePeriodItemCategoryId(
  event: PublicEventSummaryDto,
  categories: EventCategoryItem[],
  fallbackEventRootId: string | null,
): string | null {
  const primaryId = event.categoryIds?.[0];
  if (primaryId) return primaryId;
  const raw = event.category?.trim();
  if (raw) {
    const matched = categories.find((c) => c.id === raw || c.slug === raw || c.name === raw);
    if (matched) return matched.id;
  }
  return fallbackEventRootId;
}

export function matchesSearchNeedle(
  event: PublicEventSummaryDto,
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery) return true;
  const hay = normalizeSearch(`${event.title} ${eventYearLabel(event)} ${event.description ?? ''}`);
  return hay.includes(normalizedQuery);
}

export const CLUSTER_GAP_PERCENT = 15;
export const TICK_EDGE_PERCENT = 12;
export const TICK_DOT_CLEARANCE_PERCENT = 10;
export const LABEL_STAGGER_GAP_PERCENT = 18;
export const EDGE_DOT_PERCENT = 8;
export const TARGET_TICKS = 3;
export const PREHISTORIC_THRESHOLD_YEAR = -3000;
export const PREHISTORIC_ZONE_PERCENT = 14;

export interface Cluster {
  pos: number;
  events: PublicEventSummaryDto[];
}

function niceStep(span: number): number {
  const raw = span / TARGET_TICKS;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / pow;
  if (unit < 1.5) return Math.max(1, pow);
  if (unit < 3.5) return Math.max(1, 2 * pow);
  if (unit < 7.5) return Math.max(1, 5 * pow);
  return Math.max(1, 10 * pow);
}

export function yearRange(events: PublicEventSummaryDto[]): string {
  const first = events[0].startYear;
  const last = events[events.length - 1].startYear;
  return first === last ? formatYear(first) : `${formatYear(first)} – ${formatYear(last)}`;
}

function computeScalePosition(
  year: number,
  start: number,
  end: number,
  useSplitScale: boolean,
  historicStart: number,
): number {
  if (!useSplitScale) {
    return Math.min(100, Math.max(0, ((year - start) / (end - start)) * 100));
  }
  const preSpan = Math.max(1, historicStart - start);
  const historicSpan = Math.max(1, end - historicStart);
  if (year <= historicStart) {
    return Math.min(
      PREHISTORIC_ZONE_PERCENT,
      Math.max(0, ((year - start) / preSpan) * PREHISTORIC_ZONE_PERCENT),
    );
  }
  return Math.min(
    100,
    PREHISTORIC_ZONE_PERCENT +
      ((year - historicStart) / historicSpan) * (100 - PREHISTORIC_ZONE_PERCENT),
  );
}

export function resolveDotAlignClass(posPercent: number): string {
  if (posPercent < 10) return 'align-start';
  if (posPercent > 90) return 'align-end';
  return 'align-mid';
}

export function resolveTimeRulerBounds(
  eventYears: number[],
): { start: number; end: number } | null {
  if (eventYears.length === 0) return null;
  const start = Math.min(...eventYears);
  const end = Math.max(...eventYears);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return { start, end };
}

export function buildTimeRulerClustersAndTicks(
  events: PublicEventSummaryDto[],
  start: number,
  end: number,
  useSplitScale: boolean,
  historicStart: number,
): {
  pos: (year: number) => number;
  clusters: Cluster[];
  ticks: number[];
} {
  const pos = (year: number) => computeScalePosition(year, start, end, useSplitScale, historicStart);
  const clusters: Cluster[] = [];
  for (const e of [...events].sort((a, b) => a.startYear - b.startYear)) {
    const p = pos(e.startYear);
    const last = clusters[clusters.length - 1];
    if (last && p - last.pos < CLUSTER_GAP_PERCENT) last.events.push(e);
    else clusters.push({ pos: p, events: [e] });
  }

  const tickBaseStart = useSplitScale ? historicStart : start;
  const step = niceStep(end - tickBaseStart);
  const ticks: number[] = [];
  for (let t = Math.ceil(tickBaseStart / step) * step; t < end; t += step) {
    if (t !== 0) {
      const p = pos(t);
      const nearAnyCluster = clusters.some(
        (c) => Math.abs(c.pos - p) < TICK_DOT_CLEARANCE_PERCENT,
      );
      if (p > TICK_EDGE_PERCENT && p < 100 - TICK_EDGE_PERCENT && !nearAnyCluster) {
        ticks.push(t);
      }
    }
  }
  return { pos, clusters, ticks };
}

function parseHistoricalBoundYear(numRaw: string, bceRaw?: string): number {
  const value = Number.parseInt(numRaw, 10);
  return bceRaw ? -value : value;
}

const ROMAN_VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
};

function parseRomanOrArabicCentury(token: string): number | null {
  const upper = token.trim().toUpperCase();
  if (/^\d{1,2}$/.test(upper)) {
    const val = Number.parseInt(upper, 10);
    return val >= 1 && val <= 21 ? val : null;
  }
  if (!/^[IVXLCDM]+$/.test(upper)) return null;
  let total = 0;
  for (let i = 0; i < upper.length; i += 1) {
    const cur = ROMAN_VALUES[upper[i]] ?? 0;
    const next = ROMAN_VALUES[upper[i + 1]] ?? 0;
    total += cur < next ? -cur : cur;
  }
  return total >= 1 && total <= 21 ? total : null;
}

function centuryToYearRange(century: number, isBce: boolean): [number, number] {
  if (isBce) {
    return [-century * 100, -(century - 1) * 100];
  }
  return [(century - 1) * 100, century * 100];
}

function extractDeclaredCenturyBounds(
  source: string,
): { minYear: number; maxYear: number } | null {
  const match = source.match(
    /thế\s*kỷ\s+([IVXLCDM]+|\d{1,2})\s*(TCN)?\s*[–-]\s*(?:thế\s*kỷ\s+)?([IVXLCDM]+|\d{1,2})\s*(TCN)?/i,
  );
  if (!match) return null;
  const [, startTok, startBceRaw, endTok, endBceRaw] = match;
  const startCentury = parseRomanOrArabicCentury(startTok);
  const endCentury = parseRomanOrArabicCentury(endTok);
  if (!startCentury || !endCentury) return null;

  const [sMin, sMax] = centuryToYearRange(startCentury, Boolean(startBceRaw));
  const [eMin, eMax] = centuryToYearRange(endCentury, Boolean(endBceRaw));
  const minYear = Math.min(sMin, eMin);
  const maxYear = Math.max(sMax, eMax);
  return maxYear > minYear ? { minYear, maxYear } : null;
}

function extractDeclaredYearBounds(
  timeLabel: string,
  periodName: string,
): { minYear: number; maxYear: number } | null {
  const source = `${timeLabel} | ${periodName}`;
  const rangeMatch = source.match(
    /(\d{2,7})\s*(TCN)?\s*[–-]\s*(?:(\d{2,7})\s*(TCN)?|(nay|hiện nay))/i,
  );
  if (rangeMatch) {
    const [, startDigits, startBce, endDigits, endBce, isPresent] = rangeMatch;
    const minYear = parseHistoricalBoundYear(startDigits, startBce);
    const maxYear = isPresent
      ? new Date().getFullYear()
      : parseHistoricalBoundYear(endDigits, endBce);
    if (Number.isFinite(minYear) && Number.isFinite(maxYear) && maxYear > minYear) {
      return { minYear, maxYear };
    }
  }
  return extractDeclaredCenturyBounds(source);
}

export function selectRulerEvents(period: PublicPeriodDetailDto): PublicEventSummaryDto[] {
  const curated = period.events.filter((e) => e.isCuratedNode !== false && e.startYear !== 0);
  const archiveFallback = (period.archiveArticles ?? []).filter((e) => e.startYear !== 0);
  const pool =
    curated.length >= 2
      ? curated
      : archiveFallback.length >= 2
        ? archiveFallback
        : period.events;

  const declared = extractDeclaredYearBounds(period.timeLabel, period.name);
  if (declared) {
    const withinDeclared = pool.filter(
      (e) => e.startYear >= declared.minYear && e.startYear <= declared.maxYear,
    );
    if (withinDeclared.length >= 2) return withinDeclared;
  }
  return pool;
}
