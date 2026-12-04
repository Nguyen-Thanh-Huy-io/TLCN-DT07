# 🗺️ BẢN ĐỒ KIẾN TRÚC & ĐIỀU HƯỚNG DỰ ÁN (PROJECT MAP)
> **Dự án:** HISGO — Nền tảng học & tra cứu lịch sử Việt Nam & Thế giới (`D:\Fullit\TLCN\TLCN-DT07`)
> **Stack:** Backend NestJS 11 + Prisma 7 (PostgreSQL + pgvector) + Redis/BullMQ + Socket.IO + Vertex AI RAG · Frontend Next.js 16 (App Router, React 19, Tailwind CSS v4, TipTap 3, React Flow `@xyflow/react` + Dagre)
> **Mục đích:** Chỉ đúng vị trí file (Frontend ⇄ Backend), sơ đồ phụ thuộc module (CodeGraph), bảng API và hạ tầng kiểm thử/CI để tra cứu nhanh mà không cần quét lại toàn repo.
> **Đối chiếu trực tiếp 100% codebase & `hisgo-codegraph.html` ngày 2026-12-02:**
> - **Tổng quy mô repo:** `1.021` file (`1.018` tracked + `3` file lớp SEM Bản đồ Khái niệm đang phát triển).
> - **Backend (`backend/src/`):** **270 file code `.ts`** (29 nhóm module: `root`, `common`, `realtime` + 26 domain module) + **80 file unit test (`.spec.ts`)**; `backend/test/` có **12 suite API Integration E2E (`.e2e-spec.ts`)** + `test/perf/load-smoke.mjs`; `backend/prisma/` gồm **22 schema `.prisma`**, **32 migrations SQL**, **13 seed scripts** và pipeline xuất RAG (`backend/prisma/rag/`, 9 file).
> - **Frontend (`frontend/src/`):** **352 file** (**344 file `.ts/.tsx`** + **7 file `.css`** + `favicon.ico`), chia thành **28 feature modules** (`features/*`), **37 route `app/**/page.tsx`**; kiểm thử gồm **35 file unit test Vitest** (`frontend/tests/unit/`) + **10 suite Playwright E2E TypeScript** (`frontend/tests/e2e/`).
> - **Đồ thị phụ thuộc (CodeGraph):** **76 nhóm module** (`29 BE + 47 FE`), `2.415` liên kết cấp file, `381` liên kết cấp module. Đã phá vỡ **11 vòng lặp module** (chỉ còn duy nhất `BE: common ⇄ BE: content-revision`).
> - **Các nâng cấp mới nhất đã hợp nhất (2026-11-28 → 2026-12-02):**
>   - **Kiến trúc & Phá vòng lặp:** Tách `backend/src/realtime/` (`BlogGateway`), thêm Composition Root IoC (`CmsFeatureSlots.tsx` + `CmsFeatureSlotsRegistrar.tsx`), `NavigationFacade` (`services/navigation/navigation-strategy.service.ts`), `types/quiz.types.ts`, `components/common/CurriculumSidePanel.tsx`.
>   - **CMS Governance & Clean Schema:** `ContentStatusStateMachine` tập trung cho 6 model CMS, `ContentReviewListener` (Observer gửi In-App + Email khi duyệt/từ chối), `LearningPath` publish gate, **Category 100% động** (xoá bỏ mọi slug gốc cứng), xoá 7 cột legacy & MFA (`20261201100000_drop_legacy_columns_and_mfa`), làm gọn `Article.metadata` chỉ còn `{ aliases, sources }`.
>   - **Block Builder & Media tương tác:** Bổ sung khối `COMPARISON_TABLE` (`InteractiveComparisonTableView.tsx` + `comparison-table.strategy.ts`), Studio Video tương tác theo mốc giây (`InteractiveVideoBlockView.tsx`), Studio Ảnh tương tác Hotspots + Xưa ⇄ Nay (`InteractiveImageBlockView.tsx`), chuyển cấu hình sang Right Inspector (`InteractiveBlockInspectors.tsx`).
>   - **Mindmap & Spatial Concept Canvas thế hệ mới:** Chuyển hoàn toàn sang **React Flow (`@xyflow/react`) + Dagre + `html-to-image`** (`MindmapFlowStage.tsx`, `mindmap-export-image.util.ts`), bổ sung **Active Recall** và **lớp ngữ nghĩa quan hệ SEM** (`SpatialRelationEdge.tsx`, `concept-sem.strategy.ts` với `entityLabel`, `relationLabel`, `relationNote`).
>   - **Auth & Cộng đồng:** Nối giao diện **Google OAuth2** (`GoogleAuthButton.tsx`, `/auth/google/callback`), chuẩn hoá Blog SSR & luồng Cộng đồng.

---

## ⚡ 1. MẸO DÙNG PROMPT NHANH (PROMPT SHORTCUTS)
Thay vì nói chung chung *"Sửa trang bài học"*, hãy copy đúng đường dẫn tương ứng vào prompt:
* **Sửa Thư viện bài viết công khai (`/bai-viet`) & Hộp Bộ lọc dùng chung:**
  `"Xem frontend/src/features/public-articles/ArticleBrowser.tsx, useArticleCatalogFacade.ts, components/filters/PublicContentFilterSections.tsx, CategoryHierarchyFilterSection.tsx và backend/src/public-content/public-article-catalog.service.ts..."`
* **Sửa Dòng thời gian (`/dong-thoi-gian`) & Chi tiết Giai đoạn (`/giai-doan/[slug]`):**
  `"Xem frontend/src/components/timeline/TimelineExplorer.tsx, TimelineChrome.tsx, sk-adapter.ts, features/period-detail/components/PeriodDetailView.tsx, PeriodDetailParts.tsx và backend/src/public-content/public-timeline.service.ts..."`
* **Sửa Trình soạn bài học (Block Builder — 14 loại khối & Media tương tác):**
  `"Xem frontend/src/features/lessons/components/LessonEditor.tsx, facades/useLessonEditorFacade.ts, facades/useLessonBlockManager.ts, components/builder/inspectors/InteractiveBlockInspectors.tsx, components/islands/InteractiveComparisonTableView.tsx, InteractiveImageBlockView.tsx, features/public-curriculum/components/hub/InteractiveVideoBlockView.tsx và backend/src/lesson/lesson.service.ts..."`
* **Sửa Lộ trình học / Chương / Mạch tiến trình (HISGO Studio & `/chuong-trinh-hoc`):**
  `"Xem frontend/src/features/curriculum/components/HisgoStudioView.tsx, useHisgoStudio.ts, studio/ChapterQuizzesModal.tsx, features/public-curriculum/components/PublicCurriculumView.tsx, facades/usePublicCurriculumFacade.ts và backend/src/learning-path/learning-path.service.ts..."`
* **Sửa CMS bài viết lịch sử & Chuyên mục động:**
  `"Xem frontend/src/features/articles/components/ArticleEditor.tsx, ArticleList.tsx, CategoryManager.tsx, services/entities/article.service.ts và backend/src/article/article.service.ts, backend/src/category/category.service.ts..."`
* **Sửa Quy trình duyệt bài, State Machine & Thông báo duyệt:**
  `"Xem backend/src/common/access/content-status.state-machine.ts, content-write.guard.ts, backend/src/notification/content-review.listener.ts, backend/src/dashboard/review-queue.service.ts và frontend/src/features/review/components/ReviewHubView.tsx..."`
* **Sửa Quiz / Ngân hàng câu hỏi / Luyện tập (`/quizzes`, `/luyen-tap`):**
  `"Xem frontend/src/features/quiz/facades/useQuizManagementFacade.ts, usePracticeExam.ts và backend/src/quiz/standalone-quiz.controller.ts, question.controller.ts, public-content/public-quiz.service.ts..."`
* **Sửa Nhật ký & Lịch sử học tập (`/tai-khoan?tab=lich-su`):**
  `"Xem frontend/src/features/account/components/AccountView.tsx, LearnerActivityHistoryPanel.tsx, QuizAttemptReviewModal.tsx và backend/src/learner/learner.service.ts, strategies/learner-history.strategy.ts..."`
* **Sửa Blog, Cộng đồng & Realtime Socket:**
  `"Xem backend/src/blog/blog.service.ts, backend/src/realtime/blog.gateway.ts và frontend/src/features/community/components/CommunityFeed.tsx, features/blog/components/BlogLandingPage.tsx..."`
* **Sửa Kiểm duyệt nội dung (AI Sentinel) & Hàng chờ duyệt hợp nhất (`/review`):**
  `"Xem backend/src/moderation/moderation.service.ts, moderation-ai.service.ts, moderation-report.service.ts, moderation-resolution.service.ts và frontend/src/features/moderation/components/ModerationDashboardView.tsx..."`
