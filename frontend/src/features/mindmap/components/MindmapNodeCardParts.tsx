'use client';

import React from 'react';
import { AlignLeft, BookOpen, CalendarDays, Link2 } from 'lucide-react';
import { getSafeExternalHref } from '@/utils/common';
import {
  type BranchPaletteToken,
  IMAGE_HEIGHT_PX,
  MINDMAP_MARKERS,
  MindmapImageHeight,
  MindmapMarkerId,
} from '../constants/mindmap.constants';
import type { MindmapArticleRef, MindmapNode } from '../services/mindmap.service';
import type { NodeVisualVariant } from '../utils/mindmap-layout.strategy';
import type { NodeRecallMask } from '../utils/mindmap-recall.strategy';
import { MindmapNodeTitleEditor } from './MindmapNodeTitleEditor';
import {
  COMPACT_SOURCE_MAX_INLINE,
  COMPACT_SOURCE_VARIANTS,
  UNNAMED_NODE_LABEL,
  buildTypographyStyle,
  nodeArticlesOf,
  resolveAlignFlexClass,
  resolveBodyPaddingClass,
  stopCanvasGesture,
} from './mindmap-node-card.util';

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

export function NodeContentBody({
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
            className={
              isEditing
                ? 'invisible leading-snug break-words line-clamp-3'
                : 'leading-snug break-words line-clamp-3'
            }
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
