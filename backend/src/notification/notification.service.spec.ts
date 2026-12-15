import { Test } from '@nestjs/testing';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { NotificationGateway } from './notification.gateway';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;

  const prisma = {
    notification: {
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    flashcard: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
  };

  const gateway = {
    emitNewNotification: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationGateway, useValue: gateway },
      ],
    }).compile();

    service = moduleRef.get(NotificationService);
  });

  it('getUserNotifications trả về nhắc ôn flashcard (ước tính phút, thẻ khó) khi có thẻ đã học đến hạn ngoài cooldown', async () => {
    const items = [{ id: 'n-1', title: 'Mới' }];
    const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);
    prisma.notification.findMany.mockResolvedValue(items);
    prisma.notification.count.mockResolvedValue(3);
    prisma.flashcard.findMany.mockResolvedValue([
      { deckId: 'd-1', easeFactor: 1.6, repetitions: 1 },
      { deckId: 'd-1', easeFactor: 2.5, repetitions: 0 },
      { deckId: 'd-2', easeFactor: 2.5, repetitions: 2 },
    ]);
    prisma.flashcard.findFirst.mockResolvedValue({
      lastReviewedAt: fourHoursAgo,
    });

    const res = await service.getUserNotifications('u-1', 15);
    expect(res).toEqual({
      items,
      unreadCount: 3,
      flashcardReminder: {
        dueCount: 3,
        totalDueCount: 3,
        hasOverflow: false,
        deckCount: 2,
        hardCount: 2,
        estimatedMinutes: 1,
        linkUrl: '/the-ghi-nho',
      },
    });
    expect(prisma.notification.findMany).toHaveBeenCalledWith({
      where: { userId: 'u-1' },
      orderBy: { createdAt: 'desc' },
      take: 15,
    });
  });

  it('getUserNotifications giữ im lặng (null) nếu người dùng vừa ôn thẻ trong 2 giờ gần đây', async () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    prisma.notification.findMany.mockResolvedValue([]);
    prisma.notification.count.mockResolvedValue(0);
    prisma.flashcard.findMany.mockResolvedValue([
      { deckId: 'd-1', easeFactor: 2.5, repetitions: 1 },
    ]);
    prisma.flashcard.findFirst.mockResolvedValue({
      lastReviewedAt: tenMinutesAgo,
    });

    const res = await service.getUserNotifications('u-1', 10);
    expect(res).toEqual({ items: [], unreadCount: 0, flashcardReminder: null });
  });

  it('getUserNotifications trả flashcardReminder = null khi không có thẻ đến hạn', async () => {
    prisma.notification.findMany.mockResolvedValue([]);
    prisma.notification.count.mockResolvedValue(0);
    prisma.flashcard.findMany.mockResolvedValue([]);
    prisma.flashcard.findFirst.mockResolvedValue(null);

    const res = await service.getUserNotifications('u-1', 10);
    expect(res).toEqual({ items: [], unreadCount: 0, flashcardReminder: null });
  });

  it('markAsRead đánh dấu từng thông báo khi truyền id hoặc toàn bộ khi bỏ trống id', async () => {
    await expect(service.markAsRead('u-1', 'n-1')).resolves.toEqual({
      success: true,
    });
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { id: 'n-1', userId: 'u-1' },
      data: { isRead: true },
    });

    await expect(service.markAsRead('u-1')).resolves.toEqual({ success: true });
    expect(prisma.notification.updateMany).toHaveBeenLastCalledWith({
      where: { userId: 'u-1', isRead: false },
      data: { isRead: true },
    });
  });

  it('notify lưu thông báo, phát realtime qua gateway và nuốt lỗi nếu gateway lỗi', async () => {
    const created = { id: 'n-2', userId: 'u-1', title: 'Theo dõi mới' };
    prisma.notification.create.mockResolvedValue(created);

    const res = await service.notify(
      'u-1',
      NotificationType.NEW_FOLLOWER,
      'Theo dõi mới',
      'Nội dung',
      '/cong-dong',
    );
    expect(res).toEqual(created);
    expect(gateway.emitNewNotification).toHaveBeenCalledWith('u-1', created);

    gateway.emitNewNotification.mockImplementationOnce(() => {
      throw new Error('socket disconnected');
    });
    await expect(
      service.notify(
        'u-1',
        NotificationType.CONTENT_APPROVED,
        'Duyệt bài',
        'OK',
      ),
    ).resolves.toEqual(created);
  });
});
