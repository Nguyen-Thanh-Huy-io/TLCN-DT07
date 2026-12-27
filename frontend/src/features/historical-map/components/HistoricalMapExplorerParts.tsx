'use client';

import React, { useMemo } from 'react';
import {
  BookOpen,
  ChevronDown,
  Compass,
  HelpCircle,
  Layers,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Route,
  Settings2,
  X,
} from 'lucide-react';
import { MapTilePreset } from '@/features/lessons/types/block-builder.types';
import { MAP_TILE_CONFIGS } from '@/features/lessons/utils/antique-map.strategy';
import { dispatchOpenGuidedTour } from '@/features/guided-tour/components/GuidedTourTrigger';
import { TourId } from '@/features/guided-tour/utils/tour.registry';
import {
  SearchableOptionPopover,
  type SearchableOptionItem,
} from '@/components/common/SearchableOptionPopover';
import {
  buildCampaignOptionSubtitle,
  type CampaignEntry,
} from '../utils/historical-map-explorer.helpers';

const TILE_PRESET_OPTIONS: readonly MapTilePreset[] = [
  MapTilePreset.ANTIQUE_TOPO,
  MapTilePreset.ANTIQUE_TERRAIN,
];

const CAMPAIGN_SEARCH_THRESHOLD = 6;

const PIN_SYMBOL_ITEMS: readonly { icon: string; label: string }[] = [
  { icon: '🚩', label: 'Địa điểm hoặc sự kiện chính' },
  { icon: '⚔️', label: 'Giao tranh hoặc diễn biến quân sự' },
  { icon: '⭐', label: 'Trung tâm quan trọng hoặc đầu mối' },
  { icon: '🏛️', label: 'Di tích hoặc công trình lịch sử' },
  { icon: '📍', label: 'Tỉnh thành hoặc địa bàn hành chính' },
];

export function CampaignLoadingPill({
  isLoading,
  hasError,
  onRetry,
}: {
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
}) {
  if (!isLoading && !hasError) return null;
  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none absolute top-3 left-1/2 z-[485] inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#B8893F]/45 bg-[#FFFBF2]/95 px-3 py-1 text-[11px] font-semibold text-[#5C191C] shadow-md backdrop-blur-md"
      >
        <Loader2 size={12} className="animate-spin text-[#7A1F24]" aria-hidden="true" />
        <span>Đang tải chiến dịch…</span>
      </div>
    );
  }
  return (
    <div
      role="alert"
      className="pointer-events-auto absolute top-3 left-1/2 z-[485] inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#9B1B20]/40 bg-[#FFF5F5]/95 px-3 py-1 text-[11px] font-semibold text-[#7A1F24] shadow-md backdrop-blur-md"
    >
      <span>Không tải được dữ liệu chiến dịch</span>
      <button
        type="button"
        onClick={onRetry}
        className="cursor-pointer rounded-full bg-[#7A1F24] px-2 py-0.5 text-[10.5px] font-bold text-white hover:bg-[#5C191C]"
      >
        Thử lại
      </button>
    </div>
  );
}

