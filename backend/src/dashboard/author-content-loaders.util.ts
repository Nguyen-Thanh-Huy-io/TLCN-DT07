import { ContentStatus, Prisma, QuizStatus } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import {
  ALL_AUTHORS_FILTER,
  AuthorContentChapterDto,
  AuthorContentChapterQuizDto,
  AuthorContentDependentPathDto,
  AuthorContentType,
  DIRECTORY_VISIBLE_STATUSES,
} from './dto/author-directory.dto';

export const DIRECTORY_VISIBLE_QUIZ_STATUSES: ReadonlyArray<QuizStatus> = [
  QuizStatus.ACTIVE,
  QuizStatus.ARCHIVED,
];

const DIRECTORY_VISIBLE_QUIZ_STATUS_SET: ReadonlySet<QuizStatus> = new Set(
  DIRECTORY_VISIBLE_QUIZ_STATUSES,
);

const UNTITLED_QUIZ_LABEL = 'Đề kiểm tra trắc nghiệm';

const DIRECTORY_VISIBLE_STATUS_SET: ReadonlySet<ContentStatus> = new Set(
  DIRECTORY_VISIBLE_STATUSES,
);

function mapQuizStatusToContentStatus(status: QuizStatus): ContentStatus {
  return status === QuizStatus.ACTIVE
    ? ContentStatus.PUBLISHED
    : ContentStatus.ARCHIVED;
}

function isDirectoryVisibleQuizStatus(status: QuizStatus): boolean {
  return DIRECTORY_VISIBLE_QUIZ_STATUS_SET.has(status);
}

/** Điều kiện Prisma lọc Bài học riêng lẻ (chưa gắn lộ trình đã xuất bản / lưu trữ). */
export function buildStandaloneLessonWhere(): Prisma.LessonWhereInput {
  return {
    NOT: {
      chapterLessons: {
        some: {
          chapter: {
            learningPath: {
              status: { in: [...DIRECTORY_VISIBLE_STATUSES] },
            },
          },
        },
      },
    },
  };
}

/** Điều kiện Prisma lọc Đề kiểm tra riêng lẻ (chưa gắn chương hoặc cuối chặng lộ trình đã xuất bản / lưu trữ). */
export function buildStandaloneQuizWhere(): Prisma.QuizWhereInput {
  return {
    NOT: {
      OR: [
        {
          chapterQuizzes: {
            some: {
              chapter: {
                learningPath: {
                  status: { in: [...DIRECTORY_VISIBLE_STATUSES] },
                },
              },
            },
          },
        },
        {
          stageExamPaths: {
            some: {
              status: { in: [...DIRECTORY_VISIBLE_STATUSES] },
            },
          },
        },
      ],
    },
  };
}

export type OwnerField = 'createdBy' | 'authorId';

export interface RawAuthorContentRow {
  id: string;
  type: AuthorContentType;
  title: string;
  slug: string;
  status: ContentStatus;
  updatedAt: Date;
  publishedAt: Date | null;
  authorId: string | null;
  approvedBy?: string | null;
  isFeatured?: boolean;
  topicName?: string | null;
  trackId?: string | null;
  trackTitle?: string | null;
  trackStatus?: ContentStatus | null;
  trackCreatedBy?: string | null;
  isSequential?: boolean;
  prerequisitePathId?: string | null;
  prerequisitePathTitle?: string | null;
  prerequisitePathStatus?: ContentStatus | null;
  dependentPaths?: AuthorContentDependentPathDto[];
  displayOrder?: number;
  pathType?: string | null;
  lessonCount?: number;
  quizCount?: number;
  stageExamQuiz?: AuthorContentChapterQuizDto | null;
  chapters?: AuthorContentChapterDto[];
  nodeCount?: number;
  quizScope?: string | null;
  questionCount?: number;
  attemptCount?: number;
}

export interface ContentQueryContext {
  prisma: PrismaService;
  authorId?: string;
  status?: ContentStatus;
  search?: string;
  page: number;
  limit: number;
}

export interface RawAuthorContentPage {
  rows: RawAuthorContentRow[];
  total: number;
}

export type AuthorContentLoader = (
  ctx: ContentQueryContext,
) => Promise<RawAuthorContentPage>;

export function isDirectoryVisibleStatus(status: ContentStatus): boolean {
  return DIRECTORY_VISIBLE_STATUS_SET.has(status);
}

