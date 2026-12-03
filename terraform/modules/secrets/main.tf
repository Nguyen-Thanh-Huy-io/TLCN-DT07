# terraform/modules/secrets/main.tf

locals {
  secrets = {
    "hisgo-database-url"               = var.database_url
    "hisgo-jwt-secret"                 = var.jwt_secret
    "hisgo-cloudinary-cloud-name"      = var.cloudinary_cloud_name
    "hisgo-cloudinary-api-key"         = var.cloudinary_api_key
    "hisgo-cloudinary-api-secret"      = var.cloudinary_api_secret
    "hisgo-google-oauth-client-id"     = var.google_oauth_client_id
    "hisgo-google-oauth-client-secret" = var.google_oauth_client_secret
    "hisgo-google-sa-json"             = var.google_cloud_service_account_json
  }
}

resource "google_secret_manager_secret" "secret" {
  for_each  = local.secrets
  secret_id = each.key
  project   = var.project_id

  replication {
    auto {}
  }
}

resource "google_secret_manager_secret_version" "secret_version" {
  for_each    = local.secrets
  secret      = google_secret_manager_secret.secret[each.key].id
  secret_data = each.value
}