* **Sửa Đăng nhập / Đăng ký / Google OAuth2 / Phiên:**
  `"Xem backend/src/auth/auth.service.ts, services/auth-session.service.ts, services/google-oauth.service.ts và frontend/src/services/auth/public-auth.service.ts, components/auth/GoogleAuthButton.tsx, app/auth/google/callback/page.tsx..."`
* **Sửa Lịch sử chỉnh sửa / duyệt bản sửa (Content Revision):**
  `"Xem backend/src/content-revision/content-revision.service.ts, revision-targets.ts và frontend/src/features/revisions/RevisionPanels.tsx, RevisionDiff.tsx..."`
* **Sửa Sơ đồ tư duy (React Flow + Active Recall) & Bản đồ Khái niệm AI + SEM (`/kham-pha-khai-niem`):**
  `"Xem frontend/src/features/mindmap/components/MindmapCanvas.tsx, MindmapFlowStage.tsx, MindmapRecallPopover.tsx, SpatialConceptCanvas.tsx, SpatialRelationEdge.tsx, utils/concept-sem.strategy.ts và backend/src/mindmap/mindmap.service.ts, concept-canvas.service.ts..."`
* **Sửa Ghi chú, Bôi đen & Bút vẽ Ink (`Note`):**
  `"Xem frontend/src/features/notes/components/NoteReaderLayer.tsx, NoteInkLayer.tsx, NoteStickyMarginLayer.tsx, facades/useNoteFacade.ts và backend/src/note/note.service.ts, strategies/note-anchor.strategy.ts..."`
* **Sửa Thẻ ghi nhớ (Flashcards SM-2) & Gamification:**
  `"Xem frontend/src/features/flashcards/components/FlashcardStudySession.tsx, backend/src/flashcard/sm2.scheduler.ts và backend/src/gamification/services/gamification-facade.service.ts, listeners/gamification.listener.ts..."`
* **Sửa Trợ lý Lịch sử Sử Gia AI (Chatbox Vertex AI RAG & Google Grounding):**
  `"Xem frontend/src/features/ai-assistant/components/HisgoAiChatWidget.tsx, services/ai-assistant.service.ts và backend/src/ai-assistant/ai-assistant.service.ts, ai-assistant.rag.ts, ai-assistant.search.ts..."`

---

## 🏗️ 2. TỔNG QUAN LUỒNG CHÍNH & ĐỒ THỊ PHỤ THUỘC (CODEGRAPH)

### 2.1. Luồng điều hướng ứng dụng Frontend (37 routes `app/**/page.tsx`)

```mermaid
flowchart TD
    Layout["frontend/src/app/layout.tsx"] --> ClientLayout["components/layout/ClientLayout.tsx (Public ⇄ CMS + CmsAccessGate + Topbar)"]
    Layout -.-> SlotsReg["app/CmsFeatureSlotsRegistrar.tsx (IoC Composition Root)"]
    ClientLayout -->|Route public| Header["components/hisgo/Header.tsx + HeaderDesktopNav + HeaderMobileDrawer"]
    ClientLayout -->|Route CMS| Sidebar["components/layout/Sidebar.tsx (NavigationFacade)"]

    Header --> Landing["Trang chủ (/)"]
    Header --> Curriculum["Chương trình học (/chuong-trinh-hoc) & Đọc bài (/bai-hoc/[slug])"]
    Header --> ArticlesPublic["Kho tư liệu (/bai-viet) & Trang đọc (/bai-viet/[slug])"]
    Header --> TimelinePublic["Dòng thời gian (/dong-thoi-gian) & Giai đoạn (/giai-doan/[slug])"]
    Header --> BlogPublic["Blog (/blog, /blog/[slug], /blog/create) & Cộng đồng (/cong-dong, /thanh-vien/[username])"]
    Header --> Practice["Luyện tập (/luyen-tap)"]
    Header --> ConceptCanvas["Bản đồ Khái niệm AI + SEM (/kham-pha-khai-niem)"]
    Header --> Account["Tài khoản & Lịch sử học tập (/tai-khoan)"]
    Header --> AuthPages["Đăng nhập (/login), Đăng ký (/dang-ky), Google OAuth (/auth/google/callback)"]
    Header --> AiWidget["Sử Gia AI Chatbox (Global Widget)"]

    Sidebar --> CMS_Home["Tổng quan CMS (/cms)"]
    Sidebar --> CMS_Curriculum["HISGO Studio (/curriculum), Bài học (/lessons/*), Chủ đề (/topics/*)"]
    Sidebar --> CMS_Article["CMS Bài viết (/articles/*), Chuyên mục (/categories), Thẻ (/tags), Dòng thời gian (/timelines/*)"]
    Sidebar --> CMS_Quiz["CMS Đề thi & Ngân hàng câu hỏi (/quizzes)"]
    Sidebar --> CMS_Review["Hàng chờ duyệt hợp nhất (/review)"]
    Sidebar --> CMS_Users["Người dùng (/users) & Huy hiệu (/gamification)"]
```

### 2.2. Kiến trúc phụ thuộc Backend & Luồng sự kiện (từ `hisgo-codegraph.html`)

```mermaid
flowchart LR
    App["BE: root (app.module.ts)"] --> Common["BE: common (37 files · 27 in)"]
    Common <-->|"⚠️ Vòng lặp duy nhất (ContentWriteGuard ⇄ Revision)"| Revision["BE: content-revision (7 files)"]

    Revision --> Article["BE: article"]
    Revision --> Lesson["BE: lesson"]
    Revision --> LP["BE: learning-path"]
    Revision --> Topic["BE: topic"]

    Learner["BE: learner"] --> LP
    Learner --> Lesson
    Learner --> Quiz["BE: quiz"]
    Learner --> Gamif["BE: gamification"]

    Public["BE: public-content"] --> Quiz
    Public --> Lesson
    Public --> Gamif

    Mindmap["BE: mindmap"] --> AiAssist["BE: ai-assistant"]
    Mindmap --> Gamif
    Flashcard["BE: flashcard"] --> Quiz
    Flashcard --> Gamif
    Note["BE: note"] --> Gamif
    Note --> Revision

    Blog["BE: blog"] --> Moderation["BE: moderation"]
    Blog --> Notif["BE: notification"]
    Blog --> Realtime["BE: realtime (BlogGateway)"]
    Moderation --> Realtime
    Moderation --> Notif
    Discussion["BE: discussion"] --> Notif
    Gamif --> Notif
```

### 2.3. Chỉ số CodeGraph — Top Hubs lõi & Top Module lớn nhất
*(Trích xuất từ `hisgo-codegraph.html` — giúp nhận diện vùng có bán kính ảnh hưởng cao trước khi sửa code)*

| Top Module lõi (Hubs — được import nhiều nhất) | In / Out | Files | LOC | Vai trò kiến trúc |
|---|---:|---:|---:|---|
| `FE: constants` (`constants/*`) | 38 / 0 | 5 | 740 | Pure leaf constants (`enums`, `ui-theme`, `routes`, `api-url`, `block-labels`) |
| `FE: services/api.ts` | 29 / 2 | 1 | 168 | HTTP Client trung tâm + auto refresh token 401 |
| `BE: common` (`backend/src/common/*`) | 27 / 1 | 37 | 3.548 | Guards, State Machine, Prisma, Redis, Google AI, Email Queue, Filters |
| `FE: services/auth` | 27 / 1 | 2 | 496 | Quản lý phiên đăng nhập, JWT, OAuth2 state |
| `FE: components/common` | 24 / 8 | 12 | 3.284 | UI lõi + DI Slots (`CmsFeatureSlots`, `CommonUi`, `TreeSelectModal`, `TocDrawer`) |
| `FE: services/entities` | 23 / 5 | 10 | 3.106 | 10 API client CMS & đồ thị dữ liệu landing |
| `FE: services/public` | 21 / 1 | 1 | 450 | Client gọi toàn bộ endpoint `/public/*` |
| `FE: types` (`types/*`) | 12 / 2 | 3 | 440 | DTO & domain types dùng chung (`models`, `quiz.types`, `curriculum-tree.mapper`) |
| `FE: components/icons` & `FE: services/navigation` | 10 / 1 | 1 · 2 | 186 · 468 | Icon SVG thống nhất & `NavigationFacade` + `EcosystemBridgeFacade` |

