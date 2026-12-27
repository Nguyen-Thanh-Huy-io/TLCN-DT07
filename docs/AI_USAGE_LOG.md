# NHẬT KÝ SỬ DỤNG VÀ KIỂM SOÁT LLM / AGENTIC AI (AI USAGE LOG)

- **Xác nhận sử dụng AI trong phát triển phần mềm:** ☑ **Có sử dụng** (áp dụng quy trình kiểm soát 4 lớp & đối chiếu trực tiếp lịch sử Git).
- **Dự án:** Xây dựng hệ thống học lịch sử trực tuyến **HISGO** (`TLCN-DT07`) · **Cập nhật:** `27/12/2026` (`develop` sau PR `#47`, PR phát hành `#48`).
- **Công cụ sử dụng:** Claude, Gemini, Codex / Antigravity IDE Agents.
- **Tài liệu liên quan trong repository:** Nhật ký prompt chi tiết theo đợt [AI_PROMPT_GENERATION_LOG.md](../AI_PROMPT_GENERATION_LOG.md), bộ quy chuẩn kỹ thuật ràng buộc AI [CLAUDE.md](../CLAUDE.md), danh sách cô lập tính năng AI [AI_FEATURES_ISOLATION.md](../AI_FEATURES_ISOLATION.md), và bản đồ cấu trúc mã nguồn [MAP_PROJECT.md](../MAP_PROJECT.md).

---

## 1. Phạm vi, công cụ và nguyên tắc phân định trách nhiệm

### 1.1. Phân biệt hai vai trò của AI trong đề tài
- **Công cụ AI hỗ trợ phát triển phần mềm (tài liệu này ghi nhận):** Claude, Gemini, Codex / Antigravity IDE Agents — hỗ trợ sinh khung mã boilerplate (CRUD, DTO, unit/E2E test), gợi ý tái cấu trúc phá phụ thuộc vòng, dọn cảnh báo tĩnh và chuẩn hóa tài liệu kỹ thuật.
- **Tính năng AI bên trong sản phẩm HISGO:** Google Vertex AI (Gemini & RAG Engine `hisgo-corpus`), Google Search Grounding, Flashcard AI, Mindmap AI, Bản đồ Khái niệm SEM và kiểm duyệt tự động AI Sentinel — được cô lập và đặc tả riêng tại [AI_FEATURES_ISOLATION.md](../AI_FEATURES_ISOLATION.md).

### 1.2. Nguyên tắc phân định trách nhiệm giữa nhóm phát triển và AI
- **Nhóm phát triển thiết kế, quyết định và chịu trách nhiệm 100%:** Phân tích bài toán GDPT 2018, thiết kế kiến trúc 4 tầng, mô hình hóa **`51` bảng PostgreSQL 16** (`30` enum, `44` migrations), quy trình duyệt độc lập hai người (*4-eyes*), thiết kế Sequence Diagram trước khi lập trình, cấu hình Terraform/GCP Production (`8` module, `16` khóa Secret Manager), kiểm thử và quyết định hợp nhất mọi Pull Request.
- **AI chỉ đóng vai trò hỗ trợ theo khuôn khổ kiểm soát:** Sinh mã khung và đề xuất phương án theo đặc tả đã chốt; không chấp nhận nguyên trạng bất kỳ đầu ra AI nào nếu chưa vượt qua kiểm tra biên dịch, kiểm thử tự động và rà soát kiến trúc.

---

## 2. Quy trình kiểm soát đầu ra AI có hệ thống (4 lớp)

1. **Lớp 1 — Ràng buộc ngữ cảnh trước khi sinh mã (*Pre-Prompt Governance*):**
   - Duy trì bộ quy tắc kỹ thuật bắt buộc trong [CLAUDE.md](../CLAUDE.md) (cấm magic string, tuân thủ SOLID/Design Patterns, phân tách Facade Frontend, kiểm soát kích thước file, cấm `fetch()` tự do, bắt buộc `$transaction` cho thao tác đa bảng, chống XSS) và bản đồ mã nguồn [MAP_PROJECT.md](../MAP_PROJECT.md).
   - Áp dụng quy trình bắt buộc *Sequence Diagram → Backend → Frontend → Automated Validation*.
