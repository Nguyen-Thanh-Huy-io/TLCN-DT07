export const RETURN_TO_QUERY_PARAM = 'returnTo';
const SCROLL_STORAGE_PREFIX = 'hisgo:scroll:';

/**
 * Chỉ chấp nhận đường dẫn nội bộ dạng `/path?query#hash`, chặn open-redirect (`//...`, `http://`, `javascript:`).
 */
export function sanitizeInternalReturnUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return null;
  }
  return trimmed;
}

/** Gắn query `?returnTo=...` vào đường dẫn đích nếu `returnTo` là đường dẫn nội bộ hợp lệ. */
export function buildUrlWithReturnTo(targetHref: string, returnTo: string | null | undefined): string {
  const safeReturn = sanitizeInternalReturnUrl(returnTo);
  if (!safeReturn) return targetHref;
  const separator = targetHref.includes('?') ? '&' : '?';
  return `${targetHref}${separator}${RETURN_TO_QUERY_PARAM}=${encodeURIComponent(safeReturn)}`;
}

/** Lưu vị trí cuộn dọc của một route vào `sessionStorage` để khôi phục khi quay lại. */
export function saveRouteScroll(routeKey: string, scrollY?: number): void {
  if (typeof window === 'undefined' || !routeKey) return;
  try {
    const value = typeof scrollY === 'number' ? scrollY : window.scrollY;
    if (!Number.isFinite(value) || value < 0) return;
    window.sessionStorage.setItem(`${SCROLL_STORAGE_PREFIX}${routeKey}`, String(Math.round(value)));
  } catch {
    // Bỏ qua khi storage bị hạn chế (chế độ ẩn danh / quota)
  }
}

/** Đọc và xoá vị trí cuộn dọc đã lưu một lần cho `routeKey`. */
export function consumeRouteScroll(routeKey: string): number | null {
  if (typeof window === 'undefined' || !routeKey) return null;
  const storageKey = `${SCROLL_STORAGE_PREFIX}${routeKey}`;
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    window.sessionStorage.removeItem(storageKey);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  } catch {
    return null;
  }
}
