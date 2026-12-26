'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Loader2, MapPin, Trash2, Upload } from 'lucide-react';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import {
  INSPECTOR_SEG_BTN_ACTIVE,
  INSPECTOR_SEG_BTN_IDLE,
  INSPECTOR_SEG_GROUP_CLS,
  InspectorToggleSwitch,
} from '@/components/common/TextStyleControls';
import {
  MapDisplayMode,
  MapPinKind,
  MapTilePreset,
  type MapBlockData,
  type MapPinItem,
} from '../../../types/block-builder.types';
import { MAP_PIN_KIND_META } from '../../../utils/antique-map.strategy';
import {
  MapBlockEditorTool,
  MapInspectorTab,
  patchMapBlockEditorState,
  useMapBlockEditorState,
} from '../../../utils/map-block-editor.store';
import {
  MapRoutesInspectorTab,
  MapTerritoriesInspectorTab,
} from './MapBlockInspectorLayers';
import { CompactRichTextField } from '../CompactRichTextField';

const INSPECTOR_TABS: readonly { readonly id: MapInspectorTab; readonly label: string }[] = [
  { id: MapInspectorTab.GENERAL, label: 'Chung' },
  { id: MapInspectorTab.PINS, label: 'Ghim' },
  { id: MapInspectorTab.ROUTES, label: 'Tuyến' },
  { id: MapInspectorTab.TERRITORIES, label: 'Vùng' },
];

const QUICK_PIN_EMOJIS: readonly string[] = ['⚔️', '🏛️', '🚩', '⭐', '⚓', '🏰'];
const PIN_KIND_OPTIONS = Object.values(MapPinKind);
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
const FIELD_INPUT_CLS =
  'w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#7A1F24] focus:outline-none focus:ring-1 focus:ring-[#7A1F24]';

