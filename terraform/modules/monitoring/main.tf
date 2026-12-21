resource "google_monitoring_notification_channel" "email" {
  count        = var.alert_email == "" ? 0 : 1
  project      = var.project_id
  display_name = "HISGO production email alerts"
  type         = "email"
  labels = {
    email_address = var.alert_email
  }
}

resource "google_monitoring_uptime_check_config" "domain" {
  project      = var.project_id
  display_name = "HISGO public domain"
  timeout      = "10s"
  # 900s (tối đa) để Cloud Run frontend/backend được scale-to-zero giữa các lần kiểm tra
  period           = "900s"
  selected_regions = ["ASIA_PACIFIC", "USA", "EUROPE"]

  http_check {
    path           = "/"
    port           = "443"
    use_ssl        = true
    request_method = "GET"
  }

  monitored_resource {
    type = "uptime_url"
    labels = {
      project_id = var.project_id
      host       = var.domain_name
    }
  }
}

resource "google_logging_metric" "backend_5xx" {
  project     = var.project_id
  name        = "hisgo_backend_5xx"
  description = "Count backend Cloud Run responses with HTTP status >= 500"
  filter      = "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"hisgo-backend\" AND httpRequest.status>=500"

  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"
    unit        = "1"
  }
}

locals {
  notification_channels = var.alert_email == "" ? [] : [google_monitoring_notification_channel.email[0].name]
}

resource "google_monitoring_alert_policy" "domain_down" {
  project               = var.project_id
  display_name          = "HISGO domain unavailable"
  combiner              = "OR"
  enabled               = true
  notification_channels = local.notification_channels

  documentation {
    content   = "HTTPS uptime check for https://${var.domain_name}/ is failing."
    mime_type = "text/markdown"
  }

  conditions {
    display_name = "Domain uptime check failed (>= 2 regions)"

    condition_threshold {
      filter          = "resource.type=\"uptime_url\" AND metric.type=\"monitoring.googleapis.com/uptime_check/check_passed\" AND metric.label.check_id=\"${google_monitoring_uptime_check_config.domain.uptime_check_id}\""
      comparison      = "COMPARISON_GT"
      threshold_value = 1
      duration        = "0s"

      aggregations {
        alignment_period     = "900s"
        per_series_aligner   = "ALIGN_NEXT_OLDER"
        cross_series_reducer = "REDUCE_COUNT_FALSE"
        group_by_fields      = ["resource.label.host"]
      }

      trigger {
        count = 1
      }
    }
  }
}

resource "google_monitoring_alert_policy" "backend_5xx" {
  project               = var.project_id
  display_name          = "HISGO backend HTTP 5xx"
  combiner              = "OR"
  enabled               = true
  notification_channels = local.notification_channels

  documentation {
    content   = "Backend Cloud Run is logging HTTP 5xx responses."
    mime_type = "text/markdown"
  }

  conditions {
    display_name = "Backend 5xx response rate"

    condition_threshold {
      filter          = "resource.type=\"cloud_run_revision\" AND metric.type=\"logging.googleapis.com/user/hisgo_backend_5xx\""
      comparison      = "COMPARISON_GT"
      threshold_value = 0
      duration        = "300s"

      aggregations {
        alignment_period     = "60s"
        per_series_aligner   = "ALIGN_RATE"
        cross_series_reducer = "REDUCE_SUM"
        group_by_fields      = ["resource.label.service_name"]
      }

      trigger {
        count = 1
      }
    }
  }
}
