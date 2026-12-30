'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  RETURN_TO_QUERY_PARAM,
  consumeRouteScroll,
  sanitizeInternalReturnUrl,
} from '@/utils/navigation-state.util';

/**
 * Điều hướng quay lại thông minh (ưu tiên `returnTo` nội bộ -> `router.back()` cùng origin -> `fallbackHref`).
 */
export function useSmartBack(
  fallbackHref: string,
  explicitReturnTo?: string | null,
): () => void {
  const router = useRouter();

  return useCallback(() => {
    const queryReturnTo =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get(RETURN_TO_QUERY_PARAM)
        : null;
    const safeReturnTo = sanitizeInternalReturnUrl(explicitReturnTo ?? queryReturnTo);

    if (safeReturnTo) {
      router.push(safeReturnTo);
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.history.length > 1 &&
      (!document.referrer || document.referrer.startsWith(window.location.origin))
    ) {
      router.back();
      return;
    }

    router.push(fallbackHref);
  }, [explicitReturnTo, fallbackHref, router]);
}

/**
 * Khôi phục vị trí cuộn dọc đã lưu cho `routeKey` một lần khi dữ liệu trang sẵn sàng.
 */
export function useRouteScrollRestoration(routeKey: string, ready = true): void {
  useEffect(() => {
    if (!ready || typeof window === 'undefined') return;
    const savedY = consumeRouteScroll(routeKey);
    if (savedY === null || savedY <= 0) return;
    const rafId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: savedY, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [ready, routeKey]);
}
