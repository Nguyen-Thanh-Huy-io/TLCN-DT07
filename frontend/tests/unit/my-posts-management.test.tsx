import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CommunityTabKey, ContentStatus } from '@/constants/enums';
import { CommunityPostType, type MyManagedPost } from '@/features/community/api';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock('@/features/community/components/EditPostModal', () => ({
  EditPostModal: () => null,
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => ({
    id: 'user-1',
    username: 'nguyen-an',
    displayName: 'Nguyễn An',
    avatarUrl: null,
  }),
}));

import { MyPostsManagementTab } from '@/features/community/components/MyPostsManagementTab';
import { CommunitySidebar } from '@/features/community/components/CommunitySidebar';
import { BlogComposerBar } from '@/features/blog/components/BlogLandingParts';

function makePost(overrides: Partial<MyManagedPost> & { id: string; title: string }): MyManagedPost {
  return {
    slug: overrides.id,
    excerpt: `Tóm tắt cho ${overrides.title}`,
    coverImageUrl: null,
    contentBlocks: [],
    status: ContentStatus.PUBLISHED,
    isFeatured: false,
    likeCount: 0,
    commentCount: 0,
    viewCount: 0,
    likedByMe: false,
    bookmarkedByMe: false,
    publishedAt: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    author: {
      id: 'user-1',
      username: 'nguyen-an',
      role: 'USER',
      bio: null,
      avatarUrl: null,
      followerCount: 0,
      followedByMe: false,
    },
    previewComment: null,
    postType: CommunityPostType.QUICK_POST,
    rejectionReason: null,
    moderationSource: null,
    moderationReason: null,
    aiAutoHidden: false,
    ...overrides,
  };
}

