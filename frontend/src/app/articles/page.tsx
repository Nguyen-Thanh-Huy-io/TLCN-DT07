import { Suspense } from 'react';
import { ArticleList } from '@/features/articles/components/ArticleList';

export default function ArticlesPage() {
  return (
    <Suspense fallback={null}>
      <ArticleList />
    </Suspense>
  );
}
