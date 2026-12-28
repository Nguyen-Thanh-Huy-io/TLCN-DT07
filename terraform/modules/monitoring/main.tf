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

# Log-based metric theo dõi riêng lỗi / cảnh báo dịch vụ AI (Vertex AI / Gemini)
resource "google_logging_metric" "ai_errors" {
  project     = var.project_id
  name        = "hisgo_ai_errors"
  description = "Count AI service warning/error logs from hisgo-backend (Vertex AI / Gemini)"
  filter      = "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"hisgo-backend\" AND severity>=WARNING AND (textPayload=~\"GoogleAiService|Vertex|Gemini\" OR jsonPayload.context=\"GoogleAiService\")"

  metric_descriptor {
    metric_kind = "DELTA"
    value_type  = "INT64"
    unit        = "1"
  }
}

# Cảnh báo RAM Cloud Run Backend vượt 85% liên tục 5 phút
resource "google_monitoring_alert_policy" "backend_high_memory" {
  project               = var.project_id
  display_name          = "HISGO backend high memory (>85%)"
  combiner              = "OR"
  enabled               = true
  notification_channels = local.notification_channels

  documentation {
    content   = "Cloud Run service `hisgo-backend` memory utilization (p95) exceeded 85% for 5 minutes."
    mime_type = "text/markdown"
  }

  conditions {
    display_name = "Backend container memory utilization > 85%"

    condition_threshold {
      filter          = "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"hisgo-backend\" AND metric.type=\"run.googleapis.com/container/memory/utilizations\""
      comparison      = "COMPARISON_GT"
      threshold_value = 0.85
      duration        = "300s"

      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_PERCENTILE_95"
      }

      trigger {
        count = 1
      }
    }
  }
}

# Cảnh báo CPU Cloud SQL vượt 80% liên tục 5 phút
resource "google_monitoring_alert_policy" "cloudsql_high_cpu" {
  project               = var.project_id
  display_name          = "HISGO Cloud SQL high CPU (>80%)"
  combiner              = "OR"
  enabled               = true
  notification_channels = local.notification_channels

  documentation {
    content   = "Cloud SQL PostgreSQL CPU utilization exceeded 80% for 5 minutes."
    mime_type = "text/markdown"
  }

  conditions {
    display_name = "Cloud SQL CPU utilization > 80%"

    condition_threshold {
      filter          = "resource.type=\"cloudsql_database\" AND metric.type=\"cloudsql.googleapis.com/database/cpu/utilization\""
      comparison      = "COMPARISON_GT"
      threshold_value = 0.8
      duration        = "300s"

      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_MEAN"
      }

      trigger {
        count = 1
      }
    }
  }
}

# Cảnh báo dung lượng đĩa Cloud SQL vượt 85%
resource "google_monitoring_alert_policy" "cloudsql_high_disk" {
  project               = var.project_id
  display_name          = "HISGO Cloud SQL high disk (>85%)"
  combiner              = "OR"
  enabled               = true
  notification_channels = local.notification_channels

  documentation {
    content   = "Cloud SQL PostgreSQL disk utilization exceeded 85%. Consider increasing `db_disk_size`."
    mime_type = "text/markdown"
  }

  conditions {
    display_name = "Cloud SQL disk utilization > 85%"

    condition_threshold {
      filter          = "resource.type=\"cloudsql_database\" AND metric.type=\"cloudsql.googleapis.com/database/disk/utilization\""
      comparison      = "COMPARISON_GT"
      threshold_value = 0.85
      duration        = "300s"

      aggregations {
        alignment_period   = "60s"
        per_series_aligner = "ALIGN_MEAN"
      }

      trigger {
        count = 1
      }
    }
  }
}

