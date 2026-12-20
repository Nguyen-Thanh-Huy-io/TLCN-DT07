-- CreateTable
CREATE TABLE IF NOT EXISTS "scholar_ranks" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(60) NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "min_xp" INTEGER NOT NULL,
    "description" VARCHAR(250),
    "icon_key" VARCHAR(50) NOT NULL DEFAULT 'Award',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scholar_ranks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "gamification_xp_rules" (
    "id" TEXT NOT NULL,
    "activity_type" "GamificationActivityType" NOT NULL,
    "label" VARCHAR(120) NOT NULL,
    "description" VARCHAR(300),
    "xp_amount" INTEGER NOT NULL DEFAULT 0,
    "failed_xp_amount" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gamification_xp_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "scholar_ranks_code_key" ON "scholar_ranks"("code");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "scholar_ranks_min_xp_key" ON "scholar_ranks"("min_xp");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "scholar_ranks_is_active_min_xp_idx" ON "scholar_ranks"("is_active", "min_xp");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "gamification_xp_rules_activity_type_key" ON "gamification_xp_rules"("activity_type");

-- Seed default scholar ranks (idempotent)
INSERT INTO "scholar_ranks" ("id", "code", "label", "min_xp", "description", "icon_key", "is_active", "created_at", "updated_at")
VALUES
    ('b8c10001-0000-4000-8000-000000000001', 'SEEDLING', 'Mầm sử học', 0, 'Bước khởi đầu trên hành trình khám phá lịch sử Việt Nam và thế giới.', 'Sparkles', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c10001-0000-4000-8000-000000000002', 'SEEKER', 'Người tầm sử', 100, 'Bắt đầu chủ động tìm đọc tư liệu và duy trì nhịp học đều đặn.', 'BookOpen', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c10001-0000-4000-8000-000000000003', 'SCHOLAR', 'Học giả', 300, 'Nắm vững nhiều mốc thời gian, nhân vật và sự kiện lịch sử cốt lõi.', 'ScrollText', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c10001-0000-4000-8000-000000000004', 'HISTORIAN', 'Sử gia trẻ', 700, 'Có tư duy hệ thống sâu sắc và bền bỉ qua nhiều bài học, đề luyện tập.', 'Flame', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c10001-0000-4000-8000-000000000005', 'CHANCELLOR', 'Học sĩ Quốc Tử Giám', 1500, 'Vững vàng tri thức sử học, đạt thành tích xuất sắc trên HISGO.', 'Award', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c10001-0000-4000-8000-000000000006', 'GRAND_HISTORIAN', 'Đại Sử Gia', 3000, 'Danh hiệu cao quý nhất dành cho người thông tuệ lịch sử.', 'Trophy', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

-- Seed default XP rules (idempotent)
INSERT INTO "gamification_xp_rules" ("id", "activity_type", "label", "description", "xp_amount", "failed_xp_amount", "is_active", "created_at", "updated_at")
VALUES
    ('b8c20001-0000-4000-8000-000000000001', 'LESSON_COMPLETED', 'Hoàn thành bài học', 'Cộng khi hoàn thành một bài học trong lộ trình (1 lần/bài).', 25, NULL, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c20001-0000-4000-8000-000000000002', 'QUIZ_SUBMITTED', 'Nộp bài kiểm tra Quiz', 'Phân biệt điểm thưởng khi đạt chuẩn và chưa đạt chuẩn.', 20, 10, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c20001-0000-4000-8000-000000000003', 'ARTICLE_READ_COMPLETED', 'Đọc xong bài viết tư liệu', 'Cộng khi đánh dấu hoàn tất đọc một bài viết lịch sử (1 lần/bài).', 20, NULL, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c20001-0000-4000-8000-000000000004', 'MINDMAP_CREATED', 'Tạo sơ đồ tư duy', 'Cộng khi tạo mới một sơ đồ tư duy lịch sử.', 20, NULL, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c20001-0000-4000-8000-000000000005', 'NOTE_CREATED', 'Tạo ghi chú học tập', 'Cộng khi lưu một ghi chú cá nhân trong lúc học.', 10, NULL, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('b8c20001-0000-4000-8000-000000000006', 'FLASHCARD_REVIEWED', 'Ôn tập thẻ Flashcard', 'Cộng khi ôn một thẻ Flashcard (tối đa 1 lần/thẻ/ngày).', 5, NULL, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("activity_type") DO NOTHING;
