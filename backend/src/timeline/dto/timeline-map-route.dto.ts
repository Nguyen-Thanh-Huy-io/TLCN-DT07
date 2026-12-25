import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export const MAP_ROUTE_EDGE_STYLES = [
  'ADVANCE',
  'TRADE',
  'MIGRATION',
  'SEQUENCE',
] as const;

export type MapRouteEdgeStyle = (typeof MAP_ROUTE_EDGE_STYLES)[number];

export const MAP_ROUTE_LINE_PATTERNS = [
  'SOLID',
  'DASHED',
  'BIDIRECTIONAL',
] as const;

export type MapRouteLinePattern = (typeof MAP_ROUTE_LINE_PATTERNS)[number];

export interface UnpackedTimelineMapData {
  territories: unknown[];
  routes: unknown[];
}

export function unpackTimelineMapData(raw: unknown): UnpackedTimelineMapData {
  if (Array.isArray(raw)) {
    return { territories: raw, routes: [] };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    return {
      territories: Array.isArray(obj.territories) ? obj.territories : [],
      routes: Array.isArray(obj.routes) ? obj.routes : [],
    };
  }
  return { territories: [], routes: [] };
}

export function packTimelineMapData(
  territories: unknown[],
  routes: unknown[],
): Prisma.InputJsonValue {
  return JSON.parse(
    JSON.stringify({ territories, routes }),
  ) as Prisma.InputJsonValue;
}

export class TimelineMapRouteItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  id!: string;

  @IsUUID()
  fromPinId!: string;

  @IsUUID()
  toPinId!: string;

  @IsOptional()
  @IsIn(MAP_ROUTE_EDGE_STYLES)
  style?: MapRouteEdgeStyle;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  color?: string | null;

  @IsOptional()
  @IsIn(MAP_ROUTE_LINE_PATTERNS)
  linePattern?: MapRouteLinePattern | null;

  @IsOptional()
  @IsBoolean()
  animated?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  label?: string | null;

  @IsOptional()
  @IsBoolean()
  curved?: boolean;

  @IsOptional()
  @IsUUID()
  timelineNodeId?: string | null;
}

export class SaveTimelineMapRoutesDto {
  @IsArray()
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => TimelineMapRouteItemDto)
  routes!: TimelineMapRouteItemDto[];
}
