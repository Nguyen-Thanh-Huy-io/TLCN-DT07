'use client';

import React from 'react';
import Link from 'next/link';
import { Loader2, Search, Tag, X } from 'lucide-react';
import { SearchResultFilter } from '@/constants/enums';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import type { PublicSearchTagHit } from '../search-index';
import { useSearchPageFacade } from '../hooks/useSearchPageFacade';
import {
  SEARCH_FILTER_META,
  SEARCH_FILTER_ORDER,
  type UnifiedSearchResult,
} from '../search-page.helpers';
import {
  EmptySearchShowcase,
  SearchResultRow,
  TopResultCard,
} from './SearchPageParts';

interface SearchPageViewProps {
  initialQuery: string;
  initialFilter: SearchResultFilter;
}

function SearchLoadingSkeleton() {
  return (
    <div className="space-y-4 py-2" aria-busy="true" aria-label="Đang tải kết quả tìm kiếm">
      <div className="h-44 rounded-2xl hisgo-skeleton" />
      <div className="h-24 rounded-xl hisgo-skeleton" />
      <div className="h-24 rounded-xl hisgo-skeleton" />
      <div className="h-24 rounded-xl hisgo-skeleton" />
    </div>
  );
}

interface SearchResultsListProps {
  committedQuery: string;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  topResult: UnifiedSearchResult | null;
  visibleResults: UnifiedSearchResult[];
  onLoadMore: () => void;
}

