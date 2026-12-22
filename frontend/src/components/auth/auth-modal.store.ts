'use client';

import { useSyncExternalStore } from 'react';

export enum AuthModalTab {
  LOGIN = 'LOGIN',
  REGISTER = 'REGISTER',
}

export interface AuthModalState {
  open: boolean;
  tab: AuthModalTab;
  redirectTo: string;
}

const DEFAULT_STATE: AuthModalState = {
  open: false,
  tab: AuthModalTab.LOGIN,
  redirectTo: '/',
};

let currentState: AuthModalState = DEFAULT_STATE;
const listeners = new Set<() => void>();

function emitChange() {
  listeners.forEach((listener) => listener());
}

export function openAuthModal(options?: {
  tab?: AuthModalTab;
  redirectTo?: string;
}): void {
  const fallbackRedirect =
    typeof window !== 'undefined'
      ? `${window.location.pathname}${window.location.search}` || '/'
      : '/';

  currentState = {
    open: true,
    tab: options?.tab ?? AuthModalTab.LOGIN,
    redirectTo: options?.redirectTo || fallbackRedirect,
  };
  emitChange();
}

export function switchAuthModalTab(tab: AuthModalTab): void {
  if (!currentState.open || currentState.tab === tab) return;
  currentState = { ...currentState, tab };
  emitChange();
}

export function closeAuthModal(): void {
  if (!currentState.open) return;
  currentState = { ...currentState, open: false };
  emitChange();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): AuthModalState {
  return currentState;
}

export function useAuthModalState(): AuthModalState {
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_STATE);
}
