'use client';

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, Headphones, ZoomIn } from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { KeyboardKey } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { MEDIA_ASSET_KIND_LABEL } from '../../constants/lesson.constants';
import {
  MediaAssetKind, MediaDisplayLayout,
  type ImageBlockData, type MediaGalleryItem,
} from '../../types/block-builder.types';
import {
  getValidMediaGalleryItems, isMediaGalleryBlock, resolveMediaAssetKind,
} from '../../utils/interactive-media.strategy';
import {
  CarouselStageContent, EmbeddedVideoPlayer, MediaGalleryLightboxModal, MediaMetaFooter,
  SingleAudioCard, SingleDocumentCard, VideoStageSize, VideoThumbnailPreview,
} from './InteractiveMediaGalleryParts';

export { EmbeddedVideoPlayer, VideoStageSize };

const CAROUSEL_CAPTION_COLLAPSE_THRESHOLD = 140;

function ImageGalleryThumb({ item, src, onClick }: { item: MediaGalleryItem; src: string; onClick: () => void }) {
  const captionText = item.caption?.trim() || '';
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full flex-col overflow-hidden rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] text-left cursor-pointer"
    >
      <div className="relative w-full overflow-hidden">
        <RemoteImage src={src} alt={captionText || item.title || 'Tư liệu hình ảnh'} className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/30">
          <span className="grid size-9 scale-90 place-items-center rounded-full bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] opacity-0 shadow-md transition group-hover:scale-100 group-hover:opacity-100">
            <ZoomIn size={17} />
          </span>
        </span>
      </div>
      {captionText && (
        <span className="line-clamp-2 border-t border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] px-2.5 py-1.5 text-[11px] leading-snug text-[var(--hisgo-block-ink-secondary)]">
          {captionText}
        </span>
      )}
    </button>
  );
}

function GalleryThumbCard({ item, onClick }: { item: MediaGalleryItem; onClick: () => void }) {
  const src = resolveBackendAssetUrl(item.url) || item.url;
  if (item.kind === MediaAssetKind.IMAGE) {
    return <ImageGalleryThumb item={item} src={src} onClick={onClick} />;
  }
  if (item.kind === MediaAssetKind.VIDEO) {
    const label = item.caption?.trim() || item.title?.trim() || '';
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label || 'Xem video tư liệu'}
        className="group flex w-full flex-col overflow-hidden rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] text-left cursor-pointer"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-black">
          <VideoThumbnailPreview url={item.url} title={label || 'Video tư liệu'} />
        </div>
        {label && (
          <span className="line-clamp-2 border-t border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] px-2.5 py-1.5 text-[11px] leading-snug text-[var(--hisgo-block-ink-secondary)]">
            {label}
          </span>
        )}
      </button>
    );
  }
  const icon = item.kind === MediaAssetKind.AUDIO ? <Headphones size={22} /> : <FileText size={22} />;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] p-4 text-center text-[var(--hisgo-block-ink)] cursor-pointer transition hover:bg-[var(--hisgo-block-bg)]"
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

