'use client';

import React, { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Hand,
  Layers,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  MousePointer2,
  PenTool,
  Route,
  Search,
  Undo2,
  Upload,
} from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import {
  MapDisplayMode,
  MapPinKind,
  MapRouteLinePattern,
  MapRouteStyle,
  MapTerritoryScope,
  MapTilePreset,
  type MapBlockData,
  type MapPinItem,
  type MapRouteEdge,
  type MapTerritoryItem,
} from '../../types/block-builder.types';
import { createBlockUUID } from '../../strategies/row-layout.strategy';
import {
  MAP_PIN_KIND_META,
  MAP_ROUTE_STYLE_META,
  formatCoordinatesLabel,
  normalizeMapBlock,
  searchPlaceNominatim,
  type NominatimSearchResult,
} from '../../utils/antique-map.strategy';
import {
  MapBlockEditorTool,
  MapInspectorTab,
  MapTerritoryDrawMode,
  appendMapBlockDraftPoint,
  patchMapBlockEditorState,
  resetMapBlockDraftPolygon,
  undoMapBlockDraftPoint,
  useMapBlockEditorState,
  type MapBlockEditorUiState,
} from '../../utils/map-block-editor.store';
import {
  simplifyDrawnPolygonPoints,
  useResolvedMapTerritories,
  useSelectableBoundaryProvinces,
} from '../../hooks/use-resolved-map-territories';
import { BoundaryCatalogScope } from '@/features/historical-map/utils/province-picker.util';
import { TERRITORY_COLOR_PRESETS } from '@/features/historical-map/utils/territory-geojson.util';

const AntiqueLeafletCanvas = dynamic(() => import('../islands/AntiqueLeafletCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[300px] w-full items-center justify-center rounded-xl border border-[#B8893F]/40 bg-[#EFE6D2]/60 text-xs text-[#6B4C1F]">
      Đang tải bản đồ tương tác…
    </div>
  ),
});

interface MapBlockItemEditorProps {
  data: MapBlockData;
  onChange: (updates: Partial<MapBlockData>) => void;
}

const TOOL_BUTTONS: readonly {
  readonly tool: MapBlockEditorTool;
  readonly label: string;
  readonly tab: MapInspectorTab;
}[] = [
  { tool: MapBlockEditorTool.VIEW, label: 'Xem', tab: MapInspectorTab.GENERAL },
  { tool: MapBlockEditorTool.PIN, label: '+ Thả ghim', tab: MapInspectorTab.PINS },
  { tool: MapBlockEditorTool.ROUTE, label: 'Nối tuyến', tab: MapInspectorTab.ROUTES },
  { tool: MapBlockEditorTool.TERRITORY, label: 'Tô vùng', tab: MapInspectorTab.TERRITORIES },
];

const TOOL_ICON_MAP: Record<MapBlockEditorTool, React.ReactNode> = {
  [MapBlockEditorTool.VIEW]: <MousePointer2 size={12} />,
  [MapBlockEditorTool.PIN]: <MapPin size={12} />,
  [MapBlockEditorTool.ROUTE]: <Route size={12} />,
  [MapBlockEditorTool.TERRITORY]: <Layers size={12} />,
};

const TERRITORY_DRAW_MODE_OPTIONS: readonly {
  readonly mode: MapTerritoryDrawMode;
  readonly label: string;
}[] = [
  { mode: MapTerritoryDrawMode.PROVINCE_PICKER, label: 'Tỉnh/Nước' },
  { mode: MapTerritoryDrawMode.POLYGON_CLICK, label: 'Đa giác' },
  { mode: MapTerritoryDrawMode.FREEHAND, label: 'Vẽ tay tự do' },
];

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;

function findPinLabel(pins: readonly MapPinItem[], pinId: string | null): string {
  if (!pinId) return '';
  const idx = pins.findIndex((p) => p.id === pinId);
  if (idx < 0) return '';
  return pins[idx].label.trim() || `Mốc ${idx + 1}`;
}

