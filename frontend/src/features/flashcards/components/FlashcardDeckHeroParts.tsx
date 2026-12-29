'use client';

import React from 'react';
import {
  ArrowUpDown,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Play,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DAILY_NEW_CARD_LIMIT_OPTIONS,
  MIXED_DUE_BATCH_LIMIT,
} from '../constants/flashcard.constants';
import type { ReminderPreference } from '../utils/flashcard-reminder-pref.util';
import {
  DECK_SORT_OPTIONS,
  DeckSortKey,
  ReminderFooterBar,
} from './FlashcardDeckListParts';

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

export function TodayReviewHeroCard({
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

export function DeckCollectionHeader({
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
