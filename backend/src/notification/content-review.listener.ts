import { Injectable, Logger, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationType } from '@prisma/client';
import {
  CONTENT_REVIEW_EVENTS,
  ReviewDecision,
  ReviewedContentKind,
  type ContentReviewedPayload,
} from '../common/constants/content-review-events.constant';
import { EmailQueueService } from '../common/queues/email/email.queue';
import { PrismaService } from '../common/services/prisma.service';
import { NotificationService } from './notification.service';

const CONTENT_KIND_LABELS: Record<ReviewedContentKind, string> = {
  [ReviewedContentKind.LESSON]: 'Bài học',
  [ReviewedContentKind.ARTICLE]: 'Bài viết',
  [ReviewedContentKind.REVISION]: 'Bản đề xuất chỉnh sửa',
};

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
    if (!payload.authorId) return;
    if (payload.reviewerId && payload.reviewerId === payload.authorId) return;

    const kindLabel = CONTENT_KIND_LABELS[payload.kind] ?? 'Nội dung';
    const isApproved = payload.decision === ReviewDecision.APPROVED;

    const notificationType = isApproved
      ? NotificationType.CONTENT_APPROVED
      : NotificationType.CONTENT_REJECTED;

    const title = isApproved
      ? `${kindLabel} của bạn đã được duyệt`
      : `${kindLabel} của bạn cần chỉnh sửa`;

    const trimmedReason = payload.reason?.trim();
    const message = isApproved
      ? `"${payload.title}" đã được phê duyệt và xuất bản trên hệ thống.`
      : `"${payload.title}" đã bị từ chối duyệt.${trimmedReason ? ` Lý do: ${trimmedReason}` : ''}`;

    try {
      await this.notificationService.notify(
        payload.authorId,
        notificationType,
        title,
        message,
        payload.linkUrl,
      );
    } catch (error) {
      this.logger.warn(
        `Không gửi được thông báo In-App cho tác giả ${payload.authorId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    if (!this.emailQueueService) return;

    try {
      const author = await this.prisma.authUser.findUnique({
        where: { id: payload.authorId },
        select: { email: true },
      });
      if (!author?.email) return;

      await this.emailQueueService.sendContentReviewEmail(
        author.email,
        `[HISGO CMS] ${title}`,
        message,
        payload.linkUrl,
      );
    } catch (error) {
      this.logger.warn(
        `Không đưa được email duyệt bài vào hàng đợi cho tác giả ${payload.authorId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
