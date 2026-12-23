import { compactPeriod } from './TimelineChrome';
import type { Era, SubEra, TimeNode, TimelineEvent } from './sk-adapter';

export enum TimelineViewMode {
  VERTICAL = 'VERTICAL',
  HORIZONTAL = 'HORIZONTAL',
  COMPARE = 'COMPARE',
  TREE = 'TREE',
}

export enum TimelineTreeNodeKind {
  ROOT_ERA = 'ROOT_ERA',
  BRANCH = 'BRANCH',
  LEAF_STAGE = 'LEAF_STAGE',
}

export enum EditorialStageKind {
  BRANCH_CARDS = 'BRANCH_CARDS',
  MILESTONE_CARDS = 'MILESTONE_CARDS',
}

export const TIMELINE_EDITORIAL_CONSTANTS = {
  ROOT_SCOPE_ALL: 'ALL',
  ERA_ID_PREFIX: 'era:',
  SUB_ID_PREFIX: 'sub:',
  MAX_CARD_PREVIEW_MILESTONES: 2,
  MAX_RIBBON_TICKS: 14,
} as const;

export interface TimelineTreeBreadcrumbItem {
  readonly id: string;
  readonly title: string;
}

export interface TimelineTreeNode {
  readonly id: string;
  readonly rawId: string;
  readonly topicIds: readonly string[];
  readonly slug: string;
  readonly kind: TimelineTreeNodeKind;
  readonly depth: number;
  readonly chronologicalIndex: number;
  readonly title: string;
  readonly periodLabel: string;
  readonly summary: string;
  readonly minYear: number | null;
  readonly maxYear: number | null;
  readonly coverImageUrl: string | null;
  readonly directArticleCount: number;
  readonly totalArticleCount: number;
  readonly directTimeNodes: readonly TimeNode[];
  readonly aggregatedTimeNodes: readonly TimeNode[];
  readonly matchedEventCount: number;
  readonly densityRatio: number;
  readonly descendantBranchCount: number;
  readonly children: readonly TimelineTreeNode[];
  readonly breadcrumb: readonly TimelineTreeBreadcrumbItem[];
}

export interface EditorialMilestoneCardItem {
  readonly id: string;
  readonly timeNode: TimeNode;
  readonly event: TimelineEvent;
  readonly chronologicalIndex: number;
  readonly ribbonLabel: string;
}

export interface EditorialStageState {
  readonly kind: EditorialStageKind;
  readonly activeParent: TimelineTreeNode | null;
  readonly breadcrumb: readonly TimelineTreeBreadcrumbItem[];
  readonly branchCards: readonly TimelineTreeNode[];
  readonly milestoneCards: readonly EditorialMilestoneCardItem[];
}

export function formatTreeYear(year: number): string {
  return year < 0 ? `${Math.abs(year).toLocaleString('vi-VN')} TCN` : String(year);
}

export function formatTreeYearSpan(minYear: number | null, maxYear: number | null): string {
  if (minYear === null || maxYear === null) return '';
  if (minYear === maxYear) return formatTreeYear(minYear);
  return `${formatTreeYear(minYear)} – ${formatTreeYear(maxYear)}`;
}

function dedupeAndSortTimeNodes(nodes: readonly TimeNode[]): TimeNode[] {
  const seen = new Set<string>();
  const unique: TimeNode[] = [];
  for (const node of nodes) {
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    unique.push(node);
  }
  return unique.sort((a, b) => a.sortYear - b.sortYear);
}

function resolveYearBounds(nodes: readonly TimeNode[]): {
  minYear: number | null;
  maxYear: number | null;
} {
  if (nodes.length === 0) return { minYear: null, maxYear: null };
  let minYear = nodes[0].sortYear;
  let maxYear = nodes[0].sortYear;
  for (const node of nodes) {
    if (node.sortYear < minYear) minYear = node.sortYear;
    if (node.sortYear > maxYear) maxYear = node.sortYear;
  }
  return { minYear, maxYear };
}

function resolveFirstCoverImage(nodes: readonly TimeNode[]): string | null {
  for (const tn of nodes) {
    for (const ev of tn.events) {
      if (ev.imageUrl?.trim()) return ev.imageUrl;
    }
  }
  return null;
}

function countEventsInNodes(nodes: readonly TimeNode[]): number {
  let total = 0;
  for (const node of nodes) total += node.events.length;
  return total;
}

