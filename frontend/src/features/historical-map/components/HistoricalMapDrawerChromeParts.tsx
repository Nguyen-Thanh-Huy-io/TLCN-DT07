'use client';

import React from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  HelpCircle,
  MapPin,
  PanelRightClose,
  Search,
  X,
} from 'lucide-react';
import type { PublicHistoricalMapTerritory } from '@/services/public/public-content.service';
import {
  resolvePinRoleLabel,
  resolvePinTimeLabel,
  type CampaignNodeStop,
  type ResolvedAtlasPin,
} from '../utils/historical-map.strategy';
import {
  NodeOnlyDetailBody,
  PinDetailBody,
  TerritoryBoundaryCard,
} from './HistoricalMapDetailSections';

export enum DrawerTab {
  DETAIL = 'DETAIL',
  LIST = 'LIST',
}

function DrawerHeaderTitle({
  activePin,
  activeNodeStop,
  primaryTerritory,
}: {
  activePin: ResolvedAtlasPin | null;
  activeNodeStop: CampaignNodeStop | null;
  primaryTerritory: PublicHistoricalMapTerritory | null;
}) {
  if (activePin) {
    const roleLabel = resolvePinRoleLabel(activePin);
    const timeLabel = resolvePinTimeLabel(activePin, activeNodeStop);
    return (
      <div className="mt-2.5 space-y-1.5">
        <h2 className="m-0 font-serif text-lg font-bold leading-snug text-[#5C191C]">
          {activePin.title}
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {roleLabel && (
            <span className="rounded-full bg-[#FBECEB] px-2 py-0.5 text-[10.5px] font-bold text-[#9B1B20]">
              {roleLabel}
            </span>
          )}
          {timeLabel && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#B8893F]/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#6B4C1F]">
              <Clock size={10} aria-hidden="true" /> {timeLabel}
            </span>
          )}
        </div>
      </div>
    );
  }

  if (primaryTerritory) {
    return (
      <div className="mt-2.5 space-y-0.5">
        <h2 className="m-0 font-serif text-lg font-bold leading-snug text-[#5C191C]">
          {primaryTerritory.name}
        </h2>
        {primaryTerritory.subtitle && (
          <p className="m-0 text-[11px] font-medium text-[#7A5B36]">
            {primaryTerritory.subtitle}
          </p>
        )}
      </div>
    );
  }

  return null;
}

