import type { HierarchyTreeOption } from '@/components/common/hierarchy-tree-picker.util';
import type {
  PublicTimelineCompareNodeItem,
  PublicTimelineCompareRow,
} from '@/services/public/public-timeline-query.service';
import type { Era, SubEra, TimelineEvent } from './sk-adapter';
import type { TimelineDetailPayload } from './TimelineNodes';
import type { TimelineRealmSummary } from './TimelineRealmSwitch';

export enum CompareCellDisplayKind {
  EMPTY = 'EMPTY',
  DETAIL_CARD = 'DETAIL_CARD',
  COMPACT_LIST = 'COMPACT_LIST',
}

export const COMPARE_INITIAL_EVENTS_PER_CELL = 5;
export const COMPARE_EVENTS_STEP_PER_CELL = 10;
export const COMPARE_YEARS_PAGE_SIZE = 20;

const DEFAULT_COMPARE_CATEGORY_LABEL = 'Sự kiện lịch sử';
const DEFAULT_COMPARE_CATEGORY_CODE = 'su-kien';
const MIN_MONTH = 1;
const MAX_MONTH = 12;
const MIN_DAY = 1;
const MAX_DAY = 31;

export interface CompareCellEntry {
  readonly item: PublicTimelineCompareNodeItem;
  readonly monthDayKey: string | null;
  readonly monthDayLabel: string | null;
  readonly matchesOppositeDate: boolean;
}

export interface CompareViewRow {
  readonly year: number;
  readonly yearLabel: string;
  readonly left: readonly CompareCellEntry[];
  readonly right: readonly CompareCellEntry[];
  readonly isOverlap: boolean;
  readonly sharedDateLabels: readonly string[];
}

export function parseOptionalYear(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) && parsed !== 0 ? parsed : undefined;
}

function isValidDayMonth(day: number, month: number): boolean {
  return month >= MIN_MONTH && month <= MAX_MONTH && day >= MIN_DAY && day <= MAX_DAY;
}

