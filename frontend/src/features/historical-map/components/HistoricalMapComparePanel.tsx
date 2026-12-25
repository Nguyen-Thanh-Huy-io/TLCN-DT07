'use client';

import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  PanelRightClose,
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
  readonly selectorTitle: string;
  readonly labelTextClass: string;
  readonly dotClass: string;
  readonly triggerBorderClass: string;
  readonly ariaPrefix: string;
}

const SLOT_THEMES: Readonly<Record<CompareSlot, SlotThemeConfig>> = {
  [CompareSlot.A]: {
    slotLabel: 'A',
    selectorTitle: 'Mốc A (bên trái)',
    labelTextClass: 'text-[#1D4ED8]',
    dotClass: 'bg-[#1D4ED8]',
    triggerBorderClass: 'border-[#1D4ED8]/35 hover:border-[#1D4ED8]/60',
    ariaPrefix: 'mốc A',
  },
  [CompareSlot.B]: {
    slotLabel: 'B',
    selectorTitle: 'Mốc B (bên phải)',
    labelTextClass: 'text-[#7A1F24]',
    dotClass: 'bg-[#7A1F24]',
    triggerBorderClass: 'border-[#7A1F24]/35 hover:border-[#7A1F24]/60',
    ariaPrefix: 'mốc B',
  },
};

const VI_AREA_FORMATTER = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 1,
});

const UNCHANGED_AREA_LABEL = 'Diện tích không đổi';

function formatAreaKm2(areaKm2: number): string {
  return `${VI_AREA_FORMATTER.format(areaKm2)} km²`;
}

function findOptionIndex(
  options: readonly CompareTerritoryOption[],
  targetId: string,
): number {
  return options.findIndex((item) => item.id === targetId);
}

interface AreaDeltaBadgeData {
  readonly label: string;
  readonly className: string;
}

