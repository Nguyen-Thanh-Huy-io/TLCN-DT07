'use client';

const HORIZONTAL_TRACK_SELECTOR =
  '.hisgo-timeline-block--horizontal .hisgo-timeline-nodes, .hisgo-media-gallery-strip';
const STAGE_ATTR = 'data-hisgo-hscroll-stage';
const SCROLL_EDGE_TOLERANCE_PX = 2;
const MIN_SCROLL_STEP_PX = 260;
const CARD_GAP_PX = 18;
const FALLBACK_STEP_RATIO = 0.78;

enum ScrollStepDirection {
  PREV = -1,
  NEXT = 1,
}

const CHEVRON_SVG_BY_DIRECTION: Record<ScrollStepDirection, string> = {
  [ScrollStepDirection.PREV]:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  [ScrollStepDirection.NEXT]:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
};

const LABEL_BY_DIRECTION: Record<ScrollStepDirection, string> = {
  [ScrollStepDirection.PREV]: 'Cuộn sang trái',
  [ScrollStepDirection.NEXT]: 'Cuộn sang phải',
};

const CLASS_BY_DIRECTION: Record<ScrollStepDirection, string> = {
  [ScrollStepDirection.PREV]: 'hisgo-hscroll-btn hisgo-hscroll-btn--prev shrink-0',
  [ScrollStepDirection.NEXT]: 'hisgo-hscroll-btn hisgo-hscroll-btn--next shrink-0',
};

function createNavButton(direction: ScrollStepDirection): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = CLASS_BY_DIRECTION[direction];
  btn.setAttribute('aria-label', LABEL_BY_DIRECTION[direction]);
  btn.innerHTML = CHEVRON_SVG_BY_DIRECTION[direction];
  return btn;
}

function computeScrollStep(track: HTMLElement): number {
  const firstCard = track.firstElementChild as HTMLElement | null;
  if (firstCard && firstCard.offsetWidth > 0) {
    return Math.max(MIN_SCROLL_STEP_PX, firstCard.offsetWidth + CARD_GAP_PX);
  }
  return Math.max(MIN_SCROLL_STEP_PX, Math.round(track.clientWidth * FALLBACK_STEP_RATIO));
}

function stepTrack(track: HTMLElement, direction: ScrollStepDirection): void {
  const delta = direction * computeScrollStep(track);
  if (typeof track.scrollBy === 'function') {
    track.scrollBy({ left: delta, behavior: 'smooth' });
  } else {
    track.scrollLeft += delta;
  }
}

function unwrapExistingStage(track: HTMLElement): HTMLElement | null {
  const parent = track.parentElement;
  if (!parent) return null;
  if (parent.hasAttribute(STAGE_ATTR)) {
    const outerParent = parent.parentElement;
    if (!outerParent) return null;
    parent.replaceWith(track);
    return outerParent;
  }
  return parent;
}

function enhanceSingleTrack(track: HTMLElement): () => void {
  const host = unwrapExistingStage(track);
  if (!host) return () => undefined;

  const stage = document.createElement('div');
  stage.className = 'hisgo-hscroll-stage flex items-center gap-2.5';
  stage.setAttribute(STAGE_ATTR, 'true');

  const prevBtn = createNavButton(ScrollStepDirection.PREV);
  const nextBtn = createNavButton(ScrollStepDirection.NEXT);

  const prevFlex = track.style.flex;
  const prevMinWidth = track.style.minWidth;
  const prevMargin = track.style.margin;
  track.style.flex = '1 1 0%';
  track.style.minWidth = '0';
  track.style.margin = '0';

  host.insertBefore(stage, track);
  stage.append(prevBtn, track, nextBtn);

  const syncButtons = () => {
    const overflows = track.scrollWidth > track.clientWidth + SCROLL_EDGE_TOLERANCE_PX;
    prevBtn.hidden = !overflows;
    nextBtn.hidden = !overflows;
    if (!overflows) {
      prevBtn.disabled = true;
      nextBtn.disabled = true;
      return;
    }
    prevBtn.disabled = track.scrollLeft <= SCROLL_EDGE_TOLERANCE_PX;
    nextBtn.disabled =
      track.scrollLeft + track.clientWidth >= track.scrollWidth - SCROLL_EDGE_TOLERANCE_PX;
  };

  const onPrevClick = () => stepTrack(track, ScrollStepDirection.PREV);
  const onNextClick = () => stepTrack(track, ScrollStepDirection.NEXT);

  prevBtn.addEventListener('click', onPrevClick);
  nextBtn.addEventListener('click', onNextClick);
  track.addEventListener('scroll', syncButtons, { passive: true });
  track.addEventListener('load', syncButtons, true);
  window.addEventListener('resize', syncButtons);

  syncButtons();
  const rafId = window.requestAnimationFrame(syncButtons);
  const observer =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncButtons) : null;
  observer?.observe(track);

  return () => {
    window.cancelAnimationFrame(rafId);
    observer?.disconnect();
    prevBtn.removeEventListener('click', onPrevClick);
    nextBtn.removeEventListener('click', onNextClick);
    track.removeEventListener('scroll', syncButtons);
    track.removeEventListener('load', syncButtons, true);
    window.removeEventListener('resize', syncButtons);
    track.style.flex = prevFlex;
    track.style.minWidth = prevMinWidth;
    track.style.margin = prevMargin;
    if (stage.parentElement) {
      stage.replaceWith(track);
    }
  };
}

/**
 * Gắn cặp nút điều hướng Trái/Phải nổi hai bên và ẩn thanh cuộn gốc cho các dãy ngang
 * bên trong nội dung bài đọc (Trục thời gian ngang, dải ảnh HTML tĩnh).
 */
export function enhanceHorizontalStrips(root: HTMLElement): () => void {
  const tracks = Array.from(root.querySelectorAll<HTMLElement>(HORIZONTAL_TRACK_SELECTOR));
  const cleanups = tracks.map(enhanceSingleTrack);
  return () => {
    cleanups.forEach((fn) => fn());
  };
}
