# terraform/modules/vpc/variables.tf
variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "region" {
  description = "Google Cloud Region (e.g. asia-southeast1)"
  type        = string
  default     = "asia-southeast1"
}

variable "network_name" {
  description = "Tên của mạng VPC chính"
  type        = string
  default     = "hisgo-vpc"
}

variable "subnet_cidr" {
  description = "Dải IP cho Subnet chính của ứng dụng"
  type        = string
  default     = "10.0.0.0/20"
}

variable "connector_cidr" {
  description = "Dải IP /28 dành riêng cho Serverless VPC Access Connector"
  type        = string
  default     = "10.16.0.0/28"
}
