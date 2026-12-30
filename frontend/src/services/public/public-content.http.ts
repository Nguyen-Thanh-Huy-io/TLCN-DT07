/**
 * Tầng HTTP nội bộ cho nhóm public-content service.
 * - Server Component / public read: `getPublicJson` / `getPublicList` (fetch thuần, bắt lỗi trả null / []).
 * - Client qua proxy `/api-proxy/public`: `fetchProxyJsonOrThrow` / `fetchProxyListOrThrow` / `postProxyJsonOrThrow`.
 */

import { resolvePublicFetchBaseUrl } from '@/constants/api-url';

const PUBLIC_REVALIDATE_SECONDS = 60;
const API_PROXY_PUBLIC_PREFIX = '/api-proxy/public';
const JSON_MIME_TYPE = 'application/json';

const JSON_ACCEPT_HEADERS = { Accept: JSON_MIME_TYPE } as const;
const JSON_CONTENT_HEADERS = {
  Accept: JSON_MIME_TYPE,
  'Content-Type': JSON_MIME_TYPE,
} as const;

export const PUBLIC_API_PATHS = {
  CATEGORIES: '/public/categories',
  ARTICLES: '/public/articles',
  ARTICLES_CATALOG: '/public/articles/catalog',
  BLOG: '/public/blog',
  TOPICS: '/public/topics',
  TIMELINES: '/public/timelines',
  HISTORICAL_MAP_PINS: '/public/historical-map/pins',
  HISTORICAL_MAP_TERRITORIES: '/public/historical-map/territories',
  HISTORICAL_MAP_ROUTES: '/public/historical-map/routes',
} as const;

export const PUBLIC_PROXY_PATHS = {
  ARTICLES: '/articles',
  TIMELINES: '/timelines',
  HISTORICAL_MAP_PINS: '/historical-map/pins',
  HISTORICAL_MAP_TERRITORIES: '/historical-map/territories',
  HISTORICAL_MAP_ROUTES: '/historical-map/routes',
  HISTORICAL_MAP_QUESTIONS: '/historical-map/questions',
} as const;

export interface PublicFetchOptions {
  skipNextCache?: boolean;
}

export interface ProxyJsonRequestOptions {
  allowNotFound?: boolean;
  errorMessage?: (status: number) => string;
}

export const encodePathSegment = encodeURIComponent;

export function unwrapDataEnvelope<T>(body: unknown): Partial<T> {
  if (body && typeof body === 'object' && 'data' in body) {
    const wrapped = (body as { data?: T }).data;
    if (wrapped !== undefined) {
      return wrapped as Partial<T>;
    }
  }
  return body as Partial<T>;
}

export async function getPublicJson<T>(
  path: string,
  options?: PublicFetchOptions,
): Promise<T | null> {
  try {
    const isClient = typeof window !== 'undefined';
    const baseUrl = resolvePublicFetchBaseUrl();
    const requestInit: RequestInit =
      isClient || options?.skipNextCache
        ? { cache: 'no-store' }
        : { next: { revalidate: PUBLIC_REVALIDATE_SECONDS } };
    const res = await fetch(`${baseUrl}${path}`, requestInit);
    if (!res.ok) return null;
    const body = await res.json();
    return unwrapDataEnvelope<T>(body) as T;
  } catch {
    return null;
  }
}

export async function getPublicList<T>(
  path: string,
  options?: PublicFetchOptions,
): Promise<T[]> {
  const data = await getPublicJson<T[]>(path, options);
  return Array.isArray(data) ? data : [];
}

function buildProxyHttpError(
  status: number,
  path: string,
  options?: ProxyJsonRequestOptions,
): Error {
  const message = options?.errorMessage
    ? options.errorMessage(status)
    : `HTTP ${status}: Failed to fetch ${path}`;
  return new Error(message);
}

export async function fetchProxyJsonOrThrow<T>(
  path: string,
  options?: ProxyJsonRequestOptions,
): Promise<T | null> {
  const res = await fetch(`${API_PROXY_PUBLIC_PREFIX}${path}`, {
    method: 'GET',
    headers: JSON_ACCEPT_HEADERS,
    cache: 'no-store',
  });
  if (options?.allowNotFound && res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw buildProxyHttpError(res.status, path, options);
  }
  const body = (await res.json()) as { data?: T } | T;
  return unwrapDataEnvelope<T>(body) as T;
}

export async function fetchProxyListOrThrow<T>(path: string): Promise<T[]> {
  const data = await fetchProxyJsonOrThrow<T[]>(path);
  return Array.isArray(data) ? data : [];
}

export async function postProxyJsonOrThrow<T>(
  path: string,
  payload: unknown,
  options?: ProxyJsonRequestOptions,
): Promise<T> {
  const res = await fetch(`${API_PROXY_PUBLIC_PREFIX}${path}`, {
    method: 'POST',
    headers: JSON_CONTENT_HEADERS,
    cache: 'no-store',
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw buildProxyHttpError(res.status, path, options);
  }
  const body = (await res.json()) as { data?: T } | T;
  return unwrapDataEnvelope<T>(body) as T;
}
