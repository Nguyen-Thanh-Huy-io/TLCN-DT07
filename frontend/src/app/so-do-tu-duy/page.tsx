'use client';

import React, { Suspense } from 'react';
import { Network } from 'lucide-react';
import { LearningWorkspaceShell } from '@/components/hisgo/LearningWorkspaceShell';
import { MindmapsSection } from '@/features/mindmap/components/MindmapsSection';

function MindmapsWorkspacePageContent() {
  return (
    <LearningWorkspaceShell
      icon={Network}
      eyebrow="Học tập · Hệ thống hoá tri thức"
      title="Sơ đồ tư duy Lịch sử"
      description="Phác thảo mạch sự kiện, nguyên nhân – kết quả theo nhiều cấu trúc trực quan, mở rộng nhánh bằng AI và luyện nhớ chủ động ngay trên Canvas."
    >
      <MindmapsSection />
    </LearningWorkspaceShell>
  );
}

export default function SoDoTuDuyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-page,#F5EEDC)]" />}>
      <MindmapsWorkspacePageContent />
    </Suspense>
  );
}