| Top Module lớn nhất (theo LOC — cần ưu tiên chia nhỏ khi mở rộng) | Files | LOC | File lớn nhất trong module |
|---|---:|---:|---|
| `FE: features/lessons` | 44 | 16.526 | `VideoBlockItemEditor.tsx` (777), `LessonEditor.tsx` (598), `StructuredBlockEditors.tsx` (572) |
| `FE: features/mindmap` *(+2 file SEM mới)* | 34 | ~12.940 | `MindmapNodeCard.tsx` (919), `MindmapNodeInspector.tsx` (884), `MindmapCanvas.tsx` (872), `mindmap-layout.strategy.ts` (864) |
| `FE: features/community` | 20 | 8.301 | `CommunityFeed.tsx` (690), `api.ts` (673), `CommunityProfileParts.tsx` (574) |
| `FE: features/public-curriculum` | 21 | 7.189 | `PublicCurriculumView.tsx` (610), `LessonReaderMainLayout.tsx` (605), `HubReaderParts.tsx` (604) |
| `FE: features/notes` | 16 | 5.496 | `NoteReaderParts.tsx` (580), `NoteReaderLayer.tsx` (558), `NoteStickyMarginLayer.tsx` (491) |
| `FE: features/quiz` | 14 | 5.262 | `QuestionBankViewParts.tsx` (550), `StandaloneQuizEditorModal.tsx` (479), `PracticeQuizParts.tsx` (470) |
| `FE: features/curriculum` | 12 | 5.144 | `useHisgoStudio.ts` (887), `StudioModals.tsx` (844), `ChapterList.tsx` (524) |
| `BE: common` | 37 | 3.548 | `google-ai.service.ts` (498), `redis.service.ts` (351), `google-ai.helper.ts` (274) |
| `BE: auth` | 19 | 3.361 | `google-oauth.service.ts` (775), `auth.controller.ts` (419), `auth-session.service.ts` (395) |
| `BE: mindmap` | 11 | 3.046 | `mindmap-ai.service.ts` (1.556), `concept-canvas.service.ts` (534+) |

---

## 📦 BẢNG ÁNH XẠ NHANH `frontend/src/services/entities/` (TRÁNH NHẦM TÊN FILE)
Toàn bộ API client CMS & dữ liệu dựng trang được gom gọn vào **10 file thực tế** dưới `frontend/src/services/entities/`:

| File thực tế | Các Service / Hàm export chính |
|---|---|
| `article.service.ts` | `ArticleApiService`, `CategoryApiService`, `orderCategoriesByHierarchy`, `CONTENT_STATUS_LABELS` |
| `topic.service.ts` | `TopicApiService`, `TagApiService`, `TimelineApiService` |
| `learner.service.ts` | `LearnerApiService` (tiến độ, đăng ký lộ trình, `getActivityHistory`, `getQuizAttemptReview`), `LessonApiService`, `LearningPathApiService` |
| `quiz.service.ts` | `QuizApiService`, `QuestionApiService` |
| `dashboard.service.ts` | `DashboardApiService`, `BlogApiService`, `DiscussionApiService`, `UserApiService` |
| `content-revision.service.ts` | `ContentRevisionApiService`, `AccountApiService`, `withPendingDraft`, `isRevisionPending` |
| `upload.service.ts` | Re-export `UploadApiService` từ `services/api.ts` |
| `landing-graph.ts` | `loadGraph` (`React.cache`), `buildPeriods` (sort theo `displayOrder` CMS), `comparePeriodOrder`, `collectDescendantTopicIds`, `createPeriodSlugResolver` |
| `landing.service.ts` | `fetchPeriods`, `fetchEvents`, `fetchPeriodBySlug`, `fetchEntityBySlug`, `fetchFigureDirectory`, `fetchLocations`, `mapSummaryToLibraryItem`, `fetchPublicList` |
| `landing.dto.ts` | Kiểu DTO dùng chung cho Landing / Timeline / PeriodDetail / EntityDetail |

---

## 📑 3. CHI TIẾT CÁC PHÂN HỆ (FRONTEND ⇄ BACKEND)

### 3.1. Bài viết lịch sử (`Article`) — CMS & Trang đọc chi tiết
* **Mục đích:** Thực thể tư liệu trung tâm của HISGO. Phân loại qua cây `Category` **100% động** (`parentId`, không còn slug gốc hardcode hay cột `kind`/`datePrecision`). Hồ sơ bổ trợ JSONB (`metadata`) đã làm gọn chỉ còn `{ aliases, sources }`. Quy trình duyệt 2 người tuân thủ `ContentStatusStateMachine` (`DRAFT → PENDING_REVIEW → PUBLISHED/REJECTED → ARCHIVED → DRAFT`) và phiên bản hoá `ContentRevision`.
* **UI CMS (`frontend/src/features/articles/components/`):**
  * `ArticleList.tsx` — danh sách bài viết CMS, lọc theo cây chuyên mục (`TreeSelectModal`), tag, trạng thái (kể cả Lưu trữ), phân trang server; kiêm export `StatusPill` và `YearInput` (hỗ trợ năm TCN).
  * `ArticleEditor.tsx` — trình soạn bài 2 tab, chọn Chuyên mục phân cấp (`CategoryPicker.tsx`), Chủ đề (`TopicParentModalPicker`), Thẻ (`LessonTagPicker`), `aliases` & `sources`.
  * `ContentBlockEditor.tsx` — soạn nội dung bài viết tái sử dụng hạ tầng Block Builder của `features/lessons`.
  * `CategoryManager.tsx` + `CategoryManagerParts.tsx` + `CategoryPicker.tsx` — quản lý & chọn cây Chuyên mục cha→con N cấp động.
* **Trang đọc bài viết công khai (`app/bai-viet/[slug]/page.tsx`):**
  * UI (`frontend/src/components/entity-detail/`): `EntityReader.tsx`, `EntityReaderParts.tsx`, `entity-reader-adapter.ts`, `entity-reader.css` — tích hợp `ReadingAidsPanel`, `ArticleReadCompleteButton`, `NoteReaderLayer` + `NoteInkLayer` + `NoteStickyMarginLayer`, và điều hướng Bài trước / Bài sau theo Dòng thời gian (`ArticleAdjacencyService`).
* **Backend Module:** `backend/src/article/` (`article.controller.ts`, `article.service.ts`, `article-metadata.ts`, `dto/article.dto.ts`) + `backend/src/public-content/article-adjacency.service.ts`.

### 3.2. Phân loại — Category / Topic / Tag
* **Ba trục phân loại tách bạch:**
  1. **Category (`backend/src/category/`):** Bài viết *thuộc loại tư liệu nào* (mỗi `Article` gắn tối đa 1 `categoryId`). **100% động** từ DB (không hardcode danh sách chuyên mục gốc); `resolveRootCategorySlug` leo cây `parentId` chống vòng lặp, chặn xoá khi còn chuyên mục con hoặc bài viết.
  2. **Topic (`backend/src/topic/`):** Nội dung *thuộc thời kỳ / giai đoạn / chuyên đề nào* của môn sử. Cây Composite N tầng (`MAX_DEPTH = 20`), có `eyebrow` (vd *"Bộ Thông sử 15 Tập"*, *"Tập 1 · Chương I"*) và `displayOrder`. `Lesson` gắn bắt buộc 1 Topic; `Article` và `Timeline` gắn tối đa 1 Topic; `Quiz` và `Question` gắn nhiều Topic (`N-N`).
  3. **Tag (`backend/src/tag/`):** Chủ điểm / từ khoá tự do cho `Lesson` (`LessonTag`) và `Article` (`ArticleTag`), cache Redis TTL 3600s.
* **UI CMS:**
  * Chuyên mục: `frontend/src/app/categories/page.tsx` → `features/articles/components/CategoryManager.tsx`.
  * Thẻ Tag: `frontend/src/app/tags/page.tsx` → `features/tags/components/TagList.tsx`.
  * Chủ đề: `app/topics/create/page.tsx`, `app/topics/[id]/page.tsx` → `features/topics/components/TopicEditor.tsx` (+ `TopicEditorParts.tsx`, `TopicEditorFormParts.tsx`, `TopicParentModalPicker.tsx`, `TopicCoverImagePicker.tsx`, `hooks/useTopicEditor.ts`).
* **Header điều hướng công khai (`components/hisgo/`):** `Header.tsx`, `HeaderDesktopNav.tsx`, `HeaderMobileDrawer.tsx`, `Footer.tsx`, `header-navigation.config.ts`, `category-navigation.facade.ts` — dựng Mega-Menu Chuyên mục & Khám phá tự động từ cây Category động trong DB.

