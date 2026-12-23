import type { Era, SubEra, TimeNode, TimelineEvent } from './sk-adapter';

export enum CompareYearFilterMode {
  OVERLAP_ONLY = 'OVERLAP_ONLY',
  ALL_YEARS = 'ALL_YEARS',
}

export enum CompareCellDisplayKind {
  EMPTY = 'EMPTY',
  DETAIL_CARD = 'DETAIL_CARD',
  COMPACT_LIST = 'COMPACT_LIST',
}

export const COMPARE_INITIAL_EVENTS_PER_CELL = 5;
export const COMPARE_EVENTS_STEP_PER_CELL = 10;
export const COMPARE_INITIAL_YEARS_VISIBLE = 20;
export const COMPARE_YEARS_PAGE_STEP = 20;

const ROOT_OPTION_PREFIX = 'root:';
const SUB_OPTION_PREFIX = 'sub:';

export interface CompareScopeOption {
  readonly id: string;
  readonly rawId: string;
  readonly eraId: string;
  readonly parentId: string | null;
  readonly rootId: string;
  readonly parentTitle: string | null;
  readonly hasChildren: boolean;
  readonly title: string;
  readonly periodLabel: string;
  readonly depth: number;
  readonly nodeCount: number;
  readonly subEraIds: readonly string[];
}

export interface CompareEntry {
  readonly event: TimelineEvent;
  readonly node: TimeNode;
  readonly subEraTitle: string;
  readonly monthDayKey: string | null;
  readonly monthDayLabel: string | null;
  readonly matchesOppositeDate: boolean;
}

export interface CompareYearRow {
  readonly year: number;
  readonly yearLabel: string;
  readonly left: readonly CompareEntry[];
  readonly right: readonly CompareEntry[];
  readonly isOverlap: boolean;
  readonly sharedDateLabels: readonly string[];
}

export interface CompareSummary {
  readonly totalYears: number;
  readonly overlapYears: number;
  readonly leftEventCount: number;
  readonly rightEventCount: number;
  readonly minYear: number | null;
  readonly maxYear: number | null;
}

export interface BuildCompareYearRowsParams {
  readonly filterMode: CompareYearFilterMode;
  readonly yearFrom?: number | null;
  readonly yearTo?: number | null;
}

function collectSubEraDescendantIds(subs: readonly SubEra[], rootSubId: string): string[] {
  const result = new Set<string>([rootSubId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const sub of subs) {
      if (sub.parentId && result.has(sub.parentId) && !result.has(sub.id)) {
        result.add(sub.id);
        expanded = true;
      }
    }
  }
  return [...result];
}

function countEventsInSubIds(era: Era, subIds: ReadonlySet<string>): number {
  let count = 0;
  for (const sub of era.subEras) {
    if (!subIds.has(sub.id)) continue;
    for (const node of sub.timeNodes) {
      count += node.events.length;
    }
  }
  return count;
}

function appendSubEraBranchOptions(
  era: Era,
  sourceSubs: readonly SubEra[],
  parentRawId: string,
  parentOptionId: string,
  parentTitle: string,
  rootOptionId: string,
  depth: number,
  knownIds: ReadonlySet<string>,
  visited: Set<string>,
  out: CompareScopeOption[],
): void {
  const direct = sourceSubs.filter((sub) => {
    if (visited.has(sub.id)) return false;
    if (sub.parentId === parentRawId) return true;
    return (
      depth === 1 &&
      (!sub.parentId || !knownIds.has(sub.parentId)) &&
      sub.id !== era.id
    );
  });

  for (const sub of direct) {
    visited.add(sub.id);
    const descendantIds = collectSubEraDescendantIds(sourceSubs, sub.id);
    const nodeCount = countEventsInSubIds(era, new Set(descendantIds));
    const optionId = `${SUB_OPTION_PREFIX}${sub.id}`;
    if (nodeCount > 0) {
      out.push({
        id: optionId,
        rawId: sub.id,
        eraId: era.id,
        parentId: parentOptionId,
        rootId: rootOptionId,
        parentTitle,
        hasChildren: false,
        title: sub.title,
        periodLabel: sub.periodLabel,
        depth,
        nodeCount,
        subEraIds: descendantIds,
      });
    }
    const nextParentOptionId = nodeCount > 0 ? optionId : parentOptionId;
    const nextParentTitle = nodeCount > 0 ? sub.title : parentTitle;
    appendSubEraBranchOptions(
      era,
      sourceSubs,
      sub.id,
      nextParentOptionId,
      nextParentTitle,
      rootOptionId,
      depth + 1,
      knownIds,
      visited,
      out,
    );
  }
}

