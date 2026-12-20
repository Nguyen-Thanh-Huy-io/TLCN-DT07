# terraform/modules/loadbalancer/main.tf

# 1. Global Anycast Static IP cho toàn bộ hệ thống HISGO
resource "google_compute_global_address" "lb_ip" {
  name        = "hisgo-lb-static-ip"
  description = "Global IP cho HISGO External HTTPS Load Balancer"
  project     = var.project_id
}

# 2. Serverless Network Endpoint Groups (NEGs) kết nối Cloud Run
resource "google_compute_region_network_endpoint_group" "frontend_neg" {
  name                  = "hisgo-frontend-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  project               = var.project_id

  cloud_run {
    service = var.frontend_service_name
  }
}

resource "google_compute_region_network_endpoint_group" "backend_neg" {
  name                  = "hisgo-backend-neg"
  network_endpoint_type = "SERVERLESS"
  region                = var.region
  project               = var.project_id

  cloud_run {
    service = var.backend_service_name
  }
}

# 3. Cloud Armor đang tắt trong bootstrap vì quota SECURITY_POLICY_RULES của project bằng 0.
# Bật lại resource policy khi project đã được cấp Cloud Armor quota.

# 4. Backend Service cho Frontend (Kèm Cloud CDN bật cache tài nguyên tĩnh Next.js)
resource "google_compute_backend_service" "frontend_backend" {
  name       = "hisgo-frontend-backend-service"
  protocol   = "HTTPS"
  enable_cdn = true
  project    = var.project_id

  backend {
    group = google_compute_region_network_endpoint_group.frontend_neg.id
  }

  cdn_policy {
    cache_mode        = "CACHE_ALL_STATIC"
    default_ttl       = 3600
    client_ttl        = 86400
    max_ttl           = 31536000
    serve_while_stale = 86400
    negative_caching  = true

    cache_key_policy {
      include_host         = true
      include_protocol     = true
      include_query_string = true
    }
  }
}

# 5. Backend Service cho Backend REST API (Không bật CDN và Cloud Armor vì dữ liệu động)
resource "google_compute_backend_service" "api_backend" {
  name       = "hisgo-api-backend-service"
  protocol   = "HTTPS"
  enable_cdn = false
  project    = var.project_id

  backend {
    group = google_compute_region_network_endpoint_group.backend_neg.id
  }
}

# 6. URL Map: Định tuyến thông minh /api/* sang Backend, còn lại sang Frontend Next.js
resource "google_compute_url_map" "url_map" {
  name            = "hisgo-url-map"
  default_service = google_compute_backend_service.frontend_backend.id
  project         = var.project_id

  host_rule {
    hosts        = ["*"]
    path_matcher = "hisgo-paths"
  }

  path_matcher {
    name            = "hisgo-paths"
    default_service = google_compute_backend_service.frontend_backend.id

    path_rule {
      paths   = ["/api", "/api/*", "/socket.io", "/socket.io/*"]
      service = google_compute_backend_service.api_backend.id
    }
  }
}

# 7. Chứng chỉ SSL tự động của Google Managed Certificate
resource "google_compute_managed_ssl_certificate" "ssl_cert" {
  count   = var.enable_ssl_certificate ? 1 : 0
  name    = "hisgo-managed-ssl-io-vn"
  project = var.project_id

  managed {
    domains = [var.domain_name]
  }
}

# 8. HTTPS Target Proxy & Global Forwarding Rule (Port 443)
resource "google_compute_target_https_proxy" "https_proxy" {
  count            = var.enable_ssl_certificate ? 1 : 0
  name             = "hisgo-target-https-proxy"
  url_map          = google_compute_url_map.url_map.id
  ssl_certificates = [google_compute_managed_ssl_certificate.ssl_cert[0].id]
  project          = var.project_id
}

resource "google_compute_global_forwarding_rule" "https_forwarding_rule" {
  count                 = var.enable_ssl_certificate ? 1 : 0
  name                  = "hisgo-https-forwarding-rule"
  ip_protocol           = "TCP"
  port_range            = "443"
  target                = google_compute_target_https_proxy.https_proxy[0].id
  ip_address            = google_compute_global_address.lb_ip.id
  load_balancing_scheme = "EXTERNAL"
  project               = var.project_id
}

# 9. Tự động chuyển hướng toàn bộ HTTP (Port 80) sang HTTPS (Port 443)
resource "google_compute_url_map" "https_redirect_url_map" {
  name    = "hisgo-https-redirect-url-map"
  project = var.project_id

  default_url_redirect {
    https_redirect         = true
    redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"
    strip_query            = false
  }
}

resource "google_compute_target_http_proxy" "http_proxy" {
  name    = "hisgo-target-http-proxy"
  url_map = google_compute_url_map.https_redirect_url_map.id
  project = var.project_id
}

resource "google_compute_global_forwarding_rule" "http_forwarding_rule" {
  name                  = "hisgo-http-forwarding-rule"
  ip_protocol           = "TCP"
  port_range            = "80"
  target                = google_compute_target_http_proxy.http_proxy.id
  ip_address            = google_compute_global_address.lb_ip.id
  load_balancing_scheme = "EXTERNAL_MANAGED"
  project               = var.project_id
}