### 3.3. Thư viện tư liệu phân trang Server (`/bai-viet`) & Hộp Bộ lọc dùng chung
* **Mục đích:** Trang lưu trữ hợp nhất cho toàn bộ **6.281+ bài viết xuất bản** (`/chuyen-muc/:slug` redirect về `/bai-viet?chuyen-muc=:slug` trong `next.config.ts`).
* **Backend Catalog Engine (`backend/src/public-content/`):**
  * `GET /public/articles/catalog` → `public-article-catalog.service.ts` + `dto/public-article-catalog.dto.ts`: phân trang trực tiếp tại PostgreSQL (`page`, `limit` `24/48/96`, tối đa `100`), sắp xếp Strategy (`FEATURED`, `YEAR_ASC`, `YEAR_DESC`, `NAME`), đồng thời `groupBy` song song trả số lượng thật cho `categoryCounts`, `topicCounts`, `tags`.
* **UI Thư viện (`frontend/src/features/public-articles/`):**
  * `app/bai-viet/page.tsx` (SSR) → `ArticleBrowser.tsx`, `ArticleBrowserParts.tsx`, `useArticleCatalogFacade.ts` (đồng bộ URL bằng `window.history.replaceState` tránh vòng lặp RSC), `article-library.strategy.ts`, `events-library.css`.
  * Nút nổi `Mục lục` mở `components/common/TocDrawer.tsx` lọc theo cây Chủ đề kèm số bài thật.
* **Hộp Bộ lọc dùng chung 100% (`frontend/src/components/filters/`):**
  * `PublicContentFilterSections.tsx` + `CategoryHierarchyFilterSection.tsx` + `ChipFilter.tsx` — tái sử dụng nguyên khối trên cả **3 trang** (`/bai-viet`, `/dong-thoi-gian`, `/giai-doan/[slug]`).

### 3.4. Dòng thời gian (`/dong-thoi-gian`) & Chi tiết Thời kỳ/Giai đoạn (`/giai-doan/[slug]`)
* **CMS Dòng thời gian (`backend/src/timeline/` ⇄ `frontend/src/features/timelines/`):**
  * `app/timelines/`, `create`, `[id]` → `TimelineList.tsx`, `TimelineEditor.tsx`.
  * Mỗi `Timeline` gắn 1 `Topic`, đánh `displayOrder` phân dải chuẩn (`1..35` Lịch sử Việt Nam, `100..129` Lịch sử Thế giới). Mỗi `TimelineNode` hỗ trợ gắn nhiều bài viết qua bảng nối `TimelineNodeArticle` (`N-N`), nhập `year`/`month`/`day`/`endYear` (âm = TCN) và `dateText`.
* **Backend công khai:** `backend/src/public-content/public-timeline.service.ts` — sắp xếp 100% theo `displayOrder` CMS, đính kèm tối đa 15 `previewArticles` và `totalTopicArticles` cho từng giai đoạn.
* **UI `/dong-thoi-gian` (`frontend/src/components/timeline/`):** `TimelineExplorer.tsx`, `TimelineSections.tsx`, `TimelineChrome.tsx`, `TimelineNodes.tsx`, `HorizontalTimelineRuler.tsx`, `sk-adapter.ts`, `timeline-date-formatter.ts`, `sk-timeline.css`.
* **UI `/giai-doan/[slug]` (`frontend/src/features/period-detail/`):** `PeriodDetailView.tsx`, `PeriodDetailParts.tsx`, `utils/period-category-filter.strategy.ts`, `period-detail.css`.

### 3.5. Trang chủ (Landing — `/`) & 3.6. Tìm kiếm toàn cục (`Ctrl/⌘+K`)
* **Landing (`frontend/src/features/landing/`):** `app/page.tsx` → `LandingTopSections.tsx`, `LandingBottomSections.tsx`, `landing.adapter.ts`, `landing.css`.
* **Global Search (`frontend/src/features/search/`):** `GlobalSearch.tsx`, `search-index.ts` — tìm nhanh Article + Timeline + Lesson không dấu tiếng Việt.

### 3.7. Chương trình học, Mạch tiến trình & Lộ trình học (HISGO Studio & `/chuong-trinh-hoc`)
* **Mô hình kiến trúc:**
  * `CurriculumTrack` gom nhiều `LearningPath` theo thứ tự chặng (`stageOrder`); hỗ trợ điều kiện tiên quyết (`prerequisitePathId`, kiểm tra vòng lặp DAG tại `policies/path-prerequisite.policy.ts`), bài thi vượt chặng (`stageExamQuizId`, `stageExamPassScore`) và **cổng kiểm tra điều kiện trước khi xuất bản Lộ trình** (publish gate).
  * Mỗi `Chapter` chứa danh sách bài học (`ChapterLesson`) **và** nhiều đề kiểm tra chương (`ChapterQuiz` N-N với `passScore`, `isRequired`).
  * Chiến lược mở khoá tiến độ tuân thủ Strategy + Factory Pattern tại `backend/src/learning-path/strategies/` (`progression-strategy.factory.ts`, `sequential-progression.strategy.ts`, `free-paced-progression.strategy.ts`, `chapter-progression.evaluator.ts`, `stage-unlock.strategy.ts`).
* **UI CMS (`frontend/src/features/curriculum/`):**
  * `app/curriculum/page.tsx` → `HisgoStudioView.tsx`, `CurriculumExplorer.tsx`, `CurriculumTreeParts.tsx`, `useHisgoStudio.ts`, `useCurriculumTree.ts`, `strategies/node-detail.strategy.tsx` (panel cạnh tách ra `components/common/CurriculumSidePanel.tsx`).
  * `components/studio/`: `StudioPanels.tsx`, `ChapterList.tsx`, `ChapterQuizzesModal.tsx`, `LessonLibraryPanel.tsx`, `StudioModals.tsx`.
* **UI Công khai `/chuong-trinh-hoc` (`frontend/src/features/public-curriculum/`):**
  * `PublicCurriculumView.tsx`, `CurriculumNavigationTabs.tsx`, `CurriculumTrackShowcase.tsx`, `CurriculumTrackRoadmap.tsx`, `CurriculumThematicGrid.tsx`, `CurriculumLibraryBrowser.tsx`, `CurriculumFilterBar.tsx`, `TopicSelectorPopover.tsx`, `TagSelectorModal.tsx`, `journey/LearningJourneyRoadmap.tsx` (+ `LearningJourneyRoadmapParts.tsx`), `facades/usePublicCurriculumFacade.ts`, `strategies/public-curriculum.strategies.ts`, `utils/curriculum-track.util.ts`, `utils/chapter-progression.util.ts`.
* **Backend Module:** `backend/src/learning-path/` (`learning-path.controller.ts`, `learning-path.service.ts`, `dto/`, `policies/`, `strategies/`).

### 3.8. Bài học (`Lesson`) — Block Builder (14 loại khối & Islands tương tác)
* **Mục đích:** Soạn bài học đa phương tiện gồm **14 loại khối** (`LessonBlockType`: `TEXT`, `HEADING`, `IMAGE`, `VIDEO`, `RESOURCE_LINK`, `TIMELINE`, `MAP`, `CHARACTER`, `COMPARISON_TABLE`, `QUIZ`, `SECTION_ROW`, `CALLOUT`, `QUOTE`, `DIVIDER`), trình soạn 2 tab (`INFO` / `CMS`), duyệt 2 người qua `ContentStatusStateMachine`, phiên bản hoá `ContentRevision`.
* **UI CMS (`frontend/src/features/lessons/` — 44 files):**
  * Điều phối: `components/LessonEditor.tsx`, `LessonEditorHeader.tsx`, `LessonHeaderActions.tsx`, `LessonInfoProfileTab.tsx`, `LessonLeftToolSidebar.tsx`, `LessonPreviewContent.tsx`, `LessonMediaManager.tsx`, `LessonTagPicker.tsx`, `TipTapContent.tsx`, `TipTapToolbar.tsx`, `extensions/` (`table.extension.ts`, `typography.extension.ts`).
  * Builder (`components/builder/`): `BlockBuilderCanvas.tsx`, `BlockCardWrapper.tsx`, `BlockPropertyInspector.tsx`, `BasicBlockItemEditors.tsx`, `RichBlockItemEditors.tsx`, `ImageBlockEditorParts.tsx` (Hotspots + Xưa ⇄ Nay + Lightbox), `VideoBlockItemEditor.tsx` (Mốc Popup Câu hỏi/Chú giải theo giây + Cắt đoạn + Chapters), `CalloutBlockItemEditor.tsx`, `StructuredBlockEditors.tsx` (Timeline, `COMPARISON_TABLE` & `SECTION_ROW` 1–4 cột), `BlockAudioAttachmentField.tsx`, `TextAnnotationModal.tsx`.
  * Inspectors (`components/builder/inspectors/`): `TypographyInspectorPanel.tsx`, `TypographyListAndTablePanels.tsx`, `SimpleBlockInspectors.tsx`, `StructuredBlockInspectors.tsx`, **`InteractiveBlockInspectors.tsx`** (cấu hình tập trung cho bảng so sánh, ảnh/video tương tác ở cột phải).
  * Islands & Hạ tầng: `components/islands/InteractiveComparisonTableView.tsx`, `components/islands/InteractiveImageBlockView.tsx`, `components/quiz/QuizQuestionEditors.tsx`, `facades/useLessonEditorFacade.ts`, `facades/useLessonBlockManager.ts`, `plugins/block-plugin.registry.ts`, `plugins/simple-block.plugins.ts`, `strategies/row-layout.strategy.ts`, `hooks/useLessonAnnotations.tsx`, `utils/comparison-table.strategy.ts`, `utils/interactive-media.strategy.ts`, `utils/lesson-toc.util.ts`, `utils/lesson-quiz.util.ts`, `styles/lesson-blocks.css`.
  * **DI Slots phá vòng lặp:** `LessonEditor` / `LessonPreviewContent` không import trực tiếp `features/quiz` hay `features/public-curriculum`, mà gọi `QuestionBankPickerSlot` & `LessonInteractiveIslandsSlot` từ `components/common/CmsFeatureSlots.tsx` (được đăng ký tại `app/CmsFeatureSlotsRegistrar.tsx`).
