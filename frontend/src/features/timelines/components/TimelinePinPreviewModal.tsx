'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  X,
} from 'lucide-react';
import { formatCoordinatesLabel } from '@/features/lessons/utils/antique-map.strategy';
import {
  TIMELINE_MAP_PIN_PRECISION,
  TimelineMapPinKind,
  type TimelineMapPinItem,
  type TimelineMapPinMetadata,
} from '@/services/entities/topic.service';
import type { ContentStatusValue } from '@/services/entities/article.service';
import { ContentStatus, KeyboardKey } from '@/constants/enums';
import {
  PIN_PRECISION_LABELS,
  resolvePinDisplayEmoji,
} from './TimelinePinFormCard';
import {
  getSafeExternalUrl,
  resolvePinDisplayTime,
} from '../utils/timeline-map-pins.util';

export interface PreviewPinData {
  readonly id: string;
  readonly title: string;
  readonly pinKind: TimelineMapPinKind;
  readonly dateLabel: string | null;
  readonly summary: string | null;
  readonly isPublished: boolean;
  readonly metadata: TimelineMapPinMetadata;
  readonly latitude: number;
  readonly longitude: number;
}

function formatPinPreviewDate(
  pin: Pick<TimelineMapPinItem, 'metadata'>,
): string | null {
  return resolvePinDisplayTime(pin);
}

export function toPreviewPinData(pin: TimelineMapPinItem): PreviewPinData {
  return {
    id: pin.id,
    title: pin.title,
    pinKind: pin.pinKind,
    dateLabel: formatPinPreviewDate(pin),
    summary: pin.summary?.trim() || null,
    isPublished: pin.isPublished,
    metadata: pin.metadata ?? {},
    latitude: pin.latitude,
    longitude: pin.longitude,
  };
}

function PinPreviewSourceBlock({
  sourceText,
  sourceUrl,
}: {
  sourceText?: string | null;
  sourceUrl?: string | null;
}) {
  const citation = sourceText?.trim();
  const safeUrl = getSafeExternalUrl(sourceUrl);
  if (!citation && !safeUrl) {
    return (
      <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
        Chưa có trích dẫn nguồn sử liệu cho địa điểm này.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
      <div className="mb-0.5 flex items-center gap-1 font-bold text-slate-600">
        <BookOpen size={12} className="text-[#7A1F24]" />
        <span>Nguồn sử liệu</span>
      </div>
      {citation && <p className="m-0 leading-relaxed text-slate-800">{citation}</p>}
      {safeUrl && (
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex items-center gap-1 font-semibold text-[#7A1F24] hover:underline"
        >
          Xem nguồn tham khảo <ExternalLink size={11} />
        </a>
      )}
    </div>
  );
}

function PinPreviewCard({
  pin,
  timelineStatus,
}: {
  pin: PreviewPinData;
  timelineStatus?: ContentStatusValue;
}) {
  const precision =
    pin.metadata.precision === TIMELINE_MAP_PIN_PRECISION.APPROXIMATE
      ? TIMELINE_MAP_PIN_PRECISION.APPROXIMATE
      : TIMELINE_MAP_PIN_PRECISION.EXACT;
  const isDraftContext = timelineStatus === ContentStatus.DRAFT || !pin.isPublished;
  const roleLabel = pin.metadata.roleLabel?.trim() || null;

  return (
    <article className="space-y-3 rounded-xl border border-[#B8893F]/40 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#B8893F]/40 bg-[#FFFBF2] text-xl"
          >
            {resolvePinDisplayEmoji(pin.metadata.emoji, pin.pinKind)}
          </span>
          <div>
            <h4 className="m-0 text-base font-bold leading-snug text-slate-900">{pin.title}</h4>
            {(roleLabel || pin.dateLabel) && (
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                {roleLabel && (
                  <span className="font-medium text-[#7A1F24]">{roleLabel}</span>
                )}
                {roleLabel && pin.dateLabel && <span aria-hidden="true">·</span>}
                {pin.dateLabel && (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                    <Clock size={11} />
                    {pin.dateLabel}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
              precision === TIMELINE_MAP_PIN_PRECISION.APPROXIMATE
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {PIN_PRECISION_LABELS[precision]}
          </span>
          {isDraftContext && (
            <span className="inline-flex items-center rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-600">
              Bản nháp
            </span>
          )}
        </div>
      </div>

      {pin.summary ? (
        <p className="m-0 text-sm leading-relaxed text-slate-700">{pin.summary}</p>
      ) : (
        <p className="m-0 text-xs italic text-slate-400">Chưa có mô tả ngắn cho địa điểm này.</p>
      )}

      <PinPreviewSourceBlock
        sourceText={pin.metadata.sourceText}
        sourceUrl={pin.metadata.sourceUrl}
      />

      <div className="flex items-center justify-between border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-500">
        <span>Tọa độ hiển thị</span>
        <span>{formatCoordinatesLabel(pin.latitude, pin.longitude)}</span>
      </div>
    </article>
  );
}

export function PinPreviewModal({
  open,
  pins,
  initialPinId,
  timelineStatus,
  onClose,
}: {
  open: boolean;
  pins: readonly PreviewPinData[];
  initialPinId: string | null;
  timelineStatus?: ContentStatusValue;
  onClose: () => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const foundIdx = initialPinId ? pins.findIndex((p) => p.id === initialPinId) : 0;
    const nextIdx = foundIdx >= 0 ? foundIdx : 0;
    void Promise.resolve().then(() => setActiveIndex(nextIdx));
  }, [open, initialPinId, pins]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const safeIndex = pins.length > 0 ? Math.min(activeIndex, pins.length - 1) : 0;
  const activePin = pins[safeIndex] ?? null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem trước thẻ địa điểm học tập"
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg space-y-3 rounded-2xl border border-[#B8893F]/45 bg-[#FAF6EE] p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="m-0 flex items-center gap-1.5 text-sm font-bold text-[#5C191C]">
              <Eye size={15} className="text-[#7A1F24]" />
              Xem trước hiển thị người học
            </h3>
            <p className="m-0 text-[11px] text-slate-600">
              Hiển thị trực tiếp cả khi dòng thời gian đang ở trạng thái Nháp
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem trước"
            className="cursor-pointer rounded-full p-1.5 text-slate-500 hover:bg-white hover:text-slate-800"
          >
            <X size={16} />
          </button>
        </div>

        {activePin ? (
          <>
            <PinPreviewCard pin={activePin} timelineStatus={timelineStatus} />
            {pins.length > 1 && (
              <div className="flex items-center justify-between gap-2 pt-0.5 text-xs text-slate-600">
                <button
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                  className="secondary-button !h-7 !px-2.5 !text-xs inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <ChevronLeft size={13} /> Trước
                </button>
                <span className="font-semibold">
                  Địa điểm {safeIndex + 1} / {pins.length}
                </span>
                <button
                  type="button"
                  disabled={safeIndex >= pins.length - 1}
                  onClick={() => setActiveIndex((i) => Math.min(pins.length - 1, i + 1))}
                  className="secondary-button !h-7 !px-2.5 !text-xs inline-flex items-center gap-1 disabled:opacity-40"
                >
                  Tiếp <ChevronRight size={13} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
            Chưa có địa điểm nào để xem trước. Hãy chấm ít nhất 1 ghim trên bản đồ.
          </div>
        )}
      </div>
    </div>
  );
}
