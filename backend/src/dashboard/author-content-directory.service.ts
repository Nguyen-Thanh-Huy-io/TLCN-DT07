import { Injectable } from '@nestjs/common';
import { Prisma, UserRole, UserStatus } from '@prisma/client';
import type { ContentActor } from '../common/access/content-ownership.policy';
import { PrismaService } from '../common/services/prisma.service';
import {
  loadAuthorProfiles,
  UNKNOWN_AUTHOR,
} from '../common/utils/author-names';
import {
  buildStandaloneLessonWhere,
  buildStandaloneQuizWhere,
  CONTENT_LOADERS,
  DIRECTORY_VISIBLE_QUIZ_STATUSES,
  isDirectoryVisibleStatus,
  OwnerField,
  RawAuthorContentRow,
} from './author-content-loaders.util';
import {
  AuthorContentCountsDto,
  AuthorContentItemDto,
  AuthorContentsQueryDto,
  AuthorContentsResponseDto,
  AuthorContentType,
  AuthorDirectoryResponseDto,
  AuthorSummaryDto,
  DEFAULT_AUTHOR_CONTENTS_LIMIT,
  DEFAULT_AUTHOR_CONTENTS_PAGE,
  DIRECTORY_VISIBLE_STATUSES,
  MAX_AUTHOR_CONTENTS_LIMIT,
} from './dto/author-directory.dto';

export { DIRECTORY_VISIBLE_STATUSES };

const DIRECTORY_STAFF_ROLES: UserRole[] = [UserRole.ADMIN, UserRole.MODERATOR];

const ROLE_SORT_PRIORITY: Partial<Record<UserRole, number>> = {
  [UserRole.ADMIN]: 0,
  [UserRole.MODERATOR]: 1,
};

interface AuthorStaffRecord {
  id: string;
  username: string;
  role: UserRole;
  userProfile?: {
    firstName: string | null;
    lastName: string | null;
    avatarUrl: string | null;
  } | null;
}

function emptyCounts(): AuthorContentCountsDto {
  return {
    articles: 0,
    learningPaths: 0,
    lessons: 0,
    timelines: 0,
    quizzes: 0,
    total: 0,
  };
}

function formatStaffDisplayName(user: AuthorStaffRecord): string {
  const fullName = [user.userProfile?.lastName, user.userProfile?.firstName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  return fullName || user.username;
}

function buildDirectoryCountWhere<TField extends OwnerField>(
  ownerField: TField,
  authorIds: string[],
): Record<string, unknown> {
  return {
    [ownerField]: { in: authorIds },
    status: { in: [...DIRECTORY_VISIBLE_STATUSES] },
  };
}

function toCountMap(
  rows: ReadonlyArray<{
    ownerId: string | null;
    count: number;
  }>,
): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    if (row.ownerId) {
      map.set(row.ownerId, row.count);
    }
  }
  return map;
}

function sortAuthors(authors: AuthorSummaryDto[]): AuthorSummaryDto[] {
  return [...authors].sort((a, b) => {
    const roleDiff =
      (ROLE_SORT_PRIORITY[a.role] ?? Number.MAX_SAFE_INTEGER) -
      (ROLE_SORT_PRIORITY[b.role] ?? Number.MAX_SAFE_INTEGER);
    if (roleDiff !== 0) return roleDiff;
    const totalDiff = b.counts.total - a.counts.total;
    if (totalDiff !== 0) return totalDiff;
    return a.displayName.localeCompare(b.displayName, 'vi');
  });
}

function sumDirectoryTotals(
  authors: ReadonlyArray<AuthorSummaryDto>,
): AuthorContentCountsDto {
  const totals = emptyCounts();
  for (const author of authors) {
    totals.articles += author.counts.articles;
    totals.learningPaths += author.counts.learningPaths;
    totals.lessons += author.counts.lessons;
    totals.timelines += author.counts.timelines;
    totals.quizzes += author.counts.quizzes;
    totals.total += author.counts.total;
  }
  return totals;
}

@Injectable()
export class AuthorContentDirectoryService {
  constructor(private readonly prisma: PrismaService) {}

  async getDirectory(
    _actor?: ContentActor,
  ): Promise<AuthorDirectoryResponseDto> {
    void _actor;
    const staff = await this.prisma.authUser.findMany({
      where: {
        role: { in: DIRECTORY_STAFF_ROLES },
        status: UserStatus.ACTIVE,
        deletedAt: null,
      },
      select: {
        id: true,
        username: true,
        role: true,
        userProfile: {
          select: { firstName: true, lastName: true, avatarUrl: true },
        },
      },
    });

    if (staff.length === 0) {
      return { authors: [], totals: emptyCounts() };
    }

    const authorIds = staff.map((user) => user.id);
    const [
      articleCounts,
      pathCounts,
      lessonCounts,
      timelineCounts,
      quizCounts,
    ] = await this.loadCountsByAuthor(authorIds);

    const authors = sortAuthors(
      staff.map((user) => {
        const articles = articleCounts.get(user.id) ?? 0;
        const learningPaths = pathCounts.get(user.id) ?? 0;
        const lessons = lessonCounts.get(user.id) ?? 0;
        const timelines = timelineCounts.get(user.id) ?? 0;
        const quizzes = quizCounts.get(user.id) ?? 0;
        return {
          id: user.id,
          username: user.username,
          displayName: formatStaffDisplayName(user),
          role: user.role,
          avatarUrl: user.userProfile?.avatarUrl ?? null,
          counts: {
            articles,
            learningPaths,
            lessons,
            timelines,
            quizzes,
            total: articles + learningPaths + lessons + timelines + quizzes,
          },
        };
      }),
    );

    return { authors, totals: sumDirectoryTotals(authors) };
  }

