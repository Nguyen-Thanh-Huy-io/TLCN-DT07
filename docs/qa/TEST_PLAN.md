# KẾ HOẠCH & KẾT QUẢ KIỂM THỬ (TEST PLAN) — DỰ ÁN HISGO (`TLCN-DT07`)

> **Hệ thống:** HISGO — Nền tảng học & tra cứu lịch sử Việt Nam (`NestJS 11 + Prisma 7/PostgreSQL 17 + Redis 7 + Next.js 16`)  
> **Phiên bản đối chiếu:** Nhánh `main` commit `2124203` (`02/01/2027`, PR `#69`)  
> **Liên kết CI/CD mới nhất trên `main`:** [Backend CI `#53273221566`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53273221566) · [Frontend CI `#53089290114`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53089290114) · [Secret Scan `#53273221583`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53273221583) · [Deploy GCP `#53273221565`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53273221565)

---

## 1. Mục tiêu & Phạm vi kiểm thử (Scope)

### 1.1. Mục tiêu
1. Đảm bảo toàn bộ luồng nghiệp vụ cốt lõi của người học (xác thực JWT/Google OAuth/OTP, đọc tư liệu công khai, Bản đồ lịch sử 2D, ghi chú đa lớp/Ink, luyện tập Quiz 7 dạng & phòng thi Redis, lộ trình học DAG, Flashcards SM-2, Sơ đồ tư duy & Mindmap AI, Bản đồ Khái niệm AI SEM, Trợ lý Sử Gia AI Strict RAG v2 & `ai-sources`, Saved Materials, Gamification động, Blog/Cộng đồng & Author Follow) và nhân sự CMS (RBAC 4 tầng, duyệt *4-eyes*, `ContentRevision`, kiểm duyệt AI Sentinel, CMS Block Builder 14 khối, Cloudflare R2) vận hành đúng đặc tả.
2. Bao phủ đầy đủ **ca dương (Positive)**, **ca âm (Negative)**, **ca biên (Boundary)** và kiểm tra bảo mật/responsive đa thiết bị (`1440×1080`, `768×1024`, `390×844`).
3. Đạt ngưỡng **độ phủ dòng lệnh `≥ 70%`**, **tỷ lệ tự động hóa RTM `≥ 70%`**, **100% ca thực thi PASS**, `p95 ≤ 1.000 ms`, `0` lỗi `5xx`, và **`0` defect còn mở**.

### 1.2. Trong phạm vi (In-Scope)
- **Backend (`backend/`):** Toàn bộ **`29` thư mục (`28` domain modules + `common`)** REST API & WebSocket, Prisma PostgreSQL **`50` migrations**, Redis cache/rate-limit, BullMQ jobs và `5` dịch vụ AI.
- **Frontend (`frontend/`):** **`33` feature modules**, bộ Vitest unit/component tests (đặc biệt **`14` mô-đun cốt lõi** được đo độ phủ bắt buộc trong `frontend/vitest.config.mts`) và **`16` suite Playwright E2E** (chạy 2 shards trên CI).
- **Đánh giá định lượng 5 tính năng AI:** Thực thi độc lập 3 lượt × 68 ca = **`204` lượt** trên Vertex AI (`Gemini 3 Flash Preview`) + kiểm tra đối chứng bổ sung.
- **Phi chức năng:** Chịu tải đồng thời API đọc công khai (`load-smoke.mjs`, `10 VUs`), burst auth rate-limit (`5 VUs`), headers bảo mật (`helmet`), Docker smoke & Trivy security gate.

### 1.3. Ghi chú minh bạch (Out-of-Scope & Notes)
- **Khảo sát & thực nghiệm người dùng (SUS):** Tổng hợp riêng tại [USER_TESTING_KIT.md](./USER_TESTING_KIT.md) và log Production tại [USER_TESTING_EVIDENCE_LOGS.md](./USER_TESTING_EVIDENCE_LOGS.md).
- **Playwright local vs CI:** Ở lượt đầu kiểm thử local tại mốc `c2c9c64`, Playwright ghi nhận `91` ca PASS và `2` ca timeout (`AI-01` tạo thẻ ghi nhớ, `AI-03` mở trợ lý) do phụ thuộc độ trễ dịch vụ AI trực tiếp; lượt thống kê chuẩn hóa trong Bảng 4 bên dưới tách riêng 2 ca AI đó ra khỏi bộ kiểm thử giao diện cố định.

---

## 2. Kiến trúc 5 tầng kiểm thử (Test Pyramid)

