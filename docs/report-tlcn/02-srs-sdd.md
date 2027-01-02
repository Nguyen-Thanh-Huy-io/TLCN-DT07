# ĐẶC TẢ YÊU CẦU (SRS) & ĐẶC TẢ THIẾT KẾ (SDD) — HỆ THỐNG HISGO (`TLCN-DT07`)

> **Phiên bản đồng bộ:** Nhánh `main` commit `2124203` (PR `#69`, `02/01/2027`)  
> **Quy mô mã nguồn hiện tại:** **`29` thư mục Backend** (`28` domain modules + `common` tại `backend/src/*`) · **`33` feature Frontend** (`frontend/src/features/*`) · **`51` Prisma models** · **`33` enums** · **`50` SQL migrations**  
> **Liên kết nhanh:** [MAP_PROJECT.md](../../MAP_PROJECT.md) · [CLAUDE.md](../../CLAUDE.md) · [Chỉ mục hồ sơ](./README.md)

---

# PHẦN A — ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS)

## A.1. Mục tiêu và 5 nhóm tác nhân (Actors)

Hệ thống học lịch sử trực tuyến **HISGO** thống nhất quy trình tra cứu sử liệu chuẩn hóa, bản đồ lịch sử tương tác, học tập chủ động (Ghi chú/Ink, Mindmap, Flashcards SM-2, Quiz) và trợ lý AI bám sát nguồn tư liệu kiểm duyệt (Strict RAG). Hệ thống phục vụ **5 nhóm tác nhân**:

| Tác nhân | Mã vai trò | Mô tả quyền hạn cốt lõi |
| :--- | :--- | :--- |
| **Khách (Guest)** | — | Duyệt công khai kho tư liệu (`/bai-viet`), Dòng thời gian (`/dong-thoi-gian`), Bản đồ lịch sử 2D (`/ban-do-lich-su`), Đề công khai, Sử Gia AI, Bản đồ khái niệm SEM; tạo ghi chú cục bộ bằng `x-guest-id`. |
| **Người học (Learner)** | `USER` | Kế thừa quyền Khách; đăng ký lộ trình, học bài học đa khối, lưu phiên thi Redis, xem lịch sử làm bài, Ghi chú/Highlight/Ink đồng bộ tài khoản, Flashcard SM-2, Mindmap Studio, sinh học liệu AI từ `ai-sources`, Gamification (XP/Streak/Huy hiệu), Blog/Cộng đồng & Thông báo realtime. |
| **Biên tập viên (Editor)** | `MODERATOR` | Tạo và sửa bản nháp (`DRAFT`) Bài viết, Bài học, Đề/Câu hỏi, Dòng thời gian & Bản đồ lịch sử; gửi duyệt (`PENDING_REVIEW`); xem hàng chờ báo cáo; không tự xuất bản và không tự duyệt bài của mình. |
| **Quản lý nội dung (Reviewer)** | `ADMIN` | Duyệt/từ chối độc lập 2 người (*4-eyes*: `approvedBy ≠ createdBy`) và lưu trữ/xuất bản lại `Article`, `Lesson`, `Timeline`; lưu trữ `Quiz`; duyệt/khôi phục `ContentRevision`; đọc `ReviewQueue`; CRUD `Category`/`Tag`/`Topic`; đồng duyệt `Blog`, `LearningPath`/`CurriculumTrack` & cấu hình XP/Cấp bậc Học giả. |
| **Quản trị hệ thống** | `SUPERADMIN` | Quản trị tài khoản/vai trò (`USER`), ghim bài nổi bật trang chủ (`PATCH /articles/:id/featured`), theo dõi `/metrics`, đồng duyệt `Blog` (`/blog/review`, `/blog/manage`), `LearningPath`/`CurriculumTrack` & cấu hình `Gamification` XP/Rank; **không** trực tiếp tạo/sửa/duyệt/lưu trữ/xóa `Article`, `Lesson`, `Timeline` biên tập. |

## A.2. Quy trình nghiệp vụ (As-Is & To-Be)

- **Quy trình hiện trạng (As-Is):** [diagrams/process/proc-01-as-is.mmd](./diagrams/process/proc-01-as-is.mmd) — Tư liệu lịch sử phân mảnh, đọc thụ động thiếu công cụ ghi nhớ, AI phổ thông dễ sai lệch niên đại do không gắn sử liệu kiểm duyệt.
- **Quy trình đề xuất (To-Be):** [diagrams/process/proc-02-to-be.mmd](./diagrams/process/proc-02-to-be.mmd) — Khép kín vòng đời Biên tập (*4-eyes*) → Xuất bản & đồng bộ RAG → Tra cứu / Bản đồ / Lộ trình → Học chủ động (Quiz, SM-2, Mindmap) → Phản hồi tiến độ Gamification.

