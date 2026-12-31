import { Injectable, Logger, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationType, UserRole } from '@prisma/client';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewDecision,
  ReviewedContentKind,
  type ContentArchiveChangedPayload,
  type ContentReviewedPayload,
  type ContentSubmittedPayload,
} from '../common/constants/content-review-events.constant';
import { EmailQueueService } from '../common/queues/email/email.queue';
import { PrismaService } from '../common/services/prisma.service';
import { NotificationService } from './notification.service';

const CONTENT_KIND_LABELS: Record<ReviewedContentKind, string> = {
  [ReviewedContentKind.LESSON]: 'Bài học',
  [ReviewedContentKind.ARTICLE]: 'Bài viết',
  [ReviewedContentKind.TIMELINE]: 'Dòng thời gian',
  [ReviewedContentKind.REVISION]: 'Bản đề xuất chỉnh sửa',
  [ReviewedContentKind.LEARNING_PATH]: 'Lộ trình học',
  [ReviewedContentKind.CURRICULUM_TRACK]: 'Mạch tiến trình',
  [ReviewedContentKind.QUIZ]: 'Đề kiểm tra',
};

function formatArchiveCopy(payload: ContentArchiveChangedPayload) {
  const kindLabel = CONTENT_KIND_LABELS[payload.kind] ?? 'Nội dung';
  const trimmedReason = payload.reason?.trim();
  if (payload.archived) {
    return {
      notificationType: NotificationType.CONTENT_REJECTED,
      title: `${kindLabel} của bạn đã được lưu trữ`,
      message: `"${payload.title}" đã được quản trị viên chuyển sang trạng thái lưu trữ.${trimmedReason ? ` Lý do: ${trimmedReason}` : ''}`,
    };
  }
  return {
    notificationType: NotificationType.CONTENT_APPROVED,
    title: `${kindLabel} của bạn đã được xuất bản lại`,
    message: `"${payload.title}" đã được quản trị viên xuất bản lại và hiển thị trở lại trên hệ thống.`,
  };
}

function formatReviewCopy(payload: ContentReviewedPayload) {
  const kindLabel = CONTENT_KIND_LABELS[payload.kind] ?? 'Nội dung';
  const isApproved = payload.decision === ReviewDecision.APPROVED;
  const trimmedReason = payload.reason?.trim();
  const title = isApproved
    ? `${kindLabel} của bạn đã được duyệt`
    : `${kindLabel} của bạn cần chỉnh sửa`;
  const message = isApproved
    ? `"${payload.title}" đã được phê duyệt và xuất bản trên hệ thống.`
    : `"${payload.title}" đã bị từ chối duyệt.${trimmedReason ? ` Lý do: ${trimmedReason}` : ''}`;
  return {
    notificationType: isApproved
      ? NotificationType.CONTENT_APPROVED
      : NotificationType.CONTENT_REJECTED,
    title,
    message,
  };
}

/**
 * Observer lắng nghe sự kiện duyệt/từ chối nội dung CMS (`cms.content.reviewed`)
 * để gửi thông báo In-App realtime (NotificationService) và Email bất đồng bộ (EmailQueueService).
 */
@Injectable()
export class ContentReviewListener {
  private readonly logger = new Logger(ContentReviewListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    @Optional() private readonly emailQueueService?: EmailQueueService,
  ) {}

  @OnEvent(CONTENT_REVIEW_EVENTS.REVIEWED, { async: true })
  async handleContentReviewed(payload: ContentReviewedPayload): Promise<void> {
    if (!payload.authorId || payload.reviewerId === payload.authorId) return;

    const { notificationType, title, message } = formatReviewCopy(payload);
    await this.dispatchInAppNotice(
      payload.authorId,
      notificationType,
      title,
      message,
      payload.linkUrl,
    );
    await this.enqueueReviewEmail(
      payload.authorId,
      title,
      message,
      payload.linkUrl,
    );
  }

  @OnEvent(CONTENT_REVIEW_EVENTS.ARCHIVE_CHANGED, { async: true })
  async handleArchiveChanged(
    payload: ContentArchiveChangedPayload,
  ): Promise<void> {
    if (!payload.authorId || payload.actorId === payload.authorId) return;

    const { notificationType, title, message } = formatArchiveCopy(payload);
    await this.dispatchInAppNotice(
      payload.authorId,
      notificationType,
      title,
      message,
      payload.linkUrl,
    );
    await this.enqueueReviewEmail(
      payload.authorId,
      title,
      message,
      payload.linkUrl,
    );
  }

  @OnEvent(CONTENT_REVIEW_EVENTS.SUBMITTED, { async: true })
  async handleContentSubmitted(
    payload: ContentSubmittedPayload,
  ): Promise<void> {
    const kindLabel = CONTENT_KIND_LABELS[payload.kind] ?? 'Nội dung';
    const detailSuffix = payload.detail ? ` (${payload.detail})` : '';
    const title = `${kindLabel} mới chờ kiểm duyệt`;
    const message = `"${payload.title}"${detailSuffix} vừa được gửi duyệt.`;

    try {
      const reviewers = await this.prisma.authUser.findMany({
        where: {
          role: UserRole.ADMIN,
          ...(payload.authorId ? { id: { not: payload.authorId } } : {}),
        },
        select: { id: true },
      });
      await Promise.all(
        reviewers.map((reviewer) =>
          this.dispatchInAppNotice(
            reviewer.id,
            NotificationType.OFFICIAL_REPLY,
            title,
            message,
            payload.linkUrl,
          ),
        ),
      );
    } catch (error) {
      this.logger.warn(
        `Không tìm được người duyệt cho ${payload.kind} ${payload.contentId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async dispatchInAppNotice(
    authorId: string,
    notificationType: NotificationType,
    title: string,
    message: string,
    linkUrl: string,
  ): Promise<void> {
    try {
      await this.notificationService.notify(
        authorId,
        notificationType,
        title,
        message,
        linkUrl,
      );
    } catch (error) {
      this.logger.warn(
        `Không gửi được thông báo In-App cho tác giả ${authorId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async enqueueReviewEmail(
    authorId: string,
    title: string,
    message: string,
    linkUrl: string,
  ): Promise<void> {
    if (!this.emailQueueService) return;
    try {
      const author = await this.prisma.authUser.findUnique({
        where: { id: authorId },
        select: { email: true },
      });
      if (!author?.email) return;

      await this.emailQueueService.sendContentReviewEmail(
        author.email,
        `[HISGO CMS] ${title}`,
        message,
        linkUrl,
      );
    } catch (error) {
      this.logger.warn(
        `Không đưa được email duyệt bài vào hàng đợi cho tác giả ${authorId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
