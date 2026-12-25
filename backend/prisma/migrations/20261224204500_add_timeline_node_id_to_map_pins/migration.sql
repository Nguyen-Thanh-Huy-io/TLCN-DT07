-- AlterTable
ALTER TABLE "historical_map_pins" ADD COLUMN "timeline_node_id" TEXT;

-- CreateIndex
CREATE INDEX "historical_map_pins_timeline_node_id_idx" ON "historical_map_pins"("timeline_node_id");

-- AddForeignKey
ALTER TABLE "historical_map_pins" ADD CONSTRAINT "historical_map_pins_timeline_node_id_fkey" FOREIGN KEY ("timeline_node_id") REFERENCES "timeline_nodes"("id") ON DELETE SET NULL ON UPDATE CASCADE;
