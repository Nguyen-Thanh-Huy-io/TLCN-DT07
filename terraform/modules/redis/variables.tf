# terraform/modules/redis/variables.tf
variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "region" {
  description = "Google Cloud Region"
  type        = string
  default     = "asia-southeast1"
}

variable "zone_suffix" {
  description = "Hậu tố zone trong region (a, b, c)"
  type        = string
  default     = "a"
}

variable "network_id" {
  description = "VPC Network ID để gắn VM Redis"
  type        = string
}

variable "subnet_id" {
  description = "VPC Subnet ID nội bộ để gắn VM Redis"
  type        = string
}

variable "machine_type" {
  description = "Cấu hình máy ảo Compute Engine chạy Docker Redis (e2-micro tối ưu chi phí)"
  type        = string
  default     = "e2-micro"
}

variable "maxmemory_mb" {
  description = "Giới hạn RAM tối đa cho Redis (MB) trên VM e2-micro (1GB RAM)"
  type        = number
  default     = 512
}

variable "redis_docker_image" {
  description = "Docker image Redis"
  type        = string
  default     = "redis:7-alpine"
}

variable "enable_external_ip" {
  description = "Cấp ephemeral IP để kéo Docker image lúc khởi động (cổng 6379 vẫn đóng hoàn toàn với Internet)"
  type        = bool
  default     = true
}
