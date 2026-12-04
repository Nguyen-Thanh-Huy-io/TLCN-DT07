-- Drop unused MFA columns & enum on authSecurity
ALTER TABLE "authSecurity"
  DROP COLUMN IF EXISTS "mfaEnabled",
  DROP COLUMN IF EXISTS "mfaMethod",
  DROP COLUMN IF EXISTS "mfaSecret";
DROP TYPE IF EXISTS "mfaMethod";

-- Drop redundant legacy columns on CMS & Quiz tables
ALTER TABLE "quiz_attempts"
  DROP COLUMN IF EXISTS "answers";

ALTER TABLE "topics"
  DROP COLUMN IF EXISTS "is_sequential";

-- Ensure any legacy TimelineNode.article_id link is migrated to timeline_node_articles before dropping
INSERT INTO "timeline_node_articles" ("node_id", "article_id", "display_order", "created_at")
SELECT "id", "article_id", 0, NOW()
FROM "timeline_nodes"
WHERE "article_id" IS NOT NULL
ON CONFLICT ("node_id", "article_id") DO NOTHING;

DROP INDEX IF EXISTS "timeline_nodes_article_id_idx";
ALTER TABLE "timeline_nodes"
  DROP CONSTRAINT IF EXISTS "timeline_nodes_article_id_fkey",
  DROP COLUMN IF EXISTS "article_id";

ALTER TABLE "lessons"
  DROP COLUMN IF EXISTS "content_rich_text";