function MediaCarouselView({ block, items }: { block: ImageBlockData; items: MediaGalleryItem[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [expandedCaptionId, setExpandedCaptionId] = useState<string | null>(null);
  const safeIndex = activeIndex < items.length ? activeIndex : 0;
  const current = items[safeIndex];
  if (!current) return null;

  const hasTitle = Boolean(block.galleryTitle?.trim());
  const captionText = current.caption?.trim() || current.title?.trim() || '';
  const isLongCaption = captionText.length > CAROUSEL_CAPTION_COLLAPSE_THRESHOLD;
  const isExpanded = expandedCaptionId === current.id;
  const goPrev = () => setActiveIndex((safeIndex - 1 + items.length) % items.length);
  const goNext = () => setActiveIndex((safeIndex + 1) % items.length);
  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (items.length <= 1) return;
    if (e.key === KeyboardKey.ARROW_LEFT) { e.preventDefault(); goPrev(); }
    else if (e.key === KeyboardKey.ARROW_RIGHT) { e.preventDefault(); goNext(); }
  };

  return (
    <figure
      data-testid={`media-gallery-island-${block.id}`}
      tabIndex={items.length > 1 ? 0 : undefined}
      onKeyDown={handleKeyDown}
      className={`not-prose font-sans text-[var(--hisgo-block-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--hisgo-block-ink)]/30 ${
        hasTitle ? 'my-6 rounded-2xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] p-3.5 sm:p-4' : 'my-5'
      }`}
    >
      {hasTitle && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h4 className="m-0 font-serif text-base font-bold text-[var(--hisgo-block-ink)]">{block.galleryTitle?.trim()}</h4>
          <span className="shrink-0 rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--hisgo-block-ink-secondary)]">
            {items.length > 1 ? `${safeIndex + 1} / ${items.length} tư liệu` : '1 tư liệu'}
          </span>
        </div>
      )}

      <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)]">
        <CarouselStageContent item={current} onOpenLightbox={() => setLightboxIdx(safeIndex)} />
        {!hasTitle && items.length > 1 && (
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
            <button type="button" onClick={goPrev} aria-label="Tư liệu trước" className="absolute left-2.5 top-1/2 -translate-y-1/2 grid size-9 cursor-pointer place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] shadow-sm backdrop-blur-xs transition hover:bg-[var(--hisgo-block-bg-subtle)]">
              <ChevronLeft size={18} />
            </button>
            <button type="button" onClick={goNext} aria-label="Tư liệu kế tiếp" className="absolute right-2.5 top-1/2 -translate-y-1/2 grid size-9 cursor-pointer place-items-center rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)]/95 text-[var(--hisgo-block-ink)] shadow-sm backdrop-blur-xs transition hover:bg-[var(--hisgo-block-bg-subtle)]">
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      {items.length > 1 && (
        <div className="mt-2.5 flex items-center justify-center gap-1.5">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`Xem tư liệu ${idx + 1}`}
              aria-current={idx === safeIndex ? 'true' : undefined}
              className={`h-2 cursor-pointer rounded-full border-0 transition-all ${
                idx === safeIndex ? 'w-5 bg-[var(--hisgo-block-ink)]' : 'w-2 bg-[var(--hisgo-block-ink)]/25 hover:bg-[var(--hisgo-block-ink)]/50'
              }`}
            />
          ))}
        </div>
      )}

      {(captionText || current.yearLabel?.trim() || current.credit?.trim()) && (
        <figcaption className="mt-2.5 space-y-1 text-left">
          {captionText && (
            <div className="text-xs leading-relaxed text-[var(--hisgo-block-ink-secondary)]">
              <p className={`m-0 ${!isExpanded && isLongCaption ? 'line-clamp-3' : ''}`}>{captionText}</p>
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
      {lightboxIdx !== null && <MediaGalleryLightboxModal items={items} activeIndex={lightboxIdx} onChangeIndex={setLightboxIdx} onClose={() => setLightboxIdx(null)} />}
    </figure>
  );
}

function MediaGalleryCollection({ block, items }: { block: ImageBlockData; items: MediaGalleryItem[] }) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  return (
    <section
      data-testid={`media-gallery-island-${block.id}`}
      className="not-prose my-6 rounded-2xl border border-[var(--hisgo-block-border)] bg-transparent p-4 font-sans text-[var(--hisgo-block-ink)]"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h4 className="m-0 font-serif text-base font-bold text-[var(--hisgo-block-ink)]">{block.galleryTitle?.trim() || 'Ảnh & Video tư liệu'}</h4>
        <span className="rounded-full border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--hisgo-block-ink-secondary)]">
          {items.length} tư liệu
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((item, idx) => <GalleryThumbCard key={item.id} item={item} onClick={() => setLightboxIdx(idx)} />)}
      </div>
      {lightboxIdx !== null && <MediaGalleryLightboxModal items={items} activeIndex={lightboxIdx} onChangeIndex={setLightboxIdx} onClose={() => setLightboxIdx(null)} />}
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
        <EmbeddedVideoPlayer url={block.src} stageSize={VideoStageSize.INLINE} />
        {(block.caption?.trim() || block.yearLabel?.trim() || block.credit?.trim()) && (
          <figcaption className="space-y-1">
            {block.caption?.trim() && <p className="m-0 text-center font-serif text-xs italic text-[var(--hisgo-block-ink-secondary)]">{block.caption}</p>}
            <MediaMetaFooter yearLabel={block.yearLabel} credit={block.credit} />
          </figcaption>
        )}
      </figure>
    );
  }
  const items = getValidMediaGalleryItems(block);
  if (items.length === 0) return null;
  if (block.mediaLayout !== MediaDisplayLayout.GRID) {
    return <MediaCarouselView block={block} items={items} />;
  }
  return <MediaGalleryCollection block={block} items={items} />;
}