describe('MyPostsManagementTab', () => {
  it('hiển thị ảnh bìa khi có coverImageUrl và ẩn khung ảnh khi không có', () => {
    const posts: MyManagedPost[] = [
      makePost({
        id: 'p-cover',
        title: 'Chiến thắng Bạch Đằng',
        coverImageUrl: 'https://cdn.example.com/bach-dang.jpg',
      }),
      makePost({
        id: 'p-no-cover',
        title: 'Ghi chép văn bia',
        coverImageUrl: null,
      }),
    ];

    render(<MyPostsManagementTab posts={posts} isLoading={false} onRefresh={async () => {}} />);

    const coverImg = screen.getByRole('img', { name: 'Chiến thắng Bạch Đằng' });
    expect(coverImg).toHaveAttribute('src', 'https://cdn.example.com/bach-dang.jpg');
    expect(coverImg).toHaveAttribute('loading', 'lazy');
    expect(screen.queryByRole('img', { name: 'Ghi chép văn bia' })).not.toBeInTheDocument();
  });

  it('phân trang 6 bài/trang và reset về trang 1 khi đổi bộ lọc', async () => {
    const user = userEvent.setup();
    const posts: MyManagedPost[] = Array.from({ length: 8 }, (_, idx) => {
      const n = idx + 1;
      return makePost({
        id: `post-${n}`,
        title: `Bài viết lịch sử ${n}`,
        status: n >= 7 ? ContentStatus.DRAFT : ContentStatus.PUBLISHED,
      });
    });

    render(<MyPostsManagementTab posts={posts} isLoading={false} onRefresh={async () => {}} />);

    expect(screen.getByText('Bài viết lịch sử 1')).toBeInTheDocument();
    expect(screen.getByText('Bài viết lịch sử 6')).toBeInTheDocument();
    expect(screen.queryByText('Bài viết lịch sử 7')).not.toBeInTheDocument();
    expect(screen.getByText(/Hiển thị/i)).toHaveTextContent('Hiển thị 1–6 / 8 bài viết');

    await user.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByText('Bài viết lịch sử 7')).toBeInTheDocument();
    expect(screen.getByText('Bài viết lịch sử 8')).toBeInTheDocument();
    expect(screen.queryByText('Bài viết lịch sử 1')).not.toBeInTheDocument();
    expect(screen.getByText(/Hiển thị/i)).toHaveTextContent('Hiển thị 7–8 / 8 bài viết');

    // Đổi bộ lọc sang Bản nháp → tự reset về trang 1 và hiện 2 bản nháp
    const statusSelect = screen.getByRole('combobox', { name: 'Lọc theo trạng thái' });
    await user.selectOptions(statusSelect, ContentStatus.DRAFT);
    expect(screen.getByText('Bài viết lịch sử 7')).toBeInTheDocument();
    expect(screen.getByText('Bài viết lịch sử 8')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Phân trang bài viết của tôi' })).not.toBeInTheDocument();

    // Quay về Tất cả trạng thái → vẫn ở trang 1
    await user.selectOptions(statusSelect, 'ALL');
    expect(screen.getByText('Bài viết lịch sử 1')).toBeInTheDocument();
    expect(screen.queryByText('Bài viết lịch sử 7')).not.toBeInTheDocument();
  });

  it('hiển thị nhãn trạng thái sạch trong dropdown không kèm hậu tố (số)', () => {
    const posts: MyManagedPost[] = [
      makePost({ id: 'pub-1', title: 'Nhà Trần 1', status: ContentStatus.PUBLISHED }),
      makePost({ id: 'pub-2', title: 'Nhà Trần 2', status: ContentStatus.PUBLISHED }),
      makePost({ id: 'pen-1', title: 'Nhà Lê sơ', status: ContentStatus.PENDING_REVIEW }),
    ];

    render(<MyPostsManagementTab posts={posts} isLoading={false} onRefresh={async () => {}} />);

    const statusSelect = screen.getByRole('combobox', { name: 'Lọc theo trạng thái' });
    const optionTexts = Array.from(statusSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(optionTexts).toEqual([
      'Tất cả trạng thái',
      'Chờ duyệt',
      'Cần sửa',
      'AI tạm ẩn',
      'Đã bị gỡ',
      'Bản nháp',
      'Đã đăng',
    ]);
  });

  it('lọc theo loại bài (Tất cả / Bài Blog / Thảo luận) song song với trạng thái', async () => {
    const user = userEvent.setup();
    const posts: MyManagedPost[] = [
      makePost({ id: 'b-1', title: 'Blog Đại Việt', postType: CommunityPostType.LONG_FORM }),
      makePost({ id: 'q-1', title: 'Thảo luận Tây Sơn', postType: CommunityPostType.QUICK_POST }),
    ];

    render(<MyPostsManagementTab posts={posts} isLoading={false} onRefresh={async () => {}} />);

    expect(screen.getByText('Blog Đại Việt')).toBeInTheDocument();
    expect(screen.getByText('Thảo luận Tây Sơn')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Bài Blog' }));
    expect(screen.getByText('Blog Đại Việt')).toBeInTheDocument();
    expect(screen.queryByText('Thảo luận Tây Sơn')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thảo luận' }));
    expect(screen.queryByText('Blog Đại Việt')).not.toBeInTheDocument();
    expect(screen.getByText('Thảo luận Tây Sơn')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tất cả' }));
    expect(screen.getByText('Blog Đại Việt')).toBeInTheDocument();
    expect(screen.getByText('Thảo luận Tây Sơn')).toBeInTheDocument();
  });
});

describe('CommunitySidebar personal links & BlogComposerBar', () => {
  it('hiển thị gọn 2 link Hồ sơ của tôi và Quản lý bài viết, bỏ tiêu đề rườm rà', () => {
    render(
      <CommunitySidebar
        myProfileHref="/cong-dong/thanh-vien/nguyen-an"
        username="nguyen-an"
        searchQuery=""
        onChangeSearchQuery={() => {}}
        activeTab={CommunityTabKey.ALL}
        onChangeTab={() => {}}
        selectedTag={null}
        onSelectTag={() => {}}
        popularTags={[
          ['bach-dang', 2],
          ['tay-son', 1],
          ['nha-tran', 4],
          ['nha-ly', 3],
          ['dai-viet', 5],
          ['van-mieu', 2],
          ['lam-son', 1],
          ['co-loa', 1],
        ]}
        suggestedMembers={[
          { id: 'm1', username: 'user-1', displayName: 'Trần Bình', role: 'USER', postCount: 10, followerCount: 25, followingCount: 4, isMe: false, followedByMe: false, bio: null, avatarUrl: null },
          { id: 'm2', username: 'user-2', displayName: 'Lê Chi', role: 'USER', postCount: 8, followerCount: 19, followingCount: 3, isMe: false, followedByMe: false, bio: null, avatarUrl: null },
          { id: 'm3', username: 'user-3', displayName: 'Phạm Dũng', role: 'USER', postCount: 5, followerCount: 11, followingCount: 2, isMe: false, followedByMe: false, bio: null, avatarUrl: null },
          { id: 'm4', username: 'user-4', displayName: 'Đỗ Hà', role: 'USER', postCount: 3, followerCount: 7, followingCount: 1, isMe: false, followedByMe: false, bio: null, avatarUrl: null },
        ]}
        isAuthorFollowed={() => false}
        onToggleFollowMember={() => {}}
      />,
    );

    const profileLink = screen.getByRole('link', { name: 'Hồ sơ của tôi' });
    const manageLink = screen.getByRole('link', { name: 'Quản lý bài viết' });

    expect(profileLink).toHaveAttribute('href', '/cong-dong/thanh-vien/nguyen-an');
    expect(manageLink).toHaveAttribute('href', '/cong-dong/thanh-vien/nguyen-an?tab=manage');
    expect(screen.queryByText('Không gian cá nhân')).not.toBeInTheDocument();
    expect(screen.queryByText('@nguyen-an')).not.toBeInTheDocument();

    // Tối đa 6 hashtag và không còn số đếm (2)/(1)
    expect(screen.getByRole('button', { name: '#bach-dang' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '#tay-son' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '#van-mieu' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '#lam-son' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '#co-loa' })).not.toBeInTheDocument();
    expect(screen.queryByText('(2)')).not.toBeInTheDocument();
    expect(screen.queryByText('(1)')).not.toBeInTheDocument();

    // Tối đa 3 dòng gợi ý theo dõi và không có subline số đếm
    expect(screen.getByText('Trần Bình')).toBeInTheDocument();
    expect(screen.getByText('Lê Chi')).toBeInTheDocument();
    expect(screen.getByText('Phạm Dũng')).toBeInTheDocument();
    expect(screen.queryByText('Đỗ Hà')).not.toBeInTheDocument();
    expect(screen.queryByText(/người theo dõi/i)).not.toBeInTheDocument();
  });

  it('ẩn khối Không gian cá nhân khi không truyền myProfileHref', () => {
    render(
      <CommunitySidebar
        searchQuery=""
        onChangeSearchQuery={() => {}}
        activeTab={CommunityTabKey.ALL}
        onChangeTab={() => {}}
        selectedTag={null}
        onSelectTag={() => {}}
        popularTags={[]}
        suggestedMembers={[]}
        isAuthorFollowed={() => false}
        onToggleFollowMember={() => {}}
      />,
    );

    expect(screen.queryByRole('link', { name: 'Hồ sơ của tôi' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Quản lý bài viết' })).not.toBeInTheDocument();
  });

  it('BlogComposerBar Việt hóa lời nhắc và có nút Bài viết của tôi', () => {
    render(<BlogComposerBar />);

    expect(
      screen.getByText('Chia sẻ góc nhìn lịch sử của bạn, Nguyễn An...'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bài viết của tôi' })).toHaveAttribute(
      'href',
      '/cong-dong/thanh-vien/nguyen-an?tab=manage',
    );
  });
});
