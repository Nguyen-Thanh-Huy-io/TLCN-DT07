import { BlogLandingPage } from '@/features/blog/components/BlogLandingPage';

// Bỏ qua Next.js Data Cache (revalidate: 60 trong public-content.service)
// để bài blog vừa được duyệt xuất hiện ngay trên /blog.
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export default async function BlogPage({
  searchParams,
}: {
  searchParams?: Promise<{ author?: string }>;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  return <BlogLandingPage author={resolvedParams?.author} />;
}
