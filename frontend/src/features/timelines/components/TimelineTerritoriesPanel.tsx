'use client';

import React, { useState } from 'react';
import {
  Crosshair,
  Hand,
  Layers,
  Palette,
  PenTool,
  RotateCcw,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  BoundaryCatalogScope,
  VIETNAM_GEO_REGIONS,
  buildTerritoryGeoJsonFromProvinces,
  searchBoundaryFeatures,
  type ProvinceFeatureItem,
  type VietnamGeoRegionId,
} from '@/features/historical-map/utils/province-picker.util';
import {
  TERRITORY_COLOR_PRESETS,
  simplifyGeoJson,
  type GeoJsonObjectLike,
} from '@/features/historical-map/utils/territory-geojson.util';
import {
  MapOptionPopover,
  type MapOptionItem,
} from '@/features/historical-map/components/MapOptionPopover';
import type { TimelineMapTerritoryItem } from '@/services/entities/topic.service';
import type { TimelineNodeOption } from './TimelinePinFormCard';
import { appToast } from '@/components/common/AppToastHost';

function darkenHexColor(hex: string): string {
  const cleaned = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return hex;
  const r = Math.max(0, Math.round(Number.parseInt(cleaned.slice(0, 2), 16) * 0.62));
  const g = Math.max(0, Math.round(Number.parseInt(cleaned.slice(2, 4), 16) * 0.62));
  const b = Math.max(0, Math.round(Number.parseInt(cleaned.slice(4, 6), 16) * 0.62));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

const DEFAULT_PRESET = TERRITORY_COLOR_PRESETS[0];
const SCOPE_ACTIVE = 'bg-[#7A1F24] text-white';
const SCOPE_IDLE = 'text-[#5C4432] hover:bg-[#FAF4E6]';
const UNLINKED_NODE_VALUE = '';
const FREEHAND_SIMPLIFY_TOLERANCE_DEG = 0.003;

function parseAreaKm2(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function buildTerritoryNodePopoverItems(
  nodeOptions: readonly TimelineNodeOption[],
): MapOptionItem[] {
  const items: MapOptionItem[] = [
    {
      value: UNLINKED_NODE_VALUE,
      label: 'Hiển thị toàn bộ Timeline',
      subtitle: 'Không giới hạn mốc thời gian cụ thể',
    },
  ];
  for (const opt of nodeOptions) {
    if (!opt.id) continue;
    items.push({ value: opt.id, label: opt.label });
  }
  return items;
}

function TerritoryNodePicker({
  timelineNodeId,
  nodeOptions,
  disabled,
  onChange,
}: {
  timelineNodeId: string | null;
  nodeOptions: readonly TimelineNodeOption[];
  disabled: boolean;
  onChange: (nextNodeId: string | null) => void;
}) {
  const hasSavedNodes = nodeOptions.some((opt) => Boolean(opt.id));
  if (!hasSavedNodes && !timelineNodeId) return null;

  const selectedOption = timelineNodeId
    ? nodeOptions.find((opt) => opt.id === timelineNodeId) ?? null
    : null;
  const popoverItems = buildTerritoryNodePopoverItems(nodeOptions);
  const displayLabel = selectedOption
    ? selectedOption.label
    : timelineNodeId
      ? 'Đã gắn mốc'
      : 'Hiển thị toàn bộ Timeline';

  return (
    <div className="flex items-start justify-between gap-2 rounded-lg border border-[#B8893F]/45 bg-[#FFFBF2] px-2.5 py-2">
      <p className="m-0 min-w-0 flex-1 break-words text-xs leading-snug text-[#5C191C]">
        <span className="font-semibold">Thuộc mốc:</span>{' '}
        <span className={selectedOption ? 'font-medium' : 'text-[#6F5744]'}>{displayLabel}</span>
      </p>
      {!disabled && hasSavedNodes && (
        <MapOptionPopover
          items={popoverItems}
          selectedValue={timelineNodeId ?? UNLINKED_NODE_VALUE}
          onSelect={(val) => onChange(val || null)}
          align="right"
          panelClassName="w-[300px] max-w-[calc(100vw-3rem)]"
          emptyLabel="Không tìm thấy mốc phù hợp"
          searchPlaceholder="Tìm mốc thời gian..."
          ariaLabel="Đổi mốc liên kết"
          trigger={
            <span className="inline-flex shrink-0 cursor-pointer items-center rounded-md border border-[#B8893F]/50 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#5C191C] transition hover:border-[#7A1F24] hover:bg-[#FBECEB]">
              Đổi
            </span>
          }
        />
      )}
    </div>
  );
}

function FreehandDrawPanel({
  freehandPanMode,
  hasClosedPolygon,
  onToggleFreehandPanMode,
  onRedrawFreehand,
}: {
  freehandPanMode: boolean;
  hasClosedPolygon: boolean;
  onToggleFreehandPanMode: () => void;
  onRedrawFreehand: () => void;
}) {
  const modeLabel = freehandPanMode ? 'Đang kéo bản đồ' : 'Đang vẽ tự do';

  return (
    <div className="space-y-2 rounded-lg border border-[#7A1F24]/25 bg-[#FFFBF2] p-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#5C191C]">
          {freehandPanMode ? (
            <Hand size={13} className="text-[#7A1F24]" />
          ) : (
            <PenTool size={13} className="text-[#7A1F24]" />
          )}
          {modeLabel}
        </span>
        {hasClosedPolygon && (
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
            Đã có vùng — sẵn sàng lưu
          </span>
        )}
      </div>
      <p className="m-0 text-[11px] leading-snug text-[#6F5744]">
        Giữ chuột trái kéo vẽ 1 nét quanh vùng — thả chuột để tự khép vùng. Cuộn chuột hoặc bấm
        +/- để phóng to/thu nhỏ.
      </p>
      {hasClosedPolygon && (
        <p className="m-0 text-[11px] leading-snug text-emerald-800">
          Kéo nét mới để vẽ lại hoặc bấm <strong>Vẽ lại</strong> để xoá vùng hiện tại.
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={onToggleFreehandPanMode}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-bold transition ${
            freehandPanMode
              ? 'border-[#7A1F24] bg-[#7A1F24] text-white hover:bg-[#5C191C]'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {freehandPanMode ? (
            <>
              <PenTool size={12} /> Tiếp tục vẽ
            </>
          ) : (
            <>
              <Hand size={12} /> Kéo bản đồ
            </>
          )}
        </button>
        <button
          type="button"
          disabled={!hasClosedPolygon && !freehandPanMode}
          onClick={onRedrawFreehand}
          className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw size={12} /> Vẽ lại
        </button>
      </div>
    </div>
  );
}

interface ResolvedTerritoryGeometry {
  readonly boundaryScope: BoundaryCatalogScope | null;
  readonly boundaryIds: string[] | null;
  readonly geoJson: Record<string, unknown> | null;
  readonly labelLat: number | null;
  readonly labelLng: number | null;
}

function resolveScopeFromEditingItem(
  rawScope: TimelineMapTerritoryItem['boundaryScope'],
  fallback: BoundaryCatalogScope,
): BoundaryCatalogScope {
  if (rawScope === BoundaryCatalogScope.VIETNAM) return BoundaryCatalogScope.VIETNAM;
  if (rawScope === BoundaryCatalogScope.WORLD) return BoundaryCatalogScope.WORLD;
  return fallback;
}

function resolveTerritoryGeometryForSave(params: {
  selectedBoundaries: readonly ProvinceFeatureItem[];
  boundaryScope: BoundaryCatalogScope;
  drawnGeoJson: GeoJsonObjectLike | null;
  customGeoJson: GeoJsonObjectLike | null;
  editingItem: TimelineMapTerritoryItem | null;
}): ResolvedTerritoryGeometry | null {
  const { selectedBoundaries, boundaryScope, drawnGeoJson, customGeoJson, editingItem } = params;
  const fallbackLat = editingItem?.labelLat ?? null;
  const fallbackLng = editingItem?.labelLng ?? null;

  if (drawnGeoJson) {
    const simplified = simplifyGeoJson(drawnGeoJson, FREEHAND_SIMPLIFY_TOLERANCE_DEG);
    return {
      boundaryScope: null,
      boundaryIds: null,
      geoJson: simplified as Record<string, unknown>,
      labelLat: fallbackLat,
      labelLng: fallbackLng,
    };
  }

  if (selectedBoundaries.length > 0) {
    const built = buildTerritoryGeoJsonFromProvinces(selectedBoundaries);
    const catalogScope = selectedBoundaries[0]?.scope ?? boundaryScope;
    const isSingleScope = selectedBoundaries.every(
      (item) => (item.scope ?? catalogScope) === catalogScope,
    );
    const labelLat = built?.center?.lat ?? fallbackLat;
    const labelLng = built?.center?.lng ?? fallbackLng;
    if (isSingleScope) {
      return {
        boundaryScope: catalogScope,
        boundaryIds: selectedBoundaries.map((item) => item.id),
        geoJson: null,
        labelLat,
        labelLng,
      };
    }
    if (built) {
      return {
        boundaryScope: null,
        boundaryIds: null,
        geoJson: simplifyGeoJson(built.geoJson) as Record<string, unknown>,
        labelLat,
        labelLng,
      };
    }
  }

  if (customGeoJson) {
    return {
      boundaryScope: null,
      boundaryIds: null,
      geoJson: simplifyGeoJson(customGeoJson) as Record<string, unknown>,
      labelLat: fallbackLat,
      labelLng: fallbackLng,
    };
  }

  if (editingItem?.boundaryScope && editingItem.boundaryIds?.length) {
    return {
      boundaryScope: resolveScopeFromEditingItem(editingItem.boundaryScope, boundaryScope),
      boundaryIds: [...editingItem.boundaryIds],
      geoJson: null,
      labelLat: fallbackLat,
      labelLng: fallbackLng,
    };
  }

  return null;
}

function TerritoryAdvancedSection({
  areaKm2Text,
  onAreaKm2Change,
  adminCenter,
  onAdminCenterChange,
  dashed,
  onDashedChange,
}: {
  areaKm2Text: string;
  onAreaKm2Change: (value: string) => void;
  adminCenter: string;
  onAdminCenterChange: (value: string) => void;
  dashed: boolean;
  onDashedChange: (checked: boolean) => void;
}) {
  return (
    <details className="rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-[11px]">
      <summary className="cursor-pointer font-semibold text-slate-600">
        Nâng cao (diện tích, trung tâm, nét đứt)
      </summary>
      <div className="mt-2 space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold text-slate-600">
              Diện tích (km²)
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={areaKm2Text}
              onChange={(e) => onAreaKm2Change(e.target.value)}
              placeholder="VD: 331212"
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-[#7A1F24] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[10.5px] font-semibold text-slate-600">
              Trung tâm hành chính
            </label>
            <input
              type="text"
              value={adminCenter}
              onChange={(e) => onAdminCenterChange(e.target.value)}
              placeholder="VD: Thăng Long..."
              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs focus:border-[#7A1F24] focus:outline-none"
            />
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={dashed}
            onChange={(e) => onDashedChange(e.target.checked)}
          />
          Viền nét đứt
        </label>
      </div>
    </details>
  );
}

export function TimelineTerritoryFloatingCard({
  editingItem,
  saving,
  lockedForEditor,
  boundaryScope,
  onBoundaryScopeChange,
  provinces,
  worldCountries,
  provincesLoading,
  nodeOptions = [],
  initialNodeId = null,
  selectedProvinceIds,
  focusSelectedOnly,
  onToggleFocusSelectedOnly,
  onFocusItem,
  onFocusSelected,
  onToggleProvince,
  onToggleRegion,
  onClearProvinces,
  drawMode,
  onToggleDrawMode,
  freehandPanMode,
  onToggleFreehandPanMode,
  onRedrawFreehand,
  drawnGeoJson = null,
  onClearDrawnGeoJson,
  onSaveTerritory,
  onClose,
}: {
  editingItem: TimelineMapTerritoryItem | null;
  saving: boolean;
  lockedForEditor: boolean;
  boundaryScope: BoundaryCatalogScope;
  onBoundaryScopeChange: (scope: BoundaryCatalogScope) => void;
  provinces: readonly ProvinceFeatureItem[];
  worldCountries: readonly ProvinceFeatureItem[];
  provincesLoading: boolean;
  nodeOptions?: readonly TimelineNodeOption[];
  initialNodeId?: string | null;
  selectedProvinceIds: ReadonlySet<string>;
  focusSelectedOnly: boolean;
  onToggleFocusSelectedOnly: (next: boolean) => void;
  onFocusItem: (item: ProvinceFeatureItem) => void;
  onFocusSelected: () => void;
  onToggleProvince: (id: string, item?: ProvinceFeatureItem) => void;
  onToggleRegion: (regionId: VietnamGeoRegionId) => void;
  onClearProvinces: () => void;
  drawMode: boolean;
  onToggleDrawMode: (active: boolean) => void;
  freehandPanMode: boolean;
  onToggleFreehandPanMode: () => void;
  onRedrawFreehand: () => void;
  drawnGeoJson?: GeoJsonObjectLike | null;
  onClearDrawnGeoJson?: () => void;
  onSaveTerritory: (item: TimelineMapTerritoryItem) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(editingItem?.name ?? '');
  const [areaKm2Text, setAreaKm2Text] = useState(
    editingItem?.areaKm2 == null ? '' : String(editingItem.areaKm2),
  );
  const [adminCenter, setAdminCenter] = useState(editingItem?.adminCenter ?? '');
  const [changeNote, setChangeNote] = useState(editingItem?.changeNote ?? '');
  const [sourceText, setSourceText] = useState(editingItem?.sourceText ?? '');
  const [fillColor, setFillColor] = useState(editingItem?.fillColor ?? DEFAULT_PRESET.fillColor);
  const [strokeColor, setStrokeColor] = useState(
    editingItem?.strokeColor ?? DEFAULT_PRESET.strokeColor,
  );
  const [fillOpacity, setFillOpacity] = useState(
    editingItem?.fillOpacity ?? DEFAULT_PRESET.fillOpacity,
  );
  const [dashed, setDashed] = useState(Boolean(editingItem?.dashed));
  const [timelineNodeId, setTimelineNodeId] = useState<string | null>(
    editingItem?.timelineNodeId ?? initialNodeId ?? null,
  );
  const [customGeoJson] = useState<GeoJsonObjectLike | null>(
    (editingItem?.geoJson as GeoJsonObjectLike | null | undefined) ?? null,
  );
  const [boundaryQuery, setBoundaryQuery] = useState('');

  const allBoundaries = [...provinces, ...worldCountries];
  const selectedBoundaries = allBoundaries.filter((p) => selectedProvinceIds.has(p.id));
  const searchMatches = searchBoundaryFeatures(allBoundaries, boundaryQuery, 8);
  const isVietnamActive = !drawMode && boundaryScope === BoundaryCatalogScope.VIETNAM;
  const isWorldActive = !drawMode && boundaryScope === BoundaryCatalogScope.WORLD;

  const handleSubmit = async () => {
    if (!name.trim()) {
      appToast.error('Thiếu tên vùng lãnh thổ');
      return;
    }

    const geometry = resolveTerritoryGeometryForSave({
      selectedBoundaries,
      boundaryScope,
      drawnGeoJson,
      customGeoJson,
      editingItem,
    });

    if (!geometry) {
      appToast.error('Chưa có đường biên', 'Hãy chọn tỉnh/quốc gia hoặc vẽ tự do trên bản đồ.');
      return;
    }

    const areaKm2 = parseAreaKm2(areaKm2Text);
    if (areaKm2Text.trim() && areaKm2 === null) {
      appToast.error('Diện tích chưa hợp lệ', 'Vui lòng nhập số không âm (km²).');
      return;
    }

    const nextId = editingItem?.id ?? `terr-${crypto.randomUUID()}`;
    await onSaveTerritory({
      id: nextId,
      name: name.trim(),
      subtitle: editingItem?.subtitle ?? null,
      areaKm2,
      adminCenter: adminCenter.trim() || null,
      changeNote: changeNote.trim() || null,
      sourceText: sourceText.trim() || null,
      strokeColor,
      fillColor,
      fillOpacity,
      dashed,
      startYear: editingItem?.startYear ?? null,
      endYear: editingItem?.endYear ?? null,
      labelLat: geometry.labelLat,
      labelLng: geometry.labelLng,
      timelineNodeId,
      boundaryScope: geometry.boundaryScope,
      boundaryIds: geometry.boundaryIds,
      geoJson: geometry.geoJson,
    });
  };

  return (
    <div className="max-h-[576px] w-full min-w-0 max-w-full space-y-2.5 overflow-x-hidden overflow-y-auto rounded-2xl border border-slate-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 flex items-center gap-1.5 text-sm font-bold text-slate-800">
          <Layers size={15} className="text-[#7A1F24]" />
          {lockedForEditor
            ? 'Chi tiết ranh giới (Chỉ xem)'
            : editingItem
              ? 'Sửa ranh giới'
              : 'Thêm ranh giới'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={15} />
        </button>
      </div>

      {lockedForEditor && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Dòng thời gian &amp; Bản đồ do Người duyệt (Admin) quản lý. Bạn đang ở chế độ chỉ xem.
        </div>
      )}

      <fieldset
        disabled={lockedForEditor || saving}
        className={`min-w-0 space-y-2.5 border-0 p-0 ${lockedForEditor ? 'opacity-75' : ''}`}
      >

      {/* Chọn nguồn đường biên: Việt Nam | Thế giới | Vẽ tự do */}
      <div className="flex rounded-lg border border-[#B8893F]/35 bg-[#FAF4E6] p-0.5 text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => {
            onToggleDrawMode(false);
            onBoundaryScopeChange(BoundaryCatalogScope.VIETNAM);
          }}
          className={`flex-1 cursor-pointer rounded-md px-1 py-1 transition ${
            isVietnamActive ? SCOPE_ACTIVE : SCOPE_IDLE
          }`}
        >
          Việt Nam ({provinces.length})
        </button>
        <button
          type="button"
          onClick={() => {
            onToggleDrawMode(false);
            onBoundaryScopeChange(BoundaryCatalogScope.WORLD);
          }}
          className={`flex-1 cursor-pointer rounded-md px-1 py-1 transition ${
            isWorldActive ? SCOPE_ACTIVE : SCOPE_IDLE
          }`}
        >
          Thế giới ({worldCountries.length})
        </button>
        <button
          type="button"
          onClick={() => onToggleDrawMode(true)}
          className={`flex-1 cursor-pointer rounded-md px-1 py-1 transition ${
            drawMode ? SCOPE_ACTIVE : SCOPE_IDLE
          }`}
        >
          Vẽ tự do
        </button>
      </div>

      {drawMode ? (
        <FreehandDrawPanel
          freehandPanMode={freehandPanMode}
          hasClosedPolygon={Boolean(drawnGeoJson)}
          onToggleFreehandPanMode={onToggleFreehandPanMode}
          onRedrawFreehand={onRedrawFreehand}
        />
      ) : (
        <>
          {/* Ô tìm nhanh không dấu */}
          <div className="relative">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={boundaryQuery}
              onChange={(e) => setBoundaryQuery(e.target.value)}
              placeholder={
                provincesLoading ? 'Đang tải ranh giới…' : 'Tìm tỉnh VN hoặc quốc gia...'
              }
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-7 text-xs focus:border-[#7A1F24] focus:outline-none"
            />
            {boundaryQuery && (
              <button
                type="button"
                onClick={() => setBoundaryQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
              >
                <X size={12} />
              </button>
            )}
            {boundaryQuery.trim() && (
              <ul className="mt-1.5 max-h-36 list-none overflow-y-auto rounded-lg border border-slate-200 bg-white p-1">
                {searchMatches.length === 0 ? (
                  <li className="px-2.5 py-1.5 text-[11px] text-slate-500">Không tìm thấy.</li>
                ) : (
                  searchMatches.map((item) => {
                    const picked = selectedProvinceIds.has(item.id);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onToggleProvince(item.id, item);
                            if (item.scope && item.scope !== boundaryScope) {
                              onBoundaryScopeChange(item.scope);
                            }
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between rounded px-2 py-1 text-left text-xs ${
                            picked ? 'bg-[#FBECEB] font-bold text-[#7A1F24]' : 'hover:bg-slate-100'
                          }`}
                        >
                          <span className="truncate">{item.name}</span>
                          <span className="shrink-0 text-[10px] text-slate-500">
                            {picked ? '✓' : item.scope === BoundaryCatalogScope.WORLD ? 'TG' : 'VN'}
                          </span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            )}
          </div>

          {/* 6 vùng VN chọn nhanh */}
          {boundaryScope === BoundaryCatalogScope.VIETNAM && (
            <div className="flex flex-wrap gap-1">
              {VIETNAM_GEO_REGIONS.map((region) => {
                const ids = provinces.filter((p) => p.regionId === region.id).map((p) => p.id);
                const allPicked = ids.length > 0 && ids.every((id) => selectedProvinceIds.has(id));
                return (
                  <button
                    key={region.id}
                    type="button"
                    disabled={provincesLoading || ids.length === 0}
                    onClick={() => onToggleRegion(region.id)}
                    className={`cursor-pointer rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition disabled:opacity-40 ${
                      allPicked
                        ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                        : 'border-[#B8893F]/40 bg-white text-[#4F3B2C] hover:bg-[#F3E7CC]'
                    }`}
                  >
                    {region.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Chip vùng đang chọn + Focus/Lọc đỡ rối */}
          {selectedBoundaries.length > 0 && (
            <div className="space-y-1.5 rounded-lg bg-[#FFFBF2] p-2">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10.5px]">
                <label className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#5C4432]">
                  <input
                    type="checkbox"
                    checked={focusSelectedOnly}
                    onChange={(e) => onToggleFocusSelectedOnly(e.target.checked)}
                  />
                  Chỉ hiện ({selectedBoundaries.length})
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onFocusSelected}
                    className="inline-flex cursor-pointer items-center gap-0.5 font-bold text-[#7A1F24] hover:underline"
                  >
                    <Crosshair size={11} /> Focus
                  </button>
                  <button
                    type="button"
                    onClick={onClearProvinces}
                    className="cursor-pointer font-semibold text-slate-500 hover:text-red-600"
                  >
                    Xoá hết
                  </button>
                </div>
              </div>
              <div className="flex max-h-16 flex-wrap gap-1 overflow-y-auto">
                {selectedBoundaries.map((item) => (
                  <span
                    key={item.id}
                    className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#5C191C] shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onFocusItem(item)}
                      className="cursor-pointer hover:underline"
                    >
                      {item.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleProvince(item.id, item)}
                      className="cursor-pointer text-slate-400 hover:text-red-600"
                    >
                      <X size={10} />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          {drawnGeoJson && selectedBoundaries.length === 0 && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900">
              <span>Đã khép vùng tự vẽ — sẵn sàng lưu.</span>
              {onClearDrawnGeoJson && (
                <button
                  type="button"
                  onClick={onClearDrawnGeoJson}
                  className="cursor-pointer text-emerald-700 hover:text-red-600"
                >
                  Xoá
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* Mặt chính: Tên vùng, Mốc liên kết, Ghi chú thay đổi, Nguồn sử liệu, 5 chấm màu */}
      <div>
        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
          Tên vùng lãnh thổ *
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="VD: Phù Nam, Đại Việt, Ai Cập..."
          className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#7A1F24] focus:outline-none"
        />
      </div>

      <TerritoryNodePicker
        timelineNodeId={timelineNodeId}
        nodeOptions={nodeOptions}
        disabled={lockedForEditor || saving}
        onChange={setTimelineNodeId}
      />

      <div>
        <label className="mb-1 block text-[11px] font-semibold text-slate-600">
          Ghi chú thay đổi / mô tả
        </label>
        <textarea
          rows={2}
          value={changeNote}
          onChange={(e) => setChangeNote(e.target.value)}
          placeholder="VD: Sáp nhập / tách tỉnh, mở rộng biên giới..."
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#7A1F24] focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block text-[11px] font-semibold text-slate-600">Nguồn sử liệu</label>
        <input
          type="text"
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder="VD: Nghị quyết Quốc hội, Đại Việt sử ký..."
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-[#7A1F24] focus:outline-none"
        />
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {TERRITORY_COLOR_PRESETS.map((preset) => {
            const active =
              fillColor.toLowerCase() === preset.fillColor.toLowerCase() &&
              strokeColor.toLowerCase() === preset.strokeColor.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.label}
                aria-label={preset.label}
                onClick={() => {
                  setFillColor(preset.fillColor);
                  setStrokeColor(preset.strokeColor);
                  setFillOpacity(preset.fillOpacity);
                  setDashed(preset.dashed);
                }}
                className={`h-6 w-6 cursor-pointer rounded-full border-2 transition ${
                  active ? 'scale-110 ring-2 ring-[#7A1F24]/40' : 'hover:scale-105'
                }`}
                style={{
                  backgroundColor: preset.fillColor,
                  borderColor: preset.strokeColor,
                  borderStyle: preset.dashed ? 'dashed' : 'solid',
                }}
              />
            );
          })}
          <label
            title="Chọn màu tự do"
            aria-label="Chọn màu tự do"
            className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-2 border-slate-300 bg-white text-slate-700 transition hover:scale-105 hover:border-[#7A1F24]"
            style={{ backgroundColor: fillColor, borderColor: strokeColor }}
          >
            <Palette size={12} className="drop-shadow-[0_1px_1px_rgba(255,255,255,0.9)]" />
            <input
              type="color"
              value={fillColor}
              onChange={(e) => {
                const picked = e.target.value;
                setFillColor(picked);
                setStrokeColor(darkenHexColor(picked));
              }}
              className="sr-only"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="primary-button !h-8 !px-3.5 !text-xs inline-flex items-center gap-1.5"
          >
            <Save size={13} /> Lưu ranh giới
          </button>
        </div>
      </div>

      <TerritoryAdvancedSection
        areaKm2Text={areaKm2Text}
        onAreaKm2Change={setAreaKm2Text}
        adminCenter={adminCenter}
        onAdminCenterChange={setAdminCenter}
        dashed={dashed}
        onDashedChange={setDashed}
      />
      </fieldset>
    </div>
  );
}
