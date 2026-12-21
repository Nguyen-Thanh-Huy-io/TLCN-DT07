'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '@/services/api';
import {
  AchievementMetricType,
  AdminLearnerSortField,
  GAMIFICATION_ADMIN_API,
  GAMIFICATION_API,
  GAMIFICATION_CHANGE_EVENT,
  GamificationActivityType,
  GoalPeriod,
  GoalPresetKey,
  GoalStatus,
  GoalTargetType,
} from '../constants/gamification.constants';

export interface GamificationStreak {
  currentDayStreak: number;
  longestDayStreak: number;
  currentWeekStreak: number;
  longestWeekStreak: number;
  studiedToday: boolean;
  studiedThisWeek: boolean;
}

export interface GamificationStats {
  totalXp: number;
  completedLessonsCount: number;
  passedQuizzesCount: number;
  reviewedFlashcardsCount: number;
  readArticlesCount: number;
  createdMindmapsCount: number;
  createdNotesCount: number;
  totalActivitiesCount: number;
}

export interface ScholarRankItem {
  id?: string;
  code: string;
  label: string;
  minXp: number;
  description?: string | null;
  iconKey?: string;
}

export interface GamificationXpRuleItem {
  id?: string;
  activityType: GamificationActivityType;
  label: string;
  description?: string | null;
  xpAmount: number;
  failedXpAmount?: number | null;
  isActive: boolean;
}

export interface GamificationRankSummary {
  current: ScholarRankItem;
  next: ScholarRankItem | null;
  progressPercent: number;
  levelIndex?: number;
  totalLevels?: number;
}

export interface LearningGoalItem {
  id: string;
  title: string;
  isPrimary: boolean;
  presetKey: GoalPresetKey;
  targetType: GoalTargetType;
  period: GoalPeriod;
  targetValue: number;
  currentValue: number;
  periodKey: string;
  status: GoalStatus;
  completedAt: string | null;
}

export interface RecentDayActivity {
  date: string;
  count: number;
  xp: number;
  isCurrentWeek: boolean;
}

export interface AchievementProgressItem {
  id: string;
  code: string;
  title: string;
  description: string;
  iconKey: string;
  imageUrl?: string | null;
  threshold: number;
  xpReward: number;
  currentValue: number;
  progressPercent: number;
  unlockedAt: string | null;
}

export interface GamificationOverview {
  streak: GamificationStreak;
  stats: GamificationStats;
  rank: GamificationRankSummary;
  ranks?: ScholarRankItem[];
  xpRules?: GamificationXpRuleItem[];
  primaryGoal: LearningGoalItem | null;
  secondaryGoals: LearningGoalItem[];
  recentDays: RecentDayActivity[];
  achievements: AchievementProgressItem[];
  readArticleIds: string[];
}

export interface CreateGoalPayload {
  presetKey: GoalPresetKey;
  isPrimary?: boolean;
  targetType?: GoalTargetType;
  period?: GoalPeriod;
  targetValue?: number;
  title?: string;
}

let cachedPublicXpRules: GamificationXpRuleItem[] | null = null;
let pendingPublicXpRulesRequest: Promise<GamificationXpRuleItem[]> | null = null;

export function emitGamificationRefresh(): void {
  cachedPublicXpRules = null;
  pendingPublicXpRulesRequest = null;
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(GAMIFICATION_CHANGE_EVENT));
}

