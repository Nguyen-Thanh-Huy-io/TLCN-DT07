import {
  AchievementMetricType,
  GamificationActivityType,
  GoalPresetKey,
  GoalTargetType,
} from '@prisma/client';

export const GAMIFICATION_ROUTES = {
  ROOT: 'gamification',
  PUBLIC_XP_RULES: 'public/xp-rules',
  OVERVIEW: 'overview',
  GOALS: 'goals',
  GOAL_BY_ID: 'goals/:id',
  ARTICLE_READ_COMPLETE: 'articles/:articleId/read-complete',
  ARTICLE_READ_STATUS: 'articles/:articleId/read-status',
  ADMIN_OVERVIEW: 'admin/overview',
  ADMIN_LEARNERS: 'admin/learners',
  ADMIN_ACHIEVEMENTS: 'admin/achievements',
  ADMIN_ACHIEVEMENT_BY_ID: 'admin/achievements/:id',
  ADMIN_RANKS: 'admin/ranks',
  ADMIN_RANK_BY_ID: 'admin/ranks/:id',
  ADMIN_XP_RULES: 'admin/xp-rules',
} as const;

export enum AdminLearnerSortField {
  XP = 'XP',
  DAY_STREAK = 'DAY_STREAK',
  WEEK_STREAK = 'WEEK_STREAK',
  ACTIVITIES = 'ACTIVITIES',
}

export const ALLOWED_ACHIEVEMENT_ICONS = [
  'Sparkles',
  'Flame',
  'Award',
  'CalendarCheck',
  'BookOpen',
  'Trophy',
  'ScrollText',
  'Layers',
] as const;

export enum GamificationEventName {
  LESSON_COMPLETED = 'gamification.lesson.completed',
  QUIZ_SUBMITTED = 'gamification.quiz.submitted',
  FLASHCARD_REVIEWED = 'gamification.flashcard.reviewed',
  MINDMAP_CREATED = 'gamification.mindmap.created',
  NOTE_CREATED = 'gamification.note.created',
}

export const GAMIFICATION_LIMITS = {
  MAX_SECONDARY_ACTIVE_GOALS: 3,
  RECENT_DAYS_WINDOW: 14,
  MIN_GOAL_TARGET: 1,
  MAX_GOAL_TARGET: 200,
} as const;

export const GAMIFICATION_CONFIG_CACHE_TTL_MS = 60_000;

export const GAMIFICATION_RANK_LIMITS = {
  MIN_XP: 0,
  MAX_XP: 1_000_000,
} as const;

export const GAMIFICATION_XP_LIMITS = {
  MIN: 0,
  MAX: 1000,
} as const;

export const ACTIVITY_XP_MAP: Record<GamificationActivityType, number> = {
  [GamificationActivityType.LESSON_COMPLETED]: 25,
  [GamificationActivityType.QUIZ_SUBMITTED]: 20,
  [GamificationActivityType.ARTICLE_READ_COMPLETED]: 20,
  [GamificationActivityType.MINDMAP_CREATED]: 20,
  [GamificationActivityType.NOTE_CREATED]: 10,
  [GamificationActivityType.FLASHCARD_REVIEWED]: 5,
};

export const QUIZ_XP_BY_RESULT = {
  PASSED: ACTIVITY_XP_MAP[GamificationActivityType.QUIZ_SUBMITTED],
  FAILED: 10,
} as const;

export interface SeedXpRuleSpec {
  activityType: GamificationActivityType;
  label: string;
  description: string;
  xpAmount: number;
  failedXpAmount: number | null;
}

