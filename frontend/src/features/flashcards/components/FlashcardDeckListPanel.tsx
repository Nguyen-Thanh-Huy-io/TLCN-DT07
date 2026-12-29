'use client';

import React, { useMemo, useState } from 'react';
import { BookOpen, Info, Search, X } from 'lucide-react';
import { useGamificationOverview } from '@/features/gamification/services/gamification.service';
import {
  DAILY_NEW_LIMIT_STORAGE_KEY,
  estimateReviewMinutes,
  formatNextDueLabel,
} from '../constants/flashcard.constants';
import {
  readFlashcardReminderPref,
  writeFlashcardReminderPref,
  type ReminderPreference,
} from '../utils/flashcard-reminder-pref.util';
import type { FlashcardDeck } from '../services/flashcard.service';
import {
  ConfirmDeleteDeckModal,
  DeckSortKey,
  FlashcardDeckCard,
  MiniActivityChart7Days,
  ReminderSettingsModal,
  findEarliestNextDue,
  getDeckDistribution,
  readDailyNewLimit,
  sortDecksList,
} from './FlashcardDeckListParts';
import {
  DeckCollectionHeader,
  TodayReviewHeroCard,
} from './FlashcardDeckHeroParts';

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
