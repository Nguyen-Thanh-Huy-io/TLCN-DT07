'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import {
  AuthModalTab,
  closeAuthModal,
  switchAuthModalTab,
  useAuthModalState,
} from '@/components/auth/auth-modal.store';
import { AuthFormVariant, LoginFormPanel } from '@/components/auth/LoginFormPanel';
import { RegisterFormPanel } from '@/components/auth/RegisterFormPanel';
import { KeyboardKey } from '@/constants/enums';
import { useAuthSession } from '@/services/auth/use-auth-session';

const MODAL_EASE = [0.22, 1, 0.36, 1] as const;

export function AuthModalHost() {
  const { open, tab, redirectTo } = useAuthModalState();
  const sessionUser = useAuthSession();
  const shouldReduceMotion = Boolean(useReducedMotion());

  // Tự đóng modal nếu phiên đăng nhập vừa được xác lập
  useEffect(() => {
    if (open && sessionUser) {
      closeAuthModal();
    }
  }, [open, sessionUser]);

  // Khóa cuộn nền & đóng bằng phím Escape
  useEffect(() => {
    if (!open) return undefined;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === KeyboardKey.ESCAPE) {
        closeAuthModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0.08 : 0.18 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#1c0c0d]/65 p-4 backdrop-blur-sm"
          onClick={closeAuthModal}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={tab === AuthModalTab.LOGIN ? 'Đăng nhập HISGO' : 'Đăng ký tài khoản HISGO'}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: shouldReduceMotion ? 0.08 : 0.22, ease: MODAL_EASE }}
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[#d7c5a1] bg-[linear-gradient(155deg,#fcf8f0_0%,#f4ebd9_100%)] p-6 sm:p-7 shadow-[0_28px_70px_rgba(32,6,10,0.42)]"
          >
            {/* Header bar: Brand + Tab switcher + Close */}
            <div className="mb-5 flex items-center justify-between gap-3">
              <div
                className="inline-flex rounded-xl border border-[#d7c5a1] bg-white/75 p-1"
                role="tablist"
                aria-label="Chuyển đổi đăng nhập và đăng ký"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === AuthModalTab.LOGIN}
                  onClick={() => switchAuthModalTab(AuthModalTab.LOGIN)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    tab === AuthModalTab.LOGIN
                      ? 'bg-[#6e181b] text-white shadow-xs'
                      : 'text-[#504640] hover:text-[#172b46]'
                  }`}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === AuthModalTab.REGISTER}
                  onClick={() => switchAuthModalTab(AuthModalTab.REGISTER)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    tab === AuthModalTab.REGISTER
                      ? 'bg-[#6e181b] text-white shadow-xs'
                      : 'text-[#504640] hover:text-[#172b46]'
                  }`}
                >
                  Đăng ký
                </button>
              </div>

              <button
                type="button"
                onClick={closeAuthModal}
                aria-label="Đóng hộp thoại đăng nhập"
                className="rounded-lg p-1.5 text-[#776b61] transition-colors hover:bg-[#e8dcc4] hover:text-[#172b46] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {tab === AuthModalTab.LOGIN ? (
              <LoginFormPanel
                redirectTo={redirectTo}
                variant={AuthFormVariant.MODAL}
                onSuccess={closeAuthModal}
                onSwitchToRegister={() => switchAuthModalTab(AuthModalTab.REGISTER)}
                onNavigateAway={closeAuthModal}
              />
            ) : (
              <RegisterFormPanel
                redirectTo={redirectTo}
                variant={AuthFormVariant.MODAL}
                onSuccess={closeAuthModal}
                onSwitchToLogin={() => switchAuthModalTab(AuthModalTab.LOGIN)}
              />
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
