import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TimelineEditor } from '@/features/timelines/components/TimelineEditor';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/timelines/create',
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => ({ id: 'admin-1', username: 'admin', role: 'ADMIN' }),
}));

vi.mock('@/features/topics/components/TopicEditor', () => ({
  TopicPicker: () => <div data-testid="topic-picker" />,
}));

vi.mock('@/features/topics/components/TopicCoverImagePicker', () => ({
  TopicCoverImagePicker: () => <div data-testid="cover-picker" />,
}));

describe('TimelineEditor realtime validation UI', () => {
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
});
