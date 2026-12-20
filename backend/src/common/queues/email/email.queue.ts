import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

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

export interface PasswordResetEmailJob {
  type: 'password_reset';
  email: string;
  username: string;
  resetCode: string;
  authId: string;
}

export type EmailJob =
  | VerificationEmailJob
  | WelcomeEmailJob
  | ContentReviewEmailJob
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
  constructor(@InjectQueue('email') private emailQueue: Queue) {}

  async sendVerificationEmail(
    email: string,
    username: string,
    verificationCode: string,
    authId: string,
  ): Promise<void> {
    await this.emailQueue.add(
      'send-verification',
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
    await this.emailQueue.add(
      'send-password-reset',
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
      'send-welcome',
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
      'send-content-review',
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
}
