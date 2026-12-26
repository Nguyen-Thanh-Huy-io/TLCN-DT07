'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileCheck2,
  FileText,
  Headphones,
  Play,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { KeyboardKey } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { getSafeExternalHref } from '@/utils/common';
import { MEDIA_ASSET_KIND_LABEL } from '../../constants/lesson.constants';
import { normalizeVideoEmbedUrl } from '../../plugins/block-plugin.registry';
import {
  DocumentDisplayMode,
  MediaAssetKind,
  MediaDisplayLayout,
  type ImageBlockData,
  type MediaGalleryItem,
} from '../../types/block-builder.types';
import {
  getValidMediaGalleryItems,
  isExternalEmbedVideoUrl,
  isInlinePreviewableDocument,
  isMediaGalleryBlock,
  resolveMediaAssetKind,
} from '../../utils/interactive-media.strategy';

const ZOOM_STEPS = [1, 1.75, 2.5] as const;
const CAROUSEL_CAPTION_COLLAPSE_THRESHOLD = 140;

function MediaMetaFooter({
  yearLabel,
  credit,
  dark = false,
  leftAligned = false,
}: {
  yearLabel?: string;
  credit?: string;
  dark?: boolean;
  leftAligned?: boolean;
}) {
  if (!yearLabel?.trim() && !credit?.trim()) return null;
  const cls = dark ? 'text-stone-300' : 'text-[var(--hisgo-block-ink-muted)]';
  const alignCls = leftAligned ? 'justify-start' : 'justify-center';
  return (
    <div className={`flex flex-wrap items-center ${alignCls} gap-3 text-[11px] font-medium ${cls}`}>
      {yearLabel?.trim() && (
        <span className="inline-flex items-center gap-1">
          <Calendar size={11} /> {yearLabel}
        </span>
      )}
      {credit?.trim() && (
        <span className="inline-flex items-center gap-1">
          <FileCheck2 size={11} /> Nguồn: {credit}
        </span>
      )}
    </div>
  );
}

