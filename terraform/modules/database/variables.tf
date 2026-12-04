# terraform/modules/database/variables.tf
variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "region" {
  description = "Google Cloud Region"
  type        = string
  default     = "asia-southeast1"
}

variable "network_id" {
  description = "VPC Network ID để gắn Private IP"
  type        = string
}

variable "peering_connection" {
  description = "Dependency trên Service Networking Connection"
  type        = any
}

variable "database_version" {
  description = "Phiên bản PostgreSQL"
  type        = string
  default     = "POSTGRES_16"
}

variable "database_edition" {
  description = "Cloud SQL edition (ENTERPRISE hoặc ENTERPRISE_PLUS)"
  type        = string
  default     = "ENTERPRISE"
}

variable "instance_tier" {
  description = "Cấu hình tài nguyên Cloud SQL"
  type        = string
  default     = "db-f1-micro"
}

variable "availability_type" {
  description = "ZONAL hoặc REGIONAL"
  type        = string
  default     = "ZONAL"
}

variable "disk_type" {
  description = "Loại ổ đĩa Cloud SQL"
  type        = string
  default     = "PD_SSD"
}

variable "disk_size" {
  description = "Dung lượng ổ đĩa Cloud SQL tính bằng GB"
  type        = number
  default     = 20
}

variable "activation_policy" {
  description = "ALWAYS hoặc NEVER"
  type        = string
  default     = "ALWAYS"
}

variable "db_name" {
  description = "Tên cơ sở dữ liệu"
  type        = string
  default     = "tlcn_db"
}

variable "db_user" {
  description = "Tên tài khoản quản trị database"
  type        = string
  default     = "hisgo_admin"
}

variable "db_password" {
  description = "Mật khẩu database (nếu để trống Terraform sẽ tự sinh ngẫu nhiên an toàn)"
  type        = string
  default     = ""
  sensitive   = true
}
