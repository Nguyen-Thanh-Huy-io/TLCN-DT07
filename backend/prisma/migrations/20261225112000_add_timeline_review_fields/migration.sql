ALTER TABLE "timelines"
  ADD COLUMN "rejection_reason" TEXT,
  ADD COLUMN "author_id" TEXT;

CREATE INDEX "timelines_author_id_idx" ON "timelines"("author_id");
