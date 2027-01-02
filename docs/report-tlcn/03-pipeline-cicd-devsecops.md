# PIPELINE CI/CD, DEVSECOPS & TRIỂN KHAI PRODUCTION (GCP + TERRAFORM)

> **Hệ thống Production:** https://hisgo.io.vn (GCP vùng `asia-southeast1`)  
> **Mốc đối chiếu:** Nhánh `main` commit `2124203` (PR `#69`, `02/01/2027`)  
> **Tài liệu liên quan:** [RUNBOOK_GO_LIVE.md](../RUNBOOK_GO_LIVE.md) · [TRIEN_KHAI_HA_TANG_CLOUD_TERRAFORM_GCP.md](../TRIEN_KHAI_HA_TANG_CLOUD_TERRAFORM_GCP.md) · [CI_VARIABLES.md](../../.github/CI_VARIABLES.md)

---

## 1. Sơ đồ kiến trúc Pipeline & Triển khai Production

- **Sơ đồ Pipeline CI/CD:** [diagrams/cicd/cicd-pipeline.mmd](./diagrams/cicd/cicd-pipeline.mmd)
- **Sơ đồ Triển khai GCP (Terraform):** [diagrams/architecture/deployment-architecture.mmd](./diagrams/architecture/deployment-architecture.mmd)

## 2. Cấu trúc 4 Workflow GitHub Actions

| Workflow | Trigger chính | Vai trò & Quality Gates |
| :--- | :--- | :--- |
| [secret-scan.yml](../../.github/workflows/secret-scan.yml) | `push` / `pull_request` (`main`, `master`, `develop`), `workflow_dispatch` | Quét toàn bộ lịch sử Git bằng **Gitleaks `v8.30.1`** với `--gitleaks-ignore-path=/repo/.gitleaksignore`; **chặn pipeline (`blocking`)** khi phát hiện bất kỳ secret mới nào. |
| [backend-ci.yml](../../.github/workflows/backend-ci.yml) | `push` (`main`, `master`), `pull_request` (`main`, `develop`) | 4 jobs: `tsc` + ESLint (`--max-warnings=0`) + Jest (`≥ 70%` Lines) → Integration/API E2E (`50` migrations) + `load-smoke.mjs` → Docker Buildx + Smoke + **Trivy** (xuất JSON summary `CRITICAL,HIGH` `exit-code: 0` **và bước chặn `exit-code: 1` với `CRITICAL` có bản vá**) → Publish Docker Hub & Release Gate. |
| [frontend-ci.yml](../../.github/workflows/frontend-ci.yml) | `push` (`main`, `master`), `pull_request` (`main`, `develop`) | 5 jobs: `tsc` + ESLint (`--max-warnings=0`) + Vitest (`≥ 70%` Lines trên 14 mô-đun lõi) → Playwright E2E song song **2 shards** → Docker Buildx + HTTP `200` Smoke (`/login`) + **Trivy** (JSON summary `CRITICAL,HIGH` **và bước chặn `exit-code: 1` với `CRITICAL` có bản vá**) → Publish Docker Hub & Release Gate. |
| [deploy-gcp.yml](../../.github/workflows/deploy-gcp.yml) | `push` (`main` trên `backend/**`, `frontend/**`, `terraform/**`), `workflow_dispatch` | 6 jobs: `validate-gcp-secrets` → chạy song song (`test`, `build-backend`, `build-frontend`) → `migrate` (Cloud Run Job `hisgo-db-migrate` chạy `prisma migrate deploy` trong VPC) → `deploy` song song `hisgo-backend` & `hisgo-frontend`. |

---

## 3. Thống kê vận hành thực tế trên nhánh `main` (100 lượt gần nhất đến `02/01/2027`)

Số liệu tổng hợp trực tiếp từ GitHub Actions API (`gh run list --branch main --limit 100`):

