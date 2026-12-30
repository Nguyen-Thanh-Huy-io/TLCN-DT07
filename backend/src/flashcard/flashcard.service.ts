import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../common/services/prisma.service';
import { GamificationEventName } from '../gamification/gamification.constant';
import {
  AddCardsBatchDto,
  CreateCardDto,
  CreateDeckBatchDto,
  CreateDeckDto,
  UpdateCardDto,
  UpdateDeckDto,
} from './dto/flashcard.dto';
import {
  FLASHCARD_LIMITS,
  FLASHCARD_MESSAGES,
  FlashcardRating,
  SM2_DEFAULTS,
} from './flashcard.constant';
import { Sm2Scheduler } from './sm2.scheduler';

const MASTERED_INTERVAL_DAYS = 7;

export interface FlashcardDeckSummary {
  id: string;
  title: string;
  description: string | null;
  totalCards: number;
  dueCards: number;
  dueReviewCards: number;
  newCards: number;
  learningCards: number;
  masteredCards: number;
  nextDueAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class FlashcardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scheduler: Sm2Scheduler,
    @Optional() private readonly eventEmitter?: EventEmitter2,
  ) {}

  async listDecks(ownerId: string): Promise<FlashcardDeckSummary[]> {
    const now = new Date();
    const decks = await this.prisma.flashcardDeck.findMany({
      where: { ownerId },
      orderBy: { updatedAt: 'desc' },
      include: { _count: { select: { cards: true } } },
    });

    if (decks.length === 0) return [];

    const cards = await this.prisma.flashcard.findMany({
      where: {
        ownerId,
        deckId: { in: decks.map((d) => d.id) },
      },
      select: {
        deckId: true,
        intervalDays: true,
        nextReviewAt: true,
        lastReviewedAt: true,
      },
    });

    const statsMap = new Map<
      string,
      {
        due: number;
        dueReview: number;
        newCount: number;
        learning: number;
        mastered: number;
        nextDueAt: Date | null;
      }
    >();

    for (const card of cards) {
      const entry = statsMap.get(card.deckId) ?? {
        due: 0,
        dueReview: 0,
        newCount: 0,
        learning: 0,
        mastered: 0,
        nextDueAt: null,
      };
      if (card.nextReviewAt <= now) {
        entry.due += 1;
        if (card.lastReviewedAt) {
          entry.dueReview += 1;
        }
      } else if (!entry.nextDueAt || card.nextReviewAt < entry.nextDueAt) {
        entry.nextDueAt = card.nextReviewAt;
      }

      if (!card.lastReviewedAt) {
        entry.newCount += 1;
      } else if (card.intervalDays >= MASTERED_INTERVAL_DAYS) {
        entry.mastered += 1;
      } else {
        entry.learning += 1;
      }
      statsMap.set(card.deckId, entry);
    }

    return decks.map((d) => {
      const st = statsMap.get(d.id);
      return {
        id: d.id,
        title: d.title,
        description: d.description,
        totalCards: d._count.cards,
        dueCards: st?.due ?? 0,
        dueReviewCards: st?.dueReview ?? 0,
        newCards: st?.newCount ?? 0,
        learningCards: st?.learning ?? 0,
        masteredCards: st?.mastered ?? 0,
        nextDueAt: st?.nextDueAt ?? null,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      };
    });
  }

  async createDeck(ownerId: string, dto: CreateDeckDto) {
    const count = await this.prisma.flashcardDeck.count({ where: { ownerId } });
    if (count >= FLASHCARD_LIMITS.MAX_DECKS_PER_USER) {
      throw new BadRequestException(FLASHCARD_MESSAGES.TOO_MANY_DECKS);
    }
    return this.prisma.flashcardDeck.create({
      data: {
        ownerId,
        title: dto.title,
        description: dto.description ?? null,
      },
    });
  }

  async createDeckBatch(ownerId: string, dto: CreateDeckBatchDto) {
    const count = await this.prisma.flashcardDeck.count({ where: { ownerId } });
    if (count >= FLASHCARD_LIMITS.MAX_DECKS_PER_USER) {
      throw new BadRequestException(FLASHCARD_MESSAGES.TOO_MANY_DECKS);
    }

    return this.prisma.$transaction(async (tx) => {
      const deck = await tx.flashcardDeck.create({
        data: {
          ownerId,
          title: dto.title,
          description: dto.description ?? null,
        },
      });

      await tx.flashcard.createMany({
        data: dto.cards.map((c) => ({
          deckId: deck.id,
          ownerId,
          front: c.front,
          back: c.back,
          sourceNoteId: c.sourceNoteId ?? null,
        })),
      });

      return {
        ...deck,
        totalCards: dto.cards.length,
        dueCards: dto.cards.length,
      };
    });
  }

  async addCardsBatch(
    ownerId: string,
    deckId: string,
    dto: AddCardsBatchDto,
  ): Promise<{
    deckId: string;
    addedCount: number;
    skippedCount: number;
    totalCards: number;
  }> {
    await this.assertDeckOwned(ownerId, deckId);

    const existingCards = await this.prisma.flashcard.findMany({
      where: { deckId, ownerId },
      select: { front: true },
    });
    const seenFronts = new Set(
      existingCards.map((c) => c.front.trim().toLowerCase()),
    );

    const rawCards = Array.isArray(dto?.cards) ? dto.cards : [];
    const uniqueNewCards: CreateCardDto[] = [];
    for (const card of rawCards) {
      if (
        !card ||
        typeof card.front !== 'string' ||
        typeof card.back !== 'string'
      ) {
        continue;
      }
      const key = card.front.trim().toLowerCase();
      if (!key || !card.back.trim() || seenFronts.has(key)) continue;
      seenFronts.add(key);
      uniqueNewCards.push(card);
    }

    if (
      existingCards.length + uniqueNewCards.length >
      FLASHCARD_LIMITS.MAX_CARDS_PER_DECK
    ) {
      throw new BadRequestException(FLASHCARD_MESSAGES.TOO_MANY_CARDS);
    }

    if (uniqueNewCards.length > 0) {
      await this.prisma.$transaction(async (tx) => {
        await tx.flashcard.createMany({
          data: uniqueNewCards.map((c) => ({
            deckId,
            ownerId,
            front: c.front,
            back: c.back,
            sourceNoteId: c.sourceNoteId ?? null,
          })),
        });
        await tx.flashcardDeck.update({
          where: { id: deckId },
          data: { updatedAt: new Date() },
        });
      });
    }

    return {
      deckId,
      addedCount: uniqueNewCards.length,
      skippedCount: rawCards.length - uniqueNewCards.length,
      totalCards: existingCards.length + uniqueNewCards.length,
    };
  }

  async updateDeck(ownerId: string, deckId: string, dto: UpdateDeckDto) {
    await this.assertDeckOwned(ownerId, deckId);
    return this.prisma.flashcardDeck.update({
      where: { id: deckId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
      },
    });
  }

  async deleteDeck(ownerId: string, deckId: string) {
    await this.assertDeckOwned(ownerId, deckId);
    await this.prisma.flashcardDeck.delete({ where: { id: deckId } });
    return { deleted: true };
  }

  async listCards(ownerId: string, deckId: string) {
    await this.assertDeckOwned(ownerId, deckId);
    return this.prisma.flashcard.findMany({
      where: { ownerId, deckId },
      orderBy: [{ nextReviewAt: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async listAllDueCards(userId: string) {
    const now = new Date();
    const dueCards = await this.prisma.flashcard.findMany({
      where: {
        ownerId: userId,
        nextReviewAt: { lte: now },
      },
      include: {
        deck: { select: { id: true, title: true } },
      },
    });

    const sorted = [...dueCards].sort((a, b) => this.compareDuePriority(a, b));
    const cards = sorted
      .slice(0, FLASHCARD_LIMITS.MIXED_DUE_BATCH_LIMIT)
      .map(({ deck, ...card }) => ({
        ...card,
        deckTitle: deck.title,
      }));
    const totalDueCount = dueCards.length;

    return {
      cards,
      totalDueCount,
      hasMore: totalDueCount > cards.length,
    };
  }

  async listDueCards(ownerId: string, deckId: string) {
    await this.assertDeckOwned(ownerId, deckId);
    return this.prisma.flashcard.findMany({
      where: {
        ownerId,
        deckId,
        nextReviewAt: { lte: new Date() },
      },
      orderBy: [{ nextReviewAt: 'asc' }, { createdAt: 'asc' }],
      take: FLASHCARD_LIMITS.DUE_BATCH_LIMIT,
    });
  }

  async createCard(ownerId: string, deckId: string, dto: CreateCardDto) {
    await this.assertDeckOwned(ownerId, deckId);
    const count = await this.prisma.flashcard.count({ where: { deckId } });
    if (count >= FLASHCARD_LIMITS.MAX_CARDS_PER_DECK) {
      throw new BadRequestException(FLASHCARD_MESSAGES.TOO_MANY_CARDS);
    }
    return this.prisma.flashcard.create({
      data: {
        deckId,
        ownerId,
        front: dto.front,
        back: dto.back,
        sourceNoteId: dto.sourceNoteId ?? null,
      },
    });
  }

  async updateCard(ownerId: string, cardId: string, dto: UpdateCardDto) {
    await this.assertCardOwned(ownerId, cardId);
    return this.prisma.flashcard.update({
      where: { id: cardId },
      data: {
        ...(dto.front !== undefined ? { front: dto.front } : {}),
        ...(dto.back !== undefined ? { back: dto.back } : {}),
      },
    });
  }

  async deleteCard(ownerId: string, cardId: string) {
    await this.assertCardOwned(ownerId, cardId);
    await this.prisma.flashcard.delete({ where: { id: cardId } });
    return { deleted: true };
  }

  async reviewCard(ownerId: string, cardId: string, rating: FlashcardRating) {
    const card = await this.assertCardOwned(ownerId, cardId);
    const now = new Date();
    const next = this.scheduler.schedule(
      {
        repetitions: card.repetitions,
        intervalDays: card.intervalDays,
        easeFactor: card.easeFactor,
      },
      rating,
      now,
    );

    const updated = await this.prisma.flashcard.update({
      where: { id: cardId },
      data: {
        repetitions: next.repetitions,
        intervalDays: next.intervalDays,
        easeFactor: next.easeFactor,
        nextReviewAt: next.nextReviewAt,
        lastReviewedAt: now,
      },
    });
    this.eventEmitter?.emit(GamificationEventName.FLASHCARD_REVIEWED, {
      userId: ownerId,
      cardId,
      rating,
    });
    return updated;
  }

  private isHardDueCard(card: {
    repetitions: number;
    easeFactor: number;
  }): boolean {
    return (
      card.repetitions === 0 ||
      card.easeFactor <= SM2_DEFAULTS.HARD_EASE_THRESHOLD
    );
  }

  private compareDuePriority(
    a: { repetitions: number; easeFactor: number; nextReviewAt: Date },
    b: { repetitions: number; easeFactor: number; nextReviewAt: Date },
  ): number {
    const isHardA = this.isHardDueCard(a);
    const isHardB = this.isHardDueCard(b);
    if (isHardA !== isHardB) {
      return isHardA ? -1 : 1;
    }
    if (isHardA && isHardB && a.easeFactor !== b.easeFactor) {
      return a.easeFactor - b.easeFactor;
    }
    return a.nextReviewAt.getTime() - b.nextReviewAt.getTime();
  }

  private async assertDeckOwned(ownerId: string, deckId: string) {
    const deck = await this.prisma.flashcardDeck.findFirst({
      where: { id: deckId, ownerId },
      select: { id: true },
    });
    if (!deck) throw new NotFoundException(FLASHCARD_MESSAGES.DECK_NOT_FOUND);
    return deck;
  }

  private async assertCardOwned(ownerId: string, cardId: string) {
    const card = await this.prisma.flashcard.findFirst({
      where: { id: cardId, ownerId },
    });
    if (!card) throw new NotFoundException(FLASHCARD_MESSAGES.CARD_NOT_FOUND);
    return card;
  }
}
