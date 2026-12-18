# LogSight documentation

LogSight is a log-monitoring application for collecting, searching, and
visualizing operational events. This folder contains the project overview,
current implementation notes, API references, frontend behavior, and ELK
pipeline documentation.

## Start here

- [Project overview](Project-Overview.md) — capabilities, architecture, local
  setup, and known deployment boundaries.
- [Kubernetes deployment](../infra/README.md) — Kustomize manifests, secrets,
  ingress, storage, and deployment assumptions.
- [Current implementation](doc_api/CurrentImplementation.md) — the current
  data flow and implemented behavior, including limitations.
- [Frontend documentation](doc_ui/README.md) — screens, navigation, and
  browser/backend interactions.
- [Backend route catalog](doc_api/RouteDocumentation.md) — custom HTTP routes
  and their authentication requirements.

## Backend and API

- [Authentication](doc_api/Authentication.md) — Better Auth, account roles,
  session handling, and password notifications.
- [Two-factor authentication](doc_api/TwoFactorAuthentication.md) — TOTP
  enrollment, login verification, recovery codes, and security notifications.
- [Notification API and Socket.IO](doc_api/NotificationRoutes.md) — notification
  storage, endpoints, realtime events, and current event producers.
- [Persistent search history API](doc_api/SearchHistoryRoute.md) — per-user
  saved criteria, paging, clearing, and rerunning searches.
- [Log search API](doc_api/LogSearchRoute.md) — filters, response shape, and
  Elasticsearch behavior.
- [Dashboard statistics API](doc_api/DashboardStatsRoute.md) — dashboard
  aggregation endpoint.
- [ELK pipeline report](doc_api/PiplineDoc.md) — local Compose services,
  Logstash pipelines, index template, and validation notes.
- [Account provisioning API](doc_api/AccountProvisioningRoutes.md) — role
  lookup, account creation, and temporary-password reissue routes.

## Infrastructure

- [Infrastructure documentation index](doc_infra/README.md) — deployment
  topology and component inventory.
- [Docker Compose](doc_infra/Docker-Compose.md) — local ELK, MongoDB, and Redis
  stacks.
- [Kubernetes](doc_infra/Kubernetes.md) — image builds, secrets, manifests,
  deployment, and reset behavior.
- [Networking](doc_infra/Networking.md) — ingress paths and NetworkPolicies.
- [Storage](doc_infra/Storage.md) — PVC ownership and persistence boundaries.
- [Secrets](doc_infra/Secrets.md) — runtime and secret configuration.
- [Argo CD monitoring](doc_infra/Monitoring.md) — ingress-nginx, Prometheus,
  Grafana, and monitoring operations.

## Frontend

- [Frontend documentation index](doc_ui/README.md) — screen and API references.
- [Search and history](doc_ui/Recherche-et-historique.md) — browser-local
  recent searches and persistent per-user search history.
- [Notification center](doc_ui/Notifications.md) — unread badge, popup actions,
  and realtime updates.
- [Kibana integration](doc_ui/KibanaDashboard.md) — embedded dashboard and
  saved-object portability.

## Important implementation boundaries

- Authentication-protected APIs use the Better Auth session cookie. The
  frontend's `sessionActive` cookie is only a navigation marker.
- Notification records and persistent search history are scoped to a LogSight
  account. The notification socket also authenticates the Better Auth session.
- The notification model supports import and critical-log event types, but
  automatic producers for those events are not currently connected. Password
  changes and successful 2FA enable/disable transitions currently create
  notifications.
- Password-reset emails require SMTP configuration. Password-change and 2FA
  notifications are in-app only.
- The `#metrics` navigation item is visible but is not routed. Search history
  is available at `#history`; its page currently has no clear-history button.
- `/api/logs/stream` currently has no session middleware; see the route catalog.
- Local ELK Compose disables Elasticsearch security and is for development
  only. Production deployments must provide secure service configuration and
  reverse-proxy both `/api` and `/socket.io` to the backend.
