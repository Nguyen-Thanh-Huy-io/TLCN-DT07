'use client';

import React, { useRef, useState } from 'react';
import {
  DrawerResizeEdge,
  DrawerResizeHandle,
  useResizableDrawer,
} from '@/components/common/ResizableDrawerHandle';
import type {
  PublicHistoricalMapTerritory,
  PublicMapQuickCheckQuestion,
} from '@/services/public/public-content.service';
import type {
  CampaignNodeStop,
  ResolvedAtlasPin,
} from '../utils/historical-map.strategy';
import { HistoricalMapArticleReader } from './HistoricalMapArticleReader';
import { HistoricalMapQuickCheck } from './HistoricalMapQuickCheck';
import {
  DrawerDetailBody,
  DrawerFooter,
  DrawerHeader,
  DrawerListBody,
  DrawerTab,
  MobileSheetHandle,
} from './HistoricalMapDrawerChromeParts';

export function HistoricalMapDetailDrawer({
  open,
  activePin,
  activeNodeStop = null,
  activeTerritories = [],
  contextTerritories = [],
  previousTerritory = null,
  pins,
  stepPinCount,
  stepPinIndex = null,
  canStepAcrossCampaign = false,
  activeStopIndex = null,
  totalStops = 0,
  copied,
  revealCount = null,
  query,
  readingArticleSlug = null,
  quickCheckCount = 0,
  quickCheckOpen = false,
  quickCheckQuestions = [],
  onChangeQuery,
  onSelectPin,
  onStepSequence,
  onRevealAll,
  onCopyShareLink,
  onMobileExpandedChange,
  onOpenArticle,
  onCloseArticle,
  onOpenQuickCheck,
  onCloseQuickCheck,
  onClose,
}: {
  open: boolean;
  activePin: ResolvedAtlasPin | null;
  activeNodeStop?: CampaignNodeStop | null;
  activeTerritories?: readonly PublicHistoricalMapTerritory[];
  contextTerritories?: readonly PublicHistoricalMapTerritory[];
  previousTerritory?: PublicHistoricalMapTerritory | null;
  pins: readonly ResolvedAtlasPin[];
  stepPinCount?: number;
  stepPinIndex?: number | null;
  canStepAcrossCampaign?: boolean;
  activeStopIndex?: number | null;
  totalStops?: number;
  copied: boolean;
  revealCount?: number | null;
  query?: string;
  readingArticleSlug?: string | null;
  quickCheckCount?: number;
  quickCheckOpen?: boolean;
  quickCheckQuestions?: readonly PublicMapQuickCheckQuestion[];
  onChangeQuery?: (value: string) => void;
  onSelectPin: (pinId: string) => void;
  onSelectStepIndex?: (idx: number) => void;
  onStepSequence?: (delta: -1 | 1) => void;
  onRevealAll?: () => void;
  onCopyShareLink: () => Promise<void>;
  onMobileExpandedChange?: (expanded: boolean) => void;
  onOpenArticle?: (slug: string) => void;
  onCloseArticle?: () => void;
  onOpenQuickCheck?: () => void;
  onCloseQuickCheck?: () => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<DrawerTab>(DrawerTab.DETAIL);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [hasOpened, setHasOpened] = useState(open);
  if (open && !hasOpened) {
    setHasOpened(true);
  }
  const asideRef = useRef<HTMLElement>(null);
  const isReadingArticle = Boolean(readingArticleSlug);
  const resize = useResizableDrawer({
    containerRef: asideRef,
    edge: DrawerResizeEdge.LEFT,
    storageKey: isReadingArticle
      ? 'hisgo:map-drawer-width:article'
      : 'hisgo:map-drawer-width:detail',
    minWidth: 340,
    maxWidth: 960,
  });

  if (!hasOpened) return null;

  const handleStep = (delta: -1 | 1) => {
    if (onStepSequence) {
      onStepSequence(delta);
      return;
    }
    if (pins.length === 0) return;
    const foundIdx = activePin ? pins.findIndex((p) => p.id === activePin.id) : -1;
    const currentIndex = foundIdx >= 0 ? foundIdx : 0;
    const nextPin = pins[(currentIndex + delta + pins.length) % pins.length];
    if (nextPin) onSelectPin(nextPin.id);
  };

  const handleSelectFromList = (pinId: string) => {
    onSelectPin(pinId);
    setTab(DrawerTab.DETAIL);
  };

  const mobileHeightClass = mobileExpanded ? 'h-[72vh]' : 'h-[42vh]';
  const desktopWidthClass =
    resize.customWidth !== null
      ? 'lg:w-[var(--drawer-w)]'
      : isReadingArticle
        ? 'lg:w-[640px]'
        : 'lg:w-[400px]';

  const renderDrawerBody = () => {
    if (readingArticleSlug) {
      return (
        <HistoricalMapArticleReader
          slug={readingArticleSlug}
          isDrawerOpen={open}
          onBack={() => onCloseArticle?.()}
          onClosePanel={onClose}
        />
      );
    }
    if (quickCheckOpen) {
      return (
        <HistoricalMapQuickCheck
          questions={quickCheckQuestions}
          onBack={() => onCloseQuickCheck?.()}
          onClosePanel={onClose}
        />
      );
    }
    return (
      <>
        <DrawerHeader
          tab={tab}
          pinCount={pins.length}
          quickCheckCount={quickCheckCount}
          activePin={activePin}
          activeNodeStop={activeNodeStop}
          primaryTerritory={activeTerritories[0] ?? null}
          onChangeTab={setTab}
          onOpenQuickCheck={onOpenQuickCheck}
          onClose={onClose}
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 pb-6">
          {tab === DrawerTab.DETAIL ? (
            <DrawerDetailBody
              activePin={activePin}
              activeNodeStop={activeNodeStop}
              activeTerritories={activeTerritories}
              contextTerritories={contextTerritories}
              previousTerritory={previousTerritory}
              copied={copied}
              onCopyShareLink={onCopyShareLink}
              onOpenArticle={onOpenArticle}
            />
          ) : (
            <DrawerListBody
              pins={pins}
              activePinId={activePin?.id ?? null}
              query={query ?? ''}
              onChangeQuery={onChangeQuery}
              onSelectFromList={handleSelectFromList}
            />
          )}
        </div>

        <DrawerFooter
          pins={pins}
          activePin={activePin}
          stepPinCount={stepPinCount}
          stepPinIndex={stepPinIndex}
          canStepAcrossCampaign={canStepAcrossCampaign}
          activeStopIndex={activeStopIndex}
          totalStops={totalStops}
          revealCount={revealCount}
          onStep={handleStep}
          onRevealAll={onRevealAll}
        />
      </>
    );
  };

  return (
    <aside
      ref={asideRef}
      style={resize.widthStyle}
      aria-hidden={!open || undefined}
      data-tour="map-detail-drawer"
      className={`fixed inset-x-0 bottom-0 z-[520] ${open ? 'flex' : 'hidden'} flex-col overflow-hidden rounded-t-2xl border-t border-[#B8893F]/35 bg-[#FFFBF2] shadow-2xl transition-[height] duration-200 ${mobileHeightClass} lg:relative lg:inset-auto lg:z-auto lg:h-full ${desktopWidthClass} lg:shrink-0 lg:rounded-none lg:border-0 lg:border-l lg:border-[#B8893F]/30 lg:bg-[#FFFBF2] lg:shadow-none ${
        resize.isResizing ? 'lg:transition-none' : 'lg:transition-[width] lg:duration-200'
      }`}
    >
      <DrawerResizeHandle
        edge={DrawerResizeEdge.LEFT}
        isResizing={resize.isResizing}
        visibleClassName="hidden lg:flex"
        accentClassName="group-hover:bg-[#B8893F]/80"
        activeAccentClassName="bg-[#7A1F24]"
        onPointerDown={resize.startResize}
        onDoubleClick={resize.resetWidth}
        onNudge={resize.nudgeWidth}
      />
      <MobileSheetHandle
        expanded={mobileExpanded}
        onToggleExpand={() =>
          setMobileExpanded((prev) => {
            const next = !prev;
            onMobileExpandedChange?.(next);
            return next;
          })
        }
      />
      {renderDrawerBody()}
    </aside>
  );
}
