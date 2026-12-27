'use client';

import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  MapPin,
  PanelRightClose,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { PublicHistoricalMapTerritory } from '@/services/public/public-content.service';
import {
  MapOptionPopover,
  type MapOptionItem,
} from './MapOptionPopover';

export interface CompareTerritoryOption {
  readonly id: string;
  readonly label: string;
  readonly dateLabel: string;
  readonly territory: PublicHistoricalMapTerritory;
}

export interface HistoricalMapComparePanelProps {
  readonly options: readonly CompareTerritoryOption[];
  readonly nodeAId: string;
  readonly nodeBId: string;
  readonly onChangeNodeA: (id: string) => void;
  readonly onChangeNodeB: (id: string) => void;
  readonly onSwap: () => void;
  readonly onBack: () => void;
  readonly onClosePanel?: () => void;
}

enum CompareSlot {
  A = 'A',
  B = 'B',
}

interface SlotThemeConfig {
  readonly slotLabel: string;
  readonly sideLabel: string;
  readonly popoverAlign: 'left' | 'right';
  readonly labelTextClass: string;
  readonly dotClass: string;
  readonly triggerBorderClass: string;
  readonly ariaPrefix: string;
}

const SLOT_THEMES: Readonly<Record<CompareSlot, SlotThemeConfig>> = {
  [CompareSlot.A]: {
    slotLabel: 'A',
    sideLabel: 'Trái',
    popoverAlign: 'left',
    labelTextClass: 'text-[#1D4ED8]',
    dotClass: 'bg-[#1D4ED8]',
    triggerBorderClass: 'border-[#1D4ED8]/40 hover:border-[#1D4ED8]/70',
    ariaPrefix: 'mốc A',
  },
  [CompareSlot.B]: {
    slotLabel: 'B',
    sideLabel: 'Phải',
    popoverAlign: 'right',
    labelTextClass: 'text-[#7A1F24]',
    dotClass: 'bg-[#7A1F24]',
    triggerBorderClass: 'border-[#7A1F24]/40 hover:border-[#7A1F24]/70',
    ariaPrefix: 'mốc B',
  },
};

const COMPARE_COPY = {
  BACK_LABEL: 'Quay lại bản đồ',
  CLOSE_ARIA: 'Thu gọn bảng so sánh',
  TITLE: 'So sánh hai mốc',
  SUBTITLE: 'Chọn mốc A/B rồi kéo thanh giữa bản đồ để đối chiếu.',
  SWAP_SHORT: 'A↔B',
  SWAP_ARIA: 'Đổi chỗ mốc A và mốc B',
  SWAP_TITLE: 'Đảo chiều A ↔ B',
  SELECT_PLACEHOLDER: 'Chọn mốc',
  SEARCH_PLACEHOLDER: 'Tìm mốc lịch sử...',
  EMPTY_OPTIONS: 'Chưa có mốc địa giới nào để so sánh.',
  INCOMPLETE_SELECTION: 'Hãy chọn đầy đủ cả hai mốc A và B để xem đối chiếu số liệu.',
  DELTA_TITLE: 'Chênh lệch diện tích',
  DELTA_UNCHANGED: 'Không đổi (0 km²)',
  DELTA_UNAVAILABLE: 'Chưa có đủ dữ liệu diện tích cho hai mốc.',
  CHANGE_NOTE_TITLE: 'Biến động địa giới',
  ADMIN_CENTER_PREFIX: 'Trung tâm:',
} as const;

const VI_AREA_FORMATTER = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 1,
});

function formatAreaKm2(areaKm2: number): string {
  return `${VI_AREA_FORMATTER.format(areaKm2)} km²`;
}

enum AreaDeltaDirection {
  INCREASE = 'INCREASE',
  DECREASE = 'DECREASE',
  UNCHANGED = 'UNCHANGED',
}

interface AreaDeltaSummary {
  readonly direction: AreaDeltaDirection;
  readonly label: string;
  readonly percentLabel: string | null;
  readonly rangeLabel: string;
  readonly containerClass: string;
  readonly valueClass: string;
  readonly badgeClass: string;
}

