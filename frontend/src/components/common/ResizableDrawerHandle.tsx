'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export enum DrawerResizeEdge {
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
}

export type DrawerWidthCssStyle = React.CSSProperties & {
  '--drawer-w'?: string;
};

const DEFAULT_MIN_WIDTH = 320;
const DEFAULT_MAX_WIDTH = 960;
const DEFAULT_MAX_VIEWPORT_RATIO = 0.82;
const KEYBOARD_STEP_PX = 24;
const RESIZE_KEYS = {
  ARROW_RIGHT: 'ArrowRight',
  ARROW_LEFT: 'ArrowLeft',
  HOME: 'Home',
} as const;

function computeMaxAllowedWidth(
  minWidth: number,
  maxWidth: number,
  maxViewportRatio: number,
): number {
  const viewportCap =
    typeof window !== 'undefined' && window.innerWidth > 0
      ? Math.floor(window.innerWidth * maxViewportRatio)
      : maxWidth;
  return Math.max(minWidth, Math.min(maxWidth, viewportCap));
}

function clampDrawerWidth(
  rawWidth: number,
  minWidth: number,
  maxWidth: number,
  maxViewportRatio: number,
): number {
  const upperBound = computeMaxAllowedWidth(minWidth, maxWidth, maxViewportRatio);
  return Math.round(Math.min(Math.max(rawWidth, minWidth), upperBound));
}

function readSavedWidth(
  storageKey: string,
  minWidth: number,
  maxWidth: number,
  maxViewportRatio: number,
): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    return clampDrawerWidth(parsed, minWidth, maxWidth, maxViewportRatio);
  } catch {
    return null;
  }
}

function writeSavedWidth(storageKey: string, width: number | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (width === null) {
      window.localStorage.removeItem(storageKey);
    } else {
      window.localStorage.setItem(storageKey, String(width));
    }
  } catch {
    // Bỏ qua khi trình duyệt chặn localStorage.
  }
}

export interface UseResizableDrawerOptions {
  containerRef: React.RefObject<HTMLElement | null>;
  edge: DrawerResizeEdge;
  storageKey: string;
  minWidth?: number;
  maxWidth?: number;
  maxViewportRatio?: number;
}

export interface UseResizableDrawerResult {
  customWidth: number | null;
  isResizing: boolean;
  widthStyle: DrawerWidthCssStyle | undefined;
  startResize: (event: React.PointerEvent<HTMLDivElement>) => void;
  resetWidth: () => void;
  nudgeWidth: (deltaPx: number) => void;
}

/**
 * Cho phép kéo viền thay đổi độ rộng ngăn đọc (SSR-safe, nhớ kích thước qua localStorage).
 */