2. **Lớp 2 — Cổng kiểm định tự động (*Automated Quality Gates*):**
   - Mọi thay đổi phải vượt qua `tsc --noEmit`, `ESLint` kèm `eslint-plugin-sonarjs` (`--max-warnings=0`), `jscpd`, bộ kiểm thử đa tầng (Backend Jest, Frontend Vitest, Backend API E2E, Frontend Playwright E2E trên 2 shards, `load-smoke.mjs`) và bước quét bảo mật image **Trivy** trên GitHub Actions.
3. **Lớp 3 — Đối chiếu tài liệu chính thức & kiểm chứng sử học:**
   - Mọi API quan trọng (Next.js 16 App Router, React 19 hooks, NestJS 11 Guards/Throttler, Prisma 7, Vertex AI RAG Engine, thuật toán SM-2 Wozniak) được đối chiếu trực tiếp với tài liệu chính thức trước khi hợp nhất.
   - Dữ liệu học thuật lịch sử (Quiz, Flashcard, Mindmap) được đối chiếu chéo với *Đại Việt sử ký toàn thư* và chương trình GDPT 2018 trước khi seed.
4. **Lớp 4 — Kiểm tra Giấy phép & Bảo vệ Dữ liệu nhạy cảm (Secret/PII Hygiene):**
   - Chỉ sử dụng các thư viện mã nguồn mở có giấy phép an toàn (`MIT`, `Apache-2.0`, `ISC`, `BSD`) trong `package.json`.
   - Tuyệt đối không đưa `.env`, khóa JSON Service Account, mật khẩu DB, JWT secret, OAuth client secret hoặc thông tin cá nhân người dùng thật vào prompt.

---

## 3. Nhật ký sử dụng AI đối chiếu lịch sử Commit Git (`STT 1–24`)

