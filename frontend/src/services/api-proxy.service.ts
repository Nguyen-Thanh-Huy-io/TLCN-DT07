import { NextRequest, NextResponse } from 'next/server';
import { resolveRuntimeBackendUrl } from '@/constants/api-url';

const HTTP_METHOD_GET = 'GET';
const HTTP_METHOD_HEAD = 'HEAD';
const SET_COOKIE_HEADER = 'set-cookie';
const BODYLESS_METHODS = new Set([HTTP_METHOD_GET, HTTP_METHOD_HEAD]);
const NO_BODY_RESPONSE_STATUSES = new Set([204, 304]);

const STRIPPED_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'accept-encoding',
  'keep-alive',
  'x-forwarded-for',
  'x-real-ip',
  'forwarded',
]);

const STRIPPED_RESPONSE_HEADERS = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'transfer-encoding',
  'keep-alive',
]);

const BLOCKED_INTERNAL_FIRST_SEGMENTS = new Set(['metrics', 'docs', 'docs-json']);
const BLOCKED_PATH_STATUS = 404;
const BLOCKED_PATH_MESSAGE = 'Đường dẫn không tồn tại.';

const UPSTREAM_UNAVAILABLE_STATUS = 502;
const UPSTREAM_UNAVAILABLE_MESSAGE = 'Không thể kết nối máy chủ Backend lúc này.';

function isBlockedInternalPath(pathSegments: readonly string[]): boolean {
  const normalized: string[] = [];
  for (const rawSegment of pathSegments) {
    let decoded = rawSegment;
    try {
      decoded = decodeURIComponent(rawSegment);
    } catch {
      return true;
    }
    for (const part of decoded.split(/[\\/]+/)) {
      const lower = part.trim().toLowerCase();
      if (!lower || lower === '.') continue;
      if (lower === '..') {
        normalized.pop();
        continue;
      }
      normalized.push(lower);
    }
  }
  const firstSegment = normalized[0];
  return firstSegment !== undefined && BLOCKED_INTERNAL_FIRST_SEGMENTS.has(firstSegment);
}

function buildForwardHeaders(source: Headers): Headers {
  const forwarded = new Headers();
  source.forEach((value, key) => {
    if (!STRIPPED_REQUEST_HEADERS.has(key.toLowerCase())) {
      forwarded.set(key, value);
    }
  });
  return forwarded;
}

function buildResponseHeaders(upstream: Headers): Headers {
  const responseHeaders = new Headers();
  upstream.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower !== SET_COOKIE_HEADER && !STRIPPED_RESPONSE_HEADERS.has(lower)) {
      responseHeaders.set(key, value);
    }
  });

  const getSetCookie = (upstream as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof getSetCookie === 'function') {
    for (const cookie of getSetCookie.call(upstream)) {
      responseHeaders.append(SET_COOKIE_HEADER, cookie);
    }
  } else {
    const rawCookie = upstream.get(SET_COOKIE_HEADER);
    if (rawCookie) {
      responseHeaders.append(SET_COOKIE_HEADER, rawCookie);
    }
  }

  return responseHeaders;
}

/**
 * Chuyển tiếp mọi request từ `/api-proxy/*` sang Backend nội bộ theo biến môi trường runtime
 * (`INTERNAL_API_URL` / `BACKEND_INTERNAL_URL`), tránh đóng cứng `127.0.0.1:5000` lúc Docker build.
 */
export async function forwardApiProxyRequest(
  request: NextRequest,
  pathSegments: readonly string[],
): Promise<Response> {
  if (isBlockedInternalPath(pathSegments)) {
    return NextResponse.json(
      {
        success: false,
        statusCode: BLOCKED_PATH_STATUS,
        message: BLOCKED_PATH_MESSAGE,
      },
      { status: BLOCKED_PATH_STATUS },
    );
  }

  const backendBase = resolveRuntimeBackendUrl();
  const joinedPath = pathSegments.map((segment) => encodeURIComponent(segment)).join('/');
  const targetUrl = `${backendBase}/${joinedPath}${request.nextUrl.search}`;

  const init: RequestInit = {
    method: request.method,
    headers: buildForwardHeaders(request.headers),
    redirect: 'manual',
    cache: 'no-store',
  };

  if (!BODYLESS_METHODS.has(request.method.toUpperCase())) {
    const bodyBuffer = await request.arrayBuffer();
    if (bodyBuffer.byteLength > 0) {
      init.body = bodyBuffer;
    }
  }

  try {
    // eslint-disable-next-line no-restricted-syntax -- Server-side reverse proxy forwarder
    const upstream = await fetch(targetUrl, init);
    const responseHeaders = buildResponseHeaders(upstream.headers);

    if (
      NO_BODY_RESPONSE_STATUSES.has(upstream.status) ||
      request.method.toUpperCase() === HTTP_METHOD_HEAD
    ) {
      return new Response(null, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: responseHeaders,
      });
    }

    const payload = await upstream.arrayBuffer();
    return new Response(payload, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        statusCode: UPSTREAM_UNAVAILABLE_STATUS,
        message: UPSTREAM_UNAVAILABLE_MESSAGE,
      },
      { status: UPSTREAM_UNAVAILABLE_STATUS },
    );
  }
}
