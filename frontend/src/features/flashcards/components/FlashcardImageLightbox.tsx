'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';

/** Hộp phóng to ảnh thẻ Flashcard (render qua Portal để không bị kẹt trong mặt lật 3D). */
export function FlashcardImageLightbox({
  url,
  alt,
  onClose,
}: {
  url: string;
  alt: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === KeyboardKey.ESCAPE) {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Xem ảnh: ${alt}`}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Đóng xem ảnh"
        className="absolute right-4 top-4 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25"
      >
        <X size={20} />
      </button>

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] max-w-[92vw] flex-col items-center gap-3"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={alt}
          className="max-h-[82vh] max-w-[92vw] rounded-xl bg-[#FAF5E6] object-contain shadow-2xl"
        />
        {alt && (
          <p className="max-w-xl truncate rounded-full bg-black/55 px-4 py-1 text-xs font-medium text-white/95">
            {alt}
          </p>
        )}
      </div>
    </div>,
    document.body,
  );
}
