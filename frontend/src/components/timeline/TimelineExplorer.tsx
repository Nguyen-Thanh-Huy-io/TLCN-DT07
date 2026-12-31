"use client";

import { Suspense, useRef } from "react";
import { useScroll, useSpring } from "framer-motion";
import { Landmark } from "lucide-react";
import { TocDrawer } from "@/components/common/TocDrawer";
import { EventDetailModal, FilterBar, FilterSheet, Minimap } from "./TimelineChrome";
import { TimelineRealmSwitch } from "./TimelineRealmSwitch";
import { TimelineStickyProgressBar } from "./TimelineStickyProgressBar";
import { TimelineViewMode } from "./timeline-tree.strategy";
import {
  TimelineExplorerIntroHeader,
  TimelineExplorerMainView,
  TimelineFloatingTocButton,
  TimelineSearchParamsReader,
} from "./TimelineExplorerParts";
import {
  countEvents,
  type TimelineExplorerProps,
} from "./timeline-explorer.util";
import { useTimelineExplorerState } from "./useTimelineExplorerState";

export type { TimelineExplorerProps };

export function TimelineExplorer({
  eras: initialEras,
  availableRealms,
  compareScopeOptions,
  categories = [],
  hero,
  initialFocusTocId = null,
  initialScopeSlug = null,
  initialRealmPartial = false,
}: TimelineExplorerProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const state = useTimelineExplorerState({
    initialEras,
    availableRealms,
    categories,
    canvasRef,
    initialFocusTocId,
    initialScopeSlug,
    initialRealmPartial,
  });

  const { scrollYProgress } = useScroll({
    target: canvasRef,
    offset: ["start end", "end start"],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 70, damping: 25 });

  return (
    <div className="sk-app">
      <Suspense fallback={null}>
        <TimelineSearchParamsReader onInitialParams={state.handleInitialUrlParams} />
      </Suspense>
      {hero}
      <div className={`sk-explorer ${state.hasRealmSwitch && !state.isCompareMode ? "pb-24" : ""}`}>
        <TimelineExplorerIntroHeader
          bookmarksOnly={state.bookmarksOnly}
          isCompareMode={state.isCompareMode}
          activeRealmOverview={state.activeRealm?.overview}
          viewMode={state.viewMode}
          onChangeViewMode={state.handleChangeViewMode}
        />

        <FilterBar
          query={state.query}
          onQuery={state.setQuery}
          filters={state.filters}
          onFilters={state.setFilters}
          onOpenSheet={() => state.setSheetOpen(true)}
          eras={state.baseEras}
          subs={state.allSubs}
          categories={categories}
          tagNamesById={state.tagNamesById}
          compact={state.compact}
          onCompact={() => state.setCompact(!state.compact)}
          bookmarksOnly={state.bookmarksOnly}
          onBookmarksOnly={() => state.setBookmarksOnly(!state.bookmarksOnly)}
          savedCount={state.saved.length}
          focusedTocLabel={state.tocSelection.label}
          onClearTocFocus={state.clearTocFocus}
        />
        <FilterSheet
          open={state.sheetOpen}
          value={state.filters}
          onApply={(f) => {
            state.setFilters(f);
            state.setSheetOpen(false);
          }}
          onClose={() => state.setSheetOpen(false)}
          countFor={state.countFor}
          categories={categories}
          branchCategoryCounts={state.branchCategoryCounts}
          tagOptions={state.tagOptions}
        />

        <div className={`sk-workspace ${!state.dockSidebar ? "sk-workspace-full" : ""}`}>
          {state.dockSidebar && (
            <div className="sk-minimap-dock-wrap" data-tour="timeline-minimap">
              <div className="sk-minimap-dock-header">
                <button
                  type="button"
                  className="sk-dock-toggle-btn"
                  onClick={() => state.setDockSidebar(false)}
                  title="Thu gọn sang thanh bám đỉnh để mở rộng tối đa không gian"
                >
                  Thu gọn sang thanh bám đỉnh
                </button>
              </div>
              <Minimap
                eras={state.eras}
                active={state.active}
                totalEvents={countEvents(state.eras)}
                onJumpEra={(e) => state.jump(e.subEras[0]?.id)}
                onJumpSubEra={state.jump}
              />
            </div>
          )}

          <main className="sk-timeline-main" ref={canvasRef} data-tour="timeline-canvas">
            {state.viewMode === TimelineViewMode.VERTICAL &&
              !state.isServerSearchActive &&
              !state.isBlockingRealmLoading &&
              !state.isBlockingRealmError &&
              state.eras.length > 0 && (
                <TimelineStickyProgressBar
                  eras={state.eras}
                  active={state.active}
                  progress={progress}
                  onFocusToc={state.handleFocusFromToc}
                />
              )}
            <TimelineExplorerMainView
              viewMode={state.viewMode}
              isRealmLoading={state.isBlockingRealmLoading}
              realmLoadError={state.isBlockingRealmError ? state.realmLoadError : null}
              onRetryRealmLoad={state.handleRetryRealmLoad}
              rootEras={state.compareRootEras}
              realmSummaries={state.realmSummaries}
              compareScopeOptions={compareScopeOptions}
              compareEventPredicate={state.compareEventPredicate}
              allNodesCount={state.allNodes.length}
              visibleNodes={state.visibleNodes}
              visibleSubs={state.visibleSubs}
              selectedNode={state.selectedNode ?? null}
              eras={state.eras}
              activeRealmId={state.activeRealm?.id ?? null}
              hasAnyActiveFilter={state.hasAnyActiveFilter}
              query={state.query}
              categoryIds={state.activeCategoryIds}
              tagIds={state.filters.tags}
              filterKey={state.filterKey}
              bookmarksOnly={state.bookmarksOnly}
              compact={state.compact}
              saved={state.saved}
              progress={progress}
              onDetail={state.setDetail}
              onSave={state.toggleSaved}
              onSelectNode={state.setSelected}
              onActive={state.setActive}
              onFocusToc={state.handleFocusFromToc}
              onReset={state.reset}
              loadingSubSlug={state.loadingSubSlug}
              nodeLoadErrorBySlug={state.nodeLoadErrorBySlug}
              onLoadMoreNodes={state.handleLoadMoreNodes}
              isServerSearchActive={state.isServerSearchActive}
              searchResults={state.searchResults}
              searchTotal={state.searchTotal}
              searchHasMore={state.searchHasMore}
              searchLoading={state.searchLoading}
              searchLoadingMore={state.searchLoadingMore}
              searchError={state.searchError}
              onLoadMoreSearch={state.handleLoadMoreSearchResults}
            />
            <div className="sk-journey-end">
              <span />
              <Landmark size={18} />
              <span />
              <p>Lịch sử vẫn đang được viết tiếp.</p>
            </div>
          </main>
        </div>
      </div>

      <EventDetailModal
        detail={state.detail}
        onClose={() => state.setDetail(null)}
        onSelect={state.setDetail}
        onStep={state.moveEvent}
        saved={state.detail ? state.saved.includes(state.detail.event.id) : false}
        onSave={state.toggleSaved}
      />

      <TimelineFloatingTocButton
        visible={!state.isOverlayOpen && !state.isCompareMode}
        hasRealmSwitch={state.hasRealmSwitch}
        eraCount={state.eras.length}
        onOpen={() => state.setTocOpen(true)}
      />

      {state.hasRealmSwitch && state.activeRealmId && (
        <TimelineRealmSwitch
          realms={state.realmSummaries}
          activeRealmId={state.activeRealmId}
          loadingRealmId={state.activeSwitchLoadingId}
          hidden={Boolean(state.tocOpen || state.detail || state.sheetOpen || state.isCompareMode)}
          onSelectRealm={state.handleSelectRealm}
        />
      )}

      <TocDrawer
        open={state.tocOpen}
        onClose={() => state.setTocOpen(false)}
        heading="Mục lục thời kỳ"
        itemLabel="mốc sự kiện"
        nodes={state.tocNodes}
        activeId={state.focusedTocId ?? undefined}
        totalCount={countEvents(state.baseEras)}
        onJump={state.handleFocusFromToc}
        onClearActive={state.clearTocFocus}
        allLabel="Tất cả thời kỳ"
      />
    </div>
  );
}
