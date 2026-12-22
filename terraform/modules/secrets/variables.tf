# terraform/modules/secrets/variables.tf
variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "database_url" {
  description = "Chuỗi kết nối DATABASE_URL"
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "JWT Secret Key"
  type        = string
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
  description = "Cloudflare R2 Public URL (r2.dev hoặc custom domain)"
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
  description = "Nội dung JSON Service Account (nếu cần truyền rõ cho Vertex AI / RAG)"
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
