'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarClock, Layers, LayoutGrid, List, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  type PublicPeriodDetailDto,
  type PublicEventSummaryDto,
  type PublicRelatedArticleChipDto,
} from '@/services/entities/landing.service';
import { formatYear, shortPeriodName } from '@/features/landing/landing.adapter';
import { normalizeSearch } from '@/features/search/search-index';
import { useEventCategories, type EventCategoryItem } from '@/hooks/useEventCategories';
import { RemoteImage } from '@/components/common/CommonUi';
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
import { resolvePeriodEventCategory } from '../utils/period-category-filter.strategy';
import { AttachedArticlesList } from '@/components/timeline/AttachedArticlesList';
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
import '@/components/timeline/sk-timeline.css';

export { EventStreamViewMode, PERIOD_ARCHIVE_HASH, PeriodStreamTab };

export { formatYear, shortPeriodName };

export const PERIOD_ROUTES = {
  PERIOD: (slug: string) => `/giai-doan/${slug}`,
  EVENT: (slug: string) => `/bai-viet/${slug}`,
  ARTICLE: (slug: string) => `/bai-viet/${slug}`,
  TIMELINE: '/dong-thoi-gian',
} as const;

const INITIAL_EVENTS_VISIBLE = 20;
const EVENTS_PAGE_STEP = 20;
const INITIAL_CARDS_PER_YEAR = 2;
const STEP_CARDS_PER_YEAR = 3;
const CHRONOLOGICAL_NOTE_RE = /(\d|TCN|thế\s*kỷ|năm|khoảng)/i;

export function eventYearLabel(event: PublicEventSummaryDto): string {
  const note = event.eventDateNote?.trim();
  if (note && note.length <= 24 && CHRONOLOGICAL_NOTE_RE.test(note)) {
    return note;
  }
  if (event.endYear !== null && event.endYear !== undefined && event.endYear !== event.startYear) {
    return `${formatYear(event.startYear)} – ${formatYear(event.endYear)}`;
  }
  return formatYear(event.startYear);
}

export interface YearEventBucket {
  key: string;
  startYear: number;
  yearLabel: string;
  events: PublicEventSummaryDto[];
}

export function groupEventsByYearBucket(events: PublicEventSummaryDto[]): YearEventBucket[] {
  const result: YearEventBucket[] = [];
  const articleBucketsByYear = new Map<number, YearEventBucket>();

  for (const event of events) {
    if (event.isCuratedNode) {
      result.push({
        key: `curated-${event.id}`,
        startYear: event.startYear,
        yearLabel: eventYearLabel(event),
        events: [event],
      });
      continue;
    }

    const existing = articleBucketsByYear.get(event.startYear);
    if (existing) {
      existing.events.push(event);
    } else {
      const bucket: YearEventBucket = {
        key: `year-${event.startYear}`,
        startYear: event.startYear,
        yearLabel: event.startYear ? formatYear(event.startYear) : eventYearLabel(event),
        events: [event],
      };
      articleBucketsByYear.set(event.startYear, bucket);
      result.push(bucket);
    }
  }

  return result;
}

function resolveCardDatePill(event: PublicEventSummaryDto, bucketYearLabel: string): string | null {
  const note = event.eventDateNote?.trim();
  if (note && note !== bucketYearLabel) {
    return note;
  }
  if (event.endYear !== null && event.endYear !== undefined && event.endYear !== event.startYear) {
    return `${formatYear(event.startYear)} – ${formatYear(event.endYear)}`;
  }
  return null;
}

export interface EventGroup {
  id: string;
  title: string;
  years: string;
  href: string | null;
  totalInStage: number;
  events: PublicEventSummaryDto[];
}

export const ALL_STAGES_FILTER = 'ALL';
export const DIRECT_STAGE_FILTER = '__DIRECT__';

function belongsToChildStage(event: PublicEventSummaryDto, child: PublicPeriodDetailDto['children'][number]): boolean {
  return event.stageId === child.id || event.periodSlug === child.slug;
}

/** Ưu tiên xếp các mốc gắn trực tiếp thời kỳ lên đầu trước khi cắt phân trang. */
export function orderEventsWithDirectFirst(
  period: Pick<PublicPeriodDetailDto, 'children'>,
  events: PublicEventSummaryDto[],
): {
  ordered: PublicEventSummaryDto[];
  directEvents: PublicEventSummaryDto[];
  childEvents: PublicEventSummaryDto[];
} {
  if (period.children.length === 0) {
    return { ordered: events, directEvents: [], childEvents: events };
  }
  const directEvents: PublicEventSummaryDto[] = [];
  const childEvents: PublicEventSummaryDto[] = [];
  for (const event of events) {
    const inChild = period.children.some((child) => belongsToChildStage(event, child));
    if (inChild) childEvents.push(event);
    else directEvents.push(event);
  }
  return {
    ordered: [...directEvents, ...childEvents],
    directEvents,
    childEvents,
  };
}

