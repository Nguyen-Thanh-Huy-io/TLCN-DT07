'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Compass,
  Image as ImageIcon,
  MapPin,
  Route,
  Search,
  Trash2,
} from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import {
  MapDisplayMode,
  MapPinKind,
  MapTilePreset,
  type MapBlockData,
  type MapPinItem,
} from '../../types/block-builder.types';
import { createBlockUUID } from '../../strategies/row-layout.strategy';
import {
  HISTORICAL_MAP_PRESETS,
  MAP_PIN_KIND_META,
  MAP_TILE_CONFIGS,
  formatCoordinatesLabel,
  normalizeMapBlock,
  searchPlaceNominatim,
  type NominatimSearchResult,
} from '../../utils/antique-map.strategy';
import { CompactRichTextField } from './CompactRichTextField';

const AntiqueLeafletCanvas = dynamic(() => import('../islands/AntiqueLeafletCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[280px] w-full items-center justify-center rounded-xl border border-[#B8893F]/40 bg-[#EFE6D2]/60 text-xs text-[#6B4C1F]">
      Đang tải bản đồ tương tác…
    </div>
  ),
});

interface MapBlockItemEditorProps {
  data: MapBlockData;
  onChange: (updates: Partial<MapBlockData>) => void;
}

const PIN_KIND_OPTIONS = Object.values(MapPinKind);

