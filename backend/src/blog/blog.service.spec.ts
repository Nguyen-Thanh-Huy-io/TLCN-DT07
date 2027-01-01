import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  ContentStatus,
  NotificationType,
  PostType,
  ReportActionTaken,
  ReportSource,
  ReportTargetType,
  UserRole,
} from '@prisma/client';
import { BlogModerationSource } from './blog-mappers.util';
import { Test, TestingModule } from '@nestjs/testing';
import { BlogCommentService } from './blog-comment.service';
import { BlogFollowService } from './blog-follow.service';
import { BlogInteractionService } from './blog-interaction.service';
import { BlogService } from './blog.service';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { BlogGateway } from './blog.gateway';
import { ModerationService } from '../moderation/moderation.service';
import { NotificationService } from '../notification/notification.service';

describe('BlogService — assertCanModifyPost (quyền sửa/xóa bài viết)', () => {
  let service: BlogService;
  let moderationService: { enqueueScan: jest.Mock };
  let notificationService: { notify: jest.Mock };
  let prisma: {
    blogPost: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      create: jest.Mock;
    };
    contentReport: {
      findMany: jest.Mock;
    };
  };

  const existingPost = {
    id: 'post-1',
    authorId: 'author-1',
    slug: 'bai-viet-1',
    title: 'Bài viết 1',
    status: 'PUBLISHED',
    publishedAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      blogPost: {
        findUnique: jest.fn().mockResolvedValue(existingPost),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn().mockResolvedValue({
          ...existingPost,
          author: { id: 'author-1', username: 'author' },
        }),
        delete: jest.fn().mockResolvedValue(existingPost),
        create: jest.fn().mockImplementation(({ data }) => ({
          id: 'post-moi',
          ...data,
          author: { id: data.authorId, username: 'author' },
        })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      contentReport: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      authUser: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'author-1', username: 'author' }),
      },
      blogPostComment: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'comment-1',
          postId: 'post-1',
          authorId: 'author-1',
          content: 'Bình luận cũ',
          author: { id: 'author-1', username: 'author' },
          replies: [],
        }),
        update: jest.fn().mockResolvedValue({
          id: 'comment-1',
          postId: 'post-1',
          authorId: 'author-1',
          content: 'Bình luận mới',
          author: { id: 'author-1', username: 'author' },
          replies: [],
        }),
      },
    } as any;

    moderationService = { enqueueScan: jest.fn() };
    notificationService = { notify: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BlogService,
        BlogCommentService,
        BlogInteractionService,
        BlogFollowService,
        { provide: PrismaService, useValue: prisma },
        { provide: ModerationService, useValue: moderationService },
        {
          provide: BlogGateway,
          useValue: {
            emitCommentAdded: jest.fn(),
            emitCommentUpdated: jest.fn(),
          },
        },
        { provide: NotificationService, useValue: notificationService },
        { provide: RedisService, useValue: { get: jest.fn(), set: jest.fn() } },
      ],
    }).compile();

    service = module.get<BlogService>(BlogService);
  });

  it('cho phép chính tác giả cập nhật bài viết của mình', async () => {
    await expect(
      service.updatePost('post-1', { title: 'Sửa lại' }, 'author-1', 'USER'),
    ).resolves.toBeDefined();
  });

  it('chặn người không phải tác giả và không phải STAFF cập nhật bài viết', async () => {
    await expect(
      service.updatePost(
        'post-1',
        { title: 'Sửa lại' },
        'another-user',
        'USER',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.blogPost.update).not.toHaveBeenCalled();
  });

  it('chặn MODERATOR (Biên tập viên) sửa hoặc xóa bài viết của người khác', async () => {
    await expect(
      service.updatePost(
        'post-1',
        { title: 'Biên tập lại' },
        'moderator-1',
        UserRole.MODERATOR,
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.deletePost('post-1', 'moderator-1', UserRole.MODERATOR),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.blogPost.update).not.toHaveBeenCalled();
    expect(prisma.blogPost.delete).not.toHaveBeenCalled();
  });

  it('cho phép ADMIN (Reviewer) gỡ mềm bài (ARCHIVED) của USER và MODERATOR khi có lý do, nhưng chặn gỡ bài của SUPERADMIN', async () => {
    prisma.blogPost.findUnique.mockResolvedValueOnce({
      ...existingPost,
      author: { role: UserRole.USER },
    });
    await expect(
      service.deletePost(
        'post-1',
        'reviewer-1',
        UserRole.ADMIN,
        'Vi phạm quy định cộng đồng',
      ),
    ).resolves.toEqual({ success: true, id: 'post-1', archived: true });
    expect(prisma.blogPost.update).toHaveBeenCalledWith({
      where: { id: 'post-1' },
      data: {
        status: ContentStatus.ARCHIVED,
        rejectionReason: 'Vi phạm quy định cộng đồng',
        isFeatured: false,
      },
    });
    expect(prisma.blogPost.delete).not.toHaveBeenCalled();
    expect(notificationService.notify).toHaveBeenCalledWith(
      'author-1',
      NotificationType.CONTENT_VIOLATION,
      'Bài viết của bạn đã bị gỡ',
      'Bài viết "Bài viết 1" của bạn đã bị quản trị viên gỡ bỏ. Lý do: Vi phạm quy định cộng đồng',
      '/me?tab=manage',
    );

    prisma.blogPost.findUnique.mockResolvedValueOnce({
      ...existingPost,
      author: { role: UserRole.MODERATOR },
    });
    await expect(
      service.deletePost(
        'post-1',
        'reviewer-1',
        UserRole.ADMIN,
        'Nội dung trùng lặp',
      ),
    ).resolves.toEqual({ success: true, id: 'post-1', archived: true });

    prisma.blogPost.findUnique.mockResolvedValueOnce({
      ...existingPost,
      authorId: 'superadmin-1',
      author: { role: UserRole.SUPERADMIN },
    });
    await expect(
      service.deletePost(
        'post-1',
        'reviewer-1',
        UserRole.ADMIN,
        'Lý do bất kỳ',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('bắt buộc nhập lý do (400) khi ADMIN/SUPERADMIN gỡ bài viết của người khác chưa ARCHIVED', async () => {
    prisma.blogPost.findUnique.mockResolvedValueOnce({
      ...existingPost,
      author: { role: UserRole.USER },
    });
    await expect(
      service.deletePost('post-1', 'reviewer-1', UserRole.ADMIN, '   '),
    ).rejects.toThrow(
      new BadRequestException(
        'Vui lòng nhập lý do khi gỡ bài viết của thành viên khác.',
      ),
    );
    expect(prisma.blogPost.update).not.toHaveBeenCalled();
    expect(prisma.blogPost.delete).not.toHaveBeenCalled();
    expect(notificationService.notify).not.toHaveBeenCalled();
  });

  it('cho phép ADMIN xóa cứng bài đã ARCHIVED mà không cần lý do và không gửi thông báo', async () => {
    prisma.blogPost.findUnique.mockResolvedValueOnce({
      ...existingPost,
      status: ContentStatus.ARCHIVED,
      author: { role: UserRole.USER },
    });
    await expect(
      service.deletePost('post-1', 'reviewer-1', UserRole.ADMIN),
    ).resolves.toEqual({ success: true, id: 'post-1' });
    expect(prisma.blogPost.delete).toHaveBeenCalledWith({
      where: { id: 'post-1' },
    });
    expect(prisma.blogPost.update).not.toHaveBeenCalled();
    expect(notificationService.notify).not.toHaveBeenCalled();
  });

  it('chặn SUPERADMIN gỡ bài viết của người khác (kể cả ADMIN khác)', async () => {
    prisma.blogPost.findUnique.mockResolvedValueOnce({
      ...existingPost,
      authorId: 'admin-1',
      author: { role: UserRole.ADMIN },
    });
    await expect(
      service.deletePost(
        'post-1',
        'superadmin-1',
        UserRole.SUPERADMIN,
        '  Nội dung sai lệch  ',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.blogPost.update).not.toHaveBeenCalled();
    expect(prisma.blogPost.delete).not.toHaveBeenCalled();
    expect(notificationService.notify).not.toHaveBeenCalled();
  });

  it('chặn người không phải tác giả và không phải STAFF xóa bài viết', async () => {
    await expect(
      service.deletePost('post-1', 'another-user', 'USER'),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.blogPost.delete).not.toHaveBeenCalled();
  });

  it('cho phép chính tác giả tự xóa bài mà không cần lý do và không gửi thông báo', async () => {
    await expect(
      service.deletePost('post-1', 'author-1', 'USER'),
    ).resolves.toEqual({
      success: true,
      id: 'post-1',
    });
    expect(notificationService.notify).not.toHaveBeenCalled();
  });

  it('báo NotFoundException khi bài viết không tồn tại, bất kể quyền', async () => {
    prisma.blogPost.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.deletePost('post-khong-ton-tai', 'author-1', 'USER'),
    ).rejects.toThrow(NotFoundException);
  });

  it('ném ForbiddenException (403) khi người khác cố sửa hoặc xóa bình luận không phải của mình', async () => {
    await expect(
      service.updateComment('post-1', 'comment-1', 'intruder-user', {
        content: 'Sửa trái phép',
      }),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.deleteComment('post-1', 'comment-1', 'intruder-user'),
    ).rejects.toThrow(ForbiddenException);
  });

  describe('quyền xuất bản khi tạo / sửa bài', () => {
    beforeEach(() => {
      prisma.blogPost.findUnique.mockResolvedValue(null);
    });

    it('lấy tác giả từ người đăng nhập, không từ body', async () => {
      await service.createPost('author-1', UserRole.USER, {
        title: 'Câu hỏi cộng đồng',
        postType: PostType.QUICK_POST,
        status: ContentStatus.PUBLISHED,
      });

      expect(prisma.blogPost.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            authorId: 'author-1',
            slug: 'cau-hoi-cong-dong',
          }),
        }),
      );
    });

    it('người dùng thường không tự xuất bản bài chuyên khảo', async () => {
      await expect(
        service.createPost('author-1', UserRole.USER, {
          title: 'Bài dài',
          postType: PostType.LONG_FORM,
          status: ContentStatus.PUBLISHED,
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.blogPost.create).not.toHaveBeenCalled();
    });

    it('người dùng thường gửi bài chuyên khảo chờ duyệt được', async () => {
      await expect(
        service.createPost('author-1', UserRole.USER, {
          title: 'Bài dài',
          postType: PostType.LONG_FORM,
          status: ContentStatus.PENDING_REVIEW,
        }),
      ).resolves.toBeDefined();
    });

    it('người dùng thường không tự đặt bài nổi bật', async () => {
      await expect(
        service.createPost('author-1', UserRole.USER, {
          title: 'Câu hỏi',
          isFeatured: true,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('người duyệt xuất bản thẳng bài chuyên khảo được', async () => {
      await expect(
        service.createPost('admin-1', UserRole.ADMIN, {
          title: 'Bài dài',
          postType: PostType.LONG_FORM,
          status: ContentStatus.PUBLISHED,
          isFeatured: true,
        }),
      ).resolves.toBeDefined();
    });

    it('tác giả không tự chuyển bài chuyên khảo của mình sang PUBLISHED khi sửa', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        status: ContentStatus.PENDING_REVIEW,
        postType: PostType.LONG_FORM,
      });

      await expect(
        service.updatePost(
          'post-1',
          { status: ContentStatus.PUBLISHED },
          'author-1',
          UserRole.USER,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.blogPost.update).not.toHaveBeenCalled();
    });

    it('cho phép tác giả sửa bài QUICK_POST bị REJECTED dù đã quá 24 giờ và tự xóa rejectionReason khi đăng lại', async () => {
      const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.QUICK_POST,
        status: ContentStatus.REJECTED,
        rejectionReason: 'Nội dung cần chỉnh sửa',
        createdAt: tenDaysAgo,
      });

      await expect(
        service.updatePost(
          'post-1',
          { title: 'Đã chỉnh sửa', status: ContentStatus.PUBLISHED },
          'author-1',
          UserRole.USER,
        ),
      ).resolves.toBeDefined();

      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Đã chỉnh sửa',
            status: ContentStatus.PUBLISHED,
            rejectionReason: null,
          }),
        }),
      );
    });

    it('chuyển bài LONG_FORM từ REJECTED sang PENDING_REVIEW thì tự xóa rejectionReason', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.REJECTED,
        rejectionReason: 'Thiếu trích dẫn',
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      });

      await service.updatePost(
        'post-1',
        { status: ContentStatus.PENDING_REVIEW },
        'author-1',
        UserRole.USER,
      );

      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ContentStatus.PENDING_REVIEW,
            rejectionReason: null,
          }),
        }),
      );
    });

    it('sửa tiêu đề bài REJECTED mà không đổi status thì không xóa rejectionReason', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.QUICK_POST,
        status: ContentStatus.REJECTED,
        rejectionReason: 'Chỉnh lại lời văn',
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      });

      await service.updatePost(
        'post-1',
        { title: 'Tiêu đề mới' },
        'author-1',
        UserRole.USER,
      );

      const updateArg = prisma.blogPost.update.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(updateArg.data).not.toHaveProperty('rejectionReason');
    });

    it('vẫn chặn sửa bài QUICK_POST đang PUBLISHED sau 24 giờ', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.QUICK_POST,
        status: ContentStatus.PUBLISHED,
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      });

      await expect(
        service.updatePost('post-1', { title: 'Sửa muộn' }, 'author-1', 'USER'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('USER sửa bài LONG_FORM đang PUBLISHED không truyền status thì bị ép về PENDING_REVIEW, xóa rejectionReason và gọi enqueueScan', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.PUBLISHED,
        rejectionReason: 'Lý do cũ',
        createdAt: new Date(),
      });

      await service.updatePost(
        'post-1',
        { title: 'Cập nhật nội dung blog' },
        'author-1',
        UserRole.USER,
      );

      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Cập nhật nội dung blog',
            status: ContentStatus.PENDING_REVIEW,
            rejectionReason: null,
          }),
        }),
      );
      expect(moderationService.enqueueScan).toHaveBeenCalledWith(
        ReportTargetType.POST,
        'post-1',
      );
    });

    it('USER sửa bài LONG_FORM đang PUBLISHED với status DRAFT thì được phép chuyển về DRAFT', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.PUBLISHED,
        createdAt: new Date(),
      });

      await service.updatePost(
        'post-1',
        { title: 'Rút về bản nháp', status: ContentStatus.DRAFT },
        'author-1',
        UserRole.USER,
      );

      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Rút về bản nháp',
            status: ContentStatus.DRAFT,
          }),
        }),
      );
    });

    it('ADMIN sửa bài LONG_FORM đang PUBLISHED không truyền status thì giữ nguyên PUBLISHED', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.PUBLISHED,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });

      await service.updatePost(
        'post-1',
        { title: 'Admin chỉnh sửa trực tiếp' },
        'admin-1',
        UserRole.ADMIN,
      );

      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Admin chỉnh sửa trực tiếp',
            status: ContentStatus.PUBLISHED,
          }),
        }),
      );
    });

    it('chặn người không phải reviewer chỉnh sửa bài LONG_FORM đang PENDING_REVIEW', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.PENDING_REVIEW,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });

      await expect(
        service.updatePost(
          'post-1',
          { title: 'Cố sửa khi đang chờ duyệt' },
          'author-1',
          UserRole.USER,
        ),
      ).rejects.toThrow(
        'Bài Blog đang chờ duyệt không thể chỉnh sửa. Hãy thu hồi về nháp trước.',
      );
      await expect(
        service.updatePost(
          'post-1',
          {
            title: 'Kèm status DRAFT nhưng vẫn sửa nội dung',
            contentBlocks: [{ type: 'paragraph', text: 'new' }],
            status: ContentStatus.DRAFT,
          },
          'author-1',
          UserRole.USER,
        ),
      ).rejects.toThrow(
        new ForbiddenException(
          'Bài Blog đang chờ duyệt không thể chỉnh sửa. Hãy thu hồi về nháp trước.',
        ),
      );
      expect(prisma.blogPost.update).not.toHaveBeenCalled();
    });

    it('cho phép tác giả thu hồi bài LONG_FORM đang PENDING_REVIEW về DRAFT khi chỉ gửi status=DRAFT', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.PENDING_REVIEW,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });

      await expect(
        service.updatePost(
          'post-1',
          { status: ContentStatus.DRAFT },
          'author-1',
          UserRole.USER,
        ),
      ).resolves.toBeDefined();
      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ContentStatus.DRAFT,
          }),
        }),
      );
    });

    it('chặn người không phải reviewer chỉnh sửa bài LONG_FORM đang ARCHIVED', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.ARCHIVED,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });

      await expect(
        service.updatePost(
          'post-1',
          { title: 'Cố sửa bài đã bị gỡ' },
          'author-1',
          UserRole.USER,
        ),
      ).rejects.toThrow(
        'Bài Blog đã bị quản trị viên gỡ bỏ và không thể chỉnh sửa.',
      );
      expect(prisma.blogPost.update).not.toHaveBeenCalled();
    });

    it('cho phép ADMIN chỉnh sửa bài LONG_FORM đang PENDING_REVIEW', async () => {
      prisma.blogPost.findUnique.mockResolvedValue({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.PENDING_REVIEW,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });

      await expect(
        service.updatePost(
          'post-1',
          { title: 'Admin biên tập bài chờ duyệt' },
          'admin-1',
          UserRole.ADMIN,
        ),
      ).resolves.toBeDefined();
      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: 'Admin biên tập bài chờ duyệt',
            status: ContentStatus.PENDING_REVIEW,
          }),
        }),
      );
    });

    it('chuyển bài ARCHIVED sang PUBLISHED xóa rejectionReason và gán publishedAt nếu chưa có', async () => {
      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.ARCHIVED,
        rejectionReason: 'Vi phạm cũ',
        publishedAt: null,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });

      await service.updatePost(
        'post-1',
        { status: ContentStatus.PUBLISHED },
        'admin-1',
        UserRole.ADMIN,
      );

      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ContentStatus.PUBLISHED,
            rejectionReason: null,
            publishedAt: expect.any(Date),
          }),
        }),
      );
    });

    it('chuyển bài ARCHIVED sang PUBLISHED xóa rejectionReason và giữ nguyên publishedAt nếu đã có', async () => {
      const originalPublishedAt = new Date('2025-01-15T10:00:00.000Z');
      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        postType: PostType.LONG_FORM,
        status: ContentStatus.ARCHIVED,
        rejectionReason: 'Tạm gỡ kiểm tra',
        publishedAt: originalPublishedAt,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });

      await service.updatePost(
        'post-1',
        { status: ContentStatus.PUBLISHED },
        'admin-1',
        UserRole.ADMIN,
      );

      expect(prisma.blogPost.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ContentStatus.PUBLISHED,
            rejectionReason: null,
            publishedAt: originalPublishedAt,
          }),
        }),
      );
    });
  });

  describe('getPostByIdForEdit — tải bài viết để chỉnh sửa', () => {
    it('trả về bài viết đã map khi tác giả hợp lệ', async () => {
      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        postType: PostType.LONG_FORM,
        author: {
          id: 'author-1',
          username: 'author',
          role: UserRole.USER,
          userProfile: { firstName: 'An', lastName: 'Nguyễn' },
          _count: { followers: 5 },
        },
      });

      const result = await service.getPostByIdForEdit(
        'post-1',
        'author-1',
        UserRole.USER,
      );

      expect(result).toEqual(
        expect.objectContaining({
          id: 'post-1',
          postType: PostType.LONG_FORM,
          author: expect.objectContaining({
            id: 'author-1',
            username: 'author',
            displayName: 'An Nguyễn',
            followerCount: 5,
          }),
        }),
      );
    });

    it('ném NotFoundException khi bài viết không tồn tại', async () => {
      prisma.blogPost.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.getPostByIdForEdit('missing-id', 'author-1', UserRole.USER),
      ).rejects.toThrow(NotFoundException);
    });

    it('ném ForbiddenException khi user khác cố tải bài để chỉnh sửa', async () => {
      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        author: { id: 'author-1', username: 'author', role: UserRole.USER },
      });

      await expect(
        service.getPostByIdForEdit('post-1', 'other-user', UserRole.USER),
      ).rejects.toThrow(ForbiddenException);
    });

    it('cho phép ADMIN xem bài PUBLISHED/ARCHIVED của Admin đồng cấp khác và chặn DRAFT/REJECTED của SUPERADMIN', async () => {
      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        status: ContentStatus.PUBLISHED,
        authorId: 'peer-admin',
        author: {
          id: 'peer-admin',
          username: 'peeradmin',
          role: UserRole.ADMIN,
        },
      });
      await expect(
        service.getPostByIdForEdit('post-1', 'admin-1', UserRole.ADMIN),
      ).resolves.toEqual(expect.objectContaining({ id: 'post-1' }));

      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        status: ContentStatus.ARCHIVED,
        authorId: 'peer-admin',
        author: {
          id: 'peer-admin',
          username: 'peeradmin',
          role: UserRole.ADMIN,
        },
      });
      await expect(
        service.getPostByIdForEdit('post-1', 'admin-1', UserRole.ADMIN),
      ).resolves.toEqual(expect.objectContaining({ id: 'post-1' }));

      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'super-1',
        author: {
          id: 'super-1',
          username: 'superadmin',
          role: UserRole.SUPERADMIN,
        },
      });
      await expect(
        service.getPostByIdForEdit('post-1', 'admin-1', UserRole.ADMIN),
      ).resolves.toEqual(expect.objectContaining({ id: 'post-1' }));

      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        status: ContentStatus.DRAFT,
        authorId: 'super-1',
        author: {
          id: 'super-1',
          username: 'superadmin',
          role: UserRole.SUPERADMIN,
        },
      });
      await expect(
        service.getPostByIdForEdit('post-1', 'admin-1', UserRole.ADMIN),
      ).rejects.toThrow(ForbiddenException);

      prisma.blogPost.findUnique.mockResolvedValueOnce({
        ...existingPost,
        status: ContentStatus.REJECTED,
        authorId: 'peer-admin',
        author: {
          id: 'peer-admin',
          username: 'peeradmin',
          role: UserRole.ADMIN,
        },
      });
      await expect(
        service.getPostByIdForEdit('post-1', 'admin-1', UserRole.ADMIN),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('listPostsForManagement — quản lý danh sách Blog chuyên khảo', () => {
    it('mặc định lọc LONG_FORM và status PUBLISHED với phân trang page=1, limit=12 và trả totalPages', async () => {
      prisma.blogPost.findMany.mockResolvedValueOnce([
        {
          ...existingPost,
          postType: PostType.LONG_FORM,
          author: { id: 'author-1', username: 'author', role: UserRole.USER },
        },
      ]);
      prisma.blogPost.count.mockResolvedValueOnce(25);

      const result = await service.listPostsForManagement({});

      expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            postType: PostType.LONG_FORM,
            status: ContentStatus.PUBLISHED,
          },
          orderBy: [{ isFeatured: 'desc' }, { updatedAt: 'desc' }],
          skip: 0,
          take: 12,
        }),
      );
      expect(prisma.blogPost.count).toHaveBeenCalledWith({
        where: {
          postType: PostType.LONG_FORM,
          status: ContentStatus.PUBLISHED,
        },
      });
      expect(result).toEqual({
        items: [expect.objectContaining({ id: 'post-1' })],
        total: 25,
        page: 1,
        limit: 12,
        totalPages: 3,
      });
    });

    it('hỗ trợ lọc status ARCHIVED', async () => {
      prisma.blogPost.findMany.mockResolvedValueOnce([]);
      prisma.blogPost.count.mockResolvedValueOnce(0);

      await service.listPostsForManagement({
        status: ContentStatus.ARCHIVED,
      });

      expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            postType: PostType.LONG_FORM,
            status: ContentStatus.ARCHIVED,
          },
        }),
      );
      expect(prisma.blogPost.count).toHaveBeenCalledWith({
        where: {
          postType: PostType.LONG_FORM,
          status: ContentStatus.ARCHIVED,
        },
      });
    });

    it.each([
      ContentStatus.DRAFT,
      ContentStatus.PENDING_REVIEW,
      ContentStatus.REJECTED,
    ])(
      'ném BadRequestException khi lọc status không hợp lệ (%s)',
      async (status) => {
        await expect(
          service.listPostsForManagement({ status }),
        ).rejects.toThrow(
          new BadRequestException(
            'Trang quản lý Blog chỉ hỗ trợ trạng thái Đã xuất bản hoặc Đã gỡ.',
          ),
        );
        expect(prisma.blogPost.findMany).not.toHaveBeenCalled();
        expect(prisma.blogPost.count).not.toHaveBeenCalled();
      },
    );

    it('áp dụng đủ bộ lọc status, postType, featuredOnly, search và phân trang', async () => {
      prisma.blogPost.findMany.mockResolvedValueOnce([]);
      prisma.blogPost.count.mockResolvedValueOnce(0);

      const result = await service.listPostsForManagement({
        status: ContentStatus.PUBLISHED,
        postType: PostType.QUICK_POST,
        featuredOnly: true,
        search: '  Lý Thường Kiệt  ',
        page: 2,
        limit: 10,
      });

      const expectedWhere = {
        postType: PostType.QUICK_POST,
        status: ContentStatus.PUBLISHED,
        isFeatured: true,
        OR: [
          { title: { contains: 'Lý Thường Kiệt', mode: 'insensitive' } },
          { slug: { contains: 'Lý Thường Kiệt', mode: 'insensitive' } },
          { excerpt: { contains: 'Lý Thường Kiệt', mode: 'insensitive' } },
          {
            author: {
              username: { contains: 'Lý Thường Kiệt', mode: 'insensitive' },
            },
          },
        ],
      };

      expect(prisma.blogPost.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expectedWhere,
          skip: 10,
          take: 10,
        }),
      );
      expect(prisma.blogPost.count).toHaveBeenCalledWith({
        where: expectedWhere,
      });
      expect(result).toEqual({
        items: [],
        total: 0,
        page: 2,
        limit: 10,
        totalPages: 0,
      });
    });
  });

  describe('listMyPosts — quản lý bài viết cá nhân', () => {
    it('trả mảng rỗng và không truy vấn contentReport khi chưa có bài', async () => {
      prisma.blogPost.findMany.mockResolvedValueOnce([]);

      await expect(service.listMyPosts('author-1')).resolves.toEqual([]);
      expect(prisma.contentReport.findMany).not.toHaveBeenCalled();
    });

    it('trả đủ lý do từ REVIEWER, AI_SCAN và ưu tiên REVIEWER khi có cả hai', async () => {
      prisma.blogPost.findMany.mockResolvedValueOnce([
        {
          ...existingPost,
          id: 'p-reviewer',
          status: ContentStatus.REJECTED,
          rejectionReason: 'Thiếu nguồn sử liệu',
          author: { id: 'author-1', username: 'author' },
        },
        {
          ...existingPost,
          id: 'p-ai',
          status: ContentStatus.REJECTED,
          rejectionReason: null,
          author: { id: 'author-1', username: 'author' },
        },
        {
          ...existingPost,
          id: 'p-dismissed',
          status: ContentStatus.REJECTED,
          rejectionReason: null,
          author: { id: 'author-1', username: 'author' },
        },
        {
          ...existingPost,
          id: 'p-published',
          status: ContentStatus.PUBLISHED,
          rejectionReason: null,
          author: { id: 'author-1', username: 'author' },
        },
      ]);
      prisma.contentReport.findMany.mockResolvedValueOnce([
        {
          targetId: 'p-reviewer',
          actionTaken: ReportActionTaken.AUTO_HIDDEN,
          aiReasons: { violationReasonVi: 'Cảnh báo AI cũ' },
        },
        {
          targetId: 'p-ai',
          actionTaken: ReportActionTaken.AUTO_HIDDEN,
          aiReasons: { violationReasonVi: 'Ngôn từ công kích' },
        },
        {
          targetId: 'p-ai',
          actionTaken: ReportActionTaken.DISMISSED,
          aiReasons: { violationReasonVi: 'Report cũ hơn bị bỏ qua' },
        },
        {
          targetId: 'p-dismissed',
          actionTaken: ReportActionTaken.DISMISSED,
          aiReasons: { violationReasonVi: 'Đã bỏ qua' },
        },
      ]);

      const result = await service.listMyPosts('author-1');

      expect(prisma.contentReport.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            targetType: ReportTargetType.POST,
            targetId: {
              in: ['p-reviewer', 'p-ai', 'p-dismissed', 'p-published'],
            },
            source: ReportSource.AI_SCAN,
          },
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(result).toEqual([
        expect.objectContaining({
          id: 'p-reviewer',
          rejectionReason: 'Thiếu nguồn sử liệu',
          aiAutoHidden: true,
          moderationSource: BlogModerationSource.REVIEWER,
          moderationReason: 'Thiếu nguồn sử liệu',
        }),
        expect.objectContaining({
          id: 'p-ai',
          rejectionReason: null,
          aiAutoHidden: true,
          moderationSource: BlogModerationSource.AI_SCAN,
          moderationReason: 'Ngôn từ công kích',
        }),
        expect.objectContaining({
          id: 'p-dismissed',
          aiAutoHidden: false,
          moderationSource: null,
          moderationReason: null,
        }),
        expect.objectContaining({
          id: 'p-published',
          aiAutoHidden: false,
          moderationSource: null,
          moderationReason: null,
        }),
      ]);
    });
  });
});
