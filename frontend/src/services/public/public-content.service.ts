/**
 * Đọc API công khai /public/* — dùng trong Server Component (fetch thuần, không axios/token).
 * Lỗi mạng / 404: danh sách trả [], chi tiết trả null — trang tự hiển thị trạng thái rỗng.
 *
 * Mọi nhãn niên đại (`dateLabel`) do backend tính sẵn (năm âm → "TCN"), frontend chỉ hiển thị.
 */

import { resolvePublicFetchBaseUrl } from '@/constants/api-url';
import { SearchResultFilter } from '@/constants/enums';
import type {
  RevisionChange,
  RevisionLabels,
} from '@/services/entities/content-revision.service';

export interface CategoryHierarchyNode {
  id: string;
  slug: string;
  name: string;
  parentId?: string | null;
}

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

export interface EventCategoryItem extends CategoryHierarchyNode {
  parentId: string | null;
  description?: string | null;
  icon?: string | null;
  displayOrder?: number;
  parentSlug?: string | null;
  parentName?: string | null;
}

export interface EventCategoryRef {
  category?: string | null;
  categoryIds?: string[] | null;
}

const FALLBACK_EVENT_CATEGORY_LABEL = 'Bài viết';
const FALLBACK_EVENT_CATEGORY_KEY = 'OTHER';
const RAW_UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const slug = event.category ?? '';
  if (!slug || slug === FALLBACK_EVENT_CATEGORY_KEY) return FALLBACK_EVENT_CATEGORY_LABEL;
  const bySlug = categories.find((c) => c.slug === slug)?.name;
  if (bySlug) return bySlug;
  if (RAW_UUID_REGEX.test(slug)) return FALLBACK_EVENT_CATEGORY_LABEL;
  return slug;
}

export const PUBLIC_ROUTES = {
  ARTICLES: '/bai-viet',
  ARTICLE: (slug: string) => `/bai-viet/${slug}`,
  CATEGORY: (slug: string) => `/bai-viet?chuyen-muc=${encodeURIComponent(slug)}`,
  TIMELINES: '/dong-thoi-gian',
  HISTORICAL_MAP: '/ban-do-lich-su',
  /** Mỗi dòng thời gian hiển thị như 1 "thời kỳ" ở /giai-doan/[slug]. */
  TIMELINE: (slug: string) => `/giai-doan/${slug}`,
  LESSON: (slug: string) => `/bai-hoc/${slug}`,
  COMMUNITY: '/cong-dong',
  COMMUNITY_MEMBER: (username: string) => `/cong-dong/thanh-vien/${encodeURIComponent(username)}`,
  CONCEPT_CANVAS: '/kham-pha-khai-niem',
  CONCEPT_CANVAS_EXPLORE: (q: string, articleSlug?: string) => {
    const qs = new URLSearchParams({ q });
    if (articleSlug) qs.set('articleSlug', articleSlug);
    return `/kham-pha-khai-niem?${qs.toString()}`;
  },
  SEARCH: '/tim-kiem',
  SEARCH_QUERY: (
    q?: string,
    filter?: SearchResultFilter | string,
  ) => {
    const qs = new URLSearchParams();
    const trimmed = q?.trim();
    if (trimmed) qs.set('q', trimmed);
    if (filter && filter !== SearchResultFilter.ALL) qs.set('loai', filter);
    const query = qs.toString();
    return query ? `/tim-kiem?${query}` : '/tim-kiem';
  },
} as const;

export interface PublicTag {
  id: string;
  name: string;
  colorHex: string | null;
}

export interface PublicCategoryRef {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  parentId?: string | null;
}

/**
 * Hồ sơ mô tả TÙY CHỌN (Article.metadata) — dữ liệu lịch sử lưu trong JSONB.
 */
export interface ArticleMetadata {
  aliases?: string[];
  sources?: string[];
}