export function MapBlockItemEditor({ data, onChange }: MapBlockItemEditorProps) {
  const norm = useMemo(() => normalizeMapBlock(data), [data]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NominatimSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [activePinId, setActivePinId] = useState<string | null>(norm.pins[0]?.id ?? null);

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setSearchError('');
    try {
      const results = await searchPlaceNominatim(q);
      setSearchResults(results);
      if (results.length === 0) setSearchError('Không tìm thấy địa danh phù hợp.');
    } catch {
      setSearchError('Không gọi được dịch vụ tìm địa danh.');
    } finally {
      setSearching(false);
    }
  };

  const applySearchResult = (res: NominatimSearchResult) => {
    onChange({
      centerLat: res.lat,
      centerLng: res.lng,
      zoom: 12,
      coordinatesText: formatCoordinatesLabel(res.lat, res.lng),
      locationName: data.locationName || res.displayName.split(',')[0],
    });
    setSearchResults([]);
    setSearchQuery('');
  };

  const applyPreset = (presetId: string) => {
    const preset = HISTORICAL_MAP_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextPins = preset.pins.map((p) => ({ ...p, id: createBlockUUID() }));
    onChange({
      mode: MapDisplayMode.GEO_MAP,
      locationName: preset.locationName,
      eraText: preset.eraText,
      coordinatesText: preset.coordinatesText,
      centerLat: preset.centerLat,
      centerLng: preset.centerLng,
      zoom: preset.zoom,
      description: preset.description,
      showRoute: preset.showRoute,
      pins: nextPins,
    });
    setActivePinId(nextPins[0]?.id ?? null);
  };

  const handleGeoMapClick = (lat: number, lng: number) => {
    const nextNum = norm.pins.length + 1;
    const newPin: MapPinItem = {
      id: createBlockUUID(),
      label: `Điểm mốc ${nextNum}`,
      kind: MapPinKind.LANDMARK,
      lat,
      lng,
      description: '',
    };
    onChange({
      centerLat: norm.centerLat ?? lat,
      centerLng: norm.centerLng ?? lng,
      coordinatesText: norm.coordinatesText || formatCoordinatesLabel(lat, lng),
      pins: [...norm.pins, newPin],
    });
    setActivePinId(newPin.id);
  };

  const handleImageMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPercent = Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const yPercent = Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1));
    const newPin: MapPinItem = {
      id: createBlockUUID(),
      label: `Điểm mốc ${norm.pins.length + 1}`,
      kind: MapPinKind.LANDMARK,
      xPercent: Math.min(98, Math.max(2, xPercent)),
      yPercent: Math.min(98, Math.max(2, yPercent)),
      description: '',
    };
    onChange({ pins: [...norm.pins, newPin] });
    setActivePinId(newPin.id);
  };

  const updatePin = (id: string, patch: Partial<MapPinItem>) => {
    onChange({
      pins: norm.pins.map((pin) => (pin.id === id ? { ...pin, ...patch } : pin)),
    });
  };

  const removePin = (id: string) => {
    onChange({ pins: norm.pins.filter((pin) => pin.id !== id) });
    if (activePinId === id) setActivePinId(null);
  };

  return (
    <div
      className="space-y-3 rounded-xl border border-[#B8893F]/45 bg-[#FAF4E6]/75 p-3.5"
      data-testid="map-block-editor"
    >
      {/* Mode toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B8893F]/25 pb-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7A1F24]">
          <Compass size={14} /> Khối Đồ bản cổ
        </span>
        <div className="inline-flex rounded-full border border-[#B8893F]/45 bg-white p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onChange({ mode: MapDisplayMode.GEO_MAP })}
            className={`cursor-pointer rounded-full px-2.5 py-1 transition ${
              norm.mode === MapDisplayMode.GEO_MAP
                ? 'bg-[#7A1F24] text-white'
                : 'text-[#5C4432] hover:bg-[#FAF4E6]'
            }`}
          >
            Bản đồ địa hình cổ
          </button>
          <button
            type="button"
            onClick={() => onChange({ mode: MapDisplayMode.IMAGE_MAP })}
            className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 transition ${
              norm.mode === MapDisplayMode.IMAGE_MAP
                ? 'bg-[#7A1F24] text-white'
                : 'text-[#5C4432] hover:bg-[#FAF4E6]'
            }`}
          >
            <ImageIcon size={12} /> Ảnh lược đồ
          </button>
        </div>
      </div>

      {/* Metadata fields */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            Tên địa bàn
          </label>
          <input
            type="text"
            value={data.locationName}
            onChange={(e) => onChange({ locationName: e.target.value })}
            placeholder="Ví dụ: Thung lũng lòng chảo Điện Biên Phủ"
            className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            Niên đại / Bối cảnh
          </label>
          <input
            type="text"
            value={data.eraText || ''}
            onChange={(e) => onChange({ eraText: e.target.value })}
            placeholder="Ví dụ: 1954 · Tây Bắc"
            className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
          />
        </div>
      </div>

      {/* GEO MAP CONTROLS */}
      {norm.mode === MapDisplayMode.GEO_MAP && (
        <div className="space-y-2.5">
          {/* Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500">Mẫu nhanh:</span>
            {HISTORICAL_MAP_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className="cursor-pointer rounded-full border border-[#B8893F]/40 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#5C191C] hover:bg-[#F3E7CC]"
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Global search + options */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex min-w-[200px] flex-1 items-center">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === KeyboardKey.ENTER) {
                    e.preventDefault();
                    void handleSearch();
                  }
                }}
                placeholder="Tìm địa danh toàn cầu (vd: Bạch Đằng, Athens, Rome)..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-9 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
              />
              <button
                type="button"
                onClick={() => void handleSearch()}
                disabled={searching}
                className="absolute right-1 cursor-pointer rounded-md p-1 text-[#7A1F24] hover:bg-[#FAF4E6]"
                title="Tìm địa danh"
              >
                <Search size={14} />
              </button>
            </div>
            <select
              value={norm.tilePreset}
              onChange={(e) => onChange({ tilePreset: e.target.value as MapTilePreset })}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"
            >
              <option value={MapTilePreset.ANTIQUE_TERRAIN}>
                Nền: {MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_TERRAIN].label}
              </option>
              <option value={MapTilePreset.ANTIQUE_LABELS}>
                Nền: {MAP_TILE_CONFIGS[MapTilePreset.ANTIQUE_LABELS].label}
              </option>
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={norm.showRoute}
                onChange={(e) => onChange({ showRoute: e.target.checked })}
              />
              <Route size={13} className="text-[#7A1F24]" /> Nối tuyến đường
            </label>
          </div>

          {searchError && <p className="m-0 text-[11px] text-rose-600">{searchError}</p>}
          {searchResults.length > 0 && (
            <ul className="m-0 list-none space-y-1 rounded-lg border border-amber-200 bg-white p-1.5">
              {searchResults.map((res) => (
                <li key={res.placeId}>
                  <button
                    type="button"
                    onClick={() => applySearchResult(res)}
                    className="w-full cursor-pointer rounded px-2 py-1 text-left text-xs text-slate-700 hover:bg-[#FAF4E6]"
                  >
                    {res.displayName}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <p className="m-0 text-[11px] text-[#6E5846]">
            Nhấp trực tiếp lên bản đồ để thả ghim điểm mốc mới ({norm.coordinatesText || 'tự động cập nhật tọa độ'}).
          </p>

          <AntiqueLeafletCanvas
            centerLat={norm.centerLat ?? 16.05}
            centerLng={norm.centerLng ?? 108.2}
            zoom={norm.centerLat !== null ? norm.zoom : 5}
            tilePreset={norm.tilePreset}
            pins={norm.pins}
            activePinId={activePinId}
            showRoute={norm.showRoute}
            editable
            heightClass="h-[280px]"
            onSelectPin={(id) => setActivePinId(id)}
            onMapClick={handleGeoMapClick}
            onViewportChange={(lat, lng, zoom) => {
              onChange({ centerLat: lat, centerLng: lng, zoom });
            }}
          />
        </div>
      )}

      {/* IMAGE MAP CONTROLS */}
      {norm.mode === MapDisplayMode.IMAGE_MAP && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={data.mapImageUrl || ''}
              onChange={(e) => onChange({ mapImageUrl: e.target.value })}
              placeholder="URL ảnh lược đồ cổ (https://...)"
              className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
            />
            <input
              type="text"
              value={data.mapImageCaption || ''}
              onChange={(e) => onChange({ mapImageCaption: e.target.value })}
              placeholder="Chú thích nguồn lược đồ..."
              className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
            />
          </div>
          {norm.mapImageUrl && (
            <>
              <p className="m-0 text-[11px] text-[#6E5846]">
                Nhấp trực tiếp lên ảnh lược đồ để chấm ghim chú thích.
              </p>
              <div
                onClick={handleImageMapClick}
                className="relative cursor-crosshair overflow-hidden rounded-xl border border-[#B8893F]/50 bg-[#EFE6D2]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={norm.mapImageUrl}
                  alt={norm.mapImageCaption || data.locationName}
                  className="block max-h-[340px] w-full object-contain"
                />
                {norm.pins.map((pin, idx) =>
                  typeof pin.xPercent === 'number' && typeof pin.yPercent === 'number' ? (
                    <span
                      key={pin.id}
                      style={{
                        left: `${pin.xPercent}%`,
                        top: `${pin.yPercent}%`,
                        background:
                          MAP_PIN_KIND_META[pin.kind ?? MapPinKind.LANDMARK].color,
                      }}
                      className={`hisgo-map-pin-dot absolute -translate-x-1/2 -translate-y-1/2 ${
                        pin.id === activePinId ? 'hisgo-map-pin-dot--active' : ''
                      }`}
                    >
                      {idx + 1}
                    </span>
                  ) : null,
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Pins list editor */}
      {norm.pins.length > 0 && (
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
            <MapPin size={12} className="text-[#7A1F24]" /> Điểm mốc đã gắn ({norm.pins.length})
          </span>
          {norm.pins.map((pin, idx) => (
            <div
              key={pin.id}
              onClick={() => setActivePinId(pin.id)}
              className={`space-y-1.5 rounded-lg border bg-white p-2 ${
                pin.id === activePinId ? 'border-[#7A1F24]/60' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7A1F24] text-[10px] font-bold text-white">
                  {idx + 1}
                </span>
                <input
                  type="text"
                  value={pin.label}
                  onChange={(e) => updatePin(pin.id, { label: e.target.value })}
                  placeholder="Tên điểm mốc"
                  className="min-w-[120px] flex-1 rounded border border-slate-200 px-2 py-1 text-xs"
                />
                <input
                  type="text"
                  value={pin.yearText || ''}
                  onChange={(e) => updatePin(pin.id, { yearText: e.target.value })}
                  placeholder="Năm"
                  className="w-24 rounded border border-slate-200 px-2 py-1 text-xs"
                />
                <select
                  value={pin.kind ?? MapPinKind.LANDMARK}
                  onChange={(e) => updatePin(pin.id, { kind: e.target.value as MapPinKind })}
                  className="rounded border border-slate-200 px-1.5 py-1 text-xs"
                >
                  {PIN_KIND_OPTIONS.map((k) => (
                    <option key={k} value={k}>
                      {MAP_PIN_KIND_META[k].label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removePin(pin.id);
                  }}
                  title="Xóa ghim"
                  className="cursor-pointer rounded p-1 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              <input
                type="text"
                value={pin.description || ''}
                onChange={(e) => updatePin(pin.id, { description: e.target.value })}
                placeholder="Chú thích ngắn về cứ điểm / sự kiện tại điểm mốc này..."
                className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-600"
              />
            </div>
          ))}
        </div>
      )}

      {/* Description */}
      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          Mô tả địa bàn
        </label>
        <CompactRichTextField
          value={data.description}
          onChange={(val) => onChange({ description: val })}
          placeholder="Mô tả vị trí địa lý, vai trò chiến lược (hỗ trợ in đậm, hyperlink)..."
        />
      </div>
    </div>
  );
}