function getPaginationArgs(ctx: ContentQueryContext): {
  skip: number;
  take: number;
} {
  return {
    skip: (ctx.page - 1) * ctx.limit,
    take: ctx.limit,
  };
}

function buildContentListWhere(
  ownerField: OwnerField,
  ctx: ContentQueryContext,
): Record<string, unknown> {
  const clauses: Array<Record<string, unknown>> = [
    { status: { in: [...DIRECTORY_VISIBLE_STATUSES] } },
  ];
  const trimmedSearch = ctx.search?.trim();

  if (ctx.authorId && ctx.authorId !== ALL_AUTHORS_FILTER) {
    clauses.push({ [ownerField]: ctx.authorId });
  }
  if (ctx.status) {
    clauses.push({ status: ctx.status });
  }
  if (trimmedSearch) {
    clauses.push({ title: { contains: trimmedSearch, mode: 'insensitive' } });
  }

  return { AND: clauses };
}

export async function loadArticleRows(
  ctx: ContentQueryContext,
): Promise<RawAuthorContentPage> {
  const where = buildContentListWhere(
    'createdBy',
    ctx,
  ) as Prisma.ArticleWhereInput;
  const { skip, take } = getPaginationArgs(ctx);
  const [rows, total] = await Promise.all([
    ctx.prisma.article.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
        publishedAt: true,
        createdBy: true,
        approvedBy: true,
        isFeatured: true,
        topic: { select: { name: true } },
      },
    }),
    ctx.prisma.article.count({ where }),
  ]);
  return {
    total,
    rows: rows.map((row) => ({
      id: row.id,
      type: AuthorContentType.ARTICLE,
      title: row.title,
      slug: row.slug,
      status: row.status,
      updatedAt: row.updatedAt,
      publishedAt: row.publishedAt,
      authorId: row.createdBy,
      approvedBy: row.approvedBy ?? null,
      isFeatured: row.isFeatured,
      topicName: row.topic?.name ?? null,
    })),
  };
}

