# terraform/modules/redis/main.tf
# Tự vận hành Redis 7 (Docker) trên 1 VM e2-micro nội bộ thay cho Memorystore (~$35-40/tháng)
# giúp giảm ~75-85% chi phí trong khi vẫn giữ Private IP trong VPC và độ trễ ~1ms.

resource "google_compute_instance" "redis_vm" {
  name                      = "hisgo-redis-vm"
  machine_type              = var.machine_type
  zone                      = "${var.region}-${var.zone_suffix}"
  project                   = var.project_id
  allow_stopping_for_update = true
  tags                      = ["hisgo-redis-internal"]

  boot_disk {
    initialize_params {
      image = "cos-cloud/cos-stable"
      size  = 10
      type  = "pd-standard"
    }
  }

  network_interface {
    network    = var.network_id
    subnetwork = var.subnet_id

    # Dùng ephemeral IP để VM kéo image redis:7-alpine lúc khởi động.
    # Cổng 6379 KHÔNG mở ra Internet (VPC mặc định chặn mọi inbound ngoài allow_internal).
    dynamic "access_config" {
      for_each = var.enable_external_ip ? [1] : []
      content {}
    }
  }

  metadata = {
    google-logging-enabled = "true"
    startup-script         = <<-EOT
      #!/bin/bash
      set -euo pipefail
      if docker ps -a --format '{{.Names}}' | grep -qx 'hisgo-redis'; then
        docker start hisgo-redis
        exit 0
      fi
      docker run -d \
        --name hisgo-redis \
        --restart always \
        -p 6379:6379 \
        ${var.redis_docker_image} \
        redis-server \
        --bind 0.0.0.0 \
        --protected-mode no \
        --maxmemory ${var.maxmemory_mb}mb \
        --maxmemory-policy allkeys-lru \
        --save "" \
        --appendonly no
    EOT
  }

  shielded_instance_config {
    enable_secure_boot = true
  }
}
