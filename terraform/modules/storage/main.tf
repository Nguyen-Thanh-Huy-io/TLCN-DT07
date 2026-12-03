# terraform/modules/storage/main.tf

resource "random_id" "bucket_suffix" {
  byte_length = 4
}

# 1. Bucket GCS chứa Corpus dữ liệu lịch sử số hóa phục vụ Vertex AI RAG Engine
resource "google_storage_bucket" "rag_corpus" {
  name                        = "hisgo-rag-corpus-${random_id.bucket_suffix.hex}"
  location                    = var.region
  project                     = var.project_id
  force_destroy               = false
  uniform_bucket_level_access = true

  versioning {
    enabled = true
  }

  lifecycle_rule {
    condition {
      age = 90
    }
    action {
      type          = "SetStorageClass"
      storage_class = "NEARLINE"
    }
  }
}

# 2. Google Artifact Registry repository lưu trữ Docker images
resource "google_artifact_registry_repository" "docker_repo" {
  location      = var.region
  repository_id = var.repository_id
  description   = "HISGO Docker Images Repository (Frontend, Backend, Migration Job)"
  format        = "DOCKER"
  project       = var.project_id
}
