'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  Loader2,
  Lock,
  type LucideIcon,
} from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { APP_ROUTES, LEARNING_ROUTES } from '@/constants/routes';
import { useAuthSession } from '@/services/auth/use-auth-session';
import {
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';
import { resolveStudyHubTourId } from '@/features/guided-tour/utils/tour.registry';

interface StudyHubTab {
  readonly href: string;
  readonly label: string;
}

const STUDY_HUB_TABS: ReadonlyArray<StudyHubTab> = [
  { href: LEARNING_ROUTES.PRACTICE, label: 'Đề thi & Luyện tập' },
  { href: LEARNING_ROUTES.FLASHCARDS, label: 'Thẻ ghi nhớ SM-2' },
  { href: LEARNING_ROUTES.MINDMAPS, label: 'Sơ đồ tư duy' },
];

interface LearningWorkspaceShellProps {
  icon?: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  requireAuth?: boolean;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function LearningWorkspaceShell({
  eyebrow,
  title,
  description,
  requireAuth = true,
  headerAction,
  children,
}: LearningWorkspaceShellProps) {
  const user = useAuthSession();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTourId = resolveStudyHubTourId(pathname);

  const queryString = searchParams.toString();
  const currentPathWithQuery = queryString
    ? `${pathname}?${queryString}`
    : pathname || LEARNING_ROUTES.PRACTICE;
  const loginHref = `${APP_ROUTES.LOGIN}?redirect=${encodeURIComponent(currentPathWithQuery)}`;

  useEffect(() => {
    if (requireAuth && user === null) {
      router.replace(loginHref);
    }
  }, [requireAuth, user, router, loginHref]);

  const canRenderBody = !requireAuth || Boolean(user);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[var(--bg-page,#F5EEDC)] text-[var(--text-body,#2D1A10)]">
      <Header />

      {/* Header không gian học tập: Trái (Eyebrow + H1 + mô tả), Phải (Hướng dẫn + Segmented 3 tab) */}
      <section className="relative overflow-hidden border-b border-[#5D1519]/30 bg-gradient-to-br from-[#4E1015] via-[#65171D] to-[#4A1015] pt-8 pb-7 text-white shadow-inner">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(212,174,103,0.18),transparent_55%)]" />
        <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-2.5">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.12em] text-[#E7C77E] uppercase">
                <span className="h-2 w-2 rounded-full bg-[#E7C77E]" aria-hidden="true" />
                <span>{eyebrow}</span>
              </div>
              <h1 className="font-[family-name:var(--font-heading)] text-2xl font-extrabold tracking-tight text-[#FFF8EC] sm:text-4xl">
                {title}
              </h1>
              <p className="text-sm leading-relaxed text-[#F5EEDC]/85">{description}</p>
            </div>

            <div className="flex flex-col items-start gap-3 lg:items-end">
              <div className="flex flex-wrap items-center gap-2">
                {headerAction}
                <GuidedTourButton
                  tourId={activeTourId}
                  variant={TourButtonVariant.DARK_HERO}
                />
              </div>

              {/* Segmented 3-tab Switcher gọn bên phải giống layout mẫu */}
              <nav
                aria-label="Chuyển đổi công cụ học tập"
                data-tour="study-hub-tabs"
                className="inline-flex w-full flex-wrap items-center gap-1 rounded-2xl border border-[#D4AE67]/30 bg-black/25 p-1.5 backdrop-blur-xs sm:w-auto sm:flex-nowrap"
              >
                {STUDY_HUB_TABS.map((tab) => {
                  const isActive = pathname?.startsWith(tab.href);
                  return (
                    <Link
                      key={tab.href}
                      href={tab.href}
                      aria-current={isActive ? 'page' : undefined}
                      className={`inline-flex min-h-[40px] flex-1 items-center justify-center rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap transition sm:flex-initial sm:text-[13px] ${
                        isActive
                          ? 'bg-[#FFF8EC] text-[#5C1218] shadow-sm ring-1 ring-[#D4AE67]/60'
                          : 'text-[#F5EEDC]/85 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        {requireAuth && user === undefined && (
          <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-surface,#FAF6EA)] p-8 text-sm text-[var(--text-muted,#7A6B57)]">
            <Loader2 size={18} className="mr-2 animate-spin text-[var(--primary,#7A1F24)]" />
            <span>Đang kiểm tra phiên đăng nhập...</span>
          </div>
        )}

        {requireAuth && user === null && (
          <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-[var(--border,#E2D5B8)] bg-[var(--bg-surface,#FAF6EA)] p-8 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFE3C7] text-[#7A1F24]">
              <Lock size={22} />
            </div>
            <h2 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[var(--ink,#14233F)]">
              Đăng nhập để sử dụng không gian học tập cá nhân
            </h2>
            <p className="text-sm text-[var(--text-muted,#7A6B57)]">
              Hệ thống đang chuyển bạn tới trang đăng nhập để đồng bộ bộ thẻ và sơ đồ tư duy theo tài khoản.
            </p>
            <Link
              href={loginHref}
              className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:brightness-110"
            >
              Đăng nhập ngay
            </Link>
          </div>
        )}

        {canRenderBody && children}
      </main>

      <Footer />
    </div>
  );
}
