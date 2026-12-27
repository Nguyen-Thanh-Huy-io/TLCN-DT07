'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { EmailOtpVerifyPanel } from '@/components/auth/EmailOtpVerifyPanel';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { APP_ROUTES } from '@/constants/routes';
import { PublicAuthService } from '@/services/auth/public-auth.service';

export enum AuthFormVariant {
  PAGE = 'PAGE',
  MODAL = 'MODAL',
}

function isEmailVerificationRequiredError(message?: string | null): boolean {
  if (!message) return false;
  return /verify your email|xác minh.*email/i.test(message);
}

interface LoginFormPanelProps {
  redirectTo: string;
  variant?: AuthFormVariant;
  onSuccess?: () => void;
  onSwitchToRegister?: () => void;
  onNavigateAway?: () => void;
}

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-[#d7c5a1] bg-white px-3.5 text-sm text-[#302622] outline-none placeholder:text-[#9a8d7e] focus:ring-2 focus:ring-[#6e181b]/30';

export function LoginFormPanel({
  redirectTo,
  variant = AuthFormVariant.PAGE,
  onSuccess,
  onSwitchToRegister,
  onNavigateAway,
}: LoginFormPanelProps) {
  const router = useRouter();
  const isModal = variant === AuthFormVariant.MODAL;
  const emailId = isModal ? 'modal-login-email' : 'email';
  const passwordId = isModal ? 'modal-login-password' : 'password';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [needsEmailVerify, setNeedsEmailVerify] = useState(false);
  const [showOtpPanel, setShowOtpPanel] = useState(false);
  const [sendingVerifyOtp, setSendingVerifyOtp] = useState(false);

  const finishLoginSuccess = () => {
    if (isModal) {
      onSuccess?.();
      router.refresh();
      return;
    }

    router.push(redirectTo);
    router.refresh();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    if (!email.trim()) {
      setError('Vui lòng nhập địa chỉ email của bạn.');
      return;
    }
    if (!password) {
      setError('Vui lòng nhập mật khẩu đăng nhập.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfo(null);
    setNeedsEmailVerify(false);
    const result = await PublicAuthService.login(email.trim(), password);
    setLoading(false);

    if (!result.success) {
      const message = result.message || 'Đăng nhập thất bại. Vui lòng thử lại.';
      setError(message);
      if (isEmailVerificationRequiredError(message)) {
        setNeedsEmailVerify(true);
      }
      return;
    }

    finishLoginSuccess();
  };

  const handleStartEmailVerify = async () => {
    if (sendingVerifyOtp || !email.trim()) return;
    setSendingVerifyOtp(true);
    setError(null);
    const res = await PublicAuthService.resendVerificationEmail(email.trim());
    setSendingVerifyOtp(false);

    if (!res.success) {
      setError(res.message || 'Không thể gửi mã OTP xác minh lúc này. Vui lòng thử lại.');
      return;
    }

    setShowOtpPanel(true);
  };

  const handleVerifiedThenLogin = async () => {
    setNeedsEmailVerify(false);
    if (!email.trim() || !password) {
      setShowOtpPanel(false);
      setInfo('Xác minh email thành công! Bạn có thể đăng nhập ngay.');
      return;
    }

    const result = await PublicAuthService.login(email.trim(), password);
    if (!result.success) {
      setShowOtpPanel(false);
      setError(result.message || 'Đã xác minh email nhưng chưa thể đăng nhập tự động. Vui lòng thử lại.');
      return;
    }

    finishLoginSuccess();
  };

  const forgotPasswordHref = email.trim()
    ? `${APP_ROUTES.FORGOT_PASSWORD}?email=${encodeURIComponent(email.trim())}`
    : APP_ROUTES.FORGOT_PASSWORD;

  if (showOtpPanel) {
    return (
      <>
        {!isModal && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7a1d1f]">
            HISGO
          </p>
        )}
        <h1
          className={`${
            isModal ? 'text-2xl' : 'mt-2 text-3xl'
          } font-[family-name:var(--font-heading)] font-bold text-[#172b46]`}
        >
          Xác minh email
        </h1>
        <EmailOtpVerifyPanel
          email={email.trim()}
          submitLabel="Xác minh & Đăng nhập"
          skipLabel="← Quay lại đăng nhập"
          verifiedDescription="Đang đăng nhập vào hệ thống..."
          onVerified={handleVerifiedThenLogin}
          onSkip={() => {
            setShowOtpPanel(false);
          }}
        />
      </>
    );
  }

  return (
    <>
      {!isModal && (
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7a1d1f]">
          HISGO
        </p>
      )}
      <h1
        className={`${
          isModal ? 'text-2xl' : 'mt-2 text-3xl'
        } font-[family-name:var(--font-heading)] font-bold text-[#172b46]`}
      >
        Đăng nhập
      </h1>
      <p className="mt-1.5 text-sm text-[#504640]">
        Đăng nhập để tiếp tục hành trình khám phá lịch sử Việt Nam và thế giới.
      </p>

      <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor={emailId} className="mb-1.5 block text-xs font-semibold text-[#302622]">
            Email
          </label>
          <input
            id={emailId}
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ban@email.com"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label htmlFor={passwordId} className="block text-xs font-semibold text-[#302622]">
              Mật khẩu
            </label>
            <Link
              href={forgotPasswordHref}
              onClick={onNavigateAway}
              className="text-xs font-semibold text-[#6e181b] hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative">
            <input
              id={passwordId}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 w-full rounded-lg border border-[#d7c5a1] bg-white pl-3.5 pr-10 text-sm text-[#302622] outline-none placeholder:text-[#9a8d7e] focus:ring-2 focus:ring-[#6e181b]/30"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#776b61] hover:text-[#302622] cursor-pointer"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {info && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            {info}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="space-y-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            <p>{error}</p>
            {needsEmailVerify && (
              <button
                type="button"
                disabled={sendingVerifyOtp}
                onClick={() => void handleStartEmailVerify()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#6e181b] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#501013] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <ShieldCheck size={14} />
                <span>
                  {sendingVerifyOtp
                    ? 'Đang gửi mã OTP...'
                    : 'Gửi mã OTP & Xác minh email ngay'}
                </span>
              </button>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-[#6e181b] text-sm font-semibold text-white transition hover:bg-[#501013] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>

      <GoogleAuthButton
        mode="login"
        redirectTo={redirectTo}
        disabled={loading}
        onError={setError}
      />

      <p className="mt-5 text-center text-xs text-[#776b61]">
        Chưa có tài khoản?{' '}
        {isModal && onSwitchToRegister ? (
          <button
            type="button"
            onClick={onSwitchToRegister}
            className="font-semibold text-[#6e181b] hover:underline cursor-pointer"
          >
            Đăng ký miễn phí
          </button>
        ) : (
          <Link
            href={`/dang-ky?redirect=${encodeURIComponent(redirectTo)}`}
            className="font-semibold text-[#6e181b] hover:underline"
          >
            Đăng ký miễn phí
          </Link>
        )}
      </p>

      {!isModal && (
        <p className="mt-2 text-center text-xs text-[#776b61]">
          <Link href="/" className="font-semibold text-[#6e181b] hover:underline">
            ← Quay về trang chủ
          </Link>
        </p>
      )}
    </>
  );
}
