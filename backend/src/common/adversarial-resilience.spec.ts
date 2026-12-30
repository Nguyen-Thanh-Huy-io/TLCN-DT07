import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { S3Client } from '@aws-sdk/client-s3';
import { ContentStatus, PostType, UserRole } from '@prisma/client';
import { v2 as cloudinary } from 'cloudinary';
import { BlogCommentService } from '../blog/blog-comment.service';
import { BlogFollowService } from '../blog/blog-follow.service';
import { BlogInteractionService } from '../blog/blog-interaction.service';
import { BlogService } from '../blog/blog.service';
import type { ListBlogManageQueryDto } from '../blog/dto/blog-post.dto';
import config from './config/app.config';
import type { PrismaService } from './services/prisma.service';
import { SlugService } from './services/slug.service';
import { REVISION_CONTENT_TYPES } from '../content-revision/content-revision.constant';
import { DashboardService } from '../dashboard/dashboard.service';
import type { ReviewQueueService } from '../dashboard/review-queue.service';
import { LearningPathService } from '../learning-path/learning-path.service';
import { PathPrerequisitePolicy } from '../learning-path/policies/path-prerequisite.policy';
import type { NotificationService } from '../notification/notification.service';
import { PublicRevisionHistoryService } from '../public-content/public-revision-history.service';
import {
  decodeUploadOriginalName,
  UploadService,
} from '../upload/upload.service';

const MP3_ID3_HEADER = Buffer.from('ID3\x03\x00\x00\x00\x00', 'binary');
const MP4_HEADER = Buffer.from('\x00\x00\x00\x18ftypisom\x00\x00', 'binary');

function createBlogServiceFixture() {
  const prisma = {
    blogPost: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      update: jest.fn().mockResolvedValue({
        id: 'post-1',
        title: 'Bài viết mẫu',
        status: ContentStatus.ARCHIVED,
        author: { id: 'author-1', username: 'author' },
      }),
      delete: jest.fn().mockResolvedValue({ id: 'post-1' }),
    },
    contentReport: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const notificationService = {
    notify: jest.fn().mockResolvedValue(undefined),
  };
  const service = new BlogService(
    prisma as unknown as PrismaService,
    notificationService as unknown as NotificationService,
    {} as BlogCommentService,
    {} as BlogInteractionService,
    {} as BlogFollowService,
  );
  return { service, prisma, notificationService };
}

