import type { ContentStatus } from '@/constants/enums';
import type { TimelineItem } from '@/services/entities/topic.service';
import type { TopicItem } from '@/types/models';

export enum TimelineStatusFilter {
  ALL = 'ALL',
  PUBLISHED = 'PUBLISHED',
  PENDING_REVIEW = 'PENDING_REVIEW',
  DRAFT = 'DRAFT',
  ARCHIVED = 'ARCHIVED',
  EMPTY_NODES = 'EMPTY_NODES',
}

export enum TimelineRowKind {
  NODE = 'NODE',
  EXTRA_TIMELINE = 'EXTRA_TIMELINE',
}

export const UNCATEGORIZED_TIMELINE_GROUP_ID = '__uncategorized__';
const UNCATEGORIZED_LABEL = 'Chưa gắn chủ đề';

export interface TimelineTreeNode {
  readonly id: string;
  readonly topicId: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly displayOrder: number;
  readonly depth: number;
  readonly isUncategorized: boolean;
  readonly primaryTimeline: TimelineItem | null;
  readonly extraTimelines: readonly TimelineItem[];
  readonly children: readonly TimelineTreeNode[];
  readonly totalTimelines: number;
  readonly totalNodes: number;
  readonly hasCollapsibleChildren: boolean;
}

export interface TimelineVisibleRow {
  readonly key: string;
  readonly rowKind: TimelineRowKind;
  readonly nodeId: string;
  readonly topicId: string | null;
  readonly depth: number;
  readonly title: string;
  readonly description: string | null;
  readonly displayOrder: number;
  readonly parentName: string | null;
  readonly showParentBadge: boolean;
  readonly timeline: TimelineItem | null;
  readonly isCollapsible: boolean;
  readonly isCollapsed: boolean;
  readonly childCount: number;
  readonly totalTimelines: number;
  readonly nodeCount: number;
  readonly isUncategorized: boolean;
}

interface IndexedTopicMeta {
  readonly topic: TopicItem;
  readonly ancestors: readonly TopicItem[];
}

