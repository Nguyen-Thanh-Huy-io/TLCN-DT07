import { API_PROXY_PATH, INTERNAL_API_BASE_URL } from '@/constants/api-url';
import { APP_ROUTES } from '@/constants/routes';

// Lấy API URL: trên trình duyệt qua proxy API_PROXY_PATH để tránh lỗi CORS và ngrok chặn, SSR dùng URL nội bộ
const isClient = typeof window !== 'undefined';
const API_URL = isClient ? API_PROXY_PATH : INTERNAL_API_BASE_URL;

/**
 * Phiên đăng nhập duy nhất của ứng dụng — dùng chung cho trang công khai (người học)
 * và CMS (biên tập viên / người duyệt / superadmin). `services/api.ts` đọc token từ đây.
 */
const STORAGE_KEYS = {
  ACCESS_TOKEN: 'hisgo_reader_access_token',
  REFRESH_TOKEN: 'hisgo_reader_refresh_token',
  USER: 'hisgo_reader_user',
} as const;

const GOOGLE_POST_AUTH_REDIRECT_KEY = 'hisgo_google_post_auth_redirect';

export const GOOGLE_OAUTH_PARAMS = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_ID: 'user_id',
  EMAIL: 'email',
  USERNAME: 'username',
  ROLE: 'role',
  VERIFIED: 'verified',
  IS_NEW_USER: 'is_new_user',
  CODE: 'code',
  STATE: 'state',
  ERROR: 'error',
  ERROR_DESCRIPTION: 'error_description',
} as const;

export const SESSION_USER_STORAGE_KEY = STORAGE_KEYS.USER;

export interface PublicAuthUser {
  id: string;
  email: string;
  username: string;
  role: string;
  verified: boolean;
  avatarUrl?: string | null;
  displayName?: string | null;
}

export interface PublicAuthResult {
  success: boolean;
  message?: string;
}

export interface GoogleAuthInitResult extends PublicAuthResult {
  url?: string;
}

export interface GoogleAuthCompleteResult extends PublicAuthResult {
  isNewUser?: boolean;
}

const DISALLOWED_POST_AUTH_PATHS: ReadonlyArray<string> = [
  APP_ROUTES.LOGIN,
  APP_ROUTES.REGISTER,
  APP_ROUTES.FORGOT_PASSWORD,
  APP_ROUTES.GOOGLE_CALLBACK,
];

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;

/** Chặn open-redirect (gồm `//`, `/\`, control chars) và tránh lặp vô hạn về các trang đăng nhập/đăng ký. */
export function resolveSafeAuthRedirect(
  raw: string | null | undefined,
  fallback: string = APP_ROUTES.DASHBOARD,
): string {
  if (!raw || typeof raw !== 'string') {
    return fallback;
  }
  if (CONTROL_CHAR_REGEX.test(raw)) {
    return fallback;
  }
  const trimmed = raw.trim();
  if (!/^\/(?![/\\])/.test(trimmed) || trimmed.includes('\\')) {
    return fallback;
  }
  const pathname = trimmed.split('?')[0]?.split('#')[0] ?? trimmed;
  if (DISALLOWED_POST_AUTH_PATHS.includes(pathname)) {
    return fallback;
  }
  return trimmed;
}

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore in restricted environments
  }
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const NETWORK_ERROR_MESSAGE = 'Không thể kết nối tới máy chủ. Vui lòng thử lại.';

async function postPublicAuthJson(
  path: string,
  payload: Record<string, unknown>,
  fallbackError: string,
): Promise<PublicAuthResult> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify(payload),
    });
    const body = await response.json().catch(() => null);
    const data = unwrap<{ message?: string }>(body);
    const rawMsg =
      (Array.isArray(body?.message) ? body.message.join(', ') : body?.message) ||
      data?.message;
    if (!response.ok) {
      return { success: false, message: rawMsg || fallbackError };
    }
    return { success: true, message: rawMsg };
  } catch {
    return { success: false, message: NETWORK_ERROR_MESSAGE };
  }
}
const QUERY_BOOLEAN = {
  TRUE: 'true',
  FALSE: 'false',
} as const;

function clearStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    window.localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    window.localStorage.removeItem(STORAGE_KEYS.USER);
  } catch {
    // Ignore
  }
}

