import { NotificationType, UserRole } from '@prisma/client';
import { UserRoleChangeListener } from './user-role-change.listener';

describe('UserRoleChangeListener', () => {
  const buildFixture = () => {
    const notificationService = {
      notify: jest.fn().mockResolvedValue(undefined),
    };
    const emailQueueService = {
      sendAccountNoticeEmail: jest.fn().mockResolvedValue(undefined),
    };
    const listener = new UserRoleChangeListener(
      notificationService as never,
      emailQueueService as never,
    );
    return { notificationService, emailQueueService, listener };
  };

  it('nâng quyền lên MODERATOR chưa xác minh email: gửi In-App và Email kèm nhắc OTP + link /cms', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleRoleChanged({
      userId: 'user-1',
      email: 'mod@hisgo.io.vn',
      username: 'mod_user',
      previousRole: UserRole.USER,
      newRole: UserRole.MODERATOR,
      verified: false,
      changedById: 'super-1',
    });

    expect(notificationService.notify).toHaveBeenCalledWith(
      'user-1',
      NotificationType.OFFICIAL_REPLY,
      'Vai trò tài khoản HISGO của bạn đã được cập nhật',
      expect.stringContaining('Gửi mã OTP & Xác minh email'),
      '/cms',
    );
    expect(emailQueueService.sendAccountNoticeEmail).toHaveBeenCalledWith(
      'mod@hisgo.io.vn',
      '[HISGO] Vai trò tài khoản HISGO của bạn đã được cập nhật',
      expect.stringContaining('Biên tập viên (Moderator)'),
      '/cms',
      'Mở không gian quản trị CMS',
    );
  });

  it('nâng quyền lên ADMIN đã xác minh email: gửi link /cms và không nhắc OTP', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleRoleChanged({
      userId: 'user-2',
      email: 'admin@hisgo.io.vn',
      username: 'admin_user',
      previousRole: UserRole.MODERATOR,
      newRole: UserRole.ADMIN,
      verified: true,
    });

    const inAppMessage = notificationService.notify.mock.calls[0][3] as string;
    expect(inAppMessage).not.toContain('OTP');
    expect(notificationService.notify).toHaveBeenCalledWith(
      'user-2',
      NotificationType.OFFICIAL_REPLY,
      expect.any(String),
      expect.stringContaining('Quản trị viên (Admin)'),
      '/cms',
    );
    expect(emailQueueService.sendAccountNoticeEmail).toHaveBeenCalledWith(
      'admin@hisgo.io.vn',
      expect.any(String),
      expect.not.stringContaining('OTP'),
      '/cms',
      'Mở không gian quản trị CMS',
    );
  });

  it('hạ quyền về USER: gửi link /tai-khoan và CTA Đăng nhập lại HISGO', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleRoleChanged({
      userId: 'user-3',
      email: 'learner@hisgo.io.vn',
      username: 'learner',
      previousRole: UserRole.MODERATOR,
      newRole: UserRole.USER,
      verified: true,
    });

    expect(notificationService.notify).toHaveBeenCalledWith(
      'user-3',
      NotificationType.OFFICIAL_REPLY,
      expect.any(String),
      expect.stringContaining('Học viên'),
      '/tai-khoan',
    );
    expect(emailQueueService.sendAccountNoticeEmail).toHaveBeenCalledWith(
      'learner@hisgo.io.vn',
      expect.any(String),
      expect.any(String),
      '/tai-khoan',
      'Đăng nhập lại HISGO',
    );
  });

  it('bỏ qua nếu không thay đổi vai trò', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();

    await listener.handleRoleChanged({
      userId: 'user-4',
      email: 'same@hisgo.io.vn',
      username: 'same',
      previousRole: UserRole.USER,
      newRole: UserRole.USER,
      verified: true,
    });

    expect(notificationService.notify).not.toHaveBeenCalled();
    expect(emailQueueService.sendAccountNoticeEmail).not.toHaveBeenCalled();
  });

  it('lỗi In-App không làm gián đoạn việc đưa Email vào hàng đợi', async () => {
    const { notificationService, emailQueueService, listener } = buildFixture();
    notificationService.notify.mockRejectedValueOnce(
      new Error('DB tạm gián đoạn'),
    );

    await expect(
      listener.handleRoleChanged({
        userId: 'user-5',
        email: 'retry@hisgo.io.vn',
        username: 'retry_user',
        previousRole: UserRole.USER,
        newRole: UserRole.ADMIN,
        verified: true,
      }),
    ).resolves.toBeUndefined();

    expect(emailQueueService.sendAccountNoticeEmail).toHaveBeenCalledTimes(1);
  });
});