export function groupEventsByStage(
  period: PublicPeriodDetailDto,
  visibleEvents: PublicEventSummaryDto[],
  allFilteredEvents: PublicEventSummaryDto[] = visibleEvents,
): EventGroup[] {
  const groups: EventGroup[] = period.children.map((child) => {
    const totalInStage = allFilteredEvents.filter((e) => belongsToChildStage(e, child)).length;
    return {
      id: child.id,
      title: shortPeriodName(child.name),
      years: child.timeLabel,
      href: PERIOD_ROUTES.PERIOD(child.slug),
      totalInStage,
      events: visibleEvents.filter((e) => belongsToChildStage(e, child)),
    };
  });
  const isChildMatched = (e: PublicEventSummaryDto) =>
    period.children.some((child) => belongsToChildStage(e, child));
  const direct = visibleEvents.filter((e) => !isChildMatched(e));
  const totalDirect = allFilteredEvents.filter((e) => !isChildMatched(e)).length;
  if (direct.length) {
    groups.unshift({
      id: period.id,
      title: period.children.length ? 'Gắn trực tiếp thời kỳ' : shortPeriodName(period.name),
      years: period.timeLabel,
      href: null,
      totalInStage: totalDirect,
      events: direct,
    });
  }
  return groups.filter((g) => g.events.length);
}

function resolvePeriodItemCategoryId(
  event: PublicEventSummaryDto,
  categories: EventCategoryItem[],
  fallbackEventRootId: string | null,
): string | null {
  const primaryId = event.categoryIds?.[0];
  if (primaryId) return primaryId;
  const raw = event.category?.trim();
  if (raw) {
    const matched = categories.find((c) => c.id === raw || c.slug === raw || c.name === raw);
    if (matched) return matched.id;
  }
  return fallbackEventRootId;
}

function matchesSearchNeedle(event: PublicEventSummaryDto, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const hay = normalizeSearch(`${event.title} ${eventYearLabel(event)} ${event.description ?? ''}`);
  return hay.includes(normalizedQuery);
}

/** Dòng mốc biên niên CMS & Kho tư liệu giai đoạn (tách rạch ròi 2 tab, dùng chung Bộ lọc Chuyên mục + Tag). */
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
        <div className="pd-stage-pills" role="tablist" aria-label="Lọc nhanh theo giai đoạn">
          <button
            type="button"
            role="tab"
            aria-selected={selectedStageId === ALL_STAGES_FILTER}
            className={selectedStageId === ALL_STAGES_FILTER ? 'active' : ''}
            onClick={() => {
              setSelectedStageId(ALL_STAGES_FILTER);
              setVisibleLimit(INITIAL_EVENTS_VISIBLE);
            }}
          >
            Tất cả <small>{filtered.length.toLocaleString('vi-VN')}</small>
          </button>
          {directEvents.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={selectedStageId === DIRECT_STAGE_FILTER}
              className={selectedStageId === DIRECT_STAGE_FILTER ? 'active' : ''}
              onClick={() => {
                setSelectedStageId(DIRECT_STAGE_FILTER);
                setVisibleLimit(INITIAL_EVENTS_VISIBLE);
              }}
            >
              Gắn trực tiếp <small>{directEvents.length.toLocaleString('vi-VN')}</small>
            </button>
          )}
          {period.children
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
                  onClick={() => {
                    setSelectedStageId(child.id);
                    setVisibleLimit(INITIAL_EVENTS_VISIBLE);
                  }}
                >
                  {shortPeriodName(child.name)} <small>{count.toLocaleString('vi-VN')}</small>
                </button>
              );
            })}
        </div>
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
              <PeriodArchiveGrid
                events={g.events}
                view={view}
                categories={eventCategories}
              />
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
            <button
              type="button"
              className="pd-load-more-btn"
              onClick={() => setVisibleLimit((prev) => prev + EVENTS_PAGE_STEP)}
            >
              Xem thêm {Math.min(EVENTS_PAGE_STEP, remainingCount)} {itemUnitLabel} (còn {remainingCount.toLocaleString('vi-VN')})
            </button>
            <button
              type="button"
              className="pd-load-more-all"
              onClick={() => setVisibleLimit(stageScopedEvents.length)}
            >
              Hiện tất cả ({stageScopedEvents.length.toLocaleString('vi-VN')})
            </button>
          </div>
        )}
      </div>

      <ArticleQuickPreviewSheet
        context={previewContext}
        onClose={() => setPreviewContext(null)}
        onSelectArticle={(article) =>
          setPreviewContext((prev) => (prev ? { ...prev, article } : null))
        }
      />
    </div>
  );
}

