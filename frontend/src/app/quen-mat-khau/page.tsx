'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { OtpCodeInput } from '@/components/auth/OtpCodeInput';
import { APP_ROUTES } from '@/constants/routes';
import { PublicAuthService } from '@/services/auth/public-auth.service';

const PASSWORD_RULE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
const RESEND_COOLDOWN_SECONDS = 60;
const OTP_REQUIRED_LENGTH = 6;

enum ResetStep {
  REQUEST_EMAIL = 'REQUEST_EMAIL',
  VERIFY_OTP = 'VERIFY_OTP',
  NEW_PASSWORD = 'NEW_PASSWORD',
  DONE = 'DONE',
}

const STEP_ITEMS = [
  { key: ResetStep.REQUEST_EMAIL, label: '1. Email' },
  { key: ResetStep.VERIFY_OTP, label: '2. Mã OTP' },
  { key: ResetStep.NEW_PASSWORD, label: '3. Mật khẩu mới' },
] as const;

const INPUT_CLASS =
  'h-11 w-full rounded-lg border border-[#d7c5a1] bg-white px-3.5 text-sm text-[#302622] outline-none placeholder:text-[#9a8d7e] focus:ring-2 focus:ring-[#6e181b]/30';

function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get('email')?.trim() ?? '';

  const [step, setStep] = useState<ResetStep>(ResetStep.REQUEST_EMAIL);
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleRequestOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfo(null);
    const res = await PublicAuthService.requestPasswordReset(cleanEmail);
    setLoading(false);

    if (!res.success) {
      setError(res.message || 'Không thể gửi mã OTP. Vui lòng thử lại.');
      return;
    }

    setInfo(
      res.message ||
        'Mã OTP 6 ký tự đã được gửi tới hộp thư của bạn. Vui lòng kiểm tra cả thư mục Spam.',
    );
    setCooldown(RESEND_COOLDOWN_SECONDS);
    setStep(ResetStep.VERIFY_OTP);
  };

  const handleResendOtp = async () => {
    if (loading || cooldown > 0) return;
    setLoading(true);
    setError(null);
    const res = await PublicAuthService.requestPasswordReset(email.trim());
    setLoading(false);
    if (!res.success) {
      setError(res.message || 'Không thể gửi lại mã OTP lúc này.');
      return;
    }
    setOtp('');
    setInfo('Đã gửi lại mã OTP mới tới email của bạn.');
    setCooldown(RESEND_COOLDOWN_SECONDS);
  };

  const handleVerifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    if (otp.trim().length < OTP_REQUIRED_LENGTH) {
      setError('Vui lòng nhập đầy đủ mã OTP 6 ký tự.');
      return;
    }

    setLoading(true);
    setError(null);
    const res = await PublicAuthService.verifyPasswordResetOtp(
      email.trim(),
      otp.trim(),
    );
    setLoading(false);

    if (!res.success) {
      setError(res.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
      return;
    }

    setInfo(null);
    setStep(ResetStep.NEW_PASSWORD);
  };

  const handleResetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    if (!PASSWORD_RULE.test(newPassword)) {
      setError(
        'Mật khẩu mới cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.',
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu nhập lại không khớp.');
      return;
    }

    setLoading(true);
    setError(null);
    const res = await PublicAuthService.resetPassword(
      email.trim(),
      otp.trim(),
      newPassword,
    );
    setLoading(false);

    if (!res.success) {
      setError(res.message || 'Không thể đặt lại mật khẩu. Vui lòng thử lại.');
      return;
    }

    setStep(ResetStep.DONE);
  };

  const activeStepIndex = STEP_ITEMS.findIndex((s) => s.key === step);

  return (
    <div className="min-h-screen flex flex-col bg-[radial-gradient(circle_at_12%_5%,rgba(255,255,255,0.72),transparent_30%),linear-gradient(135deg,#f6f0e4_0%,#ece4d3_100%)]">
      <Header activeTab="account" />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-14 md:py-20">
        <div className="rounded-2xl border border-[#d7c5a1] bg-[rgba(250,246,238,0.95)] p-7 sm:p-8 shadow-[0_20px_60px_rgba(80,47,17,0.08)]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#7a1d1f]">
            HISGO · Khôi phục tài khoản
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-heading)] text-2xl sm:text-3xl font-bold text-[#172b46]">
            Quên mật khẩu
          </h1>

          {step !== ResetStep.DONE && (
            <div className="mt-4 grid grid-cols-3 gap-1.5" aria-label="Các bước đặt lại mật khẩu">
              {STEP_ITEMS.map((item, idx) => {
                const isDone = activeStepIndex > idx;
                const isCurrent = activeStepIndex === idx;
                return (
                  <div
                    key={item.key}
                    className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-bold transition ${
                      isCurrent
                        ? 'border-[#7A1F24] bg-[#7A1F24] text-white'
                        : isDone
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                          : 'border-[#E2D5B8] bg-white/70 text-[#7A6B57]'
                    }`}
                  >
                    {item.label}
                  </div>
                );
              })}
            </div>
          )}

          {step === ResetStep.REQUEST_EMAIL && (
            <form noValidate onSubmit={handleRequestOtp} className="mt-6 space-y-4">
              <p className="text-sm text-[#504640]">
                Nhập email đã đăng ký tài khoản HISGO. Chúng tôi sẽ gửi mã OTP 6 ký tự để xác minh.
              </p>
              <div>
                <label
                  htmlFor="forgot-email"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#302622]"
                >
                  <Mail size={13} className="text-[#7A1F24]" />
                  <span>Địa chỉ email</span>
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@email.com"
                  className={INPUT_CLASS}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-[#6e181b] text-sm font-semibold text-white transition hover:bg-[#501013] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Đang gửi mã OTP...' : 'Gửi mã OTP qua email'}
              </button>
            </form>
          )}

          {step === ResetStep.VERIFY_OTP && (
            <form noValidate onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
              <p className="text-sm text-[#504640]">
                Nhập mã OTP 6 ký tự đã gửi đến{' '}
                <strong className="text-[#2D1A10]">{email.trim()}</strong>.
              </p>

              {info && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  {info}
                </div>
              )}

              <div className="space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#302622]">
                  <ShieldCheck size={14} className="text-[#7A1F24]" />
                  <span>Mã xác thực OTP</span>
                </label>
                <OtpCodeInput value={otp} onChange={setOtp} disabled={loading} autoFocus />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || otp.trim().length < OTP_REQUIRED_LENGTH}
                className="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-[#6e181b] text-sm font-semibold text-white transition hover:bg-[#501013] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Đang xác thực mã OTP...' : 'Xác nhận mã OTP'}
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(ResetStep.REQUEST_EMAIL);
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-[#5A4A3E] hover:text-[#2D1A10] cursor-pointer"
                >
                  <ArrowLeft size={13} /> Đổi email khác
                </button>

                <button
                  type="button"
                  disabled={loading || cooldown > 0}
                  onClick={() => void handleResendOtp()}
                  className="inline-flex items-center gap-1 font-semibold text-[#7A1F24] hover:underline disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw size={12} />
                  {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : 'Gửi lại mã OTP'}
                </button>
              </div>
            </form>
          )}

          {step === ResetStep.NEW_PASSWORD && (
            <form noValidate onSubmit={handleResetPassword} className="mt-6 space-y-4">
              <p className="text-sm text-[#504640]">
                Mã OTP đã được xác thực. Hãy đặt mật khẩu mới cho tài khoản của bạn.
              </p>

              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#302622]"
                >
                  <KeyRound size={13} className="text-[#7A1F24]" />
                  <span>Mật khẩu mới</span>
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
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
                <p className="mt-1 text-[11px] text-[#5A4A3E]">
                  ≥ 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt (! @ # $ % &amp; *).
                </p>
              </div>

              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="mb-1.5 block text-xs font-semibold text-[#302622]"
                >
                  Nhập lại mật khẩu mới
                </label>
                <input
                  id="confirm-new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  className={INPUT_CLASS}
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-[#6e181b] text-sm font-semibold text-white transition hover:bg-[#501013] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Đang cập nhật mật khẩu...' : 'Cập nhật mật khẩu mới'}
              </button>
            </form>
          )}

          {step === ResetStep.DONE && (
            <div className="mt-6 space-y-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 size={30} />
              </div>
              <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[#172b46]">
                Đặt lại mật khẩu thành công!
              </h2>
              <p className="text-sm text-[#504640]">
                Mật khẩu tài khoản <strong>{email.trim()}</strong> đã được cập nhật. Bạn có thể đăng nhập ngay bây giờ.
              </p>
              <Link
                href={APP_ROUTES.LOGIN}
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#6e181b] text-sm font-semibold text-white transition hover:bg-[#501013]"
              >
                Đi tới trang đăng nhập
              </Link>
            </div>
          )}

          <p className="mt-6 text-center text-xs text-[#5A4A3E]">
            Nhớ lại mật khẩu rồi?{' '}
            <Link href={APP_ROUTES.LOGIN} className="font-semibold text-[#6e181b] hover:underline">
              Quay lại đăng nhập
            </Link>
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
