import type { Metadata } from 'next';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { AuthRequiredGate } from '@/components/auth/AuthRequiredGate';
import { SSR_ME_IDENTIFIER, fetchCommunityProfileSSR } from '@/features/community/api';
import { CommunityProfileView } from '@/features/community/components/CommunityProfileView';

interface MemberProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: MemberProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const decoded = decodeURIComponent(username || '');
  if (decoded === SSR_ME_IDENTIFIER) {
    return { title: 'Trang cá nhân Cộng đồng | HISGO', description: 'Quản lý hồ sơ, bài thảo luận đã đăng và mạng lưới theo dõi trên Cộng đồng HISGO.' };
  }
  const profile = await fetchCommunityProfileSSR(decoded);
  return {
    title: `${profile.user.displayName} — Hồ sơ Cộng đồng Lịch sử | HISGO`,
    description:
      profile.user.bio ||
      `Theo dõi các bài thảo luận và chuyên khảo lịch sử của ${profile.user.displayName} trên Cộng đồng HISGO.`,
  };
}

export default async function CommunityMemberProfilePage({ params }: MemberProfilePageProps) {
  const { username } = await params;
  const decoded = decodeURIComponent(username || '');
  const initialProfile = await fetchCommunityProfileSSR(decoded);

  const isPersonalRoute = decoded === SSR_ME_IDENTIFIER;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F5EEDC] text-[#14233F] font-[family-name:var(--font-body)]">
      <Header activeTab="community" />
      <main>
        {isPersonalRoute ? (
          <AuthRequiredGate
            title="Đăng nhập để xem Hồ sơ Cá nhân"
            description="Đăng nhập để quản lý trang cá nhân, bài thảo luận và theo dõi các thành viên trên Cộng đồng HISGO."
          >
            <CommunityProfileView
              initialProfile={initialProfile}
              identifier={decoded}
              isPersonalRoute
            />
          </AuthRequiredGate>
        ) : (
          <CommunityProfileView
            initialProfile={initialProfile}
            identifier={decoded}
            isPersonalRoute={false}
          />
        )}
      </main>
      <Footer />
    </div>
  );
}
