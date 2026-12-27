# RUNBOOK GO-LIVE HISGO (GCP + Terraform)

## 1) Mục tiêu
Runbook này hướng dẫn triển khai HISGO lên GCP theo thứ tự ưu tiên, giảm rủi ro khi go-live lần đầu.

## 2) Phạm vi hạ tầng hiện tại (`23/12/2026`, `main` `0d902f0`)
- Terraform environment: `terraform/environments/prod` (8 module: `vpc`, `database`, `redis`, `storage`, `secrets`, `compute`, `loadbalancer`, `monitoring`)
- Compute: Cloud Run (`hisgo-frontend`, `hisgo-backend` tích hợp BullMQ/cron, `hisgo-db-migrate` migration job; đã gỡ dịch vụ worker chạy riêng)
- Database: Cloud SQL PostgreSQL 16 (private IP, PITR 7 ngày)
- Cache/Queue: Redis 7 (Docker trên Compute Engine `e2-micro` nội bộ)
- Secret: Secret Manager (16 khóa bí mật) + GitHub Secrets (`GCP_SA_KEY`) + 4 GitHub Actions Variables (`GOOGLE_CLOUD_*`)
- Networking: VPC + Direct VPC Egress + private peering
- Edge: External HTTPS Load Balancer + Cloud Armor + Managed SSL + CDN (`https://hisgo.io.vn`)
- Artifact: Artifact Registry (`hisgo-docker`)
- Storage: GCS bucket cho RAG corpus (`gs://hisgo-rag-knowledge`) + Cloudflare R2 (giữ Cloudinary dự phòng)

## 3) Điều kiện trước khi chạy
- Có quyền trên GCP project production.
- Đã cài: `gcloud`, `terraform >= 1.5`, Docker.
- Đăng nhập đúng account:

```bash
gcloud auth login
gcloud config set project <PROJECT_ID>
```

- Chuẩn bị domain và quyền sửa DNS.

## 4) Checklist P0 (Bắt buộc trước go-live)

### P0.1. Chốt biến môi trường production
1. Tạo file thật từ mẫu:

```bash
cd terraform/environments/prod
cp terraform.tfvars.example terraform.tfvars
```

2. Điền đúng:
- `project_id`
- `region`
- `domain_name`
- `backend_image`, `frontend_image` (tag version cụ thể, không chỉ `latest`)
- `jwt_secret`, OAuth, Cloudinary
- `db_password` (nếu muốn cố định)

3. Không để placeholder ở bất kỳ secret nào.

### P0.2. Bật remote state GCS cho Terraform
1. Tạo bucket state:

```bash
gcloud storage buckets create gs://<PROJECT_ID>-tfstate-prod --location=asia-southeast1
```

2. Bật versioning:

```bash
gcloud storage buckets update gs://<PROJECT_ID>-tfstate-prod --versioning
```

3. Sửa `terraform/environments/prod/backend.tf` để bật:

```hcl
terraform {
  backend "gcs" {
    bucket = "<PROJECT_ID>-tfstate-prod"
    prefix = "terraform/state/prod"
  }
}
```

4. Migrate local state lên remote:

```bash
terraform init -migrate-state
```

### P0.3. IAM tối thiểu cho tài khoản deploy
Đảm bảo tài khoản chạy Terraform không dùng Owner toàn quyền lâu dài.
Tối thiểu cần quyền thao tác các nhóm dịch vụ:
- Cloud Run
- Cloud SQL
- Redis
- Secret Manager
- Compute/LB/Network
- Artifact Registry

Khuyến nghị: tạo service account deploy riêng và gán role theo nguyên tắc least privilege.

### P0.4. Harden Cloud SQL trước go-live
Mục tiêu: tránh downtime ngoài ý muốn, tránh xóa nhầm DB production, và đảm bảo khả năng khôi phục.

1. Quyết định chế độ HA cho production
- Dùng `REGIONAL` nếu cần uptime cao và chấp nhận chi phí cao hơn.
- Dùng `ZONAL` nếu đang bootstrap nhanh, chấp nhận rủi ro cao hơn khi zone gặp sự cố.

2. Cập nhật Terraform module database theo chuẩn production
- Sửa file `terraform/modules/database/main.tf`:
  - `availability_type`: đặt thành `REGIONAL` (hoặc giữ `ZONAL` nếu chưa cần HA)
  - `deletion_protection`: đặt thành `true`
  - Giữ `backup_configuration.enabled = true`
  - Giữ `point_in_time_recovery_enabled = true`
  - Kiểm tra `transaction_log_retention_days` đủ cho nhu cầu khôi phục (mặc định hiện tại là 7)
  - Giữ `disk_autoresize = true`
  - Kiểm tra `disk_size` khởi tạo đủ dùng (khuyến nghị bắt đầu từ 50GB cho production thật)

3. Chạy plan có chủ đích chỉ cho DB trước khi apply toàn hệ thống

```bash
cd terraform/environments/prod
terraform plan -target=module.database -out tfplan-db
terraform show tfplan-db
```

Điểm cần review trong plan:
- Không có hành động hủy rồi tạo lại (`-/+`) Cloud SQL instance nếu bạn không chủ đích thay mới.
- Chỉ thấy cập nhật tại chỗ (`~`) các thuộc tính bảo vệ/hardening.

4. Apply thay đổi DB

```bash
terraform apply tfplan-db
```

5. Verify sau apply bằng gcloud

```bash
gcloud sql instances list
gcloud sql instances describe <INSTANCE_NAME> --format="yaml(settings.availabilityType,settings.backupConfiguration,deletionProtectionEnabled,settings.dataDiskSizeGb,settings.storageAutoResize,region)"
```

