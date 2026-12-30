'use client';

import React from 'react';
import Image from 'next/image';
import { CalendarDays, User } from 'lucide-react';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { getSafeExternalHref, sanitizeRichHtml } from '@/utils/common';

export interface BlogPreviewReference {
  readonly id?: string;
  readonly title?: string;
  readonly source?: string;
  readonly url?: string;
}

export interface BlogArticlePreviewBodyProps {
  readonly coverImageUrl?: string | null;
  readonly title: string;
  readonly excerpt?: string | null;
  readonly tags: readonly string[];
  readonly bodyHtml: string;
  readonly references: readonly BlogPreviewReference[];
  readonly authorName?: string | null;
  readonly dateLabel?: string | null;
  readonly showEmptyReferences?: boolean;
  readonly emptyBodyText?: string;
}

function splitParagraphs(value: string): string[] {
  return value
    .split(/\n+/)
    .map((segment) => segment.trim())
    .filter(Boolean);
}

function BlogPreviewReferencesSection({
  references,
  showEmptyReferences,
}: {
  readonly references: readonly BlogPreviewReference[];
  readonly showEmptyReferences: boolean;
}) {
  if (references.length === 0 && !showEmptyReferences) return null;
  return (
    <section className="space-y-3 border-t border-[#EAE0CE] pt-5">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7A6F60]">
        Tài liệu tham khảo
      </p>
      {references.length > 0 ? (
        <ul className="space-y-2 text-sm leading-7 text-[#3A4542]">
          {references.map((reference, index) => {
            const safeHref = getSafeExternalHref(reference.url ?? '');
            const refTitle = reference.title?.trim() || 'Nguồn tham khảo';
            const refSource = reference.source?.trim();
            return (
              <li key={`${reference.id || index}`} className="ml-5 list-disc pl-1">
                {safeHref ? (
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-[#7A1F24] underline-offset-2 hover:underline"
                  >
                    {refTitle}
                  </a>
                ) : (
                  <span className="font-medium text-[#1F2A2B]">{refTitle}</span>
                )}
                {refSource ? <span className="text-[#6F6454]"> — {refSource}</span> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm italic text-[#7A6F60]">Chưa đính kèm tài liệu tham khảo.</p>
      )}
    </section>
  );
}

export function BlogArticlePreviewBody({
  coverImageUrl,
  title,
  excerpt,
  tags,
  bodyHtml,
  references,
  authorName,
  dateLabel,
  showEmptyReferences = false,
  emptyBodyText = 'Chưa có nội dung để xem trước.',
}: BlogArticlePreviewBodyProps) {
  const normalizedTitle = title.trim();
  const excerptParagraphs = excerpt ? splitParagraphs(excerpt) : [];
  const normalizedAuthor = authorName?.trim() || '';
  const normalizedDate = dateLabel?.trim() || '';
  const normalizedTags = tags.map((tag) => tag.trim().replace(/^#/, '')).filter(Boolean);
  const safeBodyHtml = bodyHtml.trim() ? sanitizeRichHtml(bodyHtml) : '';
  const validReferences = references.filter(
    (ref) => Boolean(ref.title?.trim() || ref.source?.trim() || ref.url?.trim()),
  );

  return (
    <article className="mx-auto max-w-3xl space-y-7">
      {coverImageUrl ? (
        <div className="overflow-hidden rounded-[20px] border border-[#E5D9C5]">
          <Image
            src={resolveBackendAssetUrl(coverImageUrl)}
            alt={normalizedTitle || 'Ảnh bìa'}
            width={1200}
            height={640}
            unoptimized
            className="max-h-[360px] w-full object-cover"
          />
        </div>
      ) : null}

      {normalizedTags.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {normalizedTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-[#E2D6C3] bg-[#FAF6EE] px-2.5 py-1 text-xs font-medium text-[#6C6151]"
            >
              #{tag}
            </span>
          ))}
        </div>
      ) : null}

      <header className="space-y-3">
        <h2 className="font-[family-name:var(--font-heading)] text-[2rem] font-black leading-[1.08] tracking-[-0.03em] text-[#1F2A2B] md:text-[2.85rem]">
          {normalizedTitle || 'Tiêu đề bài viết'}
        </h2>

        {normalizedAuthor || normalizedDate ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#6F6454]">
            {normalizedAuthor ? (
              <span className="inline-flex items-center gap-1.5">
                <User size={13} className="text-[#8C6239]" />
                <span>{normalizedAuthor}</span>
              </span>
            ) : null}
            {normalizedAuthor && normalizedDate ? <span aria-hidden="true">·</span> : null}
            {normalizedDate ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} className="text-[#8C6239]" />
                <span>{normalizedDate}</span>
              </span>
            ) : null}
          </div>
        ) : null}
      </header>

      {excerptParagraphs.length > 0 ? (
        <div className="space-y-3 border-l-2 border-[#C5A059] pl-4">
          {excerptParagraphs.map((paragraph, index) => (
            <p
              key={`excerpt-${index}`}
              className="text-[1.05rem] italic leading-[1.85] text-[#4C5855] whitespace-pre-wrap"
            >
              {paragraph}
            </p>
          ))}
        </div>
      ) : null}

      {safeBodyHtml ? (
        <div
          className="hisgo-lesson-content tiptap-content-box !p-0 space-y-6 text-[1.06rem] leading-[1.9] text-[#2C3536]"
          dangerouslySetInnerHTML={{ __html: safeBodyHtml }}
        />
      ) : (
        <p className="text-sm italic text-[#7A6F60]">{emptyBodyText}</p>
      )}

      <BlogPreviewReferencesSection
        references={validReferences}
        showEmptyReferences={showEmptyReferences}
      />
    </article>
  );
}