* **UI Đọc bài học (`/bai-hoc/[slug]` — `features/public-curriculum/components/`):** `PublicLessonReaderView.tsx`, `reader/LessonReaderMainLayout.tsx`, `hub/HubReaderParts.tsx`, `hub/HubLessonQuiz.tsx`, `hub/LessonQuizIslands.tsx`, **`hub/InteractiveVideoBlockView.tsx`**, cùng `features/reading-aids/components/ReadingAidsPanel.tsx` (+ `ReadingAidsParts.tsx`).
* **Backend Module:** `backend/src/lesson/` (`lesson.controller.ts`, `lesson.service.ts`, `strategies/content-normalizer.strategy.ts`, `helpers/slug.helper.ts`, `dto/`).

### 3.9. Người học & Nhật ký Lịch sử học tập (`Learner` — `/tai-khoan?tab=lich-su`)
* **UI (`frontend/src/features/account/components/`):** `LearnerActivityHistoryPanel.tsx` (3 phân mục: *Lịch sử làm đề*, *Bài học đã xong*, *Bài viết đã đọc* — phân trang server), `QuizAttemptReviewModal.tsx` (xem lại chi tiết từng câu đúng/sai/giải thích).
* **Backend (`backend/src/learner/`):** `learner.controller.ts`, `learner.service.ts`, `strategies/learner-history.strategy.ts`, `dto/learner-history.dto.ts`, `learner.constant.ts`.

### 3.10. Ghi chú, Bôi đen & Bút vẽ Ink (`Note` — 16 files FE)
* **UI (`frontend/src/features/notes/`):** `NoteReaderLayer.tsx`, `NoteReaderParts.tsx`, `NoteReaderPopovers.tsx`, `NoteStickyMarginLayer.tsx` (ghi chú dán lề trang), `NoteInkLayer.tsx` + `NoteInkParts.tsx` + `utils/note-ink.util.ts` (vẽ/khoanh trực tiếp bằng bút mực lên tài liệu), `NoteDrawer.tsx` + `NoteDrawerParts.tsx`, `facades/useNoteFacade.ts`, `hooks/useNoteHighlights.ts`, `utils/note-anchor.strategy.ts`, `utils/note-anchor.util.ts`, `utils/note-cluster.util.ts`, `services/note.service.ts`, `constants/note-kind.constants.ts` (+ `SavedNotesPanel.tsx` trong `features/account/`).
* **Backend (`backend/src/note/`):** `note.controller.ts`, `note.service.ts`, `strategies/note-target.strategy.ts`, `strategies/note-anchor.strategy.ts`, `dto/note.dto.ts`.

### 3.11. Lịch sử chỉnh sửa nội dung (`Content Revision`)
* **UI (`frontend/src/features/revisions/`):** `RevisionPanels.tsx`, `RevisionDiff.tsx`.
* **Backend (`backend/src/content-revision/`):** `content-revision.controller.ts`, `content-revision.service.ts`, `content-revision.interceptor.ts`, `revision-targets.ts`, `content-revision.constant.ts` — phiên bản hoá cho 5 loại: `LESSON`, `ARTICLE`, `TOPIC`, `LEARNING_PATH`, `CHAPTER`.

### 3.12. Quiz / Ngân hàng câu hỏi (`/quizzes`) & Trang luyện tập (`/luyen-tap`)
* **CMS (`/quizzes` — `frontend/src/features/quiz/`):** `QuizManagementView.tsx`, `QuestionBankViewParts.tsx`, `StandaloneQuizEditorModal.tsx`, `QuestionBankModal.tsx`, `QuestionBankModalParts.tsx`, `QuestionBankPickerModal.tsx`, `QuestionOptionsEditor.tsx`, `QuizPreviewModal.tsx`, `QuizStatisticsModal.tsx`, `question-modal.helper.ts`, `facades/useQuizManagementFacade.ts`.
* **Luyện tập công khai (`/luyen-tap`):** `app/luyen-tap/page.tsx`, `PracticeQuizParts.tsx`, `facades/usePracticeExam.ts`, `utils/practice-quiz.helper.ts`.
* **Backend (`backend/src/quiz/` & `public-content/public-quiz.service.ts`):** `standalone-quiz.controller.ts`, `question.controller.ts`, `quiz.service.ts`, `question.service.ts`, `quiz-statistics.service.ts`, `quiz-grading.ts`, `quiz-question.public.ts`, `quiz-question.mapper.ts`, `validators/quiz-question.validator.ts` (Strategy Pattern cho 6 loại câu hỏi), `validators/legacy-question.normalizer.ts`.

### 3.13. Blog chuyên khảo (`/blog`) & 3.14. Cộng đồng (`/cong-dong`) & Realtime
* **Blog UI (`frontend/src/features/blog/`):** `BlogLandingPage.tsx`, `BlogLandingParts.tsx`, `BlogBrowser.tsx`, `BlogDetailPage.tsx`, `BlogCreatePage.tsx`, `BlogCreateParts.tsx`, `facades/useBlogCreateFacade.ts`, `utils/blog-metadata.util.ts`. Routes: `app/blog/page.tsx`, `app/blog/[slug]/page.tsx`, `app/blog/create/page.tsx`.
* **Cộng đồng UI (`frontend/src/features/community/` — 20 files):** `CommunityFeed.tsx`, `CommunityProfileView.tsx`, `CommunityProfileParts.tsx`, `CommunityMembersDirectory.tsx`, `CommunitySidebar.tsx`, `ProfileSidebar.tsx`, `PostCardParts.tsx`, `PostActionBar.tsx`, `PostSummaryPane.tsx`, `PostCommentModal.tsx`, `CommentModalParts.tsx`, `CommunityPostMediaGallery.tsx`, `QuickComposer.tsx`, `QuickComposerParts.tsx`, `QuickComposerMediaParts.tsx`, `api.ts`, `community-content.util.ts`, `hooks/` (`useCommunityFeedHooks.ts`, `useCommunityProfile.ts`, `usePostComments.ts`). Routes: `app/cong-dong/page.tsx`, `app/cong-dong/thanh-vien/page.tsx`, `app/cong-dong/thanh-vien/[username]/page.tsx`.
* **Backend (`backend/src/blog/` + `backend/src/realtime/`):** `blog.controller.ts` (`/posts`), `blog.service.ts`, `blog-comment.service.ts`, `blog-interaction.service.ts`, `blog-follow.service.ts`, `blog-mappers.util.ts`; Socket.IO gateway đã tách độc lập tại **`backend/src/realtime/blog.gateway.ts`** + `blog-gateway.module.ts` (phát sự kiện `post:*`, `moderation:updated`, `user:follow-updated`).

### 3.15. Thảo luận bài học (`Discussion`)
* **UI:** `features/discussions/components/DiscussionSection.tsx` (nhúng cuối bài học).
* **Backend:** `backend/src/discussion/` (`discussion.controller.ts`, `discussion.service.ts`, `dto/discussion.dto.ts`).

