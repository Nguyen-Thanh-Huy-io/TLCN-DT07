'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { ContentStatus, KeyboardKey } from '@/constants/enums';
import {
  ARCHIVED_PATH_BADGE_LABEL,
  isPathOrTrackArchived,
} from '../facades/usePublicCurriculumFacade';
import type { CurriculumTrackGroup } from '../utils/curriculum-track.util';

function isTrackArchived(track: CurriculumTrackGroup): boolean {
  return (
    track.paths.length > 0 &&
    (track.paths[0]?.track?.status === ContentStatus.ARCHIVED ||
      track.paths.every((p) => isPathOrTrackArchived(p)))
  );
}

const SCROLL_STEP_PX = 320;

function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLocaleLowerCase('vi');
}

/** Tách nhãn nhóm & tên rút gọn cho thẻ chương trình (VD: "Tiến trình Lịch sử Việt Nam: Từ Dựng nước..." -> "Lịch sử Việt Nam" + "Từ Dựng nước..."). */
function parseTrackDisplay(title: string): { groupLabel: string; shortTitle: string } {
  const colonIdx = title.indexOf(':');
  if (colonIdx > 0 && colonIdx < title.length - 2) {
    const prefix = title.slice(0, colonIdx).replace(/^Tiến trình\s+/i, '').trim();
    const rest = title.slice(colonIdx + 1).trim();
    return {
      groupLabel: prefix || 'Lộ trình học',
      shortTitle: rest || title,
    };
  }
  const lower = title.toLocaleLowerCase('vi');
  if (lower.includes('việt nam')) {
    return { groupLabel: 'Lịch sử Việt Nam', shortTitle: title };
  }
  if (lower.includes('thế giới')) {
    return { groupLabel: 'Lịch sử Thế giới', shortTitle: title };
  }
  return { groupLabel: 'Chương trình học', shortTitle: title };
}

