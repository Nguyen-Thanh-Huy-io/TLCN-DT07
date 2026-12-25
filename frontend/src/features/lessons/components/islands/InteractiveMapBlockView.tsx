'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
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
} from '../../types/block-builder.types';
import {
  MAP_PIN_KIND_META,
  MAP_TILE_CONFIGS,
  isValidGeoCoord,
  normalizeMapBlock,
} from '../../utils/antique-map.strategy';

const AntiqueLeafletCanvas = dynamic(() => import('./AntiqueLeafletCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[340px] w-full items-center justify-center rounded-xl border border-[#B8893F]/45 bg-[#EFE6D2]/70 text-xs font-semibold text-[#6B4C1F]">
      Đang mở đồ bản cổ…
    </div>
  ),
});

function CompassRoseSvg() {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className="h-9 w-9 shrink-0 text-[#7A1F24]/80"
      fill="none"
    >
      <circle cx="24" cy="24" r="20" stroke="currentColor" strokeWidth="1.2" opacity="0.45" />
      <circle cx="24" cy="24" r="14" stroke="#B8893F" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />
      <path d="M24 4 L27.5 20.5 L24 18 L20.5 20.5 Z" fill="#7A1F24" />
      <path d="M24 44 L27.5 27.5 L24 30 L20.5 27.5 Z" fill="#B8893F" opacity="0.85" />
      <path d="M4 24 L20.5 20.5 L18 24 L20.5 27.5 Z" fill="#B8893F" opacity="0.65" />
      <path d="M44 24 L27.5 20.5 L30 24 L27.5 27.5 Z" fill="#B8893F" opacity="0.65" />
      <circle cx="24" cy="24" r="2.2" fill="#5C191C" />
    </svg>
  );
}