function EmbeddedVideoPlayer({
  url,
  className = '',
}: {
  url: string;
  className?: string;
}) {
  const resolved = resolveBackendAssetUrl(url) || url;
  if (isExternalEmbedVideoUrl(url)) {
    const safeEmbedUrl = getSafeExternalHref(normalizeVideoEmbedUrl(url));
    if (!safeEmbedUrl) return null;
    return (
      <div className={`aspect-video w-full overflow-hidden rounded-xl bg-black ${className}`}>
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
  return (
    <video
      controls
      preload="metadata"
      src={resolved}
      className={`max-h-[72vh] w-full rounded-xl bg-black ${className}`}
    />
  );
}

function SingleAudioCard({ block }: { block: ImageBlockData }) {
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

function SingleDocumentCard({ block }: { block: ImageBlockData }) {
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

      {isEmbed &&
        safeHref &&
        (canInlinePreview ? (
          <iframe
            src={safeHref}
            title={title}
            className="h-[520px] w-full rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]"
          />
        ) : (
          <p className="m-0 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
            Trình duyệt chỉ xem trực tiếp PDF/TXT; hãy bấm Mở tài liệu với tệp Office.
          </p>
        ))}
    </div>
  );
}

function MediaLightboxStage({
  item,
  scale,
}: {
  item: MediaGalleryItem;
  scale: number;
}) {
  const resolved = resolveBackendAssetUrl(item.url) || item.url;
  if (item.kind === MediaAssetKind.VIDEO) {
    return (
      <div className="w-[min(92vw,880px)]">
        <EmbeddedVideoPlayer url={item.url} />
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
          <a
            href={safeResolved}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-stone-950 hover:bg-amber-400"
          >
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

function MediaGalleryLightboxModal({
  items,
  activeIndex,
  onChangeIndex,
  onClose,
}: {
  items: MediaGalleryItem[];
  activeIndex: number;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}) {
  const [zoomIdx, setZoomIdx] = useState(0);
  const current = items[activeIndex];
  const scale = ZOOM_STEPS[zoomIdx];
  const isImage = current?.kind === MediaAssetKind.IMAGE;
  const total = items.length;

  const goPrev = () => {
    setZoomIdx(0);
    onChangeIndex((activeIndex - 1 + total) % total);
  };
  const goNext = () => {
    setZoomIdx(0);
    onChangeIndex((activeIndex + 1) % total);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
      if (total > 1 && e.key === KeyboardKey.ARROW_LEFT) {
        setZoomIdx(0);
        onChangeIndex((activeIndex - 1 + total) % total);
      }
      if (total > 1 && e.key === KeyboardKey.ARROW_RIGHT) {
        setZoomIdx(0);
        onChangeIndex((activeIndex + 1) % total);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, onChangeIndex, onClose, total]);

  if (!current) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Trình xem tư liệu đa phương tiện"
      onClick={onClose}
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-black/90 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mb-3 flex items-center gap-2 rounded-full border border-white/20 bg-stone-900/90 px-3 py-1.5 text-xs font-bold text-white shadow-lg"
      >
        <span className="font-mono text-amber-300">
          {activeIndex + 1}/{total}
        </span>
        <span className="mx-0.5 h-3.5 w-px bg-white/20" />
        <span className="text-[11px] text-stone-300">{MEDIA_ASSET_KIND_LABEL[current.kind]}</span>
        {isImage && (
          <>
            <span className="mx-0.5 h-3.5 w-px bg-white/20" />
            <button
              type="button"
              disabled={zoomIdx === 0}
              onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
              aria-label="Thu nhỏ"
              className="cursor-pointer rounded-full p-1 hover:bg-white/15 disabled:opacity-40"
            >
              <ZoomOut size={14} />
            </button>
            <span className="min-w-[40px] text-center font-mono text-[11px]">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              disabled={zoomIdx === ZOOM_STEPS.length - 1}
              onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
              aria-label="Phóng to"
              className="cursor-pointer rounded-full p-1 hover:bg-white/15 disabled:opacity-40"
            >
              <ZoomIn size={14} />
            </button>
          </>
        )}
        <span className="mx-0.5 h-3.5 w-px bg-white/20" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng trình xem"
          className="cursor-pointer rounded-full p-1 hover:bg-white/15"
        >
          <X size={15} />
        </button>
      </div>

      <div className="relative flex w-full max-w-6xl items-center justify-center" onClick={(e) => e.stopPropagation()}>
        {total > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Tư liệu trước"
            className="absolute left-1 sm:left-3 z-10 grid size-10 cursor-pointer place-items-center rounded-full border border-white/20 bg-stone-900/80 text-white shadow-lg transition hover:bg-amber-400 hover:text-stone-950"
          >
            <ChevronLeft size={20} />
          </button>
        )}

        <MediaLightboxStage item={current} scale={scale} />

        {total > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Tư liệu kế tiếp"
            className="absolute right-1 sm:right-3 z-10 grid size-10 cursor-pointer place-items-center rounded-full border border-white/20 bg-stone-900/80 text-white shadow-lg transition hover:bg-amber-400 hover:text-stone-950"
          >
            <ChevronRight size={20} />
          </button>
        )}
      </div>

      <div className="mt-3 max-w-2xl space-y-1 text-center">
        {(current.caption || current.title) && (
          <p className="m-0 font-serif text-xs italic text-stone-200">
            {current.caption || current.title}
          </p>
        )}
        <MediaMetaFooter yearLabel={current.yearLabel} credit={current.credit} dark />
      </div>
    </div>
  );
}

function ImageGalleryThumb({
  item,
  isStrip,
  src,
  onClick,
}: {
  item: MediaGalleryItem;
  isStrip: boolean;
  src: string;
  onClick: () => void;
}) {
  const captionText = item.caption?.trim() || '';
  const hasCaption = Boolean(captionText);
  let sizeCls = 'aspect-[4/3] w-full';
  let btnWidthCls = 'w-full';
  if (isStrip) {
    sizeCls = hasCaption ? 'h-40 sm:h-44 w-full' : 'h-44 sm:h-52 w-auto max-w-[340px]';
    btnWidthCls = hasCaption ? 'w-60 sm:w-64 shrink-0' : 'shrink-0';
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex flex-col overflow-hidden rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] text-left cursor-pointer ${btnWidthCls}`}
    >
      <div className={`relative overflow-hidden ${isStrip && !hasCaption ? '' : 'w-full'}`}>
        <RemoteImage
          src={src}
          alt={captionText || item.title || 'Tư liệu hình ảnh'}
          className={`${sizeCls} object-cover transition-transform duration-300 group-hover:scale-105`}
        />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30">
          <span className="grid size-9 scale-90 place-items-center rounded-full bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] opacity-0 shadow-md transition group-hover:scale-100 group-hover:opacity-100">
            <ZoomIn size={17} />
          </span>
        </span>
      </div>
      {hasCaption && (
        <span className="line-clamp-2 border-t border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] px-2.5 py-1.5 text-[11px] leading-snug text-[var(--hisgo-block-ink-secondary)]">
          {captionText}
        </span>
      )}
    </button>
  );
}

function GalleryThumbCard({
  item,
  layout,
  onClick,
}: {
  item: MediaGalleryItem;
  layout: MediaDisplayLayout;
  onClick: () => void;
}) {
  const isStrip = layout === MediaDisplayLayout.STRIP;
  const src = resolveBackendAssetUrl(item.url) || item.url;

  if (item.kind === MediaAssetKind.IMAGE) {
    return <ImageGalleryThumb item={item} isStrip={isStrip} src={src} onClick={onClick} />;
  }

  const icon =
    item.kind === MediaAssetKind.VIDEO ? (
      <Play size={22} className="fill-current" />
    ) : item.kind === MediaAssetKind.AUDIO ? (
      <Headphones size={22} />
    ) : (
      <FileText size={22} />
    );

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex flex-col items-center justify-center gap-2 rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] p-4 text-center text-[var(--hisgo-block-ink)] cursor-pointer transition hover:bg-[var(--hisgo-block-bg)] ${
        isStrip ? 'h-44 sm:h-52 w-52 shrink-0' : 'aspect-[4/3] w-full'
      }`}
    >
      <span className="grid size-11 place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] text-[var(--hisgo-block-ink)] shadow-xs transition group-hover:scale-105">
        {icon}
      </span>
      <span className="line-clamp-2 text-xs font-bold leading-snug">
        {item.title || item.caption || item.fileName || MEDIA_ASSET_KIND_LABEL[item.kind]}
      </span>
      <span className="rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--hisgo-block-ink-muted)]">
        {MEDIA_ASSET_KIND_LABEL[item.kind]}
      </span>
    </button>
  );
}