function applySiblingDensity(nodes: TimelineTreeNode[]): TimelineTreeNode[] {
  const maxWeight = nodes.reduce(
    (max, item) => Math.max(max, item.totalArticleCount, item.matchedEventCount),
    1,
  );
  return nodes.map((item, idx) => ({
    ...item,
    chronologicalIndex: idx + 1,
    densityRatio: Math.max(
      0.08,
      Math.min(1, Math.max(item.totalArticleCount, item.matchedEventCount) / maxWeight),
    ),
  }));
}

interface RawSubBranchContext {
  readonly allSubs: readonly SubEra[];
  readonly activeSubById: ReadonlyMap<string, SubEra>;
  readonly allSubIds: ReadonlySet<string>;
  readonly eraId: string;
}

function buildSubTreeBranch(
  ctx: RawSubBranchContext,
  parentId: string,
  depth: number,
  ancestors: readonly TimelineTreeBreadcrumbItem[],
  visited: Set<string>,
): TimelineTreeNode[] {
  const direct = ctx.allSubs.filter((sub) => {
    if (visited.has(sub.id)) return false;
    if (sub.parentId === parentId) return true;
    return (
      parentId === ctx.eraId &&
      (!sub.parentId || !ctx.allSubIds.has(sub.parentId)) &&
      sub.id !== ctx.eraId
    );
  });

  const built: TimelineTreeNode[] = [];
  for (const sub of direct) {
    visited.add(sub.id);
    const nodeId = `${TIMELINE_EDITORIAL_CONSTANTS.SUB_ID_PREFIX}${sub.id}`;
    const nextBreadcrumb: TimelineTreeBreadcrumbItem[] = [
      ...ancestors,
      { id: nodeId, title: sub.title },
    ];
    const children = buildSubTreeBranch(ctx, sub.id, depth + 1, nextBreadcrumb, visited);

    const activeSub = ctx.activeSubById.get(sub.id);
    const directTimeNodes = activeSub?.timeNodes ?? [];
    const aggregatedTimeNodes = dedupeAndSortTimeNodes([
      ...directTimeNodes,
      ...children.flatMap((c) => c.aggregatedTimeNodes),
    ]);

    if (aggregatedTimeNodes.length === 0 && children.length === 0) {
      continue;
    }

    const { minYear, maxYear } = resolveYearBounds(aggregatedTimeNodes);
    const directArticleCount = Math.max(
      activeSub?.totalItemCount ?? sub.totalItemCount ?? 0,
      countEventsInNodes(directTimeNodes),
    );
    const childArticlesSum = children.reduce((sum, c) => sum + c.totalArticleCount, 0);
    const totalArticleCount = Math.max(directArticleCount, childArticlesSum);
    const rawPeriodLabel = sub.periodLabel ? compactPeriod(sub.periodLabel) : '';
    const periodLabel = rawPeriodLabel || formatTreeYearSpan(minYear, maxYear);
    const descendantBranchCount =
      children.length + children.reduce((sum, c) => sum + c.descendantBranchCount, 0);
    const topicIds = Array.from(
      new Set([
        ...(sub.topicId ? [sub.topicId] : []),
        ...children.flatMap((c) => c.topicIds),
      ]),
    );

    built.push({
      id: nodeId,
      rawId: sub.id,
      topicIds,
      slug: sub.slug,
      kind: children.length > 0 ? TimelineTreeNodeKind.BRANCH : TimelineTreeNodeKind.LEAF_STAGE,
      depth,
      chronologicalIndex: 0,
      title: sub.title,
      periodLabel,
      summary: sub.summary,
      minYear,
      maxYear,
      coverImageUrl: resolveFirstCoverImage(aggregatedTimeNodes),
      directArticleCount,
      totalArticleCount,
      directTimeNodes,
      aggregatedTimeNodes,
      matchedEventCount: countEventsInNodes(aggregatedTimeNodes),
      densityRatio: 1,
      descendantBranchCount,
      children,
      breadcrumb: nextBreadcrumb,
    });
  }

  return applySiblingDensity(built);
}

/**
 * Dựng rừng cây N-cấp hoàn toàn động từ mảng `Era[]` đã lọc (không hardcode tên nhánh hay số cấp).
 */
