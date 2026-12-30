-- CreateEnum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'QuizStatus') THEN
    CREATE TYPE "QuizStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');
  END IF;
END
$$;

-- AddColumn
ALTER TABLE "quizzes"
  ADD COLUMN IF NOT EXISTS "status" "QuizStatus" NOT NULL DEFAULT 'ACTIVE';

-- Backfill: existing quizzes with 0 questions become DRAFT
UPDATE "quizzes" q
SET "status" = 'DRAFT'
WHERE q."status" = 'ACTIVE'
  AND NOT EXISTS (
    SELECT 1 FROM "quiz_questions" qq WHERE qq."quiz_id" = q."id"
  );

-- CreateIndex
CREATE INDEX IF NOT EXISTS "quizzes_status_scope_idx"
  ON "quizzes"("status", "scope");
