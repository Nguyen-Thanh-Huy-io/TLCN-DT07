import {
  Award,
  BookOpen,
  CalendarCheck,
  Flame,
  Layers,
  ScrollText,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

export const ACHIEVEMENT_ICON_MAP: Record<string, LucideIcon> = {
  Sparkles,
  Flame,
  Award,
  CalendarCheck,
  BookOpen,
  Trophy,
  ScrollText,
  Layers,
};

export const ACHIEVEMENT_ICON_OPTIONS = [
  { key: 'Sparkles', label: 'Tia sáng' },
  { key: 'Flame', label: 'Ngọn lửa' },
  { key: 'Award', label: 'Huy chương' },
  { key: 'CalendarCheck', label: 'Đều đặn' },
  { key: 'BookOpen', label: 'Sách sử' },
  { key: 'Trophy', label: 'Cúp vàng' },
  { key: 'ScrollText', label: 'Sử liệu' },
  { key: 'Layers', label: 'Thẻ ghi nhớ' },
] as const;

export enum AchievementMetricType {
  TOTAL_ACTIVITIES = 'TOTAL_ACTIVITIES',
  CURRENT_DAY_STREAK = 'CURRENT_DAY_STREAK',
  CURRENT_WEEK_STREAK = 'CURRENT_WEEK_STREAK',
  COMPLETED_LESSONS = 'COMPLETED_LESSONS',
  PASSED_QUIZZES = 'PASSED_QUIZZES',
  READ_ARTICLES = 'READ_ARTICLES',
  REVIEWED_FLASHCARDS = 'REVIEWED_FLASHCARDS',
  CREATED_MINDMAPS = 'CREATED_MINDMAPS',
}

export enum AdminLearnerSortField {
  XP = 'XP',
  DAY_STREAK = 'DAY_STREAK',
  WEEK_STREAK = 'WEEK_STREAK',
  ACTIVITIES = 'ACTIVITIES',
}

export enum CmsGamificationTab {
  ACHIEVEMENTS = 'ACHIEVEMENTS',
  RANKS_AND_XP = 'RANKS_AND_XP',
  LEARNERS = 'LEARNERS',
}

export enum GamificationActivityType {
  LESSON_COMPLETED = 'LESSON_COMPLETED',
  QUIZ_SUBMITTED = 'QUIZ_SUBMITTED',
  FLASHCARD_REVIEWED = 'FLASHCARD_REVIEWED',
  ARTICLE_READ_COMPLETED = 'ARTICLE_READ_COMPLETED',
  MINDMAP_CREATED = 'MINDMAP_CREATED',
  NOTE_CREATED = 'NOTE_CREATED',
}

export enum RankTierState {
  REACHED = 'REACHED',
  CURRENT = 'CURRENT',
  LOCKED = 'LOCKED',
}

export const GAMIFICATION_ADMIN_API = {
  OVERVIEW: '/gamification/admin/overview',
  LEARNERS: '/gamification/admin/learners',
  ACHIEVEMENTS: '/gamification/admin/achievements',
  ACHIEVEMENT_BY_ID: (id: string) => `/gamification/admin/achievements/${id}`,
  RANKS: '/gamification/admin/ranks',
  RANK_BY_ID: (id: string) => `/gamification/admin/ranks/${id}`,
  XP_RULES: '/gamification/admin/xp-rules',
} as const;

export const ACTIVITY_TYPE_UI_META: Record<
  GamificationActivityType,
  { label: string; description: string; iconKey: string }
> = {
  [GamificationActivityType.LESSON_COMPLETED]: {
    label: 'Hoàn thành bài học',
    description: 'Cộng 1 lần cho mỗi bài học hoàn tất trong lộ trình.',
    iconKey: 'BookOpen',
  },
  [GamificationActivityType.QUIZ_SUBMITTED]: {
    label: 'Nộp bài kiểm tra Quiz',
    description: 'Có thể thiết lập điểm riêng cho bài đạt và bài chưa đạt.',
    iconKey: 'Trophy',
  },
  [GamificationActivityType.ARTICLE_READ_COMPLETED]: {
    label: 'Đọc xong bài viết tư liệu',
    description: 'Cộng 1 lần khi đánh dấu hoàn tất đọc bài viết lịch sử.',
    iconKey: 'ScrollText',
  },
  [GamificationActivityType.MINDMAP_CREATED]: {
    label: 'Tạo sơ đồ tư duy',
    description: 'Cộng khi tạo mới một sơ đồ tư duy lịch sử.',
    iconKey: 'Sparkles',
  },
  [GamificationActivityType.NOTE_CREATED]: {
    label: 'Tạo ghi chú học tập',
    description: 'Cộng khi lưu ghi chú cá nhân trong quá trình học.',
    iconKey: 'Flame',
  },
  [GamificationActivityType.FLASHCARD_REVIEWED]: {
    label: 'Ôn tập thẻ Flashcard',
    description: 'Cộng tối đa 1 lần cho mỗi thẻ trong cùng một ngày.',
    iconKey: 'Layers',
  },
};

export const METRIC_TYPE_META: Record<
  AchievementMetricType,
  { label: string; unit: string }
> = {
  [AchievementMetricType.TOTAL_ACTIVITIES]: { label: 'Tổng hoạt động học tập', unit: 'hoạt động' },
  [AchievementMetricType.CURRENT_DAY_STREAK]: { label: 'Chuỗi ngày học liên tiếp', unit: 'ngày' },
  [AchievementMetricType.CURRENT_WEEK_STREAK]: { label: 'Chuỗi tuần năng nổ', unit: 'tuần' },
  [AchievementMetricType.COMPLETED_LESSONS]: { label: 'Bài học đã hoàn thành', unit: 'bài học' },
  [AchievementMetricType.PASSED_QUIZZES]: { label: 'Đề Quiz vượt qua đạt chuẩn', unit: 'đề' },
  [AchievementMetricType.READ_ARTICLES]: { label: 'Bài viết đã đọc hoàn tất', unit: 'bài viết' },
  [AchievementMetricType.REVIEWED_FLASHCARDS]: { label: 'Lượt ôn thẻ Flashcard', unit: 'lượt' },
  [AchievementMetricType.CREATED_MINDMAPS]: { label: 'Sơ đồ tư duy đã tạo', unit: 'sơ đồ' },
};

export const LEARNER_SORT_OPTIONS: ReadonlyArray<{
  value: AdminLearnerSortField;
  label: string;
}> = [
  { value: AdminLearnerSortField.XP, label: 'XP cao nhất' },
  { value: AdminLearnerSortField.DAY_STREAK, label: 'Chuỗi ngày cao nhất' },
  { value: AdminLearnerSortField.WEEK_STREAK, label: 'Chuỗi tuần cao nhất' },
  { value: AdminLearnerSortField.ACTIVITIES, label: 'Tổng hoạt động' },
];

export enum GoalPresetKey {
  PRESET_1X = 'PRESET_1X',
  PRESET_3X = 'PRESET_3X',
  PRESET_5X = 'PRESET_5X',
  CUSTOM = 'CUSTOM',
}

export enum GoalTargetType {
  STUDY_DAYS = 'STUDY_DAYS',
  COMPLETE_LESSONS = 'COMPLETE_LESSONS',
  PASS_QUIZZES = 'PASS_QUIZZES',
  REVIEW_FLASHCARDS = 'REVIEW_FLASHCARDS',
  READ_ARTICLES = 'READ_ARTICLES',
  ANY_ACTIVITIES = 'ANY_ACTIVITIES',
}

export enum GoalPeriod {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
}

export enum GoalStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  EXPIRED = 'EXPIRED',
  ARCHIVED = 'ARCHIVED',
}

