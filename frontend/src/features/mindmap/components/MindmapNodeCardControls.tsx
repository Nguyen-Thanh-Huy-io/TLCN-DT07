'use client';

import React from 'react';
import {
  BookOpen,
  GitBranch,
  Minus,
  Palette,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  type MindmapBranchSide,
  type MindmapDirection,
  MindmapInspectorTab,
  MindmapStructure,
} from '../constants/mindmap.constants';
import type { NodeRecallMask } from '../utils/mindmap-recall.strategy';
import {
  ALWAYS_VISIBLE_CLS,
  HOVER_REVEAL_CLS,
  computeBranchControlPositions,
  stopCanvasGesture,
} from './mindmap-node-card.util';

export function NoteQuickPopover({
  note,
  onChangeNote,
  onOpenDetails,
  onClose,
}: {
  note: string;
  onChangeNote: (next: string) => void;
  onOpenDetails: () => void;
  onClose: () => void;
}) {
  return (
    <div
      onClick={stopCanvasGesture}
      onMouseDown={stopCanvasGesture}
      onPointerDown={stopCanvasGesture}
      onTouchStart={stopCanvasGesture}
      onWheel={stopCanvasGesture}
      className="nodrag nopan nowheel absolute left-0 top-full z-50 mt-2 max-h-72 w-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 text-slate-800 shadow-xl"
    >
      <div className="mb-2 flex items-center justify-between text-xs font-bold text-slate-700">
        <span>Ghi chú chi tiết</span>
        <button
          type="button"
          onClick={onClose}
          title="Đóng ghi chú"
          aria-label="Đóng ghi chú"
          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>
      <textarea
        rows={5}
        value={note}
        onChange={(e) => onChangeNote(e.target.value)}
        placeholder="Nhập ghi chú chi tiết..."
        className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs leading-relaxed text-slate-800 outline-none focus:border-blue-400 focus:bg-white"
      />
      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={() => {
            onOpenDetails();
            onClose();
          }}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#7A1F24] transition hover:bg-[#F6E9EA] cursor-pointer"
        >
          <span>Mở khung chi tiết →</span>
        </button>
      </div>
    </div>
  );
}

function NodeToolbarPill({
  isRoot,
  isLinkSource,
  revealCls,
  onOpenInspector,
  onToggleLink,
  onDelete,
}: {
  isRoot: boolean;
  isLinkSource: boolean;
  revealCls: string;
  onOpenInspector: (tab: MindmapInspectorTab) => void;
  onToggleLink?: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={`nodrag nopan absolute bottom-full left-1/2 z-30 -translate-x-1/2 pb-2 transition-opacity ${revealCls}`}
      onClick={stopCanvasGesture}
      onMouseDown={stopCanvasGesture}
      onPointerDown={stopCanvasGesture}
      onTouchStart={stopCanvasGesture}
    >
      <div className="flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-1.5 py-0.5 shadow-md">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenInspector(MindmapInspectorTab.NODE);
          }}
          title="Kiểu dáng, văn bản & ảnh"
          className="grid size-6 place-items-center rounded-full text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
        >
          <Palette size={12} />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenInspector(MindmapInspectorTab.MARKERS);
          }}
          title="Nhãn đánh dấu, niên đại & thẻ"
          className="grid size-6 place-items-center rounded-full text-slate-600 hover:bg-amber-50 hover:text-amber-600 cursor-pointer"
        >
          <Star size={12} />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenInspector(MindmapInspectorTab.NOTES);
          }}
          title="Ghi chú & Tư liệu HISGO"
          className="grid size-6 place-items-center rounded-full text-slate-600 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
        >
          <BookOpen size={12} />
        </button>
        {onToggleLink && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLink();
            }}
            title={isLinkSource ? 'Huỷ nối dây (Esc)' : 'Nối quan hệ chéo tới node khác'}
            aria-label={isLinkSource ? 'Huỷ nối dây' : 'Nối dây'}
            className={`grid size-6 place-items-center rounded-full cursor-pointer ${
              isLinkSource
                ? 'bg-amber-100 text-amber-700'
                : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
            }`}
          >
            <GitBranch size={12} />
          </button>
        )}
        {!isRoot && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Xoá node này (Del)"
            className="grid size-6 place-items-center rounded-full text-rose-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 size={12} />
          </button>
        )}
      </div>
    </div>
  );
}

