import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import type { ContentActor } from '../common/access/content-ownership.policy';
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
  CreateCurriculumTrackDto,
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
  assertCanReferenceTrackAndPrerequisite,
  assertPathHasLessons,
  assertPathReadyToPublish,
  buildLearningPathDetailInclude,
  publishParentTrackIfDraft,
  resolveContentActor,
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

@Injectable()
export class LearningPathService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slugService: SlugService,
    private readonly prerequisitePolicy: PathPrerequisitePolicy,
  ) {}

  // ==========================================
  // 0. CURRICULUM TRACK (MẠCH TIẾN TRÌNH)
  // ==========================================

  async findAllTracks() {
    return this.prisma.curriculumTrack.findMany({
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
    assertCanManageOwnedRecord(existing.createdBy, actor, 'mạch tiến trình');

    return this.prisma.curriculumTrack.update({
      where: { id },
      data: {
        title: dto.title ? dto.title.trim() : undefined,
        description:
          dto.description !== undefined ? dto.description?.trim() : undefined,
        coverImageUrl: dto.coverImageUrl,
        displayOrder: dto.displayOrder,
        status: dto.status,
      },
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
    await this.prisma.curriculumTrack.delete({ where: { id } });
    return { success: true, message: `Đã xóa mạch tiến trình ID "${id}"` };
  }

  // ==========================================
  // 1. LEARNING PATH (LỘ TRÌNH HỌC)
  // ==========================================

  async findAllPaths(options?: { publishedOnly?: boolean }) {
    const publishedOnly = Boolean(options?.publishedOnly);
    return this.prisma.learningPath.findMany({
      ...(publishedOnly ? { where: { status: ContentStatus.PUBLISHED } } : {}),
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'desc' }],
      include: buildLearningPathDetailInclude(publishedOnly),
    });
  }

  async findPathById(id: string, options?: { publishedOnly?: boolean }) {
    const publishedOnly = Boolean(options?.publishedOnly);
    const path = await this.prisma.learningPath.findUnique({
      where: { id },
      include: buildLearningPathDetailInclude(publishedOnly),
    });

    if (!path || (publishedOnly && path.status !== ContentStatus.PUBLISHED)) {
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

  async updatePath(
    id: string,
    dto: UpdateLearningPathDto,
    actor?: ContentActor,
  ) {
    const existing = await this.findPathById(id);
    assertCanManageOwnedRecord(existing.createdBy, actor, 'lộ trình học');
    await assertCanReferenceTrackAndPrerequisite(
      this.prisma,
      dto.trackId,
      dto.prerequisitePathId,
      actor,
    );

    const isSubmittingForReview =
      dto.status === ContentStatus.PENDING_REVIEW &&
      existing.status !== ContentStatus.PENDING_REVIEW;
    if (isSubmittingForReview) {
      assertPathHasLessons(
        existing,
        'Lộ trình cần có ít nhất 1 bài học trước khi gửi duyệt.',
      );
    }

    const isTransitioningToPublished =
      dto.status === ContentStatus.PUBLISHED &&
      existing.status !== ContentStatus.PUBLISHED;
    if (isTransitioningToPublished) {
      assertPathReadyToPublish(existing);
    }

    const effectiveTrackId =
      dto.trackId !== undefined ? dto.trackId : existing.trackId;

    const data = {
      title: dto.title ? dto.title.trim() : undefined,
      description:
        dto.description !== undefined ? dto.description?.trim() : undefined,
      coverImageUrl: dto.coverImageUrl,
      pathType: dto.pathType,
      isSequential: dto.isSequential,
      displayOrder: dto.displayOrder,
      status: dto.status,
      trackId: dto.trackId,
      stageOrder: dto.stageOrder,
      prerequisitePathId: dto.prerequisitePathId,
      stageExamQuizId: dto.stageExamQuizId,
      stageExamPassScore: dto.stageExamPassScore,
    };

    if (dto.prerequisitePathId === undefined) {
      if (isTransitioningToPublished && effectiveTrackId) {
        return this.prisma.$transaction(async (tx) => {
          const updated = await tx.learningPath.update({
            where: { id },
            data,
            include: LEARNING_PATH_BASIC_INCLUDE,
          });
          await publishParentTrackIfDraft(tx, effectiveTrackId);
          return updated;
        });
      }
      return this.prisma.learningPath.update({
        where: { id },
        data,
        include: LEARNING_PATH_BASIC_INCLUDE,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      await this.prerequisitePolicy.acquirePrerequisiteDagLock(tx);
      await this.prerequisitePolicy.assertNoCircularDependency(
        id,
        dto.prerequisitePathId,
        tx,
      );
      const updated = await tx.learningPath.update({
        where: { id },
        data,
        include: LEARNING_PATH_BASIC_INCLUDE,
      });
      if (isTransitioningToPublished && effectiveTrackId) {
        await publishParentTrackIfDraft(tx, effectiveTrackId);
      }
      return updated;
    });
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
      assertPathReadyToPublish(existing);
      await this.prisma.$transaction(async (tx) => {
        await tx.learningPath.update({
          where: { id },
          data: { status: ContentStatus.PUBLISHED },
        });
        if (existing.trackId) {
          await publishParentTrackIfDraft(tx, existing.trackId);
        }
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
        data: { status: ContentStatus.DRAFT },
      });
      return { ...updated, rejectionReason: trimmed };
    }

    throw new BadRequestException('Quyết định duyệt không hợp lệ.');
  }

  async deletePath(id: string, actor?: ContentActor) {
    const existing = await this.findPathById(id);
    assertCanManageOwnedRecord(existing.createdBy, actor, 'lộ trình học');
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