export const GAMIFICATION_API = {
  PUBLIC_XP_RULES: '/gamification/public/xp-rules',
  OVERVIEW: '/gamification/overview',
  GOALS: '/gamification/goals',
  GOAL_BY_ID: (id: string) => `/gamification/goals/${id}`,
  ARTICLE_READ_COMPLETE: (articleId: string) =>
    `/gamification/articles/${articleId}/read-complete`,
  ARTICLE_READ_STATUS: (articleId: string) =>
    `/gamification/articles/${articleId}/read-status`,
} as const;

export const GAMIFICATION_CHANGE_EVENT = 'hisgo:gamification-change';

export interface GoalPresetUiMeta {
  key: GoalPresetKey;
  badgeText: string;
  title: string;
  subtitle: string;
  badgeBgClass: string;
  badgeTextClass: string;
  daysPerWeek?: number;
}

export const GOAL_PRESET_CARDS: ReadonlyArray<GoalPresetUiMeta> = [
  {
    key: GoalPresetKey.PRESET_1X,
    badgeText: '1x',
    title: 'Khởi động nhẹ nhàng',
    subtitle: '1 ngày học / tuần',
    badgeBgClass: 'bg-violet-100 border-violet-200',
    badgeTextClass: 'text-violet-700',
    daysPerWeek: 1,
  },
  {
    key: GoalPresetKey.PRESET_3X,
    badgeText: '3x',
    title: 'Duy trì thói quen',
    subtitle: '3 ngày học / tuần',
    badgeBgClass: 'bg-amber-100 border-amber-200',
    badgeTextClass: 'text-amber-700',
    daysPerWeek: 3,
  },
  {
    key: GoalPresetKey.PRESET_5X,
    badgeText: '5x',
    title: 'Bứt phá sử học',
    subtitle: '5 ngày học / tuần',
    badgeBgClass: 'bg-emerald-100 border-emerald-200',
    badgeTextClass: 'text-emerald-700',
    daysPerWeek: 5,
  },
  {
    key: GoalPresetKey.CUSTOM,
    badgeText: '✎',
    title: 'Tự chọn mục tiêu',
    subtitle: 'Đặt chỉ tiêu bài học, quiz hoặc flashcard riêng',
    badgeBgClass: 'bg-rose-100 border-rose-200',
    badgeTextClass: 'text-rose-700',
  },
];

