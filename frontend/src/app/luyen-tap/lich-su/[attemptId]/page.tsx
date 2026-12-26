'use client';

import React, { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Footer } from '@/components/hisgo/Footer';
import { Header } from '@/components/hisgo/Header';
import { QuizAttemptReviewView } from '@/features/quiz/components/QuizAttemptReviewView';

function QuizAttemptReviewPageContent() {
  const params = useParams<{ attemptId: string }>();
  const searchParams = useSearchParams();
  const rawAttemptId = params?.attemptId ?? '';
  const attemptId = Array.isArray(rawAttemptId)
    ? (rawAttemptId[0] ?? '')
    : rawAttemptId;
  const returnTo = searchParams.get('returnTo');

  return <QuizAttemptReviewView attemptId={attemptId} returnTo={returnTo} />;
}

export default function QuizAttemptReviewPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] font-[family-name:var(--font-body)] text-stone-800">
      <Header activeTab="quiz" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-16">
        <Suspense fallback={null}>
          <QuizAttemptReviewPageContent />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