Tiêu chí pass:
- `settings.availabilityType = REGIONAL` (nếu chọn HA)
- `deletionProtectionEnabled = true`
- `settings.backupConfiguration.enabled = true`
- `settings.backupConfiguration.pointInTimeRecoveryEnabled = true`
- `settings.storageAutoResize = true`

6. Diễn tập khôi phục tối thiểu (không làm trên giờ cao điểm)
- Xác nhận có backup gần nhất.
- Xác nhận có thể tạo bản restore test tại môi trường staging/sandbox từ mốc PITR.

7. Nếu đang ở giai đoạn bootstrap nhanh
- Cho phép giữ `ZONAL` tạm thời để giảm chi phí.
- Vẫn bắt buộc bật `deletion_protection = true`, backup và PITR.
- Đặt deadline nâng lên `REGIONAL` ngay sau khi có traffic thật ổn định.

### P0.5. Nạp secrets production vào Secret Manager (16 khóa)
Xác nhận đủ secrets mà Cloud Run đang mount:
- database url, jwt secret
- bộ 5 khóa Cloudflare R2 + bộ 3 khóa Cloudinary dự phòng
- google oauth client id/secret & GCP service account json
- bộ 3 khóa email SMTP

Kiểm tra runtime đọc secret thành công ở log `hisgo-backend`.

### P0.6. Build & push image có version tag
1. Build image backend/frontend
2. Push lên Artifact Registry
3. Cập nhật đúng URI vào `terraform.tfvars`

Ví dụ format:
- `asia-southeast1-docker.pkg.dev/<PROJECT_ID>/hisgo-docker/backend:v1.0.0`
- `asia-southeast1-docker.pkg.dev/<PROJECT_ID>/hisgo-docker/frontend:v1.0.0`

### P0.7. Plan và Apply Terraform
Trong `terraform/environments/prod`:

```bash
terraform init
terraform validate
terraform plan -out tfplan
terraform apply tfplan
```

Bắt buộc review plan trước apply.

### P0.8. Chạy migration database
Lấy output tên Cloud Run Job migration rồi chạy:

```bash
gcloud run jobs execute <MIGRATION_JOB_NAME> --region=<REGION>
```

Xác nhận migration thành công trong logs.

### P0.9. DNS và SSL
1. Lấy `load_balancer_ip` từ Terraform output.
2. Trỏ A record domain về IP đó.
3. Chờ Google Managed SSL chuyển trạng thái active.

### P0.10. Smoke test bắt buộc
- Frontend mở được qua HTTPS.
- Backend health endpoint OK.
- Login/OAuth hoạt động.
- CRUD lõi: bài viết, bài học, quiz.
- Redis cache/queue hoạt động.
- AI feature gọi được (assistant/moderation/flashcard/mindmap).

## 5) Checklist P1 (Ngay sau khi ổn định)

### P1.1. Monitoring & Alerting
Bật:
- Uptime checks frontend/backend
- Alert 5xx, latency cao
- Alert CPU/memory Cloud Run
- Alert Cloud SQL (connection, disk, CPU)
- Alert Redis memory/eviction

### P1.2. Cloud Armor tuning
- Rà rule chống SQLi/XSS
- Bổ sung rate limit theo endpoint nhạy cảm (`/auth`, `/comments`, AI endpoints)

### P1.3. CI/CD có gate an toàn
Pipeline khuyến nghị:
1. lint/test
2. build image
3. security scan image
4. terraform plan
5. manual approval
6. terraform apply/deploy

### P1.4. Cost guardrails
- Tạo budget alert theo project
- Theo dõi chi phí theo service
- Tối ưu min/max instances Cloud Run theo traffic thực

## 6) Checklist P2 (Nâng cấp tiếp theo)
- Chuyển media từ Cloudinary sang GCS + signed URL + CDN (nếu muốn giảm phụ thuộc bên thứ ba)
- Đưa analytics học tập sang BigQuery + dashboard
- Viết DR runbook (restore DB, rollback app)
- Chuẩn hóa governance multi-environment (staging/prod)

## 7) Quy trình rollback nhanh

### 7.1. Rollback ứng dụng
1. Giữ lại tag image trước đó.
2. Cập nhật `backend_image`/`frontend_image` về tag cũ trong `terraform.tfvars`.
3. `terraform apply` lại.

### 7.2. Rollback dữ liệu
- Không rollback DB thủ công nếu chưa có kế hoạch migration ngược.
- Ưu tiên dùng backup/PITR của Cloud SQL theo mốc thời gian.

## 8) Definition of Done (Go-live hoàn tất)
Tất cả điều kiện sau đều đúng:
1. Domain HTTPS hoạt động ổn định.
2. Frontend gọi backend thành công.
3. Cloud SQL private connectivity hoạt động.
4. Redis nội bộ + BullMQ trong `hisgo-backend` xử lý queue ổn định.
5. Không còn secret hardcode.
6. Có alert tối thiểu cho uptime và lỗi nghiêm trọng.
7. Có rollback plan đã kiểm chứng.

## 9) Lệnh tham chiếu nhanh

```bash
# Terraform (prod)
cd terraform/environments/prod
terraform init
terraform validate
terraform plan -out tfplan
terraform apply tfplan
terraform output

# Cloud Run Job migration
gcloud run jobs execute <MIGRATION_JOB_NAME> --region=<REGION>

# Xem service Cloud Run
gcloud run services list --region=<REGION>

# Xem logs backend
gcloud logging read 'resource.type="cloud_run_revision" AND resource.labels.service_name="hisgo-backend"' --limit=50
```

## 10) Ghi chú vận hành
- Không deploy production trực tiếp từ máy cá nhân nếu chưa có approval flow.
- Mọi thay đổi Terraform production phải qua review.
- Với thay đổi DB lớn, bắt buộc có backup point trước khi apply migration.
