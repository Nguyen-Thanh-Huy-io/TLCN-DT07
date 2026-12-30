import {
  invalidateAllPublicCaches,
  PUBLIC_CACHE_CONTROL_HEADER,
  PUBLIC_CACHE_KEYS,
  PUBLIC_CACHE_TTL_MS,
  PublicTtlCache,
} from './public-ttl-cache';

describe('PublicTtlCache', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('uses expected TTL, Cache-Control header, and cache key formats', () => {
    expect(PUBLIC_CACHE_TTL_MS).toBe(300_000);
    expect(PUBLIC_CACHE_CONTROL_HEADER).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
    expect(PUBLIC_CACHE_KEYS.CATEGORIES_ALL).toBe('public:categories:all');
    expect(PUBLIC_CACHE_KEYS.TOPICS_ALL).toBe('public:topics:all');
    expect(PUBLIC_CACHE_KEYS.TIMELINES_ALL).toBe('public:timelines:all');
    expect(PUBLIC_CACHE_KEYS.timelineBySlug('nha-tran')).toBe(
      'public:timelines:slug:nha-tran',
    );
    expect(PUBLIC_CACHE_KEYS.mapPins()).toBe(
      'public:historical-map:pins:__all__',
    );
    expect(PUBLIC_CACHE_KEYS.mapPins('  ')).toBe(
      'public:historical-map:pins:__all__',
    );
    expect(PUBLIC_CACHE_KEYS.mapPins(' nha-tran ')).toBe(
      'public:historical-map:pins:nha-tran',
    );
    expect(PUBLIC_CACHE_KEYS.mapTerritories()).toBe(
      'public:historical-map:territories:__all__',
    );
    expect(PUBLIC_CACHE_KEYS.mapRoutes('nha-ly')).toBe(
      'public:historical-map:routes:nha-ly',
    );
  });

  it('builds deterministic normalized cache keys for articles queries', () => {
    const topicIdsInput = ['tp-2', ' tp-1 ', '', 'tp-2'];
    const idsInput = ['art-b', 'art-a', 'art-b'];
    const keyA = PUBLIC_CACHE_KEYS.articles({
      category: ' su-kien ',
      tag: ' t-1 ',
      q: ' Bạch Đằng ',
      topicIds: topicIdsInput,
      ids: idsInput,
      featured: true,
      limit: 20,
    });
    const keyB = PUBLIC_CACHE_KEYS.articles({
      category: 'su-kien',
      tag: 't-1',
      q: 'Bạch Đằng',
      topicIds: ['tp-1', 'tp-2'],
      ids: ['art-a', 'art-b'],
      featured: true,
      limit: 20,
    });

    expect(keyA).toBe(keyB);
    expect(topicIdsInput).toEqual(['tp-2', ' tp-1 ', '', 'tp-2']);
    expect(idsInput).toEqual(['art-b', 'art-a', 'art-b']);

    expect(PUBLIC_CACHE_KEYS.articles({})).toBe(
      PUBLIC_CACHE_KEYS.articles({
        category: undefined,
        tag: undefined,
        q: undefined,
        topicIds: [],
        ids: [],
        featured: false,
        limit: undefined,
      }),
    );

    expect(PUBLIC_CACHE_KEYS.articles({ limit: 0 })).not.toBe(
      PUBLIC_CACHE_KEYS.articles({ limit: undefined }),
    );
    expect(PUBLIC_CACHE_KEYS.articles({ category: 'a', tag: 'b:c' })).not.toBe(
      PUBLIC_CACHE_KEYS.articles({ category: 'a:b', tag: 'c' }),
    );
  });

  it('bypasses cache by default when NODE_ENV is test', async () => {
    const cache = new PublicTtlCache();
    const loader = jest
      .fn<Promise<string>, []>()
      .mockResolvedValueOnce('v1')
      .mockResolvedValueOnce('v2');

    await expect(cache.getOrLoad('k', loader)).resolves.toBe('v1');
    await expect(cache.getOrLoad('k', loader)).resolves.toBe('v2');
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('caches value within TTL and reloads after expiration', async () => {
    let now = 1_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    const cache = new PublicTtlCache({
      ttlMs: 300_000,
      shouldBypass: () => false,
    });
    const loader = jest
      .fn<Promise<string>, []>()
      .mockResolvedValueOnce('cached-1')
      .mockResolvedValueOnce('cached-2');

    await expect(cache.getOrLoad('k', loader)).resolves.toBe('cached-1');
    now += 299_999;
    await expect(cache.getOrLoad('k', loader)).resolves.toBe('cached-1');
    expect(loader).toHaveBeenCalledTimes(1);

    now += 1;
    await expect(cache.getOrLoad('k', loader)).resolves.toBe('cached-2');
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('does not cache rejected promises', async () => {
    const cache = new PublicTtlCache({ shouldBypass: () => false });
    const loader = jest
      .fn<Promise<string>, []>()
      .mockRejectedValueOnce(new Error('db down'))
      .mockResolvedValueOnce('recovered');

    await expect(cache.getOrLoad('k', loader)).rejects.toThrow('db down');
    await expect(cache.getOrLoad('k', loader)).resolves.toBe('recovered');
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('evicts the oldest entry when maxEntries is reached', async () => {
    const cache = new PublicTtlCache({
      ttlMs: 60_000,
      maxEntries: 2,
      shouldBypass: () => false,
    });
    const loaderA = jest.fn<Promise<string>, []>().mockResolvedValue('a');
    const loaderB = jest.fn<Promise<string>, []>().mockResolvedValue('b');
    const loaderC = jest.fn<Promise<string>, []>().mockResolvedValue('c');

    await cache.getOrLoad('a', loaderA);
    await cache.getOrLoad('b', loaderB);
    await cache.getOrLoad('c', loaderC);

    await cache.getOrLoad('b', loaderB);
    await cache.getOrLoad('c', loaderC);
    await cache.getOrLoad('a', loaderA);

    expect(loaderA).toHaveBeenCalledTimes(2);
    expect(loaderB).toHaveBeenCalledTimes(1);
    expect(loaderC).toHaveBeenCalledTimes(1);
  });

  it('does not reinsert an old read after invalidation', async () => {
    const cache = new PublicTtlCache({ shouldBypass: () => false });
    const stale = cache.getOrLoad(
      PUBLIC_CACHE_KEYS.CATEGORIES_ALL,
      async () => 'old',
    );
    cache.clear();
    await stale;
    await expect(
      cache.getOrLoad(PUBLIC_CACHE_KEYS.CATEGORIES_ALL, async () => 'new'),
    ).resolves.toBe('new');
  });

  it('clears all registered caches via invalidateAllPublicCaches', async () => {
    const cacheA = new PublicTtlCache({ shouldBypass: () => false });
    const cacheB = new PublicTtlCache({ shouldBypass: () => false });
    const loaderA = jest
      .fn<Promise<string>, []>()
      .mockResolvedValueOnce('a1')
      .mockResolvedValueOnce('a2');
    const loaderB = jest
      .fn<Promise<string>, []>()
      .mockResolvedValueOnce('b1')
      .mockResolvedValueOnce('b2');

    await expect(cacheA.getOrLoad('k', loaderA)).resolves.toBe('a1');
    await expect(cacheB.getOrLoad('k', loaderB)).resolves.toBe('b1');

    invalidateAllPublicCaches();

    await expect(cacheA.getOrLoad('k', loaderA)).resolves.toBe('a2');
    await expect(cacheB.getOrLoad('k', loaderB)).resolves.toBe('b2');
    expect(loaderA).toHaveBeenCalledTimes(2);
    expect(loaderB).toHaveBeenCalledTimes(2);
  });
});
