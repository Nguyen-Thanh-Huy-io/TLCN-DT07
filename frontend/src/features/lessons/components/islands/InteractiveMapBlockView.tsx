'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  List,
  MapPin,
  RotateCcw,
} from 'lucide-react';
import { sanitizeRichHtml } from '@/utils/common';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import {
  MapDisplayMode,
  MapPinKind,
  MapTilePreset,
  type MapBlockData,
  type MapPinItem,
} from '../../types/block-builder.types';
import {
  MAP_PIN_KIND_META,
  isValidGeoCoord,
  normalizeMapBlock,
} from '../../utils/antique-map.strategy';
import { useResolvedMapTerritories } from '../../hooks/use-resolved-map-territories';

const AntiqueLeafletCanvas = dynamic(() => import('./AntiqueLeafletCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[340px] w-full items-center justify-center bg-[#EFE6D2]/70 text-xs font-semibold text-[#6B4C1F] sm:h-[380px]">
      Đang mở đồ bản địa bàn…
    </div>
  ),
});

interface BasemapModeOption {
  readonly preset: MapTilePreset;
  readonly label: string;
}

const BASEMAP_MODE_OPTIONS: readonly BasemapModeOption[] = [
  { preset: MapTilePreset.ANTIQUE_TERRAIN, label: 'Nền sạch' },
  { preset: MapTilePreset.ANTIQUE_LABELS, label: 'Địa danh' },
];

const NAV_KEY = {
  ARROW_LEFT: 'ArrowLeft',
  ARROW_RIGHT: 'ArrowRight',
} as const;

function resolvePinDisplayLabel(pin: MapPinItem, index: number): string {
  const trimmed = typeof pin.label === 'string' ? pin.label.trim() : '';
  return trimmed || `Mốc ${index + 1}`;
}

