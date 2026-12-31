import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CreateLessonDto } from './create-lesson.dto';

export class UpdateLessonDto extends PartialType(CreateLessonDto) {
  @ApiPropertyOptional({
    description: 'Lý do lưu trữ (tùy chọn khi chuyển sang ARCHIVED)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  archiveReason?: string;
}
