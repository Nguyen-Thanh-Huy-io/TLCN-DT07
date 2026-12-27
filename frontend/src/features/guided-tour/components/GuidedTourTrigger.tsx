'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { useAuthSession } from '@/services/auth/use-auth-session';
import {
  GUIDED_TOUR_REGISTRY,
  hasSeenTour,
  markTourSeen,
  resolveVisibleTourSteps,
  type TourId,
  type TourStep,
} from '../utils/tour.registry';
import { GuidedTourOverlay } from './GuidedTourOverlay';

export enum TourButtonVariant {
  DARK_HERO = 'DARK_HERO',
  LIGHT_TOOLBAR = 'LIGHT_TOOLBAR',
}

export const HISGO_OPEN_TOUR_EVENT = 'hisgo:open-guided-tour';

export function dispatchOpenGuidedTour(tourId: TourId): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ tourId: TourId }>(HISGO_OPEN_TOUR_EVENT, {
      detail: { tourId },
    }),
  );
}

const MOUSE_POINTER_TYPE = 'mouse';
const AUTO_HOVER_READY_DELAY_MS = 450;

const VARIANT_CLASSES: Record<TourButtonVariant, string> = {
  [TourButtonVariant.DARK_HERO]:
    'inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#F5EEDC]/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#FFF8EC] transition hover:bg-white/20',
  [TourButtonVariant.LIGHT_TOOLBAR]:
    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D7C7B2] bg-[#FFFDF9] px-3 py-1.5 text-xs font-semibold text-[#4C5855] transition hover:border-[#C5A059] hover:text-[#1F2A2B]',
};

interface GuidedTourButtonProps {
  readonly tourId: TourId;
  readonly variant?: TourButtonVariant;
  readonly label?: string;
  readonly className?: string;
  /** Cho phép tự động chạy hướng dẫn 1 lần đầu khi người dùng đã đăng nhập di chuột vào trang. */
  readonly autoStartOnFirstHover?: boolean;
}

export function GuidedTourButton({
  tourId,
  variant = TourButtonVariant.LIGHT_TOOLBAR,
  label = 'Hướng dẫn',
  className = '',
  autoStartOnFirstHover = true,
}: GuidedTourButtonProps) {
  const user = useAuthSession();
  const userId = user?.id ?? null;

  const [hasSeen, setHasSeen] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [activeSteps, setActiveSteps] = useState<TourStep[]>(() => [
    ...GUIDED_TOUR_REGISTRY[tourId].steps,
  ]);
  const autoTriggeredRef = useRef(false);

  const openTour = useCallback(() => {
    const allSteps = GUIDED_TOUR_REGISTRY[tourId].steps;
    const visibleSteps = resolveVisibleTourSteps(allSteps);
    setActiveSteps(visibleSteps.length > 0 ? visibleSteps : [...allSteps]);
    markTourSeen(tourId, userId);
    setHasSeen(true);
    setSessionKey((prev) => prev + 1);
    setIsOpen(true);
  }, [tourId, userId]);

  useEffect(() => {
    autoTriggeredRef.current = false;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        setHasSeen(hasSeenTour(tourId, userId));
      }
    });
    return () => {
      active = false;
    };
  }, [tourId, userId]);

  // Tự động chạy hướng dẫn 1 lần đầu khi người dùng ĐÃ ĐĂNG NHẬP và di chuột (hover) vào trang
  useEffect(() => {
    if (
      !autoStartOnFirstHover ||
      !userId ||
      isOpen ||
      autoTriggeredRef.current ||
      (typeof navigator !== 'undefined' && navigator.webdriver)
    ) {
      return;
    }
    if (hasSeenTour(tourId, userId)) {
      return;
    }

    let listenerAttached = false;
    const handleFirstHover = (event: PointerEvent) => {
      if (event.pointerType !== MOUSE_POINTER_TYPE || autoTriggeredRef.current) {
        return;
      }
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) {
        return;
      }
      autoTriggeredRef.current = true;
      window.removeEventListener('pointermove', handleFirstHover);
      openTour();
    };

    const readyTimer = window.setTimeout(() => {
      if (hasSeenTour(tourId, userId) || autoTriggeredRef.current) return;
      listenerAttached = true;
      window.addEventListener('pointermove', handleFirstHover, { passive: true });
    }, AUTO_HOVER_READY_DELAY_MS);

    return () => {
      window.clearTimeout(readyTimer);
      if (listenerAttached) {
        window.removeEventListener('pointermove', handleFirstHover);
      }
    };
  }, [autoStartOnFirstHover, isOpen, openTour, tourId, userId]);

  useEffect(() => {
    const handleExternalOpen = (event: Event) => {
      if (!(event instanceof CustomEvent)) return;
      const requestedTourId = (event.detail as { tourId?: TourId } | undefined)?.tourId;
      if (requestedTourId === tourId) {
        openTour();
      }
    };
    window.addEventListener(HISGO_OPEN_TOUR_EVENT, handleExternalOpen);
    return () => window.removeEventListener(HISGO_OPEN_TOUR_EVENT, handleExternalOpen);
  }, [openTour, tourId]);

  return (
    <>
      <button
        type="button"
        onClick={openTour}
        data-testid={`btn-guided-tour-${tourId}`}
        className={`${VARIANT_CLASSES[variant]} relative ${className}`}
      >
        <HelpCircle size={14} />
        <span>{label}</span>
        {!hasSeen ? (
          <span
            data-testid="tour-unread-dot"
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-[#E2B86B] ring-2 ring-[#E2B86B]/30"
          />
        ) : null}
      </button>

      <GuidedTourOverlay
        key={sessionKey}
        isOpen={isOpen}
        steps={activeSteps}
        onClose={() => setIsOpen(false)}
        onComplete={() => setIsOpen(false)}
      />
    </>
  );
}
