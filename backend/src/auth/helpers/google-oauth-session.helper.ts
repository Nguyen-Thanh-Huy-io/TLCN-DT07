import { LoginAction } from '@prisma/client';
import config from '../../common/config/app.config';
import AppError from '../../common/errors/app.error';
import { CustomLoggerService } from '../../common/services/custom-logger.service';
import { PrismaService } from '../../common/services/prisma.service';
import { RedisService } from '../../common/services/redis.service';
import { AUTH_CONFIG } from '../config/auth.config';
import { IStoredRefreshToken, UserRole } from '../interfaces/auth.interface';
import {
  IGoogleOAuthLoginResponse,
  IGoogleUserInfo,
} from '../interfaces/google-oauth.interface';
import { AuthUtilsService } from '../services/auth-utils.service';
import {
  generateGoogleUsername,
  parseExpiryToSeconds,
} from './google-oauth-token.helper';

export const GOOGLE_USER_SELECT = {
  id: true,
  email: true,
  username: true,
  role: true,
  verified: true,
  status: true,
  provider: true,
  providerId: true,
  tokenVersion: true,
} as const;

export function assertGoogleAccountActive(status: string): void {
  if (status === 'BLOCKED' || status === 'SUSPENDED') {
    throw AppError.forbidden(
      `Your account has been ${status.toLowerCase()}. Please contact support.`,
    );
  }
  if (status === 'DELETED' || status === 'INACTIVE') {
    throw AppError.unauthorized('Invalid credentials');
  }
}

export async function linkGoogleToLocalAccountRecord(
  prismaService: PrismaService,
  customLogger: CustomLoggerService,
  context: string,
  existingUserId: string,
  googleUser: IGoogleUserInfo,
) {
  const linked = await prismaService.$transaction(async (tx) => {
    const linkedUser = await tx.authUser.update({
      where: { id: existingUserId },
      data: { providerId: googleUser.sub, verified: true },
      select: GOOGLE_USER_SELECT,
    });

    const existingProfile = await tx.userProfile.findUnique({
      where: { authId: linkedUser.id },
      select: { id: true, firstName: true, lastName: true, avatarUrl: true },
    });
    const defaultFirstName =
      googleUser.given_name || googleUser.name?.split(' ')[0] || '';

    if (!existingProfile) {
      await tx.userProfile.create({
        data: {
          authId: linkedUser.id,
          firstName: defaultFirstName,
          lastName: googleUser.family_name || '',
          avatarUrl: googleUser.picture || null,
        },
      });
    } else {
      const profilePatch: {
        firstName?: string;
        lastName?: string;
        avatarUrl?: string;
      } = {};
      if (!existingProfile.firstName) profilePatch.firstName = defaultFirstName;
      if (!existingProfile.lastName && googleUser.family_name) {
        profilePatch.lastName = googleUser.family_name;
      }
      if (!existingProfile.avatarUrl && googleUser.picture) {
        profilePatch.avatarUrl = googleUser.picture;
      }
      if (Object.keys(profilePatch).length > 0) {
        await tx.userProfile.update({
          where: { authId: linkedUser.id },
          data: profilePatch,
        });
      }
    }

    return linkedUser;
  });

  customLogger.log(
    `Auto-linked Google account (${googleUser.sub}) to existing local user: ${googleUser.email}`,
    context,
  );
  return linked;
}

export async function createGoogleAuthUserRecord(
  prismaService: PrismaService,
  customLogger: CustomLoggerService,
  context: string,
  googleUser: IGoogleUserInfo,
) {
  const username = generateGoogleUsername(googleUser);
  const created = await prismaService.$transaction(async (tx) => {
    const newUser = await tx.authUser.create({
      data: {
        email: googleUser.email,
        username,
        password: '',
        role: 'USER',
        verified: true,
        status: 'ACTIVE',
        provider: 'google',
        providerId: googleUser.sub,
      },
      select: GOOGLE_USER_SELECT,
    });

    await tx.authSecurity.create({
      data: { authId: newUser.id, failedAttempts: 0 },
    });

    await tx.userProfile.create({
      data: {
        authId: newUser.id,
        firstName:
          googleUser.given_name || googleUser.name?.split(' ')[0] || '',
        lastName: googleUser.family_name || '',
        avatarUrl: googleUser.picture || null,
      },
    });

    return newUser;
  });

  customLogger.log(
    `New user created via Google OAuth: ${googleUser.email}`,
    context,
  );
  return created;
}

async function addGoogleUserSession(
  redisService: RedisService,
  userId: string,
  jti: string,
  ttl: number,
): Promise<void> {
  const sessionKey = `${config.redis_cache_key_prefix}:${AUTH_CONFIG.CACHE_PREFIXES.USER_SESSIONS}:${userId}`;
  const sessions = (await redisService.get<string[]>(sessionKey)) || [];
  if (!sessions.includes(jti)) sessions.push(jti);
  await redisService.set(sessionKey, sessions, ttl);
}

