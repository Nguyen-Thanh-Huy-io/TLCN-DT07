import type { CategoryItem } from '@/services/entities/article.service';
import { CategoryStatusFilter } from '../components/CategoryManagerParts';

export interface CategoryVisibleRow {
  readonly category: CategoryItem;
  readonly parentName: string | null;
  readonly depth: number;
  readonly childCount: number;
  readonly hasChildren: boolean;
  readonly isCollapsed: boolean;
}

function sortCategories(list: readonly CategoryItem[]): CategoryItem[] {
  return [...list].sort(
    (a, b) =>
      a.displayOrder - b.displayOrder || a.name.localeCompare(b.name, 'vi'),
  );
}

function matchesCategoryFilter(
  category: CategoryItem,
  query: string,
  statusFilter: CategoryStatusFilter,
): boolean {
  const isActive = category.isActive !== false;
  const count = category._count?.articles ?? 0;

  if (statusFilter === CategoryStatusFilter.ACTIVE && !isActive) return false;
  if (statusFilter === CategoryStatusFilter.HIDDEN && isActive) return false;
  if (statusFilter === CategoryStatusFilter.EMPTY && count > 0) return false;
  if (!query) return true;

  return (
    category.name.toLowerCase().includes(query) ||
    category.slug.toLowerCase().includes(query) ||
    (category.description ?? '').toLowerCase().includes(query)
  );
}

function collectVisibleCategoryIds(
  items: readonly CategoryItem[],
  byId: Map<string, CategoryItem>,
  query: string,
  statusFilter: CategoryStatusFilter,
): Set<string> {
  const keptIds = new Set<string>();
  for (const item of items) {
    if (!matchesCategoryFilter(item, query, statusFilter)) continue;

    // Giữ lại cả chuỗi chuyên mục cha để cây hiển thị không bị mất ngữ cảnh.
    const guard = new Set<string>();
    let cursor: CategoryItem | undefined = item;
    while (cursor && !guard.has(cursor.id)) {
      guard.add(cursor.id);
      keptIds.add(cursor.id);
      cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
    }
  }
  return keptIds;
}

/** Thu thập ID các chuyên mục cha có nhánh con để hỗ trợ Thu gọn / Mở rộng tất cả. */
export function collectCollapsibleCategoryIds(
  items: readonly CategoryItem[],
): string[] {
  const parentIds = new Set<string>();
  for (const item of items) {
    if (item.parentId) parentIds.add(item.parentId);
  }
  return items.filter((item) => parentIds.has(item.id)).map((item) => item.id);
}

/**
 * Dựng danh sách dòng chuyên mục dạng cây phân cấp hỗ trợ thu/mở từng nhánh cha
 * và giữ lại nhánh cha khi chuyên mục con khớp từ khóa hoặc bộ lọc.
 */
export function buildVisibleCategoryRows(
  items: readonly CategoryItem[],
  search: string,
  statusFilter: CategoryStatusFilter,
  collapsedIds: Readonly<Record<string, boolean>>,
): CategoryVisibleRow[] {
  const query = search.trim().toLowerCase();
  const byId = new Map<string, CategoryItem>(items.map((item) => [item.id, item]));
  const hasFilter =
    Boolean(query) || statusFilter !== CategoryStatusFilter.ALL;

  const visibleIds = hasFilter
    ? collectVisibleCategoryIds(items, byId, query, statusFilter)
    : new Set(items.map((item) => item.id));

  const childrenMap = new Map<string, CategoryItem[]>();
  const roots: CategoryItem[] = [];

  for (const item of sortCategories(items)) {
    if (!visibleIds.has(item.id)) continue;
    if (item.parentId && visibleIds.has(item.parentId)) {
      const bucket = childrenMap.get(item.parentId);
      if (bucket) bucket.push(item);
      else childrenMap.set(item.parentId, [item]);
    } else {
      roots.push(item);
    }
  }

  const rows: CategoryVisibleRow[] = [];
  const visited = new Set<string>();

  const visit = (node: CategoryItem, depth: number, parentName: string | null) => {
    if (visited.has(node.id)) return;
    visited.add(node.id);

    const children = childrenMap.get(node.id) ?? [];
    const hasChildren = children.length > 0;
    const isCollapsed = hasChildren && !hasFilter && Boolean(collapsedIds[node.id]);

    rows.push({
      category: node,
      parentName,
      depth,
      childCount: children.length,
      hasChildren,
      isCollapsed,
    });

    if (!isCollapsed) {
      for (const child of children) {
        visit(child, depth + 1, node.name);
      }
    }
  };

  for (const root of roots) {
    visit(root, 0, null);
  }
  return rows;
}