## A.3. 14 Quy tắc nghiệp vụ cốt lõi (Business Rules)

| Mã | Quy tắc nghiệp vụ | Cơ chế cưỡng chế trong hệ thống |
| :---: | :--- | :--- |
| **BR-01** | Tách quyền tạo và duyệt bài (*4-eyes approval*) | `ContentStatusStateMachine`: `MODERATOR` không tạo thẳng `PUBLISHED`; `approvedBy ≠ createdBy`. |
| **BR-02** | Từ chối duyệt bắt buộc có lý do | `rejection_reason` bắt buộc (`400 Bad Request` nếu rỗng) cho Article, Lesson, Timeline, LearningPath, CurriculumTrack, BlogPost. |
| **BR-03** | Quản trị vòng đời Lưu trữ (`ARCHIVED`) | Chỉ lưu trữ được bài đang xuất bản (`PUBLISHED → ARCHIVED`, do `ADMIN` thực hiện; không lưu trữ `DRAFT` hay tạo thẳng `ARCHIVED`). Từ `ARCHIVED` **chỉ** được `ARCHIVED → PUBLISHED` (Reviewer xuất bản lại) hoặc `ARCHIVED → PENDING_REVIEW` (gửi duyệt lại); **chặn cứng `ARCHIVED → DRAFT`** (`400 BadRequestException: ARCHIVED_REPUBLISH_ONLY`). |
| **BR-04** | Khóa điều kiện tiên quyết DAG | `PathPrerequisitePolicy` phát hiện chu trình (`A → B → A`, `A → B → C → A`) trước khi lưu lộ trình. |
| **BR-05** | Quyền ghi danh lộ trình học | Chặn đọc bài học thuộc lộ trình khi chưa đăng ký (`403 NOT_ENROLLED`); khóa bài sau đến khi đạt `passScore`. |
| **BR-06** | Đề thi công khai ẩn đáp án | `/public/quizzes` không trả đáp án đúng; toàn bộ chấm điểm thực hiện phía máy chủ (Server-side grading). |
| **BR-07** | Chống gian lận/farm điểm XP | Giao dịch Prisma dùng `dedupKey` duy nhất đảm bảo mỗi bài viết/bài học chỉ cộng XP lần đầu hoàn thành. |
| **BR-08** | Lặp lại ngắt quãng SM-2 chuẩn | `Sm2Scheduler` tính `easeFactor`, `intervalDays`, `repetitions`, `nextReviewAt` theo mức nhớ (Again/Hard/Good/Easy). |
| **BR-09** | Phân quyền tài nguyên cá nhân & RBAC 4 tầng | Xác minh `ownerId = req.user.userId` cho Note/Mindmap/Flashcard; `cms-rbac.policy.ts` & `content-ownership.policy.ts` khóa thao tác CMS. |
| **BR-10** | Cô lập ghi chú Khách vãng lai | Dùng `x-guest-id` tách biệt; thiếu cả JWT lẫn `guestId` trả `[]`, không rò rỉ ghi chú người khác. |
| **BR-11** | Chống trùng lặp báo cáo vi phạm | Báo cáo cùng nội dung từ cùng người dùng lần thứ 2 trả `409 Conflict`. |
| **BR-12** | Chống chu trình phân loại cây | `Topic` và `Category` tự tham chiếu kiểm tra Anti-Cycle trong `$transaction` khi gán cha/sắp xếp lại. |
| **BR-13** | Bám nguồn nghiêm ngặt cho Sử Gia AI (Strict RAG) | Chỉ trả lời kiến thức lịch sử khi `groundedInCorpus = true` từ Vertex AI RAG corpus `PUBLISHED` kèm trích dẫn `[1]`, `[2]`; từ chối ngoài phạm vi. |
| **BR-14** | An toàn dữ liệu & chống XSS | Backend dùng `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`; Frontend làm sạch HTML qua `sanitizeRichHtml` (`DOMPurify`). |

## A.4. Danh mục 32 Use Case (`UC01–UC32`) ánh xạ 38 kịch bản tuần tự

