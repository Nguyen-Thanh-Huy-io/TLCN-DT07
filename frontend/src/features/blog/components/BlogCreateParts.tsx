'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import type { ReferenceItem } from '../utils/blog-metadata.util';
import { BlogArticlePreviewBody } from './BlogArticlePreviewBody';

interface BlogPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  coverImageUrl?: string;
  title: string;
  excerpt: string;
  tags: string[];
  previewHtml: string;
  references: ReferenceItem[];
}

export function BlogPreviewModal({
  isOpen,
  onClose,
  coverImageUrl,
  title,
  excerpt,
  tags,
  previewHtml,
  references,
}: BlogPreviewModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === KeyboardKey.ESCAPE) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[rgba(18,17,15,0.62)] px-4 py-8 backdrop-blur-[2px]">
      <div className="relative w-full max-w-4xl overflow-hidden rounded-[26px] border border-[#DED2BE] bg-[#FFFDF9] shadow-[0_24px_60px_rgba(20,35,63,0.18)]">
        <div className="flex items-center justify-between border-b border-[#EAE0CE] bg-[#FAF6EE] px-5 py-3.5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7A6F60]">
            Xem trước bài viết
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D7C7B2] bg-[#FFFDF9] px-3 py-1.5 text-xs font-medium text-[#1F2A2B] transition-colors hover:border-[#C5A059] cursor-pointer"
          >
            <X size={13} />
            <span>Đóng</span>
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto p-5 md:p-9">
          <BlogArticlePreviewBody
            coverImageUrl={coverImageUrl}
            title={title}
            excerpt={excerpt}
            tags={tags}
            bodyHtml={previewHtml}
            references={references}
            showEmptyReferences={false}
          />
        </div>
      </div>
    </div>
  );
}
