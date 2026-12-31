import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  API_PROXY_PATH,
  resolvePublicFetchBaseUrl,
  resolveRuntimeBackendUrl,
} from '@/constants/api-url';
import {
  fetchCategories,
  type PublicCategory,
  type PublicTimeline,
  type PublicTopicRef,
} from '@/services/public/public-content.service';
import * as landingService from '@/services/entities/landing.service';
import * as skAdapter from '@/components/timeline/sk-adapter';
import { GET as getTimelineRealm } from '@/app/bff/timeline-realm/route';
import { GET as getLegacyTimelineRealm } from '@/app/api/public/timeline-realm/route';

const MOCK_CATEGORIES: PublicCategory[] = [
  {
    id: 'cat-1',
    name: 'Sự kiện',
    slug: 'su-kien',
    icon: null,
    parentId: null,
    description: null,
    displayOrder: 1,
    articleCount: 10,
  },
];

const MOCK_TOPICS: PublicTopicRef[] = [
  { id: 'topic-vn', name: 'Lịch sử Việt Nam', slug: 'lich-su-viet-nam', parentId: null },
  { id: 'topic-world', name: 'Lịch sử Thế giới', slug: 'lich-su-the-gioi', parentId: null },
];

const MOCK_SUMMARY_TIMELINES: PublicTimeline[] = [
  {
    id: 'tl-vn',
    slug: 'lich-su-viet-nam',
    title: 'Lịch sử Việt Nam',
    description: null,
    coverImageUrl: null,
    displayOrder: 1,
    topicId: 'topic-vn',
    topic: {
      id: 'topic-vn',
      name: 'Lịch sử Việt Nam',
      slug: 'lich-su-viet-nam',
      displayOrder: 1,
      parentId: null,
    },
    nodes: [],
    nodeCount: 3,
    minYear: 938,
    maxYear: 1975,
  },
  {
    id: 'tl-world',
    slug: 'lich-su-the-gioi',
    title: 'Lịch sử Thế giới',
    description: null,
    coverImageUrl: null,
    displayOrder: 2,
    topicId: 'topic-world',
    topic: {
      id: 'topic-world',
      name: 'Lịch sử Thế giới',
      slug: 'lich-su-the-gioi',
      displayOrder: 2,
      parentId: null,
    },
    nodes: [],
    nodeCount: 2,
    minYear: 1789,
    maxYear: 1945,
  },
];

function createJsonResponse(data: unknown): Response {
  return new Response(JSON.stringify({ data }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('resolvePublicFetchBaseUrl & browser /api-proxy routing', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('trả về /api-proxy trên trình duyệt và backend nội bộ trên server', () => {
    expect(typeof window).toBe('object');
    expect(resolvePublicFetchBaseUrl()).toBe(API_PROXY_PATH);

    vi.stubGlobal('window', undefined);
    expect(resolvePublicFetchBaseUrl()).toBe(resolveRuntimeBackendUrl());
  });

  it('fetchCategories() gọi qua /api-proxy/public/categories khi chạy trên trình duyệt', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(createJsonResponse(MOCK_CATEGORIES));

    const result = await fetchCategories();

    expect(fetchSpy).toHaveBeenCalledWith('/api-proxy/public/categories', {
      cache: 'no-store',
    });
    expect(result).toEqual(MOCK_CATEGORIES);
  });
});

describe('/bff/timeline-realm route handler', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('re-export giữ tương thích ngược từ /api/public/timeline-realm', () => {
    expect(getLegacyTimelineRealm).toBe(getTimelineRealm);
  });

  it('trả về HTTP 400 khi thiếu tham số realm', async () => {
    const req = new NextRequest('https://hisgo.io.vn/bff/timeline-realm');
    const res = await getTimelineRealm(req);

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ message: 'Thiếu tham số realm' });
  });

  it('trả về HTTP 404 khi không tìm thấy nhánh dòng thời gian', async () => {
    vi.spyOn(landingService, 'fetchTimelineRealmBundle').mockResolvedValueOnce({
      periods: [],
      summaryPeriods: [],
      events: [],
      availableRealms: [],
      categories: [],
      resolvedRealmId: null,
    });

    const req = new NextRequest('https://hisgo.io.vn/bff/timeline-realm?realm=khong-ton-tai');
    const res = await getTimelineRealm(req);

    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({
      message: 'Không tìm thấy nhánh dòng thời gian',
    });
  });

  it('trả về HTTP 200 kèm eras và Cache-Control khi realm=lich-su-the-gioi khớp', async () => {
    const mockEra = {
      id: 'tl-world',
      slug: 'lich-su-the-gioi',
      title: 'Lịch sử Thế giới',
      periodLabel: '1789 – 1945',
      subEras: [],
    } as unknown as skAdapter.Era;

    vi.spyOn(landingService, 'fetchTimelineRealmBundle').mockResolvedValueOnce({
      periods: [],
      summaryPeriods: [],
      events: [],
      availableRealms: [],
      categories: MOCK_CATEGORIES,
      resolvedRealmId: 'tl-world',
    });
    vi.spyOn(skAdapter, 'buildEraDataset').mockReturnValueOnce([mockEra]);

    const req = new NextRequest(
      'https://hisgo.io.vn/bff/timeline-realm?realm=lich-su-the-gioi',
    );
    const res = await getTimelineRealm(req);

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe(
      'public, max-age=60, stale-while-revalidate=300',
    );
    await expect(res.json()).resolves.toEqual({ eras: [mockEra] });
  });
});

describe('fetchTimelineRealmBundle fallbackToDefault', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('rơi về realm mặc định khi scope không khớp và bật fallbackToDefault', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/public/timelines?summary=1')) {
        return createJsonResponse(MOCK_SUMMARY_TIMELINES);
      }
      if (url.includes('/public/timelines?rootTopicId=topic-vn')) {
        return createJsonResponse([MOCK_SUMMARY_TIMELINES[0]]);
      }
      if (url.includes('/public/topics')) {
        return createJsonResponse(MOCK_TOPICS);
      }
      if (url.includes('/public/categories')) {
        return createJsonResponse(MOCK_CATEGORIES);
      }
      return createJsonResponse([]);
    });

    const fallbackBundle = await landingService.fetchTimelineRealmBundle('unknown-scope', {
      fallbackToDefault: true,
    });
    expect(fallbackBundle.resolvedRealmId).toBe('tl-vn');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining('/public/timelines?rootTopicId=topic-vn'),
      expect.anything(),
    );

    const strictBundle = await landingService.fetchTimelineRealmBundle('unknown-scope');
    expect(strictBundle.resolvedRealmId).toBeNull();
  });
});
