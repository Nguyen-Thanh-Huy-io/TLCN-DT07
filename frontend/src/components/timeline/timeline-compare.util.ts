import type { HierarchyTreeOption } from '@/components/common/hierarchy-tree-picker.util';
import type { PublicPeriodDto } from '@/services/entities/landing.dto';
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
const CHILD_TIMELINE_SUBTITLE = 'Dòng thời gian';
const MIN_MONTH = 1;
const MAX_MONTH = 12;
const MIN_DAY = 1;
const MAX_DAY = 31;

const eraYear = (year: number): string => (year < 0 ? `${Math.abs(year)} TCN` : String(year));

export function formatCompareYearSpan(
  year: number,
  endYear: number | null | undefined,
  includeDuration = false,
): string | null {
  if (endYear === null || endYear === undefined || endYear <= year) return null;
  const range = `${eraYear(year)} – ${eraYear(endYear)}`;
  if (!includeDuration) return range;
  // Không có năm 0: từ 1 TCN tới 1 SCN là 1 năm.
  const years = endYear - year - (year < 0 && endYear > 0 ? 1 : 0);
  return `${range} · ${years} năm`;
}

export function resolveCompareNodeArticleCount(
  item: PublicTimelineCompareNodeItem,
): number {
  return item.articleCount ?? item.articles?.length ?? (item.primaryArticleSlug ? 1 : 0);
}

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
    relatedArticles: item.articles ?? [],
    endYear: item.endYear ?? undefined,
    spanLabel: formatCompareYearSpan(item.year, item.endYear, true) ?? undefined,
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

function appendAlternateTimelineChildren(
  sub: SubEra,
  parentScopeId: string,
  eraId: string,
  out: CompareScopeOption[],
  seenIds: Set<string>,
  nodeById: Map<string, CompareScopeOption>,
  parentIds: Set<string>,
): void {
  const alternates = sub.alternateTimelines;
  if (!alternates || alternates.length < 2) return;

  const parentNode = nodeById.get(parentScopeId);
  for (const alt of alternates) {
    const altId = alt.id.trim();
    if (!altId || altId === parentScopeId || seenIds.has(altId)) continue;
    const altOption: CompareScopeOption = {
      id: altId,
      parentId: parentScopeId,
      rootId: eraId,
      title: alt.title.trim() || parentNode?.title || altId,
      parentTitle: parentNode?.title,
      subtitle: CHILD_TIMELINE_SUBTITLE,
      depth: (parentNode?.depth ?? 0) + 1,
    };
    seenIds.add(altId);
    nodeById.set(altId, altOption);
    parentIds.add(parentScopeId);
    out.push(altOption);
  }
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

    appendAlternateTimelineChildren(sub, scopeId, eraId, out, seenIds, nodeById, parentIds);
  }
  markParentHasChildren(out, parentIds);
}

function orderHierarchyPreOrder(
  items: readonly CompareScopeOption[],
): CompareScopeOption[] {
  const childrenByParent = new Map<string, CompareScopeOption[]>();
  const roots: CompareScopeOption[] = [];

  for (const item of items) {
    if (!item.parentId) {
      roots.push(item);
      continue;
    }
    const list = childrenByParent.get(item.parentId);
    if (list) {
      list.push(item);
    } else {
      childrenByParent.set(item.parentId, [item]);
    }
  }

  const ordered: CompareScopeOption[] = [];
  const visited = new Set<string>();
  const visit = (node: CompareScopeOption) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);
    ordered.push(node);
    const children = childrenByParent.get(node.id);
    if (!children) return;
    for (const child of children) {
      visit(child);
    }
  };

  for (const root of roots) visit(root);
  for (const item of items) visit(item);
  return ordered;
}

