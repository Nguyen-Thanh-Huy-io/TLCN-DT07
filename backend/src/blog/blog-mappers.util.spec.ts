import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  ContentStatus,
  PostCommentStatus,
  PostType,
  UserRole,
} from '@prisma/client';
import type { PrismaService } from '../common/services/prisma.service';
import {
  assertCanModifyBlogPost,
  assertCanSetBlogPublication,
  assertWithinCommunityEditWindow,
  BlogModerationSource,
  COMMUNITY_POST_EDIT_WINDOW_MS,
  computeCommunityContributionStats,
  ensureAuthUserExists,
  ensureBlogPostExists,
  formatUserDisplayName,
  mapBlogComment,
  mapBlogPost,
  orderBlogPosts,
  resolvePostModerationMeta,
  sliceBlogPostsByCursor,
} from './blog-mappers.util';

describe('blog-mappers.util', () => {
  it('formatUserDisplayName handles profile names and username fallback', () => {
    expect(
      formatUserDisplayName({
        username: 'u1',
        userProfile: { firstName: 'Nguyễn', lastName: 'Huy' },
      }),
    ).toBe('Nguyễn Huy');
    expect(
      formatUserDisplayName({
        username: 'u2',
        userProfile: { firstName: null, lastName: null },
      }),
    ).toBe('u2');
    expect(formatUserDisplayName({ username: 'u3', userProfile: null })).toBe(
      'u3',
    );
  });

  it('ensureBlogPostExists and ensureAuthUserExists throw NotFoundException when missing', async () => {
    const prisma = {
      blogPost: { findUnique: jest.fn() },
      authUser: { findUnique: jest.fn() },
    } as unknown as PrismaService;

    (prisma.blogPost.findUnique as jest.Mock).mockResolvedValueOnce(null);
    await expect(ensureBlogPostExists(prisma, 'p1')).rejects.toThrow(
      NotFoundException,
    );
    (prisma.blogPost.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'p1',
    });
    await expect(ensureBlogPostExists(prisma, 'p1')).resolves.toBeUndefined();

    (prisma.authUser.findUnique as jest.Mock).mockResolvedValueOnce(null);
    await expect(ensureAuthUserExists(prisma, 'u1')).rejects.toThrow(
      NotFoundException,
    );
    (prisma.authUser.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'u1',
    });
    await expect(ensureAuthUserExists(prisma, 'u1')).resolves.toBeUndefined();
  });

  it('mapBlogPost handles both minimal and full post objects', () => {
    const now = new Date();
    const minimal = mapBlogPost({
      id: 'p1',
      title: 'T1',
      slug: 't1',
      status: ContentStatus.PUBLISHED,
      createdAt: now,
      updatedAt: now,
    });
    expect(minimal).toMatchObject({
      postType: 'QUICK_POST',
      excerpt: null,
      coverImageUrl: null,
      contentBlocks: [],
      isFeatured: false,
      likeCount: 0,
      commentCount: 0,
      viewCount: 0,
      publishedAt: null,
      author: null,
    });

    const full = mapBlogPost({
      id: 'p2',
      postType: PostType.LONG_FORM,
      title: 'T2',
      slug: 't2',
      excerpt: 'Ex',
      coverImageUrl: '/uploads/cover.jpg',
      contentBlocks: [{ type: 'p' }],
      status: ContentStatus.PUBLISHED,
      isFeatured: true,
      likeCount: 5,
      commentCount: 3,
      viewCount: 100,
      publishedAt: now,
      createdAt: now,
      updatedAt: now,
      author: {
        id: 'u1',
        username: 'author1',
        role: UserRole.MODERATOR,
        userProfile: {
          firstName: 'Trần',
          lastName: 'A',
          bio: 'Bio',
          avatarUrl: '/uploads/av.jpg',
        },
        _count: { followers: 12 },
      },
    });
    expect(full.author).toMatchObject({
      displayName: 'Trần A',
      bio: 'Bio',
      avatarUrl: '/uploads/av.jpg',
      followerCount: 12,
    });

    const bareAuthor = mapBlogPost({
      id: 'p3',
      title: 'T3',
      slug: 't3',
      status: ContentStatus.DRAFT,
      createdAt: now,
      updatedAt: now,
      author: { id: 'u2' },
    });
    expect(bareAuthor.author).toMatchObject({
      role: null,
      bio: null,
      avatarUrl: null,
      followerCount: 0,
    });
  });

  it('mapBlogComment handles deleted comments, missing author, articleId fallback, and nested replies', () => {
    const now = new Date();
    const deleted = mapBlogComment({
      id: 'c1',
      articleId: 'a1',
      authorId: 'u1',
      deletedAt: now,
      createdAt: now,
      updatedAt: now,
      replies: [
        {
          id: 'r1',
          authorId: 'u2',
          parentId: 'c1',
          deletedAt: now,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'r2',
          authorId: 'u3',
          parentId: 'c1',
          author: { id: 'u3', username: 'rep' },
          content: 'Reply text',
          likeCount: 2,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'r3',
          authorId: 'u4',
          parentId: 'c1',
          createdAt: now,
          updatedAt: now,
        },
      ],
    });
    expect(deleted.postId).toBe('a1');
    expect(deleted.content).toBe('[Bình luận đã bị xóa]');
    expect(deleted.status).toBe(PostCommentStatus.VISIBLE);
    expect(deleted.author).toBeNull();
    expect(deleted.replies[0].content).toBe('[Bình luận đã bị xóa]');
    expect(deleted.replies[0].author).toBeNull();
    expect(deleted.replies[1].content).toBe('Reply text');
    expect(deleted.replies[2].content).toBe('');

    const visible = mapBlogComment({
      id: 'c2',
      postId: 'p1',
      authorId: 'u1',
      parentId: 'c0',
      content: 'Hello',
      status: PostCommentStatus.REMOVED,
      likeCount: 4,
      author: { id: 'u1', username: 'user1' },
      createdAt: now,
      updatedAt: now,
    });
    expect(visible.postId).toBe('p1');
    expect(visible.content).toBe('Hello');
    expect(visible.replies).toEqual([]);
  });

  it('computeCommunityContributionStats aggregates likes, comments, views, shared blogs, and tags', () => {
    const stats = computeCommunityContributionStats([
      {
        likeCount: 10,
        commentCount: 4,
        viewCount: 50,
        contentBlocks: [
          null,
          { type: 'paragraph', text: 'skip' },
          {
            type: 'meta',
            sharedBlog: { slug: 'blog-1' },
            tags: ['#LịchSử', { name: 'Nhà Trần' }, { bad: true }, '  '],
          },
          {
            kind: 'metadata',
            metadata: {
              sharedBlog: { slug: 'blog-2' },
              tags: ['LịchSử', 'Bạch Đằng'],
            },
          },
          {
            type: 'meta',
            tags: 'not-an-array',
          },
        ],
      },
      {
        contentBlocks: 'not-array',
      },
    ]);

    expect(stats.postCount).toBe(2);
    expect(stats.sharedBlogCount).toBe(2);
    expect(stats.totalLikesReceived).toBe(10);
    expect(stats.totalCommentsReceived).toBe(4);
    expect(stats.totalViewsReceived).toBe(50);
    expect(stats.topTopics[0]).toEqual({ tag: 'LịchSử', count: 2 });
  });

  it('orderBlogPosts sorts by trending score and leaves default order untouched', () => {
    const now = new Date();
    const posts = [
      { id: '1', likeCount: 1, commentCount: 0, viewCount: 5, createdAt: now },
      {
        id: '2',
        likeCount: 50,
        commentCount: 20,
        viewCount: 200,
        publishedAt: now,
        createdAt: now,
      },
      { id: '3', createdAt: new Date(now.getTime() - 10 * 86_400_000) },
    ];
    expect(orderBlogPosts(posts, 'latest')).toBe(posts);
    const trending = orderBlogPosts(posts, 'trending');
    expect(trending[0].id).toBe('2');
  });

  it('sliceBlogPostsByCursor handles missing query, limit, valid cursor, and unknown cursor', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    expect(sliceBlogPostsByCursor(items)).toBe(items);
    expect(sliceBlogPostsByCursor(items, { limit: 2 })).toEqual([
      { id: 'a' },
      { id: 'b' },
    ]);
    expect(sliceBlogPostsByCursor(items, { cursor: 'b', limit: 2 })).toEqual([
      { id: 'c' },
      { id: 'd' },
    ]);
    expect(sliceBlogPostsByCursor(items, { cursor: 'missing' })).toEqual([]);
  });

  it('RBAC helpers enforce modify, 24h edit window, and publication rules', () => {
    expect(() =>
      assertCanModifyBlogPost('u1', 'u1', UserRole.USER),
    ).not.toThrow();
    expect(() =>
      assertCanModifyBlogPost('u1', 'sa', UserRole.SUPERADMIN),
    ).not.toThrow();
    expect(() =>
      assertCanModifyBlogPost('u1', 'adm', UserRole.ADMIN, UserRole.USER),
    ).not.toThrow();
    expect(() =>
      assertCanModifyBlogPost('u1', 'adm', UserRole.ADMIN, null),
    ).not.toThrow();
    expect(() =>
      assertCanModifyBlogPost('u1', 'adm', UserRole.ADMIN, UserRole.ADMIN),
    ).toThrow(ForbiddenException);
    expect(() => assertCanModifyBlogPost('u1', 'u2', UserRole.USER)).toThrow(
      ForbiddenException,
    );

    const oldDate = new Date(Date.now() - COMMUNITY_POST_EDIT_WINDOW_MS - 1000);
    const freshDate = new Date();
    expect(() =>
      assertWithinCommunityEditWindow(
        PostType.QUICK_POST,
        ContentStatus.PUBLISHED,
        oldDate,
        UserRole.SUPERADMIN,
      ),
    ).not.toThrow();
    expect(() =>
      assertWithinCommunityEditWindow(
        PostType.QUICK_POST,
        ContentStatus.PUBLISHED,
        freshDate,
        UserRole.USER,
      ),
    ).not.toThrow();
    expect(() =>
      assertWithinCommunityEditWindow(
        PostType.QUICK_POST,
        ContentStatus.PUBLISHED,
        oldDate,
        UserRole.USER,
      ),
    ).toThrow(ForbiddenException);

    expect(() =>
      assertCanSetBlogPublication(
        PostType.LONG_FORM,
        { status: ContentStatus.PUBLISHED, isFeatured: true },
        UserRole.ADMIN,
      ),
    ).not.toThrow();
    expect(() =>
      assertCanSetBlogPublication(
        PostType.LONG_FORM,
        { isFeatured: true },
        UserRole.USER,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertCanSetBlogPublication(
        PostType.LONG_FORM,
        { status: ContentStatus.PUBLISHED },
        UserRole.USER,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertCanSetBlogPublication(
        PostType.LONG_FORM,
        { status: ContentStatus.PENDING_REVIEW },
        UserRole.USER,
      ),
    ).not.toThrow();
    expect(() =>
      assertCanSetBlogPublication(
        PostType.LONG_FORM,
        { status: ContentStatus.ARCHIVED },
        UserRole.USER,
      ),
    ).toThrow(ForbiddenException);
  });

  it('resolvePostModerationMeta trả REVIEWER reason cho bài ARCHIVED có lý do gỡ', () => {
    expect(
      resolvePostModerationMeta({
        status: ContentStatus.ARCHIVED,
        rejectionReason: 'Vi phạm tiêu chuẩn cộng đồng',
      }),
    ).toEqual({
      aiAutoHidden: false,
      moderationSource: BlogModerationSource.REVIEWER,
      moderationReason: 'Vi phạm tiêu chuẩn cộng đồng',
    });
  });
});
