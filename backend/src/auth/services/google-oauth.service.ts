import { Injectable } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { JwksClient } from 'jwks-rsa';
import config from '../../common/config/app.config';
import AppError from '../../common/errors/app.error';
import { CustomLoggerService } from '../../common/services/custom-logger.service';
import { PrismaService } from '../../common/services/prisma.service';
import { RedisService } from '../../common/services/redis.service';
import {
  GOOGLE_OAUTH_CONFIG,
  getGoogleOAuthCredentials,
} from '../config/google-oauth.config';
import {
  GOOGLE_USER_SELECT,
  assertGoogleAccountActive,
  createGoogleAuthUserRecord,
  issueTokensForGoogleUser,
  linkGoogleToLocalAccountRecord,
} from '../helpers/google-oauth-session.helper';
import {
  exchangeGoogleCodeForTokens,
  fetchGoogleUserInfo,
  generateCodeChallenge,
  generateCodeVerifier,
  generateStateToken,
  revokeGoogleOAuthToken,
  validateOAuthRedirectUrl,
} from '../helpers/google-oauth-token.helper';
import {
  IGoogleIdTokenClaims,
  IGoogleOAuthLoginResponse,
  IGoogleOAuthState,
  IGoogleUserInfo,
} from '../interfaces/google-oauth.interface';
import { AuthUtilsService } from './auth-utils.service';

export { validateOAuthRedirectUrl };

/**
 * Google OAuth Service
 * Implements Google OAuth 2.0 with PKCE (Proof Key for Code Exchange)
 */
@Injectable()
export class GoogleOAuthService {
  private readonly context = 'GoogleOAuthService';
  private readonly jwksClient: JwksClient;

  constructor(
    private readonly customLogger: CustomLoggerService,
    private readonly redisService: RedisService,
    private readonly prismaService: PrismaService,
    private readonly authUtilsService: AuthUtilsService,
  ) {
    this.jwksClient = new JwksClient({
      jwksUri: GOOGLE_OAUTH_CONFIG.ENDPOINTS.JWKS,
      cache: true,
      cacheMaxAge: 86400000, // 24 hours
      rateLimit: true,
      jwksRequestsPerMinute: 10,
    });
  }

