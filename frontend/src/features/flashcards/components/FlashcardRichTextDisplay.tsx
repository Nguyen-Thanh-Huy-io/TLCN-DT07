'use client';

import React, { useMemo, useState } from 'react';
import { ImageOff } from 'lucide-react';
import {
  FlashcardBlockKind,
  FlashcardInlineKind,
  parseFlashcardRichSegments,
  type FlashcardInlineSegment,
} from '../utils/flashcard-rich-text.util';

function FlashcardRichImage({
  url,
  alt,
  compact,
}: {
  url: string;
  alt: string;
  compact: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (failedSrc === url) {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#D8C9AA] bg-[#FAF5E6] px-2 py-1 text-[10px] text-[#7A6B57]">
        <ImageOff size={12} aria-hidden="true" />
        <span>Không tải được ảnh</span>
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      loading="lazy"
      onError={() => setFailedSrc(url)}
      className={
        compact
          ? 'my-1 max-h-24 w-auto rounded-lg border border-[#E2D5B8] bg-[#FAF5E6]/40 object-contain'
          : 'mx-auto my-2 max-h-52 w-auto rounded-xl border border-[#E2D5B8] bg-[#FAF5E6]/40 object-contain shadow-2xs'
      }
    />
  );
}

function renderInlineSegments(segments: readonly FlashcardInlineSegment[]) {
  if (segments.length === 0) return <br />;
  return segments.map((seg, idx) => {
    if (seg.kind === FlashcardInlineKind.BOLD) {
      return (
        <strong key={idx} className="font-extrabold">
          {seg.text}
        </strong>
      );
    }
    if (seg.kind === FlashcardInlineKind.ITALIC) {
      return (
        <em key={idx} className="italic">
          {seg.text}
        </em>
      );
    }
    return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
  });
}

/** Hiển thị nội dung thẻ ghi nhớ hỗ trợ in đậm, in nghiêng, gạch đầu dòng và ảnh minh họa an toàn. */
export function FlashcardRichTextDisplay({
  content,
  compact = false,
  className = '',
}: {
  content: string;
  compact?: boolean;
  className?: string;
}) {
  const blocks = useMemo(() => parseFlashcardRichSegments(content), [content]);

  if (blocks.length === 0) return null;

  return (
    <div className={`space-y-1 break-words ${className}`}>
      {blocks.map((block, idx) =>
        block.kind === FlashcardBlockKind.IMAGE ? (
          <div key={idx} className={compact ? 'flex justify-start' : 'flex justify-center'}>
            <FlashcardRichImage url={block.url} alt={block.alt} compact={compact} />
          </div>
        ) : (
          <div key={idx}>{renderInlineSegments(block.segments)}</div>
        ),
      )}
    </div>
  );
}
