'use client';

import React from 'react';
import {
  INSPECTOR_SEG_BTN_ACTIVE,
  INSPECTOR_SEG_BTN_IDLE,
  INSPECTOR_SEG_GROUP_CLS,
  INSPECTOR_SELECT_CLS,
  InspectorAccordionSection,
  InspectorFieldRow,
  InspectorToggleSwitch,
} from '@/components/common/TextStyleControls';
import {
  ROW_FLOAT_WIDTH_LIMITS,
  ROW_FLOAT_WIDTH_OPTIONS,
  ROW_LAYOUT_MODE_OPTIONS,
  resolveRowLayoutMode,
} from '../../../constants/lesson.constants';
import { RowLayoutStrategy } from '../../../strategies/row-layout.strategy';
import { TIMELINE_ORIENTATION_OPTIONS } from '../../../constants/lesson.constants';
import {
  RowGapSize,
  RowLayoutMode,
  TimelineMediaAspectRatio,
  TimelineOrientation,
  TimelineSceneStyle,
  TimelineSortOrder,
  type LessonBlockItem,
  type RowSectionBlockData,
  type TimelineBlockData,
  type TimelineDisplayConfig,
} from '../../../types/block-builder.types';

const ROW_PRESETS: ReadonlyArray<{ id: string; label: string; count: number; widths: number[] }> = [
  { id: '1_100', label: '1 cột (100%)', count: 1, widths: [100] },
  { id: '2_50_50', label: '2 cột (50 / 50)', count: 2, widths: [50, 50] },
  { id: '2_35_65', label: '2 cột (35 / 65)', count: 2, widths: [35, 65] },
  { id: '2_65_35', label: '2 cột (65 / 35)', count: 2, widths: [65, 35] },
  { id: '3_eq', label: '3 cột đều', count: 3, widths: [33.33, 33.33, 33.34] },
];

const ROW_GAP_OPTIONS: ReadonlyArray<{ value: RowGapSize; label: string }> = [
  { value: RowGapSize.SM, label: 'Hẹp' },
  { value: RowGapSize.MD, label: 'Vừa' },
  { value: RowGapSize.LG, label: 'Rộng' },
];

const TIMELINE_STYLE_OPTIONS: ReadonlyArray<{ value: TimelineSceneStyle; label: string }> = [
  { value: TimelineSceneStyle.CHRONO_MINIMAL, label: 'Trục dọc' },
  { value: TimelineSceneStyle.MUSEUM_SPLIT, label: 'Chia đôi' },
  { value: TimelineSceneStyle.CINEMATIC_BACKDROP, label: 'Điện ảnh' },
];

const TIMELINE_SORT_OPTIONS: ReadonlyArray<{ value: TimelineSortOrder; label: string }> = [
  { value: TimelineSortOrder.CHRONOLOGICAL, label: 'Xuôi' },
  { value: TimelineSortOrder.REVERSE_CHRONOLOGICAL, label: 'Ngược' },
];

const TIMELINE_MEDIA_RATIO_OPTIONS: ReadonlyArray<{
  value: TimelineMediaAspectRatio;
  label: string;
}> = [
  { value: TimelineMediaAspectRatio.AUTO, label: 'Tự động' },
  { value: TimelineMediaAspectRatio.RATIO_16_9, label: '16:9' },
  { value: TimelineMediaAspectRatio.RATIO_4_3, label: '4:3' },
  { value: TimelineMediaAspectRatio.RATIO_1_1, label: '1:1' },
];

export interface RowSectionBlockInspectorProps {
  block: RowSectionBlockData;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
  onChangeRowColumnCount?: (rowId: string, count: number) => void;
  onUpdateRowRatio?: (rowId: string, widths: number[]) => void;
}

