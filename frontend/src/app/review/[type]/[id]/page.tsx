import { ReviewDetailPageView } from '@/features/review/components/ReviewDetailPageView';

export default async function ReviewDetailRoute({
  params,
}: {
  params: Promise<{ type: string; id: string }>;
}) {
  const { type, id } = await params;
  return <ReviewDetailPageView type={type} id={id} />;
}
