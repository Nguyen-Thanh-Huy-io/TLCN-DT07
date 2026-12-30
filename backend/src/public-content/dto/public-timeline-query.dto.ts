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
} from 'class-validator';

export enum TimelineCompareMode {
  OVERLAP_ONLY = 'OVERLAP_ONLY',
  ALL_YEARS = 'ALL_YEARS',
}

export const TIMELINE_QUERY_LIMITS = {
  NODES_MAX: 50,
  NODES_DEFAULT: 20,
  SEARCH_MAX: 60,
  SEARCH_DEFAULT: 20,
  COMPARE_MAX: 60,
  COMPARE_DEFAULT: 20,
  MAX_IDS: 50,
  IDS_MAX_LENGTH: 2000,
  TEXT_MAX_LENGTH: 200,
  SCOPE_MAX_LENGTH: 255,
} as const;

/** Phân trang offset/limit dùng chung. */
class TimelinePageQueryBase {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

export class PublicTimelineNodesQueryDto extends TimelinePageQueryBase {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TIMELINE_QUERY_LIMITS.NODES_MAX)
  limit?: number;
}

class TimelineFilterQueryBase extends TimelinePageQueryBase {
  @IsOptional()
  @IsString()
  @MaxLength(TIMELINE_QUERY_LIMITS.TEXT_MAX_LENGTH)
  q?: string;

  /** Danh sách UUID phân tách bằng dấu phẩy. */
  @IsOptional()
  @IsString()
  @MaxLength(TIMELINE_QUERY_LIMITS.IDS_MAX_LENGTH)
  categoryIds?: string;

  /** Danh sách UUID phân tách bằng dấu phẩy. */
  @IsOptional()
  @IsString()
  @MaxLength(TIMELINE_QUERY_LIMITS.IDS_MAX_LENGTH)
  tagIds?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  yearFrom?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  yearTo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(TIMELINE_QUERY_LIMITS.SEARCH_MAX)
  limit?: number;
}

export class PublicTimelineNodesSearchQueryDto extends TimelineFilterQueryBase {
  @IsOptional()
  @IsUUID()
  rootTopicId?: string;

  @IsOptional()
  @IsUUID()
  topicId?: string;
}

export class PublicTimelineCompareQueryDto extends TimelineFilterQueryBase {
  /** Topic ID, Timeline ID hoặc Timeline slug. */
  @IsString()
  @MaxLength(TIMELINE_QUERY_LIMITS.SCOPE_MAX_LENGTH)
  leftScopeId!: string;

  /** Topic ID, Timeline ID hoặc Timeline slug. */
  @IsString()
  @MaxLength(TIMELINE_QUERY_LIMITS.SCOPE_MAX_LENGTH)
  rightScopeId!: string;

  @IsOptional()
  @IsEnum(TimelineCompareMode)
  mode?: TimelineCompareMode;
}