export function RowSectionBlockInspector({
  block,
  onUpdateBlock,
  onChangeRowColumnCount,
  onUpdateRowRatio,
}: RowSectionBlockInspectorProps) {
  const columns = Array.isArray(block.columns) ? block.columns : [];
  const currentGap = block.gapSize || RowGapSize.MD;
  const currentMode = resolveRowLayoutMode(block.layoutMode);
  const isWrapMode = currentMode !== RowLayoutMode.GRID;
  const floatColIndex = currentMode === RowLayoutMode.WRAP_LEFT ? 0 : 1;
  const currentFloatWidth = RowLayoutStrategy.clampFloatWidth(
    columns[floatColIndex]?.widthPercent ?? ROW_FLOAT_WIDTH_LIMITS.DEFAULT,
  );
  const activePreset =
    ROW_PRESETS.find(
      (p) =>
        columns.length === p.count &&
        Math.abs((columns[0]?.widthPercent ?? 50) - p.widths[0]) <= 3,
    ) ?? ROW_PRESETS[1];

  const handleSelectMode = (nextMode: RowLayoutMode) => {
    if (nextMode === currentMode) return;
    if (nextMode === RowLayoutMode.GRID) {
      onUpdateBlock(block.id, { layoutMode: RowLayoutMode.GRID });
      return;
    }
    if (columns.length !== 2) {
      onChangeRowColumnCount?.(block.id, 2);
    }
    const seedWidth =
      currentMode === RowLayoutMode.GRID
        ? ROW_FLOAT_WIDTH_LIMITS.DEFAULT
        : currentFloatWidth;
    onUpdateBlock(block.id, { layoutMode: nextMode, showColumnDivider: false });
    onUpdateRowRatio?.(
      block.id,
      RowLayoutStrategy.resolveWrapModeWidths(nextMode, seedWidth),
    );
  };

  return (
    <InspectorAccordionSection title="Bố cục nhiều cột">
      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-slate-600">Kiểu bố cục</span>
        <div className={`grid w-full grid-cols-3 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {ROW_LAYOUT_MODE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              title={opt.description}
              onClick={() => handleSelectMode(opt.value)}
              className={`grid h-7 place-items-center text-[11px] transition cursor-pointer ${
                currentMode === opt.value ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isWrapMode ? (
        <div className="space-y-2">
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-slate-600">Độ rộng khối nổi</span>
            <div className={`grid w-full grid-cols-4 ${INSPECTOR_SEG_GROUP_CLS}`}>
              {ROW_FLOAT_WIDTH_OPTIONS.map((width) => (
                <button
                  key={width}
                  type="button"
                  onClick={() =>
                    onUpdateRowRatio?.(
                      block.id,
                      RowLayoutStrategy.resolveWrapModeWidths(currentMode, width),
                    )
                  }
                  className={`grid h-7 place-items-center text-[11px] transition cursor-pointer ${
                    Math.abs(currentFloatWidth - width) <= 2
                      ? INSPECTOR_SEG_BTN_ACTIVE
                      : INSPECTOR_SEG_BTN_IDLE
                  }`}
                >
                  {width}%
                </button>
              ))}
            </div>
          </div>
          <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[10.5px] leading-snug text-amber-900">
            {currentMode === RowLayoutMode.WRAP_RIGHT
              ? 'Cột 2 (ảnh/tư liệu) nổi bên phải; chữ ở Cột 1 tự chảy bao quanh xuống dưới.'
              : 'Cột 1 (ảnh/tư liệu) nổi bên trái; chữ ở Cột 2 tự chảy bao quanh xuống dưới.'}
          </p>
        </div>
      ) : (
        <InspectorFieldRow label="Số cột & tỷ lệ">
          <select
            aria-label="Số cột và tỷ lệ"
            value={activePreset.id}
            onChange={(e) => {
              const preset = ROW_PRESETS.find((p) => p.id === e.target.value);
              if (!preset) return;
              if (columns.length !== preset.count) {
                onChangeRowColumnCount?.(block.id, preset.count);
              }
              onUpdateRowRatio?.(block.id, preset.widths);
            }}
            className={`${INSPECTOR_SELECT_CLS} w-36`}
          >
            {ROW_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </InspectorFieldRow>
      )}

      <InspectorFieldRow label="Khoảng cách">
        <div className={`grid w-36 grid-cols-3 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {ROW_GAP_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onUpdateBlock(block.id, { gapSize: opt.value })}
              className={`grid h-7 place-items-center text-[11px] transition cursor-pointer ${
                currentGap === opt.value ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </InspectorFieldRow>

      {!isWrapMode && (
        <InspectorFieldRow label="Đường ngăn cột">
          <InspectorToggleSwitch
            ariaLabel="Đường ngăn giữa các cột"
            checked={Boolean(block.showColumnDivider)}
            onChange={(next) => onUpdateBlock(block.id, { showColumnDivider: next })}
          />
        </InspectorFieldRow>
      )}
    </InspectorAccordionSection>
  );
}

export interface TimelineBlockInspectorProps {
  block: TimelineBlockData;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
}

export function TimelineBlockInspector({
  block,
  onUpdateBlock,
}: TimelineBlockInspectorProps) {
  const cfg: TimelineDisplayConfig = block.displayConfig || {};
  const currentStyle = cfg.sceneStyle || TimelineSceneStyle.CHRONO_MINIMAL;
  const currentSort = cfg.sortOrder || TimelineSortOrder.CHRONOLOGICAL;
  const currentMediaRatio = cfg.mediaAspectRatio || TimelineMediaAspectRatio.AUTO;
  const currentOrientation =
    block.orientation === TimelineOrientation.HORIZONTAL
      ? TimelineOrientation.HORIZONTAL
      : TimelineOrientation.VERTICAL;

  const updateConfig = (patch: Partial<TimelineDisplayConfig>) => {
    onUpdateBlock(block.id, {
      displayConfig: { ...cfg, ...patch },
    });
  };

  return (
    <InspectorAccordionSection title="Hiển thị dòng thời gian">
      <InspectorFieldRow label="Hướng trục">
        <div className={`grid w-36 grid-cols-2 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {TIMELINE_ORIENTATION_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onUpdateBlock(block.id, { orientation: opt.value })}
              className={`grid h-7 place-items-center text-[11px] transition cursor-pointer ${
                currentOrientation === opt.value
                  ? INSPECTOR_SEG_BTN_ACTIVE
                  : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </InspectorFieldRow>

      {currentOrientation === TimelineOrientation.HORIZONTAL && (
        <p className="m-0 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[10.5px] leading-snug text-amber-900">
          Các mốc xếp ngang kèm đường trục nối, cuộn mượt trên cả desktop và điện thoại.
        </p>
      )}

      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-slate-600">Kiểu trình bày</span>
        <div className={`grid w-full grid-cols-3 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {TIMELINE_STYLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => updateConfig({ sceneStyle: opt.value })}
              className={`grid h-7 place-items-center text-[11px] transition cursor-pointer ${
                currentStyle === opt.value ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <InspectorFieldRow label="Thứ tự mốc">
        <div className={`grid w-32 grid-cols-2 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {TIMELINE_SORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => updateConfig({ sortOrder: opt.value })}
              className={`grid h-7 place-items-center text-[11px] transition cursor-pointer ${
                currentSort === opt.value ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </InspectorFieldRow>

      <InspectorFieldRow label="Hiện ảnh & video">
        <InspectorToggleSwitch
          ariaLabel="Hiển thị ảnh và video trong dòng thời gian"
          checked={cfg.showImage !== false}
          onChange={(next) => updateConfig({ showImage: next })}
        />
      </InspectorFieldRow>

      <div className="space-y-1.5">
        <span className="block text-[11px] font-medium text-slate-600">Tỷ lệ ảnh/video</span>
        <div className={`grid w-full grid-cols-4 ${INSPECTOR_SEG_GROUP_CLS}`}>
          {TIMELINE_MEDIA_RATIO_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => updateConfig({ mediaAspectRatio: opt.value })}
              className={`grid h-7 place-items-center text-[11px] transition cursor-pointer ${
                currentMediaRatio === opt.value
                  ? INSPECTOR_SEG_BTN_ACTIVE
                  : INSPECTOR_SEG_BTN_IDLE
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <InspectorFieldRow label="Hiện địa điểm">
        <InspectorToggleSwitch
          ariaLabel="Hiển thị địa điểm trên từng mốc"
          checked={Boolean(cfg.showLocation)}
          onChange={(next) => updateConfig({ showLocation: next })}
        />
      </InspectorFieldRow>
    </InspectorAccordionSection>
  );
}
