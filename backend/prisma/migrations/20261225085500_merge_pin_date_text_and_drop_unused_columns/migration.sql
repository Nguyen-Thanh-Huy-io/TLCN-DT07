-- Gộp historical_map_pins.date_text vào metadata.timeLabel trước khi xóa cột
UPDATE "historical_map_pins"
SET "metadata" = COALESCE("metadata", '{}'::jsonb) || jsonb_build_object('timeLabel', BTRIM("date_text"))
WHERE "date_text" IS NOT NULL
  AND BTRIM("date_text") <> ''
  AND COALESCE(BTRIM("metadata"->>'timeLabel'), '') = '';

-- Xóa cột đã gộp và các cột chết trong history
ALTER TABLE "historical_map_pins" DROP COLUMN IF EXISTS "date_text";
ALTER TABLE "loginHistory" DROP COLUMN IF EXISTS "geo_country", DROP COLUMN IF EXISTS "geo_city";
ALTER TABLE "emailHistory" DROP COLUMN IF EXISTS "retry_count";
