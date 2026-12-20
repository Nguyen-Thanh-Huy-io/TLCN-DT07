import { Suspense } from 'react';
import { CmsFeatureSlotsRegistrar } from '@/app/CmsFeatureSlotsRegistrar';
import { ReviewHubView } from '@/features/review/components/ReviewHubView';

export default function ReviewRoute() {
  return (
    <Suspense fallback={null}>
      <CmsFeatureSlotsRegistrar />
      <ReviewHubView />
    </Suspense>
  );
}