| STT | Ngày | Commit Hash | Phạm vi / Mô-đun | Mục tiêu chính | Phần AI hỗ trợ sinh | Phần sinh viên kiểm soát, sửa & kiểm chứng |
|---:|---|---|---|---|---|---|
| 1 | 2026-11-28 | `b251f09` | Mindmap Active Recall, Concept Poster, Audio & RAG Search | Thiết kế tính năng Active Recall cho Mindmap và kết nối tìm kiếm RAG | Khung UI panel ôn tập, helper xuất poster và service kết nối RAG | Hiệu chỉnh kịch bản ôn lịch sử, kiểm tra phản hồi Vertex AI thật và viết test tích hợp |
| 2 | 2026-11-29 | `b24429a` | Ecosystem Cross-links, Mindmap→Flashcards, Learner History | Liên kết chéo giữa Bài viết–Dòng thời gian–Mindmap–Flashcard | Khung chuyển đổi node Mindmap sang Flashcard, mở rộng trang lịch sử học | Kiểm tra `$transaction` nguyên tử, sửa điều hướng và chạy kiểm thử ma trận QA |
| 3 | 2026-11-29 | `9ca0ce1` | CMS Block Builder & Comparison Table | Chuẩn hóa bảng so sánh lịch sử tương tác và Right Inspector | Component bảng so sánh và bộ kiểm thử smoke block CMS | Tinh giản form nhập liệu, loại bỏ tab thừa, chạy Playwright E2E |
| 4 | 2026-11-29 | `bf2b414` | E2E Playwright Suite | Chuẩn hóa selector E2E và bỏ phụ thuộc slug cố định trên CI | Helper lấy slug động và chuẩn hóa test assertions | Xác minh chạy xanh trên PostgreSQL + Redis sạch trong GitHub Actions |
| 5 | 2026-11-30 | `28a56ae` | Kiến trúc Canvas & Phá phụ thuộc vòng | Di chuyển Mindmap sang React Flow/Dagre và phá 11 vòng phụ thuộc | Adapter React Flow/Dagre và tách IoC slot (`CmsFeatureSlots`) | Sinh đồ thị phụ thuộc, tự rà soát import vòng và kiểm tra xuất ảnh PNG |
| 6 | 2026-12-01 | `befc459` | CMS State Machine & Publish Gate | Triển khai `ContentStatusStateMachine`, Observer duyệt & Cổng xuất bản | Khung State Machine, listener thông báo duyệt và kiểm tra DAG lộ trình | Kiểm duyệt nghiêm quy tắc 4-eyes (`approvedBy ≠ createdBy`), viết unit + API E2E |
| 7 | 2026-12-01 | `c26e851` | Chuẩn hóa CSDL & Danh mục động | Gỡ 7 cột di sản, bỏ MFA thừa, chuyển Category sang cây động | Migration SQL gỡ cột cũ và cập nhật DTO/Frontend liên quan | Kiểm tra an toàn migration trên DB sạch và chạy full regression suite |
| 8 | 2026-12-03 | `ebf056b` | Spatial Concept Canvas (lớp ngữ nghĩa SEM) | Bổ sung phân loại thực thể và chú giải quan hệ ngữ nghĩa trên cạnh | Khung schema JSON SEM và hiển thị nhãn cạnh tương tác | Kiểm tra tính học thuật, bổ sung fallback khi từ khóa ngoài lịch sử |
| 9 | 2026-12-04 | `84722b5` | Runtime `/api-proxy`, Swagger & Hardening | Chuyển proxy Next.js sang runtime route handler, tắt Swagger trên prod | Route handler proxy và cấu hình `helmet`/Swagger theo `NODE_ENV` | Kiểm thử xoay vòng Refresh Token qua proxy và header bảo mật prod |
| 10 | 2026-12-04 | `c552e4f` | Bảo mật Auth Rate Limit & Dọn DB | Bật `trust proxy`, giới hạn đăng nhập theo `IP + email`, xóa bảng thừa | Middleware khóa rate limit và migration dọn bảng | Chạy burst `load-smoke.mjs` xác nhận trả `401`/`429`, `0` lỗi `500` |
| 11 | 2026-12-04 | `cfadf44` | Vận hành Production GCP (`hisgo.io.vn`) | Sửa xác thực ADC Vertex AI trên Cloud Run, OAuth URI & Socket.IO qua LB | Điều chỉnh cấu hình Terraform/Cloud Run và URL callback | Triển khai trực tiếp qua `deploy-gcp.yml`, kiểm chứng WebSocket & RAG |
| 12 | 2026-12-05 | `037acef`, `150f709`, `3c67c59` | RBAC CMS, Mindmap 7-step & Recurring Goals | Siết quyền sở hữu CMS, nâng cấp Active Recall & tự rollover mục tiêu | Guard RBAC, layout cây/bong bóng Mindmap và logic rollover | Kiểm tra đủ vai trò RBAC, sửa lỗi hydration SSR và merge PR `#24` |
| 13 | 2026-12-12 – 12-17 | `0107dc4`..`b721863` | `AiSourcesModule`, Flashcard AI & Mindmap AI | Chọn đích danh Bài viết/Bài học/Ghi chú/Câu sai làm nguồn AI | Khung resolver chọn nguồn AI và cập nhật test liên quan | Tự kiểm thử unit + UI chọn nguồn đích danh, dọn cảnh báo SonarJS |
| 14 | 2026-12-17 | `3eb23b1` | CMS Nav, HISGO Studio & Chống chu trình DAG | Thêm `/cms`, chống race condition DAG bằng `pg_advisory_xact_lock` | Khung lock giao dịch và test facade điều hướng | Kiểm chứng race condition 2 luồng và viết `navigation-facade.test.ts` |
| 15 | 2026-12-17 | `9aa7a44` | Mindmap Mobile Responsive & Dynamic Header | Responsive Mindmap Studio trên mobile, Header động Framer Motion | Khung CSS responsive và cập nhật component header | Chạy build Next.js, cập nhật `learning-path-form-modal.test.tsx` |
| 16 | 2026-12-20 | `596340b` | Cloudflare R2, Media hợp nhất & Gamification động | Tích hợp R2 (Cloudinary fallback), hợp nhất khối Media, XP/Rank động CMS | S3 adapter cho R2, helper layout và bảng cấu hình động | Kiểm tra header iframe `/uploads` PDF, sửa test FAQ và xác nhận CI xanh |
| 17 | 2026-12-21 – 12-22 | `673527a`, PR `#31`–`#36` | Redis `e2-micro`, Biến RAG Prod, `/tim-kiem` & Blog | Thay Memorystore bằng Redis 7 `e2-micro`, thêm `/tim-kiem`, Blog 3 theme | Script `ai-benchmark.mjs`, module Terraform `redis`, UI `/tim-kiem` | Đối chiếu Vertex AI Judge (`4,67/5,00`), set 4 biến CI, sửa `M21` Playwright |
| 18 | 2026-12-23 | `0d902f0` (PR `#37`) | Thẻ tác giả, Hồ sơ công khai & Lịch sử phiên bản | `AuthorHoverLink`, hồ sơ công khai, `PublicRevisionHistoryService` | Khung Strategy BE, modal `LIST`/`DOCUMENT` FE và unit test | Sửa unwrap `{ statusCode, data }`, dọn 4 cognitive complexity, deploy xanh |
| 19 | 2026-12-25 | `7bdcac2`, `6c6fd1d`, `ab3a608` | Bản đồ Lịch sử, 2-step RAG & Review Timeline (PR `#38–#39`) | `HistoricalMapPin`/GeoJSON/Freehand, Timeline 1:N, 2-step Vertex RAG | `historicalMap.prisma`, `PublicHistoricalMapService`, `HistoricalMapExplorer` | Sửa lệch lockfile `leaflet`, sửa trùng `Nguồn:` & cắt phụ đề (`ab3a608`) |
| 20 | 2026-12-26 | `f4a46c2`, `6fe7617`, `d343874` | Tối ưu sau UX Vòng 1 | Cache TTL Timeline, phân trang/ghim Quiz, lazy-load Map catalog | Public TTL cache, phân trang/ghim Quiz, lazy-load catalog | Đối chiếu góp ý thực nghiệm UX Vòng 1, chạy regression UI/API |
| 21 | 2026-12-26 | `7e06b49`, `e8ca147` | Security Hardening BE & FE | Siết Auth/OAuth/Guards, MIME upload, URL DTOs, DOMPurify, CSP, open-redirect | Sanitizer DOMPurify, CSP headers, guard kiểm tra sở hữu | Kiểm chứng từng vector XSS/open-redirect/IDOR, chạy đầy đủ test bảo mật |
| 22 | 2026-12-26 | `e3f6434`, `d79ed83`, `0dd3add` | RAG+Google Grounding, Mixed SM-2 & Lịch sử Quiz | Hợp nhất provenance & sửa link chatbot không reload, trang lịch sử làm bài | Service hợp nhất grounding, trang `/luyen-tap/lich-su/[attemptId]` | Kiểm thử bấm link giữ khung Sử Gia AI, xác minh thông báo nhắc ôn SM-2 |
| 23 | 2026-12-26 | `9894679`, `3cadd9a`, `7c496e7` | Bản đồ Vector OpenFreeMap & CI/E2E (PR `#44`) | Chuyển nền vector OpenFreeMap, tự căn nhãn, Guided Tour, ổn định CI | Factory basemap vector + fallback raster, cập nhật suite E2E | Xác minh độ mượt Desktop/Mobile, review & merge PR `#44` |
| 24 | 2026-12-27 | `179cdcd`, `66c69cc`, `68e4ffe`, `26c68f6` (PR `#45`, `#47`) | Flashcard WYSIWYG, Auth/OTP, Thông báo đổi role & Reader layout | TipTap WYSIWYG, auto-link Google, thông báo In-App + Gmail đổi role, sửa lỗi ảnh nổi | Khung editor, listener Observer, allowlist `data-*` & hydrate layout | Gỡ Browser TTS kém chất lượng, kiểm chứng sử liệu seed, đóng Issue `#46` qua PR `#47` |

