'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const DEFAULT_PAGE_SIZE = 20;
export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

export enum PaginationTokenKind {
  PAGE = 'PAGE',
  ELLIPSIS = 'ELLIPSIS',
}

export type PaginationToken =
  | { readonly kind: PaginationTokenKind.PAGE; readonly page: number }
  | { readonly kind: PaginationTokenKind.ELLIPSIS; readonly key: string };

export interface PaginatedSlice<T> {
  readonly pageItems: T[];
  readonly currentPage: number;
  readonly totalPages: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly totalItems: number;
}

/**
 * Cắt mảng dữ liệu theo trang và tự động giới hạn `page` trong khoảng [1, totalPages]
 * để tránh cần reset state thông qua effect khi thay đổi bộ lọc/từ khóa.
 */
export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize: number,
): PaginatedSlice<T> {
  const safeSize = Number.isFinite(pageSize) ? Math.max(1, Math.trunc(pageSize)) : DEFAULT_PAGE_SIZE;
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const normalizedPage = Number.isFinite(page) ? Math.trunc(page) : 1;
  const currentPage = Math.min(Math.max(1, normalizedPage), totalPages);
  if (totalItems === 0) {
    return {
      pageItems: [],
      currentPage: 1,
      totalPages: 1,
      startIndex: 0,
      endIndex: 0,
      totalItems: 0,
    };
  }
  const offset = (currentPage - 1) * safeSize;
  const pageItems = items.slice(offset, offset + safeSize);
  const startIndex = offset + 1;
  const endIndex = Math.min(totalItems, offset + pageItems.length);
  return {
    pageItems,
    currentPage,
    totalPages,
    startIndex,
    endIndex,
    totalItems,
  };
}

/** Tạo danh sách nút số trang gọn (chèn dấu … khi vượt quá 7 trang). */
export function buildPageTokens(
  currentPage: number,
  totalPages: number,
): PaginationToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => ({
      kind: PaginationTokenKind.PAGE,
      page: idx + 1,
    }));
  }

  const tokens: PaginationToken[] = [
    { kind: PaginationTokenKind.PAGE, page: 1 },
  ];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push({
      kind: PaginationTokenKind.ELLIPSIS,
      key: 'left-ellipsis',
    });
  }
  for (let pg = windowStart; pg <= windowEnd; pg += 1) {
    tokens.push({ kind: PaginationTokenKind.PAGE, page: pg });
  }
  if (windowEnd < totalPages - 1) {
    tokens.push({
      kind: PaginationTokenKind.ELLIPSIS,
      key: 'right-ellipsis',
    });
  }
  tokens.push({ kind: PaginationTokenKind.PAGE, page: totalPages });
  return tokens;
}

export interface TablePaginationBarProps {
  readonly currentPage: number;
  readonly totalPages: number;
  readonly totalItems: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly pageSize: number;
  readonly pageSizeOptions?: readonly number[];
  readonly itemLabel: string;
  readonly onPageChange: (nextPage: number) => void;
  readonly onPageSizeChange?: (nextSize: number) => void;
}

const NAV_BTN_CLASS =
  'inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40';
const IDLE_PAGE_BTN_CLASS =
  'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50';
const ACTIVE_PAGE_BTN_CLASS = 'border-slate-900 bg-slate-900 text-white';

/** Thanh phân trang dùng chung cho các bảng quản trị CMS. */
export function TablePaginationBar({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  pageSize,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  itemLabel,
  onPageChange,
  onPageSizeChange,
}: TablePaginationBarProps) {
  if (totalItems === 0) return null;

  const tokens = buildPageTokens(currentPage, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          Hiển thị{' '}
          <strong className="font-semibold text-slate-900">
            {startIndex}–{endIndex}
          </strong>{' '}
          / <strong className="font-semibold text-slate-900">{totalItems}</strong>{' '}
          {itemLabel}
        </span>

        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5 text-slate-500">
            <span>Hiển thị</span>
            <select
              aria-label="Số dòng mỗi trang"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-7 rounded-md border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 outline-none focus:border-slate-400 cursor-pointer"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} / trang
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={currentPage <= 1}
            aria-label="Trang trước"
            onClick={() => onPageChange(currentPage - 1)}
            className={`${NAV_BTN_CLASS} ${IDLE_PAGE_BTN_CLASS}`}
          >
            <ChevronLeft size={14} />
          </button>

          {tokens.map((token) =>
            token.kind === PaginationTokenKind.ELLIPSIS ? (
              <span
                key={token.key}
                className="px-1.5 text-xs font-semibold text-slate-400 select-none"
              >
                …
              </span>
            ) : (
              <button
                key={token.page}
                type="button"
                aria-current={token.page === currentPage ? 'page' : undefined}
                onClick={() => onPageChange(token.page)}
                className={`${NAV_BTN_CLASS} tabular-nums ${
                  token.page === currentPage
                    ? ACTIVE_PAGE_BTN_CLASS
                    : IDLE_PAGE_BTN_CLASS
                }`}
              >
                {token.page}
              </button>
            ),
          )}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            aria-label="Trang sau"
            onClick={() => onPageChange(currentPage + 1)}
            className={`${NAV_BTN_CLASS} ${IDLE_PAGE_BTN_CLASS}`}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
