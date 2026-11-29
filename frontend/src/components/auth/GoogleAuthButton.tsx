"use client";

import { useState } from "react";
import { PublicAuthService } from "@/services/auth/public-auth.service";

export type GoogleAuthMode = "login" | "register";

const MODE_LABELS: Record<GoogleAuthMode, string> = {
  login: "Tiếp tục với Google",
  register: "Đăng ký nhanh với Google",
};

interface GoogleAuthButtonProps {
  mode: GoogleAuthMode;
  redirectTo: string;
  disabled?: boolean;
  onError?: (message: string) => void;
}

function GoogleBrandIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3a7.2 7.2 0 0 1-10.72-3.78H1.34v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.34 14.31a7.21 7.21 0 0 1 0-4.62v-3.1H1.34a12 12 0 0 0 0 10.82l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.34 6.59l4 3.1A7.16 7.16 0 0 1 12 4.75Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({
  mode,
  redirectTo,
  disabled = false,
  onError,
}: GoogleAuthButtonProps) {
  const [submitting, setSubmitting] = useState(false);

  const handleClick = async () => {
    if (disabled || submitting) return;
    setSubmitting(true);

    const result = await PublicAuthService.initiateGoogleLogin(redirectTo);
    if (!result.success || !result.url) {
      setSubmitting(false);
      onError?.(
        result.message || "Không thể khởi tạo đăng nhập Google. Vui lòng thử lại.",
      );
      return;
    }

    window.location.assign(result.url);
  };

  return (
    <div className="mt-5">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#d7c5a1]" />
        <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-[#776b61]">
          hoặc
        </span>
        <div className="flex-grow border-t border-[#d7c5a1]" />
      </div>

      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || submitting}
        data-testid="google-auth-button"
        className="mt-4 flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-[#d7c5a1] bg-white px-4 text-sm font-semibold text-[#302622] shadow-xs transition hover:border-[#b99f6e] hover:bg-[#fcfaf5] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <GoogleBrandIcon />
        <span>
          {submitting ? "Đang chuyển tới Google..." : MODE_LABELS[mode]}
        </span>
      </button>
    </div>
  );
}
