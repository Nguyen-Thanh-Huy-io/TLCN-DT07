# terraform/modules/vpc/main.tf

# 1. VPC Network chính
resource "google_compute_network" "vpc_network" {
  name                    = var.network_name
  auto_create_subnetworks = false
  project                 = var.project_id
}

# 2. Subnet nội bộ cho các dịch vụ ứng dụng
resource "google_compute_subnetwork" "app_subnet" {
  name                     = "${var.network_name}-subnet"
  ip_cidr_range            = var.subnet_cidr
  region                   = var.region
  network                  = google_compute_network.vpc_network.id
  private_ip_google_access = true
  project                  = var.project_id
}

# 3. Dải IP riêng dành cho Peering với Google Managed Services (Cloud SQL & Memorystore)
resource "google_compute_global_address" "private_ip_alloc" {
  name          = "${var.network_name}-private-ip-alloc"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 20
  network       = google_compute_network.vpc_network.id
  project       = var.project_id
}

# 4. Thiết lập kết nối Service Networking Peering cho Cloud SQL & Redis
resource "google_service_networking_connection" "private_vpc_connection" {
  network                 = google_compute_network.vpc_network.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.private_ip_alloc.name]
}

# 5. Serverless VPC Access Connector không được sử dụng vì Cloud Run dùng Direct VPC egress

# 6. Firewall Rules nội bộ cho VPC
resource "google_compute_firewall" "allow_internal" {
  name    = "${var.network_name}-allow-internal"
  network = google_compute_network.vpc_network.name
  project = var.project_id

  allow {
    protocol = "icmp"
  }

  allow {
    protocol = "tcp"
    ports    = ["5432", "6379", "80", "443", "5000", "3000"]
  }

  source_ranges = [var.subnet_cidr, var.connector_cidr, "10.0.0.0/16"]
}