export function buildTimelineTreeForest(
  eras: readonly Era[],
  rootScopeId: string = TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL,
): TimelineTreeNode[] {
  const scopedEras =
    rootScopeId === TIMELINE_EDITORIAL_CONSTANTS.ROOT_SCOPE_ALL
      ? eras
      : eras.filter((era) => `${TIMELINE_EDITORIAL_CONSTANTS.ERA_ID_PREFIX}${era.id}` === rootScopeId);

  const builtRoots: TimelineTreeNode[] = [];
  for (const era of scopedEras) {
    const nodeId = `${TIMELINE_EDITORIAL_CONSTANTS.ERA_ID_PREFIX}${era.id}`;
    const sourceSubs = era.tocSubEras && era.tocSubEras.length > 0 ? era.tocSubEras : era.subEras;
    const activeSubById = new Map(era.subEras.map((s) => [s.id, s]));
    const allSubIds = new Set(sourceSubs.map((s) => s.id));
    const rootBreadcrumb: TimelineTreeBreadcrumbItem[] = [{ id: nodeId, title: era.title }];

    const children = buildSubTreeBranch(
      { allSubs: sourceSubs, activeSubById, allSubIds, eraId: era.id },
      era.id,
      1,
      rootBreadcrumb,
      new Set<string>(),
    );

    const directRootSub = activeSubById.get(era.id);
    const directTimeNodes = directRootSub?.timeNodes ?? [];
    const aggregatedTimeNodes = dedupeAndSortTimeNodes([
      ...directTimeNodes,
      ...children.flatMap((c) => c.aggregatedTimeNodes),
      ...era.subEras.flatMap((s) => s.timeNodes),
    ]);

    if (aggregatedTimeNodes.length === 0 && children.length === 0) {
      continue;
    }

    const { minYear, maxYear } = resolveYearBounds(aggregatedTimeNodes);
    const childrenArticles = children.reduce((sum, c) => sum + c.totalArticleCount, 0);
    const directArticleCount = Math.max(
      directRootSub?.totalItemCount ?? 0,
      countEventsInNodes(directTimeNodes),
    );
    const totalArticleCount = Math.max(
      childrenArticles,
      directArticleCount,
      era.subEras.reduce((sum, s) => sum + (s.totalItemCount ?? 0), 0),
    );
    const rawPeriod = era.periodLabel ? compactPeriod(era.periodLabel) : '';
    const periodLabel = rawPeriod || formatTreeYearSpan(minYear, maxYear);
    const descendantBranchCount =
      children.length + children.reduce((sum, c) => sum + c.descendantBranchCount, 0);
    const topicIds = Array.from(
      new Set([
        ...(directRootSub?.topicId ? [directRootSub.topicId] : []),
        ...children.flatMap((c) => c.topicIds),
      ]),
    );

    builtRoots.push({
      id: nodeId,
      rawId: era.id,
      topicIds,
      slug: era.slug,
      kind: TimelineTreeNodeKind.ROOT_ERA,
      depth: 0,
      chronologicalIndex: 0,
      title: era.title,
      periodLabel,
      summary: era.overview,
      minYear,
      maxYear,
      coverImageUrl: resolveFirstCoverImage(aggregatedTimeNodes),
      directArticleCount,
      totalArticleCount,
      directTimeNodes,
      aggregatedTimeNodes,
      matchedEventCount: countEventsInNodes(aggregatedTimeNodes),
      densityRatio: 1,
      descendantBranchCount,
      children,
      breadcrumb: rootBreadcrumb,
    });
  }

  return applySiblingDensity(builtRoots);
}

export function indexTimelineTreeNodes(
  forest: readonly TimelineTreeNode[],
): Map<string, TimelineTreeNode> {
  const map = new Map<string, TimelineTreeNode>();
  const walk = (items: readonly TimelineTreeNode[]) => {
    for (const item of items) {
      map.set(item.id, item);
      if (item.children.length > 0) walk(item.children);
    }
  };
  walk(forest);
  return map;
}

export function flattenMilestones(timeNodes: readonly TimeNode[]): EditorialMilestoneCardItem[] {
  const items: EditorialMilestoneCardItem[] = [];
  let idx = 0;
  for (const tn of timeNodes) {
    for (const ev of tn.events) {
      idx += 1;
      items.push({
        id: `${tn.id}:${ev.id}`,
        timeNode: tn,
        event: ev,
        chronologicalIndex: idx,
        ribbonLabel: formatTreeYear(tn.sortYear),
      });
    }
  }
  return items;
}

