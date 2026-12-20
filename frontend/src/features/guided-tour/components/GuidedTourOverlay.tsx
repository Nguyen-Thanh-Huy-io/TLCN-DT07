'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, ChevronLeft, X } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import {
  computeTourPopoverPosition,
  type RectBox,
  type TourStep,
} from '../utils/tour.registry';

interface GuidedTourOverlayProps {
  readonly isOpen: boolean;
  readonly steps: readonly TourStep[];
  readonly onClose: () => void;
  readonly onComplete: () => void;
}

interface TourLayoutState {
  readonly targetRect: RectBox | null;
  readonly top: number;
  readonly left: number;
}

const DEFAULT_PADDING = 8;
const POPOVER_FALLBACK_WIDTH = 340;
const POPOVER_FALLBACK_HEIGHT = 210;

function computeCenteredLayout(): TourLayoutState {
  if (typeof window === 'undefined') {
    return { targetRect: null, top: 120, left: 24 };
  }
  return {
    targetRect: null,
    top: Math.max(16, (window.innerHeight - POPOVER_FALLBACK_HEIGHT) / 2),
    left: Math.max(16, (window.innerWidth - POPOVER_FALLBACK_WIDTH) / 2),
  };
}

function measureStepLayout(
  step: TourStep,
  popoverEl: HTMLDivElement | null,
): TourLayoutState {
  const el = document.querySelector<HTMLElement>(step.selector);
  if (!el) return computeCenteredLayout();

  const raw = el.getBoundingClientRect();
  const padding = step.padding ?? DEFAULT_PADDING;
  const targetRect: RectBox = {
    top: Math.max(4, raw.top - padding),
    left: Math.max(4, raw.left - padding),
    width: Math.max(0, raw.width + padding * 2),
    height: Math.max(0, raw.height + padding * 2),
  };

  const popRect = popoverEl?.getBoundingClientRect();
  const pos = computeTourPopoverPosition(
    targetRect,
    {
      width: popRect?.width || POPOVER_FALLBACK_WIDTH,
      height: popRect?.height || POPOVER_FALLBACK_HEIGHT,
    },
    { width: window.innerWidth, height: window.innerHeight },
    step.placement,
  );

  return { targetRect, top: pos.top, left: pos.left };
}

export function GuidedTourOverlay({
  isOpen,
  steps,
  onClose,
  onComplete,
}: GuidedTourOverlayProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [layout, setLayout] = useState<TourLayoutState>(computeCenteredLayout);
  const popoverRef = useRef<HTMLDivElement>(null);

  const safeIndex = Math.min(stepIndex, Math.max(0, steps.length - 1));
  const activeStep = steps[safeIndex] ?? null;
  const isLastStep = safeIndex >= steps.length - 1;

  useEffect(() => {
    if (!isOpen || !activeStep) return;
    let active = true;

    const targetEl = document.querySelector<HTMLElement>(activeStep.selector);
    if (targetEl && typeof targetEl.scrollIntoView === 'function') {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }

    const update = () => {
      if (!active) return;
      setLayout(measureStepLayout(activeStep, popoverRef.current));
    };

    void Promise.resolve().then(update);
    const timer = window.setTimeout(update, 180);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);

    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [isOpen, activeStep]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === KeyboardKey.ESCAPE) {
        onClose();
      } else if (event.key === KeyboardKey.ARROW_RIGHT) {
        if (isLastStep) {
          onComplete();
        } else {
          setStepIndex((prev) => prev + 1);
        }
      } else if (event.key === KeyboardKey.ARROW_LEFT && safeIndex > 0) {
        setStepIndex((prev) => prev - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLastStep, safeIndex, onClose, onComplete]);

  if (!isOpen || !activeStep || typeof document === 'undefined') return null;

  const hasVisibleBox = Boolean(
    layout.targetRect && layout.targetRect.width > 0 && layout.targetRect.height > 0,
  );

  return createPortal(
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-[9990] ${
          hasVisibleBox ? 'bg-transparent' : 'bg-[rgba(15,22,24,0.72)]'
        }`}
      />

      {hasVisibleBox && layout.targetRect ? (
        <div
          aria-hidden="true"
          data-testid="guided-tour-spotlight"
          className="pointer-events-none fixed z-[9991] rounded-2xl border-2 border-[#E2B86B] transition-all duration-200"
          style={{
            top: layout.targetRect.top,
            left: layout.targetRect.left,
            width: layout.targetRect.width,
            height: layout.targetRect.height,
            boxShadow:
              '0 0 0 4px rgba(226, 184, 107, 0.24), 0 0 0 9999px rgba(15, 22, 24, 0.72)',
          }}
        />
      ) : null}

      <div
        ref={popoverRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guided-tour-step-title"
        onClick={(event) => event.stopPropagation()}
        style={{ top: layout.top, left: layout.left }}
        className="fixed z-[9992] w-[min(340px,calc(100vw-32px))] rounded-[20px] border border-[#C5A059] bg-[#1B2426] p-5 text-[#FFF9EE] shadow-[0_24px_60px_rgba(0,0,0,0.45)] transition-all duration-200"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-bold tracking-wide text-[#E2B86B]">
            Bước {safeIndex + 1}/{steps.length}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#B7B0A4] transition-colors hover:bg-white/10 hover:text-[#FFF9EE] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <h3
          id="guided-tour-step-title"
          className="mt-1.5 font-[family-name:var(--font-heading)] text-lg font-extrabold leading-snug text-[#FFF9EE]"
        >
          {activeStep.title}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-[#DDD5C7]">
          {activeStep.description}
        </p>

        <div className="mt-4 flex items-center gap-1.5">
          {steps.map((step, idx) => (
            <span
              key={step.id}
              className={`h-1.5 rounded-full transition-all ${
                idx === safeIndex ? 'w-5 bg-[#E2B86B]' : 'w-1.5 bg-white/25'
              }`}
            />
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2 py-1.5 text-xs font-semibold text-[#C9C1B4] transition-colors hover:text-[#FFF9EE] cursor-pointer"
            >
              Bỏ qua
            </button>
            {safeIndex > 0 ? (
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-semibold text-[#EAE3D7] transition-colors hover:bg-white/10 cursor-pointer"
              >
                <ChevronLeft size={13} />
                <span>Trước</span>
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => {
              if (isLastStep) {
                onComplete();
              } else {
                setStepIndex((prev) => prev + 1);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AE67] px-4 py-2 text-xs font-extrabold text-[#1A150E] shadow-sm transition-colors hover:bg-[#E2BF7A] cursor-pointer"
          >
            <span>{isLastStep ? 'Hoàn tất' : 'Tiếp'}</span>
            {isLastStep ? <Check size={13} /> : <ArrowRight size={13} />}
          </button>
        </div>
      </div>
    </>,
    document.body,
  );
}
