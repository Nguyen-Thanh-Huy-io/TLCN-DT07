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
