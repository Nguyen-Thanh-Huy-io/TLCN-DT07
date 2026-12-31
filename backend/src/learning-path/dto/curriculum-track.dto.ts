import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ContentStatus } from '@prisma/client';
import { ReviewLearningPathDecision } from './create-learning-path.dto';

export class CreateCurriculumTrackDto {
  @ApiProperty({
    description: 'Tên mạch tiến trình cốt lõi',
    example: 'Tiến trình Lịch sử Việt Nam: Từ Dựng nước đến Đại Việt',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({ description: 'Mô tả tổng quan về mạch tiến trình' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Ảnh bìa mạch tiến trình' })
  @IsOptional()
  @IsString()
  coverImageUrl?: string;

  @ApiPropertyOptional({ description: 'Thứ tự hiển thị mạch', default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiPropertyOptional({
    enum: ContentStatus,
    default: ContentStatus.PUBLISHED,
  })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;
}

export class UpdateCurriculumTrackDto extends PartialType(
  CreateCurriculumTrackDto,
) {
  @ApiPropertyOptional({
    description: 'Lý do lưu trữ (tùy chọn khi chuyển sang ARCHIVED)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  archiveReason?: string;
}

export enum BatchTrackTargetStatus {
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
}

export class BatchTrackStagesStatusDto {
  @ApiProperty({ enum: BatchTrackTargetStatus })
  @IsEnum(BatchTrackTargetStatus)
  targetStatus: BatchTrackTargetStatus;
}

export class ReviewCurriculumTrackDto {
  @ApiProperty({ enum: ReviewLearningPathDecision })
  @IsEnum(ReviewLearningPathDecision)
  decision: ReviewLearningPathDecision;

  @ApiPropertyOptional({
    description: 'Lý do từ chối (bắt buộc khi decision = REJECT)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
