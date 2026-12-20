export const FLASHCARD_API = {
  DECKS: '/flashcards/decks',
  DECKS_BATCH: '/flashcards/decks/batch',
  DECK_CARDS_BATCH: (deckId: string) => `/flashcards/decks/${deckId}/cards/batch`,
  GENERATE_PREVIEW: '/flashcards/generate-preview',
  DECK: (deckId: string) => `/flashcards/decks/${deckId}`,
  DECK_CARDS: (deckId: string) => `/flashcards/decks/${deckId}/cards`,
  DECK_DUE: (deckId: string) => `/flashcards/decks/${deckId}/due`,
  CARD: (cardId: string) => `/flashcards/cards/${cardId}`,
  CARD_REVIEW: (cardId: string) => `/flashcards/cards/${cardId}/review`,
} as const;

export enum FlashcardRating {
  AGAIN = 'AGAIN',
  HARD = 'HARD',
  GOOD = 'GOOD',
  EASY = 'EASY',
}

export enum AiGeneratorEngine {
  GEMINI_FLASH = 'GEMINI_FLASH',
  HEURISTIC = 'HEURISTIC',
}

export const AI_CARD_COUNT_OPTIONS = [5, 10, 15, 20] as const;

export const AI_SUGGESTED_TOPICS = [
  'Chiến thắng Bạch Đằng năm 938',
  'Triều Trần & 3 lần kháng chiến chống Nguyên - Mông',
  'Khởi nghĩa Lam Sơn (1418–1427)',
  'Phong trào Tây Sơn & Quang Trung',
  'Cách mạng tháng Tám năm 1945',
  'Chiến dịch Điện Biên Phủ năm 1954',
] as const;

export const DEFAULT_NOTE_DECK_TITLE = 'Ghi chú ôn tập';
export const FLIP_KEY_CODE = 'Space';
export const AGAIN_RETRY_MINUTES = 10;
export const LEECH_EASE_FACTOR_THRESHOLD = 1.7;
export const ESTIMATED_SECONDS_PER_CARD = 20;
export const REMINDER_PREF_STORAGE_KEY = 'hisgo_flashcard_reminder_pref_v1';
export const DAILY_NEW_LIMIT_STORAGE_KEY = 'hisgo_flashcard_daily_new_limit_v1';
export const DAILY_NEW_CARD_LIMIT_OPTIONS = [5, 10, 20] as const;
export const DEFAULT_DAILY_NEW_CARD_LIMIT = 20;

export const REMINDER_TIME_PRESETS = [
  { value: '08:00', label: '08:00 · Buổi sáng' },
  { value: '12:30', label: '12:30 · Nghỉ trưa' },
  { value: '19:30', label: '19:30 · Buổi tối' },
  { value: '21:00', label: '21:00 · Trước khi ngủ' },
] as const;

export function estimateReviewMinutes(cardCount: number): number {
  if (cardCount <= 0) return 0;
  return Math.max(1, Math.round((cardCount * ESTIMATED_SECONDS_PER_CARD) / 60));
}

export function formatNextDueLabel(isoDate?: string | null): string | null {
  if (!isoDate) return null;
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) return 'ngay bây giờ';

  const diffHours = Math.round(diffMs / 3_600_000);
  if (diffHours < 1) return 'trong vòng 1 giờ tới';
  if (diffHours < 24 && target.getDate() === now.getDate()) {
    const hh = String(target.getHours()).padStart(2, '0');
    const mm = String(target.getMinutes()).padStart(2, '0');
    return `hôm nay lúc ${hh}:${mm}`;
  }
  const diffDays = Math.max(1, Math.round(diffMs / 86_400_000));
  if (diffDays === 1) return 'ngày mai';
  if (diffDays < 30) return `sau ${diffDays} ngày`;
  return target.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

export interface Sm2CardPreviewState {
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
}

/** Nhận diện thẻ "hay quên" (leech) khi easeFactor tụt sâu sau nhiều lần bấm Quên/Khó. */
export function isLeechCard(card: Pick<Sm2CardPreviewState, 'easeFactor'> | null | undefined): boolean {
  return Boolean(card && card.easeFactor <= LEECH_EASE_FACTOR_THRESHOLD);
}

/** Tính trước số ngày hẹn ôn tiếp theo cho từng mức đánh giá (khớp backend Sm2Scheduler). */
export function previewNextIntervalDays(
  card: Sm2CardPreviewState,
  rating: FlashcardRating,
): number {
  const { repetitions, intervalDays, easeFactor } = card;
  switch (rating) {
    case FlashcardRating.AGAIN:
      return 0;
    case FlashcardRating.HARD:
      return repetitions === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
    case FlashcardRating.GOOD:
      if (repetitions === 0) return 1;
      if (repetitions === 1) return 6;
      return Math.max(1, Math.round(intervalDays * easeFactor));
    case FlashcardRating.EASY:
      return repetitions === 0
        ? 4
        : Math.max(intervalDays + 1, Math.round(intervalDays * easeFactor * 1.3));
  }
}

/** Định dạng khoảng thời gian ôn tiếp theo dễ đọc cho người học (vd: 10 phút, 1 ngày, 2 tháng). */
export function formatReviewInterval(intervalDays: number): string {
  if (intervalDays <= 0) return `${AGAIN_RETRY_MINUTES} phút`;
  if (intervalDays < 30) return `${intervalDays} ngày`;
  if (intervalDays < 365) {
    const months = Math.round((intervalDays / 30) * 10) / 10;
    return `${months} tháng`;
  }
  const years = Math.round((intervalDays / 365) * 10) / 10;
  return `${years} năm`;
}

export const RATING_OPTIONS: ReadonlyArray<{
  rating: FlashcardRating;
  label: string;
  shortcut: string;
  dotClass: string;
  timeClass: string;
  buttonClass: string;
}> = [
  {
    rating: FlashcardRating.AGAIN,
    label: 'Quên',
    shortcut: '1',
    dotClass: 'bg-rose-500',
    timeClass: 'text-rose-700',
    buttonClass:
      'border-[var(--border,#E2D5B8)] bg-white text-[var(--text-body,#2D1A10)] hover:border-rose-400 hover:bg-rose-50/70',
  },
  {
    rating: FlashcardRating.HARD,
    label: 'Khó',
    shortcut: '2',
    dotClass: 'bg-amber-500',
    timeClass: 'text-amber-700',
    buttonClass:
      'border-[var(--border,#E2D5B8)] bg-white text-[var(--text-body,#2D1A10)] hover:border-amber-400 hover:bg-amber-50/70',
  },
  {
    rating: FlashcardRating.GOOD,
    label: 'Nhớ',
    shortcut: '3',
    dotClass: 'bg-emerald-600',
    timeClass: 'text-emerald-700',
    buttonClass:
      'border-[var(--border,#E2D5B8)] bg-white text-[var(--text-body,#2D1A10)] hover:border-emerald-500 hover:bg-emerald-50/70',
  },
  {
    rating: FlashcardRating.EASY,
    label: 'Dễ',
    shortcut: '4',
    dotClass: 'bg-sky-600',
    timeClass: 'text-sky-700',
    buttonClass:
      'border-[var(--border,#E2D5B8)] bg-white text-[var(--text-body,#2D1A10)] hover:border-sky-500 hover:bg-sky-50/70',
  },
];
