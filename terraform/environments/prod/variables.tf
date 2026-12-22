# terraform/environments/prod/variables.tf

variable "project_id" {
  description = "Google Cloud Project ID (bắt buộc)"
  type        = string
}

variable "region" {
  description = "Google Cloud Region gần Việt Nam nhất"
  type        = string
  default     = "asia-southeast1"
}

variable "domain_name" {
  description = "Tên miền triển khai chính thức của dự án"
  type        = string
  default     = "hisgo.io.vn"
}

variable "enable_ssl_certificate" {
  description = "Bật tạo chứng chỉ SSL Google Managed (Tắt nếu chưa trỏ DNS)"
  type        = bool
  default     = true
}

variable "backend_image" {
  description = "Docker image URI của Backend"
  type        = string
  default     = "asia-southeast1-docker.pkg.dev/placeholder/hisgo-docker/backend:latest"
}

variable "frontend_image" {
  description = "Docker image URI của Frontend"
  type        = string
  default     = "asia-southeast1-docker.pkg.dev/placeholder/hisgo-docker/frontend:latest"
}

variable "db_password" {
  description = "Mật khẩu database PostgreSQL (để trống sẽ tự sinh)"
  type        = string
  default     = ""
  sensitive   = true
}

variable "jwt_secret" {
  description = "Khóa bí mật JWT Secret cho Auth"
  type        = string
  default     = "hisgo-super-secret-jwt-token-2026-tlcn"
  sensitive   = true
}

variable "r2_account_id" {
  description = "Cloudflare R2 Account ID"
  type        = string
  default     = ""
}

variable "r2_access_key_id" {
  description = "Cloudflare R2 Access Key ID"
  type        = string
  default     = ""
}

variable "r2_secret_access_key" {
  description = "Cloudflare R2 Secret Access Key"
  type        = string
  default     = ""
  sensitive   = true
}

variable "r2_bucket_name" {
  description = "Cloudflare R2 Bucket Name"
  type        = string
  default     = ""
}

variable "r2_public_url" {
  description = "Cloudflare R2 Public URL (https://pub-xxx.r2.dev hoặc https://media.hisgo.io.vn)"
  type        = string
  default     = ""
}

variable "cloudinary_cloud_name" {
  description = "Cloudinary Cloud Name"
  type        = string
  default     = "hisgo-cloud"
}

variable "cloudinary_api_key" {
  description = "Cloudinary API Key"
  type        = string
  default     = "placeholder"
}

variable "cloudinary_api_secret" {
  description = "Cloudinary API Secret"
  type        = string
  default     = "placeholder"
  sensitive   = true
}

variable "google_oauth_client_id" {
  description = "Google OAuth Client ID"
  type        = string
  default     = "placeholder.apps.googleusercontent.com"
}

variable "google_oauth_client_secret" {
  description = "Google OAuth Client Secret"
  type        = string
  default     = "placeholder"
  sensitive   = true
}

variable "google_cloud_service_account_json" {
  description = "Nội dung JSON Service Account (để trống nếu dùng mặc định Cloud Run SA)"
  type        = string
  default     = "{}"
  sensitive   = true
}

variable "email_user" {
  description = "Địa chỉ Gmail/SMTP dùng để gửi OTP"
  type        = string
  default     = "placeholder"
}

variable "email_pass" {
  description = "Gmail App Password (16 ký tự) hoặc mật khẩu SMTP"
  type        = string
  default     = "placeholder"
  sensitive   = true
}

variable "email_from" {
  description = "Tên hiển thị và địa chỉ người gửi email (VD: HISGO <your@gmail.com>)"
  type        = string
  default     = "placeholder"
}

variable "db_instance_tier" {
  description = "Cloud SQL machine tier"
  type        = string
  default     = "db-f1-micro"
}

variable "db_availability_type" {
  description = "ZONAL hoặc REGIONAL"
  type        = string
  default     = "ZONAL"

  validation {
    condition     = contains(["ZONAL", "REGIONAL"], var.db_availability_type)
    error_message = "db_availability_type chỉ nhận ZONAL hoặc REGIONAL."
  }
}

variable "db_disk_type" {
  description = "Loại ổ đĩa Cloud SQL"
  type        = string
  default     = "PD_SSD"
}

variable "db_disk_size" {
  description = "Dung lượng ổ đĩa Cloud SQL tính bằng GB"
  type        = number
  default     = 20
}

variable "db_activation_policy" {
  description = "ALWAYS để chạy DB, NEVER để dừng compute khi không dùng"
  type        = string
  default     = "ALWAYS"

  validation {
    condition     = contains(["ALWAYS", "NEVER"], var.db_activation_policy)
    error_message = "db_activation_policy chỉ nhận ALWAYS hoặc NEVER."
  }
}

variable "alert_email" {
  description = "Email nhận cảnh báo Google Monitoring; để trống để tắt notification channel"
  type        = string
  default     = ""

  validation {
    condition     = var.alert_email == "" || can(regex("^[^@]+@[^@]+\\.[^@]+$", var.alert_email))
    error_message = "alert_email phải là email hợp lệ hoặc để trống."
  }
}

variable "google_cloud_ai_model" {
  description = "Tên model Vertex AI Gemini dùng cho Sử Gia AI"
  type        = string
  default     = "gemini-3-flash-preview"
}

variable "google_cloud_rag_location" {
  description = "Region của Vertex AI RAG Engine"
  type        = string
  default     = "us-central1"
}

variable "google_cloud_rag_corpus" {
  description = "Resource name đầy đủ của Vertex AI RAG Corpus (projects/<id>/locations/<loc>/ragCorpora/<corpus_id>)"
  type        = string
  default     = ""
}

variable "google_cloud_rag_bucket" {
  description = "Tên bucket GCS chứa dữ liệu RAG (để trống sẽ dùng bucket do module storage tạo; điền nếu dùng bucket sẵn có như hisgo-rag-knowledge)"
  type        = string
  default     = ""
}
