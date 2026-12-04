# terraform/modules/redis/main.tf

resource "google_redis_instance" "cache" {
  name               = "hisgo-redis-cache"
  tier               = "BASIC"
  memory_size_gb     = var.memory_size_gb
  region             = var.region
  authorized_network = var.network_id
  redis_version      = var.redis_version
  display_name       = "HISGO Redis Cache & BullMQ Queue"
  project            = var.project_id

  depends_on = [var.peering_connection]

  redis_configs = {
    maxmemory-policy = "allkeys-lru"
  }
}
