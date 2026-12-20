-- CreateEnum
CREATE TYPE "QuizScope" AS ENUM ('PRACTICE', 'CURRICULUM');

-- AlterTable
ALTER TABLE "quizzes" ADD COLUMN "scope" "QuizScope" NOT NULL DEFAULT 'PRACTICE';

-- CreateIndex
CREATE INDEX "quizzes_scope_idx" ON "quizzes"("scope");

-- Backfill existing curriculum-linked quizzes (Stage Exams & Chapter Quizzes)
UPDATE "quizzes"
SET "scope" = 'CURRICULUM'
WHERE "id" IN (
  SELECT "stage_exam_quiz_id"
  FROM "learning_paths"
  WHERE "stage_exam_quiz_id" IS NOT NULL
)
OR "id" IN (
  SELECT "quiz_id"
  FROM "chapter_quizzes"
);
