'use client';

import React, { useRef } from 'react';
import dynamic from 'next/dynamic';
import { Minimize2, PanelRightOpen } from 'lucide-react';
import { MapRouteStyle } from '@/features/lessons/types/block-builder.types';
import {
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';
import type {
  HistoricalMapCampaignCatalogItem,
  PublicHistoricalMapPin,
  PublicHistoricalMapRoute,
  PublicHistoricalMapTerritory,
  PublicTimeline,
  PublicTopicRef,
} from '@/services/public/public-content.service';
import { ATLAS_VIEWPORTS } from '../utils/historical-map.strategy';
import { toBoolAttr } from '../utils/historical-map-explorer.helpers';
import { AtlasScope } from '../data/historical-map-atlas.data';
import { useHistoricalMapExplorer } from '../hooks/useHistoricalMapExplorer';
import {
  CampaignLoadingPill,
  MapDisplayOptionsMenu,
  MapNowViewingCard,
  MapSymbolLegendModal,
} from './HistoricalMapExplorerParts';
import { HistoricalMapCampaignLibraryModal } from './HistoricalMapCampaignLibraryModal';
import { HistoricalMapDetailDrawer } from './HistoricalMapDetailDrawer';
import { HistoricalMapDynamicKey } from './HistoricalMapDynamicKey';
import { HistoricalMapCampaignBottomBar } from './HistoricalMapBottomBar';

const AntiqueLeafletCanvas = dynamic(
  () => import('@/features/lessons/components/islands/AntiqueLeafletCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#EFE6D2]/60 text-sm font-semibold text-[#6B4C1F]">
        Đang mở bản đồ lịch sử…
      </div>
    ),
  },
);

