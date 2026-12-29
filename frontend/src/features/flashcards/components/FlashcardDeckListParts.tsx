'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Play,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { RecentDayActivity } from '@/features/gamification/services/gamification.service';
import {
  DAILY_NEW_CARD_LIMIT_OPTIONS,
  DAILY_NEW_LIMIT_STORAGE_KEY,
  DEFAULT_DAILY_NEW_CARD_LIMIT,
  REMINDER_TIME_PRESETS,
  estimateReviewMinutes,
  formatNextDueLabel,
} from '../constants/flashcard.constants';
import type { ReminderPreference } from '../utils/flashcard-reminder-pref.util';
import type { FlashcardDeck } from '../services/flashcard.service';

export enum DeckSortKey {
  DUE_FIRST = 'DUE_FIRST',
  NEWEST = 'NEWEST',
  TITLE_ASC = 'TITLE_ASC',
}

export const DECK_SORT_OPTIONS: ReadonlyArray<{ key: DeckSortKey; label: string }> = [
  { key: DeckSortKey.DUE_FIRST, label: 'Cần ôn trước' },
  { key: DeckSortKey.NEWEST, label: 'Mới cập nhật' },
  { key: DeckSortKey.TITLE_ASC, label: 'Tên A–Z' },
];

export function readDailyNewLimit(): number {
  if (typeof window === 'undefined') return DEFAULT_DAILY_NEW_CARD_LIMIT;
  try {
    const raw = Number(window.localStorage.getItem(DAILY_NEW_LIMIT_STORAGE_KEY));
    if (DAILY_NEW_CARD_LIMIT_OPTIONS.includes(raw as 5 | 10 | 20)) return raw;
    return DEFAULT_DAILY_NEW_CARD_LIMIT;
  } catch {
    return DEFAULT_DAILY_NEW_CARD_LIMIT;
  }
}

export function getDeckDistribution(deck: FlashcardDeck) {
  const newCards = deck.newCards ?? deck.dueCards;
  const dueReviewCards =
    deck.dueReviewCards ?? Math.max(0, deck.dueCards - newCards);
  const masteredCards = deck.masteredCards ?? Math.max(0, deck.totalCards - deck.dueCards);
  const learningCards =
    deck.learningCards ?? Math.max(0, deck.totalCards - newCards - masteredCards);
  return { newCards, dueReviewCards, learningCards, masteredCards };
}

function getDeckStatusBadge(deck: FlashcardDeck, dueReviewCards: number, newCards: number) {
  if (deck.totalCards === 0) {
    return {
      label: 'Chưa có thẻ',
      className: 'border-stone-200 bg-stone-100 text-[#4A3B31]',
      icon: BookOpen,
    };
  }
  if (dueReviewCards > 0) {
    return {
      label: 'Đến hạn ôn',
      className: 'border-rose-200 bg-rose-50 text-[#7A1F24]',
      icon: Clock,
    };
  }
  if (newCards > 0) {
    return {
      label: 'Thẻ mới sẵn sàng',
      className: 'border-sky-200 bg-sky-50 text-sky-900',
      icon: Sparkles,
    };
  }
  return {
    label: 'Đã ôn xong hôm nay',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: CheckCircle2,
  };
}

export function findEarliestNextDue(decks: FlashcardDeck[]): string | null {
  let earliest: number | null = null;
  let earliestIso: string | null = null;
  for (const deck of decks) {
    if (!deck.nextDueAt) continue;
    const ms = new Date(deck.nextDueAt).getTime();
    if (!Number.isNaN(ms) && (earliest === null || ms < earliest)) {
      earliest = ms;
      earliestIso = deck.nextDueAt;
    }
  }
  return earliestIso;
}

function formatShortDayLabel(dateIso: string): string {
  const parsed = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateIso.slice(5);
  const day = parsed.getDay();
  return day === 0 ? 'CN' : `T${day + 1}`;
}