async function enforceGoogleMaxDevices(
  redisService: RedisService,
  userId: string,
  maxDevices: number,
): Promise<void> {
  const sessionKey = `${config.redis_cache_key_prefix}:${AUTH_CONFIG.CACHE_PREFIXES.USER_SESSIONS}:${userId}`;
  const sessions = (await redisService.get<string[]>(sessionKey)) || [];

  if (sessions.length > maxDevices) {
    const sessionsToRemove = sessions.slice(0, sessions.length - maxDevices);
    for (const jti of sessionsToRemove) {
      const tokenKey = `${config.redis_cache_key_prefix}:${AUTH_CONFIG.CACHE_PREFIXES.REFRESH_TOKEN}:${userId}:${jti}`;
      await redisService.del(tokenKey);
    }

    const remainingSessions = sessions.slice(sessions.length - maxDevices);
    await redisService.set(
      sessionKey,
      remainingSessions,
      parseExpiryToSeconds(AUTH_CONFIG.TOKEN_EXPIRY.REFRESH),
    );
  }
}

async function logGoogleLoginAttempt(
  prismaService: PrismaService,
  customLogger: CustomLoggerService,
  context: string,
  data: {
    authId: string;
    ip: string;
    userAgent: string;
    device?: string;
    success: boolean;
    failureReason?: string;
  },
): Promise<void> {
  try {
    await prismaService.loginHistory.create({
      data: {
        authId: data.authId,
        ipAddress: data.ip,
        userAgent: data.userAgent,
        device_id: data.device,
        action: LoginAction.login,
        success: data.success,
        failureReason: data.failureReason,
      },
    });
  } catch (error) {
    customLogger.error(
      `Failed to log login attempt: ${error instanceof Error ? error.message : String(error)}`,
      undefined,
      context,
    );
  }
}

export async function issueTokensForGoogleUser(
  deps: {
    redisService: RedisService;
    prismaService: PrismaService;
    authUtilsService: AuthUtilsService;
    customLogger: CustomLoggerService;
    context: string;
  },
  user: {
    id: string;
    email: string;
    username: string;
    role: UserRole;
    tokenVersion: number;
    verified: boolean;
    provider: string;
    providerId: string | null;
  },
  meta: { ip: string; userAgent: string; device?: string },
  isNewUser: boolean,
): Promise<IGoogleOAuthLoginResponse> {
  const {
    redisService,
    prismaService,
    authUtilsService,
    customLogger,
    context,
  } = deps;
  const { ip, userAgent, device } = meta;

  const lockKey = `${config.redis_cache_key_prefix}:lock:login:${user.id}`;
  const lockAcquired = await redisService.setNX(lockKey, '1', 5);
  if (!lockAcquired) {
    throw AppError.conflict(
      'Another login is in progress. Please try again in a moment.',
    );
  }

  try {
    const jti = authUtilsService.generateSecureId();
    const accessToken = authUtilsService.createAccessToken({
      userId: user.id,
      role: user.role,
      tokenVersion: user.tokenVersion,
    });
    const refreshToken = authUtilsService.createRefreshToken(
      { userId: user.id },
      jti,
    );
    const tokenHash = authUtilsService.hashToken(refreshToken);
    const refreshTokenTTL = parseExpiryToSeconds(
      AUTH_CONFIG.TOKEN_EXPIRY.REFRESH,
    );
    const refreshTokenKey = `${config.redis_cache_key_prefix}:${AUTH_CONFIG.CACHE_PREFIXES.REFRESH_TOKEN}:${user.id}:${jti}`;

    const storedTokenData: IStoredRefreshToken = {
      userId: user.id,
      jti,
      tokenHash,
      ip,
      userAgent,
      device,
      createdAt: new Date().toISOString(),
    };
    await redisService.set(refreshTokenKey, storedTokenData, refreshTokenTTL);
    await addGoogleUserSession(redisService, user.id, jti, refreshTokenTTL);

    await enforceGoogleMaxDevices(
      redisService,
      user.id,
      AUTH_CONFIG.SESSION.MAX_DEVICES_PER_USER,
    ).catch((error) => {
      customLogger.warn(
        `Failed to enforce max devices: ${error instanceof Error ? error.message : String(error)}`,
        context,
      );
    });

    void logGoogleLoginAttempt(prismaService, customLogger, context, {
      authId: user.id,
      ip,
      userAgent,
      device,
      success: true,
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        verified: user.verified,
        provider: user.provider,
        providerId: user.providerId || '',
      },
      expiresIn: parseExpiryToSeconds(AUTH_CONFIG.TOKEN_EXPIRY.ACCESS),
      isNewUser,
    };
  } finally {
    await redisService.del(lockKey);
  }
}
