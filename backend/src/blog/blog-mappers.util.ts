import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  ContentStatus,
  PostCommentStatus,
  PostType,
  ReportActionTaken,
  UserRole,
} from '@prisma/client';
import { ROLE_GROUPS } from '../common/access/access.constant';
import type { PrismaService } from '../common/services/prisma.service';
import type { ListBlogPostsQueryDto } from './dto/blog-post.dto';

export function formatUserDisplayName(user: {
  username: string;
  userProfile?: { firstName?: string | null; lastName?: string | null } | null;
}): string {
  const full = [user.userProfile?.firstName, user.userProfile?.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();
  return full || user.username;
}

export async function ensureBlogPostExists(
  prisma: PrismaService,
  postId: string,
): Promise<void> {
  const post = await prisma.blogPost.findUnique({ where: { id: postId } });
  if (!post) {
    throw new NotFoundException(`Bài viết ${postId} không tồn tại`);
  }
}

export async function ensureAuthUserExists(
  prisma: PrismaService,
  userId: string,
): Promise<void> {
  const user = await prisma.authUser.findUnique({ where: { id: userId } });
  if (!user) {
    throw new NotFoundException(`Người dùng ${userId} không tồn tại`);
  }
}

export function mapBlogPost(post: any) {
  return {
    id: post.id,
    postType: post.postType ?? 'QUICK_POST',
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt ?? null,
    coverImageUrl: post.coverImageUrl ?? null,
    contentBlocks: post.contentBlocks ?? [],
    status: post.status,
    rejectionReason: post.rejectionReason ?? null,
    isFeatured: post.isFeatured ?? false,
    likeCount: post.likeCount ?? 0,
    commentCount: post.commentCount ?? 0,
    viewCount: post.viewCount ?? 0,
    publishedAt: post.publishedAt ?? null,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: post.author
      ? {
          id: post.author.id,
          username: post.author.username,
          role: post.author.role ?? null,
          displayName: formatUserDisplayName({
            username: String(post.author.username ?? ''),
            userProfile: post.author.userProfile as
              | { firstName?: string | null; lastName?: string | null }
              | null
              | undefined,
          }),
          bio: post.author.userProfile?.bio ?? null,
          avatarUrl: post.author.userProfile?.avatarUrl ?? null,
          followerCount: post.author._count?.followers ?? 0,
        }
      : null,
  };
}

export function mapBlogComment(comment: any) {
  return {
    id: comment.id,
    postId: comment.postId ?? comment.articleId ?? null,
    articleId: comment.postId ?? comment.articleId ?? null,
    authorId: comment.authorId,
    parentId: comment.parentId ?? null,
    content: comment.deletedAt
      ? '[Bình luận đã bị xóa]'
      : (comment.content ?? ''),
    status: comment.status ?? PostCommentStatus.VISIBLE,
    likeCount: comment.likeCount ?? 0,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    deletedAt: comment.deletedAt ?? null,
    author: comment.author
      ? {
          id: comment.author.id,
          username: comment.author.username,
        }
      : null,
    replies: Array.isArray(comment.replies)
      ? comment.replies.map((reply: any) => ({
          id: reply.id,
          authorId: reply.authorId,
          parentId: reply.parentId,
          author: reply.author
            ? { id: reply.author.id, username: reply.author.username }
            : null,
          content: reply.deletedAt
            ? '[Bình luận đã bị xóa]'
            : (reply.content ?? ''),
          createdAt: reply.createdAt,
          updatedAt: reply.updatedAt,
          likeCount: reply.likeCount ?? 0,
        }))
      : [],
  };
}

function parseTagsList(rawTags: unknown): string[] {
  if (!Array.isArray(rawTags)) return [];
  const tags: string[] = [];
  for (const t of rawTags) {
    const rawTag: unknown =
      typeof t === 'string'
        ? t
        : typeof t === 'object' && t !== null && 'name' in t
          ? (t as Record<string, unknown>).name
          : '';
    const tagStr =
      typeof rawTag === 'string' ? rawTag.trim().replace(/^#/, '') : '';
    if (tagStr) tags.push(tagStr);
  }
  return tags;
}

function extractTagsAndSharedBlogsFromBlocks(contentBlocks: unknown) {
  let sharedBlogCount = 0;
  const tags: string[] = [];
  if (!Array.isArray(contentBlocks)) return { sharedBlogCount, tags };

  for (const raw of contentBlocks) {
    if (!raw || typeof raw !== 'object') continue;
    const block = raw as Record<string, any>;
    if (block.type !== 'meta' && block.kind !== 'metadata') continue;

    const meta = (
      block.metadata && typeof block.metadata === 'object'
        ? block.metadata
        : block
    ) as Record<string, any>;

    if (meta.sharedBlog?.slug) sharedBlogCount += 1;
    tags.push(...parseTagsList(meta.tags));
  }

  return { sharedBlogCount, tags };
}

export function computeCommunityContributionStats(
  mappedPosts: Array<{
    likeCount?: number | null;
    commentCount?: number | null;
    viewCount?: number | null;
    contentBlocks?: unknown;
  }>,
) {
  let sharedBlogCount = 0;
  let totalLikesReceived = 0;
  let totalCommentsReceived = 0;
  let totalViewsReceived = 0;
  const topicCounts = new Map<string, number>();

  for (const p of mappedPosts) {
    totalLikesReceived += p.likeCount ?? 0;
    totalCommentsReceived += p.commentCount ?? 0;
    totalViewsReceived += p.viewCount ?? 0;

    const metaInfo = extractTagsAndSharedBlogsFromBlocks(p.contentBlocks);
    sharedBlogCount += metaInfo.sharedBlogCount;
    for (const tag of metaInfo.tags) {
      topicCounts.set(tag, (topicCounts.get(tag) || 0) + 1);
    }
  }

  const topTopics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag, count]) => ({ tag, count }));

  return {
    postCount: mappedPosts.length,
    sharedBlogCount,
    totalLikesReceived,
    totalCommentsReceived,
    totalViewsReceived,
    topTopics,
  };
}