export const DEFAULT_XP_RULES: ReadonlyArray<SeedXpRuleSpec> = [
  {
    activityType: GamificationActivityType.LESSON_COMPLETED,
    label: 'Hoàn thành bài học',
    description: 'Cộng khi hoàn thành một bài học trong lộ trình (1 lần/bài).',
    xpAmount: ACTIVITY_XP_MAP[GamificationActivityType.LESSON_COMPLETED],
    failedXpAmount: null,
  },
  {
    activityType: GamificationActivityType.QUIZ_SUBMITTED,
    label: 'Nộp bài kiểm tra Quiz',
    description: 'Phân biệt điểm thưởng khi đạt chuẩn và chưa đạt chuẩn.',
    xpAmount: ACTIVITY_XP_MAP[GamificationActivityType.QUIZ_SUBMITTED],
    failedXpAmount: QUIZ_XP_BY_RESULT.FAILED,
  },
  {
    activityType: GamificationActivityType.ARTICLE_READ_COMPLETED,
    label: 'Đọc xong bài viết tư liệu',
    description:
      'Cộng khi đánh dấu hoàn tất đọc một bài viết lịch sử (1 lần/bài).',
    xpAmount: ACTIVITY_XP_MAP[GamificationActivityType.ARTICLE_READ_COMPLETED],
    failedXpAmount: null,
  },
  {
    activityType: GamificationActivityType.MINDMAP_CREATED,
    label: 'Tạo sơ đồ tư duy',
    description: 'Cộng khi tạo mới một sơ đồ tư duy lịch sử.',
    xpAmount: ACTIVITY_XP_MAP[GamificationActivityType.MINDMAP_CREATED],
    failedXpAmount: null,
  },
  {
    activityType: GamificationActivityType.NOTE_CREATED,
    label: 'Tạo ghi chú học tập',
    description: 'Cộng khi lưu một ghi chú cá nhân trong lúc học.',
    xpAmount: ACTIVITY_XP_MAP[GamificationActivityType.NOTE_CREATED],
    failedXpAmount: null,
  },
  {
    activityType: GamificationActivityType.FLASHCARD_REVIEWED,
    label: 'Ôn tập thẻ Flashcard',
    description: 'Cộng khi ôn một thẻ Flashcard (tối đa 1 lần/thẻ/ngày).',
    xpAmount: ACTIVITY_XP_MAP[GamificationActivityType.FLASHCARD_REVIEWED],
    failedXpAmount: null,
  },
];

export interface ScholarRankSpec {
  id?: string;
  code: string;
  label: string;
  minXp: number;
  description?: string | null;
  iconKey?: string;
}

export const SCHOLAR_RANKS: ReadonlyArray<ScholarRankSpec> = [
  {
    code: 'SEEDLING',
    label: 'Mầm sử học',
    minXp: 0,
    description:
      'Bước khởi đầu trên hành trình khám phá lịch sử Việt Nam và thế giới.',
    iconKey: 'Sparkles',
  },
  {
    code: 'SEEKER',
    label: 'Người tầm sử',
    minXp: 100,
    description:
      'Bắt đầu chủ động tìm đọc tư liệu và duy trì nhịp học đều đặn.',
    iconKey: 'BookOpen',
  },
  {
    code: 'SCHOLAR',
    label: 'Học giả',
    minXp: 300,
    description:
      'Nắm vững nhiều mốc thời gian, nhân vật và sự kiện lịch sử cốt lõi.',
    iconKey: 'ScrollText',
  },
  {
    code: 'HISTORIAN',
    label: 'Sử gia trẻ',
    minXp: 700,
    description:
      'Có tư duy hệ thống sâu sắc và bền bỉ qua nhiều bài học, đề luyện tập.',
    iconKey: 'Flame',
  },
  {
    code: 'CHANCELLOR',
    label: 'Học sĩ Quốc Tử Giám',
    minXp: 1500,
    description:
      'Vững vàng tri thức sử học, đạt thành tích xuất sắc trên HISGO.',
    iconKey: 'Award',
  },
  {
    code: 'GRAND_HISTORIAN',
    label: 'Đại Sử Gia',
    minXp: 3000,
    description: 'Danh hiệu cao quý nhất dành cho người thông tuệ lịch sử.',
    iconKey: 'Trophy',
  },
];

export const PRESET_WEEKLY_STUDY_DAYS: Partial<
  Record<GoalPresetKey, { days: number; title: string }>
> = {
  [GoalPresetKey.PRESET_1X]: {
    days: 1,
    title: 'Khởi động nhẹ nhàng · 1 ngày/tuần',
  },
  [GoalPresetKey.PRESET_3X]: {
    days: 3,
    title: 'Duy trì thói quen · 3 ngày/tuần',
  },
  [GoalPresetKey.PRESET_5X]: {
    days: 5,
    title: 'Bứt phá sử học · 5 ngày/tuần',
  },
};

export const DEFAULT_GOAL_TITLES: Record<GoalTargetType, string> = {
  [GoalTargetType.STUDY_DAYS]: 'Ngày có học tập',
  [GoalTargetType.COMPLETE_LESSONS]: 'Hoàn thành bài học',
  [GoalTargetType.PASS_QUIZZES]: 'Vượt qua bài Quiz',
  [GoalTargetType.REVIEW_FLASHCARDS]: 'Ôn tập thẻ Flashcard',
  [GoalTargetType.READ_ARTICLES]: 'Đọc bài viết lịch sử',
  [GoalTargetType.ANY_ACTIVITIES]: 'Hoạt động học tập',
};

export interface SeedAchievementSpec {
  code: string;
  title: string;
  description: string;
  iconKey: string;
  metricType: AchievementMetricType;
  threshold: number;
  xpReward: number;
  sortOrder: number;
}

