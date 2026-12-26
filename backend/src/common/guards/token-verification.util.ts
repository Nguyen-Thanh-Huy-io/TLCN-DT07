import { UnauthorizedException } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import config from '../config/app.config';
import { tokenVersionCacheKey } from '../constants/cache-keys.constant';
import { PrismaService } from '../services/prisma.service';
import { RedisService } from '../services/redis.service';

export interface VerifiedAccessTokenPayload {
  userId: string;
  role: string;
  tokenVersion: number;
}

const TOKEN_VERSION_CACHE_TTL_SECONDS = 3600;

/**
 * Extract bearer token from an Authorization header value.
 */
export function extractBearerToken(
  authHeader: string | string[] | undefined,
): string | undefined {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw) {
    return undefined;
  }
  const [type, token] = raw.split(' ');
  return type === 'Bearer' && token ? token.trim() : undefined;
}

/**
 * Verify JWT signature, tokenVersion (Redis cache with DB fallback), and ACTIVE status.
 */
export async function verifyAccessTokenWithState(
  token: string,
  redisService: RedisService,
  prismaService: PrismaService,
): Promise<VerifiedAccessTokenPayload> {
  let payload: VerifiedAccessTokenPayload;
  try {
    payload = jwt.verify(
      token,
      config.jwt_access_secret,
    ) as VerifiedAccessTokenPayload;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedException('Token has expired');
    }
    throw new UnauthorizedException('Invalid token');
  }

  if (
    !payload ||
    typeof payload.userId !== 'string' ||
    !payload.userId.trim() ||
    typeof payload.tokenVersion !== 'number'
  ) {
    throw new UnauthorizedException('Invalid token payload');
  }

  const currentVersion = await resolveTokenVersion(
    payload.userId,
    redisService,
    prismaService,
  );

  if (currentVersion !== payload.tokenVersion) {
    throw new UnauthorizedException(
      'Token has been revoked. Please login again.',
    );
  }

  return payload;
}

async function resolveTokenVersion(
  userId: string,
  redisService: RedisService,
  prismaService: PrismaService,
): Promise<number> {
  const cacheKey = tokenVersionCacheKey(userId);
  const cachedVersion = await redisService.get<number>(cacheKey);
  if (cachedVersion !== null && cachedVersion !== undefined) {
    return cachedVersion;
  }

  const user = await prismaService.authUser.findUnique({
    where: { id: userId },
    select: { tokenVersion: true, status: true },
  });

  if (!user) {
    throw new UnauthorizedException('User not found');
  }

  if (user.status !== UserStatus.ACTIVE) {
    throw new UnauthorizedException('User account is not active');
  }

  await redisService.set(
    cacheKey,
    user.tokenVersion,
    TOKEN_VERSION_CACHE_TTL_SECONDS,
  );

  return user.tokenVersion;
}
