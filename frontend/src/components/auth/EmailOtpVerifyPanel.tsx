'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { OtpCodeInput } from './OtpCodeInput';
import { PublicAuthService } from '@/services/auth/public-auth.service';

const OTP_REQUIRED_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;

interface EmailOtpVerifyPanelProps {
  email: string;
  onVerified: () => void | Promise<void>;
  onSkip?: () => void | Promise<void>;
  busy?: boolean;
  initialCooldown?: number;
  submitLabel?: string;
  skipLabel?: string;
  verifiedDescription?: string;
}

/** Bước nhập mã OTP 6 ký tự xác minh email ngay sau khi đăng ký hoặc từ màn hình đăng nhập. */
export function EmailOtpVerifyPanel({
  email,
  onVerified,
  onSkip,
  busy = false,
  initialCooldown = RESEND_COOLDOWN_SECONDS,
  submitLabel = 'Xác minh & Bắt đầu học',
  skipLabel = 'Xác minh sau, vào học ngay',
  verifiedDescription = 'Đang đăng nhập và chuyển bạn vào trang học...',
}: EmailOtpVerifyPanelProps) {
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialCooldown);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || busy) return;
    if (otp.trim().length < OTP_REQUIRED_LENGTH) {
      setError('Vui lòng nhập đầy đủ mã OTP 6 ký tự.');
      return;
    }

    setLoading(true);
    setError(null);
    setInfo(null);
    const res = await PublicAuthService.verifyEmail(email.trim(), otp.trim());
    setLoading(false);

    if (!res.success) {
      setError(res.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
      return;
    }

    setVerified(true);
    await onVerified();
  };

  const handleResend = async () => {
    if (resending || cooldown > 0 || busy) return;
    setResending(true);
    setError(null);
    const res = await PublicAuthService.resendVerificationEmail(email.trim());
    setResending(false);

    if (!res.success) {
      setError(res.message || 'Không thể gửi lại mã OTP lúc này.');
      return;
    }

    setOtp('');
    setInfo('Đã gửi lại mã OTP xác minh mới tới hộp thư của bạn.');
    setCooldown(RESEND_COOLDOWN_SECONDS);
  };

  if (verified) {
    return (
      <div className="mt-6 space-y-3 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <CheckCircle2 size={28} />
        </div>
        <h2 className="font-[family-name:var(--font-heading)] text-xl font-bold text-[#172b46]">
          Xác minh email thành công!
        </h2>
        <p className="text-sm text-[#504640]">{verifiedDescription}</p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleVerify} className="mt-6 space-y-4">
      <p className="text-sm text-[#504640]">
        Chúng tôi đã gửi mã OTP 6 ký tự tới{' '}
        <strong className="text-[#2D1A10]">{email}</strong>. Vui lòng kiểm tra hộp thư (hoặc mục Spam) và nhập mã bên dưới.
      </p>

      <div className="space-y-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-[#302622]">
          <ShieldCheck size={14} className="text-[#7A1F24]" />
          <span>Mã OTP xác minh email</span>
        </label>
        <OtpCodeInput value={otp} onChange={setOtp} disabled={loading || busy} autoFocus />
      </div>

      {info && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          {info}
        </div>
      )}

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
        disabled={loading || busy || otp.trim().length < OTP_REQUIRED_LENGTH}
        className="flex h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-[#6e181b] text-sm font-semibold text-white transition hover:bg-[#501013] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading || busy ? 'Đang xác minh...' : submitLabel}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
        <button
          type="button"
          disabled={resending || cooldown > 0 || busy}
          onClick={() => void handleResend()}
          className="inline-flex items-center gap-1 font-semibold text-[#7A1F24] hover:underline disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw size={12} />
          {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : resending ? 'Đang gửi...' : 'Gửi lại mã OTP'}
        </button>

        {onSkip && (
          <button
            type="button"
            disabled={loading || busy}
            onClick={() => void onSkip()}
            className="inline-flex items-center gap-1 font-semibold text-[#5A4A3E] hover:text-[#2D1A10] hover:underline disabled:opacity-50 cursor-pointer"
          >
            <span>{skipLabel}</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>
    </form>
  );
}