function buildAreaDeltaSummary(
  optionA: CompareTerritoryOption,
  optionB: CompareTerritoryOption,
): AreaDeltaSummary | null {
  const areaA = optionA.territory.areaKm2;
  const areaB = optionB.territory.areaKm2;
  if (typeof areaA !== 'number' || typeof areaB !== 'number') {
    return null;
  }

  const roundedDiff = Math.round((areaB - areaA) * 10) / 10;
  const percentLabel =
    areaA > 0
      ? `${roundedDiff > 0 ? '+' : ''}${VI_AREA_FORMATTER.format((roundedDiff / areaA) * 100)}%`
      : null;
  const rangeLabel = `${formatAreaKm2(areaA)} → ${formatAreaKm2(areaB)}`;

  if (roundedDiff > 0) {
    return {
      direction: AreaDeltaDirection.INCREASE,
      label: `+${VI_AREA_FORMATTER.format(roundedDiff)} km²`,
      percentLabel,
      rangeLabel,
      containerClass: 'border-emerald-300/80 bg-emerald-50/75',
      valueClass: 'text-emerald-800',
      badgeClass: 'border-emerald-300 bg-white/90 text-emerald-800',
    };
  }
  if (roundedDiff < 0) {
    return {
      direction: AreaDeltaDirection.DECREASE,
      label: `-${VI_AREA_FORMATTER.format(Math.abs(roundedDiff))} km²`,
      percentLabel,
      rangeLabel,
      containerClass: 'border-rose-300/80 bg-rose-50/75',
      valueClass: 'text-rose-800',
      badgeClass: 'border-rose-300 bg-white/90 text-rose-800',
    };
  }
  return {
    direction: AreaDeltaDirection.UNCHANGED,
    label: COMPARE_COPY.DELTA_UNCHANGED,
    percentLabel: null,
    rangeLabel,
    containerClass: 'border-[#B8893F]/35 bg-[#F7F1E3]',
    valueClass: 'text-[#5C191C]',
    badgeClass: 'border-[#B8893F]/35 bg-white/90 text-[#6B4C1F]',
  };
}

function resolveChangeNote(
  optionA: CompareTerritoryOption,
  optionB: CompareTerritoryOption,
): string | null {
  const noteB = optionB.territory.changeNote?.trim();
  if (noteB) return noteB;
  const noteA = optionA.territory.changeNote?.trim();
  return noteA || null;
}

interface CompareMilestoneDropdownProps {
  readonly slot: CompareSlot;
  readonly selectedOption: CompareTerritoryOption | null;
  readonly popoverItems: readonly MapOptionItem[];
  readonly selectedId: string;
  readonly onChange: (id: string) => void;
}

function CompareMilestoneDropdown({
  slot,
  selectedOption,
  popoverItems,
  selectedId,
  onChange,
}: CompareMilestoneDropdownProps) {
  const theme = SLOT_THEMES[slot];

  return (
    <div className="min-w-0 flex-1 [&>div]:block [&>div]:w-full [&>div>[role=button]]:flex [&>div>[role=button]]:w-full">
      <MapOptionPopover
        items={popoverItems}
        selectedValue={selectedId}
        onSelect={onChange}
        align={theme.popoverAlign}
        ariaLabel={`Chọn ${theme.ariaPrefix}`}
        searchPlaceholder={COMPARE_COPY.SEARCH_PLACEHOLDER}
        panelClassName="w-[min(280px,calc(100vw-3rem))]"
        trigger={
          <span
            className={`flex w-full min-w-0 items-center justify-between gap-1.5 rounded-xl border bg-white px-2.5 py-2 text-left shadow-xs transition-colors ${theme.triggerBorderClass}`}
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1">
                <span
                  className={`inline-block h-2 w-2 shrink-0 rounded-full ${theme.dotClass}`}
                  aria-hidden="true"
                />
                <span
                  className={`truncate text-[10px] font-bold uppercase tracking-wide ${theme.labelTextClass}`}
                >
                  {theme.slotLabel} · {theme.sideLabel}
                  {selectedOption?.dateLabel ? ` (${selectedOption.dateLabel})` : ''}
                </span>
              </span>
              <span className="mt-0.5 block truncate text-xs font-semibold leading-snug text-[#4F3B2C]">
                {selectedOption ? selectedOption.label : COMPARE_COPY.SELECT_PLACEHOLDER}
              </span>
            </span>
            <ChevronDown size={13} className="shrink-0 text-[#7A5B36]" aria-hidden="true" />
          </span>
        }
      />
    </div>
  );
}

