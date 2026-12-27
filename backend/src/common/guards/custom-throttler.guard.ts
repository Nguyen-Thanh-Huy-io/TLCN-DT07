import { Injectable, ExecutionContext } from '@nestjs/common';
import { ThrottlerException, ThrottlerGuard } from '@nestjs/throttler';
import config from '../config/app.config';
import {
  GUARD_RATE_LIMIT_EXEMPT_ENVS,
  THROTTLER_MESSAGES,
} from '../config/throttler.config';

const UNKNOWN_CLIENT_IP = 'unknown';

export interface ThrottlerRequestLike {
  ip?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: { email?: unknown };
  socket?: { remoteAddress?: string };
}

/**
 * Lấy IP client từ `req.ip` do Express xác định theo cấu hình `trust proxy: 1`.
 * Không đọc trực tiếp header `X-Forwarded-For` / `X-Real-IP` để tránh client tự giả mạo.
 */
export function resolveClientIp(req: ThrottlerRequestLike): string {
  if (typeof req.ip === 'string' && req.ip.trim()) {
    return req.ip.trim();
  }

  if (
    typeof req.socket?.remoteAddress === 'string' &&
    req.socket.remoteAddress.trim()
  ) {
    return req.socket.remoteAddress.trim();
  }

  return UNKNOWN_CLIENT_IP;
}

/**
 * Custom Throttler Guard:
 * - Bỏ qua Swagger, Prometheus metrics và favicon.
 * - Tách bộ đếm theo IP đã xác thực (`req.ip`) kết hợp email khi gửi body Auth
 *   để người dùng cùng mạng Wi-Fi / thử nhiều role không bị khóa chéo nhau.
 */
@Injectable()
export class CustomThrottlerGuard extends ThrottlerGuard {
  protected getTracker(req: Record<string, unknown>): Promise<string> {
    const typedReq = req as ThrottlerRequestLike;
    const clientIp = resolveClientIp(typedReq);
    const rawEmail = typedReq.body?.email;
    const normalizedEmail =
      typeof rawEmail === 'string' && rawEmail.trim()
        ? rawEmail.trim().toLowerCase()
        : '';

    return Promise.resolve(
      normalizedEmail ? `${clientIp}:${normalizedEmail}` : clientIp,
    );
  }

  protected throwThrottlingException(): Promise<void> {
    throw new ThrottlerException(THROTTLER_MESSAGES.DEFAULT);
  }
  protected async shouldSkip(context: ExecutionContext): Promise<boolean> {
    if (GUARD_RATE_LIMIT_EXEMPT_ENVS.includes(config.node_env)) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const path = request.url as string;

    // Skip throttling for Swagger/OpenAPI documentation
    if (
      path.startsWith('/docs') ||
      path.startsWith('/api-json') ||
      path.startsWith('/swagger') ||
      path.includes('swagger') ||
      path.includes('-json')
    ) {
      return true;
    }

    // Skip throttling for metrics endpoints (Prometheus)
    if (path.startsWith('/metrics')) {
      return true;
    }

    // Skip throttling for favicon
    if (path === '/favicon.ico') {
      return true;
    }

    // Check if route has @SkipThrottle decorator
    return super.shouldSkip(context);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      return await super.canActivate(context);
    } catch (error) {
      // Nếu lỗi 429 Too Many Requests hợp lệ thì vẫn chặn
      if (
        error &&
        typeof error === 'object' &&
        'status' in error &&
        error.status === 429
      ) {
        throw error;
      }
      // Nếu Redis tạm thời chưa kết nối kịp (ECONNREFUSED / MaxRetriesPerRequestError), không làm sập API 500
      return true;
    }
  }
}