### 3.16. Kiểm duyệt AI Sentinel (`Moderation`) & 3.17. Thông báo (`Notification`)
* **Moderation:** `features/moderation/` (`ModerationDashboardView.tsx`, `ModerationDashboardParts.tsx`, `useModerationDashboard.ts`, `api.ts`, mở qua `/review?tab=REPORT`) ⇄ `backend/src/moderation/` (`moderation.controller.ts`, `moderation.service.ts`, `moderation-report.service.ts`, `moderation-resolution.service.ts`, `moderation-ai.service.ts`, `moderation.processor.ts`, `moderation-text.util.ts`).
* **Notification:** `components/hisgo/NotificationBell.tsx` ⇄ `backend/src/notification/` (`notification.controller.ts`, `notification.service.ts`, `notification.gateway.ts`, `author-publish.listener.ts`, **`content-review.listener.ts`** lắng nghe `cms.content.reviewed` gửi In-App realtime + Email bất đồng bộ qua `EmailQueueService`).

### 3.18. Xác thực, Google OAuth2 & Trung tâm Tài khoản (`/login`, `/dang-ky`, `/auth/google/callback`, `/tai-khoan`)
* **UI Tài khoản (`frontend/src/features/account/components/`):** `AccountView.tsx` (các tab `PROFILE`, `LEARNING`, `HISTORY` = `lich-su`, `GAMIFICATION`, `BOOKMARKS`, `FLASHCARDS`, `MINDMAPS`, `SECURITY`), `AccountSections.tsx`, `AccountLearningSections.tsx`, `LearnerActivityHistoryPanel.tsx`, `QuizAttemptReviewModal.tsx`, `SavedNotesPanel.tsx`.
* **UI & Auth Services:** `components/auth/GoogleAuthButton.tsx`, `app/auth/google/callback/page.tsx`, `services/auth/public-auth.service.ts`, `services/auth/use-auth-session.ts`, `services/entities/content-revision.service.ts` (`AccountApiService`).
* **Backend (`backend/src/auth/` — 19 files, đã bỏ MFA legacy):** `auth.controller.ts`, `account.controller.ts`, `auth.service.ts`, `account.service.ts`, `services/auth-session.service.ts`, `services/auth-login-security.service.ts`, `services/auth-verification.service.ts`, `services/auth-utils.service.ts`, `services/auth-token-cache.util.ts`, `services/google-oauth.service.ts`, `config/` (`auth.config.ts`, `google-oauth.config.ts`).

### 3.19. Quản lý người dùng (`/users`) & 3.20. Vận hành CMS (`/cms`, `/review`)
* **Users:** `app/users/page.tsx` → `features/users/components/UserList.tsx` (dùng `components/table/DataTable.tsx` + `DataTableFilterModal.tsx`) ⇄ `backend/src/user/` (`SUPERADMIN`).
* **Dashboard:** `app/cms/page.tsx` → `features/dashboard/components/DashboardParts.tsx` (export `DashboardView`) ⇄ `backend/src/dashboard/dashboard.service.ts`.
* **Review Hub hợp nhất 5 luồng:** `app/review/page.tsx` → `features/review/components/ReviewHubView.tsx` (`ReviewList.tsx`, `ArticleReviewList.tsx`, `BlogReviewList.tsx`, `BlogReviewParts.tsx`, `BlogReviewTable.tsx`, `ModerationDashboardView.tsx`, `review.shared.ts`) ⇄ `backend/src/dashboard/review-queue.service.ts`.

### 3.21. Upload file & Prometheus Metrics
* **Backend:** `backend/src/upload/` (`/upload/image`, `/upload/document`, Cloudinary/local) & `backend/src/metrics/` (`/metrics`, `/metrics/json`, `metrics.interceptor.ts`).

### 3.22. Sơ đồ tư duy (Mindmap Studio — React Flow + Active Recall) & Bản đồ Khái niệm AI + SEM (`/kham-pha-khai-niem`)
* **Mindmap Studio (`frontend/src/features/mindmap/` — 34 files, chuyển hoàn toàn sang `@xyflow/react` + `@dagrejs/dagre` + `html-to-image`):**
  * Stage & Canvas: `MindmapCanvas.tsx`, **`MindmapFlowStage.tsx`** (React Flow stage + MiniMap + kéo thả đổi cha), `MindmapTopBar.tsx`, `MindmapLeftToolbar.tsx`, `MindmapNodeCard.tsx`, `MindmapNodeInspector.tsx`, `MindmapStyleSidebar.tsx`, `MindmapReferenceDrawer.tsx`, `MindmapSavedFavoritesPanel.tsx`, `MindmapsSection.tsx`, `AiMindmapPromptModal.tsx`, `ShareMindmapCommunityModal.tsx`, `ExportMindmapFlashcardsModal.tsx`.
  * Layout, Export & Recall: `utils/mindmap-layout.strategy.ts` (Dagre + layout strategies), `utils/mindmap-tree.util.ts`, **`utils/mindmap-export-image.util.ts`** (`html-to-image`), `utils/mindmap-to-flashcards.strategy.ts`, `hooks/use-mindmap-history.ts`, `hooks/use-measured-node-sizes.ts`; **Chế độ Tự kiểm tra (Active Recall):** `MindmapRecallPopover.tsx`, `hooks/use-mindmap-recall-session.ts`, `utils/mindmap-recall.strategy.ts`.
* **Spatial Concept Canvas + Lớp ngữ nghĩa quan hệ SEM (`/kham-pha-khai-niem`):**
  * `app/kham-pha-khai-niem/page.tsx` → `SpatialConceptCanvas.tsx`, `SpatialNodeCard.tsx`, `SpatialCanvasParts.tsx`, `SpatialCanvasToolbar.tsx`, **`SpatialRelationEdge.tsx`** (nhãn cạnh quan hệ có tooltip giải thích `relationLabel` + `relationNote`), **`utils/concept-sem.strategy.ts`** (phối màu bảng tone theo `entityLabel` & cấu hình edge SEM), `utils/concept-canvas-poster.util.ts` (xuất ảnh Poster học thuật), `utils/concept-to-mindmap.adapter.ts`, `services/concept-canvas.service.ts`.
* **Backend (`backend/src/mindmap/`):** `mindmap.controller.ts`, `mindmap.service.ts`, `mindmap-ai.service.ts`, `mindmap-template.strategy.ts`, `concept-canvas.controller.ts` (`POST /public/concept-canvas/explore`), `concept-canvas.service.ts`, `concept-canvas.constant.ts` (Pure Vertex AI RAG + Google Search Grounding, trả về `entityLabel`, `relationLabel`, `relationNote`, `periodLabel`, `prompts`).

### 3.23. Thẻ ghi nhớ SM-2 (`Flashcards`) · 3.24. Gamification · 3.25. Tư liệu đã lưu (`Saved Materials`)
* **Flashcards (`frontend/src/features/flashcards/` ⇄ `backend/src/flashcard/`):** `FlashcardsSection.tsx`, `FlashcardDeckDetail.tsx`, `FlashcardStudySession.tsx`, `AiFlashcardGeneratorModal.tsx`, `services/flashcard.service.ts` ⇄ `flashcard.controller.ts`, `flashcard.service.ts`, `flashcard-ai.service.ts`, `flashcard-ai.helper.ts`, `sm2.scheduler.ts`.
* **Gamification (`frontend/src/features/gamification/` ⇄ `backend/src/gamification/`):** `GamificationSection.tsx`, `GoalAimModal.tsx`, `ArticleReadCompleteButton.tsx`, `cms/GamificationCmsView.tsx`, `cms/AchievementFormModal.tsx` (`app/gamification/page.tsx`) ⇄ `gamification.controller.ts`, `gamification-admin.controller.ts`, `services/` (`gamification-facade`, `gamification-admin`, `streak-stats`, `goal`, `achievement`, `activity-tracker`), `strategies/` (`achievement-metric`, `goal-target`), `listeners/gamification.listener.ts`, `utils/vn-date.util.ts`.
* **Saved Materials (`frontend/src/features/saved-materials/` ⇄ `backend/src/saved-material/`):** `services/saved-material.service.ts`, `utils/saved-material.normalizer.ts` ⇄ `saved-material.controller.ts`, `saved-material.service.ts`.

### 3.26. Trợ lý Lịch sử Sử Gia AI (`ai-assistant`)
* **UI (`frontend/src/features/ai-assistant/`):** `HisgoAiChatWidget.tsx`, `HisgoAiChatWidgetParts.tsx`, `services/ai-assistant.service.ts`, `constants/ai-assistant.constants.ts`.
* **Backend (`backend/src/ai-assistant/`):** `ai-assistant.controller.ts` (`POST /ai-assistant/chat`), `ai-assistant.service.ts`, `ai-assistant.rag.ts` (Vertex AI RAG Corpus `6.288` tài liệu `.md`), `ai-assistant.search.ts` (Google Search Grounding), `ai-assistant.guide.ts`.
* **Pipeline dữ liệu RAG (`backend/prisma/rag/`):** `rag-export.ts`, `rag-export.formatter.ts`, `rag-wiki.ts`, `rag-cloud.ts` (xuất `.md`, upload GCS và đồng bộ Vertex AI RAG Corpus).

