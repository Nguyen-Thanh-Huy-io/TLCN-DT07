import { CmsFeatureSlotsRegistrar } from '@/app/CmsFeatureSlotsRegistrar';
import { ArticleEditor } from '@/features/articles/components/ArticleEditor';

export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <CmsFeatureSlotsRegistrar />
      <ArticleEditor articleId={(await params).id} />
    </>
  );
}
