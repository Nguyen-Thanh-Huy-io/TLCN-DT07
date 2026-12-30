'use client';

import React, { useState } from 'react';
import {
  type BranchPaletteToken,
  type MapThemeConfig,
  type MindmapDirection,
  MindmapInspectorTab,
  type MindmapStructure,
} from '../constants/mindmap.constants';
import type { MindmapNode } from '../services/mindmap.service';
import type { NodeLayoutPlacement } from '../utils/mindmap-layout.strategy';
import type { NodeRecallMask } from '../utils/mindmap-recall.strategy';
import {
  NodeFloatingControls,
  NoteQuickPopover,
  StudyModeOverlayControls,
} from './MindmapNodeCardControls';
import { NodeContentBody } from './MindmapNodeCardParts';
import {
  buildNodeCardStyle,
  computeNodeBoxWidthLimits,
  resolveContainerAppearance,
  resolveRingClass,
} from './mindmap-node-card.util';

export { nodeArticlesOf } from './mindmap-node-card.util';

interface MindmapNodeCardProps {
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
}: MindmapNodeCardProps) {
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
