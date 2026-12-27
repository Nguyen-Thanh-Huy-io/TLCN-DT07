import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsUUID,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { DifficultyLevel, ContentStatus } from '@prisma/client';
import { IsSafeUrl } from '../../common/validators/is-safe-url.validator';

export class CreateLessonDto {
  @ApiProperty({
    example: 'Chiến thắng Bạch Đằng năm 938',
    description: 'Tiêu đề bài học lịch sử',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty({ message: 'Tiêu đề bài học không được để trống' })
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({
    example: 'chien-thang-bach-dang-nam-938',
    description:
      'URL Slug định danh duy nhất (tự động tạo từ tiêu đề nếu để trống)',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  slug?: string;

  @ApiPropertyOptional({
    example:
      'Tổng quan về chiến thắng Bạch Đằng năm 938 chấm dứt hơn 1000 năm Bắc thuộc.',
    description: 'Mô tả tóm tắt nội dung bài học',
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({
    example: 'Tổng quan bài học',
    description: 'Bí danh (alias) tương thích ngược cho description',
  })
  @IsString()
  @IsOptional()
  summary?: string;

  @ApiPropertyOptional({
    example: [
      {
        type: 'paragraph',
        text: 'Năm 938, Ngô Quyền đã dùng trận địa cọc gỗ...',
      },
    ],
    description: 'Cấu trúc nội dung bài học dạng JSON / JSONB',
  })
  @IsOptional()
  content?: unknown;

  @ApiPropertyOptional({
    example: '<p>Nội dung HTML cũ</p>',
    description: 'Bí danh (alias) tương thích ngược cho content',
  })
  @IsOptional()
  contentRichText?: unknown;

  @ApiPropertyOptional({
    enum: ContentStatus,
    example: ContentStatus.DRAFT,
    description:
      'Trạng thái bài học (DRAFT, PENDING_REVIEW, PUBLISHED, REJECTED, ARCHIVED)',
    default: ContentStatus.DRAFT,
  })
  @IsEnum(ContentStatus)
  @IsOptional()
  status?: ContentStatus;

  @ApiPropertyOptional({ description: 'Ảnh bìa bài học (tùy chọn)' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  @IsSafeUrl({ allowEmpty: true })
  thumbnailUrl?: string;

  @ApiPropertyOptional({
    enum: DifficultyLevel,
    description: 'Độ khó bài học (tùy chọn)',
  })
  @IsEnum(DifficultyLevel)
  @IsOptional()
  difficulty?: DifficultyLevel;

  @ApiPropertyOptional({ description: 'Thứ tự hiển thị (tùy chọn)' })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  displayOrder?: number;

  @ApiPropertyOptional({ description: 'Nguồn tham khảo (tùy chọn)' })
  @IsString()
  @IsOptional()
  sourceReferenceNote?: string;

  @ApiProperty({
    description: 'Chủ đề / Thời kỳ lịch sử — mỗi bài học thuộc đúng 1 chủ đề',
  })
  @IsUUID()
  topicId: string;

  @ApiPropertyOptional({ description: 'Thẻ bài học (tùy chọn)' })
  @IsArray()
  @IsOptional()
  tags?: Array<string | { id?: string; name?: string }>;
}
