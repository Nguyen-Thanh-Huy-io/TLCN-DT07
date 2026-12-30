-- Add composite indexes for QuizAttempt history and per-user quiz lookups
CREATE INDEX IF NOT EXISTS "quiz_attempts_user_id_created_at_idx" ON "quiz_attempts"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "quiz_attempts_user_id_quiz_id_idx" ON "quiz_attempts"("user_id", "quiz_id");
