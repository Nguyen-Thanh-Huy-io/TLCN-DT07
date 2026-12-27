# terraform/modules/compute/main.tf

# 1. Service Account chuyên dụng cho toàn bộ workloads Cloud Run của HISGO
resource "google_service_account" "cloudrun_sa" {
  account_id   = "hisgo-cloudrun-sa"
  display_name = "HISGO Cloud Run Runtime Service Account"
  project      = var.project_id
}

# 2. Cấp các vai trò IAM cần thiết cho Service Account
resource "google_project_iam_member" "sa_roles" {
  for_each = toset([
    "roles/aiplatform.user",             # Gọi Vertex AI & Gemini Flash
    "roles/storage.objectViewer",        # Đọc tài liệu Corpus từ GCS
    "roles/cloudsql.client",             # Kết nối tới Cloud SQL
    "roles/vpcaccess.user",              # Đi qua Serverless VPC Access Connector
    "roles/secretmanager.secretAccessor" # Đọc biến môi trường mật từ Secret Manager
  ])

  project = var.project_id
  role    = each.key
  member  = "serviceAccount:${google_service_account.cloudrun_sa.email}"
}

# 3. Cloud Run Service: Backend RESTful API (NestJS)
resource "google_cloud_run_v2_service" "backend" {
  name                = "hisgo-backend"
  location            = var.region
  project             = var.project_id
  ingress             = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"
  deletion_protection = false

  template {
    service_account = google_service_account.cloudrun_sa.email

    scaling {
      min_instance_count = 0
      max_instance_count = 10
    }

    vpc_access {
      network_interfaces {
        network    = var.vpc_network_name
        subnetwork = var.vpc_subnet_id
      }
      egress = "PRIVATE_RANGES_ONLY"
    }

    containers {
      image = var.backend_image

      resources {
        cpu_idle          = true
        startup_cpu_boost = true
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      ports {
        container_port = 5000
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "ENABLE_SWAGGER"
        value = "false"
      }
      env {
        name  = "APP_URL"
        value = "https://${var.domain_name}"
      }
      env {
        name  = "FRONTEND_URL"
        value = "https://${var.domain_name}"
      }
      env {
        name  = "REDIS_HOST"
        value = var.redis_host
      }
      env {
        name  = "REDIS_PORT"
        value = tostring(var.redis_port)
      }
      env {
        name  = "GOOGLE_CLOUD_PROJECT_ID"
        value = var.project_id
      }
      env {
        name  = "GOOGLE_CLOUD_LOCATION"
        value = "global"
      }
      env {
        name  = "GOOGLE_CLOUD_AI_MODEL"
        value = var.google_cloud_ai_model
      }
      env {
        name  = "GOOGLE_CLOUD_RAG_LOCATION"
        value = var.google_cloud_rag_location
      }
      env {
        name  = "GOOGLE_CLOUD_RAG_BUCKET"
        value = var.rag_corpus_bucket_name
      }
      dynamic "env" {
        for_each = trimspace(var.google_cloud_rag_corpus) != "" ? [trimspace(var.google_cloud_rag_corpus)] : []
        content {
          name  = "GOOGLE_CLOUD_RAG_CORPUS"
          value = env.value
        }
      }
      env {
        name  = "GOOGLE_REDIRECT_URI"
        value = "https://${var.domain_name}/auth/google/callback"
      }
      env {
        name  = "EMAIL_HOST"
        value = "smtp.gmail.com"
      }
      env {
        name  = "EMAIL_PORT"
        value = "587"
      }

      # Mount Secrets an toàn từ Secret Manager
      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = "hisgo-database-url"
            version = "latest"
          }
        }
      }
      env {
        name = "JWT_SECRET"
        value_source {
          secret_key_ref {
            secret  = "hisgo-jwt-secret"
            version = "latest"
          }
        }
      }
      env {
        name = "R2_ACCOUNT_ID"
        value_source {
          secret_key_ref {
            secret  = "hisgo-r2-account-id"
            version = "latest"
          }
        }
      }
      env {
        name = "R2_ACCESS_KEY_ID"
        value_source {
          secret_key_ref {
            secret  = "hisgo-r2-access-key-id"
            version = "latest"
          }
        }
      }
      env {
        name = "R2_SECRET_ACCESS_KEY"
        value_source {
          secret_key_ref {
            secret  = "hisgo-r2-secret-access-key"
            version = "latest"
          }
        }
      }
      env {
        name = "R2_BUCKET_NAME"
        value_source {
          secret_key_ref {
            secret  = "hisgo-r2-bucket-name"
            version = "latest"
          }
        }
      }
      env {
        name = "R2_PUBLIC_URL"
        value_source {
          secret_key_ref {
            secret  = "hisgo-r2-public-url"
            version = "latest"
          }
        }
      }
      env {
        name = "CLOUDINARY_CLOUD_NAME"
        value_source {
          secret_key_ref {
            secret  = "hisgo-cloudinary-cloud-name"
            version = "latest"
          }
        }
      }
      env {
        name = "CLOUDINARY_API_KEY"
        value_source {
          secret_key_ref {
            secret  = "hisgo-cloudinary-api-key"
            version = "latest"
          }
        }
      }
      env {
        name = "CLOUDINARY_API_SECRET"
        value_source {
          secret_key_ref {
            secret  = "hisgo-cloudinary-api-secret"
            version = "latest"
          }
        }
      }
      env {
        name = "GOOGLE_CLIENT_ID"
        value_source {
          secret_key_ref {
            secret  = "hisgo-google-oauth-client-id"
            version = "latest"
          }
        }
      }
      env {
        name = "GOOGLE_CLIENT_SECRET"
        value_source {
          secret_key_ref {
            secret  = "hisgo-google-oauth-client-secret"
            version = "latest"
          }
        }
      }
      env {
        name = "EMAIL_USER"
        value_source {
          secret_key_ref {
            secret  = "hisgo-email-user"
            version = "latest"
          }
        }
      }
      env {
        name = "EMAIL_PASS"
        value_source {
          secret_key_ref {
            secret  = "hisgo-email-pass"
            version = "latest"
          }
        }
      }
      env {
        name = "EMAIL_FROM"
        value_source {
          secret_key_ref {
            secret  = "hisgo-email-from"
            version = "latest"
          }
        }
      }

      startup_probe {
        http_get {
          path = "/"
          port = 5000
        }
        initial_delay_seconds = 10
        timeout_seconds       = 3
        period_seconds        = 10
        failure_threshold     = 5
      }

      liveness_probe {
        http_get {
          path = "/"
          port = 5000
        }
        period_seconds = 20
      }
    }
  }
}

