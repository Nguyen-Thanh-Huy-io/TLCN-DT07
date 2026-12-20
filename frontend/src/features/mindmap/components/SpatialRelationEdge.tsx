'use client';

import React, { useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { ArrowRight, Info } from 'lucide-react';
import type { SpatialRelationEdgeData } from '../utils/concept-sem.strategy';

type SpatialRelationFlowEdge = Edge<SpatialRelationEdgeData>;

export function SpatialRelationEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  data,
}: EdgeProps<SpatialRelationFlowEdge>) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const relationLabel = data?.relationLabel?.trim() || '';
  const relationNote = data?.relationNote?.trim() || '';
  const parentTitle = data?.parentTitle?.trim() || '';
  const childTitle = data?.childTitle?.trim() || '';
  const accentColor = data?.accentColor || '#B89352';
  const showTooltip = (hovered || pinned) && Boolean(relationNote || parentTitle);

  return (
    <>
      <BaseEdge id={id} path={edgePath} style={style} />
      {relationLabel && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'all',
              zIndex: showTooltip ? 60 : 20,
            }}
            className="nodrag nopan relative"
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
          >
            <button
              type="button"
              data-testid={`spatial-edge-label-${id}`}
              onClick={(e) => {
                e.stopPropagation();
                setPinned((prev) => !prev);
              }}
              onBlur={() => setPinned(false)}
              className="inline-flex cursor-help items-center gap-1.5 rounded-full border-2 border-[#1A120B] bg-[#FFFDF8] px-2.5 py-1 font-mono text-[11px] font-bold text-[#1A120B] shadow-[2px_2px_0px_#1A120B] transition hover:bg-[#FEF3C7]"
            >
              <span
                style={{ backgroundColor: accentColor }}
                className="h-2 w-2 shrink-0 rounded-full"
              />
              <span className="max-w-[220px] truncate">{relationLabel}</span>
              <Info size={11} className="shrink-0 text-[#7A6B57]" />
            </button>

            {showTooltip && (
              <div
                role="tooltip"
                className="absolute bottom-full left-1/2 mb-2.5 w-[300px] -translate-x-1/2 rounded-lg border-2 border-[#1A120B] bg-[#FFFDF8] p-3 text-left shadow-[4px_4px_0px_#1A120B]"
              >
                <div
                  style={{ borderLeftColor: accentColor }}
                  className="mb-1.5 flex flex-wrap items-center gap-1 border-l-3 pl-2 font-mono text-[10.5px] leading-snug font-bold text-[#5C4632]"
                >
                  <span className="text-[#1A120B]">{parentTitle}</span>
                  <ArrowRight size={10} className="shrink-0 text-[#7A1F24]" />
                  <span className="text-[#1A120B]">{childTitle}</span>
                </div>
                <p className="text-xs leading-relaxed text-[#2D1F14]">
                  {relationNote ||
                    `Mối liên hệ "${relationLabel}" nối từ ${parentTitle} sang ${childTitle}.`}
                </p>
              </div>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
