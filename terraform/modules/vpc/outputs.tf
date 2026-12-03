# terraform/modules/vpc/outputs.tf
output "network_id" {
  value = google_compute_network.vpc_network.id
}

output "network_name" {
  value = google_compute_network.vpc_network.name
}

output "subnet_id" {
  value = google_compute_subnetwork.app_subnet.id
}

output "private_vpc_connection" {
  value = google_service_networking_connection.private_vpc_connection
}
