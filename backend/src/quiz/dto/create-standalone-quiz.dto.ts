import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuizScope, QuizStatus } from '@prisma/client';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class QuizQuestionItemDto {
  @ApiProperty({ description: 'ID câu hỏi từ Ngân hàng câu hỏi' })
  @IsString()
  questionId: string;

  @ApiPropertyOptional({
    description: 'Thứ tự hiển thị trong đề thi',
    default: 0,
    example: 0,
  })
  @IsOptional()
  @IsInt()
  displayOrder?: number;

  @ApiPropertyOptional({
    description: 'Điểm số của câu hỏi trong đề thi này',
    default: 10,
    example: 10,
  })
  @IsOptional()
  @IsNumber()
  points?: number;
}

export class CreateStandaloneQuizDto {
  @ApiProperty({
    example: 'Đề kiểm tra 15 phút: Chiến thắng Bạch Đằng 938',
    description: 'Tiêu đề đề thi/quiz',
  })
  @IsString()
  title: string;

  @ApiPropertyOptional({
    example:
      'Đề đánh giá mức độ ghi nhớ và thông hiểu kiến thức lịch sử thế kỷ X',
    description: 'Mô tả tóm tắt',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Danh sách ID các Chủ đề lịch sử mà đề thi này bao phủ',
    type: [String],
    example: ['uuid-topic-1', 'uuid-topic-2'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  topicIds?: string[];

  @ApiPropertyOptional({
    description: 'Danh sách ID các câu hỏi chọn từ Ngân hàng câu hỏi',
    type: [String],
    example: ['uuid-q1', 'uuid-q2'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  questionIds?: string[];

  @ApiPropertyOptional({
    description:
      'Danh sách chi tiết câu hỏi từ Ngân hàng câu hỏi kèm thứ tự và điểm số',
    type: [QuizQuestionItemDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionItemDto)
  questionItems?: QuizQuestionItemDto[];

  @ApiPropertyOptional({
    example: 15,
    description: 'Thời gian làm bài tính bằng phút (mặc định 15)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(180)
  timeLimitMinutes?: number;

  @ApiPropertyOptional({
    example: 80,
    description: 'Tỷ lệ % câu đúng để đạt bài kiểm tra (mặc định 80)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  passingScorePercent?: number;

  @ApiPropertyOptional({
    enum: QuizScope,
    default: QuizScope.PRACTICE,
    description:
      'Phạm vi sử dụng: PRACTICE (Luyện tập công khai) hoặc CURRICULUM (Kiểm tra lộ trình Chương/Chặng)',
  })
  @IsOptional()
  @IsEnum(QuizScope)
  scope?: QuizScope;

  @ApiPropertyOptional({
    enum: QuizStatus,
    description:
      'Trạng thái vòng đời đề thi: DRAFT (Bản nháp), ACTIVE (Đang hoạt động), ARCHIVED (Đã lưu trữ)',
  })
  @IsOptional()
  @IsEnum(QuizStatus)
  status?: QuizStatus;
}

export class UpdateStandaloneQuizDto {
  @ApiPropertyOptional({
    example: 'Đề kiểm tra 15 phút: Chiến thắng Bạch Đằng 938',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ example: 'Mô tả đề thi cập nhật' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Danh sách ID các Chủ đề lịch sử mà đề thi này bao phủ',
    type: [String],
    example: ['uuid-topic-1', 'uuid-topic-2'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  topicIds?: string[];

  @ApiPropertyOptional({
    description: 'Danh sách ID các câu hỏi chọn từ Ngân hàng câu hỏi',
    type: [String],
    example: ['uuid-q1', 'uuid-q2'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  questionIds?: string[];

  @ApiPropertyOptional({
    description:
      'Danh sách chi tiết câu hỏi từ Ngân hàng câu hỏi kèm thứ tự và điểm số',
    type: [QuizQuestionItemDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionItemDto)
  questionItems?: QuizQuestionItemDto[];

  @ApiPropertyOptional({ example: 15 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(180)
  timeLimitMinutes?: number;

  @ApiPropertyOptional({ example: 80 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  passingScorePercent?: number;

  @ApiPropertyOptional({
    enum: QuizScope,
    description:
      'Phạm vi sử dụng: PRACTICE (Luyện tập công khai) hoặc CURRICULUM (Kiểm tra lộ trình Chương/Chặng)',
  })
  @IsOptional()
  @IsEnum(QuizScope)
  scope?: QuizScope;

  @ApiPropertyOptional({
    enum: QuizStatus,
    description:
      'Trạng thái vòng đời đề thi: DRAFT (Bản nháp), ACTIVE (Đang hoạt động), ARCHIVED (Đã lưu trữ)',
  })
  @IsOptional()
  @IsEnum(QuizStatus)
  status?: QuizStatus;
}
