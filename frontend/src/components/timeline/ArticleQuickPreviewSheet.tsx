'use client';

import type { PublicRelatedArticleChipDto } from '@/services/entities/landing.dto';
import { Modal } from './TimelineChrome';
import { ArticlePreviewContent } from './ArticlePreviewContent';

export interface ArticlePreviewSheetContext {
  readonly article: PublicRelatedArticleChipDto;
  readonly milestoneTitle?: string | null;
  readonly milestoneDate?: string | null;
  readonly siblingArticles?: readonly PublicRelatedArticleChipDto[];
}

export interface ArticleQuickPreviewSheetProps {
  readonly context: ArticlePreviewSheetContext | null;
  readonly onClose: () => void;
  readonly onSelectArticle?: (article: PublicRelatedArticleChipDto) => void;
}

/** Rightbar trượt phải xem nhanh tóm tắt bài viết đính kèm (dùng trên /giai-doan/[slug] và tái sử dụng toàn app). */
export function ArticleQuickPreviewSheet({
  context,
  onClose,
  onSelectArticle,
}: ArticleQuickPreviewSheetProps) {
  return (
    <Modal
      open={Boolean(context)}
      onClose={onClose}
      title="Tóm tắt bài viết"
      sheet
      className="sk-sheet-compact"
    >
      {context && (
        <ArticlePreviewContent
          article={context.article}
          milestoneTitle={context.milestoneTitle}
          milestoneDate={context.milestoneDate}
          siblingArticles={context.siblingArticles}
          onSelectArticle={onSelectArticle}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}
