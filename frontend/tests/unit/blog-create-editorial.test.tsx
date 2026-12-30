import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ContentStatus, UserRole } from '@/constants/enums';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import { renderBlogBlocksToHtml } from '@/features/blog/utils/blog-block.strategy';
import {
  BLOG_CREATE_DRAFT_STORAGE_KEY,
  clearBlogCreateDraft,
  computeBlogReadingMetricsFromHtml,
  readBlogCreateDraft,
  writeBlogCreateDraft,
} from '@/features/blog/utils/blog-create.util';
import { BlogCreatePage } from '@/features/blog/components/BlogCreatePage';

const mockPush = vi.fn();
const mockUseAuthSession = vi.fn();
const mockBlogCreate = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
  }),
  usePathname: () => '/blog/create',
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({
    src,
    alt,
    className,
  }: {
    src: string;
    alt: string;
    className?: string;
  }) => <img src={src} alt={alt} className={className} />,
}));

vi.mock('@/components/hisgo/Header', () => ({
  Header: () => <header data-testid="hisgo-header" />,
}));

vi.mock('@/components/hisgo/Footer', () => ({
  Footer: () => <footer data-testid="hisgo-footer" />,
}));

vi.mock('@/components/common/SmartBackButton', () => ({
  SmartBackButton: ({ label }: { label: string }) => (
    <button type="button">{label}</button>
  ),
}));

