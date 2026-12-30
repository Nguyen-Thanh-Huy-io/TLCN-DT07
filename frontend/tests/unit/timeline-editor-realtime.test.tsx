import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TimelineEditor } from '@/features/timelines/components/TimelineEditor';

let mockSessionUser = { id: 'admin-1', username: 'admin', role: 'ADMIN' };

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/timelines/create',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockSessionUser,
}));

vi.mock('@/features/topics/components/TopicEditor', () => ({
  TopicPicker: () => <div data-testid="topic-picker" />,
}));

vi.mock('@/features/topics/components/TopicCoverImagePicker', () => ({
  TopicCoverImagePicker: () => <div data-testid="cover-picker" />,
}));

describe('TimelineEditor realtime validation UI', () => {
  beforeEach(() => {
    mockSessionUser = { id: 'admin-1', username: 'admin', role: 'ADMIN' };
  });

  it('không hiện lỗi tiêu đề hay chú thích chủ đề dài ngay khi vừa mở form trống', () => {
    render(<TimelineEditor />);

    const titleInput = screen.getByPlaceholderText(
      'Nhà Trần và ba lần kháng chiến chống Nguyên Mông',
    );
    expect(titleInput).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Dòng thời gian cần có tiêu đề.')).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Có thể để trống khi lưu nháp/i),
    ).not.toBeInTheDocument();

    fireEvent.blur(titleInput);
    expect(screen.getByText('Dòng thời gian cần có tiêu đề.')).toBeInTheDocument();
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('hiện hộp lỗi đỏ và badge lỗi ngay khi nhập 1 TCN -> 5 TCN mà không cần bấm Lưu', () => {
    render(<TimelineEditor />);

    fireEvent.click(screen.getByRole('button', { name: /Thêm mốc/i }));
    fireEvent.change(screen.getByPlaceholderText('Tiêu đề mốc *'), {
      target: { value: 'Mốc 1' },
    });

    const numberInputs = screen.getAllByRole('spinbutton');
    const yearInput = numberInputs[0];
    const endYearInput = numberInputs[3];
    const tcnCheckboxes = screen.getAllByRole('checkbox', { name: /TCN/i });

    fireEvent.change(yearInput, { target: { value: '1' } });
    fireEvent.click(tcnCheckboxes[0]);

    fireEvent.change(endYearInput, { target: { value: '5' } });
    fireEvent.click(tcnCheckboxes[1]);

    expect(
      screen.getAllByText('Năm kết thúc (5 TCN) không được nhỏ hơn năm bắt đầu (1 TCN).')
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/1 lỗi cần sửa/i)).toBeInTheDocument();
  });

  it('hiện hộp cảnh báo vàng ngay khi Mốc 1 (1–9) giao nhau với Mốc 2 (3–10) và không có lỗi đỏ chặn lưu', () => {
    render(<TimelineEditor />);

    fireEvent.click(screen.getByRole('button', { name: /Thêm mốc/i }));
    fireEvent.click(screen.getByRole('button', { name: /Thêm mốc/i }));

    const titleInputs = screen.getAllByPlaceholderText('Tiêu đề mốc *');
    fireEvent.change(titleInputs[0], { target: { value: 'Mốc 1' } });
    fireEvent.change(titleInputs[1], { target: { value: 'Mốc 2' } });

    const numberInputs = screen.getAllByRole('spinbutton');
    // Mốc 1: year=0, month=1, day=2, endYear=3
    fireEvent.change(numberInputs[0], { target: { value: '1' } });
    fireEvent.change(numberInputs[3], { target: { value: '9' } });
    // Mốc 2: year=4, month=5, day=6, endYear=7
    fireEvent.change(numberInputs[4], { target: { value: '3' } });
    fireEvent.change(numberInputs[7], { target: { value: '10' } });

    expect(screen.getByText(/Khoảng thời gian giao nhau với Mốc #2/i)).toBeInTheDocument();
    expect(screen.getByText(/Khoảng thời gian giao nhau với Mốc #1/i)).toBeInTheDocument();
    expect(screen.queryByText(/lỗi cần sửa/i)).not.toBeInTheDocument();
  });

  it('hiện lưu ý vàng khi 2 mốc trùng cùng năm đơn 1945 và vẫn không chặn lưu', () => {
    render(<TimelineEditor />);

    fireEvent.click(screen.getByRole('button', { name: /Thêm mốc/i }));
    fireEvent.click(screen.getByRole('button', { name: /Thêm mốc/i }));

    const titleInputs = screen.getAllByPlaceholderText('Tiêu đề mốc *');
    fireEvent.change(titleInputs[0], { target: { value: 'Mốc A' } });
    fireEvent.change(titleInputs[1], { target: { value: 'Mốc B' } });

    const numberInputs = screen.getAllByRole('spinbutton');
    fireEvent.change(numberInputs[0], { target: { value: '1945' } });
    fireEvent.change(numberInputs[4], { target: { value: '1945' } });

    expect(screen.getByText(/Cùng mốc năm \(1945\) với Mốc #2/i)).toBeInTheDocument();
    expect(screen.getByText(/Cùng mốc năm \(1945\) với Mốc #1/i)).toBeInTheDocument();
    expect(screen.queryByText(/lỗi cần sửa/i)).not.toBeInTheDocument();
  });

  it('ADMIN thấy Lưu bản nháp + Xuất bản (bỏ Gửi duyệt), chặn Xuất bản khi mốc thiếu cả Năm và Nhãn niên đại', () => {
    render(<TimelineEditor />);

    expect(screen.getByRole('button', { name: /Lưu bản nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xuất bản/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Gửi duyệt/i })).not.toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText('Nhà Trần và ba lần kháng chiến chống Nguyên Mông'),
      { target: { value: 'Dòng thời gian thử nghiệm' } },
    );
    fireEvent.click(screen.getByRole('button', { name: /Thêm mốc/i }));
    fireEvent.change(screen.getByPlaceholderText('Tiêu đề mốc *'), {
      target: { value: 'Mốc chưa có ngày' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Xuất bản/i }));

    expect(
      screen.getAllByText('Mốc cần có ít nhất Năm hoặc Nhãn niên đại trước khi gửi duyệt.')
        .length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/1 lỗi cần sửa/i)).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('trống = ghép từ số'), {
      target: { value: 'Thế kỷ X' },
    });

    expect(
      screen.queryByText('Mốc cần có ít nhất Năm hoặc Nhãn niên đại trước khi gửi duyệt.'),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/lỗi cần sửa/i)).not.toBeInTheDocument();
  });

  it('EDITOR (MODERATOR) thấy Lưu bản nháp + Gửi duyệt và không thấy Xuất bản', () => {
    mockSessionUser = { id: 'editor-1', username: 'editor', role: 'MODERATOR' };
    render(<TimelineEditor />);

    expect(screen.getByRole('button', { name: /Lưu bản nháp/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi duyệt/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Xuất bản/i })).not.toBeInTheDocument();
  });
});
