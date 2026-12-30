import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContentStatus, Prisma, QuizScope, QuizStatus } from '@prisma/client';
import { PRIMARY_PUBLISHED_TIMELINE_SLUG_SELECT } from '../common/constants/timeline-order.constant';
import { PrismaService } from '../common/services/prisma.service';
import { GamificationEventName } from '../gamification/gamification.constant';
import { LessonContentStrategyContext } from '../lesson/strategies/content-normalizer.strategy';
import {
  DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
  DEFAULT_QUIZ_TIME_LIMIT_MINUTES,
  PUBLIC_QUIZ_LIST_MAX_LIMIT,
} from '../quiz/quiz.constant';
import { gradeQuizAttempt, QuizGradingResult } from '../quiz/quiz-grading';
import { QUIZ_LIFECYCLE_MESSAGES } from '../quiz/quiz-lifecycle.policy';
import {
  QUIZ_QUESTIONS_INCLUDE,
  QuizQuestionWithPoints,
  toQuizQuestions,
} from '../quiz/quiz-question.mapper';
import { toPublicQuestion } from '../quiz/quiz-question.public';
import { PublicQuizQueryDto } from './dto/public-quiz-query.dto';
import { SubmitQuizAttemptDto } from './dto/submit-quiz-attempt.dto';

const PUBLISHED = ContentStatus.PUBLISHED;

const PUBLIC_QUIZ_SELECT = {
  id: true,
  title: true,
  description: true,
  scope: true,
  timeLimitMinutes: true,
  passingScorePercent: true,
  topics: {
    where: { status: PUBLISHED },
    select: {
      id: true,
      name: true,
      slug: true,
      timelines: PRIMARY_PUBLISHED_TIMELINE_SLUG_SELECT,
    },
  },
  ...QUIZ_QUESTIONS_INCLUDE,
} satisfies Prisma.QuizSelect;

type PublicQuizRecord = Prisma.QuizGetPayload<{
  select: typeof PUBLIC_QUIZ_SELECT;
}>;

export interface QuizAttemptResult extends QuizGradingResult {
  attemptId: string;
  isPassed: boolean;
  /** Bản đầy đủ (đáp án + lời giải) chỉ trả sau khi nộp — danh sách đề công khai không có. */
  questions: QuizQuestionWithPoints[];
}

