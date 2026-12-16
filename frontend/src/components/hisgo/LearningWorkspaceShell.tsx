'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  HelpCircle,
  Layers,
  Loader2,
  Lock,
  Network,
  Target,
  X,
  type LucideIcon,
} from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { APP_ROUTES, LEARNING_ROUTES } from '@/constants/routes';
import { useAuthSession } from '@/services/auth/use-auth-session';

interface StudyHubTab {
  readonly href: string;
  readonly label: string;
}

const STUDY_HUB_TABS: ReadonlyArray<StudyHubTab> = [
  { href: LEARNING_ROUTES.PRACTICE, label: 'Đề thi & Luyện tập' },
  { href: LEARNING_ROUTES.FLASHCARDS, label: 'Thẻ ghi nhớ SM-2' },
  { href: LEARNING_ROUTES.MINDMAPS, label: 'Sơ đồ tư duy' },
];

const GUIDE_STEPS: ReadonlyArray<{
  readonly step: string;
  readonly title: string;
  readonly desc: string;
  readonly icon: LucideIcon;
}> = [
  {
    step: '01',
    title: 'Đề thi & Luyện tập',
    desc: 'Chọn chuyên đề lịch sử bên cột trái, làm đề trắc nghiệm tính giờ (tự lưu nháp kể cả khi F5) và xem giải thích chi tiết từng câu.',
    icon: Target,
  },
  {
    step: '02',
    title: 'Thẻ ghi nhớ SM-2',
    desc: 'Ôn ngắt quãng theo thuật toán SM-2 mỗi ngày, tự động lặp lại câu hay quên và sinh bộ thẻ bằng AI từ chuyên đề hoặc câu làm sai.',
    icon: Layers,
  },
  {
    step: '03',
    title: 'Sơ đồ tư duy',
    desc: 'Hệ thống hóa nguyên nhân – diễn biến – ý nghĩa bằng canvas trực quan, gợi ý mở rộng nhánh bằng AI và xuất ngược sang bộ thẻ ôn tập.',
    icon: Network,
  },
];

function LearningGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="learning-guide-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#DFD1B8] bg-[#FFFDF8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EFE3CC] bg-[#FAF4E6] px-5 py-4">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#7A1F24] uppercase">
              Lộ trình ôn luyện HISGO
            </p>
            <h2
              id="learning-guide-title"
              className="mt-0.5 font-[family-name:var(--font-heading)] text-lg font-extrabold text-[#2D1A10]"
            >
              Hướng dẫn bộ 3 công cụ học tập
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#6E5D4C] transition hover:bg-[#EFE2CA] hover:text-[#2D1A10]"
          >
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 p-5">
          {GUIDE_STEPS.map((item) => {
            const StepIcon = item.icon;
            return (
              <div
                key={item.step}
                className="flex items-start gap-3.5 rounded-xl border border-[#EDE1CA] bg-white p-3.5"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7A1F24]/10 text-[#7A1F24]">
                  <StepIcon size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold tabular-nums text-[#9A6E30]">
                      BƯỚC {item.step}
                    </span>
                    <strong className="text-sm font-bold text-[#2D1A10]">{item.title}</strong>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#5C4C3C]">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex justify-end border-t border-[#EFE3CC] bg-[#FAF5EA] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-[#7A1F24] px-4 py-2 text-xs font-bold text-[#FFF8EC] transition hover:bg-[#61171B]"
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}

interface LearningWorkspaceShellProps {
  icon?: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  requireAuth?: boolean;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Không gian Học tập thống nhất (3 chế độ: Đề thi & Luyện tập · Thẻ ghi nhớ SM-2 · Sơ đồ tư duy).
 * Header tinh gọn với nút Hướng dẫn + thanh chuyển 3 tab đặt gọn bên phải, giữ nguyên 3 URL độc lập.
 */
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
  const [guideOpen, setGuideOpen] = useState(false);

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
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#F5EEDC]/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#FFF8EC] transition hover:bg-white/20"
                >
                  <HelpCircle size={14} />
                  <span>Hướng dẫn</span>
                </button>
              </div>

              {/* Segmented 3-tab Switcher gọn bên phải giống layout mẫu */}
              <nav
                aria-label="Chuyển đổi công cụ học tập"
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

      <LearningGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <Footer />
    </div>
  );
}
