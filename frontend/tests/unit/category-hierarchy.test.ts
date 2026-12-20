import { describe, expect, it } from 'vitest';
import { paginateItems } from '@/components/common/TablePaginationBar';
import type { CategoryItem } from '@/services/entities/article.service';
import { CategoryStatusFilter } from '@/features/articles/components/CategoryManagerParts';
import {
  buildVisibleCategoryRows,
  collectCollapsibleCategoryIds,
} from '@/features/articles/utils/category-hierarchy.util';

const MOCK_CATEGORIES: CategoryItem[] = [
  {
    id: 'cat-dynasty',
    parentId: null,
    name: 'Triều đại & Nhà nước',
    slug: 'trieu-dai',
    description: null,
    icon: 'crown',
    isActive: true,
    displayOrder: 1,
    _count: { articles: 1 },
  },
  {
    id: 'cat-feudal',
    parentId: 'cat-dynasty',
    name: 'Triều đại phong kiến',
    slug: 'trieu-dai-phong-kien',
    description: 'Các vương triều tự chủ',
    icon: 'crown',
    isActive: true,
    displayOrder: 2,
    _count: { articles: 154 },
  },
  {
    id: 'cat-ancient',
    parentId: 'cat-dynasty',
    name: 'Nhà nước cổ đại',
    slug: 'nha-nuoc-co-dai',
    description: null,
    icon: 'landmark',
    isActive: false,
    displayOrder: 1,
    _count: { articles: 0 },
  },
  {
    id: 'cat-culture',
    parentId: null,
    name: 'Văn hóa & Tư tưởng',
    slug: 'van-hoa',
    description: null,
    icon: 'book-open',
    isActive: true,
    displayOrder: 2,
    _count: { articles: 12 },
  },
];

describe('category-hierarchy.util', () => {
  it('hỗ trợ thu gọn / mở rộng chuyên mục cha và sắp xếp theo displayOrder', () => {
    expect(collectCollapsibleCategoryIds(MOCK_CATEGORIES)).toEqual([
      'cat-dynasty',
    ]);

    const expanded = buildVisibleCategoryRows(
      MOCK_CATEGORIES,
      '',
      CategoryStatusFilter.ALL,
      {},
    );
    expect(expanded.map((r) => r.category.id)).toEqual([
      'cat-dynasty',
      'cat-ancient',
      'cat-feudal',
      'cat-culture',
    ]);
    expect(expanded[0].hasChildren).toBe(true);
    expect(expanded[0].childCount).toBe(2);
    expect(expanded[1].depth).toBe(1);
    expect(expanded[1].parentName).toBe('Triều đại & Nhà nước');

    const collapsed = buildVisibleCategoryRows(
      MOCK_CATEGORIES,
      '',
      CategoryStatusFilter.ALL,
      { 'cat-dynasty': true },
    );
    expect(collapsed.map((r) => r.category.id)).toEqual([
      'cat-dynasty',
      'cat-culture',
    ]);
    expect(collapsed[0].isCollapsed).toBe(true);
  });

  it('tự giữ cha và mở rộng nhánh khi chuyên mục con khớp từ khóa hoặc bộ lọc', () => {
    const bySearch = buildVisibleCategoryRows(
      MOCK_CATEGORIES,
      'phong kiến',
      CategoryStatusFilter.ALL,
      { 'cat-dynasty': true },
    );
    expect(bySearch.map((r) => r.category.id)).toEqual([
      'cat-dynasty',
      'cat-feudal',
    ]);

    const byHidden = buildVisibleCategoryRows(
      MOCK_CATEGORIES,
      '',
      CategoryStatusFilter.HIDDEN,
      { 'cat-dynasty': true },
    );
    expect(byHidden.map((r) => r.category.id)).toEqual([
      'cat-dynasty',
      'cat-ancient',
    ]);

    const slice = paginateItems(bySearch, 1, 1);
    expect(slice.totalPages).toBe(2);
    expect(slice.pageItems.map((r) => r.category.id)).toEqual(['cat-dynasty']);
  });
});
