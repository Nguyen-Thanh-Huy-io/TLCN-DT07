/**
 * Dịch vụ đọc công khai chuyên mục, bài viết, blog, chủ đề và lịch sử phiên bản.
 */

import {
  encodePathSegment,
  fetchProxyJsonOrThrow,
  getPublicJson,
  getPublicList,
  PUBLIC_API_PATHS,
  PUBLIC_PROXY_PATHS,
} from './public-content.http';
import type {
  CategoryHierarchyNode,
  EventCategoryItem,
  EventCategoryRef,
  PublicArticleCatalogParams,
  PublicArticleCatalogResponse,
  PublicArticleDetail,
  PublicArticleSummary,
  PublicBlogPostSummary,
  PublicCategory,
  PublicRevisionContentKind,
  PublicRevisionDiffResponse,
  PublicRevisionHistoryResponse,
  PublicTopicRef,
} from './public-content.types';

const FALLBACK_EVENT_CATEGORY_LABEL = 'Bài viết';
const FALLBACK_EVENT_CATEGORY_KEY = 'OTHER';
const RAW_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const revisionHistoryCache = new Map<string, PublicRevisionHistoryResponse>();
const revisionDiffCache = new Map<string, PublicRevisionDiffResponse>();

const EMPTY_CATALOG_RESPONSE: PublicArticleCatalogResponse = {
  items: [],
  total: 0,
  page: 1,
  limit: 24,
  totalPages: 1,
  facets: { categoryCounts: {}, topicCounts: {}, tags: [] },
};

/** Leo lên chuyên mục gốc (cấp 1, `parentId = null`) của 1 chuyên mục bất kỳ. */
export function findRootCategory<T extends CategoryHierarchyNode>(
  categories: T[],
  categoryId: string | null | undefined,
): T | undefined {
  if (!categoryId) return undefined;
  const byId = new Map(categories.map((c) => [c.id, c]));
  let cur = byId.get(categoryId);
  const seen = new Set<string>();
  while (cur?.parentId && byId.has(cur.parentId) && !seen.has(cur.id)) {
    seen.add(cur.id);
    cur = byId.get(cur.parentId);
  }
  return cur;
}

/** Rút danh sách chuyên mục kèm thông tin chuyên mục cha trực tiếp (100% động theo DB). */
export function extractEventCategories<
  T extends CategoryHierarchyNode & {
    parentId: string | null;
    description?: string | null;
    icon?: string | null;
    displayOrder?: number;
  },
>(categories: T[]): EventCategoryItem[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return categories.map((c) => {
    const parent = c.parentId ? byId.get(c.parentId) : undefined;
    return {
      id: c.id,
      parentId: c.parentId,
      name: c.name,
      slug: c.slug,
      description: c.description ?? null,
      icon: c.icon ?? null,
      displayOrder: c.displayOrder ?? 0,
      parentSlug: parent?.slug ?? null,
      parentName: parent?.name ?? null,
    };
  });
}

/** Khóa để gom / lọc theo loại sự kiện chính: ưu tiên id chuyên mục, sau đó tới slug. */
export const eventCategoryKey = (event: EventCategoryRef): string =>
  event.categoryIds?.[0] ?? event.category ?? '';

/** Tra nhãn hiển thị từ khóa (id hoặc slug) của loại sự kiện — tuyệt đối không trả raw UUID. */
export function categoryKeyLabel(categories: EventCategoryItem[], key: string): string {
  if (!key || key === FALLBACK_EVENT_CATEGORY_KEY) return FALLBACK_EVENT_CATEGORY_LABEL;
  const matched = categories.find((c) => c.id === key || c.slug === key)?.name;
  if (matched) return matched;
  if (RAW_UUID_REGEX.test(key)) return FALLBACK_EVENT_CATEGORY_LABEL;
  return key;
}

/** Nhãn hiển thị của loại sự kiện trên thẻ / danh sách. */
export function eventCategoryLabel(categories: EventCategoryItem[], event: EventCategoryRef): string {
  const id = event.categoryIds?.[0];
  if (id) {
    const byId = categories.find((c) => c.id === id);
    if (byId) return byId.name;
  }
  return categoryKeyLabel(categories, event.category ?? '');
}

/** Xoá cache lịch sử phiên bản trong bộ nhớ (phục vụ kiểm thử đơn vị). */
export function clearPublicRevisionHistoryCacheForTests(): void {
  revisionHistoryCache.clear();
  revisionDiffCache.clear();
}

