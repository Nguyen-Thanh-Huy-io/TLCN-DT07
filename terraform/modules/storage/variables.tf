# terraform/modules/storage/variables.tf
variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "region" {
  description = "Google Cloud Region"
  type        = string
  default     = "asia-southeast1"
}

variable "repository_id" {
  description = "Tên Artifact Registry repository"
  type        = string
  default     = "hisgo-docker"
}
