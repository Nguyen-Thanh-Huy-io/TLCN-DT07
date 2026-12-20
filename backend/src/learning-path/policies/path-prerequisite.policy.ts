import { Injectable, BadRequestException, Optional } from '@nestjs/common';
import { ContentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/services/prisma.service';

const PREREQUISITE_DAG_LOCK_KEY = 'learning_path_prerequisite_dag';
import {
  ChapterQuizzesUnlockStrategy,
  LessonCompletionUnlockStrategy,
  StageExamUnlockStrategy,
} from '../strategies/stage-unlock.strategy';

export interface PrerequisiteValidationResult {
  isEligible: boolean;
  prerequisitePathId?: string;
  prerequisitePathTitle?: string;
  totalLessons: number;
  completedLessons: number;
  stageExamQuizId?: string | null;
  stageExamTitle?: string | null;
  stageExamPassScore?: number;
  stageExamPassed?: boolean;
  reason?: string;
}

@Injectable()
export class PathPrerequisitePolicy {
  private readonly lessonStrategy: LessonCompletionUnlockStrategy;
  private readonly chapterQuizzesStrategy: ChapterQuizzesUnlockStrategy;
  private readonly examStrategy: StageExamUnlockStrategy;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() lessonStrategy?: LessonCompletionUnlockStrategy,
    @Optional() examStrategy?: StageExamUnlockStrategy,
    @Optional() chapterQuizzesStrategy?: ChapterQuizzesUnlockStrategy,
  ) {
    this.lessonStrategy =
      lessonStrategy ?? new LessonCompletionUnlockStrategy(prisma);
    this.examStrategy = examStrategy ?? new StageExamUnlockStrategy(prisma);
    this.chapterQuizzesStrategy =
      chapterQuizzesStrategy ?? new ChapterQuizzesUnlockStrategy(prisma);
  }

  /**
   * Kiểm tra điều kiện tiên quyết khi người học muốn đăng ký một lộ trình (Luật vượt cấp OR):
   * - Hướng 1 (Học tuần tự): hoàn thành 100% bài học + toàn bộ đề kiểm tra bắt buộc của từng chương.
   * - Hướng 2 (Thi vượt cấp): vượt qua bài kiểm tra cuối chặng (`stageExamQuizId`) nếu chặng tiên quyết có gắn đề.
   */
  async validateEnrollmentEligibility(
    userId: string,
    targetPathId: string,
  ): Promise<PrerequisiteValidationResult> {
    const targetPath = await this.prisma.learningPath.findUnique({
      where: { id: targetPathId },
      select: {
        id: true,
        title: true,
        prerequisitePathId: true,
        prerequisitePath: {
          select: {
            id: true,
            title: true,
            stageExamQuizId: true,
            stageExamPassScore: true,
            stageExamQuiz: {
              select: {
                id: true,
                title: true,
                passingScorePercent: true,
              },
            },
            chapters: {
              orderBy: { displayOrder: 'asc' },
              select: {
                title: true,
                chapterLessons: {
                  where: { lesson: { status: ContentStatus.PUBLISHED } },
                  select: { lessonId: true },
                },
                chapterQuizzes: {
                  orderBy: { displayOrder: 'asc' },
                  select: {
                    quizId: true,
                    passScore: true,
                    isRequired: true,
                    quiz: {
                      select: {
                        id: true,
                        title: true,
                        passingScorePercent: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (
      !targetPath ||
      !targetPath.prerequisitePathId ||
      !targetPath.prerequisitePath
    ) {
      return { isEligible: true, totalLessons: 0, completedLessons: 0 };
    }

    const prereq = targetPath.prerequisitePath;
    const context = { userId, prerequisitePath: prereq };

    const [lessonCheck, chapterQuizCheck, examCheck] = await Promise.all([
      this.lessonStrategy.evaluate(context),
      this.chapterQuizzesStrategy.evaluate(context),
      this.examStrategy.evaluate(context),
    ]);

    const completedRegularly = lessonCheck.passed && chapterQuizCheck.passed;
    const passedSkipExam = Boolean(prereq.stageExamQuizId) && examCheck.passed;
    const isEligible = completedRegularly || passedSkipExam;

    let reason: string | undefined;
    if (!isEligible) {
      const baseReason = !lessonCheck.passed
        ? lessonCheck.reason
        : chapterQuizCheck.reason;
      reason = prereq.stageExamQuizId
        ? `${baseReason ?? ''} Hoặc vượt qua bài thi vượt cấp "${examCheck.stageExamTitle}" (đạt tối thiểu ${examCheck.stageExamPassScore}%) để mở khóa sớm.`
        : baseReason;
    }

    return {
      isEligible,
      prerequisitePathId: prereq.id,
      prerequisitePathTitle: prereq.title,
      totalLessons: lessonCheck.totalLessons ?? 0,
      completedLessons: lessonCheck.completedLessons ?? 0,
      stageExamQuizId: examCheck.stageExamQuizId,
      stageExamTitle: examCheck.stageExamTitle,
      stageExamPassScore: examCheck.stageExamPassScore,
      stageExamPassed: examCheck.stageExamPassed,
      reason,
    };
  }

  /**
   * Khóa advisory mức transaction trên PostgreSQL để tuần tự hóa mọi cập nhật
   * quan hệ tiên quyết, loại bỏ Race Condition (TOCTOU) giữa các request đồng thời.
   */
  async acquirePrerequisiteDagLock(
    tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  ): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${PREREQUISITE_DAG_LOCK_KEY}))`;
  }

  /**
   * Đảm bảo không tạo vòng lặp phụ thuộc (circular dependency: A -> B -> A, A -> B -> C -> A).
   */
  async assertNoCircularDependency(
    pathId: string,
    newPrerequisiteId?: string | null,
    db: Pick<PrismaService, 'learningPath'> = this.prisma,
  ): Promise<void> {
    if (!newPrerequisiteId) return;

    if (pathId === newPrerequisiteId) {
      throw new BadRequestException(
        'Lộ trình không thể tự làm điều kiện tiên quyết của chính nó.',
      );
    }

    let currentCheckId: string | null = newPrerequisiteId;
    const visited = new Set<string>([pathId]);

    while (currentCheckId) {
      if (visited.has(currentCheckId)) {
        throw new BadRequestException(
          'Phát hiện vòng lặp điều kiện tiên quyết giữa các lộ trình.',
        );
      }
      visited.add(currentCheckId);

      const parent: { id?: string; prerequisitePathId: string | null } | null =
        await db.learningPath.findUnique({
          where: { id: currentCheckId },
          select: { id: true, prerequisitePathId: true },
        });

      if (!parent && currentCheckId === newPrerequisiteId) {
        throw new BadRequestException(
          'Lộ trình tiên quyết không tồn tại hoặc đã bị xóa.',
        );
      }

      currentCheckId = parent?.prerequisitePathId ?? null;
    }
  }
}