function PeriodEventListItem({
  event: e,
  categories,
  onPreviewArticle,
}: {
  event: PublicEventSummaryDto;
  categories: EventCategoryItem[];
  onPreviewArticle: (article: PublicRelatedArticleChipDto) => void;
}) {
  const related = e.relatedArticles ?? [];
  const catLabel = resolvePeriodEventCategory(categories, e).leafLabel;
  return (
    <li id={`ev-${e.id}`}>
      <span className="pd-event-list-year">{eventYearLabel(e)}</span>
      <div>
        {e.slug ? <Link href={PERIOD_ROUTES.EVENT(e.slug)}>{e.title}</Link> : <strong>{e.title}</strong>}
        <small>{catLabel}</small>
        {related.length > 0 && (
          <div className="pd-attached-chips">
            <span className="pd-attached-label">
              <BookOpen size={11} /> {related.length} bài đính kèm:
            </span>
            {related.slice(0, 4).map((r) => (
              <button
                key={r.id}
                type="button"
                className="pd-attached-chip pd-attached-chip-btn"
                onClick={() => onPreviewArticle(r)}
                title={`Xem nhanh tóm tắt: ${r.title}`}
              >
                {r.title}
              </button>
            ))}
            {related.length > 4 && (
              <span className="pd-attached-more">+{related.length - 4}</span>
            )}
          </div>
        )}
      </div>
      {e.slug && (
        <Link href={PERIOD_ROUTES.EVENT(e.slug)} className="pd-event-list-go" aria-label={`Đọc ${e.title}`}>
          <ArrowRight size={16} />
        </Link>
      )}
    </li>
  );
}

