import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  ContentStatus,
  NotificationType,
  PostType,
  type Prisma,
  ReportSource,
  ReportTargetType,
} from '@prisma/client';
import { ROLE_GROUPS } from '../common/access/access.constant';
import {
  AUTHOR_FOLLOW_EVENTS,
  AuthorPublishedContentType,
  type AuthorPublishedPayload,
} from '../common/constants/follow-events.constant';
import { PrismaService } from '../common/services/prisma.service';
import { toSlug } from '../common/utils/slug.util';
import { ModerationService } from '../moderation/moderation.service';
import { NotificationService } from '../notification/notification.service';
import { BlogCommentService } from './blog-comment.service';
import {
  BlogFollowService,
  type CommunityMemberDirectoryItem,
  type PaginatedCommunityMembersResult,
} from './blog-follow.service';
import { BlogInteractionService } from './blog-interaction.service';
import {
  type AiScanReportSnapshot,
  assertCanModifyBlogPost,
  assertCanSetBlogPublication,
  assertWithinCommunityEditWindow,
  ensureAuthUserExists,
  mapBlogPost,
  orderBlogPosts,
  resolvePostModerationMeta,
  sliceBlogPostsByCursor,
} from './blog-mappers.util';
import {
  BLOG_MANAGE_DEFAULT_LIMIT,
  BLOG_MANAGE_DEFAULT_PAGE,
  BLOG_MANAGE_MAX_LIMIT,
  BLOG_REVIEW_DEFAULT_LIMIT,
  CreateBlogPostDto,
  ListBlogManageQueryDto,
  ListBlogPostsQueryDto,
  ListBlogReviewQueryDto,
  ReviewBlogPostDto,
  UpdateBlogPostDto,
} from './dto/blog-post.dto';
import { CreateCommentDto, UpdateCommentDto } from './dto/comment.dto';
import {
  ListCommunityMembersQueryDto,
  ReportPostDto,
  UpdateCommunityProfileDto,
} from './dto/interact.dto';

const MANAGEABLE_BLOG_STATUSES: ReadonlySet<ContentStatus> = new Set([
  ContentStatus.PUBLISHED,
  ContentStatus.ARCHIVED,
]);

const REVIEWER_READABLE_BLOG_STATUSES: ReadonlySet<ContentStatus> = new Set([
  ContentStatus.PUBLISHED,
  ContentStatus.ARCHIVED,
  ContentStatus.PENDING_REVIEW,
]);

const BLOG_POST_AUTHOR_SELECT = {
  id: true,
  username: true,
  role: true,
  userProfile: {
    select: {
      bio: true,
      avatarUrl: true,
      firstName: true,
      lastName: true,
    },
  },
  _count: { select: { followers: true } },
} satisfies Prisma.authUserSelect;

@Injectable()
export class BlogService {
  private readonly logger = new Logger(BlogService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly commentService: BlogCommentService,
    private readonly interactionService: BlogInteractionService,
    private readonly followService: BlogFollowService,
    @Optional()
    private readonly moderationService?: ModerationService,
    @Optional()
    private readonly eventEmitter?: EventEmitter2,
  ) {}

  private emitAuthorBlogPublished(post: {
    authorId?: string | null;
    postType?: PostType;
    status?: ContentStatus;
    title: string;
    slug: string;
  }): void {
    if (
      !this.eventEmitter ||
      !post.authorId ||
      post.status !== ContentStatus.PUBLISHED ||
      post.postType !== PostType.LONG_FORM
    ) {
      return;
    }
    const payload: AuthorPublishedPayload = {
      authorId: post.authorId,
      contentType: AuthorPublishedContentType.BLOG,
      title: post.title,
      slug: post.slug,
    };
    this.eventEmitter.emit(AUTHOR_FOLLOW_EVENTS.CONTENT_PUBLISHED, payload);
  }