/** Gỡ 1-2 lớp bọc `{ message, data }` của TransformInterceptor phía backend. */
function unwrap<T = Record<string, unknown>>(body: unknown): T | null {
  let current: unknown = body;
  for (let i = 0; i < 3; i += 1) {
    if (current && typeof current === 'object' && 'data' in current) {
      current = (current as { data: unknown }).data;
    } else {
      break;
    }
  }
  return current as T | null;
}

/** Vai trò (enum userRole phía backend) và nhãn hiển thị. */
export const USER_ROLE = {
  USER: 'USER',
  MODERATOR: 'MODERATOR',
  ADMIN: 'ADMIN',
  SUPERADMIN: 'SUPERADMIN',
} as const;

export const USER_ROLE_LABELS: Record<string, string> = {
  USER: 'Học viên',
  MODERATOR: 'Biên tập viên',
  ADMIN: 'Quản lý nội dung',
  SUPERADMIN: 'Quản trị hệ thống',
};

const STAFF_ROLES: string[] = [USER_ROLE.MODERATOR, USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN];
const CONTENT_AUTHOR_ROLES: string[] = [USER_ROLE.MODERATOR, USER_ROLE.ADMIN];
const TAXONOMY_MANAGER_ROLES: string[] = [USER_ROLE.ADMIN, USER_ROLE.SUPERADMIN];

export const isStaffRole = (role?: string | null) => Boolean(role && STAFF_ROLES.includes(role));
export const isContentAuthorRole = (role?: string | null) =>
  Boolean(role && CONTENT_AUTHOR_ROLES.includes(role));
export const isContentManagerRole = (role?: string | null) => role === USER_ROLE.ADMIN;
export const isTaxonomyManagerRole = (role?: string | null) =>
  Boolean(role && TAXONOMY_MANAGER_ROLES.includes(role));
export const isReviewerRole = (role?: string | null) => role === USER_ROLE.ADMIN;
export const isSuperadminRole = (role?: string | null) => role === USER_ROLE.SUPERADMIN;

const SESSION_EVENT = 'hisgo:session-changed';

function notifySessionChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_EVENT));
}

function persistSession(
  accessToken: string,
  user: PublicAuthUser,
  refreshToken?: string | null,
): void {
  writeStorage(STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  if (refreshToken) {
    writeStorage(STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  }
  writeStorage(STORAGE_KEYS.USER, JSON.stringify(user));
  notifySessionChanged();
}

function writeSessionStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore in restricted environments
  }
}

function readAndRemoveSessionStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.sessionStorage.getItem(key);
    window.sessionStorage.removeItem(key);
    return value;
  } catch {
    return null;
  }
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (!body || typeof body !== 'object') return fallback;
  const raw = (body as { message?: unknown }).message;
  if (Array.isArray(raw) && raw.length > 0) return raw.join(', ');
  if (typeof raw === 'string' && raw.trim()) return raw;
  return fallback;
}

let refreshPromise: Promise<string | null> | null = null;

