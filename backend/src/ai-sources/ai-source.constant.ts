export enum AiSourceKind {
  ARTICLE = 'ARTICLE',
  LESSON = 'LESSON',
  NOTE = 'NOTE',
  WRONG_QUIZ = 'WRONG_QUIZ',
}

export const AI_SOURCE_ROUTES = {
  ROOT: 'ai-sources',
  CATALOG: 'catalog',
} as const;

export const AI_SOURCE_LIMITS = {
  MAX_ARTICLES: 10,
  MAX_LESSONS: 5,
  MAX_NOTES: 20,
  MAX_WRONG_QUIZZES: 20,
  DEFAULT_CATALOG_LIMIT: 20,
  MAX_CATALOG_LIMIT: 40,
  ARTICLE_EXCERPT_CHARS: 2400,
  LESSON_EXCERPT_CHARS: 2600,
} as const;

export const AI_SOURCE_MESSAGES = {
  UNSUPPORTED_KIND: 'Loại nguồn tài liệu AI không được hỗ trợ.',
} as const;

export interface AiSourceCatalogItem {
  id: string;
  kind: AiSourceKind;
  title: string;
  subtitle?: string;
  badge?: string;
  slug?: string;
  isSaved?: boolean;
  meta?: Record<string, string | number | boolean | null>;
}

export interface AiSourceCitation {
  id: string;
  kind: AiSourceKind;
  title: string;
  slug?: string;
}

export interface AiProvenanceSummary {
  sources: AiSourceCitation[];
  usedRag: boolean;
  usedGoogleSearch: boolean;
  strictSourceMode: boolean;
}

export interface ResolvedSourceArticle {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  dateText: string | null;
  coverImageUrl: string | null;
  contentBlocks: unknown;
}

export interface ResolvedSourceLesson {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  content: unknown;
}

export interface ResolvedSourceNote {
  id: string;
  kind: string;
  title: string | null;
  content: string;
  highlightText: string | null;
}

export interface ResolvedSourceWrongQuiz {
  id: string;
  type: string;
  prompt: string;
  explanation: string | null;
  data: unknown;
}

export interface ResolveAiSourcesInput {
  articleIds?: string[];
  lessonIds?: string[];
  noteIds?: string[];
  wrongQuestionIds?: string[];
  includeNotes?: boolean;
  includeWrongQuizzes?: boolean;
  maxNotes?: number;
  maxWrongQuizzes?: number;
  keywordHint?: string;
  allowKeywordArticleFallback?: boolean;
  keywordArticleLimit?: number;
  useRagExpansion?: boolean;
  includeLessonDetails?: boolean;
}

export interface ResolvedAiSources {
  articles: ResolvedSourceArticle[];
  lessons: ResolvedSourceLesson[];
  notes: ResolvedSourceNote[];
  wrongQuestions: ResolvedSourceWrongQuiz[];
  citations: AiSourceCitation[];
  hasExplicitSources: boolean;
  strictSourceMode: boolean;
}
