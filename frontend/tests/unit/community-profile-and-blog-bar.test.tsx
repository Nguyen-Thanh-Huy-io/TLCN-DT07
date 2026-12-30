import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, UserRole } from '@/constants/enums';
import type { CommunityMemberProfile, MyManagedPost } from '@/features/community/api';
import { CommunityPostType } from '@/features/community/api';

let mockSearchParams = new URLSearchParams();
const mockUseAuthSession = vi.fn();
const mockGetMyPosts = vi.fn();
const mockGetCommunityProfile = vi.fn();
const mockGetMyCommunityProfile = vi.fn();
const mockGetSuggestedMembers = vi.fn();
const mockBlogUpdate = vi.fn();

vi.mock('@/services/entities/dashboard.service', async () => {
  const actual = await vi.importActual<typeof import('@/services/entities/dashboard.service')>(
    '@/services/entities/dashboard.service',
  );
  return {
    ...actual,
    BlogApiService: {
      ...actual.BlogApiService,
      update: (...args: unknown[]) => mockBlogUpdate(...args),
    },
  };
});

vi.mock('next/navigation', () => ({
  useSearchParams: () => mockSearchParams,
}));

vi.mock('socket.io-client', () => ({
  io: () => ({
    on: vi.fn(),
    disconnect: vi.fn(),
  }),
}));

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUseAuthSession(),
}));

vi.mock('@/features/community/components/QuickComposer', () => ({
  QuickComposer: () => null,
}));

vi.mock('@/features/community/api', async () => {
  const actual = await vi.importActual<typeof import('@/features/community/api')>(
    '@/features/community/api',
  );
  return {
    ...actual,
    CommunityApi: {
      ...actual.CommunityApi,
      getMyPosts: (...args: unknown[]) => mockGetMyPosts(...args),
      getCommunityProfile: (...args: unknown[]) => mockGetCommunityProfile(...args),
      getMyCommunityProfile: (...args: unknown[]) => mockGetMyCommunityProfile(...args),
      getSuggestedMembers: (...args: unknown[]) => mockGetSuggestedMembers(...args),
    },
  };
});

import { CommunityProfileView } from '@/features/community/components/CommunityProfileView';
import { MyPostsManagementTab } from '@/features/community/components/MyPostsManagementTab';
import { BlogComposerBar } from '@/features/blog/components/BlogLandingParts';

function makeProfile(overrides: Partial<CommunityMemberProfile> = {}): CommunityMemberProfile {
  return {
    user: {
      id: 'user-1',
      username: 'minhkhoi',
      displayName: 'Minh Khôi',
      firstName: 'Minh',
      lastName: 'Khôi',
      role: UserRole.USER,
      bio: 'Nghiên cứu lịch sử Việt Nam cổ trung đại.',
      avatarUrl: null,
      joinedAt: '2026-08-01T00:00:00.000Z',
    },
    stats: {
      postCount: 2,
      sharedBlogCount: 0,
      questionPostCount: 2,
      publishedArticlesCount: 0,
      publishedLessonsCount: 0,
      followerCount: 5,
      followingCount: 3,
      totalLikesReceived: 10,
      totalCommentsReceived: 4,
      totalViewsReceived: 120,
    },
    topTopics: [{ tag: 'tran', count: 2 }],
    followedByMe: false,
    isMe: false,
    posts: [],
    bookmarkedPosts: [],
    followers: [],
    following: [],
    publishedArticles: [],
    publishedLessons: [],
    ...overrides,
  };
}

function makeManagedPost(overrides: Partial<MyManagedPost> = {}): MyManagedPost {
  return {
    id: 'post-1',
    title: 'Khảo sát di tích Bạch Đằng',
    slug: 'khao-sat-di-tich-bach-dang',
    excerpt: 'Tổng hợp tư liệu khảo cổ về bãi cọc Bạch Đằng.',
    coverImageUrl: null,
    contentBlocks: [],
    status: ContentStatus.PUBLISHED,
    postType: CommunityPostType.LONG_FORM,
    isFeatured: false,
    likeCount: 0,
    commentCount: 0,
    viewCount: 12,
    likedByMe: false,
    bookmarkedByMe: false,
    publishedAt: '2026-09-01T00:00:00.000Z',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-02T00:00:00.000Z',
    author: {
      id: 'user-1',
      username: 'minhkhoi',
      displayName: 'Minh Khôi',
      role: UserRole.USER,
      bio: null,
      avatarUrl: null,
      followerCount: 5,
      followedByMe: false,
    },
    previewComment: null,
    ...overrides,
  };
}

