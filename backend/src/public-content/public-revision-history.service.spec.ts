import { NotFoundException } from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import {
  REVISION_CONTENT_TYPES,
  REVISION_KIND,
  REVISION_STATUS,
} from '../content-revision/content-revision.constant';
import { PublicRevisionAction } from './public-revision-history.constant';
import { PublicRevisionHistoryService } from './public-revision-history.service';

function makePrismaMock() {
  return {
    article: {
      findFirst: jest.fn(),
    },
    lesson: {
      findFirst: jest.fn(),
    },
    contentRevision: {
      findMany: jest.fn(),
    },
    authUser: {
      findMany: jest.fn(),
    },
    topic: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    category: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    tag: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
}

describe('PublicRevisionHistoryService', () => {
  let prisma: ReturnType<typeof makePrismaMock>;
  let service: PublicRevisionHistoryService;

  beforeEach(() => {
    prisma = makePrismaMock();
    service = new PublicRevisionHistoryService(
      prisma as unknown as PrismaService,
    );
  });

  it('bài viết chưa từng sửa trả liveVersion = 1 và 1 mốc Xuất bản lần đầu', async () => {
    const publishedAt = new Date('2026-12-07T08:00:00Z');
    const updatedAt = new Date('2026-12-07T08:00:00Z');

    prisma.article.findFirst.mockResolvedValue({
      id: 'art-1',
      slug: 'tran-bach-dang-938',
      title: 'Chiến thắng Bạch Đằng năm 938',
      categoryId: 'cat-1',
      topicId: 'top-1',
      summary: 'Tóm tắt ban đầu',
      contentBlocks: [],
      coverImageUrl: null,
      coverCaption: null,
      dateText: '938',
      startYear: 938,
      endYear: 938,
      metadata: null,
      displayOrder: 0,
      createdBy: 'u-author',
      publishedAt,
      createdAt: publishedAt,
      updatedAt,
      articleTags: [{ tagId: 'tag-1' }],
    });
    prisma.contentRevision.findMany.mockResolvedValue([]);
    prisma.authUser.findMany.mockResolvedValue([
      {
        id: 'u-author',
        username: 'su_gia_an',
        role: 'MODERATOR',
        userProfile: {
          firstName: 'An',
          lastName: 'Trần',
          avatarUrl: null,
          bio: 'Biên tập viên sử Việt',
        },
      },
    ]);

    const result = await service.getArticleHistory('tran-bach-dang-938');

    expect(result.liveVersion).toBe(1);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]).toEqual({
      version: 1,
      action: PublicRevisionAction.INITIAL_PUBLISH,
      date: publishedAt.toISOString(),
      changedFields: [],
      editor: {
        id: 'u-author',
        username: 'su_gia_an',
        displayName: 'Trần An',
        avatarUrl: null,
        bio: 'Biên tập viên sử Việt',
        role: 'MODERATOR',
      },
      isCurrent: true,
    });
    expect(prisma.contentRevision.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          contentType: REVISION_CONTENT_TYPES.ARTICLE,
          contentId: 'art-1',
          OR: [
            { kind: REVISION_KIND.SNAPSHOT },
            { kind: REVISION_KIND.PROPOSAL, status: REVISION_STATUS.APPROVED },
          ],
        }),
      }),
    );
  });

  it('bài đã sửa qua 2 lần trả đúng thứ tự v3 -> v2 -> v1, changedFields và loại bỏ trường nội bộ', async () => {
    const publishedAt = new Date('2026-12-01T08:00:00Z');
    const v2ReviewedAt = new Date('2026-12-05T10:30:00Z');
    const v3SnapshotAt = new Date('2026-12-10T14:00:00Z');

    prisma.article.findFirst.mockResolvedValue({
      id: 'art-2',
      slug: 'nha-tran',
      title: 'Triều đại Nhà Trần (Cập nhật)',
      categoryId: 'cat-1',
      topicId: 'top-1',
      summary: 'Tóm tắt mới nhất v3',
      contentBlocks: [{ type: 'paragraph', text: 'Nội dung mới' }],
      coverImageUrl: '/uploads/cover-v3.jpg',
      coverCaption: null,
      dateText: '1226 - 1400',
      startYear: 1226,
      endYear: 1400,
      metadata: null,
      displayOrder: 0,
      createdBy: 'u-author',
      publishedAt,
      createdAt: publishedAt,
      updatedAt: v3SnapshotAt,
      articleTags: [],
    });

    prisma.contentRevision.findMany.mockResolvedValue([
      {
        id: 'snap-1',
        kind: REVISION_KIND.SNAPSHOT,
        status: REVISION_STATUS.ARCHIVED,
        version: 1,
        payload: {
          title: 'Triều đại Nhà Trần',
          summary: 'Tóm tắt ban đầu v1',
          contentBlocks: [{ type: 'paragraph', text: 'Nội dung cũ' }],
          coverImageUrl: null,
          dateText: '1226 - 1400',
          startYear: 1226,
          endYear: 1400,
        },
        authorId: 'u-admin',
        reviewedAt: null,
        createdAt: new Date('2026-12-05T10:00:00Z'),
      },
      {
        id: 'prop-2',
        kind: REVISION_KIND.PROPOSAL,
        status: REVISION_STATUS.APPROVED,
        version: 2,
        payload: {},
        authorId: 'u-mod',
        reviewedAt: v2ReviewedAt,
        createdAt: new Date('2026-12-05T09:00:00Z'),
      },
      {
        id: 'snap-2',
        kind: REVISION_KIND.SNAPSHOT,
        status: REVISION_STATUS.ARCHIVED,
        version: 2,
        payload: {
          title: 'Triều đại Nhà Trần',
          summary: 'Tóm tắt v2',
          contentBlocks: [{ type: 'paragraph', text: 'Nội dung mới' }],
          coverImageUrl: null,
          dateText: '1226 - 1400',
          startYear: 1226,
          endYear: 1400,
        },
        authorId: 'u-admin',
        reviewedAt: null,
        createdAt: v3SnapshotAt,
      },
      // Dữ liệu bẩn nếu DB/mock có trả về PENDING/REJECTED cũng bị lọc sạch
      {
        id: 'prop-pending',
        kind: REVISION_KIND.PROPOSAL,
        status: REVISION_STATUS.PENDING,
        version: 4,
        payload: { title: 'Bản nháp bí mật' },
        authorId: 'u-mod',
        reviewedAt: null,
        createdAt: new Date('2026-12-12T00:00:00Z'),
      },
    ]);

    prisma.authUser.findMany.mockResolvedValue([
      {
        id: 'u-author',
        username: 'author_one',
        role: 'MODERATOR',
        userProfile: {
          firstName: 'Một',
          lastName: 'Tác giả',
          avatarUrl: null,
          bio: null,
        },
      },
      {
        id: 'u-mod',
        username: 'editor_hai',
        role: 'MODERATOR',
        userProfile: {
          firstName: 'Hai',
          lastName: 'Biên tập',
          avatarUrl: null,
          bio: null,
        },
      },
      {
        id: 'u-admin',
        username: 'admin_ba',
        role: 'ADMIN',
        userProfile: {
          firstName: 'Ba',
          lastName: 'Quản lý',
          avatarUrl: null,
          bio: null,
        },
      },
    ]);

    const result = await service.getArticleHistory('nha-tran');

    expect(result.liveVersion).toBe(3);
    expect(result.entries.map((e) => e.version)).toEqual([3, 2, 1]);

    // v3: snapshot 2 -> live (đổi Tiêu đề, Tóm tắt, Ảnh bìa)
    expect(result.entries[0].isCurrent).toBe(true);
    expect(result.entries[0].action).toBe(PublicRevisionAction.UPDATED);
    expect(result.entries[0].editor?.username).toBe('admin_ba');
    expect(result.entries[0].changedFields).toEqual(
      expect.arrayContaining(['Tiêu đề', 'Tóm tắt', 'Ảnh bìa']),
    );
    expect(result.entries[0]).not.toHaveProperty('payload');
    expect(result.entries[0]).not.toHaveProperty('reviewNote');

    // v2: snapshot 1 -> snapshot 2 (approved proposal bởi u-mod)
    expect(result.entries[1].isCurrent).toBe(false);
    expect(result.entries[1].editor?.username).toBe('editor_hai');
    expect(result.entries[1].date).toBe(v2ReviewedAt.toISOString());
    expect(result.entries[1].changedFields).toEqual(
      expect.arrayContaining(['Tóm tắt', 'Nội dung']),
    );

    // v1: xuất bản lần đầu
    expect(result.entries[2].action).toBe(PublicRevisionAction.INITIAL_PUBLISH);
    expect(result.entries[2].editor?.username).toBe('author_one');
    expect(result.entries[2].changedFields).toEqual([]);
  });

  it('bài học không tồn tại hoặc chưa xuất bản ném NotFoundException', async () => {
    prisma.lesson.findFirst.mockResolvedValue(null);

    await expect(service.getLessonHistory('bai-nhap')).rejects.toThrow(
      NotFoundException,
    );
    expect(prisma.lesson.findFirst).toHaveBeenCalledWith({
      where: { slug: 'bai-nhap', status: ContentStatus.PUBLISHED },
    });
  });

  it('getArticleVersionDiff trả toàn văn document/previousDocument cho v2, hỗ trợ xem v1 và chặn số phiên bản sai', async () => {
    prisma.article.findFirst.mockResolvedValue({
      id: 'art-diff',
      slug: 'bach-dang-1288',
      title: 'Chiến thắng Bạch Đằng 1288 (mới)',
      categoryId: 'cat-new',
      topicId: null,
      summary: 'Tóm tắt mới',
      contentBlocks: [{ id: 'b1', type: 'TEXT', content: 'Đoạn mới v2' }],
      coverImageUrl: null,
      coverCaption: null,
      dateText: '1288',
      startYear: 1288,
      endYear: 1288,
      metadata: { sources: ['Đại Việt sử ký toàn thư'] },
      displayOrder: 0,
      createdBy: 'u-1',
      publishedAt: new Date('2026-11-22T08:00:00Z'),
      createdAt: new Date('2026-11-22T08:00:00Z'),
      updatedAt: new Date('2026-12-23T08:00:00Z'),
      articleTags: [],
    });

    const snapV1 = {
      kind: REVISION_KIND.SNAPSHOT,
      status: REVISION_STATUS.ARCHIVED,
      version: 1,
      payload: {
        title: 'Chiến thắng Bạch Đằng 1288',
        categoryId: 'cat-old',
        summary: 'Tóm tắt cũ',
        contentBlocks: [{ id: 'b1', type: 'TEXT', content: 'Đoạn cũ v1' }],
        metadata: { sources: ['Nguồn cũ v1'] },
      },
      authorId: 'u-1',
      reviewedAt: null,
      createdAt: new Date('2026-12-23T08:00:00Z'),
    };
    prisma.contentRevision.findMany.mockResolvedValue([snapV1]);
    prisma.authUser.findMany.mockResolvedValue([
      {
        id: 'u-1',
        username: 'editor',
        role: 'MODERATOR',
        userProfile: {
          firstName: 'An',
          lastName: 'Trần',
          avatarUrl: null,
          bio: null,
        },
      },
    ]);
    prisma.category.findMany.mockResolvedValue([
      { id: 'cat-old', name: 'Sự kiện' },
      { id: 'cat-new', name: 'Chiến dịch' },
    ]);

    const diffV2 = await service.getArticleVersionDiff('bach-dang-1288', 2);
    expect(diffV2.version).toBe(2);
    expect(diffV2.previousVersion).toBe(1);
    expect(diffV2.editor?.username).toBe('editor');
    expect(diffV2.document.title).toBe('Chiến thắng Bạch Đằng 1288 (mới)');
    expect(diffV2.document.sources).toEqual(['Đại Việt sử ký toàn thư']);
    expect(diffV2.previousDocument?.title).toBe('Chiến thắng Bạch Đằng 1288');
    expect(diffV2.previousDocument?.sources).toEqual(['Nguồn cũ v1']);
    expect(diffV2.labels).toEqual({
      'cat-old': 'Sự kiện',
      'cat-new': 'Chiến dịch',
    });
    expect(diffV2.changes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'title' }),
        expect.objectContaining({ key: 'categoryId' }),
      ]),
    );

    const docV1 = await service.getArticleVersionDiff('bach-dang-1288', 1);
    expect(docV1.version).toBe(1);
    expect(docV1.previousVersion).toBeNull();
    expect(docV1.previousDocument).toBeNull();
    expect(docV1.document.title).toBe('Chiến thắng Bạch Đằng 1288');
    expect(docV1.changes).toEqual([]);

    await expect(
      service.getArticleVersionDiff('bach-dang-1288', 0),
    ).rejects.toThrow(NotFoundException);

    await expect(
      service.getArticleVersionDiff('bach-dang-1288', 5),
    ).rejects.toThrow(NotFoundException);
  });
});
