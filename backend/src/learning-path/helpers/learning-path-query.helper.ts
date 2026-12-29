import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ContentStatus, Prisma } from '@prisma/client';
import {
  isReviewerActor,
  isSuperAdminActor,
  type ContentActor,
} from '../../common/access/content-ownership.policy';
import { PrismaService } from '../../common/services/prisma.service';

export const CHAPTER_QUIZZES_INCLUDE = {
  orderBy: { displayOrder: 'asc' as const },
  include: {
    quiz: {
      select: {
        id: true,
        title: true,
        passingScorePercent: true,
        timeLimitMinutes: true,
        _count: { select: { quizQuestions: true } },
      },
    },
  },
};

export const LEARNING_PATH_BASIC_INCLUDE = {
  track: {
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      displayOrder: true,
      status: true,
      createdBy: true,
    },
  },
  stageExamQuiz: {
    select: {
      id: true,
      title: true,
      passingScorePercent: true,
      timeLimitMinutes: true,
    },
  },
  prerequisitePath: {
    select: { id: true, title: true, slug: true },
  },
  successorPaths: {
    select: { id: true, title: true, slug: true },
  },
  chapters: true,
};

export function buildLearningPathDetailInclude(publishedOnly: boolean) {
  return {
    track: LEARNING_PATH_BASIC_INCLUDE.track,
    stageExamQuiz: LEARNING_PATH_BASIC_INCLUDE.stageExamQuiz,
    prerequisitePath: LEARNING_PATH_BASIC_INCLUDE.prerequisitePath,
    successorPaths: {
      ...(publishedOnly ? { where: { status: ContentStatus.PUBLISHED } } : {}),
      select: { id: true, title: true, slug: true },
    },
    chapters: {
      orderBy: { displayOrder: 'asc' as const },
      include: {
        chapterQuizzes: CHAPTER_QUIZZES_INCLUDE,
        chapterLessons: {
          ...(publishedOnly
            ? { where: { lesson: { status: ContentStatus.PUBLISHED } } }
            : {}),
          orderBy: { displayOrder: 'asc' as const },
          include: {
            lesson: {
              select: {
                id: true,
                title: true,
                slug: true,
                status: true,
                difficulty: true,
                thumbnailUrl: true,
                description: true,
                topicId: true,
                topic: {
                  select: { id: true, name: true, slug: true, parentId: true },
                },
                lessonTags: { include: { tag: true } },
              },
            },
          },
        },
      },
    },
  };
}

export function resolveContentActor(actorOrUserId?: ContentActor | string): {
  actor?: ContentActor;
  createdBy: string | null;
} {
  if (typeof actorOrUserId === 'string') {
    return { createdBy: actorOrUserId };
  }
  return {
    actor: actorOrUserId,
    createdBy: actorOrUserId?.userId ?? null,
  };
}

export function assertCanManageOwnedRecord(
  createdBy: string | null,
  actor?: ContentActor,
  resourceLabel = 'nội dung này',
): void {
  if (!actor?.role || isSuperAdminActor(actor) || isReviewerActor(actor)) {
    return;
  }
  if (!actor.userId || createdBy !== actor.userId) {
    throw new ForbiddenException(
      `Bạn không có quyền thao tác trên ${resourceLabel} của tác giả khác.`,
    );
  }
}

export async function assertCanReferenceTrackAndPrerequisite(
  prisma: PrismaService,
  trackId: string | null | undefined,
  prerequisitePathId: string | null | undefined,
  actor?: ContentActor,
): Promise<void> {
  if (!actor?.role || isSuperAdminActor(actor) || isReviewerActor(actor)) {
    return;
  }
  if (trackId) {
    const track = await prisma.curriculumTrack.findUnique({
      where: { id: trackId },
      select: { id: true, createdBy: true },
    });
    if (!track) {
      throw new NotFoundException(
        `Mạch tiến trình với ID "${trackId}" không tồn tại`,
      );
    }
    assertCanManageOwnedRecord(track.createdBy, actor, 'mạch tiến trình');
  }
  if (prerequisitePathId) {
    const prereq = await prisma.learningPath.findUnique({
      where: { id: prerequisitePathId },
      select: { id: true, createdBy: true },
    });
    if (!prereq) {
      throw new NotFoundException(
        `Lộ trình tiên quyết với ID "${prerequisitePathId}" không tồn tại`,
      );
    }
    assertCanManageOwnedRecord(prereq.createdBy, actor, 'lộ trình tiên quyết');
  }
}

export async function findChapterWithOwner(
  prisma: PrismaService,
  chapterId: string,
  actor?: ContentActor,
) {
  const chapter = await prisma.chapter.findUnique({
    where: { id: chapterId },
    include: { learningPath: { select: { createdBy: true } } },
  });
  if (!chapter) {
    throw new NotFoundException(`Chương học ID "${chapterId}" không tồn tại`);
  }
  assertCanManageOwnedRecord(
    chapter.learningPath?.createdBy ?? null,
    actor,
    'chương học',
  );
  return chapter;
}

export async function publishParentTrackIfDraft(
  tx: Prisma.TransactionClient,
  trackId: string,
): Promise<void> {
  await tx.curriculumTrack.updateMany({
    where: { id: trackId, status: ContentStatus.DRAFT },
    data: { status: ContentStatus.PUBLISHED },
  });
}

export interface PublishablePathSnapshot {
  chapters: Array<{
    chapterLessons: Array<{
      lesson: { title: string; status: ContentStatus };
    }>;
  }>;
}

export function assertPathHasLessons(
  path: PublishablePathSnapshot,
  emptyMessage: string,
) {
  const allLessons = path.chapters.flatMap((ch) =>
    ch.chapterLessons.map((cl) => cl.lesson),
  );
  if (allLessons.length === 0) {
    throw new BadRequestException(emptyMessage);
  }
  return allLessons;
}

/**
 * Bulk Publish Gate: chỉ cho xuất bản lộ trình khi có ít nhất 1 bài học
 * và 100% bài học trong mọi chương đều đã ở trạng thái PUBLISHED.
 */
export function assertPathReadyToPublish(path: PublishablePathSnapshot): void {
  const allLessons = assertPathHasLessons(
    path,
    'Không thể xuất bản lộ trình chưa có bài học nào.',
  );
  const unpublished = allLessons.filter(
    (lesson) => lesson.status !== ContentStatus.PUBLISHED,
  );
  if (unpublished.length > 0) {
    const titles = unpublished
      .slice(0, 5)
      .map((l) => `"${l.title}" (${l.status})`)
      .join(', ');
    const suffix =
      unpublished.length > 5 ? ` và ${unpublished.length - 5} bài khác` : '';
    throw new BadRequestException(
      `Không thể xuất bản lộ trình vì còn ${unpublished.length} bài học chưa được duyệt xuất bản: ${titles}${suffix}.`,
    );
  }
}
