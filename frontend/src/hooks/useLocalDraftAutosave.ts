'use client';

import { useCallback, useEffect, useState } from 'react';

export const ARTICLE_DRAFT_KEY_PREFIX = 'hisgo:article-draft:';
export const TIMELINE_DRAFT_KEY_PREFIX = 'hisgo:timeline-draft:';
export const DEFAULT_DRAFT_DEBOUNCE_MS = 1500;

export interface StoredDraftPayload<T> {
  savedAt: number;
  data: T;
}

interface UseLocalDraftAutosaveOptions<T> {
  storageKey: string;
  data: T;
  enabled?: boolean;
  isDirty?: boolean;
  debounceMs?: number;
}

interface UseLocalDraftAutosaveResult<T> {
  restoredAt: number | null;
  restoredData: T | null;
  clearDraft: () => void;
  discardRestoredDraft: () => void;
}

interface KeyedDraftState<T> {
  key: string;
  draft: StoredDraftPayload<T> | null;
}

export function formatDraftSavedTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isStoredDraftPayload<T>(value: unknown): value is StoredDraftPayload<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'savedAt' in value &&
    'data' in value &&
    typeof value.savedAt === 'number' &&
    Number.isFinite(value.savedAt)
  );
}

export function readStoredDraft<T>(storageKey: string): StoredDraftPayload<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isStoredDraftPayload<T>(parsed)) {
      return null;
    }
    return { savedAt: parsed.savedAt, data: parsed.data };
  } catch {
    return null;
  }
}

export function writeStoredDraft<T>(storageKey: string, data: T): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const payload: StoredDraftPayload<T> = {
      savedAt: Date.now(),
      data,
    };
    window.localStorage.setItem(storageKey, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function removeStoredDraft(storageKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignore storage removal errors (e.g. private browsing restrictions).
  }
}

export function useLocalDraftAutosave<T>({
  storageKey,
  data,
  enabled = true,
  isDirty = true,
  debounceMs = DEFAULT_DRAFT_DEBOUNCE_MS,
}: UseLocalDraftAutosaveOptions<T>): UseLocalDraftAutosaveResult<T> {
  const [restoredState, setRestoredState] = useState<KeyedDraftState<T>>(() => ({
    key: storageKey,
    draft: enabled ? readStoredDraft<T>(storageKey) : null,
  }));

  useEffect(() => {
    if (!enabled || !isDirty) return;
    const timer = window.setTimeout(() => {
      writeStoredDraft(storageKey, data);
    }, debounceMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [storageKey, data, enabled, isDirty, debounceMs]);

  const clearDraft = useCallback(() => {
    removeStoredDraft(storageKey);
    setRestoredState({ key: storageKey, draft: null });
  }, [storageKey]);

  const discardRestoredDraft = useCallback(() => {
    removeStoredDraft(storageKey);
    setRestoredState({ key: storageKey, draft: null });
  }, [storageKey]);

  const activeDraft =
    enabled && restoredState.key === storageKey ? restoredState.draft : null;

  return {
    restoredAt: activeDraft?.savedAt ?? null,
    restoredData: activeDraft?.data ?? null,
    clearDraft,
    discardRestoredDraft,
  };
}
