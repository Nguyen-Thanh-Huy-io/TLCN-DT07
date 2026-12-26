import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ContentStatus, LearningPathType } from '@prisma/client';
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
      delete: jest.fn(),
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
    chapterQuiz: {
      deleteMany: jest.fn(),
      create: jest.fn(({ data }: { data: object }) => ({
        id: 'cq-1',
        ...data,
      })),
    },
    quiz: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn((ops: unknown) =>
      typeof ops === 'function'
        ? (ops as (tx: unknown) => Promise<unknown>)(prisma)
        : Promise.all(ops as Promise<unknown>[]),
    ),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.chapter.findUnique.mockResolvedValue({ id: 'ch-1' });
    const moduleRef = await Test.createTestingModule({
      providers: [
        LearningPathService,
        SlugService,
        { provide: PathPrerequisitePolicy, useValue: mockPrerequisitePolicy },
        { provide: PrismaService, useValue: prisma },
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

      prisma.learningPath.findUnique.mockResolvedValueOnce({ id: 'path-1' });
      await expect(service.deletePath('path-1')).resolves.toMatchObject({
        success: true,
      });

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

      const res = await service.setChapterQuizzes('ch-1', [
        { quizId: 'quiz-1', passScore: 75, isRequired: true },
        { quizId: 'quiz-1', passScore: 90, isRequired: false },
        { quizId: 'quiz-2', passScore: null, isRequired: false },
      ]);

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.chapterQuiz.deleteMany).toHaveBeenCalledWith({
        where: { chapterId: 'ch-1' },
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

    it('ADMIN và SUPERADMIN vẫn thao tác được trên bản ghi có createdBy = null', async () => {
      prisma.curriculumTrack.findUnique.mockResolvedValue({
        id: 'track-sys',
        createdBy: null,
      });
      prisma.curriculumTrack.update.mockResolvedValue({
        id: 'track-sys',
        title: 'Cập nhật',
      });

      await expect(
        service.updateTrack('track-sys', { title: 'Cập nhật' }, admin),
      ).resolves.toMatchObject({ id: 'track-sys' });
      await expect(
        service.updateTrack('track-sys', { title: 'Cập nhật' }, superAdmin),
      ).resolves.toMatchObject({ id: 'track-sys' });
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

    it('gửi duyệt (PENDING_REVIEW) khi có bài học (kể cả còn DRAFT) → thành công', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.DRAFT }, [ContentStatus.DRAFT]),
      );
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.PENDING_REVIEW,
      });

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PENDING_REVIEW },
          editor,
        ),
      ).resolves.toMatchObject({ status: ContentStatus.PENDING_REVIEW });
    });

    it('updatePath sang PUBLISHED tự xuất bản curriculumTrack cha đang DRAFT (nhánh không có prerequisitePathId)', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons(
          { status: ContentStatus.DRAFT, trackId: 'track-draft' },
          [ContentStatus.PUBLISHED],
        ),
      );
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.PUBLISHED,
        trackId: 'track-draft',
      });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      await expect(
        service.updatePath(
          'path-1',
          { status: ContentStatus.PUBLISHED },
          reviewer,
        ),
      ).resolves.toMatchObject({ status: ContentStatus.PUBLISHED });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: { id: 'track-draft', status: ContentStatus.DRAFT },
        data: { status: ContentStatus.PUBLISHED },
      });
    });

    it('updatePath sang PUBLISHED có prerequisitePathId dùng chung transaction và tự xuất bản track cha', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.DRAFT, trackId: 'track-old' }, [
          ContentStatus.PUBLISHED,
        ]),
      );
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.PUBLISHED,
        trackId: 'track-new',
      });
      prisma.curriculumTrack.updateMany.mockResolvedValueOnce({ count: 1 });

      await service.updatePath(
        'path-1',
        {
          status: ContentStatus.PUBLISHED,
          trackId: 'track-new',
          prerequisitePathId: 'path-0',
        },
        reviewer,
      );

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(
        mockPrerequisitePolicy.acquirePrerequisiteDagLock,
      ).toHaveBeenCalledWith(prisma);
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: { id: 'track-new', status: ContentStatus.DRAFT },
        data: { status: ContentStatus.PUBLISHED },
      });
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
        data: { status: ContentStatus.PUBLISHED },
      });
      expect(prisma.curriculumTrack.updateMany).toHaveBeenCalledWith({
        where: { id: 'track-1', status: ContentStatus.DRAFT },
        data: { status: ContentStatus.PUBLISHED },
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

    it('reviewPath REJECT có lý do → trả lộ trình về DRAFT kèm rejectionReason', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce(
        pathWithLessons({ status: ContentStatus.PENDING_REVIEW }, [
          ContentStatus.DRAFT,
        ]),
      );
      prisma.learningPath.update.mockResolvedValueOnce({
        id: 'path-1',
        status: ContentStatus.DRAFT,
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
        data: { status: ContentStatus.DRAFT },
      });
      expect(result).toMatchObject({
        id: 'path-1',
        status: ContentStatus.DRAFT,
        rejectionReason: 'Cần bổ sung mô tả chương 1',
      });
    });
  });

  describe('giới hạn nội dung PUBLISHED cho khách (M5)', () => {
    it('findAllPaths({ publishedOnly: true }) lọc lộ trình, bài học và successorPaths theo PUBLISHED', async () => {
      prisma.learningPath.findMany.mockResolvedValueOnce([]);

      await service.findAllPaths({ publishedOnly: true });

      expect(prisma.learningPath.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: ContentStatus.PUBLISHED },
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

    it('findPathById({ publishedOnly: true }) ném 404 với lộ trình chưa xuất bản và trả lộ trình PUBLISHED', async () => {
      prisma.learningPath.findUnique.mockResolvedValueOnce({
        id: 'path-draft',
        status: ContentStatus.DRAFT,
      });

      await expect(
        service.findPathById('path-draft', { publishedOnly: true }),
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
  });
});
