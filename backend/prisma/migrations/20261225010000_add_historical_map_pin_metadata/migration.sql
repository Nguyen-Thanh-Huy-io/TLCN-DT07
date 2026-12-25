-- AlterTable
ALTER TABLE "historical_map_pins" ADD COLUMN IF NOT EXISTS "metadata" JSONB;
