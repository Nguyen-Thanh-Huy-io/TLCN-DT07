'use client';

import { subscribeCategoryChanges } from '@/services/entities/category-changes';
import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { GuidedTourButton } from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';
import {
  AlertCircle,
  ArrowDownUp,
  BookOpen,
  ChevronDown,
  Landmark,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { FilterDialog } from '@/components/filters/ChipFilter';
import { CategoryHoverNavBar } from '@/components/filters/CategoryHoverNavBar';
import { TocDrawer } from '@/components/common/TocDrawer';
import {
  PUBLIC_ROUTES,
  type PublicArticleCatalogResponse,
  type PublicCategory,
  type PublicTopicRef,
} from '@/services/public/public-content.service';
import { useRouteScrollRestoration } from '@/hooks/useSmartBack';
import { saveRouteScroll } from '@/utils/navigation-state.util';
import {
  ARTICLE_SORT_LABELS,
  ArticleSortOption,
  ArticleViewMode,
  EMPTY_ARTICLE_FILTERS,
  estimateDraftCategoryCount,
  getDeepestSelectedCategoryIds,
  hasSecondaryDraftFilters,
  type ArticleFilters,
} from './article-library.strategy';
import {
  ArticleCatalogPagination,
  ArticleFilterDialogSections,
  ArticleGridCard,
  ArticleListItem,
} from './ArticleBrowserParts';
import {
  useArticleCatalogFacade,
  type ArticleCatalogInitialParams,
} from './useArticleCatalogFacade';
import '@/components/timeline/sk-timeline.css';
import './events-library.css';

export interface ArticleBrowserProps {
  initialCatalog: PublicArticleCatalogResponse;
  categories: PublicCategory[];
  topics: PublicTopicRef[];
  initialParams: ArticleCatalogInitialParams;
}

const TOOLBAR_FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A1F24] focus-visible:ring-offset-2 focus-visible:ring-offset-white';

function resolveHeroHeading(
  filters: ArticleFilters,
  categories: PublicCategory[],
): { title: string; subtitle: string } {
  const deepestSubs = getDeepestSelectedCategoryIds(filters.subCategoryIds, categories);
  const singleId =
    deepestSubs.length === 1
      ? deepestSubs[0]
      : deepestSubs.length === 0 && filters.rootCategoryId
        ? filters.rootCategoryId
        : null;
  if (singleId) {
    const cat = categories.find((c) => c.id === singleId);
    if (cat) {
      return {
        title: cat.name,
        subtitle:
          cat.description ??
          `Các bài viết chuyên sâu thuộc chuyên mục ${cat.name.toLowerCase()}.`,
      };
    }
  }
  return {
    title: 'Tất cả bài viết lịch sử',
    subtitle:
      'Kho tư liệu chuyên sâu về sự kiện, nhân vật, di tích, triều đại, thể chế và sử liệu.',
  };
}

