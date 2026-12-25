'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import { PublicAuthService, USER_ROLE_LABELS, isStaffRole, type PublicAuthUser } from '@/services/auth/public-auth.service';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { GlobalSearch } from '@/features/search/GlobalSearch';
import { NotificationBell } from '@/components/hisgo/NotificationBell';
import { HeaderStreakPopover } from '@/features/gamification/components/ArticleReadCompleteButton';
import { useNavigationCategories } from './category-navigation.facade';
import { HeaderDesktopNav } from './HeaderDesktopNav';
import { HeaderMobileDrawer } from './HeaderMobileDrawer';
import { ScrollProgressBar } from '@/components/common/ScrollProgressBar';
import { AuthModalTab, openAuthModal } from '@/components/auth/auth-modal.store';
import type { PublicCategory } from '@/services/public/public-content.service';
import { KeyboardKey } from '@/constants/enums';

const SCROLL_COMPACT_THRESHOLD = 24;
const SCROLL_HIDE_THRESHOLD = 160;
const SCROLL_DIRECTION_DELTA = 10;
const HEADER_EASE = [0.22, 1, 0.36, 1] as const;

interface HeaderProps {
  activeSectionId?: string;
  activeTab?: string;
  categories?: PublicCategory[];
  compact?: boolean;
}

function useHeaderScrollState(lockVisible: boolean, reducedMotion: boolean) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const { scrollY } = useScroll();
  const lastScrollYRef = useRef(0);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const prev = lastScrollYRef.current;
    const delta = latest - prev;
    lastScrollYRef.current = latest;

    setIsScrolled(latest > SCROLL_COMPACT_THRESHOLD);

    if (reducedMotion || lockVisible || latest <= SCROLL_HIDE_THRESHOLD) {
      setIsHidden(false);
      return;
    }

    if (delta > SCROLL_DIRECTION_DELTA) {
      setIsHidden(true);
    } else if (delta < -SCROLL_DIRECTION_DELTA) {
      setIsHidden(false);
    }
  });

  return {
    isScrolled,
    effectiveHidden: isHidden && !lockVisible,
  };
}

function useMobileDrawerAccessibility(
  open: boolean,
  setOpen: React.Dispatch<React.SetStateAction<boolean>>,
  menuRef: React.RefObject<HTMLDivElement | null>,
  toggleButtonRef: React.RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return undefined;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) {
        setOpen(false);
        toggleButtonRef.current?.focus();
        return;
      }

      if (e.key !== KeyboardKey.TAB || !menuRef.current) return;
      const focusableElements = menuRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];

      if (e.shiftKey && document.activeElement === firstElement) {
        lastElement?.focus();
        e.preventDefault();
      } else if (!e.shiftKey && document.activeElement === lastElement) {
        firstElement?.focus();
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, setOpen, menuRef, toggleButtonRef]);
}

const USER_MENU_LINK_CLS =
  'block px-3.5 py-2 text-sm text-[var(--ink)] hover:bg-[var(--bg-page)] hover:text-[var(--primary)] transition-colors';

