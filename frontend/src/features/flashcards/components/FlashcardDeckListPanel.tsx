'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Info,
  Loader2,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  useGamificationOverview,
  type RecentDayActivity,
} from '@/features/gamification/services/gamification.service';
import {
  DAILY_NEW_CARD_LIMIT_OPTIONS,
  DAILY_NEW_LIMIT_STORAGE_KEY,
  DEFAULT_DAILY_NEW_CARD_LIMIT,
  MIXED_DUE_BATCH_LIMIT,
  REMINDER_TIME_PRESETS,
  estimateReviewMinutes,
  formatNextDueLabel,
} from '../constants/flashcard.constants';
import {
  readFlashcardReminderPref,
  writeFlashcardReminderPref,
  type ReminderPreference,
} from '../utils/flashcard-reminder-pref.util';
import type { FlashcardDeck } from '../services/flashcard.service';

enum DeckSortKey {
  DUE_FIRST = 'DUE_FIRST',
  NEWEST = 'NEWEST',
  TITLE_ASC = 'TITLE_ASC',
}

const DECK_SORT_OPTIONS: ReadonlyArray<{ key: DeckSortKey; label: string }> = [
  { key: DeckSortKey.DUE_FIRST, label: 'Cần ôn trước' },
  { key: DeckSortKey.NEWEST, label: 'Mới cập nhật' },
  { key: DeckSortKey.TITLE_ASC, label: 'Tên A–Z' },
];

function readDailyNewLimit(): number {
  if (typeof window === 'undefined') return DEFAULT_DAILY_NEW_CARD_LIMIT;
  try {
    const raw = Number(window.localStorage.getItem(DAILY_NEW_LIMIT_STORAGE_KEY));
    if (DAILY_NEW_CARD_LIMIT_OPTIONS.includes(raw as 5 | 10 | 20)) return raw;
    return DEFAULT_DAILY_NEW_CARD_LIMIT;
  } catch {
    return DEFAULT_DAILY_NEW_CARD_LIMIT;
  }
}

