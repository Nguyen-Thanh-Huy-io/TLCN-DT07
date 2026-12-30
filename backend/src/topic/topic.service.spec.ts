import { Test, TestingModule } from '@nestjs/testing';
import { TopicService } from './topic.service';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { CustomLoggerService } from '../common/services/custom-logger.service';
import { SlugService } from '../common/services/slug.service';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { TOPIC_ERROR_CODES } from './topic.constant';

describe('TopicService', () => {
  let service: TopicService;

  const mockTopic = {
    id: 'topic-uuid-1',
    name: 'Khởi nghĩa Hai Bà Trưng',
    slug: 'khoi-nghia-hai-ba-trung',
    isFeatured: false,
    description: 'Cuộc khởi nghĩa chống ách đô hộ nhà Hán',
    coverImageUrl: `https://${'example.com/cover.jpg'}`,
    displayOrder: 1,
    status: ContentStatus.PUBLISHED,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockPrismaService = {
    topic: {
      create: jest.fn().mockResolvedValue(mockTopic),
      findMany: jest.fn().mockResolvedValue([mockTopic]),
      findUnique: jest.fn().mockResolvedValue(mockTopic),
      count: jest.fn().mockResolvedValue(1),
      update: jest.fn().mockResolvedValue(mockTopic),
      delete: jest.fn().mockResolvedValue(mockTopic),
    },
    lesson: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    timeline: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    article: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };

  const mockRedisService = {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    deleteByPattern: jest.fn().mockResolvedValue(1),
  };

  const mockCustomLogger = {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TopicService,
        SlugService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: RedisService, useValue: mockRedisService },
        { provide: CustomLoggerService, useValue: mockCustomLogger },
      ],
    }).compile();

    service = module.get<TopicService>(TopicService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should successfully create a topic', async () => {
      const dto = {
        name: 'Khởi nghĩa Hai Bà Trưng',
      };

      const result = await service.create(dto);
      expect(result).toEqual(mockTopic);
      expect(mockPrismaService.topic.create).toHaveBeenCalled();
    });

    // Topic không có periodId (xem comment đầu topic.prisma — Chủ đề là thẻ phân loại
    // độc lập theo môn học, không gắn Giai đoạn); create() chỉ validate parentId.
    it('should throw NotFoundException if parent topic does not exist', async () => {
      mockPrismaService.topic.findUnique.mockResolvedValueOnce(null);
      const dto = {
        parentId: 'non-existent-topic',
        name: 'Chủ đề mới',
      };

      await expect(service.create(dto)).rejects.toThrow(NotFoundException);
      expect(mockPrismaService.topic.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return paginated topic list on cache miss', async () => {
      mockRedisService.get.mockResolvedValueOnce(null);

      const result = await service.findAll({ page: 1, limit: 10 });
      expect(result.items).toEqual([mockTopic]);
      expect(result.total).toBe(1);
    });
  });

  describe('findOne', () => {
    it('should return topic detail when found and order timelines deterministically (displayOrder asc, createdAt asc)', async () => {
      mockRedisService.get.mockResolvedValueOnce(null);
      const topicWithMultipleTimelines = {
        ...mockTopic,
        timelines: [
          { id: 'tl-1', slug: 'hai-ba-trung-1', displayOrder: 1, nodes: [] },
          { id: 'tl-2', slug: 'hai-ba-trung-2', displayOrder: 2, nodes: [] },
        ],
      };
      mockPrismaService.topic.findUnique.mockResolvedValueOnce(
        topicWithMultipleTimelines,
      );

      const result = await service.findOne('topic-uuid-1');
      expect(result).toEqual(topicWithMultipleTimelines);
      expect(mockPrismaService.topic.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'topic-uuid-1' },
          include: expect.objectContaining({
            timelines: expect.objectContaining({
              where: { status: ContentStatus.PUBLISHED },
              orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
            }),
          }),
        }),
      );
    });

    it('should throw NotFoundException if topic does not exist', async () => {
      mockRedisService.get.mockResolvedValueOnce(null);
      mockPrismaService.topic.findUnique.mockResolvedValueOnce(null);

      await expect(service.findOne('non-existent')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('getTopicTree', () => {
    it('dựng cây nhiều cấp và mỗi nút mang theo bài học của chính nó', async () => {
      const lesson = {
        id: 'lesson-1',
        title: 'Bạch Đằng 1288',
        slug: 'bach-dang-1288',
      };
      mockPrismaService.topic.findMany.mockResolvedValueOnce([
        { ...mockTopic, id: 'root', parentId: null, lessons: [] },
        { ...mockTopic, id: 'child', parentId: 'root', lessons: [] },
        { ...mockTopic, id: 'grandchild', parentId: 'child', lessons: [] },
        { ...mockTopic, id: 'leaf', parentId: 'grandchild', lessons: [lesson] },
      ]);

      const tree = await service.getTopicTree();

      expect(mockPrismaService.topic.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({ lessons: expect.any(Object) }),
        }),
      );
      expect(tree).toHaveLength(1);
      const leaf = tree[0].children[0].children[0].children[0];
      expect(leaf.id).toBe('leaf');
      expect(leaf.lessons).toEqual([lesson]);
    });

    it('chỉ trả chủ đề và bài học PUBLISHED khi publishedOnly = true', async () => {
      mockPrismaService.topic.findMany.mockResolvedValueOnce([]);

      await service.getTopicTree({ publishedOnly: true });

      expect(mockPrismaService.topic.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: ContentStatus.PUBLISHED },
          include: expect.objectContaining({
            lessons: expect.objectContaining({
              where: { status: ContentStatus.PUBLISHED },
            }),
            _count: {
              select: {
                children: { where: { status: ContentStatus.PUBLISHED } },
                lessons: { where: { status: ContentStatus.PUBLISHED } },
              },
            },
          }),
        }),
      );
    });
  });

  describe('getDependents', () => {
    it('trả về danh sách phụ thuộc đầy đủ và map topic.name sang title khi publishedOnly = false', async () => {
      mockPrismaService.topic.findUnique.mockResolvedValueOnce({
        id: mockTopic.id,
        name: mockTopic.name,
      });
      mockPrismaService.topic.findMany.mockResolvedValueOnce([
        { id: 'child-1', name: 'Chủ đề con 1', status: ContentStatus.DRAFT },
      ]);
      mockPrismaService.lesson.findMany.mockResolvedValueOnce([
        { id: 'lesson-1', title: 'Bài học 1', status: ContentStatus.PUBLISHED },
      ]);
      mockPrismaService.timeline.findMany.mockResolvedValueOnce([
        { id: 'tl-1', title: 'Dòng thời gian 1', status: ContentStatus.DRAFT },
      ]);
      mockPrismaService.article.findMany.mockResolvedValueOnce([
        {
          id: 'article-1',
          title: 'Bài viết 1',
          status: ContentStatus.PUBLISHED,
        },
      ]);

      const result = await service.getDependents(mockTopic.id, {
        publishedOnly: false,
      });

      expect(result).toEqual({
        topicId: mockTopic.id,
        topicName: mockTopic.name,
        publishedOnly: false,
        total: 4,
        children: [
          { id: 'child-1', title: 'Chủ đề con 1', status: ContentStatus.DRAFT },
        ],
        lessons: [
          {
            id: 'lesson-1',
            title: 'Bài học 1',
            status: ContentStatus.PUBLISHED,
          },
        ],
        timelines: [
          {
            id: 'tl-1',
            title: 'Dòng thời gian 1',
            status: ContentStatus.DRAFT,
          },
        ],
        articles: [
          {
            id: 'article-1',
            title: 'Bài viết 1',
            status: ContentStatus.PUBLISHED,
          },
        ],
      });
      expect(mockPrismaService.topic.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { parentId: mockTopic.id },
        }),
      );
      expect(mockPrismaService.lesson.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { topicId: mockTopic.id },
        }),
      );
    });

    it('lọc theo status PUBLISHED khi publishedOnly = true', async () => {
      mockPrismaService.topic.findUnique.mockResolvedValueOnce({
        id: mockTopic.id,
        name: mockTopic.name,
      });
      mockPrismaService.topic.findMany.mockResolvedValueOnce([]);
      mockPrismaService.lesson.findMany.mockResolvedValueOnce([
        { id: 'lesson-1', title: 'Bài học 1', status: ContentStatus.PUBLISHED },
      ]);
      mockPrismaService.timeline.findMany.mockResolvedValueOnce([]);
      mockPrismaService.article.findMany.mockResolvedValueOnce([]);

      const result = await service.getDependents(mockTopic.id, {
        publishedOnly: true,
      });

      expect(result.publishedOnly).toBe(true);
      expect(result.total).toBe(1);
      expect(mockPrismaService.topic.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { parentId: mockTopic.id, status: ContentStatus.PUBLISHED },
        }),
      );
      expect(mockPrismaService.lesson.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { topicId: mockTopic.id, status: ContentStatus.PUBLISHED },
        }),
      );
      expect(mockPrismaService.timeline.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { topicId: mockTopic.id, status: ContentStatus.PUBLISHED },
        }),
      );
      expect(mockPrismaService.article.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { topicId: mockTopic.id, status: ContentStatus.PUBLISHED },
        }),
      );
    });

    it('ném NotFoundException nếu chủ đề không tồn tại', async () => {
      mockPrismaService.topic.findUnique.mockResolvedValueOnce(null);

      await expect(service.getDependents('missing-id')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should delete a draft topic successfully', async () => {
      mockRedisService.get.mockResolvedValueOnce(null);
      mockPrismaService.topic.findUnique.mockResolvedValueOnce({
        ...mockTopic,
        status: ContentStatus.DRAFT,
      });
      mockPrismaService.topic.findMany.mockResolvedValueOnce([]);
      mockPrismaService.lesson.findMany.mockResolvedValueOnce([]);
      mockPrismaService.timeline.findMany.mockResolvedValueOnce([]);
      mockPrismaService.article.findMany.mockResolvedValueOnce([]);
      mockPrismaService.topic.delete.mockResolvedValueOnce(mockTopic);

      const result = await service.remove('topic-uuid-1');
      expect(result.success).toBe(true);
      expect(mockPrismaService.topic.delete).toHaveBeenCalled();
    });

    it('không xoá chủ đề đang xuất bản (PUBLISHED)', async () => {
      mockRedisService.get.mockResolvedValueOnce(null);
      mockPrismaService.topic.findUnique.mockResolvedValueOnce({
        ...mockTopic,
        status: ContentStatus.PUBLISHED,
      });

      await expect(service.remove('topic-uuid-1')).rejects.toThrow(
        ConflictException,
      );
      expect(mockPrismaService.topic.delete).not.toHaveBeenCalled();
    });

    it('không xoá chủ đề còn chủ đề con hoặc bài học và trả code TOPIC_HAS_DEPENDENTS', async () => {
      mockRedisService.get.mockResolvedValueOnce(null);
      mockPrismaService.topic.findUnique.mockResolvedValueOnce({
        ...mockTopic,
        status: ContentStatus.DRAFT,
      });
      mockPrismaService.topic.findMany.mockResolvedValueOnce([
        { id: 'c-1', name: 'Con 1', status: ContentStatus.DRAFT },
        { id: 'c-2', name: 'Con 2', status: ContentStatus.DRAFT },
      ]);
      mockPrismaService.lesson.findMany.mockResolvedValueOnce([
        { id: 'l-1', title: 'Bài 1', status: ContentStatus.DRAFT },
      ]);
      mockPrismaService.timeline.findMany.mockResolvedValueOnce([]);
      mockPrismaService.article.findMany.mockResolvedValueOnce([]);

      await expect(service.remove('topic-uuid-1')).rejects.toMatchObject({
        response: expect.objectContaining({
          code: TOPIC_ERROR_CODES.HAS_DEPENDENTS,
        }),
      });
      expect(mockPrismaService.topic.delete).not.toHaveBeenCalled();
    });

    it('chặn lưu trữ (ARCHIVED) khi còn chủ đề con đang PUBLISHED và trả code TOPIC_HAS_DEPENDENTS', async () => {
      mockPrismaService.topic.findUnique.mockResolvedValueOnce({
        ...mockTopic,
        status: ContentStatus.PUBLISHED,
      });
      mockPrismaService.topic.findMany.mockResolvedValueOnce([
        { id: 'c-1', name: 'Con 1', status: ContentStatus.PUBLISHED },
        { id: 'c-2', name: 'Con 2', status: ContentStatus.PUBLISHED },
      ]);
      mockPrismaService.lesson.findMany.mockResolvedValueOnce([]);
      mockPrismaService.timeline.findMany.mockResolvedValueOnce([]);
      mockPrismaService.article.findMany.mockResolvedValueOnce([]);

      await expect(
        service.update('topic-uuid-1', { status: ContentStatus.ARCHIVED }),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: TOPIC_ERROR_CODES.HAS_DEPENDENTS,
        }),
      });
      expect(mockPrismaService.topic.update).not.toHaveBeenCalled();
    });

    it('cho phép lưu trữ (ARCHIVED) khi không còn nội dung con PUBLISHED', async () => {
      mockPrismaService.topic.findUnique.mockResolvedValueOnce({
        ...mockTopic,
        status: ContentStatus.PUBLISHED,
      });
      mockPrismaService.topic.findMany.mockResolvedValueOnce([]);
      mockPrismaService.lesson.findMany.mockResolvedValueOnce([]);
      mockPrismaService.timeline.findMany.mockResolvedValueOnce([]);
      mockPrismaService.article.findMany.mockResolvedValueOnce([]);
      mockPrismaService.topic.update.mockResolvedValueOnce({
        ...mockTopic,
        status: ContentStatus.ARCHIVED,
      });

      await expect(
        service.update('topic-uuid-1', { status: ContentStatus.ARCHIVED }),
      ).resolves.toMatchObject({ status: ContentStatus.ARCHIVED });
    });
  });
});
