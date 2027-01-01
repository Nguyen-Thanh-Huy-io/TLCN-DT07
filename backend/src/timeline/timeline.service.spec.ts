import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContentStatus, UserRole } from '@prisma/client';
import { ACCESS_MESSAGES } from '../common/access/access.constant';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewDecision,
  ReviewedContentKind,
} from '../common/constants/content-review-events.constant';
import { PrismaService } from '../common/services/prisma.service';
import { SlugService } from '../common/services/slug.service';
import { ReviewTimelineStatus } from './dto/timeline.dto';
import { TimelineService } from './timeline.service';

describe('TimelineService', () => {
  let service: TimelineService;
  const tx = {
    timeline: { update: jest.fn() },
    timelineNode: {
      findMany: jest.fn(),
      deleteMany: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    timelineNodeArticle: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
  };
  const prisma = {
    timeline: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findUnique: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'tl-1' }),
      update: jest.fn().mockResolvedValue({ id: 'tl-1' }),
      delete: jest.fn(),
    },
    article: { count: jest.fn() },
    authUser: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn((fn: (client: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };

  const eventEmitter = {
    emit: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    tx.timelineNode.findMany.mockResolvedValue([]);
    prisma.timeline.findUnique.mockImplementation(
      ({
        where,
      }: {
        where: { id?: string; slug?: string; topicId?: string };
      }) => {
        if (where.slug || where.topicId) return null;
        return {
          id: where.id,
          slug: 'dong-thoi-gian',
          topicId: null,
          status: ContentStatus.DRAFT,
          authorId: 'author-1',
          title: 'Dòng thời gian mẫu',
          rejectionReason: null,
          nodes: [],
        };
      },
    );
    const moduleRef = await Test.createTestingModule({
      providers: [
        TimelineService,
        SlugService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();
    service = moduleRef.get(TimelineService);
  });

  describe('create', () => {
    it('lưu mốc theo đúng thứ tự gửi lên và sinh slug từ tiêu đề', async () => {
      await service.create({
        title: 'Thời Trần',
        nodes: [
          { title: 'Lập triều', year: 1226 },
          { title: 'Bạch Đằng', year: 1288 },
        ],
      });

      const data = prisma.timeline.create.mock.calls[0][0].data;
      expect(data.slug).toBe('thoi-tran');
      expect(
        data.nodes.create.map((n: { title: string; displayOrder: number }) => [
          n.title,
          n.displayOrder,
        ]),
      ).toEqual([
        ['Lập triều', 0],
        ['Bạch Đằng', 1],
      ]);
    });

    it('nhận năm TCN (số âm)', async () => {
      await expect(
        service.create({
          title: 'Cổ đại',
          nodes: [{ title: 'Âu Lạc', year: -257 }],
        }),
      ).resolves.toBeDefined();
    });

    it('chặn năm kết thúc trước năm bắt đầu', async () => {
      await expect(
        service.create({
          title: 'Sai',
          nodes: [{ title: 'x', year: 1288, endYear: 1200 }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timeline.create).not.toHaveBeenCalled();
    });

    it('chặn mốc trỏ tới bài viết không tồn tại', async () => {
      prisma.article.count.mockResolvedValue(1);

      await expect(
        service.create({
          title: 'Có bài',
          nodes: [
            { title: 'a', articleId: 'art-1' },
            { title: 'b', articleId: 'art-khong-co' },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('slug tự đặt bị trùng thì báo 409', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({ id: 'khac' });

      await expect(
        service.create({ title: 'Trùng', slug: 'da-co' }),
      ).rejects.toThrow(ConflictException);
    });

    it('cho phép tạo nhiều Timeline cùng gắn 1 Chủ đề (1–N)', async () => {
      prisma.timeline.findUnique.mockImplementation(
        ({ where }: { where: { id?: string; slug?: string } }) =>
          where.slug ? null : { id: where.id ?? 'tl-1', nodes: [] },
      );

      await expect(
        service.create({ title: 'Mới', topicId: 'topic-1' }),
      ).resolves.toBeDefined();
      expect(prisma.timeline.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ topicId: 'topic-1' }),
        }),
      );
    });

    it('create chặn 403 khi cố tạo thẳng với status PUBLISHED (bắt buộc duyệt chéo)', async () => {
      await expect(
        service.create({ title: 'Chưa gắn', status: ContentStatus.PUBLISHED }),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.timeline.create).not.toHaveBeenCalled();
    });

    it('gửi duyệt (PENDING_REVIEW) thiếu Chủ đề thì chặn 400', async () => {
      await expect(
        service.create({
          title: 'Thiếu chủ đề',
          status: ContentStatus.PENDING_REVIEW,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timeline.create).not.toHaveBeenCalled();
    });

    it('gửi duyệt (PENDING_REVIEW) kèm Chủ đề thì tạo được', async () => {
      await expect(
        service.create({
          title: 'Có chủ đề',
          topicId: 'topic-moi',
          status: ContentStatus.PENDING_REVIEW,
        }),
      ).resolves.toBeDefined();
    });

    it('DRAFT cho phép mốc thiếu cả year lẫn dateText', async () => {
      await expect(
        service.create({
          title: 'Bản nháp chưa có năm',
          status: ContentStatus.DRAFT,
          nodes: [{ title: 'Mốc tạm', year: null, dateText: null }],
        }),
      ).resolves.toBeDefined();
      expect(prisma.timeline.create).toHaveBeenCalledTimes(1);
    });

    it('gửi duyệt (PENDING_REVIEW) chặn 400 khi mốc thiếu cả year lẫn dateText', async () => {
      await expect(
        service.create({
          title: 'Gửi duyệt thiếu năm',
          topicId: 'topic-1',
          status: ContentStatus.PENDING_REVIEW,
          nodes: [{ title: 'Mốc trống năm', year: null, dateText: '   ' }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timeline.create).not.toHaveBeenCalled();
    });

    it('gửi duyệt (PENDING_REVIEW) thành công khi mốc chỉ có dateText hoặc chỉ có year', async () => {
      await expect(
        service.create({
          title: 'Đủ thông tin niên đại',
          topicId: 'topic-1',
          status: ContentStatus.PENDING_REVIEW,
          nodes: [
            { title: 'Mốc theo nhãn', year: null, dateText: 'Thế kỷ X' },
            { title: 'Mốc theo năm', year: 938, dateText: null },
          ],
        }),
      ).resolves.toBeDefined();
      expect(prisma.timeline.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('update', () => {
    it('gửi danh sách mốc mới thì xoá mốc cũ không còn và tạo mốc mới trong 1 transaction', async () => {
      await service.update('tl-1', {
        nodes: [{ title: 'Mốc mới', year: 938 }],
      });

      expect(tx.timelineNode.findMany).toHaveBeenCalledWith({
        where: { timelineId: 'tl-1' },
        select: { id: true },
      });
      expect(tx.timelineNode.deleteMany).toHaveBeenCalledWith({
        where: { timelineId: 'tl-1' },
      });
      expect(tx.timelineNode.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: 'Mốc mới',
          timelineId: 'tl-1',
          displayOrder: 0,
        }),
      });
    });

    it('giữ nguyên id các mốc đã tồn tại (update in-place), chỉ xoá mốc bị bỏ và tạo mốc mới', async () => {
      prisma.article.count.mockResolvedValue(1);
      tx.timelineNode.findMany.mockResolvedValueOnce([
        { id: 'node-keep' },
        { id: 'node-remove' },
      ]);

      await service.update('tl-1', {
        nodes: [
          {
            id: 'node-keep',
            title: 'Mốc giữ lại',
            year: 1288,
            articleIds: ['art-1'],
          },
          { title: 'Mốc thêm mới', year: 1428 },
          { id: 'node-foreign', title: 'Mốc ID ngoài timeline', year: 1789 },
        ],
      });

      expect(tx.timelineNode.deleteMany).toHaveBeenCalledWith({
        where: {
          timelineId: 'tl-1',
          id: { notIn: ['node-keep'] },
        },
      });
      expect(tx.timelineNode.update).toHaveBeenCalledTimes(1);
      expect(tx.timelineNode.update).toHaveBeenCalledWith({
        where: { id: 'node-keep' },
        data: {
          title: 'Mốc giữ lại',
          description: null,
          imageUrl: null,
          dateText: null,
          year: 1288,
          month: null,
          day: null,
          endYear: null,
          displayOrder: 0,
        },
      });
      expect(tx.timelineNodeArticle.deleteMany).toHaveBeenCalledWith({
        where: { nodeId: 'node-keep' },
      });
      expect(tx.timelineNodeArticle.createMany).toHaveBeenCalledWith({
        data: [{ nodeId: 'node-keep', articleId: 'art-1', displayOrder: 0 }],
      });
      expect(tx.timelineNode.create).toHaveBeenCalledTimes(2);
      expect(tx.timelineNode.create).toHaveBeenNthCalledWith(1, {
        data: expect.objectContaining({
          timelineId: 'tl-1',
          title: 'Mốc thêm mới',
          year: 1428,
          displayOrder: 1,
        }),
      });
      expect(tx.timelineNode.create).toHaveBeenNthCalledWith(2, {
        data: expect.objectContaining({
          timelineId: 'tl-1',
          title: 'Mốc ID ngoài timeline',
          year: 1789,
          displayOrder: 2,
        }),
      });
      expect(tx.timelineNode.create.mock.calls[1][0].data.id).not.toBe(
        'node-foreign',
      );
    });

    it('gửi danh sách mốc có articleIds thì không truyền articleId vào timelineNode.create và lưu qua bảng nối N-N', async () => {
      prisma.article.count.mockResolvedValue(2);

      await service.update('tl-1', {
        nodes: [
          {
            title: 'Mốc 1',
            year: 1,
            month: 1,
            day: 1,
            endYear: 2,
            articleIds: ['art-1', 'art-2'],
          },
          {
            title: 'Mốc 2',
            year: 1,
            month: 1,
            day: 1,
            endYear: 3,
            articleId: 'art-2',
          },
        ],
      });

      expect(tx.timelineNode.create).toHaveBeenCalledTimes(2);
      const firstRow = tx.timelineNode.create.mock.calls[0][0].data;
      const secondRow = tx.timelineNode.create.mock.calls[1][0].data;
      expect(firstRow).not.toHaveProperty('articleId');
      expect(secondRow).not.toHaveProperty('articleId');
      expect(tx.timelineNodeArticle.createMany).toHaveBeenNthCalledWith(1, {
        data: [
          { nodeId: firstRow.id, articleId: 'art-1', displayOrder: 0 },
          { nodeId: firstRow.id, articleId: 'art-2', displayOrder: 1 },
        ],
      });
      expect(tx.timelineNodeArticle.createMany).toHaveBeenNthCalledWith(2, {
        data: [{ nodeId: secondRow.id, articleId: 'art-2', displayOrder: 0 }],
      });
    });

    it('chặn mốc có endYear nhưng thiếu year', async () => {
      await expect(
        service.create({
          title: 'Sai niên đại',
          nodes: [{ title: 'Thiếu năm đầu', endYear: 1945 }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timeline.create).not.toHaveBeenCalled();
    });

    it('chặn mốc có day nhưng thiếu month', async () => {
      await expect(
        service.create({
          title: 'Sai ngày',
          nodes: [{ title: 'Thiếu tháng', year: 1945, day: 2 }],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timeline.create).not.toHaveBeenCalled();
    });

    it('chặn mốc có ngày 30/2 không tồn tại', async () => {
      await expect(
        service.create({
          title: 'Sai lịch',
          nodes: [
            { title: 'Ngày không hợp lệ', year: 2024, month: 2, day: 30 },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timeline.create).not.toHaveBeenCalled();
    });

    it('không gửi mốc thì giữ nguyên mốc cũ', async () => {
      await service.update('tl-1', { description: 'Mô tả mới' });

      expect(tx.timeline.update).toHaveBeenCalled();
      expect(tx.timelineNode.deleteMany).not.toHaveBeenCalled();
    });

    it('gửi mảng rỗng thì xoá hết mốc', async () => {
      await service.update('tl-1', { nodes: [] });

      expect(tx.timelineNode.deleteMany).toHaveBeenCalledWith({
        where: { timelineId: 'tl-1' },
      });
      expect(tx.timelineNode.update).not.toHaveBeenCalled();
      expect(tx.timelineNode.create).not.toHaveBeenCalled();
    });

    it('dòng thời gian không tồn tại → 404', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce(null);

      await expect(service.update('khong-co', {})).rejects.toThrow(
        NotFoundException,
      );
    });

    it('cho phép đổi sang Chủ đề đã gắn Timeline khác (1–N)', async () => {
      await expect(
        service.update('tl-1', { topicId: 'topic-1' }),
      ).resolves.toBeDefined();
      expect(tx.timeline.update).toHaveBeenCalledWith({
        where: { id: 'tl-1' },
        data: { topicId: 'topic-1' },
      });
    });

    it('duyệt xuất bản mà chưa có Chủ đề thì báo 400', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-1',
        topicId: null,
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'editor-1',
        title: 'Chưa có chủ đề',
      });
      await expect(
        service.review(
          'tl-1',
          { status: ReviewTimelineStatus.PUBLISHED },
          'reviewer-2',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timeline.update).not.toHaveBeenCalled();
    });

    it('duyệt xuất bản khi Timeline đã có sẵn Chủ đề từ trước thì cập nhật được', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-1',
        slug: 'dong-thoi-gian',
        topicId: 'topic-cu',
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'editor-1',
        title: 'Có sẵn chủ đề',
      });

      await expect(
        service.review(
          'tl-1',
          { status: ReviewTimelineStatus.PUBLISHED },
          'reviewer-2',
        ),
      ).resolves.toBeDefined();
      expect(prisma.timeline.update).toHaveBeenCalled();
    });
  });

  it('findAll phân trang và lọc theo chủ đề', async () => {
    prisma.timeline.count.mockResolvedValue(45);

    const result = await service.findAll({
      page: 3,
      limit: 20,
      topicId: 't-1',
    });

    expect(prisma.timeline.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 40,
        take: 20,
        where: { topicId: 't-1' },
      }),
    );
    expect(result.totalPages).toBe(3);
  });

  it('xoá dòng thời gian không tồn tại → 404', async () => {
    prisma.timeline.findUnique.mockResolvedValueOnce(null);

    await expect(service.remove('khong-co')).rejects.toThrow(NotFoundException);
    expect(prisma.timeline.delete).not.toHaveBeenCalled();
  });

  describe('review transitions & notifications', () => {
    it('lưu authorId khi tạo dòng thời gian', async () => {
      await service.create({ title: 'Có tác giả' }, 'editor-42');

      expect(prisma.timeline.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ authorId: 'editor-42' }),
        }),
      );
    });

    it('từ chối duyệt (PENDING_REVIEW -> REJECTED) qua review lưu REJECTED kèm lý do và phát sự kiện REJECTED', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-cho-duyet',
        topicId: 'topic-1',
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'editor-1',
        title: 'Kháng chiến chống Nguyên',
      });

      await service.review(
        'tl-1',
        {
          status: ReviewTimelineStatus.REJECTED,
          rejectionReason: '  Thiếu mốc 1285  ',
        },
        'reviewer-1',
      );

      expect(prisma.timeline.update).toHaveBeenCalledWith({
        where: { id: 'tl-1' },
        data: {
          status: ContentStatus.REJECTED,
          rejectionReason: 'Thiếu mốc 1285',
        },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.REVIEWED,
        {
          kind: ReviewedContentKind.TIMELINE,
          decision: ReviewDecision.REJECTED,
          contentId: 'tl-1',
          title: 'Kháng chiến chống Nguyên',
          authorId: 'editor-1',
          reviewerId: 'reviewer-1',
          reason: 'Thiếu mốc 1285',
          linkUrl: '/timelines/tl-1',
        },
      );
    });

    it('tương thích ngược: review gửi DRAFT vẫn lưu REJECTED kèm lý do', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-cho-duyet',
        topicId: 'topic-1',
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'editor-1',
        title: 'Kháng chiến chống Nguyên',
      });

      await service.review(
        'tl-1',
        {
          status: ReviewTimelineStatus.DRAFT,
          rejectionReason: 'Cần bổ sung',
        },
        'reviewer-1',
      );

      expect(prisma.timeline.update).toHaveBeenCalledWith({
        where: { id: 'tl-1' },
        data: {
          status: ContentStatus.REJECTED,
          rejectionReason: 'Cần bổ sung',
        },
      });
    });

    it('duyệt (PENDING_REVIEW -> PUBLISHED) qua review xoá rejectionReason và phát sự kiện APPROVED', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-cho-duyet',
        topicId: 'topic-1',
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'editor-1',
        title: 'Thời Lý',
      });

      await service.review(
        'tl-1',
        { status: ReviewTimelineStatus.PUBLISHED },
        'reviewer-2',
      );

      expect(prisma.timeline.update).toHaveBeenCalledWith({
        where: { id: 'tl-1' },
        data: {
          status: ContentStatus.PUBLISHED,
          rejectionReason: null,
        },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.REVIEWED,
        {
          kind: ReviewedContentKind.TIMELINE,
          decision: ReviewDecision.APPROVED,
          contentId: 'tl-1',
          title: 'Thời Lý',
          authorId: 'editor-1',
          reviewerId: 'reviewer-2',
          reason: null,
          linkUrl: '/timelines/tl-1',
        },
      );
    });

    it('review chặn 4-Eyes (403) và từ chối thiếu lý do (400); update chặn tự đặt PUBLISHED (403)', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-self',
        topicId: 'topic-1',
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'reviewer-1',
        title: 'Timeline tự duyệt',
      });
      await expect(
        service.review(
          'tl-1',
          { status: ReviewTimelineStatus.PUBLISHED },
          'reviewer-1',
        ),
      ).rejects.toThrow(ForbiddenException);

      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-reject',
        topicId: 'topic-1',
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'editor-1',
        title: 'Timeline thiếu lý do',
      });
      await expect(
        service.review(
          'tl-1',
          { status: ReviewTimelineStatus.DRAFT, rejectionReason: '   ' },
          'reviewer-2',
        ),
      ).rejects.toThrow(BadRequestException);

      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-draft',
        topicId: 'topic-1',
        status: ContentStatus.DRAFT,
        authorId: 'reviewer-1',
        title: 'Timeline nháp',
        rejectionReason: null,
      });
      await expect(
        service.update(
          'tl-1',
          { status: ContentStatus.PUBLISHED },
          'reviewer-1',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('gửi duyệt từ DRAFT/REJECTED -> PENDING_REVIEW xoá rejectionReason và phát sự kiện SUBMITTED', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-draft',
        topicId: 'topic-1',
        status: ContentStatus.DRAFT,
        authorId: 'editor-1',
        title: 'Thời Lê Sơ',
        rejectionReason: 'Cần bổ sung',
      });

      await service.update('tl-1', { status: ContentStatus.PENDING_REVIEW });

      expect(tx.timeline.update).toHaveBeenCalledWith({
        where: { id: 'tl-1' },
        data: {
          status: ContentStatus.PENDING_REVIEW,
          rejectionReason: null,
        },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.SUBMITTED,
        {
          kind: ReviewedContentKind.TIMELINE,
          contentId: 'tl-1',
          title: 'Thời Lê Sơ',
          authorId: 'editor-1',
          linkUrl: '/review?tab=TIMELINE',
        },
      );

      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-rejected',
        topicId: 'topic-1',
        status: ContentStatus.REJECTED,
        authorId: 'editor-1',
        title: 'Thời Lý',
        rejectionReason: 'Thiếu nguồn',
        nodes: [],
      });

      await service.update('tl-1', { status: ContentStatus.PENDING_REVIEW });

      expect(tx.timeline.update).toHaveBeenLastCalledWith({
        where: { id: 'tl-1' },
        data: {
          status: ContentStatus.PENDING_REVIEW,
          rejectionReason: null,
        },
      });
    });

    it('update DRAFT -> PENDING_REVIEW khi thiếu cả topicId gửi lên và current.topicId thì chặn 400', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-no-topic',
        topicId: null,
        status: ContentStatus.DRAFT,
        authorId: 'editor-1',
        title: 'Timeline thiếu chủ đề',
        rejectionReason: null,
        nodes: [],
      });

      await expect(
        service.update('tl-1', { status: ContentStatus.PENDING_REVIEW }),
      ).rejects.toThrow(BadRequestException);
      expect(tx.timeline.update).not.toHaveBeenCalled();
    });

    it('update DRAFT -> PENDING_REVIEW không gửi nodes vẫn kiểm tra current.nodes và chặn 400 nếu thiếu cả year và dateText', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-draft',
        topicId: 'topic-1',
        status: ContentStatus.DRAFT,
        authorId: 'editor-1',
        title: 'Timeline có mốc thiếu ngày',
        rejectionReason: null,
        nodes: [{ title: 'Mốc thiếu ngày', year: null, dateText: null }],
      });

      await expect(
        service.update('tl-1', { status: ContentStatus.PENDING_REVIEW }),
      ).rejects.toThrow(BadRequestException);
      expect(tx.timeline.update).not.toHaveBeenCalled();
    });

    it('review duyệt lên PUBLISHED chặn 400 nếu current.nodes có mốc thiếu cả year và dateText', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        slug: 'tl-pending',
        topicId: 'topic-1',
        status: ContentStatus.PENDING_REVIEW,
        authorId: 'editor-1',
        title: 'Timeline chờ duyệt thiếu ngày',
        nodes: [{ title: 'Mốc thiếu ngày', year: null, dateText: '  ' }],
      });

      await expect(
        service.review(
          'tl-1',
          { status: ReviewTimelineStatus.PUBLISHED },
          'reviewer-2',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.timeline.update).not.toHaveBeenCalled();
    });
  });

  describe('kiểm tra quyền sở hữu giữa các ADMIN', () => {
    const admin1 = { userId: 'reviewer-1', role: 'ADMIN' };
    const admin2 = { userId: 'reviewer-2', role: 'ADMIN' };
    const superAdmin = { userId: 'sa-1', role: 'SUPERADMIN' };

    it('ADMIN khác bị chặn 403 khi sửa hoặc xóa timeline của người khác', async () => {
      prisma.timeline.findUnique.mockResolvedValue({
        id: 'tl-1',
        slug: 'tl-other',
        topicId: 'topic-1',
        status: ContentStatus.PUBLISHED,
        authorId: 'reviewer-2',
        title: 'Timeline của reviewer2',
        rejectionReason: null,
        nodes: [],
      });

      await expect(
        service.update('tl-1', { title: 'Sửa trộm' }, admin1),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.remove('tl-1', admin1)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('ADMIN chính chủ sửa/xóa thành công; SUPERADMIN bị chặn sửa, xóa và lưu trữ timeline', async () => {
      prisma.timeline.findUnique.mockResolvedValue({
        id: 'tl-1',
        slug: 'tl-own',
        topicId: 'topic-1',
        status: ContentStatus.DRAFT,
        authorId: 'reviewer-2',
        title: 'Timeline của reviewer2',
        rejectionReason: null,
        nodes: [],
      });

      await expect(
        service.update('tl-1', { title: 'Cập nhật' }, admin2),
      ).resolves.toBeDefined();
      await expect(
        service.update('tl-1', { title: 'SuperAdmin sửa' }, superAdmin),
      ).rejects.toThrow(ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE);
      await expect(
        service.update(
          'tl-1',
          { status: ContentStatus.ARCHIVED, title: 'Sửa kèm lưu trữ' },
          superAdmin,
        ),
      ).rejects.toThrow(ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE);
      await expect(service.remove('tl-1', admin2)).resolves.toEqual({
        success: true,
      });
      await expect(service.remove('tl-1', superAdmin)).rejects.toThrow(
        ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE,
      );

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-pub',
        slug: 'tl-pub',
        topicId: 'topic-1',
        status: ContentStatus.PUBLISHED,
        authorId: 'reviewer-2',
        title: 'Timeline đang xuất bản',
        rejectionReason: null,
        nodes: [],
      });
      await expect(
        service.update(
          'tl-pub',
          { status: ContentStatus.ARCHIVED },
          superAdmin,
        ),
      ).rejects.toThrow(ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE);

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-arch',
        slug: 'tl-arch',
        topicId: 'topic-1',
        status: ContentStatus.ARCHIVED,
        authorId: 'reviewer-2',
        title: 'Timeline đã lưu trữ',
        rejectionReason: null,
        nodes: [],
      });
      await expect(
        service.update(
          'tl-arch',
          { status: ContentStatus.PUBLISHED },
          superAdmin,
        ),
      ).rejects.toThrow(ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE);
    });

    it('phân cấp lưu trữ: ADMIN lưu trữ timeline của MODERATOR/legacy được, chặn của ADMIN khác/SUPERADMIN', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-mod',
        slug: 'tl-mod',
        topicId: 'topic-1',
        status: ContentStatus.PUBLISHED,
        authorId: 'mod-1',
        title: 'Timeline của MOD',
        rejectionReason: null,
        nodes: [],
      });
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      await expect(
        service.update(
          'tl-mod',
          {
            status: ContentStatus.ARCHIVED,
            archiveReason: '  Đã gộp dòng thời gian  ',
          },
          admin1,
        ),
      ).resolves.toBeDefined();
      expect(tx.timeline.update).toHaveBeenLastCalledWith({
        where: { id: 'tl-mod' },
        data: {
          status: ContentStatus.ARCHIVED,
          rejectionReason: 'Đã gộp dòng thời gian',
        },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        {
          kind: ReviewedContentKind.TIMELINE,
          archived: true,
          contentId: 'tl-mod',
          title: 'Timeline của MOD',
          authorId: 'mod-1',
          actorId: admin1.userId,
          reason: 'Đã gộp dòng thời gian',
          linkUrl: '/authors?type=TIMELINE',
        },
      );

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-arch-restore',
        slug: 'tl-arch-restore',
        topicId: 'topic-1',
        status: ContentStatus.ARCHIVED,
        authorId: 'mod-1',
        title: 'Timeline xuất bản lại',
        rejectionReason: null,
        nodes: [],
      });
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      await expect(
        service.update(
          'tl-arch-restore',
          { status: ContentStatus.PUBLISHED },
          admin1,
        ),
      ).resolves.toBeDefined();
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        {
          kind: ReviewedContentKind.TIMELINE,
          archived: false,
          contentId: 'tl-arch-restore',
          title: 'Timeline xuất bản lại',
          authorId: 'mod-1',
          actorId: admin1.userId,
          reason: null,
          linkUrl: '/authors?type=TIMELINE',
        },
      );

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-legacy',
        slug: 'tl-legacy',
        topicId: 'topic-1',
        status: ContentStatus.PUBLISHED,
        authorId: null,
        title: 'Timeline legacy',
        rejectionReason: null,
        nodes: [],
      });
      await expect(
        service.update('tl-legacy', { status: ContentStatus.ARCHIVED }, admin1),
      ).resolves.toBeDefined();

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-admin2',
        slug: 'tl-admin2',
        topicId: 'topic-1',
        status: ContentStatus.PUBLISHED,
        authorId: 'reviewer-2',
        title: 'Timeline của ADMIN 2',
        rejectionReason: null,
        nodes: [],
      });
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.ADMIN,
      });
      await expect(
        service.update('tl-admin2', { status: ContentStatus.ARCHIVED }, admin1),
      ).rejects.toThrow(ForbiddenException);

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-admin2',
        slug: 'tl-admin2',
        topicId: 'topic-1',
        status: ContentStatus.PUBLISHED,
        authorId: 'reviewer-2',
        title: 'Timeline của ADMIN 2',
        rejectionReason: null,
        nodes: [],
      });
      await expect(
        service.update(
          'tl-admin2',
          { status: ContentStatus.ARCHIVED },
          superAdmin,
        ),
      ).rejects.toThrow(ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE);
    });

    it('RBAC 2 tầng: ADMIN xuất bản thẳng create/update được (vẫn validate topic & ngày mốc), MODERATOR bị chặn 403', async () => {
      const mod = { userId: 'mod-1', role: UserRole.MODERATOR };
      await expect(
        service.create(
          {
            title: 'MOD tự đăng',
            topicId: 'topic-1',
            status: ContentStatus.PUBLISHED,
          },
          mod,
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.create(
          { title: 'ADMIN thiếu topic', status: ContentStatus.PUBLISHED },
          admin1,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.create(
          {
            title: 'ADMIN thiếu ngày mốc',
            topicId: 'topic-1',
            status: ContentStatus.PUBLISHED,
            nodes: [{ title: 'Mốc lỗi', year: null, dateText: '' }],
          },
          admin1,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.create(
          {
            title: 'ADMIN đăng thẳng',
            topicId: 'topic-1',
            status: ContentStatus.PUBLISHED,
            nodes: [{ title: 'Mốc hợp lệ', year: 938 }],
          },
          admin1,
        ),
      ).resolves.toBeDefined();
      expect(prisma.timeline.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: ContentStatus.PUBLISHED,
            rejectionReason: null,
            authorId: 'reviewer-1',
          }),
        }),
      );

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-own-rej',
        slug: 'tl-own-rej',
        topicId: 'topic-1',
        status: ContentStatus.REJECTED,
        authorId: 'reviewer-1',
        title: 'Timeline của ADMIN',
        rejectionReason: 'Cần chỉnh sửa',
        nodes: [{ title: 'Mốc 1', year: 1288, dateText: null }],
      });
      await expect(
        service.update(
          'tl-own-rej',
          { status: ContentStatus.PUBLISHED },
          admin1,
        ),
      ).resolves.toBeDefined();
      expect(tx.timeline.update).toHaveBeenCalledWith({
        where: { id: 'tl-own-rej' },
        data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
      });
    });

    it('findAll mine=true ép authorId = actor.userId trong where', async () => {
      const mod = { userId: 'mod-1', role: UserRole.MODERATOR };
      await service.findAll({ mine: true }, mod);
      expect(prisma.timeline.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ authorId: 'mod-1' }),
        }),
      );
      await service.findAll({}, mod);
      expect(
        (prisma.timeline.findMany as jest.Mock).mock.calls.at(-1)[0].where,
      ).not.toHaveProperty('authorId');
    });

    it('cách ly tầm nhìn bản nháp findAll và chặn đọc DRAFT của người khác ở findOne', async () => {
      const mod = { userId: 'mod-1', role: UserRole.MODERATOR };
      await service.findAll({}, mod);
      expect(prisma.timeline.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                OR: [
                  { authorId: 'mod-1' },
                  { status: ContentStatus.PUBLISHED },
                ],
              },
            ],
          },
        }),
      );

      await service.findAll({}, admin1);
      expect(prisma.timeline.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                OR: [
                  { authorId: 'reviewer-1' },
                  { status: { not: ContentStatus.DRAFT } },
                ],
              },
            ],
          },
        }),
      );

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-other-draft',
        authorId: 'mod-2',
        status: ContentStatus.DRAFT,
        nodes: [],
      });
      await expect(service.findOne('tl-other-draft', admin1)).rejects.toThrow(
        ForbiddenException,
      );
      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-other-draft',
        authorId: 'mod-2',
        status: ContentStatus.DRAFT,
        nodes: [],
      });
      await expect(
        service.findOne('tl-other-draft', superAdmin),
      ).resolves.toBeDefined();
    });
  });

  describe('author hydration', () => {
    const createWithAuth = async (authUser?: {
      findMany?: jest.Mock;
      findUnique?: jest.Mock;
    }) => {
      const moduleRef = await Test.createTestingModule({
        providers: [
          TimelineService,
          SlugService,
          {
            provide: PrismaService,
            useValue: {
              ...prisma,
              ...(authUser ? { authUser } : {}),
            },
          },
          { provide: EventEmitter2, useValue: eventEmitter },
        ],
      }).compile();
      return moduleRef.get(TimelineService);
    };

    it('findAll hydrate author theo danh sách authorId duy nhất và gán null khi thiếu', async () => {
      const authUser = {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'author-1',
            username: 'nguyenvana',
            role: UserRole.MODERATOR,
            userProfile: { lastName: 'Nguyễn Văn', firstName: 'A' },
          },
          {
            id: 'author-2',
            username: 'tranthib',
            role: UserRole.ADMIN,
            userProfile: null,
          },
        ]),
      };
      prisma.timeline.findMany.mockResolvedValueOnce([
        { id: 'tl-1', title: 'TL 1', authorId: 'author-1' },
        { id: 'tl-2', title: 'TL 2', authorId: 'author-1' },
        { id: 'tl-3', title: 'TL 3', authorId: 'author-2' },
        { id: 'tl-4', title: 'TL 4', authorId: null },
        { id: 'tl-5', title: 'TL 5', authorId: 'author-missing' },
      ]);
      prisma.timeline.count.mockResolvedValueOnce(5);

      const svc = await createWithAuth(authUser);
      const res = await svc.findAll({});

      expect(authUser.findMany).toHaveBeenCalledTimes(1);
      expect(authUser.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['author-1', 'author-2', 'author-missing'] } },
        select: {
          id: true,
          username: true,
          role: true,
          userProfile: { select: { firstName: true, lastName: true } },
        },
      });
      expect(res.items.map((item) => item.author)).toEqual([
        {
          id: 'author-1',
          username: 'nguyenvana',
          fullName: 'Nguyễn Văn A',
          role: UserRole.MODERATOR,
        },
        {
          id: 'author-1',
          username: 'nguyenvana',
          fullName: 'Nguyễn Văn A',
          role: UserRole.MODERATOR,
        },
        {
          id: 'author-2',
          username: 'tranthib',
          fullName: null,
          role: UserRole.ADMIN,
        },
        null,
        null,
      ]);
    });

    it('findAll không gọi authUser.findMany khi không có authorId', async () => {
      const authUser = { findMany: jest.fn() };
      prisma.timeline.findMany.mockResolvedValueOnce([
        { id: 'tl-1', title: 'TL 1', authorId: null },
      ]);
      prisma.timeline.count.mockResolvedValueOnce(1);

      const svc = await createWithAuth(authUser);
      const res = await svc.findAll({});

      expect(authUser.findMany).not.toHaveBeenCalled();
      expect(res.items[0].author).toBeNull();
    });

    it('findAll trả author null khi mock không có authUser.findMany', async () => {
      const svc = await createWithAuth(undefined);
      const moduleRef = await Test.createTestingModule({
        providers: [
          TimelineService,
          SlugService,
          {
            provide: PrismaService,
            useValue: {
              timeline: prisma.timeline,
              article: prisma.article,
              $transaction: prisma.$transaction,
            },
          },
          { provide: EventEmitter2, useValue: eventEmitter },
        ],
      }).compile();
      const svcWithoutAuth = moduleRef.get(TimelineService);
      expect(svc).toBeDefined();
      prisma.timeline.findMany.mockResolvedValueOnce([
        { id: 'tl-1', title: 'TL 1', authorId: 'author-1' },
      ]);
      prisma.timeline.count.mockResolvedValueOnce(1);

      const res = await svcWithoutAuth.findAll({});
      expect(res.items[0].author).toBeNull();
    });

    it('findOne hydrate author khi có authorId và trả null khi thiếu', async () => {
      const authUser = {
        findUnique: jest.fn().mockResolvedValueOnce({
          id: 'author-1',
          username: 'nguyenvana',
          role: UserRole.ADMIN,
          userProfile: { lastName: 'Nguyễn Văn', firstName: 'A' },
        }),
      };
      const svc = await createWithAuth(authUser);

      const found = await svc.findOne('tl-1');
      expect(authUser.findUnique).toHaveBeenCalledWith({
        where: { id: 'author-1' },
        select: {
          id: true,
          username: true,
          role: true,
          userProfile: { select: { firstName: true, lastName: true } },
        },
      });
      expect(found.author).toEqual({
        id: 'author-1',
        username: 'nguyenvana',
        fullName: 'Nguyễn Văn A',
        role: UserRole.ADMIN,
      });

      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-2',
        authorId: null,
        nodes: [],
      });
      const withoutAuthor = await svc.findOne('tl-2');
      expect(withoutAuthor.author).toBeNull();
      expect(authUser.findUnique).toHaveBeenCalledTimes(1);

      const missingUser = await service.findOne('tl-1');
      expect(missingUser.author).toBeNull();
      expect(missingUser.reviewerName).toBeNull();
    });

    it('findOne giải quyết reviewerName từ contentRevision và trả null khi không có user', async () => {
      const findFirst = jest
        .fn()
        .mockResolvedValueOnce({ reviewerId: 'rev-1' })
        .mockResolvedValueOnce({ reviewerId: 'rev-deleted' });
      const findMany = jest
        .fn()
        .mockResolvedValueOnce([
          {
            id: 'rev-1',
            username: 'rev1',
            role: UserRole.ADMIN,
            userProfile: {
              lastName: 'Lê',
              firstName: 'Duyệt',
              avatarUrl: null,
              bio: null,
            },
          },
        ])
        .mockResolvedValueOnce([]);
      const moduleRef = await Test.createTestingModule({
        providers: [
          TimelineService,
          SlugService,
          {
            provide: PrismaService,
            useValue: {
              ...prisma,
              contentRevision: { findFirst },
              authUser: { ...prisma.authUser, findMany },
            },
          },
          { provide: EventEmitter2, useValue: eventEmitter },
        ],
      }).compile();
      const enriched = moduleRef.get(TimelineService);

      const found = await enriched.findOne('tl-1');
      expect(found.reviewerName).toBe('Lê Duyệt');
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          contentType: ReviewedContentKind.TIMELINE,
          contentId: 'tl-1',
          reviewerId: { not: null },
        },
        orderBy: { reviewedAt: 'desc' },
        select: { reviewerId: true },
      });

      const deletedReviewer = await enriched.findOne('tl-1');
      expect(deletedReviewer.reviewerName).toBeNull();
    });
  });

  describe('remove', () => {
    it('chặn xóa dòng thời gian đang xuất bản (PUBLISHED)', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-pub',
        authorId: 'u-1',
        status: ContentStatus.PUBLISHED,
        nodes: [],
      });

      await expect(
        service.remove('tl-pub', { userId: 'u-1', role: UserRole.ADMIN }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.timeline.delete).not.toHaveBeenCalled();
    });

    it('cho phép xóa dòng thời gian đã lưu trữ (ARCHIVED) hoặc bản nháp (DRAFT)', async () => {
      prisma.timeline.findUnique.mockResolvedValueOnce({
        id: 'tl-arch',
        authorId: 'u-1',
        status: ContentStatus.ARCHIVED,
        nodes: [],
      });
      prisma.timeline.delete.mockResolvedValueOnce({ id: 'tl-arch' });

      const result = await service.remove('tl-arch', {
        userId: 'u-1',
        role: UserRole.ADMIN,
      });
      expect(result).toEqual({ success: true });
      expect(prisma.timeline.delete).toHaveBeenCalledWith({
        where: { id: 'tl-arch' },
      });
    });
  });
});
