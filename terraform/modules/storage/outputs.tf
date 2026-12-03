# terraform/modules/storage/outputs.tf
output "rag_corpus_bucket_name" {
  value = google_storage_bucket.rag_corpus.name
}

output "rag_corpus_bucket_url" {
  value = google_storage_bucket.rag_corpus.url
}

output "artifact_registry_repository_id" {
  value = google_artifact_registry_repository.docker_repo.repository_id
}

output "artifact_registry_url" {
  value = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.docker_repo.repository_id}"
}
