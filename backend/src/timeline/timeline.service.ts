import { randomUUID } from 'crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { SlugService } from '../common/services/slug.service';
import { validateHistoricalYearRange } from '../common/utils/historical-date.parser';
import {
  CreateTimelineDto,
  QueryTimelineDto,
  TimelineNodeInputDto,
  UpdateTimelineDto,
} from './dto/timeline.dto';

export const TIMELINE_MESSAGES = {
  NOT_FOUND: (id: string) => `Không tìm thấy dòng thời gian ${id}`,
  SLUG_CONFLICT: (slug: string) =>
    `Đường dẫn "${slug}" đã được dùng cho dòng thời gian khác`,
  ARTICLE_NOT_FOUND: 'Có mốc trỏ tới bài viết không tồn tại',
  TOPIC_CONFLICT: (timelineTitle: string) =>
    `Chủ đề này đã gắn với dòng thời gian "${timelineTitle}" — mỗi Chủ đề chỉ gắn được 1 dòng thời gian`,
  TOPIC_REQUIRED_FOR_PUBLISH:
    'Cần gắn Chủ đề trước khi xuất bản dòng thời gian',
  END_YEAR_REQUIRES_START_YEAR: (order: number) =>
    `Mốc thứ ${order}: cần nhập năm bắt đầu khi đã nhập năm kết thúc.`,
  DATE_PART_REQUIRES_YEAR: (order: number) =>
    `Mốc thứ ${order}: cần nhập năm khi đã điền tháng hoặc ngày.`,
  DAY_REQUIRES_MONTH: (order: number) =>
    `Mốc thứ ${order}: cần nhập tháng trước khi nhập ngày.`,
  INVALID_DAY_FOR_MONTH: (order: number, month: number, day: number) =>
    `Mốc thứ ${order}: tháng ${month} không có ngày ${day}.`,
} as const;

const DAYS_IN_MONTH: readonly number[] = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
];

function isGregorianLeapYear(year: number | null | undefined): boolean {
  if (year === null || year === undefined || year <= 0) return true;
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getMaxDaysInMonth(month: number, year?: number | null): number {
  if (month === 2) return isGregorianLeapYear(year) ? 29 : 28;
  return DAYS_IN_MONTH[month - 1] ?? 31;
}

/** Chi tiết bài viết gắn vào mốc (dùng chung cho article chính & danh sách N-N). */
const TIMELINE_NODE_ARTICLE_SELECT = {
  id: true,
  title: true,
  slug: true,
  summary: true,
  coverImageUrl: true,
  status: true,
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      parentId: true,
    },
  },
} satisfies Prisma.ArticleSelect;

/** Mốc kèm thông tin bài viết liên kết (đủ để hiển thị thẻ + link). */
export const TIMELINE_NODE_INCLUDE = {
  articles: {
    orderBy: { displayOrder: 'asc' },
    include: {
      article: {
        select: TIMELINE_NODE_ARTICLE_SELECT,
      },
    },
  },
} satisfies Prisma.TimelineNodeInclude;

