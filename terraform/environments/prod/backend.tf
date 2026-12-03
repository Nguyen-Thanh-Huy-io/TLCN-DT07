# terraform/environments/prod/backend.tf
# Để lưu trữ trạng thái Terraform State trên Google Cloud Storage (GCS) an toàn và hỗ trợ nhóm làm việc chung:
# 1. Tạo trước 1 bucket trên GCP: gcloud storage buckets create gs://<PROJECT_ID>-tfstate --location=asia-southeast1
# 2. Bỏ comment khối bên dưới và điền tên bucket của bạn:

terraform {
  backend "gcs" {
    bucket = "convo-f768e-tfstate-prod"
    prefix = "terraform/state/prod"
  }
}
