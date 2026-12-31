import api, { parsePaginatedResponse, type PaginatedResult } from '../api';
import { ContentStatus, UserRole, UserStatus } from '@/constants/enums';
import type { RevisionContentType } from './content-revision.service';

/** Khớp DashboardContentType ở backend/src/dashboard/dashboard.constant.ts. */
export enum DashboardContentType {
  ARTICLE = 'ARTICLE',
  LESSON = 'LESSON',
  TIMELINE = 'TIMELINE',
  QUIZ = 'QUIZ',
}

/** Khớp ReviewQueueType ở backend/src/dashboard/dashboard.constant.ts. */
export enum ReviewQueueType {
  REVISION = 'REVISION',
  ARTICLE = 'ARTICLE',
  LESSON = 'LESSON',
  LEARNING_PATH = 'LEARNING_PATH',
  TIMELINE = 'TIMELINE',
  BLOG = 'BLOG',
  REPORT = 'REPORT',
}

export enum DashboardActivityType {
  LESSON = 'LESSON',
  TOPIC = 'TOPIC',
  ARTICLE = 'ARTICLE',
  TIMELINE = 'TIMELINE',
}

export interface ContentStat {
  type: DashboardContentType;
  total: number;
  /** null với loại không có trạng thái (Đề thi). */
  byStatus: Record<ContentStatus, number> | null;
}

export type MyWorkItemType =
  | ReviewQueueType.REVISION
  | ReviewQueueType.ARTICLE
  | ReviewQueueType.LESSON
  | ReviewQueueType.LEARNING_PATH
  | ReviewQueueType.TIMELINE;

export interface MyRejectedItem {
  id: string;
  type: MyWorkItemType;
  title: string;
  rejectionReason: string | null;
  updatedAt: string;
  contentType?: RevisionContentType;
  contentId?: string;
}

export interface MyPendingItem {
  id: string;
  type: MyWorkItemType;
  title: string;
  updatedAt: string;
  contentType?: RevisionContentType;
  contentId?: string;
}

export interface MyWork {
  drafts: number;
  pending: number;
  rejectedCount: number;
  rejected: MyRejectedItem[];
  pendingItems?: MyPendingItem[];
}

export interface RecentActivityItem {
  id: string;
  title: string;
  type: DashboardActivityType;
  status: ContentStatus;
  authorName: string;
  updatedAt: string;
}

export type ReviewCounts = Record<ReviewQueueType, number>;

export interface DashboardOverviewData {
  contentStats: ContentStat[];
  reviewCounts: ReviewCounts;
  myWork: MyWork;
  recentActivities: RecentActivityItem[];
}

export interface ReviewQueueItem {
  id: string;
  type: ReviewQueueType;
  title: string;
  submitterId?: string | null;
  submitterName: string;
  submittedAt: string;
}

export interface ReviewQueueData {
  counts: ReviewCounts;
  total: number;
  /** Chờ lâu nhất trước. */
  items: ReviewQueueItem[];
}

/** Khớp AuthorContentType ở backend/src/dashboard/dto/author-directory.dto.ts. */
export enum AuthorDirectoryContentType {
  ALL = 'ALL',
  ARTICLE = 'ARTICLE',
  LEARNING_PATH = 'LEARNING_PATH',
  LESSON = 'LESSON',
  TIMELINE = 'TIMELINE',
  QUIZ = 'QUIZ',
}

export interface AuthorDirectoryCounts {
  articles: number;
  learningPaths: number;
  lessons: number;
  timelines: number;
  quizzes: number;
  total: number;
}

export interface AuthorDirectorySummary {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  avatarUrl: string | null;
  counts: AuthorDirectoryCounts;
}

export interface AuthorDirectoryResponse {
  authors: AuthorDirectorySummary[];
  totals: AuthorDirectoryCounts;
}

export interface AuthorDirectoryChapterLesson {
  id: string;
  title: string;
  slug: string;
  status: ContentStatus;
}

export interface AuthorDirectoryDependentPath {
  readonly id: string;
  readonly title: string;
  readonly status: ContentStatus;
}

export interface AuthorDirectoryChapterQuiz {
  id: string;
  title: string;
  status: ContentStatus;
  quizScope?: string | null;
  questionCount: number;
  displayOrder?: number;
  passScore?: number | null;
  isRequired?: boolean;
}

