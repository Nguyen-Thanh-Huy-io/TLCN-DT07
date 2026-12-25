'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Compass,
  Image as ImageIcon,
  MapPin,
  Route,
  Search,
  Settings,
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
const TILE_PRESET_OPTIONS: readonly MapTilePreset[] = [
  MapTilePreset.ANTIQUE_TOPO,
  MapTilePreset.ANTIQUE_TERRAIN,
];

interface MapSettingsPopoverProps {
  tilePreset: MapTilePreset;
  showRoute: boolean;
  onChange: (updates: Partial<MapBlockData>) => void;
}

function MapSettingsPopover({ tilePreset, showRoute, onChange }: MapSettingsPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectValue = TILE_PRESET_OPTIONS.includes(tilePreset)
    ? tilePreset
    : MapTilePreset.ANTIQUE_TOPO;

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label="Cài đặt bản đồ"
        title="Cài đặt nền bản đồ và tuyến đường"
        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
          open
            ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
            : 'border-slate-200 bg-white text-slate-700 hover:border-[#B8893F]/60 hover:bg-[#FAF4E6]'
        }`}
      >
        <Settings size={13} />
        <span>Cài đặt</span>
      </button>

      {open && (
        <div
          className="absolute right-0 top-full z-30 mt-1.5 w-60 space-y-2.5 rounded-xl border border-[#B8893F]/40 bg-white p-3 shadow-lg"
          data-testid="map-settings-popover"
        >
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              Nền bản đồ
            </label>
            <select
              value={selectValue}
              onChange={(e) => onChange({ tilePreset: e.target.value as MapTilePreset })}
              className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
            >
              {TILE_PRESET_OPTIONS.map((preset) => (
                <option key={preset} value={preset}>
                  {MAP_TILE_CONFIGS[preset].label}
                </option>
              ))}
            </select>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-[#FAF4E6]/60 px-2.5 py-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showRoute}
              onChange={(e) => onChange({ showRoute: e.target.checked })}
            />
            <Route size={13} className="shrink-0 text-[#7A1F24]" />
            <span>Nối tuyến đường giữa các ghim</span>
          </label>
        </div>
      )}
    </div>
  );
}

interface ImageMapEditorSectionProps {
  locationName: string;
  mapImageUrl: string;
  mapImageCaption: string;
  pins: readonly MapPinItem[];
  activePinId: string | null;
  onChange: (updates: Partial<MapBlockData>) => void;
  onImageClick: (event: React.MouseEvent<HTMLDivElement>) => void;
}

function ImageMapEditorSection({
  locationName,
  mapImageUrl,
  mapImageCaption,
  pins,
  activePinId,
  onChange,
  onImageClick,
}: ImageMapEditorSectionProps) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={mapImageUrl}
          onChange={(e) => onChange({ mapImageUrl: e.target.value })}
          placeholder="URL ảnh lược đồ (https://...)"
          className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
        />
        <input
          type="text"
          value={mapImageCaption}
          onChange={(e) => onChange({ mapImageCaption: e.target.value })}
          placeholder="Chú thích nguồn lược đồ..."
          className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
        />
      </div>
      {mapImageUrl && (
        <>
          <p className="m-0 text-[11px] text-[#6E5846]">
            Nhấp trực tiếp lên ảnh lược đồ để chấm ghim chú thích.
          </p>
          <div
            onClick={onImageClick}
            className="relative cursor-crosshair overflow-hidden rounded-xl border border-[#B8893F]/50 bg-[#EFE6D2]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mapImageUrl}
              alt={mapImageCaption || locationName}
              className="block max-h-[340px] w-full object-contain"
            />
            {pins.map((pin, idx) =>
              typeof pin.xPercent === 'number' && typeof pin.yPercent === 'number' ? (
                <span
                  key={pin.id}
                  style={{
                    left: `${pin.xPercent}%`,
                    top: `${pin.yPercent}%`,
                    background: MAP_PIN_KIND_META[pin.kind ?? MapPinKind.LANDMARK].color,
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
  );
}

interface MapPinListEditorProps {
  pins: readonly MapPinItem[];
  activePinId: string | null;
  onSelectPin: (id: string) => void;
  onUpdatePin: (id: string, patch: Partial<MapPinItem>) => void;
  onRemovePin: (id: string) => void;
}

function MapPinListEditor({
  pins,
  activePinId,
  onSelectPin,
  onUpdatePin,
  onRemovePin,
}: MapPinListEditorProps) {
  if (pins.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
        <MapPin size={12} className="text-[#7A1F24]" /> Điểm mốc đã gắn ({pins.length})
      </span>
      {pins.map((pin, idx) => (
        <div
          key={pin.id}
          onClick={() => onSelectPin(pin.id)}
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
              onChange={(e) => onUpdatePin(pin.id, { label: e.target.value })}
              placeholder="Tên điểm mốc"
              className="min-w-[140px] flex-1 rounded border border-slate-200 px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
            />
            <input
              type="text"
              value={pin.yearText || ''}
              onChange={(e) => onUpdatePin(pin.id, { yearText: e.target.value })}
              placeholder="Thời gian"
              className="min-w-[132px] shrink-0 rounded border border-slate-200 px-2 py-1 text-xs tabular-nums focus:outline-none focus:ring-1 focus:ring-[#7A1F24] sm:w-40"
            />
            <select
              value={pin.kind ?? MapPinKind.LANDMARK}
              onChange={(e) => onUpdatePin(pin.id, { kind: e.target.value as MapPinKind })}
              className="shrink-0 rounded border border-slate-200 px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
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
                onRemovePin(pin.id);
              }}
              title="Xóa ghim"
              className="shrink-0 cursor-pointer rounded p-1 text-rose-500 hover:bg-rose-50"
            >
              <Trash2 size={13} />
            </button>
          </div>
          <input
            type="text"
            value={pin.description || ''}
            onChange={(e) => onUpdatePin(pin.id, { description: e.target.value })}
            placeholder="Chú thích ngắn về cứ điểm / sự kiện tại điểm mốc này..."
            className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
          />
        </div>
      ))}
    </div>
  );
}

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

  const handleGeoMapClick = (lat: number, lng: number) => {
    const newPin: MapPinItem = {
      id: createBlockUUID(),
      label: `Điểm mốc ${norm.pins.length + 1}`,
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
      {/* Header & mode toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#B8893F]/25 pb-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#7A1F24]">
          <Compass size={14} /> Bản đồ lịch sử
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
            Bản đồ địa hình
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

      {/* Location name */}
      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          Tên địa bàn
        </label>
        <input
          type="text"
          value={data.locationName}
          onChange={(e) => onChange({ locationName: e.target.value })}
          placeholder="Nhập tên địa bàn..."
          className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
        />
      </div>

      {/* GEO MAP CONTROLS */}
      {norm.mode === MapDisplayMode.GEO_MAP && (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex min-w-0 flex-1 items-center">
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
                placeholder="Tìm địa danh (vd: Bạch Đằng, Athens, Rome)..."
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
            <MapSettingsPopover
              tilePreset={norm.tilePreset}
              showRoute={norm.showRoute}
              onChange={onChange}
            />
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
            Nhấp lên bản đồ để thả ghim ({norm.coordinatesText || 'tự động lấy tọa độ'}).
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
        <ImageMapEditorSection
          locationName={data.locationName}
          mapImageUrl={data.mapImageUrl || ''}
          mapImageCaption={data.mapImageCaption || ''}
          pins={norm.pins}
          activePinId={activePinId}
          onChange={onChange}
          onImageClick={handleImageMapClick}
        />
      )}

      {/* Pins list editor */}
      <MapPinListEditor
        pins={norm.pins}
        activePinId={activePinId}
        onSelectPin={setActivePinId}
        onUpdatePin={updatePin}
        onRemovePin={removePin}
      />

      {/* Description */}
      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          Mô tả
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
