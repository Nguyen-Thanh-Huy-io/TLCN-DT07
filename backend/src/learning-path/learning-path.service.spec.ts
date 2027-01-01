import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ContentStatus, LearningPathType, UserRole } from '@prisma/client';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewedContentKind,
} from '../common/constants/content-review-events.constant';
import { BatchTrackTargetStatus } from './dto/curriculum-track.dto';
import { ReviewLearningPathDecision } from './dto/create-learning-path.dto';
import { PrismaService } from '../common/services/prisma.service';
import { SlugService } from '../common/services/slug.service';
import { PathPrerequisitePolicy } from './policies/path-prerequisite.policy';
import { LearningPathService } from './learning-path.service';

describe('LearningPathService', () => {
  let service: LearningPathService;
  const mockPrerequisitePolicy = {
    acquirePrerequisiteDagLock: jest.fn().mockResolvedValue(undefined),
    assertNoCircularDependency: jest.fn().mockResolvedValue(undefined),
    validateEnrollmentEligibility: jest
      .fn()
      .mockResolvedValue({ isEligible: true }),
  };
  const prisma = {
    curriculumTrack: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn(),
      create: jest.fn(({ data }: { data: object }) => ({
        id: 'track-1',
        ...data,
      })),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    learningPath: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn(),
      create: jest.fn(({ data }: { data: object }) => ({
        id: 'path-1',
        ...data,
      })),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    chapter: {
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(({ data }: { data: object }) => ({
        id: 'ch-1',
        ...data,
      })),
      update: jest.fn(),
      delete: jest.fn(),
    },
    chapterLesson: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      upsert: jest.fn(({ create }: { create: object }) => create),
      delete: jest.fn(),
      updateMany: jest.fn(),
    },
    learningPathEnrollment: {
      findUnique: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    lesson: {
      updateMany: jest.fn(),
    },
    chapterQuiz: {
      deleteMany: jest.fn(),
      createMany: jest.fn(({ data }: { data: object[] }) =>
        Promise.resolve({ count: data.length }),
      ),
      findMany: jest.fn(),
      create: jest.fn(({ data }: { data: object }) => ({
        id: 'cq-1',
        ...data,
      })),
    },
    quiz: {
      findMany: jest.fn(),
    },
    authUser: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn((ops: unknown) =>
      typeof ops === 'function'
        ? (ops as (tx: unknown) => Promise<unknown>)(prisma)
        : Promise.all(ops as Promise<unknown>[]),
    ),
  };

  const eventEmitter = { emit: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.chapter.findUnique.mockResolvedValue({ id: 'ch-1' });
    const moduleRef = await Test.createTestingModule({
      providers: [
        LearningPathService,
        SlugService,
        { provide: PathPrerequisitePolicy, useValue: mockPrerequisitePolicy },
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();
    service = moduleRef.get(LearningPathService);
  });

  it('tạo lộ trình: sinh slug tiếng Việt, mặc định không tuần tự, thứ tự 0, createdBy null khi bỏ trống', async () => {
    await service.createPath({
      title: ' Đại Việt thời Trần ',
      pathType: LearningPathType.CHRONOLOGICAL,
    });

    expect(prisma.learningPath.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          title: 'Đại Việt thời Trần',
          slug: 'dai-viet-thoi-tran',
          isSequential: false,
          displayOrder: 0,
          createdBy: null,
        }),
        include: expect.objectContaining({
          track: {
            select: expect.objectContaining({ createdBy: true }),
          },
        }),
      }),
    );
  });

  it('tạo lộ trình: lưu đúng createdBy khi có userId', async () => {
    await service.createPath(
      {
        title: 'Kháng chiến chống Nguyên Mông',
        pathType: LearningPathType.CHRONOLOGICAL,
      },
      'user-editor-1',
    );

    expect(prisma.learningPath.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          createdBy: 'user-editor-1',
        }),
      }),
    );
  });

  describe('mạch tiến trình (curriculumTrack)', () => {
    it('tạo mạch tiến trình: lưu đúng createdBy khi có userId', async () => {
      await service.createTrack(
        {
          title: ' Lịch sử Việt Nam ',
        },
        'user-editor-1',
      );

      expect(prisma.curriculumTrack.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: 'Lịch sử Việt Nam',
          slug: 'lich-su-viet-nam',
          displayOrder: 0,
          createdBy: 'user-editor-1',
        }),
      });
    });

    it('tạo mạch tiến trình: lưu createdBy null khi bỏ trống', async () => {
      await service.createTrack({
        title: 'Lịch sử Thế giới',
      });

      expect(prisma.curriculumTrack.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          title: 'Lịch sử Thế giới',
          slug: 'lich-su-the-gioi',
          createdBy: null,
        }),
      });
    });

    it('findAllTracks chọn createdBy cho các lộ trình con', async () => {
      prisma.curriculumTrack.findMany.mockResolvedValueOnce([]);
      await service.findAllTracks();

      expect(prisma.curriculumTrack.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: {
            paths: expect.objectContaining({
              select: expect.objectContaining({ createdBy: true }),
            }),
          },
        }),
      );
    });

    it('findAllTracks ẩn mạch DRAFT của người khác với ADMIN/MODERATOR và hiện đủ với SUPERADMIN', async () => {
      prisma.curriculumTrack.findMany.mockResolvedValueOnce([]);
      await service.findAllTracks({ userId: 'admin-1', role: 'ADMIN' });
      expect(prisma.curriculumTrack.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [{ status: { not: 'DRAFT' } }, { createdBy: 'admin-1' }],
          },
        }),
      );

      prisma.curriculumTrack.findMany.mockResolvedValueOnce([]);
      await service.findAllTracks({ userId: 'editor-1', role: 'MODERATOR' });
      expect(prisma.curriculumTrack.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [{ status: 'PUBLISHED' }, { createdBy: 'editor-1' }],
          },
        }),
      );

      prisma.curriculumTrack.findMany.mockResolvedValueOnce([]);
      await service.findAllTracks({ userId: 'sa-1', role: 'SUPERADMIN' });
      const superCall = prisma.curriculumTrack.findMany.mock.calls[2]?.[0];
      expect(superCall).not.toHaveProperty('where');
    });
  });

  describe('chương', () => {
    it('tạo chương trong lộ trình không tồn tại → 404', async () => {
      prisma.learningPath.findUnique.mockResolvedValue(null);

      await expect(
        service.createChapter({
          learningPathId: 'khong-co',
          title: 'Chương 1',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('không truyền thứ tự thì xếp sau chương cuối', async () => {
      prisma.learningPath.findUnique.mockResolvedValue({ id: 'path-1' });
      prisma.chapter.findFirst.mockResolvedValue({ displayOrder: 3 });

      await service.createChapter({
        learningPathId: 'path-1',
        title: 'Chương 4',
      });

      expect(prisma.chapter.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ displayOrder: 4, slug: 'chuong-4' }),
        }),
      );
    });

    it('xoá chương không tồn tại → 404', async () => {
      prisma.chapter.findUnique.mockResolvedValue(null);

      await expect(service.deleteChapter('khong-co')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('gom bài vào chương', () => {
    it('xếp bài mới tiếp sau bài cuối, ghi tất cả trong 1 transaction', async () => {
      prisma.chapterLesson.findFirst.mockResolvedValue({ displayOrder: 2 });

      const result = await service.addLessonsToChapter('ch-1', ['l-a', 'l-b']);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(
        prisma.chapterLesson.upsert.mock.calls.map(
          ([arg]: [{ create: { lessonId: string; displayOrder: number } }]) => [
            arg.create.lessonId,
            arg.create.displayOrder,
          ],
        ),
      ).toEqual([
        ['l-a', 3],
        ['l-b', 4],
      ]);
      expect(result.count).toBe(2);
    });

    it('bài đã có trong chương thì giữ nguyên (upsert không cập nhật)', async () => {
      prisma.chapterLesson.findFirst.mockResolvedValue(null);

      await service.addLessonsToChapter('ch-1', ['l-a']);

      expect(prisma.chapterLesson.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { chapterId_lessonId: { chapterId: 'ch-1', lessonId: 'l-a' } },
          update: {},
        }),
      );
    });

    it('danh sách rỗng → 400', async () => {
      await expect(service.addLessonsToChapter('ch-1', [])).rejects.toThrow(
        BadRequestException,
      );
    });

    it('gỡ bài không nằm trong chương → 404', async () => {
      prisma.chapterLesson.findUnique.mockResolvedValue(null);

      await expect(
        service.removeLessonFromChapter('ch-1', 'l-x'),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.chapterLesson.delete).not.toHaveBeenCalled();
    });

    it('sắp xếp lại chỉ đụng bài thuộc đúng chương, trong 1 transaction', async () => {
      await service.reorderChapterLessons('ch-1', {
        items: [
          { lessonId: 'l-a', displayOrder: 2 },
          { lessonId: 'l-b', displayOrder: 1 },
        ],
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.chapterLesson.updateMany).toHaveBeenCalledWith({
        where: { chapterId: 'ch-1', lessonId: 'l-a' },
        data: { displayOrder: 2 },
      });
    });

    it('gỡ bài thuộc chương thành công và chặn reorder khi chương không tồn tại', async () => {
      prisma.chapterLesson.findUnique.mockResolvedValueOnce({
        chapterId: 'ch-1',
        lessonId: 'l-a',
      });
      await expect(
        service.removeLessonFromChapter('ch-1', 'l-a'),
      ).resolves.toMatchObject({ success: true });
      expect(prisma.chapterLesson.delete).toHaveBeenCalled();

      prisma.chapter.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.reorderChapterLessons('missing-ch', { items: [] }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('truy vấn, cập nhật & xoá lộ trình/chương', () => {
    it('findAllPaths & findPathById trả về danh sách hoặc báo 404', async () => {
      prisma.learningPath.findMany.mockResolvedValueOnce([{ id: 'path-1' }]);
      await expect(service.findAllPaths()).resolves.toEqual([{ id: 'path-1' }]);

      prisma.learningPath.findUnique.mockResolvedValueOnce(null);
      await expect(service.findPathById('missing')).rejects.toThrow(
        NotFoundException,
      );

      prisma.learningPath.findUnique.mockResolvedValueOnce({ id: 'path-1' });
      await expect(service.findPathById('path-1')).resolves.toEqual({
        id: 'path-1',
      });
    });

    it('updatePath, deletePath & updateChapter hoạt động đúng cả ca hợp lệ lẫn 404', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce({ id: 'path-1' });
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        title: 'Lộ trình mới',
      });
      await expect(
        service.updatePath('path-1', { title: ' Lộ trình mới ' }),
      ).resolves.toMatchObject({ title: 'Lộ trình mới' });

      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.DRAFT,
        _count: { enrollments: 0 },
      });
      await expect(service.deletePath('path-1')).resolves.toMatchObject({
        success: true,
      });

      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-pub',
        status: ContentStatus.PUBLISHED,
        createdBy: 'admin-1',
        _count: { enrollments: 0 },
      });
      await expect(
        service.deletePath('path-pub', { userId: 'admin-1', role: 'ADMIN' }),
      ).resolves.toMatchObject({ success: true });

      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-pub-mod',
        status: ContentStatus.PUBLISHED,
        createdBy: 'editor-1',
        _count: { enrollments: 0 },
      });
      await expect(
        service.deletePath('path-pub-mod', {
          userId: 'editor-1',
          role: 'MODERATOR',
        }),
      ).rejects.toThrow(ForbiddenException);

      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-enrolled',
        status: ContentStatus.ARCHIVED,
        _count: { enrollments: 3 },
      });
      await expect(service.deletePath('path-enrolled')).rejects.toThrow(
        ConflictException,
      );

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-busy',
        status: ContentStatus.PUBLISHED,
        createdBy: 'admin-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([]);
      await expect(
        service.deleteTrack('track-busy', {
          userId: 'admin-1',
          role: 'ADMIN',
        }),
      ).resolves.toMatchObject({ success: true, deletedStageCount: 0 });

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-archive-cascade',
        status: ContentStatus.PUBLISHED,
        createdBy: 'admin-1',
      });
      prisma.curriculumTrack.update.mockResolvedValueOnce({
        id: 'track-archive-cascade',
        status: ContentStatus.ARCHIVED,
      });
      await expect(
        service.updateTrack(
          'track-archive-cascade',
          { status: ContentStatus.ARCHIVED },
          { userId: 'admin-1', role: UserRole.ADMIN },
        ),
      ).resolves.toMatchObject({
        id: 'track-archive-cascade',
        status: ContentStatus.ARCHIVED,
      });
      expect(prisma.learningPath.updateMany).toHaveBeenCalledWith({
        where: {
          trackId: 'track-archive-cascade',
          status: ContentStatus.PUBLISHED,
        },
        data: { status: ContentStatus.ARCHIVED },
      });

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-cascade',
        status: ContentStatus.ARCHIVED,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'st-1',
          status: ContentStatus.ARCHIVED,
          createdBy: 'editor-1',
          _count: { enrollments: 0 },
        },
        {
          id: 'st-2',
          status: ContentStatus.DRAFT,
          createdBy: 'editor-1',
          _count: { enrollments: 0 },
        },
      ]);
      await expect(
        service.deleteTrack('track-cascade', {
          userId: 'editor-1',
          role: 'MODERATOR',
        }),
      ).resolves.toEqual({
        success: true,
        deletedStageCount: 2,
        message: 'Đã xóa mạch tiến trình ID "track-cascade" cùng 2 chặng học',
      });
      expect(prisma.learningPath.deleteMany).toHaveBeenCalledWith({
        where: { trackId: 'track-cascade' },
      });
      expect(prisma.curriculumTrack.delete).toHaveBeenCalledWith({
        where: { id: 'track-cascade' },
      });

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-pub-stage',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'st-pub',
          status: ContentStatus.PUBLISHED,
          createdBy: 'editor-1',
          _count: { enrollments: 0 },
        },
      ]);
      await expect(
        service.deleteTrack('track-pub-stage', {
          userId: 'editor-1',
          role: 'MODERATOR',
        }),
      ).rejects.toThrow(ForbiddenException);

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-enrolled',
        status: ContentStatus.ARCHIVED,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'st-enr',
          status: ContentStatus.ARCHIVED,
          createdBy: 'editor-1',
          _count: { enrollments: 2 },
        },
      ]);
      await expect(
        service.deleteTrack('track-enrolled', {
          userId: 'editor-1',
          role: 'MODERATOR',
        }),
      ).rejects.toThrow(ConflictException);

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-foreign-stage',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'st-other',
          status: ContentStatus.DRAFT,
          createdBy: 'other-editor',
          _count: { enrollments: 0 },
        },
      ]);
      await expect(
        service.deleteTrack('track-foreign-stage', {
          userId: 'editor-1',
          role: 'MODERATOR',
        }),
      ).rejects.toThrow(ForbiddenException);

      prisma.chapter.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.updateChapter('missing-ch', { title: 'Mới' }),
      ).rejects.toThrow(NotFoundException);

      prisma.chapter.findUnique.mockResolvedValueOnce({ id: 'ch-1' });
      prisma.chapter.update.mockResolvedValueOnce({
        id: 'ch-1',
        title: 'Chương mới',
      });
      await expect(
        service.updateChapter('ch-1', { title: ' Chương mới ' }),
      ).resolves.toMatchObject({ title: 'Chương mới' });
    });

    it('updatePath có prerequisitePathId chạy trong $transaction với acquirePrerequisiteDagLock', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-2',
        status: 'DRAFT',
      });
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-2',
        prerequisitePathId: 'path-1',
      });

      await service.updatePath('path-2', { prerequisitePathId: 'path-1' });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(
        mockPrerequisitePolicy.acquirePrerequisiteDagLock,
      ).toHaveBeenCalledWith(prisma);
      expect(
        mockPrerequisitePolicy.assertNoCircularDependency,
      ).toHaveBeenCalledWith('path-2', 'path-1', prisma);
    });
  });

  describe('đề kiểm tra chương (setChapterQuizzes)', () => {
    it('đồng bộ nhiều đề kiểm tra theo đúng thứ tự, khử trùng quizId trong 1 transaction', async () => {
      prisma.chapter.findUnique.mockResolvedValueOnce({ id: 'ch-1' });
      prisma.quiz.findMany.mockResolvedValueOnce([
        { id: 'quiz-1' },
        { id: 'quiz-2' },
      ]);
      prisma.chapterQuiz.findMany.mockResolvedValueOnce([
        {
          id: 'cq-1',
          chapterId: 'ch-1',
          quizId: 'quiz-1',
          displayOrder: 1,
          passScore: 75,
          isRequired: true,
        },
        {
          id: 'cq-2',
          chapterId: 'ch-1',
          quizId: 'quiz-2',
          displayOrder: 2,
          passScore: null,
          isRequired: false,
        },
      ]);

      const res = await service.setChapterQuizzes('ch-1', [
        { quizId: 'quiz-1', passScore: 75, isRequired: true },
        { quizId: 'quiz-1', passScore: 90, isRequired: false },
        { quizId: 'quiz-2', passScore: null, isRequired: false },
      ]);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.chapterQuiz.deleteMany).toHaveBeenCalledWith({
        where: { chapterId: 'ch-1' },
      });
      expect(prisma.chapterQuiz.createMany).toHaveBeenCalledWith({
        data: [
          {
            chapterId: 'ch-1',
            quizId: 'quiz-1',
            displayOrder: 1,
            passScore: 75,
            isRequired: true,
          },
          {
            chapterId: 'ch-1',
            quizId: 'quiz-2',
            displayOrder: 2,
            passScore: null,
            isRequired: false,
          },
        ],
      });
      expect(res.count).toBe(2);
      expect(res.items).toEqual([
        expect.objectContaining({
          quizId: 'quiz-1',
          displayOrder: 1,
          passScore: 75,
          isRequired: true,
        }),
        expect.objectContaining({
          quizId: 'quiz-2',
          displayOrder: 2,
          passScore: null,
          isRequired: false,
        }),
      ]);
    });

    it('báo 404 khi quizId không tồn tại trong ngân hàng đề', async () => {
      prisma.chapter.findUnique.mockResolvedValueOnce({ id: 'ch-1' });
      prisma.quiz.findMany.mockResolvedValueOnce([{ id: 'quiz-1' }]);

      await expect(
        service.setChapterQuizzes('ch-1', [
          { quizId: 'quiz-1' },
          { quizId: 'quiz-ghost' },
        ]),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.chapterQuiz.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('kiểm tra quyền sở hữu (của ai nấy xài)', () => {
    const editor = { userId: 'editor-1', role: 'MODERATOR' };
    const admin = { userId: 'admin-1', role: 'ADMIN' };
    const superAdmin = { userId: 'sa-1', role: 'SUPERADMIN' };

    it('MODERATOR bị chặn 403 khi sửa/xóa track của người khác hoặc hệ thống', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValue({
        id: 'track-sys',
        createdBy: null,
      });

      await expect(
        service.updateTrack('track-sys', { title: 'Hack' }, editor),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.deleteTrack('track-sys', editor)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('MODERATOR bị chặn 403 khi tạo path gắn trackId của người khác', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-other',
        createdBy: 'other-user',
      });

      await expect(
        service.createPath(
          {
            title: 'Lộ trình chen ngang',
            pathType: LearningPathType.CHRONOLOGICAL,
            trackId: 'track-other',
          },
          editor,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.learningPath.create).not.toHaveBeenCalled();
    });

    it('MODERATOR bị chặn 403 khi sửa/xóa lộ trình hoặc thao tác chương thuộc lộ trình của người khác', async () => {
      prisma.learningPath.findUnique.mockResolvedValue({
        id: 'path-other',
        createdBy: 'other-user',
        status: 'DRAFT',
        chapters: [],
      });
      prisma.chapter.findUnique.mockResolvedValue({
        id: 'ch-other',
        learningPath: { createdBy: 'other-user' },
      });

      await expect(
        service.updatePath('path-other', { title: 'Sửa' }, editor),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.deletePath('path-other', editor)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(
        service.createChapter(
          { learningPathId: 'path-other', title: 'Chương lậu' },
          editor,
        ),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.updateChapter('ch-other', { title: 'Sửa chương' }, editor),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.deleteChapter('ch-other', editor)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(
        service.addLessonsToChapter('ch-other', ['l-1'], editor),
      ).rejects.toThrow(ForbiddenException);
    });

    it('MODERATOR được phép thao tác trên Track, LearningPath và Chapter do chính mình tạo', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValue({
        id: 'track-mine',
        createdBy: 'editor-1',
      });
      prisma.curriculumTrack.update.mockResolvedValueOnce({
        id: 'track-mine',
        title: 'Đã sửa',
      });
      prisma.learningPath.findUnique.mockResolvedValue({
        id: 'path-mine',
        createdBy: 'editor-1',
        status: 'DRAFT',
        chapters: [],
      });
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-mine',
        title: 'Đã sửa',
      });
      prisma.chapter.findUnique.mockResolvedValue({
        id: 'ch-mine',
        learningPath: { createdBy: 'editor-1' },
      });
      prisma.chapter.update.mockResolvedValueOnce({
        id: 'ch-mine',
        title: 'Chương đã sửa',
      });

      await expect(
        service.updateTrack('track-mine', { title: 'Đã sửa' }, editor),
      ).resolves.toMatchObject({ id: 'track-mine' });
      await expect(
        service.updatePath(
          'path-mine',
          { title: 'Đã sửa', trackId: 'track-mine' },
          editor,
        ),
      ).resolves.toMatchObject({ id: 'path-mine' });
      await expect(
        service.updateChapter('ch-mine', { title: 'Chương đã sửa' }, editor),
      ).resolves.toMatchObject({ id: 'ch-mine' });
    });

    it('ADMIN và SUPERADMIN bị chặn 403 khi sửa nội dung trên bản ghi có createdBy = null hoặc của tác giả khác; ADMIN bị chặn xóa', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValue({
        id: 'track-sys',
        status: ContentStatus.PUBLISHED,
        createdBy: null,
      });
      prisma.learningPath.findUnique.mockResolvedValue({
        id: 'path-other',
        status: ContentStatus.DRAFT,
        createdBy: 'other-user',
        chapters: [],
      });

      await expect(
        service.updateTrack('track-sys', { title: 'Cập nhật' }, admin),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.updateTrack('track-sys', { title: 'Cập nhật' }, superAdmin),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.deleteTrack('track-sys', admin)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(
        service.updatePath('path-other', { title: 'Sửa' }, admin),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.deletePath('path-other', admin)).rejects.toThrow(
        ForbiddenException,
      );
      await expect(
        service.createChapter(
          { learningPathId: 'path-other', title: 'Chương lậu' },
          admin,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('ADMIN chỉ được lưu trữ/khôi phục mạch/lộ trình của MODERATOR hoặc legacy null, chặn của ADMIN khác/SUPERADMIN; SUPERADMIN bị chặn lưu trữ/xóa', async () => {
      prisma.curriculumTrack.findUnique
        .mockResolvedValueOnce({
          id: 'track-other',
          status: ContentStatus.PUBLISHED,
          createdBy: 'other-user',
        })
        .mockResolvedValueOnce({
          id: 'track-other',
          status: ContentStatus.ARCHIVED,
          createdBy: 'other-user',
        })
        .mockResolvedValueOnce({
          id: 'track-admin2',
          status: ContentStatus.PUBLISHED,
          createdBy: 'admin-2',
        })
        .mockResolvedValueOnce({
          id: 'track-sa',
          status: ContentStatus.PUBLISHED,
          createdBy: 'sa-1',
        })
        .mockResolvedValueOnce({
          id: 'track-legacy',
          status: ContentStatus.PUBLISHED,
          createdBy: null,
        })
        .mockResolvedValueOnce({
          id: 'track-admin2',
          status: ContentStatus.PUBLISHED,
          createdBy: 'admin-2',
        })
        .mockResolvedValueOnce({
          id: 'track-admin2',
          status: ContentStatus.ARCHIVED,
          createdBy: 'admin-2',
        })
        .mockResolvedValueOnce({
          id: 'track-other',
          status: ContentStatus.DRAFT,
          createdBy: 'other-user',
        });
      prisma.authUser.findUnique
        .mockResolvedValueOnce({ role: UserRole.MODERATOR })
        .mockResolvedValueOnce({ role: UserRole.MODERATOR })
        .mockResolvedValueOnce({ role: UserRole.ADMIN })
        .mockResolvedValueOnce({ role: UserRole.SUPERADMIN });
      prisma.curriculumTrack.update.mockResolvedValue({
        id: 'track-other',
        status: ContentStatus.ARCHIVED,
      });
      prisma.curriculumTrack.delete.mockResolvedValue({ id: 'track-other' });
      prisma.learningPath.count.mockResolvedValueOnce(0);

      await expect(
        service.updateTrack(
          'track-other',
          { status: ContentStatus.ARCHIVED, archiveReason: 'Tạm ngừng' },
          admin,
        ),
      ).resolves.toMatchObject({ id: 'track-other' });
      expect(prisma.curriculumTrack.update).toHaveBeenCalledWith({
        where: { id: 'track-other' },
        data: expect.objectContaining({
          status: ContentStatus.ARCHIVED,
          rejectionReason: 'Tạm ngừng',
        }),
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        expect.objectContaining({
          kind: ReviewedContentKind.CURRICULUM_TRACK,
          archived: true,
          contentId: 'track-other',
          authorId: 'other-user',
          actorId: admin.userId,
          reason: 'Tạm ngừng',
          linkUrl: '/authors?type=LEARNING_PATH',
        }),
      );
      await expect(
        service.updateTrack(
          'track-other',
          { status: ContentStatus.PUBLISHED },
          admin,
        ),
      ).resolves.toMatchObject({ id: 'track-other' });
      expect(prisma.learningPath.updateMany).toHaveBeenCalledWith({
        where: { trackId: 'track-other', status: ContentStatus.ARCHIVED },
        data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        expect.objectContaining({
          kind: ReviewedContentKind.CURRICULUM_TRACK,
          archived: false,
          contentId: 'track-other',
          authorId: 'other-user',
          actorId: admin.userId,
          reason: null,
          linkUrl: '/authors?type=LEARNING_PATH',
        }),
      );
      await expect(
        service.updateTrack(
          'track-admin2',
          { status: ContentStatus.ARCHIVED },
          admin,
        ),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.updateTrack(
          'track-sa',
          { status: ContentStatus.ARCHIVED },
          admin,
        ),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.updateTrack(
          'track-legacy',
          { status: ContentStatus.ARCHIVED },
          admin,
        ),
      ).resolves.toBeDefined();
      await expect(
        service.updateTrack(
          'track-admin2',
          { status: ContentStatus.ARCHIVED },
          superAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.updateTrack(
          'track-admin2',
          { status: ContentStatus.PUBLISHED },
          superAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.deleteTrack('track-other', superAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('findAllPaths lọc bản nháp riêng tư theo actor', async () => {
      prisma.learningPath.findMany.mockResolvedValueOnce([]);
      await service.findAllPaths({ actor: editor });
      expect(prisma.learningPath.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { createdBy: 'editor-1' },
              { status: ContentStatus.PUBLISHED },
            ],
          },
        }),
      );

      prisma.learningPath.findMany.mockResolvedValueOnce([]);
      await service.findAllPaths({ actor: admin });
      expect(prisma.learningPath.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { createdBy: 'admin-1' },
              { status: { not: ContentStatus.DRAFT } },
            ],
          },
        }),
      );
    });
  });

  describe('gửi duyệt cả mạch (batchTransitionTrackStages)', () => {
    const editor = { userId: 'editor-1', role: 'MODERATOR' };
    const admin = { userId: 'admin-1', role: 'ADMIN' };

    const stage = (
      id: string,
      title: string,
      lessonStatuses: ContentStatus[],
      lessonCreator = 'editor-1',
    ) => ({
      id,
      title,
      status: ContentStatus.DRAFT,
      createdBy: lessonCreator,
      chapters: [
        {
          id: `ch-${id}`,
          chapterLessons: lessonStatuses.map((status, idx) => ({
            lesson: {
              id: `${id}-l-${idx}`,
              title: `Bài ${idx + 1}`,
              status,
              createdBy: lessonCreator,
            },
          })),
        },
      ],
    });

    it('mạch DRAFT có chặng rỗng → chặn 400 (All-or-Nothing) và không chạy $transaction', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-1',
        title: 'Mạch 1',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-1', 'Chặng 1', [ContentStatus.DRAFT]),
        stage('p-2', 'Chặng 2', []),
        stage('p-3', 'Chặng 3', [ContentStatus.PUBLISHED]),
      ]);

      await expect(
        service.batchTransitionTrackStages(
          'track-1',
          { targetStatus: BatchTrackTargetStatus.PENDING_REVIEW },
          editor,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('mạch DRAFT đủ 100% chặng hợp lệ → chuyển đồng bộ lesson, learningPath và curriculumTrack sang PENDING_REVIEW', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-1',
        title: 'Mạch 1',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-1', 'Chặng 1', [ContentStatus.DRAFT]),
        stage('p-3', 'Chặng 3', [ContentStatus.PUBLISHED]),
      ]);
      prisma.lesson.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.learningPath.updateMany.mockResolvedValueOnce({ count: 2 });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.batchTransitionTrackStages(
        'track-1',
        { targetStatus: BatchTrackTargetStatus.PENDING_REVIEW },
        editor,
      );

      expect(result).toEqual({
        trackId: 'track-1',
        trackTitle: 'Mạch 1',
        targetStatus: BatchTrackTargetStatus.PENDING_REVIEW,
        totalDraftStages: 2,
        updatedCount: 2,
        updatedIds: ['p-1', 'p-3'],
        skipped: [],
        autoSubmittedLessonCount: 1,
      });
      expect(prisma.lesson.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p-1-l-0'] } },
        data: { status: ContentStatus.PENDING_REVIEW },
      });
      expect(prisma.learningPath.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p-1', 'p-3'] } },
        data: { status: ContentStatus.PENDING_REVIEW, rejectionReason: null },
      });
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'track-1',
          status: { in: [ContentStatus.DRAFT, ContentStatus.REJECTED] },
        },
        data: { status: ContentStatus.PENDING_REVIEW, rejectionReason: null },
      });
    });

    it('ADMIN gửi duyệt mạch DRAFT đủ điều kiện (4-Eyes): đồng bộ sang PENDING_REVIEW, không tự xuất bản mạch cha', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-1',
        title: 'Mạch Admin',
        status: ContentStatus.DRAFT,
        createdBy: 'admin-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-1', 'Chặng đủ', [ContentStatus.PUBLISHED], 'admin-1'),
      ]);
      prisma.learningPath.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.batchTransitionTrackStages(
        'track-1',
        { targetStatus: BatchTrackTargetStatus.PENDING_REVIEW },
        admin,
      );

      expect(result).toEqual({
        trackId: 'track-1',
        trackTitle: 'Mạch Admin',
        targetStatus: BatchTrackTargetStatus.PENDING_REVIEW,
        totalDraftStages: 1,
        updatedCount: 1,
        updatedIds: ['p-1'],
        skipped: [],
        autoSubmittedLessonCount: 0,
      });
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'track-1',
          status: { in: [ContentStatus.DRAFT, ContentStatus.REJECTED] },
        },
        data: { status: ContentStatus.PENDING_REVIEW, rejectionReason: null },
      });
    });

    it('mạch REJECTED có chặng REJECTED gửi duyệt lại → xóa rejectionReason và chuyển sang PENDING_REVIEW', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-rej-resubmit',
        title: 'Mạch bị trả lại',
        status: ContentStatus.REJECTED,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          ...stage('p-rej', 'Chặng bị từ chối', [ContentStatus.PUBLISHED]),
          status: ContentStatus.REJECTED,
        },
      ]);
      prisma.learningPath.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.batchTransitionTrackStages(
        'track-rej-resubmit',
        { targetStatus: BatchTrackTargetStatus.PENDING_REVIEW },
        editor,
      );

      expect(result.updatedIds).toEqual(['p-rej']);
      expect(prisma.learningPath.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            trackId: 'track-rej-resubmit',
            status: { in: [ContentStatus.DRAFT, ContentStatus.REJECTED] },
            createdBy: 'editor-1',
          },
        }),
      );
      expect(prisma.learningPath.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p-rej'] } },
        data: { status: ContentStatus.PENDING_REVIEW, rejectionReason: null },
      });
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'track-rej-resubmit',
          status: { in: [ContentStatus.DRAFT, ContentStatus.REJECTED] },
        },
        data: { status: ContentStatus.PENDING_REVIEW, rejectionReason: null },
      });
    });

    it('reviewTrack APPROVE duyệt lô cả mạch + bài PENDING_REVIEW + xuất bản mạch cha', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-1',
        title: 'Mạch 1',
        status: ContentStatus.PENDING_REVIEW,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-1', 'Chặng 1', [ContentStatus.PENDING_REVIEW], 'editor-1'),
        stage('p-2', 'Chặng 2', [ContentStatus.PUBLISHED], 'editor-1'),
      ]);
      prisma.lesson.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.learningPath.updateMany.mockResolvedValueOnce({ count: 2 });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.reviewTrack(
        'track-1',
        { decision: ReviewLearningPathDecision.APPROVE },
        admin,
      );

      expect(result).toMatchObject({
        trackId: 'track-1',
        decision: ReviewLearningPathDecision.APPROVE,
        reviewedCount: 2,
        publishedLessonCount: 1,
      });
      expect(prisma.lesson.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p-1-l-0'] } },
        data: { status: ContentStatus.PUBLISHED },
      });
      expect(prisma.learningPath.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p-1', 'p-2'] } },
        data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
      });
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'track-1',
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
    });

    it('reviewTrack REJECT lưu trạng thái REJECTED kèm lý do cho chặng và mạch (PENDING_REVIEW hoặc DRAFT)', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-rej',
        title: 'Mạch bị từ chối',
        status: ContentStatus.PENDING_REVIEW,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-1', 'Chặng 1', [ContentStatus.PENDING_REVIEW], 'editor-1'),
      ]);
      prisma.learningPath.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.reviewTrack(
        'track-rej',
        {
          decision: ReviewLearningPathDecision.REJECT,
          reason: 'Thiếu ảnh bìa',
        },
        admin,
      );

      expect(result.rejectionReason).toBe('Thiếu ảnh bìa');
      expect(prisma.learningPath.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p-1'] } },
        data: {
          status: ContentStatus.REJECTED,
          rejectionReason: 'Thiếu ảnh bìa',
        },
      });
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'track-rej',
          status: { in: [ContentStatus.PENDING_REVIEW, ContentStatus.DRAFT] },
        },
        data: {
          status: ContentStatus.REJECTED,
          rejectionReason: 'Thiếu ảnh bìa',
        },
      });

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-draft-rej',
        title: 'Mạch draft bị từ chối',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-2', 'Chặng 2', [ContentStatus.PENDING_REVIEW], 'editor-1'),
      ]);
      prisma.learningPath.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      await service.reviewTrack(
        'track-draft-rej',
        {
          decision: ReviewLearningPathDecision.REJECT,
          reason: '  Cần sửa mô tả  ',
        },
        admin,
      );

      expect(prisma.curriculumTrack.updateMany).toHaveBeenLastCalledWith({
        where: {
          id: 'track-draft-rej',
          status: { in: [ContentStatus.PENDING_REVIEW, ContentStatus.DRAFT] },
        },
        data: {
          status: ContentStatus.REJECTED,
          rejectionReason: 'Cần sửa mô tả',
        },
      });
    });

    it('reviewTrack chặn 4-Eyes nếu người duyệt là tác giả mạch và REJECT đòi lý do', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-self',
        title: 'Mạch của Admin',
        status: ContentStatus.DRAFT,
        createdBy: 'admin-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-1', 'Chặng 1', [ContentStatus.PENDING_REVIEW], 'admin-1'),
      ]);
      await expect(
        service.reviewTrack(
          'track-self',
          { decision: ReviewLearningPathDecision.APPROVE },
          admin,
        ),
      ).rejects.toThrow(ForbiddenException);

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-1',
        title: 'Mạch Editor',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-1', 'Chặng 1', [ContentStatus.PENDING_REVIEW], 'editor-1'),
      ]);
      await expect(
        service.reviewTrack(
          'track-1',
          { decision: ReviewLearningPathDecision.REJECT, reason: '  ' },
          admin,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('ADMIN cố gửi duyệt mạch của tác giả khác → 403', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-other',
        title: 'Mạch người khác',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });

      await expect(
        service.batchTransitionTrackStages(
          'track-other',
          { targetStatus: BatchTrackTargetStatus.PENDING_REVIEW },
          admin,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('mạch không có chặng DRAFT nào → 400', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-empty',
        title: 'Mạch trống',
        status: ContentStatus.DRAFT,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([]);

      await expect(
        service.batchTransitionTrackStages(
          'track-empty',
          { targetStatus: BatchTrackTargetStatus.PENDING_REVIEW },
          editor,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('tất cả chặng DRAFT đều rỗng trên mạch PUBLISHED → updatedCount = 0 và không chạy $transaction', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-all-empty',
        title: 'Mạch đã xuất bản',
        status: ContentStatus.PUBLISHED,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        stage('p-1', 'Chặng 1', []),
        stage('p-2', 'Chặng 2', []),
      ]);

      const result = await service.batchTransitionTrackStages(
        'track-all-empty',
        { targetStatus: BatchTrackTargetStatus.PENDING_REVIEW },
        editor,
      );

      expect(result.updatedCount).toBe(0);
      expect(result.skipped).toHaveLength(2);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('mạch đã PUBLISHED thêm chặng mới: tự chuyển bài REJECTED của chính tác giả sang PENDING_REVIEW và bỏ qua chặng có bài DRAFT người khác hoặc ARCHIVED', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-mixed',
        title: 'Mạch hỗn hợp',
        status: ContentStatus.PUBLISHED,
        createdBy: 'editor-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'p-ok',
          title: 'Chặng hợp lệ',
          status: ContentStatus.DRAFT,
          chapters: [
            {
              id: 'ch-1',
              chapterLessons: [
                {
                  lesson: {
                    id: 'l-rejected-own',
                    title: 'Bài bị từ chối của tôi',
                    status: ContentStatus.REJECTED,
                    createdBy: 'editor-1',
                  },
                },
              ],
            },
          ],
        },
        {
          id: 'p-foreign-draft',
          title: 'Chặng chứa bài nháp người khác',
          status: ContentStatus.DRAFT,
          chapters: [
            {
              id: 'ch-2',
              chapterLessons: [
                {
                  lesson: {
                    id: 'l-foreign',
                    title: 'Bài nháp của người khác',
                    status: ContentStatus.DRAFT,
                    createdBy: 'other-editor',
                  },
                },
              ],
            },
          ],
        },
        {
          id: 'p-archived',
          title: 'Chặng chứa bài lưu trữ',
          status: ContentStatus.DRAFT,
          chapters: [
            {
              id: 'ch-3',
              chapterLessons: [
                {
                  lesson: {
                    id: 'l-arch',
                    title: 'Bài đã lưu trữ',
                    status: ContentStatus.ARCHIVED,
                    createdBy: 'editor-1',
                  },
                },
              ],
            },
          ],
        },
      ]);
      prisma.lesson.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.learningPath.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.batchTransitionTrackStages(
        'track-mixed',
        { targetStatus: BatchTrackTargetStatus.PENDING_REVIEW },
        editor,
      );

      expect(result.updatedIds).toEqual(['p-ok']);
      expect(result.skipped).toHaveLength(2);
      expect(result.skipped.map((s) => s.id)).toEqual([
        'p-foreign-draft',
        'p-archived',
      ]);
      expect(prisma.lesson.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['l-rejected-own'] } },
        data: { status: ContentStatus.PENDING_REVIEW },
      });
    });
  });

  describe('gửi duyệt & duyệt lộ trình học (submit & reviewPath)', () => {
    const editor = { userId: 'editor-1', role: 'MODERATOR' };
    const reviewer = { userId: 'admin-1', role: 'ADMIN' };

    const pathWithLessons = (
      overrides: Record<string, unknown>,
      statuses: ContentStatus[],
    ) => ({
      id: 'path-1',
      title: 'Lộ trình thử nghiệm',
      status: ContentStatus.DRAFT,
      createdBy: 'editor-1',
      trackId: 'track-1',
      chapters: [
        {
          id: 'ch-1',
          chapterLessons: statuses.map((status, idx) => ({
            lesson: { id: `l-${idx}`, title: `Bài ${idx + 1}`, status },
          })),
        },
      ],
      ...overrides,
    });

    it('gửi duyệt (PENDING_REVIEW) khi chưa có bài học → 400', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.DRAFT }, []),
      );

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PENDING_REVIEW },
          editor,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.learningPath.update).not.toHaveBeenCalled();
    });

    it('gửi duyệt đơn lẻ (PENDING_REVIEW) khi mạch cha còn DRAFT → 400', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons(
          {
            status: ContentStatus.DRAFT,
            trackId: 'track-1',
            track: { status: ContentStatus.DRAFT },
          },
          [ContentStatus.DRAFT],
        ),
      );

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PENDING_REVIEW },
          editor,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('gửi duyệt (PENDING_REVIEW) khi có bài học DRAFT → tự kéo bài DRAFT của tác giả sang PENDING_REVIEW', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        ...pathWithLessons(
          {
            status: ContentStatus.DRAFT,
            trackId: 'track-1',
            track: { status: ContentStatus.PUBLISHED },
          },
          [],
        ),
        chapters: [
          {
            id: 'ch-1',
            chapterLessons: [
              {
                lesson: {
                  id: 'l-draft',
                  title: 'Bài nháp',
                  status: ContentStatus.DRAFT,
                  createdBy: 'editor-1',
                },
              },
            ],
          },
        ],
      });
      prisma.lesson.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        title: 'Lộ trình thử nghiệm',
        status: ContentStatus.PENDING_REVIEW,
      });

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PENDING_REVIEW },
          editor,
        ),
      ).resolves.toMatchObject({ status: ContentStatus.PENDING_REVIEW });
      expect(prisma.lesson.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['l-draft'] } },
        data: { status: ContentStatus.PENDING_REVIEW },
      });
    });

    it('gửi duyệt chuyên đề độc lập chặn 400 nếu có bài DRAFT của tác giả khác hoặc ARCHIVED', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        ...pathWithLessons({ status: ContentStatus.DRAFT }, []),
        chapters: [
          {
            id: 'ch-1',
            chapterLessons: [
              {
                lesson: {
                  id: 'l-other-draft',
                  title: 'Bài nháp người khác',
                  status: ContentStatus.DRAFT,
                  createdBy: 'other-editor',
                },
              },
            ],
          },
        ],
      });

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PENDING_REVIEW },
          editor,
        ),
      ).rejects.toThrow(BadRequestException);

      prisma.learningPath.findUnique.mockResolvedValueOnce({
        ...pathWithLessons({ status: ContentStatus.DRAFT }, []),
        chapters: [
          {
            id: 'ch-1',
            chapterLessons: [
              {
                lesson: {
                  id: 'l-arch',
                  title: 'Bài lưu trữ',
                  status: ContentStatus.ARCHIVED,
                  createdBy: 'editor-1',
                },
              },
            ],
          },
        ],
      });

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PENDING_REVIEW },
          editor,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('batchTransitionTrackStages PUBLISHED: chặn MODERATOR (403), chặn All-or-Nothing nếu có chặng thiếu bài, cho ADMIN xuất bản đồng bộ track + chặng + bài DRAFT/REJECTED của chính mình', async () => {
      const adminActor = { userId: 'admin-1', role: UserRole.ADMIN };
      const buildStage = (
        id: string,
        title: string,
        lessonStatuses: ContentStatus[],
        lessonCreator = 'admin-1',
      ) => ({
        id,
        title,
        status: ContentStatus.DRAFT,
        createdBy: lessonCreator,
        chapters: [
          {
            id: `ch-${id}`,
            chapterLessons: lessonStatuses.map((status, idx) => ({
              lesson: {
                id: `${id}-l-${idx}`,
                title: `Bài ${idx + 1}`,
                status,
                createdBy: lessonCreator,
              },
            })),
          },
        ],
      });

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-admin',
        title: 'Mạch Admin',
        status: ContentStatus.DRAFT,
        createdBy: 'admin-1',
      });
      await expect(
        service.batchTransitionTrackStages(
          'track-admin',
          { targetStatus: BatchTrackTargetStatus.PUBLISHED },
          editor,
        ),
      ).rejects.toThrow(ForbiddenException);

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-admin',
        title: 'Mạch Admin',
        status: ContentStatus.DRAFT,
        createdBy: 'admin-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        buildStage('p-1', 'Chặng đủ', [ContentStatus.DRAFT], 'admin-1'),
        buildStage('p-2', 'Chặng rỗng', [], 'admin-1'),
      ]);
      await expect(
        service.batchTransitionTrackStages(
          'track-admin',
          { targetStatus: BatchTrackTargetStatus.PUBLISHED },
          adminActor,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$transaction).not.toHaveBeenCalled();

      prisma.curriculumTrack.findUnique.mockResolvedValueOnce({
        id: 'track-admin',
        title: 'Mạch Admin',
        status: ContentStatus.DRAFT,
        createdBy: 'admin-1',
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        buildStage('p-1', 'Chặng 1', [ContentStatus.DRAFT], 'admin-1'),
        {
          ...buildStage('p-2', 'Chặng 2', [ContentStatus.REJECTED], 'admin-1'),
          status: ContentStatus.REJECTED,
        },
      ]);
      prisma.lesson.updateMany.mockResolvedValueOnce({ count: 2 });
      prisma.learningPath.updateMany.mockResolvedValueOnce({ count: 2 });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.batchTransitionTrackStages(
        'track-admin',
        { targetStatus: BatchTrackTargetStatus.PUBLISHED },
        adminActor,
      );
      expect(result).toEqual({
        trackId: 'track-admin',
        trackTitle: 'Mạch Admin',
        targetStatus: BatchTrackTargetStatus.PUBLISHED,
        totalDraftStages: 2,
        updatedCount: 2,
        updatedIds: ['p-1', 'p-2'],
        skipped: [],
        autoSubmittedLessonCount: 2,
      });
      expect(prisma.lesson.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p-1-l-0', 'p-2-l-0'] } },
        data: {
          status: ContentStatus.PUBLISHED,
          publishedAt: expect.any(Date),
          rejectionReason: null,
        },
      });
      expect(prisma.learningPath.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p-1', 'p-2'] } },
        data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
      });
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'track-admin',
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
    });

    it('updatePath: MODERATOR bị chặn 403 khi tự đặt PUBLISHED; ADMIN xuất bản thẳng được khi mạch cha đã PUBLISHED (kèm tự xuất bản bài DRAFT/REJECTED của chính mình)', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons(
          {
            status: ContentStatus.DRAFT,
            trackId: 'track-pub',
            track: { status: ContentStatus.PUBLISHED },
            createdBy: 'editor-1',
          },
          [ContentStatus.PUBLISHED],
        ),
      );
      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PUBLISHED },
          editor,
        ),
      ).rejects.toThrow(ForbiddenException);

      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons(
          {
            status: ContentStatus.DRAFT,
            trackId: 'track-draft',
            track: { status: ContentStatus.DRAFT },
            createdBy: 'admin-1',
          },
          [ContentStatus.PUBLISHED],
        ),
      );
      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PUBLISHED },
          reviewer,
        ),
      ).rejects.toThrow(BadRequestException);

      prisma.learningPath.findUnique.mockResolvedValueOnce({
        ...pathWithLessons(
          {
            status: ContentStatus.REJECTED,
            trackId: 'track-pub',
            track: { status: ContentStatus.PUBLISHED },
            createdBy: 'admin-1',
          },
          [],
        ),
        chapters: [
          {
            id: 'ch-1',
            chapterLessons: [
              {
                lesson: {
                  id: 'l-admin-draft',
                  title: 'Bài nháp Admin',
                  status: ContentStatus.DRAFT,
                  createdBy: 'admin-1',
                },
              },
              {
                lesson: {
                  id: 'l-admin-rej',
                  title: 'Bài bị trả Admin',
                  status: ContentStatus.REJECTED,
                  createdBy: 'admin-1',
                },
              },
            ],
          },
        ],
      });
      prisma.lesson.updateMany.mockResolvedValueOnce({ count: 2 });
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.PUBLISHED,
        rejectionReason: null,
      });

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PUBLISHED },
          reviewer,
        ),
      ).resolves.toMatchObject({ status: ContentStatus.PUBLISHED });
      expect(prisma.lesson.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['l-admin-draft', 'l-admin-rej'] } },
        data: {
          status: ContentStatus.PUBLISHED,
          publishedAt: expect.any(Date),
          rejectionReason: null,
        },
      });
      expect(prisma.learningPath.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'path-1' },
          data: expect.objectContaining({
            status: ContentStatus.PUBLISHED,
            rejectionReason: null,
          }),
        }),
      );
    });

    it('reviewPath chặn 400 nếu lộ trình không ở trạng thái PENDING_REVIEW', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.DRAFT }, [
          ContentStatus.PUBLISHED,
        ]),
      );

      await expect(
        service.reviewPath(
          'path-1',
          { decision: ReviewLearningPathDecision.APPROVE },
          reviewer,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('reviewPath kiểm tra 4-Eyes: tự duyệt lộ trình do chính mình tạo → 403', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons(
          { status: ContentStatus.PENDING_REVIEW, createdBy: 'admin-1' },
          [ContentStatus.PUBLISHED],
        ),
      );

      await expect(
        service.reviewPath(
          'path-1',
          { decision: ReviewLearningPathDecision.APPROVE },
          reviewer,
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.learningPath.update).not.toHaveBeenCalled();
    });

    it('reviewPath APPROVE khi còn bài học chưa PUBLISHED → 400', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.PENDING_REVIEW }, [
          ContentStatus.PUBLISHED,
          ContentStatus.DRAFT,
        ]),
      );

      await expect(
        service.reviewPath(
          'path-1',
          { decision: ReviewLearningPathDecision.APPROVE },
          reviewer,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.learningPath.update).not.toHaveBeenCalled();
    });

    it('reviewPath APPROVE duyệt lô bài PENDING_REVIEW kèm theo (chỉ chặn bài DRAFT chưa gửi duyệt)', async () => {
      prisma.learningPath.findUnique
        .mockResolvedValueOnce({
          ...pathWithLessons(
            { status: ContentStatus.PENDING_REVIEW, trackId: 'track-1' },
            [],
          ),
          chapters: [
            {
              id: 'ch-1',
              chapterLessons: [
                {
                  lesson: {
                    id: 'l-pub',
                    title: 'Bài đã xuất bản',
                    status: ContentStatus.PUBLISHED,
                    createdBy: 'editor-1',
                  },
                },
                {
                  lesson: {
                    id: 'l-pend',
                    title: 'Bài chờ duyệt',
                    status: ContentStatus.PENDING_REVIEW,
                    createdBy: 'editor-1',
                  },
                },
              ],
            },
          ],
        })
        .mockResolvedValueOnce(
          pathWithLessons(
            { status: ContentStatus.PUBLISHED, trackId: 'track-1' },
            [ContentStatus.PUBLISHED, ContentStatus.PUBLISHED],
          ),
        );
      prisma.lesson.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.PUBLISHED,
      });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.reviewPath(
        'path-1',
        { decision: ReviewLearningPathDecision.APPROVE },
        reviewer,
      );

      expect(result).toMatchObject({ status: ContentStatus.PUBLISHED });
      expect(prisma.lesson.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['l-pend'] } },
        data: { status: ContentStatus.PUBLISHED },
      });
    });

    it('reviewPath APPROVE thành công tự xuất bản curriculumTrack cha đang DRAFT', async () => {
      prisma.learningPath.findUnique
        .mockResolvedValueOnce(
          pathWithLessons(
            { status: ContentStatus.PENDING_REVIEW, trackId: 'track-1' },
            [ContentStatus.PUBLISHED],
          ),
        )
        .mockResolvedValueOnce(
          pathWithLessons(
            { status: ContentStatus.PUBLISHED, trackId: 'track-1' },
            [ContentStatus.PUBLISHED],
          ),
        );
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.PUBLISHED,
      });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await service.reviewPath(
        'path-1',
        { decision: ReviewLearningPathDecision.APPROVE },
        reviewer,
      );

      expect(result).toMatchObject({ status: ContentStatus.PUBLISHED });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.learningPath.update).toHaveBeenCalledWith({
        where: { id: 'path-1' },
        data: { status: ContentStatus.PUBLISHED, rejectionReason: null },
      });
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'track-1',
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
    });

    it('reviewPath REJECT thiếu lý do → 400', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.PENDING_REVIEW }, [
          ContentStatus.DRAFT,
        ]),
      );

      await expect(
        service.reviewPath(
          'path-1',
          { decision: ReviewLearningPathDecision.REJECT, reason: '   ' },
          reviewer,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.learningPath.update).not.toHaveBeenCalled();
    });

    it('reviewPath REJECT có lý do → lưu trạng thái REJECTED kèm rejectionReason vào DB', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.PENDING_REVIEW }, [
          ContentStatus.DRAFT,
        ]),
      );
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.REJECTED,
        rejectionReason: 'Cần bổ sung mô tả chương 1',
      });

      const result = await service.reviewPath(
        'path-1',
        {
          decision: ReviewLearningPathDecision.REJECT,
          reason: '  Cần bổ sung mô tả chương 1  ',
        },
        reviewer,
      );

      expect(prisma.learningPath.update).toHaveBeenCalledWith({
        where: { id: 'path-1' },
        data: {
          status: ContentStatus.REJECTED,
          rejectionReason: 'Cần bổ sung mô tả chương 1',
        },
      });
      expect(result).toMatchObject({
        id: 'path-1',
        status: ContentStatus.REJECTED,
        rejectionReason: 'Cần bổ sung mô tả chương 1',
      });
    });

    it('updatePath gửi duyệt lại từ REJECTED sang PENDING_REVIEW tự xóa rejectionReason', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons(
          {
            status: ContentStatus.REJECTED,
            trackId: 'track-1',
            track: { status: ContentStatus.PUBLISHED },
            rejectionReason: 'Thiếu nội dung',
          },
          [ContentStatus.PUBLISHED],
        ),
      );
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        title: 'Lộ trình thử nghiệm',
        status: ContentStatus.PENDING_REVIEW,
        rejectionReason: null,
      });

      await service.updatePath(
        'path-1',
        { status: ContentStatus.PENDING_REVIEW },
        editor,
      );

      expect(prisma.learningPath.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'path-1' },
          data: expect.objectContaining({
            status: ContentStatus.PENDING_REVIEW,
            rejectionReason: null,
          }),
        }),
      );
    });

    it('updatePath chặn 409 khi lưu trữ lẻ chặng đang là điều kiện tiên quyết của chặng PUBLISHED khác', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.PUBLISHED }, [
          ContentStatus.PUBLISHED,
        ]),
      );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([
        { id: 'path-2', title: 'Chặng 2 kế tiếp' },
      ]);

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.ARCHIVED },
          reviewer,
        ),
      ).rejects.toThrow(ConflictException);
      expect(prisma.learningPath.update).not.toHaveBeenCalled();
    });

    it('updatePath cho phép lưu trữ lẻ chặng khi không có chặng PUBLISHED nào phụ thuộc', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.PUBLISHED }, [
          ContentStatus.PUBLISHED,
        ]),
      );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      prisma.learningPath.findMany.mockResolvedValueOnce([]);
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.ARCHIVED,
      });

      await expect(
        service.updatePath(
          'path-1',
          {
            status: ContentStatus.ARCHIVED,
            archiveReason: 'Cập nhật nội dung',
          },
          reviewer,
        ),
      ).resolves.toMatchObject({
        id: 'path-1',
        status: ContentStatus.ARCHIVED,
      });
      expect(prisma.learningPath.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'path-1' },
          data: expect.objectContaining({
            status: ContentStatus.ARCHIVED,
            rejectionReason: 'Cập nhật nội dung',
          }),
        }),
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        {
          kind: ReviewedContentKind.LEARNING_PATH,
          archived: true,
          contentId: 'path-1',
          title: 'Lộ trình thử nghiệm',
          authorId: 'editor-1',
          actorId: reviewer.userId,
          reason: 'Cập nhật nội dung',
          linkUrl: '/authors?type=LEARNING_PATH',
        },
      );
    });

    it('updatePath ARCHIVED -> PUBLISHED: chặn 409 nếu chặng tiên quyết còn ARCHIVED', async () => {
      prisma.learningPath.findUnique
        .mockResolvedValueOnce(
          pathWithLessons(
            {
              status: ContentStatus.ARCHIVED,
              prerequisitePathId: 'path-prereq',
            },
            [ContentStatus.PUBLISHED],
          ),
        )
        .mockResolvedValueOnce({
          id: 'path-prereq',
          title: 'Chặng 1 tiên quyết',
          status: ContentStatus.ARCHIVED,
        });
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PUBLISHED },
          reviewer,
        ),
      ).rejects.toThrow(ConflictException);
      expect(prisma.learningPath.update).not.toHaveBeenCalled();
    });

    it('updatePath ARCHIVED -> PUBLISHED: tự khôi phục track cha ARCHIVED trong $transaction, không ép xuất bản bài DRAFT và phát ARCHIVE_CHANGED', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons(
          {
            status: ContentStatus.ARCHIVED,
            trackId: 'track-arch',
            track: { status: ContentStatus.ARCHIVED },
            prerequisitePathId: null,
          },
          [ContentStatus.DRAFT],
        ),
      );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        title: 'Lộ trình thử nghiệm',
        status: ContentStatus.PUBLISHED,
      });

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PUBLISHED },
          reviewer,
        ),
      ).resolves.toMatchObject({
        id: 'path-1',
        status: ContentStatus.PUBLISHED,
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: { id: 'track-arch', status: ContentStatus.ARCHIVED },
        data: { status: ContentStatus.PUBLISHED },
      });
      expect(prisma.lesson.updateMany).not.toHaveBeenCalled();
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        {
          kind: ReviewedContentKind.LEARNING_PATH,
          archived: false,
          contentId: 'path-1',
          title: 'Lộ trình thử nghiệm',
          authorId: 'editor-1',
          actorId: reviewer.userId,
          reason: null,
          linkUrl: '/authors?type=LEARNING_PATH',
        },
      );
    });
  });

  describe('giới hạn nội dung PUBLISHED cho khách (M5)', () => {
    it('findAllPaths({ publishedOnly: true }) lọc lộ trình, bài học và successorPaths theo PUBLISHED', async () => {
      prisma.learningPath.findMany.mockResolvedValueOnce([]);

      await service.findAllPaths({ publishedOnly: true });

      expect(prisma.learningPath.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: ContentStatus.PUBLISHED,
            OR: [
              { trackId: null },
              { track: { status: ContentStatus.PUBLISHED } },
            ],
          },
          include: expect.objectContaining({
            successorPaths: expect.objectContaining({
              where: { status: ContentStatus.PUBLISHED },
            }),
            chapters: expect.objectContaining({
              include: expect.objectContaining({
                chapterLessons: expect.objectContaining({
                  where: { lesson: { status: ContentStatus.PUBLISHED } },
                }),
              }),
            }),
          }),
        }),
      );
    });

    it('findPathById({ publishedOnly: true }) ném 404 với lộ trình chưa xuất bản hoặc mạch cha chưa xuất bản', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-draft',
        status: ContentStatus.DRAFT,
      });

      await expect(
        service.findPathById('path-draft', { publishedOnly: true }),
      ).rejects.toThrow(NotFoundException);

      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-in-draft-track',
        status: ContentStatus.PUBLISHED,
        trackId: 'track-draft',
        track: { status: ContentStatus.DRAFT },
      });

      await expect(
        service.findPathById('path-in-draft-track', { publishedOnly: true }),
      ).rejects.toThrow(NotFoundException);

      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-pub',
        status: ContentStatus.PUBLISHED,
      });

      await expect(
        service.findPathById('path-pub', { publishedOnly: true }),
      ).resolves.toMatchObject({
        id: 'path-pub',
        status: ContentStatus.PUBLISHED,
      });
    });

    it('grandfathering: findAllPaths({ publishedOnly: true, actor }) trả thêm lộ trình ARCHIVED đã ghi danh, không trả DRAFT/PENDING_REVIEW', async () => {
      prisma.learningPath.findMany.mockResolvedValueOnce([]);

      await service.findAllPaths({
        publishedOnly: true,
        actor: { userId: 'learner-1', role: 'USER' },
      });

      expect(prisma.learningPath.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              {
                status: ContentStatus.PUBLISHED,
                OR: [
                  { trackId: null },
                  { track: { status: ContentStatus.PUBLISHED } },
                ],
              },
              {
                status: {
                  in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                },
                OR: [
                  { trackId: null },
                  {
                    track: {
                      status: {
                        in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                      },
                    },
                  },
                ],
                enrollments: { some: { userId: 'learner-1' } },
              },
            ],
          },
        }),
      );
    });

    it('grandfathering: findPathById({ publishedOnly: true, actor }) cho học viên đã ghi danh đọc lộ trình/mạch ARCHIVED, chặn người mới và chặn DRAFT', async () => {
      const learner = { userId: 'learner-1', role: 'USER' };

      // Đã ghi danh -> đọc được lộ trình ARCHIVED
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-arch',
        status: ContentStatus.ARCHIVED,
        trackId: null,
      });
      prisma.learningPathEnrollment.findUnique.mockResolvedValueOnce({
        id: 'enr-1',
      });
      await expect(
        service.findPathById('path-arch', {
          publishedOnly: true,
          actor: learner,
        }),
      ).resolves.toMatchObject({ id: 'path-arch' });

      // Đã ghi danh -> đọc được lộ trình thuộc mạch ARCHIVED
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-in-arch-track',
        status: ContentStatus.PUBLISHED,
        trackId: 'track-arch',
        track: { status: ContentStatus.ARCHIVED },
      });
      prisma.learningPathEnrollment.findUnique.mockResolvedValueOnce({
        id: 'enr-2',
      });
      await expect(
        service.findPathById('path-in-arch-track', {
          publishedOnly: true,
          actor: learner,
        }),
      ).resolves.toMatchObject({ id: 'path-in-arch-track' });

      // Chưa ghi danh -> 404
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-arch-new',
        status: ContentStatus.ARCHIVED,
        trackId: null,
      });
      prisma.learningPathEnrollment.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.findPathById('path-arch-new', {
          publishedOnly: true,
          actor: learner,
        }),
      ).rejects.toThrow(NotFoundException);

      // DRAFT / PENDING_REVIEW -> tuyệt đối 404 kể cả có actor
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-pending',
        status: ContentStatus.PENDING_REVIEW,
        trackId: null,
      });
      await expect(
        service.findPathById('path-pending', {
          publishedOnly: true,
          actor: learner,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.learningPathEnrollment.findUnique).toHaveBeenCalledTimes(3);

      // Lộ trình PUBLISHED thuộc mạch DRAFT -> 404
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-in-draft-track',
        status: ContentStatus.PUBLISHED,
        trackId: 'track-draft',
        track: { status: ContentStatus.DRAFT },
      });
      await expect(
        service.findPathById('path-in-draft-track', {
          publishedOnly: true,
          actor: learner,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.learningPathEnrollment.findUnique).toHaveBeenCalledTimes(3);
    });
  });
});
