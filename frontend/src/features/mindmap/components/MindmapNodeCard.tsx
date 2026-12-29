'use client';

import React, { useState } from 'react';
import {
  AlignLeft,
  BookOpen,
  CalendarDays,
  GitBranch,
  Link2,
  Minus,
  Palette,
  Plus,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { TextAlignMode, TextCaseMode } from '@/components/common/TextStyleControls';
import { getSafeExternalHref } from '@/utils/common';
import {
  type BranchPaletteToken,
  IMAGE_HEIGHT_PX,
  MINDMAP_MARKERS,
  type MapThemeConfig,
  MindmapBorderStyle,
  MindmapBranchSide,
  MindmapDirection,
  MindmapImageHeight,
  MindmapInspectorTab,
  MindmapMarkerId,
  MindmapNodeShape,
  MindmapNodeSize,
  MindmapRecallRating,
  MindmapStructure,
  NODE_SIZE_MAX_WIDTH,
} from '../constants/mindmap.constants';
import type { MindmapArticleRef, MindmapNode, MindmapNodeStyle } from '../services/mindmap.service';
import { type NodeLayoutPlacement, NodeVisualVariant } from '../utils/mindmap-layout.strategy';
import type { NodeRecallMask } from '../utils/mindmap-recall.strategy';
import { MindmapNodeTitleEditor } from './MindmapNodeTitleEditor';

const ALWAYS_VISIBLE_CLS = 'opacity-100';
const HOVER_REVEAL_CLS = 'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto';
const UNNAMED_NODE_LABEL = 'Chưa đặt tên';
const COMPACT_SOURCE_MAX_INLINE = 2;
const COMPACT_SOURCE_VARIANTS = new Set<NodeVisualVariant>([
  NodeVisualVariant.PILL,
  NodeVisualVariant.UNDERLINE,
  NodeVisualVariant.CIRCLE,
]);

const RATING_RING_CLASS: Record<MindmapRecallRating, string> = {
  [MindmapRecallRating.EASY]: 'ring-2 ring-sky-500 ring-offset-1',
  [MindmapRecallRating.REMEMBERED]: 'ring-2 ring-emerald-500 ring-offset-1',
  [MindmapRecallRating.FUZZY]: 'ring-2 ring-amber-400 ring-offset-1',
  [MindmapRecallRating.FORGOT]: 'ring-2 ring-rose-500 ring-offset-1',
};

const HEATMAP_STYLE_MAP: Record<MindmapRecallRating, React.CSSProperties> = {
  [MindmapRecallRating.EASY]: { backgroundColor: '#F0F9FF', borderColor: '#0EA5E9', color: '#075985' },
  [MindmapRecallRating.REMEMBERED]: { backgroundColor: '#ECFDF5', borderColor: '#10B981', color: '#065F46' },
  [MindmapRecallRating.FUZZY]: { backgroundColor: '#FFFBEB', borderColor: '#F59E0B', color: '#78350F' },
  [MindmapRecallRating.FORGOT]: { backgroundColor: '#FFF1F2', borderColor: '#F43F5E', color: '#881337' },
};

export function nodeArticlesOf(node: MindmapNode): MindmapArticleRef[] {
  const list = Array.isArray(node.articleRefs) ? [...node.articleRefs] : [];
  if (node.articleRef && !list.some((a) => a.id === node.articleRef?.id)) {
    list.unshift(node.articleRef);
  }
  return list;
}

function borderStyleCss(borderStyle?: MindmapBorderStyle): string {
  if (borderStyle === MindmapBorderStyle.DASHED) return 'dashed';
  if (borderStyle === MindmapBorderStyle.DOTTED) return 'dotted';
  if (borderStyle === MindmapBorderStyle.NONE) return 'none';
  return 'solid';
}

function resolveBaseColors(
  variant: NodeVisualVariant,
  isRoot: boolean,
  node: MindmapNode,
  theme: MapThemeConfig,
  palette: BranchPaletteToken,
): { bg: string; text: string; border: string; radiusClass: string; hasDefaultBorder: boolean } {
  if (variant === NodeVisualVariant.STICKY) {
    return { bg: '#FEF3C7', text: '#451A03', border: '#F59E0B', radiusClass: 'rounded-xl', hasDefaultBorder: true };
  }
  if (variant === NodeVisualVariant.ROOT || (variant === NodeVisualVariant.CIRCLE && isRoot)) {
    return {
      bg: node.colorOverride ? palette.nodeBg : theme.rootBg,
      text: node.colorOverride ? palette.nodeText : theme.rootText,
      border: node.colorOverride ? palette.nodeBorder : theme.rootBorder,
      radiusClass: variant === NodeVisualVariant.CIRCLE ? 'rounded-full' : 'rounded-xl',
      hasDefaultBorder: true,
    };
  }
  if (variant === NodeVisualVariant.UNDERLINE || variant === NodeVisualVariant.PLAIN) {
    return { bg: 'transparent', text: palette.leafText, border: 'transparent', radiusClass: 'rounded-md', hasDefaultBorder: false };
  }
  const radiusClass =
    variant === NodeVisualVariant.PILL || variant === NodeVisualVariant.CIRCLE
      ? 'rounded-full'
      : 'rounded-lg';
  return { bg: palette.nodeBg, text: palette.nodeText, border: palette.nodeBorder, radiusClass, hasDefaultBorder: true };
}

function resolveContainerAppearance(
  variant: NodeVisualVariant,
  isRoot: boolean,
  node: MindmapNode,
  theme: MapThemeConfig,
  palette: BranchPaletteToken,
): { className: string; style: React.CSSProperties } {
  const base = resolveBaseColors(variant, isRoot, node, theme, palette);
  const custom = node.style;
  const customBorderActive = custom?.borderStyle && custom.borderStyle !== MindmapBorderStyle.NONE;
  const borderWidth = custom?.borderStyle === MindmapBorderStyle.NONE
    ? 0
    : custom?.borderWidth ?? (base.hasDefaultBorder ? (variant === NodeVisualVariant.CIRCLE ? 2 : 1) : 0);

  const shapeExtra =
    variant === NodeVisualVariant.CIRCLE
      ? 'aspect-square flex flex-col items-center justify-center text-center'
      : variant === NodeVisualVariant.PILL
        ? 'px-4'
        : '';

  return {
    className: `${base.radiusClass} ${shapeExtra} ${base.hasDefaultBorder || custom?.fillColor ? 'shadow-xs' : ''}`,
    style: {
      backgroundColor: custom?.fillColor || base.bg,
      color: custom?.textColor || base.text,
      borderColor: custom?.borderColor || (customBorderActive ? palette.stroke : base.border),
      borderStyle: custom?.borderStyle ? borderStyleCss(custom.borderStyle) : 'solid',
      borderWidth: `${borderWidth}px`,
      ...(custom?.borderRadius !== undefined ? { borderRadius: `${custom.borderRadius}px` } : {}),
    },
  };
}

function resolveRingClass(
  isDropTarget: boolean,
  isLinkSource: boolean,
  isSelected: boolean,
  recallMask?: NodeRecallMask,
): string {
  if (recallMask?.isActiveTarget) {
    return 'ring-2 ring-[#7A1F24] ring-offset-2 shadow-lg';
  }
  if (recallMask?.rating) {
    return RATING_RING_CLASS[recallMask.rating];
  }
  if (isDropTarget) return 'ring-2 ring-emerald-500 ring-offset-2';
  if (isLinkSource) return 'ring-2 ring-amber-500 animate-pulse';
  if (isSelected) return 'ring-2 ring-[#3B82F6] ring-offset-2';
  return '';
}

const CENTER_Y_BASE: React.CSSProperties = { top: '50%', transform: 'translateY(-50%)' };
const CENTER_X_BASE: React.CSSProperties = { left: '50%', transform: 'translateX(-50%)' };

function computeBranchControlPositions(
  structure: MindmapStructure,
  direction: MindmapDirection | undefined,
  side: MindmapBranchSide,
  hasChildren: boolean,
  isRoot: boolean,
  isSticky: boolean,
): {
  collapseStyle?: React.CSSProperties;
  addStyle: React.CSSProperties;
  siblingStyle?: React.CSSProperties;
} {
  const collapseOffset = '-11px';
  const addOffset = hasChildren ? '-38px' : '-12px';

  if (structure === MindmapStructure.ORG_CHART) {
    const isUp = direction === MindmapDirection.UP;
    return {
      collapseStyle: isUp ? { top: collapseOffset, ...CENTER_X_BASE } : { bottom: collapseOffset, ...CENTER_X_BASE },
      addStyle: isUp ? { top: addOffset, ...CENTER_X_BASE } : { bottom: addOffset, ...CENTER_X_BASE },
      siblingStyle: !isRoot && !isSticky ? { right: '-12px', ...CENTER_Y_BASE } : undefined,
    };
  }
  if (structure === MindmapStructure.TREE_CHART && isRoot && !isSticky) {
    return {
      collapseStyle: { bottom: collapseOffset, ...CENTER_X_BASE },
      addStyle: { bottom: addOffset, ...CENTER_X_BASE },
      siblingStyle: undefined,
    };
  }
  const siblingStyle = !isRoot && !isSticky ? { bottom: '-12px', ...CENTER_X_BASE } : undefined;
  if (side === MindmapBranchSide.LEFT) {
    return {
      collapseStyle: { left: collapseOffset, ...CENTER_Y_BASE },
      addStyle: { left: addOffset, ...CENTER_Y_BASE },
      siblingStyle,
    };
  }
  return {
    collapseStyle: { right: collapseOffset, ...CENTER_Y_BASE },
    addStyle: { right: addOffset, ...CENTER_Y_BASE },
    siblingStyle,
  };
}

function buildTypographyStyle(
  custom: MindmapNodeStyle | undefined,
  isRoot: boolean,
  node: MindmapNode,
  variant: NodeVisualVariant,
): React.CSSProperties {
  const defaultSize = isRoot
    ? 15
    : node.shape === MindmapNodeShape.CARD || variant === NodeVisualVariant.BRANCH_CARD
      ? 13
      : 12.5;
  return {
    fontFamily: custom?.fontFamily,
    fontSize: `${custom?.fontSize ?? defaultSize}px`,
    fontWeight: custom?.bold !== undefined ? (custom.bold ? 700 : 400) : isRoot ? 700 : 600,
    fontStyle: custom?.italic ? 'italic' : 'normal',
    textDecoration: custom?.strike ? 'line-through' : undefined,
    textTransform: custom?.textTransform && custom.textTransform !== TextCaseMode.NONE ? custom.textTransform : undefined,
    textAlign:
      custom?.textAlign ??
      (isRoot || variant === NodeVisualVariant.CIRCLE
        ? TextAlignMode.CENTER
        : TextAlignMode.LEFT),
  };
}

function NodeMarkerBadges({ markers }: { markers: MindmapMarkerId[] }) {
  if (markers.length === 0) return null;
  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      {markers.map((markerId) => {
        const meta = MINDMAP_MARKERS[markerId];
        if (!meta) return null;
        return (
          <span
            key={markerId}
            title={meta.label}
            style={{ backgroundColor: meta.bg, color: meta.fg }}
            className="grid size-[19px] place-items-center rounded-full text-[10px] font-extrabold leading-none shadow-2xs"
          >
            {meta.glyph}
          </span>
        );
      })}
    </span>
  );
}

