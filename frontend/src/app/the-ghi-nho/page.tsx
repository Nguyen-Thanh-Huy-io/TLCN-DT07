'use client';

import React, { Suspense } from 'react';
import { Layers } from 'lucide-react';
import { LearningWorkspaceShell } from '@/components/hisgo/LearningWorkspaceShell';
import { FlashcardsSection } from '@/features/flashcards/components/FlashcardsSection';

function FlashcardsWorkspacePageContent() {
  return (
    <LearningWorkspaceShell
      icon={Layers}
      eyebrow="Học tập · Ghi nhớ chủ động SM-2"
      title="Thẻ ghi nhớ Lịch sử"
      description="Tổ chức bộ thẻ theo chuyên đề, ôn tập lặp lại ngắt quãng theo thuật toán SM-2 và tự động sinh thẻ bằng AI từ câu làm sai hoặc ghi chú."
    >
      <FlashcardsSection />
    </LearningWorkspaceShell>
  );
}

export default function TheGhiNhoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page,#F5EEDC)]" />}>
      <FlashcardsWorkspacePageContent />
    </Suspense>
  );
}
