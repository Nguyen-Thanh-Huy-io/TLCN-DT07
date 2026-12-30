import { ContentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import {
  ALL_AUTHORS_FILTER,
  AuthorContentChapterDto,
  AuthorContentType,
  DIRECTORY_VISIBLE_STATUSES,
} from './dto/author-directory.dto';

const DIRECTORY_VISIBLE_STATUS_SET: ReadonlySet<ContentStatus> = new Set(
  DIRECTORY_VISIBLE_STATUSES,
);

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
  displayOrder?: number;
  pathType?: string | null;
  lessonCount?: number;
  chapters?: AuthorContentChapterDto[];
  nodeCount?: number;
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
        prerequisitePath: { select: { title: true } },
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
        }),
      );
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
        trackId: row.track?.id ?? null,
        trackTitle: row.track?.title ?? null,
        trackStatus: row.track?.status ?? null,
        trackCreatedBy: row.track?.createdBy ?? null,
        chapters,
        lessonCount: chapters.reduce((sum, ch) => sum + ch.lessons.length, 0),
      };
    }),
  };
}

export async function loadLessonRows(
  ctx: ContentQueryContext,
): Promise<RawAuthorContentPage> {
  const where = buildContentListWhere(
    'createdBy',
    ctx,
  ) as Prisma.LessonWhereInput;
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

export async function loadAllAuthorContents(
  ctx: ContentQueryContext,
): Promise<RawAuthorContentPage> {
  const expandedCtx: ContentQueryContext = {
    ...ctx,
    page: 1,
    limit: ctx.page * ctx.limit,
  };
  const [articlePage, pathPage, lessonPage, timelinePage] = await Promise.all([
    loadArticleRows(expandedCtx),
    loadLearningPathRows(expandedCtx),
    loadLessonRows(expandedCtx),
    loadTimelineRows(expandedCtx),
  ]);
  const total =
    articlePage.total + pathPage.total + lessonPage.total + timelinePage.total;
  const merged = [
    ...articlePage.rows,
    ...pathPage.rows,
    ...lessonPage.rows,
    ...timelinePage.rows,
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
};
