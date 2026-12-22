# terraform/modules/secrets/main.tf

locals {
  secrets = {
    "hisgo-database-url"               = var.database_url
    "hisgo-jwt-secret"                 = var.jwt_secret
    "hisgo-r2-account-id"              = var.r2_account_id
    "hisgo-r2-access-key-id"           = var.r2_access_key_id
    "hisgo-r2-secret-access-key"       = var.r2_secret_access_key
    "hisgo-r2-bucket-name"             = var.r2_bucket_name
    "hisgo-r2-public-url"              = var.r2_public_url
    "hisgo-cloudinary-cloud-name"      = var.cloudinary_cloud_name
    "hisgo-cloudinary-api-key"         = var.cloudinary_api_key
    "hisgo-cloudinary-api-secret"      = var.cloudinary_api_secret
    "hisgo-google-oauth-client-id"     = var.google_oauth_client_id
    "hisgo-google-oauth-client-secret" = var.google_oauth_client_secret
    "hisgo-google-sa-json"             = var.google_cloud_service_account_json
    "hisgo-email-user"                 = var.email_user
    "hisgo-email-pass"                 = var.email_pass
    "hisgo-email-from"                 = var.email_from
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
