import type { Era, SubEra } from './sk-adapter';

export interface BreadcrumbSegment {
  readonly id: string;
  readonly title: string;
  readonly tocId: string;
}

export interface CollapsedBreadcrumbResult {
  readonly visible: readonly BreadcrumbSegment[];
  readonly collapsed: readonly BreadcrumbSegment[];
  readonly fullPathLabel: string;
}

const BREADCRUMB_SEPARATOR = ' › ';

export function resolveSubEraLabel(sub: SubEra): string {
  const topicName = sub.topicName?.trim();
  return topicName || sub.title;
}

export function resolveSubEraAncestors(sub: SubEra, era: Era): BreadcrumbSegment[] {
  const sourceSubs = era.tocSubEras && era.tocSubEras.length > 0 ? era.tocSubEras : era.subEras;
  const byId = new Map(sourceSubs.map((item) => [item.id, item]));
  const ancestors: BreadcrumbSegment[] = [];
  const visited = new Set<string>([sub.id]);

  let currentParentId = sub.parentId ?? null;
  while (currentParentId && currentParentId !== era.id && !visited.has(currentParentId)) {
    visited.add(currentParentId);
    const parentNode = byId.get(currentParentId);
    if (!parentNode) break;
    if (parentNode.id !== era.id && parentNode.id !== sub.id) {
      ancestors.push({
        id: parentNode.id,
        title: resolveSubEraLabel(parentNode),
        tocId: `sub:${parentNode.id}`,
      });
    }
    currentParentId = parentNode.parentId ?? null;
  }

  return ancestors.reverse();
}

export function collapseBreadcrumbSegments(
  segments: readonly BreadcrumbSegment[],
  maxVisible = 2,
): CollapsedBreadcrumbResult {
  const fullPathLabel = segments.map((seg) => seg.title).join(BREADCRUMB_SEPARATOR);
  if (segments.length <= maxVisible) {
    return { visible: [...segments], collapsed: [], fullPathLabel };
  }
  if (maxVisible <= 1) {
    return {
      visible: [segments[segments.length - 1]],
      collapsed: segments.slice(0, -1),
      fullPathLabel,
    };
  }
  const tailCount = maxVisible - 1;
  const splitEnd = segments.length - tailCount;
  return {
    visible: [segments[0], ...segments.slice(splitEnd)],
    collapsed: segments.slice(1, splitEnd),
    fullPathLabel,
  };
}

export function formatHorizontalSubLabel(
  sub: SubEra,
  era?: Era,
): { pathLabel: string; badgeLabel: string } {
  const topicName = sub.topicName?.trim();
  const subTitle = sub.title.trim();
  const displayTopic = topicName || subTitle;
  const ancestors = era ? resolveSubEraAncestors(sub, era) : [];

  const parts: string[] = [];
  if (era?.title.trim()) {
    parts.push(era.title.trim());
  }
  for (const seg of ancestors) {
    if (seg.title && parts[parts.length - 1] !== seg.title) {
      parts.push(seg.title);
    }
  }
  if (displayTopic && parts[parts.length - 1] !== displayTopic) {
    parts.push(displayTopic);
  }

  const badgeLabel =
    topicName && topicName !== subTitle ? `${topicName} · ${subTitle}` : displayTopic;

  return {
    pathLabel: parts.join(BREADCRUMB_SEPARATOR),
    badgeLabel,
  };
}
