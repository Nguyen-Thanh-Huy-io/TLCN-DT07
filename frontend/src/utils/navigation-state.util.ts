export const RETURN_TO_QUERY_PARAM = 'returnTo';
const SCROLL_STORAGE_PREFIX = 'hisgo:scroll:';

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;

/**
 * Chỉ chấp nhận đường dẫn nội bộ dạng `/path?query#hash`, chặn open-redirect (`//...`, `/\...`, control chars, `http://`, `javascript:`).
 */
export function sanitizeInternalReturnUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  if (CONTROL_CHAR_REGEX.test(raw)) return null;
  const trimmed = raw.trim();
  if (!/^\/(?![/\\])/.test(trimmed) || trimmed.includes('\\')) {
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

/** Đọc an toàn `URLSearchParams` hiện tại trên trình duyệt (SSR-safe). */
export function readCurrentSearchParams(): URLSearchParams {
  if (typeof window === 'undefined') {
    return new URLSearchParams();
  }
  return new URLSearchParams(window.location.search);
}

/** Đọc số nguyên dương từ query param, trả về `fallback` nếu không hợp lệ. */
export function readPositiveIntParam(
  params: Pick<URLSearchParams, 'get'>,
  key: string,
  fallback = 1,
): number {
  const raw = params.get(key);
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

/** Lấy đường dẫn tương đối hiện tại gồm cả query string (dùng làm `returnTo`). */
export function getCurrentRelativeUrl(fallback = '/'): string {
  if (typeof window === 'undefined') return fallback;
  return `${window.location.pathname}${window.location.search}`;
}

export type UrlParamValue = string | number | boolean | null | undefined;

function shouldOmitUrlParam(
  key: string,
  value: UrlParamValue,
  defaults?: Record<string, string | number | boolean>,
): boolean {
  if (value === null || value === undefined || value === false || value === '') {
    return true;
  }
  if (defaults && Object.prototype.hasOwnProperty.call(defaults, key)) {
    return String(value) === String(defaults[key]);
  }
  return false;
}

/**
 * Cập nhật một phần query string bằng `window.history.replaceState` mà vẫn bảo toàn các param không liên quan (vd. `tab`).
 */
export function replaceCurrentUrlParams(
  updates: Record<string, UrlParamValue>,
  defaults?: Record<string, string | number | boolean>,
): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);

  for (const [key, value] of Object.entries(updates)) {
    if (shouldOmitUrlParam(key, value, defaults)) {
      params.delete(key);
    } else {
      params.set(key, String(value));
    }
  }

  const queryString = params.toString();
  const nextUrl = queryString
    ? `${window.location.pathname}?${queryString}`
    : window.location.pathname;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl !== currentUrl) {
    window.history.replaceState(null, '', nextUrl);
  }
}
