import { BadRequestException, NotFoundException } from '@nestjs/common';
import { GamificationEventName } from '../gamification/gamification.constant';
import { FlashcardRating, FLASHCARD_LIMITS } from './flashcard.constant';
import { FlashcardService } from './flashcard.service';
import { Sm2Scheduler } from './sm2.scheduler';

describe('FlashcardService', () => {
  let service: FlashcardService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      flashcardDeck: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      flashcard: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        groupBy: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        createMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(mockPrisma)),
    };
    service = new FlashcardService(mockPrisma, new Sm2Scheduler());
  });

  it('listDecks trả danh sách kèm tổng thẻ, phân bố trạng thái và số thẻ đến hạn', async () => {
    const past = new Date(Date.now() - 60_000);
    const future = new Date(Date.now() + 86_400_000);
    mockPrisma.flashcardDeck.findMany.mockResolvedValue([
      {
        id: 'deck-1',
        title: 'Triều Trần',
        description: null,
        _count: { cards: 5 },
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    mockPrisma.flashcard.findMany.mockResolvedValue([
      {
        deckId: 'deck-1',
        intervalDays: 0,
        nextReviewAt: past,
        lastReviewedAt: null,
      },
      {
        deckId: 'deck-1',
        intervalDays: 2,
        nextReviewAt: past,
        lastReviewedAt: past,
      },
      {
        deckId: 'deck-1',
        intervalDays: 3,
        nextReviewAt: future,
        lastReviewedAt: past,
      },
      {
        deckId: 'deck-1',
        intervalDays: 10,
        nextReviewAt: future,
        lastReviewedAt: past,
      },
      {
        deckId: 'deck-1',
        intervalDays: 14,
        nextReviewAt: future,
        lastReviewedAt: past,
      },
    ]);

    const decks = await service.listDecks('user-1');
    expect(decks).toHaveLength(1);
    expect(decks[0].totalCards).toBe(5);
    expect(decks[0].dueCards).toBe(2);
    expect(decks[0].dueReviewCards).toBe(1);
    expect(decks[0].newCards).toBe(1);
    expect(decks[0].learningCards).toBe(2);
    expect(decks[0].masteredCards).toBe(2);
    expect(decks[0].nextDueAt).toEqual(future);
  });

  it('createCard báo NotFoundException nếu deck không thuộc owner', async () => {
    mockPrisma.flashcardDeck.findFirst.mockResolvedValue(null);
    await expect(
      service.createCard('user-1', 'deck-x', { front: 'Q', back: 'A' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('reviewCard cập nhật trạng thái SM-2 và lastReviewedAt', async () => {
    mockPrisma.flashcard.findFirst.mockResolvedValue({
      id: 'card-1',
      ownerId: 'user-1',
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
    });
    mockPrisma.flashcard.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'card-1', ...data }),
    );

    const updated = await service.reviewCard(
      'user-1',
      'card-1',
      FlashcardRating.GOOD,
    );
    expect(updated.repetitions).toBe(1);
    expect(updated.intervalDays).toBe(1);
    expect(updated.lastReviewedAt).toBeInstanceOf(Date);
  });

  it('listDecks trả mảng rỗng và bỏ qua groupBy khi không có bộ thẻ nào', async () => {
    mockPrisma.flashcardDeck.findMany.mockResolvedValue([]);

    const decks = await service.listDecks('user-1');

    expect(decks).toEqual([]);
    expect(mockPrisma.flashcard.groupBy).not.toHaveBeenCalled();
  });

  it('createDeck tạo bộ thẻ mới khi chưa đạt giới hạn', async () => {
    mockPrisma.flashcardDeck.count.mockResolvedValue(0);
    mockPrisma.flashcardDeck.create.mockResolvedValue({ id: 'deck-1' });

    const res = await service.createDeck('user-1', {
      title: 'Bộ thẻ mới',
    } as any);

    expect(mockPrisma.flashcardDeck.create).toHaveBeenCalledWith({
      data: { ownerId: 'user-1', title: 'Bộ thẻ mới', description: null },
    });
    expect(res).toEqual({ id: 'deck-1' });
  });

  it('createDeck báo BadRequestException khi đã đạt giới hạn số bộ thẻ', async () => {
    mockPrisma.flashcardDeck.count.mockResolvedValue(
      FLASHCARD_LIMITS.MAX_DECKS_PER_USER,
    );

    await expect(
      service.createDeck('user-1', { title: 'Thừa' } as any),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.flashcardDeck.create).not.toHaveBeenCalled();
  });

  it('updateDeck chỉ ghi trường có truyền và báo lỗi nếu không thuộc owner', async () => {
    mockPrisma.flashcardDeck.findFirst.mockResolvedValue({ id: 'deck-1' });
    await service.updateDeck('user-1', 'deck-1', { title: 'Tên mới' } as any);
    expect(mockPrisma.flashcardDeck.update).toHaveBeenCalledWith({
      where: { id: 'deck-1' },
      data: { title: 'Tên mới' },
    });

    mockPrisma.flashcardDeck.findFirst.mockResolvedValue(null);
    await expect(
      service.updateDeck('user-1', 'deck-x', { title: 'X' } as any),
    ).rejects.toThrow(NotFoundException);
  });

  it('deleteDeck xoá bộ thẻ sau khi xác nhận quyền sở hữu', async () => {
    mockPrisma.flashcardDeck.findFirst.mockResolvedValue({ id: 'deck-1' });

    const res = await service.deleteDeck('user-1', 'deck-1');

    expect(mockPrisma.flashcardDeck.delete).toHaveBeenCalledWith({
      where: { id: 'deck-1' },
    });
    expect(res).toEqual({ deleted: true });
  });

  it('listCards/listDueCards báo NotFoundException nếu deck không thuộc owner', async () => {
    mockPrisma.flashcardDeck.findFirst.mockResolvedValue(null);
    await expect(service.listCards('user-1', 'deck-x')).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.listDueCards('user-1', 'deck-x')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('listDueCards chỉ lấy thẻ đến hạn, giới hạn DUE_BATCH_LIMIT', async () => {
    mockPrisma.flashcardDeck.findFirst.mockResolvedValue({ id: 'deck-1' });
    mockPrisma.flashcard.findMany.mockResolvedValue([{ id: 'card-1' }]);

    const res = await service.listDueCards('user-1', 'deck-1');

    expect(mockPrisma.flashcard.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: FLASHCARD_LIMITS.DUE_BATCH_LIMIT }),
    );
    expect(res).toEqual([{ id: 'card-1' }]);
  });

  it('createCard báo BadRequestException khi deck đã đạt giới hạn số thẻ', async () => {
    mockPrisma.flashcardDeck.findFirst.mockResolvedValue({ id: 'deck-1' });
    mockPrisma.flashcard.count.mockResolvedValue(
      FLASHCARD_LIMITS.MAX_CARDS_PER_DECK,
    );

    await expect(
      service.createCard('user-1', 'deck-1', { front: 'Q', back: 'A' }),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.flashcard.create).not.toHaveBeenCalled();
  });

  it('updateCard/deleteCard báo NotFoundException nếu thẻ không thuộc owner', async () => {
    mockPrisma.flashcard.findFirst.mockResolvedValue(null);
    await expect(
      service.updateCard('user-1', 'card-x', { front: 'X' } as any),
    ).rejects.toThrow(NotFoundException);
    await expect(service.deleteCard('user-1', 'card-x')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('updateCard ghi trường có truyền; deleteCard xoá thẻ', async () => {
    mockPrisma.flashcard.findFirst.mockResolvedValue({ id: 'card-1' });
    await service.updateCard('user-1', 'card-1', { back: 'Đáp án mới' } as any);
    expect(mockPrisma.flashcard.update).toHaveBeenCalledWith({
      where: { id: 'card-1' },
      data: { back: 'Đáp án mới' },
    });

    const res = await service.deleteCard('user-1', 'card-1');
    expect(mockPrisma.flashcard.delete).toHaveBeenCalledWith({
      where: { id: 'card-1' },
    });
    expect(res).toEqual({ deleted: true });
  });

  it('reviewCard bắn sự kiện gamification FLASHCARD_REVIEWED', async () => {
    const emit = jest.fn();
    service = new FlashcardService(mockPrisma, new Sm2Scheduler(), {
      emit,
    } as any);
    mockPrisma.flashcard.findFirst.mockResolvedValue({
      id: 'card-1',
      ownerId: 'user-1',
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
    });
    mockPrisma.flashcard.update.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'card-1', ...data }),
    );

    await service.reviewCard('user-1', 'card-1', FlashcardRating.EASY);

    expect(emit).toHaveBeenCalledWith(
      GamificationEventName.FLASHCARD_REVIEWED,
      { userId: 'user-1', cardId: 'card-1', rating: FlashcardRating.EASY },
    );
  });

  it('createDeckBatch tạo bộ thẻ và toàn bộ thẻ trong 1 transaction', async () => {
    mockPrisma.flashcardDeck.count.mockResolvedValue(0);
    mockPrisma.flashcardDeck.create.mockResolvedValue({
      id: 'deck-batch-1',
      title: 'Bộ thẻ AI',
      description: null,
    });
    mockPrisma.flashcard.createMany.mockResolvedValue({ count: 2 });

    const res = await service.createDeckBatch('user-1', {
      title: 'Bộ thẻ AI',
      cards: [
        { front: 'Q1', back: 'A1' },
        { front: 'Q2', back: 'A2' },
      ],
    });

    expect(mockPrisma.$transaction).toHaveBeenCalled();
    expect(mockPrisma.flashcard.createMany).toHaveBeenCalled();
    expect(res.totalCards).toBe(2);
    expect(res.dueCards).toBe(2);
  });

  it('addCardsBatch gộp thẻ mới vào bộ có sẵn và bỏ qua thẻ trùng mặt trước', async () => {
    mockPrisma.flashcardDeck.findFirst.mockResolvedValue({ id: 'deck-1' });
    mockPrisma.flashcard.findMany.mockResolvedValue([
      { front: 'Chiến thắng Bạch Đằng?' },
    ]);
    mockPrisma.flashcard.createMany.mockResolvedValue({ count: 1 });
    mockPrisma.flashcardDeck.update.mockResolvedValue({ id: 'deck-1' });

    const res = await service.addCardsBatch('user-1', 'deck-1', {
      cards: [
        { front: '  chiến thắng bạch đằng? ', back: 'Trùng mặt trước' },
        { front: 'Khởi nghĩa Lam Sơn?', back: '1418–1427' },
        { front: 'khởi nghĩa lam sơn?', back: 'Trùng trong cùng batch' },
      ],
    });

    expect(res).toEqual({
      deckId: 'deck-1',
      addedCount: 1,
      skippedCount: 2,
      totalCards: 2,
    });
    expect(mockPrisma.flashcard.createMany).toHaveBeenCalledWith({
      data: [
        {
          deckId: 'deck-1',
          ownerId: 'user-1',
          front: 'Khởi nghĩa Lam Sơn?',
          back: '1418–1427',
          sourceNoteId: null,
        },
      ],
    });
  });

  describe('listAllDueCards', () => {
    it('ưu tiên thẻ khó/quên trước, sắp theo easeFactor thấp hơn rồi nextReviewAt tăng dần và gắn deckTitle', async () => {
      const t1 = new Date('2026-01-01T08:00:00Z');
      const t2 = new Date('2026-01-01T09:00:00Z');
      const t3 = new Date('2026-01-01T10:00:00Z');

      mockPrisma.flashcard.findMany.mockResolvedValue([
        {
          id: 'normal-newer',
          ownerId: 'user-1',
          deckId: 'deck-a',
          front: 'Q1',
          back: 'A1',
          repetitions: 3,
          easeFactor: 2.5,
          nextReviewAt: t3,
          deck: { id: 'deck-a', title: 'Triều Lý' },
        },
        {
          id: 'hard-ease-16-newer',
          ownerId: 'user-1',
          deckId: 'deck-b',
          front: 'Q2',
          back: 'A2',
          repetitions: 2,
          easeFactor: 1.6,
          nextReviewAt: t3,
          deck: { id: 'deck-b', title: 'Triều Trần' },
        },
        {
          id: 'normal-older',
          ownerId: 'user-1',
          deckId: 'deck-a',
          front: 'Q3',
          back: 'A3',
          repetitions: 2,
          easeFactor: 1.8,
          nextReviewAt: t1,
          deck: { id: 'deck-a', title: 'Triều Lý' },
        },
        {
          id: 'forgotten-ease-25',
          ownerId: 'user-1',
          deckId: 'deck-c',
          front: 'Q4',
          back: 'A4',
          repetitions: 0,
          easeFactor: 2.5,
          nextReviewAt: t1,
          deck: { id: 'deck-c', title: 'Khởi nghĩa Lam Sơn' },
        },
        {
          id: 'hard-ease-13-newer',
          ownerId: 'user-1',
          deckId: 'deck-b',
          front: 'Q5',
          back: 'A5',
          repetitions: 1,
          easeFactor: 1.3,
          nextReviewAt: t2,
          deck: { id: 'deck-b', title: 'Triều Trần' },
        },
        {
          id: 'hard-ease-16-older',
          ownerId: 'user-1',
          deckId: 'deck-c',
          front: 'Q6',
          back: 'A6',
          repetitions: 0,
          easeFactor: 1.6,
          nextReviewAt: t1,
          deck: { id: 'deck-c', title: 'Khởi nghĩa Lam Sơn' },
        },
      ]);

      const res = await service.listAllDueCards('user-1');

      expect(mockPrisma.flashcard.findMany).toHaveBeenCalledWith({
        where: {
          ownerId: 'user-1',
          nextReviewAt: { lte: expect.any(Date) },
        },
        include: {
          deck: { select: { id: true, title: true } },
        },
      });
      expect(res.cards.map((c) => c.id)).toEqual([
        'hard-ease-13-newer',
        'hard-ease-16-older',
        'hard-ease-16-newer',
        'forgotten-ease-25',
        'normal-older',
        'normal-newer',
      ]);
      expect(res.cards[0].deckTitle).toBe('Triều Trần');
      expect((res.cards[0] as Record<string, unknown>).deck).toBeUndefined();
      expect(res.totalDueCount).toBe(6);
      expect(res.hasMore).toBe(false);
    });

    it('giới hạn tối đa MIXED_DUE_BATCH_LIMIT (30) thẻ và trả totalDueCount / hasMore chính xác', async () => {
      const baseTime = new Date('2026-01-01T00:00:00Z').getTime();
      const total = 35;
      mockPrisma.flashcard.findMany.mockResolvedValue(
        Array.from({ length: total }, (_, idx) => ({
          id: `card-${idx}`,
          ownerId: 'user-1',
          deckId: 'deck-1',
          front: `Q${idx}`,
          back: `A${idx}`,
          repetitions: 2,
          easeFactor: 2.5,
          nextReviewAt: new Date(baseTime + idx * 60_000),
          deck: { id: 'deck-1', title: 'Lịch sử 12' },
        })),
      );

      const res = await service.listAllDueCards('user-1');

      expect(res.cards).toHaveLength(FLASHCARD_LIMITS.MIXED_DUE_BATCH_LIMIT);
      expect(res.totalDueCount).toBe(total);
      expect(res.hasMore).toBe(true);
      expect(res.cards[0].id).toBe('card-0');
      expect(res.cards[29].id).toBe('card-29');
      expect(res.cards[0].deckTitle).toBe('Lịch sử 12');
    });

    it('trả mảng rỗng và hasMore = false khi không có thẻ đến hạn', async () => {
      mockPrisma.flashcard.findMany.mockResolvedValue([]);

      const res = await service.listAllDueCards('user-1');

      expect(res).toEqual({
        cards: [],
        totalDueCount: 0,
        hasMore: false,
      });
    });
  });
});