| Mã UC | Tên chức năng | Tác nhân chính | Kịch bản tuần tự | Đặc tả Sequence đã tracked |
| :---: | :--- | :--- | :---: | :--- |
| `UC01` | Đăng ký và xác thực email (OTP 6 số) | Khách | `UC001` | — (`auth.controller.ts`) |
| `UC02` | Đăng nhập bằng Email hoặc Google OAuth 2.0 | Khách | `UC002` | — (`google-oauth.flow`) |
| `UC03` | Đặt lại mật khẩu qua OTP | Khách | `UC003` | — (`auth.controller.ts`) |
| `UC04` | Quản lý hồ sơ và phiên đăng nhập | Người học | `UC004`, `UC005` | — (`account.controller.ts`) |
| `UC05` | Tra cứu, lọc và tìm kiếm tư liệu đa trục | Khách, Người học | `UC006`, `UC008` | [phase1-public-landing-api-sequence.md](../phase1-public-landing-api-sequence.md) |
| `UC06` | Đọc, đánh dấu đã đọc và lưu bài viết | Khách, Người học | `UC007`, `UC009` | [phase7-public-detail-pages-sequence.md](../phase7-public-detail-pages-sequence.md) |
| `UC07` | Khám phá Dòng thời gian & xem chi tiết giai đoạn | Khách, Người học | `UC010`, `UC011` | [category-timeline-cms-refactor-sequence.md](../category-timeline-cms-refactor-sequence.md) |
| `UC08` | Khám phá Bản đồ lịch sử 2D tích hợp dòng thời gian | Khách, Người học | `UC012`, `UC013` | [unified-media-and-horizontal-timeline-sequence.md](../unified-media-and-horizontal-timeline-sequence.md) |
| `UC09` | Xem chương trình học và đăng ký lộ trình | Khách, Người học | `UC014` | [phase5-6-lesson-graph-review-newsletter-sequence.md](../phase5-6-lesson-graph-review-newsletter-sequence.md) |
| `UC10` | Học và hoàn thành bài học tương tác (14 khối) | Người học | `UC015` | [row-section-text-wrap-sequence.md](../row-section-text-wrap-sequence.md) |
| `UC11` | Theo dõi tiến độ và nhật ký học tập | Người học | `UC015` | — (`learner.controller.ts`) |
| `UC12` | Làm đề, nộp bài và nhận điểm phía máy chủ | Khách, Người học | `UC016`, `UC017` | [phase10-standalone-quiz-management-sequence.md](../phase10-standalone-quiz-management-sequence.md) |
| `UC13` | Xem lời giải, lịch sử làm bài và ôn câu sai | Người học | `UC017`, `UC018` | [phase10-standalone-quiz-management-sequence.md](../phase10-standalone-quiz-management-sequence.md) |
| `UC14` | Quản lý câu hỏi (7 dạng), bộ đề & phổ điểm | Biên tập viên, Quản lý ND | `UC035` | [phase10-standalone-quiz-management-sequence.md](../phase10-standalone-quiz-management-sequence.md) |
| `UC15` | Ghi chú, tô sáng (Highlight) & bút vẽ Ink | Khách, Người học | `UC009` | [personal-bookshelf-and-notes-sequence.md](../personal-bookshelf-and-notes-sequence.md) · [ink-drawing-and-toolbar-sequence.md](../ink-drawing-and-toolbar-sequence.md) |
| `UC16` | Tạo và chỉnh sửa Mindmap Studio | Người học | `UC020`, `UC026` | [mindmap-sequence.md](../mindmap-sequence.md) |
| `UC17` | Tự kiểm tra Active Recall bằng Mindmap | Người học | `UC020` | [mindmap-sequence.md](../mindmap-sequence.md) |
| `UC18` | Quản lý và ôn thẻ ghi nhớ theo SM-2 | Người học | `UC019`, `UC025` | [flashcards-sm2-sequence.md](../flashcards-sm2-sequence.md) |
| `UC19` | Quản lý mục tiêu & theo dõi thành tích Gamification | Người học | `UC022`, `UC023` | [gamification-ranks-xp-config-sequence.md](../gamification-ranks-xp-config-sequence.md) |
| `UC20` | Hỏi đáp lịch sử cùng Trợ lý Sử Gia AI (RAG) | Khách, Người học | `UC024` | [AI_CHATBOX_PLAN.md](../AI_CHATBOX_PLAN.md) |
| `UC21` | Khám phá Bản đồ khái niệm ngữ nghĩa (SEM) | Khách, Người học | `UC021` | [spatial-concept-canvas-sequence.md](../spatial-concept-canvas-sequence.md) |
| `UC22` | Xem, đăng bài Blog & theo dõi tác giả | Khách, Người học | `UC027`, `UC028` | [author-follow-sequence.md](../author-follow-sequence.md) |
| `UC23` | Tương tác bài viết và thảo luận hỏi đáp | Người học | `UC029` | — (`discussion.controller.ts`) |
| `UC24` | Báo cáo vi phạm và kiểm duyệt bằng AI Sentinel | Người học | `UC030`, `UC036` | — (`moderation-ai.service.ts`) |
| `UC25` | Nhận thông báo realtime & xử lý hàng chờ báo cáo | Người học, Quản lý ND, QTHT | `UC030`, `UC036` | — (`notification.controller.ts`) |
| `UC26` | Soạn thảo và gửi duyệt bài viết, bài học | Biên tập viên, Quản lý ND | `UC032` | [block-builder-catalog-and-css-refactor-sequence.md](../block-builder-catalog-and-css-refactor-sequence.md) |
| `UC27` | Quản lý lộ trình, chương học & điều kiện xuất bản | Biên tập viên, Quản lý ND, QTHT | `UC033` | [phase8-cms-detail-and-edit-modals-sequence.md](../phase8-cms-detail-and-edit-modals-sequence.md) |
| `UC28` | Biên tập Dòng thời gian và Bản đồ lịch sử | Biên tập viên, Quản lý ND | `UC034` | [category-timeline-cms-refactor-sequence.md](../category-timeline-cms-refactor-sequence.md) |
| `UC29` | Duyệt, từ chối và xuất bản nội dung (*4-eyes*) | Quản lý ND, QTHT | `UC036` | [phase5-6-lesson-graph-review-newsletter-sequence.md](../phase5-6-lesson-graph-review-newsletter-sequence.md) |
| `UC30` | Quản lý lịch sử phiên bản nội dung (`ContentRevision`) | Biên tập viên, Quản lý ND (`ADMIN` duyệt/khôi phục) | `UC032`, `UC036` | [public-author-and-timestamps-sequence.md](../public-author-and-timestamps-sequence.md) |
| `UC31` | Quản lý chuyên mục, chủ đề (`Topic`) và thẻ (`Tag`) | Staff đọc; `ADMIN` tạo/sửa/xóa | `UC031` | [topic-hierarchy-sequence.md](../topic-hierarchy-sequence.md) · [topic-reorder-sequence.md](../topic-reorder-sequence.md) |
| `UC32` | Quản trị người dùng, `/metrics`, ghim nổi bật & cấu hình XP | `SUPERADMIN` (`USER`/`FEATURE`/`/metrics`); `ADMIN`+`SUPERADMIN` (XP/Rank) | `UC037`, `UC038` | [gamification-ranks-xp-config-sequence.md](../gamification-ranks-xp-config-sequence.md) |

