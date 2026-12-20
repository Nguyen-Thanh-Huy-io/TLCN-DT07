import { Injectable, NotFoundException } from '@nestjs/common';
import config from '../common/config/app.config';
import { PrismaService } from '../common/services/prisma.service';
import { RedisService } from '../common/services/redis.service';
import {
  SaveQuizSessionDraftDto,
  StartQuizSessionDto,
} from './dto/quiz-session.dto';

const DEFAULT_TIME_LIMIT_MINUTES = 15;
const SESSION_TTL_BUFFER_SECONDS = 300;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

export interface ActiveQuizSessionPayload {
  quizId: string;
  startedAt: number;
  expiresAt: number;
  answers: Record<string, unknown>;
  touchedIds: string[];
  questionOrder: string[];
  updatedAt: number;
}

export interface ActiveQuizSessionResponse {
  session: ActiveQuizSessionPayload | null;
  serverNow: number;
}

@Injectable()
export class QuizSessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private buildCacheKey(userId: string, quizId: string): string {
    return `${config.redis_cache_key_prefix}:quiz:session:${userId}:${quizId}`;
  }

  private computeTtlSeconds(expiresAt: number, now: number): number {
    const remainingSec = Math.max(
      0,
      Math.ceil((expiresAt - now) / MS_PER_SECOND),
    );
    return remainingSec + SESSION_TTL_BUFFER_SECONDS;
  }

  async getSession(
    userId: string,
    quizId: string,
  ): Promise<ActiveQuizSessionResponse> {
    const now = Date.now();
    const key = this.buildCacheKey(userId, quizId);
    const cached = await this.redis.get<ActiveQuizSessionPayload>(key);
    if (!cached) {
      return { session: null, serverNow: now };
    }
    if (now > cached.expiresAt + SESSION_TTL_BUFFER_SECONDS * MS_PER_SECOND) {
      await this.redis.del(key);
      return { session: null, serverNow: now };
    }
    return { session: cached, serverNow: now };
  }

  async startOrResumeSession(
    userId: string,
    quizId: string,
    dto?: StartQuizSessionDto,
  ): Promise<ActiveQuizSessionResponse> {
    const now = Date.now();
    const key = this.buildCacheKey(userId, quizId);
    const existing = await this.redis.get<ActiveQuizSessionPayload>(key);
    if (existing && now < existing.expiresAt) {
      return { session: existing, serverNow: now };
    }

    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      select: { id: true, timeLimitMinutes: true },
    });
    if (!quiz) {
      throw new NotFoundException(`Đề thi ${quizId} không tồn tại`);
    }

    const limitMinutes = quiz.timeLimitMinutes || DEFAULT_TIME_LIMIT_MINUTES;
    const expiresAt = now + limitMinutes * SECONDS_PER_MINUTE * MS_PER_SECOND;
    const payload: ActiveQuizSessionPayload = {
      quizId,
      startedAt: now,
      expiresAt,
      answers: {},
      touchedIds: [],
      questionOrder: dto?.questionOrder ?? [],
      updatedAt: now,
    };

    await this.redis.set(key, payload, this.computeTtlSeconds(expiresAt, now));
    return { session: payload, serverNow: now };
  }

  async saveDraft(
    userId: string,
    quizId: string,
    dto: SaveQuizSessionDraftDto,
  ): Promise<ActiveQuizSessionResponse> {
    const now = Date.now();
    const key = this.buildCacheKey(userId, quizId);
    const existing = await this.redis.get<ActiveQuizSessionPayload>(key);

    if (!existing) {
      const started = await this.startOrResumeSession(userId, quizId, {
        questionOrder: dto.questionOrder,
      });
      if (!started.session) return started;
      const merged: ActiveQuizSessionPayload = {
        ...started.session,
        answers: dto.answers ?? {},
        touchedIds: dto.touchedIds ?? [],
        updatedAt: now,
      };
      await this.redis.set(
        key,
        merged,
        this.computeTtlSeconds(merged.expiresAt, now),
      );
      return { session: merged, serverNow: now };
    }

    const updated: ActiveQuizSessionPayload = {
      ...existing,
      answers: dto.answers ?? existing.answers,
      touchedIds: dto.touchedIds ?? existing.touchedIds,
      questionOrder:
        dto.questionOrder && dto.questionOrder.length > 0
          ? dto.questionOrder
          : existing.questionOrder,
      updatedAt: now,
    };

    await this.redis.set(
      key,
      updated,
      this.computeTtlSeconds(updated.expiresAt, now),
    );
    return { session: updated, serverNow: now };
  }

  async clearSession(
    userId: string,
    quizId: string,
  ): Promise<{ cleared: boolean }> {
    const key = this.buildCacheKey(userId, quizId);
    await this.redis.del(key);
    return { cleared: true };
  }
}