---

## 4. Danh mục lỗi / ảo giác của AI đã tự phát hiện và khắc phục

| Mã lỗi | Mô tả lỗi / ảo giác của AI phát hiện được | Nguyên nhân gốc | Cách phát hiện & Minh chứng khắc phục |
|---|---|---|---|
| **AI-ERR-01** | **Thiếu Prisma migration cho 2 bảng Flashcards gây lỗi HTTP `500`** | AI thêm model vào `flashcard.prisma` và viết unit test mock Prisma nên test cục bộ pass, nhưng quên tạo SQL migration. | Phát hiện qua API E2E trên DB sạch. Khắc phục tại migration `20261121021500_flashcards` (Issue `#3`). |
| **AI-ERR-02** | **Khách chưa đăng nhập đọc bài viết công khai bị ép chuyển sang `/login`** | `ReadingAidsPanel.tsx` gọi `useSavedMaterialsSnapshot()` không kiểm tra phiên đăng nhập → `401` → interceptor redirect. | Phát hiện bởi Playwright E2E ẩn danh. Khắc phục bằng điều kiện `Boolean(sessionUser?.id)` + unit test (Issue `#4`). |
| **AI-ERR-03** | **Rò rỉ kết nối Redis khiến tiến trình kiểm thử E2E bị treo** | Truyền trực tiếp instance `Redis` vào `ThrottlerStorageRedisService` thiếu `onModuleDestroy` và quên `app.close()`. | Phát hiện khi chạy `npm run test:e2e`. Khắc phục bằng `OwnedThrottlerStorageRedisService` (Issue `#5`). |
| **AI-ERR-04** | **Sinh magic strings, `any`, `fetch()` tự do và `setState` sai chuẩn React 19** | LLM ưu tiên cú pháp ngắn thay vì tuân thủ enum dùng chung và luật `react-hooks/set-state-in-effect`. | Phát hiện bằng ESLint + SonarJS. Dọn sạch `1.146 → 0` cảnh báo và áp `--max-warnings=0`. |
| **AI-ERR-05** | **Phát sinh 11 vòng phụ thuộc chéo giữa các module Frontend** | Thêm tính năng qua nhiều prompt rời rạc dẫn đến import chéo trực tiếp giữa các feature CMS. | Phát hiện bằng đồ thị phụ thuộc `hisgo-codegraph.html`. Khắc phục bằng IoC slot `CmsFeatureSlots` (`28a56ae`). |
| **AI-ERR-06** | **Rate limiter tính nhầm toàn bộ người dùng về 1 IP sau Cloud Run LB** | Cấu hình Throttler mặc định thiếu `app.set('trust proxy', true)` và khóa `IP + email`. | Phát hiện khi triển khai sau GCP Load Balancer. Khắc phục tại `c552e4f` kèm `load-smoke.mjs`. |
| **AI-ERR-07** | **Sai lệch tên endpoint, cổng dịch vụ & API trong bản nháp tài liệu** | AI suy đoán theo thói quen phổ thông thay vì đọc trực tiếp controller và schema thực tế. | Phát hiện qua kiểm toán chéo Git và mã nguồn (`backend/src/main.ts`, Prisma schema `30` enums). |
| **AI-ERR-08** | **Race condition Prisma `P2002` khi tải đồng thời Gamification Overview** | Mẫu `findUnique → create` không nguyên tử khi khởi tạo thống kê mặc định. | Khắc phục bằng `createMany({ skipDuplicates: true })` & bắt `P2002` (`bbf9f0d`). |
| **AI-ERR-09** | **Cắt cụt phụ đề trích dẫn Sử Gia AI & lặp `Nguồn:` trên Bản đồ** | Đặt CSS cắt chuỗi quá hẹp và ghép cứng tiền tố `Nguồn:` không kiểm tra dữ liệu gốc. | Khắc phục tại commit `ab3a608` sau kiểm tra trực quan. |
| **AI-ERR-10** | **Guided Tour auto-hover chặn Playwright & lệch selector `M16` sau TipTap** | Không tắt auto-hover với `navigator.webdriver` và chưa cập nhật E2E khi đổi `<textarea>` sang TipTap. | Phát hiện qua GitHub Actions Playwright CI; sửa tại `40879b0` và `a6cff44`. |
| **AI-ERR-11** | **Trùng React key giọng đọc TTS & ép đọc tiếng Việt bằng giọng tiếng Anh** | `window.speechSynthesis` trả trùng `voiceURI` trên Windows/Chromium và fallback kém tự nhiên. | Bắt lỗi trực tiếp trên trình duyệt; chủ động gỡ bỏ hoàn toàn Browser TTS trước khi merge PR `#45`. |
| **AI-ERR-12** | **4 sai lệch sử liệu trong bộ seed làm giàu Quiz, Flashcard & Mindmap** | LLM nhầm năm Can Chi (`Kỷ Hợi → Kỷ Dậu`), vai trò triệu tập Hội nghị Diên Hồng, sản lượng gạo 1989 và mốc quốc hiệu Đại Nam. | Đối chiếu độc lập với *Đại Việt sử ký toàn thư* & SGK GDPT 2018; sửa chính xác cả 4 điểm trước khi seed (`68e4ffe`). |

