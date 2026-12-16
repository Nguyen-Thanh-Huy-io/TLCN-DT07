'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  X,
} from 'lucide-react';

export enum AppToastVariant {
  SUCCESS = 'SUCCESS',
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  NOTIFICATION = 'NOTIFICATION',
  LOADING = 'LOADING',
}

export interface AppToastInput {
  readonly id?: string;
  readonly variant: AppToastVariant;
  readonly title: string;
  readonly message?: string;
  readonly linkUrl?: string | null;
  readonly linkLabel?: string;
  readonly durationMs?: number;
  readonly onLinkClick?: () => void;
}

interface AppToastEntry extends Required<Pick<AppToastInput, 'id' | 'variant' | 'title' | 'durationMs'>> {
  readonly message?: string;
  readonly linkUrl?: string | null;
  readonly linkLabel?: string;
  readonly onLinkClick?: () => void;
}

enum ToastEventKind {
  UPSERT = 'UPSERT',
  DISMISS = 'DISMISS',
}

type ToastEvent =
  | { readonly kind: ToastEventKind.UPSERT; readonly entry: AppToastEntry }
  | { readonly kind: ToastEventKind.DISMISS; readonly id: string };

type ToastListener = (event: ToastEvent) => void;

const MAX_VISIBLE_TOASTS = 4;
const DEFAULT_DURATION_MS = 5000;
const NOTIFICATION_DURATION_MS = 5000;
const PERSISTENT_DURATION_MS = 0;
const AUDIO_STATE_SUSPENDED: AudioContextState = 'suspended';
const listeners = new Set<ToastListener>();
let toastSeq = 0;
let sharedAudioCtx: AudioContext | null = null;

/** Phát âm thanh "ting" nhẹ nhàng bằng Web Audio API (không cần file mp3 ngoài). */
function playToastChime(variant: AppToastVariant): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === AUDIO_STATE_SUSPENDED) {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const isError = variant === AppToastVariant.ERROR;
    const firstFreq = isError ? 440 : 880;
    const secondFreq = isError ? 349.23 : 1318.51;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(firstFreq, now);
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.34);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(secondFreq, now + 0.07);
    gain2.gain.setValueAtTime(0.001, now + 0.07);
    gain2.gain.exponentialRampToValueAtTime(0.11, now + 0.09);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.07);
    osc2.stop(now + 0.44);
  } catch {
    // Trình duyệt chưa cho phép phát âm thanh trước khi có tương tác — bỏ qua an toàn
  }
}

function resolveDurationMs(input: AppToastInput): number {
  if (input.variant === AppToastVariant.LOADING) {
    return input.durationMs ?? PERSISTENT_DURATION_MS;
  }
  if (input.durationMs !== undefined) return input.durationMs;
  return input.variant === AppToastVariant.NOTIFICATION
    ? NOTIFICATION_DURATION_MS
    : DEFAULT_DURATION_MS;
}

function emitToast(input: AppToastInput): string {
  toastSeq += 1;
  const id = input.id ?? `hisgo-toast-${Date.now()}-${toastSeq}`;
  if (typeof window === 'undefined') return id;
  const entry: AppToastEntry = {
    id,
    variant: input.variant,
    title: input.title,
    message: input.message,
    linkUrl: input.linkUrl,
    linkLabel: input.linkLabel,
    durationMs: resolveDurationMs(input),
    onLinkClick: input.onLinkClick,
  };
  if (entry.variant !== AppToastVariant.LOADING) {
    playToastChime(entry.variant);
  }
  listeners.forEach((listener) => listener({ kind: ToastEventKind.UPSERT, entry }));
  return id;
}

type ToastContentSpec =
  | string
  | {
      readonly title: string;
      readonly message?: string;
      readonly linkUrl?: string | null;
      readonly linkLabel?: string;
    };

function normalizeToastContent(spec: ToastContentSpec): {
  title: string;
  message?: string;
  linkUrl?: string | null;
  linkLabel?: string;
} {
  return typeof spec === 'string' ? { title: spec } : spec;
}

export interface ToastPromiseMessages<T> {
  readonly loading: string | { readonly title: string; readonly message?: string };
  readonly success: ToastContentSpec | ((value: T) => ToastContentSpec);
  readonly error: ToastContentSpec | ((err: unknown) => ToastContentSpec);
}

