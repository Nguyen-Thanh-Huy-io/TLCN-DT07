'use client';

import { useMemo, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
  type MotionValue,
} from 'framer-motion';
import type { Era, SubEra } from './sk-adapter';
import {
  collapseBreadcrumbSegments,
  resolveSubEraAncestors,
  resolveSubEraLabel,
} from './timeline-breadcrumb.util';

const STICKY_REVEAL_SCROLL_Y = 360;

export interface TimelineStickyProgressBarProps {
  readonly eras: readonly Era[];
  readonly active: string;
  readonly progress: MotionValue<number>;
  readonly onFocusToc: (tocId: string) => void;
  readonly alwaysVisible?: boolean;
}

interface ActiveStageMatch {
  readonly era: Era;
  readonly sub: SubEra;
}

function findActiveStage(eras: readonly Era[], activeId: string): ActiveStageMatch | null {
  let fallback: ActiveStageMatch | null = null;
  for (const era of eras) {
    for (const sub of era.subEras) {
      if (!fallback) fallback = { era, sub };
      if (
        sub.id === activeId ||
        sub.alternateTimelines?.some((alt) => alt.id === activeId)
      ) {
        return { era, sub };
      }
    }
  }
  return fallback;
}

function shouldShowActiveSub(match: ActiveStageMatch, activeSubLabel: string): boolean {
  const isSameTopicAsEra =
    match.sub.id === match.era.id ||
    (Boolean(match.era.topicId) && match.sub.topicId === match.era.topicId);
  const normalizedEra = match.era.title.trim().toLowerCase();
  const normalizedSub = activeSubLabel.trim().toLowerCase();
  return (
    !isSameTopicAsEra &&
    normalizedSub !== normalizedEra &&
    !normalizedEra.endsWith(normalizedSub)
  );
}

export function TimelineStickyProgressBar({
  eras,
  active,
  progress,
  onFocusToc,
  alwaysVisible = false,
}: TimelineStickyProgressBarProps) {
  const { scrollY } = useScroll();
  const [scrolledVisible, setScrolledVisible] = useState(false);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    setScrolledVisible(latest > STICKY_REVEAL_SCROLL_Y);
  });

  const match = useMemo(() => findActiveStage(eras, active), [eras, active]);
  const breadcrumb = useMemo(() => {
    if (!match) return null;
    const ancestors = resolveSubEraAncestors(match.sub, match.era);
    return collapseBreadcrumbSegments(ancestors);
  }, [match]);

  const isVisible = (alwaysVisible || scrolledVisible) && Boolean(match && breadcrumb);
  const activeSubLabel = match ? resolveSubEraLabel(match.sub) : '';
  const showActiveSub = match ? shouldShowActiveSub(match, activeSubLabel) : false;

  return (
    <AnimatePresence>
      {isVisible && match && breadcrumb && (
        <motion.div
          key="timeline-sticky-progress-bar"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.18 }}
          role="region"
          aria-label="Tiến trình dòng thời gian"
          className="fixed inset-x-0 top-0 z-40 border-b border-[#E2D5B8]/90 bg-[#FFFDF8]/92 backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-[1280px] items-center px-4 py-1.5 sm:px-6">
            <nav
              aria-label="Đường dẫn thời kỳ đang xem"
              className="flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-hidden text-[11.5px] leading-tight text-[#6B4F3B]"
            >
              <button
                type="button"
                onClick={() => onFocusToc(`era:${match.era.id}`)}
                className="min-w-0 shrink-0 cursor-pointer truncate font-bold text-[#7A1F24] hover:underline"
              >
                {match.era.title}
              </button>
              {breadcrumb.visible.length > 0 && (
                <>
                  <span aria-hidden="true" className="shrink-0 text-[#B89F7A]">›</span>
                  <button
                    type="button"
                    onClick={() => onFocusToc(breadcrumb.visible[0].tocId)}
                    className="min-w-0 cursor-pointer truncate font-medium hover:text-[#7A1F24] hover:underline"
                  >
                    {breadcrumb.visible[0].title}
                  </button>
                </>
              )}
              {breadcrumb.collapsed.length > 0 && (
                <>
                  <span aria-hidden="true" className="shrink-0 text-[#B89F7A]">›</span>
                  <span
                    title={breadcrumb.fullPathLabel}
                    aria-label={breadcrumb.fullPathLabel}
                    className="shrink-0 px-0.5 text-[#8C7056]"
                  >
                    …
                  </span>
                </>
              )}
              {breadcrumb.visible.slice(1).map((seg) => (
                <span key={seg.id} className="inline-flex min-w-0 items-center gap-1">
                  <span aria-hidden="true" className="shrink-0 text-[#B89F7A]">›</span>
                  <button
                    type="button"
                    onClick={() => onFocusToc(seg.tocId)}
                    className="min-w-0 cursor-pointer truncate font-medium hover:text-[#7A1F24] hover:underline"
                  >
                    {seg.title}
                  </button>
                </span>
              ))}
              {showActiveSub && (
                <>
                  <span aria-hidden="true" className="shrink-0 text-[#B89F7A]">›</span>
                  <span className="min-w-0 truncate font-semibold text-[#2D1A10]">
                    {activeSubLabel}
                  </span>
                </>
              )}
            </nav>
          </div>
          <motion.div
            aria-hidden="true"
            className="h-[2px] w-full bg-[#7A1F24]"
            style={{ scaleX: progress, transformOrigin: '0% 50%' }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
