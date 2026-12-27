'use client';

import React, { useEffect } from 'react';
import Image from 'next/image';
import { X } from 'lucide-react';
import { KeyboardKey } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { getSafeExternalHref, sanitizeRichHtml } from '@/utils/common';
import type { ReferenceItem } from '../utils/blog-metadata.util';
import type { BlogHistoricalMetaFields } from '../utils/blog-create.util';

interface BlogPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  coverImageUrl?: string;
  title: string;
  excerpt: string;
  tags: string[];
  previewHtml: string;
  references: ReferenceItem[];
  historicalMeta?: BlogHistoricalMetaFields;
}

const renderParagraphs = (value: string) =>
  value
    .split(/\n+/)
    .map((segment) => segment.trim())
    .filter(Boolean);

function buildHistoricalBadges(
  meta?: BlogHistoricalMetaFields,
): Array<{ label: string; value: string }> {
  if (!meta) return [];
  return [
    { label: 'Thời kỳ', value: meta.period },
    { label: 'Sự kiện', value: meta.events },
    { label: 'Nhân vật', value: meta.characters },
    { label: 'Địa danh', value: meta.locations },
    { label: 'Thực thể', value: meta.entities },
  ].filter((entry) => entry.value.trim().length > 0);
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
  historicalMeta,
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

  const metaBadges = buildHistoricalBadges(historicalMeta);
  const validReferences = references.filter(
    (reference) => reference.title || reference.source || reference.url,
  );
  const safeBodyHtml = previewHtml ? sanitizeRichHtml(previewHtml) : '';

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
          <article className="mx-auto max-w-3xl space-y-7">
            {coverImageUrl ? (
              <div className="overflow-hidden rounded-[20px] border border-[#E5D9C5]">
                <Image
                  src={resolveBackendAssetUrl(coverImageUrl)}
                  alt={title || 'Ảnh bìa'}
                  width={1200}
                  height={640}
                  unoptimized
                  className="max-h-[340px] w-full object-cover"
                />
              </div>
            ) : null}

            {tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full border border-[#E2D6C3] bg-[#FAF6EE] px-2.5 py-1 text-xs font-medium text-[#6C6151]"
                  >
                    #{tag.replace(/^#/, '')}
                  </span>
                ))}
              </div>
            ) : null}

            <h2 className="font-[family-name:var(--font-heading)] text-[2rem] font-black leading-[1.08] tracking-[-0.03em] text-[#1F2A2B] md:text-[2.85rem]">
              {title || 'Tiêu đề bài viết'}
            </h2>

            <div className="space-y-3 border-l-2 border-[#C5A059] pl-4">
              {renderParagraphs(excerpt || 'Tóm tắt ngắn sẽ hiển thị ở đây.').map(
                (paragraph, index) => (
                  <p
                    key={`excerpt-${index}`}
                    className="text-[1.05rem] italic leading-[1.85] text-[#4C5855]"
                    style={{ whiteSpace: 'pre-wrap' }}
                  >
                    {paragraph}
                  </p>
                ),
              )}
            </div>

            {metaBadges.length > 0 || historicalMeta?.historicalContext.trim() ? (
              <div className="rounded-2xl border border-[#E7DCC8] bg-[#FAF6EE]/80 p-4 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7A6F60]">
                  Thông tin lịch sử liên quan
                </p>
                {metaBadges.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {metaBadges.map((item) => (
                      <span
                        key={item.label}
                        className="rounded-lg border border-[#E2D6C3] bg-[#FFFDF9] px-2.5 py-1 text-xs text-[#2C3536]"
                      >
                        <strong className="font-semibold text-[#7A1F24]">{item.label}:</strong>{' '}
                        {item.value}
                      </span>
                    ))}
                  </div>
                ) : null}
                {historicalMeta?.historicalContext.trim() ? (
                  <p className="text-sm leading-6 text-[#4C5855]">
                    {historicalMeta.historicalContext}
                  </p>
                ) : null}
              </div>
            ) : null}

            {safeBodyHtml ? (
              <div
                className="hisgo-lesson-content tiptap-content-box !p-0 space-y-6 text-[1.06rem] leading-[1.9] text-[#2C3536]"
                dangerouslySetInnerHTML={{ __html: safeBodyHtml }}
              />
            ) : (
              <p className="text-[#7A6F60]">Chưa có nội dung để xem trước.</p>
            )}

            {validReferences.length > 0 ? (
              <div className="space-y-3 border-t border-[#EAE0CE] pt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7A6F60]">
                  Tài liệu tham khảo
                </p>
                <ul className="space-y-2 text-sm leading-7 text-[#3A4542]">
                  {validReferences.map((reference, index) => {
                    const safeHref = getSafeExternalHref(reference.url);
                    return (
                      <li key={`${reference.id || index}`} className="list-disc pl-1 ml-5">
                        {safeHref ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noreferrer"
                            className="font-medium text-[#7A1F24] underline-offset-2 hover:underline"
                          >
                            {reference.title || 'Nguồn tham khảo'}
                          </a>
                        ) : (
                          <span className="font-medium text-[#1F2A2B]">
                            {reference.title || 'Nguồn tham khảo'}
                          </span>
                        )}
                        {reference.source ? (
                          <span className="text-[#6F6454]"> — {reference.source}</span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </article>
        </div>
      </div>
    </div>
  );
}