| Tầng | Công cụ | Vị trí mã kiểm thử | Quy mô thực thi (mốc chốt) | Mục tiêu & Phạm vi |
| :--- | :--- | :--- | :--- | :--- |
| **Tầng 1a: BE Unit & Controller** | **Jest** (`ts-jest`) | `backend/src/**/*.spec.ts` | **`114` suites · `1.240` tests** | Logic nghiệp vụ thuần, Strategy/Factory, State Machine *4-eyes*, RBAC, DAG anti-cycle, SM-2, Strict RAG v2 (`ai-assistant.service.spec.ts` `31/31`), Gamification động |
| **Tầng 1b: FE Unit & Component** | **Vitest + RTL + jsdom** | `frontend/tests/unit/**/*.test.{ts,tsx}` | **`87` suites · `408` tests** *(CI PR `#57`; repo hiện có `139` tệp unit)* | Auth session, AuthorHover/Revision modal, Block Builder/TOC/FAQ/Media, Note anchoring, Quiz grading, XSS sanitize, Mindmap/SEM, RBAC |
| **Tầng 2: Integration (Service ↔ DB/Redis)** | **Jest + Prisma + Redis thật** | `backend/test/*.e2e-spec.ts` | Áp sạch **`50/50` migrations** trên `tlcn_db_e2e` + `REDIS_DB=1` | `$transaction`, Prisma schema & constraints, cache invalidation Redis, BullMQ/Event listeners |
| **Tầng 3: API End-to-End** | **Supertest + NestJS `AppModule`** | `backend/test/*.e2e-spec.ts` | **`14` suites · `126` tests** | HTTP contract, DTO validation (`400`), Auth (`401`), RBAC (`403`), Not Found (`404`), Conflict (`409`), `/metrics` |
| **Tầng 4: UI E2E (Trình duyệt thật)** | **Playwright (Chromium Headless)** | `frontend/tests/e2e/*.e2e.ts` | **`16` suites · `91` tests PASS** | Luồng người dùng thật qua Next.js SSR + `/api-proxy` + Backend + PostgreSQL/Redis, desktop + tablet + mobile |
| **Tầng 5: Phi chức năng (Load & Resilience)** | **Node.js HTTP Load Runner** | `backend/test/perf/load-smoke.mjs` | **`7` kịch bản** (`10 VUs` đọc + `5 VUs` burst auth) | Đo RPS, `p95`, `p99`, `0` lỗi `5xx`, burst auth rate-limit (`401`/`429`) |

---

## 3. Chiến lược môi trường & dữ liệu kiểm thử tách biệt

1. **Database & Redis E2E:** [e2e-env.ts](../../backend/test/e2e-env.ts) tự động định tuyến sang DB hậu tố `_e2e` (`tlcn_db_e2e` trên `pgvector/pgvector:pg17`), `REDIS_DB=1` và prefix cache `e2e:`. Nếu trùng DB dev sẽ dừng ngay để bảo vệ dữ liệu.
2. **Làm sạch & Migration tự động:** `npm run test:e2e:prepare` xóa/tạo lại `tlcn_db_e2e`, áp đủ toàn bộ Prisma migrations; [jest-e2e.json](../../backend/test/jest-e2e.json) đặt `testTimeout: 60000`; [seed-ui-e2e.ts](../../backend/test/seed-ui-e2e.ts) nạp fixture tiền tố `e2e_ui_` và dọn bằng `--clean`.
3. **Cô lập server UI E2E:** Backend cổng `5010`, Frontend cổng `3010` (`NEXT_DIST_DIR=.next-e2e`, `BACKEND_INTERNAL_URL=http://127.0.0.1:5010`).

---

## 4. Tổng hợp kết quả kiểm thử tự động & độ phủ mã nguồn

| Thành phần | Bộ / tệp | Tổng ca | Đạt | Lỗi | Bỏ qua | Độ phủ dòng lệnh (Lines) | Chi tiết (Stmts / Funcs / Branches) | Gate |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **Backend · Jest (local `c2c9c64`)** | 114 | 1.240 | 1.240 | 0 | 0 | **`86,39%`** (`11.166/12.925`) | `85,36%` / `80,15%` / `72,19%` | **ĐẠT** |
| **Frontend · Vitest (CI, 14 mô-đun)** | 87 | 408 | 408 | 0 | 0 | **`88,06%`** | `88,06%` / `86,36%` / `77,61%` | **ĐẠT** |
| **API · Supertest (CI)** | 14 | 126 | 126 | 0 | 0 | — | Áp sạch schema từ đầu | **ĐẠT** |
| **Giao diện · Playwright (local)** | 16 | 91 | 91 | 0 | 0 | — | Desktop/Tablet/Mobile *(đã tách 2 ca AI-01/AI-03)* | **ĐẠT** |
| **Tổng hợp 4 tầng chức năng** | **231** | **1.865** | **1.865** | **0** | **0** | **BE `86,39%` · FE `88,06%`** | **Tỷ lệ tự động RTM: `76/78 = 97,44%`** | **ĐẠT** |

