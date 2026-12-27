# HISGO — Hệ thống Học Lịch sử Trực tuyến (TLCN-DT07)

Nền tảng học tập, tra cứu tư liệu, ôn luyện chủ động và cộng đồng lịch sử Việt Nam – Thế giới theo Chương trình GDPT 2018, tích hợp Trợ lý Sử Gia AI (Google Cloud Vertex AI RAG Engine) và hệ thống quản trị CMS chuẩn mực.

- **Môi trường Production:** https://hisgo.io.vn
- **Kiến trúc tổng thể:** [system-architecture.mmd](docs/report-tlcn/diagrams/architecture/system-architecture.mmd)
- **Sơ đồ triển khai Production (GCP):** [deployment-architecture.mmd](docs/report-tlcn/diagrams/architecture/deployment-architecture.mmd)

---

## 1. Cấu trúc kho mã nguồn

```text
TLCN-DT07/
├── backend/              # NestJS 11 + Prisma 7 (48 bảng, 33 migrations) + PostgreSQL 17 (pgvector) + Redis 7.2 / BullMQ + Socket.IO
│   ├── src/              # 26 domain modules (REST API, Guards, Strategies, Gateways, Workers)
│   ├── prisma/           # 22 file schema, 33 SQL migrations, seed & RAG export pipeline
│   ├── test/             # 12 API Integration E2E suites + perf/load-smoke.mjs
│   ├── docker-compose.yaml
│   └── .env.example
├── frontend/             # Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + TipTap 3 + React Flow
│   ├── src/              # 37 routes, 28 feature modules (Public + CMS)
│   └── tests/            # 46 Vitest unit tests + 10 Playwright E2E suites
├── terraform/            # Infrastructure as Code trên Google Cloud (8 modules: vpc, database, redis, storage, secrets, compute, loadbalancer, monitoring)
├── .github/workflows/    # 3 pipeline CI/CD: backend-ci.yml, frontend-ci.yml, deploy-gcp.yml
├── docs/                 # Tài liệu thiết kế (30+ Sequence/Architecture specs), QA, Runbook Go-Live, AI Usage Log & Báo cáo TLCN
├── CLAUDE.md             # Quy chuẩn lập trình (SOLID, Coding Convention, Bảo mật, Anti-XSS)
├── MAP_PROJECT.md        # Bản đồ ánh xạ nhanh FE ⇄ BE
└── ESLINT_REPORT.md      # Báo cáo dọn lỗi phân tích tĩnh ESLint/SonarJS
```

---

## 2. Hướng dẫn cài đặt và chạy cục bộ (Local Development)

### Yêu cầu môi trường
- **Node.js** `>= 20 LTS` & `npm`
- **Docker Desktop** (chạy PostgreSQL 17 `pgvector` và Redis 7.2)

### Bước 1: Khởi động PostgreSQL & Redis (Docker)
```bash
cd backend
docker compose up -d
```
- **PostgreSQL 17 (`pgvector`):** cổng `5433` (database `tlcn_db`, user `admin`, pass `admin`)
- **Redis 7.2:** cổng `6379`
- **pgAdmin:** cổng `8080` (`http://localhost:8080`, `admin@example.com` / `admin`)

### Bước 2: Cấu hình & khởi chạy Backend (NestJS — cổng mặc định `5000`)
```bash
cd backend
cp .env.example .env       # Điền cấu hình local (không commit tệp .env thật)
npm install
npx prisma generate
npx prisma migrate deploy  # Áp đủ 33 migrations trên DB mới
npm run seed:all           # Nạp dữ liệu mẫu khởi tạo
npm run start:dev
```
- **API Server:** `http://localhost:5000`
- **Swagger UI (môi trường dev):** `http://localhost:5000/docs` *(mặc định tắt trên Production trừ khi bật `ENABLE_SWAGGER=true`)*
- **Health & Metrics:** `GET /health`, `GET /metrics`, `GET /metrics/json`

> **Lưu ý baseline migration:** Với cơ sở dữ liệu cũ tạo trước `2026-11-14`, chạy một lần `npm run db:baseline` thay vì `migrate deploy` để đồng bộ sổ `_prisma_migrations` mà không ảnh hưởng dữ liệu.

### Bước 3: Cấu hình & khởi chạy Frontend (Next.js — cổng mặc định `3000`)
```bash
cd frontend
cp .env.example .env.local  # Nếu có mẫu; cấu hình BACKEND_INTERNAL_URL=http://127.0.0.1:5000
npm install
npm run dev
```
- **Ứng dụng Web:** `http://localhost:3000`

---

## 3. Kiểm thử tự động (5 tầng) & Phân tích tĩnh