function CompareSelectorBar({
  optionA,
  optionB,
  popoverItems,
  nodeAId,
  nodeBId,
  onChangeNodeA,
  onChangeNodeB,
  onSwap,
}: {
  readonly optionA: CompareTerritoryOption | null;
  readonly optionB: CompareTerritoryOption | null;
  readonly popoverItems: readonly MapOptionItem[];
  readonly nodeAId: string;
  readonly nodeBId: string;
  readonly onChangeNodeA: (id: string) => void;
  readonly onChangeNodeB: (id: string) => void;
  readonly onSwap: () => void;
}) {
  return (
    <div className="flex items-stretch gap-1.5">
      <CompareMilestoneDropdown
        slot={CompareSlot.A}
        selectedOption={optionA}
        popoverItems={popoverItems}
        selectedId={nodeAId}
        onChange={onChangeNodeA}
      />

      <button
        type="button"
        onClick={onSwap}
        aria-label={COMPARE_COPY.SWAP_ARIA}
        title={COMPARE_COPY.SWAP_TITLE}
        className="flex shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-[#B8893F]/45 bg-[#F8F0DE] px-2 text-[#5C191C] shadow-xs transition-colors hover:bg-[#EFE0BF]"
      >
        <ArrowLeftRight size={13} aria-hidden="true" />
        <span className="text-[9px] font-bold leading-none tracking-tight">
          {COMPARE_COPY.SWAP_SHORT}
        </span>
      </button>

      <CompareMilestoneDropdown
        slot={CompareSlot.B}
        selectedOption={optionB}
        popoverItems={popoverItems}
        selectedId={nodeBId}
        onChange={onChangeNodeB}
      />
    </div>
  );
}

function AreaDeltaIcon({ direction }: { readonly direction: AreaDeltaDirection }) {
  if (direction === AreaDeltaDirection.INCREASE) {
    return <TrendingUp size={15} className="shrink-0 text-emerald-700" aria-hidden="true" />;
  }
  if (direction === AreaDeltaDirection.DECREASE) {
    return <TrendingDown size={15} className="shrink-0 text-rose-700" aria-hidden="true" />;
  }
  return <ArrowLeftRight size={14} className="shrink-0 text-[#7A5B36]" aria-hidden="true" />;
}

