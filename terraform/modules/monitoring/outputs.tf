output "uptime_check_id" {
  value = google_monitoring_uptime_check_config.domain.uptime_check_id
}

output "backend_5xx_metric_name" {
  value = google_logging_metric.backend_5xx.name
}