function getDeckDistribution(deck: FlashcardDeck) {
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

function findEarliestNextDue(decks: FlashcardDeck[]): string | null {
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

function sortDecksList(decks: FlashcardDeck[], sortKey: DeckSortKey): FlashcardDeck[] {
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

function ReminderSettingsModal({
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

function ConfirmDeleteDeckModal({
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

function MiniActivityChart7Days({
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

function FlashcardDeckCard({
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

function ReminderFooterBar({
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

function buildTodayCtaLabel(
  totalReviewDue: number,
  plannedNew: number,
  estTotalMinutes: number,
): string {
  if (totalReviewDue > 0 && plannedNew > 0) {
    return `Ôn tất cả hôm nay (~${estTotalMinutes} phút)`;
  }
  if (totalReviewDue > 0) {
    return `Ôn tất cả hôm nay (${totalReviewDue} thẻ · ~${estTotalMinutes} phút)`;
  }
  return `Học thẻ mới hôm nay (${plannedNew} thẻ · ~${estTotalMinutes} phút)`;
}

function buildMixedStudyLabel(totalDue: number): string {
  if (totalDue > MIXED_DUE_BATCH_LIMIT) {
    return `Ôn tổng hợp (${MIXED_DUE_BATCH_LIMIT}/${totalDue} thẻ)`;
  }
  return `Ôn tổng hợp hôm nay (${totalDue} thẻ)`;
}

function TodayHeroActions({
  totalDue,
  totalReviewDue,
  plannedNew,
  estTotalMinutes,
  onStudyAllDue,
  onStartMixedStudy,
  startingMixedStudy,
}: {
  totalDue: number;
  totalReviewDue: number;
  plannedNew: number;
  estTotalMinutes: number;
  onStudyAllDue: () => void;
  onStartMixedStudy?: () => void;
  startingMixedStudy?: boolean;
}) {
  if (totalDue > 0 && onStartMixedStudy) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <button
          type="button"
          disabled={startingMixedStudy}
          onClick={onStartMixedStudy}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-5 py-3 text-white shadow-sm transition hover:brightness-110 disabled:opacity-70 cursor-pointer"
        >
          {startingMixedStudy ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <Sparkles size={15} />
          )}
          <span className="text-xs sm:text-sm font-extrabold">
            {buildMixedStudyLabel(totalDue)}
          </span>
        </button>
        <button
          type="button"
          onClick={onStudyAllDue}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C9B896] bg-white px-4 py-2.5 text-xs font-bold text-[#2D1A10] transition hover:border-[#7A1F24] hover:bg-[#FAF5E6] hover:text-[#7A1F24] cursor-pointer"
        >
          <Play size={13} />
          <span>{totalReviewDue > 0 ? 'Ôn theo bộ' : 'Học thẻ mới'}</span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onStudyAllDue}
      className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-5 py-3 text-white shadow-sm transition hover:brightness-110 cursor-pointer"
    >
      {totalReviewDue > 0 ? <Play size={15} /> : <Sparkles size={15} />}
      <span className="text-xs sm:text-sm font-extrabold">
        {buildTodayCtaLabel(totalReviewDue, plannedNew, estTotalMinutes)}
      </span>
      {totalReviewDue > 0 && plannedNew > 0 && (
        <span className="hidden sm:inline-block rounded-full bg-black/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#FBE8C2]">
          {totalReviewDue} ôn lại + {plannedNew} thẻ mới
        </span>
      )}
    </button>
  );
}

function TodayReviewHeroCard({
  totalCards,
  deckCount,
  totalDue,
  totalReviewDue,
  totalNew,
  plannedNew,
  plannedTodayTotal,
  estTotalMinutes,
  earliestNextDueLabel,
  dailyNewLimit,
  reminderPref,
  onStudyAllDue,
  onStartMixedStudy,
  startingMixedStudy,
  onChangeDailyNewLimit,
  onToggleReminder,
  onOpenReminderSettings,
}: {
  totalCards: number;
  deckCount: number;
  totalDue: number;
  totalReviewDue: number;
  totalNew: number;
  plannedNew: number;
  plannedTodayTotal: number;
  estTotalMinutes: number;
  earliestNextDueLabel: string | null;
  dailyNewLimit: number;
  reminderPref: ReminderPreference;
  onStudyAllDue: () => void;
  onStartMixedStudy?: () => void;
  startingMixedStudy?: boolean;
  onChangeDailyNewLimit: (limit: number) => void;
  onToggleReminder: () => void;
  onOpenReminderSettings: () => void;
}) {
  return (
    <div
      className={`lg:col-span-7 flex flex-col justify-between gap-4 rounded-2xl border p-5 shadow-xs ${
        plannedTodayTotal > 0
          ? 'border-[#D4AE67] bg-gradient-to-br from-[#FFFDF7] to-[#FAF0DC]'
          : 'border-[#DFD1B8] bg-gradient-to-br from-[#FFFDF8] to-[#F7EEDB]/75'
      }`}
    >
      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#7A1F24]">
            Việc cần làm hôm nay
          </p>
          {plannedTodayTotal > 0 && (
            <p className="text-xs font-medium text-[#3F3128]">
              Tổng hợp từ <strong>{deckCount} bộ</strong> ({totalCards} thẻ)
            </p>
          )}
        </div>

        {totalCards === 0 ? (
          <div className="space-y-1">
            <h2 className="font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#2D1A10]">
              Bắt đầu bộ thẻ lịch sử đầu tiên
            </h2>
            <p className="text-xs text-[#4A3B31]">
              Bấm “Tạo bộ thẻ” hoặc “Tạo bằng AI” ở mục Bộ thẻ của tôi bên dưới để bắt đầu ôn tập SM-2.
            </p>
          </div>
        ) : plannedTodayTotal > 0 ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-extrabold text-[#7A1F24]">
                  Cần ôn: {totalReviewDue}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-900">
                  Thẻ mới: {totalNew}
                </span>
              </div>

              {totalNew > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#3F3128]">
                  <span className="font-semibold">Giới hạn mới/ngày:</span>
                  <div className="inline-flex items-center gap-1 rounded-lg border border-[#DFD1B8] bg-white p-0.5">
                    {DAILY_NEW_CARD_LIMIT_OPTIONS.map((opt) => {
                      const active = dailyNewLimit === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => onChangeDailyNewLimit(opt)}
                          className={`rounded-md px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                            active
                              ? 'bg-[#7A1F24] text-white'
                              : 'text-[#4A3B31] hover:bg-[#FAF5E6]'
                          }`}
                        >
                          {opt} thẻ
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <TodayHeroActions
              totalDue={totalDue}
              totalReviewDue={totalReviewDue}
              plannedNew={plannedNew}
              estTotalMinutes={estTotalMinutes}
              onStudyAllDue={onStudyAllDue}
              onStartMixedStudy={onStartMixedStudy}
              startingMixedStudy={startingMixedStudy}
            />

            {earliestNextDueLabel && (
              <p className="inline-flex items-center gap-1.5 text-xs text-[#4A3B31]">
                <CalendarClock size={13} className="text-[#7A1F24] shrink-0" />
                <span>
                  Lịch ôn kế tiếp trong kho: <strong className="text-[#2D1A10]">{earliestNextDueLabel}</strong>
                </span>
              </p>
            )}
          </>
        ) : (
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 font-[family-name:var(--font-heading)] text-xl font-extrabold text-emerald-800">
              <CheckCircle2 size={20} /> Hôm nay bạn đã ôn xong!
            </h2>
            <p className="text-xs text-[#3F3128]">
              {earliestNextDueLabel
                ? `Thẻ tiếp theo đến hạn: ${earliestNextDueLabel}.`
                : `Toàn bộ ${totalCards} thẻ trong ${deckCount} bộ đều đã đúng lịch SM-2.`}
            </p>
          </div>
        )}
      </div>

      <ReminderFooterBar
        reminderPref={reminderPref}
        onToggleReminder={onToggleReminder}
        onOpenReminderSettings={onOpenReminderSettings}
      />
    </div>
  );
}

function DeckCollectionHeader({
  deckCount,
  totalCards,
  sortKey,
  showCreateForm,
  newDeckTitle,
  creatingDeck,
  onSortChange,
  onToggleCreateForm,
  onNewDeckTitleChange,
  onCreateDeck,
  onOpenAiGenerator,
}: {
  deckCount: number;
  totalCards: number;
  sortKey: DeckSortKey;
  showCreateForm: boolean;
  newDeckTitle: string;
  creatingDeck: boolean;
  onSortChange: (next: DeckSortKey) => void;
  onToggleCreateForm: () => void;
  onNewDeckTitleChange: (val: string) => void;
  onCreateDeck: (event: React.FormEvent) => void;
  onOpenAiGenerator: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-extrabold text-[#2D1A10]">
            Bộ thẻ của tôi
          </h2>
          <span className="rounded-full border border-[#DFD1B8] bg-[#FAF6EA] px-2.5 py-0.5 text-xs font-bold text-[#4A3B31]">
            {deckCount} bộ · {totalCards} thẻ
          </span>
        </div>

        {/* Thanh công cụ nhẹ gắn với section (mobile xếp gọn 2 dòng để không chật) */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {deckCount > 1 && (
            <label className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-[#DFD1B8] bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-[#4A3B31]">
              <ArrowUpDown size={13} className="text-[#7A1F24]" />
              <select
                value={sortKey}
                onChange={(e) => onSortChange(e.target.value as DeckSortKey)}
                aria-label="Sắp xếp bộ thẻ"
                className="bg-transparent text-xs font-bold text-[#2D1A10] outline-none cursor-pointer"
              >
                {DECK_SORT_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleCreateForm}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                showCreateForm
                  ? 'border-[#7A1F24] bg-[#FAF0DC] text-[#7A1F24]'
                  : 'border-[#C9B896] bg-white text-[#2D1A10] hover:border-[#7A1F24] hover:text-[#7A1F24]'
              }`}
            >
              {showCreateForm ? <X size={13} /> : <Plus size={13} />}
              <span>{showCreateForm ? 'Đóng' : 'Tạo bộ thẻ'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAiGenerator}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C89B4B] bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-3.5 py-2 text-xs font-extrabold text-[#FFF6E3] shadow-xs transition hover:brightness-110 cursor-pointer"
            >
              <Sparkles size={13} className="text-[#F3DEAB]" />
              <span>Tạo bằng AI</span>
            </button>
          </div>
        </div>
      </div>

      {showCreateForm && (
        <form
          onSubmit={onCreateDeck}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D4AE67] bg-[#FFFDF7] p-2.5 shadow-2xs"
        >
          <input
            type="text"
            required
            autoFocus
            value={newDeckTitle}
            onChange={(e) => onNewDeckTitleChange(e.target.value)}
            placeholder="Tên bộ thẻ mới (VD: Sự kiện 1945)"
            maxLength={150}
            className="min-w-[200px] flex-1 rounded-lg border border-[#DFD1B8] bg-white px-3.5 py-2 text-xs font-medium text-[#2D1A10] placeholder:text-[#5A4A3E] outline-none focus:border-[#7A1F24]"
          />
          <button
            type="submit"
            disabled={creatingDeck}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1F24] px-4 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {creatingDeck ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
            Lưu bộ thẻ
          </button>
        </form>
      )}
    </div>
  );
}

export function FlashcardDeckListPanel({
  decks,
  loading,
  newDeckTitle,
  creatingDeck,
  onNewDeckTitleChange,
  onCreateDeck,
  onOpenAiGenerator,
  onDeleteDeck,
  onStudyAllDue,
  onStartMixedStudy,
  startingMixedStudy,
  onStudyDue,
  onStudyAll,
  onOpenDeck,
}: {
  decks: FlashcardDeck[];
  loading: boolean;
  newDeckTitle: string;
  creatingDeck: boolean;
  onNewDeckTitleChange: (val: string) => void;
  onCreateDeck: (event: React.FormEvent) => void;
  onOpenAiGenerator: () => void;
  onDeleteDeck: (deckId: string) => void;
  onStudyAllDue: (maxNewCards: number) => void;
  onStartMixedStudy?: () => void;
  startingMixedStudy?: boolean;
  onStudyDue: (deck: FlashcardDeck) => void;
  onStudyAll: (deck: FlashcardDeck) => void;
  onOpenDeck: (deck: FlashcardDeck) => void;
}) {
  const [reminderPref, setReminderPref] = useState<ReminderPreference>(() =>
    readFlashcardReminderPref(),
  );
  const [dailyNewLimit, setDailyNewLimit] = useState<number>(() => readDailyNewLimit());
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [sortKey, setSortKey] = useState<DeckSortKey>(DeckSortKey.DUE_FIRST);
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteDeck, setPendingDeleteDeck] = useState<FlashcardDeck | null>(null);
  const { overview: gamification } = useGamificationOverview(true);

  const sortedDecks = useMemo(() => sortDecksList(decks, sortKey), [decks, sortKey]);
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase('vi');
  const filteredDecks = useMemo(() => {
    if (!normalizedSearch) return sortedDecks;
    return sortedDecks.filter((deck) =>
      deck.title.toLocaleLowerCase('vi').includes(normalizedSearch),
    );
  }, [sortedDecks, normalizedSearch]);

  const totalCards = decks.reduce((sum, d) => sum + d.totalCards, 0);
  const totalDue = decks.reduce((sum, d) => sum + d.dueCards, 0);
  const totalReviewDue = decks.reduce((sum, d) => sum + getDeckDistribution(d).dueReviewCards, 0);
  const totalNew = decks.reduce((sum, d) => sum + getDeckDistribution(d).newCards, 0);
  const totalMastered = decks.reduce((sum, d) => sum + getDeckDistribution(d).masteredCards, 0);
  const totalLearning = decks.reduce((sum, d) => sum + getDeckDistribution(d).learningCards, 0);

  const plannedNew = Math.min(totalNew, dailyNewLimit);
  const plannedTodayTotal = totalReviewDue + plannedNew;
  const activeDeckList = decks.filter((d) => {
    const dist = getDeckDistribution(d);
    return dist.dueReviewCards > 0 || dist.newCards > 0;
  });

  const isUncapped = dailyNewLimit >= totalNew;
  const estTotalMinutes =
    plannedTodayTotal === 0
      ? 0
      : isUncapped
        ? activeDeckList.reduce((sum, d) => {
            const dist = getDeckDistribution(d);
            return sum + estimateReviewMinutes(dist.dueReviewCards + dist.newCards);
          }, 0)
        : estimateReviewMinutes(plannedTodayTotal);

  const masteredPct =
    totalCards > 0 ? Math.max(0, Math.min(100, Math.round((totalMastered / totalCards) * 100))) : 0;
  const earliestNextDueLabel = formatNextDueLabel(findEarliestNextDue(decks));

  const deckGridClass =
    filteredDecks.length <= 2
      ? 'grid gap-5 sm:grid-cols-2'
      : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

  const persistReminder = (next: ReminderPreference) => {
    setReminderPref(next);
    writeFlashcardReminderPref(next);
  };

  const handleSaveReminder = (next: ReminderPreference) => {
    persistReminder(next);
    setShowReminderModal(false);
  };

  const handleChangeDailyNewLimit = (limit: number) => {
    setDailyNewLimit(limit);
    try {
      window.localStorage.setItem(DAILY_NEW_LIMIT_STORAGE_KEY, String(limit));
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  };

  const handleCreateDeckSubmit = (event: React.FormEvent) => {
    onCreateDeck(event);
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-11">
      {showReminderModal && (
        <ReminderSettingsModal
          pref={reminderPref}
          onSave={handleSaveReminder}
          onClose={() => setShowReminderModal(false)}
        />
      )}

      {pendingDeleteDeck && (
        <ConfirmDeleteDeckModal
          deck={pendingDeleteDeck}
          onCancel={() => setPendingDeleteDeck(null)}
          onConfirm={() => {
            const id = pendingDeleteDeck.id;
            setPendingDeleteDeck(null);
            onDeleteDeck(id);
          }}
        />
      )}

      {/* CỤM 1: Việc chính hôm nay & Tiến độ thuộc bài */}
      <section aria-label="Tổng quan ôn tập hôm nay" className="grid grid-cols-1 lg:grid-cols-12 lg:items-start gap-4">
        <TodayReviewHeroCard
          totalCards={totalCards}
          deckCount={decks.length}
          totalDue={totalDue}
          totalReviewDue={totalReviewDue}
          totalNew={totalNew}
          plannedNew={plannedNew}
          plannedTodayTotal={plannedTodayTotal}
          estTotalMinutes={estTotalMinutes}
          earliestNextDueLabel={earliestNextDueLabel}
          dailyNewLimit={dailyNewLimit}
          reminderPref={reminderPref}
          onStudyAllDue={() => onStudyAllDue(dailyNewLimit)}
          onStartMixedStudy={onStartMixedStudy}
          startingMixedStudy={startingMixedStudy}
          onChangeDailyNewLimit={handleChangeDailyNewLimit}
          onToggleReminder={() =>
            persistReminder({ ...reminderPref, enabled: !reminderPref.enabled })
          }
          onOpenReminderSettings={() => setShowReminderModal(true)}
        />

        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl bg-[#FAF5E8]/80 p-5 ring-1 ring-[#E6D9BE]/80">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#4A3B31]">
                Tiến độ thuộc bài
                <span
                  title="Tỷ lệ thẻ đã thuộc (khoảng ôn SM-2 từ 7 ngày trở lên) trên tổng số thẻ trong kho."
                  className="inline-flex text-[#6E5F55] hover:text-[#2D1A10] cursor-help"
                >
                  <Info size={13} />
                </span>
              </span>
              <span className="text-base font-extrabold text-emerald-700">{masteredPct}%</span>
            </div>

            <div className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-[#ECE2CE]">
              {totalCards > 0 && totalMastered > 0 && (
                <div
                  className="h-full bg-emerald-600 transition-all duration-500"
                  style={{ width: `${Math.round((totalMastered / totalCards) * 100)}%` }}
                />
              )}
              {totalCards > 0 && totalLearning > 0 && (
                <div
                  className="h-full bg-[#C89B4B] transition-all duration-500"
                  style={{ width: `${Math.round((totalLearning / totalCards) * 100)}%` }}
                />
              )}
            </div>

            <p className="mt-2 text-xs font-semibold text-[#3F3128]">
              {totalCards === 0
                ? 'Chưa có dữ liệu ôn tập'
                : `${totalMastered}/${totalCards} thẻ đã thuộc`}
            </p>
          </div>

          <MiniActivityChart7Days
            recentDays={gamification?.recentDays ?? []}
            streakDays={gamification?.streak.currentDayStreak ?? 0}
          />

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#E2D5B8]/60 pt-3 text-xs font-semibold text-[#3F3128]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              {totalMastered} đã thuộc
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#C89B4B]" />
              {totalLearning} đang học
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B5A58A]" />
              {totalNew} mới
            </span>
          </div>
        </div>
      </section>

      {/* CỤM 2: Kho bộ thẻ của tôi (tiêu đề dính sát lưới card hơn so với khoảng cách giữa 2 cụm) */}
      <section aria-label="Bộ thẻ của tôi" className="space-y-3">
        <DeckCollectionHeader
          deckCount={decks.length}
          totalCards={totalCards}
          sortKey={sortKey}
          showCreateForm={showCreateForm}
          newDeckTitle={newDeckTitle}
          creatingDeck={creatingDeck}
          onSortChange={setSortKey}
          onToggleCreateForm={() => setShowCreateForm((v) => !v)}
          onNewDeckTitleChange={onNewDeckTitleChange}
          onCreateDeck={handleCreateDeckSubmit}
          onOpenAiGenerator={onOpenAiGenerator}
        />

        {!loading && decks.length > 0 && (
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6E5D4C]"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm nhanh tên bộ thẻ ghi nhớ..."
              aria-label="Tìm nhanh bộ thẻ ghi nhớ"
              className="min-h-[42px] w-full rounded-xl border border-[#DFD1B8] bg-[#FAF6EC] py-2 pr-9 pl-9 text-xs text-[#2D1A10] placeholder:text-[#6E5D4C] focus:border-[#7A1F24] focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm bộ thẻ"
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[#6E5D4C] hover:bg-[#EAE0CC]"
              >
                <X size={13} />
              </button>
            )}
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((k) => (
              <div key={k} className="h-48 animate-pulse rounded-2xl border border-[#DFD1B8] bg-white/70" />
            ))}
          </div>
        ) : sortedDecks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DFD1B8] bg-white/80 p-12 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#EFE3C7] text-[#7A1F24]">
              <BookOpen size={26} />
            </div>
            <h3 className="mt-4 font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10]">
              Chưa có bộ thẻ ghi nhớ nào
            </h3>
            <p className="mt-1.5 mx-auto max-w-md text-xs text-[#4A3B31]">
              Bấm <strong>+ Tạo bộ thẻ</strong> hoặc <strong>Tạo bằng AI</strong> ngay phía trên để bắt đầu ôn tập ngắt quãng SM-2.
            </p>
          </div>
        ) : filteredDecks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DFD1B8] bg-white/80 p-10 text-center">
            <p className="text-sm font-bold text-[#2D1A10]">
              Không tìm thấy bộ thẻ nào khớp với “{searchQuery.trim()}”.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFD1B8] bg-[#FAF6EC] px-3.5 py-2 text-xs font-bold text-[#7A1F24] hover:bg-[#F2E7CF]"
            >
              Xóa tìm kiếm
            </button>
          </div>
        ) : (
          <div className={deckGridClass}>
            {filteredDecks.map((deck) => (
              <FlashcardDeckCard
                key={deck.id}
                deck={deck}
                onRequestDelete={setPendingDeleteDeck}
                onStudyDue={onStudyDue}
                onStudyAll={onStudyAll}
                onOpenDeck={onOpenDeck}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