  async listPosts(viewerId?: string, query?: ListBlogPostsQueryDto) {
    const where: Record<string, any> = { status: ContentStatus.PUBLISHED };
    if (query?.type === 'QUICK_POST' || query?.type === 'LONG_FORM') {
      where.postType = query.type;
    }

    if (query?.author?.trim()) {
      const authorFilter = query.author.trim();
      where.OR = [
        { authorId: authorFilter },
        { author: { username: { equals: authorFilter, mode: 'insensitive' } } },
      ];
    }

    if (query?.followingOnly === 'true') {
      if (!viewerId) return [];
      const followedRows = await this.prisma.userFollow.findMany({
        where: { followerId: viewerId },
        select: { followingId: true },
      });
      const followedIds = followedRows.map((r) => r.followingId);
      if (followedIds.length === 0) return [];
      where.authorId = { in: followedIds };
    }

    const posts = await this.prisma.blogPost.findMany({
      where,
      orderBy: [
        { isFeatured: 'desc' },
        { publishedAt: 'desc' },
        { createdAt: 'desc' },
      ],
      include: {
        author: {
          select: BLOG_POST_AUTHOR_SELECT,
        },
      },
    });

    const ordered = orderBlogPosts(posts, query?.sort);
    const sliced = sliceBlogPostsByCursor(ordered, query);

    const postIds = sliced.map((p) => p.id);
    const authorIds = Array.from(
      new Set(
        sliced
          .map((p) => p.author?.id)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const [flags, previewMap, followedAuthorSet] = await Promise.all([
      this.interactionService.getViewerFlags(postIds, viewerId),
      this.commentService.getPreviewComments(postIds),
      this.followService.getFollowedAuthorSet(authorIds, viewerId),
    ]);

    return sliced.map((post) => {
      const mapped = mapBlogPost(post);
      return {
        ...mapped,
        ...flags(post.id),
        author: mapped.author
          ? {
              ...mapped.author,
              followedByMe: followedAuthorSet.has(String(mapped.author.id)),
            }
          : null,
        previewComment: previewMap.get(post.id) ?? null,
      };
    });
  }

  async getPostById(postId: string) {
    const post = await this.prisma.blogPost.findUnique({
      where: { id: postId },
      include: { author: { select: { id: true, username: true } } },
    });
    if (!post) {
      throw new NotFoundException(`Blog ${postId} không tồn tại`);
    }
    return mapBlogPost(post);
  }

  async getPostByIdForEdit(
    postId: string,
    requesterId: string,
    requesterRole: string,
  ) {
    const post = await this.prisma.blogPost.findUnique({
      where: { id: postId },
      include: { author: { select: BLOG_POST_AUTHOR_SELECT } },
    });
    if (!post) {
      throw new NotFoundException(`Blog ${postId} không tồn tại`);
    }
    const isReviewer = (ROLE_GROUPS.REVIEWERS as readonly string[]).includes(
      requesterRole,
    );
    const canReviewerPreview =
      isReviewer && REVIEWER_READABLE_BLOG_STATUSES.has(post.status);
    if (!canReviewerPreview) {
      assertCanModifyBlogPost(
        post.authorId,
        requesterId,
        requesterRole,
        post.author?.role,
      );
    }
    return mapBlogPost(post);
  }

  async getPostBySlug(slug: string, viewerId?: string) {
    const post = await this.prisma.blogPost.findFirst({
      where: { slug },
      include: { author: { select: { id: true, username: true } } },
    });

    const visibleToViewer =
      post?.status === ContentStatus.PUBLISHED ||
      (Boolean(viewerId) && post?.authorId === viewerId);
    if (!post || !visibleToViewer) {
      throw new NotFoundException(`Blog "${slug}" không tồn tại`);
    }

    const flags = await this.interactionService.getViewerFlags(
      [post.id],
      viewerId,
    );
    return { ...mapBlogPost(post), ...flags(post.id) };
  }

  async createPost(
    authorId: string,
    requesterRole: string,
    dto: CreateBlogPostDto,
  ) {
    assertCanSetBlogPublication(
      dto.postType ?? PostType.QUICK_POST,
      dto,
      requesterRole,
    );
    await ensureAuthUserExists(this.prisma, authorId);

    const normalizedSlug = (dto.slug ?? toSlug(dto.title)).trim();
    const existing = await this.prisma.blogPost.findUnique({
      where: { slug: normalizedSlug },
    });
    if (existing) {
      throw new BadRequestException(`Slug blog "${normalizedSlug}" đã tồn tại`);
    }

    const nextStatus = (dto.status ?? 'DRAFT') as any;
    const post = await this.prisma.blogPost.create({
      data: {
        authorId,
        postType: (dto.postType ?? 'QUICK_POST') as any,
        title: dto.title.trim(),
        slug: normalizedSlug,
        excerpt: dto.excerpt?.trim() ?? null,
        coverImageUrl: dto.coverImageUrl ?? null,
        contentBlocks: (dto.contentBlocks as any) ?? [],
        status: nextStatus,
        isFeatured: dto.isFeatured ?? false,
        publishedAt: dto.publishedAt
          ? new Date(dto.publishedAt)
          : nextStatus === 'PUBLISHED'
            ? new Date()
            : null,
      },
      include: { author: { select: { id: true, username: true } } },
    });

    this.moderationService?.enqueueScan(ReportTargetType.POST, post.id);
    this.emitAuthorBlogPublished(post);

    return mapBlogPost(post);
  }

  async updatePost(
    postId: string,
    dto: UpdateBlogPostDto,
    requesterId: string,
    requesterRole: string,
  ) {
    const existing = await this.prisma.blogPost.findUnique({
      where: { id: postId },
      include: { author: { select: { role: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Blog ${postId} không tồn tại`);
    }
    assertCanModifyBlogPost(
      existing.authorId,
      requesterId,
      requesterRole,
      existing.author?.role,
    );
    const isAuthorEditingDraftOrRejected =
      existing.authorId === requesterId &&
      (existing.status === ContentStatus.REJECTED ||
        existing.status === ContentStatus.DRAFT);
    if (!isAuthorEditingDraftOrRejected) {
      assertWithinCommunityEditWindow(
        existing.postType,
        existing.status,
        existing.createdAt,
      );
    }
    const effectiveDto = this.resolveEffectiveUpdateDto(
      existing,
      dto,
      requesterRole,
    );

    const nextSlug = dto.slug ? dto.slug.trim() : existing.slug;
    if (dto.slug && dto.slug.trim() !== existing.slug) {
      const duplicate = await this.prisma.blogPost.findUnique({
        where: { slug: nextSlug },
      });
      if (duplicate && duplicate.id !== postId) {
        throw new BadRequestException(`Slug blog "${nextSlug}" đã tồn tại`);
      }
    }

    const updated = await this.prisma.blogPost.update({
      where: { id: postId },
      data: this.buildPostUpdateData(existing, effectiveDto, nextSlug),
      include: { author: { select: { id: true, username: true } } },
    });

    this.moderationService?.enqueueScan(ReportTargetType.POST, updated.id);
    return mapBlogPost(updated);
  }

  private isWithdrawToDraftOnlyDto(dto: UpdateBlogPostDto): boolean {
    return (
      dto.status === ContentStatus.DRAFT &&
      dto.title === undefined &&
      dto.slug === undefined &&
      dto.excerpt === undefined &&
      dto.coverImageUrl === undefined &&
      dto.contentBlocks === undefined &&
      dto.postType === undefined
    );
  }

  private resolveEffectiveUpdateDto(
    existing: { postType: PostType; status: ContentStatus },
    dto: UpdateBlogPostDto,
    requesterRole: string,
  ): UpdateBlogPostDto {
    const effectivePostType = dto.postType ?? existing.postType;
    assertCanSetBlogPublication(effectivePostType, dto, requesterRole);

    const isReviewer = (ROLE_GROUPS.REVIEWERS as readonly string[]).includes(
      requesterRole,
    );
    if (effectivePostType !== PostType.LONG_FORM || isReviewer) {
      return dto;
    }
    if (existing.status === ContentStatus.ARCHIVED) {
      throw new ForbiddenException(
        'Bài Blog đã bị quản trị viên gỡ bỏ và không thể chỉnh sửa.',
      );
    }
    if (existing.status === ContentStatus.PENDING_REVIEW) {
      if (this.isWithdrawToDraftOnlyDto(dto)) {
        return { status: ContentStatus.DRAFT };
      }
      throw new ForbiddenException(
        'Bài Blog đang chờ duyệt không thể chỉnh sửa. Hãy thu hồi về nháp trước.',
      );
    }
    if (
      existing.status === ContentStatus.PUBLISHED &&
      dto.status !== ContentStatus.DRAFT
    ) {
      return { ...dto, status: ContentStatus.PENDING_REVIEW };
    }
    return dto;
  }

  private buildPostUpdateData(
    existing: {
      postType: PostType;
      title: string;
      excerpt: string | null;
      coverImageUrl: string | null;
      contentBlocks: unknown;
      status: ContentStatus;
      isFeatured: boolean;
      publishedAt: Date | null;
    },
    dto: UpdateBlogPostDto,
    nextSlug: string,
  ) {
    const nextStatus = dto.status ?? existing.status;
    const shouldClearRejectionReason =
      dto.status === ContentStatus.PENDING_REVIEW ||
      dto.status === ContentStatus.PUBLISHED;
    const nextPublishedAt =
      dto.publishedAt === undefined
        ? dto.status === ContentStatus.PUBLISHED && !existing.publishedAt
          ? new Date()
          : existing.publishedAt
        : dto.publishedAt
          ? new Date(dto.publishedAt)
          : null;

    return {
      postType: dto.postType ?? existing.postType,
      title: dto.title?.trim() ?? existing.title,
      slug: nextSlug,
      excerpt:
        dto.excerpt !== undefined
          ? (dto.excerpt?.trim() ?? null)
          : existing.excerpt,
      coverImageUrl: dto.coverImageUrl ?? existing.coverImageUrl,
      contentBlocks: (dto.contentBlocks !== undefined
        ? (dto.contentBlocks ?? [])
        : existing.contentBlocks) as Prisma.InputJsonValue,
      status: nextStatus,
      ...(shouldClearRejectionReason ? { rejectionReason: null } : {}),
      isFeatured: dto.isFeatured ?? existing.isFeatured,
      publishedAt: nextPublishedAt,
    };
  }

  async listPostsForReview(query: ListBlogReviewQueryDto) {
    const posts = await this.prisma.blogPost.findMany({
      where: query.status ? { status: query.status } : {},
      orderBy: { updatedAt: 'desc' },
      take: query.limit ?? BLOG_REVIEW_DEFAULT_LIMIT,
      include: { author: { select: { id: true, username: true } } },
    });
    return posts.map((post) => mapBlogPost(post));
  }

  async listPostsForManagement(query: ListBlogManageQueryDto) {
    const safeQuery =
      query && typeof query === 'object'
        ? query
        : ({} as ListBlogManageQueryDto);
    const rawLimit = Number(safeQuery.limit);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), BLOG_MANAGE_MAX_LIMIT)
      : BLOG_MANAGE_DEFAULT_LIMIT;
    const rawPage = Number(safeQuery.page);
    const maxSafePage = Math.floor(Number.MAX_SAFE_INTEGER / limit);
    const page = Number.isFinite(rawPage)
      ? Math.min(Math.max(Math.trunc(rawPage), 1), maxSafePage)
      : BLOG_MANAGE_DEFAULT_PAGE;
    if (safeQuery.status && !MANAGEABLE_BLOG_STATUSES.has(safeQuery.status)) {
      throw new BadRequestException(
        'Trang quản lý Blog chỉ hỗ trợ trạng thái Đã xuất bản hoặc Đã gỡ.',
      );
    }
    const where: Prisma.BlogPostWhereInput = {
      postType: safeQuery.postType ?? PostType.LONG_FORM,
      status: safeQuery.status ?? ContentStatus.PUBLISHED,
    };
    if (safeQuery.featuredOnly) {
      where.isFeatured = true;
    }
    const keyword =
      typeof safeQuery.search === 'string' ? safeQuery.search.trim() : '';
    if (keyword) {
      where.OR = [
        { title: { contains: keyword, mode: 'insensitive' } },
        { slug: { contains: keyword, mode: 'insensitive' } },
        { excerpt: { contains: keyword, mode: 'insensitive' } },
        { author: { username: { contains: keyword, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.blogPost.findMany({
        where,
        orderBy: [{ isFeatured: 'desc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: { author: { select: BLOG_POST_AUTHOR_SELECT } },
      }),
      this.prisma.blogPost.count({ where }),
    ]);

    return {
      items: items.map((post) => mapBlogPost(post)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async listMyPosts(userId: string) {
    const posts = await this.prisma.blogPost.findMany({
      where: { authorId: userId },
      orderBy: { updatedAt: 'desc' },
      include: { author: { select: { id: true, username: true } } },
    });
    if (posts.length === 0) return [];

    const latestByPostId = await this.loadLatestAiPostReports(
      posts.map((post) => post.id),
    );
    return posts.map((post) => ({
      ...mapBlogPost(post),
      ...resolvePostModerationMeta(post, latestByPostId.get(post.id)),
    }));
  }

  private async loadLatestAiPostReports(
    postIds: string[],
  ): Promise<Map<string, AiScanReportSnapshot>> {
    const latestByPostId = new Map<string, AiScanReportSnapshot>();
    if (typeof this.prisma.contentReport?.findMany !== 'function') {
      return latestByPostId;
    }
    const reports = await this.prisma.contentReport.findMany({
      where: {
        targetType: ReportTargetType.POST,
        targetId: { in: postIds },
        source: ReportSource.AI_SCAN,
      },
      orderBy: { createdAt: 'desc' },
      select: {
        targetId: true,
        actionTaken: true,
        aiReasons: true,
      },
    });
    for (const report of reports) {
      if (!latestByPostId.has(report.targetId)) {
        latestByPostId.set(report.targetId, report);
      }
    }
    return latestByPostId;
  }

  async reviewPost(postId: string, dto: ReviewBlogPostDto) {
    const current = await this.prisma.blogPost.findUnique({
      where: { id: postId },
      select: { id: true, status: true },
    });
    if (!current) {
      throw new NotFoundException(`Blog ${postId} không tồn tại`);
    }
    if (current.status !== ContentStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        'Chỉ duyệt được bài viết đang ở trạng thái chờ duyệt (PENDING_REVIEW).',
      );
    }
    const trimmedReason = dto.rejectionReason?.trim() ?? '';
    if (dto.status === ContentStatus.REJECTED && !trimmedReason) {
      throw new BadRequestException('Vui lòng nhập lý do từ chối bài viết.');
    }

    const updated = await this.prisma.blogPost.update({
      where: { id: postId },
      data: {
        status: dto.status,
        publishedAt: dto.status === ContentStatus.PUBLISHED ? new Date() : null,
        ...(dto.status === ContentStatus.REJECTED
          ? { rejectionReason: trimmedReason }
          : dto.status === ContentStatus.PUBLISHED
            ? { rejectionReason: null }
            : {}),
      },
      include: { author: { select: { id: true, username: true } } },
    });

    if (updated.authorId) {
      await this.notifyReviewDecision(
        postId,
        updated.authorId,
        updated.title,
        updated.slug,
        dto.status,
        trimmedReason,
      );
    }

    this.emitAuthorBlogPublished(updated);
    return mapBlogPost(updated);
  }

  private async notifyReviewDecision(
    postId: string,
    authorId: string,
    title: string,
    slug: string,
    status: ContentStatus,
    trimmedReason: string,
  ): Promise<void> {
    try {
      if (status === ContentStatus.PUBLISHED) {
        await this.notificationService.notify(
          authorId,
          NotificationType.CONTENT_APPROVED,
          'Bài viết đã được duyệt xuất bản',
          `Chúc mừng! Bài viết "${title}" của bạn đã được kiểm duyệt và xuất bản công khai.`,
          `/blog/${slug}`,
        );
      } else if (status === ContentStatus.REJECTED) {
        await this.notificationService.notify(
          authorId,
          NotificationType.CONTENT_REJECTED,
          'Bài viết chưa được duyệt',
          `Bài viết "${title}" của bạn chưa được duyệt. Lý do: ${trimmedReason || 'Chưa đạt yêu cầu'}`,
          `/blog/${slug}`,
        );
      }
    } catch (err) {
      this.logger.warn(
        `Không gửi được thông báo duyệt bài postId=${postId} authorId=${authorId}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async deletePost(
    postId: string,
    requesterId: string,
    requesterRole: string,
    reason?: string,
  ) {
    const existing = await this.prisma.blogPost.findUnique({
      where: { id: postId },
      include: { author: { select: { role: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Blog ${postId} không tồn tại`);
    }
    assertCanModifyBlogPost(
      existing.authorId,
      requesterId,
      requesterRole,
      existing.author?.role,
    );

    const shouldSoftArchive =
      existing.authorId !== requesterId &&
      existing.status !== ContentStatus.ARCHIVED;

    if (shouldSoftArchive) {
      const trimmedReason = reason?.trim() ?? '';
      if (!trimmedReason) {
        throw new BadRequestException(
          'Vui lòng nhập lý do khi gỡ bài viết của thành viên khác.',
        );
      }

      await this.prisma.blogPost.update({
        where: { id: postId },
        data: {
          status: ContentStatus.ARCHIVED,
          rejectionReason: trimmedReason,
          isFeatured: false,
        },
      });

      try {
        await this.notificationService.notify(
          existing.authorId,
          NotificationType.CONTENT_VIOLATION,
          'Bài viết của bạn đã bị gỡ',
          `Bài viết "${existing.title}" của bạn đã bị quản trị viên gỡ bỏ. Lý do: ${trimmedReason}`,
          '/me?tab=manage',
        );
      } catch (err) {
        this.logger.warn(
          `Không gửi được thông báo gỡ bài postId=${postId} authorId=${existing.authorId}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      return { success: true, id: postId, archived: true };
    }

    await this.prisma.blogPost.delete({ where: { id: postId } });
    return { success: true, id: postId };
  }

  getComments(postId: string) {
    return this.commentService.getComments(postId);
  }

  createComment(postId: string, dto: CreateCommentDto, authorId: string) {
    return this.commentService.createComment(postId, dto, authorId);
  }

  updateComment(
    postId: string,
    commentId: string,
    authorId: string,
    dto: UpdateCommentDto,
  ) {
    return this.commentService.updateComment(postId, commentId, authorId, dto);
  }

  deleteComment(postId: string, commentId: string, authorId: string) {
    return this.commentService.deleteComment(postId, commentId, authorId);
  }

  likeComment(postId: string, commentId: string, userId: string) {
    return this.commentService.likeComment(postId, commentId, userId);
  }

  listMyBookmarks(userId: string) {
    return this.interactionService.listMyBookmarks(userId);
  }

  toggleLike(postId: string, userId: string) {
    return this.interactionService.toggleLike(postId, userId);
  }

  toggleBookmark(postId: string, userId: string) {
    return this.interactionService.toggleBookmark(postId, userId);
  }

  reportPost(postId: string, reporterId: string, dto: ReportPostDto) {
    return this.interactionService.reportPost(postId, reporterId, dto);
  }

  incrementViewCount(postId: string, viewerKey: string) {
    return this.interactionService.incrementViewCount(postId, viewerKey);
  }

  getFollowStatus(identifier: string, viewerId?: string) {
    return this.followService.getFollowStatus(identifier, viewerId);
  }

  toggleFollow(followerId: string, targetIdentifier: string) {
    return this.followService.toggleFollow(followerId, targetIdentifier);
  }

  getSuggestedMembers(
    viewerId?: string,
    limit = 6,
  ): Promise<CommunityMemberDirectoryItem[]> {
    return this.followService.getSuggestedMembers(viewerId, limit);
  }

  listCommunityMembers(
    viewerId: string | undefined,
    query: ListCommunityMembersQueryDto,
  ): Promise<PaginatedCommunityMembersResult> {
    return this.followService.listCommunityMembers(viewerId, query);
  }

  getCommunityProfile(identifier: string, viewerId?: string) {
    return this.followService.getCommunityProfile(identifier, viewerId);
  }

  updateMyCommunityProfile(userId: string, dto: UpdateCommunityProfileDto) {
    return this.followService.updateMyCommunityProfile(userId, dto);
  }
}
