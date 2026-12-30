'use client';

import { RefObject, useEffect } from 'react';
import { enhanceHorizontalStrips } from './horizontal-strip-enhancer';

const YOUTUBE_ID = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/;
const MISSING_THUMB_WIDTH = 120;

function brokenImageNotice(alt: string): HTMLElement {
  const box = document.createElement('div');
  box.className = 'lesson-media-missing';
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', alt || 'Hình ảnh không khả dụng');
  box.innerHTML = '<span>Hình ảnh không còn khả dụng tại nguồn</span>';
  if (alt) {
    const small = document.createElement('small');
    small.textContent = alt;
    box.appendChild(small);
  }
  return box;
}

function youtubeFacade(id: string, title: string): HTMLElement {
  const box = document.createElement('div');
  box.className = 'lesson-yt';
  const watchUrl = `https://www.youtube.com/watch?v=${id}`;

  const thumb = document.createElement('img');
  thumb.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  thumb.alt = title || 'Video YouTube';
  thumb.loading = 'lazy';

  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'lesson-yt-play';
  play.setAttribute('aria-label', `Phát video${title ? `: ${title}` : ''}`);
  play.innerHTML = '<span></span>';

  box.append(thumb, play);

  thumb.addEventListener('load', () => {
    if (thumb.naturalWidth > MISSING_THUMB_WIDTH) return;
    box.classList.add('is-missing');
    box.innerHTML = '';
    const msg = document.createElement('div');
    msg.className = 'lesson-yt-missing';
    msg.innerHTML = '<strong>Video không còn khả dụng</strong>';
    const link = document.createElement('a');
    link.href = watchUrl;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = 'Thử mở trên YouTube ↗';
    msg.appendChild(link);
    box.appendChild(msg);
  });

  play.addEventListener('click', () => {
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    iframe.title = title || 'Video YouTube';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    box.replaceChildren(iframe);
  });

  return box;
}

const COLUMN_WIDTHS_PATTERN = /^\d+(?:,\d+){1,3}$/;
const FLOAT_WIDTH_MIN = 20;
const FLOAT_WIDTH_MAX = 60;
const GRID_WIDTH_MIN = 10;
const GRID_WIDTH_MAX = 90;

/**
 * Phục hồi an toàn chiều rộng khối float & tỷ lệ lưới cột từ thuộc tính `data-*`
 * sau khi DOMPurify đã lọc bỏ inline `style` để chống XSS.
 */
function hydrateSanitizedRowLayouts(root: HTMLElement): void {
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('.hisgo-column[data-float-width]'))) {
    const raw = Number(el.getAttribute('data-float-width'));
    if (Number.isInteger(raw) && raw >= FLOAT_WIDTH_MIN && raw <= FLOAT_WIDTH_MAX) {
      el.style.width = `${raw}%`;
    }
  }

  for (const row of Array.from(
    root.querySelectorAll<HTMLElement>('.hisgo-row-section[data-layout-mode="GRID"][data-column-widths]'),
  )) {
    const raw = row.getAttribute('data-column-widths')?.trim() ?? '';
    if (!COLUMN_WIDTHS_PATTERN.test(raw)) continue;
    const widths = raw.split(',').map(Number);
    if (widths.every((w) => Number.isInteger(w) && w >= GRID_WIDTH_MIN && w <= GRID_WIDTH_MAX)) {
      row.style.gridTemplateColumns = widths.map((w) => `minmax(0, ${w}fr)`).join(' ');
    }
  }
}

/**
 * Xử lý nâng cao media trong DOM bài học / bài viết:
 * - Phục hồi an toàn tỷ lệ bố cục hàng/float từ thuộc tính `data-*`.
 * - Chuyển iframe YouTube sang facade nhẹ (chỉ tải player khi người dùng bấm phát).
 * - Thay thế ảnh bị hỏng tại nguồn bằng thông báo thân thiện.
 */
export function useLessonMedia(container: RefObject<HTMLElement | null>, html: string) {
  useEffect(() => {
    const root = container.current;
    if (!root) return;

    hydrateSanitizedRowLayouts(root);

    for (const iframe of Array.from(root.querySelectorAll('iframe'))) {
      const id = iframe.getAttribute('src')?.match(YOUTUBE_ID)?.[1];
      if (id) iframe.replaceWith(youtubeFacade(id, iframe.getAttribute('title') || ''));
    }

    const swap = (img: HTMLImageElement) => img.replaceWith(brokenImageNotice(img.alt));
    const cleanups: Array<() => void> = [enhanceHorizontalStrips(root)];
    for (const img of Array.from(root.querySelectorAll('img'))) {
      if (img.closest('.lesson-yt')) continue;
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) {
        swap(img);
        continue;
      }
      const onError = () => swap(img);
      img.addEventListener('error', onError, { once: true });
      cleanups.push(() => img.removeEventListener('error', onError));
    }
    return () => cleanups.forEach((fn) => fn());
  }, [container, html]);
}
