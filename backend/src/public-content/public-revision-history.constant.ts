export enum PublicRevisionAction {
  INITIAL_PUBLISH = 'INITIAL_PUBLISH',
  UPDATED = 'UPDATED',
}

export const PUBLIC_REVISION_LIMITS = {
  MAX_SNAPSHOTS: 30,
} as const;

export const PUBLIC_REVISION_MESSAGES = {
  ARTICLE_NOT_FOUND: (slug: string) => `Không tìm thấy bài viết "${slug}"`,
  LESSON_NOT_FOUND: (slug: string) => `Không tìm thấy bài học "${slug}"`,
} as const;
