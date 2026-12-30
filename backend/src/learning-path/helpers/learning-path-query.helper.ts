import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ContentStatus, Prisma } from '@prisma/client';
import { ACCESS_MESSAGES } from '../../common/access/access.constant';
import {
  canArchiveOwnedContent,
  isArchiveStatusOnlyPatch,
  isReviewerActor,
  isSuperAdminActor,
  resolveOwnerRoleForArchive,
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
      rejectionReason: true,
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
                createdBy: true,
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
    _count: {
      select: { enrollments: true },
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

export interface ManageOwnedRecordOptions {
  currentStatus?: ContentStatus;
  dto?: unknown;
  allowSuperAdminDelete?: boolean;
  ownerRole?: string | null;
}

export function assertCanManageOwnedRecord(
  createdBy: string | null,
  actor?: ContentActor,
  resourceLabel = 'nội dung này',
  options?: ManageOwnedRecordOptions,
): void {
  if (!actor?.role) {
    return;
  }
  const isArchiveToggle =
    options?.currentStatus !== undefined &&
    isArchiveStatusOnlyPatch('PATCH', options.dto, options.currentStatus);
  if (isSuperAdminActor(actor)) {
    if (options?.allowSuperAdminDelete || isArchiveToggle) {
      return;
    }
    throw new ForbiddenException(ACCESS_MESSAGES.SUPERADMIN_NO_EDITORIAL_WRITE);
  }
  if (actor.userId && createdBy === actor.userId) {
    return;
  }
  if (isReviewerActor(actor) && isArchiveToggle) {
    if (canArchiveOwnedContent(actor, createdBy, options?.ownerRole)) {
      return;
    }
    throw new ForbiddenException(ACCESS_MESSAGES.ARCHIVE_HIERARCHY_FORBIDDEN);
  }
  throw new ForbiddenException(
    `Bạn không có quyền thao tác trên ${resourceLabel} của tác giả khác.`,
  );
}

export async function assertCanManageOwnedRecordAsync(
  prisma: PrismaService,
  createdBy: string | null,
  actor?: ContentActor,
  resourceLabel = 'nội dung này',
  options?: ManageOwnedRecordOptions,
): Promise<void> {
  if (!actor?.role) {
    return;
  }
  const isArchiveToggle =
    options?.currentStatus !== undefined &&
    isArchiveStatusOnlyPatch('PATCH', options.dto, options.currentStatus);
  const ownerRole =
    isArchiveToggle && isReviewerActor(actor) && createdBy !== actor.userId
      ? await resolveOwnerRoleForArchive(prisma, actor, createdBy)
      : options?.ownerRole;
  assertCanManageOwnedRecord(createdBy, actor, resourceLabel, {
    ...options,
    ownerRole,
  });
}

export async function assertCanReferenceTrackAndPrerequisite(
  prisma: PrismaService,
  trackId: string | null | undefined,
  prerequisitePathId: string | null | undefined,
  actor?: ContentActor,
): Promise<void> {
  if (!actor?.role) {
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
    where: {
      id: trackId,
      status: {
        in: [
          ContentStatus.DRAFT,
          ContentStatus.PENDING_REVIEW,
          ContentStatus.REJECTED,
        ],
      },
    },
    data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
  });
}

export interface PublishableLessonSnapshot {
  id?: string;
  title: string;
  status: ContentStatus;
  createdBy?: string | null;
}

export interface PublishablePathSnapshot {
  chapters: Array<{
    chapterLessons: Array<{
      lesson: PublishableLessonSnapshot;
    }>;
  }>;
}

export function collectStageLessons(
  path: PublishablePathSnapshot,
): PublishableLessonSnapshot[] {
  return path.chapters.flatMap((ch) =>
    ch.chapterLessons.map((cl) => cl.lesson),
  );
}

export function collectOwnedDraftLessonIds(
  stages: readonly PublishablePathSnapshot[],
  actor?: ContentActor,
): string[] {
  const seen = new Set<string>();
  for (const stage of stages) {
    for (const lesson of collectStageLessons(stage)) {
      const isResubmittable =
        lesson.status === ContentStatus.DRAFT ||
        lesson.status === ContentStatus.REJECTED;
      if (!lesson.id || !isResubmittable) continue;
      if (actor?.userId && lesson.createdBy !== actor.userId) continue;
      seen.add(lesson.id);
    }
  }
  return Array.from(seen);
}

/**
 * Chặn gửi duyệt chặng/lộ trình khi còn bài học không thể tự kéo sang PENDING_REVIEW:
 * chỉ chấp nhận PUBLISHED, PENDING_REVIEW, hoặc DRAFT/REJECTED do chính tác giả sở hữu.
 */
export function assertStageLessonsSubmittableForReview(
  path: PublishablePathSnapshot,
  actor?: ContentActor,
): void {
  const allLessons = assertPathHasLessons(
    path,
    'Lộ trình cần có ít nhất 1 bài học trước khi gửi duyệt.',
  );
  const blocked = allLessons.filter((lesson) => {
    if (
      lesson.status === ContentStatus.PUBLISHED ||
      lesson.status === ContentStatus.PENDING_REVIEW
    ) {
      return false;
    }
    const isResubmittable =
      lesson.status === ContentStatus.DRAFT ||
      lesson.status === ContentStatus.REJECTED;
    if (isResubmittable) {
      return Boolean(actor?.userId && lesson.createdBy !== actor.userId);
    }
    return true;
  });

  if (blocked.length > 0) {
    const titles = blocked
      .slice(0, 5)
      .map((l) => `"${l.title}" (${l.status})`)
      .join(', ');
    const suffix =
      blocked.length > 5 ? ` và ${blocked.length - 5} bài khác` : '';
    throw new BadRequestException(
      `Không thể gửi duyệt vì còn ${blocked.length} bài học không thuộc quyền gửi duyệt hoặc đang lưu trữ: ${titles}${suffix}.`,
    );
  }
}

export function assertPathHasLessons(
  path: PublishablePathSnapshot,
  emptyMessage: string,
) {
  const allLessons = collectStageLessons(path);
  if (allLessons.length === 0) {
    throw new BadRequestException(emptyMessage);
  }
  return allLessons;
}

/**
 * Kiểm tra bài học khi duyệt theo lô: chấp nhận PUBLISHED hoặc PENDING_REVIEW (kèm 4-Eyes),
 * chặn DRAFT/REJECTED/ARCHIVED. Trả về danh sách ID bài PENDING_REVIEW để xuất bản cùng transaction.
 */
export function assertLessonsEligibleForBatchApprove(
  path: PublishablePathSnapshot,
  reviewerId?: string | null,
): string[] {
  const allLessons = assertPathHasLessons(
    path,
    'Không thể xuất bản lộ trình chưa có bài học nào.',
  );
  const blocking = allLessons.filter(
    (lesson) =>
      lesson.status !== ContentStatus.PUBLISHED &&
      lesson.status !== ContentStatus.PENDING_REVIEW,
  );
  if (blocking.length > 0) {
    const titles = blocking
      .slice(0, 5)
      .map((l) => `"${l.title}" (${l.status})`)
      .join(', ');
    const suffix =
      blocking.length > 5 ? ` và ${blocking.length - 5} bài khác` : '';
    throw new BadRequestException(
      `Không thể duyệt lộ trình vì còn ${blocking.length} bài học chưa gửi duyệt: ${titles}${suffix}.`,
    );
  }

  const pendingIds = new Set<string>();
  for (const lesson of allLessons) {
    if (lesson.status !== ContentStatus.PENDING_REVIEW) continue;
    if (reviewerId && lesson.createdBy && lesson.createdBy === reviewerId) {
      throw new ForbiddenException(
        `Không thể tự duyệt bài học "${lesson.title}" do chính mình biên soạn trong lộ trình này.`,
      );
    }
    if (lesson.id) pendingIds.add(lesson.id);
  }
  return Array.from(pendingIds);
}
