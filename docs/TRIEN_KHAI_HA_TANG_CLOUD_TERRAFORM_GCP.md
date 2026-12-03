# Hướng Dẫn Triển Khai Hạ Tầng Cloud HISGO Bằng Terraform (GCP)

Tài liệu này cung cấp toàn bộ quy trình thiết lập, khởi tạo và vận hành hạ tầng đám mây cho dự án **HISGO (Mã đề tài: TLCN-DT07)** trên nền tảng **Google Cloud Platform (GCP)** thông qua mô hình **Infrastructure as Code (IaC) Terraform** và tự động hóa **GitHub Actions CI/CD**.

---

## 1. Bản đồ Kiến trúc Đám mây (GCP Architecture)

```mermaid
flowchart TD
    Client["Người dùng (Web / Mobile)"] -->|HTTPS| CloudDNS["Cloud DNS (hisgo.vn)"]
    CloudDNS --> ALB["External HTTPS Load Balancer (Anycast IP)"]
    ALB --- Armor["Cloud Armor (WAF / Anti-DDoS / Rate Limit)"]

    ALB -->|Path /*| CDN["Cloud CDN (Next.js Static Assets Cache)"]
    CDN --> FrontendRun["Cloud Run: hisgo-frontend (Next.js 16)"]

    ALB -->|Path /api/*| BackendRun["Cloud Run: hisgo-backend (NestJS v11 API)"]

    subgraph VPC["Private VPC Network (hisgo-prod-vpc)"]
        VPCConnector["Serverless VPC Access Connector (10.8.0.0/28)"]
        CloudSQL[("Cloud SQL for PostgreSQL 16<br/>(Private IP: 10.0.16.0/20)<br/>tlcn_db (22 Schemas / 27 Migrations)")]
        RedisCache[("Memorystore for Redis 7.2<br/>(Private IP)<br/>Cache đa tầng & BullMQ Queue")]
    end

    BackendRun -->|Private Network| VPCConnector
    WorkerRun["Cloud Run: hisgo-worker (BullMQ Background)"] -->|Private Network| VPCConnector
    MigrateJob["Cloud Run Job: hisgo-db-migrate"] -->|Private Network| VPCConnector

    VPCConnector --> CloudSQL
    VPCConnector --> RedisCache

    subgraph ManagedGCP["Dịch vụ Quản lý & Trí tuệ Nhân tạo"]
        GSM["Secret Manager (DB_URL, JWT, OAuth, Cloudinary)"]
        GCS_Corpus["GCS Bucket (gs://hisgo-rag-corpus-*)"]
        VertexAI["Google Cloud Vertex AI RAG Engine & Gemini Flash"]
        ArtifactReg["Artifact Registry (asia-southeast1-docker.pkg.dev/.../hisgo-docker)"]
    end

    BackendRun --> GSM
    BackendRun --> VertexAI
    VertexAI <--> GCS_Corpus
```

---

## 2. Danh mục Các Module Terraform Đã Thiết kế

Toàn bộ mã nguồn Terraform được đặt tại thư mục `terraform/` theo chuẩn **Modular & Separation of Concerns**:

| Module | Đường dẫn | Chức năng chi tiết |
| :--- | :--- | :--- |
| **`vpc`** | `terraform/modules/vpc` | Tạo mạng VPC `hisgo-prod-vpc`, Subnet, Private IP Allocation cho Peering nội bộ, và Serverless VPC Access Connector (`hisgo-vpc-connector`). |
| **`database`** | `terraform/modules/database` | Khởi tạo Cloud SQL PostgreSQL 16 trong Private VPC, cấu hình tự động sao lưu, tạo database `tlcn_db` và user `hisgo_admin`. |
| **`redis`** | `terraform/modules/redis` | Khởi tạo Cloud Memorystore for Redis 7.2 (1 GB Basic Tier) trong mạng nội bộ phục vụ cache đa tầng và BullMQ. |
| **`storage`** | `terraform/modules/storage` | Tạo GCS Bucket lưu trữ ngữ liệu lịch sử số hóa cho Vertex AI RAG Corpus, và Google Artifact Registry repo (`hisgo-docker`). |
| **`secrets`** | `terraform/modules/secrets` | Quản lý tập trung các biến môi trường nhạy cảm trong Google Secret Manager: `DATABASE_URL`, `JWT_SECRET`, Cloudinary, Google OAuth. |
| **`compute`** | `terraform/modules/compute` | Tạo Service Account IAM, 3 Cloud Run v2 Services (`hisgo-backend`, `hisgo-worker`, `hisgo-frontend`) và Cloud Run Job (`hisgo-db-migrate`). |
| **`loadbalancer`** | `terraform/modules/loadbalancer` | Tạo Serverless NEGs, Global Anycast IP, Cloud Armor WAF (chặn SQLi, XSS, rate-limit), Cloud CDN cho Next.js, và Google Managed SSL. |