  async getContents(
    query: AuthorContentsQueryDto,
    _actor?: ContentActor,
  ): Promise<AuthorContentsResponseDto> {
    void _actor;
    const type = query.type ?? AuthorContentType.ALL;
    const page = Math.max(1, query.page ?? DEFAULT_AUTHOR_CONTENTS_PAGE);
    const limit = Math.min(
      MAX_AUTHOR_CONTENTS_LIMIT,
      Math.max(1, query.limit ?? DEFAULT_AUTHOR_CONTENTS_LIMIT),
    );
    if (query.status && !isDirectoryVisibleStatus(query.status)) {
      return { items: [], total: 0, page, limit, totalPages: 0 };
    }
    const loader = CONTENT_LOADERS[type];
    const { rows, total } = await loader({
      prisma: this.prisma,
      authorId: query.authorId,
      status: query.status,
      search: query.search,
      page,
      limit,
    });

    const reviewerIdByContentId = await this.loadMissingReviewerIds(rows);
    const resolveReviewerId = (row: RawAuthorContentRow): string | null =>
      row.approvedBy ?? reviewerIdByContentId.get(row.id) ?? null;

    const profileOf = await loadAuthorProfiles(
      this.prisma,
      rows.flatMap((row) => [row.authorId, resolveReviewerId(row)]),
    );
    const items: AuthorContentItemDto[] = rows.map((row) => {
      const { approvedBy: _approvedBy, ...rest } = row;
      void _approvedBy;
      const profile = profileOf(row.authorId);
      const reviewerId = resolveReviewerId(row);
      return {
        ...rest,
        authorName: profile?.displayName ?? UNKNOWN_AUTHOR,
        authorRole: (profile?.role as UserRole | null) ?? null,
        reviewerName: reviewerId
          ? (profileOf(reviewerId)?.displayName ?? null)
          : null,
      };
    });
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return { items, total, page, limit, totalPages };
  }

  private async loadMissingReviewerIds(
    rows: ReadonlyArray<RawAuthorContentRow>,
  ): Promise<Map<string, string>> {
    const reviewerMap = new Map<string, string>();
    const missingIds = [
      ...new Set(rows.filter((row) => !row.approvedBy).map((row) => row.id)),
    ];
    if (
      missingIds.length === 0 ||
      typeof this.prisma.contentRevision?.findMany !== 'function'
    ) {
      return reviewerMap;
    }

    const revisions = await this.prisma.contentRevision.findMany({
      where: {
        contentId: { in: missingIds },
        reviewerId: { not: null },
      },
      orderBy: { reviewedAt: 'desc' },
      select: { contentId: true, reviewerId: true },
    });

    for (const revision of revisions) {
      if (revision.reviewerId && !reviewerMap.has(revision.contentId)) {
        reviewerMap.set(revision.contentId, revision.reviewerId);
      }
    }
    return reviewerMap;
  }

  private async loadCountsByAuthor(
    authorIds: string[],
  ): Promise<
    [
      Map<string, number>,
      Map<string, number>,
      Map<string, number>,
      Map<string, number>,
      Map<string, number>,
    ]
  > {
    const [articleRows, pathRows, lessonRows, timelineRows, quizRows] =
      await Promise.all([
        this.prisma.article.groupBy({
          by: ['createdBy'],
          where: buildDirectoryCountWhere(
            'createdBy',
            authorIds,
          ) as Prisma.ArticleWhereInput,
          _count: { _all: true },
        }),
        this.prisma.learningPath.groupBy({
          by: ['createdBy'],
          where: buildDirectoryCountWhere(
            'createdBy',
            authorIds,
          ) as Prisma.LearningPathWhereInput,
          _count: { _all: true },
        }),
        this.prisma.lesson.groupBy({
          by: ['createdBy'],
          where: {
            AND: [
              buildDirectoryCountWhere(
                'createdBy',
                authorIds,
              ) as Prisma.LessonWhereInput,
              buildStandaloneLessonWhere(),
            ],
          },
          _count: { _all: true },
        }),
        this.prisma.timeline.groupBy({
          by: ['authorId'],
          where: buildDirectoryCountWhere(
            'authorId',
            authorIds,
          ) as Prisma.TimelineWhereInput,
          _count: { _all: true },
        }),
        this.prisma.quiz.groupBy({
          by: ['createdBy'],
          where: {
            AND: [
              {
                createdBy: { in: authorIds },
                status: { in: [...DIRECTORY_VISIBLE_QUIZ_STATUSES] },
              },
              buildStandaloneQuizWhere(),
            ],
          },
          _count: { _all: true },
        }),
      ]);

    return [
      toCountMap(
        articleRows.map((row) => ({
          ownerId: row.createdBy,
          count: row._count._all,
        })),
      ),
      toCountMap(
        pathRows.map((row) => ({
          ownerId: row.createdBy,
          count: row._count._all,
        })),
      ),
      toCountMap(
        lessonRows.map((row) => ({
          ownerId: row.createdBy,
          count: row._count._all,
        })),
      ),
      toCountMap(
        timelineRows.map((row) => ({
          ownerId: row.authorId,
          count: row._count._all,
        })),
      ),
      toCountMap(
        quizRows.map((row) => ({
          ownerId: row.createdBy,
          count: row._count._all,
        })),
      ),
    ];
  }
}
