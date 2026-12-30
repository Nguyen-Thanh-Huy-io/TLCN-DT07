import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../common/services/prisma.service';
import { NotificationType } from '@prisma/client';
import { NotificationGateway } from './notification.gateway';

const FLASHCARD_REMINDER_URL = '/the-ghi-nho';
const DAILY_DUE_CAP = 50;
const STUDY_COOLDOWN_MS = 2 * 60 * 60 * 1000;
const SECONDS_PER_CARD = 20;
const LEECH_EASE_FACTOR = 1.7;

export interface FlashcardDueReminder {
  dueCount: number;
  totalDueCount: number;
  hasOverflow: boolean;
  deckCount: number;
  hardCount: number;
  estimatedMinutes: number;
  linkUrl: string;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationGateway: NotificationGateway,
  ) {}

  async getUserNotifications(userId: string, limit = 20) {
    const now = new Date();
    const [items, unreadCount, dueCards, latestReview] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
      this.prisma.flashcard.findMany({
        where: {
          ownerId: userId,
          lastReviewedAt: { not: null },
          nextReviewAt: { lte: now },
        },
        select: { deckId: true, easeFactor: true, repetitions: true },
      }),
      this.prisma.flashcard.findFirst({
        where: { ownerId: userId, lastReviewedAt: { not: null } },
        orderBy: { lastReviewedAt: 'desc' },
        select: { lastReviewedAt: true },
      }),
    ]);

    const flashcardReminder = this.buildFlashcardReminder(
      dueCards,
      latestReview?.lastReviewedAt ?? null,
      now,
    );

    return { items, unreadCount, flashcardReminder };
  }

  private buildFlashcardReminder(
    dueCards: Array<{
      deckId: string;
      easeFactor: number;
      repetitions: number;
    }>,
    lastReviewedAt: Date | null,
    now: Date,
  ): FlashcardDueReminder | null {
    if (dueCards.length === 0) return null;

    // Không nhắc ngay sau khi người dùng vừa học xong (giữ im lặng trong 2 giờ)
    if (
      lastReviewedAt &&
      now.getTime() - lastReviewedAt.getTime() < STUDY_COOLDOWN_MS
    ) {
      return null;
    }

    const totalDueCount = dueCards.length;
    const dueCount = Math.min(totalDueCount, DAILY_DUE_CAP);
    const hardCount = dueCards.filter(
      (c) => c.repetitions === 0 || c.easeFactor <= LEECH_EASE_FACTOR,
    ).length;

    return {
      dueCount,
      totalDueCount,
      hasOverflow: totalDueCount > DAILY_DUE_CAP,
      deckCount: new Set(dueCards.map((c) => c.deckId)).size,
      hardCount: Math.min(hardCount, dueCount),
      estimatedMinutes: Math.max(
        1,
        Math.round((dueCount * SECONDS_PER_CARD) / 60),
      ),
      linkUrl: FLASHCARD_REMINDER_URL,
    };
  }

  async markAsRead(userId: string, id?: string) {
    if (id) {
      await this.prisma.notification.updateMany({
        where: { id, userId },
        data: { isRead: true },
      });
    } else {
      await this.prisma.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true },
      });
    }
    return { success: true };
  }

  async notify(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    linkUrl?: string,
  ) {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        linkUrl,
      },
    });

    try {
      this.notificationGateway.emitNewNotification(userId, notification);
    } catch (err) {
      this.logger.warn(
        `Không phát được websocket notification userId=${userId} type=${type}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    return notification;
  }
}