vi.mock('@/features/lessons/components/TipTapContent', () => ({
  TipTapContent: ({
    value,
    onChange,
    placeholder,
  }: {
    value: string;
    onChange: (val: string) => void;
    placeholder?: string;
  }) => (
    <textarea
      data-testid="tiptap-mock-editor"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUseAuthSession(),
}));

vi.mock('@/services/entities/dashboard.service', () => ({
  BlogApiService: {
    create: (...args: unknown[]) => mockBlogCreate(...args),
    update: vi.fn().mockResolvedValue({ id: 'post-1', slug: 'test-post' }),
    getForEdit: vi.fn(),
  },
}));

vi.mock('@/services/api', () => ({
  UploadApiService: {
    uploadImage: vi.fn().mockResolvedValue({ url: '/uploads/cover.png' }),
  },
  extractErrorMessage: (_err: unknown, fallback: string) => fallback,
}));

vi.mock('@/components/common/AppToastHost', () => ({
  appToast: {
    promise: vi.fn((promise: Promise<unknown>) => promise),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

describe('blog-create.util & renderBlogBlocksToHtml (CMS basic blocks)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('tính toán số từ và phút đọc từ HTML + tiêu đề/tóm tắt chính xác', () => {
    expect(computeBlogReadingMetricsFromHtml('', '', '')).toEqual({
      wordCount: 0,
      readingMinutes: 0,
    });

    const metrics = computeBlogReadingMetricsFromHtml(
      'Bình Ngô đại cáo',
      'Áng thiên cổ hùng văn lịch sử',
      '<h2>Mở đầu</h2><p>Việc nhân nghĩa cốt ở yên dân, quân điếu phạt trước lo trừ bạo.</p>',
    );

    expect(metrics.wordCount).toBeGreaterThan(15);
    expect(metrics.readingMinutes).toBe(1);
  });

  it('lưu, đọc và xóa bản nháp CMS LessonBlockItem[] trong localStorage', () => {
    writeBlogCreateDraft({
      title: 'Ký ức Thăng Long',
      excerpt: 'Một chiều thu lịch sử',
      tags: ['thang-long'],
      blocks: [
        {
          id: 'cms-text-1',
          type: LessonBlockType.TEXT,
          content: '<p>Nội dung văn bản CMS</p>',
        },
      ],
      references: [],
      coverImageUrl: '',
      savedAt: '2026-12-16T07:00:00.000Z',
    });

    const restored = readBlogCreateDraft();
    expect(restored?.title).toBe('Ký ức Thăng Long');
    expect(restored?.blocks).toHaveLength(1);
    expect(restored?.blocks[0].type).toBe(LessonBlockType.TEXT);

    clearBlogCreateDraft();
    expect(readBlogCreateDraft()).toBeNull();
  });

  it('renderBlogBlocksToHtml hỗ trợ đồng thời khối cơ bản CMS mới và khối cũ', () => {
    const html = renderBlogBlocksToHtml([
      { id: 'h1', type: LessonBlockType.HEADING, level: 2, text: 'Chương I' },
      { id: 't1', type: LessonBlockType.TEXT, content: '<p>Đoạn văn rich text</p>' },
      { id: 'q1', type: LessonBlockType.QUOTE, quoteText: 'Sông núi nước Nam', author: 'Lý Thường Kiệt' },
      { id: 'd1', type: LessonBlockType.DIVIDER },
      { id: 'legacy-p', type: 'paragraph', heading: 'Bài cũ', text: 'Nội dung cũ' },
      { id: 'meta', type: 'meta', kind: 'metadata', tags: ['su-viet'] },
    ]);

    expect(html).toContain('Chương I');
    expect(html).toContain('Đoạn văn rich text');
    expect(html).toContain('Sông núi nước Nam');
    expect(html).toContain('hisgo-divider');
    expect(html).toContain('<h3>Bài cũ</h3><p>Nội dung cũ</p>');
    expect(html).not.toContain('su-viet');
  });
});

describe('BlogCreatePage (CMS Basic Blocks + Right Property Inspector)', () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    window.localStorage.clear();
    mockBlogCreate.mockResolvedValue({ id: 'post-1', slug: 'test-post' });
    mockUseAuthSession.mockReturnValue({ id: 'user-1', username: 'hisgo-writer', role: UserRole.USER });
  });

  it('tái sử dụng bảng khối cơ bản CMS, ẩn khối nâng cao bài học và hiển thị nút Gửi duyệt / Lưu nháp cho user thường', () => {
    render(<BlogCreatePage />);

    expect(screen.queryByText(/Mục tiêu bài viết/i)).toBeNull();
    expect(screen.queryByText(/Gợi ý viết/i)).toBeNull();

    // Sticky topbar + ô Tiêu đề / Tóm tắt có viền & nhãn
    expect(screen.getByLabelText('Tiêu đề bài viết')).toBeInTheDocument();
    expect(screen.getByLabelText('Tóm tắt ngắn')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xem trước/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lưu nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Gửi duyệt$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Đăng bài$/i })).toBeNull();

    // CMS BlockBuilderCanvas + Left Palette chỉ chứa khối cơ bản
    expect(screen.getByTestId('block-builder-canvas')).toBeInTheDocument();
    expect(screen.getByTestId(`btn-block-${LessonBlockType.TEXT}`)).toBeInTheDocument();
    expect(screen.getByTestId(`btn-block-${LessonBlockType.HEADING}`)).toBeInTheDocument();
    expect(screen.getByTestId(`btn-block-${LessonBlockType.IMAGE}`)).toBeInTheDocument();
    expect(screen.getByTestId(`btn-block-${LessonBlockType.QUOTE}`)).toBeInTheDocument();
    expect(screen.getByTestId(`btn-block-${LessonBlockType.CALLOUT}`)).toBeInTheDocument();
    expect(screen.getByTestId(`btn-block-${LessonBlockType.DIVIDER}`)).toBeInTheDocument();

    // Không lộ khối chuyên sâu / bài học
    expect(screen.queryByTestId(`btn-block-${LessonBlockType.QUIZ}`)).toBeNull();
    expect(screen.queryByTestId(`btn-block-${LessonBlockType.TIMELINE}`)).toBeNull();
    expect(screen.queryByTestId(`btn-block-${LessonBlockType.CHARACTER}`)).toBeNull();
    expect(screen.queryByTestId(`btn-block-${LessonBlockType.SECTION_ROW}`)).toBeNull();

    // Mặc định đang ở tab Thuộc tính khối hiển thị CMS Typography/Properties
    expect(screen.getByRole('button', { name: /Thuộc tính khối/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Thông tin bài/i })).toBeInTheDocument();
    expect(screen.getByText(/Dàn trang tạp chí/i)).toBeInTheDocument();
    expect(screen.getByText(/Hiển thị trên di động/i)).toBeInTheDocument();
  });

  it('thêm khối cơ bản CMS từ bảng bên trái, đã bỏ accordion Thông tin lịch sử và chỉ còn tag + tham khảo', () => {
    render(<BlogCreatePage />);

    // Thêm khối Trích dẫn từ Left Sidebar
    fireEvent.click(screen.getByTestId(`btn-block-${LessonBlockType.QUOTE}`));
    expect(screen.getByText(/Khối trích dẫn lịch sử/i)).toBeInTheDocument();

    // Chuyển sang tab Thông tin bài
    fireEvent.click(screen.getByRole('button', { name: /Thông tin bài/i }));

    const tagInput = screen.getByPlaceholderText(/Nhập tag rồi Enter/i);
    fireEvent.change(tagInput, { target: { value: 'thang-long' } });
    fireEvent.keyDown(tagInput, { key: 'Enter' });
    expect(screen.getByText('#thang-long')).toBeInTheDocument();

    expect(screen.queryByRole('button', { name: /Thông tin lịch sử/i })).toBeNull();
    expect(screen.queryByLabelText('Thời kỳ')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Tài liệu tham khảo/i }));
    fireEvent.click(screen.getByRole('button', { name: /Thêm nguồn tham khảo/i }));
    expect(screen.getByText('Nguồn 1')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Xóa nguồn 1'));
    expect(screen.queryByText('Nguồn 1')).toBeNull();
  });

  it('hiển thị nút "Đăng bài" cho Admin và lưu bản nháp DRAFT khi bấm "Lưu nháp"', async () => {
    mockUseAuthSession.mockReturnValue({ id: 'admin-1', username: 'admin-hisgo', role: UserRole.ADMIN });
    render(<BlogCreatePage />);

    expect(screen.getByRole('button', { name: /^Đăng bài$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Gửi duyệt$/i })).toBeNull();

    fireEvent.change(screen.getByLabelText('Tiêu đề bài viết'), { target: { value: 'Bản nháp sông Bạch Đằng' } });
    fireEvent.click(screen.getByRole('button', { name: /Lưu nháp/i }));

    await waitFor(() => {
      expect(mockBlogCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Bản nháp sông Bạch Đằng',
          status: ContentStatus.DRAFT,
          postType: 'LONG_FORM',
        }),
      );
    });
    expect(mockPush).toHaveBeenCalledWith('/cong-dong/thanh-vien/admin-hisgo?tab=manage');
  });

  it('khôi phục bản nháp CMS từ localStorage và Xóa nháp hoàn toàn', async () => {
    window.localStorage.setItem(
      BLOG_CREATE_DRAFT_STORAGE_KEY,
      JSON.stringify({
        title: 'Bản nháp CMS đã lưu',
        excerpt: 'Đoạn mở đầu đã lưu',
        tags: ['nhap-cu'],
        blocks: [
          { id: 'cms-restored-1', type: LessonBlockType.HEADING, level: 2, text: 'Mục đã lưu' },
        ],
        references: [],
        coverImageUrl: '',
        savedAt: '2026-12-16T07:05:00.000Z',
      }),
    );

    render(<BlogCreatePage />);

    await waitFor(() => {
      expect(screen.getByDisplayValue('Bản nháp CMS đã lưu')).toBeInTheDocument();
    });
    expect(screen.getByDisplayValue('Mục đã lưu')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Xóa nháp/i }));
    fireEvent.click(screen.getByRole('button', { name: /Xác nhận xóa/i }));

    expect(screen.getByLabelText('Tiêu đề bài viết')).toHaveValue('');
    expect(window.localStorage.getItem(BLOG_CREATE_DRAFT_STORAGE_KEY)).toBeNull();
  });
});