function HeaderUserMenu({
  user,
  open,
  setOpen,
  onLogout,
  reducedMotion,
}: {
  user: PublicAuthUser;
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onLogout: () => Promise<void>;
  reducedMotion: boolean;
}) {
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open, setOpen]);

  const initials =
    user.username?.slice(0, 2).toUpperCase() || user.email.slice(0, 2).toUpperCase();

  return (
    <div ref={userMenuRef} className="relative hidden xl:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium font-[family-name:var(--font-body)] text-[#F5EEDC] hover:bg-white/10 transition-colors cursor-pointer"
        aria-expanded={open}
      >
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt=""
            className="h-8 w-8 rounded-full object-cover border-2 border-[#D4AE67]"
          />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-r from-[#C99C48] to-[#B8893F] text-xs font-bold text-[#3D0A0E] shadow-sm">
            {initials}
          </span>
        )}
        <span className="hidden 2xl:inline max-w-[110px] truncate text-[#FFF6E3] font-medium">
          {user.displayName || user.username || user.email}
        </span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
            transition={
              reducedMotion ? { duration: 0.08 } : { duration: 0.16, ease: HEADER_EASE }
            }
            className="absolute right-0 mt-2.5 w-48 origin-top-right rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] py-1.5 shadow-[0_18px_40px_rgba(32,6,10,0.22)] z-50"
          >
            <div className="px-3.5 py-2 text-xs text-[var(--text-body)] truncate border-b border-[var(--border)]">
              {user.email}
              <span className="mt-0.5 block font-semibold text-[var(--primary)]">
                {USER_ROLE_LABELS[user.role] ?? user.role}
              </span>
            </div>
            <Link
              href="/tai-khoan"
              onClick={() => setOpen(false)}
              className="block px-3.5 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--bg-page)] hover:text-[var(--primary)] transition-colors"
            >
              Hồ sơ tài khoản
            </Link>
            {isStaffRole(user.role) && (
              <Link href="/cms" onClick={() => setOpen(false)} className={USER_MENU_LINK_CLS}>
                Vào trang quản trị
              </Link>
            )}
            <Link
              href="/tai-khoan?tab=hoc-tap"
              onClick={() => setOpen(false)}
              className={USER_MENU_LINK_CLS}
            >
              Lộ trình của tôi
            </Link>
            <Link
              href="/tai-khoan?tab=tu-lieu"
              onClick={() => setOpen(false)}
              className={USER_MENU_LINK_CLS}
            >
              Tư liệu đã lưu
            </Link>
            <button
              type="button"
              onClick={onLogout}
              className={`w-full text-left cursor-pointer ${USER_MENU_LINK_CLS}`}
            >
              Đăng xuất
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function resolveHeaderHeightClass(compact: boolean, isScrolled: boolean): string {
  if (compact) return 'h-14';
  return isScrolled ? 'h-14 md:h-16' : 'h-16 md:h-[76px]';
}

function resolveHeaderLogoScaleClass(compact: boolean, isScrolled: boolean): string {
  if (compact) return 'scale-[0.9]';
  return isScrolled ? 'scale-[0.94]' : 'scale-100';
}