function extractMonthDayKey(
  dateLabel: string,
  dateText: string | null,
): { key: string; label: string } | null {
  const source = `${dateText ?? ''} ${dateLabel}`.trim();
  if (!source) return null;

  const dayMonth =
    source.match(/\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/) ??
    source.match(/\b(?:ngày\s+)?(\d{1,2})\s+tháng\s+(\d{1,2})\b/i);
  if (dayMonth) {
    const day = Number.parseInt(dayMonth[1], 10);
    const month = Number.parseInt(dayMonth[2], 10);
    if (isValidDayMonth(day, month)) {
      return { key: `${month}-${day}`, label: `${day}/${month}` };
    }
  }

  const monthOnly = source.match(/\btháng\s+(\d{1,2})\b/i);
  if (monthOnly) {
    const month = Number.parseInt(monthOnly[1], 10);
    if (month >= MIN_MONTH && month <= MAX_MONTH) {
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

function toCellEntry(item: PublicTimelineCompareNodeItem): CompareCellEntry {
  const info = extractMonthDayKey(item.dateLabel, item.dateText);
  return {
    item,
    monthDayKey: info?.key ?? null,
    monthDayLabel: info?.label ?? null,
    matchesOppositeDate: false,
  };
}

/** Gắn cờ "Trùng thời điểm" cho từng ô dựa trên ngày/tháng trùng ở cột đối diện (cùng năm). */
export function buildCompareViewRows(
  rows: readonly PublicTimelineCompareRow[],
): CompareViewRow[] {
  return rows.map((row) => {
    const left = row.left.map(toCellEntry);
    const right = row.right.map(toCellEntry);
    const rightKeys = new Set(right.map((e) => e.monthDayKey).filter(Boolean));
    const shared = new Map<string, string>();
    for (const entry of left) {
      if (entry.monthDayKey && rightKeys.has(entry.monthDayKey)) {
        shared.set(entry.monthDayKey, entry.monthDayLabel ?? entry.monthDayKey);
      }
    }
    const mark = (entry: CompareCellEntry): CompareCellEntry => ({
      ...entry,
      matchesOppositeDate: Boolean(entry.monthDayKey && shared.has(entry.monthDayKey)),
    });
    return {
      year: row.year,
      yearLabel: row.yearLabel,
      left: left.map(mark),
      right: right.map(mark),
      isOverlap: left.length > 0 && right.length > 0,
      sharedDateLabels: [...shared.values()],
    };
  });
}

/** Ánh xạ node rút gọn từ server sang payload chi tiết mà `onDetail` mong đợi. */
export function mapCompareItemToDetailPayload(
  item: PublicTimelineCompareNodeItem,
): TimelineDetailPayload {
  const event: TimelineEvent = {
    id: item.id,
    dateLabel: item.dateLabel,
    dateNote: item.dateText ?? undefined,
    year: item.year,
    era: item.timelineTitle,
    subEra: item.timelineTitle,
    category: item.topicName ?? DEFAULT_COMPARE_CATEGORY_LABEL,
    categoryCode: DEFAULT_COMPARE_CATEGORY_CODE,
    title: item.title,
    slug: item.primaryArticleSlug,
    summary: item.description ?? '',
    imageUrl: item.imageUrl ?? undefined,
    tags: [],
    tagItems: [],
    relatedArticles: [],
    endYear: item.endYear ?? undefined,
    spanLabel: item.endYear !== null ? item.dateLabel : undefined,
  };
  return {
    event,
    node: {
      id: item.id,
      subEraId: item.timelineId,
      dateLabel: item.dateLabel,
      sortYear: item.year,
      events: [event],
    },
  };
}

export interface CompareScopeOption extends HierarchyTreeOption {
  readonly isRealmSummary?: boolean;
}

function scopeIdOfSub(sub: SubEra): string {
  return (sub.topicId ?? sub.id).trim();
}

function markParentHasChildren(out: HierarchyTreeOption[], parentIds: ReadonlySet<string>): void {
  for (let i = 0; i < out.length; i += 1) {
    if (parentIds.has(out[i].id) && !out[i].hasChildren) {
      out[i] = { ...out[i], hasChildren: true };
    }
  }
}

function resolveSubParentId(
  sub: SubEra,
  scopeId: string,
  eraId: string,
  scopeById: ReadonlyMap<string, string>,
  seenIds: ReadonlySet<string>,
  nodeById: ReadonlyMap<string, CompareScopeOption>,
): string {
  const parentRaw = sub.parentId?.trim() || null;
  if (!parentRaw || parentRaw === sub.id) return eraId;
  const parentScope = scopeById.get(parentRaw);
  if (!parentScope || parentScope === scopeId || !seenIds.has(parentScope)) return eraId;
  const candidate = nodeById.get(parentScope);
  return candidate?.rootId === eraId ? candidate.id : eraId;
}

function appendEraChildren(
  era: Era,
  out: CompareScopeOption[],
  seenIds: Set<string>,
  nodeById: Map<string, CompareScopeOption>,
): void {
  const eraId = era.id.trim();
  if (!eraId || !seenIds.has(eraId)) return;

  const subs = era.tocSubEras && era.tocSubEras.length > 0 ? era.tocSubEras : era.subEras;
  const scopeById = new Map(subs.map((sub) => [sub.id, scopeIdOfSub(sub)]));
  const parentIds = new Set<string>();

  for (const sub of subs) {
    const scopeId = scopeIdOfSub(sub);
    if (!scopeId || seenIds.has(scopeId)) continue;

    const parentId = resolveSubParentId(sub, scopeId, eraId, scopeById, seenIds, nodeById);
    const option: CompareScopeOption = {
      id: scopeId,
      parentId,
      rootId: eraId,
      title: sub.title,
      parentTitle: parentId === eraId ? era.title : undefined,
      subtitle: sub.periodLabel || undefined,
      depth: (nodeById.get(parentId)?.depth ?? 0) + 1,
    };

    seenIds.add(scopeId);
    nodeById.set(scopeId, option);
    parentIds.add(parentId);
    out.push(option);
  }
  markParentHasChildren(out, parentIds);
}

/**
 * Dựng cây chọn phạm vi so sánh từ danh sách realm nhẹ (`realmSummaries`) + `rootEras` đã tải.
 * Realm luôn chọn được ngay cả khi chưa tải node; id realm/giai đoạn được gửi thẳng lên server.
 * Bảo đảm toàn bộ `id` duy nhất trên cả nhánh gốc lẫn nhánh con và không có vòng lặp tự tham chiếu.
 */
export function buildCompareScopeOptions(
  rootEras: readonly Era[],
  realmSummaries: readonly TimelineRealmSummary[] = [],
): CompareScopeOption[] {
  const out: CompareScopeOption[] = [];
  const seenIds = new Set<string>();
  const nodeById = new Map<string, CompareScopeOption>();

  const pushRoot = (
    rawId: string,
    title: string,
    periodLabel: string,
    isRealmSummary: boolean,
  ) => {
    const id = rawId.trim();
    if (!id || seenIds.has(id)) return;
    const option: CompareScopeOption = {
      id,
      parentId: null,
      rootId: id,
      title,
      subtitle: periodLabel || undefined,
      depth: 0,
      ...(isRealmSummary ? { isRealmSummary: true } : {}),
    };
    seenIds.add(id);
    nodeById.set(id, option);
    out.push(option);
  };

  for (const realm of realmSummaries) pushRoot(realm.id, realm.title, realm.periodLabel, true);
  for (const era of rootEras) pushRoot(era.id, era.title, era.periodLabel, false);
  for (const era of rootEras) appendEraChildren(era, out, seenIds, nodeById);
  return out;
}

/**
 * Mặc định chọn 2 nhánh gốc khác nhau; ưu tiên các nhánh thuộc `realmSummaries`
 * hoặc đã có nhánh con trước các dòng thời gian đơn lẻ chưa phân nhóm.
 */
export function resolveDefaultComparePair(
  options: readonly CompareScopeOption[],
): [string, string] {
  const roots = options.filter((opt) => opt.depth === 0);
  const majorRoots = roots.filter((opt) => Boolean(opt.isRealmSummary || opt.hasChildren));
  const otherRoots = roots.filter((opt) => !opt.isRealmSummary && !opt.hasChildren);
  const orderedRoots = [...majorRoots, ...otherRoots];
  if (orderedRoots.length >= 2) return [orderedRoots[0].id, orderedRoots[1].id];
  if (options.length >= 2) return [options[0].id, options[1].id];
  const single = options[0]?.id ?? '';
  return [single, single];
}
