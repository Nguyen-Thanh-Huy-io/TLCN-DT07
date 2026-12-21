'use client';

import React from 'react';
import { Award, CheckCircle2, Lock, Sparkles } from 'lucide-react';
import {
  ACHIEVEMENT_ICON_MAP,
  ACTIVITY_TYPE_UI_META,
  GamificationActivityType,
  RankTierState,
} from '../constants/gamification.constants';
import type {
  GamificationRankSummary,
  GamificationXpRuleItem,
  ScholarRankItem,
} from '../services/gamification.service';

export function computeRankTierState(
  rank: ScholarRankItem,
  currentRank: ScholarRankItem,
  totalXp: number,
): RankTierState {
  if (rank.code === currentRank.code) {
    return RankTierState.CURRENT;
  }
  if (totalXp >= rank.minXp && rank.minXp < currentRank.minXp) {
    return RankTierState.REACHED;
  }
  return RankTierState.LOCKED;
}

export function formatXpRuleReward(rule: GamificationXpRuleItem): string {
  if (
    rule.activityType === GamificationActivityType.QUIZ_SUBMITTED &&
    typeof rule.failedXpAmount === 'number'
  ) {
    return `+${rule.xpAmount} XP (đạt) · +${rule.failedXpAmount} XP (chưa đạt)`;
  }
  return `+${rule.xpAmount} XP`;
}

const RANK_TIER_STYLES: Record<
  RankTierState,
  { card: string; icon: string; badge: string }
> = {
  [RankTierState.CURRENT]: {
    card: 'border-[#7A1F24] bg-gradient-to-br from-[#FFFDF7] to-[#F7E8CF] shadow-sm ring-1 ring-[#7A1F24]/20',
    icon: 'bg-gradient-to-br from-[#7A1F24] to-[#A63A32] text-white shadow-xs',
    badge: 'bg-[#7A1F24] text-white',
  },
  [RankTierState.REACHED]: {
    card: 'border-[#D4AE67] bg-white',
    icon: 'bg-[#EFE3C7] text-[#7A1F24]',
    badge: 'bg-emerald-100 text-emerald-800',
  },
  [RankTierState.LOCKED]: {
    card: 'border-[#E2D5B8] bg-white/70 opacity-85',
    icon: 'bg-stone-100 text-stone-400',
    badge: 'bg-stone-100 text-stone-500',
  },
};

function RankTierBadgeText({
  tierState,
  minXp,
}: {
  tierState: RankTierState;
  minXp: number;
}): string {
  if (tierState === RankTierState.CURRENT) return 'Hiện tại';
  if (tierState === RankTierState.REACHED) return 'Đã đạt';
  return `${minXp} XP`;
}