export async function loadLearningPathRows(
  ctx: ContentQueryContext,
): Promise<RawAuthorContentPage> {
  const where = buildContentListWhere(
    'createdBy',
    ctx,
  ) as Prisma.LearningPathWhereInput;
  const { skip, take } = getPaginationArgs(ctx);
  const [rows, total] = await Promise.all([
    ctx.prisma.learningPath.findMany({
      where,
      orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
      skip,
      take,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
        createdBy: true,
        pathType: true,
        displayOrder: true,
        isSequential: true,
        prerequisitePathId: true,
        prerequisitePath: { select: { title: true, status: true } },
        successorPaths: {
          where: { status: { in: [...DIRECTORY_VISIBLE_STATUSES] } },
          orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
          select: { id: true, title: true, status: true },
        },
        stageExamPassScore: true,
        stageExamQuiz: {
          select: {
            id: true,
            title: true,
            scope: true,
            status: true,
            _count: { select: { quizQuestions: true } },
          },
        },
        track: {
          select: { id: true, title: true, status: true, createdBy: true },
        },
        chapters: {
          orderBy: { displayOrder: 'asc' },
          select: {
            id: true,
            title: true,
            displayOrder: true,
            chapterLessons: {
              where: {
                lesson: { status: { in: [...DIRECTORY_VISIBLE_STATUSES] } },
              },
              orderBy: { displayOrder: 'asc' },
              select: {
                lesson: {
                  select: {
                    id: true,
                    title: true,
                    slug: true,
                    status: true,
                  },
                },
              },
            },
            chapterQuizzes: {
              where: {
                quiz: { status: { in: [...DIRECTORY_VISIBLE_QUIZ_STATUSES] } },
              },
              orderBy: { displayOrder: 'asc' },
              select: {
                displayOrder: true,
                passScore: true,
                isRequired: true,
                quiz: {
                  select: {
                    id: true,
                    title: true,
                    scope: true,
                    status: true,
                    _count: { select: { quizQuestions: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    ctx.prisma.learningPath.count({ where }),
  ]);
  return {
    total,
    rows: rows.map((row) => {
      const chapters: AuthorContentChapterDto[] = row.chapters.map(
        (chapter) => ({
          id: chapter.id,
          title: chapter.title,
          displayOrder: chapter.displayOrder,
          lessons: chapter.chapterLessons
            .map((cl) => cl.lesson)
            .filter((lesson) => isDirectoryVisibleStatus(lesson.status)),
          quizzes: (chapter.chapterQuizzes ?? [])
            .filter((cq) => isDirectoryVisibleQuizStatus(cq.quiz.status))
            .map((cq) => ({
              id: cq.quiz.id,
              title: cq.quiz.title?.trim() || UNTITLED_QUIZ_LABEL,
              status: mapQuizStatusToContentStatus(cq.quiz.status),
              quizScope: cq.quiz.scope,
              questionCount: cq.quiz._count.quizQuestions,
              displayOrder: cq.displayOrder,
              passScore: cq.passScore ?? null,
              isRequired: cq.isRequired,
            })),
        }),
      );
      const rawStageExam = row.stageExamQuiz;
      const stageExamQuiz: AuthorContentChapterQuizDto | null =
        rawStageExam && isDirectoryVisibleQuizStatus(rawStageExam.status)
          ? {
              id: rawStageExam.id,
              title: rawStageExam.title?.trim() || UNTITLED_QUIZ_LABEL,
              status: mapQuizStatusToContentStatus(rawStageExam.status),
              quizScope: rawStageExam.scope,
              questionCount: rawStageExam._count.quizQuestions,
              passScore: row.stageExamPassScore ?? null,
            }
          : null;
      return {
        id: row.id,
        type: AuthorContentType.LEARNING_PATH,
        title: row.title,
        slug: row.slug,
        status: row.status,
        updatedAt: row.updatedAt,
        publishedAt: null,
        authorId: row.createdBy,
        pathType: row.pathType,
        displayOrder: row.displayOrder,
        isSequential: row.isSequential,
        prerequisitePathId: row.prerequisitePathId ?? null,
        prerequisitePathTitle: row.prerequisitePath?.title ?? null,
        prerequisitePathStatus: row.prerequisitePath?.status ?? null,
        dependentPaths: (row.successorPaths ?? [])
          .filter((dep) => isDirectoryVisibleStatus(dep.status))
          .map((dep) => ({
            id: dep.id,
            title: dep.title,
            status: dep.status,
          })),
        trackId: row.track?.id ?? null,
        trackTitle: row.track?.title ?? null,
        trackStatus: row.track?.status ?? null,
        trackCreatedBy: row.track?.createdBy ?? null,
        chapters,
        lessonCount: chapters.reduce((sum, ch) => sum + ch.lessons.length, 0),
        stageExamQuiz,
        quizCount:
          chapters.reduce((sum, ch) => sum + ch.quizzes.length, 0) +
          (stageExamQuiz ? 1 : 0),
      };
    }),
  };
}

export async function loadLessonRows(
  ctx: ContentQueryContext,
): Promise<RawAuthorContentPage> {
  const where: Prisma.LessonWhereInput = {
    AND: [
      buildContentListWhere('createdBy', ctx) as Prisma.LessonWhereInput,
      buildStandaloneLessonWhere(),
    ],
  };
  const { skip, take } = getPaginationArgs(ctx);
  const [rows, total] = await Promise.all([
    ctx.prisma.lesson.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
        publishedAt: true,
        createdBy: true,
        approvedBy: true,
        topic: { select: { name: true } },
      },
    }),
    ctx.prisma.lesson.count({ where }),
  ]);
  return {
    total,
    rows: rows.map((row) => ({
      id: row.id,
      type: AuthorContentType.LESSON,
      title: row.title,
      slug: row.slug,
      status: row.status,
      updatedAt: row.updatedAt,
      publishedAt: row.publishedAt,
      authorId: row.createdBy,
      approvedBy: row.approvedBy ?? null,
      topicName: row.topic?.name ?? null,
    })),
  };
}

export async function loadTimelineRows(
  ctx: ContentQueryContext,
): Promise<RawAuthorContentPage> {
  const where = buildContentListWhere(
    'authorId',
    ctx,
  ) as Prisma.TimelineWhereInput;
  const { skip, take } = getPaginationArgs(ctx);
  const [rows, total] = await Promise.all([
    ctx.prisma.timeline.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        updatedAt: true,
        authorId: true,
        topic: { select: { name: true } },
        _count: { select: { nodes: true } },
      },
    }),
    ctx.prisma.timeline.count({ where }),
  ]);
  return {
    total,
    rows: rows.map((row) => ({
      id: row.id,
      type: AuthorContentType.TIMELINE,
      title: row.title,
      slug: row.slug,
      status: row.status,
      updatedAt: row.updatedAt,
      publishedAt: null,
      authorId: row.authorId,
      topicName: row.topic?.name ?? null,
      nodeCount: row._count.nodes,
    })),
  };
}

function toQuizStatusFilter(status?: ContentStatus): QuizStatus | undefined {
  if (status === ContentStatus.PUBLISHED) {
    return QuizStatus.ACTIVE;
  }
  if (status === ContentStatus.ARCHIVED) {
    return QuizStatus.ARCHIVED;
  }
  return undefined;
}

export async function loadQuizRows(
  ctx: ContentQueryContext,
): Promise<RawAuthorContentPage> {
  const clauses: Prisma.QuizWhereInput[] = [
    { status: { in: [...DIRECTORY_VISIBLE_QUIZ_STATUSES] } },
    buildStandaloneQuizWhere(),
  ];
  const trimmedSearch = ctx.search?.trim();

  if (ctx.authorId && ctx.authorId !== ALL_AUTHORS_FILTER) {
    clauses.push({ createdBy: ctx.authorId });
  }
  const mappedStatus = toQuizStatusFilter(ctx.status);
  if (mappedStatus) {
    clauses.push({ status: mappedStatus });
  }
  if (trimmedSearch) {
    clauses.push({ title: { contains: trimmedSearch, mode: 'insensitive' } });
  }

  const where: Prisma.QuizWhereInput = { AND: clauses };
  const { skip, take } = getPaginationArgs(ctx);
  const [rows, total] = await Promise.all([
    ctx.prisma.quiz.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      skip,
      take,
      select: {
        id: true,
        title: true,
        scope: true,
        status: true,
        updatedAt: true,
        createdBy: true,
        topics: { select: { name: true } },
        _count: { select: { quizQuestions: true, attempts: true } },
      },
    }),
    ctx.prisma.quiz.count({ where }),
  ]);
  return {
    total,
    rows: rows.map((row) => {
      const topicNames = row.topics.map((t) => t.name).filter(Boolean);
      return {
        id: row.id,
        type: AuthorContentType.QUIZ,
        title: row.title?.trim() || UNTITLED_QUIZ_LABEL,
        slug: '',
        status: mapQuizStatusToContentStatus(row.status),
        updatedAt: row.updatedAt,
        publishedAt: null,
        authorId: row.createdBy,
        topicName: topicNames.length > 0 ? topicNames.join(', ') : null,
        quizScope: row.scope,
        questionCount: row._count.quizQuestions,
        attemptCount: row._count.attempts,
      };
    }),
  };
}

export async function loadAllAuthorContents(
  ctx: ContentQueryContext,
): Promise<RawAuthorContentPage> {
  const expandedCtx: ContentQueryContext = {
    ...ctx,
    page: 1,
    limit: ctx.page * ctx.limit,
  };
  const [articlePage, pathPage, lessonPage, timelinePage, quizPage] =
    await Promise.all([
      loadArticleRows(expandedCtx),
      loadLearningPathRows(expandedCtx),
      loadLessonRows(expandedCtx),
      loadTimelineRows(expandedCtx),
      loadQuizRows(expandedCtx),
    ]);
  const total =
    articlePage.total +
    pathPage.total +
    lessonPage.total +
    timelinePage.total +
    quizPage.total;
  const merged = [
    ...articlePage.rows,
    ...pathPage.rows,
    ...lessonPage.rows,
    ...timelinePage.rows,
    ...quizPage.rows,
  ].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  const start = (ctx.page - 1) * ctx.limit;
  return {
    total,
    rows: merged.slice(start, start + ctx.limit),
  };
}

export const CONTENT_LOADERS: Record<AuthorContentType, AuthorContentLoader> = {
  [AuthorContentType.ALL]: loadAllAuthorContents,
  [AuthorContentType.ARTICLE]: loadArticleRows,
  [AuthorContentType.LEARNING_PATH]: loadLearningPathRows,
  [AuthorContentType.LESSON]: loadLessonRows,
  [AuthorContentType.TIMELINE]: loadTimelineRows,
  [AuthorContentType.QUIZ]: loadQuizRows,
};
