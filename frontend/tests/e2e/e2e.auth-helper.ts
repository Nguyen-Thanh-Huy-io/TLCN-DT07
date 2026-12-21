import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { E2E_SEED_ACCOUNTS } from './e2e.config';

export interface E2eAuthSessionPayload {
  accessToken: string;
  refreshToken: string;
  user: Record<string, unknown>;
}

const DEV_FALLBACK_ACCOUNT = {
  email: 'editor@hisgo.edu.vn',
  password: process.env.SEED_EDITOR_PASSWORD || 'Hisgo@Editor2026',
} as const;

const DEV_FALLBACK_PERIOD_PATH = '/giai-doan/khang-chien-chong-phap-1858-1896';

let cachedStaffSession: E2eAuthSessionPayload | null = null;
let cachedPeriodPath: string | null = null;

export function resolveE2eBackendUrl(): string {
  return (
    process.env.E2E_BE_URL ||
    process.env.BACKEND_INTERNAL_URL ||
    'http://127.0.0.1:5000'
  ).replace(/\/+$/, '');
}

export function unwrapApiData<T>(raw: unknown): T {
  let cur = raw;
  for (let i = 0; i < 3; i += 1) {
    if (cur && typeof cur === 'object' && 'data' in cur) {
      cur = (cur as { data: unknown }).data;
    } else {
      break;
    }
  }
  return cur as T;
}

/**
 * Đăng nhập lấy phiên Staff/Admin dùng chung cho cả CI (DB `seed-ui-e2e.ts`) lẫn local dev DB.
 * Ưu tiên tài khoản chuẩn CI `E2E_SEED_ACCOUNTS.adminEmail`, fallback sang `editor@hisgo.edu.vn` nếu chạy local.
 */
export async function fetchE2eStaffSession(
  request: APIRequestContext,
): Promise<E2eAuthSessionPayload> {
  if (cachedStaffSession) return cachedStaffSession;
  const baseUrl = resolveE2eBackendUrl();
  const candidates = [
    { email: E2E_SEED_ACCOUNTS.adminEmail, password: E2E_SEED_ACCOUNTS.password },
    { email: E2E_SEED_ACCOUNTS.authorEmail, password: E2E_SEED_ACCOUNTS.password },
    { email: DEV_FALLBACK_ACCOUNT.email, password: DEV_FALLBACK_ACCOUNT.password },
  ];

  for (const cred of candidates) {
    const res = await request.post(`${baseUrl}/auth/login`, { data: cred });
    if (res.ok()) {
      const payload = unwrapApiData<E2eAuthSessionPayload>(await res.json());
      if (payload?.accessToken) {
        cachedStaffSession = payload;
        return payload;
      }
    }
  }

  throw new Error(
    `Không thể đăng nhập tài khoản Staff E2E trên ${baseUrl}. Hãy chạy seed-ui-e2e.ts hoặc seed:staff.`,
  );
}

export async function injectE2eStaffSession(
  page: Page,
  request: APIRequestContext,
): Promise<E2eAuthSessionPayload> {
  const session = await fetchE2eStaffSession(request);
  expect(session.accessToken).toBeTruthy();
  await page.addInitScript((s) => {
    window.localStorage.setItem('hisgo_reader_access_token', s.accessToken);
    window.localStorage.setItem('hisgo_reader_refresh_token', s.refreshToken);
    window.localStorage.setItem('hisgo_reader_user', JSON.stringify(s.user));
  }, session);
  return session;
}

/**
 * Đăng nhập lấy phiên cho một tài khoản cụ thể (USER / MODERATOR / ADMIN) và nạp vào localStorage.
 * Dùng được nhiều lần trong cùng test khi cần đổi vai trò (4-eyes review).
 */
export async function fetchE2eAccountSession(
  request: APIRequestContext,
  email: string,
  password: string = E2E_SEED_ACCOUNTS.password,
): Promise<E2eAuthSessionPayload> {
  const baseUrl = resolveE2eBackendUrl();
  const res = await request.post(`${baseUrl}/auth/login`, {
    data: { email, password },
  });
  if (!res.ok()) {
    throw new Error(
      `Không thể đăng nhập tài khoản E2E "${email}" trên ${baseUrl} (HTTP ${res.status()}).`,
    );
  }
  const payload = unwrapApiData<E2eAuthSessionPayload>(await res.json());
  expect(payload?.accessToken).toBeTruthy();
  return payload;
}

export async function injectE2eAccountSession(
  page: Page,
  request: APIRequestContext,
  email: string,
  password: string = E2E_SEED_ACCOUNTS.password,
): Promise<E2eAuthSessionPayload> {
  const session = await fetchE2eAccountSession(request, email, password);
  await page.addInitScript((s) => {
    window.localStorage.setItem('hisgo_reader_access_token', s.accessToken);
    window.localStorage.setItem('hisgo_reader_refresh_token', s.refreshToken);
    window.localStorage.setItem('hisgo_reader_user', JSON.stringify(s.user));
  }, session);
  return session;
}

/**
 * Tự động tìm 1 đường dẫn `/giai-doan/<timeline.slug>` thực sự tồn tại trên DB đang chạy
 * (CI dùng `e2e-ui-dong-thoi-gian-hai-ba-trung`, local dev dùng `khang-chien-chong-phap-1858-1896`).
 */
export async function resolveE2ePeriodPath(request: APIRequestContext): Promise<string> {
  if (cachedPeriodPath) return cachedPeriodPath;
  const baseUrl = resolveE2eBackendUrl();
  const preferredSlugs = [
    E2E_SEED_ACCOUNTS.timelineSlug,
    'khang-chien-chong-phap-1858-1896',
  ];

  try {
    const res = await request.get(`${baseUrl}/public/timelines`);
    if (res.ok()) {
      const raw = unwrapApiData<unknown>(await res.json());
      const items: Array<{ slug?: string }> = Array.isArray(raw)
        ? raw
        : Array.isArray((raw as { items?: unknown[] })?.items)
          ? ((raw as { items: Array<{ slug?: string }> }).items)
          : [];
      for (const slug of preferredSlugs) {
        if (items.some((t) => t.slug === slug)) {
          cachedPeriodPath = `/giai-doan/${slug}`;
          return cachedPeriodPath;
        }
      }
      const firstSlug = items.find((t) => Boolean(t.slug))?.slug;
      if (firstSlug) {
        cachedPeriodPath = `/giai-doan/${firstSlug}`;
        return cachedPeriodPath;
      }
    }
  } catch {
    // Fallback below
  }

  cachedPeriodPath = DEV_FALLBACK_PERIOD_PATH;
  return cachedPeriodPath;
}