export function HistoricalMapExplorer({
  timelines,
  topics = [],
  mapPins = [],
  mapTerritories = [],
  mapRoutes = [],
  campaignCatalog,
  preloadedCampaignSlug = null,
}: {
  timelines: readonly PublicTimeline[];
  topics?: readonly PublicTopicRef[];
  mapPins?: readonly PublicHistoricalMapPin[];
  mapTerritories?: readonly PublicHistoricalMapTerritory[];
  mapRoutes?: readonly PublicHistoricalMapRoute[];
  campaignCatalog?: readonly HistoricalMapCampaignCatalogItem[];
  preloadedCampaignSlug?: string | null;
}) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const vm = useHistoricalMapExplorer({
    timelines,
    mapPins,
    mapTerritories,
    mapRoutes,
    campaignCatalog,
    preloadedCampaignSlug,
  });

  const viewport = ATLAS_VIEWPORTS[AtlasScope.VIETNAM];
  const hasTimelineBar = vm.campaignStops.length > 0;

  return (
    <div
      data-map-ai-dock="true"
      data-map-drawer-open={toBoolAttr(vm.drawerOpen)}
      data-map-drawer-expanded={toBoolAttr(vm.mobileDrawerExpanded)}
      data-map-drawer-wide={toBoolAttr(vm.readingArticleSlug)}
      data-map-has-timeline={toBoolAttr(hasTimelineBar)}
      className={`flex w-full flex-col overflow-hidden bg-[#EFE6D2] ${
        vm.focusMode ? 'fixed inset-0 z-[510] h-dvh' : 'h-full'
      }`}
    >
      <div className="flex min-h-0 w-full flex-1 overflow-hidden">
        <div ref={mapContainerRef} className="relative h-full min-w-0 flex-1">
          <AntiqueLeafletCanvas
            key={`campaign-${vm.activeCampaign?.slug ?? 'empty'}`}
            centerLat={viewport.lat}
            centerLng={viewport.lng}
            zoom={viewport.zoom}
            tilePreset={vm.tilePreset}
            pins={vm.leafletPins}
            territories={vm.activeTerritories}
            activePinId={vm.activePin?.id ?? null}
            activePinLabelOnly={true}
            autoLabelsMinZoom={8}
            hideOverlappingTerritoryLabels={true}
            safeBottomInsetPx={vm.safeBottomInsetPx}
            routeStyle={MapRouteStyle.NONE}
            routeEdges={vm.canvasRouteEdges}
            showRoute={vm.showCanvasRoute}
            showStepNumbers={Boolean(
              vm.selectedNodeId && vm.displayedPins.length > 1 && vm.showCanvasRoute,
            )}
            enableClustering={!vm.selectedNodeId && vm.revealCount === null}
            showOffscreenIndicators={Boolean(
              (vm.selectedNodeId || vm.revealCount !== null) && vm.displayedPins.length > 1,
            )}
            focusBounds={vm.focusBounds}
            focusTrigger={vm.focusTrigger}
            focusMaxZoom={13}
            focusPadding={{ topLeft: [48, 48], bottomRight: [48, 48] }}
            flyToMinZoom={7}
            scrollWheelZoom={true}
            heightClass="h-full w-full"
            onSelectPin={vm.handleSelectPin}
          />

          <div
            className="pointer-events-none absolute top-3 right-14 left-12 z-[480] sm:left-14 sm:right-auto"
            data-tour="map-campaign-picker"
          >
            <MapNowViewingCard
              campaigns={vm.campaigns}
              activeCampaignSlug={vm.activeCampaign?.slug ?? ''}
              subtitle={vm.nowViewingSubtitle}
              onSelectCampaign={vm.handleSelectCampaign}
              onOpenLibrary={() => vm.setCampaignLibraryOpen(true)}
            />
          </div>

          <CampaignLoadingPill
            isLoading={vm.campaignLoadIndicator.isLoading}
            hasError={vm.campaignLoadIndicator.hasError}
            onRetry={() => {
              if (vm.activeCampaign?.slug) {
                void vm.loadCampaignBundle(vm.activeCampaign.slug);
              }
            }}
          />

          {/* Góc trên phải: chỉ duy nhất 1 nút ⚙ (+ nút Thoát khi bật Tập trung); Tour gắn ẩn để nghe event từ menu ⚙ */}
          <div className="absolute top-3 right-3 z-[480] flex items-center gap-2">
            {vm.focusMode && (
              <button
                type="button"
                onClick={() => vm.setFocusMode(false)}
                title="Thoát chế độ tập trung (phím Esc)"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#7A1F24]/40 bg-[#FFFBF2]/95 px-2.5 text-xs font-bold text-[#7A1F24] shadow-md backdrop-blur-md transition hover:bg-[#7A1F24] hover:text-[#FFF6E3]"
              >
                <Minimize2 size={14} aria-hidden="true" />
                <span className="hidden sm:inline">Thoát tập trung</span>
              </button>
            )}
            <GuidedTourButton
              tourId={TourId.HISTORICAL_MAP}
              variant={TourButtonVariant.LIGHT_TOOLBAR}
              className="hidden"
            />
            <div data-tour="map-display-options">
              <MapDisplayOptionsMenu
                open={vm.displayMenuOpen}
                onToggleOpen={() => vm.setDisplayMenuOpen((prev) => !prev)}
                onClose={() => vm.setDisplayMenuOpen(false)}
                tilePreset={vm.tilePreset}
                onSelectTilePreset={vm.setTilePreset}
                showTerritories={vm.showTerritories}
                onToggleTerritories={vm.setShowTerritories}
                canComparePrevious={vm.canComparePreviousStage}
                previousTerritoryName={vm.previousNodeTerritory?.name ?? null}
                comparePreviousTerritory={vm.comparePreviousTerritory}
                onToggleComparePrevious={vm.setComparePreviousTerritory}
                configuredRouteCount={vm.campaignRoutes.length}
                showConfiguredRoutes={vm.showConfiguredRoutes}
                onToggleConfiguredRoutes={vm.setShowConfiguredRoutes}
                focusMode={vm.focusMode}
                onToggleFocusMode={() => vm.setFocusMode((prev) => !prev)}
                onOpenLegend={() => vm.setLegendModalOpen(true)}
              />
            </div>
          </div>

          <HistoricalMapDynamicKey
            territories={vm.legendTerritories}
            previousTerritoryName={vm.legendPreviousTerritoryName}
            routes={vm.legendRoutes}
          />

          {!vm.drawerOpen && (
            <button
              type="button"
              onClick={() => vm.setDrawerOpen(true)}
              aria-label="Mở bảng thông tin"
              title="Mở bảng thông tin"
              className="absolute top-14 right-3 z-[480] hidden h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#7A1F24]/30 bg-[#7A1F24] text-[#FFF6E3] shadow-md transition hover:bg-[#5C191C] lg:flex"
            >
              <PanelRightOpen size={16} />
            </button>
          )}
        </div>

        <HistoricalMapDetailDrawer
          open={vm.drawerOpen}
          activePin={vm.activePin}
          activeNodeStop={vm.syncedNodeStop}
          activeTerritories={vm.currentNodeTerritories}
          contextTerritories={vm.contextTerritories}
          previousTerritory={vm.previousNodeTerritory}
          pins={vm.displayedPins}
          stepPinCount={vm.stepDisplayPins.length}
          stepPinIndex={vm.stepPinIndex}
          canStepAcrossCampaign={vm.canStepAcrossCampaign}
          activeStopIndex={vm.syncedStopIndex >= 0 ? vm.syncedStopIndex : null}
          totalStops={vm.campaignStops.length}
          copied={vm.copied}
          revealCount={vm.revealCount}
          query={vm.query}
          readingArticleSlug={vm.readingArticleSlug}
          quickCheckCount={vm.quickCheckCount}
          quickCheckOpen={vm.quickCheckOpen}
          quickCheckQuestions={vm.quickCheckQuestions}
          onChangeQuery={vm.setQuery}
          onSelectPin={vm.handleSelectPin}
          onSelectStepIndex={vm.handleSelectStepIndex}
          onStepSequence={vm.handleStepSequence}
          onRevealAll={vm.handleRevealAll}
          onCopyShareLink={vm.handleCopyShareLink}
          onMobileExpandedChange={vm.setMobileDrawerExpanded}
          onOpenArticle={(slug) => {
            vm.setQuickCheckOpen(false);
            vm.setReadingArticleSlug(slug);
          }}
          onCloseArticle={() => vm.setReadingArticleSlug(null)}
          onOpenQuickCheck={() => {
            vm.setReadingArticleSlug(null);
            vm.setQuickCheckOpen(true);
          }}
          onCloseQuickCheck={() => vm.setQuickCheckOpen(false)}
          onClose={() => {
            vm.setReadingArticleSlug(null);
            vm.setQuickCheckOpen(false);
            vm.setMobileDrawerExpanded(false);
            vm.setDrawerOpen(false);
          }}
        />
      </div>

      {hasTimelineBar && (
        <div className="z-[500] shrink-0" data-tour="map-timeline-bar">
          <HistoricalMapCampaignBottomBar
            campaignTitle={vm.activeCampaign?.title ?? ''}
            stops={vm.campaignStops}
            selectedNodeId={vm.syncedNodeId}
            isFiltered={vm.selectedNodeId !== null || vm.revealCount !== null}
            isPlaying={vm.isPlaying}
            playbackSpeed={vm.playbackSpeed}
            drawerOpen={vm.drawerOpen}
            onSelectNode={vm.handleSelectCampaignNode}
            onResetOverview={vm.handleResetOverview}
            onTogglePlay={vm.handleToggleTimelinePlay}
            onChangeSpeed={vm.setPlaybackSpeed}
          />
        </div>
      )}

      <MapSymbolLegendModal
        open={vm.legendModalOpen}
        onClose={() => vm.setLegendModalOpen(false)}
      />

      <HistoricalMapCampaignLibraryModal
        open={vm.campaignLibraryOpen}
        items={vm.campaignLibraryItems}
        topics={topics}
        selectedSlug={vm.activeCampaign?.slug ?? ''}
        onSelect={(slug) => {
          vm.handleSelectCampaign(slug);
          vm.setCampaignLibraryOpen(false);
        }}
        onClose={() => vm.setCampaignLibraryOpen(false)}
      />
    </div>
  );
}
