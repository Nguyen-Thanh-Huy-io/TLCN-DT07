'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileText, Loader2, Search, X } from 'lucide-react';
import api from '@/services/api';
import { RemoteImage } from '@/components/common/CommonUi';
import {
  buildArticleCatalogSearchParams,
  type PublicArticleCatalogResponse,
  type PublicArticleSummary,
  type PublicCategory,
} from '@/services/public/public-content.service';

const PREVIEW_LIMIT = 6;
const SEARCH_DEBOUNCE_MS = 220;
const previewCache = new Map<string, PublicArticleSummary[]>();

function unwrapCatalogItems(
  raw: { data?: PublicArticleCatalogResponse } | PublicArticleCatalogResponse,
): PublicArticleSummary[] {
  const payload =
    raw && typeof raw === 'object' && 'data' in raw && raw.data
      ? raw.data
      : (raw as PublicArticleCatalogResponse);
  return payload?.items ?? [];
}

function formatPreviewDate(article: PublicArticleSummary): string {
  if (article.dateLabel?.trim()) return article.dateLabel.trim();
  if (article.dateText?.trim()) return article.dateText.trim();
  if (article.startYear !== null && article.startYear !== undefined) {
    return article.startYear < 0
      ? `${Math.abs(article.startYear)} TCN`
      : `Năm ${article.startYear}`;
  }
  return '';
}

interface CategoryMegaMenuPreviewColumnProps {
  readonly category: PublicCategory;
  readonly totalCount: number;
  readonly onSelectAllInCategory: () => void;
  readonly onNavigateArticle: () => void;
  readonly onSearchFocusChange: (focused: boolean) => void;
}

export function CategoryMegaMenuPreviewColumn({
  category,
  totalCount,
  onSelectAllInCategory,
  onNavigateArticle,
  onSearchFocusChange,
}: CategoryMegaMenuPreviewColumnProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [fetchState, setFetchState] = useState<{
    key: string;
    items: PublicArticleSummary[];
    loading: boolean;
  } | null>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      const id = setTimeout(() => setDebouncedQuery(''), 0);
      return () => clearTimeout(id);
    }
    const timer = setTimeout(() => setDebouncedQuery(trimmed), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const cacheKey = `${category.id}::${debouncedQuery.toLocaleLowerCase('vi')}`;
  const cachedItems = previewCache.get(cacheKey);

  useEffect(() => {
    if (previewCache.has(cacheKey)) return;

    let cancelled = false;
    const qs = buildArticleCatalogSearchParams({
      categoryIds: [category.id],
      q: debouncedQuery || undefined,
      page: 1,
      limit: PREVIEW_LIMIT,
    }).toString();

    void Promise.resolve().then(() => {
      if (!cancelled) {
        setFetchState({ key: cacheKey, items: [], loading: true });
      }
    });

    api
      .get<{ data?: PublicArticleCatalogResponse } | PublicArticleCatalogResponse>(
        `/public/articles/catalog?${qs}`,
      )
      .then((res) => {
        const items = unwrapCatalogItems(res.data);
        previewCache.set(cacheKey, items);
        if (!cancelled) {
          setFetchState({ key: cacheKey, items, loading: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchState({ key: cacheKey, items: [], loading: false });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, category.id, debouncedQuery]);

  const items = cachedItems ?? (fetchState?.key === cacheKey ? fetchState.items : []);
  const isLoading = !cachedItems && (fetchState?.key !== cacheKey || fetchState.loading);

  return (
    <div className="flex w-[320px] flex-col border-l border-[#EFE4CE] bg-[#FFFDFA] sm:w-[340px]">
      {/* Ô tìm nhanh tên nhân vật / bài viết ở đầu cột cấp 3 */}
      <div className="border-b border-[#EFE4CE] p-2.5">
        <div className="relative flex items-center">
          <Search size={14} className="pointer-events-none absolute left-3 text-[#635343]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onFocus={() => onSearchFocusChange(true)}
            onBlur={() => onSearchFocusChange(false)}
            placeholder={`Tìm nhanh trong ${category.name}...`}
            aria-label={`Tìm nhanh trong ${category.name}`}
            className="min-h-[44px] w-full rounded-xl border border-[#DFD1B8] bg-[#FAF6EC] py-2 pr-9 pl-9 text-xs text-[#2D1A10] placeholder:text-[#635343] focus-visible:border-[#7A1F24] focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#7A1F24]/30 focus-visible:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Xóa từ khóa tìm nhanh"
              className="absolute right-1.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#635343] hover:bg-[#EAE0CC] hover:text-[#2D1A10] focus-visible:ring-2 focus-visible:ring-[#7A1F24] focus-visible:outline-none"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Danh sách gợi ý bài viết / nhân vật tiêu biểu */}
      <div className="min-h-[220px] flex-1 p-2">
        {isLoading ? (
          <div className="flex h-full min-h-[200px] items-center justify-center gap-2 text-xs text-[#635343]">
            <Loader2 size={14} className="animate-spin text-[#7A1F24]" />
            <span>Đang tải tư liệu...</span>
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center px-4 text-center">
            <p className="text-xs font-semibold text-[#635343]">
              {debouncedQuery
                ? `Không tìm thấy "${debouncedQuery}" trong mục này`
                : 'Chưa có bài viết trong chuyên mục này'}
            </p>
            {debouncedQuery && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="mt-2 min-h-[44px] cursor-pointer px-3 text-xs font-bold text-[#7A1F24] hover:underline focus-visible:ring-2 focus-visible:ring-[#7A1F24] focus-visible:outline-none"
              >
                Xóa từ khóa tìm nhanh
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-1">
            {items.map((article) => {
              const dateText = formatPreviewDate(article);
              return (
                <li key={article.id}>
                  <Link
                    href={`/bai-viet/${article.slug}`}
                    onClick={onNavigateArticle}
                    className="group flex min-h-[44px] items-center gap-2.5 rounded-xl border border-transparent px-2.5 py-1.5 transition-all duration-150 hover:border-[#7A1F24]/40 hover:bg-[#F2E2C9] focus-visible:ring-2 focus-visible:ring-[#7A1F24] focus-visible:outline-none"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E7DAC0] bg-[#F4ECDC] transition-colors group-hover:border-[#7A1F24]">
                      {article.coverImageUrl ? (
                        <RemoteImage
                          src={article.coverImageUrl}
                          alt={article.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FileText size={14} className="text-[#635343]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#2D1A10] group-hover:text-[#7A1F24]">
                        {article.title}
                      </p>
                      {dateText && (
                        <p className="truncate text-[11px] tabular-nums text-[#635343]">
                          {dateText}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Nút xem toàn bộ chuyên mục con trên lưới bài viết */}
      <div className="border-t border-[#EFE4CE] bg-[#FAF5E9] p-2">
        <button
          type="button"
          onClick={onSelectAllInCategory}
          className="flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-[#7A1F24] transition hover:bg-[#F0E4CC] focus-visible:ring-2 focus-visible:ring-[#7A1F24] focus-visible:outline-none"
        >
          <span className="truncate tabular-nums">
            Xem tất cả {totalCount.toLocaleString('vi-VN')} bài trong mục này
          </span>
          <ArrowRight size={14} className="shrink-0" />
        </button>
      </div>
    </div>
  );
}