function MapPinDropdownList({
  pins,
  activePinId,
  onSelectPin,
}: {
  pins: readonly MapPinItem[];
  activePinId: string | null;
  onSelectPin: (pinId: string) => void;
}) {
  return (
    <div
      data-map-pin-list=""
      role="group"
      aria-label="Danh sách điểm mốc"
      className="hisgo-map-tabs-scroll max-h-[220px] space-y-1 overflow-y-auto border-t border-[#EDE3CE] bg-[#FAF5E8]/45 p-2"
    >
      {pins.map((pin, idx) => {
        const isActive = pin.id === activePinId;
        const pinLabel = resolvePinDisplayLabel(pin, idx);
        const kindMeta =
          pin.kind && MAP_PIN_KIND_META[pin.kind] ? MAP_PIN_KIND_META[pin.kind] : null;
        const badgeLabel = pin.roleLabel?.trim() || kindMeta?.label || null;
        return (
          <button
            key={pin.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectPin(pin.id)}
            className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg border-l-2 px-2.5 py-2 text-left transition ${
              isActive
                ? 'is-active border-l-[#7A1F24] bg-[#F4EBDA] text-[#2D1A10]'
                : 'border-l-transparent text-[#4F3B2C] hover:bg-[#F4EBDA]/65'
            }`}
          >
            <span
              className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full !text-[11px] font-bold tabular-nums ${
                isActive ? 'bg-[#7A1F24] text-white' : 'bg-[#EDE3CE] text-[#5C191C]'
              }`}
            >
              {idx + 1}
            </span>
            <span className="min-w-0 flex-1 truncate !text-[13px] font-semibold">
              {pinLabel}
            </span>
            {pin.yearText && (
              <span className="hidden shrink-0 !text-[11px] font-medium tabular-nums text-[#6B4C1F] sm:inline">
                {pin.yearText}
              </span>
            )}
            {badgeLabel && (
              <span
                className="shrink-0 rounded-full px-2 py-0.5 !text-[10.5px] font-semibold"
                style={{
                  color: kindMeta?.color ?? '#7A1F24',
                  background: kindMeta?.bg ?? '#FBECEB',
                }}
              >
                {badgeLabel}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function MapPinDetailBar({
  activePin,
  activeIndex,
  totalPins,
  listOpen,
  onStep,
  onSelectFirst,
  onToggleList,
}: {
  activePin: MapPinItem | null;
  activeIndex: number;
  totalPins: number;
  listOpen: boolean;
  onStep: (delta: number) => void;
  onSelectFirst: () => void;
  onToggleList: () => void;
}) {
  const listToggleCls = listOpen
    ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
    : 'border-[#DFD1B4] bg-white text-[#5C2A1E] hover:border-[#7A1F24]';

  if (!activePin) {
    return (
      <div className="hisgo-map-detail bg-[#FFFCF5] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 !text-[12.5px] text-[#6E5846]">
          <span>Đang xem toàn cảnh địa bàn — chọn một điểm mốc để xem chi tiết.</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSelectFirst}
              className="cursor-pointer rounded-lg border border-[#DFD1B4] bg-[#FAF5E8] px-2.5 py-1 !text-[11.5px] font-semibold text-[#7A1F24] transition hover:bg-[#F3E7CC]"
            >
              Xem mốc 1
            </button>
            <button
              type="button"
              aria-expanded={listOpen}
              onClick={onToggleList}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 !text-[11.5px] font-bold transition ${listToggleCls}`}
            >
              <List size={12} aria-hidden="true" />
              <span>{listOpen ? 'Ẩn danh sách' : `Danh sách (${totalPins})`}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const kindMeta =
    activePin.kind && MAP_PIN_KIND_META[activePin.kind] ? MAP_PIN_KIND_META[activePin.kind] : null;
  const badgeLabel = activePin.roleLabel?.trim() || kindMeta?.label || null;

  return (
    <div className="hisgo-map-detail bg-[#FFFCF5] px-4 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin size={14} className="shrink-0 text-[#7A1F24]" aria-hidden="true" />
            <span className="hisgo-map-pin-title !text-[13.5px] !leading-snug font-bold text-[#2D1A10]">
              {activeIndex + 1}. {resolvePinDisplayLabel(activePin, activeIndex)}
            </span>
            {activePin.yearText && (
              <span className="rounded-full bg-[#B8893F]/15 px-2 py-0.5 !text-[11px] !leading-snug font-semibold tabular-nums text-[#6B4C1F]">
                {activePin.yearText}
              </span>
            )}
            {badgeLabel && (
              <span
                className="rounded-full px-2 py-0.5 !text-[11px] !leading-snug font-semibold"
                style={{
                  color: kindMeta?.color ?? '#7A1F24',
                  background: kindMeta?.bg ?? '#FBECEB',
                }}
              >
                {badgeLabel}
              </span>
            )}
          </div>
          {activePin.description && (
            <p className="hisgo-map-pin-desc !m-0 !mt-1.5 max-w-[70ch] !text-[13px] !leading-relaxed text-[#4F3B2C]">
              {activePin.description}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          {totalPins > 1 && (
            <div className="hisgo-map-stepper inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#DFD1B4] bg-[#FAF5E8]/70 p-0.5">
              <button
                type="button"
                onClick={() => onStep(-1)}
                aria-label="Mốc trước"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#5C191C] transition hover:bg-[#F3E7CC]"
              >
                <ChevronLeft size={14} aria-hidden="true" />
              </button>
              <span className="px-1.5 !text-[11.5px] !leading-none font-bold tabular-nums text-[#5C4A3A]">
                {activeIndex + 1}/{totalPins}
              </span>
              <button
                type="button"
                onClick={() => onStep(1)}
                aria-label="Mốc sau"
                className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#5C191C] transition hover:bg-[#F3E7CC]"
              >
                <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            aria-expanded={listOpen}
            onClick={onToggleList}
            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 !text-[11.5px] !leading-none font-bold transition ${listToggleCls}`}
          >
            <List size={13} aria-hidden="true" />
            <span>{listOpen ? 'Ẩn danh sách' : `Danh sách (${totalPins})`}</span>
            {listOpen ? (
              <ChevronUp size={12} aria-hidden="true" />
            ) : (
              <ChevronDown size={12} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export function InteractiveMapBlockView({ block }: { block: MapBlockData }) {
  const norm = useMemo(() => normalizeMapBlock(block), [block]);
  const resolvedTerritories = useResolvedMapTerritories(norm.territories);
  const initialPreset =
    norm.tilePreset === MapTilePreset.ANTIQUE_LABELS
      ? MapTilePreset.ANTIQUE_LABELS
      : MapTilePreset.ANTIQUE_TERRAIN;
  const [tilePreset, setTilePreset] = useState<MapTilePreset>(initialPreset);
  const [activePinId, setActivePinId] = useState<string | null>(norm.pins[0]?.id ?? null);
  const [listOpen, setListOpen] = useState(false);
  const [resetTick, setResetTick] = useState(0);

  const activePins = useMemo(() => {
    if (norm.mode === MapDisplayMode.IMAGE_MAP) {
      return norm.pins.filter(
        (p) => typeof p.xPercent === 'number' && typeof p.yPercent === 'number',
      );
    }
    return norm.pins.filter((p) => isValidGeoCoord(p.lat, p.lng));
  }, [norm.mode, norm.pins]);

  const activeIndex = activePins.findIndex((p) => p.id === activePinId);
  const activePin = activeIndex >= 0 ? activePins[activeIndex] : null;
  const hasGeo =
    norm.mode === MapDisplayMode.GEO_MAP &&
    norm.centerLat !== null &&
    norm.centerLng !== null;
  const hasImageMap = norm.mode === MapDisplayMode.IMAGE_MAP && Boolean(norm.mapImageUrl);
  const safeDescHtml = useMemo(
    () => sanitizeRichHtml(block.description || ''),
    [block.description],
  );

  const goStep = (delta: number) => {
    if (activePins.length === 0) return;
    const base = activeIndex >= 0 ? activeIndex : 0;
    const next = (base + delta + activePins.length) % activePins.length;
    setActivePinId(activePins[next].id);
  };

  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (activePins.length < 2) return;
    if (event.key === NAV_KEY.ARROW_RIGHT) {
      event.preventDefault();
      goStep(1);
    } else if (event.key === NAV_KEY.ARROW_LEFT) {
      event.preventDefault();
      goStep(-1);
    }
  };

  return (
    <section
      className="hisgo-map-block not-prose my-6 overflow-hidden rounded-2xl border border-[#DFD1B4] bg-[#FFFCF5] font-sans shadow-xs"
      aria-label={`Đồ bản địa bàn: ${block.locationName}`}
      data-testid="interactive-map-block"
    >
      {/* Header sạch: nhãn, niên đại, tọa độ và tiêu đề tiếng Việt chuẩn */}
      <div className="hisgo-map-card-header border-b border-[#EDE3CE] bg-[#FAF5E8]/85 px-4 py-3">
        <div className="hisgo-map-header">
          <span className="hisgo-map-eyebrow inline-flex items-center gap-1">
            <Compass size={13} aria-hidden="true" />
            {hasImageMap ? 'Lược đồ lịch sử' : 'Đồ bản địa bàn'}
          </span>
          {norm.eraText && <span className="hisgo-map-meta-pill">{norm.eraText}</span>}
          {norm.coordinatesText && (
            <span className="hisgo-map-meta-coord">{norm.coordinatesText}</span>
          )}
        </div>
        <h4 className="hisgo-map-title !m-0 !text-[17px] !leading-snug sm:!text-[18px]">
          {block.locationName}
        </h4>
      </div>

      {/* Khung bản đồ tràn viền + cụm điều khiển nổi góc trên phải */}
      {hasGeo && (
        <div className="relative isolate z-0">
          <div className="absolute right-3 top-3 z-[1001] flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Chế độ nền bản đồ"
              className="hisgo-map-overlay-ctrl inline-flex items-center gap-0.5 rounded-full border border-[#DFD1B4] bg-[#FFFCF5]/92 p-0.5 shadow-sm backdrop-blur-sm"
            >
              {BASEMAP_MODE_OPTIONS.map((opt) => {
                const isSelected = tilePreset === opt.preset;
                return (
                  <button
                    key={opt.preset}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setTilePreset(opt.preset)}
                    className={`cursor-pointer rounded-full px-2.5 py-1 !text-[11px] !leading-none font-bold transition ${
                      isSelected
                        ? 'bg-[#7A1F24] text-white shadow-xs'
                        : 'text-[#5C4A3A] hover:bg-[#F3E7CC]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                setActivePinId(null);
                setResetTick((t) => t + 1);
              }}
              title="Đặt lại góc nhìn"
              aria-label="Đặt lại góc nhìn"
              className="hisgo-map-overlay-ctrl inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#DFD1B4] bg-[#FFFCF5]/92 text-[#5C4A3A] shadow-sm backdrop-blur-sm transition hover:bg-[#F3E7CC] hover:text-[#7A1F24]"
            >
              <RotateCcw size={14} aria-hidden="true" />
            </button>
          </div>

          <AntiqueLeafletCanvas
            key={resetTick}
            frameless
            showStepNumbers
            activePinLabelOnly
            heightClass="h-[340px] sm:h-[380px]"
            centerLat={norm.centerLat as number}
            centerLng={norm.centerLng as number}
            zoom={norm.zoom}
            tilePreset={tilePreset}
            pins={activePins}
            territories={resolvedTerritories.length > 0 ? resolvedTerritories : undefined}
            activePinId={activePinId}
            showRoute={norm.showRoute}
            routeEdges={norm.routeEdges.length > 0 ? norm.routeEdges : undefined}
            onSelectPin={(id) => setActivePinId(id)}
          />
        </div>
      )}

      {hasImageMap && (
        <figure className="m-0">
          <div className="relative overflow-hidden bg-[#EFE6D2]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveBackendAssetUrl(norm.mapImageUrl)}
              alt={norm.mapImageCaption || block.locationName}
              className="block max-h-[460px] w-full object-contain"
            />
            {activePins.map((pin, idx) => {
              const kind = pin.kind && MAP_PIN_KIND_META[pin.kind] ? pin.kind : MapPinKind.LANDMARK;
              const isActive = pin.id === activePinId;
              const pinLabel = resolvePinDisplayLabel(pin, idx);
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => setActivePinId(pin.id)}
                  style={{
                    left: `${pin.xPercent}%`,
                    top: `${pin.yPercent}%`,
                    background: MAP_PIN_KIND_META[kind].color,
                  }}
                  title={pinLabel}
                  aria-label={`${idx + 1}. ${pinLabel}`}
                  className={`hisgo-map-pin-dot absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer ${
                    isActive ? 'hisgo-map-pin-dot--active' : ''
                  }`}
                >
                  {pin.emoji?.trim() || idx + 1}
                </button>
              );
            })}
          </div>
          {norm.mapImageCaption && (
            <figcaption className="border-t border-[#EDE3CE]/80 bg-[#FAF5E8]/40 px-4 py-1.5 text-center !text-[12px] italic text-[#6E5846]">
              {norm.mapImageCaption}
            </figcaption>
          )}
        </figure>
      )}

      {/* Thanh chi tiết mốc đang chọn + stepper + danh sách dọc thu gọn */}
      {activePins.length > 0 && (
        <div
          className="hisgo-map-panel border-t border-[#EDE3CE]"
          onKeyDown={handlePanelKeyDown}
        >
          <MapPinDetailBar
            activePin={activePin}
            activeIndex={activeIndex}
            totalPins={activePins.length}
            listOpen={listOpen}
            onStep={goStep}
            onSelectFirst={() => setActivePinId(activePins[0].id)}
            onToggleList={() => setListOpen((v) => !v)}
          />

          {listOpen && (
            <MapPinDropdownList
              pins={activePins}
              activePinId={activePinId}
              onSelectPin={setActivePinId}
            />
          )}
        </div>
      )}

      {/* Chú giải vùng lãnh thổ gọn khi bản đồ có vùng tô */}
      {norm.territories.length > 0 && (
        <div
          data-map-territory-legend=""
          className="flex flex-wrap items-center gap-1.5 border-t border-[#EDE3CE] bg-[#FAF5E8]/35 px-4 py-2"
        >
          {norm.territories.map((t) => (
            <span
              key={t.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD1B4] bg-[#FFFCF5] px-2.5 py-0.5 !text-[11px] font-semibold text-[#3D2B1F]"
            >
              <span
                style={{
                  backgroundColor: t.fillColor,
                  borderColor: t.strokeColor,
                }}
                className="h-2.5 w-2.5 shrink-0 rounded-xs border"
              />
              <span>{t.name.trim() || 'Vùng lãnh thổ'}</span>
              {t.subtitle?.trim() && (
                <span className="font-normal text-[#6E5846]">· {t.subtitle.trim()}</span>
              )}
            </span>
          ))}
        </div>
      )}

      {/* Mô tả tổng quan bản đồ gọn ở đáy thẻ */}
      {safeDescHtml && (
        <div
          className="hisgo-map-desc hisgo-rich-inline border-t border-[#EDE3CE] bg-[#FAF5E8]/40 px-4 py-2.5 !text-[13px] !leading-relaxed"
          dangerouslySetInnerHTML={{ __html: safeDescHtml }}
        />
      )}
    </section>
  );
}
