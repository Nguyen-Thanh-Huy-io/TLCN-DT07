import type { NextRequest } from 'next/server';
import { forwardApiProxyRequest } from '@/services/api-proxy.service';

export const dynamic = 'force-dynamic';

interface ProxyRouteContext {
  readonly params: Promise<{ path?: string[] }>;
}

async function handleProxyRequest(
  request: NextRequest,
  context: ProxyRouteContext,
): Promise<Response> {
  const { path = [] } = await context.params;
  return forwardApiProxyRequest(request, path);
}

export const GET = handleProxyRequest;
export const POST = handleProxyRequest;
export const PUT = handleProxyRequest;
export const PATCH = handleProxyRequest;
export const DELETE = handleProxyRequest;
export const HEAD = handleProxyRequest;
export const OPTIONS = handleProxyRequest;
