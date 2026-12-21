# terraform/modules/redis/outputs.tf
output "id" {
  value = google_compute_instance.redis_vm.id
}

output "host" {
  value = google_compute_instance.redis_vm.network_interface[0].network_ip
}

output "port" {
  value = 6379
}
