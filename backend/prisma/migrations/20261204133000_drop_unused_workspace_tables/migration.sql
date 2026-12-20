-- Dọn các bảng legacy không còn trong Prisma schema và không có bất kỳ tham chiếu nào trong codebase
DROP TABLE IF EXISTS "workspace_item_versions" CASCADE;
DROP TABLE IF EXISTS "workspace_assets" CASCADE;
DROP TABLE IF EXISTS "workspace_items" CASCADE;
DROP TABLE IF EXISTS "knowledge_chunks" CASCADE;