### Phân tích tĩnh & Kiểm soát chất lượng mã nguồn
```bash
# Backend: ESLint (SonarJS) + jscpd (duplication) + knip (dead code)
cd backend && npx tsc --noEmit && npm run audit

# Frontend: Typecheck + ESLint (SonarJS) + jscpd + knip
cd frontend && npx tsc --noEmit && npm run audit
```

### Thực thi bộ kiểm thử 5 tầng
```bash
# Tầng 1 — Backend Unit & Controller (83 file spec, ngưỡng >= 70% Lines)
cd backend && npm run test:cov

# Tầng 2 & 3 — Backend Integration & API E2E (12 suite trên DB _e2e + Redis riêng)
cd backend && npm run test:e2e:prepare && npm run test:e2e

# Tầng 1 — Frontend Unit & Component (46 file Vitest, ngưỡng >= 70% Lines core)
cd frontend && npm run test:cov

# Tầng 4 — Frontend UI E2E (10 suite Playwright Chrome Headless)
cd frontend && npm run test:e2e

# Tầng 5 — Phi chức năng (Load & Auth Rate-limit Smoke)
node backend/test/perf/load-smoke.mjs
```

---

## 4. Triển khai Production & Tài liệu kỹ thuật liên quan

- **Hướng dẫn Go-Live & Terraform GCP:** [docs/RUNBOOK_GO_LIVE.md](docs/RUNBOOK_GO_LIVE.md) · [docs/TRIEN_KHAI_HA_TANG_CLOUD_TERRAFORM_GCP.md](docs/TRIEN_KHAI_HA_TANG_CLOUD_TERRAFORM_GCP.md)
- **Biến môi trường CI/CD:** [.github/CI_VARIABLES.md](.github/CI_VARIABLES.md)
- **Hồ sơ kiểm thử (QA):** [TEST_PLAN.md](docs/qa/TEST_PLAN.md) · [TEST_CASES_RTM.md](docs/qa/TEST_CASES_RTM.md) · [BUG_TRACKER.md](docs/qa/BUG_TRACKER.md) · [USER_TESTING_KIT.md](docs/qa/USER_TESTING_KIT.md)
- **Nhật ký kiểm soát AI:** [docs/AI_USAGE_LOG.md](docs/AI_USAGE_LOG.md) · [AI_FEATURES_ISOLATION.md](AI_FEATURES_ISOLATION.md)
- **Bộ báo cáo Tiểu luận Chuyên ngành:** [docs/report-tlcn/README.md](docs/report-tlcn/README.md)

---

## 5. Danh mục Nợ kỹ thuật (Technical Debt) & Kế hoạch xử lý

| Mã TD | Hạng mục nợ kỹ thuật đã nhận diện | Mức độ | Kế hoạch xử lý cụ thể |
|---|---|---|---|
| **TD-01** | Còn 1 vòng phụ thuộc nhẹ giữa `common` ↔ `content-revision` (sau khi đã phá `11/12` vòng phụ thuộc trên `hisgo-codegraph.html`) | Thấp | Tách interface trừu tượng `RevisionAuditPort` vào `common/interfaces/` để khử hoàn toàn chu trình cuối cùng. |
| **TD-02** | Một số thao tác sắp xếp bài viết xu hướng (*trending*) ở bảng tin cộng đồng xử lý ở tầng ứng dụng thay vì SQL chuyên biệt | Trung bình | Chuyển sang truy vấn SQL `ORDER BY` với materialized score hoặc chỉ mục tổng hợp khi lượng bài cộng đồng vượt ngưỡng `10.000`. |
| **TD-03** | Còn một vài tệp thành phần giao diện/AI quy mô lớn cần tiếp tục chia nhỏ theo giới hạn dòng của `CLAUDE.md` | Thấp | Tách sub-components và pure helpers theo từng đợt refactor không đổi API công khai (đã lên danh mục trong `CODE_AUDIT_PLAN.md`). |
| **TD-04** | Quy trình review Pull Request trên GitHub ở giai đoạn đầu chủ yếu trao đổi trực tiếp ngoài GitHub | Trung bình | Áp dụng nhánh bảo vệ (*branch protection*) yêu cầu tối thiểu 1 approval chéo giữa 2 thành viên cho mọi PR mới lên `develop`/`main`. |
| **TD-05** | Chưa hỗ trợ ứng dụng di động gốc (Native Mobile App) và ôn thẻ Flashcards SM-2 ngoại tuyến (Offline Mode) | Mở rộng (v2.0) | Triển khai PWA Service Worker / React Native đồng bộ tiến độ cục bộ trong giai đoạn phát triển tiếp theo. |