function createDashboardFixture() {
  const prisma = {
    article: {
      groupBy: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    lesson: {
      groupBy: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    timeline: {
      groupBy: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    learningPath: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    contentRevision: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    topic: { findMany: jest.fn().mockResolvedValue([]) },
    quiz: { count: jest.fn().mockResolvedValue(0) },
    authUser: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const reviewQueue = {
    counts: jest.fn().mockResolvedValue({}),
  };
  const service = new DashboardService(
    prisma as unknown as PrismaService,
    reviewQueue as unknown as ReviewQueueService,
  );
  return { service, prisma };
}

function createLearningPathFixture() {
  const prisma = {
    curriculumTrack: {
      findUnique: jest.fn(),
      delete: jest.fn(),
    },
    learningPath: {
      findMany: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn((fn: unknown) =>
      typeof fn === 'function'
        ? (fn as (tx: unknown) => Promise<unknown>)(prisma)
        : Promise.all(fn as Promise<unknown>[]),
    ),
  };
  const service = new LearningPathService(
    prisma as unknown as PrismaService,
    new SlugService(),
    new PathPrerequisitePolicy(prisma as unknown as PrismaService),
  );
  return { service, prisma };
}

describe('Adversarial & Resilience Suite (Backend)', () => {
  const originalConfig = {
    r2Account: config.r2_account_id,
    r2Key: config.r2_access_key_id,
    r2Secret: config.r2_secret_access_key,
    r2Bucket: config.r2_bucket_name,
    r2Public: config.r2_public_url,
    r2Endpoint: config.r2_endpoint,
    cloudName: config.cloudinary_cloud_name,
    cloudKey: config.cloudinary_api_key,
    cloudSecret: config.cloudinary_api_secret,
  };

  afterEach(() => {
    config.r2_account_id = originalConfig.r2Account;
    config.r2_access_key_id = originalConfig.r2Key;
    config.r2_secret_access_key = originalConfig.r2Secret;
    config.r2_bucket_name = originalConfig.r2Bucket;
    config.r2_public_url = originalConfig.r2Public;
    config.r2_endpoint = originalConfig.r2Endpoint;
    config.cloudinary_cloud_name = originalConfig.cloudName;
    config.cloudinary_api_key = originalConfig.cloudKey;
    config.cloudinary_api_secret = originalConfig.cloudSecret;
    jest.restoreAllMocks();
  });

  describe('1. Null / rỗng / sai định dạng', () => {
    it('decodeUploadOriginalName xử lý an toàn null, undefined, rỗng, khoảng trắng, mảng và object', () => {
      expect(decodeUploadOriginalName(undefined)).toBe('');
      expect(decodeUploadOriginalName(null as unknown as string)).toBe('');
      expect(decodeUploadOriginalName('')).toBe('');
      expect(decodeUploadOriginalName('   ')).toBe('   ');
      expect(decodeUploadOriginalName([] as unknown as string)).toBe('');
      expect(decodeUploadOriginalName({} as unknown as string)).toBe('');
    });

    it('BlogService.listPostsForManagement xử lý an toàn query null, undefined, rỗng, [] và {}', async () => {
      const { service, prisma } = createBlogServiceFixture();
      for (const badQuery of [null, undefined, {}, [], { search: {} }]) {
        const res = await service.listPostsForManagement(
          badQuery as unknown as ListBlogManageQueryDto,
        );
        expect(res.page).toBe(1);
        expect(res.limit).toBe(12);
        expect(Number.isFinite(res.totalPages)).toBe(true);
      }
      expect(prisma.blogPost.findMany).toHaveBeenCalledTimes(5);
    });

    it('PublicRevisionHistoryService.getPublicVersionDiff từ chối version rỗng/sai bằng NotFoundException', async () => {
      const service = new PublicRevisionHistoryService(
        {} as unknown as PrismaService,
      );
      for (const badVersion of [null, undefined, '', '   ', [], {}, NaN]) {
        await expect(
          service.getPublicVersionDiff(
            REVISION_CONTENT_TYPES.ARTICLE,
            'bai-viet',
            badVersion as unknown as number,
          ),
        ).rejects.toThrow(NotFoundException);
      }
    });

    it('DashboardService.getOverview xử lý an toàn actor null, undefined, rỗng, [] và {}', async () => {
      const { service } = createDashboardFixture();
      for (const badActor of [null, undefined, '', '   ', [], {}]) {
        const res = await service.getOverview(badActor as unknown as string);
        expect(res.contentStats).toHaveLength(4);
      }
    });
  });

  describe('2. Giá trị âm / biên / tràn số', () => {
    it('BlogService.listPostsForManagement clamp an toàn page/limit âm, 0, NaN, Infinity, MAX_SAFE_INTEGER', async () => {
      const { service, prisma } = createBlogServiceFixture();
      const cases: Array<Partial<ListBlogManageQueryDto>> = [
        { page: 0, limit: 0 },
        { page: -5, limit: -10 },
        { page: Number.NaN, limit: Number.NaN },
        { page: Number.POSITIVE_INFINITY, limit: 999999 },
        { page: Number.MAX_SAFE_INTEGER, limit: 50 },
      ];

      for (const query of cases) {
        await service.listPostsForManagement(query);
        const lastCall = prisma.blogPost.findMany.mock.calls.at(-1)?.[0] as {
          skip: number;
          take: number;
        };
        expect(Number.isSafeInteger(lastCall.skip)).toBe(true);
        expect(lastCall.skip).toBeGreaterThanOrEqual(0);
        expect(Number.isSafeInteger(lastCall.take)).toBe(true);
        expect(lastCall.take).toBeGreaterThanOrEqual(1);
        expect(lastCall.take).toBeLessThanOrEqual(50);
      }
    });

    it('PublicRevisionHistoryService.getPublicVersionDiff ném NotFoundException cho version 0, -1, 999999, MAX_SAFE_INTEGER', async () => {
      const articleFindFirst = jest.fn().mockResolvedValue({
        id: 'art-1',
        title: 'Bài 1',
        slug: 'bai-1',
        summary: null,
        dateText: null,
        coverImageUrl: null,
        contentBlocks: [],
        metadata: {},
        createdBy: 'u-1',
        publishedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      const prisma = {
        article: { findFirst: articleFindFirst },
        contentRevision: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const service = new PublicRevisionHistoryService(
        prisma as unknown as PrismaService,
      );

      for (const version of [0, -1]) {
        await expect(
          service.getPublicVersionDiff(
            REVISION_CONTENT_TYPES.ARTICLE,
            'bai-1',
            version,
          ),
        ).rejects.toThrow(NotFoundException);
      }
      for (const version of [999999, Number.MAX_SAFE_INTEGER]) {
        await expect(
          service.getPublicVersionDiff(
            REVISION_CONTENT_TYPES.ARTICLE,
            'bai-1',
            version,
          ),
        ).rejects.toThrow(NotFoundException);
      }
    });
  });

  describe('3. Chuỗi độc hại (XSS / SQLi-like / path traversal / null byte / chuỗi rất dài)', () => {
    it('decodeUploadOriginalName giữ nguyên an toàn chuỗi traversal, null byte, 10k ký tự, Latin-1 lỗi và emoji', () => {
      expect(decodeUploadOriginalName('../../etc/passwd.mp3')).toBe(
        '../../etc/passwd.mp3',
      );
      expect(decodeUploadOriginalName('sound\0evil.mp3')).toBe(
        'sound\0evil.mp3',
      );
      const longName = `${'a'.repeat(10000)}.mp3`;
      expect(decodeUploadOriginalName(longName)).toBe(longName);
      expect(decodeUploadOriginalName('café.mp3')).toBe('café.mp3');
      expect(decodeUploadOriginalName('Lịch sử 🏛️ Việt Nam.mp3')).toBe(
        'Lịch sử 🏛️ Việt Nam.mp3',
      );
    });

    it('BlogService tìm kiếm chuỗi XSS/SQLi không crash và chặn gỡ bài với lý do rỗng/khoảng trắng', async () => {
      const { service, prisma } = createBlogServiceFixture();
      const xss = '<script>alert(1)</script>';
      const sqli = "' OR 1=1 --";

      await service.listPostsForManagement({ search: xss });
      await service.listPostsForManagement({ search: sqli });
      expect(prisma.blogPost.findMany).toHaveBeenCalledTimes(2);

      prisma.blogPost.findUnique.mockResolvedValueOnce({
        id: 'post-1',
        authorId: 'author-1',
        title: xss,
        status: ContentStatus.PUBLISHED,
        author: { role: UserRole.USER },
      });
      await expect(
        service.deletePost('post-1', 'admin-1', UserRole.ADMIN, '   \t\n  '),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('4. Truy cập sai quyền (RBAC / IDOR / leo thang đặc quyền)', () => {
    it('chặn tác giả nhồi thêm title/contentBlocks khi rút bài LONG_FORM PENDING_REVIEW về DRAFT', async () => {
      const { service, prisma } = createBlogServiceFixture();
      prisma.blogPost.findUnique.mockResolvedValueOnce({
        id: 'post-1',
        authorId: 'user-1',
        slug: 'slug-1',
        title: 'Gốc',
        postType: PostType.LONG_FORM,
        status: ContentStatus.PENDING_REVIEW,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });

      await expect(
        service.updatePost(
          'post-1',
          {
            status: ContentStatus.DRAFT,
            title: 'Lén đổi tiêu đề',
            contentBlocks: [{ type: 'paragraph', text: 'injected' }],
          },
          'user-1',
          UserRole.USER,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.blogPost.update).not.toHaveBeenCalled();
    });

    it('chặn USER tự đặt ARCHIVED, sửa bài ARCHIVED hoặc xóa bài người khác', async () => {
      const { service, prisma } = createBlogServiceFixture();
      prisma.blogPost.findUnique.mockResolvedValueOnce({
        id: 'post-1',
        authorId: 'user-1',
        slug: 'slug-1',
        title: 'Bài 1',
        postType: PostType.LONG_FORM,
        status: ContentStatus.DRAFT,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });
      await expect(
        service.updatePost(
          'post-1',
          { status: ContentStatus.ARCHIVED },
          'user-1',
          UserRole.USER,
        ),
      ).rejects.toThrow(ForbiddenException);

      prisma.blogPost.findUnique.mockResolvedValueOnce({
        id: 'post-2',
        authorId: 'user-1',
        slug: 'slug-2',
        title: 'Bài 2',
        postType: PostType.LONG_FORM,
        status: ContentStatus.ARCHIVED,
        createdAt: new Date(),
        author: { role: UserRole.USER },
      });
      await expect(
        service.updatePost(
          'post-2',
          { title: 'Cố sửa bài đã gỡ' },
          'user-1',
          UserRole.USER,
        ),
      ).rejects.toThrow(ForbiddenException);

      prisma.blogPost.findUnique.mockResolvedValueOnce({
        id: 'post-3',
        authorId: 'owner-99',
        title: 'Bài người khác',
        status: ContentStatus.PUBLISHED,
        author: { role: UserRole.USER },
      });
      await expect(
        service.deletePost('post-3', 'user-1', UserRole.USER, 'Lý do'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('chặn MODERATOR xóa track của người khác, track có học viên, hoặc track có chặng PUBLISHED', async () => {
      const { service, prisma } = createLearningPathFixture();
      const editor = { userId: 'editor-1', role: UserRole.MODERATOR };

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-other',
        status: ContentStatus.DRAFT,
        createdBy: 'other-user',
      });
      await expect(service.deleteTrack('track-other', editor)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-enr',
        status: ContentStatus.ARCHIVED,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'st-1',
          status: ContentStatus.ARCHIVED,
          createdBy: 'editor-1',
          _count: { enrollments: 4 },
        },
      ]);
      await expect(service.deleteTrack('track-enr', editor)).rejects.toThrow(
        ConflictException,
      );

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-pub',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'st-2',
          status: ContentStatus.PUBLISHED,
          createdBy: 'editor-1',
          _count: { enrollments: 0 },
        },
      ]);
      await expect(service.deleteTrack('track-pub', editor)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('5. Điều kiện không mong đợi (timeout, mất kết nối, dịch vụ phụ thuộc lỗi)', () => {
    it('UploadService trả BadGatewayException khi R2 hoặc Cloudinary gặp ETIMEDOUT / ECONNABORTED / 503', async () => {
      config.r2_account_id = 'acc-demo';
      config.r2_access_key_id = 'key';
      config.r2_secret_access_key = 'secret';
      config.r2_bucket_name = 'bucket';
      config.r2_public_url = ['https', '//pub-demo.r2.dev'].join(':');
      config.r2_endpoint = '';
      config.cloudinary_cloud_name = '';
      config.cloudinary_api_key = '';
      config.cloudinary_api_secret = '';

      const r2Service = new UploadService();
      for (const msg of [
        'ETIMEDOUT',
        'ECONNABORTED',
        '503 Service Unavailable',
      ]) {
        jest
          .spyOn(S3Client.prototype, 'send')
          .mockRejectedValueOnce(new Error(msg) as never);
        await expect(
          r2Service.processUploadedFile(
            {
              originalname: 'clip.mp4',
              size: 1024,
              buffer: MP4_HEADER,
            } as Express.Multer.File,
            undefined,
            'Missing',
            'video',
          ),
        ).rejects.toThrow(BadGatewayException);
      }

      config.r2_account_id = '';
      config.r2_access_key_id = '';
      config.r2_secret_access_key = '';
      config.r2_bucket_name = '';
      config.r2_public_url = '';
      config.cloudinary_cloud_name = 'demo-cloud';
      config.cloudinary_api_key = '123';
      config.cloudinary_api_secret = 'sec';

      const cloudService = new UploadService();
      jest.spyOn(cloudinary.uploader, 'upload_stream').mockImplementation(((
        _opts: unknown,
        cb?: (err?: unknown, res?: unknown) => void,
      ) => ({
        end: () => cb?.(new Error('ETIMEDOUT')),
      })) as unknown as typeof cloudinary.uploader.upload_stream);

      await expect(
        cloudService.processUploadedFile(
          {
            originalname: 'audio.mp3',
            size: 1024,
            buffer: MP3_ID3_HEADER,
          } as Express.Multer.File,
          undefined,
          'Missing',
          'audio',
        ),
      ).rejects.toThrow(BadGatewayException);
    });

    it('BlogService.deletePost vẫn gỡ mềm thành công khi NotificationService.notify bị timeout/Redis down', async () => {
      const { service, prisma, notificationService } =
        createBlogServiceFixture();
      prisma.blogPost.findUnique.mockResolvedValueOnce({
        id: 'post-1',
        authorId: 'author-1',
        title: 'Bài vi phạm',
        status: ContentStatus.PUBLISHED,
        author: { role: UserRole.USER },
      });
      notificationService.notify.mockRejectedValueOnce(
        new Error('Redis connection lost'),
      );

      await expect(
        service.deletePost('post-1', 'admin-1', UserRole.ADMIN, 'Vi phạm'),
      ).resolves.toEqual({ success: true, id: 'post-1', archived: true });
      expect(prisma.blogPost.update).toHaveBeenCalledTimes(1);
    });

    it('LearningPathService.deleteTrack lan truyền lỗi sạch khi Prisma $transaction mất kết nối DB', async () => {
      const { service, prisma } = createLearningPathFixture();
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-1',
        status: ContentStatus.ARCHIVED,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([]);
      prisma.$transaction.mockRejectedValueOnce(
        new Error('DB connection lost'),
      );

      await expect(
        service.deleteTrack('track-1', {
          userId: 'editor-1',
          role: UserRole.MODERATOR,
        }),
      ).rejects.toThrow('DB connection lost');
    });
  });
});
