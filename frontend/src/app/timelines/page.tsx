import { Suspense } from 'react';
import { TimelineList } from '@/features/timelines/components/TimelineList';

export default function TimelinesAdminPage() {
  return (
    <Suspense fallback={null}>
      <TimelineList />
    </Suspense>
  );
}
