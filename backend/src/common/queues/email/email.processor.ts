import { Processor, WorkerHost } from '@nestjs/bullmq';
import { EmailStatus, EmailType } from '@prisma/client';
import { Inject } from '@nestjs/common';
import { Job } from 'bullmq';
import { EmailJob } from './email.queue';
import { EmailService, escapeHtml } from '../../services/email.service';
import { PrismaService } from '../../services/prisma.service';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';

const DEFAULT_LOCAL_FRONTEND_ORIGIN = 'http://localhost:3000';
const LOCAL_BACKEND_ORIGIN_PATTERN =
  /^https?:\/\/(localhost|127\.0\.0\.1):5000(\/|$)/i;
const DEFAULT_CONTENT_REVIEW_CTA = 'Xem chi tiết nội dung';
const DEFAULT_ACCOUNT_NOTICE_CTA = 'Truy cập HISGO';

export function resolveFullFrontendUrl(linkUrl?: string): string | null {
  const trimmed = linkUrl?.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;

  const frontendUrl = process.env.FRONTEND_URL?.trim();
  const appUrl = process.env.APP_URL?.trim();
  const usableAppUrl =
    appUrl && !LOCAL_BACKEND_ORIGIN_PATTERN.test(appUrl) ? appUrl : undefined;

  const baseOrigin = (
    frontendUrl ||
    usableAppUrl ||
    DEFAULT_LOCAL_FRONTEND_ORIGIN
  ).replace(/\/+$/, '');
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${baseOrigin}${normalizedPath}`;
}

function buildHisgoNoticeHtml(
  subject: string,
  message: string,
  resolvedUrl: string | null,
  ctaLabel: string,
): string {
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, '<br/>');
  const safeCtaLabel = escapeHtml(ctaLabel);
  const buttonSection = resolvedUrl
    ? `<div style="margin:24px 0 12px;">
        <a href="${escapeHtml(resolvedUrl)}" style="display:inline-block;background-color:#6e181b;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:12px 22px;border-radius:8px;">${safeCtaLabel}</a>
      </div>
      <p style="margin:12px 0 0;font-size:12px;color:#6b5e51;line-height:1.5;">
        Hoặc mở đường dẫn: <a href="${escapeHtml(resolvedUrl)}" style="color:#6e181b;word-break:break-all;">${escapeHtml(resolvedUrl)}</a>
      </p>`
    : '';

  return `<!DOCTYPE html>
<html lang="vi">
  <body style="margin:0;padding:24px;background-color:#faf6ee;font-family:'Segoe UI',Arial,sans-serif;color:#2d1a10;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #e5d9c3;border-radius:12px;overflow:hidden;">
      <tr>
        <td style="padding:20px 28px;background-color:#faf6ee;border-bottom:1px solid #e5d9c3;">
          <div style="font-size:12px;font-weight:700;letter-spacing:0.18em;color:#6e181b;text-transform:uppercase;">HISGO</div>
          <h1 style="margin:6px 0 0;font-size:20px;line-height:1.35;color:#172b46;">${safeSubject}</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:24px 28px;font-size:15px;line-height:1.6;color:#2d1a10;">
          <p style="margin:0;">${safeMessage}</p>
          ${buttonSection}
        </td>
      </tr>
      <tr>
        <td style="padding:14px 28px;background-color:#faf6ee;border-top:1px solid #e5d9c3;font-size:12px;color:#7a6b5c;">
          Email tự động từ Hệ thống Học Lịch sử Trực tuyến HISGO.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

@Processor('email')
export class EmailProcessor extends WorkerHost {
  constructor(
    @Inject(WINSTON_MODULE_PROVIDER)
    private readonly logger: Logger,
    private readonly emailService: EmailService,
    private readonly prismaService: PrismaService,
  ) {
    super();
  }

  async process(job: Job<EmailJob>): Promise<void> {
    this.logger.info(`Processing email job: ${job.name} (ID: ${job.id})`, {
      context: 'EmailProcessor',
      jobId: job.id,
      jobName: job.name,
    });

    try {
      switch (job.data.type) {
        case 'verification':
          await this.handleVerificationEmail(job);
          break;
        case 'welcome':
          await this.handleWelcomeEmail(job);
          break;
        case 'content_review':
          await this.handleContentReviewEmail(job);
          break;
        case 'account_notice':
          await this.handleAccountNoticeEmail(job);
          break;
        case 'password_reset':
          await this.handlePasswordResetEmail(job);
          break;
        default:
          this.logger.warn(
            `Unknown email job type: ${String((job.data as { type?: string }).type || 'undefined')}`,
            { context: 'EmailProcessor', jobId: job.id },
          );
      }
    } catch (error) {
      this.logger.error(`Failed to process email job ${job.id}`, {
        context: 'EmailProcessor',
        jobId: job.id,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error; // Re-throw to trigger retry
    }
  }

  private async handleVerificationEmail(job: Job<EmailJob>): Promise<void> {
    const data = job.data as Extract<EmailJob, { type: 'verification' }>;
    const { email, username, verificationCode, authId } = data;

    try {
      // Send the email
      await this.emailService.sendVerificationEmail(
        email,
        username,
        verificationCode,
      );

      // Update email history status to 'sent'
      await this.prismaService.emailHistory.updateMany({
        where: {
          authId,
          emailType: EmailType.verification,
          emailStatus: EmailStatus.pending,
        },
        data: {
          emailStatus: EmailStatus.sent,
        },
      });

      this.logger.info(`Verification email sent successfully to ${email}`, {
        context: 'EmailProcessor',
        jobId: job.id,
        email,
      });
    } catch (error) {
      this.logger.error(`Failed to send verification email to ${email}`, {
        context: 'EmailProcessor',
        email,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      // Update email history status to 'failed'
      await this.prismaService.emailHistory.updateMany({
        where: {
          authId,
          emailType: EmailType.verification,
          emailStatus: EmailStatus.pending,
        },
        data: {
          emailStatus: EmailStatus.failed,
          errorMessage:
            error instanceof Error ? error.message : 'Failed to send email',
        },
      });

      throw error; // Re-throw to trigger retry
    }
  }

  private async handleWelcomeEmail(job: Job<EmailJob>): Promise<void> {
    const data = job.data as Extract<EmailJob, { type: 'welcome' }>;
    const { email, username } = data;

    try {
      await this.emailService.sendWelcomeEmail(email, username);
      this.logger.info(`Welcome email sent successfully to ${email}`, {
        context: 'EmailProcessor',
        jobId: job.id,
        email,
      });
    } catch (error) {
      this.logger.error(`Failed to send welcome email to ${email}`, {
        context: 'EmailProcessor',
        email,
        error: error instanceof Error ? error.message : String(error),
      });
      // Don't throw for welcome emails - they're non-critical
      // Just log the error and mark job as complete
    }
  }

  private async handleContentReviewEmail(job: Job<EmailJob>): Promise<void> {
    const data = job.data as Extract<EmailJob, { type: 'content_review' }>;
    const { email, subject, message, linkUrl } = data;
    const resolvedUrl = resolveFullFrontendUrl(linkUrl);
    const text = resolvedUrl
      ? `${message}\n\nXem chi tiết: ${resolvedUrl}`
      : message;
    const html = buildHisgoNoticeHtml(
      subject,
      message,
      resolvedUrl,
      DEFAULT_CONTENT_REVIEW_CTA,
    );

    try {
      await this.emailService.sendEmail({
        to: email,
        subject,
        text,
        html,
      });
      this.logger.info(`Content review email sent successfully to ${email}`, {
        context: 'EmailProcessor',
        jobId: job.id,
        email,
      });
    } catch (error) {
      this.logger.error(`Failed to send content review email to ${email}`, {
        context: 'EmailProcessor',
        email,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private async handleAccountNoticeEmail(job: Job<EmailJob>): Promise<void> {
    const data = job.data as Extract<EmailJob, { type: 'account_notice' }>;
    const { email, subject, message, linkUrl, ctaLabel } = data;
    const resolvedUrl = resolveFullFrontendUrl(linkUrl);
    const text = resolvedUrl
      ? `${message}\n\nTruy cập: ${resolvedUrl}`
      : message;
    const html = buildHisgoNoticeHtml(
      subject,
      message,
      resolvedUrl,
      ctaLabel?.trim() || DEFAULT_ACCOUNT_NOTICE_CTA,
    );

    try {
      await this.emailService.sendEmail({
        to: email,
        subject,
        text,
        html,
      });
      this.logger.info(`Account notice email sent successfully to ${email}`, {
        context: 'EmailProcessor',
        jobId: job.id,
        email,
      });
    } catch (error) {
      this.logger.error(`Failed to send account notice email to ${email}`, {
        context: 'EmailProcessor',
        email,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private async handlePasswordResetEmail(job: Job<EmailJob>): Promise<void> {
    const data = job.data as Extract<EmailJob, { type: 'password_reset' }>;
    const { email, username, resetCode, authId } = data;

    try {
      await this.emailService.sendPasswordResetEmail(
        email,
        username,
        resetCode,
      );

      await this.prismaService.emailHistory.updateMany({
        where: {
          authId,
          emailType: EmailType.password_reset,
          emailStatus: EmailStatus.pending,
        },
        data: { emailStatus: EmailStatus.sent },
      });

      this.logger.info(`Password reset email sent successfully to ${email}`, {
        context: 'EmailProcessor',
        jobId: job.id,
        email,
      });
    } catch (error) {
      this.logger.error(`Failed to send password reset email to ${email}`, {
        context: 'EmailProcessor',
        email,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      await this.prismaService.emailHistory.updateMany({
        where: {
          authId,
          emailType: EmailType.password_reset,
          emailStatus: EmailStatus.pending,
        },
        data: {
          emailStatus: EmailStatus.failed,
          errorMessage:
            error instanceof Error ? error.message : 'Failed to send email',
        },
      });

      throw error;
    }
  }
}