---

## 3. Quy trình Triển khai Từng bước (Step-by-Step Setup)

### Bước 1: Chuẩn bị Môi trường GCP & Cấp quyền CLI

1. Cài đặt **Google Cloud SDK (`gcloud`)** và **Terraform (>= 1.5.0)** trên máy của bạn.
2. Đăng nhập và liên kết tài khoản GCP:
   ```bash
   gcloud auth login
   gcloud auth application-default login
   ```
3. Chọn Project ID của bạn:
   ```bash
   export PROJECT_ID="ten-du-an-gcp-cua-ban"
   gcloud config set project $PROJECT_ID
   ```
4. Kích hoạt toàn bộ các API bắt buộc trên GCP:
   ```bash
   gcloud services enable \
     compute.googleapis.com \
     run.googleapis.com \
     sqladmin.googleapis.com \
     redis.googleapis.com \
     vpcaccess.googleapis.com \
     servicenetworking.googleapis.com \
     secretmanager.googleapis.com \
     artifactregistry.googleapis.com \
     storage.googleapis.com \
     aiplatform.googleapis.com
   ```

---

### Bước 2: Tạo Bucket Lưu trữ Terraform State (Khuyến nghị)

Để lưu trạng thái state đồng bộ cho nhóm sinh viên:
```bash
gcloud storage buckets create gs://${PROJECT_ID}-tfstate \
  --location=asia-southeast1 \
  --uniform-bucket-level-access
```
Sau đó mở tệp `terraform/environments/prod/backend.tf`, bỏ comment khối `backend "gcs"` và điền tên bucket vừa tạo.

---

### Bước 3: Cấu hình Biến Môi trường Terraform

Di chuyển vào thư mục `terraform/environments/prod`:
```bash
cd terraform/environments/prod
cp terraform.tfvars.example terraform.tfvars
```
Chỉnh sửa tệp `terraform.tfvars`:
```hcl
project_id             = "ten-du-an-gcp-cua-ban"
region                 = "asia-southeast1"
domain_name            = "hisgo.vn"          # Thay bằng tên miền của bạn
enable_ssl_certificate = true

# Khóa bảo mật
jwt_secret            = "chuoi-jwt-secret-ngau-nhien-it-nhat-32-ky-tu"
cloudinary_cloud_name = "hisgo-cloud"
cloudinary_api_key    = "123456789012345"
cloudinary_api_secret = "your-cloudinary-api-secret"

google_oauth_client_id     = "your-client-id.apps.googleusercontent.com"
google_oauth_client_secret = "your-oauth-secret"
```

---

### Bước 4: Khởi tạo và Áp dụng Hạ tầng bằng Terraform

1. **Khởi tạo Terraform:**
   ```bash
   terraform init
   ```
2. **Kiểm tra kế hoạch triển khai (Dry-run):**
   ```bash
   terraform plan
   ```
3. **Thực thi tạo hạ tầng trên GCP:**
   ```bash
   terraform apply -auto-approve
   ```
   *Quá trình này mất khoảng 7–12 phút (chủ yếu là Cloud SQL và VPC Peering khởi tạo).*

4. **Lấy thông tin đầu ra sau khi apply thành công:**
   ```bash
   terraform output
   ```
   Kết quả sẽ hiển thị:
   * `load_balancer_ip`: Địa chỉ IP tĩnh của hệ thống.
   * `artifact_registry_url`: URL đẩy Docker image.
   * `migration_job_name`: Tên job migration (`hisgo-db-migrate`).

