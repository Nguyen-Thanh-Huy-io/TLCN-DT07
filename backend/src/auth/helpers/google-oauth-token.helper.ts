import { BadRequestException } from '@nestjs/common';
import crypto from 'crypto';
import { CustomLoggerService } from '../../common/services/custom-logger.service';
import AppError from '../../common/errors/app.error';
import {
  GOOGLE_OAUTH_CONFIG,
  getGoogleOAuthCredentials,
} from '../config/google-oauth.config';
import {
  IGoogleTokenResponse,
  IGoogleUserInfo,
} from '../interfaces/google-oauth.interface';

const DEV_ALLOWED_REDIRECT_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
] as const;

const ALLOWED_REDIRECT_PROTOCOLS = new Set(['http:', 'https:']);

function collectOriginFromCandidate(raw: string | undefined, out: Set<string>) {
  const trimmed = raw?.trim();
  if (!trimmed) {
    return;
  }
  try {
    const parsed = new URL(trimmed);
    if (ALLOWED_REDIRECT_PROTOCOLS.has(parsed.protocol)) {
      out.add(parsed.origin);
    }
  } catch {
    // Ignore malformed environment variable entries
  }
}

export function getAllowedOAuthRedirectOrigins(): Set<string> {
  const origins = new Set<string>();
  const corsList = process.env.CORS_ORIGINS?.split(',') ?? [];
  for (const entry of corsList) {
    collectOriginFromCandidate(entry, origins);
  }
  collectOriginFromCandidate(process.env.APP_URL, origins);
  collectOriginFromCandidate(process.env.FRONTEND_URL, origins);

  if (process.env.NODE_ENV !== 'production') {
    for (const devOrigin of DEV_ALLOWED_REDIRECT_ORIGINS) {
      origins.add(devOrigin);
    }
  }

  return origins;
}

/**
 * Strictly validate an OAuth redirect URL against the configured origin allowlist.
 */
export function validateOAuthRedirectUrl(redirectUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(redirectUrl);
  } catch {
    throw new BadRequestException('Invalid redirectUrl');
  }

  if (!ALLOWED_REDIRECT_PROTOCOLS.has(parsed.protocol)) {
    throw new BadRequestException('Invalid redirectUrl protocol');
  }

  const allowedOrigins = getAllowedOAuthRedirectOrigins();
  if (!allowedOrigins.has(parsed.origin)) {
    throw new BadRequestException('redirectUrl origin is not allowed');
  }

  return parsed.toString();
}

export function generateStateToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function generateCodeVerifier(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function generateCodeChallenge(verifier: string): string {
  return crypto.createHash('sha256').update(verifier).digest('base64url');
}

export function generateGoogleUsername(googleUser: IGoogleUserInfo): string {
  const baseName =
    googleUser.given_name || googleUser.name?.split(' ')[0] || 'user';
  const sanitized = baseName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const uniqueSuffix = crypto.randomBytes(4).toString('hex');
  return `${sanitized}_${uniqueSuffix}`;
}

export function parseExpiryToSeconds(expiry: string): number {
  const match = expiry.match(/^(\d+)([smhd])$/);
  if (!match) return 900; // Default 15 minutes

  const value = parseInt(match[1], 10);
  const unit = match[2];

  switch (unit) {
    case 's':
      return value;
    case 'm':
      return value * 60;
    case 'h':
      return value * 3600;
    case 'd':
      return value * 86400;
    default:
      return 900;
  }
}

export async function exchangeGoogleCodeForTokens(
  code: string,
  codeVerifier: string,
  customLogger: CustomLoggerService,
  context: string,
): Promise<IGoogleTokenResponse> {
  const { clientId, clientSecret, redirectUri } = getGoogleOAuthCredentials();

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code,
    code_verifier: codeVerifier,
    grant_type: GOOGLE_OAUTH_CONFIG.GRANT_TYPES.AUTHORIZATION_CODE,
    redirect_uri: redirectUri,
  });

  const response = await fetch(GOOGLE_OAUTH_CONFIG.ENDPOINTS.TOKEN, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const errorData = await response.json();
    customLogger.error(
      `Failed to exchange code for tokens: ${JSON.stringify(errorData)}`,
      undefined,
      context,
    );
    throw AppError.unauthorized('Failed to authenticate with Google');
  }

  return response.json() as Promise<IGoogleTokenResponse>;
}

export async function fetchGoogleUserInfo(
  accessToken: string,
  customLogger: CustomLoggerService,
  context: string,
): Promise<IGoogleUserInfo> {
  const response = await fetch(GOOGLE_OAUTH_CONFIG.ENDPOINTS.USERINFO, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json();
    customLogger.error(
      `Failed to fetch user info: ${JSON.stringify(errorData)}`,
      undefined,
      context,
    );
    throw AppError.unauthorized('Failed to get user information from Google');
  }

  return response.json() as Promise<IGoogleUserInfo>;
}

export async function revokeGoogleOAuthToken(
  token: string,
  customLogger: CustomLoggerService,
  context: string,
): Promise<void> {
  try {
    const response = await fetch(
      `${GOOGLE_OAUTH_CONFIG.ENDPOINTS.REVOKE}?token=${token}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      },
    );

    if (!response.ok) {
      customLogger.warn('Failed to revoke Google token', context);
    }
  } catch (error) {
    customLogger.error(
      `Error revoking Google token: ${error instanceof Error ? error.message : String(error)}`,
      undefined,
      context,
    );
  }
}
