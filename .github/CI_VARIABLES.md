# GitHub Actions CI/CD Configuration

Configure these values at **Repository Settings → Secrets and variables → Actions**.

## Repository secrets

| Secret | Required | Purpose |
|---|---:|---|
| `DOCKERHUB_USERNAME` | Yes | Docker Hub namespace and login username |
| `DOCKERHUB_TOKEN` | Yes | Docker Hub access token |
| `CI_E2E_JWT_SECRET` | Recommended | JWT secret used only by isolated CI databases |
| `CI_E2E_JWT_ACCESS_SECRET` | Recommended | Access-token secret used only by isolated CI databases |
| `CI_E2E_JWT_REFRESH_SECRET` | Recommended | Refresh-token secret used only by isolated CI databases |

The GCP deployment workflow separately requires `GCP_PROJECT_ID`, `GCP_SA_KEY`, and optionally `HISGO_DOMAIN`.

## Repository variables

| Variable | Default | Used by |
|---|---|---|
| `NODE_VERSION` | `22` | Backend and frontend CI |
| `PYTHON_VERSION` | `3.12` | Frontend Selenium CI |
| `BACKEND_COVERAGE_THRESHOLD` | `70` | Backend unit coverage gate |
| `FRONTEND_COVERAGE_THRESHOLD` | `70` | Frontend Vitest coverage gate |
| `BACKEND_DOCKER_REPOSITORY` | `hisgo` | Backend Docker image name |
| `FRONTEND_DOCKER_REPOSITORY` | `hisgo-frontend` | Frontend Docker image name |
| `E2E_POSTGRES_USER` | `admin` | E2E PostgreSQL |
| `E2E_POSTGRES_PASSWORD` | `admin` | E2E PostgreSQL |
| `E2E_POSTGRES_DB` | `tlcn_db` | PostgreSQL database |
| `E2E_POSTGRES_DB_NAME` | `tlcn_db_e2e` | Isolated Prisma E2E database |
| `E2E_PGVECTOR_IMAGE_TAG` | `pg17` | pgvector PostgreSQL image |
| `E2E_REDIS_IMAGE_TAG` | `7.2-alpine` | Redis image |
| `E2E_REDIS_DB` | `1` | Redis database used by E2E |
| `E2E_REDIS_CACHE_PREFIX` | `e2e` | Redis cache namespace |
| `BACKEND_SMOKE_PORT` | `5000` | Backend performance smoke server |
| `BACKEND_E2E_PORT` | `5010` | Backend Selenium E2E server |
| `FRONTEND_E2E_PORT` | `3010` | Frontend Selenium E2E server |
| `CI_ALLOWED_REPOSITORY` | `Nguyen-Thanh-Huy-io/TLCN-DT07` | Restricts Docker publish and production release jobs |
| `BACKEND_DOCKER_LOCAL_IMAGE` | `hisgo-backend:ci` | Local backend image tag used by build and Trivy |
| `FRONTEND_DOCKER_LOCAL_IMAGE` | `hisgo-frontend:ci` | Local frontend image tag used by build and Trivy |
| `BACKEND_HEALTH_PATH` | `/metrics` | Backend smoke/health endpoint |
| `FRONTEND_HEALTH_PATH` | `/login` | Frontend smoke endpoint |
| `FRONTEND_SMOKE_PORT` | `3099` | Host port for frontend Docker smoke |
| `GOOGLE_CLOUD_AI_MODEL` | `gemini-3-flash-preview` | Vertex AI Gemini model for `hisgo-backend` deploy |
| `GOOGLE_CLOUD_RAG_LOCATION` | `us-central1` | Vertex AI RAG Engine region for `hisgo-backend` deploy |
| `GOOGLE_CLOUD_RAG_CORPUS` | _(none)_ | Full Vertex AI RAG Corpus resource name for `hisgo-backend` deploy (also supports secret fallback) |
| `GOOGLE_CLOUD_RAG_BUCKET` | _(none)_ | GCS bucket storing RAG knowledge files for `hisgo-backend` deploy |

Variables with defaults do not need to be created. Create a variable only when the project needs to override the default.

> Note: `GOOGLE_CLOUD_AI_MODEL`, `GOOGLE_CLOUD_RAG_LOCATION`, `GOOGLE_CLOUD_RAG_CORPUS`, and `GOOGLE_CLOUD_RAG_BUCKET` are used by `.github/workflows/deploy-gcp.yml` when updating `hisgo-backend` on Cloud Run. If `GOOGLE_CLOUD_RAG_CORPUS` is omitted, the deploy workflow logs a warning and keeps the existing value on Cloud Run.

## Secret handling

- Never put GCP service-account JSON, Docker tokens, JWT production secrets, database passwords, or private keys directly in workflow YAML.
- CI database credentials may be repository variables because they exist only in ephemeral GitHub runners.
- `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` must be repository secrets.
- GitHub Variables are not suitable for sensitive values.