export const appToast = {
  success(
    title: string,
    message?: string,
    options?: Omit<AppToastInput, 'variant' | 'title' | 'message'>,
  ) {
    return emitToast({ variant: AppToastVariant.SUCCESS, title, message, ...options });
  },
  info(
    title: string,
    message?: string,
    options?: Omit<AppToastInput, 'variant' | 'title' | 'message'>,
  ) {
    return emitToast({ variant: AppToastVariant.INFO, title, message, ...options });
  },
  warning(
    title: string,
    message?: string,
    options?: Omit<AppToastInput, 'variant' | 'title' | 'message'>,
  ) {
    return emitToast({ variant: AppToastVariant.WARNING, title, message, ...options });
  },
  error(
    title: string,
    message?: string,
    options?: Omit<AppToastInput, 'variant' | 'title' | 'message'>,
  ) {
    return emitToast({ variant: AppToastVariant.ERROR, title, message, ...options });
  },
  loading(
    title: string,
    message?: string,
    options?: Omit<AppToastInput, 'variant' | 'title' | 'message'>,
  ): string {
    return emitToast({ variant: AppToastVariant.LOADING, title, message, ...options });
  },
  update(
    id: string,
    patch: Partial<Omit<AppToastInput, 'id'>> & {
      readonly variant: AppToastVariant;
      readonly title: string;
    },
  ): void {
    emitToast({ ...patch, id });
  },
  dismiss(id: string): void {
    if (typeof window === 'undefined') return;
    listeners.forEach((listener) => listener({ kind: ToastEventKind.DISMISS, id }));
  },
  async promise<T>(
    promise: Promise<T>,
    messages: ToastPromiseMessages<T>,
  ): Promise<T> {
    const loadingSpec =
      typeof messages.loading === 'string'
        ? { title: messages.loading }
        : messages.loading;
    const toastId = this.loading(loadingSpec.title, loadingSpec.message);
    try {
      const value = await promise;
      const rawSuccess =
        typeof messages.success === 'function'
          ? messages.success(value)
          : messages.success;
      const resolved = normalizeToastContent(rawSuccess);
      this.update(toastId, {
        variant: AppToastVariant.SUCCESS,
        title: resolved.title,
        message: resolved.message,
        linkUrl: resolved.linkUrl,
        linkLabel: resolved.linkLabel,
      });
      return value;
    } catch (err) {
      const rawError =
        typeof messages.error === 'function' ? messages.error(err) : messages.error;
      const resolved = normalizeToastContent(rawError);
      this.update(toastId, {
        variant: AppToastVariant.ERROR,
        title: resolved.title,
        message: resolved.message,
        linkUrl: resolved.linkUrl,
        linkLabel: resolved.linkLabel,
      });
      throw err;
    }
  },
  notification(input: {
    id?: string;
    title: string;
    message?: string;
    linkUrl?: string | null;
    onLinkClick?: () => void;
  }) {
    return emitToast({
      id: input.id ? `notif-${input.id}` : undefined,
      variant: AppToastVariant.NOTIFICATION,
      title: input.title,
      message: input.message,
      linkUrl: input.linkUrl,
      linkLabel: 'Xem ngay',
      onLinkClick: input.onLinkClick,
    });
  },
};

interface VariantVisual {
  readonly icon: React.ReactNode;
  readonly iconBgClass: string;
  readonly accentBarClass: string;
}

function resolveVariantVisual(variant: AppToastVariant): VariantVisual {
  switch (variant) {
    case AppToastVariant.SUCCESS:
      return {
        icon: <CheckCircle2 size={20} className="text-emerald-700" />,
        iconBgClass: 'bg-emerald-50 ring-1 ring-emerald-200/80',
        accentBarClass: 'bg-emerald-600',
      };
    case AppToastVariant.WARNING:
      return {
        icon: <AlertTriangle size={20} className="text-amber-700" />,
        iconBgClass: 'bg-amber-50 ring-1 ring-amber-200/80',
        accentBarClass: 'bg-amber-600',
      };
    case AppToastVariant.ERROR:
      return {
        icon: <AlertCircle size={20} className="text-rose-700" />,
        iconBgClass: 'bg-rose-50 ring-1 ring-rose-200/80',
        accentBarClass: 'bg-rose-600',
      };
    case AppToastVariant.NOTIFICATION:
      return {
        icon: <Bell size={20} className="text-[#7A1F24]" />,
        iconBgClass: 'bg-[#F8EFE0] ring-1 ring-[#DEC8A1]',
        accentBarClass: 'bg-[#7A1F24]',
      };
    case AppToastVariant.LOADING:
      return {
        icon: <Loader2 size={20} className="animate-spin text-[#7A1F24]" />,
        iconBgClass: 'bg-[#F8EFE0] ring-1 ring-[#DEC8A1]',
        accentBarClass: 'bg-[#B8893F]',
      };
    default:
      return {
        icon: <Info size={20} className="text-sky-700" />,
        iconBgClass: 'bg-sky-50 ring-1 ring-sky-200/80',
        accentBarClass: 'bg-sky-600',
      };
  }
}

