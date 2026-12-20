import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import {
  GamificationActivityType,
  GamificationXpRule,
  ScholarRank,
} from '@prisma/client';
import { PrismaService } from '../../common/services/prisma.service';
import {
  ACTIVITY_XP_MAP,
  DEFAULT_XP_RULES,
  GAMIFICATION_CONFIG_CACHE_TTL_MS,
  GAMIFICATION_MESSAGES,
  GAMIFICATION_RANK_LIMITS,
  QUIZ_XP_BY_RESULT,
  SCHOLAR_RANKS,
  ScholarRankSpec,
} from '../gamification.constant';

export interface CreateRankInput {
  code?: string;
  label: string;
  minXp: number;
  description?: string | null;
  iconKey?: string;
  isActive?: boolean;
}

export interface UpdateRankInput {
  label?: string;
  minXp?: number;
  description?: string | null;
  iconKey?: string;
  isActive?: boolean;
}

export interface UpdateXpRuleInput {
  activityType: GamificationActivityType;
  label?: string;
  description?: string | null;
  xpAmount: number;
  failedXpAmount?: number | null;
  isActive?: boolean;
}

const DEFAULT_XP_RULE_ORDER = new Map<GamificationActivityType, number>(
  DEFAULT_XP_RULES.map((rule, index) => [rule.activityType, index]),
);

const DEFAULT_XP_RULE_MAP = new Map(
  DEFAULT_XP_RULES.map((rule) => [rule.activityType, rule]),
);

export function toGamificationCodeBase(
  input: string,
  fallback: string,
): string {
  const ascii = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return ascii || fallback;
}

@Injectable()
export class GamificationConfigService implements OnModuleInit {
  private readonly logger = new Logger(GamificationConfigService.name);

