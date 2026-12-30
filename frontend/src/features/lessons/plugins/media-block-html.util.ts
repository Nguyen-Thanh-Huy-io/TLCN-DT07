import { API_BASE_URL } from '@/constants/api-url';
import { getSafeExternalHref } from '@/utils/common';
import {
  DocumentDisplayMode,
  MediaAssetKind,
  type ImageBlockData,
} from '../types/block-builder.types';
import {
  INTERACTIVE_IMAGE_PLACEHOLDER_ATTR,
  getValidMediaGalleryItems,
  isExternalEmbedVideoUrl,
} from '../utils/interactive-media.strategy';
import {
  escapeHtml,
  normalizeVideoEmbedUrl,
  safeUrl,
} from './block-plugin.registry';

const INTERNAL_MEDIA_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]']);
const INTERNAL_UPLOAD_PATH_SEGMENT = '/uploads/';
export const VIDEO_FALLBACK_PLACEHOLDER_TEXT = 'Đang tải video tư liệu...';
export const MEDIA_FALLBACK_PLACEHOLDER_TEXT = 'Tư liệu đa phương tiện';

function getConfiguredApiHostname(): string | null {
  try {
    return new URL(API_BASE_URL).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Kiểm tra URL media bên ngoài công khai hợp lệ (`http:`/`https:`).
 * Từ chối chuỗi rỗng, đường dẫn tương đối (`/...`), `/uploads/...`,
 * `localhost`, `127.0.0.1`, `0.0.0.0`, host của `API_BASE_URL` và scheme không an toàn.
 */
export function isPublicExternalMediaUrl(rawUrl?: string | null): boolean {
  const safeHref = getSafeExternalHref(rawUrl);
  if (!safeHref || safeHref.startsWith('/')) return false;
  if (safeHref.toLowerCase().includes(INTERNAL_UPLOAD_PATH_SEGMENT)) return false;
  try {
    const parsed = new URL(safeHref);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || INTERNAL_MEDIA_HOSTNAMES.has(host)) return false;
    const apiHost = getConfiguredApiHostname();
    if (apiHost && host === apiHost) return false;
    return true;
  } catch {
    return false;
  }
}

export function compileSingleNonImageHtml(block: ImageBlockData, kind: MediaAssetKind): string {
  const safeCaption = escapeHtml(block.caption || block.fileName || '');
  const src = safeUrl(block.src);
  if (kind === MediaAssetKind.AUDIO) {
    return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><figure class="hisgo-media-audio"><audio controls preload="metadata" src="${src}"></audio>${safeCaption ? `<figcaption class="hisgo-image-caption">${safeCaption}</figcaption>` : ''}</figure></div>`;
  }
  if (kind === MediaAssetKind.DOCUMENT) {
    const label = safeCaption || 'Tài liệu đính kèm';
    const embedHtml =
      block.documentDisplayMode === DocumentDisplayMode.EMBED
        ? `<iframe src="${src}" title="${label}" class="hisgo-media-document-embed" style="width:100%;height:520px;border:0;border-radius:10px;margin-top:10px;"></iframe>`
        : '';
    const linkHtml = isPublicExternalMediaUrl(block.src)
      ? `<a href="${src}" target="_blank" rel="noopener noreferrer">${label}</a>`
      : `<span class="hisgo-media-document-label">${label}</span>`;
    return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><div class="hisgo-media-document">${linkHtml}${embedHtml}</div></div>`;
  }
  if (isExternalEmbedVideoUrl(block.src)) {
    const embedUrl = normalizeVideoEmbedUrl(block.src);
    if (!embedUrl) return '';
    const fallbackHtml = isPublicExternalMediaUrl(block.src)
      ? `<a href="${src}" target="_blank" rel="noopener noreferrer" class="hisgo-video-fallback-link">${safeCaption || 'Mở video tư liệu'}</a>`
      : `<span class="hisgo-video-fallback-label">${VIDEO_FALLBACK_PLACEHOLDER_TEXT}</span>`;
    return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host">${fallbackHtml}</div>`;
  }
  const mediaHtml = isPublicExternalMediaUrl(block.src)
    ? `<video controls preload="metadata" src="${src}" class="hisgo-video-native"></video>`
    : `<span class="hisgo-video-fallback-label">${VIDEO_FALLBACK_PLACEHOLDER_TEXT}</span>`;
  return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><figure class="hisgo-video-figure">${mediaHtml}${safeCaption ? `<figcaption class="hisgo-image-caption">${safeCaption}</figcaption>` : ''}</figure></div>`;
}

export function compileMediaGalleryFallbackHtml(block: ImageBlockData): string {
  const items = getValidMediaGalleryItems(block);
  if (items.length === 0) return '';
  const heading = block.galleryTitle?.trim()
    ? `<h4 class="hisgo-media-gallery-title">${escapeHtml(block.galleryTitle.trim())}</h4>`
    : '';
  const thumbs = items
    .map((item) => {
      if (item.kind === MediaAssetKind.IMAGE) {
        return `<img src="${safeUrl(item.url)}" alt="${escapeHtml(item.caption || item.title || '')}" class="hisgo-media-gallery-thumb" />`;
      }
      const rawLabel = item.title || item.caption || item.fileName || '';
      if (isPublicExternalMediaUrl(item.url)) {
        const label = escapeHtml(rawLabel || MEDIA_FALLBACK_PLACEHOLDER_TEXT);
        return `<a href="${safeUrl(item.url)}" target="_blank" rel="noopener noreferrer" class="hisgo-media-gallery-link">${label}</a>`;
      }
      const fallbackText =
        item.kind === MediaAssetKind.VIDEO
          ? VIDEO_FALLBACK_PLACEHOLDER_TEXT
          : rawLabel || MEDIA_FALLBACK_PLACEHOLDER_TEXT;
      return `<span class="hisgo-media-gallery-link">${escapeHtml(fallbackText)}</span>`;
    })
    .join('');
  return `<div ${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="${escapeHtml(block.id)}" class="hisgo-interactive-image-host"><div class="hisgo-media-gallery-fallback">${heading}<div class="hisgo-media-gallery-strip">${thumbs}</div></div></div>`;
}
