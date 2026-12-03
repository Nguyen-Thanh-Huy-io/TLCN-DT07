# terraform/modules/database/outputs.tf
output "instance_name" {
  value = google_sql_database_instance.postgres.name
}

output "instance_connection_name" {
  value = google_sql_database_instance.postgres.connection_name
}

output "private_ip_address" {
  value = google_sql_database_instance.postgres.private_ip_address
}

output "db_name" {
  value = google_sql_database.database.name
}

output "db_user" {
  value = google_sql_user.db_user.name
}

output "db_password" {
  value     = local.effective_password
  sensitive = true
}

output "database_url" {
  value       = "postgresql://${google_sql_user.db_user.name}:${local.effective_password}@${google_sql_database_instance.postgres.private_ip_address}:5432/${google_sql_database.database.name}?schema=public"
  sensitive   = true
  description = "Chuỗi kết nối DATABASE_URL nội bộ cho Prisma ORM"
}