export function Header({
  categories: initialCategories,
  compact = false,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navDropdownOpen, setNavDropdownOpen] = useState(false);
  const { categories: dynamicCategories } = useNavigationCategories(initialCategories);
  const user = useAuthSession() ?? null;
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const shouldReduceMotion = Boolean(useReducedMotion());
  const hasAnyMenuOpen = mobileMenuOpen || userMenuOpen || navDropdownOpen;
  const { isScrolled, effectiveHidden } = useHeaderScrollState(
    hasAnyMenuOpen || compact,
    shouldReduceMotion,
  );

  const menuRef = useRef<HTMLDivElement>(null);
  const toggleButtonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await PublicAuthService.logout();
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    router.refresh();
  };

  const isAuthPage =
    pathname === '/login' || pathname === '/dang-ky' || pathname === '/quen-mat-khau';
  const loginHref = isAuthPage ? '/login' : `/login?redirect=${encodeURIComponent(pathname || '/')}`;

  const handleOpenLoginModal = () => {
    setMobileMenuOpen(false);
    openAuthModal({
      tab: AuthModalTab.LOGIN,
      redirectTo: pathname || '/',
    });
  };

  useMobileDrawerAccessibility(
    mobileMenuOpen,
    setMobileMenuOpen,
    menuRef,
    toggleButtonRef,
  );

  return (
    <motion.header
      initial={false}
      animate={{ y: effectiveHidden ? '-100%' : '0%' }}
      transition={
        shouldReduceMotion
          ? { duration: 0.01 }
          : { duration: 0.28, ease: HEADER_EASE }
      }
      className={`sticky top-0 z-50 w-full backdrop-blur-xl transition-[background-color,box-shadow,border-color] duration-300 ${
        isScrolled
          ? 'bg-gradient-to-r from-[#430D12]/95 via-[#5B1319]/95 to-[#430D12]/95 border-b border-[#D4AE67]/45 shadow-[0_10px_30px_rgba(32,6,10,0.34)]'
          : 'bg-gradient-to-r from-[#4E1015] via-[#65171D] to-[#4E1015] border-b border-[#D4AE67]/30 shadow-[0_4px_20px_rgba(40,8,12,0.2)]'
      }`}
    >
      <div
        className={`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-2 xl:gap-3 2xl:gap-4 transition-[height] duration-300 ${resolveHeaderHeightClass(compact, isScrolled)}`}
      >
        {/* Left: Logo Hoa Sen + Text HISGO */}
        <Link
          href="/"
          className={`flex items-center gap-2.5 sm:gap-3 shrink-0 group select-none origin-left transition-transform duration-300 ${resolveHeaderLogoScaleClass(compact, isScrolled)}`}
        >
          <div className="text-[#E7C77E] flex items-center justify-center transition-transform duration-200 group-hover:scale-108 group-hover:-rotate-3 drop-shadow-[0_2px_8px_rgba(231,199,126,0.35)]">
            <svg
              width="36"
              height="36"
              viewBox="0 0 100 100"
              fill="none"
              className="drop-shadow-sm"
              aria-hidden="true"
            >
              <path
                d="M50 12 C44 28 42 52 50 70 C58 52 56 28 50 12 Z"
                fill="var(--gold)"
              />
              <path
                d="M48 24 C36 34 32 48 40 68 C46 68 49 54 48 24 Z"
                fill="var(--gold-light)"
              />
              <path
                d="M52 24 C64 34 68 48 60 68 C54 68 51 54 52 24 Z"
                fill="var(--gold-light)"
              />
              <path
                d="M32 76 C42 84 58 84 68 76 C62 74 38 74 32 76 Z"
                fill="var(--gold)"
              />
            </svg>
          </div>
          <span className="font-[family-name:var(--font-heading)] text-2xl md:text-3xl font-extrabold tracking-wider text-[#FFF6E3] drop-shadow-[0_1px_3px_rgba(0,0,0,0.5)]">
            HISGO
          </span>
        </Link>

        {/* Center: Desktop Navigation Bar (4 Trụ cột phương án A) */}
        <HeaderDesktopNav
          dynamicCategories={dynamicCategories}
          onDropdownOpenChange={setNavDropdownOpen}
        />

        {/* Right: Search, User Login & Mobile Hamburger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <GlobalSearch />
          {user && <HeaderStreakPopover enabled={Boolean(user)} />}
          {user && <NotificationBell />}
          {user ? (
            <HeaderUserMenu
              user={user}
              open={userMenuOpen}
              setOpen={setUserMenuOpen}
              onLogout={handleLogout}
              reducedMotion={shouldReduceMotion}
            />
          ) : isAuthPage ? (
            <Link
              href={loginHref}
              className="hidden xl:flex items-center gap-2 px-4 py-2 rounded-full text-xs md:text-sm font-semibold font-[family-name:var(--font-body)] bg-gradient-to-r from-[#C99C48] via-[#B8893F] to-[#A67832] text-[#3D0A0E] hover:brightness-105 active:scale-[0.98] shadow-[0_2px_8px_rgba(0,0,0,0.2)] border border-[#F3DEAB]/60 transition-[transform,filter,box-shadow] duration-200"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Đăng nhập</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleOpenLoginModal}
              className="hidden xl:flex items-center gap-2 px-4 py-2 rounded-full text-xs md:text-sm font-semibold font-[family-name:var(--font-body)] bg-gradient-to-r from-[#C99C48] via-[#B8893F] to-[#A67832] text-[#3D0A0E] hover:brightness-105 active:scale-[0.98] shadow-[0_2px_8px_rgba(0,0,0,0.2)] border border-[#F3DEAB]/60 transition-[transform,filter,box-shadow] duration-200 cursor-pointer"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span>Đăng nhập</span>
            </button>
          )}

          {/* Mobile Menu Button */}
          <button
            ref={toggleButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden p-2 text-[#F5EEDC] hover:text-[#D4AE67] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AE67] cursor-pointer"
            aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu di động'}
            aria-expanded={mobileMenuOpen}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {mobileMenuOpen ? (
                <path d="M18 6L6 18M6 6l12 12" />
              ) : (
                <path d="M4 12h16M4 6h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Drawer (4 Trụ cột + Tri thức động từ DB) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <HeaderMobileDrawer
            pathname={pathname}
            user={user}
            dynamicCategories={dynamicCategories}
            onClose={() => setMobileMenuOpen(false)}
            onLogout={handleLogout}
            onOpenAuthModal={isAuthPage ? undefined : handleOpenLoginModal}
            loginHref={loginHref}
            drawerRef={menuRef}
          />
        )}
      </AnimatePresence>
      <ScrollProgressBar />
    </motion.header>
  );
}