# 4. (Đã gỡ) Cloud Run Service hisgo-worker
# Backend không đọc biến IS_WORKER_MODE nên worker chỉ là bản sao backend chạy 24/7
# (min_instance_count = 1, CPU always-on), gây tốn ~35–60k VNĐ/ngày và chạy trùng cron/BullMQ.
# Cron/BullMQ giờ do hisgo-backend xử lý khi có instance hoạt động.

# 5. Cloud Run Service: Frontend Ứng dụng Web (Next.js 16)
resource "google_cloud_run_v2_service" "frontend" {
  name                = "hisgo-frontend"
  location            = var.region
  project             = var.project_id
  ingress             = "INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER"
  deletion_protection = false

  template {
    scaling {
      min_instance_count = 0
      max_instance_count = 10
    }

    vpc_access {
      network_interfaces {
        network    = var.vpc_network_name
        subnetwork = var.vpc_subnet_id
      }
      egress = "ALL_TRAFFIC"
    }

    containers {
      image = var.frontend_image

      resources {
        cpu_idle          = true
        startup_cpu_boost = true
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      ports {
        container_port = 3000
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "NEXT_PUBLIC_API_URL"
        value = "https://${var.domain_name}"
      }
      env {
        name  = "BACKEND_INTERNAL_URL"
        value = google_cloud_run_v2_service.backend.uri
      }
      env {
        name  = "INTERNAL_API_URL"
        value = google_cloud_run_v2_service.backend.uri
      }

      startup_probe {
        tcp_socket {
          port = 3000
        }
        initial_delay_seconds = 5
        period_seconds        = 10
      }
    }
  }
}

# 6. Cloud Run Job: Thực thi tự động 27 bản Prisma Migrations vào Cloud SQL
resource "google_cloud_run_v2_job" "db_migrate" {
  name                = "hisgo-db-migrate"
  location            = var.region
  project             = var.project_id
  deletion_protection = false

  template {
    template {
      service_account = google_service_account.cloudrun_sa.email
      max_retries     = 0
      timeout         = "600s"

      vpc_access {
        network_interfaces {
          network    = var.vpc_network_name
          subnetwork = var.vpc_subnet_id
        }
        egress = "PRIVATE_RANGES_ONLY"
      }

      containers {
        image   = var.backend_image
        command = ["./node_modules/.bin/prisma"]
        args    = ["migrate", "deploy", "--config=/app/prisma.config.ts"]

        resources {
          limits = {
            cpu    = "1"
            memory = "1Gi"
          }
        }

        env {
          name  = "NODE_ENV"
          value = "production"
        }

        env {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = "hisgo-database-url"
              version = "latest"
            }
          }
        }
      }
    }
  }
}

# 7. Cho phép Load Balancer gọi Cloud Run Services
resource "google_cloud_run_v2_service_iam_member" "backend_invoker" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.backend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service_iam_member" "frontend_invoker" {
  project  = var.project_id
  location = var.region
  name     = google_cloud_run_v2_service.frontend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
