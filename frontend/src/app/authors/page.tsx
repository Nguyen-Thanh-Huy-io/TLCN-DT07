import { Suspense } from 'react';
import { AuthorDirectoryView } from '@/features/author-directory/AuthorDirectoryView';

export default function AuthorsPage() {
  return (
    <Suspense fallback={null}>
      <AuthorDirectoryView />
    </Suspense>
  );
}