export const DEFAULT_ACHIEVEMENTS: ReadonlyArray<SeedAchievementSpec> = [
  {
    code: 'FIRST_STEP',
    title: 'Khởi hành sử học',
    description: 'Hoàn thành hoạt động học tập đầu tiên trên HISGO.',
    iconKey: 'Sparkles',
    metricType: AchievementMetricType.TOTAL_ACTIVITIES,
    threshold: 1,
    xpReward: 20,
    sortOrder: 1,
  },
  {
    code: 'STREAK_3',
    title: 'Giữ lửa 3 ngày',
    description: 'Học lịch sử đều đặn 3 ngày liên tiếp.',
    iconKey: 'Flame',
    metricType: AchievementMetricType.CURRENT_DAY_STREAK,
    threshold: 3,
    xpReward: 30,
    sortOrder: 2,
  },
  {
    code: 'STREAK_7',
    title: 'Bền bỉ 7 ngày',
    description: 'Duy trì chuỗi học tập 7 ngày liên tiếp không ngắt quãng.',
    iconKey: 'Award',
    metricType: AchievementMetricType.CURRENT_DAY_STREAK,
    threshold: 7,
    xpReward: 60,
    sortOrder: 3,
  },
  {
    code: 'WEEK_WARRIOR',
    title: 'Nhịp tuần vàng',
    description: 'Giữ thói quen học ít nhất 2 tuần liên tiếp.',
    iconKey: 'CalendarCheck',
    metricType: AchievementMetricType.CURRENT_WEEK_STREAK,
    threshold: 2,
    xpReward: 50,
    sortOrder: 4,
  },
  {
    code: 'LESSON_SCHOLAR',
    title: 'Học giả chuyên cần',
    description: 'Hoàn thành 5 bài học trong chương trình sử học.',
    iconKey: 'BookOpen',
    metricType: AchievementMetricType.COMPLETED_LESSONS,
    threshold: 5,
    xpReward: 50,
    sortOrder: 5,
  },
  {
    code: 'QUIZ_MASTER',
    title: 'Chiến thần Luyện tập',
    description: 'Vượt qua 5 đề Quiz đạt điểm chuẩn.',
    iconKey: 'Trophy',
    metricType: AchievementMetricType.PASSED_QUIZZES,
    threshold: 5,
    xpReward: 50,
    sortOrder: 6,
  },
  {
    code: 'ARTICLE_READER',
    title: 'Độc giả sử liệu',
    description: 'Đọc hoàn tất 5 bài viết tư liệu lịch sử.',
    iconKey: 'ScrollText',
    metricType: AchievementMetricType.READ_ARTICLES,
    threshold: 5,
    xpReward: 40,
    sortOrder: 7,
  },
  {
    code: 'MEMORY_KEEPER',
    title: 'Trí nhớ vàng',
    description: 'Ôn tập 20 lượt thẻ ghi nhớ Flashcard.',
    iconKey: 'Layers',
    metricType: AchievementMetricType.REVIEWED_FLASHCARDS,
    threshold: 20,
    xpReward: 40,
    sortOrder: 8,
  },
  {
    code: 'MINDMAP_FIRST',
    title: 'Kiến trúc sư Tư duy',
    description: 'Tạo sơ đồ tư duy lịch sử đầu tiên trên HISGO.',
    iconKey: 'Layers',
    metricType: AchievementMetricType.CREATED_MINDMAPS,
    threshold: 1,
    xpReward: 30,
    sortOrder: 9,
  },
  {
    code: 'MINDMAP_BUILDER',
    title: 'Bản đồ Tri thức',
    description: 'Xây dựng thành công 5 sơ đồ tư duy hệ thống hóa kiến thức.',
    iconKey: 'Layers',
    metricType: AchievementMetricType.CREATED_MINDMAPS,
    threshold: 5,
    xpReward: 60,
    sortOrder: 10,
  },
  {
    code: 'MINDMAP_MASTER',
    title: 'Bậc thầy Hệ thống hóa',
    description: 'Sở hữu 12 sơ đồ tư duy kết nối các thời kỳ lịch sử.',
    iconKey: 'Award',
    metricType: AchievementMetricType.CREATED_MINDMAPS,
    threshold: 12,
    xpReward: 120,
    sortOrder: 11,
  },
  {
    code: 'STREAK_14',
    title: 'Ngọn lửa 14 ngày',
    description: 'Duy trì chuỗi học lịch sử 14 ngày liên tiếp.',
    iconKey: 'Flame',
    metricType: AchievementMetricType.CURRENT_DAY_STREAK,
    threshold: 14,
    xpReward: 100,
    sortOrder: 12,
  },
  {
    code: 'STREAK_30',
    title: 'Kỷ luật Sử gia 30 ngày',
    description: 'Học tập bền bỉ 30 ngày liên tiếp không gián đoạn.',
    iconKey: 'Trophy',
    metricType: AchievementMetricType.CURRENT_DAY_STREAK,
    threshold: 30,
    xpReward: 200,
    sortOrder: 13,
  },
  {
    code: 'WEEK_MONTH',
    title: 'Trọn tháng Bền bỉ',
    description: 'Giữ vững nhịp học đều đặn 4 tuần liên tiếp.',
    iconKey: 'CalendarCheck',
    metricType: AchievementMetricType.CURRENT_WEEK_STREAK,
    threshold: 4,
    xpReward: 100,
    sortOrder: 14,
  },
  {
    code: 'LESSON_ADEPT',
    title: 'Thông suốt Chương trình',
    description: 'Hoàn thành 15 bài học trong chương trình sử học.',
    iconKey: 'BookOpen',
    metricType: AchievementMetricType.COMPLETED_LESSONS,
    threshold: 15,
    xpReward: 100,
    sortOrder: 15,
  },
  {
    code: 'LESSON_GRAND',
    title: 'Tinh thông Sử học',
    description: 'Hoàn thành 30 bài học nền tảng và chuyên sâu.',
    iconKey: 'Award',
    metricType: AchievementMetricType.COMPLETED_LESSONS,
    threshold: 30,
    xpReward: 180,
    sortOrder: 16,
  },
  {
    code: 'QUIZ_VETERAN',
    title: 'Bách chiến Trắc nghiệm',
    description: 'Vượt qua 12 đề Quiz đạt điểm chuẩn trở lên.',
    iconKey: 'Trophy',
    metricType: AchievementMetricType.PASSED_QUIZZES,
    threshold: 12,
    xpReward: 100,
    sortOrder: 17,
  },
  {
    code: 'QUIZ_LEGEND',
    title: 'Bảng vàng Khảo thí',
    description: 'Vượt qua 25 đề Quiz trong hành trình ôn luyện.',
    iconKey: 'Trophy',
    metricType: AchievementMetricType.PASSED_QUIZZES,
    threshold: 25,
    xpReward: 180,
    sortOrder: 18,
  },
  {
    code: 'ARTICLE_ARCHIVE',
    title: 'Kho tàng Sử liệu',
    description: 'Đọc hoàn tất 20 bài viết tư liệu lịch sử trên HISGO.',
    iconKey: 'ScrollText',
    metricType: AchievementMetricType.READ_ARTICLES,
    threshold: 20,
    xpReward: 90,
    sortOrder: 19,
  },
  {
    code: 'MEMORY_MASTER',
    title: 'Siêu trí nhớ SM-2',
    description: 'Ôn tập 100 lượt thẻ ghi nhớ Flashcard bằng phương pháp SM-2.',
    iconKey: 'Sparkles',
    metricType: AchievementMetricType.REVIEWED_FLASHCARDS,
    threshold: 100,
    xpReward: 110,
    sortOrder: 20,
  },
];