---

## 5. Kết quả kiểm thử hiệu năng & chịu tải nhẹ (`load-smoke.mjs` trên CI)

| Kịch bản | Điểm cuối | Tải (`req / VUs`) | RPS | `p95` (ms) | `p99` (ms) | HTTP & Kết quả |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| Danh sách bài viết | `GET /public/articles` | `50 / 10` | `242,30` | `106,47` | `108,68` | `200: 50`, `0` lỗi `5xx` — **ĐẠT** |
| Danh sách đề thi | `GET /public/quizzes` | `50 / 10` | `277,21` | `44,69` | `48,74` | `200: 50`, `0` lỗi `5xx` — **ĐẠT** |
| Dòng thời gian | `GET /public/timelines` | `50 / 10` | `151,57` | `87,61` | `93,50` | `200: 50`, `0` lỗi `5xx` — **ĐẠT** |
| Chi tiết bài viết | `GET /public/articles/{slug}` | `50 / 10` | `179,33` | `63,54` | `65,83` | `200: 50`, `0` lỗi `5xx` — **ĐẠT** |
| Lộ trình học | `GET /learning-paths` | `50 / 10` | `171,80` | `85,53` | `95,96` | `200: 50`, `0` lỗi `5xx` — **ĐẠT** |
| Danh mục chủ đề | `GET /public/topics` | `50 / 10` | `610,95` | `21,98` | `23,23` | `200: 50`, `0` lỗi `5xx` — **ĐẠT** |
| Đăng nhập sai dồn dập | `POST /auth/login` | `15 / 5` | `151,17` | `61,37` | `61,37` | `401: 10`, `429: 5`, `0` lỗi `500` — **ĐẠT** |

*(Lưu ý: số đo trên máy CI kết nối trực tiếp PostgreSQL/Redis nội bộ, chưa bao gồm độ trễ Internet và cold start Cloud Run.)*

---

## 6. Kết quả kiểm thử định lượng 5 tính năng AI (3 lượt × 68 ca = `204` lượt)

Thực thi cục bộ với **Gemini 3 Flash Preview** qua Vertex AI:

| Chức năng AI | Lượt 1 | Lượt 2 | Lượt 3 | Tổng đạt | TB (s) | `p95` (s) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Hỏi đáp lịch sử (Sử Gia AI — RAG)** | `28/30` | `29/30` | `29/30` | **`86/90`** | `8,13` | `20,14` |
| **Tạo sơ đồ tư duy (Mindmap AI)** | `5/5` | `5/5` | `4/5` | **`14/15`** | `9,91` | `11,64` |
| **Tạo thẻ ghi nhớ (Flashcard AI)** | `5/5` | `5/5` | `4/5` | **`14/15`** | `9,64` | `11,58` |
| **Khám phá sơ đồ khái niệm (SEM)** | `8/8` | `8/8` | `7/8` | **`23/24`** | `6,12` | `9,48` |
| **Kiểm duyệt nội dung (AI Sentinel)** | `20/20` | `19/20` | `20/20` | **`59/60`** | `3,61` | `4,16` |

- Trong cả 3 lượt, **`18/18` câu hỏi kiến thức lịch sử mỗi lượt** đều có đủ ý chính và nguồn trích dẫn kiểm chứng. Bốn trường hợp chưa đạt ở Sử Gia AI tập trung vào hai câu hướng dẫn sử dụng.
- **Kiểm tra bổ sung sau hiệu chỉnh:** `AI-D05`, `MD-18`, `SEM-05`, `MM-03` đạt tiêu chí; `AI-B03` phản hồi `4,35 s`; `FC-05` sau khi chỉnh prompt đã sinh đủ thẻ trong cả 3 lần thử riêng.
- **Nâng cấp PR `#69` (`2124203`):** Bổ sung Semantic Reranking, Conditional Query Decomposition (fallback giữ nguyên câu hỏi gốc khi timeout), Strict Prompt V2 — toàn bộ unit test `ai-assistant.service.spec.ts` (`31/31`) và Backend CI `#53273221566` đều PASS.
