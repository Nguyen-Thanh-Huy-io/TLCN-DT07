import { describe, expect, it } from 'vitest';
import {
  computeRankTierState,
  formatXpRuleReward,
} from '@/features/gamification/components/ScholarRankLadderPanel';
import {
  GamificationActivityType,
  RankTierState,
} from '@/features/gamification/constants/gamification.constants';

describe('ScholarRankLadderPanel helpers', () => {
  const seedling = { code: 'SEEDLING', label: 'Mầm sử học', minXp: 0 };
  const seeker = { code: 'SEEKER', label: 'Người tầm sử', minXp: 100 };
  const scholar = { code: 'SCHOLAR', label: 'Học giả', minXp: 300 };

  it('phân loại chính xác trạng thái cấp bậc (REACHED / CURRENT / LOCKED)', () => {
    expect(computeRankTierState(seedling, seeker, 120)).toBe(RankTierState.REACHED);
    expect(computeRankTierState(seeker, seeker, 120)).toBe(RankTierState.CURRENT);
    expect(computeRankTierState(scholar, seeker, 120)).toBe(RankTierState.LOCKED);
  });

  it('hiển thị đúng định dạng điểm thưởng XP cho Quiz và hoạt động thường', () => {
    expect(
      formatXpRuleReward({
        activityType: GamificationActivityType.QUIZ_SUBMITTED,
        label: 'Quiz',
        xpAmount: 30,
        failedXpAmount: 10,
        isActive: true,
      }),
    ).toBe('+30 XP (đạt) · +10 XP (chưa đạt)');

    expect(
      formatXpRuleReward({
        activityType: GamificationActivityType.LESSON_COMPLETED,
        label: 'Bài học',
        xpAmount: 25,
        failedXpAmount: null,
        isActive: true,
      }),
    ).toBe('+25 XP');
  });
});
