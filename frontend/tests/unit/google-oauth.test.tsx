import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  GOOGLE_OAUTH_PARAMS,
  PublicAuthService,
  resolveSafeAuthRedirect,
  USER_ROLE,
} from '@/services/auth/public-auth.service';
import { APP_ROUTES, URL_PROTOCOLS } from '@/constants/routes';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';

const MOCK_GOOGLE_AUTH_URL = `${URL_PROTOCOLS.HTTPS}accounts.google.com/o/oauth2/v2/auth?state=pkce-state-123`;

describe('Google OAuth Frontend Service & UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('resolveSafeAuthRedirect blocks external URLs and auth loop paths', () => {
    expect(resolveSafeAuthRedirect('/chuong-trinh-hoc')).toBe('/chuong-trinh-hoc');
    expect(resolveSafeAuthRedirect('/bai-viet/tran-bach-dang?tab=1')).toBe('/bai-viet/tran-bach-dang?tab=1');
    expect(resolveSafeAuthRedirect('//evil.example/phish')).toBe(APP_ROUTES.DASHBOARD);
    expect(resolveSafeAuthRedirect(`${URL_PROTOCOLS.HTTPS}evil.example`)).toBe(APP_ROUTES.DASHBOARD);
    expect(resolveSafeAuthRedirect(APP_ROUTES.LOGIN)).toBe(APP_ROUTES.DASHBOARD);
    expect(resolveSafeAuthRedirect(APP_ROUTES.REGISTER, '/chuong-trinh-hoc')).toBe('/chuong-trinh-hoc');
    expect(resolveSafeAuthRedirect(APP_ROUTES.GOOGLE_CALLBACK)).toBe(APP_ROUTES.DASHBOARD);
  });

  it('initiateGoogleLogin requests backend authorization URL and saves post-auth redirect', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          url: MOCK_GOOGLE_AUTH_URL,
          state: 'pkce-state-123',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await PublicAuthService.initiateGoogleLogin('/luyen-de');

    expect(result).toEqual({ success: true, url: MOCK_GOOGLE_AUTH_URL });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl] = fetchMock.mock.calls[0] as [string];
    expect(calledUrl).toContain('/auth/google?');
    expect(calledUrl).toContain(encodeURIComponent(APP_ROUTES.GOOGLE_CALLBACK));

    expect(PublicAuthService.consumeGooglePostAuthRedirect()).toBe('/luyen-de');
    expect(PublicAuthService.consumeGooglePostAuthRedirect('/default')).toBe('/default');
  });

  it('completeGoogleCallbackParams persists session tokens and full user profile', () => {
    const params = new URLSearchParams({
      [GOOGLE_OAUTH_PARAMS.ACCESS_TOKEN]: 'jwt-access-123',
      [GOOGLE_OAUTH_PARAMS.REFRESH_TOKEN]: 'jwt-refresh-456',
      [GOOGLE_OAUTH_PARAMS.USER_ID]: 'user-1',
      [GOOGLE_OAUTH_PARAMS.EMAIL]: 'hocvien@hisgo.vn',
      [GOOGLE_OAUTH_PARAMS.USERNAME]: 'hocvien_hisgo',
      [GOOGLE_OAUTH_PARAMS.ROLE]: USER_ROLE.USER,
      [GOOGLE_OAUTH_PARAMS.VERIFIED]: 'true',
      [GOOGLE_OAUTH_PARAMS.IS_NEW_USER]: 'true',
    });

    const result = PublicAuthService.completeGoogleCallbackParams(params);

    expect(result).toEqual({ success: true, isNewUser: true });
    expect(PublicAuthService.getAccessToken()).toBe('jwt-access-123');
    expect(PublicAuthService.isLoggedIn()).toBe(true);
    expect(PublicAuthService.getCurrentUser()).toEqual({
      id: 'user-1',
      email: 'hocvien@hisgo.vn',
      username: 'hocvien_hisgo',
      role: USER_ROLE.USER,
      verified: true,
    });
  });

  it('completeGoogleCodeExchange exchanges code and state via POST /auth/google/callback', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          accessToken: 'spa-access-token',
          refreshToken: 'spa-refresh-token',
          isNewUser: false,
          user: {
            id: 'user-2',
            email: 'reader@hisgo.vn',
            username: 'reader',
            role: USER_ROLE.USER,
            verified: true,
          },
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await PublicAuthService.completeGoogleCodeExchange('auth-code', 'state-1');

    expect(result).toEqual({ success: true, isNewUser: false });
    expect(PublicAuthService.getAccessToken()).toBe('spa-access-token');
    expect(PublicAuthService.getCurrentUser()?.email).toBe('reader@hisgo.vn');
  });

  it('GoogleAuthButton renders correct labels for login/register and surfaces errors', async () => {
    const onError = vi.fn();
    vi.spyOn(PublicAuthService, 'initiateGoogleLogin').mockResolvedValue({
      success: false,
      message: 'Google OAuth chưa cấu hình',
    });

    const { rerender } = render(
      <GoogleAuthButton mode="login" redirectTo="/tai-khoan" onError={onError} />,
    );
    expect(screen.getByRole('button', { name: /Tiếp tục với Google/i })).toBeTruthy();

    rerender(<GoogleAuthButton mode="register" redirectTo="/chuong-trinh-hoc" onError={onError} />);
    const button = screen.getByRole('button', { name: /Đăng ký nhanh với Google/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith('Google OAuth chưa cấu hình');
    });
  });
});
