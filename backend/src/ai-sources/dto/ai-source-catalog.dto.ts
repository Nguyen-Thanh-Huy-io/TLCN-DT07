import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AI_SOURCE_LIMITS, AiSourceKind } from '../ai-source.constant';

const toBoolean = ({ value }: { value: unknown }): unknown => {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') return true;
    if (normalized === 'false' || normalized === '0') return false;
  }
  return value;
};

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class QueryAiSourceCatalogDto {
  @ApiProperty({ enum: AiSourceKind, example: AiSourceKind.ARTICLE })
  @IsEnum(AiSourceKind)
  kind: AiSourceKind;

  @ApiPropertyOptional({ description: 'Từ khóa tìm kiếm nguồn tài liệu' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120)
  q?: string;

  @ApiPropertyOptional({
    description: 'Chỉ hiển thị các mục đã ghim / của người học',
    default: false,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  onlySaved?: boolean;

  @ApiPropertyOptional({
    default: AI_SOURCE_LIMITS.DEFAULT_CATALOG_LIMIT,
    maximum: AI_SOURCE_LIMITS.MAX_CATALOG_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(AI_SOURCE_LIMITS.MAX_CATALOG_LIMIT)
  limit?: number;
}
