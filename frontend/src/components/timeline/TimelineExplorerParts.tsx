"use client";

import { useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, type useSpring } from "framer-motion";
import {
  ArrowDownUp,
  ArrowRight,
  BookOpen,
  Columns2,
  Landmark,
  Loader2,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  GuidedTourButton,
  TourButtonVariant,
} from "@/features/guided-tour/components/GuidedTourTrigger";
import { TourId } from "@/features/guided-tour/utils/tour.registry";
import { Button, Heading } from "./TimelineChrome";
import { EraSection, HorizontalExplorer, LazySubEraList, SubEraSection } from "./TimelineSections";
import { TimelineCompareView } from "./TimelineCompareView";
import type { CompareScopeOption } from "./timeline-compare.util";
import type { TimelineRealmSummary } from "./TimelineRealmSwitch";
import { TimelineViewMode } from "./timeline-tree.strategy";
import { resolveSubEraAncestors } from "./timeline-breadcrumb.util";
import type { PublicTimelineSearchNodeItem } from "@/services/public/public-content.service";
import {
  SK_SELECTED_CLASS,
  type Era,
  type SubEra,
  type TimeNode,
  type TimelineEvent,
} from "./sk-adapter";
import type { TimelineDetailPayload } from "./TimelineNodes";
import {
  REALM_LOAD_ERROR_MESSAGE,
  URL_QUERY_FOCUS,
  URL_QUERY_SCOPE,
} from "./timeline-explorer.util";

export function TimelineSearchParamsReader({
  onInitialParams,
}: {
  onInitialParams: (scope: string | null, focus: string | null) => void;
}) {
  const searchParams = useSearchParams();
  const didReadRef = useRef(false);

  useEffect(() => {
    if (didReadRef.current) return;
    didReadRef.current = true;
    const scope = searchParams.get(URL_QUERY_SCOPE)?.trim() || null;
    const focus = searchParams.get(URL_QUERY_FOCUS)?.trim() || null;
    if (!scope && !focus) return;
    void Promise.resolve().then(() => {
      onInitialParams(scope, focus);
    });
  }, [searchParams, onInitialParams]);

  return null;
}