export interface PublicArticleSummary {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  coverImageUrl: string | null;
  dateText: string | null;
  startYear: number | null;
  endYear: number | null;
  dateLabel: string | null;
  isFeatured: boolean;
  metadata: ArticleMetadata | null;
  topicId: string | null;
  category: PublicCategoryRef | null;
  tags: PublicTag[];
}

export interface PublicArticleNeighbour {
  slug: string;
  title: string;
  dateLabel: string | null;
}

export interface PublicAuthorInfo {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio?: string | null;
  role?: string | null;
}

export enum PublicRevisionContentKind {
  ARTICLE = 'articles',
  LESSON = 'lessons',
}

export enum PublicRevisionAction {
  INITIAL_PUBLISH = 'INITIAL_PUBLISH',
  UPDATED = 'UPDATED',
}

export interface PublicRevisionHistoryEntry {
  version: number;
  action: PublicRevisionAction;
  date: string;
  changedFields: string[];
  editor: PublicAuthorInfo | null;
  isCurrent: boolean;
}

export interface PublicRevisionHistoryResponse {
  contentType: string;
  slug: string;
  title: string;
  liveVersion: number;
  publishedAt: string;
  updatedAt: string;
  entries: PublicRevisionHistoryEntry[];
}

export interface PublicRevisionDocumentSnapshot {
  title: string;
  summary: string | null;
  dateText: string | null;
  coverImageUrl: string | null;
  blocks: unknown[];
  sources: string[];
}

export interface PublicRevisionDiffResponse {
  version: number;
  previousVersion: number | null;
  date?: string;
  editor?: PublicAuthorInfo | null;
  document?: PublicRevisionDocumentSnapshot;
  previousDocument?: PublicRevisionDocumentSnapshot | null;
  changes: RevisionChange[];
  labels: RevisionLabels;
}

const revisionHistoryCache = new Map<string, PublicRevisionHistoryResponse>();
const revisionDiffCache = new Map<string, PublicRevisionDiffResponse>();

/** Xoá cache lịch sử phiên bản trong bộ nhớ (phục vụ kiểm thử đơn vị). */
export function clearPublicRevisionHistoryCacheForTests(): void {
  revisionHistoryCache.clear();
  revisionDiffCache.clear();
}

const JSON_MIME_TYPE = 'application/json';
const JSON_ACCEPT_HEADERS = { Accept: JSON_MIME_TYPE } as const;

