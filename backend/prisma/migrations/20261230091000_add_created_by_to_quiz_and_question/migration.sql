-- AddColumn
ALTER TABLE "quizzes" ADD COLUMN IF NOT EXISTS "created_by" TEXT;
CREATE INDEX IF NOT EXISTS "quizzes_created_by_idx" ON "quizzes"("created_by");

-- AddColumn
ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "created_by" TEXT;
CREATE INDEX IF NOT EXISTS "questions_created_by_idx" ON "questions"("created_by");
