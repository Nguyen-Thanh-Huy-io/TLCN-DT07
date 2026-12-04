variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
}

variable "domain_name" {
  description = "Domain công khai cần uptime monitor"
  type        = string
}

variable "alert_email" {
  description = "Email nhận cảnh báo; để trống để không tạo notification channel"
  type        = string
  default     = ""

  validation {
    condition     = var.alert_email == "" || can(regex("^[^@]+@[^@]+\\.[^@]+$", var.alert_email))
    error_message = "alert_email phải là email hợp lệ hoặc để trống."
  }
}