export interface AuthorDirectoryChapter {
  id: string;
  title: string;
  displayOrder: number;
  lessons: AuthorDirectoryChapterLesson[];
  quizzes?: AuthorDirectoryChapterQuiz[];
}

export interface AuthorDirectoryItem {
  id: string;
  type: AuthorDirectoryContentType;
  title: string;
  slug: string;
  status: ContentStatus;
  updatedAt: string;
  publishedAt: string | null;
  authorId: string | null;
  authorName: string;
  authorRole: UserRole | null;
  reviewerName?: string | null;
  isFeatured?: boolean;
  topicName?: string | null;
  trackId?: string | null;
  trackTitle?: string | null;
  trackStatus?: ContentStatus | null;
  trackCreatedBy?: string | null;
  displayOrder?: number;
  pathType?: string | null;
  isSequential?: boolean;
  prerequisitePathId?: string | null;
  prerequisitePathTitle?: string | null;
  prerequisitePathStatus?: ContentStatus | null;
  dependentPaths?: AuthorDirectoryDependentPath[];
  lessonCount?: number;
  quizCount?: number;
  stageExamQuiz?: AuthorDirectoryChapterQuiz | null;
  nodeCount?: number;
  quizScope?: string | null;
  questionCount?: number;
  attemptCount?: number;
  chapters?: AuthorDirectoryChapter[];
}

