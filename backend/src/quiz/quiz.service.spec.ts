import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ContentStatus, QuizStatus, UserRole } from '@prisma/client';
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
    authUser: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) =>
      fn(prisma),
    ),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.quiz.findUnique.mockResolvedValue(storedQuiz());
    prisma.quiz.create.mockResolvedValue({ id: 'quiz-1' });
    const moduleRef = await Test.createTestingModule({
      providers: [QuizService, { provide: PrismaService, useValue: prisma }],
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

    it('ADMIN cũng bị chặn 403 khi xem/sửa/xóa đề của người khác hoặc createdBy = null', async () => {
      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2' }),
      );
      await expect(service.findById('quiz-1', admin)).rejects.toThrow(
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

    it('chặn xóa khi gắn lộ trình hoặc đã có lượt làm bài (SUPERADMIN được xóa khẩn cấp nếu không gắn lộ trình)', async () => {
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
      prisma.quiz.delete.mockResolvedValueOnce({ id: 'quiz-1' });
      await expect(
        service.removeById('quiz-1', superAdmin),
      ).resolves.toMatchObject({ success: true });
    });

    it('SUPERADMIN được xóa khẩn cấp đề của người khác nhưng vẫn bị chặn 403 khi sửa', async () => {
      const superAdmin = { userId: 'sa-1', role: UserRole.SUPERADMIN };
      prisma.quiz.findUnique.mockResolvedValueOnce(
        storedQuiz({ createdBy: 'ed-2' }),
      );
      prisma.quiz.delete.mockResolvedValueOnce({ id: 'quiz-1' });
      await expect(
        service.removeById('quiz-1', superAdmin),
      ).resolves.toMatchObject({ success: true });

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
});