function buildAreaDeltaBadge(
  optionA: CompareTerritoryOption,
  optionB: CompareTerritoryOption,
): AreaDeltaBadgeData | null {
  const areaA = optionA.territory.areaKm2;
  const areaB = optionB.territory.areaKm2;
  if (typeof areaA !== 'number' || typeof areaB !== 'number') {
    return null;
  }
  const roundedDiff = Math.round((areaB - areaA) * 10) / 10;
  if (roundedDiff > 0) {
    return {
      label: `+${VI_AREA_FORMATTER.format(roundedDiff)} km²`,
      className: 'border-emerald-300/80 bg-emerald-50 text-emerald-800',
    };
  }
  if (roundedDiff < 0) {
    return {
      label: `-${VI_AREA_FORMATTER.format(Math.abs(roundedDiff))} km²`,
      className: 'border-rose-300/80 bg-rose-50 text-rose-800',
    };
  }
  return {
    label: UNCHANGED_AREA_LABEL,
    className: 'border-[#B8893F]/35 bg-[#F4EFE4] text-[#5F4B3B]',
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

interface CompareMilestoneSelectorProps {
  readonly slot: CompareSlot;
  readonly options: readonly CompareTerritoryOption[];
  readonly popoverItems: readonly MapOptionItem[];
  readonly selectedId: string;
  readonly onChange: (id: string) => void;
}

function CompareMilestoneSelector({
  slot,
  options,
  popoverItems,
  selectedId,
  onChange,
}: CompareMilestoneSelectorProps) {
  const theme = SLOT_THEMES[slot];
  const currentIndex = findOptionIndex(options, selectedId);
  const selectedOption = currentIndex >= 0 ? options[currentIndex] : undefined;
  const canStepPrev = currentIndex > 0;
  const canStepNext = currentIndex >= 0 && currentIndex < options.length - 1;

  const handlePrev = () => {
    if (!canStepPrev) return;
    onChange(options[currentIndex - 1].id);
  };

  const handleNext = () => {
    if (!canStepNext) return;
    onChange(options[currentIndex + 1].id);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <span
          className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ${theme.dotClass}`}
          aria-hidden="true"
        />
        <span className={`text-xs font-bold uppercase tracking-wide ${theme.labelTextClass}`}>
          {theme.selectorTitle}
        </span>
      </div>

      <div className="flex items-stretch gap-1.5">
        <button
          type="button"
          onClick={handlePrev}
          disabled={!canStepPrev}
          aria-label={`Lùi ${theme.ariaPrefix}`}
          className="inline-flex w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#B8893F]/35 bg-white text-[#5C191C] transition-colors hover:bg-[#F3E7CC] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>

        <div className="min-w-0 flex-1 [&>div]:block [&>div]:w-full [&>div>[role=button]]:flex [&>div>[role=button]]:w-full">
          <MapOptionPopover
            items={popoverItems}
            selectedValue={selectedId}
            onSelect={onChange}
            ariaLabel={`Chọn ${theme.ariaPrefix}`}
            searchPlaceholder="Tìm mốc lịch sử..."
            panelClassName="w-full min-w-[230px] max-w-[340px]"
            trigger={
              <span
                className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-2.5 py-2 text-left transition-colors ${theme.triggerBorderClass}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block whitespace-normal break-words text-xs font-semibold leading-snug text-[#4F3B2C]">
                    {selectedOption ? selectedOption.label : 'Chọn mốc'}
                  </span>
                  {selectedOption?.dateLabel ? (
                    <span className="mt-0.5 block text-[11px] font-medium text-[#7A5B36]">
                      {selectedOption.dateLabel}
                    </span>
                  ) : null}
                </span>
                <ChevronDown size={14} className="shrink-0 text-[#7A5B36]" aria-hidden="true" />
              </span>
            }
          />
        </div>

        <button
          type="button"
          onClick={handleNext}
          disabled={!canStepNext}
          aria-label={`Tiến ${theme.ariaPrefix}`}
          className="inline-flex w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[#B8893F]/35 bg-white text-[#5C191C] transition-colors hover:bg-[#F3E7CC] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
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
    <div className="min-w-0 flex-1 space-y-1.5">
      <p className={`m-0 text-[11px] font-bold uppercase tracking-wide ${theme.labelTextClass}`}>
        {theme.slotLabel} · {option.dateLabel}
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
          <span className="font-semibold text-[#6B4C1F]">Trung tâm:</span> {adminCenter}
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
  const deltaBadge = buildAreaDeltaBadge(optionA, optionB);
  const changeNote = resolveChangeNote(optionA, optionB);

  return (
    <div className="space-y-3 rounded-xl border border-[#B8893F]/30 bg-white/85 p-3.5 shadow-sm">
      <div className="flex items-start gap-2.5">
        <CompareMetricColumn slot={CompareSlot.A} option={optionA} />
        <div className="flex shrink-0 items-center pt-5 text-[#9C7A4C]">
          <ArrowRight size={16} aria-hidden="true" />
        </div>
        <CompareMetricColumn slot={CompareSlot.B} option={optionB} />
      </div>

      {deltaBadge ? (
        <div className="flex flex-wrap items-center gap-2 border-t border-[#B8893F]/20 pt-2.5">
          <span className="text-[11px] font-semibold text-[#6B4C1F]">Chênh lệch diện tích:</span>
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${deltaBadge.className}`}
          >
            {deltaBadge.label}
          </span>
        </div>
      ) : null}

      {changeNote ? (
        <div className="border-t border-[#B8893F]/20 pt-2.5 text-xs leading-relaxed text-[#4F3B2C]">
          <span className="font-semibold text-[#6B4C1F]">Biến động địa giới: </span>
          {changeNote}
        </div>
      ) : null}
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
            Quay lại bản đồ
          </button>

          {onClosePanel ? (
            <button
              type="button"
              onClick={onClosePanel}
              aria-label="Thu gọn bảng so sánh"
              title="Thu gọn bảng so sánh"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-[#B8893F]/30 bg-white text-[#6B4C1F] transition-colors hover:bg-[#F3E7CC]"
            >
              <PanelRightClose size={15} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div>
          <h2 className="m-0 font-serif text-base font-bold text-[#5C191C]">
            So sánh hai mốc
          </h2>
          <p className="m-0 mt-0.5 text-xs leading-snug text-[#6F5744]">
            Kéo thanh chia giữa bản đồ: trái = mốc A, phải = mốc B
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {options.length === 0 ? (
          <div className="rounded-xl border border-[#B8893F]/25 bg-white/80 px-4 py-6 text-center text-xs text-[#6F5744]">
            Chưa có mốc địa giới nào để so sánh.
          </div>
        ) : (
          <>
            <CompareMilestoneSelector
              slot={CompareSlot.A}
              options={options}
              popoverItems={popoverItems}
              selectedId={nodeAId}
              onChange={onChangeNodeA}
            />

            <CompareMilestoneSelector
              slot={CompareSlot.B}
              options={options}
              popoverItems={popoverItems}
              selectedId={nodeBId}
              onChange={onChangeNodeB}
            />

            <button
              type="button"
              onClick={onSwap}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#B8893F]/45 bg-[#F8F0DE] px-3 py-2 text-xs font-bold text-[#5C191C] transition-colors hover:bg-[#EFE0BF]"
            >
              <ArrowLeftRight size={14} aria-hidden="true" />
              Đổi chỗ A – B
            </button>

            {optionA && optionB ? (
              <CompareMetricsCard optionA={optionA} optionB={optionB} />
            ) : (
              <div className="rounded-xl border border-[#B8893F]/25 bg-white/80 px-4 py-5 text-center text-xs text-[#6F5744]">
                Hãy chọn đầy đủ cả hai mốc A và B để xem đối chiếu số liệu.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
