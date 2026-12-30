import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContentStatus, PostType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { IsSafeUrl } from '../../common/validators/is-safe-url.validator';

export type BlogPostStatus = ContentStatus;
export type PostTypeValue = PostType;

export class ListBlogPostsQueryDto {
  @ApiPropertyOptional({
    enum: PostType,
    description: 'Lọc theo loại bài (QUICK_POST | LONG_FORM)',
  })
  @IsOptional()
  @IsEnum(PostType)
  type?: PostTypeValue;

  @ApiPropertyOptional({
    enum: ['latest', 'trending'],
    default: 'latest',
    description: 'Sắp xếp mới nhất hoặc sôi nổi (trending)',
  })
  @IsOptional()
  @IsString()
  sort?: 'latest' | 'trending';

  @ApiPropertyOptional({
    description: 'ID bài viết cuối của trang trước (dùng cho cuộn vô hạn)',
  })
  @IsOptional()
  @IsString()
  cursor?: string;

  @ApiPropertyOptional({ description: 'Số lượng bài mỗi trang' })
  @IsOptional()
  @Type(() => Number)
  limit?: number;

  @ApiPropertyOptional({ description: 'Lọc theo username hoặc ID tác giả' })
  @IsOptional()
  @IsString()
  author?: string;

  @ApiPropertyOptional({
    description: 'Chỉ lấy bài từ những tài khoản đang theo dõi (true/false)',
  })
  @IsOptional()
  @IsString()
  followingOnly?: string;
}

export const BLOG_REVIEW_DEFAULT_LIMIT = 50;
export const BLOG_REVIEW_MAX_LIMIT = 100;

export class ListBlogReviewQueryDto {
  @ApiPropertyOptional({
    enum: ContentStatus,
    description: 'Lọc theo trạng thái; bỏ trống để lấy mọi trạng thái',
  })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: BlogPostStatus;

  @ApiPropertyOptional({
    default: BLOG_REVIEW_DEFAULT_LIMIT,
    maximum: BLOG_REVIEW_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(BLOG_REVIEW_MAX_LIMIT)
  limit?: number;
}

export const BLOG_MANAGE_DEFAULT_PAGE = 1;
export const BLOG_MANAGE_DEFAULT_LIMIT = 12;
export const BLOG_MANAGE_MAX_LIMIT = 50;

export class ListBlogManageQueryDto {
  @ApiPropertyOptional({
    enum: ContentStatus,
    description: 'Lọc theo trạng thái bài viết; bỏ trống để lấy mọi trạng thái',
  })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: BlogPostStatus;

  @ApiPropertyOptional({
    enum: PostType,
    description: 'Lọc theo loại bài (mặc định LONG_FORM ở tầng service)',
  })
  @IsOptional()
  @IsEnum(PostType)
  postType?: PostTypeValue;

  @ApiPropertyOptional({
    description: 'Chỉ lấy bài viết nổi bật (true/1)',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean()
  featuredOnly?: boolean;

  @ApiPropertyOptional({
    description: 'Tìm theo tiêu đề, slug, tóm tắt hoặc username tác giả',
    maxLength: 150,
  })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  search?: string;

  @ApiPropertyOptional({ default: BLOG_MANAGE_DEFAULT_PAGE, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    default: BLOG_MANAGE_DEFAULT_LIMIT,
    minimum: 1,
    maximum: BLOG_MANAGE_MAX_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(BLOG_MANAGE_MAX_LIMIT)
  limit?: number;
}

export class CreateBlogPostDto {
  @ApiPropertyOptional({ enum: PostType, default: PostType.QUICK_POST })
  @IsOptional()
  @IsEnum(PostType)
  postType?: PostTypeValue;

  @ApiProperty({ example: 'Cổng La Mã và không gian quyền lực' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional({ example: 'cong-la-ma-va-khong-gian-quyen-luc' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiPropertyOptional({ example: 'Từ cổng chiến thắng đến...' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  excerpt?: string;

  @ApiPropertyOptional({ example: `https://${'example.com/cover.jpg'}` })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsSafeUrl({ allowEmpty: true })
  coverImageUrl?: string;

  @ApiPropertyOptional({
    type: 'array',
    description: 'Khối nội dung blog dạng JSON / block content',
  })
  @IsOptional()
  @IsArray()
  contentBlocks?: Record<string, unknown>[] | Record<string, unknown> | null;

  @ApiPropertyOptional({ enum: ContentStatus, default: ContentStatus.DRAFT })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: BlogPostStatus;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsDateString()
  publishedAt?: string | Date | null;
}

export class ReviewBlogPostDto {
  @ApiProperty({ enum: ContentStatus })
  @IsEnum(ContentStatus)
  status: BlogPostStatus;

  @ApiPropertyOptional({ example: 'Nội dung chưa đủ bằng chứng' })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}

export class UpdateBlogPostDto {
  @ApiPropertyOptional({ enum: PostType })
  @IsOptional()
  @IsEnum(PostType)
  postType?: PostTypeValue;

  @ApiPropertyOptional({ example: 'Tiêu đề mới' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({ example: 'tieu-de-moi' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @ApiPropertyOptional({ example: 'Mô tả mới' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  excerpt?: string;

  @ApiPropertyOptional({ example: `https://${'example.com/cover.jpg'}` })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsSafeUrl({ allowEmpty: true })
  coverImageUrl?: string;

  @ApiPropertyOptional({ type: 'array' })
  @IsOptional()
  @IsArray()
  contentBlocks?: Record<string, unknown>[] | Record<string, unknown> | null;

  @ApiPropertyOptional({ enum: ContentStatus })
  @IsOptional()
  @IsEnum(ContentStatus)
  status?: BlogPostStatus;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsDateString()
  publishedAt?: string | Date | null;
}

export class DeleteBlogPostQueryDto {
  @ApiPropertyOptional({
    example: 'Nội dung vi phạm tiêu chuẩn cộng đồng',
    maxLength: 500,
    description:
      'Lý do bắt buộc khi Admin/Superadmin xóa bài viết của người khác',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
