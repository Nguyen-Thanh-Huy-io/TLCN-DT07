import type React from 'react';
import { TextAlignMode, TextCaseMode } from '@/components/common/TextStyleControls';
import {
  type BranchPaletteToken,
  type MapThemeConfig,
  MindmapBorderStyle,
  MindmapBranchSide,
  MindmapDirection,
  MindmapNodeShape,
  MindmapNodeSize,
  MindmapRecallRating,
  MindmapStructure,
  NODE_SIZE_MAX_WIDTH,
} from '../constants/mindmap.constants';
import type { MindmapArticleRef, MindmapNode, MindmapNodeStyle } from '../services/mindmap.service';
import { type NodeLayoutPlacement, NodeVisualVariant } from '../utils/mindmap-layout.strategy';
import type { NodeRecallMask } from '../utils/mindmap-recall.strategy';

export const ALWAYS_VISIBLE_CLS = 'opacity-100';
export const HOVER_REVEAL_CLS =
  'opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto';
export const UNNAMED_NODE_LABEL = 'Chưa đặt tên';
export const COMPACT_SOURCE_MAX_INLINE = 2;
export const COMPACT_SOURCE_VARIANTS = new Set<NodeVisualVariant>([
  NodeVisualVariant.PILL,
  NodeVisualVariant.UNDERLINE,
  NodeVisualVariant.CIRCLE,
]);

const STICKY_NODE_COLORS = {
  bg: '#FEF3C7',
  text: '#451A03',
  border: '#F59E0B',
} as const;

const HIDDEN_SLOT_COLORS = {
  activeBg: '#FDF9F3',
  idleBg: '#F8FAFC',
  activeBorder: '#7A1F24',
  idleBorder: '#94A3B8',
} as const;

const BRANCH_CONTROL_OFFSET = {
  collapse: '-11px',
  addWithChildren: '-38px',
  addLeaf: '-12px',
  sibling: '-12px',
} as const;

const DEFAULT_FONT_SIZE = {
  root: 15,
  card: 13,
  normal: 12.5,
} as const;

const BORDER_STYLE_CSS: Record<MindmapBorderStyle, NonNullable<React.CSSProperties['borderStyle']>> = {
  [MindmapBorderStyle.SOLID]: 'solid',
  [MindmapBorderStyle.DASHED]: 'dashed',
  [MindmapBorderStyle.DOTTED]: 'dotted',
  [MindmapBorderStyle.NONE]: 'none',
};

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

const CENTER_Y_BASE: React.CSSProperties = { top: '50%', transform: 'translateY(-50%)' };
const CENTER_X_BASE: React.CSSProperties = { left: '50%', transform: 'translateX(-50%)' };

export function nodeArticlesOf(node: MindmapNode): MindmapArticleRef[] {
  const list = Array.isArray(node.articleRefs) ? [...node.articleRefs] : [];
  if (node.articleRef && !list.some((a) => a.id === node.articleRef?.id)) {
    list.unshift(node.articleRef);
  }
  return list;
}

export function stopCanvasGesture(
  e: React.MouseEvent | React.PointerEvent | React.TouchEvent | React.WheelEvent,
): void {
  e.stopPropagation();
}

function resolveBaseColors(
  variant: NodeVisualVariant,
  isRoot: boolean,
  node: MindmapNode,
  theme: MapThemeConfig,
  palette: BranchPaletteToken,
): { bg: string; text: string; border: string; radiusClass: string; hasDefaultBorder: boolean } {
  if (variant === NodeVisualVariant.STICKY) {
    return {
      ...STICKY_NODE_COLORS,
      radiusClass: 'rounded-xl',
      hasDefaultBorder: true,
    };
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
    return {
      bg: 'transparent',
      text: palette.leafText,
      border: 'transparent',
      radiusClass: 'rounded-md',
      hasDefaultBorder: false,
    };
  }
  const radiusClass =
    variant === NodeVisualVariant.PILL || variant === NodeVisualVariant.CIRCLE
      ? 'rounded-full'
      : 'rounded-lg';
  return {
    bg: palette.nodeBg,
    text: palette.nodeText,
    border: palette.nodeBorder,
    radiusClass,
    hasDefaultBorder: true,
  };
}

function resolveBorderWidth(
  variant: NodeVisualVariant,
  hasDefaultBorder: boolean,
  custom?: MindmapNodeStyle,
): number {
  if (custom?.borderStyle === MindmapBorderStyle.NONE) return 0;
  if (custom?.borderWidth !== undefined) return custom.borderWidth;
  if (!hasDefaultBorder) return 0;
  return variant === NodeVisualVariant.CIRCLE ? 2 : 1;
}

