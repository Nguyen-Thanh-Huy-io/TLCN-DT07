# terraform/modules/compute/variables.tf
variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "region" {
  description = "Google Cloud Region"
  type        = string
  default     = "asia-southeast1"
}

variable "vpc_network_name" {
  description = "Tên VPC dùng cho Direct VPC egress"
  type        = string
}

variable "vpc_subnet_id" {
  description = "ID subnet dùng cho Direct VPC egress"
  type        = string
}

variable "redis_host" {
  description = "Địa chỉ IP của Memorystore Redis"
  type        = string
}

variable "redis_port" {
  description = "Cổng kết nối Redis"
  type        = number
  default     = 6379
}

variable "backend_image" {
  description = "Docker image URI cho Backend (NestJS)"
  type        = string
}

variable "frontend_image" {
  description = "Docker image URI cho Frontend (Next.js)"
  type        = string
}

variable "rag_corpus_bucket_name" {
  description = "Tên bucket GCS chứa RAG Corpus"
  type        = string
}

variable "domain_name" {
  description = "Tên miền chính (ví dụ: hisgo.vn)"
  type        = string
  default     = "hisgo.io.vn"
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