| Workflow | Tổng lượt | Thành công | Thất bại | Tỷ lệ thành công | Thời lượng TB (Min–Max) | Lượt chạy mới nhất trên `main` |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Backend CI/CD Pipeline** | 28 | 28 | 0 | **`100,00%`** | `6,66 phút` (`5,37–8,22p`) | [`#53273221566`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53273221566) (`2124203`, PR `#69`) |
| **Frontend CI/CD Pipeline** | 28 | 28 | 0 | **`100,00%`** | `10,01 phút` (`8,18–12,27p`) | [`#53089290114`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53089290114) (`839ef5e`, PR `#68`) |
| **Secret Scan (Gitleaks)** | 12 | 12 | 0 | **`100,00%`** | `0,47 phút` (`0,33–0,75p`) | [`#53273221583`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53273221583) (`2124203`, PR `#69`) |
| **Deploy to GCP (Production)** | 32 | 30 | 2 | **`93,75%`** | `7,39 phút` (`3,40–27,87p`) | [`#53273221565`](https://github.com/Nguyen-Thanh-Huy-io/TLCN-DT07/actions/runs/53273221565) (`2124203`, PR `#69`) |
| **Tổng hợp 4 workflow** | **100** | **98** | **2** | **`98,00%`** | — | **Vượt ngưỡng mục tiêu `≥ 90%`** |

### Ghi nhận minh bạch 2 lượt Deploy thất bại ban đầu
- **`#47069994244` (`8ae3232`, PR `#18`, `03/12/2026`):** Giai đoạn đầu thiết lập hạ tầng GCP (quyền IAM / secret nạp vào Cloud Run trước khi ổn định job tiền kiểm `validate-gcp-secrets`).
- **`#50590939327` (`9a53060`, PR `#27`, `20/12/2026`):** Lỗi đồng bộ biến cấu hình triển khai khi hợp nhất `develop → main`. Toàn bộ các lượt phát hành sau đó (bao gồm PR `#39`, `#48`, `#49`, `#51`, `#52`, `#66`, `#68`, `#69`) đều **thành công 100%**.

*(Lưu ý phạm vi đo: thời lượng `7,39 phút` là thời gian chạy của workflow `deploy-gcp.yml` từ trigger đến hoàn tất deploy Production; PR `#69` không thay đổi `frontend/**` nên không kích hoạt lại `frontend-ci.yml`.)*

---

## 4. Hạ tầng GCP (Terraform IaC), Quản lý Secret, Rollback & Giám sát

| Hạng mục | Cấu hình hiện hành (`terraform/environments/prod`) | Xác minh thực tế & Ghi chú giới hạn |
| :--- | :--- | :--- |
| **Production Live** | `https://hisgo.io.vn` — Global HTTPS Load Balancer + Google-managed SSL + Cloud Run v2 `hisgo-backend` & `hisgo-frontend` (`1 vCPU / 512 MiB`, `min=0, max=10`, `ENABLE_SWAGGER=false`) | Đang vận hành bản PR `#69` (`2124203`). Cloud Armor tạm tắt do hạn mức `SECURITY_POLICY` của dự án. |
| **Terraform IaC & Secrets** | `8` module (`vpc`, `database`, `redis`, `storage`, `secrets`, `compute`, `loadbalancer`, `monitoring`), `16` khóa bí mật trong **Google Secret Manager** + `4` GitHub Actions Variables (`GOOGLE_CLOUD_*`), IAM tối thiểu cho `hisgo-cloudrun-sa`. | Toàn bộ secret quản lý ngoài mã nguồn; không nhúng vào image Docker. |
| **Database & Cache** | Cloud SQL PostgreSQL (Private IP, PITR 7 ngày) + **Redis 7 Docker** tự vận hành trên Compute Engine `e2-micro` (`cos-cloud/cos-stable`) nội bộ VPC (giảm ~80% chi phí so với Memorystore). | Job `hisgo-db-migrate` (`max_retries=0, timeout=600s`) chạy `prisma migrate deploy` trong VPC **trước khi** cập nhật dịch vụ; đồng bộ `50/50` migrations. |
| **Đánh phiên bản & Rollback** | Image đẩy lên Artifact Registry (`asia-southeast1-docker.pkg.dev/<project>/hisgo-docker/`) gắn tag bất biến `${GITHUB_SHA::8}` và `:latest`; rollback tức thì bằng `gcloud run services update-traffic`. | **Đã diễn tập live ngày `28/12/2026`:** Backend `00019-8ct → 00018-t54` (`21,01 s`) → `latest` (`8,92 s`, đối chiếu khớp `revision_name` trên log); Frontend diễn tập chuyển revision tương tự thành công. |
| **Giám sát & Cảnh báo** | [terraform/modules/monitoring/main.tf](../../terraform/modules/monitoring/main.tf): `1` Dashboard (`hisgo_overview`), Uptime Check HTTPS đa vùng (`ASIA_PACIFIC`, `USA`, `EUROPE`), **`2` Log-based Metrics** (`hisgo_backend_5xx`, `hisgo_ai_errors`), **`5` Alert Policies Email** (`domain_down`, `backend_5xx`, `backend_high_memory >85%`, `cloudsql_high_cpu >80%`, `cloudsql_high_disk >85%`) & `GET /metrics` Prometheus. | Toàn bộ `5` Alert Policies đều khai báo `ENABLED` (đã xác nhận gửi cảnh báo thực tế với `hisgo_backend_5xx`). **Ghi chú trung thực:** Uptime Check đang cấu hình `period = 900s` (tối đa cho phép Cloud Run scale-to-zero) và `timeout = 10s`, chênh lệch so với mục tiêu lý thuyết `60s` ở NFR-06 do cân bằng chi phí và cold start khi `min=0`; Cloud Armor tạm tắt do quota `SECURITY_POLICY_RULES = 0`. |
