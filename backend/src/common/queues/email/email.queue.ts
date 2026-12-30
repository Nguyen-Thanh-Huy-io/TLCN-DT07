import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { EmailStatus, EmailType } from '@prisma/client';
import { Queue } from 'bullmq';
import config from '../../config/app.config';
import { EmailService } from '../../services/email.service';
import { PrismaService } from '../../services/prisma.service';

const SMTP_PLACEHOLDER = 'placeholder';

function isSmtpConfiguredForDirectSend(): boolean {
  if (process.env.NODE_ENV === 'test') return false;
  const user = String(config.email_user || '').trim();
  const pass = String(config.email_pass || '').trim();
  return (
    Boolean(user) &&
    Boolean(pass) &&
    user !== SMTP_PLACEHOLDER &&
    pass !== SMTP_PLACEHOLDER
  );
}

export interface VerificationEmailJob {
  type: 'verification';
  email: string;
  username: string;
  verificationCode: string;
  authId: string;
}

export interface WelcomeEmailJob {
  type: 'welcome';
  email: string;
  username: string;
  authId?: string;
}

export interface ContentReviewEmailJob {
  type: 'content_review';
  email: string;
  subject: string;
  message: string;
  linkUrl?: string;
}

export interface AccountNoticeEmailJob {
  type: 'account_notice';
  email: string;
  subject: string;
  message: string;
  linkUrl?: string;
  ctaLabel?: string;
}

export interface PasswordResetEmailJob {
  type: 'password_reset';
  email: string;
  username: string;
  resetCode: string;
  authId: string;
}

export const EMAIL_JOB_NAMES = {
  SEND_VERIFICATION: 'send-verification',
  SEND_PASSWORD_RESET: 'send-password-reset',
  SEND_WELCOME: 'send-welcome',
  SEND_CONTENT_REVIEW: 'send-content-review',
  SEND_ACCOUNT_NOTICE: 'send-account-notice',
} as const;

export type EmailJob =
  | VerificationEmailJob
  | WelcomeEmailJob
  | ContentReviewEmailJob
  | AccountNoticeEmailJob
  | PasswordResetEmailJob;

const DEFAULT_EMAIL_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: 100,
  removeOnFail: 500,
} as const;

@Injectable()
export class EmailQueueService {
  private readonly logger = new Logger(EmailQueueService.name);

  constructor(
    @InjectQueue('email') private emailQueue: Queue,
    @Optional() private readonly emailService?: EmailService,
    @Optional() private readonly prismaService?: PrismaService,
  ) {}

  private async markEmailHistorySent(
    authId: string,
    emailType: EmailType,
  ): Promise<void> {
    if (!this.prismaService) return;
    await this.prismaService.emailHistory
      .updateMany({
        where: {
          authId,
          emailType,
          emailStatus: EmailStatus.pending,
        },
        data: {
          emailStatus: EmailStatus.sent,
        },
      })
      .catch((err: unknown) => {
        this.logger.warn(
          `Không cập nhật được trạng thái emailHistory authId=${authId} type=${emailType}: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
  }

  async sendVerificationEmail(
    email: string,
    username: string,
    verificationCode: string,
    authId: string,
  ): Promise<void> {
    if (this.emailService && isSmtpConfiguredForDirectSend()) {
      try {
        await this.emailService.sendVerificationEmail(
          email,
          username,
          verificationCode,
        );
        await this.markEmailHistorySent(authId, EmailType.verification);
        return;
      } catch (error) {
        this.logger.warn(
          `Direct verification OTP email failed for ${email}, falling back to BullMQ queue: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    await this.emailQueue.add(
      EMAIL_JOB_NAMES.SEND_VERIFICATION,
      {
        type: 'verification',
        email,
        username,
        verificationCode,
        authId,
      },
      DEFAULT_EMAIL_JOB_OPTIONS,
    );
  }

  async sendPasswordResetEmail(
    email: string,
    username: string,
    resetCode: string,
    authId: string,
  ): Promise<void> {
    if (this.emailService && isSmtpConfiguredForDirectSend()) {
      try {
        await this.emailService.sendPasswordResetEmail(
          email,
          username,
          resetCode,
        );
        await this.markEmailHistorySent(authId, EmailType.password_reset);
        return;
      } catch (error) {
        this.logger.warn(
          `Direct password-reset OTP email failed for ${email}, falling back to BullMQ queue: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    await this.emailQueue.add(
      EMAIL_JOB_NAMES.SEND_PASSWORD_RESET,
      {
        type: 'password_reset',
        email,
        username,
        resetCode,
        authId,
      },
      DEFAULT_EMAIL_JOB_OPTIONS,
    );
  }

  async sendWelcomeEmail(
    email: string,
    username: string,
    authId?: string,
  ): Promise<void> {
    await this.emailQueue.add(
      EMAIL_JOB_NAMES.SEND_WELCOME,
      {
        type: 'welcome',
        email,
        username,
        authId,
      },
      DEFAULT_EMAIL_JOB_OPTIONS,
    );
  }

  async sendContentReviewEmail(
    email: string,
    subject: string,
    message: string,
    linkUrl?: string,
  ): Promise<void> {
    await this.emailQueue.add(
      EMAIL_JOB_NAMES.SEND_CONTENT_REVIEW,
      {
        type: 'content_review',
        email,
        subject,
        message,
        linkUrl,
      },
      DEFAULT_EMAIL_JOB_OPTIONS,
    );
  }

  async sendAccountNoticeEmail(
    email: string,
    subject: string,
    message: string,
    linkUrl?: string,
    ctaLabel?: string,
  ): Promise<void> {
    await this.emailQueue.add(
      EMAIL_JOB_NAMES.SEND_ACCOUNT_NOTICE,
      {
        type: 'account_notice',
        email,
        subject,
        message,
        linkUrl,
        ctaLabel,
      },
      DEFAULT_EMAIL_JOB_OPTIONS,
    );
  }
}
