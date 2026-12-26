'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  HelpCircle,
  Lock,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import {
  VideoCheckpointKind,
  type VideoChapterItem,
  type VideoCheckpointItem,
} from '@/features/lessons/types/block-builder.types';
import { formatMediaTimestamp } from '@/features/lessons/utils/interactive-media.strategy';

const VIDEO_DRAWER_TAB = {
  CHAPTERS: 'CHAPTERS',
  CHECKPOINTS: 'CHECKPOINTS',
} as const;

type VideoDrawerTab = (typeof VIDEO_DRAWER_TAB)[keyof typeof VIDEO_DRAWER_TAB];

function resolveCheckpointTone(
  cp: VideoCheckpointItem,
  done: boolean,
): { dotCls: string; chipCls: string; typeLabel: string } {
  if (done) {
    return {
      dotCls: 'bg-emerald-600 ring-emerald-200',
      chipCls: 'border-emerald-200 bg-emerald-50/80 text-emerald-800 hover:border-emerald-400',
      typeLabel: 'Đã qua',
    };
  }
  if (cp.kind === VideoCheckpointKind.NOTE) {
    return {
      dotCls: 'bg-[#B8893F] ring-amber-200',
      chipCls: 'border-[#E6D3AB] bg-[#FFFDF7] text-[#6B4A19] hover:border-[#B8893F]',
      typeLabel: 'Chú giải',
    };
  }
  if (cp.requiredToContinue) {
    return {
      dotCls: 'bg-[#7A1F24] ring-rose-200',
      chipCls: 'border-[#DEC0C2] bg-[#FCF3F3] text-[#7A1F24] hover:border-[#7A1F24]',
      typeLabel: 'Bắt buộc',
    };
  }
  return {
    dotCls: 'bg-[#B45309] ring-amber-200',
    chipCls: 'border-[#E2D5B8] bg-white text-[#5C2A1E] hover:border-[#B45309]',
    typeLabel: 'Câu hỏi',
  };
}

function CheckpointIcon({
  cp,
  done,
}: {
  cp: VideoCheckpointItem;
  done: boolean;
}) {
  if (done) return <CheckCircle2 size={13} className="shrink-0 text-emerald-600" />;
  if (cp.kind === VideoCheckpointKind.NOTE) {
    return <BookOpen size={13} className="shrink-0 text-[#B8893F]" />;
  }
  if (cp.requiredToContinue) {
    return <Lock size={12} className="shrink-0 text-[#7A1F24]" />;
  }
  return <HelpCircle size={13} className="shrink-0 text-[#B45309]" />;
}

function resolveEffectiveDuration(
  chapters: readonly VideoChapterItem[],
  checkpoints: readonly VideoCheckpointItem[],
  duration: number,
  endSeconds?: number,
): number {
  const maxMarker = Math.max(
    0,
    ...checkpoints.map((cp) => cp.atSeconds),
    ...chapters.map((ch) => ch.atSeconds),
  );
  return Math.max(1, duration || endSeconds || maxMarker + 5);
}

function resolveActiveChapterId(
  chapters: readonly VideoChapterItem[],
  currentTime: number,
): string | null {
  let activeId: string | null = chapters[0]?.id ?? null;
  for (const ch of chapters) {
    if (currentTime + 0.25 >= ch.atSeconds) activeId = ch.id;
  }
  return activeId;
}

function resolveCheckpointPreview(cp: VideoCheckpointItem, done: boolean): string {
  if (cp.kind === VideoCheckpointKind.NOTE) {
    return cp.noteTitle?.trim() || 'Điểm nhấn lịch sử';
  }
  if (done) {
    return cp.question?.prompt?.trim() || 'Câu hỏi kiểm tra nhanh';
  }
  return cp.requiredToContinue
    ? 'Câu hỏi bắt buộc · Mở khi tới mốc'
    : 'Câu hỏi tự kiểm tra · Mở khi tới mốc';
}