export function resolveContainerAppearance(
  variant: NodeVisualVariant,
  isRoot: boolean,
  node: MindmapNode,
  theme: MapThemeConfig,
  palette: BranchPaletteToken,
): { className: string; style: React.CSSProperties } {
  const base = resolveBaseColors(variant, isRoot, node, theme, palette);
  const custom = node.style;
  const customBorderActive = Boolean(custom?.borderStyle && custom.borderStyle !== MindmapBorderStyle.NONE);
  const borderWidth = resolveBorderWidth(variant, base.hasDefaultBorder, custom);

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
      borderStyle: custom?.borderStyle ? BORDER_STYLE_CSS[custom.borderStyle] : BORDER_STYLE_CSS[MindmapBorderStyle.SOLID],
      borderWidth: `${borderWidth}px`,
      ...(custom?.borderRadius !== undefined ? { borderRadius: `${custom.borderRadius}px` } : {}),
    },
  };
}

export function resolveRingClass(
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

export function computeBranchControlPositions(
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
  const collapseOffset = BRANCH_CONTROL_OFFSET.collapse;
  const addOffset = hasChildren ? BRANCH_CONTROL_OFFSET.addWithChildren : BRANCH_CONTROL_OFFSET.addLeaf;

  if (structure === MindmapStructure.ORG_CHART) {
    const isUp = direction === MindmapDirection.UP;
    return {
      collapseStyle: isUp ? { top: collapseOffset, ...CENTER_X_BASE } : { bottom: collapseOffset, ...CENTER_X_BASE },
      addStyle: isUp ? { top: addOffset, ...CENTER_X_BASE } : { bottom: addOffset, ...CENTER_X_BASE },
      siblingStyle: !isRoot && !isSticky ? { right: BRANCH_CONTROL_OFFSET.sibling, ...CENTER_Y_BASE } : undefined,
    };
  }
  if (structure === MindmapStructure.TREE_CHART && isRoot && !isSticky) {
    return {
      collapseStyle: { bottom: collapseOffset, ...CENTER_X_BASE },
      addStyle: { bottom: addOffset, ...CENTER_X_BASE },
      siblingStyle: undefined,
    };
  }
  const siblingStyle = !isRoot && !isSticky ? { bottom: BRANCH_CONTROL_OFFSET.sibling, ...CENTER_X_BASE } : undefined;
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

function resolveDefaultFontSize(isRoot: boolean, node: MindmapNode, variant: NodeVisualVariant): number {
  if (isRoot) return DEFAULT_FONT_SIZE.root;
  if (node.shape === MindmapNodeShape.CARD || variant === NodeVisualVariant.BRANCH_CARD) {
    return DEFAULT_FONT_SIZE.card;
  }
  return DEFAULT_FONT_SIZE.normal;
}

export function buildTypographyStyle(
  custom: MindmapNodeStyle | undefined,
  isRoot: boolean,
  node: MindmapNode,
  variant: NodeVisualVariant,
): React.CSSProperties {
  const defaultSize = resolveDefaultFontSize(isRoot, node, variant);
  const defaultWeight = isRoot ? 700 : 600;
  const defaultAlign =
    isRoot || variant === NodeVisualVariant.CIRCLE ? TextAlignMode.CENTER : TextAlignMode.LEFT;

  return {
    fontFamily: custom?.fontFamily,
    fontSize: `${custom?.fontSize ?? defaultSize}px`,
    fontWeight: custom?.bold !== undefined ? (custom.bold ? 700 : 400) : defaultWeight,
    fontStyle: custom?.italic ? 'italic' : 'normal',
    textDecoration: custom?.strike ? 'line-through' : undefined,
    textTransform: custom?.textTransform && custom.textTransform !== TextCaseMode.NONE ? custom.textTransform : undefined,
    textAlign: custom?.textAlign ?? defaultAlign,
  };
}

export function resolveAlignFlexClass(textAlign?: React.CSSProperties['textAlign']): string {
  if (textAlign === TextAlignMode.CENTER) return 'justify-center';
  if (textAlign === TextAlignMode.RIGHT) return 'justify-end';
  return 'justify-start';
}

export function resolveBodyPaddingClass(
  variant: NodeVisualVariant,
  isRoot: boolean,
  hasImage: boolean,
): string {
  if (hasImage) return 'p-2';
  if (variant === NodeVisualVariant.CIRCLE) return isRoot ? 'px-4 py-3' : 'px-3 py-2';
  if (variant === NodeVisualVariant.UNDERLINE) return 'px-1.5 pt-0.5 pb-1.5';
  return isRoot ? 'px-5 py-2.5' : 'px-3 py-2';
}

export function computeNodeBoxWidthLimits(
  node: MindmapNode,
  isRoot: boolean,
): { maxWidth: number; minWidth: number } {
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

export function buildNodeCardStyle(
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
        backgroundColor: recallMask.isActiveTarget ? HIDDEN_SLOT_COLORS.activeBg : HIDDEN_SLOT_COLORS.idleBg,
        borderStyle: BORDER_STYLE_CSS[MindmapBorderStyle.DASHED],
        borderColor: recallMask.isActiveTarget ? HIDDEN_SLOT_COLORS.activeBorder : HIDDEN_SLOT_COLORS.idleBorder,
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