function ToastCard({
  entry,
  onDismiss,
}: {
  readonly entry: AppToastEntry;
  readonly onDismiss: (id: string) => void;
}) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visual = resolveVariantVisual(entry.variant);

  const startTimer = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (entry.durationMs <= 0) {
      timerRef.current = null;
      return;
    }
    timerRef.current = setTimeout(() => {
      onDismiss(entry.id);
    }, entry.durationMs);
  }, [entry.durationMs, entry.id, onDismiss]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    startTimer();
    return stopTimer;
  }, [startTimer, stopTimer]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -24, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: -20, scale: 0.96 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      onMouseEnter={stopTimer}
      onMouseLeave={startTimer}
      role="status"
      aria-live="polite"
      className="pointer-events-auto relative overflow-hidden rounded-2xl border border-[#D8C5A0] bg-[#FFFDF8]/98 p-4 pl-5 shadow-[0_18px_44px_rgba(61,32,20,0.22)] backdrop-blur-md"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-1.5 ${visual.accentBarClass}`}
      />
      <div className="flex items-start gap-3.5">
        <span
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${visual.iconBgClass}`}
        >
          {visual.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <strong className="text-[15px] leading-snug font-extrabold text-[#2D1A10]">
              {entry.title}
            </strong>
            <button
              type="button"
              onClick={() => onDismiss(entry.id)}
              aria-label="Đóng thông báo"
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#7C6B5B] transition hover:bg-[#F3E9D4] hover:text-[#2D1A10]"
            >
              <X size={15} />
            </button>
          </div>
          {entry.message && (
            <p className="mt-1.5 line-clamp-3 text-[13.5px] leading-relaxed text-[#5C4C3C]">
              {entry.message}
            </p>
          )}
          {entry.linkUrl && (
            <div className="mt-2.5">
              <Link
                href={entry.linkUrl}
                onClick={() => {
                  entry.onLinkClick?.();
                  onDismiss(entry.id);
                }}
                className="inline-flex items-center gap-1 text-[13px] font-bold text-[#7A1F24] hover:underline"
              >
                <span>{entry.linkLabel ?? 'Xem ngay'}</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          )}
        </div>
      </div>
      {entry.durationMs > 0 && (
        <motion.span
          key={`${entry.id}-${entry.variant}-${entry.durationMs}`}
          aria-hidden="true"
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: entry.durationMs / 1000, ease: 'linear' }}
          className={`absolute right-0 bottom-0 left-1.5 h-1 origin-left opacity-70 ${visual.accentBarClass}`}
        />
      )}
    </motion.div>
  );
}

/**
 * Vùng hiển thị popup thông báo nổi toàn cục ở góc dưới bên trái màn hình.
 * Không đè lên nút AI Chat & Lên đầu trang (nằm góc dưới bên phải).
 */
export function AppToastHost() {
  const [toasts, setToasts] = useState<AppToastEntry[]>([]);

  const handleDismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const onToast: ToastListener = (event) => {
      if (event.kind === ToastEventKind.DISMISS) {
        setToasts((prev) => prev.filter((item) => item.id !== event.id));
        return;
      }
      const { entry } = event;
      setToasts((prev) => {
        const existsIdx = prev.findIndex((item) => item.id === entry.id);
        if (existsIdx >= 0) {
          const updated = [...prev];
          updated[existsIdx] = entry;
          return updated;
        }
        return [...prev, entry].slice(-MAX_VISIBLE_TOASTS);
      });
    };
    listeners.add(onToast);
    return () => {
      listeners.delete(onToast);
    };
  }, []);

  return (
    <div
      aria-label="Thông báo hệ thống"
      className="pointer-events-none fixed bottom-6 left-6 z-[110] flex w-[calc(100vw-3rem)] max-w-md flex-col gap-3"
    >
      <AnimatePresence initial={false}>
        {toasts.map((entry) => (
          <ToastCard key={entry.id} entry={entry} onDismiss={handleDismiss} />
        ))}
      </AnimatePresence>
    </div>
  );
}
