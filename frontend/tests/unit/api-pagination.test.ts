import { describe, expect, it } from 'vitest';
import { parsePaginatedResponse } from '@/services/api';

describe('parsePaginatedResponse', () => {
  it('đọc đúng metadata từ payload NestJS chuẩn { success, data: { items, meta } }', () => {
    const res = parsePaginatedResponse<{ id: string }>({
      success: true,
      data: {
        items: [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }, { id: '5' }],
        meta: {
          page: 1,
          limit: 5,
          total: 6,
          totalPages: 2,
          hasPreviousPage: false,
          hasNextPage: true,
        },
      },
    });

    expect(res.items).toHaveLength(5);
    expect(res.total).toBe(6);
    expect(res.page).toBe(1);
    expect(res.limit).toBe(5);
    expect(res.totalPages).toBe(2);
  });

  it('tương thích ngược với payload phẳng { data: { items, total, page, limit, totalPages } }', () => {
    const res = parsePaginatedResponse<{ id: string }>({
      data: {
        items: [{ id: 'a' }, { id: 'b' }],
        total: 12,
        page: 2,
        limit: 5,
        totalPages: 3,
      },
    });

    expect(res.items).toHaveLength(2);
    expect(res.total).toBe(12);
    expect(res.page).toBe(2);
    expect(res.limit).toBe(5);
    expect(res.totalPages).toBe(3);
  });

  it('đọc được payload có data là mảng kèm meta ở lớp ngoài', () => {
    const res = parsePaginatedResponse<{ id: string }>({
      data: [{ id: 'x' }, { id: 'y' }],
      meta: {
        total: 10,
        page: 1,
        limit: 2,
        totalPages: 5,
      },
    });

    expect(res.items).toEqual([{ id: 'x' }, { id: 'y' }]);
    expect(res.total).toBe(10);
    expect(res.page).toBe(1);
    expect(res.limit).toBe(2);
    expect(res.totalPages).toBe(5);
  });

  it('tự suy ra totalPages khi meta thiếu totalPages nhưng có total và limit', () => {
    const res = parsePaginatedResponse<{ id: string }>({
      data: {
        items: [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }, { id: '5' }],
        meta: {
          total: 11,
          page: 1,
          limit: 5,
        },
      },
    });

    expect(res.total).toBe(11);
    expect(res.limit).toBe(5);
    expect(res.totalPages).toBe(3);
  });

  it('fallback an toàn khi payload rỗng hoặc null', () => {
    expect(parsePaginatedResponse(null)).toEqual({
      items: [],
      total: 0,
      page: 1,
      limit: 0,
      totalPages: 1,
    });
    expect(parsePaginatedResponse(undefined)).toEqual({
      items: [],
      total: 0,
      page: 1,
      limit: 0,
      totalPages: 1,
    });
  });
});
