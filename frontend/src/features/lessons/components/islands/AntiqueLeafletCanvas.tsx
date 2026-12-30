'use client';

import React from 'react';
import 'leaflet/dist/leaflet.css';
import { MAP_TILE_CONFIGS } from '../../utils/antique-map.strategy';
import { useAntiqueLeafletCanvas } from '../../hooks/useAntiqueLeafletCanvas';
import type {
  AntiqueLeafletCanvasProps,
  SelectableProvinceOverlay,
  TerritoryOverlayItem,
} from './antique-leaflet-pins.util';
import { resolveWrapperCursorClass } from './antique-leaflet-freehand.util';

export type {
  AntiqueLeafletCanvasProps,
  SelectableProvinceOverlay,
  TerritoryOverlayItem,
};

export default function AntiqueLeafletCanvas(props: AntiqueLeafletCanvasProps) {
  const {
    tilePreset,
    showOffscreenIndicators = false,
    editable = false,
    freehandDrawActive = false,
    heightClass = 'h-[340px] sm:h-[380px]',
    frameless = false,
  } = props;
  const { hostRef, offscreenIndicators, handleOffscreenClick } =
    useAntiqueLeafletCanvas(props);

  const tileCfg = MAP_TILE_CONFIGS[tilePreset];
  const wrapperCursorClass = resolveWrapperCursorClass(freehandDrawActive, editable);
  const frameClass = frameless
    ? 'bg-[#EFE6D2]'
    : 'rounded-xl border border-[#B8893F]/50 bg-[#EFE6D2]';

  return (
    <div
      className={`relative isolate z-0 w-full overflow-hidden ${frameClass} ${tileCfg.filterClass} ${heightClass} ${wrapperCursorClass}`}
      data-testid="antique-leaflet-canvas"
    >
      <div ref={hostRef} className="h-full w-full" />
      {showOffscreenIndicators && offscreenIndicators.length > 0 && (
        <div
          className="hisgo-map-offscreen-bar"
          aria-label="Các địa điểm ngoài khung nhìn hiện tại"
        >
          {offscreenIndicators.map((item) => (
            <button
              key={item.id}
              type="button"
              className="hisgo-map-offscreen-pill"
              onClick={() => handleOffscreenClick(item)}
              title={`Di chuyển tới ${item.label}`}
            >
              <span className="hisgo-map-offscreen-arrow" aria-hidden="true">
                {item.arrow}
              </span>
              <span className="hisgo-map-offscreen-label">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
