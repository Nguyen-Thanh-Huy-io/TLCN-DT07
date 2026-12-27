# KẾ HOẠCH KIỂM THỬ (TEST PLAN) — DỰ ÁN HISGO (TLCN-DT07)

> **Hệ thống:** HISGO — Nền tảng học & tra cứu lịch sử Việt Nam (`NestJS + Prisma/PostgreSQL + Redis + Next.js App Router`)  
> **Phiên bản đối chiếu:** Nhánh `main` commit `0d902f0` (`23/12/2026`, PR `#37`) · **Ngày cập nhật:** `23/12/2026`  
> **Liên kết CI/CD thực tế:** [Backend CI #51236749763](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/51236749763) · [Frontend CI #51236749682](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/51236749682) · [Deploy GCP #51239097063](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/51239097063)

---

## 1. Mục tiêu & Phạm vi kiểm thử (Scope)

### 1.1. Mục tiêu
1. Đảm bảo toàn bộ luồng nghiệp vụ cốt lõi của người học (đăng nhập JWT/Google OAuth/OTP, đọc tư liệu công khai, ghi chú đa lớp, luyện tập Quiz & phòng thi Redis, học theo lộ trình có kiểm tra tiên quyết DAG, Flashcards SM-2, Sơ đồ tư duy & Mindmap AI, Bản đồ Khái niệm AI SEM, Trợ lý Sử Gia AI RAG & chọn nguồn tường minh, Saved Materials, Gamification động DB/CMS, Blog/Cộng đồng & Author Follow) và nhân sự CMS (phân quyền RBAC 4 tầng, duyệt 2 người, đề xuất chỉnh sửa `ContentRevision`, kiểm duyệt AI Sentinel, quản lý Topic/Category/Tag/Timeline, CMS Block Builder nâng cao, Upload Cloudflare R2) vận hành đúng đặc tả.
2. Bao phủ đầy đủ **ca dương (Positive)**, **ca âm (Negative)**, **ca biên (Boundary)** và các kiểm tra bảo mật/responsive đa thiết bị (Desktop `1440×1080`, Tablet `768×1024`, Mobile `390×844`).
3. Đạt ngưỡng **độ phủ dòng lệnh mô-đun cốt lõi >= 70%**, **tỷ lệ tự động hoá >= 70%**, **100% ca kiểm thử thực thi PASS**, `p95 <= 1000 ms`, `0` lỗi `5xx`, và **0 defect mức Blocker/Critical/Major còn mở**.

### 1.2. Trong phạm vi (In-Scope)
- **Backend (`backend/`):** Toàn bộ **28 module** REST API (`Auth` gồm JWT + Email OTP + Google OAuth, `Article`, `Topic`, `Category`, `Tag`, `Timeline`, `LearningPath` + `PathPrerequisitePolicy`, `Lesson`, `Quiz`, `Discussion`, `Note`, `Flashcard` + AI, `Mindmap` + `ConceptCanvas` + AI, `SavedMaterial`, `Gamification` động DB/CMS, `Moderation` AI Sentinel, `Blog` + Author Follow, `Dashboard` + `ReviewQueue`, `ContentRevision`, `Notification`, `Learner`, `PublicContent`, `AiAssistant` RAG, `AiSources` resolver, `Upload` Cloudflare R2 / Cloudinary fallback, `User`, `Metrics`, `Realtime` WebSocket), Prisma PostgreSQL migrations (**35 migration**), Redis caching/rate-limiting, BullMQ background jobs.
- **Frontend (`frontend/`):** Toàn bộ **67 file unit/component test** trong `frontend/tests/unit/` (đặc biệt **14 mô-đun cốt lõi** được đo độ phủ bắt buộc trong `frontend/vitest.config.mts`) và **14 suite Playwright E2E** bao phủ Trang chủ, Kho tư liệu, Tìm kiếm toàn hệ thống, Dòng thời gian ảo hóa, Chi tiết giai đoạn, Chương trình học, Đọc bài học & tương tác media/bảng so sánh/FAQ/bố cục bao chữ, Thẻ tác giả & Lịch sử phiên bản công khai, Luyện tập Quiz, Blog/Cộng đồng, Hồ sơ thành viên công khai, Tài khoản 7 tab, Bản đồ Khái niệm AI, Mindmap Studio, CMS Workflows, RBAC `CmsAccessGate`, chống XSS/Open Redirect và responsive mobile/tablet.
- **Phi chức năng:** Chịu tải đồng thời API đọc công khai (`p95 <= 1000 ms`, `0` lỗi `5xx`), kiểm tra brute-force/rate-limit endpoint `POST /auth/login` (`401`/`429`, không `500`), headers bảo mật (`helmet`, ngoại lệ iframe cho `/uploads`), kiểm tra Docker build & Trivy scan trên CI.

### 1.3. Ngoài phạm vi / Ghi chú minh bạch (Out-of-Scope & Notes)
- **Khảo sát & thực nghiệm người dùng (SUS):** Thuộc hạng mục báo cáo `TC2.7` riêng theo bộ kịch bản [USER_TESTING_KIT.md](./USER_TESTING_KIT.md), không nằm trong phạm vi kiểm thử tự động `TC2.5`.
- **1 ca Playwright `test.skip` có điều kiện trên môi trường seed E2E tối giản:** `blog-community-auth-p0.e2e.ts` (`P0-02`) tự bỏ qua an toàn khi DB E2E chưa nạp sẵn bài `LONG_FORM` đã xuất bản.
- **Hạng mục đã gỡ khỏi CMS:** Hai màn hình tĩnh cũ (`SystemSettingsView` và `MediaManagerView`) từng ghi nhận trong backlog Minor `#7` đã được gỡ khỏi CMS & sidebar (xác nhận bởi `cms-workflows.e2e.ts` `#21`); mục `NotificationBell` tiếp tục theo dõi ở mức Minor không chặn phát hành.

---

## 2. Kiến trúc 5 tầng kiểm thử (Test Pyramid)

| Tầng | Công cụ | Vị trí mã kiểm thử | Quy mô hiện tại (`main` `0d902f0`) | Mục tiêu & Phạm vi |
|---|---|---|---|---|
| **Tầng 1a: BE Unit & Controller** | **Jest** (`ts-jest`) | `backend/src/**/*.spec.ts` | **91 file spec** · **817 tests** (28 module) | Logic nghiệp vụ thuần, Strategy/Factory/Facade, State Machine, PublicRevisionHistory, RBAC, DAG anti-cycle, SM-2, RAG guard, Gamification config |
| **Tầng 1b: FE Unit & Component** | **Vitest + React Testing Library + jsdom** | `frontend/tests/unit/**/*.test.{ts,tsx}` | **67 file test** · **281 tests** (14 module đo coverage) | Auth session, AuthorHover/Revision modal, Block Builder/TOC/FAQ/Media/Bảng so sánh, Note anchoring/clustering, Quiz grading, XSS sanitize, Mindmap/ConceptCanvas, RBAC |
| **Tầng 2: Integration (Service ↔ DB/Redis)** | **Jest + Prisma + Redis thật** | `backend/test/*.e2e-spec.ts` | Áp sạch **35/35 migrations** trên `tlcn_db_e2e` + `REDIS_DB=1` | `$transaction`, Prisma schema & constraints, cache invalidation Redis, BullMQ/Event listeners |
| **Tầng 3: API End-to-End** | **Supertest + NestJS `AppModule`** | `backend/test/*.e2e-spec.ts` (+ 5 helpers) | **14 suite** · **126 tests** | HTTP contract, DTO validation (`400`), Auth (`401`), RBAC (`403`), Not Found (`404`), Conflict (`409`), Metrics `/metrics` |
| **Tầng 4: UI E2E (Trình duyệt thật)** | **Playwright (`@playwright/test` TS + Chrome Headless, 2 Shards)** | `frontend/tests/e2e/*.e2e.ts` (+ 3 helpers) | **14 suite** · **87 tests** (`86` thực thi, `1` conditional skip) | Luồng người dùng thật qua Next.js SSR + `/api-proxy` + Backend + PostgreSQL/Redis, desktop + tablet + mobile |
| **Tầng 5: Phi chức năng (Load & Resilience)** | **Node.js HTTP Load Runner** | `backend/test/perf/load-smoke.mjs` | **7 kịch bản** (10 VUs đọc + 5 VUs burst auth) | Đo RPS, `avg`, `p50`, `p95`, `p99`, tỷ lệ `5xx`, burst auth rate-limit & resilience |

---

## 3. Chiến lược môi trường & dữ liệu kiểm thử tách biệt

Tuyệt đối **không chạm dữ liệu dev (`tlcn_db`)** hay tiến trình dev của lập trình viên:
1. **Database & Redis E2E:** [e2e-env.ts](../../backend/test/e2e-env.ts) tự động chuyển `DATABASE_URL` sang DB hậu tố `_e2e` (`tlcn_db_e2e` trên `pgvector/pgvector:pg17`), `REDIS_DB=1` và prefix cache `e2e:`. Nếu trùng DB dev sẽ ném lỗi dừng ngay để bảo vệ dữ liệu.
2. **Làm sạch & Migration tự động:**
   - `npm run test:e2e:prepare` xoá & tạo lại `tlcn_db_e2e`, áp toàn bộ **35** Prisma migrations từ đầu.
   - Các suite BE dùng tiền tố `e2e_test_` và dọn sạch trong `afterAll`; [jest-e2e.json](../../backend/test/jest-e2e.json) đặt `testTimeout: 60000`.
   - [seed-ui-e2e.ts](../../backend/test/seed-ui-e2e.ts) nạp fixture tiền tố `e2e_ui_` cho Playwright và dọn bằng `--clean` sau khi chạy.
3. **Cô lập server UI E2E:** Backend chạy cổng `5010` với `CORS_ORIGINS` cấu hình qua [cors.config.ts](../../backend/src/common/config/cors.config.ts); Frontend chạy cổng `3010` với `NEXT_DIST_DIR=.next-e2e` và `BACKEND_INTERNAL_URL=http://127.0.0.1:5010` qua [next.config.ts](../../frontend/next.config.ts) để không xung đột `.next/dev/lock`.
4. **Cấu hình Playwright E2E:** [playwright.config.ts](../../frontend/playwright.config.ts) đặt `timeout: 45_000`, `expect.timeout: 15_000`, `workers: 1`, `viewport: 1440×1080`, `retries: 0`, `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, chạy song song 2 shard trên CI (`--shard=1/2`, `--shard=2/2`).

---

## 4. Tiêu chí Đầu vào / Đầu ra (Entry & Exit Criteria)

### Entry Criteria
- Biên dịch TypeScript BE (`npx tsc --noEmit`) & FE (`npx tsc --noEmit`) đạt `0` errors.
- ESLint BE & FE (`npm run lint`) đạt `0` errors.
- Container PostgreSQL (`pgvector/pgvector:pg17`) và Redis (`7.2-alpine`) sẵn sàng và vượt qua healthcheck.

### Exit Criteria (Bắt buộc đạt trước khi merge/CI release)
1. **Pass Rate:** 100% test tự động thực thi ở cả 5 tầng PASS (`0` failed; các ca skip có điều kiện fixture phải ghi rõ nguyên nhân).
2. **Code Coverage:**
   - Backend toàn `src/`: **>= 70%** Lines (thực đo CI `main`: **`77.79%`** — `7723/9928`).
   - Frontend 14 mô-đun cốt lõi (`frontend/vitest.config.mts`): **>= 70%** Lines (thực đo CI `main`: **`87.74%`** — `2219/2529`).
3. **Automation Rate:** **>= 70%** test case trong ma trận RTM được tự động hoá (thực tế: **`76/78 = 97.44%`** — xem [TEST_CASES_RTM.md](./TEST_CASES_RTM.md)).
4. **Hiệu năng phi chức năng:** `p95 <= 1000 ms` ở tải đồng thời 10 VUs cho API đọc công khai, `0` lỗi `5xx`, `unexpectedRate <= 1%`.
5. **Defect Gate:** **0 defect mức Blocker/Critical/Major** còn ở trạng thái `Open` (thực tế: `6` Closed / `1` Minor backlog Open — xem [BUG_TRACKER.md](./BUG_TRACKER.md)).

---

## 5. Tổng hợp kết quả kiểm chứng thực tế trên `main` (`0d902f0`, `2026-12-23`)

| Hạng mục | Lệnh chạy | Kết quả đo thật trên GitHub Actions CI (`main` `0d902f0`) | Gate |
|---|---|---|---|
| **Backend Unit & Controller** | `cd backend && npm run test:cov` | **91/91 suites · 817/817 tests PASS** · Lines **`77.79%`** (`7723/9928`) · Stmts `76.77%` · Branch `62.92%` · Funcs `71.26%` | ✅ ĐẠT |
| **Backend Integration & API E2E** | `cd backend && npm run test:e2e:prepare && npm run test:e2e` | **14/14 suites · 126/126 tests PASS** · Áp sạch **`35/35` Prisma migrations** | ✅ ĐẠT |
| **Frontend Unit & Component** | `cd frontend && npm run test:cov` | **67/67 files · 281/281 tests PASS** · Lines **`87.74%`** (`2219/2529`) · Stmts `87.74%` · Branch `77.03%` · Funcs `85.00%` | ✅ ĐẠT |
| **Frontend Playwright UI E2E** | `cd frontend && npx playwright test --shard=1/2` & `2/2` | **86/86 thực thi PASS (`0` failed)** + `1` conditional skip (Shard 1: `49 passed, 1 skipped`; Shard 2: `37 passed`) | ✅ ĐẠT |
| **Load & Rate-limit Smoke** | `node backend/test/perf/load-smoke.mjs` | **7/7 PASS** · `p95`: **`13.71–64.02 ms`** · `RPS`: **`221.92–912.00`** · `5xx`: **`0`** · Auth burst `401:10, 429:5` | ✅ ĐẠT |
| **Docker Build, Smoke & Trivy** | `.github/workflows/backend-ci.yml` & `frontend-ci.yml` | Backend & Frontend Docker build + HTTP smoke + Trivy scan + Push Docker Hub + GCP Deploy **SUCCESS 100%** | ✅ ĐẠT |