function unwrapSingleChainNode(start: TimelineTreeNode): TimelineTreeNode {
  let cursor = start;
  while (cursor.children.length === 1) {
    cursor = cursor.children[0];
  }
  return cursor;
}

function buildStageFromNode(target: TimelineTreeNode): EditorialStageState {
  const resolved = unwrapSingleChainNode(target);
  if (resolved.children.length > 0) {
    return {
      kind: EditorialStageKind.BRANCH_CARDS,
      activeParent: resolved,
      breadcrumb: resolved.breadcrumb,
      branchCards: resolved.children,
      milestoneCards: [],
    };
  }
  return {
    kind: EditorialStageKind.MILESTONE_CARDS,
    activeParent: resolved,
    breadcrumb: resolved.breadcrumb,
    branchCards: [],
    milestoneCards: flattenMilestones(resolved.aggregatedTimeNodes),
  };
}

/**
 * Strategy quyết định dải thẻ Historical Editorial ở cấp hiện tại (khoan sâu N-cấp):
 * - Khi khoan vào 1 node: tự mở qua các nút trung gian chỉ có 1 nhánh con (vd. khi lọc từ Mục lục)
 *   để người dùng thấy ngay danh sách nhánh con hoặc toàn bộ Mốc sự kiện của giai đoạn đích.
 * - Khi chưa khoan sâu (`focusedNodeId === null`): bung sẵn các nhánh con trực tiếp của Topic gốc đang chọn;
 *   nếu phạm vi lọc chỉ còn đúng 1 nhánh duy nhất thì tự mở thẳng tới cấp có nội dung thực.
 */
export function resolveEditorialStage(
  forest: readonly TimelineTreeNode[],
  nodeIndex: ReadonlyMap<string, TimelineTreeNode>,
  focusedNodeId: string | null,
): EditorialStageState {
  if (focusedNodeId) {
    const target = nodeIndex.get(focusedNodeId);
    if (target) {
      return buildStageFromNode(target);
    }
  }

  // Mặc định (cấp mở đầu): mở sẵn các giai đoạn con trực tiếp của những Topic gốc trong phạm vi
  const initialCards: TimelineTreeNode[] = [];
  for (const root of forest) {
    if (root.children.length > 0) {
      initialCards.push(...root.children);
    } else {
      initialCards.push(root);
    }
  }

  // Khi lọc từ Mục lục / tìm kiếm chỉ còn duy nhất 1 nhánh -> tự mở thẳng tới con hoặc mốc sự kiện
  if (initialCards.length === 1) {
    return buildStageFromNode(initialCards[0]);
  }

  const singleRoot = forest.length === 1 ? forest[0] : null;
  return {
    kind: EditorialStageKind.BRANCH_CARDS,
    activeParent: singleRoot,
    breadcrumb: singleRoot ? singleRoot.breadcrumb : [],
    branchCards: applySiblingDensity(initialCards),
    milestoneCards: [],
  };
}

/**
 * Trích tối đa N ảnh tư liệu khác nhau từ các mốc bên trong 1 nhánh để đóng khung tạp chí.
 */
export function resolvePreviewEventsForBranch(
  node: TimelineTreeNode,
  limit: number = TIMELINE_EDITORIAL_CONSTANTS.MAX_CARD_PREVIEW_MILESTONES,
): readonly TimelineEvent[] {
  const picked: TimelineEvent[] = [];
  for (const tn of node.aggregatedTimeNodes) {
    for (const ev of tn.events) {
      picked.push(ev);
      if (picked.length >= limit) return picked;
    }
  }
  return picked;
}

/**
 * Tạo nhãn mốc ngắn cho cấp Nhánh/Giai đoạn (theo đúng thứ tự Mục lục CMS, tránh nhảy ngược năm).
 * Cắt gọn theo ranh giới từ để không gãy chữ tiếng Việt và không hardcode bất kỳ tên thời kỳ nào.
 */
export function shortEditorialBranchTickLabel(
  title: string,
  chronologicalIndex: number,
  maxTitleChars = 16,
): string {
  const prefix = String(chronologicalIndex).padStart(2, '0');
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return prefix;

  let compact = '';
  for (const word of words) {
    const candidate = compact ? `${compact} ${word}` : word;
    if (candidate.length > maxTitleChars && compact) {
      return `${prefix} · ${compact}…`;
    }
    compact = candidate;
  }
  return `${prefix} · ${compact}`;
}
