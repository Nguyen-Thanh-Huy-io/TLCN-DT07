# terraform/environments/prod/main.tf

terraform {
  required_version = ">= 1.5.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 6.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
}

locals {
  required_apis = toset([
    "compute.googleapis.com",
    "servicenetworking.googleapis.com",
    "sqladmin.googleapis.com",
    "redis.googleapis.com",
    "artifactregistry.googleapis.com",
    "vpcaccess.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "monitoring.googleapis.com",
    "logging.googleapis.com",
  ])
}

resource "google_project_service" "required" {
  for_each = local.required_apis
  project  = var.project_id
  service  = each.value

  disable_on_destroy = false
}

# 1. Module VPC Network & Serverless VPC Access Connector
module "vpc" {
  source       = "../../modules/vpc"
  project_id   = var.project_id
  region       = var.region
  network_name = "hisgo-prod-vpc"

  depends_on = [google_project_service.required]
}

# 2. Module Cloud SQL (PostgreSQL 16) trong mạng Private IP
module "database" {
  source             = "../../modules/database"
  project_id         = var.project_id
  region             = var.region
  network_id         = module.vpc.network_id
  peering_connection = module.vpc.private_vpc_connection
  db_name            = "tlcn_db"
  db_user            = "hisgo_admin"
  db_password        = var.db_password
  instance_tier      = var.db_instance_tier
  availability_type  = var.db_availability_type
  disk_type          = var.db_disk_type
  disk_size          = var.db_disk_size
  activation_policy  = var.db_activation_policy

  depends_on = [google_project_service.required]
}

# 3. Module Redis 7 (Docker trên Compute Engine e2-micro nội bộ — tối ưu chi phí thay Memorystore)
module "redis" {
  source       = "../../modules/redis"
  project_id   = var.project_id
  region       = var.region
  network_id   = module.vpc.network_id
  subnet_id    = module.vpc.subnet_id
  machine_type = "e2-micro"
  maxmemory_mb = 512

  depends_on = [google_project_service.required]
}

# 4. Module Storage: GCS RAG Corpus Bucket & Artifact Registry Repo
module "storage" {
  source        = "../../modules/storage"
  project_id    = var.project_id
  region        = var.region
  repository_id = "hisgo-docker"

  depends_on = [google_project_service.required]
}

# 5. Module Secret Manager: Quản lý biến môi trường bảo mật
module "secrets" {
  source                            = "../../modules/secrets"
  project_id                        = var.project_id
  database_url                      = module.database.database_url
  jwt_secret                        = var.jwt_secret
  r2_account_id                     = var.r2_account_id
  r2_access_key_id                  = var.r2_access_key_id
  r2_secret_access_key              = var.r2_secret_access_key
  r2_bucket_name                    = var.r2_bucket_name
  r2_public_url                     = var.r2_public_url
  cloudinary_cloud_name             = var.cloudinary_cloud_name
  cloudinary_api_key                = var.cloudinary_api_key
  cloudinary_api_secret             = var.cloudinary_api_secret
  google_oauth_client_id            = var.google_oauth_client_id
  google_oauth_client_secret        = var.google_oauth_client_secret
  google_cloud_service_account_json = var.google_cloud_service_account_json
  email_user                        = var.email_user
  email_pass                        = var.email_pass
  email_from                        = var.email_from

  depends_on = [google_project_service.required]
}

# 6. Module Compute: Cloud Run Frontend, Backend API, Worker & Migration Job
module "compute" {
  source                    = "../../modules/compute"
  project_id                = var.project_id
  region                    = var.region
  vpc_network_name          = module.vpc.network_name
  vpc_subnet_id             = module.vpc.subnet_id
  redis_host                = module.redis.host
  redis_port                = module.redis.port
  backend_image             = var.backend_image
  frontend_image            = var.frontend_image
  rag_corpus_bucket_name    = trimspace(var.google_cloud_rag_bucket) != "" ? trimspace(var.google_cloud_rag_bucket) : module.storage.rag_corpus_bucket_name
  google_cloud_ai_model     = var.google_cloud_ai_model
  google_cloud_rag_location = var.google_cloud_rag_location
  google_cloud_rag_corpus   = var.google_cloud_rag_corpus
  domain_name               = var.domain_name

  # Đảm bảo Secret Manager đã nạp dữ liệu trước khi Cloud Run khởi tạo
  depends_on = [module.secrets]
}

# 7. Module Load Balancer: HTTPS Load Balancer, Serverless NEGs, Cloud CDN & Cloud Armor
module "loadbalancer" {
  source                 = "../../modules/loadbalancer"
  project_id             = var.project_id
  region                 = var.region
  frontend_service_name  = module.compute.frontend_service_name
  backend_service_name   = module.compute.backend_service_name
  domain_name            = var.domain_name
  enable_ssl_certificate = var.enable_ssl_certificate

  depends_on = [google_project_service.required]
}

# 8. Module Monitoring: Uptime checks, logging metrics, and alert policies
module "monitoring" {
  source      = "../../modules/monitoring"
  project_id  = var.project_id
  domain_name = var.domain_name
  alert_email = var.alert_email

  depends_on = [google_project_service.required]
}