const DEFAULT_BLOG_PAGE_LIMIT = 12;

const AUTHOR_LONG_FORM_STATUSES = new Set<ContentStatus>([
  ContentStatus.DRAFT,
  ContentStatus.PENDING_REVIEW,
]);

export function orderBlogPosts<
  T extends {
    likeCount?: number | null;
    commentCount?: number | null;
    viewCount?: number | null;
    publishedAt?: Date | string | null;
    createdAt: Date | string;
  },
>(posts: T[], sort?: string): T[] {
  if (sort !== 'trending') return posts;
  const now = Date.now();
  const scoreOf = (post: T) => {
    const engagement =
      (post.likeCount ?? 0) * 2 +
      (post.commentCount ?? 0) * 3 +
      (post.viewCount ?? 0) * 0.1;
    const ageDays = Math.max(
      0,
      (now - new Date(post.publishedAt ?? post.createdAt).getTime()) /
        86_400_000,
    );
    return engagement / Math.pow(ageDays + 1, 0.5) - ageDays * 0.05;
  };
  return [...posts].sort((a, b) => scoreOf(b) - scoreOf(a));
}

export function sliceBlogPostsByCursor<T extends { id: string }>(
  posts: T[],
  query?: ListBlogPostsQueryDto,
): T[] {
  if (!query?.cursor && !query?.limit) return posts;
  const limit = Math.min(
    Math.max(Number(query?.limit) || DEFAULT_BLOG_PAGE_LIMIT, 1),
    50,
  );
  let startIndex = 0;
  if (query?.cursor) {
    const cursorIdx = posts.findIndex((p) => p.id === query.cursor);
    startIndex = cursorIdx >= 0 ? cursorIdx + 1 : posts.length;
  }
  return posts.slice(startIndex, startIndex + limit);
}

const ADMIN_MODIFIABLE_AUTHOR_ROLES = new Set<string>([
  UserRole.USER,
  UserRole.MODERATOR,
]);

/**
 * Chuẩn RBAC sửa/gỡ bài viết trên Cộng đồng & Blog:
 * - Chủ bài viết: luôn được sửa/gỡ bài của chính mình.
 * - SUPERADMIN: được sửa/gỡ mọi bài.
 * - ADMIN (Reviewer): được sửa/gỡ bài của USER và MODERATOR (không gỡ bài của ADMIN khác hoặc SUPERADMIN).
 * - MODERATOR (Editor) & USER: chỉ được sửa/gỡ bài của chính mình.
 */