function normalizeLabel(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function sortTopics(list: readonly TopicItem[]): TopicItem[] {
  return [...list].sort(
    (a, b) =>
      (a.displayOrder ?? 0) - (b.displayOrder ?? 0) ||
      a.name.localeCompare(b.name, 'vi'),
  );
}

function sortTimelines(list: readonly TimelineItem[]): TimelineItem[] {
  return [...list].sort(
    (a, b) =>
      a.displayOrder - b.displayOrder ||
      a.title.localeCompare(b.title, 'vi'),
  );
}

function indexTopicTree(topicTree: readonly TopicItem[]): Map<string, IndexedTopicMeta> {
  const index = new Map<string, IndexedTopicMeta>();
  const visit = (node: TopicItem, ancestors: readonly TopicItem[]) => {
    index.set(node.id, { topic: node, ancestors });
    for (const child of sortTopics(node.children ?? [])) {
      visit(child, [...ancestors, node]);
    }
  };
  for (const root of sortTopics(topicTree)) {
    visit(root, []);
  }
  return index;
}

function matchesStatusFilter(
  timeline: TimelineItem,
  filter: TimelineStatusFilter,
): boolean {
  if (filter === TimelineStatusFilter.ALL) return true;
  if (filter === TimelineStatusFilter.EMPTY_NODES) {
    return (timeline._count?.nodes ?? 0) === 0;
  }
  return timeline.status === (filter as unknown as ContentStatus | string);
}

/**
 * Lọc danh sách dòng thời gian theo trạng thái, số mốc rỗng và từ khóa
 * (khớp tiêu đề, mô tả, tên chủ đề trực tiếp và tên bất kỳ thời kỳ tổ tiên nào).
 */
export function filterTimelines(
  timelines: readonly TimelineItem[],
  topicTree: readonly TopicItem[],
  search: string,
  statusFilter: TimelineStatusFilter,
): TimelineItem[] {
  const query = search.trim().toLowerCase();
  const topicIndex = indexTopicTree(topicTree);

  return timelines.filter((t) => {
    if (!matchesStatusFilter(t, statusFilter)) return false;
    if (!query) return true;

    const topicId = t.topicId ?? t.topic?.id ?? null;
    const meta = topicId ? topicIndex.get(topicId) : undefined;
    const topicNames = [
      meta?.topic.name ?? t.topic?.name ?? '',
      ...(meta?.ancestors.map((a) => a.name) ?? []),
    ];

    return (
      t.title.toLowerCase().includes(query) ||
      (t.description ?? '').toLowerCase().includes(query) ||
      topicNames.some((name) => name.toLowerCase().includes(query))
    );
  });
}

function splitTopicTimelines(
  topic: TopicItem,
  depth: number,
  directTimelines: readonly TimelineItem[],
  hasChildTopics: boolean,
): {
  primaryTimeline: TimelineItem | null;
  extraTimelines: TimelineItem[];
} {
  if (directTimelines.length === 0) {
    return { primaryTimeline: null, extraTimelines: [] };
  }

  // Nếu có 1 timeline trùng tên Topic (ở mọi tầng) hoặc nhánh con lá có duy nhất 1 timeline,
  // gộp thẳng lên hàng của node để không sinh dòng con lặp tên thừa.
  if (directTimelines.length === 1) {
    const single = directTimelines[0];
    const sameName =
      normalizeLabel(single.title) === normalizeLabel(topic.name);
    if (sameName || (depth > 0 && !hasChildTopics)) {
      return { primaryTimeline: single, extraTimelines: [] };
    }
  }

  const matchingIndex = directTimelines.findIndex(
    (tl) => normalizeLabel(tl.title) === normalizeLabel(topic.name),
  );
  if (matchingIndex >= 0) {
    return {
      primaryTimeline: directTimelines[matchingIndex],
      extraTimelines: directTimelines.filter((_, idx) => idx !== matchingIndex),
    };
  }

  return { primaryTimeline: null, extraTimelines: [...directTimelines] };
}

function collectTimelinesByTopic(
  timelines: readonly TimelineItem[],
  topicIndex: Map<string, IndexedTopicMeta>,
): {
  byTopic: Map<string, TimelineItem[]>;
  uncategorized: TimelineItem[];
} {
  const byTopic = new Map<string, TimelineItem[]>();
  const uncategorized: TimelineItem[] = [];

  for (const timeline of timelines) {
    const topicId = timeline.topicId ?? timeline.topic?.id ?? null;
    if (topicId && topicIndex.has(topicId)) {
      const list = byTopic.get(topicId);
      if (list) list.push(timeline);
      else byTopic.set(topicId, [timeline]);
    } else {
      uncategorized.push(timeline);
    }
  }

  for (const [id, list] of byTopic.entries()) {
    byTopic.set(id, sortTimelines(list));
  }

  return { byTopic, uncategorized: sortTimelines(uncategorized) };
}

function buildTopicTreeNode(
  topic: TopicItem,
  depth: number,
  byTopic: Map<string, TimelineItem[]>,
): TimelineTreeNode | null {
  const childNodes = sortTopics(topic.children ?? [])
    .map((child) => buildTopicTreeNode(child, depth + 1, byTopic))
    .filter((node): node is TimelineTreeNode => node !== null);

  const directTimelines = byTopic.get(topic.id) ?? [];
  if (childNodes.length === 0 && directTimelines.length === 0) {
    return null;
  }

  const { primaryTimeline, extraTimelines } = splitTopicTimelines(
    topic,
    depth,
    directTimelines,
    childNodes.length > 0,
  );

  const directNodeCount = directTimelines.reduce(
    (sum, t) => sum + (t._count?.nodes ?? 0),
    0,
  );
  const childTimelineCount = childNodes.reduce(
    (sum, c) => sum + c.totalTimelines,
    0,
  );
  const childNodeCount = childNodes.reduce((sum, c) => sum + c.totalNodes, 0);

  return {
    id: topic.id,
    topicId: topic.id,
    name: topic.name,
    description: topic.description ?? null,
    displayOrder: topic.displayOrder ?? Number.MAX_SAFE_INTEGER,
    depth,
    isUncategorized: false,
    primaryTimeline,
    extraTimelines,
    children: childNodes,
    totalTimelines: directTimelines.length + childTimelineCount,
    totalNodes: directNodeCount + childNodeCount,
    hasCollapsibleChildren: childNodes.length > 0 || extraTimelines.length > 0,
  };
}

/**
 * Dựng cây dòng thời gian N tầng theo cây Chủ đề / Thời kỳ lịch sử,
 * hỗ trợ thu/mở độc lập ở cả nhánh gốc và các nhánh con trung gian.
 */
export function buildTimelineTree(
  timelines: readonly TimelineItem[],
  topicTree: readonly TopicItem[],
): TimelineTreeNode[] {
  const topicIndex = indexTopicTree(topicTree);
  const { byTopic, uncategorized } = collectTimelinesByTopic(
    timelines,
    topicIndex,
  );

  const roots = sortTopics(topicTree)
    .map((root) => buildTopicTreeNode(root, 0, byTopic))
    .filter((node): node is TimelineTreeNode => node !== null);

  if (uncategorized.length > 0) {
    roots.push({
      id: UNCATEGORIZED_TIMELINE_GROUP_ID,
      topicId: null,
      name: UNCATEGORIZED_LABEL,
      description:
        'Các dòng thời gian chưa liên kết vào cây Chủ đề / Thời kỳ lịch sử.',
      displayOrder: Number.MAX_SAFE_INTEGER,
      depth: 0,
      isUncategorized: true,
      primaryTimeline: null,
      extraTimelines: uncategorized,
      children: [],
      totalTimelines: uncategorized.length,
      totalNodes: uncategorized.reduce(
        (sum, t) => sum + (t._count?.nodes ?? 0),
        0,
      ),
      hasCollapsibleChildren: true,
    });
  }

  return roots;
}

/** Thu thập ID của mọi nhánh (gốc và nhánh con) có thể thu/mở. */
export function collectCollapsibleNodeIds(
  nodes: readonly TimelineTreeNode[],
): string[] {
  const ids: string[] = [];
  const visit = (list: readonly TimelineTreeNode[]) => {
    for (const node of list) {
      if (node.hasCollapsibleChildren) ids.push(node.id);
      if (node.children.length > 0) visit(node.children);
    }
  };
  visit(nodes);
  return ids;
}

function buildNodeRow(
  node: TimelineTreeNode,
  isCollapsed: boolean,
): TimelineVisibleRow {
  const tl = node.primaryTimeline;
  const title = tl ? tl.title : node.name;
  const showParentBadge = Boolean(
    tl && normalizeLabel(tl.title) !== normalizeLabel(node.name),
  );
  return {
    key: `node:${node.id}`,
    rowKind: TimelineRowKind.NODE,
    nodeId: node.id,
    topicId: node.topicId,
    depth: node.depth,
    title,
    description: tl?.description ?? node.description ?? null,
    displayOrder: tl ? tl.displayOrder : node.displayOrder,
    parentName: node.name,
    showParentBadge,
    timeline: tl,
    isCollapsible: node.hasCollapsibleChildren,
    isCollapsed,
    childCount: node.children.length + node.extraTimelines.length,
    totalTimelines: node.totalTimelines,
    nodeCount: node.hasCollapsibleChildren
      ? node.totalNodes
      : tl?._count?.nodes ?? node.totalNodes,
    isUncategorized: node.isUncategorized,
  };
}

function buildExtraTimelineRow(
  node: TimelineTreeNode,
  tl: TimelineItem,
): TimelineVisibleRow {
  return {
    key: `tl:${tl.id}`,
    rowKind: TimelineRowKind.EXTRA_TIMELINE,
    nodeId: node.id,
    topicId: node.topicId,
    depth: node.depth + 1,
    title: tl.title,
    description: tl.description ?? null,
    displayOrder: tl.displayOrder,
    parentName: node.isUncategorized ? null : node.name,
    showParentBadge: false,
    timeline: tl,
    isCollapsible: false,
    isCollapsed: false,
    childCount: 0,
    totalTimelines: 1,
    nodeCount: tl._count?.nodes ?? 0,
    isUncategorized: node.isUncategorized,
  };
}

/** Làm phẳng cây dòng thời gian theo trạng thái thu/mở của từng nhánh (kể cả nhánh con). */
export function flattenTimelineTree(
  nodes: readonly TimelineTreeNode[],
  collapsedIds: Readonly<Record<string, boolean>>,
): TimelineVisibleRow[] {
  const rows: TimelineVisibleRow[] = [];

  const visit = (list: readonly TimelineTreeNode[]) => {
    for (const node of list) {
      const isCollapsed = Boolean(collapsedIds[node.id]);
      rows.push(buildNodeRow(node, isCollapsed));
      if (node.hasCollapsibleChildren && !isCollapsed) {
        for (const tl of node.extraTimelines) {
          rows.push(buildExtraTimelineRow(node, tl));
        }
        visit(node.children);
      }
    }
  };

  visit(nodes);
  return rows;
}
