'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import type { PublicRelatedArticleChipDto } from '@/services/entities/landing.dto';

const DEFAULT_INITIAL_LIMIT = 3;

export interface AttachedArticlesListProps {
  readonly articles: readonly PublicRelatedArticleChipDto[];
  readonly initialLimit?: number;
  readonly hideHeader?: boolean;
  readonly onItemClick?: () => void;
  readonly onPreviewArticle?: (article: PublicRelatedArticleChipDto) => void;
}

/**
 * Danh sách tư liệu Editorial dùng chung cho các bài viết đính kèm trên mốc thời gian
 * (`/dong-thoi-gian` trục dọc/ngang, modal chi tiết và `/giai-doan/[slug]` thẻ chi tiết).
 */
export function AttachedArticlesList({
  articles,
  initialLimit = DEFAULT_INITIAL_LIMIT,
  hideHeader = false,
  onItemClick,
  onPreviewArticle,
}: AttachedArticlesListProps) {
  const [expanded, setExpanded] = useState(false);

  if (articles.length === 0) return null;

  const limit = Math.max(1, initialLimit);
  const hasOverflow = articles.length > limit;
  const visibleArticles = expanded || !hasOverflow ? articles : articles.slice(0, limit);
  const hiddenCount = articles.length - limit;

  return (
    <div
      className="sk-attached-box"
      onClick={(e) => e.stopPropagation()}
    >
      {!hideHeader && (
        <div className="sk-attached-header">
          <BookOpen size={12} />
          <span>Bài viết đính kèm ({articles.length})</span>
        </div>
      )}

      <div className="sk-attached-rows">
        {visibleArticles.map((art) => {
          const metaText = [art.categoryName, art.dateLabel]
            .filter((part): part is string => Boolean(part?.trim()))
            .join(' · ');

          const rowInner = (
            <>
              {art.imageUrl ? (
                <div className="sk-attached-thumb">
                  <RemoteImage src={art.imageUrl} alt={art.title} loading="lazy" />
                </div>
              ) : (
                <div className="sk-attached-thumb-fallback" aria-hidden="true">
                  <FileText size={15} />
                </div>
              )}

              <div className="sk-attached-info">
                <span className="sk-attached-title">{art.title}</span>
                {metaText && <span className="sk-attached-meta">{metaText}</span>}
              </div>

              {onPreviewArticle ? (
                <ChevronRight size={15} className="sk-attached-arrow" aria-hidden="true" />
              ) : (
                <ArrowUpRight size={14} className="sk-attached-arrow" aria-hidden="true" />
              )}
            </>
          );

          if (onPreviewArticle) {
            return (
              <button
                key={art.id}
                type="button"
                className="sk-attached-row sk-attached-row-btn"
                title={`Xem nhanh tóm tắt: ${art.title}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onPreviewArticle(art);
                }}
              >
                {rowInner}
              </button>
            );
          }

          return (
            <Link
              key={art.id}
              href={`/bai-viet/${art.slug}`}
              className="sk-attached-row"
              title={art.title}
              onClick={() => onItemClick?.()}
            >
              {rowInner}
            </Link>
          );
        })}
      </div>

      {hasOverflow && (
        <button
          type="button"
          className="sk-attached-toggle"
          onClick={(e) => {
            e.stopPropagation();
            setExpanded((prev) => !prev);
          }}
        >
          {expanded ? (
            <>
              <ChevronUp size={13} />
              <span>Thu gọn danh sách</span>
            </>
          ) : (
            <>
              <ChevronDown size={13} />
              <span>Xem thêm {hiddenCount} bài viết</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
