import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContentStatus, UserRole } from '@prisma/client';
import { ACCESS_MESSAGES } from '../common/access/access.constant';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewDecision,
  ReviewedContentKind,
  type ContentArchiveChangedPayload,
} from '../common/constants/content-review-events.constant';
import {
  buildManagedContentVisibilityWhere,
  isReviewerActor,
  isSuperAdminActor,
  type ContentActor,
} from '../common/access/content-ownership.policy';
import { PrismaService } from '../common/services/prisma.service';
import { SlugService } from '../common/services/slug.service';
import { PathPrerequisitePolicy } from './policies/path-prerequisite.policy';
import {
  CreateLearningPathDto,
  ReviewLearningPathDecision,
  ReviewLearningPathDto,
  UpdateLearningPathDto,
} from './dto/create-learning-path.dto';
import {
  BatchTrackStagesStatusDto,
  BatchTrackTargetStatus,
  CreateCurriculumTrackDto,
  ReviewCurriculumTrackDto,
  UpdateCurriculumTrackDto,
} from './dto/curriculum-track.dto';
import { CreateChapterDto, UpdateChapterDto } from './dto/create-chapter.dto';
import {
  ChapterQuizItemInputDto,
  ReorderChapterLessonsDto,
} from './dto/chapter-lesson-action.dto';
import {
  LEARNING_PATH_BASIC_INCLUDE,
  assertCanManageOwnedRecord,
  assertCanManageOwnedRecordAsync,
  assertCanReferenceTrackAndPrerequisite,
  assertLessonsEligibleForBatchApprove,
  assertPathHasLessons,
  assertStageLessonsSubmittableForReview,
  buildLearningPathDetailInclude,
  collectOwnedDraftLessonIds,
  publishParentTrackIfDraft,
  resolveContentActor,
  type PublishablePathSnapshot,
} from './helpers/learning-path-query.helper';
import {
  addLessonsToChapterRecord,
  createChapterRecord,
  deleteChapterRecord,
  removeLessonFromChapterRecord,
  reorderChapterLessonsRecord,
  setChapterQuizzesRecord,
  updateChapterRecord,
} from './helpers/learning-path-chapter.helper';
import {
  batchTransitionTrackStagesRecord,
  reviewTrackStagesRecord,
} from './helpers/learning-path-track-batch.helper';

