import { beforeEach, describe, expect, it, vi } from 'vitest';
import { REMINDER_PREF_STORAGE_KEY } from '@/features/flashcards/constants/flashcard.constants';
import {
  DEFAULT_FLASHCARD_REMINDER_PREF,
  FLASHCARD_REMINDER_PREF_EVENT,
  isReminderTimeReached,
  readFlashcardReminderPref,
  shouldShowFlashcardReminder,
  writeFlashcardReminderPref,
  type ReminderPreference,
} from '@/features/flashcards/utils/flashcard-reminder-pref.util';

describe('flashcard-reminder-pref.util', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns default preference when storage is empty or malformed', () => {
    expect(readFlashcardReminderPref()).toEqual(DEFAULT_FLASHCARD_REMINDER_PREF);

    window.localStorage.setItem(REMINDER_PREF_STORAGE_KEY, '{invalid-json');
    expect(readFlashcardReminderPref()).toEqual(DEFAULT_FLASHCARD_REMINDER_PREF);
  });

  it('persists preference to localStorage and dispatches custom event', () => {
    const nextPref: ReminderPreference = { enabled: false, time: '21:00' };
    const handler = vi.fn();
    window.addEventListener(FLASHCARD_REMINDER_PREF_EVENT, handler);

    writeFlashcardReminderPref(nextPref);

    expect(window.localStorage.getItem(REMINDER_PREF_STORAGE_KEY)).toBe(JSON.stringify(nextPref));
    expect(readFlashcardReminderPref()).toEqual(nextPref);
    expect(handler).toHaveBeenCalledTimes(1);
    const receivedEvent = handler.mock.calls[0][0] as CustomEvent<ReminderPreference>;
    expect(receivedEvent.detail).toEqual(nextPref);

    window.removeEventListener(FLASHCARD_REMINDER_PREF_EVENT, handler);
  });

  it('hides reminder when toggle is disabled even with due cards after scheduled time', () => {
    const afterScheduled = new Date(2026, 11, 26, 20, 0, 0);
    const pref: ReminderPreference = { enabled: false, time: '19:30' };

    expect(shouldShowFlashcardReminder({ dueCount: 5 }, pref, afterScheduled)).toBe(false);
    expect(shouldShowFlashcardReminder({ dueCards: 5 }, pref, afterScheduled)).toBe(false);
  });

  it('hides reminder when enabled but before scheduled time', () => {
    const beforeScheduled = new Date(2026, 11, 26, 19, 29, 0);
    const pref: ReminderPreference = { enabled: true, time: '19:30' };

    expect(isReminderTimeReached('19:30', beforeScheduled)).toBe(false);
    expect(shouldShowFlashcardReminder({ dueCount: 4 }, pref, beforeScheduled)).toBe(false);
  });

  it('shows reminder when enabled at or after scheduled time with due cards > 0', () => {
    const atScheduled = new Date(2026, 11, 26, 19, 30, 0);
    const afterScheduled = new Date(2026, 11, 26, 22, 15, 0);
    const pref: ReminderPreference = { enabled: true, time: '19:30' };

    expect(isReminderTimeReached('19:30', atScheduled)).toBe(true);
    expect(shouldShowFlashcardReminder({ dueCount: 3 }, pref, atScheduled)).toBe(true);
    expect(shouldShowFlashcardReminder({ dueCards: 2 }, pref, afterScheduled)).toBe(true);
  });

  it('hides reminder when due cards are zero or reminder is null/undefined', () => {
    const afterScheduled = new Date(2026, 11, 26, 20, 0, 0);
    const pref: ReminderPreference = { enabled: true, time: '19:30' };

    expect(shouldShowFlashcardReminder({ dueCount: 0 }, pref, afterScheduled)).toBe(false);
    expect(shouldShowFlashcardReminder({ dueCards: 0 }, pref, afterScheduled)).toBe(false);
    expect(shouldShowFlashcardReminder(null, pref, afterScheduled)).toBe(false);
    expect(shouldShowFlashcardReminder(undefined, pref, afterScheduled)).toBe(false);
  });
});