function SearchResultsList({
  committedQuery,
  loading,
  loadingMore,
  hasMore,
  topResult,
  visibleResults,
  onLoadMore,
}: SearchResultsListProps) {
  if (loading) return <SearchLoadingSkeleton />;

  const hasAnyVisible = Boolean(topResult) || visibleResults.length > 0;
  if (!hasAnyVisible) {
    return (
      <div className="rounded-2xl border border-[#E5D8BE] bg-[#FFFDF8] px-6 py-10 text-center">
        <Search size={28} className="mx-auto text-[#A89885]" />
        <p className="mt-3 font-[family-name:var(--font-heading)] text-xl font-bold text-[#2A1B14]">
          Chưa tìm thấy tư liệu phù hợp cho “{committedQuery}”
        </p>
        <p className="mt-1.5 text-sm text-[#6B5A4D]">
          Thử từ khóa ngắn hơn, tên nhân vật, địa danh hoặc một năm (vd. 938, 1954).
        </p>
      </div>
    );
  }

  return (
    <div>
      {topResult && (
        <div className="mb-4">
          <TopResultCard item={topResult} />
        </div>
      )}

      {visibleResults.length > 0 && (
        <div className="rounded-2xl border border-[#E5D8BE] bg-[#FFFDF8] px-5 sm:px-6">
          {visibleResults.map((item) => (
            <SearchResultRow key={item.id} item={item} />
          ))}
        </div>
      )}

      {hasMore && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="inline-flex items-center gap-2 rounded-full border border-[#7A1F24] bg-[#FFFDF8] px-6 py-2.5 text-sm font-bold text-[#7A1F24] transition hover:bg-[#7A1F24] hover:text-[#FFF6E3] disabled:opacity-50 cursor-pointer"
          >
            {loadingMore && <Loader2 size={15} className="animate-spin" />}
            <span>{loadingMore ? 'Đang tải thêm...' : 'Xem thêm kết quả'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

function SearchAllResultsHeader({
  filter,
  counts,
  matchedTags,
  onChangeFilter,
}: {
  filter: SearchResultFilter;
  counts: Record<SearchResultFilter, number>;
  matchedTags: PublicSearchTagHit[];
  onChangeFilter: (next: SearchResultFilter) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {SEARCH_FILTER_ORDER.map((filterKey) => {
          const active = filter === filterKey;
          return (
            <button
              key={filterKey}
              type="button"
              onClick={() => onChangeFilter(filterKey)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                active
                  ? 'border-[#7A1F24] bg-[#7A1F24] text-[#FFF6E3]'
                  : 'border-[#DFD1B4] bg-[#FFFDF8] text-[#574B42] hover:border-[#7A1F24] hover:text-[#7A1F24]'
              }`}
            >
              <span>{SEARCH_FILTER_META[filterKey].label}</span>
              <span
                className={`text-[11px] ${active ? 'text-[#F5EEDC]' : 'text-[#8A7968]'}`}
              >
                {counts[filterKey].toLocaleString('vi-VN')}
              </span>
            </button>
          );
        })}
      </div>

      {matchedTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#7D6E62]">
            <Tag size={12} /> Chủ điểm khớp:
          </span>
          {matchedTags.map((tag) => (
            <Link
              key={tag.id}
              href={`${PUBLIC_ROUTES.ARTICLES}?tag=${encodeURIComponent(tag.name)}`}
              className="inline-flex items-center gap-1 rounded-full border border-[#DFD1B4] bg-[#FFFDF8] px-2.5 py-0.5 text-xs font-semibold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#FAF1DF]"
            >
              <span>#{tag.name}</span>
              <span className="text-[10px] text-[#7D6E62]">({tag.articleCount})</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

export function SearchPageView({
  initialQuery,
  initialFilter,
}: SearchPageViewProps) {
  const facade = useSearchPageFacade({
    initialQuery,
    initialFilter,
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    facade.commitQuery(facade.inputValue);
  };

  const hasQuery = facade.committedQuery.length >= 2;
  const totalResults = facade.counts[SearchResultFilter.ALL];

  return (
    <div className="min-h-[70vh] bg-[#FAF7F0]">
      {/* Sticky Britannica-style pill search bar */}
      <div className="sticky top-14 md:top-16 z-30 border-b border-[#E5D8BE] bg-[#FAF7F0]/95 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 sm:py-5">
          <form
            onSubmit={handleFormSubmit}
            className="mx-auto flex max-w-3xl items-center gap-2 rounded-full border border-[#D8C5A0] bg-[#FFFDF8] p-1.5 pl-5 shadow-[0_6px_20px_rgba(91,56,22,0.08)] focus-within:border-[#7A1F24]"
          >
            <Search size={18} className="shrink-0 text-[#8A5A19]" />
            <input
              value={facade.inputValue}
              onChange={(e) => facade.setInputValue(e.target.value)}
              placeholder="Tìm bài viết, nhân vật, sự kiện, dòng thời gian, bài học, năm..."
              aria-label="Từ khóa tìm kiếm"
              className="min-w-0 flex-1 bg-transparent text-sm sm:text-base text-[#2A1B14] outline-none placeholder:text-[#968778]"
            />
            {facade.inputValue && (
              <button
                type="button"
                onClick={facade.handleClearInput}
                aria-label="Xóa từ khóa"
                className="grid size-8 shrink-0 place-items-center rounded-full text-[#7D6E62] transition hover:bg-[#EFE6D4] hover:text-[#2A1B14] cursor-pointer"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="submit"
              aria-label="Tìm kiếm"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-[#7A1F24] text-[#FFF6E3] transition hover:bg-[#5E161A] cursor-pointer"
            >
              <Search size={17} />
            </button>
          </form>

          {hasQuery && (
            <p className="mx-auto mt-2.5 max-w-3xl text-center text-xs text-[#6B5A4D]">
              Tìm thấy{' '}
              <strong className="font-bold text-[#7A1F24]">
                {totalResults.toLocaleString('vi-VN')}
              </strong>{' '}
              kết quả cho “{facade.committedQuery}”
            </p>
          )}
        </div>
      </div>

      {/* Main content area */}
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-7">
        {!hasQuery ? (
          <EmptySearchShowcase
            onSelectQuery={(keyword) => facade.commitQuery(keyword)}
          />
        ) : (
          <div className="space-y-5">
            <SearchAllResultsHeader
              filter={facade.filter}
              counts={facade.counts}
              matchedTags={facade.matchedTags}
              onChangeFilter={facade.handleChangeFilter}
            />
            <SearchResultsList
              committedQuery={facade.committedQuery}
              loading={facade.loading}
              loadingMore={facade.loadingMore}
              hasMore={facade.hasMore}
              topResult={facade.topResult}
              visibleResults={facade.visibleResults}
              onLoadMore={() => void facade.handleLoadMore()}
            />
          </div>
        )}
      </div>
    </div>
  );
}
