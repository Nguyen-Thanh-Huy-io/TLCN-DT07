import { Injectable, Logger, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationType, UserRole } from '@prisma/client';
import {
  USER_ACCOUNT_EVENTS,
  type UserRoleChangedPayload,
} from '../common/constants/user-account-events.constant';
import { EmailQueueService } from '../common/queues/email/email.queue';
import { NotificationService } from './notification.service';

const USER_ROLE_LABELS: Record<UserRole, string> = {
  [UserRole.USER]: 'Học viên',
  [UserRole.MODERATOR]: 'Biên tập viên (Moderator)',
  [UserRole.ADMIN]: 'Quản trị viên (Admin)',
  [UserRole.SUPERADMIN]: 'Quản trị cấp cao (SuperAdmin)',
};

const CMS_ROLES: ReadonlySet<UserRole> = new Set([
  UserRole.MODERATOR,
  UserRole.ADMIN,
  UserRole.SUPERADMIN,
]);

const ROLE_CHANGED_TITLE = 'Vai trò tài khoản HISGO của bạn đã được cập nhật';
const CMS_LINK_URL = '/cms';
const ACCOUNT_LINK_URL = '/tai-khoan';
const CMS_CTA_LABEL = 'Mở không gian quản trị CMS';
const RELOGIN_CTA_LABEL = 'Đăng nhập lại HISGO';

function formatRoleChangeNotice(payload: UserRoleChangedPayload) {
  const previousLabel =
    USER_ROLE_LABELS[payload.previousRole] ?? payload.previousRole;
  const newLabel = USER_ROLE_LABELS[payload.newRole] ?? payload.newRole;
  const isCmsRole = CMS_ROLES.has(payload.newRole);
  const baseMessage =
    `Vai trò tài khoản của bạn đã được thay đổi từ "${previousLabel}" sang "${newLabel}". ` +
    'Phiên đăng nhập hiện tại đã được thu hồi để áp dụng quyền mới, vui lòng đăng nhập lại.';
  const verifyHint =
    isCmsRole && !payload.verified
      ? ' Tài khoản chưa xác minh email — vui lòng nhấn "Gửi mã OTP & Xác minh email" ngay tại màn hình đăng nhập trước khi truy cập CMS.'
      : '';

  return {
    title: ROLE_CHANGED_TITLE,
    message: `${baseMessage}${verifyHint}`,
    linkUrl: isCmsRole ? CMS_LINK_URL : ACCOUNT_LINK_URL,
    ctaLabel: isCmsRole ? CMS_CTA_LABEL : RELOGIN_CTA_LABEL,
  };
}

/**
 * Observer lắng nghe sự kiện đổi vai trò tài khoản (`user.role.changed`)
 * để gửi đồng thời thông báo In-App và Email Gmail qua BullMQ.
 */
@Injectable()
export class UserRoleChangeListener {
  private readonly logger = new Logger(UserRoleChangeListener.name);

  constructor(
    private readonly notificationService: NotificationService,
    @Optional() private readonly emailQueueService?: EmailQueueService,
  ) {}

  @OnEvent(USER_ACCOUNT_EVENTS.ROLE_CHANGED, { async: true })
  async handleRoleChanged(payload: UserRoleChangedPayload): Promise<void> {
    if (!payload.userId || payload.previousRole === payload.newRole) return;

    const { title, message, linkUrl, ctaLabel } =
      formatRoleChangeNotice(payload);
    await this.dispatchInAppNotice(payload.userId, title, message, linkUrl);
    await this.enqueueRoleChangedEmail(
      payload.email,
      title,
      message,
      linkUrl,
      ctaLabel,
    );
  }

  private async dispatchInAppNotice(
    userId: string,
    title: string,
    message: string,
    linkUrl: string,
  ): Promise<void> {
    try {
      await this.notificationService.notify(
        userId,
        NotificationType.OFFICIAL_REPLY,
        title,
        message,
        linkUrl,
      );
    } catch (error) {
      this.logger.warn(
        `Không gửi được thông báo đổi vai trò In-App cho người dùng ${userId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async enqueueRoleChangedEmail(
    email: string,
    title: string,
    message: string,
    linkUrl: string,
    ctaLabel: string,
  ): Promise<void> {
    if (!this.emailQueueService || !email?.trim()) return;
    try {
      await this.emailQueueService.sendAccountNoticeEmail(
        email.trim(),
        `[HISGO] ${title}`,
        message,
        linkUrl,
        ctaLabel,
      );
    } catch (error) {
      this.logger.warn(
        `Không đưa được email đổi vai trò vào hàng đợi cho ${email}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