export const GAMIFICATION_MESSAGES = {
  GOAL_NOT_FOUND: 'Không tìm thấy mục tiêu học tập.',
  TOO_MANY_SECONDARY_GOALS: `Chỉ hỗ trợ tối đa ${GAMIFICATION_LIMITS.MAX_SECONDARY_ACTIVE_GOALS} mục tiêu phụ cùng lúc.`,
  ARTICLE_NOT_FOUND: 'Không tìm thấy bài viết đã xuất bản.',
  ACHIEVEMENT_NOT_FOUND: 'Không tìm thấy huy hiệu thành tựu.',
  ACHIEVEMENT_CODE_EXISTS: 'Mã huy hiệu này đã tồn tại trong hệ thống.',
  ACHIEVEMENT_LOCKED_FOR_DELETE: (count: number) =>
    `Đã có ${count} học viên đạt huy hiệu này nên không thể xoá. Hãy chuyển sang Tắt hiển thị để bảo toàn lịch sử.`,
  RANK_NOT_FOUND: 'Không tìm thấy cấp bậc sử học.',
  RANK_CODE_EXISTS: 'Mã cấp bậc này đã tồn tại trong hệ thống.',
  RANK_MIN_XP_EXISTS:
    'Mốc XP tối thiểu này đã được sử dụng cho một cấp bậc khác.',
  BASE_RANK_PROTECTED:
    'Không thể xoá cấp bậc khởi đầu (0 XP). Hãy chỉnh sửa tên hoặc mô tả thay vì xoá.',
  BASE_RANK_REQUIRED:
    'Hệ thống phải luôn có một cấp bậc khởi đầu đang bật tại mốc 0 XP.',
  XP_RULE_NOT_FOUND: 'Không tìm thấy quy tắc điểm thưởng XP.',
} as const;

export const GAMIFICATION_NOTIFICATION_ROUTES = {
  GOALS_TAB: '/tai-khoan?tab=muc-tieu',
} as const;
