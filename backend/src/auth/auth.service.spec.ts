import { Test, TestingModule } from '@nestjs/testing';
import { tokenVersionCacheKey } from '../common/constants/cache-keys.constant';
import { AuthService } from './auth.service';
import { AuthUtilsService } from './services/auth-utils.service';
import { AuthSessionService } from './services/auth-session.service';
import { AuthVerificationService } from './services/auth-verification.service';
import { AuthLoginSecurityService } from './services/auth-login-security.service';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import { EmailQueueService } from '../common/queues/email/email.queue';
import { CustomLoggerService } from '../common/services/custom-logger.service';
import AppError from '../common/errors/app.error';

// Mock the AUTH_CONFIG to use numeric values for VERIFICATION
jest.mock('./config/auth.config', () => ({
  AUTH_CONFIG: {
    BCRYPT_SALT_ROUNDS: 12,
    PASSWORD_MIN_LENGTH: 8,
    PASSWORD_REQUIREMENTS: {
      UPPERCASE: true,
      LOWERCASE: true,
      NUMBERS: true,
      SPECIAL_CHARS: true,
    },
    TOKEN_EXPIRY: {
      ACCESS: '15m',
      REFRESH: '7d',
      VERIFICATION: '1440', // 24 hours in minutes as a string number
      PASSWORD_RESET: '1h',
    },
    RATE_LIMIT: {
      LOGIN_MAX_ATTEMPTS: 5,
      LOGIN_WINDOW_MS: 15 * 60 * 1000,
      PASSWORD_RESET_MAX_ATTEMPTS: 3,
      PASSWORD_RESET_WINDOW_MS: 60 * 60 * 1000,
    },
    ACCOUNT_LOCKOUT: {
      MAX_FAILED_ATTEMPTS: 5,
      LOCKOUT_DURATION_MS: 30 * 60 * 1000,
    },
    SESSION: {
      MAX_DEVICES_PER_USER: 5,
    },
    CACHE_PREFIXES: {
      VERIFICATION_TOKEN: 'verification',
      PASSWORD_RESET_TOKEN: 'password_reset',
      REFRESH_TOKEN: 'refresh_token',
      USER_SESSIONS: 'user_sessions',
    },
  },
}));

