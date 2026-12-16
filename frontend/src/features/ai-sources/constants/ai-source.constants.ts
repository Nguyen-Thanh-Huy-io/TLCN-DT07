export enum AiSourceKind {
  ARTICLE = 'ARTICLE',
  LESSON = 'LESSON',
  NOTE = 'NOTE',
  WRONG_QUIZ = 'WRONG_QUIZ',
}

export enum FlashcardSaveTargetMode {
  NEW_DECK = 'NEW_DECK',
  EXISTING_DECK = 'EXISTING_DECK',
}

export enum MindmapApplyMode {
  EXPAND_NODE = 'EXPAND_NODE',
  REPLACE_CANVAS = 'REPLACE_CANVAS',
}

export const AI_SOURCE_API = {
  CATALOG: '/ai-sources/catalog',
} as const;

export const AI_SOURCE_LIMITS = {
  MAX_ARTICLES: 10,
  MAX_LESSONS: 5,
  MAX_NOTES: 20,
  MAX_WRONG_QUIZZES: 20,
  CATALOG_FETCH_LIMIT: 24,
  SEARCH_DEBOUNCE_MS: 250,
} as const;

export const AI_SOURCE_KIND_META: Record<
  AiSourceKind,
  {
    label: string;
    shortLabel: string;
    emptyText: string;
    supportsSavedFilter: boolean;
    maxCount: number;
  }
> = {
  [AiSourceKind.ARTICLE]: {
    label: 'Bài viết HISGO',
    shortLabel: 'Bài viết',
    emptyText: 'Không tìm thấy bài viết phù hợp. Thử từ khóa khác hoặc bỏ lọc Đã ghim.',
    supportsSavedFilter: true,
    maxCount: AI_SOURCE_LIMITS.MAX_ARTICLES,
  },
  [AiSourceKind.LESSON]: {
    label: 'Bài học',
    shortLabel: 'Bài học',
    emptyText: 'Không tìm thấy bài học phù hợp.',
    supportsSavedFilter: true,
    maxCount: AI_SOURCE_LIMITS.MAX_LESSONS,
  },
  [AiSourceKind.NOTE]: {
    label: 'Ghi chú cá nhân',
    shortLabel: 'Ghi chú',
    emptyText: 'Bạn chưa có ghi chú hoặc đánh dấu nào khớp từ khóa.',
    supportsSavedFilter: false,
    maxCount: AI_SOURCE_LIMITS.MAX_NOTES,
  },
  [AiSourceKind.WRONG_QUIZ]: {
    label: 'Câu Quiz sai',
    shortLabel: 'Câu sai',
    emptyText: 'Chưa có câu hỏi làm sai nào cần ôn lại.',
    supportsSavedFilter: false,
    maxCount: AI_SOURCE_LIMITS.MAX_WRONG_QUIZZES,
  },
};
