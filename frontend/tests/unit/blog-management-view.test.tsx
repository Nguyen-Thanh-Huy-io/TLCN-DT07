import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus } from '@/constants/enums';
import { BlogManagementView } from '@/features/blog-management/BlogManagementView';
import {
  BlogApiService,
  type BlogPostItem,
} from '@/services/entities/dashboard.service';

const mockCurrentUser = { id: 'admin-1', role: 'ADMIN' };

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockCurrentUser,
}));

vi.mock('@/components/common/AppToastHost', () => ({
  appToast: {
    success: vi.fn(),
    error: vi.fn(),
    promise: vi.fn((promise: Promise<unknown>) => promise),
  },
}));

vi.mock('@/services/entities/dashboard.service', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@/services/entities/dashboard.service')>();
  return {
    ...actual,
    BlogApiService: {
      ...actual.BlogApiService,
      listForManagement: vi.fn(),
      getForEdit: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      review: vi.fn(),
    },
  };
});

const PUBLISHED_POST: BlogPostItem = {
  id: 'post-1',
  title: 'Chiến thắng Bạch Đằng 938',
  slug: 'chien-thang-bach-dang-938',
  excerpt: 'Bước ngoặt mở đầu thời kỳ độc lập tự chủ.',
  coverImageUrl: '/uploads/bach-dang.jpg',
  contentBlocks: [],
  postType: 'LONG_FORM',
  status: ContentStatus.PUBLISHED,
  isFeatured: false,
  publishedAt: '2026-03-01T00:00:00.000Z',
  createdAt: '2026-03-01T00:00:00.000Z',
  updatedAt: '2026-03-05T00:00:00.000Z',
  author: {
    id: 'user-1',
    username: 'ngoquyen',
    displayName: 'Nguyễn Minh',
  },
};

const PUBLISHED_POST_WITH_BLOCKS: BlogPostItem = {
  ...PUBLISHED_POST,
  id: 'post-2',
  title: 'Kiến trúc kinh thành Huế',
  slug: 'kien-truc-kinh-thanh-hue',
  excerpt: 'Phân tích tổng thể quy hoạch cung đình.',
  coverImageUrl: null,
  contentBlocks: [
    {
      id: 'blk-hue-1',
      type: 'PARAGRAPH',
      text: 'Nội dung sẵn có về quy hoạch kinh thành Huế.',
    },
  ],
  isFeatured: true,
  author: {
    id: 'user-2',
    username: 'historian2',
    displayName: null,
  },
};

const ARCHIVED_POST: BlogPostItem = {
  ...PUBLISHED_POST,
  id: 'post-archived',
  title: 'Bài đã bị gỡ',
  slug: 'bai-da-bi-go',
  status: ContentStatus.ARCHIVED,
  rejectionReason: 'Nội dung trùng lặp',
  contentBlocks: [
    {
      id: 'blk-arch-1',
      type: 'PARAGRAPH',
      text: 'Nội dung bài viết đã bị gỡ.',
    },
  ],
};

