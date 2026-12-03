# terraform/modules/loadbalancer/variables.tf
variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "region" {
  description = "Google Cloud Region"
  type        = string
  default     = "asia-southeast1"
}

variable "frontend_service_name" {
  description = "Tên Cloud Run service của Frontend"
  type        = string
}

variable "backend_service_name" {
  description = "Tên Cloud Run service của Backend"
  type        = string
}

variable "domain_name" {
  description = "Tên miền chính"
  type        = string
  default     = "hisgo.io.vn"
}

variable "enable_ssl_certificate" {
  description = "Bật tạo chứng chỉ SSL Google Managed (yêu cầu domain đã trỏ về IP LB)"
  type        = bool
  default     = true
}