export function sortDecksList(decks: FlashcardDeck[], sortKey: DeckSortKey): FlashcardDeck[] {
  const list = [...decks];
  if (sortKey === DeckSortKey.TITLE_ASC) {
    return list.sort((a, b) => a.title.localeCompare(b.title, 'vi'));
  }
  if (sortKey === DeckSortKey.NEWEST) {
    return list.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }
  return list.sort((a, b) => {
    const da = getDeckDistribution(a);
    const db = getDeckDistribution(b);
    if (db.dueReviewCards !== da.dueReviewCards) {
      return db.dueReviewCards - da.dueReviewCards;
    }
    return db.newCards - da.newCards;
  });
}

export function ReminderSettingsModal({
  pref,
  onSave,
  onClose,
}: {
  pref: ReminderPreference;
  onSave: (next: ReminderPreference) => void;
  onClose: () => void;
}) {
  const [enabled, setEnabled] = useState(pref.enabled);
  const [time, setTime] = useState(pref.time);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DFD1B8] bg-[#FAF6EA] p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFE3C7] text-[#7A1F24]">
              <Bell size={18} />
            </span>
            <div>
              <h3 id="reminder-modal-title" className="text-sm font-extrabold text-[#2D1A10]">
                Cài đặt nhắc ôn SM-2
              </h3>
              <p className="text-xs text-[#4A3B31]">
                Đồng bộ lên chuông Thông báo khi có thẻ đến hạn
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-[#4A3B31] hover:bg-[#EFE3C7] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E2D5B8] bg-white px-3.5 py-3 cursor-pointer">
            <div>
              <span className="block text-xs font-bold text-[#2D1A10]">Bật nhắc ôn mỗi ngày</span>
              <span className="block text-xs text-[#4A3B31]">
                Chỉ báo khi có thẻ đến hạn, tối đa 1 nhắc/ngày
              </span>
            </div>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#7A1F24] cursor-pointer"
            />
          </label>

          {enabled && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#2D1A10]">Khung giờ ưu tiên</p>
              <div className="grid grid-cols-2 gap-2">
                {REMINDER_TIME_PRESETS.map((preset) => {
                  const active = time === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setTime(preset.value)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                          : 'border-[#E2D5B8] bg-white text-[#2D1A10] hover:border-[#B8893F]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center justify-between gap-3 rounded-xl border border-[#E2D5B8] bg-white px-3.5 py-2 text-xs text-[#2D1A10]">
                <span className="font-semibold">Hoặc chọn giờ tùy chỉnh</span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="rounded-lg border border-[#DFD1B8] px-2 py-1 text-xs font-bold text-[#2D1A10]"
                />
              </label>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#C9B896] bg-white px-3.5 py-2 text-xs font-bold text-[#2D1A10] hover:bg-[#F5EEDC] cursor-pointer"
          >
            Huỷ
          </button>
          <button
            type="button"
            onClick={() => onSave({ enabled, time })}
            className="rounded-xl bg-[#7A1F24] px-4 py-2 text-xs font-bold text-white hover:brightness-110 cursor-pointer"
          >
            Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmDeleteDeckModal({
  deck,
  onConfirm,
  onCancel,
}: {
  deck: FlashcardDeck;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-deck-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#DFD1B8] bg-[#FAF6EA] p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
            <AlertTriangle size={18} />
          </span>
          <div>
            <h3 id="delete-deck-title" className="text-sm font-extrabold text-[#2D1A10]">
              Xoá bộ thẻ này?
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#4A3B31]">
              Bộ thẻ <strong className="text-[#2D1A10]">“{deck.title}”</strong> cùng toàn bộ{' '}
              <strong>{deck.totalCards} thẻ</strong> và lịch sử ôn SM-2 bên trong sẽ bị xoá vĩnh viễn.
            </p>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-[#C9B896] bg-white px-3.5 py-2 text-xs font-bold text-[#2D1A10] hover:bg-[#F5EEDC] cursor-pointer"
          >
            Giữ lại
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer"
          >
            Xoá bộ thẻ
          </button>
        </div>
      </div>
    </div>
  );
}

export function MiniActivityChart7Days({
  recentDays,
  streakDays,
}: {
  recentDays: RecentDayActivity[];
  streakDays: number;
}) {
  const last7 = recentDays.slice(-7);
  const maxCount = Math.max(1, ...last7.map((d) => d.count));

  return (
    <div className="my-3.5 rounded-xl border border-[#E6DAC2] bg-[#FAF6EA]/80 px-3.5 py-2.5">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span className="font-bold text-[#3F3128]">Nhịp học 7 ngày gần nhất</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-900">
          <Flame size={12} className="text-amber-700" />
          {streakDays} ngày chuỗi
        </span>
      </div>
      <div className="grid grid-cols-7 items-end gap-1.5 h-12">
        {last7.length > 0
          ? last7.map((day) => {
              const hasActivity = day.count > 0;
              const ratio = hasActivity
                ? Math.max(28, Math.round((day.count / maxCount) * 100))
                : 18;
              return (
                <div
                  key={day.date}
                  title={
                    hasActivity
                      ? `${day.date}: ${day.count} hoạt động`
                      : `${day.date}: Chưa học`
                  }
                  className="flex flex-col items-center gap-1 h-full justify-end"
                >
                  <div className="flex w-full flex-1 items-end">
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        hasActivity
                          ? 'bg-[#7A1F24]'
                          : 'border border-[#C9B99B] bg-[#DDD0B6]'
                      }`}
                      style={{ height: `${ratio}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-[#4A3B31]">
                    {formatShortDayLabel(day.date)}
                  </span>
                </div>
              );
            })
          : Array.from({ length: 7 }, (_, idx) => (
              <div key={idx} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="h-2 w-full rounded-t-md border border-[#C9B99B] bg-[#DDD0B6]" />
                <span className="text-[10px] font-bold text-[#4A3B31]">-</span>
              </div>
            ))}
      </div>
    </div>
  );
}

export function FlashcardDeckCard({
  deck,
  onRequestDelete,
  onStudyDue,
  onStudyAll,
  onOpenDeck,
}: {
  deck: FlashcardDeck;
  onRequestDelete: (deck: FlashcardDeck) => void;
  onStudyDue: (deck: FlashcardDeck) => void;
  onStudyAll: (deck: FlashcardDeck) => void;
  onOpenDeck: (deck: FlashcardDeck) => void;
}) {
  const { newCards, dueReviewCards, learningCards, masteredCards } = getDeckDistribution(deck);
  const hasReviewDue = dueReviewCards > 0;
  const hasNewOnly = !hasReviewDue && newCards > 0;
  const actionableCount = dueReviewCards + newCards;
  const badge = getDeckStatusBadge(deck, dueReviewCards, newCards);
  const BadgeIcon = badge.icon;
  const total = Math.max(1, deck.totalCards);
  const masteredPct = Math.round((masteredCards / total) * 100);
  const learningPct = Math.round((learningCards / total) * 100);
  const estMinutes = estimateReviewMinutes(actionableCount);
  const nextDueLabel = formatNextDueLabel(deck.nextDueAt);

  return (
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-[#DFD1B8] bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#B8893F] hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${badge.className}`}
          >
            <BadgeIcon size={12} />
            <span>{badge.label}</span>
          </span>
          <button
            type="button"
            onClick={() => onRequestDelete(deck)}
            aria-label={`Xoá bộ thẻ ${deck.title}`}
            className="rounded-lg p-1.5 text-[#4A3B31] opacity-75 transition hover:bg-rose-50 hover:text-rose-700 hover:opacity-100 cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        </div>

        <h3 className="mt-3 font-[family-name:var(--font-heading)] text-base font-bold text-[#2D1A10] line-clamp-2 leading-snug">
          {deck.title}
        </h3>

        {deck.description && (
          <p className="mt-1 text-xs text-[#4A3B31] line-clamp-1">{deck.description}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#3F3128]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            {masteredCards} đã thuộc
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#C89B4B]" />
            {learningCards} đang học
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#B5A58A]" />
            {newCards} mới
          </span>
        </div>

        <div className="mt-3.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#2D1A10]">
              {masteredCards}/{deck.totalCards} thẻ đã thuộc
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-[#3F3128]">
              <CalendarClock size={12} />
              {actionableCount > 0
                ? `~${estMinutes} phút ${hasReviewDue ? 'ôn' : 'học'}`
                : nextDueLabel
                  ? `Hạn kế tiếp: ${nextDueLabel}`
                  : `${deck.totalCards} thẻ`}
            </span>
          </div>
          <div
            className="flex h-2 w-full overflow-hidden rounded-full bg-[#ECE2CE]"
            role="progressbar"
            aria-valuenow={masteredPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Tiến độ thuộc bài bộ thẻ ${deck.title}`}
          >
            {masteredPct > 0 && (
              <div
                className="h-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${masteredPct}%` }}
              />
            )}
            {learningPct > 0 && (
              <div
                className="h-full bg-[#C89B4B] transition-all duration-500"
                style={{ width: `${learningPct}%` }}
              />
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-[#E2D5B8]/70 pt-3.5">
        {hasReviewDue ? (
          <button
            type="button"
            onClick={() => onStudyDue(deck)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-3 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 cursor-pointer"
          >
            <Play size={12} /> Ôn ngay ({actionableCount})
          </button>
        ) : hasNewOnly ? (
          <button
            type="button"
            onClick={() => onStudyDue(deck)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-3 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 cursor-pointer"
          >
            <Sparkles size={12} /> Học thẻ mới ({newCards})
          </button>
        ) : (
          <button
            type="button"
            disabled={deck.totalCards === 0}
            onClick={() => onStudyAll(deck)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C89B4B] bg-[#FFF9EC] px-3 py-2 text-xs font-bold text-[#7A1F24] hover:bg-[#F5EEDC] disabled:opacity-45 cursor-pointer"
          >
            <Play size={12} /> Ôn lại tất cả
          </button>
        )}
        <button
          type="button"
          onClick={() => onOpenDeck(deck)}
          className="rounded-xl border border-[#BFA980] bg-white px-3.5 py-2 text-xs font-bold text-[#2D1A10] transition hover:border-[#7A1F24] hover:bg-[#FAF5E6] hover:text-[#7A1F24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7A1F24]/40 cursor-pointer"
        >
          Chi tiết
        </button>
      </div>
    </article>
  );
}

export function ReminderFooterBar({
  reminderPref,
  onToggleReminder,
  onOpenReminderSettings,
}: {
  reminderPref: ReminderPreference;
  onToggleReminder: () => void;
  onOpenReminderSettings: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2D5B8]/70 pt-3 text-xs text-[#3F3128]">
      <span className="inline-flex items-center gap-1.5 font-medium">
        <Bell size={13} className="text-[#7A1F24] shrink-0" />
        <span>
          {reminderPref.enabled
            ? `Nhắc ôn SM-2 đồng bộ lên chuông Thông báo lúc ${reminderPref.time}`
            : 'Nhắc ôn SM-2 hằng ngày đang tạm tắt'}
        </span>
      </span>
      <div className="inline-flex items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={reminderPref.enabled}
          aria-label="Bật hoặc tắt nhắc ôn SM-2 hằng ngày"
          onClick={onToggleReminder}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition cursor-pointer ${
            reminderPref.enabled ? 'bg-[#7A1F24]' : 'bg-[#CFC3AD]'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition ${
              reminderPref.enabled ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
        <button
          type="button"
          onClick={onOpenReminderSettings}
          className="font-bold text-[#7A1F24] underline decoration-[#7A1F24]/40 underline-offset-2 hover:decoration-[#7A1F24] cursor-pointer"
        >
          Cài đặt nhắc nhở
        </button>
      </div>
    </div>
  );
}
