# Monitoring Backend Route Documentation

This directory documents each custom HTTP route independently. The examples use:

```text
http://localhost:3000
```

Interactive OpenAPI documentation is available at
[`/api-docs`](http://localhost:3000/api-docs) when the backend is running.
Authentication and Better Auth plugin routes are documented separately in
[Authentication](Authentication.md) and [Two-Factor Authentication](TwoFactorAuthentication.md).

## Route catalog

| Method | Route | Authentication | Documentation |
|---|---|---|---|
| `GET` | `/health` | Better Auth session required | [Health](HealthRoute.md) |
| `GET` | `/api/dashboard/stats` | Better Auth session required | [Dashboard statistics](DashboardStatsRoute.md) |
| `POST` | `/api/logs/preview` | Better Auth session required | [Preview a log file](LogPreviewRoute.md) |
| `POST` | `/api/logs/upload` | Better Auth session required | [Upload a log file](LogUploadRoute.md) |
| `GET` | `/api/logs` | Better Auth session required | [List log files](LogFilesRoute.md) |
| `GET` | `/api/logs/:id/status` | Better Auth session required | [Get file status](LogFileStatusRoute.md) |
| `GET` | `/api/logs/stream` | **No session middleware currently** | [Stream file status](LogFileStreamRoute.md) |
| `GET` | `/api/logs/:id/download` | Better Auth session required | [Download a log file](LogFileDownloadRoute.md) |
| `DELETE` | `/api/logs/:id` | Better Auth session required | [Delete a log file](LogFileDeleteRoute.md) |
| `GET` | `/api/logs/search` | Better Auth session required | [Search logs](LogSearchRoute.md) |
| `GET` | `/api/logs/search/export` | Better Auth session required | [Export logs](LogExportRoute.md) |

## Cross-cutting behavior

- Unless noted otherwise, requests do not require a request body.
- File endpoints accept only `csv`, `json`, and `txt` files.
- Uploaded files are persisted in MongoDB and indexed through the ELK pipeline.
- Log search and dashboard routes read from the `logs-ecom-*` Elasticsearch index pattern.
- Error responses use a JSON object with an `error` property.
- Authentication on the listed protected routes validates a Better Auth session;
  it does not enforce application roles.
- `/api/logs/stream` is the documented exception and currently has no session
  middleware.
- See [Authentication](Authentication.md) for the middleware flow and setup.