## A.5. 10 Yêu cầu phi chức năng (NFR)

| Mã | Nhóm chất lượng | Chỉ tiêu mục tiêu | Giải pháp & Trạng thái hiện tại |
| :---: | :--- | :--- | :--- |
| **NFR-01** | Hiệu năng API | `p95 ≤ 1.000 ms`, `0` lỗi `5xx` dưới `10 VUs` | Load smoke CI `p95 = 21,98–106,47 ms`, `0` lỗi `5xx` (**Đạt**). |
| **NFR-02** | Bảo mật xác thực & đầu vào | Chống brute-force, XSS, Open Redirect, lộ secret | JWT rotation + RateLimit Redis, DOMPurify, `ValidationPipe`, Gitleaks `v8.30.1` (**Đạt**). |
| **NFR-03** | Khả năng mở rộng & Chi phí | Auto scale-to-zero, chi phí thấp | Cloud Run `min=0, max=10` + Redis `e2-micro` Docker nội bộ VPC (**Đạt**). |
| **NFR-04** | Khả năng tương thích giao diện | Responsive Desktop/Tablet/Mobile | Kiểm thử `1440×1080`, `768×1024`, `390×844` không tràn ngang (**Đạt**). |
| **NFR-05** | Độ tin cậy & Diễn tập phục hồi | Rollback nhanh, PITR CSDL | Tag `<SHA8>` Artifact Registry + rollback Cloud Run diễn tập `21,01 s` (**Đạt**). |
| **NFR-06** | Giám sát & Cảnh báo | Phát hiện sớm sự cố / `5xx` | Uptime Check HTTPS đa vùng (`period = 900s` để tối ưu scale-to-zero) + cảnh báo `hisgo_backend_5xx` + `/metrics` (ghi nhận độ trễ cold start so với mục tiêu `60s`). |
| **NFR-07** | Khả năng bảo trì mã nguồn | `0` lỗi lint/typecheck, ít trùng lặp | ESLint/SonarJS `0/0`, `jscpd ≤ 2,01%`, `knip` `0`, SOLID/Facade (**Đạt**). |
| **NFR-08** | Độ tin cậy kiểm thử | Độ phủ `≥ 70%`, tự động hoá `≥ 70%` | BE `86,39%`, FE `88,06%`, RTM `97,44%` (**Đạt**). |
| **NFR-09** | Cô lập lỗi AI | Lỗi quota/timeout không làm sập luồng chính | Fallback an toàn cho Sử Gia AI, AI Sentinel, Flashcard/Mindmap AI (**Đạt**). |
| **NFR-10** | Khả năng sử dụng (Usability) | Tỷ lệ hoàn thành `≥ 90%`, SUS `≥ 80` | Thực nghiệm 2 vòng: hoàn thành `100%`, SUS `81,79 → 84,50` (**Đạt**). |