/** Thanh trục mốc mảnh gắn sát đáy video (chỉ hiển thị chấm ghim + nút Toàn màn hình riêng). */
export function InteractiveVideoProgressBar({
  chapters,
  checkpoints,
  completedIds,
  currentTime,
  duration,
  endSeconds,
  isFullscreen = false,
  canFullscreen = false,
  onToggleFullscreen,
  onOpenCheckpoint,
}: {
  chapters: readonly VideoChapterItem[];
  checkpoints: readonly VideoCheckpointItem[];
  completedIds: ReadonlySet<string>;
  currentTime: number;
  duration: number;
  endSeconds?: number;
  isFullscreen?: boolean;
  canFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onOpenCheckpoint: (checkpoint: VideoCheckpointItem) => void;
}) {
  const effectiveDuration = useMemo(
    () => resolveEffectiveDuration(chapters, checkpoints, duration, endSeconds),
    [chapters, checkpoints, duration, endSeconds],
  );
  const progressPct = Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100));

  const barToneCls = isFullscreen
    ? 'border-stone-800 bg-stone-950/92 text-stone-200'
    : 'border-[#EDE3CE] bg-[#FAF6EA]/85 text-stone-500';
  const trackCls = isFullscreen ? 'bg-stone-700' : 'bg-[#E5D8BC]';
  const dotBorderCls = isFullscreen ? 'border-stone-950' : 'border-[#FFFCF5]';
  const fsBtnCls = isFullscreen
    ? 'border-stone-700 bg-stone-900 text-stone-100 hover:bg-stone-800 hover:text-white'
    : 'border-[#DFD1B4] bg-white text-[#5C2A1E] hover:border-[#7A1F24] hover:text-[#7A1F24]';

  return (
    <div className={`flex items-center gap-2.5 border-t px-3.5 py-2 ${barToneCls}`}>
      <span className="shrink-0 font-mono !text-[11px] font-semibold tabular-nums">
        {formatMediaTimestamp(currentTime)}
      </span>
      <div className={`relative h-1.5 flex-1 rounded-full ${trackCls}`}>
        <div
          style={{ width: `${progressPct}%` }}
          className="h-full rounded-full bg-[#7A1F24] transition-[width] duration-150"
        />
        {checkpoints.map((cp, idx) => {
          const done = completedIds.has(cp.id);
          const tone = resolveCheckpointTone(cp, done);
          const pct = Math.min(98, Math.max(2, (cp.atSeconds / effectiveDuration) * 100));
          return (
            <button
              key={`dot-${cp.id}`}
              type="button"
              onClick={() => onOpenCheckpoint(cp)}
              style={{ left: `${pct}%` }}
              title={`Mốc ${idx + 1} · ${formatMediaTimestamp(cp.atSeconds)} — ${tone.typeLabel}`}
              aria-label={`Mốc ${idx + 1} · ${formatMediaTimestamp(cp.atSeconds)}`}
              className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full border-2 ring-2 transition hover:scale-125 ${dotBorderCls} ${tone.dotCls}`}
            />
          );
        })}
      </div>
      <span className="shrink-0 font-mono !text-[11px] font-semibold tabular-nums">
        {formatMediaTimestamp(effectiveDuration)}
      </span>
      {canFullscreen && onToggleFullscreen && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình (giữ mốc tương tác)'}
          aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
          className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 !text-[11px] !leading-none font-semibold transition ${fsBtnCls}`}
        >
          {isFullscreen ? (
            <Minimize2 size={13} aria-hidden="true" />
          ) : (
            <Maximize2 size={13} aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
        </button>
      )}
    </div>
  );
}

/** Bảng mục lục 2 tab nằm ngay dưới video (mặc định thu gọn, giữ 100% khung hình 16:9). */
export function InteractiveVideoBottomDrawer({
  chapters,
  checkpoints,
  completedIds,
  currentTime,
  onJumpToChapter,
  onOpenCheckpoint,
  onClose,
}: {
  chapters: readonly VideoChapterItem[];
  checkpoints: readonly VideoCheckpointItem[];
  completedIds: ReadonlySet<string>;
  currentTime: number;
  onJumpToChapter: (atSeconds: number) => void;
  onOpenCheckpoint: (checkpoint: VideoCheckpointItem) => void;
  onClose: () => void;
}) {
  const defaultTab: VideoDrawerTab =
    chapters.length > 0 ? VIDEO_DRAWER_TAB.CHAPTERS : VIDEO_DRAWER_TAB.CHECKPOINTS;
  const [selectedTab, setSelectedTab] = useState<VideoDrawerTab>(defaultTab);

  const activeTab: VideoDrawerTab =
    selectedTab === VIDEO_DRAWER_TAB.CHAPTERS && chapters.length === 0
      ? VIDEO_DRAWER_TAB.CHECKPOINTS
      : selectedTab === VIDEO_DRAWER_TAB.CHECKPOINTS && checkpoints.length === 0
        ? VIDEO_DRAWER_TAB.CHAPTERS
        : selectedTab;

  const activeChapterId = useMemo(
    () => resolveActiveChapterId(chapters, currentTime),
    [chapters, currentTime],
  );

  return (
    <section
      data-video-bottom-drawer=""
      aria-label="Mục lục và mốc tương tác video"
      className="border-t border-[#EDE3CE] bg-[#FFFCF5]"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#EDE3CE]/90 bg-[#FAF5E8]/60 px-3 py-1.5">
        <div role="tablist" aria-label="Chế độ xem mục lục video" className="flex items-center gap-1">
          {chapters.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === VIDEO_DRAWER_TAB.CHAPTERS}
              onClick={() => setSelectedTab(VIDEO_DRAWER_TAB.CHAPTERS)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 !text-[12px] !leading-none font-bold transition ${
                activeTab === VIDEO_DRAWER_TAB.CHAPTERS
                  ? 'bg-[#7A1F24] text-white shadow-xs'
                  : 'text-stone-600 hover:bg-[#EDE3CE]/70 hover:text-[#2D1A10]'
              }`}
            >
              Phân đoạn ({chapters.length})
            </button>
          )}
          {checkpoints.length > 0 && (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === VIDEO_DRAWER_TAB.CHECKPOINTS}
              onClick={() => setSelectedTab(VIDEO_DRAWER_TAB.CHECKPOINTS)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 !text-[12px] !leading-none font-bold transition ${
                activeTab === VIDEO_DRAWER_TAB.CHECKPOINTS
                  ? 'bg-[#7A1F24] text-white shadow-xs'
                  : 'text-stone-600 hover:bg-[#EDE3CE]/70 hover:text-[#2D1A10]'
              }`}
            >
              Mốc tương tác ({checkpoints.length})
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Ẩn bảng mục lục video"
          className="cursor-pointer rounded-md p-1 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-800"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      {activeTab === VIDEO_DRAWER_TAB.CHAPTERS && chapters.length > 0 && (
        <div
          role="tabpanel"
          className="hisgo-map-tabs-scroll max-h-[220px] space-y-1 overflow-y-auto p-2.5"
        >
          {chapters.map((ch) => {
            const isActive = ch.id === activeChapterId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onJumpToChapter(ch.atSeconds)}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left transition ${
                  isActive
                    ? 'border-l-2 border-[#7A1F24] bg-[#F4EBDA] text-[#2D1A10]'
                    : 'border-l-2 border-transparent text-stone-700 hover:bg-[#FAF4E6]'
                }`}
              >
                <span className="w-11 shrink-0 font-mono !text-[11px] font-bold tabular-nums text-[#7A1F24]">
                  {formatMediaTimestamp(ch.atSeconds)}
                </span>
                <span className="min-w-0 flex-1 !text-[13px] font-medium !leading-snug">
                  {ch.title}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeTab === VIDEO_DRAWER_TAB.CHECKPOINTS && checkpoints.length > 0 && (
        <div
          role="tabpanel"
          className="hisgo-map-tabs-scroll grid max-h-[220px] grid-cols-1 gap-1.5 overflow-y-auto p-2.5 sm:grid-cols-2"
        >
          {checkpoints.map((cp, idx) => {
            const done = completedIds.has(cp.id);
            const tone = resolveCheckpointTone(cp, done);
            return (
              <button
                key={cp.id}
                type="button"
                onClick={() => onOpenCheckpoint(cp)}
                className={`flex w-full cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition ${tone.chipCls}`}
              >
                <span className="mt-0.5">
                  <CheckpointIcon cp={cp} done={done} />
                </span>
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono !text-[11px] font-bold tabular-nums">
                      Mốc {idx + 1} · {formatMediaTimestamp(cp.atSeconds)}
                    </span>
                    <span className="!text-[10.5px] font-bold opacity-85">{tone.typeLabel}</span>
                  </span>
                  <span className="block line-clamp-2 !text-[12px] font-medium !leading-snug text-stone-800">
                    {resolveCheckpointPreview(cp, done)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
