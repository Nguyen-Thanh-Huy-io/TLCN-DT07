import { Injectable } from '@nestjs/common';
import { EmailStatus, EmailType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { tokenVersionCacheKey } from '../../common/constants/cache-keys.constant';
import AppError from '../../common/errors/app.error';
import { EmailQueueService } from '../../common/queues/email/email.queue';
import { CustomLoggerService } from '../../common/services/custom-logger.service';
import { PrismaService } from '../../common/services/prisma.service';
import { RedisService } from '../../common/services/redis.service';
import { AUTH_CONFIG } from '../config/auth.config';
import { AuthSessionService } from './auth-session.service';
import { AuthUtilsService } from './auth-utils.service';
import {
  buildPasswordResetCacheKey,
  buildVerificationCacheKey,
  parseAuthExpiryToSeconds,
} from './auth-token-cache.util';

const LOG_CONTEXT = 'AuthService';
const RESEND_MAX_ATTEMPTS = 3;
const RESEND_WINDOW_MS = 15 * 60 * 1000;
const VERIFICATION_MAX_OTP_ATTEMPTS = 5;
const PASSWORD_RESET_MAX_OTP_ATTEMPTS = 5;

interface VerificationCachePayload {
  code: string;
  userId: string;
  email: string;
  expiresAt: string;
  attempts?: number;
}

interface PasswordResetCachePayload {
  code: string;
  userId: string;
  email: string;
  expiresAt: string;
  attempts: number;
}

@Injectable()
export class AuthVerificationService {
  constructor(
    private readonly authUtilsService: AuthUtilsService,
    private readonly prismaService: PrismaService,
    private readonly redisService: RedisService,
    private readonly emailQueueService: EmailQueueService,
    private readonly customLogger: CustomLoggerService,
    private readonly authSessionService: AuthSessionService,
  ) {}

  /**
   * Verify user email with verification code
   */
  async verifyEmail(
    email: string,
    code: string,
    meta: { ip: string; userAgent: string },
  ): Promise<{ message: string }> {
    this.customLogger.log(
      `Email verification attempt for: ${email} (ip: ${meta.ip})`,
      LOG_CONTEXT,
    );
    const verificationKey = buildVerificationCacheKey(email);

    // Get verification data from Redis
    const verificationData =
      await this.redisService.get<VerificationCachePayload>(verificationKey);

    if (!verificationData) {
      this.customLogger.warn(
        `Verification failed: Code expired or invalid for ${email}`,
        LOG_CONTEXT,
      );
      throw AppError.badRequest(
        'Verification code expired or invalid. Please request a new code.',
      );
    }

    // Validate code (case-insensitive for better OTP UX) with per-OTP brute-force lockout
    if (
      verificationData.code.trim().toUpperCase() !== code.trim().toUpperCase()
    ) {
      const nextAttempts = (verificationData.attempts ?? 0) + 1;
      if (nextAttempts >= VERIFICATION_MAX_OTP_ATTEMPTS) {
        await this.redisService.del(verificationKey);
        this.customLogger.warn(
          `Verification locked after ${nextAttempts} invalid attempts for ${email}`,
          LOG_CONTEXT,
        );
        throw AppError.badRequest(
          'Too many invalid verification attempts. Please request a new code.',
        );
      }

      const remainingSeconds = Math.max(
        60,
        Math.floor(
          (new Date(verificationData.expiresAt).getTime() - Date.now()) / 1000,
        ),
      );
      await this.redisService.set(
        verificationKey,
        { ...verificationData, attempts: nextAttempts },
        remainingSeconds,
      );
      this.customLogger.warn(
        `Verification failed: Invalid code for ${email} (attempt ${nextAttempts}/${VERIFICATION_MAX_OTP_ATTEMPTS})`,
        LOG_CONTEXT,
      );
      throw AppError.badRequest('Invalid verification code');
    }

    // Find user
    const user = await this.prismaService.authUser.findUnique({
      where: { email },
    });

    if (!user) {
      throw AppError.notFound('User not found');
    }

    if (user.verified) {
      throw AppError.badRequest('Email already verified');
    }

    // Update user as verified
    await this.prismaService.$transaction(async (tx) => {
      await tx.authUser.update({
        where: { id: user.id },
        data: { verified: true },
      });
    });

    // Delete verification code from Redis
    await this.redisService.del(verificationKey);

    // Queue welcome email for async processing
    try {
      await this.emailQueueService.sendWelcomeEmail(
        email,
        user.username,
        user.id,
      );
      this.customLogger.log(
        `Email verified successfully for: ${email}, welcome email queued`,
        LOG_CONTEXT,
      );
    } catch (error) {
      this.customLogger.error(
        `Verification successful but failed to queue welcome email for ${email}`,
        error instanceof Error ? error.stack : undefined,
        LOG_CONTEXT,
      );
      // Don't throw, verification is successful
    }

    return { message: 'Email verified successfully' };
  }

  /**
   * Resend verification email
   */
  async resendVerificationEmail(
    email: string,
    meta: { ip: string; userAgent: string },
  ): Promise<{ message: string }> {
    const { ip, userAgent } = meta;
    const { VERIFICATION } = AUTH_CONFIG.TOKEN_EXPIRY;

    this.customLogger.log(
      `Resend verification email requested for: ${email}`,
      LOG_CONTEXT,
    );

    // Check rate limiting
    await this.authUtilsService.checkRateLimit(
      `resend:verification:${email}`,
      RESEND_MAX_ATTEMPTS,
      RESEND_WINDOW_MS,
    );

    // Find user
    const user = await this.prismaService.authUser.findUnique({
      where: { email },
    });

    if (!user) {
      throw AppError.notFound('User not found');
    }

    if (user.verified) {
      throw AppError.badRequest('Email already verified');
    }

    // Generate new verification code
    const verificationCode = this.authUtilsService.generateVerificationCode();
    const expiresAt = new Date(
      Date.now() + parseAuthExpiryToSeconds(VERIFICATION) * 1000,
    );

    // Store new verification code in Redis
    const verificationKey = buildVerificationCacheKey(email);
    const ttlSeconds = Math.floor((expiresAt.getTime() - Date.now()) / 1000);

    await this.redisService.set(
      verificationKey,
      {
        code: verificationCode,
        userId: user.id,
        email: user.email,
        expiresAt: expiresAt.toISOString(),
        attempts: 0,
      } satisfies VerificationCachePayload,
      ttlSeconds,
    );

    // Create new email history record
    await this.prismaService.emailHistory.create({
      data: {
        authId: user.id,
        emailTo: email,
        emailType: EmailType.verification,
        subject: 'Verify your email address',
        messageId: `verify-resend-${user.id}-${Date.now()}`,
        emailStatus: EmailStatus.pending,
        ipAddress: ip,
        userAgent: userAgent,
      },
    });

    // Queue verification email for async processing
    try {
      await this.emailQueueService.sendVerificationEmail(
        email,
        user.username,
        verificationCode,
        user.id,
      );
    } catch (error) {
      this.customLogger.error(
        `Failed to queue verification email for ${email}`,
        error instanceof Error ? error.stack : undefined,
        LOG_CONTEXT,
      );
      // Update email history status to 'failed'
      await this.prismaService.emailHistory.updateMany({
        where: {
          authId: user.id,
          emailType: EmailType.verification,
          emailStatus: EmailStatus.pending,
        },
        data: {
          emailStatus: EmailStatus.failed,
          errorMessage:
            error instanceof Error ? error.message : 'Failed to queue email',
        },
      });
      throw AppError.badRequest('Failed to send verification email');
    }

    return { message: 'Verification email sent successfully' };
  }

  /**
   * Yêu cầu mã OTP đặt lại mật khẩu qua email.
   */
  async requestPasswordReset(
    rawEmail: string,
    meta: { ip: string; userAgent: string },
  ): Promise<{ message: string }> {
    const email = rawEmail.trim().toLowerCase();
    const { PASSWORD_RESET_MAX_ATTEMPTS, PASSWORD_RESET_WINDOW_MS } =
      AUTH_CONFIG.RATE_LIMIT;
    const { PASSWORD_RESET } = AUTH_CONFIG.TOKEN_EXPIRY;

    await this.authUtilsService.checkRateLimit(
      `reset:password:${email}`,
      PASSWORD_RESET_MAX_ATTEMPTS,
      PASSWORD_RESET_WINDOW_MS,
    );

    const user = await this.prismaService.authUser.findUnique({
      where: { email },
      select: { id: true, email: true, username: true, deletedAt: true },
    });

    const neutralMessage =
      'Nếu email tồn tại trong hệ thống, mã OTP đặt lại mật khẩu đã được gửi tới hộp thư của bạn.';

    if (!user || user.deletedAt) {
      return { message: neutralMessage };
    }

    const resetCode = this.authUtilsService.generateVerificationCode();
    const ttlSeconds = parseAuthExpiryToSeconds(PASSWORD_RESET);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    const cacheKey = buildPasswordResetCacheKey(email);

    await this.redisService.set(
      cacheKey,
      {
        code: resetCode,
        userId: user.id,
        email: user.email,
        expiresAt: expiresAt.toISOString(),
        attempts: 0,
      } satisfies PasswordResetCachePayload,
      ttlSeconds,
    );

    await this.prismaService.emailHistory.create({
      data: {
        authId: user.id,
        emailTo: user.email,
        emailType: EmailType.password_reset,
        subject: 'Mã OTP đặt lại mật khẩu HISGO',
        messageId: `pwd-reset-${user.id}-${Date.now()}`,
        emailStatus: EmailStatus.pending,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
      },
    });

    try {
      await this.emailQueueService.sendPasswordResetEmail(
        user.email,
        user.username,
        resetCode,
        user.id,
      );
    } catch (error) {
      this.customLogger.error(
        `Failed to queue password reset email for ${email}`,
        error instanceof Error ? error.stack : undefined,
        LOG_CONTEXT,
      );
      await this.prismaService.emailHistory.updateMany({
        where: {
          authId: user.id,
          emailType: EmailType.password_reset,
          emailStatus: EmailStatus.pending,
        },
        data: {
          emailStatus: EmailStatus.failed,
          errorMessage:
            error instanceof Error ? error.message : 'Failed to queue email',
        },
      });
      throw AppError.badRequest(
        'Không thể gửi email mã OTP lúc này. Vui lòng thử lại sau.',
      );
    }

    return { message: neutralMessage };
  }

  private async validatePasswordResetOtpRecord(
    email: string,
    code: string,
  ): Promise<{ cacheKey: string; record: PasswordResetCachePayload }> {
    const cacheKey = buildPasswordResetCacheKey(email);
    const record =
      await this.redisService.get<PasswordResetCachePayload>(cacheKey);

    if (!record) {
      throw AppError.badRequest(
        'Mã OTP đã hết hạn hoặc không hợp lệ. Vui lòng yêu cầu mã mới.',
      );
    }

    if (record.code.trim().toUpperCase() !== code.trim().toUpperCase()) {
      const nextAttempts = (record.attempts ?? 0) + 1;
      if (nextAttempts >= PASSWORD_RESET_MAX_OTP_ATTEMPTS) {
        await this.redisService.del(cacheKey);
        throw AppError.badRequest(
          'Bạn đã nhập sai mã OTP quá nhiều lần. Vui lòng yêu cầu mã mới.',
        );
      }
      const remainingSeconds = Math.max(
        60,
        Math.floor((new Date(record.expiresAt).getTime() - Date.now()) / 1000),
      );
      await this.redisService.set(
        cacheKey,
        { ...record, attempts: nextAttempts },
        remainingSeconds,
      );
      throw AppError.badRequest(
        'Mã OTP không chính xác. Vui lòng kiểm tra lại.',
      );
    }

    return { cacheKey, record };
  }

  /**
   * Kiểm tra mã OTP đặt lại mật khẩu trước khi người dùng nhập mật khẩu mới.
   */
  async verifyPasswordResetOtp(
    rawEmail: string,
    code: string,
  ): Promise<{ valid: boolean; message: string }> {
    const email = rawEmail.trim().toLowerCase();
    await this.validatePasswordResetOtpRecord(email, code);
    return {
      valid: true,
      message: 'Mã OTP hợp lệ. Bạn có thể đặt mật khẩu mới.',
    };
  }

  /**
   * Đặt lại mật khẩu mới sau khi xác thực mã OTP hợp lệ.
   */
  async resetPassword(
    rawEmail: string,
    code: string,
    newPassword: string,
    meta: { ip: string; userAgent: string },
  ): Promise<{ message: string }> {
    const email = rawEmail.trim().toLowerCase();
    if (!this.authUtilsService.validatePassword(newPassword)) {
      throw AppError.badRequest(
        'Mật khẩu mới cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.',
      );
    }

    const { cacheKey, record } = await this.validatePasswordResetOtpRecord(
      email,
      code,
    );

    const hashedPassword = await bcrypt.hash(
      newPassword,
      AUTH_CONFIG.BCRYPT_SALT_ROUNDS,
    );

    await this.prismaService.$transaction(async (tx) => {
      await tx.authUser.update({
        where: { id: record.userId },
        data: {
          password: hashedPassword,
          verified: true,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.authSecurity.upsert({
        where: { authId: record.userId },
        create: {
          authId: record.userId,
          failedAttempts: 0,
          lockExpiresAt: null,
          lastPasswordChange: new Date(),
        },
        update: {
          failedAttempts: 0,
          lockExpiresAt: null,
          lastPasswordChange: new Date(),
        },
      });
    });

    await Promise.all([
      this.redisService.del(cacheKey),
      this.authSessionService.revokeAllUserTokens(record.userId),
      this.redisService.del(tokenVersionCacheKey(record.userId)),
    ]);
    this.customLogger.log(
      `Password reset completed for ${email} (ip: ${meta.ip})`,
      LOG_CONTEXT,
    );

    return {
      message:
        'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.',
    };
  }
}