function RankTierCard({
  item,
  levelNumber,
  tierState,
  totalXp,
  progressPercent,
  hasNextRank,
}: {
  item: ScholarRankItem;
  levelNumber: number;
  tierState: RankTierState;
  totalXp: number;
  progressPercent: number;
  hasNextRank: boolean;
}) {
  const Icon = ACHIEVEMENT_ICON_MAP[item.iconKey ?? 'Award'] ?? Award;
  const styles = RANK_TIER_STYLES[tierState];
  const remainingXp = Math.max(0, item.minXp - totalXp);

  return (
    <div className={`flex h-full flex-col rounded-2xl border p-4 transition ${styles.card}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${styles.icon}`}>
            <Icon size={18} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#7A6B57]">
              Cấp {levelNumber}
            </span>
            <h4 className="truncate text-sm font-extrabold text-[#2D1A10]">
              {item.label}
            </h4>
          </div>
        </div>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${styles.badge}`}>
          {RankTierBadgeText({ tierState, minXp: item.minXp })}
        </span>
      </div>

      {item.description && (
        <p className="mt-2.5 text-xs leading-relaxed text-[#7A6B57]">
          {item.description}
        </p>
      )}

      <div className="mt-auto flex items-center justify-between pt-3 text-[11px] font-semibold">
        <span className="text-[#7A6B57]">
          Mốc: <strong className="text-[#2D1A10]">{item.minXp} XP</strong>
        </span>
        {tierState === RankTierState.REACHED && (
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <CheckCircle2 size={12} /> Đã vượt qua
          </span>
        )}
        {tierState === RankTierState.CURRENT && (
          <span className="text-[#7A1F24]">
            {hasNextRank ? `Tiến độ ${progressPercent}%` : 'Cấp cao nhất'}
          </span>
        )}
        {tierState === RankTierState.LOCKED && (
          <span className="inline-flex items-center gap-1 text-stone-500">
            <Lock size={11} /> Còn {remainingXp} XP
          </span>
        )}
      </div>
    </div>
  );
}

interface ScholarRankLadderPanelProps {
  rank: GamificationRankSummary;
  ranks: ScholarRankItem[];
  xpRules: GamificationXpRuleItem[];
  totalXp: number;
}

export function ScholarRankLadderPanel({
  rank,
  ranks,
  xpRules,
  totalXp,
}: ScholarRankLadderPanelProps) {
  const orderedRanks = [...ranks].sort((a, b) => a.minXp - b.minXp);
  const totalLevels = rank.totalLevels ?? orderedRanks.length;
  const levelIndex = rank.levelIndex ?? 1;

  if (orderedRanks.length === 0 && xpRules.length === 0) {
    return null;
  }

  return (
    <section className="rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] p-5 sm:p-6 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10] flex items-center gap-2">
            <Award size={18} className="text-[#B8893F]" />
            <span>Lộ trình cấp bậc sử học</span>
            {totalLevels > 0 && (
              <span className="rounded-full bg-[#EFE3C7] px-2.5 py-0.5 text-xs font-extrabold text-[#7A1F24]">
                Cấp {levelIndex}/{totalLevels}
              </span>
            )}
          </h3>
          <p className="mt-0.5 text-xs text-[#7A6B57]">
            Tích lũy điểm kinh nghiệm (XP) từ bài học, đề luyện tập, tư liệu và thẻ ghi nhớ để thăng bậc.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AE67] bg-white px-3 py-1 text-xs font-bold text-[#7A1F24]">
          <Sparkles size={13} className="text-[#C99C48]" />
          {totalXp} XP hiện có
        </span>
      </div>

      {orderedRanks.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {orderedRanks.map((item, idx) => (
            <RankTierCard
              key={item.id ?? item.code}
              item={item}
              levelNumber={idx + 1}
              tierState={computeRankTierState(item, rank.current, totalXp)}
              totalXp={totalXp}
              progressPercent={rank.progressPercent}
              hasNextRank={Boolean(rank.next)}
            />
          ))}
        </div>
      )}

      {xpRules.length > 0 && (
        <div className="rounded-xl border border-[#E2D5B8] bg-white p-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#7A1F24]">
            Cách tích lũy điểm kinh nghiệm (XP)
          </h4>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {xpRules.map((rule) => {
              const fallbackMeta = ACTIVITY_TYPE_UI_META[rule.activityType];
              const Icon = ACHIEVEMENT_ICON_MAP[fallbackMeta?.iconKey ?? 'Sparkles'] ?? Sparkles;
              return (
                <div
                  key={rule.id ?? rule.activityType}
                  className="flex items-start gap-2.5 rounded-xl border border-[#EFE3C7] bg-[#FAF6EA]/60 p-3"
                >
                  <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#EFE3C7] text-[#7A1F24]">
                    <Icon size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#2D1A10]">
                      {rule.label || fallbackMeta?.label}
                    </div>
                    <div className="mt-0.5 text-[11px] font-extrabold text-[#B8893F]">
                      {formatXpRuleReward(rule)}
                    </div>
                    {(rule.description || fallbackMeta?.description) && (
                      <p className="mt-0.5 text-[10.5px] leading-snug text-[#7A6B57]">
                        {rule.description || fallbackMeta?.description}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
