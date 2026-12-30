import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { ACCESS_MESSAGES } from '../../common/access/access.constant';
import {
  isReviewerActor,
  type ContentActor,
} from '../../common/access/content-ownership.policy';
import { PrismaService } from '../../common/services/prisma.service';
import { ReviewLearningPathDecision } from '../dto/create-learning-path.dto';
import {
  BatchTrackStagesStatusDto,
  BatchTrackTargetStatus,
  ReviewCurriculumTrackDto,
} from '../dto/curriculum-track.dto';
import {
  assertCanManageOwnedRecord,
  assertLessonsEligibleForBatchApprove,
  assertPathHasLessons,
  assertStageLessonsSubmittableForReview,
  buildLearningPathDetailInclude,
  collectOwnedDraftLessonIds,
  publishParentTrackIfDraft,
  type PublishablePathSnapshot,
} from './learning-path-query.helper';

export interface BatchSkippedStage {
  id: string;
  title: string;
  reason: string;
}

export interface BatchTrackStagesResult {
  trackId: string;
  trackTitle: string;
  targetStatus: BatchTrackTargetStatus;
  totalDraftStages: number;
  updatedCount: number;
  updatedIds: string[];
  skipped: BatchSkippedStage[];
  autoSubmittedLessonCount: number;
}

export interface ReviewTrackStagesResult {
  trackId: string;
  trackTitle: string;
  authorId: string | null;
  decision: ReviewLearningPathDecision;
  reviewedCount: number;
  publishedLessonCount: number;
  rejectionReason?: string;
}

function validateStageForReview(
  stage: PublishablePathSnapshot,
  actor?: ContentActor,
): string | null {
  try {
    assertPathHasLessons(stage, 'Chặng chưa có bài học nào.');
    assertStageLessonsSubmittableForReview(stage, actor);
    return null;
  } catch (err) {
    if (err instanceof BadRequestException) {
      return err.message;
    }
    throw err;
  }
}

const RESUBMITTABLE_STATUSES: ContentStatus[] = [
  ContentStatus.DRAFT,
  ContentStatus.REJECTED,
];

const REJECTABLE_TRACK_STATUSES: ContentStatus[] = [
  ContentStatus.PENDING_REVIEW,
  ContentStatus.DRAFT,
];

function formatSkippedStages(skipped: readonly BatchSkippedStage[]): string {
  const skippedSummary = skipped
    .slice(0, 5)
    .map((s) => `"${s.title}" (${s.reason})`)
    .join(', ');
  const extra =
    skipped.length > 5 ? ` và ${skipped.length - 5} chặng khác` : '';
  return `${skippedSummary}${extra}`;
}

async function persistBatchTrackTransition(
  prisma: PrismaService,
  trackId: string,
  eligibleIds: string[],
  draftLessonIds: string[],
  isInitialTrackSubmit: boolean,
  targetStatus: BatchTrackTargetStatus,
): Promise<void> {
  const isDirectPublish = targetStatus === BatchTrackTargetStatus.PUBLISHED;
  const nextStatus = isDirectPublish
    ? ContentStatus.PUBLISHED
    : ContentStatus.PENDING_REVIEW;
  const lessonData = isDirectPublish
    ? {
        status: ContentStatus.PUBLISHED,
        publishedAt: new Date(),
        rejectionReason: null,
      }
    : { status: ContentStatus.PENDING_REVIEW };

  await prisma.$transaction(async (tx) => {
    if (
      draftLessonIds.length > 0 &&
      typeof tx.lesson?.updateMany === 'function'
    ) {
      await tx.lesson.updateMany({
        where: { id: { in: draftLessonIds } },
        data: lessonData,
      });
    }
    await tx.learningPath.updateMany({
      where: { id: { in: eligibleIds } },
      data: { status: nextStatus, rejectionReason: null },
    });
    if (isDirectPublish) {
      await publishParentTrackIfDraft(tx, trackId);
    } else if (
      isInitialTrackSubmit &&
      typeof tx.curriculumTrack?.updateMany === 'function'
    ) {
      await tx.curriculumTrack.updateMany({
        where: { id: trackId, status: { in: RESUBMITTABLE_STATUSES } },
        data: { status: nextStatus, rejectionReason: null },
      });
    }
  });
}

