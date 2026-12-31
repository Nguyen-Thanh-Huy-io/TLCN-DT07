import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContentStatus, Prisma, QuizScope, QuizStatus } from '@prisma/client';
import { ACCESS_MESSAGES } from '../common/access/access.constant';
import {
  canArchiveOwnedContent,
  type ContentActor,
  resolveOwnerRoleForArchive,
} from '../common/access/content-ownership.policy';
import {
  CONTENT_REVIEW_EVENTS,
  type ContentArchiveChangedPayload,
  ReviewedContentKind,
} from '../common/constants/content-review-events.constant';
import { PrismaService } from '../common/services/prisma.service';
import { ArchiveQuizDto } from './dto/archive-quiz.dto';
import {
  CreateStandaloneQuizDto,
  QuizQuestionItemDto,
  UpdateStandaloneQuizDto,
} from './dto/create-standalone-quiz.dto';
import { QueryQuizDto } from './dto/query-quiz.dto';
import {
  DEFAULT_QUESTION_POINTS,
  DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
  DEFAULT_QUIZ_TIME_LIMIT_MINUTES,
  QuizListStatus,
} from './quiz.constant';
import {
  assertCanDeleteQuizByLifecycle,
  assertCanTransitionQuizStatus,
} from './quiz-lifecycle.policy';
import {
  QUIZ_QUESTIONS_INCLUDE,
  QuizQuestionWithPoints,
  toQuizQuestions,
} from './quiz-question.mapper';
import {
  assertCanDeleteQuizAsset,
  assertCanMutateQuizAsset,
  assertCanReadQuizAsset,
  buildQuizOwnerWhere,
  resolveCreatorNameMap,
} from './quiz-ownership.util';

const QUIZ_DETAIL_INCLUDE = {
  topics: { select: { id: true, name: true, slug: true } },
  _count: { select: { attempts: true } },
  ...QUIZ_QUESTIONS_INCLUDE,
} satisfies Prisma.QuizInclude;

const QUIZ_LIFECYCLE_INCLUDE = {
  _count: { select: { attempts: true, quizQuestions: true } },
  stageExamPaths: { select: { title: true, status: true } },
  chapterQuizzes: {
    select: {
      chapter: {
        select: {
          learningPath: { select: { title: true, status: true } },
        },
      },
    },
  },
} satisfies Prisma.QuizInclude;

type QuizLifecycleSnapshot = Prisma.QuizGetPayload<{
  include: typeof QUIZ_LIFECYCLE_INCLUDE;
}>;

function collectCurriculumTitles(
  quiz: Pick<QuizLifecycleSnapshot, 'stageExamPaths' | 'chapterQuizzes'>,
  onlyPublished: boolean,
): string[] {
  const titles = new Set<string>();
  for (const path of quiz.stageExamPaths ?? []) {
    if (!onlyPublished || path.status === ContentStatus.PUBLISHED) {
      titles.add(path.title);
    }
  }
  for (const link of quiz.chapterQuizzes ?? []) {
    const path = link.chapter?.learningPath;
    if (path && (!onlyPublished || path.status === ContentStatus.PUBLISHED)) {
      titles.add(path.title);
    }
  }
  return Array.from(titles);
}

type QuizWithDetail = Prisma.QuizGetPayload<{
  include: typeof QUIZ_DETAIL_INCLUDE;
}>;

interface QuizQuestionLinkInput {
  questionId: string;
  displayOrder: number;
  points: number;
}

const NO_TOPIC_LABEL = 'Chưa gắn chủ đề';
const UNTITLED_QUIZ = 'Đề kiểm tra trắc nghiệm';
const QUIZ_DIRECTORY_LINK_URL = '/authors?type=QUIZ';

/**
 * Đề thi thuộc Chủ đề (nhiều–nhiều), câu hỏi lấy từ Ngân hàng. Đề không gắn Bài học — ôn tập trong bài
 * học dùng khối QUIZ của Block Builder.
 */
