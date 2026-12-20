import React, { Suspense } from 'react';
import { HisgoStudioView } from '@/features/curriculum/components/HisgoStudioView';

export default function CurriculumPage() {
  return (
    <Suspense fallback={null}>
      <HisgoStudioView />
    </Suspense>
  );
}
