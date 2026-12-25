-- Allow multiple Timelines per Topic (1-N relationship)
ALTER TABLE "timelines" DROP CONSTRAINT IF EXISTS "timelines_topic_id_key";
DROP INDEX IF EXISTS "timelines_topic_id_key";
CREATE INDEX IF NOT EXISTS "timelines_topic_id_idx" ON "timelines"("topic_id");
