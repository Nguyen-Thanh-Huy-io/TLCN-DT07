import { DifficultyLevel, ContentStatus, MediaType } from '@/constants/enums';
import type { LessonItem, TagItem, TopicItem } from '@/types/models';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';

export interface LessonMediaItem {
  id?: string;
  type: MediaType;
  url: string;
  caption?: string;
  displayOrder?: number;
}

export interface UseLessonEditorFacadeReturn {
  // Form State
  title: string;
  setTitle: (val: string) => void;
  slug: string;
  setSlug: (val: string) => void;
  description: string;
  setDescription: (val: string) => void;
  selectedTopicId: string;
  setSelectedTopicId: (val: string) => void;
  contentRichText: string;
  setContentRichText: (val: string) => void;
  difficulty: DifficultyLevel;
  setDifficulty: (val: DifficultyLevel) => void;
  sourceReferenceNote: string;
  setSourceReferenceNote: (val: string) => void;
  thumbnailUrl: string;
  setThumbnailUrl: (val: string) => void;
  displayOrder: number;
  setDisplayOrder: (val: number) => void;
  status: ContentStatus;

  // Media Album
  mediaList: LessonMediaItem[];
  addMediaItem: (item: LessonMediaItem) => void;
  removeMediaItem: (index: number) => void;

  // Nội dung khối thật của bài học (chỉ có giá trị sau khi API trả dữ liệu ở chế độ sửa bài)
  initialBlockContent: unknown;

  // Metadata & Status
  topics: TopicItem[];
  topicLessons: LessonItem[];
  loadingTopicLessons: boolean;
  loadingLesson: boolean;
  saving: boolean;
  wordCount: number;
  estimatedReadMinutes: number;
  lessonId: string | null;

  // Auto-save Local Draft
  hasLocalDraft: boolean;
  lastSavedTime: string | null;
  lastSavedAt: Date | null;
  autoSaveState: AutoSaveState;
  restoreDraft: () => void;
  dismissDraft: () => void;

  // Tags
  selectedTags: TagItem[];
  setSelectedTags: (tags: TagItem[]) => void;

  // Actions
  authorId: string | null;
  submitLesson: (nextStatus: ContentStatus, overrideContent?: unknown) => Promise<void>;
  changeArchiveStatus: (nextStatus: ContentStatus) => Promise<void>;
  /** Lỗi validation / lưu bài học hiển thị inline (thay cho window.alert). */
  formError: string | null;
  clearFormError: () => void;
  /** Bản sửa chờ duyệt đang mở của bài đang xuất bản (form đang hiện bản sửa này). */
  pendingRevision: ContentRevisionItem | null;
  revisionNotice: string | null;
  onRevisionChanged: (message: string) => void;
}

/** Trạng thái tự động lưu nháp cục bộ */
export enum AutoSaveState {
  IDLE = 'IDLE',
  PENDING = 'PENDING',
  SAVED = 'SAVED',
  ERROR = 'ERROR',
  SYNCING = 'SYNCING',
}

/** Tab chính cấp 1 của trình soạn bài học (tách Thông tin/Hồ sơ khỏi không gian soạn CMS). */
export enum LessonEditorMainTab {
  INFO = 'INFO',
  CMS = 'CMS',
}

/** Chế độ hiển thị của trình soạn thảo */
export enum EditorViewMode {
  EDIT = 'EDIT',
  SPLIT = 'SPLIT',
  PREVIEW = 'PREVIEW',
}

/** Chế độ hiển thị cột trái (Thêm khối | Mục lục) — đặt ở đây (không phải trong
 * LessonEditor.tsx) để tránh circular import với các component con dùng enum này. */
export enum LeftSidebarMode {
  BLOCKS = 'BLOCKS',
  OUTLINE = 'OUTLINE',
}

export interface TocItem {
  id: string;
  text: string;
  level: number;
  sectionNumber?: string;
  children?: TocItem[];
}

export interface TopicOption {
  id: string;
  name: string;
  periodName?: string;
}

export interface LessonHeaderMetaData {
  title: string;
  slug?: string;
  description?: string;
  summary?: string;
  shortDescription?: string;
  topicId?: string;
  thumbnailUrl: string;
  difficulty?: DifficultyLevel;
  tags: string[];
}

export interface LessonHeaderMetaFormProps {
  data: LessonHeaderMetaData;
  onChange: <K extends keyof LessonHeaderMetaData>(field: K, value: LessonHeaderMetaData[K]) => void;
  topics?: TopicOption[];
  onOpenTopicPicker?: () => void;
  disabled?: boolean;
  className?: string;
}

export enum LessonBlockType {
  TEXT = 'TEXT',
  HEADING = 'HEADING',
  IMAGE = 'IMAGE',
  VIDEO = 'VIDEO',
  RESOURCE_LINK = 'RESOURCE_LINK',
  TIMELINE = 'TIMELINE',
  MAP = 'MAP',
  CHARACTER = 'CHARACTER',
  COMPARISON_TABLE = 'COMPARISON_TABLE',
  QUIZ = 'QUIZ',
  FAQ = 'FAQ',
  SECTION_ROW = 'SECTION_ROW',
  CALLOUT = 'CALLOUT',
  QUOTE = 'QUOTE',
  DIVIDER = 'DIVIDER',
}

export enum LessonBlockGroup {
  BASIC = 'BASIC',
  SPECIALIZED = 'SPECIALIZED',
  ADVANCED = 'ADVANCED',
}

export interface BlockPaletteItem {
  type: LessonBlockType;
  label: string;
  description: string;
  group: LessonBlockGroup;
  /** Chỉ có ở Bài học (vd. khối Ôn tập) — Bài viết là trang tra cứu nên không hiện. */
  lessonOnly?: boolean;
}

// === Re-exported from shared '@/types/quiz.types' (keeps feature imports working without reverse layer dependency) ===
export {
  QuizQuestionType,
  QUIZ_QUESTION_TYPE_META,
  generateQuizId,
  createDefaultQuestion,
  type MultipleChoiceOption,
  type SingleChoiceQuestion,
  type MultipleChoiceQuestion,
  type TrueFalseQuestion,
  type OrderingItem,
  type OrderingQuestion,
  type MatchingItem,
  type MatchingPair,
  type MatchingQuestion,
  type FillInBlankQuestion,
  type PassageSubQuestion,
  type PassageGroupQuestion,
  type QuizQuestion,
  type QuizItem,
  type UserQuizAnswer,
} from '@/types/quiz.types';

