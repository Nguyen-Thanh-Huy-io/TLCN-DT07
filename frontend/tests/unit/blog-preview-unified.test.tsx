import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, UserRole } from '@/constants/enums';
import { LessonBlockType } from '@/features/lessons/types/editor.types';

const mockGetForEdit = vi.fn();
const mockUseAuthSession = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/blog/preview/post-1',
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={className} />
  ),
}));

vi.mock('@/components/hisgo/Header', () => ({
  Header: () => <header data-testid="hisgo-header" />,
}));

vi.mock('@/components/hisgo/Footer', () => ({
  Footer: () => <footer data-testid="hisgo-footer" />,
}));

vi.mock('@/components/common/SmartBackButton', () => ({
  SmartBackButton: ({ label }: { label: string }) => <button type="button">{label}</button>,
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUseAuthSession(),
}));

vi.mock('@/services/entities/dashboard.service', async () => {
  const actual = await vi.importActual<typeof import('@/services/entities/dashboard.service')>(
    '@/services/entities/dashboard.service',
  );
  return {
    ...actual,
    BlogApiService: {
      ...actual.BlogApiService,
      getForEdit: (...args: unknown[]) => mockGetForEdit(...args),
    },
  };
});

import { BlogArticlePreviewBody } from '@/features/blog/components/BlogArticlePreviewBody';
import { BlogPreviewPageView } from '@/features/blog/components/BlogPreviewPageView';

describe('BlogArticlePreviewBody', () => {
  it('chỉ hiển thị excerpt đúng 1 lần khi bodyHtml trống và hiện thông báo thiếu tài liệu khi showEmptyReferences=true', () => {
    render(
      <BlogArticlePreviewBody
        title="Hào khí Đông A"
        excerpt="Một đoạn tóm tắt duy nhất của bài viết."
        tags={['#nha-tran', 'bach-dang']}
        bodyHtml=""
        references={[]}
        authorName="Minh Khôi"
        dateLabel="30 thg 12"
        showEmptyReferences
      />,
    );

    expect(screen.getAllByText('Một đoạn tóm tắt duy nhất của bài viết.')).toHaveLength(1);
    expect(screen.getByText('Chưa có nội dung để xem trước.')).toBeInTheDocument();
    expect(screen.getByText('Chưa đính kèm tài liệu tham khảo.')).toBeInTheDocument();
    expect(screen.getByText('#nha-tran')).toBeInTheDocument();
    expect(screen.getByText('#bach-dang')).toBeInTheDocument();
    expect(screen.getByText('Minh Khôi')).toBeInTheDocument();
    expect(screen.getByText('30 thg 12')).toBeInTheDocument();
  });

  it('ẩn mục tài liệu tham khảo khi không có nguồn và showEmptyReferences=false, render link an toàn khi có nguồn', () => {
    const { rerender } = render(
      <BlogArticlePreviewBody
        title="Thành Cổ Loa"
        tags={[]}
        bodyHtml="<p>Nội dung thân bài</p>"
        references={[]}
        showEmptyReferences={false}
      />,
    );

    expect(screen.queryByText('Tài liệu tham khảo')).not.toBeInTheDocument();
    expect(screen.queryByText('Chưa đính kèm tài liệu tham khảo.')).not.toBeInTheDocument();

    rerender(
      <BlogArticlePreviewBody
        title="Thành Cổ Loa"
        tags={[]}
        bodyHtml="<p>Nội dung thân bài</p>"
        references={[
          { id: 'r1', title: 'Đại Việt sử ký toàn thư', source: 'Ngô Sĩ Liên', url: 'https://example.com/dvsktt' },
        ]}
        showEmptyReferences
      />,
    );

    const refLink = screen.getByRole('link', { name: 'Đại Việt sử ký toàn thư' });
    expect(refLink).toHaveAttribute('href', 'https://example.com/dvsktt');
    expect(screen.getByText(/Ngô Sĩ Liên/)).toBeInTheDocument();
    expect(screen.queryByText('Chưa đính kèm tài liệu tham khảo.')).not.toBeInTheDocument();
  });
});

describe('BlogPreviewPageView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuthSession.mockReturnValue({
      id: 'user-1',
      username: 'minhkhoi',
      role: UserRole.USER,
    });
  });

  it('tải bài viết qua BlogApiService.getForEdit, hiện nội dung thống nhất và link Chỉnh sửa khi là DRAFT', async () => {
    mockGetForEdit.mockResolvedValueOnce({
      id: 'draft-42',
      title: 'Chiến trận Như Nguyệt',
      slug: 'chien-tran-nhu-nguyet',
      excerpt: 'Tóm tắt phòng tuyến sông Cầu.',
      coverImageUrl: null,
      status: ContentStatus.DRAFT,
      postType: 'LONG_FORM',
      isFeatured: false,
      publishedAt: null,
      createdAt: '2026-12-30T03:00:00.000Z',
      updatedAt: '2026-12-30T03:30:00.000Z',
      author: { id: 'user-1', username: 'minhkhoi', displayName: 'Minh Khôi' },
      contentBlocks: [
        { id: 't1', type: LessonBlockType.TEXT, content: '<p>Lý Thường Kiệt đắp phòng tuyến.</p>' },
        { id: 'blog-metadata', type: 'meta', kind: 'metadata', tags: ['nha-ly'], references: [] },
      ],
    });

    render(<BlogPreviewPageView postId="draft-42" />);

    await waitFor(() => {
      expect(screen.getByText('Chiến trận Như Nguyệt')).toBeInTheDocument();
    });
    expect(mockGetForEdit).toHaveBeenCalledWith('draft-42');
    expect(screen.getByText('Bản nháp')).toBeInTheDocument();
    expect(screen.getByText('Tóm tắt phòng tuyến sông Cầu.')).toBeInTheDocument();
    expect(screen.getByText('Lý Thường Kiệt đắp phòng tuyến.')).toBeInTheDocument();
    expect(screen.getByText('#nha-ly')).toBeInTheDocument();
    expect(screen.getByText('Chưa đính kèm tài liệu tham khảo.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Chỉnh sửa/i })).toHaveAttribute(
      'href',
      '/blog/create?edit=draft-42',
    );
  });

  it('ẩn nút Chỉnh sửa cho tác giả thường khi bài đang PENDING_REVIEW và hiện lỗi khi tải thất bại', async () => {
    mockGetForEdit.mockResolvedValueOnce({
      id: 'pend-1',
      title: 'Bài đang chờ duyệt',
      slug: 'bai-dang-cho-duyet',
      excerpt: 'Tóm tắt chờ duyệt',
      coverImageUrl: null,
      status: ContentStatus.PENDING_REVIEW,
      postType: 'LONG_FORM',
      isFeatured: false,
      publishedAt: null,
      createdAt: '2026-12-30T03:00:00.000Z',
      updatedAt: '2026-12-30T03:00:00.000Z',
      author: { id: 'user-1', username: 'minhkhoi' },
      contentBlocks: [],
    });

    const { unmount } = render(<BlogPreviewPageView postId="pend-1" />);
    await waitFor(() => {
      expect(screen.getByText('Bài đang chờ duyệt')).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: /Chỉnh sửa/i })).not.toBeInTheDocument();
    unmount();

    mockGetForEdit.mockRejectedValueOnce(new Error('Không tìm thấy bài'));
    render(<BlogPreviewPageView postId="missing-1" />);
    await waitFor(() => {
      expect(screen.getByText('Không thể mở bản xem trước')).toBeInTheDocument();
    });
  });
});
