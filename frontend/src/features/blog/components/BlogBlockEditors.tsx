'use client';

import React from 'react';
import { BlogCalloutTone, StoryBlockTypeEnum } from '@/constants/enums';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import {
  BLOG_CALLOUT_TONE_META,
  createKeyPointItem,
  splitBlogParagraphs,
  type StoryBlock,
} from '../utils/blog-block.strategy';

interface SpecializedBlockEditorProps {
  block: StoryBlock;
  onPatch: (patch: Partial<StoryBlock>) => void;
}

export function BlogQuoteBlockEditor({ block, onPatch }: SpecializedBlockEditorProps) {
  return (
    <div className="space-y-3">
      <textarea
        value={block.quoteText ?? ''}
        onChange={(e) => onPatch({ quoteText: e.target.value })}
        rows={3}
        placeholder="Nhập câu trích dẫn từ sử liệu, nhân vật hoặc tác phẩm lịch sử..."
        className="w-full resize-none rounded-[14px] border border-[var(--border)] bg-[var(--bg-page)] px-3 py-3 text-base italic leading-7 text-[var(--ink)] outline-none transition-colors focus:border-[var(--gold)]"
      />
      <input
        type="text"
        value={block.quoteAuthor ?? ''}
        onChange={(e) => onPatch({ quoteAuthor: e.target.value })}
        placeholder="Nguồn trích / Tác giả (ví dụ: Đại Việt sử ký toàn thư, 1479)"
        className="w-full rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--ink)] outline-none transition-colors focus:border-[var(--gold)]"
      />
    </div>
  );
}