@Injectable()
export class LearningPathService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slugService: SlugService,
    private readonly prerequisitePolicy: PathPrerequisitePolicy,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  // ==========================================
  // 0. CURRICULUM TRACK (MẠCH TIẾN TRÌNH)
  // ==========================================

  async findAllTracks(actor?: ContentActor) {
    let where:
      | {
          OR: Array<
            | { status: ContentStatus }
            | { status: { not: ContentStatus } }
            | { createdBy: string }
          >;
        }
      | undefined;
    if (actor && !isSuperAdminActor(actor) && actor.userId) {
      where = isReviewerActor(actor)
        ? {
            OR: [
              { status: { not: ContentStatus.DRAFT } },
              { createdBy: actor.userId },
            ],
          }
        : {
            OR: [
              { status: ContentStatus.PUBLISHED },
              { createdBy: actor.userId },
            ],
          };
    }
    return this.prisma.curriculumTrack.findMany({
      ...(where ? { where } : {}),
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        paths: {
          orderBy: [{ stageOrder: 'asc' }, { displayOrder: 'asc' }],
          select: {
            id: true,
            title: true,
            slug: true,
            status: true,
            stageOrder: true,
            prerequisitePathId: true,
            stageExamQuizId: true,
            stageExamPassScore: true,
            createdBy: true,
          },
        },
      },
    });
  }

  async createTrack(
    dto: CreateCurriculumTrackDto,
    actorOrUserId?: ContentActor | string,
  ) {
    const { createdBy } = resolveContentActor(actorOrUserId);
    const slug = await this.slugService.generateUnique(
      dto.title,
      async (candidate) =>
        (await this.prisma.curriculumTrack.count({
          where: { slug: candidate },
        })) > 0,
    );

    return this.prisma.curriculumTrack.create({
      data: {
        title: dto.title.trim(),
        slug,
        description: dto.description?.trim(),
        coverImageUrl: dto.coverImageUrl,
        displayOrder: dto.displayOrder ?? 0,
        status: dto.status,
        createdBy,
      },
    });
  }

  async updateTrack(
    id: string,
    dto: UpdateCurriculumTrackDto,
    actor?: ContentActor,
  ) {
    const existing = await this.prisma.curriculumTrack.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(
        `Mạch tiến trình với ID "${id}" không tồn tại`,
      );
    }
    await assertCanManageOwnedRecordAsync(
      this.prisma,
      existing.createdBy,
      actor,
      'mạch tiến trình',
      {
        currentStatus: existing.status,
        dto,
      },
    );

    const isArchiving =
      existing.status === ContentStatus.PUBLISHED &&
      dto.status === ContentStatus.ARCHIVED;
    const isUnarchiving =
      existing.status === ContentStatus.ARCHIVED &&
      dto.status === ContentStatus.PUBLISHED;

    const emitArchiveChanged = (title: string) => {
      if (!isArchiving && !isUnarchiving) return;
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED, {
        kind: ReviewedContentKind.CURRICULUM_TRACK,
        archived: isArchiving,
        contentId: id,
        title,
        authorId: existing.createdBy,
        actorId: actor?.userId ?? null,
        reason: dto.archiveReason?.trim() || null,
        linkUrl: '/authors?type=LEARNING_PATH',
      } satisfies ContentArchiveChangedPayload);
    };

    const trackUpdateData = {
      title: dto.title ? dto.title.trim() : undefined,
      description:
        dto.description !== undefined ? dto.description?.trim() : undefined,
      coverImageUrl: dto.coverImageUrl,
      displayOrder: dto.displayOrder,
      status: dto.status,
      // Tái sử dụng cột rejectionReason để lưu lý do lưu trữ (0 migration).
      ...(isArchiving
        ? { rejectionReason: dto.archiveReason?.trim() || null }
        : isUnarchiving
          ? { rejectionReason: null }
          : {}),
    };

    if (dto.status === ContentStatus.ARCHIVED) {
      const updated = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.curriculumTrack.update({
          where: { id },
          data: trackUpdateData,
        });
        if (typeof tx.learningPath?.updateMany === 'function') {
          await tx.learningPath.updateMany({
            where: { trackId: id, status: ContentStatus.PUBLISHED },
            data: { status: ContentStatus.ARCHIVED },
          });
        }
        return saved;
      });
      emitArchiveChanged(updated?.title ?? existing.title);
      return updated;
    }

    if (isUnarchiving) {
      const updated = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.curriculumTrack.update({
          where: { id },
          data: trackUpdateData,
        });
        if (typeof tx.learningPath?.updateMany === 'function') {
          await tx.learningPath.updateMany({
            where: { trackId: id, status: ContentStatus.ARCHIVED },
            data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
          });
        }
        return saved;
      });
      emitArchiveChanged(updated?.title ?? existing.title);
      return updated;
    }

    return this.prisma.curriculumTrack.update({
      where: { id },
      data: trackUpdateData,
    });
  }

  async deleteTrack(id: string, actor?: ContentActor) {
    const existing = await this.prisma.curriculumTrack.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(
        `Mạch tiến trình với ID "${id}" không tồn tại`,
      );
    }
    assertCanManageOwnedRecord(existing.createdBy, actor, 'mạch tiến trình');
    const stages = await this.loadTrackStagesForDelete(id);
    this.assertTrackStagesDeletable(existing.status, stages, actor);

    await this.prisma.$transaction(async (tx) => {
      if (stages.length > 0) {
        await tx.learningPath.deleteMany({ where: { trackId: id } });
      }
      await tx.curriculumTrack.delete({ where: { id } });
    });

    return {
      success: true,
      deletedStageCount: stages.length,
      message:
        stages.length > 0
          ? `Đã xóa mạch tiến trình ID "${id}" cùng ${stages.length} chặng học`
          : `Đã xóa mạch tiến trình ID "${id}"`,
    };
  }

  private async loadTrackStagesForDelete(trackId: string) {
    if (typeof this.prisma.learningPath?.findMany !== 'function') {
      return [];
    }
    return (
      (await this.prisma.learningPath.findMany({
        where: { trackId },
        select: {
          id: true,
          status: true,
          createdBy: true,
          _count: { select: { enrollments: true } },
        },
      })) ?? []
    );
  }

  private assertTrackStagesDeletable(
    trackStatus: ContentStatus,
    stages: Array<{
      id: string;
      status: ContentStatus;
      createdBy: string | null;
      _count?: { enrollments?: number };
    }>,
    actor?: ContentActor,
  ): void {
    const hasPublished =
      trackStatus === ContentStatus.PUBLISHED ||
      stages.some((stage) => stage.status === ContentStatus.PUBLISHED);
    if (hasPublished && actor?.role === UserRole.MODERATOR) {
      throw new ForbiddenException(
        'Biên tập viên không thể xóa mạch tiến trình đã xuất bản.',
      );
    }

    const totalEnrollments = stages.reduce(
      (sum, stage) => sum + (stage._count?.enrollments ?? 0),
      0,
    );
    if (totalEnrollments > 0) {
      throw new ConflictException(
        'Không thể xóa mạch tiến trình đã có học viên đăng ký. Hãy giữ ở trạng thái Lưu trữ.',
      );
    }

    if (!isSuperAdminActor(actor)) {
      const hasForeignStage = stages.some(
        (stage) =>
          Boolean(stage.createdBy) &&
          Boolean(actor?.userId) &&
          stage.createdBy !== actor?.userId,
      );
      if (hasForeignStage) {
        throw new ForbiddenException(
          'Không thể xóa mạch tiến trình có chặng học thuộc tác giả khác.',
        );
      }
    }
  }

  async batchTransitionTrackStages(
    id: string,
    dto: BatchTrackStagesStatusDto,
    actor?: ContentActor,
  ) {
    const result = await batchTransitionTrackStagesRecord(
      this.prisma,
      id,
      dto,
      actor,
    );
    if (
      dto.targetStatus === BatchTrackTargetStatus.PENDING_REVIEW &&
      result.updatedCount > 0
    ) {
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.SUBMITTED, {
        kind: ReviewedContentKind.CURRICULUM_TRACK,
        contentId: id,
        title: result.trackTitle,
        authorId: actor?.userId ?? null,
        linkUrl: '/review?tab=LEARNING_PATH',
        detail: `${result.updatedCount} chặng`,
      });
    }
    return result;
  }

  async reviewTrack(
    id: string,
    dto: ReviewCurriculumTrackDto,
    actor?: ContentActor,
  ) {
    const result = await reviewTrackStagesRecord(this.prisma, id, dto, actor);
    this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, {
      kind: ReviewedContentKind.CURRICULUM_TRACK,
      decision:
        dto.decision === ReviewLearningPathDecision.APPROVE
          ? ReviewDecision.APPROVED
          : ReviewDecision.REJECTED,
      contentId: id,
      title: result.trackTitle,
      authorId: result.authorId,
      reviewerId: actor?.userId ?? null,
      reason: result.rejectionReason ?? null,
      linkUrl: '/curriculum',
    });
    return result;
  }

  // ==========================================
  // 1. LEARNING PATH (LỘ TRÌNH HỌC)
  // ==========================================

  private buildPublicPathsWhere(userId?: string | null) {
    const publishedCondition = {
      status: ContentStatus.PUBLISHED,
      OR: [{ trackId: null }, { track: { status: ContentStatus.PUBLISHED } }],
    };
    if (!userId) {
      return publishedCondition;
    }
    const readableStatuses = [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED];
    return {
      OR: [
        publishedCondition,
        {
          status: { in: readableStatuses },
          OR: [
            { trackId: null },
            { track: { status: { in: readableStatuses } } },
          ],
          enrollments: { some: { userId } },
        },
      ],
    };
  }

  private async canReadPathPublicly(
    pathId: string,
    path: {
      status: ContentStatus;
      trackId?: string | null;
      track?: { status: ContentStatus } | null;
    },
    actor?: ContentActor,
  ): Promise<boolean> {
    const isPathPublished = path.status === ContentStatus.PUBLISHED;
    const isTrackPublished =
      !path.trackId || path.track?.status === ContentStatus.PUBLISHED;
    if (isPathPublished && isTrackPublished) {
      return true;
    }

    const isPathArchivedOrPublished =
      isPathPublished || path.status === ContentStatus.ARCHIVED;
    const isTrackArchivedOrPublished =
      isTrackPublished || path.track?.status === ContentStatus.ARCHIVED;
    if (
      !isPathArchivedOrPublished ||
      !isTrackArchivedOrPublished ||
      !actor?.userId ||
      typeof this.prisma.learningPathEnrollment?.findUnique !== 'function'
    ) {
      return false;
    }

    const enrollment = await this.prisma.learningPathEnrollment.findUnique({
      where: {
        userId_learningPathId: {
          userId: actor.userId,
          learningPathId: pathId,
        },
      },
      select: { id: true },
    });
    return Boolean(enrollment);
  }

  async findAllPaths(options?: {
    publishedOnly?: boolean;
    actor?: ContentActor;
  }) {
    const publishedOnly = Boolean(options?.publishedOnly);
    const where = publishedOnly
      ? this.buildPublicPathsWhere(options?.actor?.userId)
      : buildManagedContentVisibilityWhere(options?.actor);
    return this.prisma.learningPath.findMany({
      ...(where ? { where } : {}),
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      include: buildLearningPathDetailInclude(publishedOnly),
    });
  }

  async findPathById(
    id: string,
    options?: { publishedOnly?: boolean; actor?: ContentActor },
  ) {
    const publishedOnly = Boolean(options?.publishedOnly);
    const path = await this.prisma.learningPath.findUnique({
      where: { id },
      include: buildLearningPathDetailInclude(publishedOnly),
    });

    if (
      !path ||
      (publishedOnly &&
        !(await this.canReadPathPublicly(id, path, options?.actor)))
    ) {
      throw new NotFoundException(`Lộ trình học với ID "${id}" không tồn tại`);
    }

    return path;
  }

  async createPath(
    dto: CreateLearningPathDto,
    actorOrUserId?: ContentActor | string,
  ) {
    if (dto.status === ContentStatus.PUBLISHED) {
      throw new BadRequestException(
        'Lộ trình mới tạo chưa có bài học đã xuất bản — hãy lưu bản nháp, gắn đầy đủ bài học đã duyệt rồi mới xuất bản.',
      );
    }

    const { actor, createdBy } = resolveContentActor(actorOrUserId);
    await assertCanReferenceTrackAndPrerequisite(
      this.prisma,
      dto.trackId,
      dto.prerequisitePathId,
      actor,
    );

    const slug = await this.slugService.generateUnique(
      dto.title,
      async (candidate) =>
        (await this.prisma.learningPath.count({ where: { slug: candidate } })) >
        0,
    );

    const data = {
      title: dto.title.trim(),
      slug,
      description: dto.description?.trim(),
      coverImageUrl: dto.coverImageUrl,
      pathType: dto.pathType,
      isSequential: dto.isSequential ?? false,
      displayOrder: dto.displayOrder ?? 0,
      status: dto.status,
      trackId: dto.trackId ?? null,
      stageOrder: dto.stageOrder ?? 0,
      prerequisitePathId: dto.prerequisitePathId ?? null,
      stageExamQuizId: dto.stageExamQuizId ?? null,
      stageExamPassScore: dto.stageExamPassScore ?? null,
      createdBy,
    };

    if (!dto.prerequisitePathId) {
      return this.prisma.learningPath.create({
        data,
        include: LEARNING_PATH_BASIC_INCLUDE,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      await this.prerequisitePolicy.acquirePrerequisiteDagLock(tx);
      await this.prerequisitePolicy.assertNoCircularDependency(
        'new-path',
        dto.prerequisitePathId,
        tx,
      );
      return tx.learningPath.create({
        data,
        include: LEARNING_PATH_BASIC_INCLUDE,
      });
    });
  }

  private resolvePathStatusLessons(
    existing: PublishablePathSnapshot & {
      status: ContentStatus;
      trackId?: string | null;
      track?: { status: ContentStatus } | null;
    },
    nextStatus: ContentStatus | undefined,
    actor?: ContentActor,
  ): {
    isSubmittingForReview: boolean;
    isPublishingDirectly: boolean;
    ownedLessonIds: string[];
  } {
    const isUnarchiving =
      existing.status === ContentStatus.ARCHIVED &&
      nextStatus === ContentStatus.PUBLISHED;
    if (isUnarchiving) {
      return {
        isSubmittingForReview: false,
        isPublishingDirectly: false,
        ownedLessonIds: [],
      };
    }

    const isSubmittingForReview =
      nextStatus === ContentStatus.PENDING_REVIEW &&
      existing.status !== ContentStatus.PENDING_REVIEW;
    const isTransitioningToPublished =
      nextStatus === ContentStatus.PUBLISHED &&
      existing.status !== ContentStatus.PUBLISHED;

    if (isTransitioningToPublished && !isReviewerActor(actor)) {
      throw new ForbiddenException(
        ACCESS_MESSAGES.EDITORIAL_PUBLISH_VIA_REVIEW,
      );
    }
    if (!isSubmittingForReview && !isTransitioningToPublished) {
      return {
        isSubmittingForReview: false,
        isPublishingDirectly: false,
        ownedLessonIds: [],
      };
    }

    const actionLabel = isTransitioningToPublished ? 'xuất bản' : 'gửi duyệt';
    if (
      existing.trackId &&
      existing.track?.status !== ContentStatus.PUBLISHED
    ) {
      throw new BadRequestException(
        `Mạch tiến trình chứa chặng này chưa xuất bản — hãy dùng nút "${isTransitioningToPublished ? 'Xuất bản' : 'Gửi duyệt'}" ở cấp mạch để ${actionLabel} đồng bộ nguyên mạch.`,
      );
    }
    assertPathHasLessons(
      existing,
      `Lộ trình cần có ít nhất 1 bài học trước khi ${actionLabel}.`,
    );
    assertStageLessonsSubmittableForReview(existing, actor);
    return {
      isSubmittingForReview,
      isPublishingDirectly: isTransitioningToPublished,
      ownedLessonIds: collectOwnedDraftLessonIds([existing], actor),
    };
  }

  async updatePath(
    id: string,
    dto: UpdateLearningPathDto,
    actor?: ContentActor,
  ) {
    const existing = await this.findPathById(id);
    await assertCanManageOwnedRecordAsync(
      this.prisma,
      existing.createdBy,
      actor,
      'lộ trình học',
      {
        currentStatus: existing.status,
        dto,
      },
    );
    await assertCanReferenceTrackAndPrerequisite(
      this.prisma,
      dto.trackId,
      dto.prerequisitePathId,
      actor,
    );

    const { isSubmittingForReview, isPublishingDirectly, ownedLessonIds } =
      this.resolvePathStatusLessons(existing, dto.status, actor);

    const isArchiving =
      existing.status === ContentStatus.PUBLISHED &&
      dto.status === ContentStatus.ARCHIVED;
    const isUnarchiving =
      existing.status === ContentStatus.ARCHIVED &&
      dto.status === ContentStatus.PUBLISHED;

    if (
      dto.status === ContentStatus.ARCHIVED &&
      existing.status !== ContentStatus.ARCHIVED
    ) {
      await this.assertNoPublishedSuccessorsBeforeArchive(id);
    }

    if (isUnarchiving && existing.prerequisitePathId) {
      await this.assertPrerequisiteNotArchivedBeforeUnarchive(
        existing.prerequisitePathId,
      );
    }

    const shouldUnarchiveParentTrack =
      isUnarchiving &&
      Boolean(existing.trackId) &&
      existing.track?.status === ContentStatus.ARCHIVED;

    const data = {
      title: dto.title ? dto.title.trim() : undefined,
      description:
        dto.description !== undefined ? dto.description?.trim() : undefined,
      coverImageUrl: dto.coverImageUrl,
      pathType: dto.pathType,
      isSequential: dto.isSequential,
      displayOrder: dto.displayOrder,
      status: dto.status,
      ...(isArchiving
        ? { rejectionReason: dto.archiveReason?.trim() || null }
        : isSubmittingForReview || isPublishingDirectly || isUnarchiving
          ? { rejectionReason: null }
          : {}),
      trackId: dto.trackId,
      stageOrder: dto.stageOrder,
      prerequisitePathId: dto.prerequisitePathId,
      stageExamQuizId: dto.stageExamQuizId,
      stageExamPassScore: dto.stageExamPassScore,
    };

    const emitSubmitted = (title: string) => {
      if (!isSubmittingForReview) return;
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.SUBMITTED, {
        kind: ReviewedContentKind.LEARNING_PATH,
        contentId: id,
        title,
        authorId: existing.createdBy ?? actor?.userId ?? null,
        linkUrl: '/review?tab=LEARNING_PATH',
      });
    };

    const emitArchiveChanged = (title: string) => {
      if (!isArchiving && !isUnarchiving) return;
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED, {
        kind: ReviewedContentKind.LEARNING_PATH,
        archived: isArchiving,
        contentId: id,
        title,
        authorId: existing.createdBy,
        actorId: actor?.userId ?? null,
        reason: dto.archiveReason?.trim() || null,
        linkUrl: '/authors?type=LEARNING_PATH',
      } satisfies ContentArchiveChangedPayload);
    };

    if (
      dto.prerequisitePathId === undefined &&
      ownedLessonIds.length === 0 &&
      !shouldUnarchiveParentTrack
    ) {
      const updated = await this.prisma.learningPath.update({
        where: { id },
        data,
        include: LEARNING_PATH_BASIC_INCLUDE,
      });
      emitSubmitted(updated.title ?? existing.title);
      emitArchiveChanged(updated.title ?? existing.title);
      return updated;
    }

    const lessonUpdateData = isPublishingDirectly
      ? {
          status: ContentStatus.PUBLISHED,
          publishedAt: new Date(),
          rejectionReason: null,
        }
      : { status: ContentStatus.PENDING_REVIEW };

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.prerequisitePathId !== undefined) {
        await this.prerequisitePolicy.acquirePrerequisiteDagLock(tx);
        await this.prerequisitePolicy.assertNoCircularDependency(
          id,
          dto.prerequisitePathId,
          tx,
        );
      }
      if (
        ownedLessonIds.length > 0 &&
        typeof tx.lesson?.updateMany === 'function'
      ) {
        await tx.lesson.updateMany({
          where: { id: { in: ownedLessonIds } },
          data: lessonUpdateData,
        });
      }
      if (
        shouldUnarchiveParentTrack &&
        existing.trackId &&
        typeof tx.curriculumTrack?.updateMany === 'function'
      ) {
        await tx.curriculumTrack.updateMany({
          where: { id: existing.trackId, status: ContentStatus.ARCHIVED },
          data: { status: ContentStatus.PUBLISHED },
        });
      }
      return tx.learningPath.update({
        where: { id },
        data,
        include: LEARNING_PATH_BASIC_INCLUDE,
      });
    });
    emitSubmitted(updated.title ?? existing.title);
    emitArchiveChanged(updated.title ?? existing.title);
    return updated;
  }

  private async assertPrerequisiteNotArchivedBeforeUnarchive(
    prerequisitePathId: string,
  ): Promise<void> {
    if (typeof this.prisma.learningPath?.findUnique !== 'function') return;
    const prereq = await this.prisma.learningPath.findUnique({
      where: { id: prerequisitePathId },
      select: { id: true, title: true, status: true },
    });
    if (prereq?.status === ContentStatus.ARCHIVED) {
      throw new ConflictException(
        `Không thể xuất bản lại chặng này vì chặng tiên quyết "${prereq.title}" đang ở trạng thái Lưu trữ. Hãy xuất bản lại chặng tiên quyết trước hoặc xuất bản lại toàn bộ mạch tiến trình.`,
      );
    }
  }

  private async assertNoPublishedSuccessorsBeforeArchive(
    id: string,
  ): Promise<void> {
    if (typeof this.prisma.learningPath?.findMany !== 'function') return;
    const publishedSuccessors =
      (await this.prisma.learningPath.findMany({
        where: { prerequisitePathId: id, status: ContentStatus.PUBLISHED },
        select: { id: true, title: true },
      })) ?? [];
    if (!publishedSuccessors.length) return;
    const titles = publishedSuccessors
      .slice(0, 5)
      .map((s) => `"${s.title}"`)
      .join(', ');
    const suffix =
      publishedSuccessors.length > 5
        ? ` và ${publishedSuccessors.length - 5} chặng khác`
        : '';
    throw new ConflictException(
      `Không thể lưu trữ chặng này vì đang là điều kiện tiên quyết của ${publishedSuccessors.length} chặng đang xuất bản (${titles}${suffix}). Hãy gỡ liên kết tiên quyết hoặc lưu trữ nguyên mạch.`,
    );
  }

  async reviewPath(
    id: string,
    dto: ReviewLearningPathDto,
    actor?: ContentActor,
  ) {
    const existing = await this.findPathById(id);
    if (existing.status !== ContentStatus.PENDING_REVIEW) {
      throw new BadRequestException(
        'Lộ trình học này không ở trạng thái chờ duyệt.',
      );
    }

    if (
      actor?.userId &&
      existing.createdBy &&
      existing.createdBy === actor.userId
    ) {
      throw new ForbiddenException(
        'Không thể tự duyệt lộ trình học do chính mình tạo.',
      );
    }

    if (dto.decision === ReviewLearningPathDecision.APPROVE) {
      const pendingLessonIds = assertLessonsEligibleForBatchApprove(
        existing,
        actor?.userId,
      );
      await this.prisma.$transaction(async (tx) => {
        if (
          pendingLessonIds.length > 0 &&
          typeof tx.lesson?.updateMany === 'function'
        ) {
          await tx.lesson.updateMany({
            where: { id: { in: pendingLessonIds } },
            data: { status: ContentStatus.PUBLISHED },
          });
        }
        await tx.learningPath.update({
          where: { id },
          data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
        });
        if (existing.trackId) {
          await publishParentTrackIfDraft(tx, existing.trackId);
        }
      });
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, {
        kind: ReviewedContentKind.LEARNING_PATH,
        decision: ReviewDecision.APPROVED,
        contentId: id,
        title: existing.title,
        authorId: existing.createdBy,
        reviewerId: actor?.userId ?? null,
        linkUrl: `/curriculum?pathId=${id}`,
      });
      return this.findPathById(id);
    }

    if (dto.decision === ReviewLearningPathDecision.REJECT) {
      const trimmed = dto.reason?.trim() ?? '';
      if (!trimmed) {
        throw new BadRequestException('Vui lòng nhập lý do từ chối.');
      }
      const updated = await this.prisma.learningPath.update({
        where: { id },
        data: { status: ContentStatus.REJECTED, rejectionReason: trimmed },
      });
      this.eventEmitter?.emit(CONTENT_REVIEW_EVENTS.REVIEWED, {
        kind: ReviewedContentKind.LEARNING_PATH,
        decision: ReviewDecision.REJECTED,
        contentId: id,
        title: existing.title,
        authorId: existing.createdBy,
        reviewerId: actor?.userId ?? null,
        reason: trimmed,
        linkUrl: `/curriculum?pathId=${id}`,
      });
      return { ...updated, rejectionReason: trimmed };
    }

    throw new BadRequestException('Quyết định duyệt không hợp lệ.');
  }

  async deletePath(id: string, actor?: ContentActor) {
    const existing = await this.findPathById(id);
    assertCanManageOwnedRecord(existing.createdBy, actor, 'lộ trình học');
    if (
      existing.status === ContentStatus.PUBLISHED &&
      actor?.role === UserRole.MODERATOR
    ) {
      throw new ForbiddenException(
        'Biên tập viên không thể xóa lộ trình đã xuất bản.',
      );
    }
    const countFromInclude = (existing as { _count?: { enrollments?: number } })
      ._count?.enrollments;
    const enrollmentCount =
      typeof countFromInclude === 'number'
        ? countFromInclude
        : typeof this.prisma.learningPathEnrollment?.count === 'function'
          ? await this.prisma.learningPathEnrollment.count({
              where: { learningPathId: id },
            })
          : 0;
    if (enrollmentCount > 0) {
      throw new ConflictException(
        'Không thể xóa lộ trình đã có học viên đăng ký. Hãy giữ ở trạng thái Lưu trữ.',
      );
    }
    await this.prisma.learningPath.delete({ where: { id } });
    return { success: true, message: `Đã xóa lộ trình học ID "${id}"` };
  }

  // ==========================================
  // 2. CHAPTER (CHƯƠNG HỌC)
  // ==========================================

  createChapter(dto: CreateChapterDto, actor?: ContentActor) {
    return createChapterRecord(this.prisma, this.slugService, dto, actor);
  }

  updateChapter(id: string, dto: UpdateChapterDto, actor?: ContentActor) {
    return updateChapterRecord(this.prisma, id, dto, actor);
  }

  deleteChapter(id: string, actor?: ContentActor) {
    return deleteChapterRecord(this.prisma, id, actor);
  }

  // ==========================================
  // 3. CHAPTER LESSONS (GOM BÀI TỪ THƯ VIỆN & KÉO THẢ THỨ TỰ)
  // ==========================================

  addLessonsToChapter(
    chapterId: string,
    lessonIds: string[],
    actor?: ContentActor,
  ) {
    return addLessonsToChapterRecord(this.prisma, chapterId, lessonIds, actor);
  }

  removeLessonFromChapter(
    chapterId: string,
    lessonId: string,
    actor?: ContentActor,
  ) {
    return removeLessonFromChapterRecord(
      this.prisma,
      chapterId,
      lessonId,
      actor,
    );
  }

  reorderChapterLessons(
    chapterId: string,
    dto: ReorderChapterLessonsDto,
    actor?: ContentActor,
  ) {
    return reorderChapterLessonsRecord(this.prisma, chapterId, dto, actor);
  }

  // ==========================================
  // 4. CHAPTER QUIZZES (ĐỀ KIỂM TRA CHƯƠNG 0..N)
  // ==========================================

  setChapterQuizzes(
    chapterId: string,
    items: ChapterQuizItemInputDto[],
    actor?: ContentActor,
  ) {
    return setChapterQuizzesRecord(this.prisma, chapterId, items, actor);
  }
}
