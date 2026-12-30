-- CreateIndex
CREATE INDEX IF NOT EXISTS "articles_created_by_status_idx" ON "articles"("created_by", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "lessons_created_by_status_idx" ON "lessons"("created_by", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "content_revisions_kind_author_id_status_idx" ON "content_revisions"("kind", "author_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "blog_posts_author_id_status_idx" ON "blog_posts"("author_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "blog_posts_post_type_status_updated_at_idx" ON "blog_posts"("post_type", "status", "updated_at");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");
