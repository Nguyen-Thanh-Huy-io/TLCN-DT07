import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AttachedArticlesList } from '@/components/timeline/AttachedArticlesList';
import { ArticleQuickPreviewSheet } from '@/components/timeline/ArticleQuickPreviewSheet';
import type { PublicRelatedArticleChipDto } from '@/services/entities/landing.dto';

const makeArticles = (count: number): PublicRelatedArticleChipDto[] =>
  Array.from({ length: count }, (_, idx) => ({
    id: `art-${idx + 1}`,
    slug: `bai-viet-${idx + 1}`,
    title: `Bài viết lịch sử ${idx + 1}`,
    categoryName: idx % 2 === 0 ? 'Di chỉ khảo cổ' : 'Sự kiện',
    dateLabel: `${400000 - idx * 1000} TCN`,
    imageUrl: idx === 0 ? 'https://example.com/thumb-1.jpg' : null,
    summary: `Tóm tắt nội dung bài viết lịch sử số ${idx + 1}.`,
  }));

describe('AttachedArticlesList', () => {
  it('hiển thị thumbnail, tiêu đề, chuyên mục · niên đại và link đúng tới /bai-viet/[slug]', () => {
    const articles = makeArticles(2);
    render(<AttachedArticlesList articles={articles} />);

    expect(screen.getByText('Bài viết đính kèm (2)')).toBeInTheDocument();
    const link1 = screen.getByRole('link', { name: /Bài viết lịch sử 1/i });
    const link2 = screen.getByRole('link', { name: /Bài viết lịch sử 2/i });
    expect(link1).toHaveAttribute('href', '/bai-viet/bai-viet-1');
    expect(link2).toHaveAttribute('href', '/bai-viet/bai-viet-2');
    expect(screen.getByText('Di chỉ khảo cổ · 400000 TCN')).toBeInTheDocument();
    expect(screen.getByText('Sự kiện · 399000 TCN')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Bài viết lịch sử 1' })).toHaveAttribute(
      'src',
      'https://example.com/thumb-1.jpg',
    );
  });

  it('mặc định hiện 3 bài, bấm Xem thêm / Thu gọn không nổi bọt onClick lên thẻ cha', () => {
    const parentClick = vi.fn();
    render(
      <div onClick={parentClick}>
        <AttachedArticlesList articles={makeArticles(5)} initialLimit={3} />
      </div>,
    );

    expect(screen.getAllByRole('link')).toHaveLength(3);
    const expandBtn = screen.getByRole('button', { name: /Xem thêm 2 bài viết/i });
    fireEvent.click(expandBtn);

    expect(screen.getAllByRole('link')).toHaveLength(5);
    expect(parentClick).not.toHaveBeenCalled();

    const collapseBtn = screen.getByRole('button', { name: /Thu gọn danh sách/i });
    fireEvent.click(collapseBtn);

    expect(screen.getAllByRole('link')).toHaveLength(3);
    expect(parentClick).not.toHaveBeenCalled();
  });

  it('khi có onPreviewArticle sẽ render button và gọi callback xem nhanh không nổi bọt click', () => {
    const parentClick = vi.fn();
    const onPreviewArticle = vi.fn();
    const articles = makeArticles(2);

    render(
      <div onClick={parentClick}>
        <AttachedArticlesList articles={articles} onPreviewArticle={onPreviewArticle} />
      </div>,
    );

    const previewBtn = screen.getByRole('button', { name: /Bài viết lịch sử 1/i });
    fireEvent.click(previewBtn);

    expect(onPreviewArticle).toHaveBeenCalledWith(articles[0]);
    expect(parentClick).not.toHaveBeenCalled();
  });

  it('ArticleQuickPreviewSheet mở Rightbar tóm tắt, link Đọc bài đầy đủ và chuyển mượt giữa các bài cùng mốc', () => {
    const articles = makeArticles(2);
    const onSelectArticle = vi.fn();
    const onClose = vi.fn();

    render(
      <ArticleQuickPreviewSheet
        context={{
          article: articles[0],
          milestoneTitle: 'Mốc Núi Đọ',
          milestoneDate: '400.000 TCN',
          siblingArticles: articles,
        }}
        onSelectArticle={onSelectArticle}
        onClose={onClose}
      />,
    );

    expect(screen.getByText('Tóm tắt bài viết')).toBeInTheDocument();
    expect(screen.getByText('Tóm tắt nội dung bài viết lịch sử số 1.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Đọc bài đầy đủ/i })).toHaveAttribute(
      'href',
      '/bai-viet/bai-viet-1',
    );
    expect(screen.getByText('Các bài khác cùng mốc (1)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bài viết lịch sử 2/i }));
    expect(onSelectArticle).toHaveBeenCalledWith(articles[1]);
  });
});
