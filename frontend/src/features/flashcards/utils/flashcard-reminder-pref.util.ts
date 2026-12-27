import { REMINDER_PREF_STORAGE_KEY } from '../constants/flashcard.constants';

export interface ReminderPreference {
  enabled: boolean;
  time: string;
}

export const FLASHCARD_REMINDER_PREF_EVENT = 'hisgo:flashcard-reminder-pref-changed';

export const DEFAULT_FLASHCARD_REMINDER_PREF: ReminderPreference = {
  enabled: true,
  time: '19:30',
};

const TIME_HHMM_REGEX = /^(\d{1,2}):(\d{2})$/;

function parseTimeToMinutes(timeHHmm: string): number | null {
  if (typeof timeHHmm !== 'string') return null;
  const match = TIME_HHMM_REGEX.exec(timeHHmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return hours * 60 + minutes;
}

export function readFlashcardReminderPref(): ReminderPreference {
  if (typeof window === 'undefined') return DEFAULT_FLASHCARD_REMINDER_PREF;
  try {
    const raw = window.localStorage.getItem(REMINDER_PREF_STORAGE_KEY);
    if (!raw) return DEFAULT_FLASHCARD_REMINDER_PREF;
    const parsed = JSON.parse(raw) as Partial<ReminderPreference>;
    const time =
      typeof parsed.time === 'string' && parseTimeToMinutes(parsed.time) !== null
        ? parsed.time.trim()
        : DEFAULT_FLASHCARD_REMINDER_PREF.time;
    return {
      enabled:
        typeof parsed.enabled === 'boolean'
          ? parsed.enabled
          : DEFAULT_FLASHCARD_REMINDER_PREF.enabled,
      time,
    };
  } catch {
    return DEFAULT_FLASHCARD_REMINDER_PREF;
  }
}

export function writeFlashcardReminderPref(pref: ReminderPreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMINDER_PREF_STORAGE_KEY, JSON.stringify(pref));
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
  window.dispatchEvent(
    new CustomEvent<ReminderPreference>(FLASHCARD_REMINDER_PREF_EVENT, {
      detail: pref,
    }),
  );
}

export function isReminderTimeReached(timeHHmm: string, now: Date = new Date()): boolean {
  const scheduledMinutes = parseTimeToMinutes(timeHHmm);
  if (scheduledMinutes === null) return false;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  return currentMinutes >= scheduledMinutes;
}

export function shouldShowFlashcardReminder(
  reminder: { dueCards?: number; dueCount?: number } | null | undefined,
  pref: ReminderPreference,
  now?: Date,
): boolean {
  if (!pref.enabled || !reminder) return false;
  const due = reminder.dueCount ?? reminder.dueCards ?? 0;
  if (due <= 0) return false;
  return isReminderTimeReached(pref.time, now);
}
