# terraform/environments/prod/outputs.tf

output "load_balancer_ip" {
  value       = module.loadbalancer.load_balancer_ip
  description = "Địa chỉ IP Anycast của Load Balancer — Hãy trỏ A Record tên miền của bạn vào IP này"
}

output "domain_name" {
  value = var.domain_name
}

output "frontend_service_uri" {
  value       = module.compute.frontend_service_uri
  description = "Địa chỉ gốc Cloud Run của Frontend"
}

output "backend_service_uri" {
  value       = module.compute.backend_service_uri
  description = "Địa chỉ gốc Cloud Run của Backend"
}

output "migration_job_name" {
  value       = module.compute.migration_job_name
  description = "Tên Cloud Run Job dùng để chạy lệnh npx prisma migrate deploy"
}

output "database_private_ip" {
  value       = module.database.private_ip_address
  description = "Địa chỉ IP nội bộ của Cloud SQL PostgreSQL"
}

output "redis_host" {
  value       = module.redis.host
  description = "Địa chỉ IP nội bộ của Memorystore Redis"
}

output "artifact_registry_url" {
  value       = module.storage.artifact_registry_url
  description = "URL kho chứa Docker images trên GCP Artifact Registry"
}

output "rag_corpus_bucket_name" {
  value       = module.storage.rag_corpus_bucket_name
  description = "Tên bucket GCS chứa ngữ liệu lịch sử số hóa phục vụ Vertex AI RAG"
}
