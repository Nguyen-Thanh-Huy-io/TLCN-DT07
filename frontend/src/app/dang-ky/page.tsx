'use client';

import { useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { AuthFormVariant } from '@/components/auth/LoginFormPanel';
import { RegisterFormPanel } from '@/components/auth/RegisterFormPanel';
import { resolveSafeAuthRedirect } from '@/services/auth/public-auth.service';
import { useAuthSession } from '@/services/auth/use-auth-session';

function RegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionUser = useAuthSession();
  const redirectTo = resolveSafeAuthRedirect(searchParams.get('redirect'), '/chuong-trinh-hoc');

  useEffect(() => {
    if (sessionUser) {
      router.replace(redirectTo);
    }
  }, [redirectTo, router, sessionUser]);

  return (
    <div className="min-h-screen flex flex-col bg-[radial-gradient(circle_at_12%_5%,rgba(255,255,255,0.72),transparent_30%),linear-gradient(135deg,#f6f0e4_0%,#ece4d3_100%)]">
      <Header activeTab="account" />

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-14 md:py-20">
        <div className="rounded-2xl border border-[#d7c5a1] bg-[rgba(250,246,238,0.92)] p-7 sm:p-8 shadow-[0_20px_60px_rgba(80,47,17,0.08)]">
          <RegisterFormPanel redirectTo={redirectTo} variant={AuthFormVariant.PAGE} />
        </div>
      </main>
      <Footer />
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterPageContent />
    </Suspense>
  );
}
