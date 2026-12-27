'use client';

import React, { useState } from 'react';
import {
  Calendar,
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';
import {
  buildTimelineTickLabels,
  shouldShowTimelineTickLabel,
  type CampaignNodeStop,
} from '../utils/historical-map.strategy';

export type PlaybackSpeed = 1 | 2 | 3;

export interface HistoricalMapCampaignBottomBarProps {
  campaignTitle: string;
  stops: readonly CampaignNodeStop[];
  selectedNodeId: string | null;
  isFiltered?: boolean;
  isPlaying: boolean;
  playbackSpeed: PlaybackSpeed;
  drawerOpen?: boolean;
  onSelectNode: (nodeId: string | null) => void;
  onResetOverview?: () => void;
  onTogglePlay: () => void;
  onChangeSpeed: (speed: PlaybackSpeed) => void;
  onToggleDrawer?: () => void;
}

const SPEED_OPTIONS: readonly PlaybackSpeed[] = [1, 2, 3];
const CLUSTER_PIN_THRESHOLD = 2;

function getNextPlaybackSpeed(current: PlaybackSpeed): PlaybackSpeed {
  const idx = SPEED_OPTIONS.indexOf(current);
  if (idx < 0) return SPEED_OPTIONS[0];
  return SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
}

function getStopPositionPct(idx: number, total: number): number {
  if (total <= 1) return 50;
  return (idx / (total - 1)) * 100;
}

function getProgressPct(activeIdx: number, total: number): number {
  if (activeIdx < 0 || total === 0) return 0;
  if (total === 1) return 100;
  return (activeIdx / (total - 1)) * 100;
}

function resolveTooltipIdx(
  hoveredIdx: number | null,
  focusedIdx: number | null,
): number | null {
  if (hoveredIdx !== null) return hoveredIdx;
  if (focusedIdx !== null) return focusedIdx;
  return null;
}

function resolveDiamondClass(hasMapData: boolean, isPassed: boolean): string {
  if (!hasMapData) return 'h-2 w-2 bg-[#B8893F]/35';
  return isPassed ? 'h-2.5 w-2.5 bg-[#9A6B2F]' : 'h-2.5 w-2.5 bg-[#B8893F]';
}

function resolvePlayButtonClass(isPlaying: boolean): string {
  return isPlaying
    ? 'border-[#7A1C1C] bg-[#7A1C1C] text-[#FFFBF2]'
    : 'border-[#7A1C1C]/35 bg-[#7A1C1C]/10 text-[#7A1C1C] hover:bg-[#7A1C1C]/20';
}

function resolveToggleButtonClass(isActive: boolean): string {
  return isActive
    ? 'border-[#7A1C1C] bg-[#7A1C1C]/10 text-[#7A1C1C]'
    : 'border-[#B8893F]/35 bg-white text-[#4F3B2C] hover:bg-[#F3E7CC]';
}

function resolvePinBadgeClass(isSelected: boolean, pinCount: number): string {
  if (isSelected) return 'bg-white/20 text-[#FFFBF2]';
  return pinCount > 0
    ? 'bg-[#7A1C1C]/10 text-[#7A1C1C]'
    : 'bg-[#B8893F]/15 text-[#8A6D4F]';
}

function resolveMarkerAriaLabel(stop: CampaignNodeStop): string {
  const datePrefix = stop.dateLabel ? `${stop.dateLabel} · ` : '';
  const pinSuffix = stop.pinCount > 0 ? ` (${stop.pinCount} điểm)` : '';
  return `${datePrefix}${stop.title}${pinSuffix}`;
}

function TimelineStopsPopover({
  stops,
  selectedNodeId,
  onSelectNode,
  onResetOverview,
  onClose,
}: {
  stops: readonly CampaignNodeStop[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onResetOverview: () => void;
  onClose: () => void;
}) {
  const isOverview = selectedNodeId === null;
  return (
    <div
      role="dialog"
      aria-label="Danh sách đầy đủ các mốc dòng thời gian"
      className="absolute bottom-full right-4 z-40 mb-2 w-full max-w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-[#B8893F]/45 bg-[#FFFBF2] shadow-xl sm:right-16"
    >
      <div className="flex items-center justify-between border-b border-[#B8893F]/25 bg-[#FAF4E6] px-3 py-2">
        <span className="text-xs font-bold uppercase tracking-wider text-[#7A1C1C]">
          Danh sách mốc ({stops.length})
        </span>
        <button
          type="button"
          aria-label="Đóng danh sách mốc"
          onClick={onClose}
          className="cursor-pointer rounded-full p-1 text-[#6E5846] hover:bg-[#F3E7CC] hover:text-[#5C191C]"
        >
          <X size={14} />
        </button>
      </div>
      <div className="border-b border-[#B8893F]/20 bg-[#FAF4E6]/50 p-1.5">
        <button
          type="button"
          onClick={() => {
            onResetOverview();
            onClose();
          }}
          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-bold transition ${
            isOverview
              ? 'bg-[#7A1C1C] text-[#FFFBF2]'
              : 'text-[#7A1C1C] hover:bg-[#F3E7CC]/80'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            <RotateCcw size={12} aria-hidden="true" />
            Hiện toàn mốc (Tất cả điểm)
          </span>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              isOverview ? 'bg-white/20 text-[#FFFBF2]' : 'bg-[#7A1C1C]/10 text-[#7A1C1C]'
            }`}
          >
            {stops.length} mốc
          </span>
        </button>
      </div>
      <ul className="m-0 max-h-72 list-none divide-y divide-[#B8893F]/15 overflow-y-auto p-1.5">
        {stops.map((stop, idx) => {
          const isSelected = stop.id === selectedNodeId;
          return (
            <li key={stop.id}>
              <button
                type="button"
                onClick={() => {
                  onSelectNode(stop.id);
                  onClose();
                }}
                className={`flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                  isSelected
                    ? 'bg-[#7A1C1C] text-[#FFFBF2]'
                    : 'text-[#3D2B1F] hover:bg-[#F3E7CC]/75'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span
                    className={`block font-mono text-[10.5px] font-bold ${
                      isSelected ? 'text-[#FFE7B3]' : 'text-[#7A1C1C]'
                    }`}
                  >
                    {idx + 1}. {stop.dateLabel || 'Mốc không ghi ngày'}
                  </span>
                  <span className="mt-0.5 block text-xs font-semibold leading-snug">
                    {stop.title}
                  </span>
                </span>
                <span
                  className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${resolvePinBadgeClass(isSelected, stop.pinCount)}`}
                >
                  {stop.pinCount} điểm
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TimelineTooltip({
  stop,
  reserveDrawerSpace,
}: {
  stop: CampaignNodeStop;
  reserveDrawerSpace: boolean;
}) {
  const rightBoundaryClass = reserveDrawerSpace
    ? 'lg:right-[412px]'
    : 'lg:right-0';

  return (
    <div
      className={`pointer-events-none absolute bottom-full left-0 right-0 z-30 mb-2 flex justify-center px-3 ${rightBoundaryClass} lg:px-4`}
    >
      <div
        role="tooltip"
        className="inline-flex max-w-[min(24rem,100%)] items-center gap-1.5 rounded-lg border border-[#B8893F]/45 bg-[#FFFBF2] px-3 py-1.5 text-[11px] text-[#4F3B2C] shadow-md"
      >
        {stop.dateLabel && (
          <>
            <span className="shrink-0 font-mono font-bold text-[#7A1C1C]">
              {stop.dateLabel}
            </span>
            <span aria-hidden="true" className="shrink-0 text-[#9A6B2F]/60">
              ·
            </span>
          </>
        )}
        <span className="min-w-0 truncate font-medium text-[#4F3B2C]">
          {stop.title}
        </span>
        {stop.pinCount > 0 && (
          <span className="shrink-0 rounded bg-[#7A1C1C]/10 px-1.5 py-0.5 text-[9.5px] font-bold text-[#7A1C1C]">
            {stop.pinCount} điểm
          </span>
        )}
      </div>
    </div>
  );
}

function TimelineNodeMarkerVisual({
  stop,
  isActive,
  isPassed,
}: {
  stop: CampaignNodeStop;
  isActive: boolean;
  isPassed: boolean;
}) {
  if (stop.pinCount >= CLUSTER_PIN_THRESHOLD) {
    const clusterHighlight = isActive
      ? 'scale-110 ring-2 ring-[#7A1C1C]/45 ring-offset-2 ring-offset-[#FFFBF2]'
      : 'group-hover:scale-110 group-focus-visible:ring-2 group-focus-visible:ring-[#7A1C1C]/40';
    return (
      <span
        className={`inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#B91C2E] text-[10px] font-bold text-white transition-transform duration-150 ${clusterHighlight}`}
      >
        {stop.pinCount}
      </span>
    );
  }

  if (isActive) {
    return (
      <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-[#7A1C1C] bg-[#FFFBF2] shadow-sm">
        <span className="h-1.5 w-1.5 rotate-45 bg-[#7A1C1C]" />
      </span>
    );
  }

  return (
    <span
      className={`inline-block rotate-45 transition-transform duration-150 group-hover:scale-125 group-focus-visible:scale-125 ${resolveDiamondClass(stop.hasMapData, isPassed)}`}
    />
  );
}

function TimelineNodeMarker({
  stop,
  leftPct,
  isActive,
  isPassed,
  yearTick,
  onSelect,
  onHover,
  onLeave,
  onFocus,
  onBlur,
}: {
  stop: CampaignNodeStop;
  leftPct: number;
  isActive: boolean;
  isPassed: boolean;
  yearTick: string;
  onSelect: () => void;
  onHover: () => void;
  onLeave: () => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onFocus={onFocus}
      onBlur={onBlur}
      aria-label={resolveMarkerAriaLabel(stop)}
      aria-current={isActive ? 'step' : undefined}
      style={{ left: `${leftPct}%` }}
      className="group absolute top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7A1C1C]/45"
    >
      <TimelineNodeMarkerVisual
        stop={stop}
        isActive={isActive}
        isPassed={isPassed}
      />
      {yearTick && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-full mt-0.5 whitespace-nowrap font-mono text-[9.5px] leading-none ${
            isActive
              ? 'font-bold text-[#7A1C1C]'
              : 'font-medium text-[#6E5846]'
          }`}
        >
          {yearTick}
        </span>
      )}
    </button>
  );
}

function TimelineStatusLabel({
  activeStop,
  activeIdx,
  stopsCount,
}: {
  activeStop: CampaignNodeStop | null;
  activeIdx: number;
  stopsCount: number;
}) {
  if (!activeStop) {
    return (
      <span className="font-medium text-[#6B4C1F]">
        Toàn cảnh · {stopsCount} mốc
      </span>
    );
  }

  return (
    <>
      <span className="font-mono font-bold text-[#7A1C1C]">
        Mốc {activeIdx + 1}/{stopsCount}
      </span>
      <span className="mx-1.5 text-[#9A6B2F]/60">·</span>
      {activeStop.dateLabel && (
        <>
          <span className="font-mono font-bold text-[#7A1C1C]">
            {activeStop.dateLabel}
          </span>
          <span className="mx-1.5 text-[#9A6B2F]/60">·</span>
        </>
      )}
      <span className="font-medium text-[#4F3B2C]">{activeStop.title}</span>
    </>
  );
}

function TimelineControlRow({
  stopsCount,
  activeStop,
  activeIdx,
  hasActiveSelection,
  isPlaying,
  playbackSpeed,
  stopsListOpen,
  onStep,
  onTogglePlay,
  onCycleSpeed,
  onShowAll,
  onToggleStopsList,
}: {
  stopsCount: number;
  activeStop: CampaignNodeStop | null;
  activeIdx: number;
  hasActiveSelection: boolean;
  isPlaying: boolean;
  playbackSpeed: PlaybackSpeed;
  stopsListOpen: boolean;
  onStep: (delta: -1 | 1) => void;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onShowAll: () => void;
  onToggleStopsList: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          aria-label="Mốc trước"
          title="Mốc trước"
          onClick={() => onStep(-1)}
          className="cursor-pointer rounded-md p-1 text-[#4F3B2C] transition hover:bg-[#F3E7CC]"
        >
          <SkipBack size={14} />
        </button>
        <button
          type="button"
          aria-label={isPlaying ? 'Dừng dòng thời gian' : 'Chạy dòng thời gian'}
          aria-pressed={isPlaying}
          onClick={onTogglePlay}
          className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold transition ${resolvePlayButtonClass(isPlaying)}`}
        >
          {isPlaying ? <Pause size={12} /> : <Play size={12} />}
          <span>{isPlaying ? 'Dừng' : 'Phát'}</span>
        </button>
        <button
          type="button"
          aria-label="Mốc tiếp theo"
          title="Mốc tiếp theo"
          onClick={() => onStep(1)}
          className="cursor-pointer rounded-md p-1 text-[#4F3B2C] transition hover:bg-[#F3E7CC]"
        >
          <SkipForward size={14} />
        </button>
        <button
          type="button"
          aria-label={`Tốc độ phát: ${playbackSpeed}x. Nhấn để đổi tốc độ`}
          title={`Đổi tốc độ (hiện tại ${playbackSpeed}x)`}
          onClick={onCycleSpeed}
          className="ml-0.5 cursor-pointer rounded-md border border-[#B8893F]/35 bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#4F3B2C] transition hover:bg-[#F3E7CC]"
        >
          {playbackSpeed}x
        </button>
      </div>

      <div className="min-w-0 flex-1 truncate px-1 text-center text-xs">
        <TimelineStatusLabel
          activeStop={activeStop}
          activeIdx={activeIdx}
          stopsCount={stopsCount}
        />
      </div>

      <div
        className={`inline-flex shrink-0 items-center overflow-hidden rounded-md border transition ${resolveToggleButtonClass(stopsListOpen)}`}
      >
        <button
          type="button"
          onClick={onToggleStopsList}
          aria-expanded={stopsListOpen}
          aria-label={`Danh sách mốc (${stopsCount})`}
          title={`Danh sách mốc (${stopsCount})`}
          className="inline-flex cursor-pointer items-center gap-1 px-2 py-0.5 text-[11px] font-semibold transition hover:bg-black/5"
        >
          <Calendar size={12} aria-hidden="true" />
          <span>
            {hasActiveSelection && activeIdx >= 0
              ? `Mốc ${activeIdx + 1}/${stopsCount}`
              : `Mốc (${stopsCount})`}
          </span>
          <ChevronDown
            size={11}
            aria-hidden="true"
            className={`transition-transform duration-150 ${stopsListOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {hasActiveSelection && (
          <button
            type="button"
            onClick={onShowAll}
            title="Quay lại Toàn cảnh (hiện toàn bộ mốc)"
            aria-label="Hiện toàn mốc"
            className={`inline-flex cursor-pointer items-center justify-center border-l px-1.5 py-1 transition ${
              stopsListOpen
                ? 'border-white/25 hover:bg-white/15'
                : 'border-[#B8893F]/35 text-[#7A1C1C] hover:bg-[#7A1C1C]/10'
            }`}
          >
            <RotateCcw size={12} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function TimelineTrack({
  stops,
  activeIdx,
  progressPct,
  onSelectNode,
  onHoverIdx,
  onFocusIdx,
}: {
  stops: readonly CampaignNodeStop[];
  activeIdx: number;
  progressPct: number;
  onSelectNode: (nodeId: string) => void;
  onHoverIdx: (idx: number | null) => void;
  onFocusIdx: (idx: number | null) => void;
}) {
  const tickLabels = buildTimelineTickLabels(stops);
  return (
    <div className="mt-1 px-4 pb-5 sm:px-5">
      <div className="relative flex h-5 items-center">
        <div className="relative h-1 w-full rounded-full bg-[#B8893F]/25">
          <div
            className="pointer-events-none absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#9A6B2F] to-[#7A1C1C] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
          {stops.map((stop, idx) => (
            <TimelineNodeMarker
              key={stop.id}
              stop={stop}
              leftPct={getStopPositionPct(idx, stops.length)}
              isActive={idx === activeIdx}
              isPassed={activeIdx >= 0 && idx <= activeIdx}
              yearTick={
                shouldShowTimelineTickLabel(
                  idx,
                  stops.length,
                  idx === activeIdx,
                  7,
                )
                  ? tickLabels[idx] ?? ''
                  : ''
              }
              onSelect={() => onSelectNode(stop.id)}
              onHover={() => onHoverIdx(idx)}
              onLeave={() => onHoverIdx(null)}
              onFocus={() => onFocusIdx(idx)}
              onBlur={() => onFocusIdx(null)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function HistoricalMapCampaignBottomBar({
  campaignTitle,
  stops,
  selectedNodeId,
  isFiltered = false,
  isPlaying,
  playbackSpeed,
  drawerOpen,
  onSelectNode,
  onResetOverview,
  onTogglePlay,
  onChangeSpeed,
}: HistoricalMapCampaignBottomBarProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const [stopsListOpen, setStopsListOpen] = useState(false);

  const handleReset = onResetOverview ?? (() => onSelectNode(null));
  const hasActiveSelection = selectedNodeId !== null || isFiltered;

  const activeIdx = selectedNodeId
    ? stops.findIndex((s) => s.id === selectedNodeId)
    : -1;
  const activeStop = activeIdx >= 0 ? stops[activeIdx] : null;
  const progressPct = getProgressPct(activeIdx, stops.length);

  const tooltipIdx = resolveTooltipIdx(hoveredIdx, focusedIdx);
  const tooltipStop =
    tooltipIdx !== null && tooltipIdx !== activeIdx
      ? stops[tooltipIdx] ?? null
      : null;

  const handleStep = (delta: -1 | 1) => {
    if (stops.length === 0) return;
    if (activeIdx < 0) {
      onSelectNode(delta > 0 ? stops[0].id : stops[stops.length - 1].id);
      return;
    }
    const nextIdx = (activeIdx + delta + stops.length) % stops.length;
    onSelectNode(stops[nextIdx].id);
  };

  const regionLabel = campaignTitle
    ? `Dòng thời gian: ${campaignTitle}`
    : 'Dòng thời gian chiến dịch';

  return (
    <div
      role="region"
      aria-label={regionLabel}
      className="pointer-events-auto relative w-full border-t border-[#B8893F]/35 bg-[#FFFBF2] px-3 py-1.5 text-[#4F3B2C]"
    >
      {stopsListOpen && (
        <TimelineStopsPopover
          stops={stops}
          selectedNodeId={selectedNodeId}
          onSelectNode={onSelectNode}
          onResetOverview={handleReset}
          onClose={() => setStopsListOpen(false)}
        />
      )}

      {!stopsListOpen && tooltipStop && (
        <TimelineTooltip
          stop={tooltipStop}
          reserveDrawerSpace={drawerOpen !== false}
        />
      )}

      <TimelineControlRow
        stopsCount={stops.length}
        activeStop={activeStop}
        activeIdx={activeIdx}
        hasActiveSelection={hasActiveSelection}
        isPlaying={isPlaying}
        playbackSpeed={playbackSpeed}
        stopsListOpen={stopsListOpen}
        onStep={handleStep}
        onTogglePlay={onTogglePlay}
        onCycleSpeed={() => onChangeSpeed(getNextPlaybackSpeed(playbackSpeed))}
        onShowAll={handleReset}
        onToggleStopsList={() => setStopsListOpen((prev) => !prev)}
      />

      <TimelineTrack
        stops={stops}
        activeIdx={activeIdx}
        progressPct={progressPct}
        onSelectNode={(nodeId) => {
          if (nodeId === selectedNodeId) {
            handleReset();
          } else {
            onSelectNode(nodeId);
          }
        }}
        onHoverIdx={setHoveredIdx}
        onFocusIdx={setFocusedIdx}
      />
    </div>
  );
}
