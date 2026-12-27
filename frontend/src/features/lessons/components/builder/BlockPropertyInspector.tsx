'use client';

import React from 'react';
import { ArrowLeft, Settings2, Trash2, FileText } from 'lucide-react';
import {
  INSPECTOR_SEG_BTN_ACTIVE,
  INSPECTOR_SEG_BTN_IDLE,
  INSPECTOR_SEG_GROUP_CLS,
  InspectorFieldRow,
  InspectorToggleSwitch,
} from '@/components/common/TextStyleControls';
import {
  BlockWidthType,
  CalloutBlockData,
  ComparisonTableBlockData,
  FaqBlockData,
  HeadingBlockData,
  ImageBlockData,
  LessonBlockItem,
  MapBlockData,
  RowSectionBlockData,
  TimelineBlockData,
  VideoBlockData,
} from '../../types/block-builder.types';
import { LessonBlockType } from '../../types/editor.types';
import { BlockWidthStrategy } from '../../strategies/row-layout.strategy';
import { getBlockLabel } from '../../constants/lesson.constants';
import { BLOCK_TYPE_ICONS } from '../LessonLeftToolSidebar';
import { TypographyInspectorPanel } from './inspectors/TypographyInspectorPanel';
import {
  CalloutBlockInspector,
  HeadingBlockInspector,
} from './inspectors/SimpleBlockInspectors';
import {
  RowSectionBlockInspector,
  TimelineBlockInspector,
} from './inspectors/StructuredBlockInspectors';
import {
  ComparisonTableBlockInspector,
  FaqBlockInspector,
  ImageBlockInspector,
  VideoBlockInspector,
} from './inspectors/InteractiveBlockInspectors';
import { MapBlockInspector } from './inspectors/MapBlockInspector';

export interface ParentRowContext {
  rowId: string;
  rowIndex: number;
  columnIndex: number;
}

export interface BlockPropertyInspectorProps {
  block: LessonBlockItem | null;
  blockIndex?: number;
  parentRowInfo?: ParentRowContext;
  onSelectParentRow?: (rowId: string) => void;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
  onRemoveBlock: (id: string) => void;
  onChangeRowColumnCount?: (rowId: string, count: number) => void;
  onUpdateRowRatio?: (rowId: string, widths: number[]) => void;
  onClose?: () => void;
  className?: string;
  compact?: boolean;
  accentColor?: string;
}

type BlockInspectorStrategyMap = Partial<
  Record<
    LessonBlockType,
    (props: BlockPropertyInspectorProps & { block: LessonBlockItem }) => React.ReactNode
  >
>;

const BLOCK_INSPECTOR_STRATEGIES: BlockInspectorStrategyMap = {
  [LessonBlockType.TEXT]: ({ compact, accentColor }) => (
    <TypographyInspectorPanel compact={compact} accentColor={accentColor} />
  ),
  [LessonBlockType.HEADING]: ({ block, onUpdateBlock, compact, accentColor }) =>
    compact ? (
      <TypographyInspectorPanel compact={compact} accentColor={accentColor} />
    ) : (
      <HeadingBlockInspector block={block as HeadingBlockData} onUpdateBlock={onUpdateBlock} />
    ),
  [LessonBlockType.CALLOUT]: ({ block, onUpdateBlock, compact, accentColor }) => (
    <div className="space-y-3.5">
      <CalloutBlockInspector
        block={block as CalloutBlockData}
        onUpdateBlock={onUpdateBlock}
      />
      <TypographyInspectorPanel
        compact={compact}
        accentColor={accentColor}
        hideEditorialLayout
      />
    </div>
  ),
  [LessonBlockType.SECTION_ROW]: ({
    block,
    onUpdateBlock,
    onChangeRowColumnCount,
    onUpdateRowRatio,
  }) => (
    <RowSectionBlockInspector
      block={block as RowSectionBlockData}
      onUpdateBlock={onUpdateBlock}
      onChangeRowColumnCount={onChangeRowColumnCount}
      onUpdateRowRatio={onUpdateRowRatio}
    />
  ),
  [LessonBlockType.TIMELINE]: ({ block, onUpdateBlock, compact, accentColor }) => (
    <div className="space-y-3.5">
      <TimelineBlockInspector
        block={block as TimelineBlockData}
        onUpdateBlock={onUpdateBlock}
      />
      <TypographyInspectorPanel
        compact={compact}
        accentColor={accentColor}
        hideEditorialLayout
      />
    </div>
  ),
  [LessonBlockType.CHARACTER]: ({ compact, accentColor }) => (
    <TypographyInspectorPanel compact={compact} accentColor={accentColor} hideEditorialLayout />
  ),
  [LessonBlockType.MAP]: ({ block, onUpdateBlock }) => (
    <MapBlockInspector
      block={block as MapBlockData}
      onUpdateBlock={(updates) => onUpdateBlock(block.id, updates)}
    />
  ),
  [LessonBlockType.QUOTE]: ({ compact, accentColor }) => (
    <TypographyInspectorPanel compact={compact} accentColor={accentColor} hideEditorialLayout />
  ),
  [LessonBlockType.VIDEO]: ({ block, onUpdateBlock, parentRowInfo }) => (
    <VideoBlockInspector
      block={block as VideoBlockData}
      onUpdateBlock={onUpdateBlock}
      isNestedChild={Boolean(parentRowInfo)}
    />
  ),
  [LessonBlockType.IMAGE]: ({ block, onUpdateBlock, parentRowInfo }) => (
    <ImageBlockInspector
      block={block as ImageBlockData}
      onUpdateBlock={onUpdateBlock}
      isNestedChild={Boolean(parentRowInfo)}
    />
  ),
  [LessonBlockType.COMPARISON_TABLE]: ({ block, onUpdateBlock }) => (
    <ComparisonTableBlockInspector
      block={block as ComparisonTableBlockData}
      onUpdateBlock={onUpdateBlock}
    />
  ),
  [LessonBlockType.FAQ]: ({ block, onUpdateBlock, compact, accentColor }) => (
    <div className="space-y-3.5">
      <FaqBlockInspector
        block={block as FaqBlockData}
        onUpdateBlock={onUpdateBlock}
      />
      <TypographyInspectorPanel
        compact={compact}
        accentColor={accentColor}
        hideEditorialLayout
      />
    </div>
  ),
};

