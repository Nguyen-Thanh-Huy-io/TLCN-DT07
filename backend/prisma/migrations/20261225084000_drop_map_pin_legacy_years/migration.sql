DROP INDEX IF EXISTS "historical_map_pins_start_year_end_year_idx";
ALTER TABLE "historical_map_pins" DROP COLUMN IF EXISTS "start_year", DROP COLUMN IF EXISTS "end_year";