/** Dựng danh sách lựa chọn cây phân cấp hoàn toàn động theo `rootEras` (không hardcode Việt Nam / Thế giới). */
export function buildCompareScopeOptions(rootEras: readonly Era[]): CompareScopeOption[] {
  const options: CompareScopeOption[] = [];

  for (const era of rootEras) {
    const allSubIds = era.subEras.map((s) => s.id);
    const rootCount = countEventsInSubIds(era, new Set(allSubIds));
    const rootOptionId = `${ROOT_OPTION_PREFIX}${era.id}`;
    if (rootCount > 0) {
      options.push({
        id: rootOptionId,
        rawId: era.id,
        eraId: era.id,
        parentId: null,
        rootId: rootOptionId,
        parentTitle: null,
        hasChildren: false,
        title: era.title,
        periodLabel: era.periodLabel,
        depth: 0,
        nodeCount: rootCount,
        subEraIds: allSubIds,
      });
    }

    const sourceSubs =
      era.tocSubEras && era.tocSubEras.length > 0 ? era.tocSubEras : era.subEras;
    const knownIds = new Set(sourceSubs.map((s) => s.id));
    appendSubEraBranchOptions(
      era,
      sourceSubs,
      era.id,
      rootOptionId,
      era.title,
      rootOptionId,
      1,
      knownIds,
      new Set([era.id]),
      options,
    );
  }

  const parentIdsWithChildren = new Set<string>();
  for (const opt of options) {
    if (opt.parentId) {
      parentIdsWithChildren.add(opt.parentId);
    }
  }

  return options.map((opt) => ({
    ...opt,
    hasChildren: parentIdsWithChildren.has(opt.id),
  }));
}

/** Chọn mặc định 2 nhánh gốc đầu tiên (hoặc 2 nhánh bất kỳ khác nhau nếu chỉ có 1 nhánh gốc). */
export function resolveDefaultComparePair(
  options: readonly CompareScopeOption[],
): [string, string] {
  const roots = options.filter((opt) => opt.depth === 0);
  if (roots.length >= 2) {
    return [roots[0].id, roots[1].id];
  }
  if (options.length >= 2) {
    return [options[0].id, options[1].id];
  }
  const single = options[0]?.id ?? '';
  return [single, single];
}

export function extractMonthDayKey(
  dateLabel: string,
  dateNote?: string,
): { key: string; label: string } | null {
  const source = `${dateNote ?? ''} ${dateLabel}`.trim();
  if (!source) return null;

  const slashMatch = source.match(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/);
  if (slashMatch) {
    const day = Number.parseInt(slashMatch[1], 10);
    const month = Number.parseInt(slashMatch[2], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { key: `${month}-${day}`, label: `${day}/${month}` };
    }
  }

  const vnDayMonthMatch = source.match(
    /\b(?:ngày\s+)?(\d{1,2})\s+tháng\s+(\d{1,2})\b/i,
  );
  if (vnDayMonthMatch) {
    const day = Number.parseInt(vnDayMonthMatch[1], 10);
    const month = Number.parseInt(vnDayMonthMatch[2], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { key: `${month}-${day}`, label: `${day}/${month}` };
    }
  }

  const monthOnlyMatch = source.match(/\btháng\s+(\d{1,2})\b/i);
  if (monthOnlyMatch) {
    const month = Number.parseInt(monthOnlyMatch[1], 10);
    if (month >= 1 && month <= 12) {
      return { key: `m${month}`, label: `Tháng ${month}` };
    }
  }

  return null;
}

export function resolveCompareCellDisplayKind(count: number): CompareCellDisplayKind {
  if (count <= 0) return CompareCellDisplayKind.EMPTY;
  if (count === 1) return CompareCellDisplayKind.DETAIL_CARD;
  return CompareCellDisplayKind.COMPACT_LIST;
}

export function formatCompareYearLabel(year: number): string {
  return year < 0 ? `${Math.abs(year).toLocaleString('vi-VN')} TCN` : String(year);
}

export function collectCompareEntriesForScope(
  rootEras: readonly Era[],
  option: CompareScopeOption | undefined,
  matchesPredicate: (event: TimelineEvent) => boolean,
): CompareEntry[] {
  if (!option) return [];
  const era = rootEras.find((item) => item.id === option.eraId);
  if (!era) return [];

  const allowedSubIds = new Set(option.subEraIds);
  const seenEventIds = new Set<string>();
  const entries: CompareEntry[] = [];

  for (const sub of era.subEras) {
    if (!allowedSubIds.has(sub.id)) continue;
    for (const node of sub.timeNodes) {
      for (const event of node.events) {
        if (seenEventIds.has(event.id) || !matchesPredicate(event)) continue;
        seenEventIds.add(event.id);
        const dateKeyInfo = extractMonthDayKey(event.dateLabel, event.dateNote);
        entries.push({
          event,
          node,
          subEraTitle: sub.title,
          monthDayKey: dateKeyInfo?.key ?? null,
          monthDayLabel: dateKeyInfo?.label ?? null,
          matchesOppositeDate: false,
        });
      }
    }
  }

  return entries;
}

