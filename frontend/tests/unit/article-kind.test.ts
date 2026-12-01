import { describe, expect, it } from 'vitest';
import {
  findRootCategory,
  type CategoryHierarchyNode,
} from '@/services/public/public-content.service';
import {
  categoryKeyLabel,
  eventCategoryKey,
  eventCategoryLabel,
  extractEventCategories,
  type EventCategoryItem,
} from '@/hooks/useEventCategories';

const sampleTree: Array<CategoryHierarchyNode & { parentId: string | null; displayOrder?: number }> = [
  { id: 'root-ev', parentId: null, name: 'Sự kiện', slug: 'su-kien', displayOrder: 1 },
  { id: 'sub-battle', parentId: 'root-ev', name: 'Trận đánh', slug: 'tran-danh', displayOrder: 2 },
  { id: 'sub-deep', parentId: 'sub-battle', name: 'Thủy chiến', slug: 'thuy-chien', displayOrder: 3 },
  { id: 'root-person', parentId: null, name: 'Nhân vật', slug: 'nhan-vat' },
  { id: 'root-empty', parentId: null, name: 'Khác', slug: 'khac' },
  { id: 'cycle-a', parentId: 'cycle-b', name: 'Vòng A', slug: 'a' },
  { id: 'cycle-b', parentId: 'cycle-a', name: 'Vòng B', slug: 'b' },
];

describe('category hierarchy & event category helpers', () => {
  it('tìm chuyên mục gốc từ chuyên mục trực tiếp, kế thừa nhiều cấp và chống vòng lặp parentId', () => {
    expect(findRootCategory(sampleTree, 'root-ev')?.slug).toBe('su-kien');
    expect(findRootCategory(sampleTree, 'sub-deep')?.slug).toBe('su-kien');
    expect(findRootCategory(sampleTree, 'root-empty')?.slug).toBe('khac');
    expect(findRootCategory(sampleTree, 'missing-id')).toBeUndefined();
    expect(findRootCategory(sampleTree, null)).toBeUndefined();
    expect(findRootCategory(sampleTree, 'cycle-a')).toBeDefined();
  });

  it('rút toàn bộ chuyên mục kèm thông tin chuyên mục cha trực tiếp (động theo DB, không lọc cứng su-kien)', () => {
    const extracted: EventCategoryItem[] = extractEventCategories(sampleTree);
    expect(extracted).toHaveLength(sampleTree.length);
    expect(extracted.find((s) => s.id === 'sub-battle')).toMatchObject({
      id: 'sub-battle',
      parentSlug: 'su-kien',
      parentName: 'Sự kiện',
      displayOrder: 2,
    });
    expect(extracted.find((s) => s.id === 'root-ev')).toMatchObject({
      id: 'root-ev',
      parentSlug: null,
      parentName: null,
    });
  });

  it('xác định key và nhãn hiển thị loại bài viết (ưu tiên categoryIds, fallback slug / Bài viết)', () => {
    const extracted = extractEventCategories(sampleTree);

    expect(eventCategoryKey({ categoryIds: ['sub-battle'], category: 'tran-danh' })).toBe('sub-battle');
    expect(eventCategoryKey({ category: 'tran-danh' })).toBe('tran-danh');
    expect(eventCategoryKey({})).toBe('');

    expect(categoryKeyLabel(extracted, '')).toBe('Bài viết');
    expect(categoryKeyLabel(extracted, 'OTHER')).toBe('Bài viết');
    expect(categoryKeyLabel(extracted, 'tran-danh')).toBe('Trận đánh');
    expect(categoryKeyLabel(extracted, 'unknown-slug')).toBe('unknown-slug');

    expect(eventCategoryLabel(extracted, { categoryIds: ['sub-deep'] })).toBe('Thủy chiến');
    expect(eventCategoryLabel(extracted, { categoryIds: ['unknown'], category: 'tran-danh' })).toBe('Trận đánh');
    expect(eventCategoryLabel(extracted, { category: null })).toBe('Bài viết');
  });
});
