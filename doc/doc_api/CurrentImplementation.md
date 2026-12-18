# LogSight — Current Implementation

This document describes behavior verified in the current frontend, backend, and
local ELK configuration. The [project overview](../Project-Overview.md) gives a
shorter architecture and setup guide.

## Architecture and data flow

| Component | Current responsibility |
|---|---|
| React + TypeScript frontend | Login, dashboard, file upload/list, log search, persistent search history, account settings, notifications, and Kibana iframe |
| Express backend | Better Auth, authenticated custom APIs, file operations, search, dashboard aggregations, and Socket.IO |
| MongoDB | Better Auth records, uploaded-file records/content, persistent search history, and notifications |
| Elasticsearch | Indexed log events, search results, and dashboard aggregations |
| Logstash | Reads uploaded files from its watched directory and indexes normalized events |
| Kibana | Local dashboard and interactive exploration of indexed events |
| Redis | Backend cache/queue dependency used by supporting services |

During local development, Vite proxies `/api` and `/socket.io` to
`http://localhost:3000`. The Kibana dashboard is embedded at `#kibana`; its
saved objects currently reside in the local Kibana instance rather than in this
repository.

## Frontend navigation

`app/Monitoring-frontend/src/App.tsx` selects screens by URL hash:

| Hash | Screen |
|---|---|
| empty, `#`, `#dashboard` | Dashboard |
| unauthenticated | Login screen |
| `#upload` | Log-file upload |
| `#files` | Uploaded-file list |
| `#search` | Log search and browser-local recent searches |
| `#history` | Persistent per-user search history |
| `#kibana` | Embedded Kibana dashboard |
| `#settings` | Personal account settings |
| `#password-security` | Password and two-factor settings |
| `#sessions` | Session management |
| `#metrics` | Not routed; displays the not-found page |

The client-side `sessionActive` cookie controls navigation only. Protected
backend operations independently validate the Better Auth session.

## Authentication and authorization

Better Auth is composed from focused modules under
`app/monitoring-backend/src/Auth/` and mounted under `/api/auth`. The backend
uses MongoDB for Better Auth persistence. New accounts default to `analyst`;
`admin` manages Analyst accounts, while `superadmin` is the trusted bootstrap
role with elevated permissions. Startup migrates legacy `user` and `devops`
roles to `analyst`, `administrator` to `admin`, promotes the configured
bootstrap account to `superadmin`, and assigns `analyst` to users with no role.

The frontend uses the Better Auth session cookie for API requests. Custom API
middleware calls `auth.api.getSession()` and attaches `req.user` and
`req.authSession`. The custom routes documented as protected authenticate the
session but do not apply role checks. `GET /api/logs/stream` is a current
exception and does not use this middleware.

The login flow supports a six-digit TOTP verification dialog when Better Auth
returns a TOTP challenge. TOTP enrollment and recovery-code management are
available in account security settings.

Password-reset email delivery is implemented through Nodemailer and requires
SMTP configuration. Successful password changes create an in-app notification;
password-change email delivery is not implemented.

## File ingestion and log search

The upload API accepts validated CSV, JSON/JSONL, and text files. Upload records
and content are persisted in MongoDB; ingestion writes a file into the Logstash
watch directory, where Logstash processes it for indexing into the
`logs-ecom-*` Elasticsearch pattern. File status endpoints report ingestion
progress. The index template and pipelines are described in
[PiplineDoc.md](PiplineDoc.md).

`GET /api/logs/search` searches Elasticsearch with optional text, level,
service, date-range, pagination, and sort parameters. Results are returned in
pages of 20. The frontend's separate "Recent searches" list stores up to five
successful searches in browser `localStorage`.

Persistent search history is a separate MongoDB-backed feature. Successful
search criteria and result counts are stored per user; repeated identical
criteria update the existing entry. The `#history` page lists five entries per
page and can rerun a saved search. The API supports clearing history, but the
current page does not provide a clear-history control.

## Dashboard and Kibana

- `GET /api/dashboard/stats` supplies the frontend dashboard aggregations.
- The dashboard also retrieves recent logs from `GET /api/logs/search`; its
  displayed "Live data" status is backed by polling, not a live log stream.
- Kibana contains a separate operations/commerce dashboard using the
  `logs-ecom-*` data view. Saved objects are not provisioned or versioned in
  the repository, and the frontend iframe URL is currently hard-coded for
  local development.

## Notifications

Notification records are stored in MongoDB and scoped to the Better Auth user.
The API supports listing, unread counts, marking one/all read, deletion, and
per-user live-push settings. Socket.IO authenticates the Better Auth cookie and
sends events to a private user room. A disabled settings category still saves
notifications to MongoDB but suppresses its `notification:new` event; the
notification center can still load those saved items.

Currently connected event producers create in-app notifications for successful
password changes and successful TOTP enable/disable transitions. The model
also defines import, critical-log, and system event types, but automatic
producers for those events are not currently wired. Notification email delivery
is not implemented. See [NotificationRoutes.md](NotificationRoutes.md).

## Local development and known boundaries

Start the backend from `app/monitoring-backend` with `npm run dev`, the frontend
from `app/Monitoring-frontend` with `npm run dev`, and local ELK services from
`docker/elk` with `docker compose up -d`. The backend requires configured
MongoDB and Better Auth settings; Redis, Elasticsearch, and Logstash/Kibana
must be available for their dependent features.

The local Compose configuration disables Elasticsearch security and is for
development only. The frontend Nginx image does not proxy `/api` or
`/socket.io`; a deployment routing layer must forward those paths. The
`#metrics` link is visible but not routed, the history page has no clear action,
and `/api/logs/stream` currently lacks session middleware.