/**
 * Dựng cây chọn phạm vi so sánh từ danh sách realm nhẹ (`realmSummaries`) + `rootEras` đã tải.
 * Realm luôn chọn được ngay cả khi chưa tải node; id realm/giai đoạn được gửi thẳng lên server.
 * Bảo đảm toàn bộ `id` duy nhất trên cả nhánh gốc lẫn nhánh con, không có vòng lặp tự tham chiếu,
 * và sắp xếp theo thứ tự cây (pre-order DFS) để nhánh con luôn nằm ngay dưới nhánh cha.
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

  for (const realm of realmSummaries) {
    pushRoot(realm.topicId ?? realm.id, realm.title, realm.periodLabel, true);
  }
  for (const era of rootEras) {
    pushRoot(era.topicId ?? era.id, era.title, era.periodLabel, false);
  }
  for (const era of rootEras) {
    appendEraChildren({ ...era, id: era.topicId ?? era.id }, out, seenIds, nodeById);
  }
  return orderHierarchyPreOrder(out);
}

interface PeriodTreeContext {
  readonly childrenByParent: ReadonlyMap<string, PublicPeriodDto[]>;
  readonly realTimelinesByTopicId: ReadonlyMap<string, PublicPeriodDto[]>;
  readonly out: CompareScopeOption[];
  readonly seenIds: Set<string>;
  readonly nodeById: Map<string, CompareScopeOption>;
  readonly parentIds: Set<string>;
  readonly visitedPeriods: Set<string>;
  readonly rootId: string;
}

function groupRealTimelinesByTopicId(
  periods: readonly PublicPeriodDto[],
): Map<string, PublicPeriodDto[]> {
  const byTopicId = new Map<string, PublicPeriodDto[]>();
  const seenPeriodIds = new Set<string>();

  for (const period of periods) {
    if (period.isVirtualTopic) continue;
    const topicId = period.topicId?.trim();
    const periodId = period.id.trim();
    if (!topicId || !periodId || seenPeriodIds.has(periodId)) continue;
    seenPeriodIds.add(periodId);

    const list = byTopicId.get(topicId);
    if (list) {
      list.push(period);
    } else {
      byTopicId.set(topicId, [period]);
    }
  }
  return byTopicId;
}

function appendTopicChildTimelines(
  ctx: PeriodTreeContext,
  topicScopeId: string,
): void {
  const timelines = ctx.realTimelinesByTopicId.get(topicScopeId);
  if (!timelines || timelines.length < 2) return;

  const topicNode = ctx.nodeById.get(topicScopeId);
  for (const tl of timelines) {
    const tlId = tl.id.trim();
    if (!tlId || tlId === topicScopeId || ctx.seenIds.has(tlId)) continue;

    const option: CompareScopeOption = {
      id: tlId,
      parentId: topicScopeId,
      rootId: ctx.rootId,
      title: tl.name.trim() || topicNode?.title || tlId,
      parentTitle: topicNode?.title,
      subtitle: CHILD_TIMELINE_SUBTITLE,
      depth: (topicNode?.depth ?? 0) + 1,
    };

    ctx.seenIds.add(tlId);
    ctx.nodeById.set(tlId, option);
    ctx.parentIds.add(topicScopeId);
    ctx.out.push(option);
  }
}

function appendPeriodDescendants(
  ctx: PeriodTreeContext,
  currentPeriodId: string,
  parentScopeId: string,
): void {
  const children = ctx.childrenByParent.get(currentPeriodId);
  if (!children) return;

  for (const child of children) {
    if (ctx.visitedPeriods.has(child.id)) continue;
    ctx.visitedPeriods.add(child.id);

    const scopeId = (child.topicId ?? child.id).trim();
    if (!scopeId || ctx.seenIds.has(scopeId)) {
      appendPeriodDescendants(ctx, child.id, parentScopeId);
      continue;
    }

    const parentNode = ctx.nodeById.get(parentScopeId);
    const option: CompareScopeOption = {
      id: scopeId,
      parentId: parentScopeId,
      rootId: ctx.rootId,
      title: child.topicName?.trim() || child.name,
      parentTitle: parentNode?.title,
      subtitle: child.timeLabel || undefined,
      depth: (parentNode?.depth ?? 0) + 1,
    };

    ctx.seenIds.add(scopeId);
    ctx.nodeById.set(scopeId, option);
    ctx.parentIds.add(parentScopeId);
    ctx.out.push(option);

    appendTopicChildTimelines(ctx, scopeId);
    appendPeriodDescendants(ctx, child.id, scopeId);
  }
}

function groupPeriodsByParent(
  periods: readonly PublicPeriodDto[],
): Map<string, PublicPeriodDto[]> {
  const childrenByParent = new Map<string, PublicPeriodDto[]>();
  for (const period of periods) {
    const parentId = period.parentId?.trim();
    if (!parentId || parentId === period.id) continue;
    const list = childrenByParent.get(parentId);
    if (list) {
      list.push(period);
    } else {
      childrenByParent.set(parentId, [period]);
    }
  }
  return childrenByParent;
}

/**
 * Dựng cây chọn phạm vi so sánh đầy đủ cho mọi nhánh gốc từ `summaryPeriods` nhẹ (không cần tải node sự kiện).
 * Bảo đảm mọi nhánh (`Việt Nam`, `Thế giới`, `Địa phương`) đều có mũi tên xổ xuống ngay từ lần mở đầu tiên,
 * ID duy nhất, chống chu trình và sắp xếp đúng thứ tự pre-order DFS.
 */