export function ArticleBrowser({
  initialCatalog,
  categories,
  topics,
  initialParams,
}: ArticleBrowserProps) {
  const router = useRouter();
  useEffect(() => subscribeCategoryChanges(() => router.refresh()), [router]);

  const f = useArticleCatalogFacade({
    initialCatalog,
    categories,
    topics,
    initialParams,
  });

  useRouteScrollRestoration(PUBLIC_ROUTES.ARTICLES, !f.loading);

  const { filters, focusedTopicId, setFocusedTopicId } = f;

  const focusedTopicName = useMemo(
    () => (focusedTopicId ? topics.find((t) => t.id === focusedTopicId)?.name ?? null : null),
    [focusedTopicId, topics],
  );
  const secondaryFilterCount = filters.tags.length + (focusedTopicId ? 1 : 0);
  const hasActiveCriteria = Boolean(
    filters.rootCategoryId ||
      filters.subCategoryIds.length > 0 ||
      secondaryFilterCount > 0 ||
      f.queryInput.trim(),
  );

  const hero = resolveHeroHeading(filters, categories);
  const allCategoriesTotal = useMemo(
    () => Object.values(f.catalog.facets.categoryCounts).reduce((sum, n) => sum + n, 0),
    [f.catalog.facets.categoryCounts],
  );

  return (
    <div className="sk-app el-app">
      <section className="el-intro">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="sk-section-eyebrow">THƯ VIỆN TRI THỨC LỊCH SỬ</span>
          <GuidedTourButton tourId={TourId.ARTICLES} />
        </div>
        <h1>{hero.title}</h1>
        <p className="!text-[#635343]">{hero.subtitle}</p>
      </section>

      <div className="el-wrap" id="el-content-anchor">
        <CategoryHoverNavBar
          categories={categories}
          branchCategoryCounts={f.branchCategoryCounts}
          selectedRootId={filters.rootCategoryId}
          selectedSubIds={filters.subCategoryIds}
          totalCount={allCategoriesTotal}
          onSelectAll={() =>
            f.handleApplyDialogFilters({
              ...filters,
              rootCategoryId: null,
              subCategoryIds: [],
            })
          }
          onSelectCategory={(rootCategoryId, subCategoryIds) =>
            f.handleApplyDialogFilters({
              ...filters,
              rootCategoryId,
              subCategoryIds,
            })
          }
        />

        {/* Một khung công cụ duy nhất: Tìm kiếm · Bộ lọc (chỉ icon) · Sắp xếp · Kiểu hiển thị */}
        <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-[#DDD0B8] bg-white/95 p-1.5 shadow-[0_4px_16px_rgba(61,32,20,0.05)] lg:flex-row lg:items-center">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 text-[#635343]"
            />
            <input
              type="search"
              aria-label="Tìm bài viết lịch sử"
              placeholder="Tìm tên bài viết, nhân vật, sự kiện, di tích, năm lịch sử..."
              value={f.queryInput}
              onChange={(e) => f.setQueryInput(e.target.value)}
              className={`min-h-[44px] w-full rounded-xl bg-transparent py-2 pr-11 pl-10 text-sm text-[#2D1A10] placeholder:text-[#635343] ${TOOLBAR_FOCUS_RING}`}
            />
            {f.queryInput && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => f.setQueryInput('')}
                className={`absolute right-1 inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-[#635343] transition hover:bg-[#F3EBD8] hover:text-[#2D1A10] ${TOOLBAR_FOCUS_RING}`}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <span
            aria-hidden="true"
            className="hidden h-7 w-px shrink-0 bg-[#E6DAC2] lg:block"
          />

          <div className="flex flex-wrap items-center gap-1.5 sm:flex-nowrap">
            {/* Nút Bộ lọc: chỉ hiện icon thanh trượt + badge đếm bộ lọc phụ (ẩn khi = 0) */}
            <button
              type="button"
              aria-label="Bộ lọc"
              title="Bộ lọc"
              aria-expanded={f.sheetOpen}
              aria-haspopup="dialog"
              onClick={() => f.setSheetOpen(true)}
              className={`relative inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl transition ${TOOLBAR_FOCUS_RING} ${
                secondaryFilterCount > 0
                  ? 'bg-[#7A1F24]/10 text-[#7A1F24] hover:bg-[#7A1F24]/15'
                  : 'text-[#2D1A10] hover:bg-[#F4ECDC]'
              }`}
            >
              <SlidersHorizontal size={17} aria-hidden="true" />
              {secondaryFilterCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#7A1F24] px-1 text-[10.5px] font-bold tabular-nums text-[#FFF8EC]">
                  {secondaryFilterCount}
                </span>
              )}
            </button>

            <span
              aria-hidden="true"
              className="hidden h-6 w-px shrink-0 bg-[#E6DAC2] sm:block"
            />

            {/* Dropdown Sắp xếp */}
            <div className="relative flex min-w-0 flex-1 items-center sm:flex-initial">
              <ArrowDownUp
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 text-[#635343]"
              />
              <select
                aria-label="Sắp xếp bài viết"
                value={f.sort}
                onChange={(e) => f.handleChangeSort(e.target.value as ArticleSortOption)}
                className={`min-h-[44px] w-full cursor-pointer appearance-none rounded-xl bg-transparent py-2 pr-8 pl-9 text-[13px] font-semibold text-[#2D1A10] transition hover:bg-[#F4ECDC] sm:w-auto ${TOOLBAR_FOCUS_RING}`}
              >
                {(Object.keys(ARTICLE_SORT_LABELS) as ArticleSortOption[]).map((s) => (
                  <option key={s} value={s} className="bg-white text-[#2D1A10]">
                    {ARTICLE_SORT_LABELS[s]}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 text-[#635343]"
              />
            </div>

            <span
              aria-hidden="true"
              className="hidden h-6 w-px shrink-0 bg-[#E6DAC2] sm:block"
            />

            {/* Segmented control chuyển kiểu xem: có nhãn chữ trên desktop, chỉ icon trên mobile, >= 44px */}
            <div
              className="inline-flex shrink-0 items-center rounded-xl bg-[#F4ECDC] p-0.5"
              role="group"
              aria-label="Chế độ hiển thị"
            >
              <button
                type="button"
                aria-pressed={f.viewMode === ArticleViewMode.GRID}
                onClick={() => f.setViewMode(ArticleViewMode.GRID)}
                title="Xem dạng lưới"
                aria-label="Xem dạng lưới"
                className={`inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-2.5 py-2 text-xs font-semibold transition md:px-3.5 ${TOOLBAR_FOCUS_RING} ${
                  f.viewMode === ArticleViewMode.GRID
                    ? 'bg-white text-[#7A1F24] shadow-2xs'
                    : 'text-[#635343] hover:text-[#2D1A10]'
                }`}
              >
                <LayoutGrid size={16} aria-hidden="true" />
                <span className="hidden md:inline">Lưới</span>
              </button>
              <button
                type="button"
                aria-pressed={f.viewMode === ArticleViewMode.LIST}
                onClick={() => f.setViewMode(ArticleViewMode.LIST)}
                title="Xem dạng danh sách"
                aria-label="Xem dạng danh sách"
                className={`inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-2.5 py-2 text-xs font-semibold transition md:px-3.5 ${TOOLBAR_FOCUS_RING} ${
                  f.viewMode === ArticleViewMode.LIST
                    ? 'bg-white text-[#7A1F24] shadow-2xs'
                    : 'text-[#635343] hover:text-[#2D1A10]'
                }`}
              >
                <List size={16} aria-hidden="true" />
                <span className="hidden md:inline">Danh sách</span>
              </button>
            </div>
          </div>
        </div>

        <FilterDialog
          open={f.sheetOpen}
          value={filters}
          empty={EMPTY_ARTICLE_FILTERS}
          countFor={(draft) =>
            estimateDraftCategoryCount(
              draft,
              categories,
              f.catalog.facets.categoryCounts,
              allCategoriesTotal,
            )
          }
          applyLabelFor={(draft) => (hasSecondaryDraftFilters(draft) ? 'Áp dụng bộ lọc' : undefined)}
          onApply={f.handleApplyDialogFilters}
          onClose={() => f.setSheetOpen(false)}
        >
          {(draft, setDraft) => (
            <ArticleFilterDialogSections
              draft={draft}
              setDraft={setDraft}
              categories={categories}
              branchCategoryCounts={f.branchCategoryCounts}
              tagOptions={f.catalog.facets.tags}
              focusedTopicName={focusedTopicName}
              onClearFocusedTopic={() => setFocusedTopicId(null)}
            />
          )}
        </FilterDialog>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[#635343]">
          <span className="tabular-nums">
            {f.loading ? (
              'Đang tải danh sách bài viết…'
            ) : (
              <>
                Tìm thấy{' '}
                <strong className="font-bold text-[#2D1A10]">
                  {f.catalog.total.toLocaleString('vi-VN')}
                </strong>{' '}
                bài viết lịch sử
                {f.catalog.totalPages > 1 && (
                  <>
                    {' '}
                    · Trang{' '}
                    <strong className="font-bold text-[#2D1A10]">{f.page}</strong>/
                    {f.catalog.totalPages}
                  </>
                )}
              </>
            )}
          </span>
          {hasActiveCriteria && (
            <button
              type="button"
              onClick={f.resetAll}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl px-3 text-[13px] font-bold text-[#7A1F24] transition hover:bg-[#7A1F24]/10 ${TOOLBAR_FOCUS_RING}`}
            >
              <X size={14} aria-hidden="true" />
              <span>Đặt lại bộ lọc</span>
            </button>
          )}
        </div>

        <ArticleCatalogBody
          loading={f.loading}
          error={f.error}
          rows={f.rows}
          viewMode={f.viewMode}
          hasActiveCriteria={hasActiveCriteria}
          onRetry={f.retryLoad}
          onReset={f.resetAll}
        />

        <ArticleCatalogPagination
          page={f.page}
          limit={f.limit}
          total={f.catalog.total}
          totalPages={f.catalog.totalPages}
          onChangePage={f.handleChangePage}
          onChangeLimit={f.handleChangePageSize}
        />
      </div>

      {!f.tocOpen && !f.sheetOpen && (
        <button
          type="button"
          className="fixed bottom-4 left-3 z-40 flex items-center gap-1.5 rounded-full border border-[#E2D5B8] bg-[#FFFCF5]/95 px-3.5 py-2 text-xs font-bold text-[#7A1F24] shadow-lg backdrop-blur-xs transition hover:bg-[#F5EEDC] cursor-pointer md:bottom-auto md:left-auto md:right-0 md:top-1/2 md:-translate-y-1/2 md:rounded-l-xl md:rounded-r-none md:border-r-0 md:px-3 md:py-2.5 md:hover:pr-4"
          onClick={() => f.setTocOpen(true)}
          title="Mục lục chủ đề bài viết"
          aria-label="Mở mục lục chủ đề"
        >
          <BookOpen size={15} />
          <span>Mục lục</span>
        </button>
      )}

      <TocDrawer
        open={f.tocOpen}
        onClose={() => f.setTocOpen(false)}
        heading="Mục lục chủ đề"
        itemLabel="bài viết"
        nodes={f.tocNodes}
        activeId={focusedTopicId ? `topic-leaf-${focusedTopicId}` : undefined}
        totalCount={f.totalTopicArticles}
        onJump={f.handleSelectTocNode}
        onClearActive={() => setFocusedTopicId(null)}
        allLabel="Tất cả chủ đề"
      />
    </div>
  );
}

function ArticleCatalogBody({
  loading,
  error,
  rows,
  viewMode,
  hasActiveCriteria,
  onRetry,
  onReset,
}: {
  loading: boolean;
  error: string | null;
  rows: ReturnType<typeof useArticleCatalogFacade>['rows'];
  viewMode: ArticleViewMode;
  hasActiveCriteria: boolean;
  onRetry: () => void;
  onReset: () => void;
}) {
  if (error) {
    return (
      <div className="sk-empty">
        <AlertCircle size={36} className="text-red-700" />
        <h2>Không thể tải danh sách bài viết</h2>
        <p>{error}</p>
        <button type="button" className="sk-button sk-primary" onClick={onRetry}>
          <RefreshCw size={14} /> Thử lại
        </button>
      </div>
    );
  }

  if (loading && rows.length === 0) {
    return (
      <div className="el-grid" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-72 animate-pulse rounded-2xl bg-[#EAE0CB]/70" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="sk-empty">
        <Landmark size={36} />
        <h2>Chưa tìm thấy bài viết</h2>
        <p>Thử từ khóa khác hoặc xóa bớt các tiêu chí lọc đang chọn.</p>
        {hasActiveCriteria && (
          <button type="button" className="sk-button sk-primary" onClick={onReset}>
            Xóa bộ lọc <X size={14} />
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}
      onClickCapture={(e) => {
        if (e.target instanceof Element && e.target.closest('a[href^="/bai-viet/"]')) {
          saveRouteScroll(PUBLIC_ROUTES.ARTICLES);
        }
      }}
    >
      {viewMode === ArticleViewMode.GRID ? (
        <div className="el-grid">
          {rows.map((row) => (
            <ArticleGridCard key={row.item.id} row={row} />
          ))}
        </div>
      ) : (
        <ol className="el-list">
          {rows.map((row) => (
            <ArticleListItem key={row.item.id} row={row} />
          ))}
        </ol>
      )}
    </div>
  );
}
