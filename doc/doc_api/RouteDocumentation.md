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
| `GET` | `/api/logs/:id/preview` | Better Auth session required | [Preview stored file](LogPreviewRoute.md) |
| `GET` | `/api/logs/stream` | **No session middleware currently** | [Stream file status](LogFileStreamRoute.md) |
| `GET` | `/api/logs/:id/download` | Better Auth session required | [Download a log file](LogFileDownloadRoute.md) |
| `DELETE` | `/api/logs/:id` | Better Auth session required | [Delete a log file](LogFileDeleteRoute.md) |
| `GET` | `/api/logs/search` | Better Auth session required | [Search logs](LogSearchRoute.md) |
| `GET` | `/api/logs/search/export` | Better Auth session required | [Export logs](LogExportRoute.md) |
| `POST` | `/api/logs/search-history` | Better Auth session required | [Save search history](SearchHistoryRoute.md) |
| `GET` | `/api/logs/search-history` | Better Auth session required | [List search history](SearchHistoryRoute.md) |
| `DELETE` | `/api/logs/search-history` | Better Auth session required | [Clear search history](SearchHistoryRoute.md) |
| `POST` | `/api/logs/search-history/:id/run` | Better Auth session required | [Rerun a saved search](SearchHistoryRoute.md) |
| `GET` | `/api/notifications` | Better Auth session required | [List notifications](NotificationRoutes.md) |
| `GET` | `/api/notifications/unread-count` | Better Auth session required | [Get unread notification count](NotificationRoutes.md) |
| `GET` | `/api/notifications/settings` | Better Auth session required | [Notification settings](NotificationRoutes.md) |
| `PATCH` | `/api/notifications/settings` | Better Auth session required | [Update notification settings](NotificationRoutes.md) |
| `PATCH` | `/api/notifications/:id/read` | Better Auth session required | [Mark a notification as read](NotificationRoutes.md) |
| `PATCH` | `/api/notifications/read-all` | Better Auth session required | [Mark all notifications as read](NotificationRoutes.md) |
| `DELETE` | `/api/notifications/:id` | Better Auth session required | [Delete a notification](NotificationRoutes.md) |
| `GET` | `/api/admin/users/roles` | Admin or Super Admin | [List assignable roles](AccountProvisioningRoutes.md) |
| `POST` | `/api/admin/users` | Admin or Super Admin | [Provision an account](AccountProvisioningRoutes.md) |
| `POST` | `/api/admin/users/temporary-password` | Super Admin only | [Reissue temporary password](AccountProvisioningRoutes.md) |

## Cross-cutting behavior

- Unless noted otherwise, requests do not require a request body.
- File endpoints accept only `csv`, `json`, and `txt` files.
- Uploaded files are persisted in MongoDB and indexed through the ELK pipeline.
- Log search and dashboard routes read from the `logs-ecom-*` Elasticsearch index pattern.
- Search-history and notification records are scoped to the authenticated user.
- Error responses use endpoint-specific JSON bodies; most custom controllers
  return an `error` property, while authentication middleware may return
  `message`.
- Authentication on the listed protected routes validates a Better Auth session;
  it does not enforce application roles.
- `/api/logs/stream` is the documented exception and currently has no session
  middleware.
- The Socket.IO notification connection is also authenticated with the Better
  Auth session; its events are documented in [NotificationRoutes.md](NotificationRoutes.md).
- See [Authentication](Authentication.md) for the middleware flow and setup.