---

## 🧱 4. HẠ TẦNG CHUNG, CSDL & CI/CD

### 4.1. Backend `backend/src/common/` (37 files)
* `access/`: `access.constant.ts` (`ROLE_GROUPS`), `access.decorator.ts` (`@RequireRoles`, `@ContentWrite`), `roles.guard.ts`, `content-write.guard.ts`, **`content-status.state-machine.ts`** (bảng chuyển trạng thái tập trung cho 6 model CMS).
* `constants/`: `cache-keys.constant.ts`, `content-review-events.constant.ts`, `follow-events.constant.ts`.
* `config/`: `app.config.ts`, `cors.config.ts`, `swagger.config.ts`, `throttler.config.ts`, `winston.config.ts`.
* `decorators/`: `api-response.decorator.ts`, `api-pagination.decorator.ts`.
* `errors/` & `filters/` & `interceptors/`: `app.error.ts`, `all-exception.filter.ts`, `transform.interceptor.ts`.
* `guards/`: `auth.guard.ts`, `optional-auth.guard.ts`, `custom-throttler.guard.ts`.
* `modules/` & `services/`: `google-ai.module.ts` / `google-ai.service.ts` / `google-ai.helper.ts`, `prisma.service.ts`, `redis.module.ts` / `redis.service.ts`, `queue.module.ts` (`queues/email/email.queue.ts`, `email.processor.ts`), `email.service.ts`, `logger.module.ts` / `custom-logger.service.ts`, `rate-limit.module.ts`, `slug.service.ts`.
* `utils/`: `historical-date.parser.ts` (`formatHistoricalYear`), `slug.util.ts` (`toSlug`), `author-names.ts`.

### 4.2. Cơ sở dữ liệu (`backend/prisma/schema/` — 22 file)
* **Tài khoản & Bảo mật:** `base.prisma`, `enums.prisma`, `auth.prisma` (`authUser`, `authSecurity`), `profile.prisma`, `history.prisma`.
* **Tri thức & Giáo trình:** `article.prisma` (`Category`, `Article`, `ArticleTag`), `topic.prisma`, `tag.prisma`, `timeline.prisma`, `lesson.prisma`, `learningPath.prisma` (`CurriculumTrack`, `LearningPath`, `Chapter`, `ChapterQuiz`, `ChapterLesson`), `quiz.prisma`, `contentRevision.prisma`.
* **Học viên, AI & Cộng đồng:** `learner.prisma`, `note.prisma`, `mindmap.prisma`, `flashcard.prisma`, `gamification.prisma`, `savedMaterial.prisma`, `blog.prisma`, `discussion.prisma`, `notification.prisma`.

### 4.3. Frontend dùng chung
* **HTTP Client & Proxy:** `frontend/src/services/api.ts` (client đi qua `/api-proxy/*` rewrite trong `frontend/next.config.ts`, SSR dùng `BACKEND_INTERNAL_URL` / `INTERNAL_API_BASE_URL`, tự gắn Bearer token & xoay vòng refresh token khi 401).
* **Layout, Điều hướng & Composition Root:** `app/layout.tsx`, `app/CmsFeatureSlotsRegistrar.tsx`, `components/layout/ClientLayout.tsx`, `components/layout/Sidebar.tsx`, `services/navigation/navigation-strategy.service.ts` (`NavigationFacade` + 3 Strategy), `services/navigation/ecosystem-bridge.facade.ts` (`EcosystemBridgeFacade`, `sanitizeInternalHref`, `withAuthRedirect`).
* **UI, Bảng & Bộ lọc dùng chung:** `components/common/` (`CommonUi.tsx`, `CmsFeatureSlots.tsx`, `CurriculumSidePanel.tsx`, `StudyNextStepsCard.tsx`, `TocDrawer.tsx`, `TreeSelectModal.tsx`, `TagFilterModal.tsx`, `MatchingPairsEditor.tsx`, `TextStyleControls.tsx`, `EmojiPickerButton.tsx`, `AuthorFollowButton.tsx`, `AccountCard.tsx`), `components/table/` (`DataTable.tsx`, `DataTableFilterModal.tsx`), `components/filters/` (`PublicContentFilterSections.tsx`, `CategoryHierarchyFilterSection.tsx`, `ChipFilter.tsx`), `components/icons/Icon.tsx`.
* **Hằng số, Kiểu & Tiện ích:** `constants/` (`enums.ts`, `routes.ts`, `api-url.ts`, `ui-theme.ts`, `block-labels.ts`), `types/` (`models.ts`, `quiz.types.ts`, `curriculum-tree.mapper.ts`), `hooks/` (`useEventCategories.ts`, `useLessonMedia.ts`), `utils/common.ts`.

### 4.4. Kiểm thử 5 tầng & Pipeline CI/CD
* **Backend Tests:** `80` unit specs (`backend/src/**/*.spec.ts`, coverage gate ≥ 70%), `12` API integration E2E (`backend/test/*.e2e-spec.ts`), `1` load/rate-limit smoke (`backend/test/perf/load-smoke.mjs`).
* **Frontend Tests:** `35` unit specs Vitest (`frontend/tests/unit/`, coverage gate ≥ 70%), `10` Playwright E2E suites (`frontend/tests/e2e/`: `public-and-auth`, `cms-workflows`, `cms-all-blocks-smoke`, `comprehensive-public-matrix`, `ecosystem-cross-links`, `interactive-comparison-table`, `interactive-media-blocks`, `learner-journeys`, `unified-filters-and-timeline`, `concept-canvas-sem`).
* **CI/CD (`.github/workflows/backend-ci.yml` & `frontend-ci.yml`):** 7 jobs mỗi luồng — `lint-and-unit` (TSC + ESLint + Coverage ≥ 70%) → `integration-e2e-and-perf` / `e2e-playwright` (Postgres `pgvector:pg17` + Redis 7.2) + `build` → `docker-build` (kèm runtime smoke check) → `trivy` (CRITICAL/HIGH scan) → `docker-push` → `deploy-production` (manual release gate). Audit nội bộ thêm `npm run audit` (`eslint` + `jscpd` + `knip`).

---

## 🗄️ 5. BẢNG TRA CỨU ROUTE API BACKEND (ĐANG HOẠT ĐỘNG)

### Nội dung công khai (`/public/*` — `public-content.controller.ts` & `concept-canvas.controller.ts`)
| Endpoint | Method | Chức năng |
|---|---|---|
| `/public/categories`, `/public/categories/:slug` | GET | Danh sách cây chuyên mục động (kèm số bài xuất bản) & chi tiết chuyên mục |
| `/public/articles/catalog` | GET | Thư viện bài viết phân trang Server (`page`, `limit`, `sort`, `q`, `categoryIds`, `topicIds`, `tags`) kèm thống kê facets thật |
| `/public/articles`, `/public/articles/:slug` | GET | Truy vấn bài viết gọn (`category`, `tag`, `q`, `topicIds`, `ids`, `featured`, `limit`) & chi tiết bài viết + bài trước/sau |
| `/public/timelines`, `/public/timelines/:slug` | GET | Danh sách Dòng thời gian (kèm `topic.eyebrow`, `previewArticles`, `totalTopicArticles`, `tags`) & chi tiết |
| `/public/topics`, `/public/topics/:slug` | GET | Cây Chủ đề công khai (phẳng) & chi tiết Chủ đề |
| `/public/tags` | GET | Danh sách Thẻ Tag đang có bài viết xuất bản |
| `/public/lessons` | GET | Thư viện bài học đã xuất bản |
| `/public/blog`, `/public/blog/:slug` | GET | Danh sách & chi tiết bài Blog xuất bản |
| `/public/quizzes`, `/public/quizzes/:id/submit` | GET, POST | Danh sách đề luyện tập (đã lọc đáp án) & nộp bài chấm điểm tại server (`OptionalAuthGuard`) |
| `/public/concept-canvas/explore` | POST | Khám phá Bản đồ Khái niệm AI + lớp SEM (Vertex AI RAG + Google Search Grounding) |

