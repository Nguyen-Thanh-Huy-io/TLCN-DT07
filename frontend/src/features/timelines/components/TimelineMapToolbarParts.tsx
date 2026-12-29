'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Eye,
  Layers,
  MapPin,
  Maximize2,
  Minimize2,
  MousePointer2,
  Plus,
  RotateCcw,
  Route,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { MapTilePreset } from '@/features/lessons/types/block-builder.types';
import {
  MAP_TILE_CONFIGS,
  formatCoordinatesLabel,
  type NominatimSearchResult,
} from '@/features/lessons/utils/antique-map.strategy';
import type { TimelineMapPinItem } from '@/services/entities/topic.service';
import { KeyboardKey } from '@/constants/enums';
import {
  MapEditorTool,
  TOOL_BTN_ACTIVE,
  TOOL_BTN_BASE,
  TOOL_BTN_IDLE,
  ToolbarMenu,
} from '../utils/timeline-map-pins.util';

export function RouteModeBanner({
  pendingFromPin,
  onClearPending,
  onExitRouteMode,
}: {
  pendingFromPin: TimelineMapPinItem | null;
  onClearPending: () => void;
  onExitRouteMode: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#7A1F24]/35 bg-[#FFFBF2] px-3 py-2 text-xs text-[#5C191C] shadow-2xs">
      <div className="flex items-center gap-2 font-semibold">
        <Route size={14} className="shrink-0 text-[#7A1F24]" />
        {pendingFromPin ? (
          <span>
            Đã chọn điểm đầu: <strong>{pendingFromPin.title}</strong> — bấm vào ghim đích để nối mũi
            tên
          </span>
        ) : (
          <span>Chế độ nối mũi tên: Bấm vào ghim điểm đầu (A) trên bản đồ để bắt đầu.</span>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        {pendingFromPin && (
          <button
            type="button"
            onClick={onClearPending}
            className="cursor-pointer rounded-full border border-[#7A1F24]/30 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#7A1F24] hover:bg-[#FBECEB]"
          >
            Chọn lại
          </button>
        )}
        <button
          type="button"
          onClick={onExitRouteMode}
          className="cursor-pointer rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          Thoát
        </button>
      </div>
    </div>
  );
}

function AddToolDropdown({
  tool,
  open,
  selectedNodeTitle,
  onToggle,
  onStartPin,
  onStartTerritory,
  onStartRoute,
}: {
  tool: MapEditorTool;
  open: boolean;
  selectedNodeTitle: string | null;
  onToggle: () => void;
  onStartPin: () => void;
  onStartTerritory: () => void;
  onStartRoute: () => void;
}) {
  const isAddActive = tool !== MapEditorTool.VIEW;

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={onToggle}
        className={`${TOOL_BTN_BASE} ${
          isAddActive || open
            ? TOOL_BTN_ACTIVE
            : 'border border-[#7A1F24]/30 bg-[#7A1F24] text-white shadow-xs hover:bg-[#5C191C]'
        }`}
      >
        <Plus size={14} /> Thêm <ChevronDown size={13} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-[1200] mt-1.5 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={onStartPin}
            className="flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#FBECEB]/70"
          >
            <MapPin size={15} className="mt-0.5 shrink-0 text-[#7A1F24]" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900">Thêm địa điểm</div>
              <div className="truncate text-[11px] text-slate-500">
                {selectedNodeTitle
                  ? `Tự gắn vào: ${selectedNodeTitle}`
                  : 'Chấm ghim mới lên bản đồ'}
              </div>
            </div>
          </button>

          <div className="my-1.5 flex items-center gap-2 px-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Nâng cao
            </span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={onStartTerritory}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Layers size={14} className="shrink-0 text-[#7A1F24]" />
            <span>Thêm vùng lãnh thổ</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={onStartRoute}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <Route size={14} className="shrink-0 text-[#7A1F24]" />
            <span>Nối mũi tên quan hệ</span>
          </button>
        </div>
      )}
    </div>
  );
}