@Injectable()
export class QuizService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  /** Câu hỏi chọn từ Ngân hàng (kèm thứ tự / điểm) → dòng liên kết đề ↔ câu hỏi. */
  private buildQuizQuestionLinks(
    questionIds?: string[],
    questionItems?: QuizQuestionItemDto[],
  ): QuizQuestionLinkInput[] {
    const items: QuizQuestionItemDto[] =
      questionItems ??
      (questionIds ?? []).map((questionId) => ({ questionId }));
    const seen = new Set<string>();
    return items
      .filter((item) => !seen.has(item.questionId) && seen.add(item.questionId))
      .map((item, idx) => ({
        questionId: item.questionId,
        displayOrder: item.displayOrder ?? idx,
        points: item.points ?? DEFAULT_QUESTION_POINTS,
      }));
  }

  /** Đề kèm câu hỏi dựng từ ngân hàng (`questions` là mảng câu hỏi theo thứ tự trong đề). */
  private toQuizResponse(quiz: QuizWithDetail, creatorName: string | null) {
    const { quizQuestions, _count, ...rest } = quiz;
    const questions: QuizQuestionWithPoints[] = toQuizQuestions(quizQuestions);
    const topicNames = quiz.topics.map((t) => t.name);
    return {
      ...rest,
      createdBy: quiz.createdBy ?? null,
      creatorName,
      attemptsCount: _count?.attempts ?? 0,
      title:
        quiz.title ||
        (topicNames.length > 0
          ? `Đề khảo thí: ${topicNames[0]}`
          : UNTITLED_QUIZ),
      topicTitle:
        topicNames.length > 0 ? topicNames.join(', ') : NO_TOPIC_LABEL,
      timeLimitMinutes:
        quiz.timeLimitMinutes ?? DEFAULT_QUIZ_TIME_LIMIT_MINUTES,
      passingScorePercent:
        quiz.passingScorePercent ?? DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
      questions,
      questionCount: questions.length,
      status: quiz.status,
    };
  }

  /** Danh sách đề cho CMS (tìm kiếm, lọc chủ đề / trạng thái / phạm vi, phân trang) */
  async findAll(query: QueryQuizDto, actor?: ContentActor) {
    const safeQuery = query ?? {};
    const { search, topicId, status, scope } = safeQuery;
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
    const keyword = typeof search === 'string' ? search.trim() : '';

    const where: Prisma.QuizWhereInput = {
      ...buildQuizOwnerWhere(actor),
      ...(topicId ? { topics: { some: { id: topicId } } } : {}),
      ...(scope ? { scope } : {}),
      ...(status === QuizListStatus.ACTIVE
        ? { status: QuizStatus.ACTIVE }
        : {}),
      ...(status === QuizListStatus.DRAFT ? { status: QuizStatus.DRAFT } : {}),
      ...(status === QuizListStatus.ARCHIVED
        ? { status: QuizStatus.ARCHIVED }
        : {}),
      ...(keyword
        ? {
            OR: [
              { title: { contains: keyword, mode: 'insensitive' } },
              { description: { contains: keyword, mode: 'insensitive' } },
              {
                topics: {
                  some: { name: { contains: keyword, mode: 'insensitive' } },
                },
              },
            ],
          }
        : {}),
    };

    const [rawItems, total] = await Promise.all([
      this.prisma.quiz.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: QUIZ_DETAIL_INCLUDE,
      }),
      this.prisma.quiz.count({ where }),
    ]);

    const creatorNameOf = await resolveCreatorNameMap(
      this.prisma,
      rawItems.map((quiz) => quiz.createdBy),
    );

    return {
      items: rawItems.map((quiz) =>
        this.toQuizResponse(quiz, creatorNameOf(quiz.createdBy)),
      ),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /** Lấy chi tiết đề thi theo ID */
  async findById(id: string, actor?: ContentActor) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id },
      include: QUIZ_DETAIL_INCLUDE,
    });
    if (!quiz) {
      throw new NotFoundException(`Không tìm thấy đề Quiz với ID "${id}"`);
    }
    assertCanReadQuizAsset(quiz.createdBy, actor, quiz.status);
    const creatorNameOf = await resolveCreatorNameMap(this.prisma, [
      quiz.createdBy,
    ]);
    return this.toQuizResponse(quiz, creatorNameOf(quiz.createdBy));
  }

  /** Tạo đề: gắn các Chủ đề và chọn câu hỏi từ Ngân hàng */
  async createStandalone(dto: CreateStandaloneQuizDto, actor?: ContentActor) {
    const topicIds = Array.from(new Set((dto.topicIds || []).filter(Boolean)));
    const links = this.buildQuizQuestionLinks(
      dto.questionIds,
      dto.questionItems,
    );
    const nextStatus =
      dto.status ?? (links.length > 0 ? QuizStatus.ACTIVE : QuizStatus.DRAFT);
    assertCanTransitionQuizStatus(nextStatus, {
      currentStatus: QuizStatus.DRAFT,
      questionCount: links.length,
      attemptsCount: 0,
      publishedCurriculumTitles: [],
    });

    const created = await this.prisma.quiz.create({
      data: {
        title: dto.title,
        description: dto.description,
        scope: dto.scope ?? QuizScope.PRACTICE,
        status: nextStatus,
        timeLimitMinutes:
          dto.timeLimitMinutes ?? DEFAULT_QUIZ_TIME_LIMIT_MINUTES,
        passingScorePercent:
          dto.passingScorePercent ?? DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
        createdBy: actor?.userId ?? null,
        ...(topicIds.length > 0
          ? { topics: { connect: topicIds.map((id) => ({ id })) } }
          : {}),
        ...(links.length > 0 ? { quizQuestions: { create: links } } : {}),
      },
      select: { id: true },
    });
    return this.findById(created.id);
  }

  /** Cập nhật đề; gửi `questionIds` / `questionItems` thì thay toàn bộ câu hỏi của đề */
  async updateStandalone(
    id: string,
    dto: UpdateStandaloneQuizDto,
    actor?: ContentActor,
  ) {
    const existing = await this.prisma.quiz.findUnique({
      where: { id },
      include: QUIZ_LIFECYCLE_INCLUDE,
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy đề Quiz với ID "${id}"`);
    }
    assertCanMutateQuizAsset(existing.createdBy, actor);

    const topicIds =
      dto.topicIds !== undefined
        ? Array.from(new Set(dto.topicIds.filter(Boolean)))
        : undefined;
    const replacesQuestions =
      dto.questionIds !== undefined || dto.questionItems !== undefined;
    const links = this.buildQuizQuestionLinks(
      dto.questionIds,
      dto.questionItems,
    );
    const nextQuestionCount = replacesQuestions
      ? links.length
      : (existing._count?.quizQuestions ?? 0);
    const nextStatus = dto.status ?? existing.status;

    assertCanTransitionQuizStatus(nextStatus, {
      currentStatus: existing.status,
      questionCount: nextQuestionCount,
      attemptsCount: existing._count?.attempts ?? 0,
      publishedCurriculumTitles: collectCurriculumTitles(existing, true),
    });

    await this.prisma.$transaction(async (tx) => {
      if (replacesQuestions) {
        await tx.quizQuestion.deleteMany({ where: { quizId: id } });
        if (links.length > 0) {
          await tx.quizQuestion.createMany({
            data: links.map((link) => ({ quizId: id, ...link })),
          });
        }
      }
      await tx.quiz.update({
        where: { id },
        data: {
          title: dto.title,
          description: dto.description,
          ...(dto.scope !== undefined ? { scope: dto.scope } : {}),
          ...(dto.status !== undefined ? { status: nextStatus } : {}),
          timeLimitMinutes: dto.timeLimitMinutes,
          passingScorePercent: dto.passingScorePercent,
          ...(topicIds !== undefined
            ? { topics: { set: topicIds.map((tid) => ({ id: tid })) } }
            : {}),
        },
      });
    });
    return this.findById(id);
  }

  /** Lưu trữ hoặc xuất bản lại đề thi (chỉ ADMIN theo phân cấp sở hữu) */
  async archiveQuiz(id: string, dto: ArchiveQuizDto, actor?: ContentActor) {
    const existing = await this.prisma.quiz.findUnique({
      where: { id },
      include: QUIZ_LIFECYCLE_INCLUDE,
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy đề Quiz với ID "${id}"`);
    }

    const ownerRole = await resolveOwnerRoleForArchive(
      this.prisma,
      actor,
      existing.createdBy,
    );
    if (!canArchiveOwnedContent(actor, existing.createdBy, ownerRole)) {
      throw new ForbiddenException(ACCESS_MESSAGES.ARCHIVE_HIERARCHY_FORBIDDEN);
    }

    assertCanTransitionQuizStatus(dto.status, {
      currentStatus: existing.status,
      questionCount: existing._count?.quizQuestions ?? 0,
      attemptsCount: existing._count?.attempts ?? 0,
      publishedCurriculumTitles: collectCurriculumTitles(existing, true),
    });

    if (existing.status !== dto.status) {
      await this.prisma.quiz.update({
        where: { id },
        data: { status: dto.status },
      });

      const payload: ContentArchiveChangedPayload = {
        kind: ReviewedContentKind.QUIZ,
        archived: dto.status === QuizStatus.ARCHIVED,
        contentId: id,
        title: existing.title?.trim() || UNTITLED_QUIZ,
        authorId: existing.createdBy,
        actorId: actor?.userId ?? null,
        reason: dto.archiveReason?.trim() || null,
        linkUrl: QUIZ_DIRECTORY_LINK_URL,
      };
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED, payload);
    }

    return this.findById(id);
  }

  /** Xóa đề theo ID (câu hỏi vẫn ở lại Ngân hàng) */
  async removeById(id: string, actor?: ContentActor) {
    const existing = await this.prisma.quiz.findUnique({
      where: { id },
      include: QUIZ_LIFECYCLE_INCLUDE,
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy đề Quiz với ID "${id}"`);
    }
    assertCanDeleteQuizAsset(existing.createdBy, actor);
    assertCanDeleteQuizByLifecycle({
      attemptsCount: existing._count?.attempts ?? 0,
      curriculumTitles: collectCurriculumTitles(existing, false),
      actorRole: actor?.role ?? undefined,
    });
    await this.prisma.quiz.delete({ where: { id } });
    return { success: true, message: 'Đã xóa đề Quiz thành công.' };
  }
}
