'use client';

import { useCallback, useRef, useState, type MouseEvent } from 'react';

export interface UseHorizontalDragTrackOptions {
  readonly dragMultiplier?: number;
  readonly preventDefaultOnMove?: boolean;
}

const DEFAULT_DRAG_MULTIPLIER = 1.25;

/**
 * Shared hook kéo-cuộn chuột ngang dùng chung cho cả Trục ngang (/dong-thoi-gian)
 * và triển lãm Historical Editorial trên Trang chủ (/).
 */
export function useHorizontalDragTrack(options: UseHorizontalDragTrackOptions = {}) {
  const { dragMultiplier = DEFAULT_DRAG_MULTIPLIER, preventDefaultOnMove = false } = options;
  const trackRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef({ dragging: false, startX: 0, scrollLeft: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const handleMouseDown = useCallback((e: MouseEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track) return;
    dragStateRef.current = {
      dragging: true,
      startX: e.pageX - track.offsetLeft,
      scrollLeft: track.scrollLeft,
    };
    setIsDragging(true);
  }, []);

  const handleMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const track = trackRef.current;
      if (!dragStateRef.current.dragging || !track) return;
      if (preventDefaultOnMove) {
        e.preventDefault();
      }
      const x = e.pageX - track.offsetLeft;
      const walk = (x - dragStateRef.current.startX) * dragMultiplier;
      track.scrollLeft = dragStateRef.current.scrollLeft - walk;
    },
    [dragMultiplier, preventDefaultOnMove],
  );

  const stopDragging = useCallback(() => {
    if (!dragStateRef.current.dragging) return;
    dragStateRef.current.dragging = false;
    setIsDragging(false);
  }, []);

  return {
    trackRef,
    isDragging,
    handleMouseDown,
    handleMouseMove,
    stopDragging,
  };
}
