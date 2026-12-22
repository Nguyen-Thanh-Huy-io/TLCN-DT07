'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  FileCheck2,
  MapPin,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { KeyboardKey } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import {
  ImageFrameStyle,
  ImageInteractionMode,
  MediaAssetKind,
  type ImageBlockData,
  type ImageHotspotItem,
} from '../../types/block-builder.types';
import {
  isMediaGalleryBlock,
  resolveMediaAssetKind,
} from '../../utils/interactive-media.strategy';
import { InteractiveMediaGalleryView } from './InteractiveMediaGalleryView';

const FRAME_STYLE_CLASSES: Record<ImageFrameStyle, string> = {
  [ImageFrameStyle.CLEAN]:
    'rounded-2xl border border-[var(--hisgo-block-border)] bg-transparent p-3 sm:p-4',
  [ImageFrameStyle.MUSEUM]:
    'rounded-2xl border-2 border-[#C8A97E] bg-gradient-to-b from-[#2A1D15] to-[#1D140E] p-3.5 text-[#F5EFE6] shadow-md sm:p-5',
  [ImageFrameStyle.ARCHIVE]:
    'rounded-xl border border-[#D4C4A3] bg-[#F7F1E1] p-3.5 shadow-[0_6px_20px_rgba(45,26,16,0.08)] sm:p-5',
};

const ZOOM_STEPS = [1, 1.75, 2.5] as const;

function ImageLightboxModal({
  src,
  alt,
  caption,
  onClose,
}: {
  src: string;
  alt: string;
  caption?: string;
  onClose: () => void;
}) {
  const [zoomIdx, setZoomIdx] = useState(0);
  const scale = ZOOM_STEPS[zoomIdx];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Phóng đại tư liệu hình ảnh"
      data-testid="interactive-image-lightbox"
      onClick={onClose}
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-black/88 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="mb-3 flex items-center gap-2 rounded-full border border-white/20 bg-stone-900/90 px-3 py-1.5 text-xs font-bold text-white shadow-lg"
      >
        <button
          type="button"
          disabled={zoomIdx === 0}
          onClick={() => setZoomIdx((i) => Math.max(0, i - 1))}
          aria-label="Thu nhỏ ảnh"
          className="cursor-pointer rounded-full p-1 hover:bg-white/15 disabled:opacity-40"
        >
          <ZoomOut size={15} />
        </button>
        <span className="min-w-[44px] text-center font-mono">{Math.round(scale * 100)}%</span>
        <button
          type="button"
          disabled={zoomIdx === ZOOM_STEPS.length - 1}
          onClick={() => setZoomIdx((i) => Math.min(ZOOM_STEPS.length - 1, i + 1))}
          aria-label="Phóng to ảnh"
          className="cursor-pointer rounded-full p-1 hover:bg-white/15 disabled:opacity-40"
        >
          <ZoomIn size={15} />
        </button>
        <span className="mx-1 h-4 w-px bg-white/20" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng kính lúp"
          className="cursor-pointer rounded-full p-1 hover:bg-white/15"
        >
          <X size={15} />
        </button>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[80vh] max-w-[94vw] overflow-auto rounded-xl"
      >
        <RemoteImage
          src={src}
          alt={alt}
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
          }}
          className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain transition-transform duration-200"
        />
      </div>

      {caption?.trim() && (
        <p className="mt-3 max-w-2xl text-center font-serif text-xs italic text-stone-200">
          {caption}
        </p>
      )}
    </div>
  );
}