  private async getGooglePublicKey(kid: string): Promise<string> {
    try {
      const key = await this.jwksClient.getSigningKey(kid);
      return key.getPublicKey();
    } catch (error) {
      this.customLogger.error(
        `Failed to fetch Google public key: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error.stack : undefined,
        this.context,
      );
      throw AppError.unauthorized('Failed to verify ID token signature');
    }
  }

  private async verifyIdToken(idToken: string): Promise<IGoogleIdTokenClaims> {
    try {
      const { clientId } = getGoogleOAuthCredentials();
      const decoded = jwt.decode(idToken, { complete: true });

      if (!decoded || typeof decoded === 'string' || !decoded.header.kid) {
        throw new Error('Invalid token format or missing kid');
      }

      const publicKey = await this.getGooglePublicKey(decoded.header.kid);
      const payload = jwt.verify(idToken, publicKey, {
        algorithms: ['RS256'],
        issuer: ['accounts.google.com', `https://${'accounts.google.com'}`],
        audience: clientId,
        clockTolerance: 60,
      }) as IGoogleIdTokenClaims;

      if (!payload.email_verified) {
        throw new Error('Email not verified by Google');
      }

      this.customLogger.log(
        `ID token verified successfully for: ${payload.email}`,
        this.context,
      );
      return payload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        this.customLogger.warn('ID token expired', this.context);
        throw AppError.unauthorized('ID token has expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        this.customLogger.warn(
          `Invalid ID token: ${error.message}`,
          this.context,
        );
        throw AppError.unauthorized('Invalid ID token signature');
      }
      this.customLogger.error(
        'Failed to verify ID token',
        error instanceof Error ? error.stack : undefined,
        this.context,
      );
      throw AppError.unauthorized('Failed to verify ID token');
    }
  }

  /**
   * Generate Google OAuth authorization URL
   * Implements PKCE for enhanced security
   */
  async getAuthorizationUrl(
    meta: { ip: string; userAgent: string },
    redirectUrl?: string,
  ): Promise<{ url: string; state: string }> {
    const validatedRedirectUrl = redirectUrl
      ? validateOAuthRedirectUrl(redirectUrl)
      : undefined;

    const { clientId, redirectUri } = getGoogleOAuthCredentials();
    const state = generateStateToken();
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = generateCodeChallenge(codeVerifier);

    const stateData: IGoogleOAuthState = {
      state,
      codeVerifier,
      redirectUrl: validatedRedirectUrl,
      ip: meta.ip,
      userAgent: meta.userAgent,
      createdAt: new Date().toISOString(),
    };

    const stateKey = `${config.redis_cache_key_prefix}:${GOOGLE_OAUTH_CONFIG.STATE.CACHE_PREFIX}:${state}`;
    await this.redisService.set(
      stateKey,
      stateData,
      GOOGLE_OAUTH_CONFIG.STATE.TTL_SECONDS,
    );

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: GOOGLE_OAUTH_CONFIG.RESPONSE_TYPE,
      scope: GOOGLE_OAUTH_CONFIG.SCOPES.join(' '),
      access_type: GOOGLE_OAUTH_CONFIG.ACCESS_TYPE,
      prompt: GOOGLE_OAUTH_CONFIG.PROMPT,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });

    const authUrl = `${GOOGLE_OAUTH_CONFIG.ENDPOINTS.AUTHORIZATION}?${params.toString()}`;
    this.customLogger.log(
      `Generated Google OAuth authorization URL for IP: ${meta.ip}`,
      this.context,
    );

    return { url: authUrl, state };
  }

  /**
   * Handle Google OAuth callback
   * Validates state, exchanges code for tokens, and creates/updates user
   */
  async handleCallback(
    code: string,
    state: string,
    meta: { ip: string; userAgent: string; device?: string },
  ): Promise<IGoogleOAuthLoginResponse> {
    const { ip, userAgent, device } = meta;
    const stateKey = `${config.redis_cache_key_prefix}:${GOOGLE_OAUTH_CONFIG.STATE.CACHE_PREFIX}:${state}`;
    const stateData = await this.redisService.get<IGoogleOAuthState>(stateKey);

    if (!stateData) {
      this.customLogger.warn(
        `Invalid or expired OAuth state: ${state}`,
        this.context,
      );
      throw AppError.badRequest(
        'Invalid or expired OAuth state. Please try again.',
      );
    }

    await this.redisService.del(stateKey);

    if (stateData.state !== state) {
      this.customLogger.warn('OAuth state mismatch', this.context);
      throw AppError.badRequest('Invalid OAuth state');
    }

    const tokenResponse = await exchangeGoogleCodeForTokens(
      code,
      stateData.codeVerifier,
      this.customLogger,
      this.context,
    );

    let googleUser: IGoogleUserInfo | null = null;
    if (tokenResponse.id_token) {
      try {
        const idTokenClaims = await this.verifyIdToken(tokenResponse.id_token);
        googleUser = {
          sub: idTokenClaims.sub,
          email: idTokenClaims.email,
          email_verified: idTokenClaims.email_verified,
          name: idTokenClaims.name || '',
          given_name: idTokenClaims.given_name,
          family_name: idTokenClaims.family_name,
          picture: idTokenClaims.picture,
        };
      } catch (error) {
        this.customLogger.error(
          'ID token verification failed - possible forgery attempt',
          error instanceof Error ? error.stack : undefined,
          this.context,
        );
        throw AppError.unauthorized(
          'Failed to verify ID token. Please try again.',
        );
      }
    } else {
      googleUser = await fetchGoogleUserInfo(
        tokenResponse.access_token,
        this.customLogger,
        this.context,
      );
    }

    if (!googleUser.email_verified) {
      this.customLogger.warn(
        `Google user email not verified: ${googleUser.email}`,
        this.context,
      );
      throw AppError.forbidden(
        'Please verify your Google email address before signing in.',
      );
    }

    const result = await this.findOrCreateUser(googleUser, {
      ip,
      userAgent,
      device,
    });

    this.customLogger.log(
      `Google OAuth ${result.isNewUser ? 'sign-up' : 'sign-in'} successful for: ${googleUser.email}`,
      this.context,
    );

    const safeRedirectUrl = stateData.redirectUrl
      ? validateOAuthRedirectUrl(stateData.redirectUrl)
      : undefined;

    return {
      ...result,
      redirectUrl: safeRedirectUrl,
    };
  }

  private async findOrCreateUser(
    googleUser: IGoogleUserInfo,
    meta: { ip: string; userAgent: string; device?: string },
  ): Promise<IGoogleOAuthLoginResponse> {
    let user = await this.prismaService.authUser.findFirst({
      where: { providerId: googleUser.sub },
      select: GOOGLE_USER_SELECT,
    });

    let isNewUser = false;

    if (user) {
      assertGoogleAccountActive(user.status);
    } else {
      const existingUserWithEmail =
        await this.prismaService.authUser.findUnique({
          where: { email: googleUser.email },
          select: GOOGLE_USER_SELECT,
        });

      if (existingUserWithEmail) {
        if (existingUserWithEmail.provider !== 'local') {
          throw AppError.conflict(
            `Email này đã được liên kết với tài khoản ${existingUserWithEmail.provider} khác.`,
          );
        }
        if (!googleUser.email_verified) {
          throw AppError.conflict(
            'Tài khoản Google chưa xác minh email nên không thể tự liên kết. Vui lòng đăng nhập bằng email và mật khẩu.',
          );
        }
        assertGoogleAccountActive(existingUserWithEmail.status);
        user = await linkGoogleToLocalAccountRecord(
          this.prismaService,
          this.customLogger,
          this.context,
          existingUserWithEmail.id,
          googleUser,
        );
      } else {
        user = await createGoogleAuthUserRecord(
          this.prismaService,
          this.customLogger,
          this.context,
          googleUser,
        );
        isNewUser = true;
      }
    }

    return issueTokensForGoogleUser(
      {
        redisService: this.redisService,
        prismaService: this.prismaService,
        authUtilsService: this.authUtilsService,
        customLogger: this.customLogger,
        context: this.context,
      },
      user,
      meta,
      isNewUser,
    );
  }

  /**
   * Revoke Google OAuth token (for logout)
   */
  async revokeGoogleToken(token: string): Promise<void> {
    return revokeGoogleOAuthToken(token, this.customLogger, this.context);
  }
}
