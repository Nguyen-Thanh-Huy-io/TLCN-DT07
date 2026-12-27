import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { UserRole, UserStatus } from '@prisma/client';
import * as jwt from 'jsonwebtoken';
import config from '../config/app.config';
import { PrismaService } from '../services/prisma.service';
import { RedisService } from '../services/redis.service';
import { OptionalAuthGuard } from './optional-auth.guard';

const SECRET = 'optional-auth-guard-test-secret';
const PAYLOAD = { userId: 'u-opt-1', role: UserRole.ADMIN, tokenVersion: 4 };

const sign = (
  payload: object = PAYLOAD,
  options: jwt.SignOptions = { expiresIn: '5m' },
  secret = SECRET,
) => jwt.sign(payload, secret, options);

const contextWith = (authorization?: string, existingUser?: unknown) => {
  const request: { headers: { authorization?: string }; user?: unknown } = {
    headers: { authorization },
    user: existingUser,
  };
  return { request, context: new ExecutionContextHost([request, {}, null]) };
};

describe('OptionalAuthGuard', () => {
  let guard: OptionalAuthGuard;
  const originalSecret = config.jwt_access_secret;
  const redis = { get: jest.fn(), set: jest.fn() };
  const prisma = { authUser: { findUnique: jest.fn() } };

  beforeAll(() => {
    config.jwt_access_secret = SECRET;
  });

  afterAll(() => {
    config.jwt_access_secret = originalSecret;
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    redis.get.mockResolvedValue(null);
    prisma.authUser.findUnique.mockResolvedValue({
      tokenVersion: 4,
      status: UserStatus.ACTIVE,
    });
    const moduleRef = await Test.createTestingModule({
      providers: [
        OptionalAuthGuard,
        { provide: RedisService, useValue: redis },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    guard = moduleRef.get(OptionalAuthGuard);
  });

  it('cho qua với req.user = undefined khi không có token', async () => {
    const { request, context } = contextWith(undefined, { userId: 'stale' });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });

  it('token hợp lệ (chữ ký, tokenVersion, ACTIVE) → gắn req.user', async () => {
    const { request, context } = contextWith(`Bearer ${sign()}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toMatchObject(PAYLOAD);
  });

  it('token bị thu hồi (tokenVersion cũ) → xóa req.user và vẫn cho qua dạng khách', async () => {
    redis.get.mockResolvedValue(5);
    const { request, context } = contextWith(`Bearer ${sign()}`, {
      userId: 'stale',
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });

  it('tài khoản bị khóa (BLOCKED) → xóa req.user và vẫn cho qua dạng khách', async () => {
    prisma.authUser.findUnique.mockResolvedValueOnce({
      tokenVersion: 4,
      status: UserStatus.BLOCKED,
    });
    const { request, context } = contextWith(`Bearer ${sign()}`);
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });

  it('token giả mạo hoặc hết hạn → xóa req.user và vẫn cho qua dạng khách', async () => {
    const forged = sign(PAYLOAD, { expiresIn: '5m' }, 'wrong-secret');
    const expired = sign(
      { ...PAYLOAD, exp: Math.floor(Date.now() / 1000) - 60 },
      {},
    );

    for (const token of [forged, expired]) {
      const { request, context } = contextWith(`Bearer ${token}`);
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.user).toBeUndefined();
    }
  });
});
