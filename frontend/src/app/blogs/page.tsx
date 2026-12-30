import { Suspense } from 'react';
import { BlogManagementView } from '@/features/blog-management/BlogManagementView';

export default function BlogsManagementRoute() {
  return (
    <Suspense fallback={null}>
      <BlogManagementView />
    </Suspense>
  );
}
