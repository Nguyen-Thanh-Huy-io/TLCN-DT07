import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContentStatus, UserRole } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export enum AuthorContentType {
  ALL = 'ALL',
  ARTICLE = 'ARTICLE',
  LEARNING_PATH = 'LEARNING_PATH',
  LESSON = 'LESSON',
  TIMELINE = 'TIMELINE',
  QUIZ = 'QUIZ',
}

export const ALL_AUTHORS_FILTER = 'ALL' as const;
export const DIRECTORY_VISIBLE_STATUSES: ContentStatus[] = [
  ContentStatus.PUBLISHED,
  ContentStatus.ARCHIVED,
];
export const DEFAULT_AUTHOR_CONTENTS_PAGE = 1;
export const DEFAULT_AUTHOR_CONTENTS_LIMIT = 15;
export const MAX_AUTHOR_CONTENTS_LIMIT = 50;
const MAX_AUTHOR_CONTENT_SEARCH_LENGTH = 150;

export class AuthorContentCountsDto {
  @ApiProperty({ description: 'Số bài viết có thể xem' })
  articles: number;

  @ApiProperty({ description: 'Số lộ trình học có thể xem' })
  learningPaths: number;

  @ApiProperty({ description: 'Số bài học có thể xem' })
  lessons: number;

  @ApiProperty({ description: 'Số dòng thời gian có thể xem' })
  timelines: number;

  @ApiProperty({ description: 'Số đề kiểm tra có thể xem' })
  quizzes: number;

  @ApiProperty({ description: 'Tổng số nội dung trên cả 5 loại' })
  total: number;
}

export class AuthorSummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  username: string;

  @ApiProperty()
  displayName: string;

  @ApiProperty({ enum: [UserRole.ADMIN, UserRole.MODERATOR] })
  role: UserRole;

  @ApiPropertyOptional({ nullable: true })
  avatarUrl: string | null;

  @ApiProperty({ type: AuthorContentCountsDto })
  counts: AuthorContentCountsDto;
}

export class AuthorDirectoryResponseDto {
  @ApiProperty({ type: [AuthorSummaryDto] })
  authors: AuthorSummaryDto[];

  @ApiProperty({ type: AuthorContentCountsDto })
  totals: AuthorContentCountsDto;
}

export class AuthorContentsQueryDto {
  @ApiPropertyOptional({
    default: ALL_AUTHORS_FILTER,
    description: 'UUID của tác giả hoặc "ALL" để xem tất cả tác giả',
  })
  @IsOptional()
  @ValidateIf(
    (_, value: unknown) =>
      value !== undefined && value !== '' && value !== ALL_AUTHORS_FILTER,
  )
  @IsUUID()
  authorId?: string = ALL_AUTHORS_FILTER;

  @ApiPropertyOptional({
    enum: AuthorContentType,
    default: AuthorContentType.ALL,
  })
  @IsOptional()
  @IsEnum(AuthorContentType)
  type?: AuthorContentType = AuthorContentType.ALL;

  @ApiPropertyOptional({ enum: DIRECTORY_VISIBLE_STATUSES })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @ApiPropertyOptional({
    description: 'Tìm kiếm theo tiêu đề (không phân biệt hoa/thường)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_AUTHOR_CONTENT_SEARCH_LENGTH)
  search?: string;

  @ApiPropertyOptional({ default: DEFAULT_AUTHOR_CONTENTS_PAGE, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = DEFAULT_AUTHOR_CONTENTS_PAGE;

  @ApiPropertyOptional({
    default: DEFAULT_AUTHOR_CONTENTS_LIMIT,
    minimum: 1,
    maximum: MAX_AUTHOR_CONTENTS_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_AUTHOR_CONTENTS_LIMIT)
  limit?: number = DEFAULT_AUTHOR_CONTENTS_LIMIT;
}

export class AuthorContentChapterLessonDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ enum: ContentStatus })
  status: ContentStatus;
}

export class AuthorContentDependentPathDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: ContentStatus })
  status: ContentStatus;
}

export class AuthorContentChapterQuizDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty({ enum: ContentStatus })
  status: ContentStatus;

  @ApiPropertyOptional({ nullable: true })
  quizScope?: string | null;

  @ApiProperty()
  questionCount: number;

  @ApiPropertyOptional()
  displayOrder?: number;

  @ApiPropertyOptional({ nullable: true })
  passScore?: number | null;

  @ApiPropertyOptional()
  isRequired?: boolean;
}

export class AuthorContentChapterDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  displayOrder: number;

  @ApiProperty({ type: [AuthorContentChapterLessonDto] })
  lessons: AuthorContentChapterLessonDto[];

  @ApiProperty({ type: [AuthorContentChapterQuizDto] })
  quizzes: AuthorContentChapterQuizDto[];
}

export class AuthorContentItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: AuthorContentType })
  type: AuthorContentType;

  @ApiProperty()
  title: string;

  @ApiProperty()
  slug: string;

  @ApiProperty({ enum: ContentStatus })
  status: ContentStatus;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ nullable: true })
  publishedAt: Date | null;

  @ApiPropertyOptional({ nullable: true })
  authorId: string | null;

  @ApiProperty()
  authorName: string;

  @ApiPropertyOptional({ enum: UserRole, nullable: true })
  authorRole: UserRole | null;

  @ApiPropertyOptional({ nullable: true })
  reviewerName?: string | null;

  @ApiPropertyOptional()
  isFeatured?: boolean;

  @ApiPropertyOptional({ nullable: true })
  topicName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  trackId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  trackTitle?: string | null;

  @ApiPropertyOptional({ enum: ContentStatus, nullable: true })
  trackStatus?: ContentStatus | null;

  @ApiPropertyOptional({ nullable: true })
  trackCreatedBy?: string | null;

  @ApiPropertyOptional()
  isSequential?: boolean;

  @ApiPropertyOptional({ nullable: true })
  prerequisitePathId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  prerequisitePathTitle?: string | null;

  @ApiPropertyOptional({ enum: ContentStatus, nullable: true })
  prerequisitePathStatus?: ContentStatus | null;

  @ApiPropertyOptional({ type: [AuthorContentDependentPathDto] })
  dependentPaths?: AuthorContentDependentPathDto[];

  @ApiPropertyOptional()
  displayOrder?: number;

  @ApiPropertyOptional({ nullable: true })
  pathType?: string | null;

  @ApiPropertyOptional()
  lessonCount?: number;

  @ApiPropertyOptional()
  quizCount?: number;

  @ApiPropertyOptional({ type: AuthorContentChapterQuizDto, nullable: true })
  stageExamQuiz?: AuthorContentChapterQuizDto | null;

  @ApiPropertyOptional({ type: [AuthorContentChapterDto] })
  chapters?: AuthorContentChapterDto[];

  @ApiPropertyOptional()
  nodeCount?: number;

  @ApiPropertyOptional({ nullable: true })
  quizScope?: string | null;

  @ApiPropertyOptional()
  questionCount?: number;

  @ApiPropertyOptional()
  attemptCount?: number;
}

export class AuthorContentsResponseDto {
  @ApiProperty({ type: [AuthorContentItemDto] })
  items: AuthorContentItemDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}