function createDefaultTerritory(count: number): MapTerritoryItem {
  const preset = TERRITORY_COLOR_PRESETS[count % TERRITORY_COLOR_PRESETS.length];
  return {
    id: createBlockUUID(),
    name: `Vùng ${count + 1}`,
    subtitle: '',
    strokeColor: preset.strokeColor,
    fillColor: preset.fillColor,
    fillOpacity: preset.fillOpacity,
    dashed: preset.dashed,
    scope: MapTerritoryScope.VIETNAM,
    boundaryIds: [],
  };
}

function TerritoryDrawModeInstruction({
  blockId,
  uiState,
  onSavePolygon,
}: {
  blockId: string;
  uiState: MapBlockEditorUiState;
  onSavePolygon: () => void;
}) {
  if (uiState.territoryDrawMode === MapTerritoryDrawMode.PROVINCE_PICKER) {
    return (
      <span>Nhấp trực tiếp vào tỉnh/quốc gia trên bản đồ để tô hoặc bỏ chọn.</span>
    );
  }
  if (uiState.territoryDrawMode === MapTerritoryDrawMode.POLYGON_CLICK) {
    const count = uiState.draftPolygonPoints.length;
    return (
      <span className="flex flex-wrap items-center gap-2">
        <span>Đã chấm {count} đỉnh (ít nhất 3 điểm).</span>
        <button
          type="button"
          disabled={count === 0}
          onClick={() => undoMapBlockDraftPoint(blockId)}
          className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#DECFA8] bg-white px-1.5 py-0.5 text-[10.5px] font-semibold disabled:opacity-40"
        >
          <Undo2 size={10} /> Hoàn tác
        </button>
        <button
          type="button"
          disabled={count < 3}
          onClick={onSavePolygon}
          className="cursor-pointer rounded bg-[#7A1F24] px-2 py-0.5 text-[10.5px] font-semibold text-white disabled:opacity-40"
        >
          Lưu vào vùng
        </button>
        <button
          type="button"
          disabled={count === 0}
          onClick={() => resetMapBlockDraftPolygon(blockId)}
          className="cursor-pointer text-[10.5px] font-semibold text-rose-600 disabled:opacity-40"
        >
          Xóa
        </button>
      </span>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span>
        {uiState.freehandPanMode
          ? 'Đang kéo bản đồ — bấm Vẽ tiếp để tô tự do.'
          : 'Giữ chuột trái kéo 1 nét quanh vùng — thả chuột để tự tạo & khép vùng.'}
      </span>
      <button
        type="button"
        onClick={() =>
          patchMapBlockEditorState(blockId, { freehandPanMode: !uiState.freehandPanMode })
        }
        className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#DECFA8] bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-[#5C191C]"
      >
        {uiState.freehandPanMode ? <PenTool size={10} /> : <Hand size={10} />}
        {uiState.freehandPanMode ? 'Vẽ tiếp' : 'Kéo bản đồ'}
      </button>
    </span>
  );
}

function TerritoryStatusHint({
  blockId,
  uiState,
  onSavePolygon,
}: {
  blockId: string;
  uiState: MapBlockEditorUiState;
  onSavePolygon: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex shrink-0 items-center rounded-md border border-[#DECFA8] bg-white p-0.5">
        {TERRITORY_DRAW_MODE_OPTIONS.map((opt) => {
          const isActive = uiState.territoryDrawMode === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              onClick={() =>
                patchMapBlockEditorState(blockId, {
                  territoryDrawMode: opt.mode,
                  freehandPanMode: false,
                })
              }
              className={`cursor-pointer rounded px-2 py-0.5 text-[10.5px] font-bold transition ${
                isActive ? 'bg-[#7A1F24] text-white' : 'text-[#5C4432] hover:bg-[#FAF4E6]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
      <TerritoryDrawModeInstruction
        blockId={blockId}
        uiState={uiState}
        onSavePolygon={onSavePolygon}
      />
    </div>
  );
}

function ToolContextBar({
  blockId,
  pins,
  uiState,
  onSavePolygon,
}: {
  blockId: string;
  pins: readonly MapPinItem[];
  uiState: MapBlockEditorUiState;
  onSavePolygon: () => void;
}) {
  if (uiState.tool === MapBlockEditorTool.PIN) {
    return (
      <p className="m-0 text-[11px] text-[#6E5846]">
        Nhấp lên bản đồ để thả ghim mới — sửa tên, emoji và phân loại ở cột Thuộc tính bên phải.
      </p>
    );
  }
  if (uiState.tool === MapBlockEditorTool.ROUTE) {
    const fromLabel = findPinLabel(pins, uiState.pendingRouteFromPinId);
    return (
      <p className="m-0 flex flex-wrap items-center gap-2 text-[11px] text-[#6E5846]">
        <span>
          {fromLabel
            ? `Đang nối từ “${fromLabel}” → bấm ghim đích trên bản đồ.`
            : 'Bấm ghim xuất phát (A), sau đó bấm ghim đích (B) để nối tuyến.'}
        </span>
        {uiState.pendingRouteFromPinId && (
          <button
            type="button"
            onClick={() =>
              patchMapBlockEditorState(blockId, { pendingRouteFromPinId: null })
            }
            className="cursor-pointer font-semibold text-rose-600 underline"
          >
            Hủy
          </button>
        )}
      </p>
    );
  }
  if (uiState.tool === MapBlockEditorTool.TERRITORY) {
    return (
      <div className="text-[11px] text-[#6E5846]">
        <TerritoryStatusHint
          blockId={blockId}
          uiState={uiState}
          onSavePolygon={onSavePolygon}
        />
      </div>
    );
  }
  return (
    <p className="m-0 text-[11px] text-[#6E5846]">
      Kéo bản đồ để định góc nhìn; chọn công cụ hoặc bấm vào ghim/tuyến để sửa ở cột Thuộc tính.
    </p>
  );
}

function EmptyImageMapUploadBox({
  onChange,
}: {
  onChange: (updates: Partial<MapBlockData>) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Vui lòng chọn tệp hình ảnh hợp lệ.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setUploadError('Ảnh tối đa 10MB.');
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      const res = await UploadApiService.uploadImage(file);
      if (res?.url) {
        onChange({ mapImageUrl: res.url });
      } else {
        setUploadError('Tải ảnh lên thất bại.');
      }
    } catch (err) {
      setUploadError(extractErrorMessage(err, 'Lỗi kết nối khi tải ảnh lên.'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-dashed border-[#B8893F]/60 bg-white/80 p-3.5 text-xs text-[#6E5846]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0">Tải ảnh lược đồ từ máy hoặc dán URL trực tiếp bên dưới.</p>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#7A1F24] px-3 py-1.5 text-[11.5px] font-bold text-white transition hover:bg-[#5E161A] disabled:opacity-50"
        >
          {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
          <span>{uploading ? 'Đang tải...' : 'Tải ảnh lược đồ'}</span>
        </button>
      </div>
      <input
        type="text"
        defaultValue=""
        onChange={(e) => {
          const val = e.target.value.trim();
          if (val) onChange({ mapImageUrl: val });
        }}
        placeholder="Hoặc dán URL ảnh lược đồ (https://...)..."
        className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
      />
      {uploadError && <p className="m-0 text-[11px] font-medium text-rose-600">{uploadError}</p>}
    </div>
  );
}

function ImageMapStage({
  blockId,
  locationName,
  mapImageUrl,
  mapImageCaption,
  pins,
  activePinId,
  isPinMode,
  onSelectPin,
  onImageClick,
  onChange,
}: {
  blockId: string;
  locationName: string;
  mapImageUrl: string;
  mapImageCaption: string;
  pins: readonly MapPinItem[];
  activePinId: string | null;
  isPinMode: boolean;
  onSelectPin: (pinId: string) => void;
  onImageClick: (event: React.MouseEvent<HTMLDivElement>) => void;
  onChange: (updates: Partial<MapBlockData>) => void;
}) {
  if (!mapImageUrl) {
    return <EmptyImageMapUploadBox onChange={onChange} />;
  }

  const resolvedImgSrc = resolveBackendAssetUrl(mapImageUrl);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-[#6E5846]">
          {isPinMode
            ? 'Nhấp lên ảnh lược đồ để chấm ghim mới.'
            : 'Bật “+ Thả ghim” để chấm ghim mới, hoặc nhấp trực tiếp vào ghim có sẵn để sửa.'}
        </span>
        <button
          type="button"
          onClick={() =>
            patchMapBlockEditorState(blockId, {
              tool: isPinMode ? MapBlockEditorTool.VIEW : MapBlockEditorTool.PIN,
              inspectorTab: MapInspectorTab.PINS,
            })
          }
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
            isPinMode
              ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
              : 'border-[#DECFA8] bg-white text-[#5C191C] hover:bg-[#FAF4E6]'
          }`}
        >
          <MapPin size={12} />
          <span>{isPinMode ? 'Đang thả ghim' : '+ Thả ghim'}</span>
        </button>
      </div>

      <div
        onClick={onImageClick}
        className={`relative overflow-hidden rounded-xl border border-[#B8893F]/50 bg-[#EFE6D2] ${
          isPinMode ? 'cursor-crosshair' : 'cursor-default'
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedImgSrc}
          alt={mapImageCaption || locationName}
          className="block max-h-[360px] w-full object-contain"
        />
        {pins.map((pin, idx) =>
          typeof pin.xPercent === 'number' && typeof pin.yPercent === 'number' ? (
            <button
              key={pin.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectPin(pin.id);
              }}
              style={{
                left: `${pin.xPercent}%`,
                top: `${pin.yPercent}%`,
                background: MAP_PIN_KIND_META[pin.kind ?? MapPinKind.LANDMARK].color,
              }}
              className={`hisgo-map-pin-dot absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer ${
                pin.id === activePinId ? 'hisgo-map-pin-dot--active' : ''
              }`}
            >
              {pin.emoji?.trim() || idx + 1}
            </button>
          ) : null,
        )}
      </div>
    </div>
  );
}

export function MapBlockItemEditor({ data, onChange }: MapBlockItemEditorProps) {
  const norm = useMemo(() => normalizeMapBlock(data), [data]);
  const uiState = useMapBlockEditorState(data.id);
  const [expanded, setExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<NominatimSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const resolvedTerritories = useResolvedMapTerritories(norm.territories);
  const isProvincePickActive =
    uiState.tool === MapBlockEditorTool.TERRITORY &&
    uiState.territoryDrawMode === MapTerritoryDrawMode.PROVINCE_PICKER;
  const { selectableOverlays } = useSelectableBoundaryProvinces(
    isProvincePickActive,
    uiState.territoryScope,
  );

  const activeTerritory = norm.territories.find((t) => t.id === uiState.activeTerritoryId) ?? null;
  const selectedProvinceIds = useMemo(
    () => new Set(activeTerritory?.boundaryIds ?? []),
    [activeTerritory?.boundaryIds],
  );

  const tilePreset =
    norm.tilePreset === MapTilePreset.ANTIQUE_LABELS
      ? MapTilePreset.ANTIQUE_LABELS
      : MapTilePreset.ANTIQUE_TERRAIN;

  const ensureActiveTerritory = (): { list: MapTerritoryItem[]; target: MapTerritoryItem } => {
    if (activeTerritory) {
      return { list: [...norm.territories], target: activeTerritory };
    }
    const created = createDefaultTerritory(norm.territories.length);
    const nextList = [...norm.territories, created];
    patchMapBlockEditorState(data.id, { activeTerritoryId: created.id });
    return { list: nextList, target: created };
  };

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

  const handleSelectPin = (pinId: string) => {
    if (uiState.tool !== MapBlockEditorTool.ROUTE) {
      patchMapBlockEditorState(data.id, {
        activePinId: pinId,
        inspectorTab: MapInspectorTab.PINS,
      });
      return;
    }
    if (!uiState.pendingRouteFromPinId) {
      patchMapBlockEditorState(data.id, { pendingRouteFromPinId: pinId, activePinId: pinId });
      return;
    }
    if (uiState.pendingRouteFromPinId === pinId) {
      patchMapBlockEditorState(data.id, { pendingRouteFromPinId: null });
      return;
    }
    const newEdge: MapRouteEdge = {
      id: createBlockUUID(),
      fromPinId: uiState.pendingRouteFromPinId,
      toPinId: pinId,
      style: MapRouteStyle.ADVANCE,
      color: MAP_ROUTE_STYLE_META[MapRouteStyle.ADVANCE].color,
      linePattern: MapRouteLinePattern.SOLID,
      animated: false,
      curved: false,
      label: '',
    };
    onChange({ routeEdges: [...norm.routeEdges, newEdge] });
    patchMapBlockEditorState(data.id, {
      pendingRouteFromPinId: null,
      activeRouteEdgeId: newEdge.id,
      inspectorTab: MapInspectorTab.ROUTES,
    });
  };

  const handleGeoMapClick = (lat: number, lng: number) => {
    if (
      uiState.tool === MapBlockEditorTool.TERRITORY &&
      uiState.territoryDrawMode === MapTerritoryDrawMode.POLYGON_CLICK
    ) {
      appendMapBlockDraftPoint(data.id, [lat, lng]);
      return;
    }
    if (uiState.tool !== MapBlockEditorTool.PIN) return;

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
    patchMapBlockEditorState(data.id, {
      tool: MapBlockEditorTool.VIEW,
      activePinId: newPin.id,
      inspectorTab: MapInspectorTab.PINS,
    });
  };

  const handleToggleProvince = (provinceId: string) => {
    const { list, target } = ensureActiveTerritory();
    const currentIds = target.boundaryIds ?? [];
    const exists = currentIds.includes(provinceId);
    const nextIds = exists
      ? currentIds.filter((id) => id !== provinceId)
      : [...currentIds, provinceId];
    const nextScope =
      uiState.territoryScope === BoundaryCatalogScope.WORLD
        ? MapTerritoryScope.WORLD
        : MapTerritoryScope.VIETNAM;
    onChange({
      territories: list.map((item) =>
        item.id === target.id ? { ...item, scope: nextScope, boundaryIds: nextIds } : item,
      ),
    });
    patchMapBlockEditorState(data.id, { inspectorTab: MapInspectorTab.TERRITORIES });
  };

  const handleSavePolygon = (points: readonly [number, number][]) => {
    if (points.length < 3) return;
    const { list, target } = ensureActiveTerritory();
    const simplified = simplifyDrawnPolygonPoints(points);
    onChange({
      territories: list.map((item) =>
        item.id === target.id ? { ...item, polygon: simplified } : item,
      ),
    });
    resetMapBlockDraftPolygon(data.id);
    patchMapBlockEditorState(data.id, { inspectorTab: MapInspectorTab.TERRITORIES });
  };

  const handleImageMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (uiState.tool !== MapBlockEditorTool.PIN) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPercent = Math.min(98, Math.max(2, Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1))));
    const yPercent = Math.min(98, Math.max(2, Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1))));
    const newPin: MapPinItem = {
      id: createBlockUUID(),
      label: `Điểm mốc ${norm.pins.length + 1}`,
      kind: MapPinKind.LANDMARK,
      xPercent,
      yPercent,
      description: '',
    };
    onChange({ pins: [...norm.pins, newPin] });
    patchMapBlockEditorState(data.id, {
      tool: MapBlockEditorTool.VIEW,
      activePinId: newPin.id,
      inspectorTab: MapInspectorTab.PINS,
    });
  };

  const isPolygonMode =
    uiState.tool === MapBlockEditorTool.TERRITORY &&
    uiState.territoryDrawMode === MapTerritoryDrawMode.POLYGON_CLICK;
  const isFreehandActive =
    uiState.tool === MapBlockEditorTool.TERRITORY &&
    uiState.territoryDrawMode === MapTerritoryDrawMode.FREEHAND &&
    !uiState.freehandPanMode;

  return (
    <div className="space-y-2.5" data-testid="map-block-editor">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={data.locationName}
          onChange={(e) => onChange({ locationName: e.target.value })}
          placeholder="Nhập tên địa bàn..."
          className="min-w-[180px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
        />
        <span className="shrink-0 rounded-full border border-[#DECFA8] bg-[#FAF4E6] px-2 py-0.5 text-[10.5px] font-semibold tabular-nums text-[#6B4C1F]">
          {norm.pins.length} ghim · {norm.routeEdges.length} tuyến · {norm.territories.length} vùng
        </span>
        {norm.mode === MapDisplayMode.GEO_MAP && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#5C191C] hover:border-[#B8893F]/60 hover:bg-[#FAF4E6]"
          >
            {expanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
            {expanded ? 'Thu gọn' : 'Mở rộng'}
          </button>
        )}
      </div>

      {norm.mode === MapDisplayMode.GEO_MAP ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex shrink-0 items-center rounded-lg border border-[#DECFA8] bg-white p-0.5">
              {TOOL_BUTTONS.map((btn) => {
                const isActive = uiState.tool === btn.tool;
                return (
                  <button
                    key={btn.tool}
                    type="button"
                    onClick={() => {
                      const nextTool =
                        btn.tool === MapBlockEditorTool.PIN && uiState.tool === MapBlockEditorTool.PIN
                          ? MapBlockEditorTool.VIEW
                          : btn.tool;
                      patchMapBlockEditorState(data.id, {
                        tool: nextTool,
                        inspectorTab: btn.tab,
                        pendingRouteFromPinId: null,
                      });
                    }}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                      isActive ? 'bg-[#7A1F24] text-white' : 'text-[#5C4432] hover:bg-[#FAF4E6]'
                    }`}
                  >
                    {TOOL_ICON_MAP[btn.tool]}
                    <span>{btn.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative flex min-w-[180px] flex-1 items-center">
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
                placeholder="Tìm địa danh..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-2.5 pr-8 text-xs focus:outline-none focus:ring-1 focus:ring-[#7A1F24]"
              />
              <button
                type="button"
                onClick={() => void handleSearch()}
                disabled={searching}
                className="absolute right-1 cursor-pointer rounded p-1 text-[#7A1F24] hover:bg-[#FAF4E6]"
                title="Tìm địa danh"
              >
                <Search size={13} />
              </button>
            </div>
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

          <ToolContextBar
            blockId={data.id}
            pins={norm.pins}
            uiState={uiState}
            onSavePolygon={() => handleSavePolygon(uiState.draftPolygonPoints)}
          />

          <AntiqueLeafletCanvas
            centerLat={norm.centerLat ?? 16.05}
            centerLng={norm.centerLng ?? 106.8}
            zoom={norm.centerLat !== null ? norm.zoom : 6}
            scrollWheelZoom={true}
            tilePreset={tilePreset}
            pins={norm.pins}
            territories={resolvedTerritories}
            selectableProvinces={isProvincePickActive ? selectableOverlays : undefined}
            selectedProvinceIds={selectedProvinceIds}
            activePinId={uiState.activePinId}
            showRoute={norm.showRoute}
            routeEdges={norm.routeEdges.length > 0 ? norm.routeEdges : undefined}
            pendingRouteFromPinId={uiState.pendingRouteFromPinId}
            activeRouteEdgeId={uiState.activeRouteEdgeId}
            showStepNumbers
            editable={uiState.tool === MapBlockEditorTool.PIN || isPolygonMode}
            freehandDrawActive={isFreehandActive}
            draftPolygonPoints={uiState.draftPolygonPoints}
            heightClass={expanded ? 'h-[500px]' : 'h-[300px]'}
            onSelectPin={handleSelectPin}
            onSelectRouteEdge={(edgeId) =>
              patchMapBlockEditorState(data.id, {
                activeRouteEdgeId: edgeId,
                inspectorTab: MapInspectorTab.ROUTES,
              })
            }
            onToggleProvince={handleToggleProvince}
            onMapClick={handleGeoMapClick}
            onFreehandStrokeComplete={handleSavePolygon}
            onViewportChange={(lat, lng, zoom) => {
              onChange({ centerLat: lat, centerLng: lng, zoom });
            }}
          />
        </div>
      ) : (
        <ImageMapStage
          blockId={data.id}
          locationName={data.locationName}
          mapImageUrl={norm.mapImageUrl}
          mapImageCaption={norm.mapImageCaption}
          pins={norm.pins}
          activePinId={uiState.activePinId}
          isPinMode={uiState.tool === MapBlockEditorTool.PIN}
          onSelectPin={handleSelectPin}
          onImageClick={handleImageMapClick}
          onChange={onChange}
        />
      )}
    </div>
  );
}
