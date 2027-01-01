import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ContentStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../services/prisma.service';
import { REVISION_DIRECTIVE_KEY } from '../../content-revision/content-revision.interceptor';
import { ContentWriteGuard, type ContentResource } from './content-write.guard';

interface FakeRequest {
  user?: { userId: string; role: UserRole };
  method?: string;
  body?: Record<string, unknown>;
  params: Record<string, string>;
  [REVISION_DIRECTIVE_KEY]?: { mode: string };
}

describe('ContentWriteGuard', () => {
  let guard: ContentWriteGuard;
  const reflector = { get: jest.fn() };
  const prisma = {
    article: { findUnique: jest.fn() },
    topic: { findUnique: jest.fn() },
    authUser: { findUnique: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ContentWriteGuard,
        { provide: Reflector, useValue: reflector },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    guard = moduleRef.get(ContentWriteGuard);
  });

  function run(
    resource: ContentResource,
    role: UserRole,
    request: Omit<FakeRequest, 'user'> = { params: {} },
    userId = 'u-1',
  ) {
    reflector.get.mockReturnValue(resource);
    const req: FakeRequest = {
      method: 'PATCH',
      ...request,
      user: { userId, role },
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => undefined,
    } as unknown as ExecutionContext;
    return { result: guard.canActivate(context), req };
  }

  it('chặn người học (USER) ghi nội dung CMS', async () => {
    await expect(run({ model: 'topic' }, UserRole.USER).result).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('biên tập viên không tạo thẳng bài viết ở trạng thái PUBLISHED', async () => {
    await expect(
      run({ model: 'article' }, UserRole.MODERATOR, {
        params: {},
        body: { status: ContentStatus.PUBLISHED },
      }).result,
    ).rejects.toThrow(ForbiddenException);
  });

  it('biên tập viên tạo bài viết nháp được', async () => {
    await expect(
      run({ model: 'article' }, UserRole.MODERATOR, {
        params: {},
        body: { status: ContentStatus.DRAFT },
      }).result,
    ).resolves.toBe(true);
  });

  it('người duyệt (ADMIN) tạo thẳng bài viết PUBLISHED và chủ đề PUBLISHED được', async () => {
    await expect(
      run({ model: 'article' }, UserRole.ADMIN, {
        params: {},
        body: { status: ContentStatus.PUBLISHED },
      }).result,
    ).resolves.toBe(true);

    await expect(
      run({ model: 'topic' }, UserRole.ADMIN, {
        params: {},
        body: { status: ContentStatus.PUBLISHED },
      }).result,
    ).resolves.toBe(true);
  });

  it('người duyệt (ADMIN) vẫn bị chặn đặt REJECTED ngoài endpoint Review', async () => {
    prisma.article.findUnique.mockResolvedValue({
      status: ContentStatus.PENDING_REVIEW,
      createdBy: 'u-1',
    });

    await expect(
      run({ model: 'article', idParam: 'id' }, UserRole.ADMIN, {
        params: { id: 'a-1' },
        body: { status: ContentStatus.REJECTED },
      }).result,
    ).rejects.toThrow(ForbiddenException);
  });

  it('biên tập viên không sửa chủ đề đã xuất bản', async () => {
    prisma.topic.findUnique.mockResolvedValue({
      status: ContentStatus.PUBLISHED,
    });

    await expect(
      run({ model: 'topic', idParam: 'id' }, UserRole.MODERATOR, {
        params: { id: 't-1' },
        body: {},
      }).result,
    ).rejects.toThrow(ForbiddenException);
  });

  it('biên tập viên sửa bài viết đã xuất bản CỦA CHÍNH MÌNH → chuyển thành bản sửa chờ duyệt', async () => {
    prisma.article.findUnique.mockResolvedValue({
      status: ContentStatus.PUBLISHED,
      createdBy: 'u-1',
    });

    const { result, req } = run(
      { model: 'article', idParam: 'id', versioned: true },
      UserRole.MODERATOR,
      { params: { id: 'a-1' }, body: { title: 'Sửa tiêu đề' } },
    );

    await expect(result).resolves.toBe(true);
    expect(req[REVISION_DIRECTIVE_KEY]?.mode).toBe('PROPOSE');
  });

  it('biên tập viên hoặc người duyệt khác không được sửa hay đề xuất bản sửa trên bài của người khác', async () => {
    prisma.article.findUnique.mockResolvedValue({
      status: ContentStatus.PUBLISHED,
      createdBy: 'other-author',
    });

    await expect(
      run(
        { model: 'article', idParam: 'id', versioned: true },
        UserRole.MODERATOR,
        { params: { id: 'a-1' }, body: { title: 'Sửa ké' } },
      ).result,
    ).rejects.toThrow(ForbiddenException);

    await expect(
      run(
        { model: 'article', idParam: 'id', versioned: true },
        UserRole.ADMIN,
        { params: { id: 'a-1' }, body: { title: 'Reviewer sửa ké' } },
      ).result,
    ).rejects.toThrow(ForbiddenException);

    await expect(
      run(
        { model: 'article', idParam: 'id', versioned: true },
        UserRole.SUPERADMIN,
        { params: { id: 'a-1' }, body: { title: 'SuperAdmin sửa' } },
      ).result,
    ).rejects.toThrow(ForbiddenException);

    // SUPERADMIN không được tạo, sửa, lưu trữ hoặc xóa bài biên tập
    await expect(
      run({ model: 'article' }, UserRole.SUPERADMIN, {
        method: 'POST',
        params: {},
        body: { title: 'SuperAdmin tạo bài' },
      }).result,
    ).rejects.toThrow(ForbiddenException);

    await expect(
      run({ model: 'article', idParam: 'id' }, UserRole.SUPERADMIN, {
        method: 'DELETE',
        params: { id: 'a-1' },
      }).result,
    ).rejects.toThrow(ForbiddenException);
  });

  describe('lưu trữ: PUBLISHED ⇄ ARCHIVED', () => {
    const articleWithStatus = (
      current: ContentStatus,
      next: ContentStatus,
      role: UserRole,
      createdBy = 'other-author',
      ownerRole: UserRole = UserRole.MODERATOR,
      extraBody: Record<string, unknown> = {},
    ) => {
      prisma.article.findUnique.mockResolvedValue({
        status: current,
        createdBy,
      });
      prisma.authUser.findUnique.mockResolvedValue({ role: ownerRole });
      return run({ model: 'article', idParam: 'id', versioned: true }, role, {
        params: { id: 'a-1' },
        body: { status: next, ...extraBody },
      }).result;
    };

    it('người duyệt lưu trữ bài đang xuất bản (kèm archiveReason tùy chọn) của MODERATOR được, chặn bài của ADMIN khác hoặc SUPERADMIN', async () => {
      await expect(
        articleWithStatus(
          ContentStatus.PUBLISHED,
          ContentStatus.ARCHIVED,
          UserRole.ADMIN,
          'other-editor',
          UserRole.MODERATOR,
          { archiveReason: 'Cập nhật lại nội dung' },
        ),
      ).resolves.toBe(true);

      await expect(
        articleWithStatus(
          ContentStatus.PUBLISHED,
          ContentStatus.ARCHIVED,
          UserRole.ADMIN,
          'other-editor',
          UserRole.MODERATOR,
          { archiveReason: 'Cập nhật', title: 'Đổi tiêu đề' },
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        articleWithStatus(
          ContentStatus.PUBLISHED,
          ContentStatus.ARCHIVED,
          UserRole.ADMIN,
          'other-admin',
          UserRole.ADMIN,
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        articleWithStatus(
          ContentStatus.PUBLISHED,
          ContentStatus.ARCHIVED,
          UserRole.ADMIN,
          'sa-1',
          UserRole.SUPERADMIN,
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        articleWithStatus(
          ContentStatus.PUBLISHED,
          ContentStatus.ARCHIVED,
          UserRole.SUPERADMIN,
          'other-admin',
          UserRole.ADMIN,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('biên tập viên không lưu trữ được, kể cả qua đường bản sửa chờ duyệt', async () => {
      await expect(
        articleWithStatus(
          ContentStatus.PUBLISHED,
          ContentStatus.ARCHIVED,
          UserRole.MODERATOR,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('không lưu trữ bản nháp', async () => {
      await expect(
        articleWithStatus(
          ContentStatus.DRAFT,
          ContentStatus.ARCHIVED,
          UserRole.ADMIN,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('không tạo mới thẳng ở trạng thái lưu trữ', async () => {
      await expect(
        run({ model: 'article' }, UserRole.ADMIN, {
          params: {},
          body: { status: ContentStatus.ARCHIVED },
        }).result,
      ).rejects.toThrow(BadRequestException);
    });

    it('người duyệt xuất bản lại từ lưu trữ trực tiếp lên PUBLISHED được', async () => {
      await expect(
        articleWithStatus(
          ContentStatus.ARCHIVED,
          ContentStatus.PUBLISHED,
          UserRole.ADMIN,
        ),
      ).resolves.toBe(true);
    });

    it('chặn hạ trạng thái từ lưu trữ về bản nháp', async () => {
      await expect(
        articleWithStatus(
          ContentStatus.ARCHIVED,
          ContentStatus.DRAFT,
          UserRole.ADMIN,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('sửa nội dung bài lưu trữ của chính mình mà không đổi trạng thái vẫn được (người duyệt)', async () => {
      prisma.article.findUnique.mockResolvedValue({
        status: ContentStatus.ARCHIVED,
        createdBy: 'u-1',
      });
      await expect(
        run(
          { model: 'article', idParam: 'id', versioned: true },
          UserRole.ADMIN,
          {
            params: { id: 'a-1' },
            body: {},
          },
        ).result,
      ).resolves.toBe(true);
    });

    it('biên tập viên sửa bài lưu trữ của chính mình và gửi duyệt lại (ARCHIVED → PENDING_REVIEW) được', async () => {
      prisma.article.findUnique.mockResolvedValue({
        status: ContentStatus.ARCHIVED,
        createdBy: 'u-1',
      });
      await expect(
        run(
          { model: 'article', idParam: 'id', versioned: true },
          UserRole.MODERATOR,
          {
            params: { id: 'a-1' },
            body: {
              title: 'Bản cập nhật',
              status: ContentStatus.PENDING_REVIEW,
            },
          },
        ).result,
      ).resolves.toBe(true);
    });

    it('chặn biên tập viên sửa bài lưu trữ của người khác', async () => {
      prisma.article.findUnique.mockResolvedValue({
        status: ContentStatus.ARCHIVED,
        createdBy: 'other-user',
      });
      await expect(
        run(
          { model: 'article', idParam: 'id', versioned: true },
          UserRole.MODERATOR,
          {
            params: { id: 'a-1' },
            body: { status: ContentStatus.PENDING_REVIEW },
          },
        ).result,
      ).rejects.toThrow(ForbiddenException);
    });

    it('chặn biên tập viên hạ bài lưu trữ về bản nháp (ARCHIVED → DRAFT)', async () => {
      prisma.article.findUnique.mockResolvedValue({
        status: ContentStatus.ARCHIVED,
        createdBy: 'u-1',
      });
      await expect(
        run(
          { model: 'article', idParam: 'id', versioned: true },
          UserRole.MODERATOR,
          {
            params: { id: 'a-1' },
            body: { status: ContentStatus.DRAFT },
          },
        ).result,
      ).rejects.toThrow(BadRequestException);
    });
  });
});
