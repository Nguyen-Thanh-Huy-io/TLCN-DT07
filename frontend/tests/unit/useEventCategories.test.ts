import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiGetMock = vi.fn();

vi.mock('@/services/api', () => ({
  default: {
    get: (...args: unknown[]) => apiGetMock(...args),
  },
}));

describe('useEventCategories', () => {
  beforeEach(() => {
    vi.resetModules();
    apiGetMock.mockReset();
  });

  it('tải danh mục từ /public/categories, gắn parentSlug/parentName và cache theo phiên', async () => {
    apiGetMock.mockResolvedValue({
      data: {
        data: [
          { id: 'c-parent', name: 'Nhân vật', slug: 'nhan-vat', parentId: null },
          { id: 'c-child', name: 'Vua chúa', slug: 'vua-chua', parentId: 'c-parent' },
        ],
      },
    });

    const { useEventCategories } = await import('@/hooks/useEventCategories');
    const first = renderHook(() => useEventCategories());

    await waitFor(() => {
      expect(first.result.current).toHaveLength(2);
    });

    const child = first.result.current.find((c) => c.id === 'c-child');
    expect(child?.parentSlug).toBe('nhan-vat');
    expect(child?.parentName).toBe('Nhân vật');

    // Mount lần 2 tái sử dụng promise đã cache, không gọi lại API
    const second = renderHook(() => useEventCategories());
    await waitFor(() => {
      expect(second.result.current).toHaveLength(2);
    });
    expect(apiGetMock).toHaveBeenCalledTimes(1);
  });

  it('trả mảng rỗng khi API trả dữ liệu không hợp lệ hoặc lỗi mạng và cho phép thử lại', async () => {
    apiGetMock.mockRejectedValueOnce(new Error('Network down'));

    const { useEventCategories } = await import('@/hooks/useEventCategories');
    const failed = renderHook(() => useEventCategories());

    await waitFor(() => {
      expect(apiGetMock).toHaveBeenCalledTimes(1);
    });
    expect(failed.result.current).toEqual([]);

    // Lần gọi sau phải thử lại được vì cache đã được xóa khi reject
    apiGetMock.mockResolvedValueOnce({
      data: { data: [{ id: 'c-1', name: 'Sự kiện', slug: 'su-kien', parentId: null }] },
    });
    const retried = renderHook(() => useEventCategories());
    await waitFor(() => {
      expect(retried.result.current).toHaveLength(1);
    });
    expect(apiGetMock).toHaveBeenCalledTimes(2);
  });
});