export function DrawerHeader({
  tab,
  pinCount,
  quickCheckCount,
  activePin,
  activeNodeStop,
  primaryTerritory,
  onChangeTab,
  onOpenQuickCheck,
  onClose,
}: {
  tab: DrawerTab;
  pinCount: number;
  quickCheckCount: number;
  activePin: ResolvedAtlasPin | null;
  activeNodeStop: CampaignNodeStop | null;
  primaryTerritory: PublicHistoricalMapTerritory | null;
  onChangeTab: (next: DrawerTab) => void;
  onOpenQuickCheck?: () => void;
  onClose: () => void;
}) {
  return (
    <div className="shrink-0 border-b border-[#B8893F]/25 bg-[#FAF4E6]/95 px-2.5 py-2">
      <div className="flex flex-nowrap items-center justify-between gap-1.5">
        <div className="flex min-w-0 shrink items-center gap-0.5 rounded-full border border-[#B8893F]/30 bg-white p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => onChangeTab(DrawerTab.DETAIL)}
            className={`min-h-[38px] cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 transition sm:min-h-[28px] sm:py-0.5 ${
              tab === DrawerTab.DETAIL
                ? 'bg-[#7A1F24] text-white'
                : 'text-[#5C4432] hover:text-[#7A1F24]'
            }`}
          >
            Hồ sơ
          </button>
          <button
            type="button"
            onClick={() => onChangeTab(DrawerTab.LIST)}
            className={`min-h-[38px] cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 transition sm:min-h-[28px] sm:py-0.5 ${
              tab === DrawerTab.LIST
                ? 'bg-[#7A1F24] text-white'
                : 'text-[#5C4432] hover:text-[#7A1F24]'
            }`}
          >
            Danh sách ({pinCount})
          </button>
        </div>

        <div className="flex shrink-0 flex-nowrap items-center gap-1">
          {quickCheckCount > 0 && onOpenQuickCheck && (
            <button
              type="button"
              onClick={onOpenQuickCheck}
              title="Ôn nhanh"
              aria-label="Ôn nhanh"
              className="inline-flex min-h-[38px] shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[#7A1F24]/35 bg-[#FBECEB]/80 px-2.5 py-1 text-[11px] font-bold text-[#7A1F24] transition hover:bg-[#7A1F24] hover:text-[#FFF6E3] sm:min-h-[28px] sm:py-0.5"
            >
              <HelpCircle size={12} aria-hidden="true" />
              <span>Ôn nhanh</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            title="Thu gọn bảng thông tin"
            aria-label="Thu gọn bảng thông tin"
            className="flex min-h-[38px] min-w-[36px] shrink-0 cursor-pointer items-center justify-center rounded-full p-1 text-[#6E5846] hover:bg-[#F3E7CC] hover:text-[#5C191C] sm:min-h-[28px] sm:min-w-[28px]"
          >
            <PanelRightClose size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {tab === DrawerTab.DETAIL && (
        <DrawerHeaderTitle
          activePin={activePin}
          activeNodeStop={activeNodeStop}
          primaryTerritory={primaryTerritory}
        />
      )}
    </div>
  );
}

export function DrawerDetailBody({
  activePin,
  activeNodeStop,
  activeTerritories,
  contextTerritories,
  previousTerritory,
  copied,
  onCopyShareLink,
  onOpenArticle,
}: {
  activePin: ResolvedAtlasPin | null;
  activeNodeStop: CampaignNodeStop | null;
  activeTerritories: readonly PublicHistoricalMapTerritory[];
  contextTerritories: readonly PublicHistoricalMapTerritory[];
  previousTerritory: PublicHistoricalMapTerritory | null;
  copied: boolean;
  onCopyShareLink: () => Promise<void>;
  onOpenArticle?: (slug: string) => void;
}) {
  const hasTerritories = activeTerritories.length > 0;

  if (activePin) {
    return (
      <PinDetailBody
        pin={activePin}
        nodeArticles={activeNodeStop?.articles}
        activeTerritories={activeTerritories}
        contextTerritories={contextTerritories}
        previousTerritory={previousTerritory}
        copied={copied}
        onCopyShareLink={onCopyShareLink}
        onOpenArticle={onOpenArticle}
      />
    );
  }

  if (!hasTerritories) {
    if (activeNodeStop) {
      return (
        <NodeOnlyDetailBody
          activeNodeStop={activeNodeStop}
          onOpenArticle={onOpenArticle}
        />
      );
    }
    return (
      <div className="py-6 text-center text-xs text-[#6E5846]">
        Không có địa danh nào khớp bộ lọc hiện tại.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activeTerritories.map((territory) => (
        <TerritoryBoundaryCard
          key={territory.id}
          territory={territory}
          previousTerritory={previousTerritory}
        />
      ))}
    </div>
  );
}

export function MobileSheetHandle({
  expanded,
  onToggleExpand,
}: {
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const label = expanded ? 'Thu gọn bảng xuống' : 'Mở rộng bảng lên';
  return (
    <button
      type="button"
      onClick={onToggleExpand}
      aria-expanded={expanded}
      aria-label={label}
      title={label}
      className="flex w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 bg-[#FAF4E6]/95 pt-1.5 pb-0.5 text-[#8A6D4F] transition hover:text-[#5C191C] lg:hidden"
    >
      <span
        aria-hidden="true"
        className="h-1 w-10 rounded-full bg-[#B8893F]/45"
      />
      {expanded ? (
        <ChevronDown size={12} aria-hidden="true" />
      ) : (
        <ChevronUp size={12} aria-hidden="true" />
      )}
    </button>
  );
}

function DrawerListSearchBox({
  query,
  onChangeQuery,
}: {
  query: string;
  onChangeQuery: (value: string) => void;
}) {
  const hasQuery = query.length > 0;
  return (
    <div className="sticky -top-3 z-10 -mx-4 -mt-3 bg-[#FFFBF2] px-4 pt-3 pb-2.5">
      <div className="relative flex items-center">
        <Search
          size={13}
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 text-[#8A6D4F]"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
          placeholder="Tìm địa điểm..."
          aria-label="Tìm địa điểm"
          className="w-full rounded-lg border border-[#B8893F]/35 bg-white py-1.5 pl-8 pr-7 text-xs text-[#3D2B1F] placeholder:text-[#9A7D5C] focus:border-[#7A1F24] focus:outline-none focus:ring-1 focus:ring-[#7A1F24]/25"
        />
        {hasQuery && (
          <button
            type="button"
            onClick={() => onChangeQuery('')}
            aria-label="Xóa từ khóa tìm kiếm"
            title="Xóa từ khóa"
            className="absolute right-1.5 cursor-pointer rounded-full p-0.5 text-[#8A6D4F] hover:bg-[#F3E7CC] hover:text-[#5C191C]"
          >
            <X size={12} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

export function DrawerListBody({
  pins,
  activePinId,
  query,
  onChangeQuery,
  onSelectFromList,
}: {
  pins: readonly ResolvedAtlasPin[];
  activePinId: string | null;
  query: string;
  onChangeQuery?: (value: string) => void;
  onSelectFromList: (pinId: string) => void;
}) {
  return (
    <div>
      {onChangeQuery && (
        <DrawerListSearchBox query={query} onChangeQuery={onChangeQuery} />
      )}
      {pins.length === 0 ? (
        <p className="m-0 py-6 text-center text-xs text-[#6E5846]">
          Không có địa danh nào khớp bộ lọc hiện tại.
        </p>
      ) : (
        <ul className="m-0 list-none space-y-1 p-0">
          {pins.map((pin, idx) => {
            const isActive = pin.id === activePinId;
            return (
              <li key={pin.id}>
                <button
                  type="button"
                  onClick={() => onSelectFromList(pin.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isActive
                      ? 'bg-[#7A1F24] font-bold text-[#FFF6E3]'
                      : 'text-[#3D2B1F] hover:bg-[#F3E7CC]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <MapPin size={12} className="shrink-0 opacity-75" />
                    <span className="truncate">
                      {idx + 1}. {pin.title}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-[10.5px] ${
                      isActive ? 'text-[#FFE7B3]' : 'text-[#8A6D4F]'
                    }`}
                  >
                    {pin.dateText || pin.regionLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function DrawerFooter({
  pins,
  activePin,
  stepPinCount,
  stepPinIndex,
  canStepAcrossCampaign,
  activeStopIndex,
  totalStops,
  revealCount,
  onStep,
  onRevealAll,
}: {
  pins: readonly ResolvedAtlasPin[];
  activePin: ResolvedAtlasPin | null;
  stepPinCount?: number;
  stepPinIndex?: number | null;
  canStepAcrossCampaign: boolean;
  activeStopIndex: number | null;
  totalStops: number;
  revealCount: number | null;
  onStep: (delta: -1 | 1) => void;
  onRevealAll?: () => void;
}) {
  const totalCount =
    typeof stepPinCount === 'number' && stepPinCount > 0
      ? stepPinCount
      : pins.length;
  if (totalCount <= 1 && !canStepAcrossCampaign) return null;

  const foundIdx = activePin ? pins.findIndex((p) => p.id === activePin.id) : -1;
  const currentIndex =
    typeof stepPinIndex === 'number' && stepPinIndex >= 0
      ? stepPinIndex
      : foundIdx >= 0
        ? foundIdx
        : 0;
  const hasStopCounter = activeStopIndex !== null && totalStops > 0;

  return (
    <div className="shrink-0 border-t border-[#B8893F]/25 bg-[#FAF4E6]/95 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onStep(-1)}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-0.5 rounded-lg border border-[#B8893F]/45 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5C191C] transition hover:bg-[#F3E7CC] sm:min-h-[34px] sm:py-1 sm:text-[11px]"
        >
          <ChevronLeft size={14} aria-hidden="true" /> Điểm trước
        </button>

        <div className="flex min-w-0 flex-col items-center justify-center text-center leading-tight">
          <span className="font-mono text-[11px] font-bold text-[#6B4C1F]">
            Điểm {currentIndex + 1}/{totalCount}
          </span>
          {hasStopCounter && (
            <span className="text-[10px] font-semibold text-[#8A6D4F]">
              Mốc {activeStopIndex + 1}/{totalStops}
            </span>
          )}
          {revealCount !== null && onRevealAll && (
            <button
              type="button"
              onClick={onRevealAll}
              className="mt-0.5 cursor-pointer rounded-full border border-[#B8893F]/45 bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5C191C] hover:bg-[#F3E7CC]"
            >
              Hiện hết
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onStep(1)}
          className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-0.5 rounded-lg border border-[#B8893F]/45 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5C191C] transition hover:bg-[#F3E7CC] sm:min-h-[34px] sm:py-1 sm:text-[11px]"
        >
          Điểm sau <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
