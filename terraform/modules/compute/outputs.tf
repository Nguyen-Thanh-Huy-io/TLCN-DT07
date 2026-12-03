# terraform/modules/compute/outputs.tf
output "service_account_email" {
  value = google_service_account.cloudrun_sa.email
}

output "backend_service_name" {
  value = google_cloud_run_v2_service.backend.name
}

output "backend_service_uri" {
  value = google_cloud_run_v2_service.backend.uri
}

output "frontend_service_name" {
  value = google_cloud_run_v2_service.frontend.name
}

output "frontend_service_uri" {
  value = google_cloud_run_v2_service.frontend.uri
}

output "migration_job_name" {
  value = google_cloud_run_v2_job.db_migrate.name
}
