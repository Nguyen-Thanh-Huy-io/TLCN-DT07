'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { FaqBlockData } from '../../types/block-builder.types';
import {
  getValidFaqItems,
  resolveFaqInitialVisibleCount,
  toggleFaqOpenIds,
} from '../../utils/faq-block.strategy';
import { renderSafeRichTextHtml } from '../../plugins/block-plugin.registry';

export function InteractiveFaqBlockView({ block }: { block: FaqBlockData }) {
  const validItems = getValidFaqItems(block);
  const initialVisible = resolveFaqInitialVisibleCount(block.initialVisibleCount);
  const allowMultipleOpen = Boolean(block.allowMultipleOpen);

  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const [showAll, setShowAll] = useState(false);

  if (validItems.length === 0) return null;

  const hasOverflow = initialVisible > 0 && validItems.length > initialVisible;
  const visibleItems =
    hasOverflow && !showAll ? validItems.slice(0, initialVisible) : validItems;
  const hiddenCount = validItems.length - initialVisible;

  const handleToggleItem = (itemId: string) => {
    setOpenIds((prev) => toggleFaqOpenIds(prev, itemId, allowMultipleOpen));
  };

  return (
    <section
      data-testid={`faq-island-${block.id}`}
      className="not-prose my-5 space-y-2.5 font-sans text-[var(--hisgo-block-ink)]"
    >
      {block.title?.trim() && (
        <h4 className="m-0 text-sm font-bold text-[var(--hisgo-block-ink)]">
          {block.title.trim()}
        </h4>
      )}

      <div className="space-y-2">
        {visibleItems.map((item) => {
          const isOpen = openIds.has(item.id);
          return (
            <div
              key={item.id}
              className="overflow-hidden rounded-xl border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg-subtle)] transition"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => handleToggleItem(item.id)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-4 py-3 text-left text-sm font-semibold leading-snug text-[var(--hisgo-block-ink)] transition hover:bg-[var(--hisgo-block-bg)]/60"
              >
                <span>{item.question}</span>
                <ChevronDown
                  size={16}
                  className={`shrink-0 text-[var(--hisgo-block-ink-muted)] transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="border-t border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] px-4 py-3 text-sm leading-relaxed text-[var(--hisgo-block-ink-secondary)]">
                  {item.answer?.trim() ? (
                    <div
                      className="hisgo-rich-inline tiptap-content-box !p-0 !bg-transparent"
                      dangerouslySetInnerHTML={{ __html: renderSafeRichTextHtml(item.answer) }}
                    />
                  ) : (
                    <span>Đang cập nhật câu trả lời.</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {hasOverflow && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--hisgo-block-border)] bg-[var(--hisgo-block-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--hisgo-block-ink)] transition hover:bg-[var(--hisgo-block-bg-subtle)]"
        >
          <span>{showAll ? 'Thu gọn' : `Xem thêm (${hiddenCount} câu)`}</span>
          <ChevronDown
            size={14}
            className={`transition-transform duration-200 ${showAll ? 'rotate-180' : ''}`}
          />
        </button>
      )}
    </section>
  );
}
