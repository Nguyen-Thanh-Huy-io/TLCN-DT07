ALTER TABLE "curriculum_tracks" ADD COLUMN IF NOT EXISTS "created_by" TEXT;
CREATE INDEX IF NOT EXISTS "curriculum_tracks_created_by_idx" ON "curriculum_tracks"("created_by");
ALTER TABLE "learning_paths" ADD COLUMN IF NOT EXISTS "created_by" TEXT;
CREATE INDEX IF NOT EXISTS "learning_paths_created_by_idx" ON "learning_paths"("created_by");
