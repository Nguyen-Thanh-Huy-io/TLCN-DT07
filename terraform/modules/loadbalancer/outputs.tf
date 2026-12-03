# terraform/modules/loadbalancer/outputs.tf
output "load_balancer_ip" {
  value       = google_compute_global_address.lb_ip.address
  description = "Địa chỉ IPv4 Anycast của Load Balancer cần trỏ A record tên miền"
}

output "domain_name" {
  value = var.domain_name
}
