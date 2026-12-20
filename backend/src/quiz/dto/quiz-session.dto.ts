import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export class StartQuizSessionDto {
  @ApiPropertyOptional({
    description: 'Thứ tự ID câu hỏi đã xáo để giữ ổn định khi F5',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  questionOrder?: string[];
}

export class SaveQuizSessionDraftDto {
  @ApiPropertyOptional({
    description: 'Bản đồ đáp án người học đang chọn theo questionId',
  })
  @IsOptional()
  @IsObject()
  answers?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Danh sách ID câu hỏi người học đã tương tác',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  touchedIds?: string[];

  @ApiPropertyOptional({
    description: 'Thứ tự ID câu hỏi đã xáo',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  questionOrder?: string[];
}