function CarouselStageContent({
  item,
  onOpenLightbox,
}: {
  item: MediaGalleryItem;
  onOpenLightbox: () => void;
}) {
  const resolved = resolveBackendAssetUrl(item.url) || item.url;
  if (item.kind === MediaAssetKind.VIDEO) {
    return <EmbeddedVideoPlayer url={item.url} className="rounded-none" />;
  }
  if (item.kind === MediaAssetKind.AUDIO) {
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
        <span className="grid size-12 place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] text-[var(--hisgo-block-ink)]">
          <Headphones size={22} />
        </span>
        <audio controls preload="metadata" src={resolved} className="w-full max-w-md" />
      </div>
    );
  }
  if (item.kind === MediaAssetKind.DOCUMENT) {
    const safeResolved = getSafeExternalHref(resolved);
    return (
      <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
        <span className="grid size-12 place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] text-[var(--hisgo-block-ink)]">
          <FileText size={22} />
        </span>
        <div className="text-xs font-bold text-[var(--hisgo-block-ink)]">
          {item.title || item.caption || item.fileName || 'Tài liệu lịch sử đính kèm'}
        </div>
        {safeResolved && (
          <a
            href={safeResolved}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hisgo-block-ink)] px-3 py-1.5 text-xs font-bold text-[var(--hisgo-block-bg)] transition hover:opacity-90"
          >
            <ExternalLink size={13} /> Mở tài liệu
          </a>
        )}
      </div>
    );
  }
  return (
    <RemoteImage
      src={resolved}
      alt={item.caption || item.title || 'Ảnh tư liệu'}
      onClick={onOpenLightbox}
      className="max-h-[440px] w-full cursor-zoom-in object-contain"
    />
  );
}

