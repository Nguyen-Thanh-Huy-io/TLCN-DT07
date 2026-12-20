'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  LEARNING_ROUTES,
  PRACTICE_WORKSPACE_TAB_PARAM,
  PracticeWorkspaceTab,
} from '@/constants/routes';

function LegacyFlashcardsRedirectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const next = new URLSearchParams(searchParams.toString());
    next.set(PRACTICE_WORKSPACE_TAB_PARAM, PracticeWorkspaceTab.FLASHCARDS);
    router.replace(`${LEARNING_ROUTES.PRACTICE}?${next.toString()}`);
  }, [router, searchParams]);

  return <div className="min-h-screen bg-[var(--bg-page,#F5EEDC)]" />;
}

export default function TheGhiNhoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page,#F5EEDC)]" />}>
      <LegacyFlashcardsRedirectContent />
    </Suspense>
  );
}