export function BlockPropertyInspector(props: BlockPropertyInspectorProps) {
  const {
    block,
    blockIndex,
    parentRowInfo,
    onSelectParentRow,
    onUpdateBlock,
    onRemoveBlock,
    className,
    compact,
  } = props;

  if (!block) {
    return (
      <aside className={className || 'w-full bg-white border-l border-slate-200 p-6 flex flex-col items-center justify-center text-center text-slate-600 shrink-0 select-none'}>
        <span className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
          <Settings2 className="w-5 h-5" strokeWidth={1.75} />
        </span>
        <strong className="text-sm font-bold text-slate-800">
          Chưa chọn khối nào
        </strong>
        <p className="text-xs text-slate-400 mt-1 max-w-[220px] leading-relaxed">
          Nhấp vào một khối trên trang để tùy chỉnh hình dáng, văn bản và bố cục.
        </p>
      </aside>
    );
  }

  const isShowOnMobile = block.showOnMobile !== false;
  const BlockIcon = BLOCK_TYPE_ICONS[block.type] || FileText;
  const renderStrategy = BLOCK_INSPECTOR_STRATEGIES[block.type];
  const availableWidths = BlockWidthStrategy.getAvailableWidths(block.type);
  const currentWidth = block.width || BlockWidthStrategy.getDefaultWidth(block.type);

  return (
    <aside className={className || 'w-full bg-white border-l border-slate-200 flex flex-col justify-between shrink-0 h-full overflow-y-auto select-none'}>
      <div className="p-4 space-y-3.5 text-xs text-slate-700">
        {parentRowInfo && (
          <button
            type="button"
            onClick={() => onSelectParentRow?.(parentRowInfo.rowId)}
            className="w-full inline-flex items-center gap-1.5 rounded-lg border border-indigo-100 bg-indigo-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100/80 transition cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3 shrink-0" />
            <span className="truncate">
              Bố cục nhiều cột #{parentRowInfo.rowIndex + 1} · Cột {parentRowInfo.columnIndex + 1}
            </span>
          </button>
        )}

        <div className="pb-3 border-b border-slate-100 flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
            <BlockIcon className="w-4 h-4" strokeWidth={1.85} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-bold text-slate-800 truncate">
              {getBlockLabel(block.type)}
            </div>
            <div className="text-[11px] font-medium text-slate-400">
              {parentRowInfo
                ? `Trong Bố cục #${parentRowInfo.rowIndex + 1} · Cột ${parentRowInfo.columnIndex + 1}`
                : blockIndex !== undefined
                  ? `Khối #${blockIndex + 1}`
                  : `Mã: ${block.id.slice(0, 8)}`}
            </div>
          </div>
        </div>

        {!parentRowInfo && availableWidths.length > 1 && (
          <div className="pb-3 border-b border-slate-100">
            <InspectorFieldRow label="Độ rộng thẻ">
              <div
                className={`grid w-36 ${availableWidths.length === 2 ? 'grid-cols-2' : 'grid-cols-3'} ${INSPECTOR_SEG_GROUP_CLS}`}
              >
                {availableWidths.map((w: BlockWidthType) => {
                  const opt = BlockWidthStrategy.getWidthOption(w);
                  const active = currentWidth === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onUpdateBlock(block.id, { width: w })}
                      className={`grid h-7 place-items-center text-[11px] transition cursor-pointer ${
                        active ? INSPECTOR_SEG_BTN_ACTIVE : INSPECTOR_SEG_BTN_IDLE
                      }`}
                    >
                      {opt.label.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </InspectorFieldRow>
          </div>
        )}

        <div>
          {renderStrategy ? (
            renderStrategy({ ...props, block })
          ) : (
            <p className="text-xs text-slate-500 leading-relaxed">
              Nội dung của khối{' '}
              <strong className="text-slate-700">{getBlockLabel(block.type)}</strong>{' '}
              được chỉnh sửa trực tiếp ngay trên khung tài liệu ở giữa.
            </p>
          )}
        </div>

        {!compact && (
          <div className="pt-3 border-t border-slate-100">
            <InspectorFieldRow label="Hiển thị trên di động">
              <InspectorToggleSwitch
                ariaLabel="Hiển thị trên di động"
                checked={isShowOnMobile}
                onChange={(next) =>
                  onUpdateBlock(block.id, { showOnMobile: next })
                }
              />
            </InspectorFieldRow>
          </div>
        )}
      </div>

      <div className="px-4 py-3 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onRemoveBlock(block.id)}
          className="w-full py-1.5 px-3 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-xs font-bold text-rose-600 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Xóa khối này</span>
        </button>
      </div>
    </aside>
  );
}

export interface LessonPropertiesPanelProps {
  onClose: () => void;
  onOpenInfoTab?: () => void;
  activeBlock: LessonBlockItem | null;
  activeBlockIndex?: number;
  parentRowInfo?: ParentRowContext;
  onSelectParentRow?: (rowId: string) => void;
  onUpdateBlock: (id: string, updates: Partial<LessonBlockItem>) => void;
  onRemoveBlock: (id: string) => void;
  onChangeRowColumnCount?: (rowId: string, count: number) => void;
  onUpdateRowRatio?: (rowId: string, widths: number[]) => void;
}

export function LessonPropertiesPanel({
  onClose,
  onOpenInfoTab,
  activeBlock,
  activeBlockIndex,
  parentRowInfo,
  onSelectParentRow,
  onUpdateBlock,
  onRemoveBlock,
  onChangeRowColumnCount,
  onUpdateRowRatio,
}: LessonPropertiesPanelProps) {
  return (
    <aside className="w-full lg:w-72 xl:w-80 shrink-0 flex flex-col gap-2.5 max-h-[calc(100vh-80px)] overflow-y-auto lg:sticky lg:top-[68px] self-start pr-0.5 animate-in slide-in-from-right duration-200 z-20 custom-editor-scrollbar">
      <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xs flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 px-1 whitespace-nowrap">
          <span>⚙️ Thuộc tính</span>
          {activeBlock && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          {onOpenInfoTab && (
            <button
              type="button"
              onClick={onOpenInfoTab}
              className="text-[11px] text-blue-700 hover:text-blue-800 hover:bg-blue-50 px-2 py-1 rounded-md transition cursor-pointer font-semibold flex items-center gap-1 whitespace-nowrap"
              title="Chuyển sang Tab Thông tin & Hồ sơ bài học"
            >
              <ArrowLeft size={12} />
              <span>Thông tin</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-500 hover:text-slate-800 hover:bg-slate-100 px-1.5 py-0.5 rounded-md transition cursor-pointer font-medium"
            title="Thu gọn Panel"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="animate-in fade-in-50 duration-150">
        <BlockPropertyInspector
          block={activeBlock}
          blockIndex={activeBlockIndex}
          parentRowInfo={parentRowInfo}
          onSelectParentRow={onSelectParentRow}
          onUpdateBlock={onUpdateBlock}
          onRemoveBlock={onRemoveBlock}
          onChangeRowColumnCount={onChangeRowColumnCount}
          onUpdateRowRatio={onUpdateRowRatio}
          className="w-full bg-white border border-slate-200 rounded-xl flex flex-col justify-between shrink-0 shadow-2xs select-none"
        />
      </div>
    </aside>
  );
}
