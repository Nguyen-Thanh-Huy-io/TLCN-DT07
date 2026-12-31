import {
  CommonFilterOption,
  ContentStatus,
  LearningPathType,
  QUIZ_SCOPE_META,
  QuizScope,
  QuizStatusEnum,
  UserRole,
} from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { STATUS_LABEL_MAP } from '@/constants/ui-theme';
import {
  CmsAction,
  CmsResource,
  type CmsAccessActor,
  type CmsAccessSubject,
} from '@/services/auth/cms-rbac.policy';
import { ArticleApiService } from '@/services/entities/article.service';
import {
  AuthorDirectoryContentType,
  type AuthorDirectoryCounts,
  type AuthorDirectoryItem,
  type AuthorDirectorySummary,
} from '@/services/entities/dashboard.service';
import {
  LearningPathApiService,
  LessonApiService,
} from '@/services/entities/learner.service';
import { QuizApiService } from '@/services/entities/quiz.service';
import { TimelineApiService } from '@/services/entities/topic.service';
import { CmsPreviewKind } from '@/features/revisions/CmsContentPreviewModal';

export const ALL_AUTHORS_FILTER = CommonFilterOption.ALL;
export const AUTHOR_DIRECTORY_PAGE_SIZE = 15;
export const AUTHOR_DIRECTORY_SEARCH_DEBOUNCE_MS = 300;
export const INITIAL_VISIBLE_STAFF = 6;

export const AUTHOR_DIRECTORY_LABELS = {
  ALL_AUTHORS_OPTION: 'Tất cả nội dung',
  ALL_AUTHORS_HEADER_TITLE: 'Tổng thể nội dung',
  ALL_AUTHORS_HEADER_SUBTITLE: 'Nội dung đã xuất bản & lưu trữ của toàn đội ngũ',
  AUTHOR_META_PREFIX: 'Tác giả:',
  REVIEWER_META_PREFIX: 'Duyệt bởi:',
  ADMIN_GROUP: 'Quản lý nội dung',
  EDITOR_GROUP: 'Biên tập viên',
  SHOW_MORE_STAFF: 'Xem thêm',
  COLLAPSE_STAFF: 'Thu gọn',
  SELF_BADGE: 'Bạn',
  FEATURED_BADGE: 'Nổi bật',
  SEARCH_PLACEHOLDER: 'Tìm kiếm theo tiêu đề...',
  GLOBAL_SEARCH_PLACEHOLDER: 'Tìm kiếm bài viết, bài học, lộ trình, dòng thời gian, đề kiểm tra...',
  ALL_STATUS_OPTION: 'Tất cả trạng thái',
  STAFF_SEARCH_PLACEHOLDER: 'Tìm nhân sự...',
  NO_STAFF_MATCH: 'Không tìm thấy nhân sự phù hợp.',
  STANDALONE_TRACK_TITLE: 'Chuyên đề độc lập',
  EMPTY_GROUP: 'Chưa có nhân sự trong nhóm này.',
  SELECT_AUTHOR_EMPTY: 'Chọn một tác giả bên trái để xem nội dung biên soạn',
  EMPTY_CONTENTS: 'Chưa có nội dung phù hợp với bộ lọc hiện tại.',
  PREVIEW_ACTION: 'Xem trước',
  DETAIL_ACTION: 'Xem chi tiết',
  VIEW_CHAPTERS_ACTION: 'Xem chương',
  HIDE_CHAPTERS_ACTION: 'Ẩn chương',
  EMPTY_CHAPTERS: 'Chưa có chương nào.',
  EMPTY_CHAPTER_LESSONS: 'Chưa có bài học nào trong chương này.',
  CHAPTER_QUIZ_LABEL: 'Đề kiểm tra',
  STAGE_EXAM_QUIZ_LABEL: 'Đề thi cuối chặng',
  REQUIRED_BADGE: 'Bắt buộc',
  STANDALONE_LESSON_NOTICE:
    'Tab này chỉ hiển thị các bài học riêng lẻ (chưa gắn vào lộ trình đã xuất bản hoặc lưu trữ). Bài học thuộc lộ trình xem tại tab Lộ trình & Mạch.',
  STANDALONE_QUIZ_NOTICE:
    'Tab này chỉ hiển thị các đề kiểm tra riêng lẻ (chưa gắn vào lộ trình đã xuất bản hoặc lưu trữ). Đề kiểm tra chương & cuối chặng xem tại tab Lộ trình & Mạch.',
  GO_TO_LEARNING_PATHS_ACTION: 'Mở tab Lộ trình & Mạch',
  FREE_START_BADGE: 'Bắt đầu tự do',
  SEQUENTIAL_BADGE: 'Học tuần tự',
  PREREQUISITE_PREFIX: 'Sau:',
  PREREQUISITE_FOR_PREFIX: 'Tiên quyết của:',
  PREREQUISITE_FOR_COUNT_PREFIX: 'Tiên quyết của',
  PREREQUISITE_FOR_COUNT_SUFFIX: 'chặng',
  EDIT_ACTION: 'Sửa',
  PIN_ACTION: 'Ghim nổi bật',
  UNPIN_ACTION: 'Bỏ nổi bật',
  DELETE_ACTION: 'Xóa',
  RETRY_ACTION: 'Thử lại',
  PREV_PAGE: 'Trước',
  NEXT_PAGE: 'Sau',
} as const;

