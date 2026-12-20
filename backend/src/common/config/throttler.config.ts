/**
 * Rate Limiting Configuration
 *
 * Uses @nestjs/throttler with Redis storage for distributed rate limiting.
 * This ensures consistent rate limits across multiple app instances.
 */

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const DEFAULT_AUTH_THROTTLE_TTL_MS = 5 * 60 * 1000; // 5 phút
const DEFAULT_AUTH_THROTTLE_LIMIT = 20; // 20 lượt / 5 phút theo cặp (IP thật + email)

export const THROTTLER_HEADERS = {
  FORWARDED_FOR: 'x-forwarded-for',
  REAL_IP: 'x-real-ip',
} as const;

export const THROTTLER_CONFIG = {
  // Default rate limit (applies to all routes unless overridden)
  DEFAULT: {
    ttl: 60000, // 60 seconds (1 minute)
    limit: 1000, // 1000 requests per minute
  },

  // Strict rate limit for sensitive endpoints (signup, password reset)
  STRICT: {
    ttl: 60000, // 60 seconds
    limit: 20, // 20 requests per minute
  },

  // Rate limit cho Auth (chống brute-force nhưng không chặn nhầm người dùng dùng chung Wi-Fi)
  AUTH: {
    ttl: parsePositiveInt(
      process.env.AUTH_THROTTLE_TTL_MS,
      DEFAULT_AUTH_THROTTLE_TTL_MS,
    ),
    limit: parsePositiveInt(
      process.env.AUTH_THROTTLE_LIMIT,
      DEFAULT_AUTH_THROTTLE_LIMIT,
    ),
  },

  // Relaxed for read-heavy endpoints
  RELAXED: {
    ttl: 60000, // 60 seconds
    limit: 1000, // 1000 requests per minute
  },
} as const;

/** Bộ đếm đăng nhập (AuthUtilsService.checkRateLimit) vẫn chạy ở 'test' vì có unit test kiểm hành vi 429. */
export const AUTH_RATE_LIMIT_EXEMPT_ENVS: readonly string[] = ['development'];
export const GUARD_RATE_LIMIT_EXEMPT_ENVS: readonly string[] = [
  'test',
  ...AUTH_RATE_LIMIT_EXEMPT_ENVS,
];

/**
 * Error messages for rate limiting
 */
export const THROTTLER_MESSAGES = {
  DEFAULT: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  AUTH: 'Bạn đã thử đăng nhập quá nhiều lần. Vui lòng đợi 5 phút rồi thử lại.',
  SIGNUP: 'Quá nhiều yêu cầu đăng ký từ thiết bị này. Vui lòng thử lại sau.',
} as const;