  private activeRanksCache: ScholarRankSpec[] | null = null;
  private xpRulesCache: GamificationXpRule[] | null = null;
  private cacheExpiresAt = 0;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureDefaultSeeded();
    } catch (err) {
      this.logger.warn(
        `Chưa thể seed mặc định cấp bậc & quy tắc XP lúc khởi động: ${(err as Error).message}`,
      );
    }
  }

  invalidateCache(): void {
    this.activeRanksCache = null;
    this.xpRulesCache = null;
    this.cacheExpiresAt = 0;
  }

  async ensureDefaultSeeded(): Promise<void> {
    for (const rule of DEFAULT_XP_RULES) {
      await this.prisma.gamificationXpRule.upsert({
        where: { activityType: rule.activityType },
        update: {},
        create: {
          activityType: rule.activityType,
          label: rule.label,
          description: rule.description,
          xpAmount: rule.xpAmount,
          failedXpAmount: rule.failedXpAmount,
          isActive: true,
        },
      });
    }

    const rankCount = await this.prisma.scholarRank.count();
    if (rankCount === 0) {
      await this.prisma.scholarRank.createMany({
        data: SCHOLAR_RANKS.map((rank) => ({
          code: rank.code,
          label: rank.label,
          minXp: rank.minXp,
          description: rank.description ?? null,
          iconKey: rank.iconKey ?? 'Award',
          isActive: true,
        })),
        skipDuplicates: true,
      });
    }
  }

  async listActiveRanks(): Promise<ScholarRankSpec[]> {
    if (this.isCacheValid() && this.activeRanksCache) {
      return this.activeRanksCache;
    }

    const rows = await this.prisma.scholarRank.findMany({
      where: { isActive: true },
      orderBy: { minXp: 'asc' },
    });

    const resolved: ScholarRankSpec[] =
      rows.length > 0
        ? rows.map((row) => ({
            id: row.id,
            code: row.code,
            label: row.label,
            minXp: row.minXp,
            description: row.description,
            iconKey: row.iconKey,
          }))
        : [...SCHOLAR_RANKS];

    this.activeRanksCache = resolved;
    this.cacheExpiresAt = Date.now() + GAMIFICATION_CONFIG_CACHE_TTL_MS;
    return resolved;
  }

  async listAllRanks(): Promise<ScholarRank[]> {
    return this.prisma.scholarRank.findMany({
      orderBy: { minXp: 'asc' },
    });
  }

  async listAllXpRules(): Promise<GamificationXpRule[]> {
    const rows = await this.prisma.gamificationXpRule.findMany();
    return this.sortXpRules(rows);
  }

  async listActiveXpRules(): Promise<GamificationXpRule[]> {
    const rows = await this.loadCachedXpRules();
    return rows.filter((rule) => rule.isActive);
  }

  async resolveXpForActivity(
    activityType: GamificationActivityType,
    isPassed?: boolean,
  ): Promise<number> {
    const rules = await this.loadCachedXpRules();
    const matched = rules.find((rule) => rule.activityType === activityType);

    if (!matched) {
      if (
        activityType === GamificationActivityType.QUIZ_SUBMITTED &&
        isPassed === false
      ) {
        return QUIZ_XP_BY_RESULT.FAILED;
      }
      return ACTIVITY_XP_MAP[activityType] ?? 0;
    }

    if (!matched.isActive) {
      return 0;
    }

    if (
      activityType === GamificationActivityType.QUIZ_SUBMITTED &&
      isPassed === false
    ) {
      return matched.failedXpAmount ?? QUIZ_XP_BY_RESULT.FAILED;
    }

    return matched.xpAmount;
  }

  async createRank(dto: CreateRankInput): Promise<ScholarRank> {
    const code = await this.resolveUniqueRankCode(dto.label, dto.code);
    const duplicateMinXp = await this.prisma.scholarRank.findUnique({
      where: { minXp: dto.minXp },
      select: { id: true },
    });
    if (duplicateMinXp) {
      throw new ConflictException(GAMIFICATION_MESSAGES.RANK_MIN_XP_EXISTS);
    }

    const created = await this.prisma.scholarRank.create({
      data: {
        code,
        label: dto.label.trim(),
        minXp: dto.minXp,
        description: dto.description?.trim() || null,
        iconKey: dto.iconKey ?? 'Award',
        isActive: dto.isActive ?? true,
      },
    });
    this.invalidateCache();
    return created;
  }

  async updateRank(id: string, dto: UpdateRankInput): Promise<ScholarRank> {
    const existing = await this.findRankOrThrow(id);
    const isCurrentBase =
      existing.minXp === GAMIFICATION_RANK_LIMITS.MIN_XP && existing.isActive;

    if (isCurrentBase) {
      const disablingBase = dto.isActive === false;
      const movingBaseThreshold =
        dto.minXp !== undefined &&
        dto.minXp !== GAMIFICATION_RANK_LIMITS.MIN_XP;
      if (disablingBase || movingBaseThreshold) {
        throw new BadRequestException(GAMIFICATION_MESSAGES.BASE_RANK_REQUIRED);
      }
    }

    if (dto.minXp !== undefined && dto.minXp !== existing.minXp) {
      const duplicateMinXp = await this.prisma.scholarRank.findUnique({
        where: { minXp: dto.minXp },
        select: { id: true },
      });
      if (duplicateMinXp) {
        throw new ConflictException(GAMIFICATION_MESSAGES.RANK_MIN_XP_EXISTS);
      }
    }

    const updated = await this.prisma.scholarRank.update({
      where: { id },
      data: {
        ...(dto.label !== undefined ? { label: dto.label.trim() } : {}),
        ...(dto.minXp !== undefined ? { minXp: dto.minXp } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.iconKey !== undefined ? { iconKey: dto.iconKey } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    this.invalidateCache();
    return updated;
  }

  async deleteRank(id: string): Promise<{ deleted: true }> {
    const existing = await this.findRankOrThrow(id);
    if (existing.minXp === GAMIFICATION_RANK_LIMITS.MIN_XP) {
      throw new BadRequestException(GAMIFICATION_MESSAGES.BASE_RANK_PROTECTED);
    }

    await this.prisma.scholarRank.delete({ where: { id } });
    this.invalidateCache();
    return { deleted: true };
  }

  async updateXpRules(
    items: UpdateXpRuleInput[],
  ): Promise<GamificationXpRule[]> {
    const updatedRows = await this.prisma.$transaction(async (tx) => {
      const results: GamificationXpRule[] = [];
      for (const item of items) {
        const defaults = DEFAULT_XP_RULE_MAP.get(item.activityType);
        const supportsFailedXp =
          item.activityType === GamificationActivityType.QUIZ_SUBMITTED;
        const normalizedFailedXp = supportsFailedXp
          ? (item.failedXpAmount ?? defaults?.failedXpAmount ?? null)
          : null;

        const row = await tx.gamificationXpRule.upsert({
          where: { activityType: item.activityType },
          create: {
            activityType: item.activityType,
            label:
              item.label?.trim() ||
              defaults?.label ||
              String(item.activityType),
            description:
              item.description !== undefined
                ? item.description?.trim() || null
                : (defaults?.description ?? null),
            xpAmount: item.xpAmount,
            failedXpAmount: normalizedFailedXp,
            isActive: item.isActive ?? true,
          },
          update: {
            ...(item.label !== undefined ? { label: item.label.trim() } : {}),
            ...(item.description !== undefined
              ? { description: item.description?.trim() || null }
              : {}),
            xpAmount: item.xpAmount,
            failedXpAmount: normalizedFailedXp,
            ...(item.isActive !== undefined ? { isActive: item.isActive } : {}),
          },
        });
        results.push(row);
      }
      return results;
    });

    this.invalidateCache();
    const allRows = await this.listAllXpRules();
    return allRows.length > 0 ? allRows : this.sortXpRules(updatedRows);
  }

  private isCacheValid(): boolean {
    return Date.now() < this.cacheExpiresAt;
  }

  private async loadCachedXpRules(): Promise<GamificationXpRule[]> {
    if (this.isCacheValid() && this.xpRulesCache) {
      return this.xpRulesCache;
    }

    const rows = this.sortXpRules(
      await this.prisma.gamificationXpRule.findMany(),
    );
    this.xpRulesCache = rows;
    this.cacheExpiresAt = Date.now() + GAMIFICATION_CONFIG_CACHE_TTL_MS;
    return rows;
  }

  private sortXpRules(rows: GamificationXpRule[]): GamificationXpRule[] {
    return [...rows].sort((a, b) => {
      const idxA = DEFAULT_XP_RULE_ORDER.get(a.activityType) ?? 999;
      const idxB = DEFAULT_XP_RULE_ORDER.get(b.activityType) ?? 999;
      return idxA - idxB;
    });
  }

  private async findRankOrThrow(id: string): Promise<ScholarRank> {
    const existing = await this.prisma.scholarRank.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(GAMIFICATION_MESSAGES.RANK_NOT_FOUND);
    }
    return existing;
  }

  private async resolveUniqueRankCode(
    label: string,
    providedCode?: string,
  ): Promise<string> {
    const explicit = providedCode?.trim().toUpperCase();
    if (explicit) {
      const existing = await this.prisma.scholarRank.findUnique({
        where: { code: explicit },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictException(GAMIFICATION_MESSAGES.RANK_CODE_EXISTS);
      }
      return explicit;
    }

    const base = toGamificationCodeBase(label, 'SCHOLAR_RANK');
    const similar = await this.prisma.scholarRank.findMany({
      where: { code: { startsWith: base } },
      select: { code: true },
    });
    const used = new Set(similar.map((item) => item.code));
    if (!used.has(base)) return base;

    let suffix = 2;
    while (used.has(`${base}_${suffix}`)) {
      suffix += 1;
    }
    return `${base}_${suffix}`;
  }
}