---

### Bước 5: Cấu hình Tên miền (DNS Setup)

Truy cập trang quản lý DNS tên miền của bạn (Cloudflare, GoDaddy, Namecheap, v.v.):
* Thêm bản ghi **A Record**:
  * **Type:** `A`
  * **Name:** `@` (hoặc `hisgo.vn`)
  * **Value:** `<Địa chỉ load_balancer_ip lấy từ terraform output>`
  * **TTL:** `Auto` (hoặc 300s)
* Thêm bản ghi **CNAME Record** cho `www`:
  * **Type:** `CNAME`
  * **Name:** `www`
  * **Value:** `hisgo.vn`

*Google Managed Certificate sẽ tự động hoàn tất xác thực SSL trong vòng 15–30 phút sau khi bản ghi A trỏ đúng IP.*

---

## 4. Tự Động Hóa CI/CD với GitHub Actions

Tệp `.github/workflows/deploy-gcp.yml` đã được cài đặt sẵn sàng. Để kích hoạt:

1. Tạo Service Account CI/CD trên GCP:
   ```bash
   gcloud iam service-accounts create hisgo-github-ci \
     --display-name="HISGO GitHub Actions Deployer"

   # Cấp quyền deploy
   gcloud projects add-iam-policy-binding $PROJECT_ID \
     --member="serviceAccount:hisgo-github-ci@${PROJECT_ID}.iam.gserviceaccount.com" \
     --role="roles/run.admin"

   gcloud projects add-iam-policy-binding $PROJECT_ID \
     --member="serviceAccount:hisgo-github-ci@${PROJECT_ID}.iam.gserviceaccount.com" \
     --role="roles/artifactregistry.writer"

   gcloud projects add-iam-policy-binding $PROJECT_ID \
     --member="serviceAccount:hisgo-github-ci@${PROJECT_ID}.iam.gserviceaccount.com" \
     --role="roles/iam.serviceAccountUser"

   # Xuất file JSON khóa bí mật
   gcloud iam service-accounts keys create sa-key.json \
     --iam-account=hisgo-github-ci@${PROJECT_ID}.iam.gserviceaccount.com
   ```

2. Vào GitHub Repository $\to$ **Settings** $\to$ **Secrets and variables** $\to$ **Actions**:
   * `GCP_PROJECT_ID`: Điền Project ID của GCP.
   * `GCP_SA_KEY`: Dán toàn bộ nội dung tệp `sa-key.json`.
   * `HISGO_DOMAIN`: Tên miền của dự án (ví dụ `hisgo.vn`).

3. Mỗi khi `git push` lên nhánh `main`, GitHub Actions sẽ tự động:
   * Chạy bộ Unit Tests Jest Backend (Coverage $\ge 70\%$).
   * Đóng gói Docker Frontend & Backend đẩy lên Artifact Registry.
   * Kích hoạt Cloud Run Job `hisgo-db-migrate` thực thi 27 bản Prisma Migration trong VPC.
   * Cập nhật phiên bản mới nhất cho `hisgo-backend`, `hisgo-worker` và `hisgo-frontend` mà không gián đoạn dịch vụ (Zero-downtime).

---

## 5. Kịch bản Tối ưu Chi phí cho Đồ án Sinh viên

* **Khi tạm dừng phát triển (Ban đêm / Cuối tuần):**
  * Cloud Run Frontend tự động co giãn về 0 instance (Scale-to-zero) $\to$ **Chi phí bằng \$0**.
  * Có thể tạm dừng Cloud SQL:
    ```bash
    gcloud sql instances patch <INSTANCE_NAME> --activation-policy=NEVER
    ```
    *(Bật lại khi cần: `--activation-policy=ALWAYS`)*.
* **Tận dụng gói miễn phí của GCP (Free Tier):**
  * 2 triệu lượt gọi Cloud Run miễn phí mỗi tháng.
  * Tận dụng 300\$ credits miễn phí cho tài khoản mới đăng ký Google Cloud.