export const AUTHOR_ROLE_BADGE_MAP: Partial<
  Record<UserRole, { label: string; className: string }>
> = {
  [UserRole.ADMIN]: {
    label: AUTHOR_DIRECTORY_LABELS.ADMIN_GROUP,
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  [UserRole.MODERATOR]: {
    label: AUTHOR_DIRECTORY_LABELS.EDITOR_GROUP,
    className: 'border-sky-200 bg-sky-50 text-sky-800',
  },
};

const PATH_TYPE_LABELS: Record<string, string> = {
  [LearningPathType.CHRONOLOGICAL]: 'Theo tiến trình',
  [LearningPathType.THEMATIC]: 'Theo chuyên đề',
};

const QUIZ_SCOPE_LABELS: Record<string, string> = {
  [QuizScope.PRACTICE]: QUIZ_SCOPE_META[QuizScope.PRACTICE].shortLabel,
  [QuizScope.CURRICULUM]: QUIZ_SCOPE_META[QuizScope.CURRICULUM].shortLabel,
  LESSON: 'Bài học',
  STAGE: 'Cuối chặng',
};

export type AuthorDirectoryConcreteType = Exclude<
  AuthorDirectoryContentType,
  AuthorDirectoryContentType.ALL
>;

export interface AuthorContentTypeConfig {
  readonly type: AuthorDirectoryConcreteType;
  readonly label: string;
  readonly itemTypeLabel: string;
  readonly resource: CmsResource;
  readonly countKey: keyof AuthorDirectoryCounts;
  readonly previewKind: CmsPreviewKind | null;
  readonly badgeClassName: string;
}

const CONTENT_TYPE_CONFIG_MAP: Record<AuthorDirectoryConcreteType, AuthorContentTypeConfig> = {
  [AuthorDirectoryContentType.ARTICLE]: {
    type: AuthorDirectoryContentType.ARTICLE, label: 'Bài viết', itemTypeLabel: 'bài viết',
    resource: CmsResource.ARTICLE, countKey: 'articles', previewKind: CmsPreviewKind.ARTICLE,
    badgeClassName: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  [AuthorDirectoryContentType.LEARNING_PATH]: {
    type: AuthorDirectoryContentType.LEARNING_PATH, label: 'Lộ trình & Mạch', itemTypeLabel: 'lộ trình',
    resource: CmsResource.LESSON, countKey: 'learningPaths', previewKind: CmsPreviewKind.LEARNING_PATH,
    badgeClassName: 'border-violet-200 bg-violet-50 text-violet-700',
  },
  [AuthorDirectoryContentType.LESSON]: {
    type: AuthorDirectoryContentType.LESSON, label: 'Bài học', itemTypeLabel: 'bài học',
    resource: CmsResource.LESSON, countKey: 'lessons', previewKind: CmsPreviewKind.LESSON,
    badgeClassName: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  [AuthorDirectoryContentType.TIMELINE]: {
    type: AuthorDirectoryContentType.TIMELINE, label: 'Dòng thời gian', itemTypeLabel: 'dòng thời gian',
    resource: CmsResource.TIMELINE, countKey: 'timelines', previewKind: CmsPreviewKind.TIMELINE,
    badgeClassName: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  [AuthorDirectoryContentType.QUIZ]: {
    type: AuthorDirectoryContentType.QUIZ, label: 'Đề kiểm tra', itemTypeLabel: 'đề kiểm tra',
    resource: CmsResource.QUIZ, countKey: 'quizzes', previewKind: CmsPreviewKind.QUIZ,
    badgeClassName: 'border-rose-200 bg-rose-50 text-rose-700',
  },
};

export const AUTHOR_CONTENT_TYPE_TABS: ReadonlyArray<{
  readonly type: AuthorDirectoryContentType;
  readonly label: string;
}> = [
  { type: AuthorDirectoryContentType.ALL, label: 'Tất cả' },
  ...Object.values(CONTENT_TYPE_CONFIG_MAP).map(({ type, label }) => ({ type, label })),
];

export function parseAuthorContentTypeParam(
  raw: string | null | undefined,
): AuthorDirectoryContentType {
  const normalized = raw?.trim().toUpperCase();
  return Object.values(AuthorDirectoryContentType).includes(
    normalized as AuthorDirectoryContentType,
  )
    ? (normalized as AuthorDirectoryContentType)
    : AuthorDirectoryContentType.ALL;
}

export function getAuthorContentTypeConfig(
  type: AuthorDirectoryContentType,
): AuthorContentTypeConfig {
  return type === AuthorDirectoryContentType.ALL
    ? CONTENT_TYPE_CONFIG_MAP[AuthorDirectoryContentType.ARTICLE]
    : CONTENT_TYPE_CONFIG_MAP[type];
}

export const AUTHOR_STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: CommonFilterOption.ALL | ContentStatus;
  label: string;
}> = [
  { value: CommonFilterOption.ALL, label: AUTHOR_DIRECTORY_LABELS.ALL_STATUS_OPTION },
  { value: ContentStatus.PUBLISHED, label: STATUS_LABEL_MAP[ContentStatus.PUBLISHED] },
  { value: ContentStatus.ARCHIVED, label: STATUS_LABEL_MAP[ContentStatus.ARCHIVED] },
];

const EDIT_ROUTE_BUILDERS: Record<
  AuthorDirectoryConcreteType,
  (item: AuthorDirectoryItem) => string
> = {
  [AuthorDirectoryContentType.ARTICLE]: (item) => APP_ROUTES.ARTICLES.DETAIL(item.id),
  [AuthorDirectoryContentType.LESSON]: (item) => APP_ROUTES.LESSONS.DETAIL(item.id),
  [AuthorDirectoryContentType.TIMELINE]: (item) => APP_ROUTES.TIMELINES.DETAIL(item.id),
  [AuthorDirectoryContentType.LEARNING_PATH]: () => APP_ROUTES.CURRICULUM,
  [AuthorDirectoryContentType.QUIZ]: () => APP_ROUTES.QUIZZES,
};

export function getAuthorItemEditRoute(item: AuthorDirectoryItem): string {
  return item.type === AuthorDirectoryContentType.ALL
    ? APP_ROUTES.AUTHORS
    : EDIT_ROUTE_BUILDERS[item.type](item);
}

export function formatAuthorItemContext(
  item: AuthorDirectoryItem,
  options?: { omitTrack?: boolean },
): string {
  const parts: string[] = [];
  if (item.quizScope) {
    parts.push(QUIZ_SCOPE_LABELS[item.quizScope] ?? item.quizScope);
  }
  if (typeof item.questionCount === 'number') {
    parts.push(`${item.questionCount} câu hỏi`);
  }
  if (typeof item.attemptCount === 'number') {
    parts.push(`${item.attemptCount} lượt làm bài`);
  }
  if (item.topicName) {
    parts.push(`Chủ đề: ${item.topicName}`);
  }
  if (!options?.omitTrack && item.trackTitle) {
    parts.push(`Mạch: ${item.trackTitle}`);
  }
  if (item.pathType) {
    parts.push(PATH_TYPE_LABELS[item.pathType] ?? item.pathType);
  }
  if (typeof item.lessonCount === 'number') {
    parts.push(`${item.lessonCount} bài học`);
  }
  if (typeof item.quizCount === 'number') {
    parts.push(`${item.quizCount} đề kiểm tra`);
  }
  if (typeof item.nodeCount === 'number') {
    parts.push(`${item.nodeCount} mốc`);
  }
  return parts.join(' · ') || 'Không có ngữ cảnh phụ';
}

export function formatAuthorDisplayName(author: AuthorDirectorySummary): string {
  return author.displayName.trim() || author.username;
}

export function getAuthorInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TG';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] ?? ''}${words[words.length - 1][0] ?? ''}`.toUpperCase();
}

export function formatUpdatedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export interface AuthorContentMutationAdapter {
  updateStatus: (
    id: string,
    status: ContentStatus,
    archiveReason?: string,
  ) => Promise<unknown>;
  remove: (id: string) => Promise<unknown>;
}

function buildStatusUpdatePayload(
  status: ContentStatus,
  archiveReason?: string,
): { status: ContentStatus; archiveReason?: string } {
  const trimmedReason = archiveReason?.trim();
  return trimmedReason ? { status, archiveReason: trimmedReason } : { status };
}

export const AUTHOR_CONTENT_MUTATION_ADAPTERS: Record<
  AuthorDirectoryConcreteType,
  AuthorContentMutationAdapter
> = {
  [AuthorDirectoryContentType.ARTICLE]: {
    updateStatus: (id, status, archiveReason) =>
      ArticleApiService.update(id, buildStatusUpdatePayload(status, archiveReason)),
    remove: (id) => ArticleApiService.remove(id),
  },
  [AuthorDirectoryContentType.LEARNING_PATH]: {
    updateStatus: (id, status, archiveReason) =>
      LearningPathApiService.updateLearningPath(
        id,
        buildStatusUpdatePayload(status, archiveReason),
      ),
    remove: (id) => LearningPathApiService.deleteLearningPath(id),
  },
  [AuthorDirectoryContentType.LESSON]: {
    updateStatus: (id, status, archiveReason) =>
      LessonApiService.updateLesson(
        id,
        buildStatusUpdatePayload(status, archiveReason),
      ),
    remove: (id) => LessonApiService.deleteLesson(id),
  },
  [AuthorDirectoryContentType.TIMELINE]: {
    updateStatus: (id, status, archiveReason) =>
      TimelineApiService.update(id, buildStatusUpdatePayload(status, archiveReason)),
    remove: (id) => TimelineApiService.remove(id),
  },
  [AuthorDirectoryContentType.QUIZ]: {
    updateStatus: (id, status, archiveReason) => {
      const quizStatus =
        status === ContentStatus.ARCHIVED
          ? QuizStatusEnum.ARCHIVED
          : QuizStatusEnum.ACTIVE;
      return QuizApiService.archive(id, quizStatus, archiveReason);
    },
    remove: (id) => QuizApiService.deleteStandaloneQuiz(id),
  },
};

const MAX_TOOLTIP_LISTED_DEPS = 2;

export function resolveArchiveDisabledReason(
  item: AuthorDirectoryItem,
): string | null {
  if (item.type !== AuthorDirectoryContentType.LEARNING_PATH) {
    return null;
  }

  if (item.status === ContentStatus.PUBLISHED) {
    const publishedDeps = (item.dependentPaths ?? []).filter(
      (dep) => dep.status === ContentStatus.PUBLISHED,
    );
    if (publishedDeps.length === 0) return null;
    const listedTitles = publishedDeps
      .slice(0, MAX_TOOLTIP_LISTED_DEPS)
      .map((dep) => `"${dep.title}"`)
      .join(', ');
    const remaining = publishedDeps.length - MAX_TOOLTIP_LISTED_DEPS;
    const depSummary =
      remaining > 0 ? `${listedTitles} và ${remaining} chặng khác` : listedTitles;
    return `Không thể lưu trữ vì chặng này đang là điều kiện tiên quyết của ${depSummary}. Hãy lưu trữ chặng sau trước hoặc lưu trữ cả Mạch.`;
  }

  if (
    item.status === ContentStatus.ARCHIVED &&
    item.prerequisitePathId &&
    item.prerequisitePathStatus === ContentStatus.ARCHIVED
  ) {
    const prereqTitle = item.prerequisitePathTitle?.trim() || 'chặng trước';
    return `Không thể xuất bản lại vì chặng tiên quyết "${prereqTitle}" đang lưu trữ. Hãy xuất bản lại chặng đó trước hoặc xuất bản lại cả Mạch.`;
  }

  return null;
}

export interface AuthorItemPermissions {
  readonly canEdit: boolean;
  readonly canArchive: boolean;
  readonly canFeature: boolean;
  readonly canDelete: boolean;
}

export function resolveAuthorItemPermissions(
  item: AuthorDirectoryItem,
  actor: CmsAccessActor | null | undefined,
  can: (
    action: CmsAction,
    resource: CmsResource,
    subject?: CmsAccessSubject,
  ) => boolean,
): AuthorItemPermissions {
  const config = getAuthorContentTypeConfig(item.type);
  const subject: CmsAccessSubject = {
    createdBy: item.authorId,
    createdByRole: item.authorRole,
  };
  const isOwner = Boolean(actor?.id && item.authorId && actor.id === item.authorId);
  const isSuperAdmin = actor?.role === UserRole.SUPERADMIN;

  return {
    canEdit: isOwner && !isSuperAdmin,
    canArchive: can(CmsAction.ARCHIVE, config.resource, subject),
    canFeature:
      item.type === AuthorDirectoryContentType.ARTICLE &&
      item.status === ContentStatus.PUBLISHED &&
      can(CmsAction.FEATURE, CmsResource.ARTICLE),
    canDelete:
      can(CmsAction.DELETE, config.resource, subject) &&
      item.status !== ContentStatus.PUBLISHED,
  };
}
