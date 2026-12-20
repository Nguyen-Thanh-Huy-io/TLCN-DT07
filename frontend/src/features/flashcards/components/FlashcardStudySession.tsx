'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, MessageCircle, RotateCcw, RotateCw, Sparkles } from 'lucide-react';
import { extractErrorMessage } from '@/services/api';
import { emitGamificationRefresh } from '@/features/gamification/services/gamification.service';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import { KeyboardKey } from '@/constants/enums';
import {
  FLIP_KEY_CODE,
  FlashcardRating,
  RATING_OPTIONS,
  formatReviewInterval,
  isLeechCard,
  previewNextIntervalDays,
} from '../constants/flashcard.constants';
import { FlashcardApiService, type FlashcardDeck, type FlashcardItem } from '../services/flashcard.service';

const LONG_ANSWER_THRESHOLD_CHARS = 110;

function resolveCardBodyClass(flipped: boolean, backText: string): string {
  const isDetailed =
    flipped &&
    (backText.length > LONG_ANSWER_THRESHOLD_CHARS || backText.includes('\n'));
  return isDetailed
    ? 'max-h-[340px] w-full overflow-y-auto whitespace-pre-line text-left text-sm font-medium leading-relaxed text-[var(--text-body,#2D1A10)] sm:text-base'
    : 'whitespace-pre-line font-serif text-lg font-bold leading-relaxed text-[var(--text-body,#2D1A10)] sm:text-xl';
}

function StudyCompletedPanel({
  reviewedCount,
  struggledCount,
  onReviewStruggled,
  onExit,
}: {
  reviewedCount: number;
  struggledCount: number;
  onReviewStruggled: () => void;
  onExit: () => void;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border,#E2D5B8)] bg-white p-8 sm:p-10 text-center">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
        <CheckCircle2 size={28} />
      </div>
      <h3 className="mt-4 font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--text-body,#2D1A10)]">
        {reviewedCount > 0 ? 'Hoàn thành phiên ôn tập!' : 'Không có thẻ nào đến hạn hôm nay'}
      </h3>
      <p className="mt-1.5 mx-auto max-w-md text-xs leading-relaxed text-[var(--text-muted,#7A6B57)]">
        {reviewedCount > 0
          ? `Bạn vừa hoàn thành ${reviewedCount} lượt ôn thẻ. Thuật toán SM-2 đã tự động hẹn lịch ôn tiếp theo cho từng thẻ.`
          : 'Mọi thẻ trong bộ này đều đã được ôn đúng lịch. Hãy quay lại khi có thẻ đến hạn hoặc thêm thẻ mới.'}
      </p>

      {struggledCount > 0 && (
        <div className="mx-auto mt-4 max-w-md rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
          Trong phiên vừa rồi có <strong>{struggledCount} thẻ</strong> bạn từng bấm{' '}
          <strong>Quên / Khó</strong>. Bạn có thể ôn nhanh lại riêng nhóm thẻ này nếu muốn nhớ chắc hơn.
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {struggledCount > 0 && (
          <button
            type="button"
            onClick={onReviewStruggled}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AE67] bg-[#FFF9EC] px-4 py-2.5 text-xs font-bold text-[#7A1F24] hover:bg-[#F5EEDC] cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Ôn thêm {struggledCount} thẻ khó</span>
          </button>
        )}
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary,#7A1F24)] px-5 py-2.5 text-xs font-bold text-white hover:brightness-110 cursor-pointer"
        >
          Về danh sách bộ thẻ
        </button>
      </div>
    </div>
  );
}

function FlashcardFlipCard({
  card,
  flipped,
  isRequeued,
  onToggleFlip,
}: {
  card: FlashcardItem | null;
  flipped: boolean;
  isRequeued: boolean;
  onToggleFlip: () => void;
}) {
  const backText = card?.back ?? '';
  const leech = isLeechCard(card);
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onToggleFlip}
      onKeyDown={(e) => {
        if (e.key === KeyboardKey.ENTER) {
          e.preventDefault();
          onToggleFlip();
        }
      }}
      aria-label={flipped ? 'Đang xem đáp án, bấm để lật lại câu hỏi' : 'Đang xem câu hỏi, bấm để xem đáp án'}
      className="group relative w-full cursor-pointer select-none [perspective:1200px] focus:outline-none"
    >
      <div
        className={`relative grid min-h-[280px] w-full transition-transform duration-700 ease-in-out [transform-style:preserve-3d] ${
          flipped ? '[transform:rotateY(180deg)]' : ''
        }`}
      >
        {/* Mặt trước: Câu hỏi */}
        <div className="col-start-1 row-start-1 flex flex-col items-center justify-between rounded-2xl border border-[var(--border,#E2D5B8)] bg-white p-6 sm:p-8 text-center shadow-xs transition group-hover:border-[var(--gold,#B8893F)] [backface-visibility:hidden]">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-full border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)] px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--gold,#B8893F)]">
              Câu hỏi
            </span>
            {isRequeued && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                <RotateCcw size={10} /> Ôn lại trong phiên
              </span>
            )}
            {leech && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                <AlertTriangle size={10} /> Thẻ hay quên
              </span>
            )}
          </div>
          <p className="my-6 whitespace-pre-line font-serif text-lg font-bold leading-relaxed text-[var(--text-body,#2D1A10)] sm:text-xl">
            {card?.front}
          </p>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted,#7A6B57)]">
            <RotateCw size={12} /> Bấm vào thẻ hoặc nhấn{' '}
            <kbd className="hidden sm:inline-flex rounded border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text-body,#2D1A10)]">
              Space
            </kbd>{' '}
            để lật xem đáp án
          </span>
        </div>

        {/* Mặt sau: Đáp án */}
        <div className="col-start-1 row-start-1 flex flex-col items-center justify-between rounded-2xl border border-[var(--gold,#B8893F)]/70 bg-[#FFFCF5] p-6 sm:p-8 text-center shadow-xs [backface-visibility:hidden] [transform:rotateY(180deg)]">
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="rounded-full border border-[#7A1F24]/20 bg-[#7A1F24]/8 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7A1F24]">
              Đáp án
            </span>
            {leech && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                <AlertTriangle size={10} /> Thẻ hay quên · Nên viết ngắn lại hoặc thêm mẹo nhớ
              </span>
            )}
          </div>
          <div className="my-5 w-full">
            <p className={resolveCardBodyClass(true, backText)}>{backText}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted,#7A6B57)]">
            <RotateCw size={12} /> Bấm vào thẻ để xem lại câu hỏi
          </span>
        </div>
      </div>
    </div>
  );
}

