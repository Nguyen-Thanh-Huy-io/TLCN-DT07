import { BlogPreviewPageView } from '@/features/blog/components/BlogPreviewPageView';

export default async function BlogPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <BlogPreviewPageView postId={id} />;
}