export function NodeFloatingControls({
  isRoot,
  isSelected,
  isEditing,
  isLinkSource,
  isSticky,
  collapsed,
  descendantCount,
  structure,
  direction,
  side,
  strokeColor,
  onOpenInspector,
  onToggleLink,
  onDelete,
  onToggleCollapse,
  onAddChild,
  onAddSibling,
}: {
  isRoot: boolean;
  isSelected: boolean;
  isEditing: boolean;
  isLinkSource: boolean;
  isSticky: boolean;
  collapsed: boolean;
  descendantCount: number;
  structure: MindmapStructure;
  direction?: MindmapDirection;
  side: MindmapBranchSide;
  strokeColor: string;
  onOpenInspector: (tab: MindmapInspectorTab) => void;
  onToggleLink?: () => void;
  onDelete: () => void;
  onToggleCollapse: () => void;
  onAddChild: () => void;
  onAddSibling: () => void;
}) {
  const revealCls = isSelected && !isEditing ? `${ALWAYS_VISIBLE_CLS} pointer-events-auto` : HOVER_REVEAL_CLS;
  const pos = computeBranchControlPositions(
    structure,
    direction,
    side,
    descendantCount > 0 && !isSticky,
    isRoot,
    isSticky,
  );

  return (
    <>
      <NodeToolbarPill
        isRoot={isRoot}
        isLinkSource={isLinkSource}
        revealCls={revealCls}
        onOpenInspector={onOpenInspector}
        onToggleLink={onToggleLink}
        onDelete={onDelete}
      />

      {descendantCount > 0 && !isSticky && (
        <button
          type="button"
          style={{
            ...pos.collapseStyle,
            ...(collapsed ? { backgroundColor: strokeColor, color: '#FFFFFF', borderColor: '#FFFFFF' } : {}),
          }}
          onMouseDown={stopCanvasGesture}
          onPointerDown={stopCanvasGesture}
          onTouchStart={stopCanvasGesture}
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse();
          }}
          title={collapsed ? `Mở rộng ${descendantCount} nhánh con` : 'Thu gọn nhánh con'}
          className={`nodrag nopan absolute z-20 grid size-5 place-items-center rounded-full border text-[10px] font-bold shadow-xs transition cursor-pointer ${
            collapsed
              ? `${ALWAYS_VISIBLE_CLS} pointer-events-auto`
              : `${revealCls} border-slate-300 bg-white text-slate-700 hover:bg-slate-100`
          }`}
        >
          {collapsed ? descendantCount : <Minus size={10} />}
        </button>
      )}

      {!isSticky && (
        <button
          type="button"
          style={pos.addStyle}
          onMouseDown={stopCanvasGesture}
          onPointerDown={stopCanvasGesture}
          onTouchStart={stopCanvasGesture}
          onClick={(e) => {
            e.stopPropagation();
            onAddChild();
          }}
          title="Thêm nhánh con (Tab)"
          aria-label="Thêm nhánh con"
          className={`nodrag nopan absolute z-20 grid size-5 place-items-center rounded-full border border-blue-200 bg-white text-blue-600 shadow-xs transition hover:scale-110 hover:bg-blue-600 hover:text-white cursor-pointer ${revealCls}`}
        >
          <Plus size={11} />
        </button>
      )}

      {pos.siblingStyle && (
        <button
          type="button"
          style={pos.siblingStyle}
          onMouseDown={stopCanvasGesture}
          onPointerDown={stopCanvasGesture}
          onTouchStart={stopCanvasGesture}
          onClick={(e) => {
            e.stopPropagation();
            onAddSibling();
          }}
          title={
            structure === MindmapStructure.ORG_CHART
              ? 'Thêm nhánh cùng cấp bên phải (Enter)'
              : 'Thêm nhánh cùng cấp bên dưới (Enter)'
          }
          aria-label="Thêm nhánh cùng cấp"
          className={`nodrag nopan absolute z-20 grid size-5 place-items-center rounded-full border border-emerald-300 bg-white text-emerald-600 shadow-xs transition hover:scale-110 hover:bg-emerald-600 hover:text-white cursor-pointer ${revealCls}`}
        >
          <Plus size={11} />
        </button>
      )}
    </>
  );
}

export function StudyModeOverlayControls({ recallMask }: { recallMask?: NodeRecallMask }) {
  if (!recallMask?.isActiveTarget) return null;
  return (
    <span className="pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#7A1F24] px-2 py-0.5 text-[9px] font-bold whitespace-nowrap text-white shadow-sm">
      Đang ôn
    </span>
  );
}
