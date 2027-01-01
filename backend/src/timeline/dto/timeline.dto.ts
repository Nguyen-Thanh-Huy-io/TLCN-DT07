import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ContentStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsSafeUrl } from '../../common/validators/is-safe-url.validator';

export class TimelineNodeInputDto {
  @ApiPropertyOptional({
    description: 'ID mốc hiện có (giữ nguyên ID khi cập nhật dòng thời gian)',
  })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Bài viết chính của mốc (tương thích ngược)',
  })
  @IsOptional()
  @IsUUID('4')
  articleId?: string | null;

  @ApiPropertyOptional({
    type: [String],
    description: 'Danh sách ID bài viết gắn với mốc (N-N)',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  articleIds?: string[];

  @ApiProperty({ example: 'Trận Bạch Đằng' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsSafeUrl({ allowEmpty: true })
  imageUrl?: string | null;

  @ApiPropertyOptional({ example: 'Tháng 4/1288', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  dateText?: string | null;

  @ApiPropertyOptional({
    example: 1288,
    nullable: true,
    description: 'Năm âm = TCN, không có năm 0',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  year?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(31)
  day?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  endYear?: number | null;
}

export class CreateTimelineDto {
  @ApiPropertyOptional({
    nullable: true,
    description: 'Chủ đề / Thời kỳ lịch sử',
  })
  @IsOptional()
  @IsUUID('4')
  topicId?: string | null;

  @ApiProperty({ example: 'Nhà Trần và ba lần kháng chiến chống Nguyên Mông' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({ description: 'Bỏ trống để tự sinh từ tiêu đề' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'slug chỉ gồm chữ thường, số và dấu gạch ngang',
  })
  slug?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsSafeUrl({ allowEmpty: true })
  coverImageUrl?: string | null;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number;

  @ApiPropertyOptional({ enum: ContentStatus })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @ApiPropertyOptional({
    type: [TimelineNodeInputDto],
    description: 'Thay TOÀN BỘ mốc; thứ tự hiển thị = vị trí trong mảng',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TimelineNodeInputDto)
  nodes?: TimelineNodeInputDto[];
}

export class UpdateTimelineDto extends PartialType(CreateTimelineDto) {
  @ApiPropertyOptional({
    nullable: true,
    description: 'Lý do từ chối khi người duyệt từ chối dòng thời gian',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rejectionReason?: string | null;

  @ApiPropertyOptional({
    description: 'Lý do lưu trữ (tùy chọn khi chuyển sang ARCHIVED)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  archiveReason?: string;

  @ApiPropertyOptional({
    description: 'Danh sách ghim bản đồ (gộp vào bản sửa chờ duyệt)',
  })
  @IsOptional()
  @IsArray()
  mapPins?: Record<string, unknown>[];

  @ApiPropertyOptional({
    description: 'Danh sách ranh giới lãnh thổ (gộp vào bản sửa chờ duyệt)',
  })
  @IsOptional()
  @IsArray()
  territories?: Record<string, unknown>[];

  @ApiPropertyOptional({
    description: 'Danh sách tuyến đường bản đồ (gộp vào bản sửa chờ duyệt)',
  })
  @IsOptional()
  @IsArray()
  routes?: Record<string, unknown>[];
}

export enum ReviewTimelineStatus {
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
  DRAFT = 'DRAFT',
}

export class ReviewTimelineDto {
  @ApiProperty({ enum: ReviewTimelineStatus })
  @IsEnum(ReviewTimelineStatus)
  status: ReviewTimelineStatus;

  @ApiPropertyOptional({
    nullable: true,
    description: 'Lý do từ chối (bắt buộc khi từ chối)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  rejectionReason?: string | null;
}

export class QueryTimelineDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: ContentStatus })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: ContentStatus;

  @ApiPropertyOptional({ description: 'Lọc theo chủ đề / thời kỳ' })
  @IsOptional()
  @IsUUID('4')
  topicId?: string;

  @ApiPropertyOptional({
    description: 'Chỉ lấy dòng thời gian của chính người đăng nhập',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  mine?: boolean;
}
