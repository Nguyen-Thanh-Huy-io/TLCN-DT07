/**
 * Kiểu dữ liệu dùng chung và bảng route công khai cho nhóm public-content service.
 */

import { SearchResultFilter } from '@/constants/enums';
import type {
  RevisionChange,
  RevisionLabels,
} from '@/services/entities/content-revision.service';

export interface CategoryHierarchyNode {
  id: string;
  slug: string;
  name: string;
  parentId?: string | null;
}

export interface EventCategoryItem extends CategoryHierarchyNode {
  parentId: string | null;
  description?: string | null;
  icon?: string | null;
  displayOrder?: number;
  parentSlug?: string | null;
  parentName?: string | null;
}

export interface EventCategoryRef {
  category?: string | null;
  categoryIds?: string[] | null;
}

export const PUBLIC_ROUTES = {
  ARTICLES: '/bai-viet',
  ARTICLE: (slug: string) => `/bai-viet/${slug}`,
  CATEGORY: (slug: string) => `/bai-viet?chuyen-muc=${encodeURIComponent(slug)}`,
  TIMELINES: '/dong-thoi-gian',
  HISTORICAL_MAP: '/ban-do-lich-su',
  /** Mỗi dòng thời gian hiển thị như 1 "thời kỳ" ở /giai-doan/[slug]. */
  TIMELINE: (slug: string) => `/giai-doan/${slug}`,
  LESSON: (slug: string) => `/bai-hoc/${slug}`,
  COMMUNITY: '/cong-dong',
  COMMUNITY_MEMBER: (username: string) => `/cong-dong/thanh-vien/${encodeURIComponent(username)}`,
  CONCEPT_CANVAS: '/kham-pha-khai-niem',
  CONCEPT_CANVAS_EXPLORE: (q: string, articleSlug?: string) => {
    const qs = new URLSearchParams({ q });
    if (articleSlug) qs.set('articleSlug', articleSlug);
    return `/kham-pha-khai-niem?${qs.toString()}`;
  },
  SEARCH: '/tim-kiem',
  SEARCH_QUERY: (
    q?: string,
    filter?: SearchResultFilter | string,
  ) => {
    const qs = new URLSearchParams();
    const trimmed = q?.trim();
    if (trimmed) qs.set('q', trimmed);
    if (filter && filter !== SearchResultFilter.ALL) qs.set('loai', filter);
    const query = qs.toString();
    return query ? `/tim-kiem?${query}` : '/tim-kiem';
  },
} as const;

export interface PublicTag {
  id: string;
  name: string;
  colorHex: string | null;
}

interface PublicCategoryRef {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  parentId?: string | null;
}

/**
 * Hồ sơ mô tả TÙY CHỌN (Article.metadata) — dữ liệu lịch sử lưu trong JSONB.
 */
export interface ArticleMetadata {
  aliases?: string[];
  sources?: string[];
}

export interface PublicArticleSummary {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  coverImageUrl: string | null;
  dateText: string | null;
  startYear: number | null;
  endYear: number | null;
  dateLabel: string | null;
  isFeatured: boolean;
  metadata: ArticleMetadata | null;
  topicId: string | null;
  category: PublicCategoryRef | null;
  tags: PublicTag[];
}

interface PublicArticleNeighbour {
  slug: string;
  title: string;
  dateLabel: string | null;
}

export interface PublicAuthorInfo {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio?: string | null;
  role?: string | null;
}

export enum PublicRevisionContentKind {
  ARTICLE = 'articles',
  LESSON = 'lessons',
}

export enum PublicRevisionAction {
  INITIAL_PUBLISH = 'INITIAL_PUBLISH',
  UPDATED = 'UPDATED',
}

export interface PublicRevisionHistoryEntry {
  version: number;
  action: PublicRevisionAction;
  date: string;
  changedFields: string[];
  editor: PublicAuthorInfo | null;
  isCurrent: boolean;
}

export interface PublicRevisionHistoryResponse {
  contentType: string;
  slug: string;
  title: string;
  liveVersion: number;
  publishedAt: string;
  updatedAt: string;
  entries: PublicRevisionHistoryEntry[];
}

export interface PublicRevisionDocumentSnapshot {
  title: string;
  summary: string | null;
  dateText: string | null;
  coverImageUrl: string | null;
  blocks: unknown[];
  sources: string[];
}

export interface PublicRevisionDiffResponse {
  version: number;
  previousVersion: number | null;
  date?: string;
  editor?: PublicAuthorInfo | null;
  document?: PublicRevisionDocumentSnapshot;
  previousDocument?: PublicRevisionDocumentSnapshot | null;
  changes: RevisionChange[];
  labels: RevisionLabels;
}

export interface PublicArticleDetail extends PublicArticleSummary {
  coverCaption: string | null;
  contentBlocks: unknown;
  author?: PublicAuthorInfo | null;
  publishedAt: string | null;
  updatedAt: string;
  timelines: Array<{ slug: string; title: string; nodeTitle: string }>;
  related: PublicArticleSummary[];
  previous: PublicArticleNeighbour | null;
  next: PublicArticleNeighbour | null;
  /** Bài trước / sau lấy theo Dòng thời gian này; null = cùng chuyên mục theo năm. */
  adjacentTimeline: { slug: string; title: string } | null;
}

export interface PublicCategory extends PublicCategoryRef {
  parentId: string | null;
  description: string | null;
  displayOrder: number;
  articleCount: number;
}

export interface PublicBlogPostSummary {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  contentBlocks: unknown;
  status: string;
  isFeatured: boolean;
  viewCount?: number;
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
  author: PublicAuthorInfo | null;
}

export interface PublicLibraryLesson {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  thumbnailUrl: string | null;
  difficulty: string;
  estimatedReadMinutes: number;
  tags: PublicTag[];
}

/** Topic đã xuất bản, dạng phẳng — ráp cây qua `parentId`. Dùng để nhóm bài viết theo Chủ đề. */
export interface PublicTopicRef {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

export interface ArticleCatalogTagFacet {
  id: string;
  name: string;
  count: number;
}

export interface PublicArticleCatalogResponse {
  items: PublicArticleSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: {
    categoryCounts: Record<string, number>;
    topicCounts: Record<string, number>;
    tags: ArticleCatalogTagFacet[];
  };
}

export enum PublicArticleCatalogSort {
  YEAR_ASC = 'year-asc',
}

export interface PublicArticleCatalogParams {
  page?: number;
  limit?: number;
  sort?: PublicArticleCatalogSort | string;
  q?: string;
  categoryIds?: string[];
  topicIds?: string[];
  tags?: string[];
}
