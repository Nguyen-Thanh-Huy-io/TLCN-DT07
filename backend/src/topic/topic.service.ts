import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { invalidateAllPublicCaches } from '../public-content/public-ttl-cache';
import { CustomLoggerService } from '../common/services/custom-logger.service';
import { SlugService } from '../common/services/slug.service';
import { PUBLIC_LANDING_CACHE_KEY } from '../common/constants/cache-keys.constant';
import { PRIMARY_TIMELINE_ORDER_BY } from '../common/constants/timeline-order.constant';
import { CreateTopicDto } from './dto/create-topic.dto';
import { UpdateTopicDto } from './dto/update-topic.dto';
import { QueryTopicDto } from './dto/query-topic.dto';
import { ReorderTopicItemDto } from './dto/reorder-topics.dto';
import { Topic, ContentStatus, Prisma } from '@prisma/client';
import {
  TOPIC_HIERARCHY_CONFIG,
  TOPIC_ERROR_CODES,
  TOPIC_ERROR_MESSAGES,
  TOPIC_SUCCESS_MESSAGES,
} from './topic.constant';

export interface TopicDependentItem {
  id: string;
  title: string;
  status: ContentStatus;
}

export interface TopicDependentsResult {
  topicId: string;
  topicName: string;
  publishedOnly: boolean;
  total: number;
  children: TopicDependentItem[];
  lessons: TopicDependentItem[];
  timelines: TopicDependentItem[];
  articles: TopicDependentItem[];
}

interface TopicDependentLists {
  children: TopicDependentItem[];
  lessons: TopicDependentItem[];
  timelines: TopicDependentItem[];
  articles: TopicDependentItem[];
}

export interface IPaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const TOPIC_TREE_LESSON_SELECT = {
  id: true,
  title: true,
  slug: true,
  status: true,
  difficulty: true,
  displayOrder: true,
  thumbnailUrl: true,
  updatedAt: true,
} satisfies Prisma.LessonSelect;

export type TopicTreeLesson = Prisma.LessonGetPayload<{
  select: typeof TOPIC_TREE_LESSON_SELECT;
}>;

export interface ITopicTreeNode extends Topic {
  children: ITopicTreeNode[];
  lessons?: TopicTreeLesson[];
  _count?: {
    lessons?: number;
    children?: number;
  };
}