export function buildCompareScopeOptionsFromPeriods(
  periods: readonly PublicPeriodDto[],
  realmSummaries: readonly TimelineRealmSummary[],
): CompareScopeOption[] {
  const out: CompareScopeOption[] = [];
  const seenIds = new Set<string>();
  const nodeById = new Map<string, CompareScopeOption>();
  const parentIds = new Set<string>();
  const visitedPeriods = new Set<string>();
  const childrenByParent = groupPeriodsByParent(periods);
  const realTimelinesByTopicId = groupRealTimelinesByTopicId(periods);

  for (const realm of realmSummaries) {
    const rootScopeId = (realm.topicId ?? realm.id).trim();
    if (!rootScopeId || seenIds.has(rootScopeId)) continue;
    const option: CompareScopeOption = {
      id: rootScopeId,
      parentId: null,
      rootId: rootScopeId,
      title: realm.title,
      subtitle: realm.periodLabel || undefined,
      depth: 0,
      isRealmSummary: true,
    };
    seenIds.add(rootScopeId);
    nodeById.set(rootScopeId, option);
    out.push(option);
  }

  for (const realm of realmSummaries) {
    const rootScopeId = (realm.topicId ?? realm.id).trim();
    if (!rootScopeId || !nodeById.has(rootScopeId)) continue;
    const ctx: PeriodTreeContext = {
      childrenByParent,
      realTimelinesByTopicId,
      out,
      seenIds,
      nodeById,
      parentIds,
      visitedPeriods,
      rootId: rootScopeId,
    };
    appendTopicChildTimelines(ctx, rootScopeId);
    const realmTopicKey = realm.topicId?.trim();
    const siblingRootIds = periods
      .filter(
        (period) =>
          !period.parentId &&
          (period.id === realm.id || (realmTopicKey && period.topicId?.trim() === realmTopicKey)),
      )
      .map((period) => period.id);
    const traversalRootIds = siblingRootIds.length > 0 ? siblingRootIds : [realm.id];
    for (const startPeriodId of traversalRootIds) {
      if (visitedPeriods.has(startPeriodId)) continue;
      visitedPeriods.add(startPeriodId);
      appendPeriodDescendants(ctx, startPeriodId, rootScopeId);
    }
  }

  markParentHasChildren(out, parentIds);
  return orderHierarchyPreOrder(out);
}

/**
 * Mặc định chọn 2 nhánh gốc khác nhau; ưu tiên các nhánh thuộc `realmSummaries`
 * hoặc đã có nhánh con trước các dòng thời gian đơn lẻ chưa phân nhóm.
 */
export function resolveCompareOptionAncestorPath(
  id: string,
  optionById: ReadonlyMap<string, CompareScopeOption>,
): string | null {
  const current = optionById.get(id);
  if (!current?.parentId) return null;

  const ancestors: string[] = [];
  const visited = new Set<string>([id]);
  let parentId: string | null = current.parentId;
  while (parentId && !visited.has(parentId)) {
    visited.add(parentId);
    const parent = optionById.get(parentId);
    if (!parent) break;
    ancestors.push(parent.title);
    parentId = parent.parentId;
  }

  if (ancestors.length === 0) return null;
  const ordered = ancestors.reverse();
  if (ordered.length > 2) {
    return `${ordered[0]} › … › ${ordered[ordered.length - 1]}`;
  }
  return ordered.join(' › ');
}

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