function DisplayOptionsPopover({
  open,
  tilePreset,
  showRoute,
  isExpanded,
  onToggle,
  onSelectTilePreset,
  onToggleShowRoute,
  onResetView,
  onToggleExpanded,
}: {
  open: boolean;
  tilePreset: MapTilePreset;
  showRoute: boolean;
  isExpanded: boolean;
  onToggle: () => void;
  onSelectTilePreset: (preset: MapTilePreset) => void;
  onToggleShowRoute: (checked: boolean) => void;
  onResetView: () => void;
  onToggleExpanded: () => void;
}) {
  const tilePresets = [MapTilePreset.ANTIQUE_TOPO, MapTilePreset.ANTIQUE_TERRAIN];

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={onToggle}
        className={`secondary-button !h-8 !rounded-full !px-3 !text-xs inline-flex items-center gap-1.5 ${
          open ? '!border-[#7A1F24] !bg-[#FBECEB]/50 !text-[#5C191C]' : ''
        }`}
      >
        <SlidersHorizontal size={13} className="text-[#7A1F24]" />
        <span>Hiển thị</span>
        <ChevronDown size={12} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-[1200] mt-1.5 w-64 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Bản đồ nền
            </div>
            <div className="grid grid-cols-1 gap-1">
              {tilePresets.map((preset) => {
                const active = tilePreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onSelectTilePreset(preset)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                      active
                        ? 'border-[#7A1F24] bg-[#FBECEB]/70 text-[#5C191C]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{MAP_TILE_CONFIGS[preset].label}</span>
                    {active && <Check size={13} className="text-[#7A1F24]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={showRoute}
              onChange={(e) => onToggleShowRoute(e.target.checked)}
            />
            <Route size={13} className="shrink-0 text-[#7A1F24]" />
            <span>Hiện mũi tên quan hệ</span>
          </label>

          <div className="space-y-1 border-t border-slate-100 pt-2">
            <button
              type="button"
              onClick={onResetView}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw size={13} className="text-slate-500" />
              <span>Về toàn cảnh Việt Nam</span>
            </button>
            <button
              type="button"
              onClick={onToggleExpanded}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {isExpanded ? (
                <Minimize2 size={13} className="text-slate-500" />
              ) : (
                <Maximize2 size={13} className="text-slate-500" />
              )}
              <span>{isExpanded ? 'Thu gọn' : 'Toàn màn hình'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MapEditorToolbar({
  tool,
  lockedForEditor,
  selectedNodeTitle,
  placeQuery,
  placeResults,
  tilePreset,
  showRoute,
  isExpanded,
  onSelectView,
  onStartPin,
  onStartTerritory,
  onStartRoute,
  onPlaceQueryChange,
  onSearchPlace,
  onPickPlaceResult,
  onOpenPreview,
  onSelectTilePreset,
  onToggleShowRoute,
  onResetView,
  onToggleExpanded,
}: {
  tool: MapEditorTool;
  lockedForEditor: boolean;
  selectedNodeTitle: string | null;
  placeQuery: string;
  placeResults: readonly NominatimSearchResult[];
  tilePreset: MapTilePreset;
  showRoute: boolean;
  isExpanded: boolean;
  onSelectView: () => void;
  onStartPin: () => void;
  onStartTerritory: () => void;
  onStartRoute: () => void;
  onPlaceQueryChange: (value: string) => void;
  onSearchPlace: () => Promise<void>;
  onPickPlaceResult: (item: NominatimSearchResult) => void;
  onOpenPreview: () => void;
  onSelectTilePreset: (preset: MapTilePreset) => void;
  onToggleShowRoute: (checked: boolean) => void;
  onResetView: () => void;
  onToggleExpanded: () => void;
}) {
  const [openMenu, setOpenMenu] = useState<ToolbarMenu>(ToolbarMenu.NONE);
  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (openMenu === ToolbarMenu.NONE) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) {
        setOpenMenu(ToolbarMenu.NONE);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) setOpenMenu(ToolbarMenu.NONE);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  return (
    <div
      ref={toolbarRef}
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setOpenMenu(ToolbarMenu.NONE);
            onSelectView();
          }}
          className={`${TOOL_BTN_BASE} ${tool === MapEditorTool.VIEW ? TOOL_BTN_ACTIVE : TOOL_BTN_IDLE}`}
        >
          <MousePointer2 size={14} /> Xem
        </button>

        {!lockedForEditor && (
          <AddToolDropdown
            tool={tool}
            open={openMenu === ToolbarMenu.ADD}
            selectedNodeTitle={selectedNodeTitle}
            onToggle={() =>
              setOpenMenu((prev) =>
                prev === ToolbarMenu.ADD ? ToolbarMenu.NONE : ToolbarMenu.ADD,
              )
            }
            onStartPin={() => {
              setOpenMenu(ToolbarMenu.NONE);
              onStartPin();
            }}
            onStartTerritory={() => {
              setOpenMenu(ToolbarMenu.NONE);
              onStartTerritory();
            }}
            onStartRoute={() => {
              setOpenMenu(ToolbarMenu.NONE);
              onStartRoute();
            }}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {tool !== MapEditorTool.TERRITORY && (
          <div className="relative">
            <Search
              size={13}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={placeQuery}
              onChange={(e) => onPlaceQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === KeyboardKey.ENTER) {
                  e.preventDefault();
                  void onSearchPlace();
                }
              }}
              placeholder="Tìm địa điểm..."
              className="w-40 rounded-full border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-[#7A1F24] focus:outline-none sm:w-48"
            />
            {placeResults.length > 0 && (
              <ul className="absolute right-0 top-full z-[1200] mt-1 max-h-48 w-64 list-none overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
                {placeResults.map((item) => (
                  <li key={item.placeId}>
                    <button
                      type="button"
                      onClick={() => onPickPlaceResult(item)}
                      className="flex w-full cursor-pointer flex-col rounded px-2 py-1 text-left text-xs hover:bg-slate-100"
                    >
                      <span className="font-semibold text-slate-800">{item.displayName}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {formatCoordinatesLabel(item.lat, item.lng)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setOpenMenu(ToolbarMenu.NONE);
            onOpenPreview();
          }}
          className="secondary-button !h-8 !rounded-full !px-3 !text-xs inline-flex items-center gap-1.5"
        >
          <Eye size={13} className="text-[#7A1F24]" /> Xem trước
        </button>

        <DisplayOptionsPopover
          open={openMenu === ToolbarMenu.DISPLAY}
          tilePreset={tilePreset}
          showRoute={showRoute}
          isExpanded={isExpanded}
          onToggle={() =>
            setOpenMenu((prev) =>
              prev === ToolbarMenu.DISPLAY ? ToolbarMenu.NONE : ToolbarMenu.DISPLAY,
            )
          }
          onSelectTilePreset={onSelectTilePreset}
          onToggleShowRoute={onToggleShowRoute}
          onResetView={() => {
            setOpenMenu(ToolbarMenu.NONE);
            onResetView();
          }}
          onToggleExpanded={() => {
            setOpenMenu(ToolbarMenu.NONE);
            onToggleExpanded();
          }}
        />
      </div>
    </div>
  );
}
