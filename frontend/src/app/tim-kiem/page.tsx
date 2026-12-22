import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Footer } from '@/components/hisgo/Footer';
import { Header } from '@/components/hisgo/Header';
import { SearchPageView } from '@/features/search/components/SearchPageView';
import { parseSearchResultFilter } from '@/features/search/search-page.helpers';
import { fetchCategories } from '@/services/public/public-content.service';

export const metadata: Metadata = {
  title: 'Tìm kiếm tư liệu | HISGO',
  description:
    'Tra cứu bài viết, nhân vật, sự kiện, dòng thời gian, bài học và đề luyện tập lịch sử trên HISGO.',
};

interface TimKiemSearchParams {
  q?: string;
  loai?: string;
}

export default async function TimKiemPage({
  searchParams,
}: {
  searchParams: Promise<TimKiemSearchParams>;
}) {
  const [resolved, categories] = await Promise.all([searchParams, fetchCategories()]);
  const initialQuery = resolved.q ?? '';
  const initialFilter = parseSearchResultFilter(resolved.loai);

  return (
    <main>
      <Header categories={categories} />
      <Suspense
        fallback={
          <div className="min-h-[60vh] bg-[#FAF7F0] px-4 py-12">
            <div className="mx-auto max-w-4xl space-y-4">
              <div className="h-14 rounded-full hisgo-skeleton" />
              <div className="h-44 rounded-2xl hisgo-skeleton" />
              <div className="h-24 rounded-xl hisgo-skeleton" />
            </div>
          </div>
        }
      >
        <SearchPageView
          initialQuery={initialQuery}
          initialFilter={initialFilter}
        />
      </Suspense>
      <Footer />
    </main>
  );
}