function TrackProgramCard({
  track,
  isSelected,
  onSelect,
  cardRef,
  compactWidth = false,
}: {
  readonly track: CurriculumTrackGroup;
  readonly isSelected: boolean;
  readonly onSelect: () => void;
  readonly cardRef?: React.Ref<HTMLButtonElement>;
  readonly compactWidth?: boolean;
}) {
  const { groupLabel, shortTitle } = parseTrackDisplay(track.title);
  const progress = Math.min(100, Math.max(0, track.progressPercent));

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      title={track.title}
      className={`group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-all duration-150 focus-visible:ring-2 focus-visible:ring-[#7A1F24] focus-visible:ring-offset-2 focus-visible:outline-none ${
        compactWidth ? 'min-h-[118px] w-[235px] shrink-0 sm:w-[250px]' : 'min-h-[118px] w-full'
      } ${
        isSelected
          ? 'border-[#C8A253] bg-gradient-to-br from-[#63151B] to-[#4A0E13] text-[#FFF8EC] shadow-[0_8px_22px_rgba(99,21,27,0.24)] ring-1 ring-[#C8A253]/50'
          : 'border-[#E4D8C1] bg-white text-[#2D1A10] hover:border-[#C8A253] hover:bg-[#FFFDF8] hover:shadow-sm'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-1.5">
          <p
            className={`truncate text-[11px] font-semibold ${
              isSelected ? 'text-[#E7C77E]' : 'text-[#7A6855]'
            }`}
          >
            {groupLabel}
          </p>
          {isTrackArchived(track) && (
            <span className="shrink-0 rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800 whitespace-nowrap">
              {ARCHIVED_PATH_BADGE_LABEL}
            </span>
          )}
        </div>
        <h3
          className={`mt-1 line-clamp-2 font-[family-name:var(--font-heading)] text-[14.5px] leading-snug font-bold ${
            isSelected ? 'text-[#FFF8EC]' : 'text-[#2D1A10] group-hover:text-[#7A1F24]'
          }`}
        >
          {shortTitle}
        </h3>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11.5px] tabular-nums">
        <span className={isSelected ? 'text-[#F5DEC0]' : 'text-[#6E5D4C]'}>
          {track.totalStages} chặng · {track.completedLessons}/{track.totalLessons} bài
        </span>
        {progress > 0 && (
          <span
            className={`font-bold ${isSelected ? 'text-[#E7C77E]' : 'text-[#7A1F24]'}`}
          >
            {progress}%
          </span>
        )}
      </div>

      {/* Thanh tiến độ mảnh chạy sát mép dưới thẻ */}
      <span
        aria-hidden="true"
        className={`absolute right-0 bottom-0 left-0 h-[3px] ${
          isSelected ? 'bg-white/15' : 'bg-[#EFE6D4]'
        }`}
      >
        <span
          className={`block h-full transition-all ${
            isSelected ? 'bg-[#E7C77E]' : 'bg-[#7A1F24]'
          }`}
          style={{ width: `${progress}%` }}
        />
      </span>
    </button>
  );
}

function AllTracksModal({
  open,
  tracks,
  activeTrackId,
  onSelectTrack,
  onClose,
}: {
  readonly open: boolean;
  readonly tracks: CurriculumTrackGroup[];
  readonly activeTrackId: string | null;
  readonly onSelectTrack: (trackId: string) => void;
  readonly onClose: () => void;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return tracks;
    return tracks.filter((t) =>
      normalizeText(`${t.title} ${t.description}`).includes(q),
    );
  }, [tracks, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="all-tracks-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#DFD1B8] bg-[#FAF5EA] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-3">
          <h2
            id="all-tracks-modal-title"
            className="font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#2D1A10]"
          >
            Tất cả chương trình ({tracks.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1 rounded-xl border border-[#DFD1B8] bg-white px-3.5 py-1.5 text-xs font-bold text-[#2D1A10] transition hover:border-[#B8893F] hover:bg-[#FFFBF0]"
          >
            <span>Đóng</span>
          </button>
        </div>

        <div className="px-6 pb-4">
          <div className="relative flex items-center">
            <Search
              size={15}
              className="pointer-events-none absolute left-3.5 text-[#7A6855]"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm chương trình..."
              aria-label="Tìm chương trình học"
              autoFocus
              className="min-h-[44px] w-full rounded-xl border-2 border-[#C8A253]/70 bg-white py-2 pr-10 pl-10 text-sm text-[#2D1A10] placeholder:text-[#7A6855] focus:border-[#7A1F24] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa"
                className="absolute right-2.5 cursor-pointer rounded-full p-1 text-[#7A6855] hover:bg-[#F3E9D4]"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6E5D4C]">
              Không tìm thấy chương trình nào khớp &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((track) => (
                <TrackProgramCard
                  key={track.id}
                  track={track}
                  isSelected={track.id === activeTrackId}
                  onSelect={() => {
                    onSelectTrack(track.id);
                    setQuery('');
                    onClose();
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface CurriculumTrackCarouselSelectorProps {
  readonly tracks: CurriculumTrackGroup[];
  readonly activeTrackId: string | null;
  readonly onSelectTrack: (trackId: string) => void;
}

/**
 * Bộ chọn chương trình học cố định 1 hàng cuộn ngang + thanh "Đang học" + modal "Xem tất cả (N)" có tìm kiếm.
 */
export function CurriculumTrackCarouselSelector({
  tracks,
  activeTrackId,
  onSelectTrack,
}: CurriculumTrackCarouselSelectorProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const activeCardRef = useRef<HTMLButtonElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === activeTrackId) ?? tracks[0] ?? null,
    [tracks, activeTrackId],
  );

  const updateScrollArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    updateScrollArrows();
    window.addEventListener('resize', updateScrollArrows);
    return () => window.removeEventListener('resize', updateScrollArrows);
  }, [updateScrollArrows, tracks.length]);

  useEffect(() => {
    activeCardRef.current?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: 'smooth',
    });
  }, [activeTrackId]);

  const scrollByDelta = (delta: number) => {
    scrollRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (!tracks.length || !activeTrack) return null;

  return (
    <section aria-label="Chọn chương trình học" className="space-y-3">
      {/* Thanh "Đang học" + Nút "Xem tất cả (N)" */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#6E5D4C]">Đang học</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <h2 className="truncate font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#2D1A10] sm:text-xl">
              {activeTrack.title}
            </h2>
            {isTrackArchived(activeTrack) && (
              <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800 whitespace-nowrap">
                {ARCHIVED_PATH_BADGE_LABEL}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFD1B8] bg-[#FFFDF8] px-3.5 py-2 text-xs font-bold tabular-nums text-[#2D1A10] shadow-2xs transition hover:border-[#C8A253] hover:bg-white hover:text-[#7A1F24]"
        >
          <span>Xem tất cả ({tracks.length})</span>
        </button>
      </div>

      {/* Hàng thẻ cuộn ngang 1 hàng duy nhất + mờ dần mép phải + nút mũi tên trên desktop */}
      <div className="relative">
        <div
          ref={scrollRef}
          onScroll={updateScrollArrows}
          className="flex flex-nowrap items-stretch gap-3 overflow-x-auto py-1 pr-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tracks.map((track) => {
            const isSelected = track.id === activeTrack.id;
            return (
              <TrackProgramCard
                key={track.id}
                track={track}
                isSelected={isSelected}
                compactWidth
                cardRef={isSelected ? activeCardRef : undefined}
                onSelect={() => onSelectTrack(track.id)}
              />
            );
          })}
        </div>

        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollByDelta(-SCROLL_STEP_PX)}
            aria-label="Cuộn sang trái"
            className="absolute top-1/2 left-1 z-20 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#DFD1B8] bg-white/95 text-[#2D1A10] shadow-md transition hover:border-[#C8A253] hover:text-[#7A1F24] md:inline-flex"
          >
            <ChevronLeft size={16} />
          </button>
        )}

        {canScrollRight && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[var(--bg-page,#F5EEDC)] via-[var(--bg-page,#F5EEDC)]/80 to-transparent"
            />
            <button
              type="button"
              onClick={() => scrollByDelta(SCROLL_STEP_PX)}
              aria-label="Cuộn sang phải"
              className="absolute top-1/2 right-1 z-20 hidden h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-[#DFD1B8] bg-white/95 text-[#2D1A10] shadow-md transition hover:border-[#C8A253] hover:text-[#7A1F24] md:inline-flex"
            >
              <ChevronRight size={16} />
            </button>
          </>
        )}
      </div>

      <AllTracksModal
        open={modalOpen}
        tracks={tracks}
        activeTrackId={activeTrack.id}
        onSelectTrack={onSelectTrack}
        onClose={() => setModalOpen(false)}
      />
    </section>
  );
}
