'use client';

import React, { useEffect, useState } from 'react';
import { HelpCircle } from 'lucide-react';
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
}

export function GuidedTourButton({
  tourId,
  variant = TourButtonVariant.LIGHT_TOOLBAR,
  label = 'Hướng dẫn',
  className = '',
}: GuidedTourButtonProps) {
  const [hasSeen, setHasSeen] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [activeSteps, setActiveSteps] = useState<TourStep[]>(() => [
    ...GUIDED_TOUR_REGISTRY[tourId].steps,
  ]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        setHasSeen(hasSeenTour(tourId));
      }
    });
    return () => {
      active = false;
    };
  }, [tourId]);

  const handleOpenTour = () => {
    const allSteps = GUIDED_TOUR_REGISTRY[tourId].steps;
    const visibleSteps = resolveVisibleTourSteps(allSteps);
    setActiveSteps(visibleSteps.length > 0 ? visibleSteps : [...allSteps]);
    markTourSeen(tourId);
    setHasSeen(true);
    setSessionKey((prev) => prev + 1);
    setIsOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpenTour}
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