async function approveTrackStages(
  prisma: PrismaService,
  track: { id: string; title: string },
  pendingStages: PublishablePathSnapshot[],
  pendingStageIds: string[],
  authorId: string | null,
  reviewerId?: string | null,
): Promise<ReviewTrackStagesResult> {
  const lessonIdSet = new Set<string>();
  for (const stage of pendingStages) {
    for (const lessonId of assertLessonsEligibleForBatchApprove(
      stage,
      reviewerId,
    )) {
      lessonIdSet.add(lessonId);
    }
  }
  const pendingLessonIds = Array.from(lessonIdSet);

  await prisma.$transaction(async (tx) => {
    if (
      pendingLessonIds.length > 0 &&
      typeof tx.lesson?.updateMany === 'function'
    ) {
      await tx.lesson.updateMany({
        where: { id: { in: pendingLessonIds } },
        data: { status: ContentStatus.PUBLISHED },
      });
    }
    await tx.learningPath.updateMany({
      where: { id: { in: pendingStageIds } },
      data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
    });
    await publishParentTrackIfDraft(tx, track.id);
  });

  return {
    trackId: track.id,
    trackTitle: track.title,
    authorId,
    decision: ReviewLearningPathDecision.APPROVE,
    reviewedCount: pendingStageIds.length,
    publishedLessonCount: pendingLessonIds.length,
  };
}

async function rejectTrackStages(
  prisma: PrismaService,
  track: { id: string; title: string; status: ContentStatus },
  pendingStageIds: string[],
  authorId: string | null,
  rawReason?: string,
): Promise<ReviewTrackStagesResult> {
  const trimmed = rawReason?.trim() ?? '';
  if (!trimmed) {
    throw new BadRequestException('Vui lòng nhập lý do từ chối.');
  }
  const shouldRejectTrack = REJECTABLE_TRACK_STATUSES.includes(track.status);
  await prisma.$transaction(async (tx) => {
    await tx.learningPath.updateMany({
      where: { id: { in: pendingStageIds } },
      data: { status: ContentStatus.REJECTED, rejectionReason: trimmed },
    });
    if (
      shouldRejectTrack &&
      typeof tx.curriculumTrack?.updateMany === 'function'
    ) {
      await tx.curriculumTrack.updateMany({
        where: { id: track.id, status: { in: REJECTABLE_TRACK_STATUSES } },
        data: { status: ContentStatus.REJECTED, rejectionReason: trimmed },
      });
    }
  });
  return {
    trackId: track.id,
    trackTitle: track.title,
    authorId,
    decision: ReviewLearningPathDecision.REJECT,
    reviewedCount: pendingStageIds.length,
    publishedLessonCount: 0,
    rejectionReason: trimmed,
  };
}

function classifyTrackStages<
  T extends PublishablePathSnapshot & { id: string; title: string },
>(
  draftStages: readonly T[],
  actor?: ContentActor,
): { eligibleStages: T[]; skipped: BatchSkippedStage[] } {
  const eligibleStages: T[] = [];
  const skipped: BatchSkippedStage[] = [];
  for (const stage of draftStages) {
    const reason = validateStageForReview(stage, actor);
    if (reason) {
      skipped.push({ id: stage.id, title: stage.title, reason });
    } else {
      eligibleStages.push(stage);
    }
  }
  return { eligibleStages, skipped };
}