export const GamificationApiService = {
  async getPublicXpRules(): Promise<GamificationXpRuleItem[]> {
    if (cachedPublicXpRules) return cachedPublicXpRules;
    if (pendingPublicXpRulesRequest) return pendingPublicXpRulesRequest;
    pendingPublicXpRulesRequest = api
      .get<{ data: GamificationXpRuleItem[] }>(GAMIFICATION_API.PUBLIC_XP_RULES)
      .then((res) => {
        const list = Array.isArray(res.data.data) ? res.data.data : [];
        cachedPublicXpRules = list;
        return list;
      })
      .finally(() => {
        pendingPublicXpRulesRequest = null;
      });
    return pendingPublicXpRulesRequest;
  },

  async getOverview(): Promise<GamificationOverview> {
    const res = await api.get<{ data: GamificationOverview }>(GAMIFICATION_API.OVERVIEW);
    return res.data.data;
  },

  async createGoal(payload: CreateGoalPayload): Promise<LearningGoalItem> {
    const res = await api.post<{ data: LearningGoalItem }>(GAMIFICATION_API.GOALS, payload);
    emitGamificationRefresh();
    return res.data.data;
  },

  async updateGoalStatus(id: string, status: GoalStatus): Promise<LearningGoalItem> {
    const res = await api.patch<{ data: LearningGoalItem }>(
      GAMIFICATION_API.GOAL_BY_ID(id),
      { status },
    );
    emitGamificationRefresh();
    return res.data.data;
  },

  async deleteGoal(id: string): Promise<{ deleted: true }> {
    const res = await api.delete<{ data: { deleted: true } }>(GAMIFICATION_API.GOAL_BY_ID(id));
    emitGamificationRefresh();
    return res.data.data;
  },

  async markArticleReadComplete(articleId: string): Promise<{
    alreadyCompleted: boolean;
    xpEarned: number;
    overview: GamificationOverview;
  }> {
    const res = await api.post<{
      data: { alreadyCompleted: boolean; xpEarned: number; overview: GamificationOverview };
    }>(GAMIFICATION_API.ARTICLE_READ_COMPLETE(articleId));
    emitGamificationRefresh();
    return res.data.data;
  },

  async getArticleReadStatus(articleId: string): Promise<{
    completed: boolean;
    completedAt: string | null;
  }> {
    const res = await api.get<{ data: { completed: boolean; completedAt: string | null } }>(
      GAMIFICATION_API.ARTICLE_READ_STATUS(articleId),
    );
    return res.data.data;
  },
};

export function useGamificationOverview(enabled: boolean) {
  const [overview, setOverview] = useState<GamificationOverview | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const data = await GamificationApiService.getOverview();
      setOverview(data);
    } catch {
      // Bỏ qua lỗi im lặng khi token hết hạn hoặc offline
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      void reload();
    }, 0);
    const onRefresh = () => void reload();
    window.addEventListener(GAMIFICATION_CHANGE_EVENT, onRefresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(GAMIFICATION_CHANGE_EVENT, onRefresh);
    };
  }, [enabled, reload]);

  return { overview, loading, reload };
}

export function useActivityXpReward(activityType: GamificationActivityType): number | null {
  const [xpAmount, setXpAmount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const sync = () => {
      GamificationApiService.getPublicXpRules()
        .then((rules) => {
          if (!alive) return;
          const matched = rules.find((r) => r.activityType === activityType);
          setXpAmount(matched && matched.isActive ? matched.xpAmount : 0);
        })
        .catch(() => {
          if (alive) setXpAmount(null);
        });
    };
    sync();
    window.addEventListener(GAMIFICATION_CHANGE_EVENT, sync);
    return () => {
      alive = false;
      window.removeEventListener(GAMIFICATION_CHANGE_EVENT, sync);
    };
  }, [activityType]);

  return xpAmount;
}

// --- Merged from gamification-admin.service.ts ---
export interface AdminAchievementItem {
  id: string;
  code: string;
  title: string;
  description: string;
  iconKey: string;
  imageUrl?: string | null;
  metricType: AchievementMetricType;
  threshold: number;
  xpReward: number;
  sortOrder: number;
  isActive: boolean;
  unlockedCount: number;
}

export interface AdminGamificationSummary {
  activeStreakTodayCount: number;
  weeklyActiveLearnersCount: number;
  activitiesLast7DaysCount: number;
  activeGoalsCount: number;
  completedGoalsCount: number;
  totalUnlockedBadgesCount: number;
}

export interface AdminScholarRankItem extends ScholarRankItem {
  id: string;
  isActive: boolean;
  learnerCount: number;
}

export interface AdminGamificationOverview {
  summary: AdminGamificationSummary;
  achievements: AdminAchievementItem[];
  ranks?: AdminScholarRankItem[];
  xpRules?: GamificationXpRuleItem[];
}