### CMS Nội dung, Giáo trình & Khảo thí
| Endpoint | Method | Chức năng | Controller |
|---|---|---|---|
| `/articles`, `/articles/:id`, `/articles/:id/review` | GET/POST, GET/PATCH/DELETE, PATCH | CRUD & duyệt bài viết lịch sử | `article.controller.ts` |
| `/categories`, `/categories/:id` | GET/POST, GET/PATCH/DELETE | CRUD cây chuyên mục động | `category.controller.ts` |
| `/topics`, `/topics/tree`, `/topics/reorder`, `/topics/:id` | GET/POST, GET, PATCH, GET/PATCH/DELETE | CRUD & sắp xếp cây Chủ đề | `topic.controller.ts` |
| `/tags`, `/tags/:id`, `/lessons/:id/tags` | GET/POST, GET/PATCH/DELETE, GET/POST | CRUD Thẻ Tag & gắn Tag bài học | `tag.controller.ts` |
| `/timelines`, `/timelines/:id` | GET/POST, GET/PATCH/DELETE | CRUD Dòng thời gian & mốc N-N bài viết | `timeline.controller.ts` |
| `/learning-paths`, `/learning-paths/tracks`, `/learning-paths/:id` | GET/POST, GET, GET/PUT/DELETE | CRUD Lộ trình học (có publish gate) & Mạch tiến trình (`CurriculumTrack`) | `learning-path.controller.ts` |
| `/learning-paths/chapters`, `/learning-paths/chapters/:id` | POST, PUT/DELETE | CRUD Chương học | `learning-path.controller.ts` |
| `/learning-paths/chapters/:chapterId/lessons`, `.../reorder` | POST/DELETE, PUT | Gắn/gỡ & sắp xếp bài học trong Chương | `learning-path.controller.ts` |
| `/learning-paths/chapters/:chapterId/quizzes` | PUT | Gắn & sắp xếp danh sách nhiều Đề kiểm tra cho Chương | `learning-path.controller.ts` |
| `/lessons`, `/lessons/slug/:slug`, `/lessons/:id`, `/lessons/:id/review` | POST/GET, GET, GET/PATCH/DELETE, PATCH | CRUD & duyệt bài học Block Builder | `lesson.controller.ts` |
| `/quizzes`, `/quizzes/:id`, `/quizzes/:id/statistics` | GET/POST, GET/PUT/DELETE, GET | CRUD Đề thi độc lập & phổ điểm | `standalone-quiz.controller.ts` |
| `/questions`, `/questions/:id` | GET/POST, GET/PUT/DELETE | CRUD Ngân hàng câu hỏi | `question.controller.ts` |
| `/content-revisions/pending`, `/content-revisions/content/:type/:id`, `.../:revisionId/approve\|reject\|restore` | GET, GET, POST | Hàng chờ & lịch sử phiên bản nội dung | `content-revision.controller.ts` |

### Học viên, Cộng đồng, AI & Quản trị hệ thống
| Endpoint | Method | Chức năng | Controller |
|---|---|---|---|
| `/me/learning`, `/me/learning/paths/:id/enroll` | GET, POST/DELETE | Tổng quan lộ trình & đăng ký học | `learner.controller.ts` |
| `/me/learning/lessons/:slug`, `/me/learning/lessons/:id/complete` | GET, POST | Đọc bài học (kiểm quyền mở khoá) & hoàn thành bài | `learner.controller.ts` |
| `/me/learning/activity-history`, `/me/learning/quiz-attempts/:attemptId` | GET, GET | Nhật ký học tập phân trang & xem lại chi tiết bài làm đề thi | `learner.controller.ts` |
| `/notes`, `/notes/labels`, `/notes/:id` | GET/POST, GET, GET/PATCH/DELETE | Ghi chú, bôi đen & nét vẽ Ink trên văn bản | `note.controller.ts` |
| `/mindmaps`, `/mindmaps/:id`, `/mindmaps/generate-preview` | GET/POST, GET/PUT/DELETE, POST | Sơ đồ tư duy cá nhân & gợi ý AI | `mindmap.controller.ts` |
| `/flashcards/decks`, `.../cards`, `/flashcards/cards/:id/review`, `/flashcards/generate-preview` | CRUD, POST | Thẻ ghi nhớ SM-2 & tạo bộ thẻ bằng AI | `flashcard.controller.ts` |
| `/gamification/overview`, `/gamification/goals`, `/gamification/articles/:id/read-complete` | GET, CRUD, POST | Streak, XP, mục tiêu, huy hiệu & hoàn thành đọc tư liệu | `gamification.controller.ts` |
| `/gamification/admin/*` | CRUD | Quản trị danh mục huy hiệu CMS | `gamification-admin.controller.ts` |
| `/saved-materials`, `/saved-materials/toggle`, `/saved-materials/:kind/:targetId` | GET, POST, DELETE | Tư liệu đã lưu đồng bộ DB | `saved-material.controller.ts` |
| `/ai-assistant/chat` | POST | Trợ lý Sử Gia AI (Vertex AI RAG + Google Search Grounding) | `ai-assistant.controller.ts` |
| `/posts`, `/posts/:slug`, `/posts/:id/*`, `/posts/users/*` | CRUD, POST/PATCH | Blog chuyên khảo, Cộng đồng, bình luận, follow | `blog.controller.ts` |
| `/discussions`, `/discussions/:id`, `/discussions/:id/replies` | GET/POST, GET/DELETE, POST | Thảo luận Q&A cuối bài học | `discussion.controller.ts` |
| `/moderation/reports`, `/moderation/reports/:id/resolve`, `/moderation/scan/:type/:id` | GET, PATCH, POST | Kiểm duyệt vi phạm AI Sentinel | `moderation.controller.ts` |
| `/notifications`, `/notifications/read-all`, `/notifications/:id/read` | GET, PATCH | Thông báo thời gian thực | `notification.controller.ts` |
| `/auth/*`, `/me/profile`, `/me/change-password`, `/me/logout-all` | GET/POST/PATCH | Xác thực JWT + Google OAuth2 PKCE & tự quản tài khoản | `auth.controller.ts`, `account.controller.ts` |
| `/dashboard/overview`, `/dashboard/review-queue` | GET | Tổng quan CMS & Hàng chờ duyệt hợp nhất 5 luồng | `dashboard.controller.ts` |
| `/users`, `/users/:id` | GET/POST, GET/PATCH/DELETE | Quản trị người dùng (`SUPERADMIN`) | `user.controller.ts` |
| `/upload/image`, `/upload/document`, `/metrics`, `/metrics/json` | POST, GET | Tải tệp & Prometheus Metrics | `upload.controller.ts`, `metrics.controller.ts` |

---

## ⚠️ 6. GHI CHÚ KỸ THUẬT & CODEGRAPH HOTSPOTS CẦN LƯU Ý

1. **Vòng lặp phụ thuộc duy nhất còn lại (`BE: common ⇄ BE: content-revision`):** `common/access/content-write.guard.ts` đang import `VERSIONED_MODELS` và `REVISION_DIRECTIVE_KEY` trực tiếp từ `content-revision/`. Khi có dịp refactor, chỉ cần đưa 2 hằng số & interface `RevisionDirective` vào `common/constants/` để đạt **0 vòng lặp module toàn repo**.
2. **File vượt ngưỡng kích thước lớn cần chú ý khi thêm tính năng:**
   * Backend: `mindmap/mindmap-ai.service.ts` (1.556 LOC), `auth/services/google-oauth.service.ts` (775 LOC), `learning-path/learning-path.service.ts` (692 LOC), `blog/blog-follow.service.ts` (689 LOC).
   * Frontend: `mindmap/components/MindmapNodeCard.tsx` (919 LOC), `MindmapNodeInspector.tsx` (884 LOC), `MindmapCanvas.tsx` (872 LOC), `curriculum/components/useHisgoStudio.ts` (887 LOC), `StudioModals.tsx` (844 LOC), `lessons/components/builder/VideoBlockItemEditor.tsx` (777 LOC).
3. **Đồng bộ URL phía Client trên trang danh mục lớn:** Ở `/bai-viet` (`useArticleCatalogFacade.ts`), cập nhật query string bằng `window.history.replaceState` thay vì `router.replace` trong `useEffect` để tránh kích hoạt lại chu kỳ Server Component gây treo `Rendering...`.
4. **Prisma Migration an toàn trên DB dev:** Luôn sinh migration bằng diff schema-to-schema (`--from-schema ... --to-schema prisma/schema`) theo `CLAUDE.md`; toàn bộ schema đã dọn sạch 7 cột legacy & MFA từ `20261201100000_drop_legacy_columns_and_mfa`.
5. **Tối ưu còn mở:**
   * `BlogService.listPosts` vẫn sort điểm trending ở tầng ứng dụng sau `findMany`.
   * `/notes` hỗ trợ khách (`x-guest-id`) nên tự `jwt.verify` mà chưa đối chiếu `tokenVersion` trên Redis.
