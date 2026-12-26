import { BlogDetailPage } from '@/features/blog/components/BlogDetailPage';

// Bỏ qua Next.js Data Cache (revalidate: 60 trong public-content.service)
// để nội dung blog mới xuất bản hoặc cập nhật hiển thị ngay tại /blog/[slug].
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

export default async function BlogDetailRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <BlogDetailPage slug={slug} />;
}
