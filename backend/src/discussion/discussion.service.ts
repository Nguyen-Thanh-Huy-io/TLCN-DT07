import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { ROLE_GROUPS } from '../common/access/access.constant';
import { NotificationService } from '../notification/notification.service';
import { NotificationType } from '@prisma/client';
import {
  CreateDiscussionReplyDto,
  CreateDiscussionThreadDto,
  QueryDiscussionDto,
} from './dto/discussion.dto';

/** Ban biên soạn / kiểm duyệt / quản trị: trả lời chính thức và xoá chủ đề của người khác. */
const STAFF_ROLES: readonly string[] = ROLE_GROUPS.STAFF;
const PUBLIC_LESSON_PATH = '/bai-hoc';

const USER_SELECT = {
  select: {
    id: true,
    username: true,
    role: true,
    userProfile: {
      select: {
        firstName: true,
        lastName: true,
        avatarUrl: true,
      },
    },
  },
};

@Injectable()
export class DiscussionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async findAll(query: QueryDiscussionDto) {
    const safeQuery = query ?? {};
    const { targetType, targetId, learningPathId, isAnswered } = safeQuery;
    const rawLimit = Number(safeQuery.limit);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(1, Math.trunc(rawLimit)), 100)
      : 20;
    const maxSafePage = Math.max(
      1,
      Math.floor(Number.MAX_SAFE_INTEGER / limit),
    );
    const rawPage = Number(safeQuery.page);
    const page = Number.isFinite(rawPage)
      ? Math.min(Math.max(1, Math.trunc(rawPage)), maxSafePage)
      : 1;
    const search =
      typeof safeQuery.search === 'string' ? safeQuery.search.trim() : '';

    const where: Prisma.DiscussionThreadWhereInput = {
      ...(targetType ? { targetType } : {}),
      ...(targetId ? { targetId } : {}),
      ...(learningPathId ? { learningPathId } : {}),
      ...(typeof isAnswered === 'boolean' ? { isAnswered } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { content: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.discussionThread.findMany({
        where,
        orderBy: [{ isAnswered: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: USER_SELECT,
          _count: { select: { replies: true } },
        },
      }),
      this.prisma.discussionThread.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const thread = await this.prisma.discussionThread.findUnique({
      where: { id },
      include: {
        user: USER_SELECT,
        replies: {
          orderBy: [{ isOfficial: 'desc' }, { createdAt: 'asc' }],
          include: {
            user: USER_SELECT,
          },
        },
      },
    });

    if (!thread) {
      throw new NotFoundException(`Không tìm thấy chủ đề thảo luận ${id}`);
    }

    return thread;
  }

  async create(userId: string, dto: CreateDiscussionThreadDto) {
    const title = typeof dto?.title === 'string' ? dto.title.trim() : '';
    const content = typeof dto?.content === 'string' ? dto.content.trim() : '';
    if (!title || !content) {
      throw new BadRequestException(
        'Tiêu đề và nội dung thảo luận không được để trống',
      );
    }
    return this.prisma.discussionThread.create({
      data: {
        userId,
        targetType: dto.targetType,
        targetId: dto.targetId,
        learningPathId: dto.learningPathId || null,
        title,
        content,
      },
      include: {
        user: USER_SELECT,
      },
    });
  }

  async createReply(
    userId: string,
    userRoleVal: string,
    threadId: string,
    dto: CreateDiscussionReplyDto,
  ) {
    const content = typeof dto?.content === 'string' ? dto.content.trim() : '';
    if (!content) {
      throw new BadRequestException('Nội dung phản hồi không được để trống');
    }
    const thread = await this.findOne(threadId);

    // Quyền của ban biên soạn/quản trị viên/kiểm duyệt
    const isOfficial = STAFF_ROLES.includes(userRoleVal);

    return this.prisma.$transaction(async (tx) => {
      const reply = await tx.discussionReply.create({
        data: {
          threadId,
          userId,
          content,
          isOfficial,
        },
        include: {
          user: USER_SELECT,
        },
      });

      if (isOfficial) {
        await tx.discussionThread.update({
          where: { id: threadId },
          data: { isAnswered: true },
        });
      }

      // Gửi thông báo đến người đặt câu hỏi (nếu người trả lời khác người hỏi)
      if (thread.userId !== userId) {
        await this.notificationService.notify(
          thread.userId,
          isOfficial
            ? NotificationType.OFFICIAL_REPLY
            : NotificationType.NEW_REPLY,
          isOfficial
            ? 'Ban Biên Soạn đã trả lời câu hỏi của bạn'
            : 'Có phản hồi mới về câu hỏi của bạn',
          dto.content.slice(0, 100),
          await this.lessonLink(tx, thread.targetId),
        );
      }

      return reply;
    });
  }

  /** Hỏi đáp chỉ gắn Bài học (DiscussionTargetType chỉ còn LESSON). */
  private async lessonLink(
    tx: Prisma.TransactionClient,
    lessonId: string,
  ): Promise<string | undefined> {
    const lesson = await tx.lesson.findUnique({
      where: { id: lessonId },
      select: { slug: true },
    });
    return lesson ? `${PUBLIC_LESSON_PATH}/${lesson.slug}` : undefined;
  }

  async remove(userId: string, userRoleVal: string, threadId: string) {
    const thread = await this.findOne(threadId);
    const isManager = STAFF_ROLES.includes(userRoleVal);

    if (thread.userId !== userId && !isManager) {
      throw new ForbiddenException(
        'Bạn không có quyền xoá chủ đề thảo luận này',
      );
    }

    await this.prisma.discussionThread.delete({ where: { id: threadId } });
    return { success: true };
  }
}