function PeriodEventCardArticle({
  event: e,
  categories,
  bucketYearLabel,
  siblingCount,
  onPreviewArticle,
}: {
  event: PublicEventSummaryDto;
  categories: EventCategoryItem[];
  bucketYearLabel: string;
  siblingCount: number;
  onPreviewArticle: (article: PublicRelatedArticleChipDto) => void;
}) {
  const related = e.relatedArticles ?? [];
  const catLabel = resolvePeriodEventCategory(categories, e).leafLabel;
  const datePill = resolveCardDatePill(e, bucketYearLabel);

  return (
    <article id={`ev-${e.id}`}>
      {e.imageUrl && <RemoteImage src={e.imageUrl} alt="" />}
      <div>
        <div className="pd-card-meta-row">
          <span className="pd-tag">{catLabel}</span>
          {datePill && <span className="pd-card-date-pill">{datePill}</span>}
        </div>
        <h4>{e.slug ? <Link href={PERIOD_ROUTES.EVENT(e.slug)}>{e.title}</Link> : e.title}</h4>
        {e.description && <p>{e.description}</p>}
        <AttachedArticlesList
          articles={related}
          initialLimit={3}
          onPreviewArticle={onPreviewArticle}
        />
        <div className="pd-card-footer">
          <span className="pd-card-siblings">
            {siblingCount > 1 && (
              <>
                <Layers size={13} />
                <span>{siblingCount} sự kiện cùng mốc</span>
              </>
            )}
          </span>
          {e.slug && (
            <Link href={PERIOD_ROUTES.EVENT(e.slug)} className="pd-card-open">
              <span>Mở hồ sơ</span>
              <ArrowRight size={13} />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

function YearGroupMoreBar({
  total,
  visibleCount,
  onExpandStep,
  onExpandAll,
  onCollapse,
}: {
  total: number;
  visibleCount: number;
  onExpandStep: () => void;
  onExpandAll: () => void;
  onCollapse: () => void;
}) {
  if (total <= INITIAL_CARDS_PER_YEAR) return null;
  const remaining = total - visibleCount;

  return (
    <div className="pd-year-more-bar">
      {remaining > 0 ? (
        <>
          <button type="button" className="pd-year-more-btn" onClick={onExpandStep}>
            <Plus size={14} />
            <span>Xem thêm {Math.min(STEP_CARDS_PER_YEAR, remaining)} bài viết</span>
          </button>
          {remaining > STEP_CARDS_PER_YEAR && (
            <button type="button" className="pd-year-more-btn is-solid" onClick={onExpandAll}>
              Xem tất cả ({total})
            </button>
          )}
        </>
      ) : (
        <button type="button" className="pd-year-more-btn" onClick={onCollapse}>
          Thu gọn bớt bài viết
        </button>
      )}
    </div>
  );
}

function PeriodYearBucketGroup({
  bucket,
  categories,
  onPreviewArticle,
}: {
  bucket: YearEventBucket;
  categories: EventCategoryItem[];
  onPreviewArticle: (event: PublicEventSummaryDto, article: PublicRelatedArticleChipDto) => void;
}) {
  const [visibleCount, setVisibleCount] = useState(INITIAL_CARDS_PER_YEAR);
  const total = bucket.events.length;
  const singleCurated = total === 1 && bucket.events[0].isCuratedNode ? bucket.events[0] : null;
  const bucketCountLabel = singleCurated
    ? (() => {
        const attached = singleCurated.relatedArticles?.length ?? 0;
        const count = attached > 0 ? attached : singleCurated.slug ? 1 : 0;
        return count > 0 ? `${count} bài viết` : '1 mốc sự kiện';
      })()
    : `${total} bài viết`;

  return (
    <li className="pd-event pd-year-group">
      <div className="pd-event-year">
        <span className="pd-year-eyebrow">Niên đại</span>
        <strong className="pd-year-value">{bucket.yearLabel}</strong>
        <span className="pd-year-count">{bucketCountLabel}</span>
      </div>
      <div className="pd-year-cards">
        {bucket.events.slice(0, visibleCount).map((e) => (
          <PeriodEventCardArticle
            key={e.id}
            event={e}
            categories={categories}
            bucketYearLabel={bucket.yearLabel}
            siblingCount={total}
            onPreviewArticle={(art) => onPreviewArticle(e, art)}
          />
        ))}
        <YearGroupMoreBar
          total={total}
          visibleCount={visibleCount}
          onExpandStep={() => setVisibleCount((prev) => Math.min(prev + STEP_CARDS_PER_YEAR, total))}
          onExpandAll={() => setVisibleCount(total)}
          onCollapse={() => setVisibleCount(INITIAL_CARDS_PER_YEAR)}
        />
      </div>
    </li>
  );
}

// === TimeRuler.tsx ===
const CLUSTER_GAP_PERCENT = 15;
const TICK_EDGE_PERCENT = 12;
const TICK_DOT_CLEARANCE_PERCENT = 10;
const LABEL_STAGGER_GAP_PERCENT = 18;
const EDGE_DOT_PERCENT = 8;
const TARGET_TICKS = 3;
const PREHISTORIC_THRESHOLD_YEAR = -3000;
const PREHISTORIC_ZONE_PERCENT = 14;

interface Cluster {
  pos: number;
  events: PublicEventSummaryDto[];
}

function niceStep(span: number): number {
  const raw = span / TARGET_TICKS;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / pow;
  if (unit < 1.5) return Math.max(1, pow);
  if (unit < 3.5) return Math.max(1, 2 * pow);
  if (unit < 7.5) return Math.max(1, 5 * pow);
  return Math.max(1, 10 * pow);
}

function yearRange(events: PublicEventSummaryDto[]): string {
  const first = events[0].startYear;
  const last = events[events.length - 1].startYear;
  return first === last ? formatYear(first) : `${formatYear(first)} – ${formatYear(last)}`;
}

function computeScalePosition(
  year: number,
  start: number,
  end: number,
  useSplitScale: boolean,
  historicStart: number,
): number {
  if (!useSplitScale) {
    return Math.min(100, Math.max(0, ((year - start) / (end - start)) * 100));
  }
  const preSpan = Math.max(1, historicStart - start);
  const historicSpan = Math.max(1, end - historicStart);
  if (year <= historicStart) {
    return Math.min(PREHISTORIC_ZONE_PERCENT, Math.max(0, ((year - start) / preSpan) * PREHISTORIC_ZONE_PERCENT));
  }
  return Math.min(
    100,
    PREHISTORIC_ZONE_PERCENT + ((year - historicStart) / historicSpan) * (100 - PREHISTORIC_ZONE_PERCENT),
  );
}

function resolveDotAlignClass(posPercent: number): string {
  if (posPercent < 10) return 'align-start';
  if (posPercent > 90) return 'align-end';
  return 'align-mid';
}

function resolveTimeRulerBounds(eventYears: number[]): { start: number; end: number } | null {
  if (eventYears.length === 0) return null;
  const start = Math.min(...eventYears);
  const end = Math.max(...eventYears);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return { start, end };
}

function buildTimeRulerClustersAndTicks(
  events: PublicEventSummaryDto[],
  start: number,
  end: number,
  useSplitScale: boolean,
  historicStart: number,
): {
  pos: (year: number) => number;
  clusters: Cluster[];
  ticks: number[];
} {
  const pos = (year: number) => computeScalePosition(year, start, end, useSplitScale, historicStart);
  const clusters: Cluster[] = [];
  for (const e of [...events].sort((a, b) => a.startYear - b.startYear)) {
    const p = pos(e.startYear);
    const last = clusters[clusters.length - 1];
    if (last && p - last.pos < CLUSTER_GAP_PERCENT) last.events.push(e);
    else clusters.push({ pos: p, events: [e] });
  }

  const tickBaseStart = useSplitScale ? historicStart : start;
  const step = niceStep(end - tickBaseStart);
  const ticks: number[] = [];
  for (let t = Math.ceil(tickBaseStart / step) * step; t < end; t += step) {
    if (t !== 0) {
      const p = pos(t);
      const nearAnyCluster = clusters.some(
        (c) => Math.abs(c.pos - p) < TICK_DOT_CLEARANCE_PERCENT,
      );
      if (p > TICK_EDGE_PERCENT && p < 100 - TICK_EDGE_PERCENT && !nearAnyCluster) {
        ticks.push(t);
      }
    }
  }
  return { pos, clusters, ticks };
}

function parseHistoricalBoundYear(numRaw: string, bceRaw?: string): number {
  const value = Number.parseInt(numRaw, 10);
  return bceRaw ? -value : value;
}

const ROMAN_VALUES: Record<string, number> = {
  I: 1,
  V: 5,
  X: 10,
  L: 50,
  C: 100,
  D: 500,
  M: 1000,
};

function parseRomanOrArabicCentury(token: string): number | null {
  const upper = token.trim().toUpperCase();
  if (/^\d{1,2}$/.test(upper)) {
    const val = Number.parseInt(upper, 10);
    return val >= 1 && val <= 21 ? val : null;
  }
  if (!/^[IVXLCDM]+$/.test(upper)) return null;
  let total = 0;
  for (let i = 0; i < upper.length; i += 1) {
    const cur = ROMAN_VALUES[upper[i]] ?? 0;
    const next = ROMAN_VALUES[upper[i + 1]] ?? 0;
    total += cur < next ? -cur : cur;
  }
  return total >= 1 && total <= 21 ? total : null;
}

function centuryToYearRange(century: number, isBce: boolean): [number, number] {
  if (isBce) {
    return [-century * 100, -(century - 1) * 100];
  }
  return [(century - 1) * 100, century * 100];
}

function extractDeclaredCenturyBounds(source: string): { minYear: number; maxYear: number } | null {
  const match = source.match(
    /thế\s*kỷ\s+([IVXLCDM]+|\d{1,2})\s*(TCN)?\s*[–-]\s*(?:thế\s*kỷ\s+)?([IVXLCDM]+|\d{1,2})\s*(TCN)?/i,
  );
  if (!match) return null;
  const [, startTok, startBceRaw, endTok, endBceRaw] = match;
  const startCentury = parseRomanOrArabicCentury(startTok);
  const endCentury = parseRomanOrArabicCentury(endTok);
  if (!startCentury || !endCentury) return null;

  const isStartBce = Boolean(startBceRaw);
  const isEndBce = Boolean(endBceRaw);
  const [sMin, sMax] = centuryToYearRange(startCentury, isStartBce);
  const [eMin, eMax] = centuryToYearRange(endCentury, isEndBce);
  const minYear = Math.min(sMin, eMin);
  const maxYear = Math.max(sMax, eMax);
  return maxYear > minYear ? { minYear, maxYear } : null;
}

function extractDeclaredYearBounds(
  timeLabel: string,
  periodName: string,
): { minYear: number; maxYear: number } | null {
  const source = `${timeLabel} | ${periodName}`;
  const rangeMatch = source.match(
    /(\d{2,7})\s*(TCN)?\s*[–-]\s*(?:(\d{2,7})\s*(TCN)?|(nay|hiện nay))/i,
  );
  if (rangeMatch) {
    const [, startDigits, startBce, endDigits, endBce, isPresent] = rangeMatch;
    const minYear = parseHistoricalBoundYear(startDigits, startBce);
    const maxYear = isPresent
      ? new Date().getFullYear()
      : parseHistoricalBoundYear(endDigits, endBce);
    if (Number.isFinite(minYear) && Number.isFinite(maxYear) && maxYear > minYear) {
      return { minYear, maxYear };
    }
  }
  return extractDeclaredCenturyBounds(source);
}

function selectRulerEvents(period: PublicPeriodDetailDto): PublicEventSummaryDto[] {
  const curated = period.events.filter((e) => e.isCuratedNode !== false && e.startYear !== 0);
  const archiveFallback = (period.archiveArticles ?? []).filter((e) => e.startYear !== 0);
  const pool = curated.length >= 2 ? curated : archiveFallback.length >= 2 ? archiveFallback : period.events;

  const declared = extractDeclaredYearBounds(period.timeLabel, period.name);
  if (declared) {
    const withinDeclared = pool.filter(
      (e) => e.startYear >= declared.minYear && e.startYear <= declared.maxYear,
    );
    if (withinDeclared.length >= 2) return withinDeclared;
  }
  return pool;
}

export function TimeRuler({ period, onPickStage }: { period: PublicPeriodDetailDto; onPickStage: (id: string) => void }) {
  const rulerEvents = useMemo(() => selectRulerEvents(period), [period]);
  const eventYears = rulerEvents.map((e) => e.startYear).filter((y) => Number.isFinite(y) && y !== 0);
  const bounds = resolveTimeRulerBounds(eventYears);
  if (!bounds) return null;

  const { start, end } = bounds;
  const historicYears = eventYears.filter((y) => y > PREHISTORIC_THRESHOLD_YEAR);
  const useSplitScale = start <= PREHISTORIC_THRESHOLD_YEAR && historicYears.length > 0 && end > PREHISTORIC_THRESHOLD_YEAR;
  const historicStart = useSplitScale ? Math.min(...historicYears) : start;
  const { pos, clusters, ticks } = buildTimeRulerClustersAndTicks(
    rulerEvents,
    start,
    end,
    useSplitScale,
    historicStart,
  );

  const firstPos = clusters[0]?.pos ?? 50;
  const lastPos = clusters[clusters.length - 1]?.pos ?? 50;

  return (
    <div className="pd-ruler" aria-label="Thước thời gian của thời kỳ">
      {period.children.length > 0 && (
        <div className="pd-ruler-bands">
          {period.children.map((c, i) => (
            <button
              type="button"
              key={c.id}
              className={`pd-ruler-band tone-${i % 4}`}
              onClick={() => onPickStage(c.id)}
              title={`${c.name}${c.timeLabel ? ` (${c.timeLabel})` : ''}`}
            >
              <span>{shortPeriodName(c.name)}</span>
              {c.timeLabel && <small>{c.timeLabel}</small>}
            </button>
          ))}
        </div>
      )}
      <div className="pd-ruler-track">
        {clusters.map((c, i) => {
          const prevPos = i > 0 ? clusters[i - 1].pos : -Infinity;
          const isStaggered = c.pos - prevPos < LABEL_STAGGER_GAP_PERCENT && i % 2 === 1;
          return (
            <a
              key={c.events[0].id}
              href={`#ev-${c.events[0].id}`}
              className={`pd-ruler-dot ${c.events.length > 1 ? 'is-group' : ''} ${isStaggered ? 'label-low' : ''} ${resolveDotAlignClass(c.pos)}`}
              style={{ left: `${c.pos}%` }}
              title={c.events.map((e) => `${formatYear(e.startYear)} · ${e.title}`).join('\n')}
              aria-label={`${yearRange(c.events)}: ${c.events.length} sự kiện`}
            >
              {c.events.length > 1 && <b>{c.events.length}</b>}
              <span className="pd-ruler-dot-label">{yearRange(c.events)}</span>
            </a>
          );
        })}
      </div>
      <div className="pd-ruler-ticks">
        {firstPos >= EDGE_DOT_PERCENT && <span className="edge-start">{formatYear(start)}</span>}
        {ticks.map((t) => (
          <span key={t} style={{ left: `${pos(t)}%` }}>
            {formatYear(t)}
          </span>
        ))}
        {lastPos <= 100 - EDGE_DOT_PERCENT && <span className="edge-end">{formatYear(end)}</span>}
      </div>
    </div>
  );
}
