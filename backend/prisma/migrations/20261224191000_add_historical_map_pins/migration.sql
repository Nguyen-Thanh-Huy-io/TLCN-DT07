-- CreateEnum
CREATE TYPE "HistoricalMapPinKind" AS ENUM ('PROVINCE', 'CAPITAL', 'BATTLE', 'HERITAGE', 'LANDMARK');

-- CreateTable
CREATE TABLE "historical_map_pins" (
    "id" TEXT NOT NULL,
    "slug" VARCHAR(255) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "summary" TEXT,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "pin_kind" "HistoricalMapPinKind" NOT NULL DEFAULT 'LANDMARK',
    "date_text" VARCHAR(150),
    "start_year" INTEGER,
    "end_year" INTEGER,
    "topic_id" TEXT,
    "timeline_id" TEXT,
    "article_id" TEXT,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "historical_map_pins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "historical_map_pins_slug_key" ON "historical_map_pins"("slug");

-- CreateIndex
CREATE INDEX "historical_map_pins_pin_kind_is_published_idx" ON "historical_map_pins"("pin_kind", "is_published");

-- CreateIndex
CREATE INDEX "historical_map_pins_timeline_id_idx" ON "historical_map_pins"("timeline_id");

-- CreateIndex
CREATE INDEX "historical_map_pins_topic_id_idx" ON "historical_map_pins"("topic_id");

-- CreateIndex
CREATE INDEX "historical_map_pins_start_year_end_year_idx" ON "historical_map_pins"("start_year", "end_year");

-- AddForeignKey
ALTER TABLE "historical_map_pins" ADD CONSTRAINT "historical_map_pins_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "topics"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historical_map_pins" ADD CONSTRAINT "historical_map_pins_timeline_id_fkey" FOREIGN KEY ("timeline_id") REFERENCES "timelines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historical_map_pins" ADD CONSTRAINT "historical_map_pins_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "articles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
