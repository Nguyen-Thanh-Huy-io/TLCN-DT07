import { PartialType } from '@nestjs/swagger';
import { ContentStatus, HistoricalMapPinKind } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsSafeUrl } from '../../common/validators/is-safe-url.validator';

export const MAP_PIN_PRECISIONS = ['EXACT', 'APPROXIMATE'] as const;
export type MapPinPrecision = (typeof MAP_PIN_PRECISIONS)[number];

export const MAX_MAP_PIN_ARTICLES = 5;
export const MAX_MAP_PIN_EMOJI_LENGTH = 16;

export function normalizeMapPinArticleIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
    if (result.length >= MAX_MAP_PIN_ARTICLES) break;
  }
  return result;
}

export function extractMetadataArticleIds(raw: unknown): string[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return [];
  }
  return normalizeMapPinArticleIds((raw as Record<string, unknown>).articleIds);
}

export interface MapPinArticleSummary {
  id: string;
  title: string;
  slug: string;
  status?: ContentStatus;
}

export class TimelineMapPinMetadataDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  sourceText?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @IsSafeUrl({ allowEmpty: true })
  sourceUrl?: string | null;

  @IsOptional()
  @IsIn(MAP_PIN_PRECISIONS)
  precision?: MapPinPrecision | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  roleLabel?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  timeLabel?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_MAP_PIN_EMOJI_LENGTH)
  emoji?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_MAP_PIN_ARTICLES)
  @IsUUID(undefined, { each: true })
  articleIds?: string[] | null;
}

export class CreateTimelineMapPinDto {
  @IsString()
  @IsNotEmpty({ message: 'Tên địa danh không được để trống' })
  @MaxLength(255)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @IsOptional()
  @IsString()
  summary?: string | null;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsOptional()
  @IsEnum(HistoricalMapPinKind)
  pinKind?: HistoricalMapPinKind;

  @IsOptional()
  @IsUUID()
  timelineNodeId?: string | null;

  @IsOptional()
  @IsUUID()
  articleId?: string | null;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsInt()
  displayOrder?: number;

  @IsOptional()
  @ValidateNested()
  @Type(() => TimelineMapPinMetadataDto)
  metadata?: TimelineMapPinMetadataDto | null;
}

export class UpdateTimelineMapPinDto extends PartialType(
  CreateTimelineMapPinDto,
) {}
