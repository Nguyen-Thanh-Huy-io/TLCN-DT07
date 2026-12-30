'use client';

import React, { useEffect, useState } from 'react';
import {
  Calendar, ChevronLeft, ChevronRight, ExternalLink, FileCheck2,
  FileText, Headphones, Play, VideoOff, X, ZoomIn, ZoomOut,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { KeyboardKey } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { getSafeExternalHref } from '@/utils/common';
import { MEDIA_ASSET_KIND_LABEL } from '../../constants/lesson.constants';
import { normalizeVideoEmbedUrl } from '../../plugins/block-plugin.registry';
import { isPublicExternalMediaUrl } from '../../plugins/media-block-html.util';
import {
  DocumentDisplayMode, MediaAssetKind,
  type ImageBlockData, type MediaGalleryItem,
} from '../../types/block-builder.types';
import { isExternalEmbedVideoUrl, isInlinePreviewableDocument } from '../../utils/interactive-media.strategy';

export enum VideoStageSize {
  INLINE = 'INLINE',
  LIGHTBOX = 'LIGHTBOX',
}

const VIDEO_STAGE_CLASSES: Record<VideoStageSize, string> = {
  [VideoStageSize.INLINE]: 'max-h-[460px] w-full rounded-xl bg-black object-contain',
  [VideoStageSize.LIGHTBOX]: 'max-h-[75vh] w-full rounded-xl bg-black object-contain',
};
const EMBED_STAGE_CLASSES: Record<VideoStageSize, string> = {
  [VideoStageSize.INLINE]: 'aspect-video max-h-[460px] w-full overflow-hidden rounded-xl bg-black',
  [VideoStageSize.LIGHTBOX]: 'aspect-video max-h-[75vh] w-full overflow-hidden rounded-xl bg-black',
};
const ZOOM_STEPS = [1, 1.75, 2.5] as const;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'm.youtube.com', 'youtube-nocookie.com']);
const YOUTUBE_PATH_ID_RE = /^\/(?:embed|shorts|live)\/([^/?#]+)/;
const YOUTUBE_FALLBACK_RE = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?(?:[^#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]+)/i;

function extractYouTubeIdFromParsedUrl(parsed: URL): string | null {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') return parsed.pathname.replace(/^\//, '').split('/')[0] || null;
  if (!YOUTUBE_HOSTS.has(host)) return null;
  return parsed.pathname === '/watch' ? parsed.searchParams.get('v') || null : parsed.pathname.match(YOUTUBE_PATH_ID_RE)?.[1] ?? null;
}

export function extractYouTubeVideoId(rawUrl?: string | null): string | null {
  const clean = rawUrl?.trim();
  if (!clean) return null;
  try {
    return extractYouTubeIdFromParsedUrl(new URL(clean));
  } catch {
    return clean.match(YOUTUBE_FALLBACK_RE)?.[1] ?? null;
  }
}

export function getYouTubeThumbnailUrl(rawUrl?: string | null): string | null {
  const id = extractYouTubeVideoId(rawUrl);
  return id ? `https://img.youtube.com/vi/${encodeURIComponent(id)}/hqdefault.jpg` : null;
}

export function VideoThumbnailPreview({
  url,
  title = 'Xem trước video',
  className = '',
  showPlayBadge = true,
  compact = false,
}: {
  url: string;
  title?: string;
  className?: string;
  showPlayBadge?: boolean;
  compact?: boolean;
}) {
  const ytThumb = getYouTubeThumbnailUrl(url);
  const resolved = resolveBackendAssetUrl(url) || url;
  return (
    <div className={`relative h-full w-full overflow-hidden bg-black ${className}`}>
      {ytThumb ? (
        <RemoteImage src={ytThumb} alt={title} className="h-full w-full object-cover" />
      ) : (
        <video muted playsInline preload="metadata" src={resolved} aria-label={title} className="h-full w-full bg-black object-contain" />
      )}
      {showPlayBadge && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
          <span className={`grid ${compact ? 'size-6' : 'size-10'} place-items-center rounded-full bg-white/90 text-[#7A1F24] shadow-sm`}>
            <Play size={compact ? 11 : 18} className="translate-x-[1px] fill-current" />
          </span>
        </span>
      )}
    </div>
  );
}

export function MediaMetaFooter({
  yearLabel, credit, dark = false, leftAligned = false,
}: {
  yearLabel?: string; credit?: string; dark?: boolean; leftAligned?: boolean;
}) {
  if (!yearLabel?.trim() && !credit?.trim()) return null;
  const cls = dark ? 'text-stone-300' : 'text-[var(--hisgo-block-ink-muted)]';
  return (
    <div className={`flex flex-wrap items-center ${leftAligned ? 'justify-start' : 'justify-center'} gap-3 text-[11px] font-medium ${cls}`}>
      {yearLabel?.trim() && <span className="inline-flex items-center gap-1"><Calendar size={11} /> {yearLabel}</span>}
      {credit?.trim() && <span className="inline-flex items-center gap-1"><FileCheck2 size={11} /> Nguồn: {credit}</span>}
    </div>
  );
}

function EmbeddedVideoFallback({ sourceUrl, className = '' }: { sourceUrl?: string | null; className?: string }) {
  const safeHref = isPublicExternalMediaUrl(sourceUrl) ? getSafeExternalHref(sourceUrl) : null;
  return (
    <div
      role="status"
      data-testid="video-load-fallback"
      className={`flex aspect-video w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] px-6 py-8 text-center text-[var(--hisgo-block-ink-secondary)] ${className}`}
    >
      <span className="grid size-12 place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] text-[#7A1F24] shadow-2xs">
        <VideoOff size={22} aria-hidden="true" />
      </span>
      <p className="m-0 text-sm font-bold text-[var(--hisgo-block-ink)]">Không thể tải nguồn video</p>
      {safeHref ? (
        <a
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] px-3.5 py-1.5 text-xs font-semibold text-[#7A1F24] transition hover:border-[#7A1F24]"
        >
          <ExternalLink size={13} aria-hidden="true" /> Mở nguồn video gốc
        </a>
      ) : (
        <p className="m-0 max-w-sm text-xs text-[var(--hisgo-block-ink-muted)]">
          Video tạm thời không khả dụng. Vui lòng thử tải lại trang.
        </p>
      )}
    </div>
  );
}

export function EmbeddedVideoPlayer({
  url,
  className = '',
  stageSize = VideoStageSize.INLINE,
}: {
  url: string;
  className?: string;
  stageSize?: VideoStageSize;
}) {
  const resolved = resolveBackendAssetUrl(url) || url;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (isExternalEmbedVideoUrl(url)) {
    const safeEmbedUrl = getSafeExternalHref(normalizeVideoEmbedUrl(url));
    if (!safeEmbedUrl) return <EmbeddedVideoFallback sourceUrl={url} className={className} />;
    return (
      <div className={`${EMBED_STAGE_CLASSES[stageSize]} ${className}`}>
        <iframe
          src={safeEmbedUrl}
          title="Video tư liệu lịch sử"
          className="h-full w-full border-0"
          allowFullScreen
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        />
      </div>
    );
  }
  if (failedSrc === resolved) return <EmbeddedVideoFallback sourceUrl={resolved} className={className} />;
  return (
    <video
      controls
      preload="metadata"
      src={resolved}
      onError={() => setFailedSrc(resolved)}
      className={`${VIDEO_STAGE_CLASSES[stageSize]} ${className}`}
    />
  );
}

export function SingleAudioCard({ block }: { block: ImageBlockData }) {
  const src = resolveBackendAssetUrl(block.src) || block.src;
  return (
    <figure className="not-prose my-6 rounded-2xl border border-[var(--hisgo-block-border)] bg-transparent p-4 sm:p-5 font-sans text-[var(--hisgo-block-ink)]">
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] text-[var(--hisgo-block-ink)]">
          <Headphones size={18} />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="text-sm font-bold text-[var(--hisgo-block-ink)]">
            {block.caption?.trim() || block.fileName || 'Tư liệu âm thanh lịch sử'}
          </div>
          <audio controls preload="metadata" src={src} className="w-full" />
          <MediaMetaFooter yearLabel={block.yearLabel} credit={block.credit} />
        </div>
      </div>
    </figure>
  );
}

export function SingleDocumentCard({ block }: { block: ImageBlockData }) {
  const safeHref = getSafeExternalHref(resolveBackendAssetUrl(block.src) || block.src);
  const title = block.caption?.trim() || block.fileName || 'Tài liệu lịch sử đính kèm';
  const extMatch = (block.fileName || block.src).match(/\.([a-z0-9]+)(?:[?#]|$)/i);
  const extLabel = extMatch ? extMatch[1].toUpperCase() : 'FILE';
  const isEmbed = block.documentDisplayMode === DocumentDisplayMode.EMBED;
  const canInlinePreview = isInlinePreviewableDocument(block.fileName || block.src);

  return (
    <div className="not-prose my-6 space-y-3 rounded-2xl border border-[var(--hisgo-block-border)] bg-transparent p-4 font-sans text-[var(--hisgo-block-ink)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] text-[var(--hisgo-block-ink)]">
            <FileText size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-bold text-[var(--hisgo-block-ink)]">{title}</span>
              <span className="rounded-md border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--hisgo-block-ink-secondary)]">
                {extLabel}
              </span>
            </div>
            <MediaMetaFooter yearLabel={block.yearLabel} credit={block.credit} />
          </div>
        </div>
        {safeHref && (
          <a
            href={safeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--hisgo-block-ink)] px-3.5 py-2 text-xs font-bold text-[var(--hisgo-block-bg)] transition hover:opacity-90"
          >
            <ExternalLink size={13} /> {isEmbed && canInlinePreview ? 'Mở tab mới' : 'Mở tài liệu'}
          </a>
        )}
      </div>
      {isEmbed && safeHref && (canInlinePreview ? (
        <iframe src={safeHref} title={title} className="h-[520px] w-full rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]" />
      ) : (
        <p className="m-0 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
          Trình duyệt chỉ xem trực tiếp PDF/TXT; hãy bấm Mở tài liệu với tệp Office.
        </p>
      ))}
    </div>
  );
}

export function CarouselStageContent({ item, onOpenLightbox }: { item: MediaGalleryItem; onOpenLightbox: () => void }) {
  const resolved = resolveBackendAssetUrl(item.url) || item.url;
  if (item.kind === MediaAssetKind.VIDEO) {
    return <EmbeddedVideoPlayer url={item.url} stageSize={VideoStageSize.INLINE} className="rounded-none" />;
  }
  if (item.kind === MediaAssetKind.AUDIO) {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
        <span className="grid size-12 place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] text-[var(--hisgo-block-ink)]"><Headphones size={22} /></span>
        <audio controls preload="metadata" src={resolved} className="w-full max-w-md" />
      </div>
    );
  }
  if (item.kind === MediaAssetKind.DOCUMENT) {
    const safeResolved = getSafeExternalHref(resolved);
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
        <span className="grid size-12 place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] text-[var(--hisgo-block-ink)]"><FileText size={22} /></span>
        <div className="text-xs font-bold text-[var(--hisgo-block-ink)]">{item.title || item.caption || item.fileName || 'Tài liệu lịch sử đính kèm'}</div>
        {safeResolved && (
          <a href={safeResolved} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hisgo-block-ink)] px-3 py-1.5 text-xs font-bold text-[var(--hisgo-block-bg)] transition hover:opacity-90">
            <ExternalLink size={13} /> Mở tài liệu
          </a>
        )}
      </div>
    );
  }
  return <RemoteImage src={resolved} alt={item.caption || item.title || 'Ảnh tư liệu'} onClick={onOpenLightbox} className="max-h-[460px] w-auto max-w-full cursor-zoom-in object-contain" />;
}