function stopCanvasGesture(
  e: React.MouseEvent | React.PointerEvent | React.TouchEvent | React.WheelEvent,
) {
  e.stopPropagation();
}

function NoteQuickPopover({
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

function NodeFloatingControls({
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
      {/* Thanh thao tác pill nổi bên trên card để không bao giờ đè vào chữ hay nút nhánh */}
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

function NodeMetadataChips({
  node,
  variant,
  chipText,
  palette,
  articles,
  onOpenArticleInReader,
}: {
  node: MindmapNode;
  variant: NodeVisualVariant;
  chipText?: string;
  palette: BranchPaletteToken;
  articles: MindmapArticleRef[];
  onOpenArticleInReader: (slug: string) => void;
}) {
  const tags = node.tags ?? [];
  const safeExternalUrl = node.showSourcesInline === false ? null : getSafeExternalHref(node.externalUrl);
  const useCompactSourceBadge =
    node.showSourcesInline !== true &&
    (COMPACT_SOURCE_VARIANTS.has(variant) || articles.length > COMPACT_SOURCE_MAX_INLINE);
  return (
    <>
      {chipText && (
        <div className="mt-1.5 flex justify-center">
          <span
            style={{ backgroundColor: palette.chipBg, color: palette.chipText }}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-medium shadow-2xs"
          >
            <CalendarDays size={10} />
            <span>{chipText}</span>
          </span>
        </div>
      )}

      {tags.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-black/6 px-1.5 py-0.5 text-[10px] font-semibold opacity-90"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {safeExternalUrl && (
        <div className="mt-1">
          <a
            href={safeExternalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onMouseDown={stopCanvasGesture}
            onPointerDown={stopCanvasGesture}
            onClick={stopCanvasGesture}
            className="nodrag nopan inline-flex max-w-full items-center gap-1 rounded bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-600 hover:underline"
          >
            <Link2 size={9} className="shrink-0" />
            <span className="truncate">{safeExternalUrl.replace(/^https?:\/\//i, '')}</span>
          </a>
        </div>
      )}

      {articles.length > 0 && useCompactSourceBadge && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          <button
            type="button"
            onMouseDown={stopCanvasGesture}
            onPointerDown={stopCanvasGesture}
            onClick={(e) => {
              e.stopPropagation();
              onOpenArticleInReader(articles[0].slug);
            }}
            title={articles.map((art) => art.title).join('\n')}
            className="nodrag nopan inline-flex max-w-full items-center gap-1 rounded-full bg-black/6 px-2 py-0.5 text-[10px] font-semibold hover:bg-black/12 cursor-pointer"
          >
            <BookOpen size={9} className="shrink-0" />
            <span>{articles.length} tư liệu</span>
          </button>
        </div>
      )}

      {articles.length > 0 && !useCompactSourceBadge && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {articles.map((art) => (
            <button
              key={art.id}
              type="button"
              onMouseDown={stopCanvasGesture}
              onPointerDown={stopCanvasGesture}
              onClick={(e) => {
                e.stopPropagation();
                onOpenArticleInReader(art.slug);
              }}
              title="Mở đọc ngay trong Studio để vừa xem vừa làm"
              className="nodrag nopan inline-flex max-w-full items-center gap-1 rounded bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold underline hover:bg-black/10 cursor-pointer"
            >
              <BookOpen size={9} className="shrink-0" />
              <span className="truncate">{art.title}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function resolveAlignFlexClass(textAlign?: React.CSSProperties['textAlign']): string {
  if (textAlign === TextAlignMode.CENTER) return 'justify-center';
  if (textAlign === TextAlignMode.RIGHT) return 'justify-end';
  return 'justify-start';
}

function resolveBodyPaddingClass(variant: NodeVisualVariant, isRoot: boolean, hasImage: boolean): string {
  if (hasImage) return 'p-2';
  if (variant === NodeVisualVariant.CIRCLE) return isRoot ? 'px-4 py-3' : 'px-3 py-2';
  if (variant === NodeVisualVariant.UNDERLINE) return 'px-1.5 pt-0.5 pb-1.5';
  return isRoot ? 'px-5 py-2.5' : 'px-3 py-2';
}

function computeNodeBoxWidthLimits(node: MindmapNode, isRoot: boolean): { maxWidth: number; minWidth: number } {
  const maxWidth = node.size
    ? NODE_SIZE_MAX_WIDTH[node.size]
    : node.imageUrl
      ? NODE_SIZE_MAX_WIDTH[MindmapNodeSize.MD]
      : NODE_SIZE_MAX_WIDTH[MindmapNodeSize.LG];

  const titleLen = (node.title || '').trim().length;
  if (isRoot) return { maxWidth, minWidth: 140 };
  if (node.imageUrl) return { maxWidth, minWidth: 196 };
  if (titleLen > 35) return { maxWidth, minWidth: Math.min(maxWidth, 210) };
  return { maxWidth, minWidth: titleLen > 18 ? 130 : 82 };
}

function StudyModeOverlayControls({
  recallMask,
}: {
  recallMask?: NodeRecallMask;
}) {
  if (!recallMask?.isActiveTarget) return null;
  return (
    <span className="pointer-events-none absolute -top-2.5 left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#7A1F24] px-2 py-0.5 text-[9px] font-bold whitespace-nowrap text-white shadow-sm">
      Đang ôn
    </span>
  );
}

function HiddenStudySlotBody({
  recallMask,
  paddingClass,
}: {
  recallMask: NodeRecallMask;
  paddingClass: string;
}) {
  return (
    <div className={paddingClass}>
      <div className="flex items-center justify-center gap-1.5 text-xs font-bold">
        <span className="rounded-md bg-[#7A1F24]/10 px-1.5 py-0.5 font-mono text-[11px] text-[#7A1F24]">
          [?]
        </span>
        <span className="truncate text-slate-600">
          {recallMask.edgeHintLabel || 'Nhánh đang ẩn'}
        </span>
      </div>
    </div>
  );
}

function NodeContentBody({
  node,
  variant,
  palette,
  isRoot,
  isEditing,
  recallMask,
  onChangeTitle,
  onStopEditing,
  onToggleNotePopover,
  onOpenArticleInReader,
}: {
  node: MindmapNode;
  variant: NodeVisualVariant;
  palette: BranchPaletteToken;
  isRoot: boolean;
  isEditing: boolean;
  recallMask?: NodeRecallMask;
  onChangeTitle: (title: string) => void;
  onStopEditing: () => void;
  onToggleNotePopover: () => void;
  onOpenArticleInReader: (slug: string) => void;
}) {
  if (recallMask?.isHiddenSlot) {
    return (
      <HiddenStudySlotBody
        recallMask={recallMask}
        paddingClass={resolveBodyPaddingClass(variant, isRoot, false)}
      />
    );
  }

  const imgHeight = IMAGE_HEIGHT_PX[node.imageHeight ?? MindmapImageHeight.MD];
  const articles = nodeArticlesOf(node);
  const markers = node.markers ?? [];
  const chipText = node.dateLabel || (!isRoot && node.badge ? node.badge : undefined);
  const hasNote = Boolean(node.note?.trim());
  const typoStyle = buildTypographyStyle(node.style, isRoot, node, variant);
  const showInlineNote = Boolean((node.showNoteInline || node.isStickyNote) && hasNote);

  return (
    <div className={resolveBodyPaddingClass(variant, isRoot, Boolean(node.imageUrl))}>
      {node.imageUrl && (
        <div className="mb-2 overflow-hidden rounded-md bg-black/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={node.imageUrl}
            alt={node.title}
            style={{ height: imgHeight }}
            className="w-full object-cover"
            draggable={false}
          />
        </div>
      )}

      {isRoot && (node.badge || node.dateLabel) && (
        <div className="mb-1 text-center text-[10px] font-semibold opacity-80">
          {node.dateLabel || node.badge}
        </div>
      )}

      <div className={`flex items-center gap-1.5 ${resolveAlignFlexClass(typoStyle.textAlign)}`}>
        <NodeMarkerBadges markers={markers} />

        <div className="relative min-w-0 flex-1">
          <span
            style={typoStyle}
            aria-hidden={isEditing || undefined}
            className={isEditing
              ? 'invisible leading-snug break-words line-clamp-3'
              : 'leading-snug break-words line-clamp-3'}
          >
            {node.title || UNNAMED_NODE_LABEL}
          </span>
          {isEditing && (
            <MindmapNodeTitleEditor
              title={node.title}
              onSave={onChangeTitle}
              onClose={onStopEditing}
            />
          )}
        </div>

        {hasNote && (
          <button
            type="button"
            onMouseDown={stopCanvasGesture}
            onPointerDown={stopCanvasGesture}
            onTouchStart={stopCanvasGesture}
            onClick={(e) => {
              e.stopPropagation();
              onToggleNotePopover();
            }}
            title="Xem chi tiết ghi chú"
            aria-label="Xem ghi chú"
            className="nodrag nopan shrink-0 rounded p-0.5 opacity-70 hover:bg-black/10 hover:opacity-100 cursor-pointer"
          >
            <AlignLeft size={12} />
          </button>
        )}
      </div>

      {showInlineNote && (
        <p className="mt-1 whitespace-pre-line text-[11px] leading-snug opacity-85 line-clamp-3">
          {node.note}
        </p>
      )}

      <NodeMetadataChips
        node={node}
        variant={variant}
        chipText={chipText}
        palette={palette}
        articles={node.showSourcesInline === false ? [] : articles}
        onOpenArticleInReader={onOpenArticleInReader}
      />
    </div>
  );
}

function buildNodeCardStyle(
  managedByFlow: boolean,
  placement: NodeLayoutPlacement,
  appearanceStyle: React.CSSProperties,
  maxWidth: number,
  minWidth: number,
  recallMask?: NodeRecallMask,
): React.CSSProperties {
  const isCircle = placement.variant === NodeVisualVariant.CIRCLE;
  const heatmapPatch =
    recallMask?.heatmapMode && recallMask.rating ? HEATMAP_STYLE_MAP[recallMask.rating] : {};
  const slotPatch: React.CSSProperties = recallMask?.isHiddenSlot
    ? {
        backgroundColor: recallMask.isActiveTarget ? '#FDF9F3' : '#F8FAFC',
        borderStyle: 'dashed',
        borderColor: recallMask.isActiveTarget ? '#7A1F24' : '#94A3B8',
      }
    : {};

  return {
    ...(managedByFlow ? {} : { left: placement.x, top: placement.y }),
    width: isCircle ? placement.width : 'max-content',
    ...(isCircle ? { height: placement.height } : {}),
    maxWidth: isCircle ? placement.width : maxWidth,
    minWidth: isCircle ? placement.width : minWidth,
    ...appearanceStyle,
    ...heatmapPatch,
    ...slotPatch,
  };
}

export function MindmapNodeCard({
  node,
  placement,
  structure,
  direction,
  theme,
  palette,
  isRoot,
  isSelected,
  isEditing,
  isLinkSource,
  isDropTarget,
  descendantCount,
  isStudyMode = false,
  managedByFlow = false,
  isNoteOpen,
  onNoteOpenChange,
  recallMask,
  onRegisterRef,
  onPointerDown,
  onClick,
  onDoubleClick,
  onChangeTitle,
  onStopEditing,
  onAddChild,
  onAddSibling,
  onDelete,
  onToggleCollapse,
  onChangeNote,
  onOpenInspector,
  onToggleLink,
  onOpenArticleInReader,
}: {
  node: MindmapNode;
  placement: NodeLayoutPlacement;
  structure: MindmapStructure;
  direction?: MindmapDirection;
  theme: MapThemeConfig;
  palette: BranchPaletteToken;
  isRoot: boolean;
  isSelected: boolean;
  isEditing: boolean;
  isLinkSource: boolean;
  isDropTarget: boolean;
  descendantCount: number;
  isStudyMode?: boolean;
  managedByFlow?: boolean;
  isNoteOpen?: boolean;
  onNoteOpenChange?: (open: boolean) => void;
  recallMask?: NodeRecallMask;
  onRegisterRef: (el: HTMLElement | null) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick: (e: React.MouseEvent) => void;
  onChangeTitle: (title: string) => void;
  onStopEditing: () => void;
  onAddChild: () => void;
  onAddSibling: () => void;
  onDelete: () => void;
  onToggleCollapse: () => void;
  onChangeNote: (note: string) => void;
  onOpenInspector: (tab: MindmapInspectorTab) => void;
  onToggleLink?: () => void;
  onOpenArticleInReader: (slug: string) => void;
}) {
  const [localNoteOpen, setLocalNoteOpen] = useState(false);
  const noteOpen = isNoteOpen ?? localNoteOpen;
  const setNoteOpen = (next: boolean) => {
    setLocalNoteOpen(next);
    onNoteOpenChange?.(next);
  };
  const appearance = resolveContainerAppearance(placement.variant, isRoot, node, theme, palette);
  const { maxWidth, minWidth } = computeNodeBoxWidthLimits(node, isRoot);
  const cardStyle = buildNodeCardStyle(
    managedByFlow,
    placement,
    appearance.style,
    maxWidth,
    minWidth,
    recallMask,
  );
  const strokeColor = node.style?.childStrokeColor || palette.stroke;

  return (
    <div
      ref={onRegisterRef}
      data-mindmap-node-id={node.id}
      onPointerDown={onPointerDown}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      style={cardStyle}
      className={`group pointer-events-auto ${managedByFlow ? 'relative' : 'absolute'} overflow-visible select-none transition-shadow cursor-pointer ${appearance.className} ${resolveRingClass(
        isDropTarget,
        isLinkSource,
        isSelected,
        recallMask,
      )}`}
    >
      {isStudyMode ? (
        <StudyModeOverlayControls recallMask={recallMask} />
      ) : (
        <NodeFloatingControls
          isRoot={isRoot}
          isSelected={isSelected}
          isEditing={isEditing}
          isLinkSource={isLinkSource}
          isSticky={Boolean(node.isStickyNote)}
          collapsed={Boolean(node.collapsed)}
          descendantCount={descendantCount}
          structure={structure}
          direction={direction}
          side={placement.side}
          strokeColor={strokeColor}
          onOpenInspector={onOpenInspector}
          onToggleLink={onToggleLink}
          onDelete={onDelete}
          onToggleCollapse={onToggleCollapse}
          onAddChild={onAddChild}
          onAddSibling={onAddSibling}
        />
      )}

      <NodeContentBody
        node={node}
        variant={placement.variant}
        palette={palette}
        isRoot={isRoot}
        isEditing={isEditing}
        recallMask={recallMask}
        onChangeTitle={onChangeTitle}
        onStopEditing={onStopEditing}
        onToggleNotePopover={() => setNoteOpen(!noteOpen)}
        onOpenArticleInReader={onOpenArticleInReader}
      />

      {noteOpen && !recallMask?.isHiddenSlot && (
        <NoteQuickPopover
          note={node.note ?? ''}
          onChangeNote={onChangeNote}
          onOpenDetails={() => onOpenInspector(MindmapInspectorTab.NOTES)}
          onClose={() => setNoteOpen(false)}
        />
      )}
    </div>
  );
}
