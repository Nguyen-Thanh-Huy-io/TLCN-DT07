import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ReviewQueueGroupedView,
  formatQueueSubmittedTime,
  waitingLabel,
} from '@/features/review/components/ReviewQueueGroupedView';
import { ReviewQueueType, type ReviewQueueItem } from '@/services/entities/dashboard.service';

const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * DAY_MS - 60_000).toISOString();
}

describe('ReviewQueueGroupedView', () => {
  it('nhóm theo submitterId (hoặc submitterName nếu thiếu), sắp nhóm chờ lâu nhất lên đầu và tô đỏ quá hạn >= 3 ngày', () => {
    const items: ReviewQueueItem[] = [
      {
        id: 'a-new',
        type: ReviewQueueType.ARTICLE,
        title: 'Bài mới của Lan',
        submitterId: 'u-lan',
        submitterName: 'Lan',
        submittedAt: daysAgoIso(1),
      },
      {
        id: 'b-oldest',
        type: ReviewQueueType.LESSON,
        title: 'Bài học cũ của Minh',
        submitterId: 'u-minh',
        submitterName: 'Minh',
        submittedAt: daysAgoIso(5),
      },
      {
        id: 'b-newer',
        type: ReviewQueueType.TIMELINE,
        title: 'Dòng thời gian mới của Minh',
        submitterId: 'u-minh',
        submitterName: 'Minh',
        submittedAt: daysAgoIso(2),
      },
      {
        id: 'same-name-other-id',
        type: ReviewQueueType.BLOG,
        title: 'Blog của Minh khác',
        submitterId: 'u-minh-2',
        submitterName: 'Minh',
        submittedAt: daysAgoIso(0),
      },
      {
        id: 'no-id',
        type: ReviewQueueType.REVISION,
        title: 'Bản sửa không có submitterId',
        submitterId: null,
        submitterName: 'Ẩn danh',
        submittedAt: daysAgoIso(3),
      },
    ];

    const onOpen = vi.fn();
    render(<ReviewQueueGroupedView items={items} onOpen={onOpen} />);

    const headers = screen.getAllByRole('button', { expanded: true });
    expect(headers).toHaveLength(4);
    expect(headers[0]).toHaveTextContent('Minh');
    expect(headers[0]).toHaveTextContent('(2)');
    expect(headers[0]).not.toHaveTextContent('2 mục');
    expect(headers[0]).not.toHaveTextContent('Chờ lâu nhất');

    expect(headers[1]).toHaveTextContent('Ẩn danh');
    expect(headers[1]).toHaveTextContent('(1)');
    expect(headers[1]).not.toHaveTextContent('Chờ lâu nhất');

    expect(headers[2]).toHaveTextContent('Lan');
    expect(headers[2]).toHaveTextContent('(1)');
    expect(headers[2]).not.toHaveTextContent('Chờ lâu nhất');

    expect(headers[3]).toHaveTextContent('Minh');
    expect(headers[3]).toHaveTextContent('(1)');

    // Trong nhóm Minh (u-minh), mục cũ nhất (5 ngày) đứng trước mục 2 ngày, định dạng sạch không '/' và tô đỏ quá hạn
    const minhSection = headers[0].closest('section');
    expect(minhSection).not.toBeNull();
    const listItems = within(minhSection!).getAllByRole('listitem');
    expect(listItems[0]).toHaveTextContent('Bài học cũ của Minh');
    expect(listItems[0]).toHaveTextContent('Bài học');
    expect(listItems[0]).toHaveTextContent('5 ngày');
    expect(listItems[0].textContent).not.toMatch(/\d+\/\d+/);
    expect(listItems[0].querySelector('.text-rose-700')).not.toBeNull();
    expect(listItems[1]).toHaveTextContent('Dòng thời gian mới của Minh');
    expect(listItems[1]).toHaveTextContent('Dòng thời gian');
    expect(listItems[1].querySelector('.text-rose-700')).toBeNull();

    // "Xem & duyệt" là Link tới trang duyệt riêng /review/lesson/b-oldest
    const reviewLink = within(listItems[0]).getByRole('link', { name: 'Xem & duyệt' });
    expect(reviewLink).toHaveAttribute('href', '/review/lesson/b-oldest');

    // Khi thu gọn nhóm, header mới hiện "Chờ lâu nhất" và tô đỏ nhóm quá hạn >= 3 ngày
    fireEvent.click(headers[0]);
    expect(headers[0]).toHaveTextContent('Chờ lâu nhất: 5 ngày');
    expect(headers[0].querySelector('.text-rose-700')).not.toBeNull();
    fireEvent.click(headers[1]);
    expect(headers[1]).toHaveTextContent('Chờ lâu nhất: 3 ngày');
    expect(headers[1].querySelector('.text-rose-700')).not.toBeNull();
    fireEvent.click(headers[2]);
    expect(headers[2]).toHaveTextContent('Chờ lâu nhất: Hôm qua');
    expect(headers[2].querySelector('.text-rose-700')).toBeNull();
  });

  it('mặc định mở tất cả và cho phép bấm header để thu gọn/mở rộng', () => {
    const items: ReviewQueueItem[] = [
      {
        id: '1',
        type: ReviewQueueType.ARTICLE,
        title: 'Trận Bạch Đằng',
        submitterId: 'u-1',
        submitterName: 'Nguyễn A',
        submittedAt: daysAgoIso(1),
      },
    ];

    render(<ReviewQueueGroupedView items={items} onOpen={vi.fn()} />);

    const header = screen.getByRole('button', { name: /Nguyễn A/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Trận Bạch Đằng')).toBeInTheDocument();

    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Trận Bạch Đằng')).not.toBeInTheDocument();

    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Trận Bạch Đằng')).toBeInTheDocument();
  });

  it('hiển thị trạng thái trống khi không có mục nào chờ duyệt', () => {
    render(<ReviewQueueGroupedView items={[]} onOpen={vi.fn()} />);
    expect(screen.getByText('Không còn việc nào chờ duyệt.')).toBeInTheDocument();
  });

  it('so sánh theo ngày lịch địa phương: 20:09 hôm qua xem lúc 05:53 sáng nay ra Hôm qua', () => {
    const yesterdayNight = new Date(2026, 11, 29, 20, 9, 0).toISOString();
    const thisMorning = new Date(2026, 11, 30, 5, 53, 0).getTime();

    expect(waitingLabel(yesterdayNight, thisMorning)).toEqual({
      text: 'Hôm qua',
      overdue: false,
    });
    expect(formatQueueSubmittedTime(yesterdayNight, thisMorning)).toEqual({
      text: '20:09 · Hôm qua',
      overdue: false,
    });

    const threeDaysAgo = new Date(2026, 11, 27, 8, 15, 0).toISOString();
    expect(formatQueueSubmittedTime(threeDaysAgo, thisMorning)).toEqual({
      text: '08:15 · 27 thg 12 (3 ngày)',
      overdue: true,
    });
  });
});