# Dashboard tổng hợp Logs, Metrics & Tài nguyên HISGO Production trên GCP Cloud Monitoring
resource "google_monitoring_dashboard" "hisgo_overview" {
  project = var.project_id

  dashboard_json = jsonencode({
    displayName = "HISGO Production — Overview (Cloud Run, Cloud SQL, Logs & AI)"
    mosaicLayout = {
      columns = 12
      tiles = [
        {
          xPos   = 0
          yPos   = 0
          width  = 6
          height = 4
          widget = {
            title = "Cloud Run — Request Rate (Backend & Frontend)"
            xyChart = {
              dataSets = [
                {
                  plotType = "LINE"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloud_run_revision\" AND metric.type=\"run.googleapis.com/request_count\""
                      aggregation = {
                        alignmentPeriod    = "60s"
                        perSeriesAligner   = "ALIGN_RATE"
                        crossSeriesReducer = "REDUCE_SUM"
                        groupByFields      = ["resource.label.service_name"]
                      }
                    }
                  }
                }
              ]
            }
          }
        },
        {
          xPos   = 6
          yPos   = 0
          width  = 6
          height = 4
          widget = {
            title = "Cloud Run Backend — Latency p50 & p95 (ms)"
            xyChart = {
              dataSets = [
                {
                  plotType       = "LINE"
                  legendTemplate = "p50"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"hisgo-backend\" AND metric.type=\"run.googleapis.com/request_latencies\""
                      aggregation = {
                        alignmentPeriod    = "60s"
                        perSeriesAligner   = "ALIGN_DELTA"
                        crossSeriesReducer = "REDUCE_PERCENTILE_50"
                      }
                    }
                  }
                },
                {
                  plotType       = "LINE"
                  legendTemplate = "p95"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloud_run_revision\" AND resource.labels.service_name=\"hisgo-backend\" AND metric.type=\"run.googleapis.com/request_latencies\""
                      aggregation = {
                        alignmentPeriod    = "60s"
                        perSeriesAligner   = "ALIGN_DELTA"
                        crossSeriesReducer = "REDUCE_PERCENTILE_95"
                      }
                    }
                  }
                }
              ]
            }
          }
        },
        {
          xPos   = 0
          yPos   = 4
          width  = 6
          height = 4
          widget = {
            title = "Cloud Run — CPU & Memory Utilization (p95)"
            xyChart = {
              dataSets = [
                {
                  plotType       = "LINE"
                  legendTemplate = "CPU - $${resource.label.service_name}"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloud_run_revision\" AND metric.type=\"run.googleapis.com/container/cpu/utilizations\""
                      aggregation = {
                        alignmentPeriod    = "60s"
                        perSeriesAligner   = "ALIGN_PERCENTILE_95"
                        crossSeriesReducer = "REDUCE_MAX"
                        groupByFields      = ["resource.label.service_name"]
                      }
                    }
                  }
                },
                {
                  plotType       = "LINE"
                  legendTemplate = "RAM - $${resource.label.service_name}"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloud_run_revision\" AND metric.type=\"run.googleapis.com/container/memory/utilizations\""
                      aggregation = {
                        alignmentPeriod    = "60s"
                        perSeriesAligner   = "ALIGN_PERCENTILE_95"
                        crossSeriesReducer = "REDUCE_MAX"
                        groupByFields      = ["resource.label.service_name"]
                      }
                    }
                  }
                }
              ]
            }
          }
        },
        {
          xPos   = 6
          yPos   = 4
          width  = 6
          height = 4
          widget = {
            title = "Cloud Run — Active Container Instances"
            xyChart = {
              dataSets = [
                {
                  plotType = "STACKED_AREA"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloud_run_revision\" AND metric.type=\"run.googleapis.com/container/instance_count\""
                      aggregation = {
                        alignmentPeriod    = "60s"
                        perSeriesAligner   = "ALIGN_MAX"
                        crossSeriesReducer = "REDUCE_SUM"
                        groupByFields      = ["resource.label.service_name"]
                      }
                    }
                  }
                }
              ]
            }
          }
        },
        {
          xPos   = 0
          yPos   = 8
          width  = 6
          height = 4
          widget = {
            title = "Cloud SQL (PostgreSQL) — CPU, RAM & Disk Utilization"
            xyChart = {
              dataSets = [
                {
                  plotType       = "LINE"
                  legendTemplate = "CPU"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloudsql_database\" AND metric.type=\"cloudsql.googleapis.com/database/cpu/utilization\""
                      aggregation = {
                        alignmentPeriod  = "60s"
                        perSeriesAligner = "ALIGN_MEAN"
                      }
                    }
                  }
                },
                {
                  plotType       = "LINE"
                  legendTemplate = "RAM"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloudsql_database\" AND metric.type=\"cloudsql.googleapis.com/database/memory/utilization\""
                      aggregation = {
                        alignmentPeriod  = "60s"
                        perSeriesAligner = "ALIGN_MEAN"
                      }
                    }
                  }
                },
                {
                  plotType       = "LINE"
                  legendTemplate = "Disk"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloudsql_database\" AND metric.type=\"cloudsql.googleapis.com/database/disk/utilization\""
                      aggregation = {
                        alignmentPeriod  = "60s"
                        perSeriesAligner = "ALIGN_MEAN"
                      }
                    }
                  }
                }
              ]
            }
          }
        },
        {
          xPos   = 6
          yPos   = 8
          width  = 6
          height = 4
          widget = {
            title = "Application Logs — Backend 5xx & AI Warnings/Errors"
            xyChart = {
              dataSets = [
                {
                  plotType       = "LINE"
                  legendTemplate = "HTTP 5xx"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloud_run_revision\" AND metric.type=\"logging.googleapis.com/user/hisgo_backend_5xx\""
                      aggregation = {
                        alignmentPeriod    = "60s"
                        perSeriesAligner   = "ALIGN_SUM"
                        crossSeriesReducer = "REDUCE_SUM"
                      }
                    }
                  }
                },
                {
                  plotType       = "LINE"
                  legendTemplate = "AI Warnings/Errors"
                  timeSeriesQuery = {
                    timeSeriesFilter = {
                      filter = "resource.type=\"cloud_run_revision\" AND metric.type=\"logging.googleapis.com/user/hisgo_ai_errors\""
                      aggregation = {
                        alignmentPeriod    = "60s"
                        perSeriesAligner   = "ALIGN_SUM"
                        crossSeriesReducer = "REDUCE_SUM"
                      }
                    }
                  }
                }
              ]
            }
          }
        }
      ]
    }
  })

  depends_on = [
    google_logging_metric.backend_5xx,
    google_logging_metric.ai_errors,
  ]
}
