import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../services/prisma.service';
import { RedisService } from '../services/redis.service';
import {
  extractBearerToken,
  verifyAccessTokenWithState,
} from './token-verification.util';

/**
 * OptionalAuthGuard — luôn cho qua.
 * Nếu có Bearer token hợp lệ (chữ ký + tokenVersion + UserStatus.ACTIVE) thì gắn `req.user`,
 * ngược lại xóa `req.user` (coi như khách vãng lai).
 * Dùng cho endpoint public cần biết "người xem hiện tại" (vd: likedByMe, quyền xem nháp nội bộ).
 */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(
    private readonly redisService: RedisService,
    private readonly prismaService: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = extractBearerToken(request.headers.authorization);

    if (!token) {
      Object.assign(request, { user: undefined });
      return true;
    }

    try {
      const payload = await verifyAccessTokenWithState(
        token,
        this.redisService,
        this.prismaService,
      );
      Object.assign(request, { user: payload });
    } catch {
      // Token không hợp lệ / bị thu hồi / tài khoản không hoạt động → coi như khách
      Object.assign(request, { user: undefined });
    }

    return true;
  }
}
