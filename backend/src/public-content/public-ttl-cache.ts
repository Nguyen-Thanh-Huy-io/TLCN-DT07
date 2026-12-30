export const PUBLIC_CACHE_TTL_MS = 300_000;
export const CACHE_CONTROL_HEADER = 'Cache-Control';
export const PUBLIC_CACHE_CONTROL_HEADER =
  'public, max-age=60, stale-while-revalidate=300';

const DEFAULT_MAX_ENTRIES = 200;
const ALL_TIMELINE_SCOPE = '__all__';
const TEST_ENV = 'test';
const PUBLIC_ARTICLES_KEY_PREFIX = 'public:articles:';

export interface PublicArticleCacheKeyInput {
  category?: string;
  tag?: string;
  q?: string;
  topicIds?: readonly string[];
  ids?: readonly string[];
  featured?: boolean;
  limit?: number;
}

function normalizeSortedList(values?: readonly string[]): string[] {
  if (!values || values.length === 0) {
    return [];
  }
  const unique = new Set<string>();
  for (const value of values) {
    const trimmed = value.trim();
    if (trimmed) {
      unique.add(trimmed);
    }
  }
  return [...unique].sort();
}

function buildArticlesCacheKey(query: PublicArticleCacheKeyInput): string {
  const normalized = {
    category: query.category?.trim() ?? '',
    tag: query.tag?.trim() ?? '',
    q: query.q?.trim() ?? '',
    topicIds: normalizeSortedList(query.topicIds),
    ids: normalizeSortedList(query.ids),
    featured: Boolean(query.featured),
    limit: query.limit ?? null,
  };
  return `${PUBLIC_ARTICLES_KEY_PREFIX}${JSON.stringify(normalized)}`;
}

export const PUBLIC_CACHE_KEYS = {
  CATEGORIES_ALL: 'public:categories:all',
  TOPICS_ALL: 'public:topics:all',
  articles: buildArticlesCacheKey,
  TIMELINES_ALL: 'public:timelines:all',
  TIMELINES_SUMMARY: 'public:timelines:summary',
  timelinesByRootTopic: (rootTopicId: string, nodeLimit?: number) =>
    nodeLimit !== undefined
      ? `public:timelines:root:${rootTopicId}:limit:${nodeLimit}`
      : `public:timelines:root:${rootTopicId}`,
  timelinesAll: (nodeLimit?: number) =>
    nodeLimit !== undefined
      ? `public:timelines:all:limit:${nodeLimit}`
      : 'public:timelines:all',
  timelineBySlug: (slug: string) => `public:timelines:slug:${slug}`,
  mapPins: (timelineSlug?: string) =>
    `public:historical-map:pins:${timelineSlug?.trim() || ALL_TIMELINE_SCOPE}`,
  mapTerritories: (timelineSlug?: string) =>
    `public:historical-map:territories:${timelineSlug?.trim() || ALL_TIMELINE_SCOPE}`,
  mapRoutes: (timelineSlug?: string) =>
    `public:historical-map:routes:${timelineSlug?.trim() || ALL_TIMELINE_SCOPE}`,
} as const;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface PublicTtlCacheOptions {
  ttlMs?: number;
  maxEntries?: number;
  shouldBypass?: () => boolean;
}

function isTestEnvironment(): boolean {
  return process.env.NODE_ENV === TEST_ENV;
}

const ACTIVE_PUBLIC_CACHES = new Set<PublicTtlCache>();

/** Xoá toàn bộ cache public in-memory đã đăng ký sau khi CMS ghi dữ liệu. */
export function invalidateAllPublicCaches(): void {
  for (const cache of ACTIVE_PUBLIC_CACHES) {
    cache.clear();
  }
}

export class PublicTtlCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private generation = 0;
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly shouldBypass: () => boolean;

  constructor(options: PublicTtlCacheOptions = {}) {
    this.ttlMs = options.ttlMs ?? PUBLIC_CACHE_TTL_MS;
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    this.shouldBypass = options.shouldBypass ?? isTestEnvironment;
    ACTIVE_PUBLIC_CACHES.add(this);
  }

  async getOrLoad<T>(key: string, loader: () => Promise<T>): Promise<T> {
    if (this.shouldBypass()) {
      return loader();
    }

    const now = Date.now();
    const cached = this.store.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.value as T;
    }
    if (cached) {
      this.store.delete(key);
    }

    const generation = this.generation;
    const value = await loader();
    // A write may have invalidated the cache while this read was in flight.
    if (generation === this.generation) this.set(key, value, now);
    return value;
  }

  clear(): void {
    this.generation++;
    this.store.clear();
  }

  private set<T>(key: string, value: T, now: number): void {
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      this.evictExpiredOrOldest(now);
    }
    this.store.set(key, { value, expiresAt: now + this.ttlMs });
  }

  private evictExpiredOrOldest(now: number): void {
    for (const [entryKey, entry] of this.store) {
      if (entry.expiresAt <= now) {
        this.store.delete(entryKey);
      }
    }
    if (this.store.size < this.maxEntries) {
      return;
    }
    const oldest = this.store.keys().next();
    if (!oldest.done) {
      this.store.delete(oldest.value);
    }
  }
}
