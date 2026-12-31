import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { ContentStatus, QuizStatus, UserRole } from '@prisma/client';
import { ACCESS_MESSAGES } from '../common/access/access.constant';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewedContentKind,
} from '../common/constants/content-review-events.constant';
import { PrismaService } from '../common/services/prisma.service';
import {
  DEFAULT_QUESTION_POINTS,
  DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
  QuizListStatus,
} from './quiz.constant';
import { QUIZ_LIFECYCLE_MESSAGES } from './quiz-lifecycle.policy';
import { QuizService } from './quiz.service';
import { QuizQuestionType } from './types/quiz-question.types';

const bankQuestion = (id: string, overrides: object = {}) => ({
  id,
  type: QuizQuestionType.TRUE_FALSE,
  prompt: `Câu ${id}`,
  explanation: null,
  data: { correctAnswer: true },
  ...overrides,
});

const storedQuiz = (overrides: object = {}) => ({
  id: 'quiz-1',
  title: null,
  description: null,
  status: QuizStatus.DRAFT,
  passingScorePercent: null,
  timeLimitMinutes: null,
  createdBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  topics: [],
  quizQuestions: [],
  _count: { attempts: 0, quizQuestions: 0 },
  stageExamPaths: [],
  chapterQuizzes: [],
  ...overrides,
});

const link = (
  id: string,
  displayOrder: number,
  question = bankQuestion(id),
) => ({
  quizId: 'quiz-1',
  questionId: id,
  displayOrder,
  points: 5,
  question,
});