export function useResizableDrawer({
  containerRef,
  edge,
  storageKey,
  minWidth = DEFAULT_MIN_WIDTH,
  maxWidth = DEFAULT_MAX_WIDTH,
  maxViewportRatio = DEFAULT_MAX_VIEWPORT_RATIO,
}: UseResizableDrawerOptions): UseResizableDrawerResult {
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const activeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive) return;
      setCustomWidth(
        readSavedWidth(storageKey, minWidth, maxWidth, maxViewportRatio),
      );
    });
    return () => {
      alive = false;
    };
  }, [storageKey, minWidth, maxWidth, maxViewportRatio]);

  useEffect(() => {
    return () => {
      activeCleanupRef.current?.();
      activeCleanupRef.current = null;
    };
  }, []);

  const readCurrentWidth = useCallback((): number => {
    const measured = containerRef.current?.getBoundingClientRect().width;
    if (measured && measured > 0) return measured;
    return customWidth ?? minWidth;
  }, [containerRef, customWidth, minWidth]);

  const startResize = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      activeCleanupRef.current?.();

      const startX = event.clientX;
      const startWidth = readCurrentWidth();
      let latestWidth = clampDrawerWidth(
        startWidth,
        minWidth,
        maxWidth,
        maxViewportRatio,
      );

      const previousCursor = document.body.style.cursor;
      const previousUserSelect = document.body.style.userSelect;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      setIsResizing(true);

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const delta =
          edge === DrawerResizeEdge.RIGHT
            ? moveEvent.clientX - startX
            : startX - moveEvent.clientX;
        latestWidth = clampDrawerWidth(
          startWidth + delta,
          minWidth,
          maxWidth,
          maxViewportRatio,
        );
        setCustomWidth(latestWidth);
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerEnd);
        window.removeEventListener('pointercancel', handlePointerEnd);
        document.body.style.cursor = previousCursor;
        document.body.style.userSelect = previousUserSelect;
        setIsResizing(false);
        activeCleanupRef.current = null;
      };

      const handlePointerEnd = () => {
        cleanup();
        writeSavedWidth(storageKey, latestWidth);
      };

      activeCleanupRef.current = cleanup;
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerEnd);
      window.addEventListener('pointercancel', handlePointerEnd);
    },
    [edge, maxViewportRatio, maxWidth, minWidth, readCurrentWidth, storageKey],
  );

  const resetWidth = useCallback(() => {
    setCustomWidth(null);
    writeSavedWidth(storageKey, null);
  }, [storageKey]);

  const nudgeWidth = useCallback(
    (deltaPx: number) => {
      const next = clampDrawerWidth(
        readCurrentWidth() + deltaPx,
        minWidth,
        maxWidth,
        maxViewportRatio,
      );
      setCustomWidth(next);
      writeSavedWidth(storageKey, next);
    },
    [maxViewportRatio, maxWidth, minWidth, readCurrentWidth, storageKey],
  );

  const widthStyle = useMemo<DrawerWidthCssStyle | undefined>(
    () => (customWidth !== null ? { '--drawer-w': `${customWidth}px` } : undefined),
    [customWidth],
  );

  return {
    customWidth,
    isResizing,
    widthStyle,
    startResize,
    resetWidth,
    nudgeWidth,
  };
}

export interface DrawerResizeHandleProps {
  edge: DrawerResizeEdge;
  isResizing: boolean;
  visibleClassName?: string;
  accentClassName?: string;
  activeAccentClassName?: string;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onDoubleClick: () => void;
  onNudge: (deltaPx: number) => void;
}

/** Thanh kéo dọc đặt sát mép trong của ngăn đọc để chỉnh độ rộng bằng chuột hoặc bàn phím. */
export function DrawerResizeHandle({
  edge,
  isResizing,
  visibleClassName = 'hidden sm:flex',
  accentClassName = 'group-hover:bg-indigo-500/80',
  activeAccentClassName = 'bg-indigo-600',
  onPointerDown,
  onDoubleClick,
  onNudge,
}: DrawerResizeHandleProps) {
  const positionClass = edge === DrawerResizeEdge.RIGHT ? 'right-0' : 'left-0';

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === RESIZE_KEYS.ARROW_RIGHT) {
      event.preventDefault();
      onNudge(edge === DrawerResizeEdge.RIGHT ? KEYBOARD_STEP_PX : -KEYBOARD_STEP_PX);
    } else if (event.key === RESIZE_KEYS.ARROW_LEFT) {
      event.preventDefault();
      onNudge(edge === DrawerResizeEdge.RIGHT ? -KEYBOARD_STEP_PX : KEYBOARD_STEP_PX);
    } else if (event.key === RESIZE_KEYS.HOME) {
      event.preventDefault();
      onDoubleClick();
    }
  };

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Kéo để thay đổi độ rộng ngăn đọc"
      tabIndex={0}
      title="Kéo để chỉnh độ rộng · Nhấp đúp để đặt lại"
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
      onKeyDown={handleKeyDown}
      className={`group absolute inset-y-0 ${positionClass} z-30 w-2.5 cursor-col-resize select-none touch-none items-center justify-center focus:outline-none ${visibleClassName}`}
    >
      <span
        aria-hidden="true"
        className={`h-12 w-1 rounded-full transition-colors ${
          isResizing
            ? activeAccentClassName
            : `bg-slate-300/80 ${accentClassName} group-focus-visible:bg-indigo-600`
        }`}
      />
    </div>
  );
}