export function MapNowViewingCard({
  campaigns,
  activeCampaignSlug,
  subtitle,
  onSelectCampaign,
  onOpenLibrary,
}: {
  campaigns: readonly CampaignEntry[];
  activeCampaignSlug: string;
  subtitle: string;
  onSelectCampaign: (slug: string) => void;
  onOpenLibrary: () => void;
}) {
  const optionItems: SearchableOptionItem[] = useMemo(
    () =>
      campaigns.map((campaign) => ({
        value: campaign.slug,
        label: campaign.title,
        subtitle: buildCampaignOptionSubtitle(campaign),
      })),
    [campaigns],
  );
  const activeCampaign = campaigns.find((c) => c.slug === activeCampaignSlug);

  return (
    <div className="pointer-events-auto max-w-full rounded-xl border border-[#B8893F]/45 bg-[#FFFBF2]/95 px-2.5 py-1.5 shadow-md backdrop-blur-md sm:max-w-[min(360px,calc(100vw-220px))]">
      {campaigns.length > 0 ? (
        <SearchableOptionPopover
          items={optionItems}
          selectedValue={activeCampaignSlug}
          onSelect={onSelectCampaign}
          alwaysShowSearch
          searchableThreshold={CAMPAIGN_SEARCH_THRESHOLD}
          align="left"
          panelClassName="w-[min(360px,calc(100vw-4rem))]"
          searchPlaceholder="Tìm chiến dịch, chủ đề..."
          emptyLabel="Không tìm thấy chiến dịch phù hợp"
          ariaLabel="Chọn dòng thời gian"
          footer={
            <button
              type="button"
              onClick={onOpenLibrary}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold text-[#7A1F24] transition hover:bg-[#F3E7CC]"
            >
              <LayoutGrid size={13} aria-hidden="true" />
              <span>Xem tất cả chiến dịch</span>
            </button>
          }
          trigger={
            <div className="flex min-w-0 items-center gap-1.5 pr-0.5 text-left">
              <Compass size={14} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
              <span className="truncate font-serif text-xs font-bold text-[#5C191C] sm:text-[13px]">
                {activeCampaign?.title ?? campaigns[0]?.title}
              </span>
              <ChevronDown
                size={13}
                className="shrink-0 text-[#8A6D4F]"
                aria-hidden="true"
              />
            </div>
          }
        />
      ) : (
        <div className="flex items-center gap-1.5">
          <Compass size={14} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
          <span className="truncate text-xs font-medium text-[#6E5846]">
            Chưa có dòng thời gian gắn bản đồ
          </span>
        </div>
      )}
      <p className="mt-0.5 truncate pl-5 text-[11px] font-medium text-[#6E5846]">
        {subtitle}
      </p>
    </div>
  );
}

function BasemapPresetSelector({
  tilePreset,
  onSelectTilePreset,
}: {
  tilePreset: MapTilePreset;
  onSelectTilePreset: (preset: MapTilePreset) => void;
}) {
  return (
    <div className="space-y-1.5">
      <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#8A6D4F] uppercase">
        <MapIcon size={12} className="text-[#7A1F24]" /> Bản đồ nền
      </span>
      <div className="space-y-1">
        {TILE_PRESET_OPTIONS.map((preset) => {
          const isActive = preset === tilePreset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => onSelectTilePreset(preset)}
              aria-pressed={isActive}
              className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                isActive
                  ? 'border-[#7A1F24] bg-[#7A1F24]/10 text-[#5C191C]'
                  : 'border-[#B8893F]/35 bg-white text-[#5C4432] hover:bg-[#FAF4E6]'
              }`}
            >
              <span>{MAP_TILE_CONFIGS[preset].label}</span>
              <span
                className={`h-2 w-2 rounded-full ${
                  isActive ? 'bg-[#7A1F24]' : 'border border-[#B8893F]/60 bg-transparent'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ConfiguredRouteToggle({
  configuredRouteCount,
  showConfiguredRoutes,
  onToggleConfiguredRoutes,
}: {
  configuredRouteCount: number;
  showConfiguredRoutes: boolean;
  onToggleConfiguredRoutes: (checked: boolean) => void;
}) {
  if (configuredRouteCount <= 0) return null;
  return (
    <div className="space-y-1.5">
      <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#8A6D4F] uppercase">
        <Route size={12} className="text-[#7A1F24]" /> Mũi tên sử liệu
      </span>
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-xs font-semibold text-[#5C4432] hover:bg-[#FAF4E6]">
        <span>Hiển thị mũi tên ({configuredRouteCount})</span>
        <input
          type="checkbox"
          checked={showConfiguredRoutes}
          onChange={(e) => onToggleConfiguredRoutes(e.target.checked)}
          className="accent-[#7A1F24]"
        />
      </label>
    </div>
  );
}

export function MapDisplayOptionsMenu({
  open,
  onToggleOpen,
  onClose,
  tilePreset,
  onSelectTilePreset,
  showTerritories,
  onToggleTerritories,
  canComparePrevious,
  previousTerritoryName,
  comparePreviousTerritory,
  onToggleComparePrevious,
  configuredRouteCount,
  showConfiguredRoutes,
  onToggleConfiguredRoutes,
  focusMode,
  onToggleFocusMode,
  onOpenLegend,
}: {
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  tilePreset: MapTilePreset;
  onSelectTilePreset: (preset: MapTilePreset) => void;
  showTerritories: boolean;
  onToggleTerritories: (checked: boolean) => void;
  canComparePrevious: boolean;
  previousTerritoryName: string | null;
  comparePreviousTerritory: boolean;
  onToggleComparePrevious: (checked: boolean) => void;
  configuredRouteCount: number;
  showConfiguredRoutes: boolean;
  onToggleConfiguredRoutes: (checked: boolean) => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  onOpenLegend: () => void;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Tùy chọn hiển thị bản đồ"
        title="Tùy chọn hiển thị"
        className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border shadow-md backdrop-blur-md transition ${
          open
            ? 'border-[#7A1F24] bg-[#7A1F24] text-[#FFF6E3]'
            : 'border-[#B8893F]/45 bg-[#FFFBF2]/95 text-[#5C191C] hover:bg-[#F3E7CC]'
        }`}
      >
        <Settings2 size={16} />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Tùy chọn hiển thị bản đồ"
          className="absolute top-full right-0 z-30 mt-2 w-72 space-y-3 rounded-2xl border border-[#B8893F]/55 bg-[#FFFBF2]/98 p-3.5 text-[#4F3B2C] shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between border-b border-[#B8893F]/25 pb-2">
            <span className="text-xs font-bold tracking-wider text-[#7A1F24] uppercase">
              Tùy chọn hiển thị
            </span>
            <button
              type="button"
              aria-label="Đóng tùy chọn hiển thị"
              onClick={onClose}
              className="cursor-pointer rounded-full p-1 text-[#6E5846] hover:bg-[#F3E7CC] hover:text-[#5C191C]"
            >
              <X size={13} />
            </button>
          </div>

          <BasemapPresetSelector
            tilePreset={tilePreset}
            onSelectTilePreset={onSelectTilePreset}
          />

          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#8A6D4F] uppercase">
              <Layers size={12} className="text-[#7A1F24]" /> Lớp ranh giới
            </span>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-xs font-semibold text-[#5C4432] hover:bg-[#FAF4E6]">
              <span>Hiển thị ranh giới lãnh thổ</span>
              <input
                type="checkbox"
                checked={showTerritories}
                onChange={(e) => onToggleTerritories(e.target.checked)}
                className="accent-[#7A1F24]"
              />
            </label>

            {canComparePrevious && (
              <label className="flex cursor-pointer items-start justify-between gap-2 rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-xs font-semibold text-[#5C4432] hover:bg-[#FAF4E6]">
                <span className="min-w-0">
                  <span className="block">So sánh mốc trước</span>
                  {previousTerritoryName && (
                    <span className="mt-0.5 block truncate text-[10.5px] font-normal text-[#6E5846]">
                      Đối chiếu: {previousTerritoryName}
                    </span>
                  )}
                </span>
                <input
                  type="checkbox"
                  checked={comparePreviousTerritory}
                  onChange={(e) => onToggleComparePrevious(e.target.checked)}
                  className="mt-0.5 shrink-0 accent-[#7A1F24]"
                />
              </label>
            )}
          </div>

          <ConfiguredRouteToggle
            configuredRouteCount={configuredRouteCount}
            showConfiguredRoutes={showConfiguredRoutes}
            onToggleConfiguredRoutes={onToggleConfiguredRoutes}
          />

          <div className="space-y-1.5 border-t border-[#B8893F]/20 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onToggleFocusMode();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-left text-xs font-semibold text-[#5C191C] hover:bg-[#FAF4E6]"
            >
              {focusMode ? (
                <Minimize2 size={13} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
              ) : (
                <Maximize2 size={13} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
              )}
              <span>{focusMode ? 'Thoát chế độ tập trung' : 'Chế độ tập trung'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLegend();
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-left text-xs font-semibold text-[#5C191C] hover:bg-[#FAF4E6]"
            >
              <BookOpen size={13} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
              <span>Chú giải ký hiệu</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                dispatchOpenGuidedTour(TourId.HISTORICAL_MAP);
              }}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl border border-[#B8893F]/35 bg-white px-2.5 py-2 text-left text-xs font-semibold text-[#5C191C] hover:bg-[#FAF4E6]"
            >
              <HelpCircle size={13} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
              <span>Hướng dẫn sử dụng bản đồ</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MapSymbolLegendModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-label="Chú giải ký hiệu bản đồ và dòng thời gian"
      className="fixed inset-0 z-[580] flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#B8893F]/50 bg-[#FFFBF2] text-xs text-[#4F3B2C] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#B8893F]/25 bg-[#FAF4E6] px-4 py-2.5">
          <span className="font-bold tracking-wider text-[#7A1C1C] uppercase">
            Chú giải ký hiệu
          </span>
          <button
            type="button"
            aria-label="Đóng chú giải"
            onClick={onClose}
            className="cursor-pointer rounded-full p-1 text-[#6E5846] hover:bg-[#F3E7CC] hover:text-[#5C191C]"
          >
            <X size={15} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-3.5 overflow-y-auto p-4">
          <section className="rounded-lg border border-[#B8893F]/25 bg-[#FAF4E6]/80 px-3 py-2">
            <h4 className="m-0 mb-1 text-[10.5px] font-bold tracking-wider text-[#7A1C1C] uppercase">
              Điểm bản đồ vs Mốc thời gian
            </h4>
            <p className="m-0 leading-relaxed">
              <strong>Mốc</strong> là từng giai đoạn trên thanh dòng thời gian; mỗi mốc có
              thể gắn với 1 hoặc nhiều <strong>điểm</strong> địa danh trên bản đồ.
            </p>
          </section>

          <section>
            <h4 className="m-0 mb-1.5 text-[10.5px] font-bold tracking-wider text-[#7A1C1C] uppercase">
              Biểu tượng ghim
            </h4>
            <ul className="m-0 list-none space-y-1.5 p-0">
              {PIN_SYMBOL_ITEMS.map((item) => (
                <li key={item.icon} className="flex items-center gap-2.5">
                  <span aria-hidden="true" className="inline-flex h-5 w-5 items-center justify-center text-sm">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="border-t border-[#B8893F]/20 pt-3">
            <h4 className="m-0 mb-1.5 text-[10.5px] font-bold tracking-wider text-[#7A1C1C] uppercase">
              Vùng &amp; mũi tên
            </h4>
            <ul className="m-0 list-none space-y-2 p-0">
              <li className="flex items-center gap-2.5">
                <span aria-hidden="true" className="inline-block h-3.5 w-5 shrink-0 rounded-xs border border-[#9A1B20] bg-[#B91C2E]/25" />
                <span>Vùng màu: địa giới theo mốc hoặc toàn cảnh</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span aria-hidden="true" className="inline-block h-3.5 w-5 shrink-0 rounded-xs border border-dashed border-[#475569] bg-[#94A3B8]/25" />
                <span>Viền nét đứt xám: địa giới mốc trước</span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