function MediaLightboxStage({ item, scale }: { item: MediaGalleryItem; scale: number }) {
  const resolved = resolveBackendAssetUrl(item.url) || item.url;
  if (item.kind === MediaAssetKind.VIDEO) {
    return (
      <div className="w-[min(92vw,880px)]">
        <EmbeddedVideoPlayer url={item.url} stageSize={VideoStageSize.LIGHTBOX} />
      </div>
    );
  }
  if (item.kind === MediaAssetKind.AUDIO) {
    return (
      <div className="w-[min(92vw,520px)] rounded-2xl border border-white/15 bg-stone-900 p-6 text-center text-white">
        <Headphones size={34} className="mx-auto mb-3 text-amber-400" />
        <p className="mb-4 text-sm font-bold">{item.title || item.caption || item.fileName || 'Tư liệu âm thanh'}</p>
        <audio controls preload="metadata" src={resolved} className="w-full" />
      </div>
    );
  }
  if (item.kind === MediaAssetKind.DOCUMENT) {
    const safeResolved = getSafeExternalHref(resolved);
    return (
      <div className="w-[min(92vw,460px)] rounded-2xl border border-white/15 bg-stone-900 p-6 text-center text-white">
        <FileText size={36} className="mx-auto mb-3 text-amber-400" />
        <p className="mb-4 text-sm font-bold">{item.title || item.caption || item.fileName || 'Tài liệu đính kèm'}</p>
        {safeResolved && (
          <a href={safeResolved} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400">
            <ExternalLink size={14} /> Mở / Tải tài liệu
          </a>
        )}
      </div>
    );
  }
  return (
    <div className="max-h-[76vh] max-w-[92vw] overflow-auto rounded-xl">
      <RemoteImage
        src={resolved}
        alt={item.caption || item.title || 'Ảnh tư liệu'}
        style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}
        className="max-h-[74vh] w-auto max-w-full rounded-lg object-contain transition-transform duration-200"
      />
    </div>
  );
}

