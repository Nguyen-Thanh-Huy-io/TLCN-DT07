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

variable "network_id" {
  description = "VPC Network ID để gắn Redis"
  type        = string
}

variable "peering_connection" {
  description = "Dependency trên Service Networking Connection"
  type        = any
}

variable "memory_size_gb" {
  description = "Dung lượng RAM cho Redis (GB)"
  type        = number
  default     = 1
}

variable "redis_version" {
  description = "Phiên bản Redis"
  type        = string
  default     = "REDIS_7_2"
}
