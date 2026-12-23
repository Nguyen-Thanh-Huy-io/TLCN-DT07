export enum HierarchyTreeAccent {
  DEFAULT = 'DEFAULT',
  CRIMSON = 'CRIMSON',
  BLUE = 'BLUE',
}

export const HIERARCHY_ALL_ROOTS_ID = '__ALL__';

export interface HierarchyTreeOption {
  readonly id: string;
  readonly parentId: string | null;
  readonly rootId: string;
  readonly title: string;
  readonly parentTitle?: string | null;
  readonly subtitle?: string;
  readonly depth: number;
  readonly badgeCount?: number;
  readonly hasChildren?: boolean;
}

export interface FilterHierarchyParams {
  readonly query: string;
  readonly rootFilterId: string;
  readonly expandedIds: ReadonlySet<string>;
}

export interface FilterHierarchyResult {
  readonly visibleItems: readonly HierarchyTreeOption[];
  readonly matchedCount: number;
  readonly totalScopedCount: number;
  readonly effectiveExpandedIds: ReadonlySet<string>;
}

/** Chuẩn hóa tiếng Việt không dấu để tìm kiếm nhanh (hỗ trợ cả `đ/Đ`). */
export function normalizeVietnameseText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

/** Đi ngược chuỗi `parentId` để thu thập toàn bộ tổ tiên của 1 node (chống vòng lặp). */
export function collectAncestorIds(
  options: readonly HierarchyTreeOption[],
  targetId: string,
): string[] {
  const byId = new Map<string, HierarchyTreeOption>();
  for (const opt of options) {
    byId.set(opt.id, opt);
  }

  const ancestors: string[] = [];
  const visited = new Set<string>([targetId]);
  let current = byId.get(targetId);

  while (current?.parentId && !visited.has(current.parentId)) {
    const parent = byId.get(current.parentId);
    if (!parent) break;
    visited.add(parent.id);
    ancestors.push(parent.id);
    current = parent;
  }

  return ancestors;
}

/** Mặc định chỉ mở nhánh gốc (`depth === 0`) và chuỗi tổ tiên của mục đang chọn. */
export function computeInitialExpandedIds(
  options: readonly HierarchyTreeOption[],
  selectedId: string,
): ReadonlySet<string> {
  const expanded = new Set<string>();
  for (const opt of options) {
    if (opt.depth === 0) {
      expanded.add(opt.id);
    }
  }
  for (const ancestorId of collectAncestorIds(options, selectedId)) {
    expanded.add(ancestorId);
  }
  return expanded;
}

/**
 * Lọc theo nhánh gốc động & từ khóa tìm kiếm tiếng Việt không dấu, đồng thời
 * làm phẳng danh sách hiển thị theo trạng thái thu/mở nhánh.
 */
export function filterAndFlattenHierarchy(
  options: readonly HierarchyTreeOption[],
  params: FilterHierarchyParams,
): FilterHierarchyResult {
  const scopedOptions =
    params.rootFilterId === HIERARCHY_ALL_ROOTS_ID
      ? options
      : options.filter((opt) => opt.rootId === params.rootFilterId);

  const scopedIdSet = new Set(scopedOptions.map((opt) => opt.id));
  const normalizedQuery = normalizeVietnameseText(params.query);

  if (normalizedQuery.length > 0) {
    const matchedIds = new Set<string>();
    const keptIds = new Set<string>();
    const effectiveExpanded = new Set<string>(params.expandedIds);

    for (const opt of scopedOptions) {
      const haystack = normalizeVietnameseText(
        `${opt.title} ${opt.subtitle ?? ''}`,
      );
      if (!haystack.includes(normalizedQuery)) continue;
      matchedIds.add(opt.id);
      keptIds.add(opt.id);
      for (const ancestorId of collectAncestorIds(scopedOptions, opt.id)) {
        if (scopedIdSet.has(ancestorId)) {
          keptIds.add(ancestorId);
          effectiveExpanded.add(ancestorId);
        }
      }
    }

    return {
      visibleItems: scopedOptions.filter((opt) => keptIds.has(opt.id)),
      matchedCount: matchedIds.size,
      totalScopedCount: scopedOptions.length,
      effectiveExpandedIds: effectiveExpanded,
    };
  }

  const visibleItems = scopedOptions.filter((opt) => {
    const ancestors = collectAncestorIds(scopedOptions, opt.id);
    return ancestors.every((ancestorId) => params.expandedIds.has(ancestorId));
  });

  return {
    visibleItems,
    matchedCount: visibleItems.length,
    totalScopedCount: scopedOptions.length,
    effectiveExpandedIds: params.expandedIds,
  };
}