export function MediaGalleryLightboxModal({
  items, activeIndex, onChangeIndex, onClose,
}: {
  items: MediaGalleryItem[]; activeIndex: number; onChangeIndex: (next: number) => void; onClose: () => void;
}) {
  const [zoomIdx, setZoomIdx] = useState(0);
  const current = items[activeIndex];
  const scale = ZOOM_STEPS[zoomIdx];
  const isImage = current?.kind === MediaAssetKind.IMAGE;
  const total = items.length;
  const goPrev = () => { setZoomIdx(0); onChangeIndex((activeIndex - 1 + total) % total); };
  const goNext = () => { setZoomIdx(0); onChangeIndex((activeIndex + 1) % total); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
      if (total > 1 && e.key === KeyboardKey.ARROW_LEFT) { setZoomIdx(0); onChangeIndex((activeIndex - 1 + total) % total); }
      if (total > 1 && e.key === KeyboardKey.ARROW_RIGHT) { setZoomIdx(0); onChangeIndex((activeIndex + 1) % total); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, onChangeIndex, onClose, total]);

  if (!current) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Trình xem tư liệu đa phương tiện" onClick={onClose} className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-xs">
      <div onClick={(e) => e.stopPropagation()} className="mb-3 flex items-center gap-2 rounded-full border border-white/20 bg-stone-900/90 px-3 py-1.5 text-xs font-bold text-white shadow-lg">
        <span className="font-mono text-amber-300">{activeIndex + 1}/{total}</span>
        <span className="mx-0.5 h-3.5 w-px bg-white/20" />
        <span className="text-[11px] text-stone-300">{MEDIA_ASSET_KIND_LABEL[current.kind]}</span>
        {isImage && (
          <>
            <span className="mx-0.5 h-3.5 w-px bg-white/20" />
            <button type="button" disabled={zoomIdx === 0} onClick={() => setZoomIdx((i) => Math.max(0, i - 1))} aria-label="Thu nhỏ" className="cursor-pointer rounded-full p-1 hover:bg-white/15 disabled:opacity-40"><ZoomOut size={14} /></button>
            <span className="min-w-[40px] text-center font-mono text-[11px]">{Math.round(scale * 100)}%</span>
            <button type="button" disabled={zoomIdx === ZOOM_STEPS.length - 1} onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))} aria-label="Phóng to" className="cursor-pointer rounded-full p-1 hover:bg-white/15 disabled:opacity-40"><ZoomIn size={14} /></button>
          </>
        )}
        <span className="mx-0.5 h-3.5 w-px bg-white/20" />
        <button type="button" onClick={onClose} aria-label="Đóng trình xem" className="cursor-pointer rounded-full p-1 hover:bg-white/15"><X size={15} /></button>
      </div>
      <div className="relative flex w-full max-w-6xl items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {total > 1 && (
          <button type="button" onClick={goPrev} aria-label="Tư liệu trước" className="absolute left-1 sm:left-3 z-10 grid size-10 cursor-pointer place-items-center rounded-full border border-white/20 bg-stone-900/80 text-white shadow-lg transition hover:bg-amber-400 hover:text-stone-950"><ChevronLeft size={20} /></button>
        )}
        <MediaLightboxStage item={current} scale={scale} />
        {total > 1 && (
          <button type="button" onClick={goNext} aria-label="Tư liệu kế tiếp" className="absolute right-1 sm:right-3 z-10 grid size-10 cursor-pointer place-items-center rounded-full border border-white/20 bg-stone-900/80 text-white shadow-lg transition hover:bg-amber-400 hover:text-stone-950"><ChevronRight size={20} /></button>
        )}
      </div>
      <div className="mt-3 max-w-2xl space-y-1 text-center">
        {(current.caption || current.title) && <p className="m-0 font-serif text-xs italic text-stone-200">{current.caption || current.title}</p>}
        <MediaMetaFooter yearLabel={current.yearLabel} credit={current.credit} dark />
      </div>
    </div>
  );
}
