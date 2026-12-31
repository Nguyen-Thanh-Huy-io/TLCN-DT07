import { NotificationType } from '@prisma/client';
import {
  ReviewDecision,
  ReviewedContentKind,
} from '../common/constants/content-review-events.constant';
import { ContentReviewListener } from './content-review.listener';

describe('ContentReviewListener', () => {
  const buildFixture = (authorEmail: string | null = 'editor@hisgo.vn') => {
    const prisma = {
      authUser: {
        findUnique: jest
          .fn()
          .mockResolvedValue(authorEmail ? { email: authorEmail } : null),
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'admin-2' }, { id: 'admin-3' }]),
      },
    };
    const notificationService = {
      notify: jest.fn().mockResolvedValue(undefined),
    };
    const emailQueueService = {
      sendContentReviewEmail: jest.fn().mockResolvedValue(undefined),
    };
    const listener = new ContentReviewListener(
      prisma as never,
      notificationService as never,
      emailQueueService as never,
    );
    return { prisma, notificationService, emailQueueService, listener };
  };

  it('gửi cả In-App và Email khi bài học được duyệt', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleContentReviewed({
      kind: ReviewedContentKind.LESSON,
      decision: ReviewDecision.APPROVED,
      contentId: 'lesson-1',
      title: 'Chiến thắng Bạch Đằng',
      authorId: 'editor-1',
      reviewerId: 'admin-1',
      linkUrl: '/lessons/lesson-1',
    });

    expect(notificationService.notify).toHaveBeenCalledWith(
      'editor-1',
      NotificationType.CONTENT_APPROVED,
      'Bài học của bạn đã được duyệt',
      '"Chiến thắng Bạch Đằng" đã được phê duyệt và xuất bản trên hệ thống.',
      '/lessons/lesson-1',
    );
    expect(emailQueueService.sendContentReviewEmail).toHaveBeenCalledWith(
      'editor@hisgo.vn',
      '[HISGO CMS] Bài học của bạn đã được duyệt',
      '"Chiến thắng Bạch Đằng" đã được phê duyệt và xuất bản trên hệ thống.',
      '/lessons/lesson-1',
    );
  });

  it('gửi cả In-App và Email kèm lý do khi bài viết bị từ chối', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleContentReviewed({
      kind: ReviewedContentKind.ARTICLE,
      decision: ReviewDecision.REJECTED,
      contentId: 'art-1',
      title: 'Nhà Trần',
      authorId: 'editor-1',
      reviewerId: 'admin-1',
      reason: 'Thiếu nguồn sử liệu tham khảo',
      linkUrl: '/articles/art-1',
    });

    expect(notificationService.notify).toHaveBeenCalledWith(
      'editor-1',
      NotificationType.CONTENT_REJECTED,
      'Bài viết của bạn cần chỉnh sửa',
      '"Nhà Trần" đã bị từ chối duyệt. Lý do: Thiếu nguồn sử liệu tham khảo',
      '/articles/art-1',
    );
    expect(emailQueueService.sendContentReviewEmail).toHaveBeenCalledTimes(1);
  });

  it('bỏ qua nếu không có authorId hoặc người duyệt trùng tác giả', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleContentReviewed({
      kind: ReviewedContentKind.REVISION,
      decision: ReviewDecision.APPROVED,
      contentId: 'rev-1',
      title: 'Sửa nội dung',
      authorId: 'admin-1',
      reviewerId: 'admin-1',
      linkUrl: '/review',
    });

    expect(notificationService.notify).not.toHaveBeenCalled();
    expect(emailQueueService.sendContentReviewEmail).not.toHaveBeenCalled();
  });

  it('gửi thông báo In-App cho các ADMIN khác tác giả khi gửi duyệt Lộ trình / Mạch', async () => {
    const { prisma, notificationService, listener } = buildFixture();

    await listener.handleContentSubmitted({
      kind: ReviewedContentKind.CURRICULUM_TRACK,
      contentId: 'track-1',
      title: 'Tiến trình 2',
      authorId: 'admin-1',
      linkUrl: '/review?tab=LEARNING_PATH',
      detail: '2 chặng',
    });

    expect(prisma.authUser.findMany).toHaveBeenCalledWith({
      where: {
        role: 'ADMIN',
        id: { not: 'admin-1' },
      },
      select: { id: true },
    });
    expect(notificationService.notify).toHaveBeenCalledTimes(2);
    expect(notificationService.notify).toHaveBeenCalledWith(
      'admin-2',
      NotificationType.OFFICIAL_REPLY,
      'Mạch tiến trình mới chờ kiểm duyệt',
      '"Tiến trình 2" (2 chặng) vừa được gửi duyệt.',
      '/review?tab=LEARNING_PATH',
    );
  });

  it('gửi thông báo duyệt Lộ trình học cho tác giả', async () => {
    const { notificationService, listener } = buildFixture();

    await listener.handleContentReviewed({
      kind: ReviewedContentKind.LEARNING_PATH,
      decision: ReviewDecision.APPROVED,
      contentId: 'path-1',
      title: 'Chặng 1',
      authorId: 'editor-1',
      reviewerId: 'admin-1',
      linkUrl: '/curriculum?pathId=path-1',
    });

    expect(notificationService.notify).toHaveBeenCalledWith(
      'editor-1',
      NotificationType.CONTENT_APPROVED,
      'Lộ trình học của bạn đã được duyệt',
      '"Chặng 1" đã được phê duyệt và xuất bản trên hệ thống.',
      '/curriculum?pathId=path-1',
    );
  });

  it('gửi cả In-App và Email kèm lý do khi đề kiểm tra bị lưu trữ', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleArchiveChanged({
      kind: ReviewedContentKind.QUIZ,
      archived: true,
      contentId: 'quiz-1',
      title: 'Kiểm tra nhà Lý',
      authorId: 'editor-1',
      actorId: 'admin-1',
      reason: '  Câu hỏi số 3 chưa chính xác  ',
      linkUrl: '/quizzes',
    });

    expect(notificationService.notify).toHaveBeenCalledWith(
      'editor-1',
      NotificationType.CONTENT_REJECTED,
      'Đề kiểm tra của bạn đã được lưu trữ',
      '"Kiểm tra nhà Lý" đã được quản trị viên chuyển sang trạng thái lưu trữ. Lý do: Câu hỏi số 3 chưa chính xác',
      '/quizzes',
    );
    expect(emailQueueService.sendContentReviewEmail).toHaveBeenCalledWith(
      'editor@hisgo.vn',
      '[HISGO CMS] Đề kiểm tra của bạn đã được lưu trữ',
      '"Kiểm tra nhà Lý" đã được quản trị viên chuyển sang trạng thái lưu trữ. Lý do: Câu hỏi số 3 chưa chính xác',
      '/quizzes',
    );
  });

  it('gửi thông báo lưu trữ không kèm câu lý do khi reason trống', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleArchiveChanged({
      kind: ReviewedContentKind.ARTICLE,
      archived: true,
      contentId: 'art-1',
      title: 'Nhà Trần',
      authorId: 'editor-1',
      actorId: 'admin-1',
      reason: '   ',
      linkUrl: '/articles/art-1',
    });

    expect(notificationService.notify).toHaveBeenCalledWith(
      'editor-1',
      NotificationType.CONTENT_REJECTED,
      'Bài viết của bạn đã được lưu trữ',
      '"Nhà Trần" đã được quản trị viên chuyển sang trạng thái lưu trữ.',
      '/articles/art-1',
    );
    expect(emailQueueService.sendContentReviewEmail).toHaveBeenCalledTimes(1);
  });

  it('gửi cả In-App và Email khi nội dung được xuất bản lại từ lưu trữ', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleArchiveChanged({
      kind: ReviewedContentKind.QUIZ,
      archived: false,
      contentId: 'quiz-1',
      title: 'Kiểm tra nhà Lý',
      authorId: 'editor-1',
      actorId: 'admin-1',
      linkUrl: '/quizzes',
    });

    expect(notificationService.notify).toHaveBeenCalledWith(
      'editor-1',
      NotificationType.CONTENT_APPROVED,
      'Đề kiểm tra của bạn đã được xuất bản lại',
      '"Kiểm tra nhà Lý" đã được quản trị viên xuất bản lại và hiển thị trở lại trên hệ thống.',
      '/quizzes',
    );
    expect(emailQueueService.sendContentReviewEmail).toHaveBeenCalledWith(
      'editor@hisgo.vn',
      '[HISGO CMS] Đề kiểm tra của bạn đã được xuất bản lại',
      '"Kiểm tra nhà Lý" đã được quản trị viên xuất bản lại và hiển thị trở lại trên hệ thống.',
      '/quizzes',
    );
  });

  it('bỏ qua thông báo archive nếu không có authorId hoặc actorId trùng authorId', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleArchiveChanged({
      kind: ReviewedContentKind.LESSON,
      archived: true,
      contentId: 'lesson-1',
      title: 'Bạch Đằng',
      authorId: 'admin-1',
      actorId: 'admin-1',
      linkUrl: '/lessons/lesson-1',
    });
    await listener.handleArchiveChanged({
      kind: ReviewedContentKind.LESSON,
      archived: false,
      contentId: 'lesson-1',
      title: 'Bạch Đằng',
      authorId: null,
      actorId: 'admin-1',
      linkUrl: '/lessons/lesson-1',
    });

    expect(notificationService.notify).not.toHaveBeenCalled();
    expect(emailQueueService.sendContentReviewEmail).not.toHaveBeenCalled();
  });
});