describe('CommunityProfileView tabs deduplication', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockGetSuggestedMembers.mockResolvedValue([]);
    mockGetMyPosts.mockResolvedValue([makeManagedPost()]);
    mockGetCommunityProfile.mockResolvedValue(makeProfile({ isMe: false }));
    mockGetMyCommunityProfile.mockResolvedValue(makeProfile({ isMe: true }));
  });

  it('hiển thị đúng 4 tab bắt đầu bằng "Bài viết của tôi" và không trùng "Bài đã đăng" khi isMe=true', async () => {
    mockUseAuthSession.mockReturnValue({
      id: 'user-1',
      username: 'minhkhoi',
      displayName: 'Minh Khôi',
    });

    const profile = makeProfile({ isMe: true });
    mockGetCommunityProfile.mockResolvedValue(profile);

    render(<CommunityProfileView initialProfile={profile} identifier="minhkhoi" />);

    const myPostsTab = screen.getByRole('button', { name: /Bài viết của tôi/i });
    const savedTab = screen.getByRole('button', { name: /Đã lưu/i });
    const followersTab = screen.getByRole('button', { name: /Người theo dõi/i });
    const followingTab = screen.getByRole('button', { name: /Đang theo dõi/i });

    expect(myPostsTab).toBeInTheDocument();
    expect(savedTab).toBeInTheDocument();
    expect(followersTab).toBeInTheDocument();
    expect(followingTab).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bài đã đăng/i })).not.toBeInTheDocument();

    expect(
      myPostsTab.compareDocumentPosition(savedTab) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      savedTab.compareDocumentPosition(followersTab) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      followersTab.compareDocumentPosition(followingTab) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText('Khảo sát di tích Bạch Đằng')).toBeInTheDocument();
    });
  });

  it('ánh xạ ?tab=posts sang tab quản lý bài viết khi isMe=true', async () => {
    mockSearchParams = new URLSearchParams('tab=posts');
    mockUseAuthSession.mockReturnValue({
      id: 'user-1',
      username: 'minhkhoi',
      displayName: 'Minh Khôi',
    });

    const profile = makeProfile({ isMe: true });
    mockGetCommunityProfile.mockResolvedValue(profile);

    render(<CommunityProfileView initialProfile={profile} identifier="minhkhoi" />);

    await waitFor(() => {
      expect(screen.getByText('Khảo sát di tích Bạch Đằng')).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Bài đã đăng/i })).not.toBeInTheDocument();
  });

  it('hiển thị đúng 3 tab công khai bắt đầu bằng "Bài đã đăng" khi isMe=false', () => {
    mockUseAuthSession.mockReturnValue({
      id: 'viewer-2',
      username: 'banhoc',
      displayName: 'Bạn Học',
    });

    const profile = makeProfile({ isMe: false });
    render(<CommunityProfileView initialProfile={profile} identifier="minhkhoi" />);

    const postsTab = screen.getByRole('button', { name: /Bài đã đăng/i });
    const followersTab = screen.getByRole('button', { name: /Người theo dõi/i });
    const followingTab = screen.getByRole('button', { name: /Đang theo dõi/i });

    expect(postsTab).toBeInTheDocument();
    expect(followersTab).toBeInTheDocument();
    expect(followingTab).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bài viết của tôi/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Đã lưu/i })).not.toBeInTheDocument();

    expect(
      postsTab.compareDocumentPosition(followersTab) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      followersTab.compareDocumentPosition(followingTab) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});

