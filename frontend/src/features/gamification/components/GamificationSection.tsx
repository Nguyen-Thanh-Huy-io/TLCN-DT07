'use client';

import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  Lock,
  Plus,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  GOAL_TARGET_UNIT,
  GoalPeriod,
  GoalStatus,
  formatGoalRemainingText,
} from '../constants/gamification.constants';
import {
  GamificationApiService,
  type AchievementProgressItem,
  type GamificationOverview,
  type LearningGoalItem,
  type RecentDayActivity,
} from '../services/gamification.service';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { ConfirmDialog } from '@/components/common/CommonUi';
import { AchievementBadgeAvatar, CircularProgressRing } from './GoalAimModal';
import { ScholarRankLadderPanel } from './ScholarRankLadderPanel';

enum AchievementFilterTab {
  ALL = 'ALL',
  UNLOCKED = 'UNLOCKED',
  LOCKED = 'LOCKED',
}

function formatShortVnDate(dateKey: string): string {
  const [, month, day] = dateKey.split('-');
  return `${day}/${month}`;
}

function ActivityWeekRow({ label, days }: { label: string; days: RecentDayActivity[] }) {
  if (days.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#7A6B57]">{label}</p>
      <div className="grid grid-cols-7 gap-2">
        {days.map((day) => {
          const active = day.count > 0;
          return (
            <div
              key={day.date}
              title={`${formatShortVnDate(day.date)}: ${day.count} hoạt động (+${day.xp} XP)`}
              className={`flex flex-col items-center rounded-xl border py-2 px-1 text-center transition ${
                active
                  ? 'border-[#C99C48] bg-gradient-to-b from-[#FFF4D8] to-[#F3DFB1] text-[#3D0A0E] shadow-2xs'
                  : day.isCurrentWeek
                    ? 'border-[#E2D5B8] bg-white text-[#7A6B57]'
                    : 'border-transparent bg-[#EFE8D5]/70 text-stone-400'
              }`}
            >
              <span className="text-[10px] font-bold">{formatShortVnDate(day.date)}</span>
              <span className="mt-1 text-xs font-extrabold">{active ? day.count : '·'}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GoalCard({
  goal,
  onDelete,
}: {
  goal: LearningGoalItem;
  onDelete: (id: string) => void;
}) {
  const percent = Math.min(
    100,
    Math.round((goal.currentValue / Math.max(1, goal.targetValue)) * 100),
  );
  const done = goal.status === GoalStatus.COMPLETED || percent >= 100;
  const periodText = goal.period === GoalPeriod.DAILY ? 'Hằng ngày' : 'Hằng tuần';

  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E2D5B8] bg-white p-4 shadow-2xs">
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <CircularProgressRing
          percent={percent}
          size={52}
          strokeColor={done ? '#16A34A' : '#B8893F'}
        >
          <span className="text-[11px] font-extrabold text-[#2D1A10]">{percent}%</span>
        </CircularProgressRing>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-[#2D1A10]">{goal.title}</span>
            <span className="rounded-full bg-[#F5EEDC] px-2 py-0.5 text-[10px] font-bold text-[#7A6B57]">
              {periodText}
            </span>
            {goal.isPrimary && (
              <span className="rounded-full bg-[#7A1F24]/10 px-2 py-0.5 text-[10px] font-bold text-[#7A1F24]">
                Cam kết chính
              </span>
            )}
            {done && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                <CheckCircle2 size={10} /> Hoàn thành
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-[#7A6B57]">
            Tiến độ: <strong className="text-[#2D1A10]">{goal.currentValue}</strong> / {goal.targetValue}{' '}
            {GOAL_TARGET_UNIT[goal.targetType]} ·{' '}
            <span className={done ? 'font-bold text-emerald-700' : 'font-bold text-[#7A1F24]'}>
              {formatGoalRemainingText(goal)}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDelete(goal.id)}
        title="Xoá mục tiêu"
        aria-label="Xoá mục tiêu"
        className="grid size-8 shrink-0 place-items-center rounded-xl text-stone-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}

function AchievementCard({ item }: { item: AchievementProgressItem }) {
  const unlocked = Boolean(item.unlockedAt);

  return (
    <div
      className={`flex h-full flex-col rounded-2xl border p-4 transition ${
        unlocked
          ? 'border-[#D4AE67] bg-gradient-to-br from-[#FFFDF7] to-[#F9EFE0] shadow-xs'
          : 'border-[#E2D5B8] bg-white/75 opacity-80'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <AchievementBadgeAvatar
          title={item.title}
          iconKey={item.iconKey}
          imageUrl={item.imageUrl}
          sizeClass="size-11"
          iconSize={20}
          dimmed={!unlocked}
          containerClass={
            unlocked
              ? 'bg-gradient-to-br from-[#C99C48] to-[#7A1F24] text-white shadow-xs'
              : 'bg-[#EFE3C7] text-[#7A6B57]'
          }
        />
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            unlocked ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-100 text-stone-500'
          }`}
        >
          {unlocked ? `+${item.xpReward} XP` : <Lock size={10} />}
        </span>
      </div>

      <h4 className="mt-3 text-sm font-bold text-[#2D1A10]">{item.title}</h4>
      <p className="mt-1 text-xs leading-relaxed text-[#7A6B57]">{item.description}</p>

      <div className="mt-auto pt-3">
        <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#7A6B57]">
          <span>
            {Math.min(item.currentValue, item.threshold)}/{item.threshold}
          </span>
          <span>{item.progressPercent}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[#EFE3C7]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              unlocked ? 'bg-emerald-600' : 'bg-[#B8893F]'
            }`}
            style={{ width: `${item.progressPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function GamificationSection({
  overview,
  onOpenGoalModal,
  onRefresh,
}: {
  overview: GamificationOverview | null;
  onOpenGoalModal: (defaultPrimary: boolean) => void;
  onRefresh: () => void;
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteGoalId, setPendingDeleteGoalId] = useState<string | null>(null);
  const [badgeFilter, setBadgeFilter] = useState<AchievementFilterTab>(AchievementFilterTab.ALL);

  const handleDeleteGoal = (id: string) => {
    if (deletingId) return;
    setPendingDeleteGoalId(id);
  };

  const confirmDeleteGoal = async () => {
    const id = pendingDeleteGoalId;
    if (!id || deletingId) return;
    setDeletingId(id);
    try {
      await GamificationApiService.deleteGoal(id);
      appToast.success('Đã xoá mục tiêu học tập');
      onRefresh();
    } catch (err) {
      appToast.error('Xoá mục tiêu thất bại', extractErrorMessage(err, 'Vui lòng thử lại sau.'));
    } finally {
      setDeletingId(null);
    }
  };

  const sortedAchievements = useMemo(() => {
    const list = overview?.achievements ?? [];
    return [...list].sort((a, b) => {
      const aUnlocked = a.unlockedAt ? 1 : 0;
      const bUnlocked = b.unlockedAt ? 1 : 0;
      if (aUnlocked !== bUnlocked) return bUnlocked - aUnlocked;
      return b.progressPercent - a.progressPercent;
    });
  }, [overview?.achievements]);

  const filteredAchievements = useMemo(() => {
    if (badgeFilter === AchievementFilterTab.UNLOCKED) {
      return sortedAchievements.filter((a) => Boolean(a.unlockedAt));
    }
    if (badgeFilter === AchievementFilterTab.LOCKED) {
      return sortedAchievements.filter((a) => !a.unlockedAt);
    }
    return sortedAchievements;
  }, [badgeFilter, sortedAchievements]);

  if (!overview) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl bg-[#EAE0CB]" />
        <div className="h-64 animate-pulse rounded-2xl bg-[#EAE0CB]" />
      </div>
    );
  }

  const allGoals = [
    ...(overview.primaryGoal ? [overview.primaryGoal] : []),
    ...overview.secondaryGoals,
  ];
  const unlockedCount = overview.achievements.filter((a) => Boolean(a.unlockedAt)).length;
  const lockedCount = overview.achievements.length - unlockedCount;
  const xpToNextRank = overview.rank.next
    ? Math.max(0, overview.rank.next.minXp - overview.stats.totalXp)
    : 0;
  const prevWeekDays = overview.recentDays.slice(0, 7);
  const currentWeekDays = overview.recentDays.slice(7, 14);

  return (
    <div className="space-y-6">
      {/* 1. Cấp bậc & Nhịp học 14 ngày gần nhất */}
      <section className="rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10] flex items-center gap-2">
              <Flame size={18} className="text-[#B8893F]" />
              Nhịp học 14 ngày gần đây
            </h3>
            <p className="mt-0.5 text-xs text-[#7A6B57]">
              Kỷ lục chuỗi dài nhất: <strong>{overview.streak.longestDayStreak} ngày</strong> · Chuỗi tuần: <strong>{overview.streak.currentWeekStreak} tuần</strong>
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#7A1F24]">
            <Award size={15} className="text-[#B8893F]" />
            <span>{overview.rank.current.label}</span>
            <span className="rounded-full bg-[#EFE3C7] px-2.5 py-1 text-[#2D1A10]">
              {overview.stats.totalXp} XP
            </span>
          </div>
        </div>

        {/* Thanh tiến độ lên cấp bậc tiếp theo */}
        <div className="rounded-xl border border-[#E2D5B8] bg-white px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#2D1A10]">
              Tiến độ danh hiệu: <strong className="text-[#7A1F24]">{overview.rank.current.label}</strong>
            </span>
            <span className="font-semibold text-[#7A6B57]">
              {overview.rank.next
                ? `Còn ${xpToNextRank} XP để lên ${overview.rank.next.label}`
                : 'Đã đạt danh hiệu cao nhất!'}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EFE6D2]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#C99C48] to-[#7A1F24] transition-all duration-500"
              style={{ width: `${overview.rank.progressPercent}%` }}
            />
          </div>
        </div>

        <div className="space-y-3">
          <ActivityWeekRow label="Tuần trước" days={prevWeekDays} />
          <ActivityWeekRow label="Tuần này" days={currentWeekDays} />
        </div>
      </section>

      <ScholarRankLadderPanel
        rank={overview.rank}
        ranks={overview.ranks ?? []}
        xpRules={overview.xpRules ?? []}
        totalXp={overview.stats.totalXp}
      />

      {/* 2. Mục tiêu học tập */}
      <section className="rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10] flex items-center gap-2">
              <Target size={18} className="text-emerald-700" />
              Mục tiêu học tập
            </h3>
            <p className="mt-0.5 text-xs text-[#7A6B57]">
              Giữ 1 cam kết nhịp học tuần chính và tối đa 3 chỉ tiêu chi tiết tự chọn.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenGoalModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7A1F24] to-[#91252B] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 cursor-pointer"
            >
              <Target size={14} /> {overview.primaryGoal ? 'Đổi cam kết tuần' : 'Đặt cam kết tuần'}
            </button>
            <button
              type="button"
              onClick={() => onOpenGoalModal(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#D4AE67] bg-white px-3.5 py-2 text-xs font-bold text-[#7A1F24] hover:bg-[#F5EEDC] cursor-pointer"
            >
              <Plus size={14} /> Thêm chỉ tiêu riêng
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {allGoals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D4AE67] bg-white/70 p-6 text-center text-xs text-[#7A6B57]">
              Bạn chưa đặt mục tiêu học tập nào. Hãy chọn nhanh gói <strong>1x / 3x / 5x ngày/tuần</strong> để giữ động lực học đều đặn!
            </div>
          ) : (
            allGoals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                onDelete={(id) => void handleDeleteGoal(id)}
              />
            ))
          )}
        </div>
      </section>

      {/* 3. Bộ sưu tập Huy hiệu */}
      <section className="rounded-2xl border border-[#E2D5B8] bg-[#FAF6EA] p-5 sm:p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-[family-name:var(--font-heading)] text-lg font-bold text-[#2D1A10] flex items-center gap-2">
              <Trophy size={18} className="text-[#C99C48]" />
              <span>Huy hiệu thành tựu</span>
              <span className="rounded-full bg-[#EFE3C7] px-2.5 py-0.5 text-xs font-extrabold text-[#7A1F24]">
                {unlockedCount}/{overview.achievements.length}
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-[#7A6B57]">
              Tự động mở khóa và cộng XP thưởng khi bạn hoàn thành các cột mốc học tập.
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-[#E2D5B8] bg-white p-1">
            {[
              { id: AchievementFilterTab.ALL, label: `Tất cả (${overview.achievements.length})` },
              { id: AchievementFilterTab.UNLOCKED, label: `Đã mở (${unlockedCount})` },
              { id: AchievementFilterTab.LOCKED, label: `Chưa mở (${lockedCount})` },
            ].map((tab) => {
              const active = badgeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBadgeFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#7A1F24] text-white shadow-2xs'
                      : 'text-[#7A6B57] hover:bg-[#F5EEDC] hover:text-[#2D1A10]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredAchievements.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#D4AE67] bg-white/70 p-6 text-center text-xs text-[#7A6B57]">
            {badgeFilter === AchievementFilterTab.UNLOCKED
              ? 'Bạn chưa mở khóa huy hiệu nào. Hãy hoàn thành bài học, làm quiz hoặc ôn thẻ để nhận huy hiệu đầu tiên!'
              : 'Tuyệt vời! Bạn đã mở khóa toàn bộ huy hiệu hiện có.'}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredAchievements.map((item) => (
              <AchievementCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteGoalId)}
        onClose={() => setPendingDeleteGoalId(null)}
        onConfirm={() => void confirmDeleteGoal()}
        title="Xoá mục tiêu học tập"
        message="Bạn có chắc muốn xoá mục tiêu học tập này không?"
        confirmLabel="Xoá mục tiêu"
        tone="danger"
      />
    </div>
  );
}
