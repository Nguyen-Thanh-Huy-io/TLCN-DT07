import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useArticleFilterCategories } from '@/features/articles/useArticleFilterCategories';
import { CategoryApiService } from '@/services/entities/article.service';
import { notifyCategoryChange } from '@/services/entities/category-changes';

it('refreshes hidden and restored categories and clears only a hidden selection', async () => {
  const row = {
    id: 'cat', name: 'Sử liệu', slug: 'su-lieu', parentId: null,
    description: null, icon: null, displayOrder: 1,
  };
  const list = vi.spyOn(CategoryApiService, 'list')
    .mockResolvedValueOnce([row])
    .mockResolvedValueOnce([{ ...row, isActive: false }])
    .mockResolvedValueOnce([{ ...row, isActive: true }]);
  const clear = vi.fn();
  const error = vi.fn();
  const { result, unmount } = renderHook(() => useArticleFilterCategories(row.id, clear, error));
  try {
    await waitFor(() => expect(result.current).toHaveLength(1));
    expect(clear).not.toHaveBeenCalled();
    await act(async () => notifyCategoryChange());
    expect(result.current).toHaveLength(0);
    expect(clear).toHaveBeenCalledTimes(1);
    await act(async () => notifyCategoryChange());
    expect(result.current).toHaveLength(1);
    expect(error).not.toHaveBeenCalled();
  } finally {
    unmount();
    list.mockRestore();
  }
});
