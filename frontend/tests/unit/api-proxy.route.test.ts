import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { resolveRuntimeBackendUrl } from '@/constants/api-url';
import { GET, POST } from '@/app/api-proxy/[...path]/route';

const ORIGINAL_ENV = { ...process.env };

describe('Runtime /api-proxy/[...path] Route Handler & resolveRuntimeBackendUrl', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
  });

  it('resolveRuntimeBackendUrl đọc BACKEND_INTERNAL_URL tại runtime (Cloud Run) và chuẩn hoá localhost -> 127.0.0.1', () => {
    delete process.env.INTERNAL_API_URL;
    process.env.BACKEND_INTERNAL_URL = 'https://hisgo-backend-demo.a.run.app/';
    expect(resolveRuntimeBackendUrl()).toBe('https://hisgo-backend-demo.a.run.app');

    process.env.INTERNAL_API_URL = 'http://localhost:5010/';
    expect(resolveRuntimeBackendUrl()).toBe('http://127.0.0.1:5010');
  });

  it('chuyển tiếp POST /api-proxy/auth cùng query, body, Authorization và status gốc từ Backend', async () => {
    delete process.env.INTERNAL_API_URL;
    process.env.BACKEND_INTERNAL_URL = 'https://hisgo-backend-demo.a.run.app';

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { id: 'u1' } }), {
        status: 201,
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'sid=abc; HttpOnly',
        },
      }),
    );

    const req = new NextRequest('https://hisgo.io.vn/api-proxy/auth?source=web', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: 'Bearer token-123',
        host: 'hisgo.io.vn',
        'x-forwarded-for': '1.2.3.4, 5.6.7.8',
        'x-real-ip': '1.2.3.4',
        forwarded: 'for=1.2.3.4',
      },
      body: JSON.stringify({ email: 'test@hisgo.vn' }),
    });

    const res = await POST(req, { params: Promise.resolve({ path: ['auth'] }) });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ success: true, data: { id: 'u1' } });
    expect(res.headers.get('set-cookie')).toContain('sid=abc');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0];
    expect(calledUrl).toBe('https://hisgo-backend-demo.a.run.app/auth?source=web');
    const sentHeaders = calledInit?.headers as Headers;
    expect(sentHeaders.get('authorization')).toBe('Bearer token-123');
    expect(sentHeaders.get('host')).toBeNull();
    expect(sentHeaders.get('x-forwarded-for')).toBeNull();
    expect(sentHeaders.get('x-real-ip')).toBeNull();
    expect(sentHeaders.get('forwarded')).toBeNull();
  });

  it('chặn các đường dẫn nội bộ /metrics, /docs, /docs-json và biến thể traversal/encoding', async () => {
    delete process.env.INTERNAL_API_URL;
    process.env.BACKEND_INTERNAL_URL = 'https://hisgo-backend-demo.a.run.app';
    const fetchMock = vi.spyOn(globalThis, 'fetch');

    const blockedPaths = [
      ['metrics'],
      ['metrics', 'json'],
      ['METRICS'],
      ['docs'],
      ['docs', 'swagger-ui.css'],
      ['docs-json'],
      ['public', '..', 'metrics'],
      ['%6detrics'],
    ];

    for (const segments of blockedPaths) {
      const req = new NextRequest(`https://hisgo.io.vn/api-proxy/${segments.join('/')}`, {
        method: 'GET',
      });
      const res = await GET(req, { params: Promise.resolve({ path: segments }) });
      expect(res.status).toBe(404);
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('trả về 502 JSON thân thiện khi Backend không thể kết nối', async () => {
    delete process.env.INTERNAL_API_URL;
    process.env.BACKEND_INTERNAL_URL = 'https://hisgo-backend-demo.a.run.app';
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ECONNREFUSED'));

    const req = new NextRequest('https://hisgo.io.vn/api-proxy/public/timelines', {
      method: 'GET',
    });

    const res = await GET(req, { params: Promise.resolve({ path: ['public', 'timelines'] }) });
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.statusCode).toBe(502);
  });
});