export async function batchTransitionTrackStagesRecord(
  prisma: PrismaService,
  trackId: string,
  dto: BatchTrackStagesStatusDto,
  actor?: ContentActor,
): Promise<BatchTrackStagesResult> {
  const isDirectPublish = dto.targetStatus === BatchTrackTargetStatus.PUBLISHED;
  if (isDirectPublish && !isReviewerActor(actor)) {
    throw new ForbiddenException(ACCESS_MESSAGES.EDITOR_CANNOT_PUBLISH);
  }

  const track = await prisma.curriculumTrack.findUnique({
    where: { id: trackId },
    select: { id: true, title: true, status: true, createdBy: true },
  });
  if (!track) {
    throw new NotFoundException(
      `Mạch tiến trình với ID "${trackId}" không tồn tại`,
    );
  }

  assertCanManageOwnedRecord(track.createdBy, actor, 'mạch tiến trình');

  const draftStages = await prisma.learningPath.findMany({
    where: {
      trackId,
      status: { in: RESUBMITTABLE_STATUSES },
      ...(actor?.userId ? { createdBy: actor.userId } : {}),
    },
    orderBy: [{ stageOrder: 'asc' }, { displayOrder: 'asc' }],
    include: buildLearningPathDetailInclude(false),
  });

  if (draftStages.length === 0) {
    const actionLabel = isDirectPublish ? 'xuất bản' : 'gửi duyệt';
    throw new BadRequestException(
      `Mạch tiến trình này không có chặng bản nháp hoặc bị từ chối nào để ${actionLabel}.`,
    );
  }

  const { eligibleStages, skipped } = classifyTrackStages(draftStages, actor);
  const eligibleIds = eligibleStages.map((s) => s.id);
  const isInitialTrackSubmit = RESUBMITTABLE_STATUSES.includes(track.status);

  if ((isDirectPublish || isInitialTrackSubmit) && skipped.length > 0) {
    const actionLabel = isDirectPublish ? 'xuất bản' : 'gửi duyệt';
    throw new BadRequestException(
      `Không thể ${actionLabel} mạch "${track.title}" vì còn ${skipped.length} chặng chưa đủ điều kiện: ${formatSkippedStages(skipped)}. Hãy hoàn thiện hoặc xóa các chặng này trước khi ${actionLabel}.`,
    );
  }

  const draftLessonIds = collectOwnedDraftLessonIds(eligibleStages, actor);
  if (eligibleIds.length > 0) {
    await persistBatchTrackTransition(
      prisma,
      trackId,
      eligibleIds,
      draftLessonIds,
      isInitialTrackSubmit,
      dto.targetStatus,
    );
  }

  return {
    trackId,
    trackTitle: track.title,
    targetStatus: dto.targetStatus,
    totalDraftStages: draftStages.length,
    updatedCount: eligibleIds.length,
    updatedIds: eligibleIds,
    skipped,
    autoSubmittedLessonCount: draftLessonIds.length,
  };
}

export async function reviewTrackStagesRecord(
  prisma: PrismaService,
  trackId: string,
  dto: ReviewCurriculumTrackDto,
  actor?: ContentActor,
): Promise<ReviewTrackStagesResult> {
  const track = await prisma.curriculumTrack.findUnique({
    where: { id: trackId },
    select: { id: true, title: true, status: true, createdBy: true },
  });
  if (!track) {
    throw new NotFoundException(
      `Mạch tiến trình với ID "${trackId}" không tồn tại`,
    );
  }

  const pendingStages = await prisma.learningPath.findMany({
    where: { trackId, status: ContentStatus.PENDING_REVIEW },
    orderBy: [{ stageOrder: 'asc' }, { displayOrder: 'asc' }],
    include: buildLearningPathDetailInclude(false),
  });
  if (pendingStages.length === 0) {
    throw new BadRequestException(
      'Mạch tiến trình này không có chặng nào đang chờ duyệt.',
    );
  }

  const isSelfReview =
    Boolean(actor?.userId) &&
    ((track.createdBy && track.createdBy === actor?.userId) ||
      pendingStages.some((s) => s.createdBy && s.createdBy === actor?.userId));
  if (isSelfReview) {
    throw new ForbiddenException(
      'Không thể tự duyệt mạch tiến trình hoặc chặng học do chính mình tạo.',
    );
  }

  const pendingStageIds = pendingStages.map((s) => s.id);
  const authorId = track.createdBy ?? pendingStages[0]?.createdBy ?? null;

  if (dto.decision === ReviewLearningPathDecision.APPROVE) {
    return approveTrackStages(
      prisma,
      track,
      pendingStages,
      pendingStageIds,
      authorId,
      actor?.userId,
    );
  }

  if (dto.decision === ReviewLearningPathDecision.REJECT) {
    return rejectTrackStages(
      prisma,
      track,
      pendingStageIds,
      authorId,
      dto.reason,
    );
  }

  throw new BadRequestException('Quyết định duyệt không hợp lệ.');
}
