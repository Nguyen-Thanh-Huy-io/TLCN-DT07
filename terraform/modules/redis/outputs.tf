# terraform/modules/redis/outputs.tf
output "id" {
  value = google_redis_instance.cache.id
}

output "host" {
  value = google_redis_instance.cache.host
}

output "port" {
  value = google_redis_instance.cache.port
}
