import axios from 'axios';
import { API_PROXY_PATH, INTERNAL_API_BASE_URL } from '@/constants/api-url';
import { APP_ROUTES } from '@/constants/routes';
import { PublicAuthService } from './auth/public-auth.service';

// Lấy base URL:
// - Khi chạy trên browser qua ngrok/máy khác: dùng proxy relative API_PROXY_PATH để Next.js server proxy về backend.
// - Khi chạy server-side (SSR): dùng INTERNAL_API_BASE_URL (đọc INTERNAL_API_URL / BACKEND_INTERNAL_URL runtime).
const isClient = typeof window !== 'undefined';
const API_URL = isClient ? API_PROXY_PATH : INTERNAL_API_BASE_URL;

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: false,
});

// Gắn access token của phiên đăng nhập hiện tại (dùng chung cho trang công khai và CMS).
// Không còn tự đăng nhập ngầm bằng tài khoản quản trị: quyền được quyết định theo người dùng thật.
api.interceptors.request.use((config) => {
  const token = PublicAuthService.getAccessToken();
  if (token && config.headers) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

/** Ngoài cây React (interceptor axios) nên không dùng được router: chuyển hẳn trang, thay mục lịch sử hiện tại để nút Back không quay lại trang vừa hết phiên. */
function redirectToLogin(): void {
  if (typeof window === 'undefined' || window.location.pathname.startsWith(APP_ROUTES.LOGIN)) return;
  const back = window.location.pathname + window.location.search;
  window.location.replace(`${APP_ROUTES.LOGIN}?redirect=${encodeURIComponent(back)}`);
}

export const API_ERROR_NETWORK_CODE = 'ERR_NETWORK';
export const API_NETWORK_ERROR_MESSAGE = 'Network Error';

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Xử lý lỗi Network Error khi backend offline (ECONNREFUSED)
    if (error.code === API_ERROR_NETWORK_CODE || error.message === API_NETWORK_ERROR_MESSAGE) {
      console.warn(
        `[API Gateway] Backend hiện chưa khởi động hoặc không thể kết nối tới ${API_URL}. Hệ thống tự động chuyển sang chế độ dữ liệu offline (Mock Data).`,
      );
      return Promise.resolve({ data: [] });
    }

    // 401: access token hết hạn → đổi refresh token rồi gửi lại 1 lần; không được thì về trang đăng nhập.
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const newToken = await PublicAuthService.refresh();
      if (newToken) {
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return api(originalRequest);
      }
      redirectToLogin();
    }

    return Promise.reject(error);
  },
);

export function extractErrorMessage(error: unknown, fallbackMessage: string): string {
  if (typeof error === 'object' && error !== null) {
    const res = (error as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
    if (typeof res === 'string') return res;
    if (Array.isArray(res) && res.length > 0) return res.join(', ');
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallbackMessage;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface PaginationMetaLike {
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
}

interface PaginatedEnvelopeLike extends PaginationMetaLike {
  data?: unknown;
  items?: unknown[];
  meta?: PaginationMetaLike;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** Chuẩn hóa kết quả phân trang hỗ trợ cả NestJS `{ data: { items, meta } }` và payload phẳng. */
export function parsePaginatedResponse<T>(resData: unknown): PaginatedResult<T> {
  const dataObj: PaginatedEnvelopeLike = isRecord(resData) ? (resData as PaginatedEnvelopeLike) : {};
  const rawInner = dataObj.data !== undefined ? dataObj.data : dataObj;

  let items: T[];
  let innerObj: PaginatedEnvelopeLike;

  if (Array.isArray(rawInner)) {
    items = rawInner as T[];
    innerObj = {};
  } else {
    innerObj = isRecord(rawInner) ? (rawInner as PaginatedEnvelopeLike) : {};
    items = Array.isArray(innerObj.items) ? (innerObj.items as T[]) : [];
  }

  const meta: PaginationMetaLike | undefined = isRecord(innerObj.meta)
    ? (innerObj.meta as PaginationMetaLike)
    : isRecord(dataObj.meta)
    ? (dataObj.meta as PaginationMetaLike)
    : undefined;

  const total =
    asFiniteNumber(meta?.total) ??
    asFiniteNumber(innerObj.total) ??
    asFiniteNumber(dataObj.total) ??
    items.length;
  const page =
    asFiniteNumber(meta?.page) ??
    asFiniteNumber(innerObj.page) ??
    asFiniteNumber(dataObj.page) ??
    1;
  const limit =
    asFiniteNumber(meta?.limit) ??
    asFiniteNumber(innerObj.limit) ??
    asFiniteNumber(dataObj.limit) ??
    items.length;
  const explicitTotalPages =
    asFiniteNumber(meta?.totalPages) ??
    asFiniteNumber(innerObj.totalPages) ??
    asFiniteNumber(dataObj.totalPages);
  const totalPages = explicitTotalPages ?? (limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1);

  return {
    items,
    total,
    page,
    limit,
    totalPages,
  };
}

// === Merged from upload.service.ts ===
export interface UploadImageResult {
  success: boolean;
  filename: string;
  originalName: string;
  size: number;
  url: string;
}

interface UploadResponse {
  data: UploadImageResult;
}

const MULTIPART_HEADERS = {
  'Content-Type': 'multipart/form-data',
} as const;

async function uploadMultipart(endpoint: string, file: File): Promise<UploadImageResult> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await api.post<UploadResponse>(endpoint, formData, {
    headers: MULTIPART_HEADERS,
  });
  return res.data.data;
}

export class UploadApiService {
  static uploadImage(file: File): Promise<UploadImageResult> {
    return uploadMultipart('/upload/image', file);
  }

  static uploadVideo(file: File): Promise<UploadImageResult> {
    return uploadMultipart('/upload/video', file);
  }

  static uploadAudio(file: File): Promise<UploadImageResult> {
    return uploadMultipart('/upload/audio', file);
  }

  static uploadDocument(file: File): Promise<UploadImageResult> {
    return uploadMultipart('/upload/document', file);
  }
}

export default api;
