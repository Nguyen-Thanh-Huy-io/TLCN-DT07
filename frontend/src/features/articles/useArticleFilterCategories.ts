import { useEffect, useEffectEvent, useState } from 'react';
import { extractErrorMessage } from '@/services/api';
import { CategoryApiService, type CategoryItem } from '@/services/entities/article.service';
import { subscribeCategoryChanges } from '@/services/entities/category-changes';

export function useArticleFilterCategories(
  categoryId: string,
  clearSelection: () => void,
  onError: (message: string) => void,
): CategoryItem[] {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const apply = useEffectEvent((items: CategoryItem[]) => {
    const active = items.filter((item) => item.isActive !== false);
    setCategories(active);
    if (categoryId && !active.some((item) => item.id === categoryId)) clearSelection();
  });
  const reportError = useEffectEvent((error: unknown) => {
    onError(extractErrorMessage(error, 'Không tải được chuyên mục.'));
  });

  useEffect(() => {
    let revision = 0;
    const refresh = async () => {
      const request = ++revision;
      try {
        const items = await CategoryApiService.list();
        if (request === revision) apply(items);
      } catch (error) {
        if (request === revision) reportError(error);
      }
    };
    const unsubscribe = subscribeCategoryChanges(refresh);
    void refresh();
    return () => {
      revision++;
      unsubscribe();
    };
  }, []);
  return categories;
}
