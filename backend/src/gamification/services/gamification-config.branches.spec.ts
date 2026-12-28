import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { GamificationActivityType } from '@prisma/client';
import type { PrismaService } from '../../common/services/prisma.service';
import { QUIZ_XP_BY_RESULT } from '../gamification.constant';
import {
  GamificationConfigService,
  toGamificationCodeBase,
} from './gamification-config.service';

describe('GamificationConfigService (branch coverage)', () => {
  const createMockPrisma = () =>
    ({
      gamificationXpRule: {
        createMany: jest.fn(),
        findMany: jest.fn(),
        upsert: jest.fn(),
      },
      scholarRank: {
        count: jest.fn(),
        createMany: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn(),
    }) as unknown as PrismaService;

  it('toGamificationCodeBase normalizes Vietnamese diacritics and falls back on empty', () => {
    expect(toGamificationCodeBase('Đại Học Sĩ', 'FALLBACK')).toBe('DAI_HOC_SI');
    expect(toGamificationCodeBase('!!!', 'FALLBACK')).toBe('FALLBACK');
  });

  it('onModuleInit swallows seed errors cleanly', async () => {
    const prisma = createMockPrisma();
    (prisma.gamificationXpRule.createMany as jest.Mock).mockRejectedValue(
      new Error('DB offline'),
    );
    const svc = new GamificationConfigService(prisma);
    await expect(svc.onModuleInit()).resolves.toBeUndefined();
  });

  it('listActiveRanks caches DB rows and falls back to SCHOLAR_RANKS when empty', async () => {
    const prisma = createMockPrisma();
    const svc = new GamificationConfigService(prisma);

    (prisma.scholarRank.findMany as jest.Mock).mockResolvedValueOnce([]);
    const fallback = await svc.listActiveRanks();
    expect(fallback.length).toBeGreaterThan(0);

    // Cache hit
    const cached = await svc.listActiveRanks();
    expect(cached).toBe(fallback);
    expect(prisma.scholarRank.findMany).toHaveBeenCalledTimes(1);

    svc.invalidateCache();
    (prisma.scholarRank.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'r1',
        code: 'BASE',
        label: 'Môn Sinh',
        minXp: 0,
        description: null,
        iconKey: 'Award',
        isActive: true,
      },
    ]);
    const fromDb = await svc.listActiveRanks();
    expect(fromDb[0].code).toBe('BASE');

    (prisma.scholarRank.findMany as jest.Mock).mockResolvedValueOnce([]);
    await expect(svc.listAllRanks()).resolves.toEqual([]);
  });

  it('resolveXpForActivity handles unmatched, inactive, failed quiz, and passed activities', async () => {
    const prisma = createMockPrisma();
    const svc = new GamificationConfigService(prisma);

    (prisma.gamificationXpRule.findMany as jest.Mock).mockResolvedValueOnce([]);
    expect(
      await svc.resolveXpForActivity(
        GamificationActivityType.QUIZ_SUBMITTED,
        false,
      ),
    ).toBe(QUIZ_XP_BY_RESULT.FAILED);
    expect(
      await svc.resolveXpForActivity(GamificationActivityType.LESSON_COMPLETED),
    ).toBeGreaterThanOrEqual(0);

    svc.invalidateCache();
    (prisma.gamificationXpRule.findMany as jest.Mock).mockResolvedValueOnce([
      {
        id: 'x1',
        activityType: GamificationActivityType.ARTICLE_READ_COMPLETED,
        label: 'Đọc bài',
        description: null,
        xpAmount: 15,
        failedXpAmount: null,
        isActive: false,
      },
      {
        id: 'x2',
        activityType: GamificationActivityType.QUIZ_SUBMITTED,
        label: 'Quiz',
        description: null,
        xpAmount: 30,
        failedXpAmount: 7,
        isActive: true,
      },
    ]);

    expect(
      await svc.resolveXpForActivity(
        GamificationActivityType.ARTICLE_READ_COMPLETED,
      ),
    ).toBe(0);
    expect(
      await svc.resolveXpForActivity(
        GamificationActivityType.QUIZ_SUBMITTED,
        false,
      ),
    ).toBe(7);
    expect(
      await svc.resolveXpForActivity(
        GamificationActivityType.QUIZ_SUBMITTED,
        true,
      ),
    ).toBe(30);
    expect(await svc.listActiveXpRules()).toHaveLength(1);
  });

  it('createRank, updateRank, and deleteRank enforce all validation & conflict branches', async () => {
    const prisma = createMockPrisma();
    const svc = new GamificationConfigService(prisma);

    // Explicit code conflict
    (prisma.scholarRank.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'existing',
    });
    await expect(
      svc.createRank({ code: 'DUP', label: 'Test', minXp: 100 }),
    ).rejects.toThrow(ConflictException);

    // Auto code with collision suffix + duplicate minXp
    (prisma.scholarRank.findMany as jest.Mock).mockResolvedValueOnce([
      { code: 'HOC_GIA' },
      { code: 'HOC_GIA_2' },
    ]);
    (prisma.scholarRank.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'dup-xp',
    });
    await expect(
      svc.createRank({ label: 'Học Giả', minXp: 100 }),
    ).rejects.toThrow(ConflictException);

    // Successful create with auto-generated suffix _3
    (prisma.scholarRank.findMany as jest.Mock).mockResolvedValueOnce([
      { code: 'HOC_GIA' },
      { code: 'HOC_GIA_2' },
    ]);
    (prisma.scholarRank.findUnique as jest.Mock).mockResolvedValueOnce(null);
    (prisma.scholarRank.create as jest.Mock).mockResolvedValueOnce({
      id: 'r-new',
      code: 'HOC_GIA_3',
    });
    const created = await svc.createRank({
      label: 'Học Giả',
      minXp: 500,
      description: '  Desc  ',
    });
    expect(created.code).toBe('HOC_GIA_3');

    // updateRank: not found
    (prisma.scholarRank.findUnique as jest.Mock).mockResolvedValueOnce(null);
    await expect(svc.updateRank('missing', { label: 'X' })).rejects.toThrow(
      NotFoundException,
    );

    // updateRank: base rank protection (disabling or moving minXp)
    (prisma.scholarRank.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'base',
      minXp: 0,
      isActive: true,
    });
    await expect(svc.updateRank('base', { isActive: false })).rejects.toThrow(
      BadRequestException,
    );

    (prisma.scholarRank.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'base',
      minXp: 0,
      isActive: true,
    });
    await expect(svc.updateRank('base', { minXp: 50 })).rejects.toThrow(
      BadRequestException,
    );

    // updateRank: duplicate minXp
    (prisma.scholarRank.findUnique as jest.Mock)
      .mockResolvedValueOnce({ id: 'r2', minXp: 100, isActive: true })
      .mockResolvedValueOnce({ id: 'r3' });
    await expect(svc.updateRank('r2', { minXp: 200 })).rejects.toThrow(
      ConflictException,
    );

    // updateRank: success with all optional fields
    (prisma.scholarRank.findUnique as jest.Mock)
      .mockResolvedValueOnce({ id: 'r2', minXp: 100, isActive: true })
      .mockResolvedValueOnce(null);
    (prisma.scholarRank.update as jest.Mock).mockResolvedValueOnce({
      id: 'r2',
      label: 'New',
    });
    await expect(
      svc.updateRank('r2', {
        label: ' New ',
        minXp: 250,
        description: '',
        iconKey: 'Star',
        isActive: false,
      }),
    ).resolves.toMatchObject({ id: 'r2' });

    // deleteRank: base rank protected & success
    (prisma.scholarRank.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'base',
      minXp: 0,
    });
    await expect(svc.deleteRank('base')).rejects.toThrow(BadRequestException);

    (prisma.scholarRank.findUnique as jest.Mock).mockResolvedValueOnce({
      id: 'r2',
      minXp: 250,
    });
    (prisma.scholarRank.delete as jest.Mock).mockResolvedValueOnce({});
    await expect(svc.deleteRank('r2')).resolves.toEqual({ deleted: true });
  });

  it('updateXpRules runs transaction upserts and falls back when listAllXpRules is empty', async () => {
    const prisma = createMockPrisma();
    const svc = new GamificationConfigService(prisma);

    const txUpsert = jest
      .fn()
      .mockImplementation(({ create }) =>
        Promise.resolve({ id: 'row', ...create }),
      );
    (prisma.$transaction as jest.Mock).mockImplementation(
      (cb: (tx: { gamificationXpRule: { upsert: jest.Mock } }) => unknown) =>
        cb({ gamificationXpRule: { upsert: txUpsert } }),
    );
    (prisma.gamificationXpRule.findMany as jest.Mock).mockResolvedValueOnce([]);

    const rows = await svc.updateXpRules([
      {
        activityType: GamificationActivityType.QUIZ_SUBMITTED,
        label: 'Nộp Quiz',
        description: '  Desc  ',
        xpAmount: 25,
        failedXpAmount: 5,
        isActive: true,
      },
      {
        activityType: GamificationActivityType.ARTICLE_READ_COMPLETED,
        xpAmount: 10,
      },
    ]);
    expect(rows).toHaveLength(2);
    expect(txUpsert).toHaveBeenCalledTimes(2);
  });
});
