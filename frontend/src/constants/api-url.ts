export const DEFAULT_BACKEND_URL = 'http://127.0.0.1:5000';
export const API_PROXY_PATH = '/api-proxy';

/**
 * Base URL dùng chung cho client/socket/fetch trực tiếp tới backend.
 */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || DEFAULT_BACKEND_URL
).replace(/\/+$/, '');

/**
 * Đọc URL Backend nội bộ tại runtime cho SSR & Route Handlers (`src/app/api-proxy/**`).
 * Hỗ trợ cả `INTERNAL_API_URL` (CI/local) lẫn `BACKEND_INTERNAL_URL` (GCP Cloud Run),
 * ưu tiên IPv4 `127.0.0.1` để tránh lỗi phân giải `localhost` (IPv6 `::1`) trên Node.js.
 */
export function resolveRuntimeBackendUrl(): string {
  const raw =
    process.env.INTERNAL_API_URL ||
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    DEFAULT_BACKEND_URL;
  return raw.replace(/\/+$/, '').replace('://localhost', '://127.0.0.1');
}

/**
 * Base URL cho SSR & Next.js Route Handlers (`src/app/api/**`),
 * ưu tiên IPv4 `127.0.0.1` để tránh lỗi phân giải `localhost` (IPv6 `::1`) trên Node.js.
 */
export const INTERNAL_API_BASE_URL = resolveRuntimeBackendUrl();

/**
 * Chọn base URL cho các hàm đọc `/public/*`:
 * - Trên trình duyệt (Client Component): đi qua Next.js proxy `/api-proxy` cùng origin.
 * - Trên server (SSR / Route Handler): gọi thẳng Backend nội bộ runtime.
 */
export function resolvePublicFetchBaseUrl(): string {
  return typeof window !== 'undefined' ? API_PROXY_PATH : resolveRuntimeBackendUrl();
}

export const GUEST_ID_HEADER_NAME = 'x-guest-id';

/**
 * Chuẩn hóa URL ảnh/tài nguyên tải lên từ backend (hỗ trợ cả đường dẫn tương đối `/uploads/...`
 * hoặc URL tuyệt đối cũ chứa `localhost:5000` / `127.0.0.1:5000`).
 */
export function resolveBackendAssetUrl(value?: string | null): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  if (/^data:/i.test(trimmed) || /^\/\//.test(trimmed)) {
    return trimmed;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(
      /^http:\/\/(?:localhost|127\.0\.0\.1):500[01](?=\/)/,
      API_BASE_URL,
    );
  }

  return `${API_BASE_URL}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}
