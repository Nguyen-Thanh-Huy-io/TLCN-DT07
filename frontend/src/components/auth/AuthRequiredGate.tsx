'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, LogIn, UserPlus } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { AuthModalTab, openAuthModal } from '@/components/auth/auth-modal.store';
import { useAuthSession } from '@/services/auth/use-auth-session';

interface AuthRequiredGateProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

export function AuthRequiredGate({
  title,
  description,
  children,
}: AuthRequiredGateProps) {
  const user = useAuthSession();
  const pathname = usePathname();

  if (user === undefined) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-4 py-16">
        <div className="w-full rounded-2xl border border-[#d7c5a1] bg-[rgba(250,246,238,0.92)] p-8 text-center shadow-[0_18px_48px_rgba(80,47,17,0.08)]">
          <div className="mx-auto h-10 w-10 animate-pulse rounded-full bg-[#e8dcc4]" />
          <p className="mt-4 text-sm font-medium text-[#504640]">
            Đang kiểm tra phiên đăng nhập...
          </p>
        </div>
      </div>
    );
  }

  if (user === null) {
    const redirectTo = pathname || '/';
    return (
      <div className="mx-auto flex min-h-[65vh] max-w-xl items-center justify-center px-4 py-16">
        <div className="w-full rounded-3xl border border-[#d7c5a1] bg-[linear-gradient(155deg,#fcf8f0_0%,#f4ebd9_100%)] p-8 sm:p-10 text-center shadow-[0_24px_60px_rgba(80,47,17,0.12)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d4ae67]/60 bg-[#6e181b]/10 text-[#6e181b]">
            <Lock size={24} aria-hidden="true" />
          </div>

          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#7a1d1f]">
            Khu vực thành viên HISGO
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-heading)] text-2xl sm:text-3xl font-bold text-[#172b46]">
            {title}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#504640]">
            {description}
          </p>

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuthModal({ tab: AuthModalTab.LOGIN, redirectTo })}
              className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#6e181b] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#501013] cursor-pointer"
            >
              <LogIn size={16} aria-hidden="true" />
              <span>Đăng nhập ngay</span>
            </button>
            <button
              type="button"
              onClick={() => openAuthModal({ tab: AuthModalTab.REGISTER, redirectTo })}
              className="inline-flex h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-[#c99c48] bg-white/80 px-6 text-sm font-semibold text-[#3d0a0e] transition hover:bg-[#f6ecd7] cursor-pointer"
            >
              <UserPlus size={16} aria-hidden="true" />
              <span>Đăng ký miễn phí</span>
            </button>
          </div>

          <p className="mt-6 text-xs text-[#776b61]">
            <Link href="/" className="font-semibold text-[#6e181b] hover:underline">
              ← Quay về trang chủ
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
