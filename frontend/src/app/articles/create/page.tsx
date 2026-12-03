import { CmsFeatureSlotsRegistrar } from '@/app/CmsFeatureSlotsRegistrar';
import { ArticleEditor } from '@/features/articles/components/ArticleEditor';

export default function CreateArticlePage() {
  return (
    <>
      <CmsFeatureSlotsRegistrar />
      <ArticleEditor />
    </>
  );
}