---

# PHẦN B — ĐẶC TẢ THIẾT KẾ HỆ THỐNG (SDD)

## B.1. Kiến trúc tổng thể & Triển khai

- **Sơ đồ ngữ cảnh (System Context):** [diagrams/architecture/context-diagram.mmd](./diagrams/architecture/context-diagram.mmd)
- **Sơ đồ kiến trúc thành phần 4 tầng:** [diagrams/architecture/system-architecture.mmd](./diagrams/architecture/system-architecture.mmd)
- **Sơ đồ triển khai hạ tầng Production trên GCP:** [diagrams/architecture/deployment-architecture.mmd](./diagrams/architecture/deployment-architecture.mmd)

### Phân rã mô-đun thực tế trên nhánh `main` (`2124203`)

- **Backend (`backend/src/` — `29` thư mục: `28` domain modules + `common`):**
  `ai-assistant`, `ai-sources`, `article`, `auth`, `blog`, `category`, `common`, `content-revision`, `dashboard`, `discussion`, `flashcard`, `gamification`, `learner`, `learning-path`, `lesson`, `metrics`, `mindmap`, `moderation`, `note`, `notification`, `public-content`, `quiz`, `realtime`, `saved-material`, `tag`, `timeline`, `topic`, `upload`, `user`.
- **Frontend (`frontend/src/features/` — `33` features):**
  `account`, `ai-assistant`, `ai-sources`, `articles`, `author-directory`, `blog`, `blog-management`, `community`, `curriculum`, `dashboard`, `discussions`, `flashcards`, `gamification`, `guided-tour`, `historical-map`, `landing`, `lessons`, `mindmap`, `moderation`, `notes`, `period-detail`, `public-articles`, `public-curriculum`, `quiz`, `reading-aids`, `review`, `revisions`, `saved-materials`, `search`, `tags`, `timelines`, `topics`, `users`.

## B.2. Thiết kế Cơ sở dữ liệu (PostgreSQL 17 + `pgvector` + Prisma 7)

Hệ thống sở hữu **`51` model (bảng)**, **`33` enum** và **`50` SQL migrations** tại `backend/prisma/`, được mô hình hóa thành 5 cụm ERD:

1. [erd-01-auth-and-profile.mmd](./diagrams/erd/erd-01-auth-and-profile.mmd) — Xác thực, Tài khoản, Phiên & Phân quyền.
2. [erd-02-knowledge-cms.mmd](./diagrams/erd/erd-02-knowledge-cms.mmd) — Bài viết, Chuyên mục, Chủ đề, Thẻ, Dòng thời gian, Bản đồ lịch sử 2D & `ContentRevision`.
3. [erd-03-curriculum-quiz.mmd](./diagrams/erd/erd-03-curriculum-quiz.mmd) — Mạch học, Lộ trình, Chương, Bài học, Đề thi & Câu hỏi 7 dạng.
4. [erd-04-learner-tools.mmd](./diagrams/erd/erd-04-learner-tools.mmd) — Ghi chú/Highlight/Ink, Tài liệu đã lưu, Flashcard SM-2, Mindmap & Gamification.
5. [erd-05-community-moderation.mmd](./diagrams/erd/erd-05-community-moderation.mmd) — Blog dài/nhanh, Bình luận, Theo dõi tác giả, Thảo luận Q&A, Thông báo & Báo cáo kiểm duyệt.