describe('QuizService — đề thi theo chủ đề, câu hỏi lấy từ Ngân hàng', () => {
  let service: QuizService;
  const prisma = {
    quiz: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    quizQuestion: { deleteMany: jest.fn(), createMany: jest.fn() },
    authUser: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) =>
      fn(prisma),
    ),
  };
  const eventEmitter = {
    emit: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.quiz.findUnique.mockResolvedValue(storedQuiz());
    prisma.quiz.create.mockResolvedValue({ id: 'quiz-1' });
    prisma.authUser.findUnique.mockResolvedValue(null);
    const moduleRef = await Test.createTestingModule({
      providers: [
        QuizService,
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: eventEmitter },
      ],
    }).compile();
    service = moduleRef.get(QuizService);
  });

  describe('đọc đề', () => {
    it('câu hỏi dựng từ ngân hàng theo thứ tự trong đề, kèm điểm của đề', async () => {
      prisma.quiz.findUnique.mockResolvedValue(
        storedQuiz({
          status: QuizStatus.ACTIVE,
          quizQuestions: [link('q1', 0), link('q2', 1)],
        }),
      );

      const quiz = await service.findById('quiz-1');

      expect(quiz.questions.map((q) => q.id)).toEqual(['q1', 'q2']);
      expect(quiz.questions[0]).toMatchObject({
        type: QuizQuestionType.TRUE_FALSE,
        correctAnswer: true,
        points: 5,
      });
      expect(quiz).toMatchObject({
        questionCount: 2,
        status: QuizListStatus.ACTIVE,
        passingScorePercent: DEFAULT_QUIZ_PASSING_SCORE_PERCENT,
      });
      expect(quiz).not.toHaveProperty('quizQuestions');
    });

    it('câu định dạng cũ được chuẩn hoá; câu không chấm được (MAP) bị bỏ qua', async () => {
      prisma.quiz.findUnique.mockResolvedValue(
        storedQuiz({
          quizQuestions: [
            link(
              'cu',
              0,
              bankQuestion('cu', {
                type: 'TRUE_FALSE',
                data: { options: ['Đúng', 'Sai'], correctAnswer: 'Sai' },
              }),
            ),
            link(
              'ban-do',
              1,
              bankQuestion('ban-do', { type: 'MAP', data: {} }),
            ),
          ],
        }),
      );

      const quiz = await service.findById('quiz-1');

      expect(quiz.questions).toHaveLength(1);
      expect(quiz.questions[0]).toMatchObject({
        id: 'cu',
        correctAnswer: false,
      });
    });

    it('tên và nhãn chủ đề dựng từ các chủ đề của đề', async () => {
      prisma.quiz.findUnique.mockResolvedValue(
        storedQuiz({
          topics: [
            { id: 't-1', name: 'Nhà Trần', slug: 'nha-tran' },
            { id: 't-2', name: 'Nhà Lý', slug: 'nha-ly' },
          ],
        }),
      );

      await expect(service.findById('quiz-1')).resolves.toMatchObject({
        title: 'Đề khảo thí: Nhà Trần',
        topicTitle: 'Nhà Trần, Nhà Lý',
      });
    });

    it('đề chưa có câu nào là bản nháp; đề không tồn tại → 404', async () => {
      await expect(service.findById('quiz-1')).resolves.toMatchObject({
        questionCount: 0,
        status: QuizListStatus.DRAFT,
      });

      prisma.quiz.findUnique.mockResolvedValue(null);
      await expect(service.findById('khong-co')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lọc trạng thái làm ngay trong truy vấn (không lọc sau khi đã phân trang)', async () => {
      prisma.quiz.findMany.mockResolvedValue([]);
      prisma.quiz.count.mockResolvedValue(0);

      await service.findAll({
        status: QuizListStatus.DRAFT,
        page: 2,
        limit: 10,
      });

      expect(prisma.quiz.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: QuizStatus.DRAFT },
          skip: 10,
          take: 10,
        }),
      );
    });
  });

  describe('tạo / sửa đề — chỉ chọn câu từ ngân hàng', () => {
    it('tạo đề: gắn câu theo thứ tự, bỏ câu chọn trùng, điểm mặc định', async () => {
      await service.createStandalone({
        title: 'Đề 15 phút',
        topicIds: ['t-1'],
        questionIds: ['q2', 'q1', 'q2'],
      });

      expect(prisma.quiz.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            topics: { connect: [{ id: 't-1' }] },
            quizQuestions: {
              create: [
                {
                  questionId: 'q2',
                  displayOrder: 0,
                  points: DEFAULT_QUESTION_POINTS,
                },
                {
                  questionId: 'q1',
                  displayOrder: 1,
                  points: DEFAULT_QUESTION_POINTS,
                },
              ],
            },
          }),
        }),
      );
    });

    it('sửa đề kèm danh sách câu: thay toàn bộ câu trong 1 transaction', async () => {
      await service.updateStandalone('quiz-1', {
        questionItems: [{ questionId: 'q3', points: 20 }],
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.quizQuestion.deleteMany).toHaveBeenCalledWith({
        where: { quizId: 'quiz-1' },
      });
      expect(prisma.quizQuestion.createMany).toHaveBeenCalledWith({
        data: [
          { quizId: 'quiz-1', questionId: 'q3', displayOrder: 0, points: 20 },
        ],
      });
    });

    it('sửa đề không gửi câu hỏi thì giữ nguyên câu hiện có', async () => {
      await service.updateStandalone('quiz-1', { title: 'Tên mới' });

      expect(prisma.quizQuestion.deleteMany).not.toHaveBeenCalled();
      expect(prisma.quiz.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ title: 'Tên mới' }),
        }),
      );
    });
  });

  describe('quyền sở hữu & người tạo (createdBy / creatorName)', () => {
    const editor = { userId: 'ed-1', role: UserRole.MODERATOR };
    const admin = { userId: 'adm-1', role: UserRole.ADMIN };

    it('createStandalone lưu đúng createdBy từ actor', async () => {
      await service.createStandalone({ title: 'Đề của editor' }, editor);

      expect(prisma.quiz.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            createdBy: 'ed-1',
          }),
        }),
      );
    });

    it('MODERATOR được sửa/xóa đề của chính mình', async () => {
      prisma.quiz.findUnique.mockResolvedValue(
        storedQuiz({ createdBy: 'ed-1' }),
      );
      prisma.quiz.update.mockResolvedValue({ id: 'quiz-1' });
      prisma.quiz.delete.mockResolvedValue({ id: 'quiz-1' });

      await expect(
        service.updateStandalone('quiz-1', { title: 'Sửa đề mình' }, editor),
      ).resolves.toBeDefined();
      await expect(service.removeById('quiz-1', editor)).resolves.toMatchObject(
        { success: true },
      );
    });

    it('MODERATOR bị chặn 403 khi sửa/xóa đề của người khác hoặc đề cũ createdBy = null', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2' }),
      );
      await expect(
        service.updateStandalone('quiz-1', { title: 'Hack' }, editor),
      ).rejects.toThrow(ForbiddenException);

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2' }),
      );
      await expect(service.removeById('quiz-1', editor)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: null }),
      );
      await expect(
        service.updateStandalone('quiz-1', { title: 'Hack legacy' }, editor),
      ).rejects.toThrow(ForbiddenException);

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: null }),
      );
      await expect(service.removeById('quiz-1', editor)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('ADMIN được đọc (chỉ đọc) đề ACTIVE/ARCHIVED của người khác nhưng bị chặn 403 với DRAFT, sửa/xóa', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2', status: QuizStatus.ACTIVE }),
      );
      await expect(service.findById('quiz-1', admin)).resolves.toMatchObject({
        status: QuizStatus.ACTIVE,
        createdBy: 'ed-2',
      });

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2', status: QuizStatus.ARCHIVED }),
      );
      await expect(service.findById('quiz-1', admin)).resolves.toMatchObject({
        status: QuizStatus.ARCHIVED,
        createdBy: 'ed-2',
      });

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2', status: QuizStatus.DRAFT }),
      );
      await expect(service.findById('quiz-1', admin)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: null, status: QuizStatus.DRAFT }),
      );
      await expect(service.findById('quiz-1', admin)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2', status: QuizStatus.ACTIVE }),
      );
      await expect(service.findById('quiz-1', editor)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2' }),
      );
      await expect(
        service.updateStandalone('quiz-1', { title: 'Admin sửa' }, admin),
      ).rejects.toThrow(ForbiddenException);

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2' }),
      );
      await expect(service.removeById('quiz-1', admin)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: null }),
      );
      await expect(
        service.updateStandalone(
          'quiz-1',
          { title: 'Admin sửa legacy' },
          admin,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('ADMIN được sửa/xóa đề của chính mình', async () => {
      prisma.quiz.findUnique.mockResolvedValue(
        storedQuiz({ createdBy: 'adm-1' }),
      );
      prisma.quiz.update.mockResolvedValue({ id: 'quiz-1' });
      prisma.quiz.delete.mockResolvedValue({ id: 'quiz-1' });

      await expect(
        service.updateStandalone('quiz-1', { title: 'Admin sửa mình' }, admin),
      ).resolves.toBeDefined();
      await expect(service.removeById('quiz-1', admin)).resolves.toMatchObject({
        success: true,
      });
    });

    it('findAll lọc theo createdBy với cả MODERATOR và ADMIN; SUPERADMIN xem tổng thể', async () => {
      prisma.quiz.findMany.mockResolvedValue([]);
      prisma.quiz.count.mockResolvedValue(0);

      await service.findAll({}, editor);
      expect(prisma.quiz.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ createdBy: 'ed-1' }),
        }),
      );

      await service.findAll({}, admin);
      expect(prisma.quiz.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ createdBy: 'adm-1' }),
        }),
      );

      await service.findAll({}, { userId: 'sa-1', role: UserRole.SUPERADMIN });
      expect(prisma.quiz.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {},
        }),
      );
    });

    it('vòng đời QuizStatus: chặn phát hành 0 câu, chặn về nháp khi có lượt làm/lộ trình, chặn lưu trữ khi gắn lộ trình PUBLISHED', async () => {
      await expect(
        service.createStandalone({
          title: 'Đề rỗng',
          status: QuizStatus.ACTIVE,
        }),
      ).rejects.toThrow(
        new BadRequestException(QUIZ_LIFECYCLE_MESSAGES.PUBLISH_EMPTY),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          status: QuizStatus.ACTIVE,
          _count: { attempts: 3, quizQuestions: 2 },
        }),
      );
      await expect(
        service.updateStandalone('quiz-1', { status: QuizStatus.DRAFT }),
      ).rejects.toThrow(
        new BadRequestException(QUIZ_LIFECYCLE_MESSAGES.DRAFT_HAS_ATTEMPTS),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          status: QuizStatus.ACTIVE,
          _count: { attempts: 0, quizQuestions: 2 },
          stageExamPaths: [
            { title: 'Lộ trình Đại Việt', status: ContentStatus.PUBLISHED },
          ],
        }),
      );
      await expect(
        service.updateStandalone('quiz-1', { status: QuizStatus.DRAFT }),
      ).rejects.toThrow(
        new BadRequestException(
          QUIZ_LIFECYCLE_MESSAGES.DRAFT_IN_PUBLISHED_PATH([
            'Lộ trình Đại Việt',
          ]),
        ),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          status: QuizStatus.ACTIVE,
          _count: { attempts: 1, quizQuestions: 2 },
          chapterQuizzes: [
            {
              chapter: {
                learningPath: {
                  title: 'Chương Bạch Đằng',
                  status: ContentStatus.PUBLISHED,
                },
              },
            },
          ],
        }),
      );
      await expect(
        service.updateStandalone('quiz-1', { status: QuizStatus.ARCHIVED }),
      ).rejects.toThrow(
        new BadRequestException(
          QUIZ_LIFECYCLE_MESSAGES.ARCHIVE_IN_PUBLISHED_PATH([
            'Chương Bạch Đằng',
          ]),
        ),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          status: QuizStatus.ACTIVE,
          _count: { attempts: 5, quizQuestions: 2 },
        }),
      );
      await expect(
        service.updateStandalone('quiz-1', { status: QuizStatus.ARCHIVED }),
      ).resolves.toBeDefined();
    });

    it('chặn xóa khi gắn lộ trình hoặc đã có lượt làm bài (kể cả SUPERADMIN)', async () => {
      const superAdmin = { userId: 'sa-1', role: UserRole.SUPERADMIN };
      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          createdBy: 'ed-1',
          stageExamPaths: [{ title: 'Chặng 1', status: ContentStatus.DRAFT }],
        }),
      );
      await expect(service.removeById('quiz-1', editor)).rejects.toThrow(
        new BadRequestException(
          QUIZ_LIFECYCLE_MESSAGES.DELETE_IN_CURRICULUM(['Chặng 1']),
        ),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          createdBy: 'ed-1',
          _count: { attempts: 2, quizQuestions: 2 },
        }),
      );
      await expect(service.removeById('quiz-1', editor)).rejects.toThrow(
        new BadRequestException(QUIZ_LIFECYCLE_MESSAGES.DELETE_HAS_ATTEMPTS),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          createdBy: 'ed-1',
          _count: { attempts: 2, quizQuestions: 2 },
        }),
      );
      await expect(service.removeById('quiz-1', superAdmin)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('SUPERADMIN bị chặn 403 khi xóa hoặc sửa đề của người khác', async () => {
      const superAdmin = { userId: 'sa-1', role: UserRole.SUPERADMIN };
      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2' }),
      );
      await expect(service.removeById('quiz-1', superAdmin)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2' }),
      );
      await expect(
        service.updateStandalone('quiz-1', { title: 'SA sửa' }, superAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('findAll giải tên người tạo theo lô bằng đúng 1 query authUser.findMany', async () => {
      prisma.quiz.findMany.mockResolvedValueOnce([
        storedQuiz({ id: 'quiz-1', createdBy: 'ed-1' }),
        storedQuiz({ id: 'quiz-2', createdBy: 'ed-2' }),
        storedQuiz({ id: 'quiz-3', createdBy: null }),
      ]);
      prisma.quiz.count.mockResolvedValueOnce(3);
      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'ed-1',
          username: 'editor1',
          role: UserRole.MODERATOR,
          userProfile: {
            firstName: 'An',
            lastName: 'Nguyễn',
            avatarUrl: null,
            bio: null,
          },
        },
        {
          id: 'ed-2',
          username: 'editor2',
          role: UserRole.MODERATOR,
          userProfile: null,
        },
      ]);

      const page = await service.findAll({});

      expect(prisma.authUser.findMany).toHaveBeenCalledTimes(1);
      expect(
        page.items.map((q) => ({
          id: q.id,
          createdBy: q.createdBy,
          creatorName: q.creatorName,
        })),
      ).toEqual([
        { id: 'quiz-1', createdBy: 'ed-1', creatorName: 'Nguyễn An' },
        { id: 'quiz-2', createdBy: 'ed-2', creatorName: 'editor2' },
        { id: 'quiz-3', createdBy: null, creatorName: null },
      ]);
    });
  });

  describe('archiveQuiz — lưu trữ & xuất bản lại đề thi', () => {
    const admin = { userId: 'adm-1', role: UserRole.ADMIN };
    const superAdmin = { userId: 'sa-1', role: UserRole.SUPERADMIN };
    const moderator = { userId: 'mod-1', role: UserRole.MODERATOR };

    it('trả 404 khi đề không tồn tại', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.archiveQuiz('missing', { status: QuizStatus.ARCHIVED }, admin),
      ).rejects.toThrow(NotFoundException);
    });

    it('ADMIN lưu trữ đề của MODERATOR: chỉ cập nhật status và phát ARCHIVE_CHANGED', async () => {
      prisma.quiz.findUnique
        .mockResolvedValueOnce(
          storedQuiz({
            title: 'Đề Nhà Trần',
            status: QuizStatus.ACTIVE,
            createdBy: 'mod-1',
            _count: { attempts: 3, quizQuestions: 5 },
          }),
        )
        .mockResolvedValueOnce(
          storedQuiz({
            title: 'Đề Nhà Trần',
            status: QuizStatus.ARCHIVED,
            createdBy: 'mod-1',
          }),
        );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      prisma.quiz.update.mockResolvedValueOnce({ id: 'quiz-1' });

      await expect(
        service.archiveQuiz(
          'quiz-1',
          { status: QuizStatus.ARCHIVED, archiveReason: '  Nội dung cũ  ' },
          admin,
        ),
      ).resolves.toMatchObject({ status: QuizStatus.ARCHIVED });

      expect(prisma.quiz.update).toHaveBeenCalledWith({
        where: { id: 'quiz-1' },
        data: { status: QuizStatus.ARCHIVED },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        {
          kind: ReviewedContentKind.QUIZ,
          archived: true,
          contentId: 'quiz-1',
          title: 'Đề Nhà Trần',
          authorId: 'mod-1',
          actorId: 'adm-1',
          reason: 'Nội dung cũ',
          linkUrl: '/authors?type=QUIZ',
        },
      );
    });

    it('ADMIN được lưu trữ đề của chính mình, USER và đề legacy (createdBy = null)', async () => {
      prisma.quiz.findUnique
        .mockResolvedValueOnce(
          storedQuiz({
            title: null,
            status: QuizStatus.ACTIVE,
            createdBy: 'adm-1',
            _count: { attempts: 0, quizQuestions: 1 },
          }),
        )
        .mockResolvedValueOnce(storedQuiz({ status: QuizStatus.ARCHIVED }));
      prisma.quiz.update.mockResolvedValue({ id: 'quiz-1' });

      await service.archiveQuiz(
        'quiz-1',
        { status: QuizStatus.ARCHIVED },
        admin,
      );
      expect(prisma.authUser.findUnique).not.toHaveBeenCalled();
      expect(eventEmitter.emit).toHaveBeenLastCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        expect.objectContaining({
          title: 'Đề kiểm tra trắc nghiệm',
          authorId: 'adm-1',
          reason: null,
        }),
      );

      prisma.quiz.findUnique
        .mockResolvedValueOnce(
          storedQuiz({
            title: 'Đề legacy',
            status: QuizStatus.ACTIVE,
            createdBy: null,
            _count: { attempts: 0, quizQuestions: 2 },
          }),
        )
        .mockResolvedValueOnce(storedQuiz({ status: QuizStatus.ARCHIVED }));
      await service.archiveQuiz(
        'quiz-1',
        { status: QuizStatus.ARCHIVED },
        admin,
      );
      expect(eventEmitter.emit).toHaveBeenLastCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        expect.objectContaining({ authorId: null, archived: true }),
      );

      prisma.quiz.findUnique
        .mockResolvedValueOnce(
          storedQuiz({
            title: 'Đề USER',
            status: QuizStatus.ACTIVE,
            createdBy: 'usr-1',
            _count: { attempts: 0, quizQuestions: 2 },
          }),
        )
        .mockResolvedValueOnce(storedQuiz({ status: QuizStatus.ARCHIVED }));
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.USER,
      });
      await service.archiveQuiz(
        'quiz-1',
        { status: QuizStatus.ARCHIVED },
        admin,
      );
      expect(eventEmitter.emit).toHaveBeenLastCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        expect.objectContaining({ authorId: 'usr-1', archived: true }),
      );
    });

    it('chặn phân cấp 403 khi ADMIN lưu trữ đề của ADMIN/SUPERADMIN khác hoặc SUPERADMIN/MODERATOR lưu trữ', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ status: QuizStatus.ACTIVE, createdBy: 'adm-2' }),
      );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.ADMIN,
      });
      await expect(
        service.archiveQuiz('quiz-1', { status: QuizStatus.ARCHIVED }, admin),
      ).rejects.toThrow(
        new ForbiddenException(ACCESS_MESSAGES.ARCHIVE_HIERARCHY_FORBIDDEN),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ status: QuizStatus.ACTIVE, createdBy: 'sa-1' }),
      );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.SUPERADMIN,
      });
      await expect(
        service.archiveQuiz('quiz-1', { status: QuizStatus.ARCHIVED }, admin),
      ).rejects.toThrow(
        new ForbiddenException(ACCESS_MESSAGES.ARCHIVE_HIERARCHY_FORBIDDEN),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ status: QuizStatus.ACTIVE, createdBy: 'mod-1' }),
      );
      await expect(
        service.archiveQuiz(
          'quiz-1',
          { status: QuizStatus.ARCHIVED },
          superAdmin,
        ),
      ).rejects.toThrow(
        new ForbiddenException(ACCESS_MESSAGES.ARCHIVE_HIERARCHY_FORBIDDEN),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ status: QuizStatus.ACTIVE, createdBy: 'mod-2' }),
      );
      await expect(
        service.archiveQuiz(
          'quiz-1',
          { status: QuizStatus.ARCHIVED },
          moderator,
        ),
      ).rejects.toThrow(
        new ForbiddenException(ACCESS_MESSAGES.ARCHIVE_HIERARCHY_FORBIDDEN),
      );

      expect(prisma.quiz.update).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });

    it('chặn lưu trữ khi nằm trong lộ trình PUBLISHED và chặn xuất bản lại khi 0 câu hỏi', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          status: QuizStatus.ACTIVE,
          createdBy: 'mod-1',
          _count: { attempts: 1, quizQuestions: 2 },
          stageExamPaths: [
            { title: 'Lộ trình Nhà Lý', status: ContentStatus.PUBLISHED },
          ],
        }),
      );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      await expect(
        service.archiveQuiz('quiz-1', { status: QuizStatus.ARCHIVED }, admin),
      ).rejects.toThrow(
        new BadRequestException(
          QUIZ_LIFECYCLE_MESSAGES.ARCHIVE_IN_PUBLISHED_PATH([
            'Lộ trình Nhà Lý',
          ]),
        ),
      );

      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({
          status: QuizStatus.ARCHIVED,
          createdBy: 'mod-1',
          _count: { attempts: 0, quizQuestions: 0 },
        }),
      );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      await expect(
        service.archiveQuiz('quiz-1', { status: QuizStatus.ACTIVE }, admin),
      ).rejects.toThrow(
        new BadRequestException(QUIZ_LIFECYCLE_MESSAGES.PUBLISH_EMPTY),
      );
    });

    it('xuất bản lại (ARCHIVED -> ACTIVE) khi có câu hỏi sẽ phát ARCHIVE_CHANGED với archived: false; không đổi trạng thái thì bỏ qua update & emit', async () => {
      prisma.quiz.findUnique
        .mockResolvedValueOnce(
          storedQuiz({
            title: 'Đề phục hồi',
            status: QuizStatus.ARCHIVED,
            createdBy: 'mod-1',
            _count: { attempts: 2, quizQuestions: 4 },
          }),
        )
        .mockResolvedValueOnce(
          storedQuiz({
            title: 'Đề phục hồi',
            status: QuizStatus.ACTIVE,
            createdBy: 'mod-1',
          }),
        );
      prisma.authUser.findUnique.mockResolvedValueOnce({
        role: UserRole.MODERATOR,
      });
      prisma.quiz.update.mockResolvedValueOnce({ id: 'quiz-1' });

      await service.archiveQuiz('quiz-1', { status: QuizStatus.ACTIVE }, admin);
      expect(eventEmitter.emit).toHaveBeenCalledWith(
        CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED,
        expect.objectContaining({
          kind: ReviewedContentKind.QUIZ,
          archived: false,
          contentId: 'quiz-1',
          authorId: 'mod-1',
          actorId: 'adm-1',
          reason: null,
          linkUrl: '/authors?type=QUIZ',
        }),
      );

      jest.clearAllMocks();
      prisma.quiz.findUnique
        .mockResolvedValueOnce(
          storedQuiz({
            status: QuizStatus.ARCHIVED,
            createdBy: 'adm-1',
            _count: { attempts: 0, quizQuestions: 2 },
          }),
        )
        .mockResolvedValueOnce(storedQuiz({ status: QuizStatus.ARCHIVED }));

      await service.archiveQuiz(
        'quiz-1',
        { status: QuizStatus.ARCHIVED },
        admin,
      );
      expect(prisma.quiz.update).not.toHaveBeenCalled();
      expect(eventEmitter.emit).not.toHaveBeenCalled();
    });
  });
});