function sortEntriesForDisplay(entries: readonly CompareEntry[]): CompareEntry[] {
  return [...entries].sort((a, b) => {
    const matchDiff = Number(b.matchesOppositeDate) - Number(a.matchesOppositeDate);
    if (matchDiff !== 0) return matchDiff;
    const imageDiff = Number(Boolean(b.event.imageUrl)) - Number(Boolean(a.event.imageUrl));
    if (imageDiff !== 0) return imageDiff;
    const relDiff =
      (b.event.relatedArticles?.length ?? 0) - (a.event.relatedArticles?.length ?? 0);
    if (relDiff !== 0) return relDiff;
    return a.event.title.localeCompare(b.event.title, 'vi');
  });
}

function matchesYearBounds(
  year: number,
  yearFrom?: number | null,
  yearTo?: number | null,
): boolean {
  if (yearFrom !== null && yearFrom !== undefined && year < yearFrom) return false;
  if (yearTo !== null && yearTo !== undefined && year > yearTo) return false;
  return true;
}

function findSharedDateMap(
  left: readonly CompareEntry[],
  right: readonly CompareEntry[],
): Map<string, string> {
  const rightKeyMap = new Map<string, string>();
  for (const r of right) {
    if (r.monthDayKey && r.monthDayLabel) {
      rightKeyMap.set(r.monthDayKey, r.monthDayLabel);
    }
  }
  const sharedDateMap = new Map<string, string>();
  for (const l of left) {
    if (l.monthDayKey && rightKeyMap.has(l.monthDayKey)) {
      sharedDateMap.set(
        l.monthDayKey,
        l.monthDayLabel ?? rightKeyMap.get(l.monthDayKey)!,
      );
    }
  }
  return sharedDateMap;
}

function buildYearRowFromBucket(
  year: number,
  bucket: { left: CompareEntry[]; right: CompareEntry[] },
): CompareYearRow {
  const sharedDateMap = findSharedDateMap(bucket.left, bucket.right);
  const markMatched = (entry: CompareEntry): CompareEntry => ({
    ...entry,
    matchesOppositeDate: Boolean(
      entry.monthDayKey && sharedDateMap.has(entry.monthDayKey),
    ),
  });

  return {
    year,
    yearLabel: formatCompareYearLabel(year),
    left: sortEntriesForDisplay(bucket.left.map(markMatched)),
    right: sortEntriesForDisplay(bucket.right.map(markMatched)),
    isOverlap: bucket.left.length > 0 && bucket.right.length > 0,
    sharedDateLabels: [...sharedDateMap.values()],
  };
}

export function buildCompareYearRows(
  leftEntries: readonly CompareEntry[],
  rightEntries: readonly CompareEntry[],
  params: BuildCompareYearRowsParams,
): { rows: CompareYearRow[]; summary: CompareSummary } {
  const buckets = new Map<number, { left: CompareEntry[]; right: CompareEntry[] }>();

  const pushToBucket = (entry: CompareEntry, side: 'left' | 'right') => {
    const year = entry.node.sortYear ?? entry.event.year;
    if (!Number.isFinite(year) || !matchesYearBounds(year, params.yearFrom, params.yearTo)) {
      return;
    }
    const existing = buckets.get(year) ?? { left: [], right: [] };
    existing[side].push(entry);
    buckets.set(year, existing);
  };

  for (const entry of leftEntries) pushToBucket(entry, 'left');
  for (const entry of rightEntries) pushToBucket(entry, 'right');

  const sortedYears = [...buckets.keys()].sort((a, b) => a - b);
  const allRows = sortedYears.map((year) =>
    buildYearRowFromBucket(year, buckets.get(year)!),
  );
  const overlapYears = allRows.filter((row) => row.isOverlap).length;
  const leftEventCount = allRows.reduce((sum, row) => sum + row.left.length, 0);
  const rightEventCount = allRows.reduce((sum, row) => sum + row.right.length, 0);

  const rows =
    params.filterMode === CompareYearFilterMode.OVERLAP_ONLY
      ? allRows.filter((row) => row.isOverlap)
      : allRows;

  return {
    rows,
    summary: {
      totalYears: allRows.length,
      overlapYears,
      leftEventCount,
      rightEventCount,
      minYear: sortedYears.length > 0 ? sortedYears[0] : null,
      maxYear: sortedYears.length > 0 ? sortedYears[sortedYears.length - 1] : null,
    },
  };
}
