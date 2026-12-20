'use client';

import React, { useMemo } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { TIMELINE_EDITORIAL_CONSTANTS } from './timeline-tree.strategy';

const DEFAULT_CTA_LABEL = 'Mở Dòng thời gian đầy đủ';

export interface EditorialRibbonPoint {
  readonly id: string;
  readonly tickLabel: string;
  readonly title: string;
  readonly periodLabel: string;
}

export interface TimelineEditorialRibbonProps {
  readonly points: readonly EditorialRibbonPoint[];
  readonly activeIndex: number;
  readonly contextLabel: string;
  readonly canGoUp: boolean;
  readonly ctaLabel?: string;
  readonly onSelectIndex: (index: number) => void;
  readonly onStep: (delta: -1 | 1) => void;
  readonly onGoUp: () => void;
  readonly onJumpToVertical?: () => void;
}

const SVG_WIDTH = 1000;
const SVG_HEIGHT = 64;
const PAD_X = 48;
const BASE_Y = 44;
const WAVE_AMPLITUDE = 9;
const LABEL_OFFSET_Y = 12;

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

export function pointCoordinates(index: number, total: number): { x: number; y: number } {
  if (total <= 1) return { x: SVG_WIDTH / 2, y: BASE_Y };
  const t = index / (total - 1);
  const x = roundCoord(PAD_X + t * (SVG_WIDTH - PAD_X * 2));
  // Sóng nhẹ kiểu bản đồ dòng chảy lịch sử — làm tròn 2 chữ số để SSR & CSR khớp tuyệt đối
  const y = roundCoord(BASE_Y - Math.sin(t * Math.PI * 2.35) * WAVE_AMPLITUDE);
  return { x, y };
}

function buildSmoothCurvePath(coords: readonly { x: number; y: number }[]): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${PAD_X} ${BASE_Y} L ${SVG_WIDTH - PAD_X} ${BASE_Y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i += 1) {
    const cur = coords[i];
    const next = coords[i + 1];
    const midX = ((cur.x + next.x) / 2).toFixed(1);
    d += ` C ${midX} ${cur.y.toFixed(1)}, ${midX} ${next.y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
  }
  return d;
}

export function TimelineEditorialRibbon({
  points,
  activeIndex,
  contextLabel,
  canGoUp,
  ctaLabel = DEFAULT_CTA_LABEL,
  onSelectIndex,
  onStep,
  onGoUp,
  onJumpToVertical,
}: TimelineEditorialRibbonProps) {
  const safeIndex = Math.min(Math.max(0, activeIndex), Math.max(0, points.length - 1));
  const activePoint = points[safeIndex];

  const coords = useMemo(
    () => points.map((_, idx) => pointCoordinates(idx, points.length)),
    [points],
  );
  const curvePath = useMemo(() => buildSmoothCurvePath(coords), [coords]);

  const labelStride = Math.max(
    1,
    Math.ceil(points.length / TIMELINE_EDITORIAL_CONSTANTS.MAX_RIBBON_TICKS),
  );

  return (
    <div className="relative mt-2">
      {/* Huy hiệu tiêu điểm màu nâu đỏ đặt tách hẳn phía trên dải cong (không che chữ) */}
      {activePoint && (
        <div className="flex justify-center px-4 pt-1 pb-2">
          <div className="max-w-[460px] rounded-md border border-[#5D1519]/30 bg-[#7A1F24] px-4 py-2 text-center text-[#FFFDF8] shadow-[0_6px_18px_rgba(122,31,36,0.22)]">
            <p className="truncate font-[family-name:var(--font-heading)] text-xs font-bold tracking-wide">
              {activePoint.title}
            </p>
            <p className="mt-0.5 truncate font-mono text-[10.5px] text-[#F5DEC0]">
              {activePoint.periodLabel || activePoint.tickLabel} · {safeIndex + 1}/{points.length}
            </p>
          </div>
        </div>
      )}

      {/* Dải trục thời gian cong màu nâu đỏ */}
      <div className="relative px-3 pt-2 pb-2">
        <svg
          viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
          className="h-[60px] w-full overflow-visible"
          role="img"
          aria-label="Trục thời gian điều hướng nhanh"
        >
          <defs>
            <linearGradient id="editorialRibbonFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7A1F24" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#7A1F24" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {coords.length > 1 && (
            <path
              d={`${curvePath} L ${coords[coords.length - 1].x.toFixed(1)} ${SVG_HEIGHT} L ${coords[0].x.toFixed(1)} ${SVG_HEIGHT} Z`}
              fill="url(#editorialRibbonFill)"
            />
          )}

          <path
            d={curvePath}
            fill="none"
            stroke="#7A1F24"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.82"
          />

          {points.map((pt, idx) => {
            const c = coords[idx];
            const isSelected = idx === safeIndex;
            const showLabel =
              isSelected ||
              idx === 0 ||
              idx === points.length - 1 ||
              idx % labelStride === 0;
            return (
              <g
                key={pt.id}
                className="cursor-pointer"
                onClick={() => onSelectIndex(idx)}
              >
                {showLabel && (
                  <text
                    x={c.x}
                    y={roundCoord(c.y - LABEL_OFFSET_Y)}
                    textAnchor="middle"
                    fill={isSelected ? '#7A1F24' : '#6A5340'}
                    fontSize={isSelected ? '11.5' : '10'}
                    fontWeight={isSelected ? '700' : '600'}
                    className="select-none"
                  >
                    {pt.tickLabel}
                  </text>
                )}
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 6 : 3.8}
                  fill={isSelected ? '#7A1F24' : '#FFFDF8'}
                  stroke="#7A1F24"
                  strokeWidth={isSelected ? 2.5 : 1.8}
                />
                <circle cx={c.x} cy={c.y} r="13" fill="transparent" />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Thanh chân nâu đỏ trầm + nút điều hướng cổ điển */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#6E1B1F] px-4 py-2.5 text-[#FAF3E6]">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-[family-name:var(--font-heading)] text-xs font-bold tracking-wide text-[#F7E8CF]">
            {contextLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safeIndex <= 0}
            onClick={() => onStep(-1)}
            aria-label="Thẻ trước"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#F5DEC0]/45 text-[#FAF3E6] transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronLeft size={16} />
          </button>

          {canGoUp && (
            <button
              type="button"
              onClick={onGoUp}
              aria-label="Quay lại cấp trên"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#F5DEC0]/45 px-3 text-xs font-semibold text-[#FAF3E6] transition hover:bg-white/15"
            >
              <ArrowLeft size={13} />
              <span>Cấp trên</span>
            </button>
          )}

          <button
            type="button"
            disabled={safeIndex >= points.length - 1}
            onClick={() => onStep(1)}
            aria-label="Thẻ tiếp theo"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#F5DEC0]/45 text-[#FAF3E6] transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onJumpToVertical && (
            <button
              type="button"
              onClick={onJumpToVertical}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#F5DEC0]/40 bg-white/10 px-3 py-1 text-[11.5px] font-semibold text-[#FFF8EB] transition hover:bg-white/20"
            >
              <span>{ctaLabel}</span>
              <ArrowUpRight size={13} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
