/**
 * Các hàm tiện ích dùng chung (HTML sanitization, URL validation, thời gian, năm lịch sử).
 */
import DOMPurify from 'isomorphic-dompurify';

const FORBIDDEN_HTML_TAGS = ['style', 'form', 'input', 'button', 'textarea', 'select'];
const FORBIDDEN_HTML_ATTRS = ['style', 'srcdoc'];
// Các thuộc tính KHÔNG chứa URI cần giữ nguyên khi bật `ALLOWED_URI_REGEXP` + `ALLOW_DATA_ATTR: false`
// (tuyệt đối KHÔNG đưa `href`/`src` vào danh sách này).
const EXTRA_NON_URI_ATTRS = [
  'target',
  'rel',
  'colspan',
  'rowspan',
  'loading',
  'data-interactive-map',
  'data-interactive-comparison',
  'data-interactive-faq',
  'data-interactive-video',
  'data-interactive-image',
  'data-lesson-quiz',
  'data-footnote',
  'data-list-style',
  'data-columns',
  'data-column-widths',
  'data-gap',
  'data-layout-mode',
  'data-preset',
  'data-float-width',
];

const SAFE_HTML_URI_REGEXP = /^(?:(?:https?|mailto):|\/(?![/\\]))/i;
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/;
const SAFE_RELATIVE_PATH_REGEX = /^\/(?![/\\])/;

/** Bộ lọc HTML an toàn (DOMPurify HTML5 profile, đồng bộ & SSR-safe) dùng cho Rich Text. */
export function sanitizeRichHtml(rawHtml: string | null | undefined): string {
  if (!rawHtml || typeof rawHtml !== 'string') {
    return '';
  }

  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: FORBIDDEN_HTML_TAGS,
    FORBID_ATTR: FORBIDDEN_HTML_ATTRS,
    ALLOWED_URI_REGEXP: SAFE_HTML_URI_REGEXP,
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: EXTRA_NON_URI_ATTRS,
    ADD_URI_SAFE_ATTR: EXTRA_NON_URI_ATTRS,
  });
}

/**
 * Kiểm tra & chuẩn hóa URL dùng cho `href` / `iframe src`.
 * Chỉ cho phép `http:`, `https:`, `mailto:`, hoặc đường dẫn nội bộ `/...` (chặn `//`, `/\`, control chars).
 */
export function getSafeExternalHref(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  if (CONTROL_CHAR_REGEX.test(raw)) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (SAFE_RELATIVE_PATH_REGEX.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Định dạng năm lịch sử cho CMS (trang công khai dùng `dateLabel` backend tính sẵn).
 * Quy ước toàn hệ thống: năm âm = TCN (-179 → "179 TCN"), không có năm 0.
 */
export function formatYear(year: number | null | undefined): string {
  if (year === null || year === undefined || !Number.isFinite(year) || year === 0) return '';
  return year < 0 ? `${Math.abs(year)} TCN` : String(year);
}

/** Nhãn niên đại của 1 bản ghi: ưu tiên chữ biên tập viên ghi, sau đó ghép khoảng năm. */
export function dateLabelOf(item: {
  dateText?: string | null;
  startYear?: number | null;
  endYear?: number | null;
}): string {
  if (item.dateText?.trim()) return item.dateText.trim();
  const start = formatYear(item.startYear);
  const end = formatYear(item.endYear);
  if (start && end && item.endYear !== item.startYear) return `${start} – ${end}`;
  return start || end;
}

const MIN_UPDATE_GAP_MS = 24 * 60 * 60 * 1000;

export function formatPublishedDate(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function hasMeaningfulUpdate(
  publishedAt?: string | null,
  updatedAt?: string | null,
): boolean {
  if (!publishedAt || !updatedAt) return false;
  const pubMs = new Date(publishedAt).getTime();
  const updMs = new Date(updatedAt).getTime();
  if (Number.isNaN(pubMs) || Number.isNaN(updMs)) return false;
  return updMs - pubMs >= MIN_UPDATE_GAP_MS;
}

/** Chữ viết tắt cho avatar chữ: chữ đầu của từ đầu + từ cuối ("Nguyễn Văn An" → "NA"). */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
