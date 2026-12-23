'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Landmark,
} from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import type { PublicRelatedArticleChipDto } from '@/services/entities/landing.dto';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import { AttachedArticlesList } from './AttachedArticlesList';

export interface ArticlePreviewContentProps {
  readonly article: PublicRelatedArticleChipDto;
  readonly milestoneTitle?: string | null;
  readonly milestoneDate?: string | null;
  readonly siblingArticles?: readonly PublicRelatedArticleChipDto[];
  readonly onBackToMilestone?: () => void;
  readonly onSelectArticle?: (article: PublicRelatedArticleChipDto) => void;
  readonly onClose: () => void;
}

const EMPTY_SUMMARY_FALLBACK =
  'Chưa có đoạn tóm tắt cho bài viết này. Bấm "Đọc bài đầy đủ" để xem toàn bộ nội dung.';

/** Nội dung xem nhanh tóm tắt bài viết đính kèm (tái sử dụng trong Rightbar /dong-thoi-gian & /giai-doan/[slug]). */
export function ArticlePreviewContent({
  article,
  milestoneTitle,
  milestoneDate,
  siblingArticles = [],
  onBackToMilestone,
  onSelectArticle,
  onClose,
}: ArticlePreviewContentProps) {
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [article.id]);

  const otherArticles = siblingArticles.filter((a) => a.id !== article.id);
  const currentIndex = siblingArticles.findIndex((a) => a.id === article.id);
  const canStepSiblings = Boolean(onSelectArticle && siblingArticles.length > 1 && currentIndex >= 0);

  const stepArticle = (delta: 1 | -1) => {
    if (!canStepSiblings || !onSelectArticle) return;
    const total = siblingArticles.length;
    const nextIdx = (currentIndex + delta + total) % total;
    onSelectArticle(siblingArticles[nextIdx]);
  };

  const handleAskAi = () => {
    const label = article.dateLabel ? ` (${article.dateLabel})` : '';
    onClose();
    EcosystemBridgeFacade.openAiAssistant(
      `Hãy giải thích bối cảnh, nội dung chính và ý nghĩa lịch sử của bài viết "${article.title}"${label}.`,
    );
  };

  return (
    <div className="sk-detail-shell">
      <div className="sk-detail-scroll" ref={scrollBodyRef}>
        {article.imageUrl && (
          <div className="sk-detail-hero">
            <RemoteImage
              className="sk-detail-image"
              src={article.imageUrl}
              alt={article.title}
            />
          </div>
        )}

        <div className="sk-detail-body">
          {milestoneTitle && (
            onBackToMilestone ? (
              <button
                type="button"
                className="sk-preview-back-btn"
                onClick={onBackToMilestone}
              >
                <ArrowLeft size={13} />
                <span>Quay lại mốc: {milestoneTitle}</span>
              </button>
            ) : (
              <p className="sk-preview-milestone-ctx">
                <Landmark size={13} />
                <span>
                  Thuộc mốc: <strong>{milestoneTitle}</strong>
                  {milestoneDate ? ` · ${milestoneDate}` : ''}
                </span>
              </p>
            )
          )}

          <div className="sk-detail-top-meta">
            <span className="sk-badge">{article.categoryName || 'Tư liệu lịch sử'}</span>
            {article.dateLabel && <span className="sk-detail-date">{article.dateLabel}</span>}
          </div>

          <h2 className="sk-detail-heading">{article.title}</h2>
          <div className="sk-detail-text">
            {article.summary?.trim() || EMPTY_SUMMARY_FALLBACK}
          </div>

          {otherArticles.length > 0 && (
            <div className="sk-detail-siblings sk-detail-attached">
              <h3>Các bài khác cùng mốc ({otherArticles.length})</h3>
              <AttachedArticlesList
                articles={otherArticles}
                initialLimit={otherArticles.length}
                hideHeader
                onPreviewArticle={onSelectArticle}
              />
            </div>
          )}
        </div>
      </div>

      <div className="sk-detail-sticky-footer">
        <div className="sk-detail-cta-row">
          <Link
            className="sk-detail-cta-primary"
            href={`/bai-viet/${article.slug}`}
            onClick={onClose}
          >
            Đọc bài đầy đủ <ArrowUpRight size={15} />
          </Link>
          <Link
            className="sk-detail-cta-secondary"
            href={PUBLIC_ROUTES.CONCEPT_CANVAS_EXPLORE(article.title)}
            onClick={onClose}
          >
            <Compass size={14} /> Canvas AI
          </Link>
          <button
            type="button"
            className="sk-button sk-detail-cta-secondary"
            onClick={handleAskAi}
          >
            <span>Sử Gia AI</span>
          </button>
        </div>

        {canStepSiblings && (
          <div className="sk-drawer-navigation">
            <button
              type="button"
              className="sk-button"
              onClick={() => stepArticle(-1)}
            >
              <ArrowLeft size={14} /> Bài trước
            </button>
            <span className="sk-preview-step-counter">
              {currentIndex + 1} / {siblingArticles.length}
            </span>
            <button
              type="button"
              className="sk-button"
              onClick={() => stepArticle(1)}
            >
              Bài tiếp theo <ArrowRight size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