function CompareDeltaHighlightCard({
  optionA,
  optionB,
}: {
  readonly optionA: CompareTerritoryOption;
  readonly optionB: CompareTerritoryOption;
}) {
  const deltaSummary = buildAreaDeltaSummary(optionA, optionB);
  const changeNote = resolveChangeNote(optionA, optionB);

  return (
    <section
      aria-label={`${COMPARE_COPY.DELTA_TITLE} và ${COMPARE_COPY.CHANGE_NOTE_TITLE}`}
      className={`space-y-2.5 rounded-xl border p-3.5 shadow-sm ${
        deltaSummary ? deltaSummary.containerClass : 'border-[#B8893F]/35 bg-[#F8F0DE]/70'
      }`}
    >
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B4C1F]">
            {COMPARE_COPY.DELTA_TITLE}
          </span>
          {deltaSummary?.percentLabel ? (
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold ${deltaSummary.badgeClass}`}
            >
              {deltaSummary.percentLabel}
            </span>
          ) : null}
        </div>

        {deltaSummary ? (
          <>
            <div className="flex items-center gap-2">
              <AreaDeltaIcon direction={deltaSummary.direction} />
              <p className={`m-0 font-mono text-lg font-extrabold leading-tight ${deltaSummary.valueClass}`}>
                {deltaSummary.label}
              </p>
            </div>
            <p className="m-0 font-mono text-[11px] font-medium text-[#5F4B3B]">
              {deltaSummary.rangeLabel}
            </p>
          </>
        ) : (
          <p className="m-0 text-xs text-[#6F5744]">{COMPARE_COPY.DELTA_UNAVAILABLE}</p>
        )}
      </div>

      {changeNote ? (
        <div className="rounded-lg border border-[#B8893F]/25 bg-white/85 px-3 py-2 text-xs leading-relaxed text-[#4F3B2C]">
          <p className="m-0 flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-wide text-[#7A1F24]">
            <MapPin size={12} aria-hidden="true" />
            {COMPARE_COPY.CHANGE_NOTE_TITLE}
          </p>
          <p className="m-0 mt-1">{changeNote}</p>
        </div>
      ) : null}
    </section>
  );
}

function CompareMetricColumn({
  slot,
  option,
}: {
  readonly slot: CompareSlot;
  readonly option: CompareTerritoryOption;
}) {
  const theme = SLOT_THEMES[slot];
  const { territory } = option;
  const adminCenter = territory.adminCenter?.trim() || null;

  return (
    <div className="min-w-0 flex-1 space-y-1">
      <p className={`m-0 text-[10.5px] font-bold uppercase tracking-wide ${theme.labelTextClass}`}>
        {theme.slotLabel}
        {option.dateLabel ? ` · ${option.dateLabel}` : ''}
      </p>
      <p className="m-0 whitespace-normal break-words font-serif text-sm font-bold leading-snug text-[#4F3B2C]">
        {territory.name}
      </p>
      {typeof territory.areaKm2 === 'number' ? (
        <p className="m-0 font-mono text-xs font-semibold text-[#5C191C]">
          {formatAreaKm2(territory.areaKm2)}
        </p>
      ) : null}
      {adminCenter ? (
        <p className="m-0 text-[11px] leading-snug text-[#6F5744]">
          <span className="font-semibold text-[#6B4C1F]">{COMPARE_COPY.ADMIN_CENTER_PREFIX}</span>{' '}
          {adminCenter}
        </p>
      ) : null}
    </div>
  );
}

function CompareMetricsCard({
  optionA,
  optionB,
}: {
  readonly optionA: CompareTerritoryOption;
  readonly optionB: CompareTerritoryOption;
}) {
  return (
    <div className="rounded-xl border border-[#B8893F]/30 bg-white/85 p-3 shadow-xs">
      <div className="flex items-start gap-2.5">
        <CompareMetricColumn slot={CompareSlot.A} option={optionA} />
        <div className="flex shrink-0 items-center pt-5 text-[#9C7A4C]">
          <ArrowRight size={15} aria-hidden="true" />
        </div>
        <CompareMetricColumn slot={CompareSlot.B} option={optionB} />
      </div>
    </div>
  );
}

export function HistoricalMapComparePanel({
  options,
  nodeAId,
  nodeBId,
  onChangeNodeA,
  onChangeNodeB,
  onSwap,
  onBack,
  onClosePanel,
}: HistoricalMapComparePanelProps) {
  const popoverItems = useMemo<readonly MapOptionItem[]>(
    () =>
      options.map((opt) => ({
        value: opt.id,
        label: opt.label,
        subtitle: opt.dateLabel,
      })),
    [options],
  );

  const optionA = useMemo(
    () => options.find((opt) => opt.id === nodeAId) ?? null,
    [options, nodeAId],
  );
  const optionB = useMemo(
    () => options.find((opt) => opt.id === nodeBId) ?? null,
    [options, nodeBId],
  );

  return (
    <div className="flex h-full flex-col bg-[#FFFBF2] text-[#4F3B2C]">
      <div className="space-y-2 border-b border-[#B8893F]/25 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#B8893F]/35 bg-white px-2.5 py-1 text-xs font-semibold text-[#5C191C] transition-colors hover:bg-[#F3E7CC]"
          >
            <ArrowLeft size={13} aria-hidden="true" />
            {COMPARE_COPY.BACK_LABEL}
          </button>

          {onClosePanel ? (
            <button
              type="button"
              onClick={onClosePanel}
              aria-label={COMPARE_COPY.CLOSE_ARIA}
              title={COMPARE_COPY.CLOSE_ARIA}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#B8893F]/30 bg-white text-[#6B4C1F] transition-colors hover:bg-[#F3E7CC]"
            >
              <PanelRightClose size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div>
          <h2 className="m-0 font-serif text-base font-bold text-[#5C191C]">
            {COMPARE_COPY.TITLE}
          </h2>
          <p className="m-0 mt-0.5 text-xs leading-snug text-[#6F5744]">
            {COMPARE_COPY.SUBTITLE}
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
        {options.length === 0 ? (
          <div className="rounded-xl border border-[#B8893F]/25 bg-white/80 px-4 py-6 text-center text-xs text-[#6F5744]">
            {COMPARE_COPY.EMPTY_OPTIONS}
          </div>
        ) : (
          <>
            <CompareSelectorBar
              optionA={optionA}
              optionB={optionB}
              popoverItems={popoverItems}
              nodeAId={nodeAId}
              nodeBId={nodeBId}
              onChangeNodeA={onChangeNodeA}
              onChangeNodeB={onChangeNodeB}
              onSwap={onSwap}
            />

            {optionA && optionB ? (
              <>
                <CompareDeltaHighlightCard optionA={optionA} optionB={optionB} />
                <CompareMetricsCard optionA={optionA} optionB={optionB} />
              </>
            ) : (
              <div className="rounded-xl border border-[#B8893F]/25 bg-white/80 px-4 py-5 text-center text-xs text-[#6F5744]">
                {COMPARE_COPY.INCOMPLETE_SELECTION}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
