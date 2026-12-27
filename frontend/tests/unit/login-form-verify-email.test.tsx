import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LoginFormPanel } from '@/components/auth/LoginFormPanel';
import { PublicAuthService } from '@/services/auth/public-auth.service';

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

vi.mock('@/components/auth/GoogleAuthButton', () => ({
  GoogleAuthButton: () => <div data-testid="google-btn" />,
}));

describe('LoginFormPanel — Email verification OTP recovery flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows OTP verify button when login fails with unverified email and switches to EmailOtpVerifyPanel', async () => {
    vi.spyOn(PublicAuthService, 'login').mockResolvedValue({
      success: false,
      message: 'Vui lòng xác minh địa chỉ email trước khi đăng nhập.',
    });
    const resendSpy = vi
      .spyOn(PublicAuthService, 'resendVerificationEmail')
      .mockResolvedValue({ success: true, message: 'OK' });

    render(<LoginFormPanel redirectTo="/tai-khoan" />);

    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'mod@hisgo.io.vn' },
    });
    fireEvent.change(screen.getByLabelText('Mật khẩu'), {
      target: { value: 'Secret@123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    const verifyButton = await screen.findByRole('button', {
      name: /Gửi mã OTP & Xác minh email ngay/i,
    });
    expect(verifyButton).toBeTruthy();

    fireEvent.click(verifyButton);

    await waitFor(() => {
      expect(resendSpy).toHaveBeenCalledWith('mod@hisgo.io.vn');
    });
    expect(await screen.findByText(/Mã OTP xác minh email/i)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /Xác minh & Đăng nhập/i }),
    ).toBeTruthy();
  });
});
