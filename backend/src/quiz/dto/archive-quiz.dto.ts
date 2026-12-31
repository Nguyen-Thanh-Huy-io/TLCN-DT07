import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuizStatus } from '@prisma/client';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export const ARCHIVE_QUIZ_ALLOWED_STATUSES = [
  QuizStatus.ACTIVE,
  QuizStatus.ARCHIVED,
] as const;

export type ArchiveQuizTargetStatus =
  (typeof ARCHIVE_QUIZ_ALLOWED_STATUSES)[number];

export const MAX_ARCHIVE_REASON_LENGTH = 500;

export class ArchiveQuizDto {
  @ApiProperty({
    enum: ARCHIVE_QUIZ_ALLOWED_STATUSES,
    description:
      'Trạng thái lưu trữ đề thi: chỉ chấp nhận ACTIVE (xuất bản lại) hoặc ARCHIVED (lưu trữ)',
  })
  @IsIn(ARCHIVE_QUIZ_ALLOWED_STATUSES)
  status: ArchiveQuizTargetStatus;

  @ApiPropertyOptional({
    maxLength: MAX_ARCHIVE_REASON_LENGTH,
    description: 'Lý do lưu trữ (không bắt buộc, tối đa 500 ký tự)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_ARCHIVE_REASON_LENGTH)
  archiveReason?: string;
}