/** Đọc lịch sử phiên bản công khai từ client qua proxy /api-proxy (cache nhẹ theo phiên trang). */
export async function fetchPublicRevisionHistory(
  kind: PublicRevisionContentKind,
  slug: string,
): Promise<PublicRevisionHistoryResponse> {
  const cacheKey = `${kind}:${slug}`;
  const cached = revisionHistoryCache.get(cacheKey);
  if (cached) return cached;

  const payload = await fetchProxyJsonOrThrow<Partial<PublicRevisionHistoryResponse>>(
    `/${kind}/${encodePathSegment(slug)}/history`,
    { errorMessage: (status) => `HTTP ${status}` },
  );
  if (!payload || !Array.isArray(payload.entries)) {
    throw new Error('Invalid revision history response');
  }

  const normalized = payload as PublicRevisionHistoryResponse;
  revisionHistoryCache.set(cacheKey, normalized);
  return normalized;
}

/** Đọc chi tiết thay đổi giữa phiên bản `version - 1` và `version` qua proxy /api-proxy. */
export async function fetchPublicRevisionDiff(
  kind: PublicRevisionContentKind,
  slug: string,
  version: number,
): Promise<PublicRevisionDiffResponse> {
  const cacheKey = `${kind}:${slug}:v${version}`;
  const cached = revisionDiffCache.get(cacheKey);
  if (cached) return cached;

  const payload = await fetchProxyJsonOrThrow<Partial<PublicRevisionDiffResponse>>(
    `/${kind}/${encodePathSegment(slug)}/history/${version}`,
    { errorMessage: (status) => `HTTP ${status}` },
  );
  if (!payload || !Array.isArray(payload.changes)) {
    throw new Error('Invalid revision diff response');
  }

  const normalized = payload as PublicRevisionDiffResponse;
  revisionDiffCache.set(cacheKey, normalized);
  return normalized;
}

/** Tải chi tiết bài viết công khai từ client qua proxy /api-proxy (bóc vỏ { data }). */
export async function fetchPublicArticleClient(
  slug: string,
): Promise<PublicArticleDetail> {
  const trimmedSlug = slug.trim();
  if (!trimmedSlug) {
    throw new Error('Article slug is required');
  }

  const payload = await fetchProxyJsonOrThrow<Partial<PublicArticleDetail>>(
    `${PUBLIC_PROXY_PATHS.ARTICLES}/${encodePathSegment(trimmedSlug)}`,
    {
      errorMessage: (status) => `HTTP ${status}: Failed to fetch article "${trimmedSlug}"`,
    },
  );
  if (!payload || typeof payload.slug !== 'string' || typeof payload.title !== 'string') {
    throw new Error('Invalid article detail response');
  }

  return payload as PublicArticleDetail;
}

export const fetchCategories = () => getPublicList<PublicCategory>(PUBLIC_API_PATHS.CATEGORIES, { skipNextCache: true });

export function fetchArticles(params: {
  category?: string;
  tag?: string;
  q?: string;
  topicIds?: string[];
  featured?: boolean;
  limit?: number;
} = {}) {
  const qs = new URLSearchParams();
  if (params.category) qs.set('category', params.category);
  if (params.tag) qs.set('tag', params.tag);
  if (params.q) qs.set('q', params.q);
  appendCsvParam(qs, 'topicIds', params.topicIds);
  if (params.featured) qs.set('featured', 'true');
  if (params.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return getPublicList<PublicArticleSummary>(`${PUBLIC_API_PATHS.ARTICLES}${query ? `?${query}` : ''}`);
}

export const fetchArticle = (slug: string) =>
  getPublicJson<PublicArticleDetail>(`${PUBLIC_API_PATHS.ARTICLES}/${encodePathSegment(slug)}`);

export const fetchBlogPosts = () => getPublicList<PublicBlogPostSummary>(PUBLIC_API_PATHS.BLOG);

export const fetchBlogPost = (slug: string) =>
  getPublicJson<PublicBlogPostSummary>(`${PUBLIC_API_PATHS.BLOG}/${encodePathSegment(slug)}`);

export const fetchTopics = () => getPublicList<PublicTopicRef>(PUBLIC_API_PATHS.TOPICS);

function appendCsvParam(qs: URLSearchParams, key: string, values: string[] | undefined): void {
  if (values && values.length > 0) {
    qs.set(key, values.join(','));
  }
}

export function buildArticleCatalogSearchParams(params: PublicArticleCatalogParams): URLSearchParams {
  const qs = new URLSearchParams();
  if (params.page && params.page > 1) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.sort) qs.set('sort', params.sort);
  if (params.q?.trim()) qs.set('q', params.q.trim());
  appendCsvParam(qs, 'categoryIds', params.categoryIds);
  appendCsvParam(qs, 'topicIds', params.topicIds);
  appendCsvParam(qs, 'tags', params.tags);
  return qs;
}

export async function fetchArticleCatalog(
  params: PublicArticleCatalogParams = {},
): Promise<PublicArticleCatalogResponse> {
  const qs = buildArticleCatalogSearchParams(params).toString();
  const res = await getPublicJson<PublicArticleCatalogResponse>(
    `${PUBLIC_API_PATHS.ARTICLES_CATALOG}${qs ? `?${qs}` : ''}`,
  );
  return res ?? EMPTY_CATALOG_RESPONSE;
}