function ImageMapUploadField({
  mapImageUrl,
  onChangeUrl,
}: {
  mapImageUrl: string;
  onChangeUrl: (nextUrl: string) => void;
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
        onChangeUrl(res.url);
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
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Ảnh lược đồ
        </span>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#DECFA8] bg-[#FFFBF2] px-2 py-1 text-[11px] font-bold text-[#7A1F24] hover:bg-[#FAF4E6] disabled:opacity-50"
          >
            {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
            <span>{uploading ? 'Đang tải...' : 'Tải ảnh lên'}</span>
          </button>
          {mapImageUrl && (
            <button
              type="button"
              onClick={() => onChangeUrl('')}
              title="Xóa ảnh"
              aria-label="Xóa ảnh lược đồ"
              className="cursor-pointer rounded-md border border-slate-200 bg-white p-1 text-rose-500 hover:bg-rose-50"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>

      <input
        type="text"
        value={mapImageUrl}
        onChange={(e) => onChangeUrl(e.target.value)}
        placeholder="Hoặc dán URL ảnh lược đồ (https://...)"
        className={FIELD_INPUT_CLS}
      />
      {uploadError && <p className="m-0 text-[11px] font-medium text-rose-600">{uploadError}</p>}
    </div>
  );
}

function GeneralTab({
  block,
  onUpdateBlock,
}: {
  block: MapBlockData;
  onUpdateBlock: (updates: Partial<MapBlockData>) => void;
}) {
  const mode =
    block.mode === MapDisplayMode.IMAGE_MAP
      ? MapDisplayMode.IMAGE_MAP
      : MapDisplayMode.GEO_MAP;
  const activePreset =
    block.tilePreset === MapTilePreset.ANTIQUE_LABELS
      ? MapTilePreset.ANTIQUE_LABELS
      : MapTilePreset.ANTIQUE_TERRAIN;

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <span className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Chế độ hiển thị
        </span>
        <div className={`grid grid-cols-2 ${INSPECTOR_SEG_GROUP_CLS}`}>
          <button
            type="button"
            onClick={() => onUpdateBlock({ mode: MapDisplayMode.GEO_MAP })}
            className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
              mode === MapDisplayMode.GEO_MAP ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
            }`}
          >
            Bản đồ địa hình
          </button>
          <button
            type="button"
            onClick={() => onUpdateBlock({ mode: MapDisplayMode.IMAGE_MAP })}
            className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
              mode === MapDisplayMode.IMAGE_MAP
                ? INSPECTOR_SEG_BTN_ACTIVE
                : INSPECTOR_SEG_BTN_IDLE
            }`}
          >
            Ảnh lược đồ
          </button>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Niên đại
        </label>
        <input
          type="text"
          value={block.eraText || ''}
          onChange={(e) => onUpdateBlock({ eraText: e.target.value })}
          placeholder="Vd: Cuối năm 938"
          className={FIELD_INPUT_CLS}
        />
      </div>

      <div>
        <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Tọa độ hiển thị
        </label>
        <input
          type="text"
          value={block.coordinatesText || ''}
          onChange={(e) => onUpdateBlock({ coordinatesText: e.target.value })}
          placeholder="Vd: 20.89°B – 106.76°Đ"
          className={`${FIELD_INPUT_CLS} font-mono tabular-nums`}
        />
      </div>

      {mode === MapDisplayMode.GEO_MAP ? (
        <>
          <div className="space-y-1">
            <span className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
              Nền mặc định
            </span>
            <div className={`grid grid-cols-2 ${INSPECTOR_SEG_GROUP_CLS}`}>
              <button
                type="button"
                onClick={() => onUpdateBlock({ tilePreset: MapTilePreset.ANTIQUE_TERRAIN })}
                className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                  activePreset === MapTilePreset.ANTIQUE_TERRAIN
                    ? INSPECTOR_SEG_BTN_ACTIVE
                    : INSPECTOR_SEG_BTN_IDLE
                }`}
              >
                Nền sạch
              </button>
              <button
                type="button"
                onClick={() => onUpdateBlock({ tilePreset: MapTilePreset.ANTIQUE_LABELS })}
                className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
                  activePreset === MapTilePreset.ANTIQUE_LABELS
                    ? INSPECTOR_SEG_BTN_ACTIVE
                    : INSPECTOR_SEG_BTN_IDLE
                }`}
              >
                Địa danh
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2">
            <span className="text-[11px] font-medium text-slate-700">
              Nối tuần tự các ghim (khi chưa có tuyến riêng)
            </span>
            <InspectorToggleSwitch
              checked={Boolean(block.showRoute)}
              onChange={(showRoute) => onUpdateBlock({ showRoute })}
              ariaLabel="Nối tuần tự các ghim"
            />
          </div>
        </>
      ) : (
        <div className="space-y-2.5">
          <ImageMapUploadField
            mapImageUrl={block.mapImageUrl || ''}
            onChangeUrl={(mapImageUrl) => onUpdateBlock({ mapImageUrl })}
          />
          <div>
            <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
              Chú thích nguồn lược đồ
            </label>
            <input
              type="text"
              value={block.mapImageCaption || ''}
              onChange={(e) => onUpdateBlock({ mapImageCaption: e.target.value })}
              placeholder="Nguồn tư liệu..."
              className={FIELD_INPUT_CLS}
            />
          </div>
        </div>
      )}

      <div>
        <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
          Mô tả tổng quan
        </label>
        <CompactRichTextField
          value={block.description || ''}
          onChange={(description) => onUpdateBlock({ description })}
          minHeightClass="!p-0 !bg-transparent !overflow-visible min-h-[64px]"
          placeholder="Mô tả vị trí địa lý, vai trò chiến lược (in đậm, liên kết)..."
        />
      </div>
    </div>
  );
}