export function InteractiveMapBlockView({ block }: { block: MapBlockData }) {
  const norm = useMemo(() => normalizeMapBlock(block), [block]);
  const [tilePreset, setTilePreset] = useState<MapTilePreset>(norm.tilePreset);
  const [activePinId, setActivePinId] = useState<string | null>(norm.pins[0]?.id ?? null);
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
  const hasGeo = norm.mode === MapDisplayMode.GEO_MAP && norm.centerLat !== null && norm.centerLng !== null;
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

  return (
    <section
      className="hisgo-map-block"
      aria-label={`Đồ bản địa bàn: ${block.locationName}`}
      data-testid="interactive-map-block"
    >
      {/* Header đồng cổ + la bàn */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="hisgo-map-header">
            <span className="hisgo-map-eyebrow inline-flex items-center gap-1">
              <Compass size={13} />
              {hasImageMap ? 'Lược đồ lịch sử' : 'Đồ bản địa bàn'}
            </span>
            {norm.eraText && <span className="hisgo-map-meta-pill">{norm.eraText}</span>}
            {norm.coordinatesText && (
              <span className="hisgo-map-meta-coord">{norm.coordinatesText}</span>
            )}
          </div>
          <h4 className="hisgo-map-title">{block.locationName}</h4>
        </div>
        <div className="flex items-center gap-2">
          {hasGeo && (
            <>
              <button
                type="button"
                onClick={() =>
                  setTilePreset((prev) =>
                    prev === MapTilePreset.ANTIQUE_TERRAIN
                      ? MapTilePreset.ANTIQUE_LABELS
                      : MapTilePreset.ANTIQUE_TERRAIN,
                  )
                }
                className="cursor-pointer rounded-full border border-[#B8893F]/50 bg-[#FFFBF2] px-2.5 py-1 text-[11px] font-bold text-[#6B4C1F] transition hover:bg-[#F3E7CC]"
              >
                {tilePreset === MapTilePreset.ANTIQUE_TERRAIN
                  ? MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_LABELS].label
                  : MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_TERRAIN].label}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePinId(null);
                  setResetTick((t) => t + 1);
                }}
                title="Đặt lại góc nhìn"
                className="cursor-pointer rounded-full border border-[#B8893F]/50 bg-[#FFFBF2] p-1.5 text-[#6B4C1F] transition hover:bg-[#F3E7CC]"
              >
                <RotateCcw size={13} />
              </button>
            </>
          )}
          <CompassRoseSvg />
        </div>
      </div>

      {/* Thân bản đồ */}
      {hasGeo && (
        <AntiqueLeafletCanvas
          key={resetTick}
          centerLat={norm.centerLat as number}
          centerLng={norm.centerLng as number}
          zoom={norm.zoom}
          tilePreset={tilePreset}
          pins={activePins}
          activePinId={activePinId}
          showRoute={norm.showRoute}
          onSelectPin={(id) => setActivePinId(id)}
        />
      )}

      {hasImageMap && (
        <figure className="m-0">
          <div className="relative overflow-hidden rounded-xl border border-[#B8893F]/55 bg-[#EFE6D2]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveBackendAssetUrl(norm.mapImageUrl)}
              alt={norm.mapImageCaption || block.locationName}
              className="block max-h-[460px] w-full object-contain"
            />
            {activePins.map((pin, idx) => {
              const kind = pin.kind && MAP_PIN_KIND_META[pin.kind] ? pin.kind : MapPinKind.LANDMARK;
              const isActive = pin.id === activePinId;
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
                  title={pin.label}
                  className={`hisgo-map-pin-dot absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer ${
                    isActive ? 'hisgo-map-pin-dot--active' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          {norm.mapImageCaption && (
            <figcaption className="mt-1.5 text-center text-[12px] italic text-[#6E5846]">
              {norm.mapImageCaption}
            </figcaption>
          )}
        </figure>
      )}

      {/* Chú thích điểm mốc đang chọn + điều hướng mốc trước/sau */}
      {activePin && (
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#B8893F]/45 bg-[#FFFBF2]/95 px-3.5 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#5C191C]">
              <MapPin size={13} className="shrink-0 text-[#7A1F24]" />
              <span>
                {activeIndex + 1}. {activePin.label}
              </span>
              {activePin.yearText && (
                <span className="rounded-full bg-[#B8893F]/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#6B4C1F]">
                  {activePin.yearText}
                </span>
              )}
              {activePin.kind && MAP_PIN_KIND_META[activePin.kind] && (
                <span
                  className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
                  style={{
                    color: MAP_PIN_KIND_META[activePin.kind].color,
                    background: MAP_PIN_KIND_META[activePin.kind].bg,
                  }}
                >
                  {MAP_PIN_KIND_META[activePin.kind].label}
                </span>
              )}
            </div>
            {activePin.description && (
              <p className="m-0 mt-1 text-xs leading-relaxed text-[#4F3B2C]">
                {activePin.description}
              </p>
            )}
          </div>
          {activePins.length > 1 && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => goStep(-1)}
                aria-label="Mốc trước"
                className="inline-flex cursor-pointer items-center gap-0.5 rounded-full border border-[#B8893F]/45 bg-white px-2 py-1 text-[11px] font-semibold text-[#5C191C] hover:bg-[#F3E7CC]"
              >
                <ChevronLeft size={13} /> Trước
              </button>
              <button
                type="button"
                onClick={() => goStep(1)}
                aria-label="Mốc sau"
                className="inline-flex cursor-pointer items-center gap-0.5 rounded-full border border-[#B8893F]/45 bg-white px-2 py-1 text-[11px] font-semibold text-[#5C191C] hover:bg-[#F3E7CC]"
              >
                Sau <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mô tả địa bàn */}
      {safeDescHtml && (
        <div
          className="hisgo-map-desc hisgo-rich-inline mt-3"
          dangerouslySetInnerHTML={{ __html: safeDescHtml }}
        />
      )}

      {/* Dải chip điểm mốc */}
      {activePins.length > 0 && (
        <div className="hisgo-map-pin-strip">
          {activePins.map((pin, idx) => {
            const isActive = pin.id === activePinId;
            return (
              <button
                key={pin.id}
                type="button"
                onClick={() => setActivePinId(pin.id)}
                className={`hisgo-map-pin-chip cursor-pointer transition ${
                  isActive
                    ? '!border-[#7A1F24] !bg-[#7A1F24] !text-white'
                    : 'hover:bg-[#F3E7CC]'
                }`}
              >
                {idx + 1}. {pin.label}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
