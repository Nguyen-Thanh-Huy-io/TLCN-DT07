<div align="center">

# 🏛️ HISGO — Hệ thống Học Lịch sử Trực tuyến Tích hợp AI (TLCN-DT07)

**Nền tảng học tập, tra cứu sử liệu, ôn luyện chủ động và cộng đồng Lịch sử Việt Nam – Thế giới theo Chương trình GDPT 2018**

[![Production](https://img.shields.io/badge/Production-hisgo.io.vn-7A1F24?style=for-the-badge&logo=google-cloud&logoColor=white)](https://hisgo.io.vn)
[![Backend](https://img.shields.io/badge/NestJS_11-Prisma_7-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](backend/)
[![Frontend](https://img.shields.io/badge/Next.js_16-React_19-111827?style=for-the-badge&logo=nextdotjs&logoColor=white)](frontend/)
[![Terraform](https://img.shields.io/badge/IaC-Terraform_GCP-7B42BC?style=for-the-badge&logo=terraform&logoColor=white)](terraform/)
[![Security](https://img.shields.io/badge/DevSecOps-Gitleaks_%2B_Trivy-0EA5E9?style=for-the-badge&logo=githubactions&logoColor=white)](.github/workflows/)

[🌐 Truy cập Production](https://hisgo.io.vn) · [📐 Kiến trúc hệ thống](docs/report-tlcn/diagrams/architecture/system-architecture.mmd) · [☁️ Kiến trúc triển khai GCP](docs/report-tlcn/diagrams/architecture/deployment-architecture.mmd) · [📘 Tài liệu Báo cáo TLCN](docs/report-tlcn/README.md)

</div>

---

## 📋 Mục lục

1. [Tổng quan dự án & Nhóm thực hiện](#1-tổng-quan-dự-án--nhóm-thực-hiện)
2. [Tính năng nổi bật](#2-tính-năng-nổi-bật)
3. [Hệ sinh thái 5 tính năng AI & Kết quả đánh giá thực đo](#3-hệ-sinh-thái-5-tính-năng-ai--kết-quả-đánh-giá-thực-đo)
4. [Kiến trúc kỹ thuật & Công nghệ sử dụng](#4-kiến-trúc-kỹ-thuật--công-nghệ-sử-dụng)
5. [Cấu trúc kho mã nguồn](#5-cấu-trúc-kho-mã-nguồn)
6. [Hướng dẫn cài đặt & chạy cục bộ (Local Development)](#6-hướng-dẫn-cài-đặt--chạy-cục-bộ-local-development)
7. [Kiểm thử tự động (5 tầng), Độ phủ mã nguồn & Đánh giá AI](#7-kiểm-thử-tự-động-5-tầng-độ-phủ-mã-nguồn--đánh-giá-ai)
8. [CI/CD, DevSecOps & Hạ tầng GCP Cloud (Terraform)](#8-cicd-devsecops--hạ-tầng-gcp-cloud-terraform)
9. [Tài liệu kỹ thuật liên quan](#9-tài-liệu-kỹ-thuật-liên-quan)
10. [Danh mục Nợ kỹ thuật (Technical Debt) & Định hướng phát triển](#10-danh-mục-nợ-kỹ-thuật-technical-debt--định-hướng-phát-triển)

---

## 1. Tổng quan dự án & Nhóm thực hiện

**HISGO** giải quyết bài toán học và tra cứu lịch sử khô khan, rời rạc bằng cách kết nối liền mạch giữa **Kho tư liệu sử học chuẩn hóa**, **Dòng thời gian & Bản đồ lịch sử tương tác**, **Chương trình học có tiến độ**, **Bộ công cụ ôn luyện tích hợp AI (RAG + Gemini Flash)**, **Cộng đồng thảo luận** và **Hệ thống quản trị CMS quy trình duyệt 2 lớp (4-Eyes Review)**.

| Thông tin | Chi tiết |
| :--- | :--- |
| **Mã đề tài** | `TLCN-DT07` — Tiểu luận Chuyên ngành |
| **Nhóm thực hiện** | **Nguyễn Thành Huy** (`23110227`) · **Võ Thành Nhã** (`23110277`) |
| **Môi trường Production** | https://hisgo.io.vn |
| **Lưu trữ Media** | Cloudflare R2 (ưu tiên, miễn phí egress) + Cloudinary fallback |

---

## 2. Tính năng nổi bật

### 🎓 Không gian Người học (Public Portal)
- **Kho tư liệu bài viết (`/bai-viet`)**: Tra cứu theo Danh mục đa cấp (Triều đại, Nhân vật, Sự kiện, Địa danh, Văn hóa, Thể chế...), Thời kỳ, Thẻ, sắp xếp theo niên đại; hỗ trợ lưu tư liệu, ghi chú cá nhân gắn trực tiếp vào bài và hiển thị lưới 3 cột đồng đều.
- **Dòng thời gian & Bản đồ Lịch sử (`/dong-thoi-gian`, `/giai-doan/[slug]`)**: Trục biên niên sử tương tác đa cấp kèm bản đồ vị trí lịch sử (`Leaflet` + `MapLibre GL`).
- **Chương trình học & Luyện tập (`/chuong-trinh-hoc`, `/luyen-tap`)**: Lộ trình học theo chương/bài học, theo dõi điều kiện tiên quyết, luyện đề trắc nghiệm đa dạng (chọn 1, chọn nhiều, đúng/sai, điền khuyết), hệ thống Gamification (XP động, Chuỗi ngày học Streak, Cấp bậc Học giả).
- **Ôn luyện chủ động (`/the-ghi-nho`, `/so-do-tu-duy`)**: Thẻ ghi nhớ theo thuật toán lặp lại ngắt quãng **SM-2** và Sơ đồ tư duy trực quan dựng trên **React Flow + Dagre**.
- **Cộng đồng & Blog Sử học (`/cong-dong`, `/blog`)**: Diễn đàn đặt câu hỏi, chia sẻ bài viết, bình luận lồng nhau realtime qua **Socket.IO**, theo dõi tác giả, chỉnh sửa bài cộng đồng trong cửa sổ **24 giờ**, yêu cầu đăng nhập qua **Hybrid Auth Modal** (Đăng nhập ⇄ Đăng ký OTP + Google OAuth).
- **Trải nghiệm người dùng (UX)**: Hệ thống **Heritage Shimmer Skeleton** (`loading.tsx`) cho 13 route chính và **Guided Tour** tự động hướng dẫn 1 lần đầu trên 14 trang.

### 🛠️ Hệ thống Quản trị Nội dung (CMS — RBAC 4 vai trò)
- **Phân quyền 4 cấp**: `USER`, `MODERATOR` (Biên tập viên), `ADMIN` (Người duyệt), `SUPERADMIN` (Quản trị hệ thống).
- **Quy trình duyệt 4 mắt (4-Eyes Approval)**: Biên tập viên soạn thảo/chỉnh sửa bài đã xuất bản thông qua cơ chế **Content Revision**; Người duyệt so sánh diff và Phê duyệt/Từ chối bắt buộc có lý do tại `/review`.
- **Trình soạn thảo đa khối (`BlockBuilderCanvas` + TipTap 3)**: Hỗ trợ văn bản giàu định dạng, hình ảnh, thư viện ảnh (Media Gallery), video, bảng so sánh, FAQ, mốc thời gian và câu hỏi nhúng.

---

## 3. Hệ sinh thái 5 tính năng AI & Kết quả đánh giá thực đo

HISGO tích hợp **Google Cloud Vertex AI RAG Engine** và **Gemini Flash** với cơ chế cô lập lỗi (fallback an toàn khi quota/mạng gián đoạn) và bộ kiểm thử đo đạc định lượng trên **58 mẫu Golden Dataset** (`backend/test/eval/ai-golden-dataset.json`):

| # | Tính năng AI | Mô tả chức năng | Số mẫu | p50 Latency | p95 Latency | Độ chính xác & Chất lượng thực đo (`hisgo.io.vn`) | Tỷ lệ lỗi HTTP |
| :-: | :--- | :--- | :---: | :---: | :---: | :--- | :---: |
| 1 | **Trợ lý Sử Gia AI (RAG)** | Hỏi đáp sử liệu nội bộ kèm trích dẫn bài viết (`suggestedLinks`), điều hướng tính năng & từ chối câu hỏi ngoài lịch sử | 20 | 5,65 s | 6,93 s | Pass chung: **85,0%** (17/20), Citation hợp lệ: **91,7%**, Từ chối ngoài phạm vi: **100%** | 0% |
| 2 | **Bản đồ Khái niệm ngữ nghĩa (SEM)** | Khám phá khái niệm trên không gian 2D vô tận, tự gắn nhãn thực thể (`entityLabel`) và quan hệ cha–con (`relationLabel`, `relationNote`) | 8 | 5,56 s | 9,37 s | Accuracy: **100%** (8/8), SEM Schema & Relation: **100%**, Từ chối ngoài phạm vi: **100%** | 0% |
| 3 | **Sinh Flashcard AI** | Tổng hợp bộ thẻ SM-2 từ chủ đề, bài viết, bài học, ghi chú cá nhân hoặc câu Quiz từng làm sai | 5 | 10,47 s | 17,83 s | Schema hợp lệ: **100%** (5/5), Bám sát nguồn: **100%** (TB 5,0 thẻ/lượt) | 0% |
| 4 | **Sinh Mindmap AI** | Tự động nhận diện cấu trúc và dựng đồ thị cây/nhánh lịch sử (`nodes`/`edges`) trên React Flow | 5 | 10,67 s | 12,99 s | Graph hợp lệ: **100%** (5/5), Độ phủ ý chính: **100%** (TB 10,8 nodes/sơ đồ) | 0% |
| 5 | **AI Sentinel Kiểm duyệt** | Kết hợp Gemini Flash + bộ quy tắc Sentinel phát hiện xuyên tạc chủ quyền, thô tục, phân biệt vùng miền & spam | 20 | — | 23,69 ms | Accuracy: **100%**, Precision: **100%**, Recall: **100%**, **F1 = 100%** (`TP=10, FP=0, TN=10, FN=0`) | 0% |

---

## 4. Kiến trúc kỹ thuật & Công nghệ sử dụng

| Tầng | Công nghệ chính |
| :--- | :--- |
| **Frontend** | Next.js `16.4` (App Router), React `19`, TypeScript, Tailwind CSS `v4`, Framer Motion, TipTap `3`, React Flow (`@xyflow/react`), Leaflet + MapLibre GL, Socket.IO Client |
| **Backend** | NestJS `11`, Prisma ORM `7`, PostgreSQL `17` (`pgvector`), Redis `7` + BullMQ, Socket.IO, Winston Logger, Nodemailer (OTP trực tiếp + Queue fallback) |
| **AI & RAG** | Google Cloud Vertex AI RAG Engine, Gemini Flash, Google Search Grounding |
| **Storage & Auth** | Cloudflare R2 (AWS S3 SDK v3), Cloudinary (fallback), JWT (`HttpOnly` Cookie via API Proxy), Google OAuth 2.0, OTP 6 số |
| **Cloud & IaC** | Google Cloud Platform (Cloud Run, Cloud SQL, Compute Engine `e2-micro` Docker Redis, HTTPS Load Balancer + Cloud CDN + Managed SSL, Secret Manager, Cloud Monitoring), Terraform `>= 1.5` |
| **QA & DevSecOps** | Jest, Supertest, Vitest, Playwright (2 shards), ESLint + SonarJS, `jscpd`, `knip`, Gitleaks, Trivy Container Scanner |

---

## 5. Cấu trúc kho mã nguồn

```text
TLCN-DT07/
├── backend/                  # NestJS 11 + Prisma 7 + PostgreSQL 17 (pgvector) + Redis 7 / BullMQ + Socket.IO
│   ├── src/                  # 26 domain modules (REST API, Guards, Strategies, Gateways, AI, Moderation)
│   ├── prisma/               # Schema đa tệp, SQL migrations, seed scripts & RAG export/sync pipeline
│   ├── templates/emails/     # Mẫu HTML email OTP xác minh & đặt lại mật khẩu
│   ├── test/                 # 14 API Integration E2E suites, perf/load-smoke.mjs & eval/ (AI Benchmark Kit)
│   ├── Dockerfile            # Multi-stage Node 22 Alpine production image
│   ├── docker-compose.yaml   # PostgreSQL 17 (pgvector) + Redis 7.2 + pgAdmin cho local
│   └── .env.example
├── frontend/                 # Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4
│   ├── src/
│   │   ├── app/              # App Router pages + 13 loading.tsx Heritage Shimmer Skeletons + /api-proxy
│   │   ├── components/       # Header, AuthModalHost, AuthRequiredGate, HeritageSkeleton, Timeline, Common UI
│   │   ├── features/         # 28 feature modules (Public + CMS + AI Study Tools + Community + Guided Tour)
│   │   └── services/         # API client, Auth session, RBAC policy, Public content facades
│   └── tests/                # 66 Vitest unit suites (277 tests) + Playwright Full-Stack E2E suites
├── terraform/                # Infrastructure as Code trên Google Cloud
│   ├── modules/              # 8 modules: vpc, database, redis, storage, secrets, compute, loadbalancer, monitoring
│   └── environments/prod/    # Cấu hình triển khai Production (hisgo.io.vn)
├── .github/workflows/        # 4 pipeline CI/CD & DevSecOps:
│   ├── backend-ci.yml        # Lint, Audit, Unit Coverage, 14 API E2E, Load Smoke, Docker Build & Trivy Gate
│   ├── frontend-ci.yml       # Typecheck, Lint, Vitest, Playwright E2E (2 shards), Docker Smoke & Trivy Gate
│   ├── deploy-gcp.yml        # Build song song, đẩy Artifact Registry, Prisma Migrate Job & deploy Cloud Run
│   └── secret-scan.yml       # Gitleaks quét lộ secret toàn kho mã nguồn (blocking)
├── docs/                     # Đặc tả kiến trúc, Sequence Diagrams, QA, Runbook Go-Live & Báo cáo TLCN
├── CLAUDE.md                 # Quy chuẩn lập trình (SOLID, Coding Convention, Bảo mật, Anti-XSS)
├── MAP_PROJECT.md            # Bản đồ ánh xạ nhanh FE ⇄ BE
└── AGENTS.md                 # Quy tắc thao tác nhanh trên workspace
```

---

## 6. Hướng dẫn cài đặt & chạy cục bộ (Local Development)

### Yêu cầu môi trường
- **Node.js** `>= 20 LTS` (khuyến nghị `Node 22`) & `npm`
- **Docker Desktop** / **Docker Engine** (chạy PostgreSQL 17 `pgvector` và Redis 7.2)

### Bước 1: Khởi động PostgreSQL & Redis (Docker)
```bash
cd backend
docker compose up -d
```
- **PostgreSQL 17 (`pgvector`)**: cổng `5433` (database `tlcn_db`, user `admin`, pass `admin`)
- **Redis 7.2**: cổng `6379`
- **pgAdmin**: `http://localhost:8080` (`admin@example.com` / `admin`)

### Bước 2: Cấu hình & khởi chạy Backend (cổng `5000`)
```bash
cd backend
cp .env.example .env       # Điền cấu hình local (DB, JWT, SMTP App Password, R2/Cloudinary, Vertex AI)
npm install
npx prisma generate
npx prisma migrate deploy  # Áp toàn bộ SQL migrations
npm run seed:all           # Nạp dữ liệu mẫu khởi tạo
npm run start:dev
```
- **API Server**: `http://localhost:5000`
- **Swagger UI (dev)**: `http://localhost:5000/docs` *(tắt mặc định trên Production trừ khi bật `ENABLE_SWAGGER=true`)*
- **Health & Metrics**: `GET /health`, `GET /metrics`, `GET /metrics/json`

> **Lưu ý:** Để gửi mã OTP qua Gmail SMTP ở local, sử dụng **Google App Password (16 ký tự)** cho biến `EMAIL_PASS` (không dùng mật khẩu đăng nhập Gmail thường).

### Bước 3: Cấu hình & khởi chạy Frontend (cổng `3000`)
```bash
cd frontend
cp .env.example .env.local # Đảm bảo BACKEND_INTERNAL_URL=http://127.0.0.1:5000
npm install
npm run dev
```
- **Ứng dụng Web**: `http://localhost:3000`

---

## 7. Kiểm thử tự động (5 tầng), Độ phủ mã nguồn & Đánh giá AI

### Phân tích tĩnh & Kiểm soát chất lượng mã nguồn
```bash
# Backend: Typecheck + ESLint (SonarJS, max-warnings=0) + jscpd + knip
cd backend && npx tsc --noEmit && npm run audit

# Frontend: Typecheck + ESLint (SonarJS, max-warnings=0) + jscpd + knip
cd frontend && npx tsc --noEmit && npm run audit
```

### Thực thi bộ kiểm thử 5 tầng
```bash
# Tầng 1 — Backend Unit & Controller (109 suites / 1.047 tests)
# Kết quả thực đo: Lines 84.76% | Statements 83.77% | Functions 78.43% | Branches 70.21%
cd backend && npm run test:cov

# Tầng 2 & 3 — Backend Integration & API E2E (14 suites / 126 tests trên DB _e2e + Redis riêng)
cd backend && npm run test:e2e:prepare && npm run test:e2e

# Tầng 1 — Frontend Unit & Component (66 Vitest suites / 277 tests)
cd frontend && npm run test:cov

# Tầng 4 — Frontend Full-Stack UI E2E (Playwright Chromium Headless)
cd frontend && npm run test:e2e

# Tầng 5 — Kiểm thử hiệu năng & chịu tải (Load & Auth Rate-Limit Smoke)
node backend/test/perf/load-smoke.mjs
```

### Đánh giá định lượng 5 tính năng AI (Golden Dataset)
```bash
cd backend

# 1. Đo AI Sentinel Kiểm duyệt nội dung (20 mẫu -> Precision / Recall / F1 / p95)
npm run eval:moderation

# 2. Đo trực tiếp 4 API AI (Sử Gia AI, SEM, Flashcard AI, Mindmap AI) trên Production hoặc Local
EVAL_BASE_URL=https://hisgo.io.vn/api-proxy \
EVAL_EMAIL=<email_tai_khoan> \
EVAL_PASSWORD=<mat_khau> \
npm run eval:ai
```
Báo cáo tự động gộp đủ 5/5 tính năng kèm trích đoạn response được lưu tại `backend/coverage/ai-eval-report.json` và `backend/coverage/ai-eval-report.md`.

---

## 8. CI/CD, DevSecOps & Hạ tầng GCP Cloud (Terraform)

### 4 Pipeline GitHub Actions
1. **`secret-scan.yml` (Gitleaks)**: Quét rò rỉ API key/secret trên toàn kho mã nguồn, chạy độc lập ~20s và **blocking** ngay khi có phát hiện mới.
2. **`backend-ci.yml`**: Chạy song song Lint/Audit + Unit Coverage + 14 API E2E + Load Smoke → Build Docker (Buildx GHA Cache) → **Trivy Security Gate** (xuất Artifact JSON + bảng Markdown ngay trên UI Summary + **chặn pipeline `exit-code: 1`** nếu có lỗ hổng `CRITICAL` đã có bản vá).
3. **`frontend-ci.yml`**: Chạy song song Typecheck/Lint/Vitest + Playwright E2E (2 shards) + Docker Smoke & **Trivy Security Gate** → Publish Docker Hub khi merge `main`.
4. **`deploy-gcp.yml`**: Build song song image Backend/Frontend lên **GCP Artifact Registry**, thực thi `hisgo-db-migrate` Cloud Run Job áp migration tự động, và cập nhật 2 dịch vụ **Cloud Run** (`hisgo-backend`, `hisgo-frontend`).

### Hạ tầng Cloud GCP quản lý bằng Terraform (`terraform/environments/prod`)
- **Compute**: Cloud Run `hisgo-backend` & `hisgo-frontend` (`min_instance_count = 0`, tự động scale-to-zero tiết kiệm chi phí) + Cloud Run Job `hisgo-db-migrate`.
- **Database & Cache**: Cloud SQL PostgreSQL (Private IP) + **Redis 7 Docker** tự vận hành trên Compute Engine `e2-micro` (`cos-cloud/cos-stable`) nội bộ VPC (giảm ~80% chi phí so với Memorystore).
- **Networking & Edge**: Global HTTPS Load Balancer + Cloud CDN + Google-managed SSL (`hisgo.io.vn`) + VPC Access Connector.
- **Secrets & Observability**: Google Secret Manager (DB, JWT, R2, Cloudinary, OAuth, SMTP OTP) + **Cloud Monitoring Dashboard** 6 biểu đồ, Uptime Check 3 khu vực, 2 Log-based Metrics (`hisgo_backend_5xx`, `hisgo_ai_errors`) và 5 Alert Policies gửi email cảnh báo.

```bash
# Kiểm tra và áp dụng thay đổi hạ tầng GCP
cd terraform/environments/prod
terraform init
terraform plan
terraform apply
```

---

## 9. Tài liệu kỹ thuật liên quan

- **Hướng dẫn Go-Live & Terraform GCP**: [docs/RUNBOOK_GO_LIVE.md](docs/RUNBOOK_GO_LIVE.md) · [docs/TRIEN_KHAI_HA_TANG_CLOUD_TERRAFORM_GCP.md](docs/TRIEN_KHAI_HA_TANG_CLOUD_TERRAFORM_GCP.md)
- **Biến môi trường CI/CD**: [.github/CI_VARIABLES.md](.github/CI_VARIABLES.md)
- **Hồ sơ Kiểm thử (QA)**: [TEST_PLAN.md](docs/qa/TEST_PLAN.md) · [TEST_CASES_RTM.md](docs/qa/TEST_CASES_RTM.md) · [BUG_TRACKER.md](docs/qa/BUG_TRACKER.md) · [USER_TESTING_KIT.md](docs/qa/USER_TESTING_KIT.md)
- **Kiểm soát & Cô lập tính năng AI**: [docs/AI_USAGE_LOG.md](docs/AI_USAGE_LOG.md) · [AI_FEATURES_ISOLATION.md](AI_FEATURES_ISOLATION.md)
- **Bộ báo cáo Tiểu luận Chuyên ngành**: [docs/report-tlcn/README.md](docs/report-tlcn/README.md)

---

## 10. Danh mục Nợ kỹ thuật (Technical Debt) & Định hướng phát triển

| Mã TD | Hạng mục nợ kỹ thuật đã nhận diện | Mức độ | Kế hoạch xử lý cụ thể |
| :---: | :--- | :---: | :--- |
| **TD-01** | Còn 1 vòng phụ thuộc nhẹ giữa `common` ↔ `content-revision` (sau khi đã phá `11/12` vòng phụ thuộc trên `hisgo-codegraph.html`) | Thấp | Tách interface trừu tượng `RevisionAuditPort` vào `common/interfaces/` để khử hoàn toàn chu trình cuối cùng. |
| **TD-02** | Một số thao tác sắp xếp bài viết xu hướng (*trending*) ở bảng tin cộng đồng xử lý ở tầng ứng dụng thay vì SQL chuyên biệt | Trung bình | Chuyển sang truy vấn SQL `ORDER BY` với materialized score hoặc chỉ mục tổng hợp khi lượng bài cộng đồng vượt ngưỡng `10.000`. |
| **TD-03** | Còn một vài tệp thành phần giao diện/AI quy mô lớn cần tiếp tục chia nhỏ theo giới hạn dòng của `CLAUDE.md` | Thấp | Tách sub-components và pure helpers theo từng đợt refactor không đổi API công khai (đã lên danh mục trong `CODE_AUDIT_PLAN.md`). |
| **TD-04** | Quy trình review Pull Request trên GitHub ở giai đoạn đầu chủ yếu trao đổi trực tiếp ngoài GitHub | Trung bình | Áp dụng nhánh bảo vệ (*branch protection*) yêu cầu tối thiểu 1 approval chéo giữa 2 thành viên cho mọi PR mới lên `develop`/`main`. |
| **TD-05** | Chưa hỗ trợ ứng dụng di động gốc (Native Mobile App) và ôn thẻ Flashcards SM-2 ngoại tuyến (Offline Mode) | Mở rộng (v2.0) | Triển khai PWA Service Worker / React Native đồng bộ tiến độ cục bộ trong giai đoạn phát triển tiếp theo. |