export const GOAL_TARGET_OPTIONS: ReadonlyArray<{
  value: GoalTargetType;
  label: string;
  unitLabel: string;
}> = [
  { value: GoalTargetType.STUDY_DAYS, label: 'Số ngày có học tập', unitLabel: 'ngày' },
  { value: GoalTargetType.COMPLETE_LESSONS, label: 'Hoàn thành bài học', unitLabel: 'bài học' },
  { value: GoalTargetType.PASS_QUIZZES, label: 'Vượt qua đề Quiz', unitLabel: 'đề đạt' },
  { value: GoalTargetType.READ_ARTICLES, label: 'Đọc xong bài viết', unitLabel: 'bài viết' },
  { value: GoalTargetType.REVIEW_FLASHCARDS, label: 'Ôn tập thẻ Flashcard', unitLabel: 'lượt thẻ' },
  { value: GoalTargetType.ANY_ACTIVITIES, label: 'Tổng hoạt động học tập', unitLabel: 'hoạt động' },
];

export const GOAL_PERIOD_OPTIONS: ReadonlyArray<{
  value: GoalPeriod;
  label: string;
  hint: string;
}> = [
  { value: GoalPeriod.WEEKLY, label: 'Hằng tuần', hint: 'Từ Thứ 2 đến Chủ nhật' },
  { value: GoalPeriod.DAILY, label: 'Hằng ngày', hint: 'Tính theo từng ngày' },
];

export const GOAL_TARGET_UNIT: Record<GoalTargetType, string> = Object.fromEntries(
  GOAL_TARGET_OPTIONS.map((o) => [o.value, o.unitLabel]),
) as Record<GoalTargetType, string>;

export function formatGoalRemainingText(goal: {
  period: GoalPeriod;
  targetType: GoalTargetType;
  currentValue: number;
  targetValue: number;
  status: GoalStatus;
}): string {
  const isDone = goal.status === GoalStatus.COMPLETED || goal.currentValue >= goal.targetValue;
  if (isDone) {
    return goal.period === GoalPeriod.DAILY ? 'Hoàn thành hôm nay!' : 'Đã đạt mục tiêu tuần này!';
  }
  const remaining = Math.max(0, goal.targetValue - goal.currentValue);
  const unit = GOAL_TARGET_UNIT[goal.targetType];
  return goal.period === GoalPeriod.DAILY
    ? `Hôm nay còn ${remaining} ${unit}`
    : `Tuần này còn ${remaining} ${unit}`;
}
