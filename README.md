# LogSight

LogSight is a full-stack log monitoring application for importing operational
logs, searching indexed events, visualizing operational metrics, managing
accounts, and exploring data with Kibana.

The project combines a React/TypeScript frontend with a Node.js/Express API,
MongoDB identity and application data, Redis caching, Elasticsearch search,
Logstash ingestion, and Kibana dashboards.

## Table of contents

- [Features](#features)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Local setup](#local-setup)
- [Backend configuration](#backend-configuration)
- [Running the application](#running-the-application)
- [Service URLs](#service-urls)
- [Log ingestion](#log-ingestion)
- [Account bootstrap and authentication](#account-bootstrap-and-authentication)
- [Testing and quality checks](#testing-and-quality-checks)
- [Kubernetes deployment](#kubernetes-deployment)
- [Docker images](#docker-images)
- [Documentation](#documentation)
- [Security and operational limitations](#security-and-operational-limitations)
- [License](#license)

## Features

- Authenticated upload and validation of CSV, JSON/JSONL, and text log files
- Logstash ingestion into normalized Elasticsearch indices
- Log search by text, level, service, environment, host, and time range
- Dashboard statistics and recent log events
- Browser-local recent searches and persistent per-user search history
- MongoDB-backed notification center with authenticated Socket.IO updates
- Email/password authentication, temporary passwords, and TOTP 2FA
- Role-based account provisioning:
  - `analyst`
  - `admin`
  - `superadmin`
- Active-session management and password/security settings
- Embedded Kibana dashboard support
- Local Docker Compose and Kubernetes deployment options

## Architecture

```text
Browser
  ├── React/TypeScript frontend
  ├── REST requests with Better Auth session cookies
  └── Socket.IO notification connection
                    │
                    ▼
          Express/Node.js API
                    │
    ┌───────────────┼────────────────────┐
    │               │                    │
    ▼               ▼                    ▼
MongoDB          Redis           Elasticsearch
accounts,        dashboard         indexed logs,
uploads,         cache             search and
history,                             aggregations
notifications
                    │
                    ▼
              Logstash
                    │
                    ▼
           Uploaded log files
           docker/elk/logs
                    │
                    ▼
                  Kibana
```

The frontend is available through Vite during development and uses relative
`/api` and `/socket.io` paths. Vite proxies those paths to the backend.

## Technology stack

| Area | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Recharts |
| Backend | Node.js, Express 5 |
| Authentication | Better Auth |
| Real-time updates | Socket.IO |
| Application database | MongoDB 8 |
| Cache | Redis 7 |
| Log storage/search | Elasticsearch 9.1.4 |
| Log ingestion | Logstash 9.1.4 |
| Visualization | Kibana 9.1.4 |
| Local infrastructure | Docker and Docker Compose |
| Deployment | Kubernetes YAML, Argo CD, NGINX Ingress |
| Monitoring | Prometheus and Grafana |
| Testing | Vitest, Supertest |

## Repository structure

```text
Projet_elk/
├── app/
│   ├── Monitoring-frontend/       React frontend
│   └── monitoring-backend/        Express backend
├── docker/
│   ├── elk/                       Elasticsearch, Logstash, Kibana
│   ├── mongodb/                   Standalone MongoDB Compose file
│   └── redis/                     Standalone Redis Compose file
├── infra/                         Kubernetes manifests
├── scripts/                       Deployment and secret examples
├── doc/                           Detailed project documentation
├── .gitignore
└── README.md
```

## Prerequisites

### Local development

- Docker Desktop or Docker Engine with Docker Compose v2
- Node.js 20 or newer
- npm
- PowerShell on Windows, or a POSIX shell on Linux/macOS
- At least 8 GB of available RAM recommended

### Kubernetes

- A Kubernetes cluster with a default StorageClass
- `kubectl`
- At least 6 GB of allocatable memory
- `vm.max_map_count` set to at least `262144` on Elasticsearch workers
- Docker and a container registry for remote clusters

## Local setup

LogSight uses separate local Compose stacks for MongoDB, Redis, and the Elastic
Stack.

### 1. Start MongoDB

From the repository root:

```powershell
docker compose -f docker/mongodb/docker-compose.yml up -d
```

The local MongoDB service listens on `127.0.0.1:27017`.

### 2. Start Redis

```powershell
docker compose -f docker/redis/docker-compose.yml up -d
```

The local Redis service listens on `127.0.0.1:6379`.

### 3. Start Elasticsearch, Logstash, and Kibana

```powershell
docker compose -f docker/elk/docker-compose.yml up -d
```

The ELK stack exposes:

| Service | Address |
|---|---|
| Elasticsearch | `http://localhost:9200` |
| Kibana | `http://localhost:5601` |

Logstash watches the shared directory `docker/elk/logs`.

### 4. Configure the backend

```powershell
Copy-Item app/monitoring-backend/.env.example app/monitoring-backend/.env
```

Replace placeholders and configure the local services and account bootstrap
settings. Never commit `.env` or real credentials.

### 5. Install and start the backend

```powershell
cd app/monitoring-backend
npm install
npm run dev
```

The backend runs at `http://localhost:3000`.

### 6. Install and start the frontend

Open a second terminal:

```powershell
cd app/Monitoring-frontend
Copy-Item .env.example .env
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`.

## Backend configuration

The backend loads `app/monitoring-backend/.env`.

| Variable | Purpose |
|---|---|
| `NODE_ENV` | Runtime environment |
| `PORT` | HTTP port; default `3000` |
| `FRONTEND_URL` | Allowed frontend origin |
| `BACKEND_URL` | Public backend URL used in API metadata |
| `BETTER_AUTH_URL` | Public Better Auth base URL |
| `BETTER_AUTH_SECRET` | Required Better Auth secret |
| `JWT_SECRET` | JWT signing secret |
| `JWT_EXPIRES_IN` | JWT lifetime |
| `MONGO_URI` | MongoDB connection string |
| `REDIS_HOST` | Redis host or Redis URL |
| `REDIS_PORT` | Redis port when `REDIS_HOST` is only a host name |
| `ELASTICSEARCH_NODE` | Elasticsearch URL |
| `LOGSTASH_WATCH_DIR` | Shared directory scanned by Logstash |
| `MAX_LOG_FILE_SIZE_MB` | Maximum upload size |
| `BOOTSTRAP_ADMIN_EMAIL` | Initial Super Admin account email |
| `BOOTSTRAP_ADMIN_NAME` | Initial Super Admin display name |
| `TEMP_PASSWORD_TTL_HOURS` | Temporary password TTL, 1–720 hours |
| `ADMIN_USER_IDS` | Optional comma-separated additional Super Admin IDs |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port |
| `SMTP_SECURE` | Enable implicit TLS |
| `SMTP_USER` | SMTP username |
| `SMTP_PASSWORD` | SMTP password |
| `SMTP_FROM` | Account email sender address |

Generate unique secrets for each environment. MongoDB and Redis credentials
should not be reused from the example values outside local development.

## Running the application

After all services are running, return to `http://localhost:5173`.

Public sign-up is disabled. The application creates the configured bootstrap
Super Admin account and sends it a temporary credential if SMTP is configured.
You must choose a new password that meets the password policy before normal API
access is available.

Useful API locations:

| Resource | Address |
|---|---|
| Custom API documentation | `http://localhost:3000/api-docs` |
| Better Auth reference | `http://localhost:3000/api/auth/reference` |
| Better Auth OpenAPI | `http://localhost:3000/api/auth/open-api/generate-schema` |

## Service URLs

| Service | Local URL |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend | `http://localhost:3000` |
| MongoDB | `mongodb://localhost:27017` |
| Redis | `redis://localhost:6379` |
| Elasticsearch | `http://localhost:9200` |
| Kibana | `http://localhost:5601` |

## Log ingestion

The supported upload formats are:

- CSV
- JSON
- JSON Lines (`.jsonl`)
- Plain text

Example datasets are included in:

- `docker/elk/logs`
- `docker/elk/scripts/mock-logs`
- `app/Monitoring-frontend/src/pages/fileupload/template`

Uploaded files are copied or placed in the Logstash watch directory and
processed by the pipelines in `docker/elk/logstash/pipeline`. Logstash writes
normalized events to Elasticsearch indices that match `logs-ecom-*`.

The shared index template is in `docker/elk/elasticsearch/index-template.json`.
See [PiplineDoc.md](doc/doc_api/PiplineDoc.md) for field mappings, pipelines,
dead-letter behavior, and validation details.

## Account bootstrap and authentication

Set `BOOTSTRAP_ADMIN_EMAIL` before starting the backend. At startup, the
backend:

1. Runs the temporary-password schema migration.
2. Creates or promotes the configured Super Admin account.
3. Generates a temporary credential when needed.
4. Emails the credential through the configured SMTP provider.
5. Requires the user to change it after the first sign-in.

Roles and permissions:

| Role | Scope |
|---|---|
| `analyst` | Standard application access |
| `admin` | May provision Analyst accounts |
| `superadmin` | May provision Admin accounts, reissue credentials, and manage protected users |

Password reset and temporary credential delivery require SMTP. In-app password
and 2FA notifications do not send email.

## Testing and quality checks

Run the backend suite:

```powershell
cd app/monitoring-backend
npm test
npm run lint
npm run auth:migrate
```

Run the frontend suite and production build:

```powershell
cd app/Monitoring-frontend
npm test
npm run lint
npm run build
```

Check Elasticsearch:

```powershell
Invoke-WebRequest http://localhost:9200/_cluster/health
```

Check container status:

```powershell
docker compose -f docker/elk/docker-compose.yml ps
docker compose -f docker/mongodb/docker-compose.yml ps
docker compose -f docker/redis/docker-compose.yml ps
```

## Kubernetes deployment

The `infra/` directory contains plain Kubernetes manifests for:

- Frontend and backend
- MongoDB and Redis
- Elasticsearch and Logstash
- Kibana
- NGINX Ingress
- Persistent storage
- Network policies
- Monitoring applications

Build the application images:

```powershell
docker build -t logsight/backend:local -f app/monitoring-backend/dockerfile app/monitoring-backend
docker build -t logsight/frontend:local -f app/Monitoring-frontend/dockerfile app/Monitoring-frontend
```

Create the secret from the example:

```powershell
Copy-Item scripts/secrets.example.yaml infra/secrets.yaml
```

Replace every placeholder before applying the manifest. Then deploy:

```powershell
kubectl apply -f infra/namespace/namespace.yaml
kubectl apply -f infra/secrets.yaml
kubectl apply -f infra/backend
kubectl apply -f infra/elasticsearch
kubectl apply -f infra/frontend
kubectl apply -f infra/ingress
kubectl apply -f infra/kibana
kubectl apply -f infra/logstash
kubectl apply -f infra/mongo
kubectl apply -f infra/redis
```

If Argo CD is installed, deploy the monitoring applications:

```powershell
kubectl apply -f infra/monitoring/ingress-nginx-app.yaml
kubectl apply -f infra/monitoring/prometheus-app.yaml
kubectl apply -f infra/monitoring/grafana-app.yaml
```

These applications deploy NGINX Ingress, Prometheus, and Grafana with
automated Argo CD sync, prune, and self-heal policies. Grafana uses
Prometheus as its default datasource.

For the local Docker Desktop ingress, the default HTTP address is
`http://127.0.0.1:30080`.

The repository also provides a reset/deploy script:

```powershell
.\infra\deploy.ps1
```

It prompts before deleting the `logsight` namespace and recreates the
deployment from the Kubernetes manifests. Persistent data may be lost.

See [infra/README.md](infra/README.md) for the complete Kubernetes guide,
credential format, ingress setup, storage behavior, and known limitations.

## Docker images

Backend:

```powershell
docker build -t logsight/backend:local -f app/monitoring-backend/dockerfile app/monitoring-backend
```

Frontend:

```powershell
docker build -t logsight/frontend:local -f app/Monitoring-frontend/dockerfile app/Monitoring-frontend
```

The frontend image serves the built application through Nginx. A deployment
reverse proxy must route `/api` and `/socket.io` to the backend.

## Documentation

- [Documentation index](doc/README.md)
- [Project overview](doc/Project-Overview.md)
- [Current implementation](doc/doc_api/CurrentImplementation.md)
- [Backend route catalog](doc/doc_api/RouteDocumentation.md)
- [Authentication](doc/doc_api/Authentication.md)
- [Two-factor authentication](doc/doc_api/TwoFactorAuthentication.md)
- [Notification API](doc/doc_api/NotificationRoutes.md)
- [Search history API](doc/doc_api/SearchHistoryRoute.md)
- [Log search API](doc/doc_api/LogSearchRoute.md)
- [ELK pipeline](doc/doc_api/PiplineDoc.md)
- [Account provisioning API](doc/doc_api/AccountProvisioningRoutes.md)
- [Infrastructure documentation](doc/doc_infra/README.md)
- [Frontend documentation](doc/doc_ui/README.md)
- [Kubernetes deployment](infra/README.md)

## Security and operational limitations

- Elasticsearch security is disabled in the local Compose and Kubernetes
  development configurations.
- MongoDB, Redis, Elasticsearch, and Logstash use single-node development
  storage and do not provide backup or high availability.
- The frontend `sessionActive` cookie is only a navigation marker. Application
  APIs use the Better Auth session.
- `GET /api/logs/stream` currently has no session middleware.
- The `#metrics` navigation item is visible but is not routed.
- The persistent search-history page supports server operations, but the
  current UI has no clear-history button.
- The saved Kibana dashboard is not provisioned in this repository.
- The Kubernetes Kibana iframe URL is currently local-development-specific.
- Persistent volumes and Docker volumes contain application data. Removing
  volumes or deleting the Kubernetes namespace can permanently delete it.

Use secure, authenticated managed services, TLS, secret management, backups,
and lifecycle policies before exposing LogSight outside a trusted environment.

## License

No license is declared in this repository. Copyright remains with the project
author(s) until a license is explicitly added.