function createPrismaMock(transaction: jest.Mock) {
  return {
    authUser: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    authSecurity: {
      create: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    emailHistory: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: transaction,
  };
}

describe('AuthService', () => {
  let service: AuthService;
  let prismaService: ReturnType<typeof createPrismaMock>;
  let authUtilsService: jest.Mocked<AuthUtilsService>;
  let redisService: jest.Mocked<RedisService>;
  let emailQueueService: jest.Mocked<EmailQueueService>;

  const mockTransaction = jest.fn();

  beforeEach(async () => {
    const mockPrismaService = createPrismaMock(mockTransaction);

    const mockAuthUtilsService = {
      checkRateLimit: jest.fn(),
      validatePassword: jest.fn(),
      generateVerificationCode: jest.fn(),
      hashToken: jest.fn(),
      createAccessToken: jest.fn(),
      createRefreshToken: jest.fn(),
      generateSecureId: jest.fn(),
    };

    const mockRedisService = {
      set: jest.fn(),
      get: jest.fn(),
      del: jest.fn(),
    };

    const mockEmailQueueService = {
      sendVerificationEmail: jest.fn(),
      sendWelcomeEmail: jest.fn(),
    };

    const mockCustomLoggerService = {
      log: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn(),
      verbose: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        AuthSessionService,
        AuthVerificationService,
        AuthLoginSecurityService,
        {
          provide: AuthUtilsService,
          useValue: mockAuthUtilsService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: RedisService,
          useValue: mockRedisService,
        },
        {
          provide: EmailQueueService,
          useValue: mockEmailQueueService,
        },
        {
          provide: CustomLoggerService,
          useValue: mockCustomLoggerService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prismaService = module.get(PrismaService);
    authUtilsService = module.get(AuthUtilsService);
    redisService = module.get(RedisService);
    emailQueueService = module.get(EmailQueueService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createAuthDto = {
      email: 'test@example.com',
      username: 'testuser',
      password: 'Test@1234',
    };

    const meta = {
      ip: '127.0.0.1',
      userAgent: 'Jest Test Agent',
      device: 'test-device',
    };

    it('should create a new user successfully', async () => {
      // Mock dependencies
      authUtilsService.checkRateLimit.mockResolvedValue(true);
      authUtilsService.validatePassword.mockReturnValue(true);
      authUtilsService.generateVerificationCode.mockReturnValue('123456');
      prismaService.authUser.findFirst.mockResolvedValue(null);

      const mockUser = {
        id: 'user-123',
        email: createAuthDto.email,
        username: createAuthDto.username,
      };

      mockTransaction.mockImplementation(async (callback) => {
        return callback({
          authUser: {
            create: jest.fn().mockResolvedValue(mockUser),
          },
          authSecurity: {
            create: jest.fn().mockResolvedValue({}),
          },
          emailHistory: {
            create: jest.fn().mockResolvedValue({}),
          },
        });
      });

      redisService.set.mockResolvedValue(true);
      emailQueueService.sendVerificationEmail.mockResolvedValue(undefined);

      // Execute
      await service.create(createAuthDto, meta);

      // Assertions
      expect(authUtilsService.checkRateLimit).toHaveBeenCalledTimes(2);
      expect(authUtilsService.validatePassword).toHaveBeenCalledWith(
        createAuthDto.password,
      );
      expect(prismaService.authUser.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [
            { email: createAuthDto.email },
            { username: createAuthDto.username },
          ],
        },
      });
      expect(mockTransaction).toHaveBeenCalled();
      expect(redisService.set).toHaveBeenCalled();
      expect(emailQueueService.sendVerificationEmail).toHaveBeenCalledWith(
        createAuthDto.email,
        createAuthDto.username,
        '123456',
        mockUser.id,
      );
      // Băm bcryptjs với cost thật (12) chạy JS thuần, có thể quá 5s mặc định khi cả bộ test chạy song song.
    }, 20_000);

    it('should throw error if password is weak', async () => {
      authUtilsService.checkRateLimit.mockResolvedValue(true);
      authUtilsService.validatePassword.mockReturnValue(false);

      await expect(service.create(createAuthDto, meta)).rejects.toThrow(
        'Password does not meet security requirements',
      );

      expect(authUtilsService.validatePassword).toHaveBeenCalledWith(
        createAuthDto.password,
      );
    });

    it('should throw error if email already exists', async () => {
      authUtilsService.checkRateLimit.mockResolvedValue(true);
      authUtilsService.validatePassword.mockReturnValue(true);
      prismaService.authUser.findFirst.mockResolvedValue({
        id: 'existing-user',
        email: createAuthDto.email,
        username: 'different-username',
      } as any);

      await expect(service.create(createAuthDto, meta)).rejects.toThrow(
        'Email already exists!',
      );
    });

    it('should throw error if username already exists', async () => {
      authUtilsService.checkRateLimit.mockResolvedValue(true);
      authUtilsService.validatePassword.mockReturnValue(true);
      prismaService.authUser.findFirst.mockResolvedValue({
        id: 'existing-user',
        email: 'different@example.com',
        username: createAuthDto.username,
      } as any);

      await expect(service.create(createAuthDto, meta)).rejects.toThrow(
        'Username already exists!',
      );
    });

    it('should handle rate limiting', async () => {
      authUtilsService.checkRateLimit.mockRejectedValue(
        AppError.tooManyRequests('Too many attempts'),
      );

      await expect(service.create(createAuthDto, meta)).rejects.toThrow();
      expect(authUtilsService.checkRateLimit).toHaveBeenCalled();
    });
  });

  describe('verifyEmail', () => {
    const email = 'test@example.com';
    const code = '123456';
    const meta = {
      ip: '127.0.0.1',
      userAgent: 'Jest Test Agent',
    };

    it('should verify email successfully', async () => {
      const mockVerificationData = {
        code: '123456',
        userId: 'user-123',
        email,
        expiresAt: new Date(Date.now() + 10000).toISOString(),
      };

      const mockUser = {
        id: 'user-123',
        email,
        username: 'testuser',
        verified: false,
      };

      redisService.get.mockResolvedValue(mockVerificationData);
      prismaService.authUser.findUnique.mockResolvedValue(mockUser as any);

      mockTransaction.mockImplementation(async (callback) => {
        return callback({
          authUser: {
            update: jest
              .fn()
              .mockResolvedValue({ ...mockUser, verified: true }),
          },
        });
      });

      redisService.del.mockResolvedValue(1);
      emailQueueService.sendWelcomeEmail.mockResolvedValue(undefined);

      const result = await service.verifyEmail(email, code, meta);

      expect(result).toEqual({ message: 'Email verified successfully' });
      expect(redisService.get).toHaveBeenCalled();
      expect(prismaService.authUser.findUnique).toHaveBeenCalledWith({
        where: { email },
      });
      expect(mockTransaction).toHaveBeenCalled();
      expect(redisService.del).toHaveBeenCalled();
      expect(emailQueueService.sendWelcomeEmail).toHaveBeenCalledWith(
        email,
        mockUser.username,
        mockUser.id,
      );
    });

    it('should throw error if verification code is expired or not found', async () => {
      redisService.get.mockResolvedValue(null);

      await expect(service.verifyEmail(email, code, meta)).rejects.toThrow(
        'Verification code expired or invalid',
      );
    });

    it('should increment attempts and lock/delete OTP after 5 invalid attempts', async () => {
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      redisService.get.mockResolvedValueOnce({
        code: '654321',
        userId: 'user-123',
        email,
        expiresAt,
        attempts: 0,
      });
      redisService.set.mockResolvedValue(true);

      await expect(service.verifyEmail(email, code, meta)).rejects.toThrow(
        'Invalid verification code',
      );
      expect(redisService.set).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ code: '654321', attempts: 1 }),
        expect.any(Number),
      );
      expect(redisService.del).not.toHaveBeenCalled();

      redisService.get.mockResolvedValueOnce({
        code: '654321',
        userId: 'user-123',
        email,
        expiresAt,
        attempts: 4,
      });
      redisService.del.mockResolvedValue(1);

      await expect(service.verifyEmail(email, code, meta)).rejects.toThrow(
        'Too many invalid verification attempts',
      );
      expect(redisService.del).toHaveBeenCalled();
    });

    it('should throw error if verification code is invalid', async () => {
      const mockVerificationData = {
        code: '654321', // Different code
        userId: 'user-123',
        email,
        expiresAt: new Date(Date.now() + 10000).toISOString(),
      };

      redisService.get.mockResolvedValue(mockVerificationData);

      await expect(service.verifyEmail(email, code, meta)).rejects.toThrow(
        'Invalid verification code',
      );
    });

    it('should throw error if user not found', async () => {
      const mockVerificationData = {
        code: '123456',
        userId: 'user-123',
        email,
        expiresAt: new Date(Date.now() + 10000).toISOString(),
      };

      redisService.get.mockResolvedValue(mockVerificationData);
      prismaService.authUser.findUnique.mockResolvedValue(null);

      await expect(service.verifyEmail(email, code, meta)).rejects.toThrow(
        'User not found',
      );
    });

    it('should throw error if email is already verified', async () => {
      const mockVerificationData = {
        code: '123456',
        userId: 'user-123',
        email,
        expiresAt: new Date(Date.now() + 10000).toISOString(),
      };

      const mockUser = {
        id: 'user-123',
        email,
        username: 'testuser',
        verified: true, // Already verified
      };

      redisService.get.mockResolvedValue(mockVerificationData);
      prismaService.authUser.findUnique.mockResolvedValue(mockUser as any);

      await expect(service.verifyEmail(email, code, meta)).rejects.toThrow(
        'Email already verified',
      );
    });
  });

  describe('resendVerificationEmail', () => {
    const email = 'test@example.com';
    const meta = {
      ip: '127.0.0.1',
      userAgent: 'Jest Test Agent',
    };

    it('should resend verification email successfully', async () => {
      const mockUser = {
        id: 'user-123',
        email,
        username: 'testuser',
        verified: false,
      };

      authUtilsService.checkRateLimit.mockResolvedValue(true);
      prismaService.authUser.findUnique.mockResolvedValue(mockUser as any);
      authUtilsService.generateVerificationCode.mockReturnValue('654321');
      redisService.set.mockResolvedValue(true);
      prismaService.emailHistory.create.mockResolvedValue({} as any);
      emailQueueService.sendVerificationEmail.mockResolvedValue(undefined);

      const result = await service.resendVerificationEmail(email, meta);

      expect(result).toEqual({
        message: 'Verification email sent successfully',
      });
      expect(authUtilsService.checkRateLimit).toHaveBeenCalled();
      expect(prismaService.authUser.findUnique).toHaveBeenCalledWith({
        where: { email },
      });
      expect(redisService.set).toHaveBeenCalled();
      expect(emailQueueService.sendVerificationEmail).toHaveBeenCalled();
    });

    it('should throw error if user not found', async () => {
      authUtilsService.checkRateLimit.mockResolvedValue(true);
      prismaService.authUser.findUnique.mockResolvedValue(null);

      await expect(
        service.resendVerificationEmail(email, meta),
      ).rejects.toThrow('User not found');
    });

    it('should throw error if email is already verified', async () => {
      const mockUser = {
        id: 'user-123',
        email,
        username: 'testuser',
        verified: true, // Already verified
      };

      authUtilsService.checkRateLimit.mockResolvedValue(true);
      prismaService.authUser.findUnique.mockResolvedValue(mockUser as any);

      await expect(
        service.resendVerificationEmail(email, meta),
      ).rejects.toThrow('Email already verified');
    });

    it('should handle rate limiting', async () => {
      authUtilsService.checkRateLimit.mockRejectedValue(
        AppError.tooManyRequests('Too many attempts'),
      );

      await expect(
        service.resendVerificationEmail(email, meta),
      ).rejects.toThrow();
    });

    it('should throw error if email queue fails', async () => {
      const mockUser = {
        id: 'user-123',
        email,
        username: 'testuser',
        verified: false,
      };

      authUtilsService.checkRateLimit.mockResolvedValue(true);
      prismaService.authUser.findUnique.mockResolvedValue(mockUser as any);
      authUtilsService.generateVerificationCode.mockReturnValue('654321');
      redisService.set.mockResolvedValue(true);
      prismaService.emailHistory.create.mockResolvedValue({} as any);
      prismaService.emailHistory.updateMany.mockResolvedValue({
        count: 1,
      } as any);
      emailQueueService.sendVerificationEmail.mockRejectedValue(
        new Error('Queue error'),
      );

      await expect(
        service.resendVerificationEmail(email, meta),
      ).rejects.toThrow('Failed to send verification email');
      expect(prismaService.emailHistory.updateMany).toHaveBeenCalled();
    });
  });

  describe('resetPassword (H6)', () => {
    it('revokes all refresh tokens and invalidates tokenVersion cache after password reset', async () => {
      const email = 'user@example.com';
      const userId = 'user-reset-1';
      const otpCode = 'AB12CD';

      authUtilsService.validatePassword.mockReturnValue(true);
      redisService.get.mockImplementation((key: string) => {
        if (key.includes('password_reset')) {
          return Promise.resolve({
            code: otpCode,
            userId,
            email,
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
            attempts: 0,
          });
        }
        if (key.includes('user_sessions')) {
          return Promise.resolve(['jti-1', 'jti-2']);
        }
        return Promise.resolve(null);
      });
      redisService.del.mockResolvedValue(1);

      const authUserUpdate = jest.fn().mockResolvedValue({});
      const authSecurityUpsert = jest.fn().mockResolvedValue({});
      mockTransaction.mockImplementation(async (callback) =>
        callback({
          authUser: { update: authUserUpdate },
          authSecurity: { upsert: authSecurityUpsert },
        }),
      );

      await service.resetPassword(email, otpCode, 'NewStrong@123', {
        ip: '127.0.0.1',
        userAgent: 'Jest',
      });

      expect(authUserUpdate).toHaveBeenCalledWith({
        where: { id: userId },
        data: {
          password: expect.any(String),
          verified: true,
          tokenVersion: { increment: 1 },
        },
      });
      expect(redisService.del).toHaveBeenCalledWith(
        expect.stringContaining(`refresh_token:${userId}:jti-1`),
      );
      expect(redisService.del).toHaveBeenCalledWith(
        expect.stringContaining(`refresh_token:${userId}:jti-2`),
      );
      expect(redisService.del).toHaveBeenCalledWith(
        expect.stringContaining(`user_sessions:${userId}`),
      );
      expect(redisService.del).toHaveBeenCalledWith(
        tokenVersionCacheKey(userId),
      );
    }, 20_000);
  });
});