function Sm2RatingBar({
  card,
  submitting,
  onRate,
}: {
  card: FlashcardItem;
  submitting: boolean;
  onRate: (rating: FlashcardRating) => void;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-surface,#FAF6EA)] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[var(--text-body,#2D1A10)]">
          Bạn nhớ thẻ này ở mức nào?
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {isLeechCard(card) && (
            <button
              type="button"
              onClick={() =>
                EcosystemBridgeFacade.openAiAssistant(
                  `Mình hay quên thẻ ghi nhớ này, hãy tóm gọn lại thành 1-2 ý cực ngắn kèm mẹo ghi nhớ nhanh:\nCâu hỏi: "${card.front}"\nĐáp án hiện tại: "${card.back}"`,
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 transition hover:bg-amber-100 cursor-pointer"
            >
              <Sparkles size={12} />
              <span>Gợi ý mẹo nhớ nhanh</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              EcosystemBridgeFacade.openAiAssistant(
                `Hãy giải thích sâu bối cảnh, nguyên nhân và ý nghĩa lịch sử cho thẻ ghi nhớ sau:\nCâu hỏi: "${card.front}"\nĐáp án tóm tắt: "${card.back}"`,
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border,#E2D5B8)] bg-white px-2.5 py-1 text-[11px] font-bold text-[#7A1F24] transition hover:border-[#7A1F24] hover:bg-[#F6E9EA] cursor-pointer"
          >
            <MessageCircle size={12} />
            <span>Hỏi Sử Gia AI giải thích sâu</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {RATING_OPTIONS.map((opt) => {
          const nextDays = previewNextIntervalDays(card, opt.rating);
          const intervalLabel = formatReviewInterval(nextDays);
          return (
            <button
              key={opt.rating}
              type="button"
              disabled={submitting}
              onClick={() => onRate(opt.rating)}
              className={`relative flex flex-col items-center justify-center rounded-xl border px-3 py-3 transition shadow-2xs disabled:opacity-50 cursor-pointer ${opt.buttonClass}`}
            >
              <kbd className="hidden sm:inline-flex absolute right-2 top-1.5 rounded border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[var(--text-muted,#7A6B57)]">
                {opt.shortcut}
              </kbd>
              <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
                <span className={`h-2 w-2 rounded-full ${opt.dotClass}`} aria-hidden="true" />
                <span>{opt.label}</span>
              </span>
              <span className={`mt-1 text-[11px] font-semibold ${opt.timeClass}`}>
                Ôn lại sau {intervalLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function applyDailyNewCap(items: FlashcardItem[], maxNewCards?: number): FlashcardItem[] {
  if (typeof maxNewCards !== 'number') return items;
  const reviewCards = items.filter((card) => Boolean(card.lastReviewedAt));
  const newCards = items.filter((card) => !card.lastReviewedAt).slice(0, maxNewCards);
  return [...reviewCards, ...newCards];
}

/** Phiên ôn tập thẻ đến hạn theo thuật toán SM-2 (lật thẻ + chấm 4 mức nhớ). */
export function FlashcardStudySession({
  deck,
  studyDecks,
  maxNewCards,
  studyAll = false,
  onExit,
}: {
  deck: FlashcardDeck;
  studyDecks?: FlashcardDeck[];
  maxNewCards?: number;
  studyAll?: boolean;
  onExit: () => void;
}) {
  const [cards, setCards] = useState<FlashcardItem[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [requeuedIds, setRequeuedIds] = useState<string[]>([]);
  const [struggledMap, setStruggledMap] = useState<Record<string, FlashcardItem>>({});
  const [error, setError] = useState<string | null>(null);

  const studyDeckIdsKey = studyDecks?.map((d) => d.id).join(',') ?? '';

  useEffect(() => {
    let alive = true;
    const loader =
      studyDecks && studyDecks.length > 0
        ? Promise.all(studyDecks.map((d) => FlashcardApiService.listDueCards(d.id))).then(
            (groups) => applyDailyNewCap(groups.flat(), maxNewCards),
          )
        : studyAll
          ? FlashcardApiService.listCards(deck.id)
          : FlashcardApiService.listDueCards(deck.id).then((list) =>
              applyDailyNewCap(list, maxNewCards),
            );
    loader
      .then((list) => {
        if (alive) setCards(list);
      })
      .catch((err) => {
        if (alive) setError(extractErrorMessage(err, 'Không tải được thẻ cần ôn.'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.id, studyAll, studyDeckIdsKey, maxNewCards]);

  const currentCard = cards[index] ?? null;
  const isFinished = !loading && (cards.length === 0 || index >= cards.length);

  const handleRate = useCallback(
    async (rating: FlashcardRating) => {
      if (!currentCard || submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        const updated = await FlashcardApiService.reviewCard(currentCard.id, rating);
        emitGamificationRefresh();
        setReviewedCount((c) => c + 1);
        setFlipped(false);
        if (rating === FlashcardRating.AGAIN || rating === FlashcardRating.HARD) {
          setStruggledMap((prev) => ({ ...prev, [updated.id]: updated }));
        }
        if (rating === FlashcardRating.AGAIN) {
          // Đưa thẻ vừa quên về cuối phiên để ôn lại ngay cho tới khi nhớ.
          setRequeuedIds((prev) => (prev.includes(updated.id) ? prev : [...prev, updated.id]));
          setCards((prev) => [...prev.slice(0, index), ...prev.slice(index + 1), updated]);
        } else {
          setIndex((i) => i + 1);
        }
      } catch (err) {
        setError(extractErrorMessage(err, 'Không lưu được kết quả ôn tập.'));
      } finally {
        setSubmitting(false);
      }
    },
    [currentCard, index, submitting],
  );

  const handlePrevCard = useCallback(() => {
    if (index <= 0 || submitting) return;
    setFlipped(false);
    setIndex((i) => Math.max(0, i - 1));
  }, [index, submitting]);

  const handleSkipNextCard = useCallback(() => {
    if (submitting || cards.length === 0) return;
    setFlipped(false);
    setIndex((i) => i + 1);
  }, [cards.length, submitting]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isFinished || !currentCard) return;
      if (event.code === FLIP_KEY_CODE) {
        event.preventDefault();
        setFlipped((f) => !f);
        return;
      }
      if (event.key === KeyboardKey.ARROW_LEFT) {
        event.preventDefault();
        handlePrevCard();
        return;
      }
      if (event.key === KeyboardKey.ARROW_RIGHT) {
        event.preventDefault();
        handleSkipNextCard();
        return;
      }
      if (!flipped) return;
      const option = RATING_OPTIONS.find((o) => o.shortcut === event.key);
      if (option) {
        event.preventDefault();
        void handleRate(option.rating);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, flipped, handlePrevCard, handleRate, handleSkipNextCard, isFinished]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-12 text-sm text-[var(--text-muted,#7A6B57)]">
        <Loader2 size={16} className="animate-spin" /> Đang chuẩn bị phiên ôn tập…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border,#E2D5B8)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--text-body,#2D1A10)] hover:border-[var(--gold,#B8893F)] cursor-pointer"
        >
          <ArrowLeft size={14} /> Quay lại bộ thẻ
        </button>

        <div className="text-xs font-semibold text-[var(--text-muted,#7A6B57)]">
          <span className="font-bold text-[var(--text-body,#2D1A10)]">{deck.title}</span>
          {!isFinished && (
            <>
              {' · '}
              <span className="font-[family-name:var(--font-mono)]">
                {index + 1} / {cards.length}
              </span>
            </>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}

      {isFinished ? (
        <StudyCompletedPanel
          reviewedCount={reviewedCount}
          struggledCount={Object.keys(struggledMap).length}
          onReviewStruggled={() => {
            const list = Object.values(struggledMap);
            if (list.length === 0) return;
            setCards(list);
            setIndex(0);
            setFlipped(false);
            setRequeuedIds([]);
            setStruggledMap({});
          }}
          onExit={onExit}
        />
      ) : (
        <div className="mx-auto max-w-2xl space-y-4">
          {/* Thanh tiến độ */}
          <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE0CB]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B8893F] to-[#7A1F24] transition-all duration-300"
              style={{ width: `${Math.round(((index + (flipped ? 0.5 : 0)) / cards.length) * 100)}%` }}
            />
          </div>

          <FlashcardFlipCard
            card={currentCard}
            flipped={flipped}
            isRequeued={Boolean(currentCard && requeuedIds.includes(currentCard.id))}
            onToggleFlip={() => setFlipped((f) => !f)}
          />

          {/* Thanh điều hướng chuyển thẻ tự do (không bắt buộc phải chấm độ khó) */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={index === 0 || submitting}
              onClick={handlePrevCard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border,#E2D5B8)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--text-body,#2D1A10)] transition hover:border-[var(--gold,#B8893F)] disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>Thẻ trước</span>
            </button>

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-5 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 cursor-pointer"
            >
              <span>{flipped ? 'Lật lại câu hỏi' : 'Xem đáp án'}</span>
              <kbd className="hidden sm:inline-flex rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#FFF6E3]">
                Space
              </kbd>
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={handleSkipNextCard}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border,#E2D5B8)] bg-white px-3.5 py-2 text-xs font-bold text-[var(--text-body,#2D1A10)] transition hover:border-[var(--gold,#B8893F)] disabled:opacity-40 cursor-pointer"
            >
              <span>{index + 1 >= cards.length ? 'Xong lượt' : 'Bỏ qua'}</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {/* Nút chấm điểm SM-2 khi đã lật xem đáp án */}
          {flipped && currentCard && (
            <Sm2RatingBar
              card={currentCard}
              submitting={submitting}
              onRate={(rating) => void handleRate(rating)}
            />
          )}
        </div>
      )}
    </div>
  );
}