describe('BlogComposerBar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('không gắn username thô vào lời nhắc khi tài khoản thiếu displayName', () => {
    mockUseAuthSession.mockReturnValue({
      id: 'rev-2',
      username: 'reviewer2',
      displayName: '',
    });

    render(<BlogComposerBar />);

    const createLink = screen.getByRole('link', {
      name: 'Chia sẻ góc nhìn lịch sử của bạn...',
    });
    expect(createLink).toHaveAttribute('href', '/blog/create');
    expect(createLink.textContent).not.toContain('reviewer2');
    expect(screen.getByRole('link', { name: /Bài viết của tôi/i })).toHaveAttribute(
      'href',
      '/cong-dong/thanh-vien/reviewer2?tab=manage',
    );
  });

  it('dùng displayName khi có sẵn', () => {
    mockUseAuthSession.mockReturnValue({
      id: 'user-1',
      username: 'minhkhoi',
      displayName: 'Minh Khôi',
    });

    render(<BlogComposerBar />);

    expect(
      screen.getByRole('link', { name: 'Chia sẻ góc nhìn lịch sử của bạn, Minh Khôi...' }),
    ).toHaveAttribute('href', '/blog/create');
  });

  it('ẩn liên kết "Bài viết của tôi" khi chưa đăng nhập', () => {
    mockUseAuthSession.mockReturnValue(null);

    render(<BlogComposerBar />);

    expect(
      screen.getByRole('link', { name: 'Chia sẻ góc nhìn lịch sử của bạn...' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Bài viết của tôi/i })).not.toBeInTheDocument();
  });
});