export const PublicAuthService = {
  /** Gọi lại `onChange` khi đăng nhập/đăng xuất (cả ở tab khác). Trả về hàm hủy đăng ký. */
  subscribe(onChange: () => void): () => void {
    window.addEventListener(SESSION_EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(SESSION_EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  },

  getAccessToken(): string | null {
    return readStorage(STORAGE_KEYS.ACCESS_TOKEN);
  },

  /** Đổi refresh token lấy access token mới; dùng chung 1 request khi nhiều lời gọi 401 cùng lúc. */
  refresh(): Promise<string | null> {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      const refreshToken = readStorage(STORAGE_KEYS.REFRESH_TOKEN);
      if (!refreshToken) return null;
      try {
        const response = await fetch(`${API_URL}/auth/refresh-token`, {
          method: 'POST',
          headers: JSON_HEADERS,
          body: JSON.stringify({ refreshToken }),
        });
        const data = unwrap<{ accessToken?: string; refreshToken?: string }>(await response.json().catch(() => null));
        if (!response.ok || !data?.accessToken) {
          clearStorage();
          notifySessionChanged();
          return null;
        }
        writeStorage(STORAGE_KEYS.ACCESS_TOKEN, data.accessToken);
        if (data.refreshToken) writeStorage(STORAGE_KEYS.REFRESH_TOKEN, data.refreshToken);
        return data.accessToken as string;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  },

  async register(payload: { username: string; email: string; password: string }): Promise<PublicAuthResult> {
    try {
      const response = await fetch(`${API_URL}/auth`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          (Array.isArray(body?.message) ? body.message.join(', ') : body?.message) ||
          'Không thể tạo tài khoản. Vui lòng thử lại.';
        return { success: false, message };
      }
      return { success: true };
    } catch {
      return { success: false, message: NETWORK_ERROR_MESSAGE };
    }
  },

  getCurrentUser(): PublicAuthUser | null {
    const raw = readStorage(STORAGE_KEYS.USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as PublicAuthUser;
    } catch {
      return null;
    }
  },

  /** Cập nhật bản lưu của người dùng hiện tại (vd. sau khi xác minh email) và báo cho UI. */
  updateCurrentUser(patch: Partial<PublicAuthUser>): void {
    const current = this.getCurrentUser();
    if (!current) return;
    writeStorage(STORAGE_KEYS.USER, JSON.stringify({ ...current, ...patch }));
    notifySessionChanged();
  },

  isLoggedIn(): boolean {
    return Boolean(this.getAccessToken() && this.getCurrentUser());
  },

  async login(email: string, password: string): Promise<PublicAuthResult> {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ email, password }),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          (Array.isArray(body?.message) ? body.message.join(', ') : body?.message) ||
          'Email hoặc mật khẩu không đúng.';
        return { success: false, message };
      }

      const data = unwrap<{ accessToken?: string; refreshToken?: string; user?: PublicAuthUser }>(body);
      if (!data?.accessToken || !data?.user) {
        return { success: false, message: 'Phản hồi không hợp lệ từ máy chủ.' };
      }

      persistSession(data.accessToken, data.user, data.refreshToken);

      return { success: true };
    } catch {
      return {
        success: false,
        message: NETWORK_ERROR_MESSAGE,
      };
    }
  },

  /** Khởi tạo luồng đăng nhập / đăng ký Google OAuth 2.0 (PKCE). */
  async initiateGoogleLogin(postLoginRedirect?: string): Promise<GoogleAuthInitResult> {
    if (typeof window === 'undefined') {
      return { success: false, message: 'Chỉ hỗ trợ đăng nhập Google trên trình duyệt.' };
    }

    const safeTarget = resolveSafeAuthRedirect(postLoginRedirect, APP_ROUTES.DASHBOARD);
    writeSessionStorage(GOOGLE_POST_AUTH_REDIRECT_KEY, safeTarget);

    const callbackUrl = `${window.location.origin}${APP_ROUTES.GOOGLE_CALLBACK}`;
    const query = new URLSearchParams({ redirectUrl: callbackUrl });

    try {
      const response = await fetch(`${API_URL}/auth/google?${query.toString()}`, {
        method: 'GET',
        headers: JSON_HEADERS,
      });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        return {
          success: false,
          message: extractErrorMessage(
            body,
            'Tính năng đăng nhập bằng Google hiện chưa sẵn sàng. Vui lòng thử lại sau.',
          ),
        };
      }

      const data = unwrap<{ url?: string }>(body);
      if (!data?.url) {
        return { success: false, message: 'Không nhận được đường dẫn xác thực từ Google.' };
      }

      return { success: true, url: data.url };
    } catch {
      return {
        success: false,
        message: NETWORK_ERROR_MESSAGE,
      };
    }
  },

  /** Lưu phiên khi Backend redirect về `/auth/google/callback` kèm token và thông tin user. */
  completeGoogleCallbackParams(params: URLSearchParams): GoogleAuthCompleteResult {
    const accessToken = params.get(GOOGLE_OAUTH_PARAMS.ACCESS_TOKEN);
    const refreshToken = params.get(GOOGLE_OAUTH_PARAMS.REFRESH_TOKEN);
    const id = params.get(GOOGLE_OAUTH_PARAMS.USER_ID);
    const email = params.get(GOOGLE_OAUTH_PARAMS.EMAIL);

    if (!accessToken || !id || !email) {
      return {
        success: false,
        message: 'Phản hồi xác thực Google không đầy đủ. Vui lòng thử lại.',
      };
    }

    const fallbackUsername = email.split('@')[0] || 'nguoi-hoc';
    const user: PublicAuthUser = {
      id,
      email,
      username: params.get(GOOGLE_OAUTH_PARAMS.USERNAME) || fallbackUsername,
      role: params.get(GOOGLE_OAUTH_PARAMS.ROLE) || USER_ROLE.USER,
      verified: params.get(GOOGLE_OAUTH_PARAMS.VERIFIED) !== QUERY_BOOLEAN.FALSE,
    };

    persistSession(accessToken, user, refreshToken);

    return {
      success: true,
      isNewUser: params.get(GOOGLE_OAUTH_PARAMS.IS_NEW_USER) === QUERY_BOOLEAN.TRUE,
    };
  },

  /** Đổi `code` + `state` qua `POST /auth/google/callback` (hỗ trợ chế độ SPA callback). */
  async completeGoogleCodeExchange(
    code: string,
    state: string,
  ): Promise<GoogleAuthCompleteResult> {
    try {
      const response = await fetch(`${API_URL}/auth/google/callback`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ code, state }),
      });
      const body = await response.json().catch(() => null);

      if (!response.ok) {
        return {
          success: false,
          message: extractErrorMessage(
            body,
            'Xác thực Google thất bại hoặc phiên đã hết hạn. Vui lòng thử lại.',
          ),
        };
      }

      const data = unwrap<{
        accessToken?: string;
        refreshToken?: string;
        user?: PublicAuthUser;
        isNewUser?: boolean;
      }>(body);

      if (!data?.accessToken || !data?.user) {
        return { success: false, message: 'Phản hồi xác thực Google không hợp lệ.' };
      }

      persistSession(data.accessToken, data.user, data.refreshToken);
      return { success: true, isNewUser: Boolean(data.isNewUser) };
    } catch {
      return {
        success: false,
        message: NETWORK_ERROR_MESSAGE,
      };
    }
  },

  /** Lấy và xóa đích chuyển hướng đã lưu trước khi đi sang Google OAuth. */
  consumeGooglePostAuthRedirect(fallback: string = APP_ROUTES.DASHBOARD): string {
    const stored = readAndRemoveSessionStorage(GOOGLE_POST_AUTH_REDIRECT_KEY);
    return resolveSafeAuthRedirect(stored, fallback);
  },

  async requestPasswordReset(email: string): Promise<PublicAuthResult> {
    return postPublicAuthJson(
      '/auth/forgot-password',
      { email },
      'Không thể gửi mã OTP đặt lại mật khẩu. Vui lòng thử lại.',
    );
  },

  async verifyPasswordResetOtp(email: string, code: string): Promise<PublicAuthResult> {
    return postPublicAuthJson(
      '/auth/verify-reset-otp',
      { email, code },
      'Mã OTP không hợp lệ hoặc đã hết hạn.',
    );
  },

  async resetPassword(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<PublicAuthResult> {
    return postPublicAuthJson(
      '/auth/reset-password',
      { email, code, newPassword },
      'Không thể đặt lại mật khẩu. Vui lòng thử lại.',
    );
  },

  async verifyEmail(email: string, code: string): Promise<PublicAuthResult> {
    const res = await postPublicAuthJson(
      '/auth/verify-email',
      { email, code },
      'Mã OTP xác minh email không hợp lệ hoặc đã hết hạn.',
    );
    if (res.success) {
      this.updateCurrentUser({ verified: true });
    }
    return res;
  },

  async resendVerificationEmail(email: string): Promise<PublicAuthResult> {
    return postPublicAuthJson(
      '/auth/resend-verification-email',
      { email },
      'Không thể gửi lại mã OTP xác minh email. Vui lòng thử lại.',
    );
  },

  async logout(): Promise<void> {
    const refreshToken = readStorage(STORAGE_KEYS.REFRESH_TOKEN);
    const user = this.getCurrentUser();
    clearStorage();
    notifySessionChanged();

    if (!refreshToken || !user) return;
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify({ refreshToken, userId: user.id }),
      });
    } catch {
      // Đăng xuất phía client đã xong dù request thu hồi token thất bại
    }
  },
};