@Injectable()
export class PublicQuizService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  async getLibraryLessons() {
    const lessons = await this.prisma.lesson.findMany({
      where: { status: PUBLISHED },
      include: {
        topic: { select: { id: true, name: true, slug: true, parentId: true } },
        lessonTags: { include: { tag: true } },
      },
      orderBy: [{ displayOrder: 'asc' }, { publishedAt: 'desc' }],
    });
    return lessons.map((lesson) => {
      const words = LessonContentStrategyContext.extractPlainText(
        lesson.content,
      )
        .split(/\s+/)
        .filter(Boolean).length;
      return {
        id: lesson.id,
        title: lesson.title,
        slug: lesson.slug,
        description: lesson.description,
        thumbnailUrl: lesson.thumbnailUrl,
        difficulty: lesson.difficulty,
        estimatedReadMinutes: Math.max(1, Math.ceil(words / 200)),
        topicId: lesson.topicId,
        topic: lesson.topic
          ? {
              id: lesson.topic.id,
              name: lesson.topic.name,
              slug: lesson.topic.slug,
              parentId: lesson.topic.parentId,
            }
          : null,
        tags: lesson.lessonTags.map((lt) => ({
          id: lt.tag.id,
          name: lt.tag.name,
          colorHex: lt.tag.colorHex,
        })),
      };
    });
  }

  async getTopics() {
    return this.prisma.topic.findMany({
      where: { status: PUBLISHED },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, slug: true, parentId: true },
    });
  }

  async getTopicBySlug(slug: string) {
    const topic = await this.prisma.topic.findFirst({
      where: { slug, status: PUBLISHED },
      include: {
        children: {
          where: { status: PUBLISHED },
          orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });
    if (!topic) {
      throw new NotFoundException(`Không tìm thấy chủ đề "${slug}"`);
    }
    const pick = (t: typeof topic | (typeof topic.children)[number]) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      eyebrow: t.eyebrow,
      icon: t.icon,
      description: t.description,
      coverImageUrl: t.coverImageUrl,
    });
    return { ...pick(topic), children: topic.children.map(pick) };
  }

  private toPublicPracticeQuiz({
    quizQuestions,
    topics,
    ...quiz
  }: PublicQuizRecord) {
    return {
      ...quiz,
      topics: topics.map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        timelineSlug: t.timelines?.[0]?.slug ?? null,
      })),
      title: quiz.title || `Đề luyện tập: ${topics[0]?.name ?? ''}`,
      timeLimitMinutes:
        quiz.timeLimitMinutes ?? DEFAULT_QUIZ_TIME_LIMIT_MINUTES,
      passingScorePercent:
        quiz.passingScorePercent ?? DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
      questions: toQuizQuestions(quizQuestions).map(toPublicQuestion),
    };
  }

  async listPracticeQuizzes(query: PublicQuizQueryDto) {
    const publishedTopic = query.topicId
      ? { id: query.topicId, status: PUBLISHED }
      : { status: PUBLISHED };
    const quizzes = await this.prisma.quiz.findMany({
      where: {
        scope: QuizScope.PRACTICE,
        status: QuizStatus.ACTIVE,
        topics: { some: publishedTopic },
        quizQuestions: { some: {} },
      },
      orderBy: { updatedAt: 'desc' },
      take: Number.isFinite(Number(query.limit))
        ? Math.min(
            Math.max(1, Math.trunc(Number(query.limit))),
            PUBLIC_QUIZ_LIST_MAX_LIMIT,
          )
        : PUBLIC_QUIZ_LIST_MAX_LIMIT,
      select: PUBLIC_QUIZ_SELECT,
    });
    return quizzes.map((quiz) => this.toPublicPracticeQuiz(quiz));
  }

  /**
   * Lấy chi tiết 1 đề công khai theo ID (dùng khi người học mở thẳng đề từ Chương trình học hoặc link chia sẻ),
   * bao gồm cả đề `CURRICULUM` (Bài kiểm tra Chương / Bài thi vượt cấp Chặng).
   */
  async getPublicQuizById(quizId: string) {
    const quiz = await this.prisma.quiz.findFirst({
      where: {
        id: quizId,
        status: QuizStatus.ACTIVE,
        quizQuestions: { some: {} },
        OR: [
          { topics: { some: { status: PUBLISHED } } },
          { stageExamPaths: { some: { status: PUBLISHED } } },
          {
            chapterQuizzes: {
              some: { chapter: { learningPath: { status: PUBLISHED } } },
            },
          },
        ],
      },
      select: PUBLIC_QUIZ_SELECT,
    });
    if (!quiz) {
      throw new NotFoundException('Không tìm thấy đề thi này');
    }
    return this.toPublicPracticeQuiz(quiz);
  }

  async submitQuizAttempt(
    quizId: string,
    dto: SubmitQuizAttemptDto,
    userId?: string,
  ): Promise<QuizAttemptResult> {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      select: {
        status: true,
        passingScorePercent: true,
        ...QUIZ_QUESTIONS_INCLUDE,
      },
    });
    if (!quiz) throw new NotFoundException('Không tìm thấy đề thi này');
    if (quiz.status !== QuizStatus.ACTIVE) {
      throw new BadRequestException(QUIZ_LIFECYCLE_MESSAGES.SUBMIT_INACTIVE);
    }

    const safeAnswers: Record<string, unknown> =
      dto?.answers &&
      typeof dto.answers === 'object' &&
      !Array.isArray(dto.answers)
        ? dto.answers
        : {};
    const rawTimeSpent = Number(dto?.timeSpentSeconds);
    const safeTimeSpentSeconds = Number.isFinite(rawTimeSpent)
      ? Math.min(Math.max(0, Math.trunc(rawTimeSpent)), 86_400)
      : undefined;

    const questions = toQuizQuestions(quiz.quizQuestions);
    const graded = gradeQuizAttempt(questions, safeAnswers);
    const isPassed =
      graded.scorePercent >=
      (quiz.passingScorePercent ?? DEFAULT_QUIZ_PASSING_SCORE_PERCENT);

    const attempt = await this.prisma.quizAttempt.create({
      data: {
        quizId,
        userId: userId ?? null,
        learnerName: userId ? null : dto.learnerName?.trim() || null,
        scorePercent: graded.scorePercent,
        correctCount: graded.correctCount,
        totalQuestions: graded.totalQuestions,
        timeSpentSeconds: safeTimeSpentSeconds,
        isPassed,
        questionResults: {
          create: questions.map((q) => ({
            questionId: q.id,
            isCorrect: graded.results[q.id] ?? false,
            answer:
              safeAnswers[q.id] === undefined || safeAnswers[q.id] === null
                ? Prisma.DbNull
                : (safeAnswers[q.id] as Prisma.InputJsonValue),
          })),
        },
      },
      select: { id: true },
    });

    if (userId) {
      this.eventEmitter?.emit(GamificationEventName.QUIZ_SUBMITTED, {
        userId,
        attemptId: attempt.id,
        quizId,
        scorePercent: graded.scorePercent,
        isPassed,
      });
    }

    return {
      attemptId: attempt.id,
      ...graded,
      isPassed,
      questions,
    };
  }
}
