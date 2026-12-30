'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  type PublicEventSummaryDto,
  type PublicPeriodDetailDto,
  type PublicRelatedArticleChipDto,
} from '@/services/entities/landing.service';
import { shortPeriodName } from '@/features/landing/landing.adapter';
import { normalizeSearch } from '@/features/search/search-index';
import { useEventCategories } from '@/hooks/useEventCategories';
import { FilterDialog, toggleValue } from '@/components/filters/ChipFilter';
import {
  computeRecursiveCategoryBranchCounts,
  getDeepestCategoryIds,
  resolveEffectiveCategorySelectionIds,
  selectSingleRootCategory,
  toggleSubCategoryNode,
} from '@/components/filters/CategoryHierarchyFilterSection';
import {
  activePublicFacetFilterCount,
  computeTagFacetsFromItems,
  EMPTY_PUBLIC_CONTENT_FACET_FILTERS,
  matchesSelectedTags,
  PublicContentFilterSections,
  type PublicContentFacetFilterState,
} from '@/components/filters/PublicContentFilterSections';
import {
  ArticleQuickPreviewSheet,
  type ArticlePreviewSheetContext,
} from '@/components/timeline/ArticleQuickPreviewSheet';
import { PeriodArchiveGrid } from './PeriodArchiveGrid';
import {
  EventStreamViewMode,
  PERIOD_ARCHIVE_HASH,
  PeriodStreamTab,
  resolveInitialPeriodStreamTab,
} from '../utils/period-detail-format.util';
import {
  ALL_STAGES_FILTER,
  DIRECT_STAGE_FILTER,
  EVENTS_PAGE_STEP,
  INITIAL_EVENTS_VISIBLE,
  PERIOD_ROUTES,
  belongsToChildStage,
  eventYearLabel,
  groupEventsByStage,
  groupEventsByYearBucket,
  matchesSearchNeedle,
  orderEventsWithDirectFirst,
  resolvePeriodItemCategoryId,
} from '../utils/period-detail.util';
import {
  PeriodEventListItem,
  PeriodYearBucketGroup,
  TimeRuler,
} from './PeriodEventCardsParts';
import '@/components/timeline/sk-timeline.css';

export {
  ALL_STAGES_FILTER,
  DIRECT_STAGE_FILTER,
  EventStreamViewMode,
  PERIOD_ARCHIVE_HASH,
  PERIOD_ROUTES,
  PeriodStreamTab,
  TimeRuler,
  eventYearLabel,
  groupEventsByStage,
  groupEventsByYearBucket,
  orderEventsWithDirectFirst,
  shortPeriodName,
};

