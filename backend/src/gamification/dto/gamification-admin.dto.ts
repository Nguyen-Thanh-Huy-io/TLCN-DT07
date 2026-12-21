import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AchievementMetricType,
  GamificationActivityType,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  ALLOWED_ACHIEVEMENT_ICONS,
  AdminLearnerSortField,
  GAMIFICATION_RANK_LIMITS,
  GAMIFICATION_XP_LIMITS,
} from '../gamification.constant';

export class CreateAchievementDto {
  @ApiPropertyOptional({ example: 'MINDMAP_CREATOR' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(/^[A-Z0-9_]+$/, {
    message: 'Mã huy hiệu chỉ gồm chữ in hoa, số và dấu gạch dưới (_).',
  })
  code?: string;

  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MinLength(4)
  @MaxLength(300)
  description!: string;

  @ApiPropertyOptional({ enum: ALLOWED_ACHIEVEMENT_ICONS, default: 'Award' })
  @IsOptional()
  @IsIn(ALLOWED_ACHIEVEMENT_ICONS)
  iconKey?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;

  @ApiProperty({ enum: AchievementMetricType })
  @IsEnum(AchievementMetricType)
  metricType!: AchievementMetricType;

  @ApiProperty({ minimum: 1, maximum: 10000 })
  @IsInt()
  @Min(1)
  @Max(10000)
  threshold!: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1000, default: 20 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  xpReward?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 999, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  sortOrder?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateAchievementDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(300)
  description?: string;

  @ApiPropertyOptional({ enum: ALLOWED_ACHIEVEMENT_ICONS })
  @IsOptional()
  @IsIn(ALLOWED_ACHIEVEMENT_ICONS)
  iconKey?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;

  @ApiPropertyOptional({ enum: AchievementMetricType })
  @IsOptional()
  @IsEnum(AchievementMetricType)
  metricType?: AchievementMetricType;

  @ApiPropertyOptional({ minimum: 1, maximum: 10000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10000)
  threshold?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  xpReward?: number;

  @ApiPropertyOptional({ minimum: 0, maximum: 999 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  sortOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class QueryAdminLearnersDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  @ApiPropertyOptional({
    enum: AdminLearnerSortField,
    default: AdminLearnerSortField.XP,
  })
  @IsOptional()
  @IsEnum(AdminLearnerSortField)
  sortBy?: AdminLearnerSortField;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateScholarRankDto {
  @ApiPropertyOptional({ example: 'GRAND_MASTER' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @Matches(/^[A-Z0-9_]+$/, {
    message: 'Mã cấp bậc chỉ gồm chữ in hoa, số và dấu gạch dưới (_).',
  })
  code?: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  label!: string;

  @ApiProperty({
    minimum: GAMIFICATION_RANK_LIMITS.MIN_XP,
    maximum: GAMIFICATION_RANK_LIMITS.MAX_XP,
  })
  @IsInt()
  @Min(GAMIFICATION_RANK_LIMITS.MIN_XP)
  @Max(GAMIFICATION_RANK_LIMITS.MAX_XP)
  minXp!: number;

  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string | null;

  @ApiPropertyOptional({ enum: ALLOWED_ACHIEVEMENT_ICONS, default: 'Award' })
  @IsOptional()
  @IsIn(ALLOWED_ACHIEVEMENT_ICONS)
  iconKey?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateScholarRankDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  label?: string;

  @ApiPropertyOptional({
    minimum: GAMIFICATION_RANK_LIMITS.MIN_XP,
    maximum: GAMIFICATION_RANK_LIMITS.MAX_XP,
  })
  @IsOptional()
  @IsInt()
  @Min(GAMIFICATION_RANK_LIMITS.MIN_XP)
  @Max(GAMIFICATION_RANK_LIMITS.MAX_XP)
  minXp?: number;

  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string | null;

  @ApiPropertyOptional({ enum: ALLOWED_ACHIEVEMENT_ICONS })
  @IsOptional()
  @IsIn(ALLOWED_ACHIEVEMENT_ICONS)
  iconKey?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateXpRuleItemDto {
  @ApiProperty({ enum: GamificationActivityType })
  @IsEnum(GamificationActivityType)
  activityType!: GamificationActivityType;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  label?: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string | null;

  @ApiProperty({
    minimum: GAMIFICATION_XP_LIMITS.MIN,
    maximum: GAMIFICATION_XP_LIMITS.MAX,
  })
  @IsInt()
  @Min(GAMIFICATION_XP_LIMITS.MIN)
  @Max(GAMIFICATION_XP_LIMITS.MAX)
  xpAmount!: number;

  @ApiPropertyOptional({
    minimum: GAMIFICATION_XP_LIMITS.MIN,
    maximum: GAMIFICATION_XP_LIMITS.MAX,
    nullable: true,
  })
  @IsOptional()
  @IsInt()
  @Min(GAMIFICATION_XP_LIMITS.MIN)
  @Max(GAMIFICATION_XP_LIMITS.MAX)
  failedXpAmount?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateXpRulesBatchDto {
  @ApiProperty({ type: [UpdateXpRuleItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UpdateXpRuleItemDto)
  rules!: UpdateXpRuleItemDto[];
}