export function TimelineRealmStatusCard({
  isLoading,
  errorMessage,
  onRetry,
}: {
  isLoading: boolean;
  errorMessage: string | null;
  onRetry: () => void;
}) {
  if (isLoading) {
    return (
      <div
        className="rounded-2xl border border-[#E2D5B8] bg-[#FFFDF8]/95 p-6 shadow-[0_8px_24px_rgba(61,32,20,0.05)]"
        role="status"
        aria-live="polite"
      >
        <div className="mb-5 flex items-center gap-2.5 text-sm font-semibold text-[#7A1F24]">
          <Loader2 size={18} className="animate-spin" />
          <span>Đang tải dữ liệu nhánh lịch sử...</span>
        </div>
        <div className="space-y-4">
          <div className="h-5 w-52 animate-pulse rounded bg-[#E8DEC5]" />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-28 animate-pulse rounded-xl border border-[#EAE0C8] bg-[#FAF5E6]" />
            <div className="h-28 animate-pulse rounded-xl border border-[#EAE0C8] bg-[#FAF5E6]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sk-empty" role="alert">
      <Landmark size={36} />
      <Heading>Không thể tải nhánh lịch sử</Heading>
      <p>{errorMessage ?? REALM_LOAD_ERROR_MESSAGE}</p>
      <Button className="sk-primary" onClick={onRetry}>
        <RotateCcw size={15} /> Thử lại
      </Button>
    </div>
  );
}

export function TimelineExplorerIntroHeader({
  bookmarksOnly,
  isCompareMode,
  activeRealmOverview,
  viewMode,
  onChangeViewMode,
}: {
  bookmarksOnly: boolean;
  isCompareMode: boolean;
  activeRealmOverview?: string | null;
  viewMode: TimelineViewMode;
  onChangeViewMode: (nextMode: TimelineViewMode) => void;
}) {
  return (
    <div className="sk-explorer-intro">
      <div>
        <Heading level={1} className="font-[family-name:var(--font-heading)] text-2xl sm:text-3xl font-extrabold text-[var(--text-body)] tracking-tight">
          {bookmarksOnly ? "Dấu mốc đã lưu" : "Dòng chảy lịch sử ngàn năm"}
        </Heading>
        <p>{!bookmarksOnly && !isCompareMode && activeRealmOverview ? activeRealmOverview : "Mỗi thời kỳ là một chương. Mỗi dấu mốc là một câu chuyện."}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="sk-view-toggle" data-tour="timeline-view-toggle">
          <Button className={viewMode === TimelineViewMode.VERTICAL ? SK_SELECTED_CLASS : ""} onClick={() => onChangeViewMode(TimelineViewMode.VERTICAL)}><ArrowDownUp size={15} /> Trục dọc</Button>
          <Button className={viewMode === TimelineViewMode.HORIZONTAL ? SK_SELECTED_CLASS : ""} onClick={() => onChangeViewMode(TimelineViewMode.HORIZONTAL)}><ArrowRight size={16} /> Trục ngang</Button>
          <Button className={isCompareMode ? SK_SELECTED_CLASS : ""} onClick={() => onChangeViewMode(TimelineViewMode.COMPARE)}><Columns2 size={15} /> So sánh</Button>
        </div>
        <GuidedTourButton tourId={TourId.TIMELINE} variant={TourButtonVariant.LIGHT_TOOLBAR} />
      </div>
    </div>
  );
}

export function TimelineFloatingTocButton({
  visible,
  hasRealmSwitch,
  eraCount,
  onOpen,
}: {
  visible: boolean;
  hasRealmSwitch: boolean;
  eraCount: number;
  onOpen: () => void;
}) {
  if (!visible) return null;
  const mobilePos = hasRealmSwitch ? "right-3 bottom-20" : "bottom-4 left-3";
  return (
    <button type="button" className={`fixed z-40 flex cursor-pointer items-center gap-1.5 rounded-full border border-[#E2D5B8] bg-[#FFFCF5]/95 px-3.5 py-2 text-xs font-bold text-[#7A1F24] shadow-lg backdrop-blur-xs transition hover:bg-[#F5EEDC] md:top-1/2 md:right-0 md:bottom-auto md:left-auto md:-translate-y-1/2 md:rounded-l-xl md:rounded-r-none md:border-r-0 md:px-3 md:py-2.5 md:hover:pr-4 ${mobilePos}`} onClick={onOpen} title="Mục lục thời kỳ lịch sử" aria-label="Mở mục lục thời kỳ">
      <BookOpen size={15} /><span>Mục lục</span>
      {eraCount > 0 && <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7A1F24] px-1 text-[10px] font-extrabold text-white">{eraCount}</span>}
    </button>
  );
}

function TimelineServerSearchView({
  results,
  total,
  hasMore,
  loading,
  loadingMore,
  error,
  onDetail,
  onLoadMore,
  onReset,
}: {
  results: PublicTimelineSearchNodeItem[];
  total: number;
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  onDetail: (d: TimelineDetailPayload) => void;
  onLoadMore: () => void;
  onReset: () => void;
}) {
  if (loading && results.length === 0) return <TimelineRealmStatusCard isLoading errorMessage={null} onRetry={onReset} />;
  if (error && results.length === 0) {
    return <div className="sk-empty" role="alert"><Search size={36} /><Heading>Không thể tìm kiếm</Heading><p>{error}</p><Button className="sk-primary" onClick={onReset}>Xóa bộ lọc <X size={15} /></Button></div>;
  }
  if (!loading && results.length === 0) {
    return <div className="sk-empty"><Search size={36} /><Heading>Chưa tìm thấy dấu mốc</Heading><p>Thử một từ khóa khác hoặc mở rộng bộ lọc của bạn.</p><Button className="sk-primary" onClick={onReset}>Xóa bộ lọc <X size={15} /></Button></div>;
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-stone-600">
        <span>Tìm thấy {total.toLocaleString("vi-VN")} dấu mốc phù hợp</span>
        {loading && <Loader2 size={14} className="animate-spin text-[#7A1F24]" />}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {results.map((item) => {
          const event: TimelineEvent = { id: item.id, dateLabel: item.dateLabel, dateNote: item.dateText ?? undefined, year: item.year, era: item.topicName ?? item.timelineTitle, subEra: item.timelineTitle, category: "", categoryCode: "", title: item.title, slug: item.primaryArticleSlug, summary: item.description || "Chưa có mô tả cho dấu mốc này.", imageUrl: item.imageUrl ?? undefined, tags: [], tagItems: [], relatedArticles: [] };
          const node: TimeNode = { id: `node-${item.id}`, subEraId: item.timelineId, dateLabel: item.dateLabel, sortYear: item.year, events: [event] };
          return (
            <button key={item.id} type="button" onClick={() => onDetail({ event, node, selectedArticle: null })} className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-[#E2D5B8] bg-[#FFFDF8] p-4 text-left transition hover:border-[#7A1F24]">
              <span className="text-[11px] font-bold text-[#7A1F24]">{item.dateLabel} · {item.timelineTitle}</span>
              <span className="text-sm font-bold text-[#2D1A10]">{item.title}</span>
              {item.description && <span className="line-clamp-2 text-xs text-stone-600">{item.description}</span>}
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="text-center text-xs font-medium text-[#7A1F24]">{error}</p>}
      {hasMore && (
        <div className="flex justify-center pt-2">
          <button type="button" disabled={loadingMore} onClick={onLoadMore} className="sk-button !inline-flex !items-center !gap-1.5 !rounded-full !px-5 !py-2 text-xs font-bold text-[#7A1F24] border border-[#D4AE67] bg-[#FAF5E6] hover:bg-[#F5EEDC] cursor-pointer disabled:opacity-60">
            {loadingMore && <Loader2 size={13} className="animate-spin" />}
            <span>{loadingMore ? "Đang tải..." : "+ Xem thêm kết quả"}</span>
          </button>
        </div>
      )}
    </section>
  );
}

export function TimelineExplorerMainView({
  viewMode, isRealmLoading, realmLoadError, onRetryRealmLoad, rootEras, realmSummaries,
  compareScopeOptions,
  compareEventPredicate, allNodesCount, visibleNodes, visibleSubs, selectedNode, eras,
  activeRealmId, hasAnyActiveFilter, query, categoryIds, tagIds, filterKey, bookmarksOnly,
  compact, saved, progress, onDetail, onSave, onSelectNode, onActive, onFocusToc, onReset,
  loadingSubSlug, nodeLoadErrorBySlug, onLoadMoreNodes, isServerSearchActive,
  searchResults, searchTotal, searchHasMore, searchLoading, searchLoadingMore,
  searchError, onLoadMoreSearch,
}: {
  viewMode: TimelineViewMode;
  isRealmLoading: boolean;
  realmLoadError: string | null;
  onRetryRealmLoad: () => void;
  rootEras: Era[];
  realmSummaries?: readonly TimelineRealmSummary[];
  compareScopeOptions?: readonly CompareScopeOption[];
  compareEventPredicate: (ev: TimelineEvent) => boolean;
  allNodesCount: number;
  visibleNodes: TimeNode[];
  visibleSubs: SubEra[];
  selectedNode: TimeNode | null;
  eras: Era[];
  activeRealmId: string | null;
  hasAnyActiveFilter: boolean;
  query: string;
  categoryIds?: readonly string[];
  tagIds?: readonly string[];
  filterKey: string;
  bookmarksOnly: boolean;
  compact: boolean;
  saved: string[];
  progress: ReturnType<typeof useSpring>;
  onDetail: (d: TimelineDetailPayload) => void;
  onSave: (id: string) => void;
  onSelectNode: (id: string) => void;
  onActive: (id: string) => void;
  onFocusToc?: (tocId: string) => void;
  onReset: () => void;
  loadingSubSlug: string | null;
  nodeLoadErrorBySlug: ReadonlyMap<string, string>;
  onLoadMoreNodes: (sub: SubEra) => void;
  isServerSearchActive: boolean;
  searchResults: PublicTimelineSearchNodeItem[];
  searchTotal: number;
  searchHasMore: boolean;
  searchLoading: boolean;
  searchLoadingMore: boolean;
  searchError: string | null;
  onLoadMoreSearch: () => void;
}) {
  if (isRealmLoading) return <TimelineRealmStatusCard isLoading errorMessage={null} onRetry={onRetryRealmLoad} />;
  if (realmLoadError) return <TimelineRealmStatusCard isLoading={false} errorMessage={realmLoadError} onRetry={onRetryRealmLoad} />;
  if (viewMode === TimelineViewMode.COMPARE) {
    return (
      <TimelineCompareView
        rootEras={rootEras}
        realmSummaries={realmSummaries}
        compareScopeOptions={compareScopeOptions}
        searchQuery={query}
        categoryIds={categoryIds}
        tagIds={tagIds}
        matchesEventPredicate={compareEventPredicate}
        onDetail={onDetail}
        onSave={onSave}
        saved={saved}
      />
    );
  }
  if (isServerSearchActive) {
    return (
      <TimelineServerSearchView
        results={searchResults}
        total={searchTotal}
        hasMore={searchHasMore}
        loading={searchLoading}
        loadingMore={searchLoadingMore}
        error={searchError}
        onDetail={onDetail}
        onLoadMore={onLoadMoreSearch}
        onReset={onReset}
      />
    );
  }
  if (allNodesCount === 0) {
    return (
      <div className="sk-empty">
        <Landmark size={36} />
        <Heading>Chưa có dấu mốc nào được xuất bản</Heading>
        <p>Dòng thời gian sẽ hiển thị khi có sự kiện được xuất bản trong hệ thống.</p>
      </div>
    );
  }
  if (visibleNodes.length === 0) {
    return (
      <div className="sk-empty">
        <Search size={36} />
        <Heading>Chưa tìm thấy dấu mốc</Heading>
        <p>Thử một từ khóa khác hoặc mở rộng bộ lọc của bạn.</p>
        <Button className="sk-primary" onClick={onReset}>
          Xóa bộ lọc <X size={15} />
        </Button>
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div key={viewMode} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}>
        {viewMode === TimelineViewMode.HORIZONTAL ? (
          <HorizontalExplorer visibleNodes={visibleNodes.filter((n) => n.events.length)} selectedNode={selectedNode!} onSelectNode={onSelectNode} subs={visibleSubs} eras={eras} onDetail={onDetail} onSave={onSave} saved={saved} />
        ) : (
          eras.map((e, ei) => {
            const isSingleSub = e.subEras.length === 1;
            const eraResetKey = `${e.id}-${query}-${filterKey}-${bookmarksOnly}`;
            return (
              <EraSection
                key={`${activeRealmId ?? "all"}-${e.id}-${hasAnyActiveFilter ? "filtered" : "all"}`}
                title={e.title}
                slug={e.slug}
                period={e.periodLabel}
                index={ei}
                overview={e.overview}
                defaultOpen={ei === 0 || eras.length === 1 || hasAnyActiveFilter}
              >
                <motion.div
                  key="spine-progress"
                  className="sk-spine-progress"
                  style={{ scaleY: progress }}
                />
                <LazySubEraList
                  subEras={e.subEras}
                  resetKey={eraResetKey}
                  renderSubEra={(s) => {
                    const isDuplicateTitle =
                      isSingleSub ||
                      s.id === e.id ||
                      Boolean(e.topicId && s.topicId === e.topicId) ||
                      s.title.trim().toLowerCase() === e.title.trim().toLowerCase();
                    return (
                      <SubEraSection
                        key={`${s.id}-${query}-${filterKey}-${bookmarksOnly}`}
                        subEra={s}
                        compact={compact}
                        onDetail={onDetail}
                        onSave={onSave}
                        saved={saved}
                        onActive={onActive}
                        hideSubHeading={isDuplicateTitle}
                        ancestors={resolveSubEraAncestors(s, e)}
                        onFocusToc={onFocusToc}
                        onLoadMoreNodes={onLoadMoreNodes}
                        loadingMore={loadingSubSlug === s.slug}
                        loadMoreError={nodeLoadErrorBySlug.get(s.slug) ?? null}
                      />
                    );
                  }}
                />
              </EraSection>
            );
          })
        )}
      </motion.div>
    </AnimatePresence>
  );
}