export function BlogCalloutBlockEditor({ block, onPatch }: SpecializedBlockEditorProps) {
  const tone = block.calloutTone ?? BlogCalloutTone.NOTE;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {Object.values(BlogCalloutTone).map((itemTone) => {
          const meta = BLOG_CALLOUT_TONE_META[itemTone];
          const active = tone === itemTone;
          return (
            <button
              key={itemTone}
              type="button"
              onClick={() => onPatch({ calloutTone: itemTone })}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                active
                  ? 'border-[var(--gold)] bg-[var(--bg-page)] text-[var(--ink)] ring-1 ring-[var(--gold)]/30'
                  : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:border-[var(--gold)]'
              }`}
            >
              {meta.label}
            </button>
          );
        })}
      </div>

      <input
        type="text"
        value={block.heading ?? ''}
        onChange={(e) => onPatch({ heading: e.target.value })}
        placeholder="Tiêu đề hộp nhấn mạnh (ví dụ: Lưu ý về niên đại / Điểm cốt lõi)"
        className="w-full rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg-page)] px-3 py-2 text-sm font-medium text-[var(--ink)] outline-none transition-colors focus:border-[var(--gold)]"
      />
      <textarea
        value={block.text ?? ''}
        onChange={(e) => onPatch({ text: e.target.value })}
        rows={3}
        placeholder="Nội dung ghi chú hoặc góc nhìn phân tích nổi bật..."
        className="w-full resize-none rounded-[14px] border border-[var(--border)] bg-[var(--bg-page)] px-3 py-2.5 text-base leading-7 text-[var(--ink)] outline-none transition-colors focus:border-[var(--gold)]"
      />
    </div>
  );
}

export function BlogKeyPointsBlockEditor({ block, onPatch }: SpecializedBlockEditorProps) {
  const items = block.items ?? [];

  const updateItem = (itemId: string, patch: { label?: string; text?: string }) => {
    onPatch({
      items: items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    });
  };

  const removeItem = (itemId: string) => {
    if (items.length <= 1) return;
    onPatch({ items: items.filter((item) => item.id !== itemId) });
  };

  return (
    <div className="space-y-3">
      <input
        type="text"
        value={block.heading ?? ''}
        onChange={(e) => onPatch({ heading: e.target.value })}
        placeholder="Tiêu đề danh sách (ví dụ: Các mốc chính / Điểm cần nhớ)"
        className="w-full rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg-page)] px-3 py-2 text-sm font-medium text-[var(--ink)] outline-none transition-colors focus:border-[var(--gold)]"
      />

      <div className="space-y-2">
        {items.map((item, idx) => (
          <div key={item.id} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <span className="w-5 text-center text-xs font-bold text-[var(--text-muted)]">
              {idx + 1}.
            </span>
            <input
              type="text"
              value={item.label ?? ''}
              onChange={(e) => updateItem(item.id, { label: e.target.value })}
              placeholder="Nhãn / Năm (tuỳ chọn)"
              className="w-36 shrink-0 rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg-page)] px-2.5 py-2 text-xs font-semibold text-[var(--ink)] outline-none focus:border-[var(--gold)]"
            />
            <input
              type="text"
              value={item.text}
              onChange={(e) => updateItem(item.id, { text: e.target.value })}
              placeholder="Nội dung ý chính hoặc sự kiện..."
              className="flex-1 min-w-[180px] rounded-[var(--radius-btn)] border border-[var(--border)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus:border-[var(--gold)]"
            />
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                className="px-2 py-1 text-xs text-[var(--text-muted)] hover:text-rose-600 cursor-pointer"
                title="Xóa ý này"
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onPatch({ items: [...items, createKeyPointItem()] })}
        className="rounded-full border border-[var(--border)] bg-[var(--bg-page)] px-3 py-1 text-[11px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--gold)] cursor-pointer"
      >
        + Thêm ý
      </button>
    </div>
  );
}

export function BlogPreviewBlockItem({ block }: { block: StoryBlock }) {
  switch (block.type) {
    case StoryBlockTypeEnum.PARAGRAPH:
      return (
        <div className="space-y-4">
          {block.heading ? (
            <h3 className="mt-2 font-[family-name:var(--font-heading)] text-[1.8rem] font-black leading-[1.08] tracking-[-0.03em] text-[var(--ink)] md:text-[2.2rem]">
              {block.heading}
            </h3>
          ) : null}
          <div className="space-y-4">
            {splitBlogParagraphs(block.text || 'Đoạn văn sẽ xuất hiện ở đây.').map((paragraph, index) => (
              <p
                key={`${block.id}-paragraph-${index}`}
                className="leading-[1.9] tracking-[-0.01em]"
                style={{ whiteSpace: 'pre-wrap' }}
              >
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      );

    case StoryBlockTypeEnum.IMAGE:
      return (
        <figure className="space-y-2 text-center">
          {block.imageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={resolveBackendAssetUrl(block.imageUrl)}
              alt={block.caption || 'Hình ảnh trong bài viết'}
              className="mx-auto h-56 w-full rounded-[20px] object-cover md:h-72"
            />
          ) : null}
          {block.caption ? (
            <figcaption className="text-center text-sm italic text-[var(--text-muted)]">
              {block.caption}
            </figcaption>
          ) : null}
        </figure>
      );

    case StoryBlockTypeEnum.QUOTE:
      return (
        <blockquote className="rounded-r-[16px] border-l-4 border-[var(--gold)] bg-[var(--bg-surface)] px-5 py-4 italic text-[var(--ink)]">
          <p style={{ whiteSpace: 'pre-wrap' }}>
            {block.quoteText || 'Nội dung trích dẫn sẽ hiển thị ở đây.'}
          </p>
          {block.quoteAuthor ? (
            <footer className="mt-2 text-sm font-semibold not-italic text-[#6B4E25]">
              — {block.quoteAuthor}
            </footer>
          ) : null}
        </blockquote>
      );

    case StoryBlockTypeEnum.CALLOUT: {
      const meta = BLOG_CALLOUT_TONE_META[block.calloutTone ?? BlogCalloutTone.NOTE];
      return (
        <aside className={`rounded-[16px] border-l-4 p-4 ${meta.borderClass} ${meta.bgClass}`}>
          {block.heading ? (
            <p className={`mb-1.5 text-sm font-bold ${meta.titleClass}`}>{block.heading}</p>
          ) : null}
          <p className="text-[0.98rem] leading-7 text-[#2D1A10]" style={{ whiteSpace: 'pre-wrap' }}>
            {block.text || 'Nội dung hộp nhấn mạnh sẽ hiển thị ở đây.'}
          </p>
        </aside>
      );
    }

    case StoryBlockTypeEnum.KEY_POINTS: {
      const items = (block.items ?? []).filter((it) => it.text.trim() || it.label?.trim());
      return (
        <div className="rounded-[18px] border border-[var(--border)] bg-[var(--bg-surface)] p-5">
          {block.heading ? (
            <h3 className="mb-3 font-[family-name:var(--font-heading)] text-xl font-bold text-[var(--ink)]">
              {block.heading}
            </h3>
          ) : null}
          {items.length > 0 ? (
            <ul className="list-disc space-y-2 pl-5 text-[1rem] leading-7">
              {items.map((item) => (
                <li key={item.id}>
                  {item.label?.trim() ? (
                    <strong className="mr-1.5 text-[#7A1F24]">{item.label.trim()}:</strong>
                  ) : null}
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--text-muted)]">Danh sách điểm chính sẽ hiển thị ở đây.</p>
          )}
        </div>
      );
    }

    case StoryBlockTypeEnum.DIVIDER:
      return <hr className="mx-auto my-6 w-2/3 border-0 border-t border-[var(--border)]" />;

    default:
      return null;
  }
}
