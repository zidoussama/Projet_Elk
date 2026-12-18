# LogSight

LogSight is an ELK-based log-monitoring workspace for importing operational
logs, searching events, tracking recent work, and exploring indexed data in
Kibana. It combines a React/TypeScript single-page application with an
Express/Node.js backend, MongoDB, Elasticsearch, Logstash, and Kibana.

## What the application does

- Accepts CSV, JSON/JSONL, and text log files through an authenticated upload
  flow, validates and stores upload records, and hands files to the Logstash
  ingestion pipeline.
- Searches indexed events with text, level, service, and time-range filters.
- Shows dashboard statistics and recent log entries from Elasticsearch.
- Keeps recent searches locally in the browser and separately records
  persistent, per-user search history in MongoDB for rerunning queries.
- Embeds a Kibana dashboard for interactive exploration.
- Supports email/password authentication, TOTP two-factor authentication,
  account/session management, and `analyst`/`admin`/`superadmin` roles.
- Provides per-user in-app notifications through a notification center and an
  authenticated Socket.IO connection.

## Architecture

```text
Browser (React + TypeScript)
  ├─ HTTP /api requests with Better Auth session cookies
  ├─ Socket.IO /socket.io for per-user notification events
  └─ Kibana dashboard iframe
             │
             ▼
Express backend (Better Auth + custom API)
  ├─ MongoDB: accounts, sessions, uploads, search history, notifications
  ├─ Elasticsearch: indexed events, search, dashboard aggregations
  └─ Logstash watched directory: uploaded files are ingested into Elasticsearch
             │
             └─ Kibana: dashboards and visual exploration of indexed events
```

In local development, Vite proxies `/api` and `/socket.io` to the backend. The
Kibana iframe points to `http://localhost:5601`; it must be reachable from the
browser. The exact Logstash watch directory can be configured by the backend;
the default is under `docker/elk/logs`.

## Identity, access, and notifications

Better Auth manages sessions and persists identity data in MongoDB. The active
application roles are:

| Role | Purpose |
|---|---|
| `analyst` | Default role for a LogSight account |
| `admin` | Can manage Analyst accounts |
| `superadmin` | Trusted bootstrap role with elevated administrative permissions |

Custom application APIs require a valid Better Auth session unless a route
explicitly documents otherwise. The client-side `sessionActive` cookie only
controls frontend navigation and is not an API credential.

The in-app notification model includes event types for imports, critical logs,
system status, password changes, and 2FA. Currently, automatic notifications
are produced for successful password changes and successful 2FA enable/disable
transitions. Import and critical-log event producers are not yet connected.
Notification email delivery is not implemented. Password-reset email delivery
is a separate feature and requires SMTP configuration.

## Local development

### Prerequisites

- Node.js and npm compatible with the package manifests.
- MongoDB, Redis, Elasticsearch, and Logstash/Kibana services for the features
  that depend on them.
- Backend environment configuration, including Better Auth URL and secret.

The local ELK stack is defined under `docker/elk`. It is intended for local
development and disables Elasticsearch security; do not expose it to untrusted
networks.

### Start services

Start the ELK services from `docker/elk`:

```powershell
docker compose up -d
```

Start the backend from `app/monitoring-backend`:

```powershell
npm install
npm run dev
```

Start the frontend from `app/Monitoring-frontend`:

```powershell
npm install
npm run dev
```

The local addresses are:

| Service | Address |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend | `http://localhost:3000` |
| Custom API docs | `http://localhost:3000/api-docs` |
| Better Auth reference | `http://localhost:3000/api/auth/reference` |
| Elasticsearch | `http://localhost:9200` |
| Kibana | `http://localhost:5601` |

### Quality checks

Run commands from the corresponding application directory:

```powershell
npm test
npm run lint
```

For the frontend, `npm run build` also runs the TypeScript project build before
Vite produces the production bundle. The backend's `npm run start` and `npm run
dev` run the Swagger-generation lifecycle script before starting the server.

## Current limitations

- The `#metrics` link is visible in the navigation but has no routed page.
- Persistent search history supports server-side clearing, but the current
  history page does not expose a clear-history action.
- `GET /api/logs/stream` is not protected by the session middleware.
- Kibana saved objects are not provisioned or versioned in the repository, and
  the frontend iframe URL is currently local-development-specific.
- The frontend's Nginx container does not proxy `/api` or `/socket.io`; a
  deployment reverse proxy or equivalent routing layer must provide those
  paths.

See the [documentation index](README.md) for detailed frontend, API,
authentication, notification, and pipeline references.
The [Kubernetes deployment guide](../infra/README.md) describes the current
single-node Kubernetes baseline and its operational limitations.
