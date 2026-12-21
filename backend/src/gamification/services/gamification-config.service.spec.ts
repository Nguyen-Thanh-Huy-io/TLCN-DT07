import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { GamificationActivityType } from '@prisma/client';
import { GamificationConfigService } from './gamification-config.service';

describe('GamificationConfigService', () => {
  const prisma = {
    scholarRank: {
      count: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    gamificationXpRule: {
      createMany: jest.fn(),
      upsert: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
  };

  let service: GamificationConfigService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new GamificationConfigService(prisma as any);
  });

  it('ensureDefaultSeeded seed các quy tắc XP an toàn bằng createMany(skipDuplicates) và seed cấp bậc khi bảng trống', async () => {
    prisma.gamificationXpRule.createMany.mockResolvedValue({ count: 6 });
    prisma.scholarRank.count.mockResolvedValue(0);
    prisma.scholarRank.createMany.mockResolvedValue({ count: 6 });

    await service.ensureDefaultSeeded();

    expect(prisma.gamificationXpRule.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true }),
    );
    expect(prisma.scholarRank.createMany).toHaveBeenCalledTimes(1);
  });

  it('resolveXpForActivity trả XP động, phân biệt Quiz đạt/chưa đạt và trả 0 khi tắt', async () => {
    prisma.gamificationXpRule.findMany.mockResolvedValue([
      {
        id: 'r1',
        activityType: GamificationActivityType.LESSON_COMPLETED,
        label: 'Bài học',
        description: null,
        xpAmount: 40,
        failedXpAmount: null,
        isActive: true,
      },
      {
        id: 'r2',
        activityType: GamificationActivityType.QUIZ_SUBMITTED,
        label: 'Quiz',
        description: null,
        xpAmount: 35,
        failedXpAmount: 8,
        isActive: true,
      },
      {
        id: 'r3',
        activityType: GamificationActivityType.NOTE_CREATED,
        label: 'Ghi chú',
        description: null,
        xpAmount: 10,
        failedXpAmount: null,
        isActive: false,
      },
    ]);

    expect(
      await service.resolveXpForActivity(
        GamificationActivityType.LESSON_COMPLETED,
      ),
    ).toBe(40);
    expect(
      await service.resolveXpForActivity(
        GamificationActivityType.QUIZ_SUBMITTED,
        true,
      ),
    ).toBe(35);
    expect(
      await service.resolveXpForActivity(
        GamificationActivityType.QUIZ_SUBMITTED,
        false,
      ),
    ).toBe(8);
    expect(
      await service.resolveXpForActivity(GamificationActivityType.NOTE_CREATED),
    ).toBe(0);

    // Dùng cache, chỉ query DB 1 lần
    expect(prisma.gamificationXpRule.findMany).toHaveBeenCalledTimes(1);
  });

  it('createRank tự sinh mã duy nhất và chặn trùng code / minXp', async () => {
    prisma.scholarRank.findUnique.mockResolvedValueOnce({ id: 'dup-code' });
    await expect(
      service.createRank({
        code: 'SEEDLING',
        label: 'Mầm mới',
        minXp: 50,
      }),
    ).rejects.toThrow(ConflictException);

    prisma.scholarRank.findUnique.mockResolvedValueOnce({ id: 'dup-xp' });
    prisma.scholarRank.findMany.mockResolvedValueOnce([]);
    await expect(
      service.createRank({
        label: 'Danh hiệu mới',
        minXp: 300,
      }),
    ).rejects.toThrow(ConflictException);

    prisma.scholarRank.findMany.mockResolvedValueOnce([{ code: 'THAI_SU' }]);
    prisma.scholarRank.findUnique.mockResolvedValueOnce(null);
    prisma.scholarRank.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'rank-new', ...data }),
    );
    const created = await service.createRank({
      label: 'Thái sử',
      minXp: 5000,
      iconKey: 'Trophy',
    });
    expect(created.code).toBe('THAI_SU_2');
    expect(created.minXp).toBe(5000);
  });

  it('updateRank và deleteRank bảo vệ cấp nền 0 XP', async () => {
    prisma.scholarRank.findUnique.mockResolvedValue(null);
    await expect(service.updateRank('missing', { label: 'X' })).rejects.toThrow(
      NotFoundException,
    );

    prisma.scholarRank.findUnique.mockResolvedValue({
      id: 'base',
      code: 'SEEDLING',
      label: 'Mầm sử học',
      minXp: 0,
      isActive: true,
    });
    await expect(
      service.updateRank('base', { isActive: false }),
    ).rejects.toThrow(BadRequestException);
    await expect(service.updateRank('base', { minXp: 50 })).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.deleteRank('base')).rejects.toThrow(
      BadRequestException,
    );

    prisma.scholarRank.findUnique.mockResolvedValue({
      id: 'r-2',
      code: 'SEEKER',
      minXp: 100,
      isActive: true,
    });
    prisma.scholarRank.delete.mockResolvedValue({ id: 'r-2' });
    await expect(service.deleteRank('r-2')).resolves.toEqual({ deleted: true });
  });

  it('updateXpRules cập nhật nguyên tử trong $transaction và xóa cache', async () => {
    prisma.gamificationXpRule.upsert.mockImplementation(({ create }: any) =>
      Promise.resolve({ id: 'rule-x', ...create }),
    );
    prisma.gamificationXpRule.findMany.mockResolvedValue([
      {
        id: 'rule-x',
        activityType: GamificationActivityType.LESSON_COMPLETED,
        xpAmount: 50,
        failedXpAmount: null,
        isActive: true,
      },
    ]);

    const result = await service.updateXpRules([
      {
        activityType: GamificationActivityType.LESSON_COMPLETED,
        xpAmount: 50,
        isActive: true,
      },
    ]);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.gamificationXpRule.upsert).toHaveBeenCalledTimes(1);
    expect(result[0].xpAmount).toBe(50);
  });
});