@Injectable()
export class TopicService {
  private readonly CACHE_PREFIX = TOPIC_HIERARCHY_CONFIG.CACHE_PREFIX;
  private readonly CACHE_TTL = TOPIC_HIERARCHY_CONFIG.CACHE_TTL;
  private readonly MAX_HIERARCHY_DEPTH = TOPIC_HIERARCHY_CONFIG.MAX_DEPTH;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly logger: CustomLoggerService,
    private readonly slugService: SlugService,
  ) {}

  /**
   * Kiểm tra tính toàn vẹn của mối quan hệ Cha - Con (Anti-Cycle & Max Depth Guard)
   */
  private async validateParentHierarchy(
    parentId: string,
    currentTopicId?: string,
  ): Promise<Topic> {
    if (currentTopicId && parentId === currentTopicId) {
      throw new BadRequestException(TOPIC_ERROR_MESSAGES.SELF_PARENT);
    }

    const parent = await this.prisma.topic.findUnique({
      where: { id: parentId },
    });

    if (!parent) {
      throw new NotFoundException(TOPIC_ERROR_MESSAGES.PARENT_NOT_FOUND);
    }

    // Kiểm tra chu trình lặp (Cycle Detection) và Độ sâu (Depth Guard)
    let currentAncestorId: string | null = parent.parentId;
    let depth = 2; // parent đã là level 1 hoặc 2

    while (currentAncestorId) {
      depth++;
      if (depth > this.MAX_HIERARCHY_DEPTH) {
        throw new BadRequestException(TOPIC_ERROR_MESSAGES.MAX_DEPTH_EXCEEDED);
      }

      if (currentTopicId && currentAncestorId === currentTopicId) {
        throw new BadRequestException(TOPIC_ERROR_MESSAGES.CYCLE_DETECTED);
      }

      const ancestor = await this.prisma.topic.findUnique({
        where: { id: currentAncestorId },
        select: { id: true, parentId: true },
      });

      if (!ancestor) break;
      currentAncestorId = ancestor.parentId;
    }

    // Di chuyển cả một nhánh: các cấp con của nó cũng dời xuống theo.
    if (
      currentTopicId &&
      depth + (await this.countLevelsBelow(currentTopicId)) >
        this.MAX_HIERARCHY_DEPTH
    ) {
      throw new BadRequestException(TOPIC_ERROR_MESSAGES.MAX_DEPTH_EXCEEDED);
    }

    return parent;
  }

  /** Số cấp con cháu bên dưới một chủ đề (0 nếu không có con) — mỗi cấp 1 truy vấn. */
  private async countLevelsBelow(topicId: string): Promise<number> {
    let levels = 0;
    let frontier = [topicId];
    while (levels <= this.MAX_HIERARCHY_DEPTH) {
      const children = await this.prisma.topic.findMany({
        where: { parentId: { in: frontier } },
        select: { id: true },
      });
      if (children.length === 0) break;
      levels++;
      frontier = children.map((child) => child.id);
    }
    return levels;
  }

  /**
   * Tạo mới một chủ đề lịch sử (hỗ trợ phân cấp Cha - Con và Giai đoạn tùy chọn)
   */
  async create(createTopicDto: CreateTopicDto): Promise<Topic> {
    this.logger.log(`Creating topic: ${createTopicDto.name}`, 'TopicService');

    // 1. Kiểm tra chủ đề cha nếu có
    if (createTopicDto.parentId) {
      await this.validateParentHierarchy(createTopicDto.parentId);
    }

    const slug = await this.slugService.generateUnique(
      createTopicDto.name,
      async (candidate) =>
        (await this.prisma.topic.count({ where: { slug: candidate } })) > 0,
    );

    const topic = await this.prisma.topic.create({
      data: {
        slug,
        eyebrow: createTopicDto.eyebrow,
        icon: createTopicDto.icon,
        isFeatured: createTopicDto.isFeatured ?? false,
        parentId: createTopicDto.parentId || null,
        name: createTopicDto.name.trim(),
        description: createTopicDto.description?.trim(),
        coverImageUrl: createTopicDto.coverImageUrl,
        displayOrder: createTopicDto.displayOrder ?? 0,
        status: createTopicDto.status ?? ContentStatus.DRAFT,
      },
      include: {
        parent: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    await this.invalidateCache();
    return topic;
  }

  /**
   * Lấy danh sách chủ đề (hỗ trợ lọc theo parentId, isRootOnly, status, search).
   */
  async findAll(query: QueryTopicDto): Promise<IPaginatedResult<Topic>> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: Prisma.TopicWhereInput = {};

    if (query.parentId) {
      where.parentId = query.parentId;
    } else if (query.isRootOnly) {
      where.parentId = null;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const cacheKey = `${this.CACHE_PREFIX}:${JSON.stringify({ where, page, limit })}`;
    try {
      const cached = await this.redis.get<IPaginatedResult<Topic>>(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      this.logger.warn(`Redis get error: ${err.message}`, 'TopicService');
    }

    const [total, items] = await Promise.all([
      this.prisma.topic.count({ where }),
      this.prisma.topic.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        include: {
          parent: {
            select: {
              id: true,
              name: true,
            },
          },
          _count: {
            select: {
              children: true,
            },
          },
        },
      }),
    ]);

    const result: IPaginatedResult<Topic> = {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };

    try {
      await this.redis.set(cacheKey, result, this.CACHE_TTL);
    } catch (err) {
      this.logger.warn(`Redis set error: ${err.message}`, 'TopicService');
    }

    return result;
  }

  /**
   * Lấy chi tiết một chủ đề theo ID kèm các chủ đề con và thông tin cha
   */
  async findOne(id: string): Promise<Topic> {
    const cacheKey = `topic:detail:${id}`;
    try {
      const cached = await this.redis.get<Topic>(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      this.logger.warn(`Redis get error: ${err.message}`, 'TopicService');
    }

    const topic = await this.prisma.topic.findUnique({
      where: { id },
      include: {
        parent: {
          select: {
            id: true,
            name: true,
          },
        },
        children: {
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
          include: {
            _count: {
              select: {
                children: true,
              },
            },
          },
        },
        timelines: {
          where: { status: ContentStatus.PUBLISHED },
          orderBy: PRIMARY_TIMELINE_ORDER_BY,
          include: {
            nodes: {
              orderBy: { displayOrder: 'asc' },
            },
          },
        },
        lessons: {
          where: { status: 'PUBLISHED' },
          orderBy: { displayOrder: 'asc' },
          select: {
            id: true,
            title: true,
            slug: true,
            description: true,
            thumbnailUrl: true,
            difficulty: true,
          },
        },
        articles: {
          where: { status: 'PUBLISHED' },
          orderBy: { displayOrder: 'asc' },
          select: {
            id: true,
            title: true,
            slug: true,
            summary: true,
            coverImageUrl: true,
            category: {
              select: { id: true, name: true, slug: true },
            },
          },
        },
      },
    });

    if (!topic) {
      throw new NotFoundException(
        `Chủ đề lịch sử với ID "${id}" không tồn tại`,
      );
    }

    try {
      await this.redis.set(cacheKey, topic, this.CACHE_TTL);
    } catch (err) {
      this.logger.warn(`Redis get error: ${err.message}`, 'TopicService');
    }

    return topic;
  }

  private buildTopicUpdateData(
    dto: UpdateTopicDto,
    normalizedParentId: string | null | undefined,
  ): Prisma.TopicUncheckedUpdateInput {
    const data: Prisma.TopicUncheckedUpdateInput = {};
    if (dto.eyebrow !== undefined) data.eyebrow = dto.eyebrow;
    if (dto.icon !== undefined) data.icon = dto.icon;
    if (dto.isFeatured !== undefined) data.isFeatured = dto.isFeatured;
    if (dto.coverImageUrl !== undefined) data.coverImageUrl = dto.coverImageUrl;
    if (dto.displayOrder !== undefined) data.displayOrder = dto.displayOrder;
    if (dto.status !== undefined) data.status = dto.status;
    if (normalizedParentId !== undefined) data.parentId = normalizedParentId;
    if (dto.name !== undefined) data.name = dto.name.trim();
    if (dto.description !== undefined) {
      data.description = dto.description?.trim();
    }
    return data;
  }

  private async fetchDependentLists(
    id: string,
    publishedOnly: boolean,
  ): Promise<TopicDependentLists> {
    const statusFilter = publishedOnly
      ? { status: ContentStatus.PUBLISHED }
      : {};

    const [childTopics, lessons, timelines, articles] = await Promise.all([
      typeof this.prisma.topic?.findMany === 'function'
        ? this.prisma.topic.findMany({
            where: { parentId: id, ...statusFilter },
            select: { id: true, name: true, status: true },
            orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
          })
        : Promise.resolve([]),
      typeof this.prisma.lesson?.findMany === 'function'
        ? this.prisma.lesson.findMany({
            where: { topicId: id, ...statusFilter },
            select: { id: true, title: true, status: true },
            orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
          })
        : Promise.resolve([]),
      typeof this.prisma.timeline?.findMany === 'function'
        ? this.prisma.timeline.findMany({
            where: { topicId: id, ...statusFilter },
            select: { id: true, title: true, status: true },
            orderBy: PRIMARY_TIMELINE_ORDER_BY,
          })
        : Promise.resolve([]),
      typeof this.prisma.article?.findMany === 'function'
        ? this.prisma.article.findMany({
            where: { topicId: id, ...statusFilter },
            select: { id: true, title: true, status: true },
            orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
          })
        : Promise.resolve([]),
    ]);

    return {
      children: childTopics.map((item) => ({
        id: item.id,
        title: item.name,
        status: item.status,
      })),
      lessons: lessons.map((item) => ({
        id: item.id,
        title: item.title,
        status: item.status,
      })),
      timelines: timelines.map((item) => ({
        id: item.id,
        title: item.title,
        status: item.status,
      })),
      articles: articles.map((item) => ({
        id: item.id,
        title: item.title,
        status: item.status,
      })),
    };
  }

  /**
   * Lấy danh sách nội dung phụ thuộc (chủ đề con, bài học, dòng thời gian, bài viết) của một chủ đề
   */
  async getDependents(
    id: string,
    options?: { publishedOnly?: boolean },
  ): Promise<TopicDependentsResult> {
    const publishedOnly = options?.publishedOnly ?? false;
    const topic = await this.prisma.topic.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (!topic) {
      throw new NotFoundException(TOPIC_ERROR_MESSAGES.NOT_FOUND);
    }

    const lists = await this.fetchDependentLists(id, publishedOnly);
    const total =
      lists.children.length +
      lists.lessons.length +
      lists.timelines.length +
      lists.articles.length;

    return {
      topicId: topic.id,
      topicName: topic.name,
      publishedOnly,
      total,
      ...lists,
    };
  }

  private async assertNoPublishedDependentsBeforeArchive(
    id: string,
  ): Promise<void> {
    const lists = await this.fetchDependentLists(id, true);
    const parts: string[] = [];
    if (lists.children.length > 0)
      parts.push(`${lists.children.length} chủ đề con`);
    if (lists.lessons.length > 0) parts.push(`${lists.lessons.length} bài học`);
    if (lists.timelines.length > 0)
      parts.push(`${lists.timelines.length} dòng thời gian`);
    if (lists.articles.length > 0)
      parts.push(`${lists.articles.length} bài viết`);

    if (parts.length > 0) {
      throw new ConflictException({
        message: TOPIC_ERROR_MESSAGES.ARCHIVE_HAS_PUBLISHED_DEPENDENTS(parts),
        code: TOPIC_ERROR_CODES.HAS_DEPENDENTS,
      });
    }
  }

  /**
   * Cập nhật một chủ đề lịch sử
   */
  async update(id: string, updateTopicDto: UpdateTopicDto): Promise<Topic> {
    const existing = await this.findOne(id);

    if (
      updateTopicDto.status === ContentStatus.ARCHIVED &&
      existing.status !== ContentStatus.ARCHIVED
    ) {
      await this.assertNoPublishedDependentsBeforeArchive(id);
    }

    // Chuẩn hóa parentId: nếu là string rỗng hoặc null, set thành null để gỡ cha
    let normalizedParentId: string | null | undefined = undefined;
    if (updateTopicDto.parentId !== undefined) {
      if (updateTopicDto.parentId && updateTopicDto.parentId.trim() !== '') {
        await this.validateParentHierarchy(updateTopicDto.parentId, id);
        normalizedParentId = updateTopicDto.parentId;
      } else {
        normalizedParentId = null;
      }
    }

    const updated = await this.prisma.topic.update({
      where: { id },
      data: this.buildTopicUpdateData(updateTopicDto, normalizedParentId),
      include: {
        parent: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    await this.invalidateCache(id);
    if (existing.parentId) {
      await this.invalidateCache(existing.parentId);
    }
    if (normalizedParentId) {
      await this.invalidateCache(normalizedParentId);
    }
    return updated;
  }

  /**
   * Gắn danh sách chủ đề con vào chủ đề cha (Outbound Hierarchy Linking)
   */
  async assignChildren(
    parentId: string,
    childIds: string[],
  ): Promise<{ count: number; message: string }> {
    const parent = await this.prisma.topic.findUnique({
      where: { id: parentId },
    });
    if (!parent) {
      throw new NotFoundException(TOPIC_ERROR_MESSAGES.PARENT_NOT_FOUND);
    }

    if (!childIds || childIds.length === 0) {
      throw new BadRequestException(TOPIC_ERROR_MESSAGES.CHILD_IDS_REQUIRED);
    }

    // Kiểm tra từng chủ đề con: không được tự gán chính mình, chống chu trình lặp và vượt quá độ sâu
    for (const childId of childIds) {
      if (childId === parentId) {
        throw new BadRequestException(
          'Không thể gán một chủ đề làm con của chính nó',
        );
      }
      await this.validateParentHierarchy(parentId, childId);
    }

    // Cập nhật hàng loạt trong transaction
    await this.prisma.$transaction(
      childIds.map((childId) =>
        this.prisma.topic.update({
          where: { id: childId },
          data: {
            parentId: parentId,
          },
        }),
      ),
    );

    // Invalidate cache
    await this.invalidateCache(parentId);
    for (const childId of childIds) {
      await this.invalidateCache(childId);
    }

    return {
      count: childIds.length,
      message: `Đã gắn thành công ${childIds.length} chủ đề con vào chủ đề "${parent.name}"`,
    };
  }

  /**
   * Tách / Hủy gắn một chủ đề con khỏi chủ đề cha để trở thành chủ đề gốc độc lập
   */
  async removeChild(
    parentId: string,
    childId: string,
  ): Promise<{ message: string }> {
    const child = await this.prisma.topic.findUnique({
      where: { id: childId },
    });
    if (!child) {
      throw new NotFoundException(TOPIC_ERROR_MESSAGES.NOT_FOUND);
    }

    if (child.parentId !== parentId) {
      throw new BadRequestException(
        TOPIC_ERROR_MESSAGES.CHILD_NOT_BELONG_TO_PARENT,
      );
    }

    await this.prisma.topic.update({
      where: { id: childId },
      data: { parentId: null },
    });

    await this.invalidateCache(parentId);
    await this.invalidateCache(childId);

    return {
      message: `Đã tách chủ đề "${child.name}" thành chủ đề gốc độc lập`,
    };
  }

  /**
   * Cập nhật hàng loạt thứ tự hiển thị của các chủ đề (Batch Reordering)
   */
  async reorder(
    items: ReorderTopicItemDto[],
  ): Promise<{ count: number; message: string }> {
    if (!items || items.length === 0) {
      throw new BadRequestException(TOPIC_ERROR_MESSAGES.REORDER_EMPTY);
    }

    await this.prisma.$transaction(
      items.map((item) =>
        this.prisma.topic.update({
          where: { id: item.id },
          data: { displayOrder: item.displayOrder },
        }),
      ),
    );

    // Invalidate toàn bộ cache danh sách và cache từng topic được reorder
    await this.invalidateCache();
    for (const item of items) {
      await this.invalidateCache(item.id);
    }

    return {
      count: items.length,
      message: TOPIC_SUCCESS_MESSAGES.REORDER_SUCCESS,
    };
  }

  /**
   * Xóa một chủ đề lịch sử (Cascade xóa các chủ đề con theo cấu hình CSDL)
   */
  async remove(id: string): Promise<{ success: boolean; message: string }> {
    const existing = await this.findOne(id);
    if (existing.status === ContentStatus.PUBLISHED) {
      throw new ConflictException(TOPIC_ERROR_MESSAGES.CANNOT_DELETE_PUBLISHED);
    }

    // Schema để Cascade cây con và SetNull bài học/bài viết/timeline → xoá thẳng sẽ âm thầm mất dữ liệu.
    const lists = await this.fetchDependentLists(id, false);
    const children = lists.children.length;
    const lessons = lists.lessons.length;
    const timelines = lists.timelines.length;
    const articles = lists.articles.length;
    if (children > 0 || lessons > 0 || timelines > 0 || articles > 0) {
      throw new ConflictException({
        message: TOPIC_ERROR_MESSAGES.HAS_DEPENDENTS(
          children,
          lessons,
          timelines,
          articles,
        ),
        code: TOPIC_ERROR_CODES.HAS_DEPENDENTS,
      });
    }

    await this.prisma.topic.delete({
      where: { id },
    });

    await this.invalidateCache(id);

    return {
      success: true,
      message: `Chủ đề lịch sử với ID "${id}" đã được xóa thành công`,
    };
  }

  /**
   * Lấy cấu trúc cây phân cấp Composite của các Chủ đề.
   * Khi `publishedOnly: true`, chỉ trả chủ đề và bài học đã xuất bản (PUBLISHED).
   */
  async getTopicTree(options?: {
    publishedOnly?: boolean;
  }): Promise<ITopicTreeNode[]> {
    const publishedFilter = options?.publishedOnly
      ? { status: ContentStatus.PUBLISHED }
      : undefined;

    const allTopics = await this.prisma.topic.findMany({
      ...(publishedFilter ? { where: publishedFilter } : {}),
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        lessons: {
          ...(publishedFilter ? { where: publishedFilter } : {}),
          select: TOPIC_TREE_LESSON_SELECT,
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        },
        _count: {
          select: {
            children: publishedFilter ? { where: publishedFilter } : true,
            lessons: publishedFilter ? { where: publishedFilter } : true,
          },
        },
      },
    });

    // Xây dựng cây Composite
    const topicMap = new Map<string, ITopicTreeNode>();
    allTopics.forEach((t) => {
      topicMap.set(t.id, { ...t, children: [] });
    });

    const rootNodes: ITopicTreeNode[] = [];

    topicMap.forEach((node) => {
      if (node.parentId && topicMap.has(node.parentId)) {
        topicMap.get(node.parentId)!.children.push(node);
      } else {
        rootNodes.push(node);
      }
    });

    return rootNodes;
  }

  /**
   * Xóa cache liên quan
   */
  private async invalidateCache(id?: string): Promise<void> {
    invalidateAllPublicCaches();
    try {
      if (id) {
        await this.redis.del(`topic:detail:${id}`);
      }
      await this.redis.deleteByPattern(`${this.CACHE_PREFIX}:*`);
      await this.redis.del(PUBLIC_LANDING_CACHE_KEY);
    } catch (err) {
      this.logger.warn(
        `Failed to clear topic cache: ${err.message}`,
        'TopicService',
      );
    }
  }
}