function StagePillsScroller({
  periodChildren,
  stageCounts,
  totalCount,
  directCount,
  selectedStageId,
  onSelectStage,
}: {
  periodChildren: PublicPeriodDetailDto['children'];
  stageCounts: Map<string, number>;
  totalCount: number;
  directCount: number;
  selectedStageId: string;
  onSelectStage: (stageId: string) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false });

  const syncScrollEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setScrollEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const rafId = window.requestAnimationFrame(syncScrollEdges);
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncScrollEdges) : null;
    observer?.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [periodChildren.length, syncScrollEdges]);

  const scrollByStep = (direction: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: direction * 240, behavior: 'smooth' });
  };

  return (
    <div className="pd-stage-pills-wrap">
      {scrollEdges.left && (
        <button
          type="button"
          className="pd-stage-pills-nav"
          aria-label="Cuộn giai đoạn sang trái"
          onClick={() => scrollByStep(-1)}
        >
          <ChevronLeft size={15} />
        </button>
      )}
      <div
        ref={scrollerRef}
        onScroll={syncScrollEdges}
        className="pd-stage-pills"
        role="tablist"
        aria-label="Lọc nhanh theo giai đoạn"
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedStageId === ALL_STAGES_FILTER}
          className={selectedStageId === ALL_STAGES_FILTER ? 'active' : ''}
          onClick={() => onSelectStage(ALL_STAGES_FILTER)}
        >
          Tất cả <small>{totalCount.toLocaleString('vi-VN')}</small>
        </button>
        {directCount > 0 && (
          <button
            type="button"
            role="tab"
            aria-selected={selectedStageId === DIRECT_STAGE_FILTER}
            className={selectedStageId === DIRECT_STAGE_FILTER ? 'active' : ''}
            onClick={() => onSelectStage(DIRECT_STAGE_FILTER)}
          >
            Gắn trực tiếp <small>{directCount.toLocaleString('vi-VN')}</small>
          </button>
        )}
        {periodChildren
          .filter((child) => (stageCounts.get(child.id) ?? 0) > 0)
          .map((child) => {
            const count = stageCounts.get(child.id) ?? 0;
            return (
              <button
                key={child.id}
                type="button"
                role="tab"
                aria-selected={selectedStageId === child.id}
                className={selectedStageId === child.id ? 'active' : ''}
                onClick={() => onSelectStage(child.id)}
              >
                {shortPeriodName(child.name)} <small>{count.toLocaleString('vi-VN')}</small>
              </button>
            );
          })}
      </div>
      {scrollEdges.right && (
        <button
          type="button"
          className="pd-stage-pills-nav"
          aria-label="Cuộn giai đoạn sang phải"
          onClick={() => scrollByStep(1)}
        >
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}

export function EventStream({ period }: { period: PublicPeriodDetailDto }) {
  const eventCategories = useEventCategories();
  const curatedMilestones = useMemo(
    () => period.events.filter((e) => e.isCuratedNode !== false),
    [period.events],
  );
  const archiveItems = useMemo(
    () =>
      period.archiveArticles ??
      period.events.filter((e) => e.isCuratedNode === false),
    [period.archiveArticles, period.events],
  );
  const hasBothTabs = curatedMilestones.length > 0 && archiveItems.length > 0;

  const initialTab = resolveInitialPeriodStreamTab(
    curatedMilestones.length,
    archiveItems.length,
  );
  const [activeTab, setActiveTab] = useState<PeriodStreamTab>(initialTab);
  const [facetFilter, setFacetFilter] = useState<PublicContentFacetFilterState>(
    EMPTY_PUBLIC_CONTENT_FACET_FILTERS,
  );
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStageId, setSelectedStageId] = useState<string>(ALL_STAGES_FILTER);
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_EVENTS_VISIBLE);
  const [view, setView] = useState<EventStreamViewMode>(
    initialTab === PeriodStreamTab.MILESTONES
      ? EventStreamViewMode.CARDS
      : EventStreamViewMode.LIST,
  );
  const [previewContext, setPreviewContext] = useState<ArticlePreviewSheetContext | null>(null);

  const handleTabChange = (nextTab: PeriodStreamTab) => {
    setActiveTab(nextTab);
    setVisibleLimit(INITIAL_EVENTS_VISIBLE);
    setView(
      nextTab === PeriodStreamTab.MILESTONES
        ? EventStreamViewMode.CARDS
        : EventStreamViewMode.LIST,
    );
  };

  useEffect(() => {
    const syncTabFromHash = () => {
      if (
        typeof window !== 'undefined' &&
        window.location.hash === PERIOD_ARCHIVE_HASH &&
        archiveItems.length > 0
      ) {
        setActiveTab(PeriodStreamTab.ARCHIVE);
        setView(EventStreamViewMode.LIST);
        setVisibleLimit(INITIAL_EVENTS_VISIBLE);
        const anchor = document.getElementById('kho-tu-lieu');
        anchor?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    syncTabFromHash();
    window.addEventListener('hashchange', syncTabFromHash);
    return () => window.removeEventListener('hashchange', syncTabFromHash);
  }, [archiveItems.length]);

  const activeSourceItems =
    activeTab === PeriodStreamTab.MILESTONES ? curatedMilestones : archiveItems;
  const isArchiveTab = activeTab === PeriodStreamTab.ARCHIVE;
  const itemUnitLabel = isArchiveTab ? 'bài viết' : 'mốc';

  const openArticlePreview = (
    event: PublicEventSummaryDto,
    article: PublicRelatedArticleChipDto,
  ) => {
    setPreviewContext({
      article,
      milestoneTitle: event.title,
      milestoneDate: eventYearLabel(event),
      siblingArticles: event.relatedArticles ?? [],
    });
  };

  const fallbackEventRootId = useMemo(
    () => eventCategories.find((c) => !c.parentId)?.id ?? null,
    [eventCategories],
  );

  const normalizedQuery = useMemo(() => normalizeSearch(searchQuery.trim()), [searchQuery]);

  const searchMatchedEvents = useMemo(
    () => activeSourceItems.filter((e) => matchesSearchNeedle(e, normalizedQuery)),
    [activeSourceItems, normalizedQuery],
  );

  const branchCategoryCounts = useMemo(() => {
    const directCounts: Record<string, number> = {};
    for (const ev of searchMatchedEvents) {
      if (!matchesSelectedTags(ev, facetFilter.tags)) continue;
      const cid = resolvePeriodItemCategoryId(ev, eventCategories, fallbackEventRootId);
      if (cid) directCounts[cid] = (directCounts[cid] ?? 0) + 1;
    }
    return computeRecursiveCategoryBranchCounts(eventCategories, directCounts);
  }, [searchMatchedEvents, facetFilter.tags, eventCategories, fallbackEventRootId]);

  const tagOptions = useMemo(() => {
    const allowedIds = new Set(resolveEffectiveCategorySelectionIds(facetFilter, eventCategories));
    const categoryMatched =
      allowedIds.size === 0
        ? searchMatchedEvents
        : searchMatchedEvents.filter((ev) => {
            const cid = resolvePeriodItemCategoryId(ev, eventCategories, fallbackEventRootId);
            return Boolean(cid && allowedIds.has(cid));
          });
    return computeTagFacetsFromItems(categoryMatched);
  }, [searchMatchedEvents, facetFilter, eventCategories, fallbackEventRootId]);

  const tagNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of activeSourceItems) {
      for (const t of ev.tagItems ?? []) map.set(t.id, t.name);
    }
    return map;
  }, [activeSourceItems]);

  const filtered = useMemo(() => {
    const allowedIds = new Set(resolveEffectiveCategorySelectionIds(facetFilter, eventCategories));
    return searchMatchedEvents.filter((ev) => {
      if (allowedIds.size > 0) {
        const cid = resolvePeriodItemCategoryId(ev, eventCategories, fallbackEventRootId);
        if (!cid || !allowedIds.has(cid)) return false;
      }
      return matchesSelectedTags(ev, facetFilter.tags);
    });
  }, [searchMatchedEvents, facetFilter, eventCategories, fallbackEventRootId]);

  const countForDraft = (draft: PublicContentFacetFilterState): number => {
    const allowedIds = new Set(resolveEffectiveCategorySelectionIds(draft, eventCategories));
    return searchMatchedEvents.filter((ev) => {
      if (allowedIds.size > 0) {
        const cid = resolvePeriodItemCategoryId(ev, eventCategories, fallbackEventRootId);
        if (!cid || !allowedIds.has(cid)) return false;
      }
      return matchesSelectedTags(ev, draft.tags);
    }).length;
  };

  const activeCategoryIds = useMemo(() => {
    const deepest = getDeepestCategoryIds(facetFilter.subCategoryIds, eventCategories);
    if (deepest.length > 0) return deepest;
    return facetFilter.rootCategoryId ? [facetFilter.rootCategoryId] : [];
  }, [facetFilter, eventCategories]);

  const activeTotalCount = activePublicFacetFilterCount(
    facetFilter,
    eventCategories as unknown as Parameters<typeof activePublicFacetFilterCount>[1],
  );

  const catNameById = useMemo(
    () => new Map(eventCategories.map((c) => [c.id, c.name])),
    [eventCategories],
  );

  const handleRemoveActiveCategoryChip = (id: string) => {
    setFacetFilter((prev) => {
      if (prev.rootCategoryId === id && prev.subCategoryIds.length === 0) {
        return selectSingleRootCategory(prev, id);
      }
      return toggleSubCategoryNode(prev, id, eventCategories);
    });
    setVisibleLimit(INITIAL_EVENTS_VISIBLE);
  };

  const handleRemoveActiveTagChip = (tagId: string) => {
    setFacetFilter((prev) => ({ ...prev, tags: toggleValue(prev.tags, tagId) }));
    setVisibleLimit(INITIAL_EVENTS_VISIBLE);
  };

  const { ordered: orderedFiltered, directEvents } = useMemo(
    () => orderEventsWithDirectFirst(period, filtered),
    [period, filtered],
  );

  const stageCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const child of period.children) {
      map.set(
        child.id,
        filtered.filter((e) => belongsToChildStage(e, child)).length,
      );
    }
    return map;
  }, [period.children, filtered]);

  const stageScopedEvents = useMemo(() => {
    if (selectedStageId === ALL_STAGES_FILTER) return orderedFiltered;
    if (selectedStageId === DIRECT_STAGE_FILTER) return directEvents;
    const child = period.children.find((c) => c.id === selectedStageId);
    if (!child) return orderedFiltered;
    return orderedFiltered.filter((e) => belongsToChildStage(e, child));
  }, [selectedStageId, orderedFiltered, directEvents, period.children]);

  const displayedEvents = useMemo(
    () => stageScopedEvents.slice(0, visibleLimit),
    [stageScopedEvents, visibleLimit],
  );
  const remainingCount = Math.max(0, stageScopedEvents.length - displayedEvents.length);
  const groups = groupEventsByStage(period, displayedEvents, stageScopedEvents);

  if (curatedMilestones.length === 0 && archiveItems.length === 0) {
    return (
      <div className="pd-empty">
        Chưa có bài viết hay mốc thời gian nào được xuất bản cho thời kỳ này.
      </div>
    );
  }

  const isListView = view === EventStreamViewMode.LIST;

  return (
    <div id="kho-tu-lieu" className="pd-stream-wrapper">
      {hasBothTabs && (
        <div
          className="pd-stream-tabs"
          role="tablist"
          aria-label="Chuyển giữa Dòng mốc biên niên và Kho tư liệu giai đoạn"
        >
          <button
            type="button"
            role="tab"
            id="tab-moc-bien-nien"
            aria-selected={activeTab === PeriodStreamTab.MILESTONES}
            className={`pd-stream-tab ${activeTab === PeriodStreamTab.MILESTONES ? 'active' : ''}`}
            onClick={() => handleTabChange(PeriodStreamTab.MILESTONES)}
          >
            <CalendarClock size={15} />
            <span>Dòng mốc biên niên</span>
            <span className="pd-stream-tab-count">
              {curatedMilestones.length.toLocaleString('vi-VN')}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            id="tab-kho-tu-lieu"
            aria-selected={activeTab === PeriodStreamTab.ARCHIVE}
            className={`pd-stream-tab ${activeTab === PeriodStreamTab.ARCHIVE ? 'active' : ''}`}
            onClick={() => handleTabChange(PeriodStreamTab.ARCHIVE)}
          >
            <BookOpen size={15} />
            <span>Kho tư liệu giai đoạn</span>
            <span className="pd-stream-tab-count">
              {archiveItems.length.toLocaleString('vi-VN')}
            </span>
          </button>
        </div>
      )}

      <div className="pd-stream-toolbar">
        <label className="pd-stream-search">
          <Search size={15} />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleLimit(INITIAL_EVENTS_VISIBLE);
            }}
            placeholder="Tìm theo tiêu đề hoặc năm..."
            aria-label="Tìm tư liệu trong thời kỳ"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => setSearchQuery('')}
              className="pd-stream-search-clear"
            >
              <X size={14} />
            </button>
          )}
        </label>

        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
            activeTotalCount > 0
              ? 'border-[#7A1F24] bg-[#7A1F24] text-white shadow-2xs'
              : 'border-[#E2D5B8] bg-[#FAF6EA] text-[#2D1A10] hover:border-[#B8893F]'
          }`}
        >
          <SlidersHorizontal size={14} />
          <span>Bộ lọc</span>
          {activeTotalCount > 0 && (
            <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[10px] font-extrabold">
              {activeTotalCount}
            </span>
          )}
        </button>

        <div className="pd-view-toggle" role="group" aria-label="Kiểu hiển thị">
          <button
            type="button"
            className={isListView ? 'active' : ''}
            aria-pressed={isListView}
            onClick={() => setView(EventStreamViewMode.LIST)}
          >
            <List size={14} /> Danh sách
          </button>
          <button
            type="button"
            className={view === EventStreamViewMode.CARDS ? 'active' : ''}
            aria-pressed={view === EventStreamViewMode.CARDS}
            onClick={() => setView(EventStreamViewMode.CARDS)}
          >
            <LayoutGrid size={14} /> Thẻ chi tiết
          </button>
        </div>
      </div>

      {period.children.length > 0 && (
        <StagePillsScroller
          periodChildren={period.children}
          stageCounts={stageCounts}
          totalCount={filtered.length}
          directCount={directEvents.length}
          selectedStageId={selectedStageId}
          onSelectStage={(stageId) => {
            setSelectedStageId(stageId);
            setVisibleLimit(INITIAL_EVENTS_VISIBLE);
          }}
        />
      )}

      {activeTotalCount > 0 && (
        <div className="pd-active-detail-bar mb-4">
          <span className="pd-sub-chips-label">Đang lọc:</span>
          {activeCategoryIds.map((id) => (
            <button
              key={`cat-${id}`}
              type="button"
              className="pd-active-detail-pill"
              onClick={() => handleRemoveActiveCategoryChip(id)}
              title="Bấm để gỡ chuyên mục này"
            >
              <span>{catNameById.get(id) ?? id}</span>
              <X size={12} />
            </button>
          ))}
          {facetFilter.tags.map((tid) => (
            <button
              key={`tag-${tid}`}
              type="button"
              className="pd-active-detail-pill"
              onClick={() => handleRemoveActiveTagChip(tid)}
              title="Bấm để gỡ chủ điểm này"
            >
              <span>{tagNameById.get(tid) ?? `#${tid}`}</span>
              <X size={12} />
            </button>
          ))}
          <button
            type="button"
            className="pd-chip-clear"
            onClick={() => {
              setFacetFilter(EMPTY_PUBLIC_CONTENT_FACET_FILTERS);
              setVisibleLimit(INITIAL_EVENTS_VISIBLE);
            }}
          >
            <X size={13} /> Bỏ lọc
          </button>
        </div>
      )}

      <FilterDialog
        open={filterOpen}
        value={facetFilter}
        empty={EMPTY_PUBLIC_CONTENT_FACET_FILTERS}
        countFor={countForDraft}
        onApply={(next) => {
          setFacetFilter(next);
          setVisibleLimit(INITIAL_EVENTS_VISIBLE);
          setFilterOpen(false);
        }}
        onClose={() => setFilterOpen(false)}
      >
        {(draft, setDraft) => (
          <PublicContentFilterSections
            draft={draft}
            setDraft={setDraft}
            categories={eventCategories as unknown as Parameters<typeof PublicContentFilterSections>[0]['categories']}
            branchCategoryCounts={branchCategoryCounts}
            tagOptions={tagOptions}
            rootUnitLabel={itemUnitLabel}
            subUnitLabel={itemUnitLabel}
            tagUnitLabel={itemUnitLabel}
            hideZeroRoots
          />
        )}
      </FilterDialog>

      <div className="pd-stream">
        {groups.map((g) => (
          <section key={g.id} className="pd-stream-group">
            <div className="pd-stream-group-head">
              <div>
                <h3>{g.title}</h3>
                <span>
                  {g.years ? `${g.years} · ` : ''}
                  {g.events.length < g.totalInStage
                    ? `Hiển thị ${g.events.length} / ${g.totalInStage.toLocaleString('vi-VN')} ${itemUnitLabel}`
                    : `${g.totalInStage.toLocaleString('vi-VN')} ${itemUnitLabel}`}
                </span>
              </div>
              {g.href && (
                <Link href={g.href}>
                  Xem giai đoạn <ArrowRight size={14} />
                </Link>
              )}
            </div>
            {isArchiveTab ? (
              <PeriodArchiveGrid events={g.events} view={view} categories={eventCategories} />
            ) : isListView ? (
              <ol className="pd-event-list">
                {g.events.map((e) => (
                  <PeriodEventListItem
                    key={e.id}
                    event={e}
                    categories={eventCategories}
                    onPreviewArticle={(art) => openArticlePreview(e, art)}
                  />
                ))}
              </ol>
            ) : (
              <ol className="pd-year-stream">
                {groupEventsByYearBucket(g.events).map((bucket) => (
                  <PeriodYearBucketGroup
                    key={`${g.id}-${bucket.key}`}
                    bucket={bucket}
                    categories={eventCategories}
                    onPreviewArticle={openArticlePreview}
                  />
                ))}
              </ol>
            )}
          </section>
        ))}
        {groups.length === 0 && (
          <div className="pd-empty">Không tìm thấy {itemUnitLabel} phù hợp với bộ lọc hiện tại.</div>
        )}
        {remainingCount > 0 && (
          <div className="pd-load-more">
            <button type="button" className="pd-load-more-btn" onClick={() => setVisibleLimit((prev) => prev + EVENTS_PAGE_STEP)}>
              Xem thêm {Math.min(EVENTS_PAGE_STEP, remainingCount)} {itemUnitLabel} (còn {remainingCount.toLocaleString('vi-VN')})
            </button>
            <button type="button" className="pd-load-more-all" onClick={() => setVisibleLimit(stageScopedEvents.length)}>
              Hiện tất cả ({stageScopedEvents.length.toLocaleString('vi-VN')})
            </button>
          </div>
        )}
      </div>
      <ArticleQuickPreviewSheet
        context={previewContext}
        onClose={() => setPreviewContext(null)}
        onSelectArticle={(article) => setPreviewContext((prev) => (prev ? { ...prev, article } : null))}
      />
    </div>
  );
}