export interface AuthorDirectoryContentsQuery {
  authorId?: string;
  type?: AuthorDirectoryContentType;
  status?: ContentStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AuthorDirectoryContentsResponse {
  items: AuthorDirectoryItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export class DashboardApiService {
  /** Lỗi được ném ra để màn hình báo lỗi thật (không có dữ liệu mẫu dự phòng). */
  static async getOverview(): Promise<DashboardOverviewData> {
    const res = await api.get<{ data: DashboardOverviewData }>('/dashboard/overview');
    return res.data.data;
  }

  /** Hàng chờ duyệt gộp mọi loại — chỉ người duyệt gọi được. */
  static async getReviewQueue(): Promise<ReviewQueueData> {
    const res = await api.get<{ data: ReviewQueueData }>('/dashboard/review-queue');
    return res.data.data;
  }

  /** Danh bạ tác giả và số lượng nội dung nhìn thấy được theo vai trò người xem. */
  static async getAuthorDirectory(): Promise<AuthorDirectoryResponse> {
    const res = await api.get<{ data: AuthorDirectoryResponse }>('/dashboard/authors');
    return res.data.data;
  }

  /** Danh sách nội dung của một tác giả hoặc toàn bộ tác giả theo loại nội dung. */
  static async getAuthorContents(
    params: AuthorDirectoryContentsQuery,
  ): Promise<AuthorDirectoryContentsResponse> {
    const res = await api.get<{ data: AuthorDirectoryContentsResponse }>(
      '/dashboard/authors/contents',
      { params },
    );
    return res.data.data;
  }
}

// --- Merged from blog.service.ts ---
const POSTS_PATH = '/posts';
const REVIEW_QUEUE_PATH = `${POSTS_PATH}/review`;
const REVIEW_QUEUE_LIMIT = 100;

export interface BlogPostItem {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  contentBlocks?: unknown;
  postType?: 'QUICK_POST' | 'LONG_FORM';
  status: ContentStatus;
  rejectionReason?: string | null;
  isFeatured: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    username: string;
    role?: string;
    displayName?: string | null;
    avatarUrl?: string | null;
  } | null;
}

export interface BlogManageListParams {
  status?: ContentStatus;
  postType?: 'QUICK_POST' | 'LONG_FORM';
  featuredOnly?: boolean;
  search?: string;
  page?: number;
  limit?: number;
}

export interface BlogManageListResponse {
  items: BlogPostItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const unwrapBlog = <T,>(res: { data: { data?: T } & T }): T => (res.data?.data ?? res.data) as T;

export const BlogApiService = {
  async listForReview(status: ContentStatus): Promise<BlogPostItem[]> {
    const res = await api.get(REVIEW_QUEUE_PATH, { params: { status, limit: REVIEW_QUEUE_LIMIT } });
    return unwrapBlog<BlogPostItem[]>(res);
  },
  async listForManagement(params: BlogManageListParams = {}): Promise<BlogManageListResponse> {
    const res = await api.get(`${POSTS_PATH}/manage`, { params });
    return unwrapBlog<BlogManageListResponse>(res);
  },
  async getForEdit(id: string): Promise<BlogPostItem> {
    const res = await api.get(`${POSTS_PATH}/id/${encodeURIComponent(id)}`);
    return unwrapBlog<BlogPostItem>(res);
  },
  async create(payload: Partial<BlogPostItem>): Promise<BlogPostItem> {
    return unwrapBlog(await api.post(POSTS_PATH, payload));
  },
  async update(id: string, payload: Record<string, unknown>): Promise<BlogPostItem> {
    return unwrapBlog(await api.patch(`${POSTS_PATH}/${encodeURIComponent(id)}`, payload));
  },
  async remove(id: string, reason?: string): Promise<void> {
    const trimmedReason = reason?.trim();
    await api.delete(`${POSTS_PATH}/${encodeURIComponent(id)}`, {
      params: trimmedReason ? { reason: trimmedReason } : undefined,
    });
  },
  async review(
    id: string,
    payload: { status: ContentStatus; rejectionReason?: string },
  ): Promise<BlogPostItem> {
    return unwrapBlog(await api.patch(`${POSTS_PATH}/${id}/review`, payload));
  },
  async incrementView(id: string): Promise<void> {
    await api.patch(`${POSTS_PATH}/${encodeURIComponent(id)}/view`);
  },
};

// --- Merged from discussion.service.ts ---
export type DiscussionTargetType = 'LESSON';

export interface DiscussionAuthor {
  id: string;
  username: string;
  role: string;
  userProfile?: {
    firstName?: string | null;
    lastName?: string | null;
    avatarUrl?: string | null;
  } | null;
}

export interface DiscussionReplyItem {
  id: string;
  threadId: string;
  userId: string;
  content: string;
  isOfficial: boolean;
  createdAt: string;
  user: DiscussionAuthor;
}

export interface DiscussionThreadItem {
  id: string;
  targetType: DiscussionTargetType;
  targetId: string;
  learningPathId?: string | null;
  userId: string;
  title: string;
  content: string;
  isAnswered: boolean;
  upvotesCount: number;
  createdAt: string;
  user: DiscussionAuthor;
  replies?: DiscussionReplyItem[];
  _count?: { replies: number };
}

export interface CreateThreadPayload {
  targetType: DiscussionTargetType;
  targetId: string;
  learningPathId?: string;
  title: string;
  content: string;
}

export class DiscussionApiService {
  static async list(params: {
    targetType?: DiscussionTargetType;
    targetId?: string;
    learningPathId?: string;
    isAnswered?: boolean;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<DiscussionThreadItem>> {
    const res = await api.get('/discussions', { params });
    return parsePaginatedResponse<DiscussionThreadItem>(res.data);
  }

  static async get(id: string): Promise<DiscussionThreadItem> {
    const res = await api.get(`/discussions/${id}`);
    return res.data?.data ?? res.data;
  }

  static async create(payload: CreateThreadPayload): Promise<DiscussionThreadItem> {
    const res = await api.post('/discussions', payload);
    return res.data?.data ?? res.data;
  }

  static async reply(threadId: string, content: string): Promise<DiscussionReplyItem> {
    const res = await api.post(`/discussions/${threadId}/replies`, { content });
    return res.data?.data ?? res.data;
  }

  static async remove(id: string): Promise<{ success: boolean }> {
    const res = await api.delete(`/discussions/${id}`);
    return res.data?.data ?? res.data;
  }
}

// --- Merged from user.service.ts ---
export interface UserItem {
  id: string;
  username: string;
  fullName?: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: string;
}

export interface UserListQuery {
  page: number;
  limit: number;
  search?: string;
  role?: UserRole;
  status?: UserStatus;
}

export class UserApiService {
  static async getUsers(query: UserListQuery): Promise<PaginatedResult<UserItem>> {
    const res = await api.get('/users', { params: query });
    return parsePaginatedResponse<UserItem>(res.data);
  }

  static async changeRole(id: string, role: UserRole): Promise<void> {
    await api.patch(`/users/${id}`, { role });
  }

  static async changeStatus(id: string, status: UserStatus): Promise<void> {
    await api.patch(`/users/${id}`, { status });
  }
}
