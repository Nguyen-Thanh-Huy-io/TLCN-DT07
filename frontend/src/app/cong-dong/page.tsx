import type { Metadata } from 'next';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { COMMUNITY_FEED_PAGE_SIZE, fetchCommunityFeedSSR } from '@/features/community/api';
import { CommunityFeed } from '@/features/community/components/CommunityFeed';

export const metadata: Metadata = {
  title: 'Diễn đàn Lịch sử Cộng đồng | HISGO',
  description:
    'Không gian đặt câu hỏi sử học, thảo luận nhanh và chia sẻ các bài chuyên khảo từ HISGO Blog.',
};

import { sanitizeInternalHref } from '@/services/navigation/ecosystem-bridge.facade';

interface CongDongSearchParams {
  shareBlog?: string;
  askTitle?: string;
  refTitle?: string;
  refHref?: string;
  tag?: string;
}

interface CongDongPageProps {
  searchParams?: Promise<CongDongSearchParams>;
}

export default async function CongDongPage({ searchParams }: CongDongPageProps) {
  const [initialPosts, resolvedParams] = await Promise.all([
    fetchCommunityFeedSSR({ limit: COMMUNITY_FEED_PAGE_SIZE }),
    searchParams ? searchParams : Promise.resolve({} as CongDongSearchParams),
  ]);

  const initialShareBlogSlug =
    typeof resolvedParams?.shareBlog === 'string' && resolvedParams.shareBlog.trim()
      ? resolvedParams.shareBlog.trim()
      : null;

  const askTitle =
    typeof resolvedParams?.askTitle === 'string' ? resolvedParams.askTitle.trim() : '';
  const refTitle =
    typeof resolvedParams?.refTitle === 'string' ? resolvedParams.refTitle.trim() : '';
  const refHref =
    typeof resolvedParams?.refHref === 'string'
      ? sanitizeInternalHref(resolvedParams.refHref)
      : null;
  const tag =
    typeof resolvedParams?.tag === 'string'
      ? resolvedParams.tag.trim().replace(/^#/, '')
      : '';
  const initialAskContext =
    askTitle || refHref
      ? {
          askTitle: askTitle || null,
          refTitle: refTitle || null,
          refHref,
          tag: tag || null,
        }
      : null;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F5EEDC] text-[#14233F] font-[family-name:var(--font-body)]">
      <Header activeTab="community" />
      <main>
        <AuthRequiredGate
          title="Đăng nhập để vào Cộng đồng HISGO"
          description="Tham gia thảo luận lịch sử, đặt câu hỏi sử học, chia sẻ bài viết và kết nối cùng cộng đồng người học trên HISGO."
        >
          <CommunityFeed
            initialPosts={initialPosts}
            initialShareBlogSlug={initialShareBlogSlug}
            initialAskContext={initialAskContext}
          />
        </AuthRequiredGate>
      </main>
      <Footer />
    </div>
  );
}