@Injectable()
export class TimelineService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slugService: SlugService,
  ) {}

  async findAll(query: QueryTimelineDto) {
    const { page = 1, limit = 20, search, status, topicId } = query;
    const where: Prisma.TimelineWhereInput = {
      ...(status ? { status } : {}),
      ...(topicId ? { topicId } : {}),
      ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.timeline.findMany({
        where,
        orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          topic: { select: { id: true, name: true, slug: true } },
          _count: { select: { nodes: true } },
        },
      }),
      this.prisma.timeline.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    const timeline = await this.prisma.timeline.findUnique({
      where: { id },
      include: {
        topic: { select: { id: true, name: true, slug: true } },
        nodes: {
          orderBy: { displayOrder: 'asc' },
          include: TIMELINE_NODE_INCLUDE,
        },
      },
    });
    if (!timeline) throw new NotFoundException(TIMELINE_MESSAGES.NOT_FOUND(id));
    return timeline;
  }

  async create(dto: CreateTimelineDto) {
    const { nodes, ...data } = dto;
    await this.validateNodes(nodes);
    if (data.topicId) await this.assertTopicAvailable(data.topicId);
    this.assertPublishable(data.status, data.topicId);
    const slug = dto.slug
      ? await this.assertSlugFree(dto.slug)
      : await this.slugService.generateUnique(dto.title, (s) =>
          this.slugExists(s),
        );
    const created = await this.prisma.timeline.create({
      data: {
        ...data,
        slug,
        nodes: nodes?.length
          ? { create: nodes.map((n, i) => this.toNodeCreateInput(n, i)) }
          : undefined,
      },
    });
    return this.findOne(created.id);
  }

  async update(id: string, dto: UpdateTimelineDto) {
    const current = await this.prisma.timeline.findUnique({
      where: { id },
      select: { slug: true, topicId: true, status: true },
    });
    if (!current) throw new NotFoundException(TIMELINE_MESSAGES.NOT_FOUND(id));
    if (dto.slug && dto.slug !== current.slug)
      await this.assertSlugFree(dto.slug, id);
    const { nodes, ...data } = dto;
    await this.validateNodes(nodes);

    if (data.topicId && data.topicId !== current.topicId) {
      await this.assertTopicAvailable(data.topicId, id);
    }
    const effectiveTopicId =
      data.topicId !== undefined ? data.topicId : current.topicId;
    this.assertPublishable(data.status ?? current.status, effectiveTopicId);

    await this.prisma.$transaction(async (tx) => {
      await tx.timeline.update({ where: { id }, data });
      if (nodes !== undefined) {
        await tx.timelineNode.deleteMany({ where: { timelineId: id } });
        if (nodes.length) {
          const nodeRows = nodes.map((n, i) => ({
            id: randomUUID(),
            timelineId: id,
            title: n.title,
            description: n.description ?? null,
            imageUrl: n.imageUrl ?? null,
            dateText: n.dateText ?? null,
            year: n.year ?? null,
            month: n.month ?? null,
            day: n.day ?? null,
            endYear: n.endYear ?? null,
            displayOrder: i,
          }));
          await tx.timelineNode.createMany({ data: nodeRows });
          const linkRows = nodes.flatMap((n, i) =>
            this.resolveNodeArticleIds(n).map((articleId, displayOrder) => ({
              nodeId: nodeRows[i].id,
              articleId,
              displayOrder,
            })),
          );
          if (linkRows.length && tx.timelineNodeArticle) {
            await tx.timelineNodeArticle.createMany({ data: linkRows });
          }
        }
      }
    });
    return this.findOne(id);
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.timeline.delete({ where: { id } });
    return { success: true };
  }

  private resolveNodeArticleIds(n: TimelineNodeInputDto): string[] {
    if (n.articleIds !== undefined) {
      return [...new Set(n.articleIds.filter((v): v is string => Boolean(v)))];
    }
    return n.articleId ? [n.articleId] : [];
  }

  private toNodeCreateInput(n: TimelineNodeInputDto, index: number) {
    const ids = this.resolveNodeArticleIds(n);
    return {
      title: n.title,
      description: n.description ?? null,
      imageUrl: n.imageUrl ?? null,
      dateText: n.dateText ?? null,
      year: n.year ?? null,
      month: n.month ?? null,
      day: n.day ?? null,
      endYear: n.endYear ?? null,
      displayOrder: index,
      ...(ids.length
        ? {
            articles: {
              create: ids.map((articleId, displayOrder) => ({
                articleId,
                displayOrder,
              })),
            },
          }
        : {}),
    };
  }

  private validateNodeSchedule(node: TimelineNodeInputDto, index: number) {
    const order = index + 1;
    validateHistoricalYearRange(node.year, node.endYear);
    if (node.endYear != null && node.year == null) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.END_YEAR_REQUIRES_START_YEAR(order),
      );
    }
    if ((node.month != null || node.day != null) && node.year == null) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.DATE_PART_REQUIRES_YEAR(order),
      );
    }
    if (node.day != null && node.month == null) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.DAY_REQUIRES_MONTH(order),
      );
    }
    if (
      node.month != null &&
      node.day != null &&
      node.day > getMaxDaysInMonth(node.month, node.year)
    ) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.INVALID_DAY_FOR_MONTH(order, node.month, node.day),
      );
    }
  }

  private async validateNodes(nodes?: TimelineNodeInputDto[]) {
    if (!nodes?.length) return;
    nodes.forEach((n, index) => this.validateNodeSchedule(n, index));
    const articleIds = [
      ...new Set(nodes.flatMap((n) => this.resolveNodeArticleIds(n))),
    ];
    if (articleIds.length) {
      const found = await this.prisma.article.count({
        where: { id: { in: articleIds } },
      });
      if (found !== articleIds.length)
        throw new BadRequestException(TIMELINE_MESSAGES.ARTICLE_NOT_FOUND);
    }
  }

  private async slugExists(slug: string, exceptId?: string) {
    const found = await this.prisma.timeline.findUnique({
      where: { slug },
      select: { id: true },
    });
    return Boolean(found && found.id !== exceptId);
  }

  private async assertSlugFree(slug: string, exceptId?: string) {
    if (await this.slugExists(slug, exceptId)) {
      throw new ConflictException(TIMELINE_MESSAGES.SLUG_CONFLICT(slug));
    }
    return slug;
  }

  /** 1 Topic chỉ gắn được 1 Timeline — báo lỗi rõ nghĩa thay vì để DB ném unique violation thô. */
  private async assertTopicAvailable(topicId: string, exceptId?: string) {
    const taken = await this.prisma.timeline.findUnique({
      where: { topicId },
      select: { id: true, title: true },
    });
    if (taken && taken.id !== exceptId) {
      throw new ConflictException(
        TIMELINE_MESSAGES.TOPIC_CONFLICT(taken.title),
      );
    }
  }

  /** Timeline PUBLISHED luôn phải có Topic, để `periodSlugOf` ở trang công khai luôn khớp được. */
  private assertPublishable(
    status: ContentStatus | undefined,
    topicId: string | null | undefined,
  ) {
    if (status === ContentStatus.PUBLISHED && !topicId) {
      throw new BadRequestException(
        TIMELINE_MESSAGES.TOPIC_REQUIRED_FOR_PUBLISH,
      );
    }
  }
}