**6 trường bổ sung đã đồng bộ giữa báo cáo và Prisma schema:**
- `curriculum_tracks.rejection_reason` (`TEXT NULL`), `learning_paths.rejection_reason` (`TEXT NULL`), `blog_posts.rejection_reason` (`TEXT NULL`)
- `questions.created_by` (`TEXT NULL`), `quizzes.created_by` (`TEXT NULL`), `quizzes.status` (`ENUM QuizStatus DEFAULT ACTIVE NOT NULL`)

## B.3. Kiến trúc 5 tính năng AI & Strict RAG Pipeline v2 (PR `#69`)

```text
Người dùng hỏi câu hỏi
   │
   ▼
[1] Query Rewriting / Conditional Query Decomposition (rag-query-rewrite.ts)
    • Câu hỏi ngắn/rõ → chuẩn hóa ngữ cảnh; câu hỏi so sánh/đa thực thể → tách sub-queries
    • Timeout fallback: giữ nguyên câu hỏi gốc (`fallback: message`), không ghép nhầm lượt cũ
   │
   ▼
[2] Vertex AI RAG Engine Retrieval (hisgo-corpus)
    • Chỉ nạp bài viết PUBLISHED (format Markdown bảo toàn bảng so sánh, hồ sơ nhanh, nguồn tham khảo)
    • Bật Semantic Reranking (`semantic-ranker-default@latest`)
   │
   ▼
[3] Strict Prompt V2 + Evidence Validation (ai-assistant.constant.ts & ai-assistant.rag.ts)
    • Phân loại (isHistoricalScope, groundedInCorpus, isConversational)
    • Chống đánh tráo trọng tâm ("đầu tiên", "cuối cùng", "sớm nhất")
    • Bắt buộc gắn trích dẫn [1], [2] hỗ trợ trực tiếp từng ý; từ chối ngoài phạm vi
   │
   ▼
[4] Cô lập lỗi & Fallback an toàn (google-ai.service.ts)
    • Trả JSON chuẩn cho Frontend (reply, suggestedLinks, quickActions)
```

Bốn tính năng AI còn lại (**SEM**, **Flashcard AI**, **Mindmap AI**, **AI Sentinel**) được cô lập riêng, trong đó Flashcard AI và Mindmap AI sử dụng `AiSourceResolverService` (`backend/src/ai-sources/`) để bám sát đích danh tài liệu người học chọn.

## B.4. Các Design Patterns & Quyết định kiến trúc chính (ADR)

| Quyết định / Pattern | Lý do lựa chọn & Đánh đổi |
| :--- | :--- |
| **Strategy / Factory Pattern** | Áp dụng cho `QuizQuestionValidator`, `ProgressionStrategyFactory`, `TimelineTreeStrategy`, `NoteAnchorStrategy`, `ComparisonTableStrategy`, `MindmapRecallStrategy` giúp mở rộng loại câu hỏi/khối mà không sửa mã lõi (OCP). |
| **State Machine (`ContentStatusStateMachine`)** | Cưỡng chế vòng đời `DRAFT → PENDING_REVIEW → PUBLISHED ⇄ ARCHIVED` (từ `ARCHIVED` chỉ sang `PUBLISHED` hoặc `PENDING_REVIEW`, **chặn `ARCHIVED → DRAFT`**) và duyệt độc lập 2 người (*4-eyes*). |
| **Composition Root / IoC (`CmsFeatureSlots`)** | Phá vỡ `11/12` vòng phụ thuộc chéo giữa các module Frontend (chỉ còn 1 chu trình nhẹ `TD-01`). |
| **Facade Pattern (`services/entities/*`)** | Cô lập gọi REST API và unwrap response envelope `{ statusCode, data }` khỏi UI React components. |
| **Redis 7 Docker trên GCE `e2-micro`** | Tự vận hành trong VPC nội bộ thay vì Google Memorystore, giảm ~80% chi phí vận hành mà vẫn đáp ứng đầy đủ BullMQ/Throttle/Cache. |
| **Cloudflare R2 + Cloudinary fallback** | Ưu tiên R2 (miễn phí egress) cho media bài viết/bài học, tự động chuyển đổi dự phòng sang Cloudinary khi cần. |
| **Static GeoJSON + MapLibre GL JS** | Tối ưu thời gian tải lần đầu cho 11 bản đồ lịch sử 2D (`139` ghim, `34` vùng ranh giới, `47` tuyến diễn tiến). |