describe('MyPostsManagementTab re-review hint and edit links', () => {
  beforeEach(() => {
    mockUseAuthSession.mockReturnValue({
      id: 'user-1',
      username: 'minhkhoi',
      displayName: 'Minh Khôi',
      role: UserRole.USER,
    });
  });

  it('liên kết "Chỉnh sửa" bài Blog LONG_FORM tới /blog/create?edit=<id> và hiện gợi ý gửi duyệt lại khi đã xuất bản', () => {
    render(
      <MyPostsManagementTab
        posts={[makeManagedPost({ id: 'blog-pub-1', status: ContentStatus.PUBLISHED, postType: CommunityPostType.LONG_FORM })]}
        isLoading={false}
        onRefresh={async () => {}}
      />,
    );

    const editLink = screen.getByRole('link', { name: /Chỉnh sửa/i });
    expect(editLink).toHaveAttribute('href', '/blog/create?edit=blog-pub-1');
    expect(editLink).toHaveAttribute('title', 'Sửa bài đã đăng sẽ gửi duyệt lại');
    expect(screen.getByText('Sửa bài đã đăng sẽ gửi duyệt lại')).toBeInTheDocument();
  });

  it('ẩn gợi ý "Sửa bài đã đăng sẽ gửi duyệt lại" khi người dùng là ADMIN', () => {
    mockUseAuthSession.mockReturnValue({
      id: 'admin-1',
      username: 'admin',
      displayName: 'Quản trị viên',
      role: UserRole.ADMIN,
    });

    render(
      <MyPostsManagementTab
        posts={[makeManagedPost({ id: 'blog-pub-admin', status: ContentStatus.PUBLISHED, postType: CommunityPostType.LONG_FORM })]}
        isLoading={false}
        onRefresh={async () => {}}
      />,
    );

    const editLink = screen.getByRole('link', { name: /Chỉnh sửa/i });
    expect(editLink).toHaveAttribute('href', '/blog/create?edit=blog-pub-admin');
    expect(editLink).not.toHaveAttribute('title');
    expect(screen.queryByText('Sửa bài đã đăng sẽ gửi duyệt lại')).not.toBeInTheDocument();
  });

  it('liên kết "Chỉnh sửa" cho các bài LONG_FORM ở trạng thái DRAFT, REJECTED, AI_HIDDEN', () => {
    render(
      <MyPostsManagementTab
        posts={[
          makeManagedPost({ id: 'blog-draft', title: 'Nháp Blog', status: ContentStatus.DRAFT, postType: CommunityPostType.LONG_FORM }),
          makeManagedPost({ id: 'blog-rej', title: 'Cần sửa Blog', status: ContentStatus.REJECTED, postType: CommunityPostType.LONG_FORM }),
          makeManagedPost({ id: 'blog-ai', title: 'AI ẩn Blog', status: ContentStatus.PUBLISHED, aiAutoHidden: true, postType: CommunityPostType.LONG_FORM }),
        ]}
        isLoading={false}
        onRefresh={async () => {}}
      />,
    );

    const editLinks = screen.getAllByRole('link', { name: /Chỉnh sửa/i });
    expect(editLinks.map((el) => el.getAttribute('href'))).toEqual([
      '/blog/create?edit=blog-draft',
      '/blog/create?edit=blog-rej',
      '/blog/create?edit=blog-ai',
    ]);
    const previewLinks = screen.getAllByRole('link', { name: /Xem trước/i });
    expect(previewLinks.map((el) => el.getAttribute('href'))).toEqual([
      '/blog/preview/blog-draft',
      '/blog/preview/blog-rej',
    ]);
  });

  it('ẩn nút "Chỉnh sửa", hiển thị nút "Xem trước" và "Thu hồi về nháp" cho bài Blog LONG_FORM đang PENDING_REVIEW', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    mockBlogUpdate.mockResolvedValueOnce({ id: 'blog-pend', status: ContentStatus.DRAFT });

    render(
      <MyPostsManagementTab
        posts={[makeManagedPost({ id: 'blog-pend', status: ContentStatus.PENDING_REVIEW, postType: CommunityPostType.LONG_FORM })]}
        isLoading={false}
        onRefresh={onRefresh}
      />,
    );

    expect(screen.queryByRole('link', { name: /Chỉnh sửa/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chỉnh sửa/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Xem trước/i })).toHaveAttribute(
      'href',
      '/blog/preview/blog-pend',
    );

    const withdrawBtn = screen.getByRole('button', { name: /Thu hồi về nháp/i });
    await user.click(withdrawBtn);

    await waitFor(() => {
      expect(mockBlogUpdate).toHaveBeenCalledWith('blog-pend', { status: ContentStatus.DRAFT });
      expect(onRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it('không hiển thị nút "Thu hồi về nháp" ở bài Blog PUBLISHED hoặc ARCHIVED', () => {
    render(
      <MyPostsManagementTab
        posts={[
          makeManagedPost({ id: 'blog-pub-no-wd', status: ContentStatus.PUBLISHED, postType: CommunityPostType.LONG_FORM }),
          makeManagedPost({ id: 'blog-arch-no-wd', status: ContentStatus.ARCHIVED, postType: CommunityPostType.LONG_FORM }),
        ]}
        isLoading={false}
        onRefresh={async () => {}}
      />,
    );

    expect(screen.queryByRole('button', { name: /Thu hồi về nháp/i })).not.toBeInTheDocument();
  });

  it('giữ nguyên nút "Chỉnh sửa" dạng button cho QUICK_POST và không hiển thị gợi ý gửi duyệt lại', () => {
    render(
      <MyPostsManagementTab
        posts={[makeManagedPost({ id: 'post-2', status: ContentStatus.PUBLISHED, postType: CommunityPostType.QUICK_POST })]}
        isLoading={false}
        onRefresh={async () => {}}
      />,
    );

    const editBtn = screen.getByRole('button', { name: /Chỉnh sửa/i });
    expect(editBtn).not.toHaveAttribute('title');
    expect(screen.queryByRole('link', { name: /Chỉnh sửa/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Sửa bài đã đăng sẽ gửi duyệt lại')).not.toBeInTheDocument();
  });

  it('hiển thị trạng thái "Đã bị gỡ", lý do gỡ của quản trị viên, ẩn "Chỉnh sửa" và giữ nút "Xóa" cho bài ARCHIVED', () => {
    render(
      <MyPostsManagementTab
        posts={[
          makeManagedPost({
            id: 'blog-archived-1',
            title: 'Bài viết vi phạm quy định',
            status: ContentStatus.ARCHIVED,
            postType: CommunityPostType.LONG_FORM,
            moderationReason: 'Nội dung thiếu nguồn kiểm chứng lịch sử.',
          }),
        ]}
        isLoading={false}
        onRefresh={async () => {}}
      />,
    );

    const statusSelect = screen.getByRole('combobox', { name: 'Lọc theo trạng thái' });
    const optionTexts = Array.from(statusSelect.querySelectorAll('option')).map((o) => o.textContent);
    expect(optionTexts).toContain('Đã bị gỡ');
    expect(optionTexts.every((text) => !/\(\d+\)/.test(text ?? ''))).toBe(true);
    expect(screen.getByText('Đã bị gỡ', { selector: 'span' })).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Quản trị viên đã gỡ bài viết:');
    expect(alert).toHaveTextContent('Nội dung thiếu nguồn kiểm chứng lịch sử.');
    expect(screen.queryByRole('link', { name: /Chỉnh sửa/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Chỉnh sửa/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Xóa/i })).toBeInTheDocument();
  });
});