export interface CreateAdminRankPayload {
  code?: string;
  label: string;
  minXp: number;
  description?: string | null;
  iconKey?: string;
  isActive?: boolean;
}

export type UpdateAdminRankPayload = Partial<Omit<CreateAdminRankPayload, 'code'>>;

export interface UpdateXpRulePayload {
  activityType: GamificationActivityType;
  label?: string;
  description?: string | null;
  xpAmount: number;
  failedXpAmount?: number | null;
  isActive?: boolean;
}

export interface AdminLearnerRow {
  userId: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  totalXp: number;
  rankLabel: string;
  currentDayStreak: number;
  longestDayStreak: number;
  currentWeekStreak: number;
  studiedToday: boolean;
  totalActivitiesCount: number;
  completedLessonsCount: number;
  passedQuizzesCount: number;
  readArticlesCount: number;
  unlockedBadgesCount: number;
  goalsCount: number;
}

export interface CreateAdminAchievementPayload {
  title: string;
  description: string;
  iconKey: string;
  imageUrl?: string | null;
  metricType: AchievementMetricType;
  threshold: number;
  xpReward: number;
  isActive: boolean;
}

export type UpdateAdminAchievementPayload = Partial<CreateAdminAchievementPayload>;

export const GamificationAdminApiService = {
  async getOverview(): Promise<AdminGamificationOverview> {
    const res = await api.get<{ data: AdminGamificationOverview }>(GAMIFICATION_ADMIN_API.OVERVIEW);
    return res.data.data;
  },

  async listLearners(params: {
    q?: string;
    sortBy?: AdminLearnerSortField;
    limit?: number;
  }): Promise<AdminLearnerRow[]> {
    const res = await api.get<{ data: AdminLearnerRow[] }>(GAMIFICATION_ADMIN_API.LEARNERS, { params });
    return Array.isArray(res.data.data) ? res.data.data : [];
  },

  async createAchievement(payload: CreateAdminAchievementPayload): Promise<AdminAchievementItem> {
    const res = await api.post<{ data: AdminAchievementItem }>(GAMIFICATION_ADMIN_API.ACHIEVEMENTS, payload);
    return res.data.data;
  },

  async updateAchievement(
    id: string,
    payload: Partial<UpdateAdminAchievementPayload>,
  ): Promise<AdminAchievementItem> {
    const res = await api.patch<{ data: AdminAchievementItem }>(GAMIFICATION_ADMIN_API.ACHIEVEMENT_BY_ID(id), payload);
    return res.data.data;
  },

  async deleteAchievement(id: string): Promise<{ deleted: true }> {
    const res = await api.delete<{ data: { deleted: true } }>(GAMIFICATION_ADMIN_API.ACHIEVEMENT_BY_ID(id));
    return res.data.data;
  },

  async createRank(payload: CreateAdminRankPayload): Promise<AdminScholarRankItem> {
    const res = await api.post<{ data: AdminScholarRankItem }>(GAMIFICATION_ADMIN_API.RANKS, payload);
    return res.data.data;
  },

  async updateRank(
    id: string,
    payload: UpdateAdminRankPayload,
  ): Promise<AdminScholarRankItem> {
    const res = await api.patch<{ data: AdminScholarRankItem }>(
      GAMIFICATION_ADMIN_API.RANK_BY_ID(id),
      payload,
    );
    return res.data.data;
  },

  async deleteRank(id: string): Promise<{ deleted: true }> {
    const res = await api.delete<{ data: { deleted: true } }>(
      GAMIFICATION_ADMIN_API.RANK_BY_ID(id),
    );
    return res.data.data;
  },

  async updateXpRules(rules: UpdateXpRulePayload[]): Promise<GamificationXpRuleItem[]> {
    const res = await api.patch<{ data: GamificationXpRuleItem[] }>(
      GAMIFICATION_ADMIN_API.XP_RULES,
      { rules },
    );
    return Array.isArray(res.data.data) ? res.data.data : [];
  },
};