---

## 5. Phân công làm chủ mã nguồn theo phân hệ

Các thành phần lõi của hệ thống được nhóm phân tích thiết kế, trực tiếp kiểm chứng và duy trì xuyên suốt vòng đời dự án:

- **Xác thực & Bảo mật:** `AuthService`, `GoogleOAuthService` (PKCE & auto-link an toàn), `AuthVerificationService`, `AuthGuard`, `RolesGuard`, `ContentWriteGuard`, `CustomThrottlerGuard`, xoay vòng JWT kèm `tokenVersion`, và bộ lọc XSS `sanitizeRichHtml()`.
- **Quản trị nội dung & Kiến trúc:** `ContentStatusStateMachine` (duyệt độc lập hai người *4-eyes*), `ContentRevision`, `PublicRevisionHistoryService` (Strategy Pattern), `ProgressionStrategyFactory` (mở khóa lộ trình DAG), `QuizQuestionValidator` (`7` dạng câu hỏi, gồm `PASSAGE_GROUP`), `RowLayoutStrategy` (khối bố cục float/grid).
- **Học chủ động, Bản đồ & AI:** Thuật toán SM-2 trong `FlashcardService`, đồng bộ Mindmap Active Recall 4 cấp, `GamificationFacadeService` (`dedupKey` chống farm XP, quy tắc XP & cấp bậc động), `AiAssistantService` (Vertex AI RAG `hisgo-corpus` kết hợp Google Search Grounding), `ModerationProcessor` (AI Sentinel BullMQ), và Bản đồ Lịch sử vector `OpenFreeMap`.
- **Hạ tầng Cloud & CI/CD:** `8` module Terraform (`terraform/modules/*`), Redis 7 Docker trên GCE `e2-micro` nội bộ, Direct VPC Egress, `16` khóa Secret Manager, workflow `deploy-gcp.yml` (Cloud Run `hisgo-db-migrate` & rolling update) và bộ kiểm thử tải `load-smoke.mjs`.