/** Đọc lịch sử phiên bản công khai từ client qua proxy /api-proxy (cache nhẹ theo phiên trang). */
export async function fetchPublicRevisionHistory(
  kind: PublicRevisionContentKind,
  slug: string,
): Promise<PublicRevisionHistoryResponse> {
  const cacheKey = `${kind}:${slug}`;
  const cached = revisionHistoryCache.get(cacheKey);
  if (cached) return cached;

  const url = `/api-proxy/public/${kind}/${encodeURIComponent(slug)}/history`;
  const res = await fetch(url, {
    method: 'GET',
    headers: JSON_ACCEPT_HEADERS,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const body = (await res.json()) as
    | { data?: PublicRevisionHistoryResponse }
    | PublicRevisionHistoryResponse;
  const payload = (
    body && 'data' in body && body.data ? body.data : body
  ) as Partial<PublicRevisionHistoryResponse>;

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

  const url = `/api-proxy/public/${kind}/${encodeURIComponent(slug)}/history/${version}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: JSON_ACCEPT_HEADERS,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const body = (await res.json()) as
    | { data?: PublicRevisionDiffResponse }
    | PublicRevisionDiffResponse;
  const payload = (
    body && 'data' in body && body.data ? body.data : body
  ) as Partial<PublicRevisionDiffResponse>;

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

  const url = `/api-proxy/public/articles/${encodeURIComponent(trimmedSlug)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: JSON_ACCEPT_HEADERS,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to fetch article "${trimmedSlug}"`);
  }

  const body = (await res.json()) as
    | { data?: PublicArticleDetail }
    | PublicArticleDetail;
  const payload = (
    body && 'data' in body && body.data ? body.data : body
  ) as Partial<PublicArticleDetail>;

  if (!payload || typeof payload.slug !== 'string' || typeof payload.title !== 'string') {
    throw new Error('Invalid article detail response');
  }

  return payload as PublicArticleDetail;
}

export interface PublicArticleDetail extends PublicArticleSummary {
  coverCaption: string | null;
  contentBlocks: unknown;
  author?: PublicAuthorInfo | null;
  publishedAt: string | null;
  updatedAt: string;
  timelines: Array<{ slug: string; title: string; nodeTitle: string }>;
  related: PublicArticleSummary[];
  previous: PublicArticleNeighbour | null;
  next: PublicArticleNeighbour | null;
  /** Bài trước / sau lấy theo Dòng thời gian này; null = cùng chuyên mục theo năm. */
  adjacentTimeline: { slug: string; title: string } | null;
}

export interface PublicCategory extends PublicCategoryRef {
  parentId: string | null;
  description: string | null;
  displayOrder: number;
  articleCount: number;
}

export interface PublicBlogPostSummary {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  contentBlocks: unknown;
  status: string;
  isFeatured: boolean;
  viewCount?: number;
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
  author: PublicAuthorInfo | null;
}

export interface PublicTimelineNodeArticle {
  id?: string;
  slug: string;
  title: string;
  summary?: string | null;
  coverImageUrl: string | null;
  dateText?: string | null;
  startYear?: number | null;
  endYear?: number | null;
  dateLabel?: string | null;
  metadata?: ArticleMetadata | null;
  category: {
    id?: string;
    name: string;
    slug: string;
    icon: string | null;
    parentId?: string | null;
  } | null;
  tags?: PublicTag[];
}

export interface PublicTimelineNode {
  id: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  dateText: string | null;
  year: number | null;
  month: number | null;
  day: number | null;
  endYear: number | null;
  displayOrder: number;
  dateLabel: string | null;
  article: PublicTimelineNodeArticle | null;
  articles?: PublicTimelineNodeArticle[];
}

export interface PublicSiblingTimeline {
  id: string;
  slug: string;
  title: string;
  displayOrder: number;
}

export interface PublicTimeline {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  coverImageUrl: string | null;
  displayOrder: number;
  topicId: string | null;
  /** Chủ đề gắn với dòng thời gian này (nếu có) — dùng để ráp cây Thời kỳ cha/con theo Topic. */
  topic: {
    id: string;
    name: string;
    slug: string;
    eyebrow?: string | null;
    displayOrder?: number;
    parentId: string | null;
  } | null;
  nodes: PublicTimelineNode[];
  /** Tổng số mốc thực tế của dòng thời gian khi gọi kèm `nodeLimit`. */
  totalNodeCount?: number;
  /** Trường tóm tắt nhẹ khi gọi `/public/timelines?summary=1`. */
  nodeCount?: number;
  mapPinCount?: number;
  mapTerritoryCount?: number;
  minYear?: number | null;
  maxYear?: number | null;
  previewArticles?: PublicTimelineNodeArticle[];
  totalTopicArticles?: number;
  siblingTimelines?: PublicSiblingTimeline[];
}

export interface FetchTimelinesParams {
  summary?: boolean;
  rootTopicId?: string;
  nodeLimit?: number;
}

export interface PublicLibraryLesson {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  thumbnailUrl: string | null;
  difficulty: string;
  estimatedReadMinutes: number;
  tags: PublicTag[];
}

const PUBLIC_REVALIDATE_SECONDS = 60;

interface PublicFetchOptions {
  skipNextCache?: boolean;
}

async function getJson<T>(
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
    return (body?.data ?? body) as T;
  } catch {
    return null;
  }
}

const list = async <T,>(
  path: string,
  options?: PublicFetchOptions,
): Promise<T[]> => {
  const data = await getJson<T[]>(path, options);
  return Array.isArray(data) ? data : [];
};

const enc = encodeURIComponent;

export const fetchCategories = () => list<PublicCategory>('/public/categories');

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
  if (params.topicIds && params.topicIds.length > 0) {
    qs.set('topicIds', params.topicIds.join(','));
  }
  if (params.featured) qs.set('featured', 'true');
  if (params.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();
  return list<PublicArticleSummary>(`/public/articles${query ? `?${query}` : ''}`);
}

export const fetchArticle = (slug: string) => getJson<PublicArticleDetail>(`/public/articles/${enc(slug)}`);
export const fetchBlogPosts = () => list<PublicBlogPostSummary>('/public/blog');
export const fetchBlogPost = (slug: string) => getJson<PublicBlogPostSummary>(`/public/blog/${enc(slug)}`);
export type HistoricalMapPinPrecision = 'EXACT' | 'APPROXIMATE';

export const DEFAULT_HISTORICAL_MAP_CAMPAIGN_SLUG = 'cach-mang-thang-tam';

export interface PublicHistoricalMapPinMetadata {
  readonly sourceText?: string | null;
  readonly sourceUrl?: string | null;
  readonly precision?: HistoricalMapPinPrecision | null;
  readonly roleLabel?: string | null;
  readonly timeLabel?: string | null;
  readonly emoji?: string | null;
  readonly articleIds?: readonly string[] | null;
}

export interface HistoricalMapCampaignCatalogItem {
  readonly slug: string;
  readonly title: string;
  readonly pinCount: number;
  readonly territoryCount: number;
  readonly nodeCount: number;
  readonly dateRangeLabel: string | null;
  readonly topic: {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly parentId: string | null;
  } | null;
}

export interface HistoricalMapCampaignBundle {
  readonly timeline: PublicTimeline | null;
  readonly pins: readonly PublicHistoricalMapPin[];
  readonly territories: readonly PublicHistoricalMapTerritory[];
  readonly routes: readonly PublicHistoricalMapRoute[];
}

export interface PublicHistoricalMapPin {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  latitude: number;
  longitude: number;
  pinKind: string;
  topicSlug: string | null;
  timelineSlug: string | null;
  timelineNodeId?: string | null;
  timelineNodeTitle?: string | null;
  timelineNodeCount: number;
  articleSlug: string | null;
  articleTitle: string | null;
  readonly linkedArticles?: readonly {
    readonly id: string;
    readonly title: string;
    readonly slug: string;
    readonly coverImageUrl?: string | null;
  }[];
  displayOrder: number;
  metadata?: PublicHistoricalMapPinMetadata | null;
}

export interface PublicHistoricalMapTerritory {
  id: string;
  name: string;
  subtitle: string | null;
  strokeColor: string;
  fillColor: string;
  fillOpacity: number;
  dashed: boolean;
  startYear: number | null;
  endYear: number | null;
  labelLat: number | null;
  labelLng: number | null;
  boundaryScope?: 'VIETNAM' | 'WORLD' | null;
  boundaryIds?: string[] | null;
  geoJson: Record<string, unknown> | null;
  timelineSlug: string;
  timelineTitle: string;
  timelineNodeId?: string | null;
  areaKm2?: number | null;
  adminCenter?: string | null;
  changeNote?: string | null;
  sourceText?: string | null;
}

export interface PublicHistoricalMapRoute {
  id: string;
  fromPinId: string;
  toPinId: string;
  fromPinSlug: string;
  toPinSlug: string;
  style: string;
  color?: string | null;
  linePattern?: string | null;
  animated?: boolean;
  label: string | null;
  curved: boolean;
  timelineSlug: string;
  timelineNodeId: string | null;
}

export const fetchTimelines = (params?: FetchTimelinesParams) => {
  const qs = new URLSearchParams();
  if (params?.summary) {
    qs.set('summary', '1');
  }
  const trimmedRootTopicId = params?.rootTopicId?.trim();
  if (trimmedRootTopicId) {
    qs.set('rootTopicId', trimmedRootTopicId);
  }
  if (
    typeof params?.nodeLimit === 'number' &&
    Number.isInteger(params.nodeLimit) &&
    params.nodeLimit > 0
  ) {
    qs.set('nodeLimit', String(params.nodeLimit));
  }
  const query = qs.toString();
  const skipNextCache = !params?.summary && !params?.nodeLimit;
  return list<PublicTimeline>(
    `/public/timelines${query ? `?${query}` : ''}`,
    skipNextCache ? { skipNextCache: true } : undefined,
  );
};
export const fetchTimelineBySlug = (slug: string) =>
  getJson<PublicTimeline>(`/public/timelines/${enc(slug)}`);
export const fetchHistoricalMapPins = (params?: { timelineSlug?: string }) => {
  const qs = params?.timelineSlug?.trim()
    ? `?timelineSlug=${enc(params.timelineSlug.trim())}`
    : '';
  return list<PublicHistoricalMapPin>(`/public/historical-map/pins${qs}`);
};
export const fetchHistoricalMapTerritories = (params?: { timelineSlug?: string }) => {
  const qs = params?.timelineSlug?.trim()
    ? `?timelineSlug=${enc(params.timelineSlug.trim())}`
    : '';
  return list<PublicHistoricalMapTerritory>(`/public/historical-map/territories${qs}`);
};
export const fetchHistoricalMapRoutes = (params?: { timelineSlug?: string }) => {
  const qs = params?.timelineSlug?.trim()
    ? `?timelineSlug=${enc(params.timelineSlug.trim())}`
    : '';
  return list<PublicHistoricalMapRoute>(`/public/historical-map/routes${qs}`);
};

const API_PROXY_PUBLIC_PREFIX = '/api-proxy/public';
const historicalMapCampaignCache = new Map<string, HistoricalMapCampaignBundle>();

async function fetchProxyJsonOrThrow<T>(
  path: string,
  allowNotFound = false,
): Promise<T | null> {
  const res = await fetch(`${API_PROXY_PUBLIC_PREFIX}${path}`, {
    method: 'GET',
    headers: JSON_ACCEPT_HEADERS,
    cache: 'no-store',
  });
  if (allowNotFound && res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to fetch ${path}`);
  }
  const body = (await res.json()) as { data?: T } | T;
  if (body && typeof body === 'object' && 'data' in body && body.data !== undefined) {
    return body.data as T;
  }
  return body as T;
}

async function fetchProxyListOrThrow<T>(path: string): Promise<T[]> {
  const data = await fetchProxyJsonOrThrow<T[]>(path);
  return Array.isArray(data) ? data : [];
}

/** Tải chi tiết 1 dòng thời gian từ client qua proxy /api-proxy. */
export function fetchTimelineClient(slug: string): Promise<PublicTimeline | null> {
  const trimmedSlug = slug.trim();
  if (!trimmedSlug) return Promise.resolve(null);
  return fetchProxyJsonOrThrow<PublicTimeline>(`/timelines/${enc(trimmedSlug)}`, true);
}

/** Tải ghim Bản đồ Lịch sử theo `timelineSlug` từ client qua proxy /api-proxy. */
export function fetchHistoricalMapPinsClient(
  timelineSlug: string,
): Promise<PublicHistoricalMapPin[]> {
  const trimmedSlug = timelineSlug.trim();
  if (!trimmedSlug) return Promise.resolve([]);
  return fetchProxyListOrThrow<PublicHistoricalMapPin>(
    `/historical-map/pins?timelineSlug=${enc(trimmedSlug)}`,
  );
}

/** Tải ranh giới lãnh thổ theo `timelineSlug` từ client qua proxy /api-proxy. */
export function fetchHistoricalMapTerritoriesClient(
  timelineSlug: string,
): Promise<PublicHistoricalMapTerritory[]> {
  const trimmedSlug = timelineSlug.trim();
  if (!trimmedSlug) return Promise.resolve([]);
  return fetchProxyListOrThrow<PublicHistoricalMapTerritory>(
    `/historical-map/territories?timelineSlug=${enc(trimmedSlug)}`,
  );
}

/** Tải mũi tên diễn tiến theo `timelineSlug` từ client qua proxy /api-proxy. */
export function fetchHistoricalMapRoutesClient(
  timelineSlug: string,
): Promise<PublicHistoricalMapRoute[]> {
  const trimmedSlug = timelineSlug.trim();
  if (!trimmedSlug) return Promise.resolve([]);
  return fetchProxyListOrThrow<PublicHistoricalMapRoute>(
    `/historical-map/routes?timelineSlug=${enc(trimmedSlug)}`,
  );
}

/** Tải trọn bộ dữ liệu chi tiết 1 chiến dịch trên bản đồ kèm cache Map phía client. */
export async function fetchHistoricalMapCampaignBundleClient(
  timelineSlug: string,
): Promise<HistoricalMapCampaignBundle> {
  const trimmedSlug = timelineSlug.trim();
  if (!trimmedSlug) {
    return { timeline: null, pins: [], territories: [], routes: [] };
  }
  const cached = historicalMapCampaignCache.get(trimmedSlug);
  if (cached) return cached;

  const [timeline, pins, territories, routes] = await Promise.all([
    fetchTimelineClient(trimmedSlug),
    fetchHistoricalMapPinsClient(trimmedSlug),
    fetchHistoricalMapTerritoriesClient(trimmedSlug),
    fetchHistoricalMapRoutesClient(trimmedSlug),
  ]);

  const bundle: HistoricalMapCampaignBundle = { timeline, pins, territories, routes };
  historicalMapCampaignCache.set(trimmedSlug, bundle);
  return bundle;
}

export type PublicMapQuickCheckQuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE';

export interface PublicMapQuickCheckOption {
  readonly id: string;
  readonly text: string;
}

export interface PublicMapQuickCheckQuestion {
  readonly id: string;
  readonly type: PublicMapQuickCheckQuestionType;
  readonly prompt: string;
  readonly options?: readonly PublicMapQuickCheckOption[];
  readonly difficulty?: string;
}

export interface PublicMapQuickCheckResponse {
  readonly topicSlug: string;
  readonly total: number;
  readonly questions: readonly PublicMapQuickCheckQuestion[];
}

export interface PublicMapQuickCheckResult {
  readonly questionId: string;
  readonly isCorrect: boolean;
  readonly explanation: string | null;
  readonly correctOptionIds: readonly string[];
  readonly correctAnswer: boolean | null;
}

const JSON_CONTENT_HEADERS = {
  Accept: JSON_MIME_TYPE,
  'Content-Type': JSON_MIME_TYPE,
} as const;

function unwrapDataEnvelope<T>(body: { data?: T } | T): Partial<T> {
  if (body && typeof body === 'object' && 'data' in body && body.data !== undefined) {
    return body.data as Partial<T>;
  }
  return body as Partial<T>;
}

/** Tải bộ câu hỏi Ôn nhanh bản đồ theo `topicSlug` từ client qua proxy /api-proxy (bóc vỏ { data }). */
export async function fetchHistoricalMapQuestionsClient(
  topicSlug: string,
): Promise<PublicMapQuickCheckResponse> {
  const trimmedSlug = topicSlug.trim();
  if (!trimmedSlug) {
    return { topicSlug: '', total: 0, questions: [] };
  }

  const url = `/api-proxy/public/historical-map/questions?topicSlug=${enc(trimmedSlug)}`;
  const res = await fetch(url, {
    method: 'GET',
    headers: JSON_ACCEPT_HEADERS,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to fetch map quick-check questions`);
  }

  const body = (await res.json()) as
    | { data?: PublicMapQuickCheckResponse }
    | PublicMapQuickCheckResponse;
  const payload = unwrapDataEnvelope<PublicMapQuickCheckResponse>(body);
  if (!payload || !Array.isArray(payload.questions)) {
    throw new Error('Invalid map quick-check questions response');
  }

  return {
    topicSlug: typeof payload.topicSlug === 'string' ? payload.topicSlug : trimmedSlug,
    total: typeof payload.total === 'number' ? payload.total : payload.questions.length,
    questions: payload.questions,
  };
}

/** Chấm 1 câu hỏi Ôn nhanh bản đồ từ client qua proxy /api-proxy (bóc vỏ { data }). */
export async function checkHistoricalMapQuestionClient(
  questionId: string,
  answer: unknown,
): Promise<PublicMapQuickCheckResult> {
  const trimmedId = questionId.trim();
  if (!trimmedId) {
    throw new Error('Question id is required');
  }

  const url = `/api-proxy/public/historical-map/questions/${enc(trimmedId)}/check`;
  const res = await fetch(url, {
    method: 'POST',
    headers: JSON_CONTENT_HEADERS,
    cache: 'no-store',
    body: JSON.stringify({ answer }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to check map quick-check question`);
  }

  const body = (await res.json()) as
    | { data?: PublicMapQuickCheckResult }
    | PublicMapQuickCheckResult;
  const payload = unwrapDataEnvelope<PublicMapQuickCheckResult>(body);
  if (
    !payload ||
    typeof payload.questionId !== 'string' ||
    typeof payload.isCorrect !== 'boolean'
  ) {
    throw new Error('Invalid map quick-check result response');
  }

  return {
    questionId: payload.questionId,
    isCorrect: payload.isCorrect,
    explanation: typeof payload.explanation === 'string' ? payload.explanation : null,
    correctOptionIds: Array.isArray(payload.correctOptionIds) ? payload.correctOptionIds : [],
    correctAnswer: typeof payload.correctAnswer === 'boolean' ? payload.correctAnswer : null,
  };
}

/** Topic đã xuất bản, dạng phẳng — ráp cây qua `parentId`. Dùng để nhóm bài viết theo Chủ đề. */
export interface PublicTopicRef {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

export const fetchTopics = () => list<PublicTopicRef>('/public/topics');

export interface ArticleCatalogTagFacet {
  id: string;
  name: string;
  count: number;
}

export interface PublicArticleCatalogResponse {
  items: PublicArticleSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: {
    categoryCounts: Record<string, number>;
    topicCounts: Record<string, number>;
    tags: ArticleCatalogTagFacet[];
  };
}

export enum PublicArticleCatalogSort {
  YEAR_ASC = 'year-asc',
}

export interface PublicArticleCatalogParams {
  page?: number;
  limit?: number;
  sort?: PublicArticleCatalogSort | string;
  q?: string;
  categoryIds?: string[];
  topicIds?: string[];
  tags?: string[];
}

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

const EMPTY_CATALOG_RESPONSE: PublicArticleCatalogResponse = {
  items: [],
  total: 0,
  page: 1,
  limit: 24,
  totalPages: 1,
  facets: { categoryCounts: {}, topicCounts: {}, tags: [] },
};

export async function fetchArticleCatalog(
  params: PublicArticleCatalogParams = {},
): Promise<PublicArticleCatalogResponse> {
  const qs = buildArticleCatalogSearchParams(params).toString();
  const res = await getJson<PublicArticleCatalogResponse>(`/public/articles/catalog${qs ? `?${qs}` : ''}`);
  return res ?? EMPTY_CATALOG_RESPONSE;
}