export function assertCanModifyBlogPost(
  authorId: string,
  requesterId: string,
  requesterRole: string,
  authorRole?: string | null,
): void {
  if (authorId === requesterId) {
    return;
  }
  if (requesterRole === (UserRole.SUPERADMIN as string)) {
    return;
  }
  if (requesterRole === (UserRole.ADMIN as string)) {
    if (!authorRole || ADMIN_MODIFIABLE_AUTHOR_ROLES.has(authorRole)) {
      return;
    }
    throw new ForbiddenException(
      'Người duyệt không có quyền sửa hoặc xóa bài viết của Quản trị viên.',
    );
  }
  throw new ForbiddenException('Bạn không có quyền sửa hoặc xóa bài viết này.');
}

export const COMMUNITY_POST_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

export function assertWithinCommunityEditWindow(
  postType: PostType,
  status: ContentStatus,
  createdAt: Date,
  requesterRole: string,
): void {
  if (requesterRole === (UserRole.SUPERADMIN as string)) {
    return;
  }
  if (
    postType === PostType.QUICK_POST &&
    status === ContentStatus.PUBLISHED &&
    Date.now() - createdAt.getTime() > COMMUNITY_POST_EDIT_WINDOW_MS
  ) {
    throw new ForbiddenException(
      'Bài đăng Cộng đồng chỉ được chỉnh sửa trong vòng 24 giờ kể từ lúc đăng.',
    );
  }
}

export function assertCanSetBlogPublication(
  postType: PostType,
  dto: { status?: ContentStatus; isFeatured?: boolean },
  requesterRole: string,
): void {
  if ((ROLE_GROUPS.REVIEWERS as readonly string[]).includes(requesterRole)) {
    return;
  }
  if (dto.isFeatured) {
    throw new ForbiddenException('Chỉ người duyệt mới được đặt bài nổi bật.');
  }
  if (
    postType === PostType.LONG_FORM &&
    dto.status &&
    !AUTHOR_LONG_FORM_STATUSES.has(dto.status)
  ) {
    throw new ForbiddenException(
      'Bài viết chuyên khảo phải được người duyệt xuất bản.',
    );
  }
}

export enum BlogModerationSource {
  AI_SCAN = 'AI_SCAN',
  REVIEWER = 'REVIEWER',
}

const AI_HIDDEN_ACTIONS = new Set<ReportActionTaken>([
  ReportActionTaken.AUTO_HIDDEN,
  ReportActionTaken.CONFIRMED_REMOVED,
]);

export interface AiScanReportSnapshot {
  targetId: string;
  actionTaken: ReportActionTaken;
  aiReasons: unknown;
}

export interface PostModerationMeta {
  aiAutoHidden: boolean;
  moderationSource: BlogModerationSource | null;
  moderationReason: string | null;
}

function normalizeOptionalText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function extractAiViolationReason(aiReasons: unknown): string | null {
  if (
    !aiReasons ||
    typeof aiReasons !== 'object' ||
    Array.isArray(aiReasons) ||
    !('violationReasonVi' in aiReasons)
  ) {
    return null;
  }
  return normalizeOptionalText(aiReasons.violationReasonVi);
}

export function resolvePostModerationMeta(
  post: { status: ContentStatus; rejectionReason?: string | null },
  latestAiReport?: AiScanReportSnapshot,
): PostModerationMeta {
  const reviewerReason = normalizeOptionalText(post.rejectionReason);
  const aiAutoHidden =
    post.status === ContentStatus.REJECTED &&
    latestAiReport !== undefined &&
    AI_HIDDEN_ACTIONS.has(latestAiReport.actionTaken);

  if (reviewerReason) {
    return {
      aiAutoHidden,
      moderationSource: BlogModerationSource.REVIEWER,
      moderationReason: reviewerReason,
    };
  }
  if (aiAutoHidden) {
    return {
      aiAutoHidden: true,
      moderationSource: BlogModerationSource.AI_SCAN,
      moderationReason: extractAiViolationReason(latestAiReport.aiReasons),
    };
  }
  return {
    aiAutoHidden: false,
    moderationSource: null,
    moderationReason: null,
  };
}