function expectNoExternalBlogLinks(container: HTMLElement) {
  const links = container.querySelectorAll('a[href]');
  links.forEach((link) => {
    const href = link.getAttribute('href') ?? '';
    expect(href).not.toMatch(/^\/blog(\/|$)/);
    expect(href).not.toMatch(/^\/blog\/preview\//);
    expect(href).not.toMatch(/^\/review\/blog\//);
  });
}

describe('BlogManagementView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    vi.mocked(BlogApiService.listForManagement).mockResolvedValue({
      items: [PUBLISHED_POST, PUBLISHED_POST_WITH_BLOCKS],
      total: 2,
      page: 1,
      limit: 12,
      totalPages: 1,
    });
  });

  it('mặc định tải PUBLISHED, chỉ có 2 tab Đã xuất bản / Đã gỡ và không còn link dẫn ra Learner', async () => {
    const { container } = render(<BlogManagementView />);

    await waitFor(() => {
      expect(BlogApiService.listForManagement).toHaveBeenCalledWith({
        postType: 'LONG_FORM',
        page: 1,
        limit: 12,
        status: ContentStatus.PUBLISHED,
      });
    });

    expect(await screen.findByRole('button', { name: PUBLISHED_POST.title })).toBeInTheDocument();
    expect(screen.getByText('Nguyễn Minh')).toBeInTheDocument();
    expect(screen.getByText('historian2')).toBeInTheDocument();

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Đã xuất bản', 'Đã gỡ']);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');

    expect(screen.queryByText('Tất cả trạng thái')).toBeNull();
    expect(screen.queryByText('Bản nháp')).toBeNull();
    expect(screen.queryByText('Chờ duyệt')).toBeNull();
    expect(screen.queryByText('Cần sửa')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Duyệt' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Từ chối' })).toBeNull();

    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Bài Blog',
      'Tác giả',
      'Trạng thái',
      'Thao tác',
    ]);

    expectNoExternalBlogLinks(container);
    expect(screen.queryByRole('link', { name: PUBLISHED_POST.title })).toBeNull();

    const starBtn = screen.getByRole('button', {
      name: `Đánh dấu nổi bật bài ${PUBLISHED_POST.title}`,
    });
    const eyeBtn = screen.getByRole('button', {
      name: `Xem bài viết ${PUBLISHED_POST.title}`,
    });
    expect(starBtn.compareDocumentPosition(eyeBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(eyeBtn).toHaveAttribute('title', 'Xem bài viết');
  });

  it('bấm vào tiêu đề lẫn icon con mắt đều mở modal tại chỗ không chứa link công khai hay trang duyệt', async () => {
    vi.mocked(BlogApiService.getForEdit).mockResolvedValue({
      ...PUBLISHED_POST,
      contentBlocks: [
        {
          id: 'blk-1',
          type: 'PARAGRAPH',
          text: 'Nội dung chi tiết trận Bạch Đằng năm 938.',
        },
      ],
    });

    render(<BlogManagementView />);
    const titleBtn = await screen.findByRole('button', { name: PUBLISHED_POST.title });
    fireEvent.click(titleBtn);

    let dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    await waitFor(() => {
      expect(BlogApiService.getForEdit).toHaveBeenCalledWith(PUBLISHED_POST.id);
    });
    expect(await screen.findByText(/Nội dung chi tiết trận Bạch Đằng năm 938/i)).toBeInTheDocument();
    expect(within(dialog).queryByText('Mở trang công khai')).toBeNull();
    expect(within(dialog).queryByText('Đi tới trang duyệt')).toBeNull();
    expectNoExternalBlogLinks(dialog);

    fireEvent.click(screen.getByRole('button', { name: 'Đóng khung xem trước' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: `Xem bài viết ${PUBLISHED_POST.title}` }));
    dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expectNoExternalBlogLinks(dialog);
  });

  it('tận dụng contentBlocks sẵn có và không hiện lỗi đỏ nếu getForEdit thất bại', async () => {
    vi.mocked(BlogApiService.getForEdit).mockRejectedValueOnce(new Error('Network fail'));

    render(<BlogManagementView />);
    const titleBtn = await screen.findByRole('button', { name: PUBLISHED_POST_WITH_BLOCKS.title });
    fireEvent.click(titleBtn);

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(/Nội dung sẵn có về quy hoạch kinh thành Huế/i),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(BlogApiService.getForEdit).toHaveBeenCalledWith(PUBLISHED_POST_WITH_BLOCKS.id);
    });
    expect(within(dialog).queryByRole('alert')).toBeNull();
  });

  it('lọc theo từ khóa (debounce 300ms), bật chỉ bài nổi bật và reset khi chuyển sang tab Đã gỡ', async () => {
    vi.useFakeTimers();
    render(<BlogManagementView />);

    await act(async () => {
      await Promise.resolve();
    });

    fireEvent.change(screen.getByLabelText('Tìm kiếm bài Blog'), {
      target: { value: 'Bạch Đằng' },
    });

    await act(async () => {
      vi.advanceTimersByTime(300);
      await Promise.resolve();
    });

    expect(BlogApiService.listForManagement).toHaveBeenLastCalledWith({
      postType: 'LONG_FORM',
      page: 1,
      limit: 12,
      status: ContentStatus.PUBLISHED,
      search: 'Bạch Đằng',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Chỉ bài nổi bật' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(BlogApiService.listForManagement).toHaveBeenLastCalledWith({
      postType: 'LONG_FORM',
      page: 1,
      limit: 12,
      status: ContentStatus.PUBLISHED,
      search: 'Bạch Đằng',
      featuredOnly: true,
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Đã gỡ' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByRole('button', { name: 'Chỉ bài nổi bật' })).toBeNull();
    expect(BlogApiService.listForManagement).toHaveBeenLastCalledWith({
      postType: 'LONG_FORM',
      page: 1,
      limit: 12,
      status: ContentStatus.ARCHIVED,
      search: 'Bạch Đằng',
    });
  });

  it('bật/tắt ghim nổi bật qua BlogApiService.update', async () => {
    vi.mocked(BlogApiService.update).mockResolvedValue({
      ...PUBLISHED_POST,
      isFeatured: true,
    });

    render(<BlogManagementView />);
    const toggleBtn = await screen.findByRole('button', {
      name: `Đánh dấu nổi bật bài ${PUBLISHED_POST.title}`,
    });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggleBtn);

    await waitFor(() => {
      expect(BlogApiService.update).toHaveBeenCalledWith(PUBLISHED_POST.id, {
        isFeatured: true,
      });
    });

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: `Bỏ nổi bật bài ${PUBLISHED_POST.title}`,
        }),
      ).toHaveAttribute('aria-pressed', 'true');
    });
  });

  it('gỡ mềm bài người khác với lý do bắt buộc qua BlogDeleteReasonModal', async () => {
    vi.mocked(BlogApiService.remove).mockResolvedValue(undefined);

    render(<BlogManagementView />);
    const removeBtn = await screen.findByRole('button', {
      name: `Gỡ bài ${PUBLISHED_POST.title}`,
    });
    fireEvent.click(removeBtn);

    expect(screen.getByRole('heading', { name: 'Gỡ bài viết' })).toBeInTheDocument();
    const confirmRemoveBtn = screen.getByRole('button', { name: 'Xác nhận gỡ bài' });
    expect(confirmRemoveBtn).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Lý do gỡ bài/i), {
      target: { value: 'Vi phạm quy định trích dẫn' },
    });
    expect(confirmRemoveBtn).toBeEnabled();
    fireEvent.click(confirmRemoveBtn);

    await waitFor(() => {
      expect(BlogApiService.remove).toHaveBeenCalledWith(
        PUBLISHED_POST.id,
        'Vi phạm quy định trích dẫn',
      );
    });
  });

  it('tab Đã gỡ hiển thị lý do gỡ trên dòng và modal, cho phép Xuất bản lại và Xóa hẳn không cần lý do', async () => {
    vi.mocked(BlogApiService.listForManagement)
      .mockResolvedValueOnce({
        items: [PUBLISHED_POST],
        total: 1,
        page: 1,
        limit: 12,
        totalPages: 1,
      })
      .mockResolvedValue({
        items: [ARCHIVED_POST],
        total: 1,
        page: 1,
        limit: 12,
        totalPages: 1,
      });
    vi.mocked(BlogApiService.getForEdit).mockResolvedValue(ARCHIVED_POST);
    vi.mocked(BlogApiService.update).mockResolvedValue({
      ...ARCHIVED_POST,
      status: ContentStatus.PUBLISHED,
    });
    vi.mocked(BlogApiService.remove).mockResolvedValue(undefined);

    render(<BlogManagementView />);
    await screen.findByRole('button', { name: PUBLISHED_POST.title });

    fireEvent.click(screen.getByRole('tab', { name: 'Đã gỡ' }));
    await waitFor(() => {
      expect(BlogApiService.listForManagement).toHaveBeenLastCalledWith({
        postType: 'LONG_FORM',
        page: 1,
        limit: 12,
        status: ContentStatus.ARCHIVED,
      });
    });

    expect(await screen.findByText('Lý do gỡ: Nội dung trùng lặp')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `Gỡ bài ${ARCHIVED_POST.title}` })).toBeNull();

    // Xem modal hiện lý do gỡ bài
    fireEvent.click(screen.getByRole('button', { name: `Xem bài viết ${ARCHIVED_POST.title}` }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Lý do gỡ bài:/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Nội dung trùng lặp/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Đóng khung xem trước' }));

    // Nút Xuất bản lại gọi BlogApiService.update với status PUBLISHED
    const republishBtn = screen.getByRole('button', { name: `Xuất bản lại ${ARCHIVED_POST.title}` });
    fireEvent.click(republishBtn);
    await waitFor(() => {
      expect(BlogApiService.update).toHaveBeenCalledWith(ARCHIVED_POST.id, {
        status: ContentStatus.PUBLISHED,
      });
    });

    // Nút Xóa hẳn không bắt nhập lý do
    fireEvent.click(screen.getByRole('button', { name: `Xóa ${ARCHIVED_POST.title}` }));
    expect(screen.queryByLabelText(/Lý do gỡ bài/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Xóa bài Blog' }));
    await waitFor(() => {
      expect(BlogApiService.remove).toHaveBeenCalledWith(ARCHIVED_POST.id, undefined);
    });
  });

  it('xóa bài của chính mình không bắt buộc nhập lý do', async () => {
    const ownPost: BlogPostItem = {
      ...PUBLISHED_POST,
      id: 'post-own',
      title: 'Bài viết của tôi',
      author: { id: 'admin-1', username: 'admin1', displayName: 'Quản trị' },
    };
    vi.mocked(BlogApiService.listForManagement).mockResolvedValueOnce({
      items: [ownPost],
      total: 1,
      page: 1,
      limit: 12,
      totalPages: 1,
    });
    vi.mocked(BlogApiService.remove).mockResolvedValue(undefined);

    render(<BlogManagementView />);
    const deleteBtn = await screen.findByRole('button', {
      name: `Xóa ${ownPost.title}`,
    });
    fireEvent.click(deleteBtn);
    expect(screen.queryByLabelText(/Lý do gỡ bài/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Xóa bài Blog' }));

    await waitFor(() => {
      expect(BlogApiService.remove).toHaveBeenCalledWith(ownPost.id, undefined);
    });
  });

  it('chuyển trang server-side và hiển thị lỗi khi tải thất bại', async () => {
    vi.mocked(BlogApiService.listForManagement).mockResolvedValueOnce({
      items: [PUBLISHED_POST],
      total: 24,
      page: 1,
      limit: 12,
      totalPages: 2,
    });

    render(<BlogManagementView />);
    const page2Btn = await screen.findByRole('button', { name: '2' });
    fireEvent.click(page2Btn);

    await waitFor(() => {
      expect(BlogApiService.listForManagement).toHaveBeenLastCalledWith({
        postType: 'LONG_FORM',
        page: 2,
        limit: 12,
        status: ContentStatus.PUBLISHED,
      });
    });

    vi.mocked(BlogApiService.listForManagement).mockRejectedValueOnce(
      new Error('Server unavailable'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