function HotspotsCanvas({
  src,
  alt,
  hotspots,
  onOpenLightbox,
  enableLightbox,
}: {
  src: string;
  alt: string;
  hotspots: ImageHotspotItem[];
  onOpenLightbox: () => void;
  enableLightbox: boolean;
}) {
  const [activeId, setActiveId] = useState<string | null>(hotspots[0]?.id ?? null);
  const activePin = hotspots.find((h) => h.id === activeId) ?? null;

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-xl bg-stone-900/5">
        <RemoteImage src={src} alt={alt} className="block max-h-[540px] w-full object-contain" />

        {hotspots.map((pin, idx) => {
          const isSelected = pin.id === activeId;
          return (
            <button
              key={pin.id}
              type="button"
              data-testid={`image-hotspot-pin-${idx + 1}`}
              aria-label={`Điểm chú giải ${idx + 1}: ${pin.title}`}
              aria-pressed={isSelected}
              onClick={() => setActiveId((cur) => (cur === pin.id ? null : pin.id))}
              style={{ left: `${pin.xPercent}%`, top: `${pin.yPercent}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 flex size-7 cursor-pointer items-center justify-center rounded-full border-2 text-xs font-extrabold shadow-lg transition-transform ${
                isSelected
                  ? 'scale-115 border-amber-200 bg-[#7A1F24] text-white ring-4 ring-[#7A1F24]/30'
                  : 'border-white bg-[#2D1A10]/90 text-[#FAF5E6] hover:scale-110 hover:bg-[#7A1F24]'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}

        {enableLightbox && (
          <button
            type="button"
            onClick={onOpenLightbox}
            aria-label="Phóng to soi chi tiết"
            className="absolute top-2.5 right-2.5 inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs transition hover:bg-black/85"
          >
            <Maximize2 size={12} /> Soi chi tiết
          </button>
        )}
      </div>

      {hotspots.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {hotspots.map((pin, idx) => (
            <button
              key={pin.id}
              type="button"
              onClick={() => setActiveId(pin.id)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                pin.id === activeId
                  ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                  : 'border-[#D8C5A0] bg-white text-[#2D1A10] hover:border-[#7A1F24]'
              }`}
            >
              <MapPin size={11} />
              <span>
                {idx + 1}. {pin.title || `Điểm ${idx + 1}`}
              </span>
            </button>
          ))}
        </div>
      )}

      {activePin && (
        <div
          data-testid="image-hotspot-detail-card"
          className="rounded-xl border border-[#D8C5A0] bg-white p-3.5 text-stone-800 shadow-2xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h4 className="m-0 font-serif text-sm font-bold text-[#2D1A10]">
              {activePin.title || 'Điểm nhấn trên tư liệu'}
            </h4>
            {activePin.articleSlug && (
              <Link
                href={PUBLIC_ROUTES.ARTICLE(activePin.articleSlug)}
                className="inline-flex items-center gap-1 rounded-full bg-[#7A1F24]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#7A1F24] hover:bg-[#7A1F24]/20"
              >
                <span>{activePin.articleTitle || 'Đọc hồ sơ liên quan'}</span>
                <ArrowUpRight size={12} />
              </Link>
            )}
          </div>
          {activePin.description?.trim() && (
            <p className="mt-1.5 mb-0 text-xs leading-relaxed text-stone-600">
              {activePin.description}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function BeforeAfterSliderCanvas({
  beforeSrc,
  afterSrc,
  alt,
  beforeLabel,
  afterLabel,
  initialPercent,
  enableLightbox,
  onOpenLightbox,
}: {
  beforeSrc: string;
  afterSrc: string;
  alt: string;
  beforeLabel: string;
  afterLabel: string;
  initialPercent: number;
  enableLightbox: boolean;
  onOpenLightbox: () => void;
}) {
  const [position, setPosition] = useState(() =>
    Math.min(95, Math.max(5, initialPercent || 50)),
  );

  return (
    <div className="space-y-2">
      <div
        data-testid="image-before-after-slider"
        className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-stone-900 select-none"
      >
        <RemoteImage
          src={afterSrc}
          alt={`${alt} — ${afterLabel}`}
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          className="absolute inset-0"
        >
          <RemoteImage
            src={beforeSrc}
            alt={`${alt} — ${beforeLabel}`}
            className="h-full w-full object-cover"
          />
        </div>

        <div
          style={{ left: `${position}%` }}
          className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_10px_rgba(0,0,0,0.65)]"
        >
          <span className="absolute top-1/2 left-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[#7A1F24] text-white shadow-lg">
            <ArrowLeftRight size={14} />
          </span>
        </div>

        <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 backdrop-blur-xs">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 rounded-full bg-black/70 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
          {afterLabel}
        </span>

        <input
          type="range"
          min={5}
          max={95}
          value={position}
          aria-label="Thanh kéo đối chiếu tư liệu Xưa và Nay"
          onChange={(e) => setPosition(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />

        {enableLightbox && (
          <button
            type="button"
            onClick={onOpenLightbox}
            aria-label="Phóng to soi chi tiết"
            className="absolute top-2.5 right-2.5 z-10 inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs transition hover:bg-black/85"
          >
            <Maximize2 size={12} /> Soi chi tiết
          </button>
        )}
      </div>
    </div>
  );
}

export function InteractiveImageBlockView({ block }: { block: ImageBlockData }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);

  if (isMediaGalleryBlock(block) || resolveMediaAssetKind(block) !== MediaAssetKind.IMAGE) {
    return <InteractiveMediaGalleryView block={block} />;
  }

  const resolvedPrimarySrc = resolveBackendAssetUrl(block.src) || block.src;
  const resolvedCompareSrc = block.beforeAfter?.compareSrc
    ? resolveBackendAssetUrl(block.beforeAfter.compareSrc) || block.beforeAfter.compareSrc
    : '';
  const frameStyle = block.frameStyle ?? ImageFrameStyle.CLEAN;
  const isMuseumDark = frameStyle === ImageFrameStyle.MUSEUM;
  const enableLightbox = block.enableLightbox !== false;
  const mode = block.interactionMode ?? ImageInteractionMode.STANDARD;
  const altText = block.alt?.trim() || block.caption?.trim() || 'Tư liệu lịch sử';

  const renderModeBody = () => {
    if (mode === ImageInteractionMode.HOTSPOTS && (block.hotspots?.length ?? 0) > 0) {
      return (
        <HotspotsCanvas
          src={resolvedPrimarySrc}
          alt={altText}
          hotspots={block.hotspots ?? []}
          enableLightbox={enableLightbox}
          onOpenLightbox={() => setLightboxOpen(true)}
        />
      );
    }

    if (mode === ImageInteractionMode.BEFORE_AFTER && resolvedCompareSrc) {
      return (
        <BeforeAfterSliderCanvas
          beforeSrc={resolvedPrimarySrc}
          afterSrc={resolvedCompareSrc}
          alt={altText}
          beforeLabel={block.beforeAfter?.beforeLabel?.trim() || 'Tư liệu xưa'}
          afterLabel={block.beforeAfter?.afterLabel?.trim() || 'Hiện nay'}
          initialPercent={block.beforeAfter?.initialPositionPercent ?? 50}
          enableLightbox={enableLightbox}
          onOpenLightbox={() => setLightboxOpen(true)}
        />
      );
    }

    return (
      <div className="relative overflow-hidden rounded-xl">
        <RemoteImage
          src={resolvedPrimarySrc}
          alt={altText}
          onClick={() => {
            if (enableLightbox) setLightboxOpen(true);
          }}
          className={`block max-h-[540px] w-full object-contain ${
            enableLightbox ? 'cursor-zoom-in' : ''
          }`}
        />
        {enableLightbox && (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="Phóng to soi chi tiết"
            className="absolute top-2.5 right-2.5 inline-flex cursor-pointer items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs transition hover:bg-black/85"
          >
            <Maximize2 size={12} /> Soi chi tiết
          </button>
        )}
      </div>
    );
  };

  return (
    <figure
      data-testid={`interactive-image-island-${block.id}`}
      className={`not-prose my-6 font-sans ${FRAME_STYLE_CLASSES[frameStyle]}`}
    >
      {renderModeBody()}

      {(block.caption?.trim() || block.yearLabel?.trim() || block.credit?.trim()) && (
        <figcaption className="mt-3 space-y-1">
          {block.caption?.trim() && (
            <div
              className={`m-0 text-center font-serif text-xs leading-relaxed italic ${
                isMuseumDark ? '!text-[#F3E5AB]' : '!text-stone-700'
              }`}
            >
              {block.caption}
            </div>
          )}
          {(block.yearLabel?.trim() || block.credit?.trim()) && (
            <div
              className={`flex flex-wrap items-center justify-center gap-3 text-[11px] font-medium ${
                isMuseumDark ? 'text-[#C8BBA8]' : 'text-stone-500'
              }`}
            >
              {block.yearLabel?.trim() && (
                <span className="inline-flex items-center gap-1">
                  <Calendar size={11} /> {block.yearLabel}
                </span>
              )}
              {block.credit?.trim() && (
                <span className="inline-flex items-center gap-1">
                  <FileCheck2 size={11} /> Nguồn: {block.credit}
                </span>
              )}
            </div>
          )}
        </figcaption>
      )}

      {lightboxOpen && (
        <ImageLightboxModal
          src={resolvedPrimarySrc}
          alt={altText}
          caption={block.caption}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </figure>
  );
}
