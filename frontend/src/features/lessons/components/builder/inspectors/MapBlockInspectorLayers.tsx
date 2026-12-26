'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Crosshair,
  Hand,
  Layers,
  PenTool,
  Plus,
  Route,
  Search,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import {
  INSPECTOR_SEG_BTN_ACTIVE,
  INSPECTOR_SEG_BTN_IDLE,
  INSPECTOR_SEG_GROUP_CLS,
  InspectorToggleSwitch,
} from '@/components/common/TextStyleControls';
import {
  BoundaryCatalogScope,
  searchBoundaryFeatures,
} from '@/features/historical-map/utils/province-picker.util';
import { TERRITORY_COLOR_PRESETS } from '@/features/historical-map/utils/territory-geojson.util';
import {
  MapRouteLinePattern,
  MapRouteStyle,
  MapTerritoryScope,
  type MapBlockData,
  type MapPinItem,
  type MapRouteEdge,
  type MapTerritoryItem,
} from '../../../types/block-builder.types';
import {
  MAP_ROUTE_STYLE_META,
  ROUTE_COLOR_PRESETS,
} from '../../../utils/antique-map.strategy';
import {
  MapBlockEditorTool,
  MapTerritoryDrawMode,
  patchMapBlockEditorState,
  resetMapBlockDraftPolygon,
  undoMapBlockDraftPoint,
  type MapBlockEditorUiState,
} from '../../../utils/map-block-editor.store';
import { useSelectableBoundaryProvinces } from '../../../hooks/use-resolved-map-territories';
import { createBlockUUID } from '../../../strategies/row-layout.strategy';

const ROUTE_STYLE_ITEMS: readonly { readonly value: MapRouteStyle; readonly label: string }[] = [
  { value: MapRouteStyle.ADVANCE, label: 'Tiến công' },
  { value: MapRouteStyle.TRADE, label: 'Giao thương' },
  { value: MapRouteStyle.MIGRATION, label: 'Di cư' },
  { value: MapRouteStyle.SEQUENCE, label: 'Trình tự' },
];

const LINE_PATTERN_ITEMS: readonly {
  readonly value: MapRouteLinePattern;
  readonly label: string;
}[] = [
  { value: MapRouteLinePattern.SOLID, label: 'Nét liền' },
  { value: MapRouteLinePattern.DASHED, label: 'Nét đứt' },
  { value: MapRouteLinePattern.BIDIRECTIONAL, label: '2 chiều' },
];

const DRAW_MODE_ITEMS: readonly {
  readonly value: MapTerritoryDrawMode;
  readonly label: string;
}[] = [
  { value: MapTerritoryDrawMode.PROVINCE_PICKER, label: 'Tỉnh/Nước' },
  { value: MapTerritoryDrawMode.POLYGON_CLICK, label: 'Đa giác' },
  { value: MapTerritoryDrawMode.FREEHAND, label: 'Vẽ tay tự do' },
];

const TERRITORY_PRESETS = TERRITORY_COLOR_PRESETS.slice(0, 6);
const FIELD_INPUT_CLS =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#7A1F24] focus:outline-none focus:ring-1 focus:ring-[#7A1F24]';

function getPinName(pins: readonly MapPinItem[], pinId: string): string {
  const idx = pins.findIndex((p) => p.id === pinId);
  if (idx < 0) return 'Điểm đã xóa';
  return pins[idx].label.trim() || `Mốc ${idx + 1}`;
}