function MediaCarouselView({
  block,
  items,
}: {
  block: ImageBlockData;
  items: MediaGalleryItem[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [expandedCaptionId, setExpandedCaptionId] = useState<string | null>(null);

  const safeIndex = activeIndex < items.length ? activeIndex : 0;
  const current = items[safeIndex];
  if (!current) return null;

  const captionText = current.caption?.trim() || current.title?.trim() || '';
  const isLongCaption = captionText.length > CAROUSEL_CAPTION_COLLAPSE_THRESHOLD;
  const isExpanded = expandedCaptionId === current.id;
  const goPrev = () => setActiveIndex((safeIndex - 1 + items.length) % items.length);
  const goNext = () => setActiveIndex((safeIndex + 1) % items.length);

  return (
    <figure
      data-testid={`media-gallery-island-${block.id}`}
      className="not-prose my-5 font-sans text-[var(--hisgo-block-ink)]"
    >
      {block.galleryTitle?.trim() && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="m-0 font-serif text-sm font-bold text-[var(--hisgo-block-ink)]">
            {block.galleryTitle.trim()}
          </h4>
        </div>
      )}

      <div className="relative overflow-hidden rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)]">
        <CarouselStageContent item={current} onOpenLightbox={() => setLightboxIdx(safeIndex)} />

        {items.length > 1 && (
          <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white shadow-xs">
            {safeIndex + 1} / {items.length}
          </span>
        )}

        <button
          type="button"
          onClick={() => setLightboxIdx(safeIndex)}
          aria-label="Phóng to tư liệu"
          className="absolute right-2.5 top-2.5 grid size-8 cursor-pointer place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] shadow-sm backdrop-blur-xs transition hover:bg-[var(--hisgo-block-bg-subtle)]"
        >
          <ZoomIn size={15} />
        </button>

        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Tư liệu trước"
              className="absolute left-2 top-1/2 -translate-y-1/2 grid size-8 cursor-pointer place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] shadow-sm backdrop-blur-xs transition hover:bg-[var(--hisgo-block-bg-subtle)]"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Tư liệu kế tiếp"
              className="absolute right-2 top-1/2 -translate-y-1/2 grid size-8 cursor-pointer place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] shadow-sm backdrop-blur-xs transition hover:bg-[var(--hisgo-block-bg-subtle)]"
            >
              <ChevronRight size={17} />
            </button>
          </>
        )}
      </div>

      {(captionText || current.yearLabel?.trim() || current.credit?.trim()) && (
        <figcaption className="mt-2.5 space-y-1 text-left">
          {captionText && (
            <div className="text-xs leading-relaxed text-[var(--hisgo-block-ink-secondary)]">
              <p className={`m-0 ${!isExpanded && isLongCaption ? 'line-clamp-3' : ''}`}>
                {captionText}
              </p>
              {isLongCaption && (
                <button
                  type="button"
                  onClick={() => setExpandedCaptionId(isExpanded ? null : current.id)}
                  className="mt-0.5 cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold text-[var(--hisgo-block-ink)] underline underline-offset-2 hover:opacity-80"
                >
                  {isExpanded ? 'Thu gọn' : 'Xem thêm'}
                </button>
              )}
            </div>
          )}
          <MediaMetaFooter yearLabel={current.yearLabel} credit={current.credit} leftAligned />
        </figcaption>
      )}

      {lightboxIdx !== null && (
        <MediaGalleryLightboxModal
          items={items}
          activeIndex={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </figure>
  );
}

function MediaGalleryCollection({
  block,
  items,
}: {
  block: ImageBlockData;
  items: MediaGalleryItem[];
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [scrollState, setScrollState] = useState({ left: false, right: false });
  const layout =
    block.mediaLayout === MediaDisplayLayout.GRID
      ? MediaDisplayLayout.GRID
      : MediaDisplayLayout.STRIP;

  const syncScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setScrollState((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || layout !== MediaDisplayLayout.STRIP) return;
    const rafId = window.requestAnimationFrame(syncScrollState);
    if (typeof ResizeObserver === 'undefined') {
      return () => window.cancelAnimationFrame(rafId);
    }
    const observer = new ResizeObserver(syncScrollState);
    observer.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [items.length, layout, syncScrollState]);

  const scrollByAmount = (dir: -1 | 1) => {
    scrollerRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section
      data-testid={`media-gallery-island-${block.id}`}
      className="not-prose my-6 rounded-2xl border border-[var(--hisgo-block-border)] bg-transparent p-4 font-sans text-[var(--hisgo-block-ink)]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h4 className="m-0 font-serif text-base font-bold text-[var(--hisgo-block-ink)]">
          {block.galleryTitle?.trim() || 'Ảnh & Video tư liệu'}
        </h4>
        <span className="rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--hisgo-block-ink-secondary)]">
          {items.length} tư liệu
        </span>
      </div>

      {layout === MediaDisplayLayout.STRIP ? (
        <div className="relative">
          <div
            ref={scrollerRef}
            onScroll={syncScrollState}
            onLoadCapture={syncScrollState}
            className="flex gap-2.5 overflow-x-auto pb-1.5 scroll-smooth"
          >
            {items.map((item, idx) => (
              <GalleryThumbCard
                key={item.id}
                item={item}
                layout={layout}
                onClick={() => setLightboxIdx(idx)}
              />
            ))}
          </div>
          {scrollState.left && (
            <button
              type="button"
              onClick={() => scrollByAmount(-1)}
              aria-label="Cuộn sang trái"
              className="hidden sm:grid absolute left-2 top-1/2 -translate-y-1/2 size-9 cursor-pointer place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] shadow-sm backdrop-blur-xs transition hover:bg-[var(--hisgo-block-bg-subtle)]"
            >
              <ChevronLeft size={18} />
            </button>
          )}
          {scrollState.right && (
            <button
              type="button"
              onClick={() => scrollByAmount(1)}
              aria-label="Cuộn sang phải"
              className="hidden sm:grid absolute right-2 top-1/2 -translate-y-1/2 size-9 cursor-pointer place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] shadow-sm backdrop-blur-xs transition hover:bg-[var(--hisgo-block-bg-subtle)]"
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {items.map((item, idx) => (
            <GalleryThumbCard
              key={item.id}
              item={item}
              layout={layout}
              onClick={() => setLightboxIdx(idx)}
            />
          ))}
        </div>
      )}

      {lightboxIdx !== null && (
        <MediaGalleryLightboxModal
          items={items}
          activeIndex={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </section>
  );
}

export function InteractiveMediaGalleryView({ block }: { block: ImageBlockData }) {
  if (!isMediaGalleryBlock(block)) {
    const kind = resolveMediaAssetKind(block);
    if (kind === MediaAssetKind.AUDIO) return <SingleAudioCard block={block} />;
    if (kind === MediaAssetKind.DOCUMENT) return <SingleDocumentCard block={block} />;
    return (
      <figure className="not-prose my-6 space-y-2 rounded-2xl border border-[var(--hisgo-block-border)] bg-transparent p-3 sm:p-4 font-sans text-[var(--hisgo-block-ink)]">
        <EmbeddedVideoPlayer url={block.src} />
        {(block.caption?.trim() || block.yearLabel?.trim() || block.credit?.trim()) && (
          <figcaption className="space-y-1">
            {block.caption?.trim() && (
              <p className="m-0 text-center font-serif text-xs italic text-[var(--hisgo-block-ink-secondary)]">
                {block.caption}
              </p>
            )}
            <MediaMetaFooter yearLabel={block.yearLabel} credit={block.credit} />
          </figcaption>
        )}
      </figure>
    );
  }

  const items = getValidMediaGalleryItems(block);
  if (items.length === 0) return null;

  if (block.mediaLayout === MediaDisplayLayout.CAROUSEL) {
    return <MediaCarouselView block={block} items={items} />;
  }

  return <MediaGalleryCollection block={block} items={items} />;
}
