import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DifficultyLevel, UserRole } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { QuestionService } from './question.service';
import { DEFAULT_QUESTION_POINTS } from './quiz.constant';
import { QuizQuestionType } from './types/quiz-question.types';

describe('QuestionService — Ngân hàng câu hỏi', () => {
  let service: QuestionService;
  const prisma = {
    question: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(({ data }: { data: object }) => ({ id: 'q-1', ...data })),
      update: jest.fn(({ data }: { data: object }) => ({ id: 'q-1', ...data })),
      delete: jest.fn(),
    },
    quizAttemptAnswer: { groupBy: jest.fn() },
    authUser: { findMany: jest.fn().mockResolvedValue([]) },
  };

  const singleChoice = {
    type: QuizQuestionType.SINGLE_CHOICE,
    prompt: 'Chiến thắng Bạch Đằng diễn ra năm nào?',
    data: {
      options: [
        { id: 'a', text: '938', isCorrect: true },
        { id: 'b', text: '1288', isCorrect: false },
      ],
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.question.findUnique.mockResolvedValue({ id: 'q-1' });
    const moduleRef = await Test.createTestingModule({
      providers: [
        QuestionService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(QuestionService);
  });

  it('tạo câu hợp lệ: điểm và độ khó mặc định, gắn chủ đề không trùng', async () => {
    await service.create({
      ...singleChoice,
      topicIds: ['t-1', 't-1'],
    });

    expect(prisma.question.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          difficulty: DifficultyLevel.MEDIUM,
          points: DEFAULT_QUESTION_POINTS,
          data: singleChoice.data,
          topics: { connect: [{ id: 't-1' }] },
        }),
      }),
    );
  });

  it('từ chối câu sai định dạng (lựa chọn là chuỗi trần) → 400, không ghi', async () => {
    await expect(
      service.create({
        type: QuizQuestionType.SINGLE_CHOICE,
        prompt: 'Câu định dạng cũ',
        data: { options: ['938', '1288'], correctAnswer: '938' },
      }),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.question.create).not.toHaveBeenCalled();
  });

  it('từ chối chọn 1 đáp án nhưng có 2 đáp án đúng', async () => {
    await expect(
      service.create({
        ...singleChoice,
        data: {
          options: [
            { id: 'a', text: '938', isCorrect: true },
            { id: 'b', text: '939', isCorrect: true },
          ],
        },
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('cập nhật thay toàn bộ liên kết chủ đề', async () => {
    await service.update('q-1', { ...singleChoice, topicIds: ['t-2'] });

    expect(prisma.question.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'q-1' },
        data: expect.objectContaining({
          topics: { set: [{ id: 't-2' }] },
        }),
      }),
    );
  });

  it('danh sách kèm số lượt trả lời / đúng của từng câu, gom 1 truy vấn', async () => {
    prisma.question.findMany.mockResolvedValue([{ id: 'q-1' }, { id: 'q-2' }]);
    prisma.question.count.mockResolvedValue(2);
    prisma.quizAttemptAnswer.groupBy.mockResolvedValue([
      { questionId: 'q-1', isCorrect: true, _count: { _all: 3 } },
      { questionId: 'q-1', isCorrect: false, _count: { _all: 1 } },
    ]);

    const page = await service.findAll({});

    expect(prisma.quizAttemptAnswer.groupBy).toHaveBeenCalledTimes(1);
    expect(page.items.map((q) => q.answerStats)).toEqual([
      { answered: 4, correct: 3 },
      { answered: 0, correct: 0 },
    ]);
  });

  it('câu không tồn tại → 404', async () => {
    prisma.question.findUnique.mockResolvedValue(null);

    await expect(service.remove('khong-co')).rejects.toThrow(NotFoundException);
  });

  describe('quyền sở hữu & người tạo (createdBy / creatorName)', () => {
    const editor = { userId: 'ed-1', role: UserRole.MODERATOR };
    const admin = { userId: 'adm-1', role: UserRole.ADMIN };

    it('create lưu đúng createdBy từ actor', async () => {
      await service.create({ ...singleChoice }, editor);

      expect(prisma.question.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            createdBy: 'ed-1',
          }),
        }),
      );
    });

    it('MODERATOR được sửa/xóa câu hỏi của chính mình', async () => {
      prisma.question.findUnique.mockResolvedValue({
        id: 'q-1',
        createdBy: 'ed-1',
      });

      await expect(
        service.update('q-1', { ...singleChoice }, editor),
      ).resolves.toBeDefined();
      await expect(service.remove('q-1', editor)).resolves.toMatchObject({
        success: true,
      });
    });

    it('MODERATOR bị chặn 403 khi sửa/xóa câu hỏi của người khác hoặc createdBy = null', async () => {
      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: 'ed-2',
      });
      await expect(
        service.update('q-1', { ...singleChoice }, editor),
      ).rejects.toThrow(ForbiddenException);

      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: 'ed-2',
      });
      await expect(service.remove('q-1', editor)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: null,
      });
      await expect(
        service.update('q-1', { ...singleChoice }, editor),
      ).rejects.toThrow(ForbiddenException);

      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: null,
      });
      await expect(service.remove('q-1', editor)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('ADMIN cũng bị chặn 403 khi xem/sửa/xóa câu hỏi của người khác hoặc createdBy = null', async () => {
      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: 'ed-2',
      });
      await expect(service.findOne('q-1', admin)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: 'ed-2',
      });
      await expect(
        service.update('q-1', { ...singleChoice }, admin),
      ).rejects.toThrow(ForbiddenException);

      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: 'ed-2',
      });
      await expect(service.remove('q-1', admin)).rejects.toThrow(
        ForbiddenException,
      );

      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: null,
      });
      await expect(
        service.update('q-1', { ...singleChoice }, admin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('ADMIN được sửa/xóa câu hỏi của chính mình', async () => {
      prisma.question.findUnique.mockResolvedValue({
        id: 'q-1',
        createdBy: 'adm-1',
      });

      await expect(
        service.update('q-1', { ...singleChoice }, admin),
      ).resolves.toBeDefined();
      await expect(service.remove('q-1', admin)).resolves.toMatchObject({
        success: true,
      });
    });

    it('findAll lọc theo createdBy với cả MODERATOR và ADMIN; SUPERADMIN xem tổng thể', async () => {
      prisma.question.findMany.mockResolvedValue([]);
      prisma.question.count.mockResolvedValue(0);
      prisma.quizAttemptAnswer.groupBy.mockResolvedValue([]);

      await service.findAll({}, editor);
      expect(prisma.question.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { createdBy: 'ed-1' },
        }),
      );

      await service.findAll({}, admin);
      expect(prisma.question.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { createdBy: 'adm-1' },
        }),
      );

      await service.findAll({}, { userId: 'sa-1', role: UserRole.SUPERADMIN });
      expect(prisma.question.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {},
        }),
      );
    });

    it('SUPERADMIN được xóa khẩn cấp câu hỏi của người khác nhưng vẫn bị chặn 403 khi sửa', async () => {
      const superAdmin = { userId: 'sa-1', role: UserRole.SUPERADMIN };
      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: 'ed-2',
      });
      await expect(service.remove('q-1', superAdmin)).resolves.toMatchObject({
        success: true,
      });

      prisma.question.findUnique.mockResolvedValueOnce({
        id: 'q-1',
        createdBy: 'ed-2',
      });
      await expect(
        service.update('q-1', { ...singleChoice }, superAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('findAll trả createdBy & creatorName bằng đúng 1 batch query authUser.findMany', async () => {
      prisma.question.findMany.mockResolvedValueOnce([
        { id: 'q-1', createdBy: 'ed-1' },
        { id: 'q-2', createdBy: 'ed-2' },
        { id: 'q-3', createdBy: null },
      ]);
      prisma.question.count.mockResolvedValueOnce(3);
      prisma.quizAttemptAnswer.groupBy.mockResolvedValueOnce([]);
      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'ed-1',
          username: 'editor1',
          role: UserRole.MODERATOR,
          userProfile: {
            firstName: 'Bình',
            lastName: 'Trần',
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
        { id: 'q-1', createdBy: 'ed-1', creatorName: 'Trần Bình' },
        { id: 'q-2', createdBy: 'ed-2', creatorName: 'editor2' },
        { id: 'q-3', createdBy: null, creatorName: null },
      ]);
    });
  });
});
