# LogSight — Current Implementation

**Scope:** Current application behavior in `app/` and local ELK development
configuration in `docker/elk/`.

## Summary

LogSight consists of a React/TypeScript frontend, an Express backend, MongoDB
metadata storage, Elasticsearch log storage and search, and a Docker Compose ELK
stack. The frontend calls the backend through `/api`; in local Vite development,
those requests are proxied to `http://localhost:3000`.

The Kibana dashboard is embedded in the frontend at `#kibana`. The dashboard
itself is a saved object in the local Kibana service, not a dashboard definition
tracked in this repository.

## Components and responsibilities

| Component | Responsibility |
|---|---|
| React frontend | Login, dashboard, uploaded files, log search, Kibana iframe |
| Express backend | Better Auth, authenticated API routes, file operations, search and dashboard statistics |
| MongoDB | Better Auth data and uploaded-file metadata/content |
| Elasticsearch | Indexed log documents and aggregations queried by the backend and Kibana |
| Logstash | Reads CSV, JSON Lines, and text inputs and indexes normalized events |
| Kibana | Local dashboard and interactive exploration of indexed events |

The complete route list is in [RouteDocumentation.md](RouteDocumentation.md).
Frontend entry points and page behavior are described in the
[UI documentation](../doc_ui/README.md).

## Frontend routes

`src/App.tsx` uses hash-based route selection rather than React Router:

| Hash | Screen |
|---|---|
| empty, `#`, `#dashboard` | Dashboard |
| `#login` | Login screen when the frontend routing marker is absent |
| `#upload` | Log-file upload |
| `#files` | Uploaded-file list |
| `#search` | Log search and browser-local recent searches |
| `#kibana` | Embedded Kibana dashboard |

The AppBar also displays `#history` and `#metrics` links. `#history` currently
opens a placeholder page; the full history feature is not implemented.
`#metrics` is not routed yet.

## Authentication flow

Better Auth is configured in `app/monitoring-backend/src/Auth/auth.js` and
mounted under `/api/auth`. Sign-in establishes a Better Auth session cookie.
The frontend Axios client uses `withCredentials: true`, allowing the browser to
send that cookie to same-origin `/api` requests.

The custom API middleware uses Better Auth's `auth.api.getSession()` to validate
the request cookie. It attaches the session user as `req.user` and the session
record as `req.authSession`. The `sessionActive` cookie used by the React app is
only a client-side navigation marker; it is not the credential used by the API.

Most custom API routes require a valid session. The current `/api/logs/stream`
SSE route does not use this middleware; see the route catalog and
[Authentication.md](Authentication.md).

## Log ingestion and data model

CSV, JSON Lines, and text inputs are handled by Logstash pipelines in
`docker/elk/logstash/pipeline/`. Valid records are indexed into `logs-ecom-*`;
the Elasticsearch mapping is defined in
`docker/elk/elasticsearch/index-template.json`.

The mock generator includes commerce data and additional operational fields:
HTTP method/route/status, latency, request/trace/span IDs, service version,
hostname, deployment region, and structured error details. The generator,
pipelines, and mappings must stay aligned when fields change. Refer to
[PiplineDoc.md](PiplineDoc.md) for field and pipeline details.

## Search and dashboards

- `GET /api/logs/search` runs filtered and paginated Elasticsearch searches.
- The Search page records up to five recent successful searches in browser
  `localStorage`; this history is currently local to the browser and is not
  persisted per user in MongoDB.
- `GET /api/dashboard/stats` supplies the native frontend dashboard metrics.
- Kibana contains a separate operations/commerce dashboard with log and commerce
  charts. The frontend embeds the dashboard at `#kibana`.
- Dashboard and visualization saved objects currently live in Kibana. To move
  the dashboard to another Kibana instance, export/import the saved objects and
  ensure the target has a compatible data view for `logs-ecom-*`.

## Local development

Start the backend from `app/monitoring-backend` after configuring its `.env`:

```powershell
npm run dev
```

Start the frontend from `app/Monitoring-frontend`:

```powershell
npm run dev
```

Start the ELK stack from `docker/elk`:

```powershell
docker compose up -d
```

Local endpoints:

| Service | Address |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend | `http://localhost:3000` |
| Better Auth API | `http://localhost:3000/api/auth` |
| Elasticsearch | `http://localhost:9200` |
| Kibana | `http://localhost:5601` |

The Vite proxy forwards `/api` to the backend. The Kibana iframe uses
`http://localhost:5601`, so it works only when Kibana is running and reachable
from the user's browser at that address.

## Known gaps and limitations

1. The separate Figma-style search-history feature is not implemented. Current
   recent searches are a five-entry browser-local list, and `#history` only
   displays a placeholder.
2. The `#metrics` navigation destination is not routed.
3. `/api/logs/stream` is not protected by the session middleware, unlike the
   other custom routes documented as protected.
4. The frontend's `sessionActive` marker is not a server-verified session state;
   API requests are still protected by Better Auth session validation.
5. Kibana dashboard saved objects are not provisioned or versioned in the
   repository, and the iframe URL is currently hard-coded to localhost.
6. `docker/elk/docker-compose.yml` disables Elasticsearch security. Keep this
   stack local until security and deployment configuration are added.
