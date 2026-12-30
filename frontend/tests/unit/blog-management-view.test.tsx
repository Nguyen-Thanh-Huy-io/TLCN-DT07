import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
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

const PENDING_POST: BlogPostItem = {
  id: 'post-2',
  title: 'Kiến trúc kinh thành Huế',
  slug: 'kien-truc-kinh-thanh-hue',
  excerpt: 'Phân tích tổng thể quy hoạch cung đình.',
  coverImageUrl: null,
  contentBlocks: [],
  postType: 'LONG_FORM',
  status: ContentStatus.PENDING_REVIEW,
  isFeatured: true,
  publishedAt: null,
  createdAt: '2026-03-02T00:00:00.000Z',
  updatedAt: '2026-03-06T00:00:00.000Z',
  author: {
    id: 'user-2',
    username: 'historian2',
    displayName: null,
  },
};

describe('BlogManagementView', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    vi.mocked(BlogApiService.listForManagement).mockResolvedValue({
      items: [PUBLISHED_POST, PENDING_POST],
      total: 2,
      page: 1,
      limit: 12,
      totalPages: 1,
    });
  });

  it('tải danh sách Blog, hiển thị 4 cột gọn không còn nút Duyệt/Từ chối inline và trỏ đúng Link xem/duyệt', async () => {
    render(<BlogManagementView />);

    await waitFor(() => {
      expect(BlogApiService.listForManagement).toHaveBeenCalledWith({
        postType: 'LONG_FORM',
        page: 1,
        limit: 12,
      });
    });

    const publishedLink = await screen.findByRole('link', {
      name: PUBLISHED_POST.title,
    });
    expect(publishedLink).toHaveAttribute('href', `/blog/${PUBLISHED_POST.slug}`);
    expect(screen.getByText('Nguyễn Minh')).toBeInTheDocument();
    expect(screen.getByText('historian2')).toBeInTheDocument();

    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      'Bài Blog',
      'Tác giả',
      'Trạng thái',
      'Thao tác',
    ]);
    expect(screen.queryByText(`/${PUBLISHED_POST.slug}`)).toBeNull();
    expect(screen.queryByText(/Tổng:/i)).toBeNull();

    const publishedStarBtn = screen.getByRole('button', {
      name: `Đánh dấu nổi bật bài ${PUBLISHED_POST.title}`,
    });
    const publishedPreviewLink = screen.getByRole('link', {
      name: `Xem trước ${PUBLISHED_POST.title}`,
    });
    expect(publishedPreviewLink).toHaveAttribute('href', `/blog/preview/${PUBLISHED_POST.id}`);
    expect(
      publishedStarBtn.compareDocumentPosition(publishedPreviewLink) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: new RegExp(`nổi bật bài ${PENDING_POST.title}`, 'i') }),
    ).toBeNull();

    // Không còn nút chữ Duyệt / Từ chối inline trên bảng /blogs
    expect(screen.queryByRole('button', { name: 'Duyệt' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Từ chối' })).toBeNull();

    // Tiêu đề & icon mắt của bài chờ duyệt trỏ thẳng sang trang duyệt riêng /review/blog/<id>
    expect(screen.getByRole('link', { name: PENDING_POST.title })).toHaveAttribute(
      'href',
      `/review/blog/${PENDING_POST.id}`,
    );
    expect(screen.getByRole('link', { name: `Xem và duyệt ${PENDING_POST.title}` })).toHaveAttribute(
      'href',
      `/review/blog/${PENDING_POST.id}`,
    );
  });

  it('lọc theo từ khóa (debounce 300ms), trạng thái và chỉ bài nổi bật', async () => {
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
      search: 'Bạch Đằng',
    });

    fireEvent.change(screen.getByLabelText('Lọc theo trạng thái'), {
      target: { value: ContentStatus.PENDING_REVIEW },
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(BlogApiService.listForManagement).toHaveBeenLastCalledWith({
      postType: 'LONG_FORM',
      page: 1,
      limit: 12,
      search: 'Bạch Đằng',
      status: ContentStatus.PENDING_REVIEW,
    });

    fireEvent.click(screen.getByRole('button', { name: 'Chỉ bài nổi bật' }));
    await act(async () => {
      await Promise.resolve();
    });
    expect(BlogApiService.listForManagement).toHaveBeenLastCalledWith({
      postType: 'LONG_FORM',
      page: 1,
      limit: 12,
      search: 'Bạch Đằng',
      status: ContentStatus.PENDING_REVIEW,
      featuredOnly: true,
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

  it('lọc trạng thái Đã gỡ và hiện nút Xóa hẳn không bắt lý do cho bài ARCHIVED', async () => {
    const archivedPost: BlogPostItem = {
      ...PUBLISHED_POST,
      id: 'post-archived',
      title: 'Bài đã bị gỡ',
      status: ContentStatus.ARCHIVED,
      rejectionReason: 'Nội dung trùng lặp',
    };
    vi.mocked(BlogApiService.listForManagement)
      .mockResolvedValueOnce({
        items: [PUBLISHED_POST],
        total: 1,
        page: 1,
        limit: 12,
        totalPages: 1,
      })
      .mockResolvedValueOnce({
        items: [archivedPost],
        total: 1,
        page: 1,
        limit: 12,
        totalPages: 1,
      });
    vi.mocked(BlogApiService.remove).mockResolvedValue(undefined);

    render(<BlogManagementView />);
    const statusSelect = await screen.findByLabelText('Lọc theo trạng thái');
    expect(screen.getByRole('option', { name: 'Đã gỡ' })).toBeInTheDocument();

    fireEvent.change(statusSelect, { target: { value: ContentStatus.ARCHIVED } });
    await waitFor(() => {
      expect(BlogApiService.listForManagement).toHaveBeenLastCalledWith({
        postType: 'LONG_FORM',
        page: 1,
        limit: 12,
        status: ContentStatus.ARCHIVED,
      });
    });

    expect(await screen.findByText('Đã gỡ', { selector: 'span' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: `Gỡ bài ${archivedPost.title}` }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: `Xóa ${archivedPost.title}` }),
    );
    expect(screen.queryByLabelText(/Lý do gỡ bài/i)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Xóa bài Blog' }));

    await waitFor(() => {
      expect(BlogApiService.remove).toHaveBeenCalledWith(archivedPost.id, undefined);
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
      });
    });

    vi.mocked(BlogApiService.listForManagement).mockRejectedValueOnce(
      new Error('Server unavailable'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