function PinsTab({
  block,
  activePinId,
  isPinToolOn,
  onUpdateBlock,
}: {
  block: MapBlockData;
  activePinId: string | null;
  isPinToolOn: boolean;
  onUpdateBlock: (updates: Partial<MapBlockData>) => void;
}) {
  const pins = useMemo(() => block.pins ?? [], [block.pins]);
  const activePin = pins.find((p) => p.id === activePinId) ?? pins[0] ?? null;

  const updatePin = (pinId: string, patch: Partial<MapPinItem>) => {
    onUpdateBlock({
      pins: pins.map((p) => (p.id === pinId ? { ...p, ...patch } : p)),
    });
  };

  const removePin = (pinId: string) => {
    const nextPins = pins.filter((p) => p.id !== pinId);
    const nextEdges = (block.routeEdges ?? []).filter(
      (e) => e.fromPinId !== pinId && e.toPinId !== pinId,
    );
    onUpdateBlock({ pins: nextPins, routeEdges: nextEdges });
    if (activePinId === pinId) {
      patchMapBlockEditorState(block.id, { activePinId: nextPins[0]?.id ?? null });
    }
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() =>
          patchMapBlockEditorState(block.id, {
            tool: isPinToolOn ? MapBlockEditorTool.VIEW : MapBlockEditorTool.PIN,
          })
        }
        className={`flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${
          isPinToolOn
            ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
            : 'border-[#DECFA8] bg-[#FFFBF2] text-[#7A1F24] hover:bg-[#FAF4E6]'
        }`}
      >
        <MapPin size={13} />
        {isPinToolOn ? 'Đang bật thả ghim (nhấp bản đồ)' : 'Thả ghim trên bản đồ'}
      </button>

      {pins.length > 0 && (
        <div className="max-h-[160px] space-y-1 overflow-y-auto pr-0.5">
          {pins.map((pin, idx) => {
            const isSelected = activePin?.id === pin.id;
            return (
              <div
                key={pin.id}
                className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition ${
                  isSelected
                    ? 'border-[#7A1F24]/60 bg-[#FBECEB]/50'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => patchMapBlockEditorState(block.id, { activePinId: pin.id })}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7A1F24] text-[10px] font-bold text-white">
                    {pin.emoji?.trim() || idx + 1}
                  </span>
                  <span className="truncate text-[11.5px] font-semibold text-slate-800">
                    {pin.label.trim() || `Mốc ${idx + 1}`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => removePin(pin.id)}
                  aria-label="Xóa ghim"
                  className="cursor-pointer rounded p-0.5 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {activePin && (
        <div className="space-y-2.5 rounded-xl border border-[#7A1F24]/25 bg-[#FFFBF2] p-2.5">
          <input
            type="text"
            value={activePin.label}
            onChange={(e) => updatePin(activePin.id, { label: e.target.value })}
            placeholder="Tên điểm mốc..."
            className={FIELD_INPUT_CLS}
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={activePin.yearText || ''}
              onChange={(e) => updatePin(activePin.id, { yearText: e.target.value })}
              placeholder="Thời gian"
              className={`${FIELD_INPUT_CLS} tabular-nums`}
            />
            <select
              value={activePin.kind ?? MapPinKind.LANDMARK}
              onChange={(e) => updatePin(activePin.id, { kind: e.target.value as MapPinKind })}
              className={FIELD_INPUT_CLS}
            >
              {PIN_KIND_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {MAP_PIN_KIND_META[k].label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <span className="block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
              Biểu tượng emoji
            </span>
            <div className="flex flex-wrap items-center gap-1">
              {QUICK_PIN_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => updatePin(activePin.id, { emoji: em })}
                  className={`h-7 w-7 cursor-pointer rounded-md border text-sm transition ${
                    activePin.emoji === em
                      ? 'border-[#7A1F24] bg-[#FBECEB]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  {em}
                </button>
              ))}
              {activePin.emoji && (
                <button
                  type="button"
                  onClick={() => updatePin(activePin.id, { emoji: null })}
                  className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-slate-500 hover:text-rose-600"
                >
                  Bỏ
                </button>
              )}
            </div>
          </div>
          <textarea
            rows={2}
            value={activePin.description || ''}
            onChange={(e) => updatePin(activePin.id, { description: e.target.value })}
            placeholder="Mô tả ngắn về cứ điểm / sự kiện tại điểm mốc..."
            className={FIELD_INPUT_CLS}
          />
        </div>
      )}
    </div>
  );
}

export function MapBlockInspector({
  block,
  onUpdateBlock,
}: {
  block: MapBlockData;
  onUpdateBlock: (updates: Partial<MapBlockData>) => void;
}) {
  const uiState = useMapBlockEditorState(block.id);

  return (
    <div className="space-y-3" data-testid="map-block-inspector">
      <div className={`grid grid-cols-4 ${INSPECTOR_SEG_GROUP_CLS}`}>
        {INSPECTOR_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => patchMapBlockEditorState(block.id, { inspectorTab: tab.id })}
            className={`grid h-7 cursor-pointer place-items-center text-[11px] transition ${
              uiState.inspectorTab === tab.id ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {uiState.inspectorTab === MapInspectorTab.GENERAL && (
        <GeneralTab block={block} onUpdateBlock={onUpdateBlock} />
      )}
      {uiState.inspectorTab === MapInspectorTab.PINS && (
        <PinsTab
          block={block}
          activePinId={uiState.activePinId}
          isPinToolOn={uiState.tool === MapBlockEditorTool.PIN}
          onUpdateBlock={onUpdateBlock}
        />
      )}
      {uiState.inspectorTab === MapInspectorTab.ROUTES && (
        <MapRoutesInspectorTab
          block={block}
          uiState={uiState}
          onUpdateBlock={onUpdateBlock}
        />
      )}
      {uiState.inspectorTab === MapInspectorTab.TERRITORIES && (
        <MapTerritoriesInspectorTab
          block={block}
          uiState={uiState}
          onUpdateBlock={onUpdateBlock}
        />
      )}
    </div>
  );
}