function SelectedRouteEditor({
  edge,
  pins,
  onUpdate,
  onRemove,
}: {
  edge: MapRouteEdge;
  pins: readonly MapPinItem[];
  onUpdate: (patch: Partial<MapRouteEdge>) => void;
  onRemove: () => void;
}) {
  const styleMeta = MAP_ROUTE_STYLE_META[edge.style];
  const activeColor = edge.color || styleMeta.color;
  const activePattern = edge.linePattern ?? MapRouteLinePattern.SOLID;

  return (
    <div className="space-y-2.5 rounded-xl border border-[#7A1F24]/25 bg-[#FFFBF2] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-bold text-[#5C191C]">
          {getPinName(pins, edge.fromPinId)} → {getPinName(pins, edge.toPinId)}
        </span>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Xóa tuyến"
          className="cursor-pointer rounded p-1 text-rose-600 hover:bg-rose-50"
        >
          <Trash2 size={12} />
        </button>
      </div>

      <button
        type="button"
        onClick={() => onUpdate({ fromPinId: edge.toPinId, toPinId: edge.fromPinId })}
        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#DECFA8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5C191C] hover:bg-[#FAF4E6]"
      >
        <ArrowLeftRight size={12} /> Đảo chiều (A ⇄ B)
      </button>

      <div>
        <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Kiểu tuyến
        </span>
        <div className="grid grid-cols-2 gap-1">
          {ROUTE_STYLE_ITEMS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                onUpdate({
                  style: opt.value,
                  color: MAP_ROUTE_STYLE_META[opt.value].color,
                })
              }
              className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                edge.style === opt.value
                  ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-[#B8893F]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Màu tuyến
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {ROUTE_COLOR_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              title={preset.label}
              onClick={() => onUpdate({ color: preset.value })}
              style={{ backgroundColor: preset.value }}
              className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-2 transition ${
                activeColor === preset.value ? 'scale-110 border-slate-900' : 'border-white shadow-xs'
              }`}
            >
              {activeColor === preset.value && <Check size={11} className="text-white" />}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Nét vẽ
        </span>
        <div className={`grid grid-cols-3 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {LINE_PATTERN_ITEMS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onUpdate({ linePattern: opt.value })}
              className={`grid h-7 cursor-pointer place-items-center text-[10.5px] transition ${
                activePattern === opt.value ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-700">Đường cong mượt</span>
          <InspectorToggleSwitch
            checked={Boolean(edge.curved)}
            onChange={(curved) => onUpdate({ curved })}
            ariaLabel="Đường cong mượt"
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-slate-700">Mũi tên chạy động</span>
          <InspectorToggleSwitch
            checked={Boolean(edge.animated)}
            onChange={(animated) => onUpdate({ animated })}
            ariaLabel="Mũi tên chạy động"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Nhãn trên tuyến
        </label>
        <input
          type="text"
          value={edge.label || ''}
          onChange={(e) => onUpdate({ label: e.target.value })}
          placeholder="Vd: Thủy quân tiến vào..."
          className={FIELD_INPUT_CLS}
        />
      </div>
    </div>
  );
}

export function MapRoutesInspectorTab({
  block,
  uiState,
  onUpdateBlock,
}: {
  block: MapBlockData;
  uiState: MapBlockEditorUiState;
  onUpdateBlock: (updates: Partial<MapBlockData>) => void;
}) {
  const pins = useMemo(() => block.pins ?? [], [block.pins]);
  const edges = useMemo(() => block.routeEdges ?? [], [block.routeEdges]);
  const selectedEdge = edges.find((e) => e.id === uiState.activeRouteEdgeId) ?? null;

  const updateEdge = (edgeId: string, patch: Partial<MapRouteEdge>) => {
    onUpdateBlock({
      routeEdges: edges.map((item) => (item.id === edgeId ? { ...item, ...patch } : item)),
    });
  };

  const removeEdge = (edgeId: string) => {
    onUpdateBlock({ routeEdges: edges.filter((item) => item.id !== edgeId) });
    if (uiState.activeRouteEdgeId === edgeId) {
      patchMapBlockEditorState(block.id, { activeRouteEdgeId: null });
    }
  };

  const isRouteToolOn = uiState.tool === MapBlockEditorTool.ROUTE;

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() =>
          patchMapBlockEditorState(block.id, {
            tool: isRouteToolOn ? MapBlockEditorTool.VIEW : MapBlockEditorTool.ROUTE,
            pendingRouteFromPinId: null,
          })
        }
        className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${
          isRouteToolOn
            ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
            : 'border-[#DECFA8] bg-[#FFFBF2] text-[#7A1F24] hover:bg-[#FAF4E6]'
        }`}
      >
        <Route size={13} />
        {isRouteToolOn ? 'Đang bật nối tuyến (bấm A → B)' : 'Nối 2 ghim trên bản đồ'}
      </button>

      {pins.length < 2 && (
        <p className="m-0 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900">
          Cần ít nhất 2 ghim để tạo tuyến đường tùy biến.
        </p>
      )}

      {edges.length > 0 && (
        <div className="max-h-[160px] space-y-1 overflow-y-auto pr-0.5">
          {edges.map((edge) => {
            const isActive = edge.id === uiState.activeRouteEdgeId;
            const color = edge.color || MAP_ROUTE_STYLE_META[edge.style].color;
            return (
              <div
                key={edge.id}
                className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                  isActive
                    ? 'border-[#7A1F24]/60 bg-[#FBECEB]/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => patchMapBlockEditorState(block.id, { activeRouteEdgeId: edge.id })}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                >
                  <span
                    style={{ backgroundColor: color }}
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                  />
                  <span className="truncate text-[11.5px] font-semibold text-slate-800">
                    {getPinName(pins, edge.fromPinId)} → {getPinName(pins, edge.toPinId)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => removeEdge(edge.id)}
                  aria-label="Xóa tuyến"
                  className="cursor-pointer rounded p-0.5 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {selectedEdge && (
        <SelectedRouteEditor
          edge={selectedEdge}
          pins={pins}
          onUpdate={(patch) => updateEdge(selectedEdge.id, patch)}
          onRemove={() => removeEdge(selectedEdge.id)}
        />
      )}
    </div>
  );
}

function ProvincePickerControls({
  blockId,
  territory,
  scope,
  onUpdateTerritory,
}: {
  blockId: string;
  territory: MapTerritoryItem;
  scope: BoundaryCatalogScope;
  onUpdateTerritory: (patch: Partial<MapTerritoryItem>) => void;
}) {
  const [query, setQuery] = useState('');
  const { items, loading } = useSelectableBoundaryProvinces(true, scope);
  const selectedIds = useMemo(() => territory.boundaryIds ?? [], [territory.boundaryIds]);

  const filtered = useMemo(() => searchBoundaryFeatures(items, query), [items, query]);
  const selectedItems = useMemo(
    () =>
      selectedIds
        .map((id) => items.find((it) => it.id === id))
        .filter((it): it is NonNullable<typeof it> => Boolean(it)),
    [items, selectedIds],
  );

  const toggleBoundary = (boundaryId: string) => {
    const exists = selectedIds.includes(boundaryId);
    const nextIds = exists
      ? selectedIds.filter((id) => id !== boundaryId)
      : [...selectedIds, boundaryId];
    const nextScope =
      scope === BoundaryCatalogScope.WORLD ? MapTerritoryScope.WORLD : MapTerritoryScope.VIETNAM;
    onUpdateTerritory({ scope: nextScope, boundaryIds: nextIds });
  };

  return (
    <div className="space-y-2">
      <div className={`grid grid-cols-2 ${INSPECTOR_SEG_GROUP_CLS}`}>
        <button
          type="button"
          onClick={() =>
            patchMapBlockEditorState(blockId, { territoryScope: BoundaryCatalogScope.VIETNAM })
          }
          className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
            scope === BoundaryCatalogScope.VIETNAM ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
          }`}
        >
          Việt Nam
        </button>
        <button
          type="button"
          onClick={() =>
            patchMapBlockEditorState(blockId, { territoryScope: BoundaryCatalogScope.WORLD })
          }
          className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
            scope === BoundaryCatalogScope.WORLD ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
          }`}
        >
          Thế giới
        </button>
      </div>

      {selectedItems.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selectedItems.map((item) => (
            <span
              key={item.id}
              className="inline-flex items-center gap-1 rounded-full border border-[#DECFA8] bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#5C191C]"
            >
              {item.name}
              <button
                type="button"
                onClick={() => toggleBoundary(item.id)}
                className="cursor-pointer text-slate-400 hover:text-rose-600"
                aria-label={`Bỏ ${item.name}`}
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="relative">
        <Search size={12} className="pointer-events-none absolute left-2.5 top-2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            scope === BoundaryCatalogScope.WORLD ? 'Tìm quốc gia...' : 'Tìm tỉnh/thành...'
          }
          className={`${FIELD_INPUT_CLS} pl-7`}
        />
      </div>

      <div className="max-h-[140px] space-y-0.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1">
        {loading ? (
          <p className="m-0 p-2 text-center text-[11px] text-slate-400">Đang tải ranh giới…</p>
        ) : (
          filtered.slice(0, 40).map((item) => {
            const active = selectedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleBoundary(item.id)}
                className={`flex w-full cursor-pointer items-center justify-between rounded px-2 py-1 text-left text-[11.5px] transition ${
                  active
                    ? 'bg-[#FBECEB] font-bold text-[#7A1F24]'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="truncate">{item.name}</span>
                {active && <Check size={12} className="shrink-0" />}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

function SelectedTerritoryEditor({
  blockId,
  territory,
  uiState,
  onUpdate,
  onRemove,
}: {
  blockId: string;
  territory: MapTerritoryItem;
  uiState: MapBlockEditorUiState;
  onUpdate: (patch: Partial<MapTerritoryItem>) => void;
  onRemove: () => void;
}) {
  const { territoryDrawMode, territoryScope, freehandPanMode, draftPolygonPoints } = uiState;

  return (
    <div className="space-y-2.5 rounded-xl border border-[#7A1F24]/25 bg-[#FFFBF2] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 truncate text-[11px] font-bold text-[#5C191C]">
          <Layers size={12} /> {territory.name.trim() || 'Vùng lãnh thổ'}
        </span>
        <button
          type="button"
          onClick={onRemove}
          aria-label="Xóa vùng"
          className="cursor-pointer rounded p-1 text-rose-600 hover:bg-rose-50"
        >
          <Trash2 size={12} />
        </button>
      </div>

      <input
        type="text"
        value={territory.name}
        onChange={(e) => onUpdate({ name: e.target.value })}
        placeholder="Tên vùng lãnh thổ..."
        className={FIELD_INPUT_CLS}
      />
      <input
        type="text"
        value={territory.subtitle || ''}
        onChange={(e) => onUpdate({ subtitle: e.target.value })}
        placeholder="Phụ đề / Niên đại vùng..."
        className={FIELD_INPUT_CLS}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {TERRITORY_PRESETS.map((preset) => {
          const isSelected = territory.fillColor === preset.fillColor;
          return (
            <button
              key={preset.id}
              type="button"
              title={preset.label}
              onClick={() =>
                onUpdate({
                  fillColor: preset.fillColor,
                  strokeColor: preset.strokeColor,
                  fillOpacity: preset.fillOpacity,
                  dashed: preset.dashed,
                })
              }
              style={{ backgroundColor: preset.fillColor, borderColor: preset.strokeColor }}
              className={`h-6 w-6 cursor-pointer rounded-full border-2 transition ${
                isSelected ? 'scale-110 ring-2 ring-[#7A1F24]/40' : ''
              }`}
            />
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-slate-700">Viền nét đứt</span>
        <InspectorToggleSwitch
          checked={Boolean(territory.dashed)}
          onChange={(dashed) => onUpdate({ dashed })}
          ariaLabel="Viền nét đứt"
        />
      </div>

      {territoryDrawMode === MapTerritoryDrawMode.PROVINCE_PICKER && (
        <ProvincePickerControls
          blockId={blockId}
          territory={territory}
          scope={territoryScope}
          onUpdateTerritory={onUpdate}
        />
      )}

      {territoryDrawMode === MapTerritoryDrawMode.POLYGON_CLICK && (
        <div className="space-y-2 rounded-lg border border-[#DECFA8] bg-white p-2 text-[11px] text-slate-600">
          <p className="m-0 flex items-center gap-1 font-semibold text-[#5C191C]">
            <Crosshair size={12} /> Đã chấm {draftPolygonPoints.length} đỉnh trên bản đồ
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={draftPolygonPoints.length === 0}
              onClick={() => undoMapBlockDraftPoint(blockId)}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 px-2 py-1 font-semibold disabled:opacity-40"
            >
              <Undo2 size={11} /> Hoàn tác
            </button>
            <button
              type="button"
              disabled={draftPolygonPoints.length < 3}
              onClick={() => {
                onUpdate({ polygon: draftPolygonPoints });
                resetMapBlockDraftPolygon(blockId);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#7A1F24] px-2 py-1 font-semibold text-white disabled:opacity-40"
            >
              Lưu đa giác
            </button>
          </div>
        </div>
      )}

      {territoryDrawMode === MapTerritoryDrawMode.FREEHAND && (
        <div className="space-y-2 rounded-lg border border-[#DECFA8] bg-white p-2 text-[11px] text-slate-600">
          <p className="m-0 leading-snug">
            Giữ chuột trái kéo 1 nét quanh vùng trên bản đồ — thả chuột để tự khép vùng.
          </p>
          <button
            type="button"
            onClick={() =>
              patchMapBlockEditorState(blockId, { freehandPanMode: !freehandPanMode })
            }
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-[#DECFA8] bg-[#FFFBF2] px-2 py-1 font-semibold text-[#5C191C]"
          >
            {freehandPanMode ? <PenTool size={12} /> : <Hand size={12} />}
            {freehandPanMode ? 'Quay lại vẽ tay' : 'Tạm chuyển sang kéo bản đồ'}
          </button>
        </div>
      )}
    </div>
  );
}

export function MapTerritoriesInspectorTab({
  block,
  uiState,
  onUpdateBlock,
}: {
  block: MapBlockData;
  uiState: MapBlockEditorUiState;
  onUpdateBlock: (updates: Partial<MapBlockData>) => void;
}) {
  const territories = useMemo(() => block.territories ?? [], [block.territories]);
  const selected = territories.find((t) => t.id === uiState.activeTerritoryId) ?? null;

  const createTerritory = () => {
    const preset = TERRITORY_COLOR_PRESETS[territories.length % TERRITORY_COLOR_PRESETS.length];
    const nextItem: MapTerritoryItem = {
      id: createBlockUUID(),
      name: `Vùng ${territories.length + 1}`,
      subtitle: '',
      strokeColor: preset.strokeColor,
      fillColor: preset.fillColor,
      fillOpacity: preset.fillOpacity,
      dashed: preset.dashed,
      scope: MapTerritoryScope.VIETNAM,
      boundaryIds: [],
    };
    onUpdateBlock({ territories: [...territories, nextItem] });
    patchMapBlockEditorState(block.id, {
      tool: MapBlockEditorTool.TERRITORY,
      activeTerritoryId: nextItem.id,
      territoryScope: BoundaryCatalogScope.VIETNAM,
      territoryDrawMode: MapTerritoryDrawMode.PROVINCE_PICKER,
    });
  };

  const updateTerritory = (id: string, patch: Partial<MapTerritoryItem>) => {
    onUpdateBlock({
      territories: territories.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  };

  const removeTerritory = (id: string) => {
    onUpdateBlock({ territories: territories.filter((t) => t.id !== id) });
    if (uiState.activeTerritoryId === id) {
      patchMapBlockEditorState(block.id, { activeTerritoryId: null });
    }
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={createTerritory}
        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#DECFA8] bg-[#FFFBF2] px-3 py-2 text-xs font-bold text-[#7A1F24] transition hover:bg-[#FAF4E6]"
      >
        <Plus size={13} /> Tạo vùng lãnh thổ
      </button>

      <div className="space-y-1.5">
        <span className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Cách tô vùng trên bản đồ
        </span>
        <div className={`grid grid-cols-3 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {DRAW_MODE_ITEMS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() =>
                patchMapBlockEditorState(block.id, {
                  tool: MapBlockEditorTool.TERRITORY,
                  territoryDrawMode: opt.value,
                  freehandPanMode: false,
                })
              }
              className={`grid h-7 cursor-pointer place-items-center text-[10.5px] transition ${
                uiState.territoryDrawMode === opt.value
                  ? INSPECTOR_SEG_BTN_ACTIVE
                  : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {!selected && uiState.territoryDrawMode === MapTerritoryDrawMode.FREEHAND && (
          <div className="space-y-1.5 rounded-lg border border-[#DECFA8] bg-[#FFFBF2] p-2 text-[11px] text-slate-600">
            <p className="m-0 leading-snug">
              Giữ chuột trái kéo 1 nét quanh vùng trên bản đồ — thả chuột sẽ tự tạo vùng mới.
            </p>
            <button
              type="button"
              onClick={() =>
                patchMapBlockEditorState(block.id, {
                  tool: MapBlockEditorTool.TERRITORY,
                  freehandPanMode: !uiState.freehandPanMode,
                })
              }
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border border-[#DECFA8] bg-white px-2 py-1 font-semibold text-[#5C191C]"
            >
              {uiState.freehandPanMode ? <PenTool size={12} /> : <Hand size={12} />}
              {uiState.freehandPanMode ? 'Quay lại vẽ tay' : 'Tạm chuyển sang kéo bản đồ'}
            </button>
          </div>
        )}
      </div>

      {territories.length > 0 && (
        <div className="max-h-[150px] space-y-1 overflow-y-auto pr-0.5">
          {territories.map((item) => {
            const isActive = item.id === uiState.activeTerritoryId;
            const bCount = item.boundaryIds?.length ?? 0;
            const pCount = item.polygon?.length ?? 0;
            const meta =
              bCount > 0 ? `${bCount} vùng` : pCount >= 3 ? `${pCount} đỉnh` : 'Chưa tô';
            return (
              <div
                key={item.id}
                className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                  isActive
                    ? 'border-[#7A1F24]/60 bg-[#FBECEB]/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    patchMapBlockEditorState(block.id, {
                      tool: MapBlockEditorTool.TERRITORY,
                      activeTerritoryId: item.id,
                    })
                  }
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                >
                  <span
                    style={{ backgroundColor: item.fillColor, borderColor: item.strokeColor }}
                    className="h-3 w-3 shrink-0 rounded-sm border"
                  />
                  <span className="truncate text-[11.5px] font-semibold text-slate-800">
                    {item.name.trim() || 'Vùng lãnh thổ'}
                  </span>
                  <span className="ml-auto shrink-0 text-[10px] text-slate-400">{meta}</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeTerritory(item.id)}
                  aria-label="Xóa vùng"
                  className="cursor-pointer rounded p-0.5 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {selected && (
        <SelectedTerritoryEditor
          blockId={block.id}
          territory={selected}
          uiState={uiState}
          onUpdate={(patch) => updateTerritory(selected.id, patch)}
          onRemove={() => removeTerritory(selected.id)}
        />
      )}
    </div>
  );
}
