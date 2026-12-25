import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const BOUNDARY_CATALOG_SCOPES = ['VIETNAM', 'WORLD'] as const;

export type BoundaryCatalogScopeDto = (typeof BOUNDARY_CATALOG_SCOPES)[number];

export const VALID_GEOJSON_TYPES: ReadonlySet<string> = new Set([
  'Polygon',
  'MultiPolygon',
  'Feature',
  'FeatureCollection',
]);

const VALID_BOUNDARY_SCOPE_SET: ReadonlySet<string> = new Set(
  BOUNDARY_CATALOG_SCOPES,
);

export function isValidBoundaryScope(
  value: unknown,
): value is BoundaryCatalogScopeDto {
  return typeof value === 'string' && VALID_BOUNDARY_SCOPE_SET.has(value);
}

export function normalizeBoundaryIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

export function hasValidGeoJson(
  value: unknown,
): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const geoType = (value as Record<string, unknown>).type;
  return typeof geoType === 'string' && VALID_GEOJSON_TYPES.has(geoType);
}

export class TimelineMapTerritoryItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  id!: string;

  @IsString()
  @IsNotEmpty({ message: 'Tên vùng lãnh thổ không được để trống' })
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subtitle?: string | null;

  @IsString()
  @MaxLength(32)
  strokeColor!: string;

  @IsString()
  @MaxLength(32)
  fillColor!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  fillOpacity?: number;

  @IsOptional()
  @IsBoolean()
  dashed?: boolean;

  @IsOptional()
  @IsInt()
  startYear?: number | null;

  @IsOptional()
  @IsInt()
  endYear?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  labelLat?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  labelLng?: number | null;

  @IsOptional()
  @IsUUID()
  timelineNodeId?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  areaKm2?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  adminCenter?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  changeNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  sourceText?: string | null;

  @IsOptional()
  @IsIn(BOUNDARY_CATALOG_SCOPES)
  boundaryScope?: BoundaryCatalogScopeDto | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  boundaryIds?: string[] | null;

  @IsOptional()
  @IsObject()
  geoJson?: Record<string, unknown> | null;
}

export class SaveTimelineMapTerritoriesDto {
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => TimelineMapTerritoryItemDto)
  territories!: TimelineMapTerritoryItemDto[];
}
