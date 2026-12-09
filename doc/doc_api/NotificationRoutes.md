# Notification API and realtime events

The notification API stores in-app notifications in MongoDB and scopes every
operation to the Better Auth user associated with the request session. Routes
are mounted under `/api/notifications`.

All HTTP routes below require a valid Better Auth session cookie. The backend
does not accept the frontend's `sessionActive` navigation cookie as
authentication. Notification documents are sorted newest-first and do not
include their internal `userId` in API responses.

## Endpoints

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/notifications` | List a page of the signed-in user's notifications |
| `GET` | `/api/notifications/unread-count` | Return the unread count |
| `GET` | `/api/notifications/settings` | Read the signed-in user's in-app push preferences |
| `PATCH` | `/api/notifications/settings` | Update one or more in-app push preferences |
| `PATCH` | `/api/notifications/:id/read` | Mark one owned notification as read |
| `PATCH` | `/api/notifications/read-all` | Mark all unread notifications as read |
| `DELETE` | `/api/notifications/:id` | Delete one owned notification |

### List notifications

```http
GET /api/notifications?page=1&limit=20
```

`page` defaults to `1`; `limit` defaults to `20` and must be between `1` and
`100`.

```json
{
  "items": [
    {
      "_id": "65f000000000000000000001",
      "title": "Password changed successfully",
      "message": "Your LogSight account password was changed successfully.",
      "type": "PASSWORD_CHANGED",
      "severity": "success",
      "isRead": false,
      "link": null,
      "metadata": {
        "action": "password_change"
      },
      "createdAt": "2025-01-01T12:00:00.000Z",
      "updatedAt": "2025-01-01T12:00:00.000Z"
    }
  ],
  "page": 1,
  "limit": 20,
  "total": 1,
  "totalPages": 1
}
```

### Unread count

```http
GET /api/notifications/unread-count
```

```json
{
  "unreadCount": 1
}
```

### Notification settings

Settings are private to the authenticated user and default to enabled to
preserve the existing live-notification behavior. The categories map to
`CRITICAL_LOG`/`SYSTEM_DOWN`/`SYSTEM_RECOVERED`,
`WEEKLY_ACTIVITY_DIGEST`, and
`PASSWORD_CHANGED`/`TWO_FACTOR_ENABLED`/`TWO_FACTOR_DISABLED`/`SECURITY_ALERT`.

```http
GET /api/notifications/settings
```

```json
{
  "settings": {
    "criticalServiceAlerts": true,
    "weeklyActivityDigest": true,
    "securityActivity": true
  }
}
```

Update any subset of settings with booleans:

```http
PATCH /api/notifications/settings
Content-Type: application/json

{
  "securityActivity": false
}
```

All notifications continue to be saved and appear in the notification history.
Disabled categories suppress only the live `notification:new` Socket.IO event.
Enabling a category does not replay notifications created while it was off.
The weekly digest preference is stored, but a scheduled digest producer and
email delivery are not implemented.

### Mark one read

```http
PATCH /api/notifications/65f000000000000000000001/read
```

Success returns `{ "item": <updated notification> }`.

### Mark all read

```http
PATCH /api/notifications/read-all
```

Success returns `{ "modifiedCount": 1 }`.

### Delete

```http
DELETE /api/notifications/65f000000000000000000001
```

Success returns `{ "deletedCount": 1 }`.

## Validation and error responses

- Invalid `page`, `limit`, or MongoDB notification ID: `400` with an `error`
  message.
- Missing/invalid session: `401`.
- Notification not found or not owned by the signed-in user: `404`.
- Unexpected storage or service failure: `500`.

The query endpoints return only the authenticated user's records. IDs belonging
to another account are indistinguishable from missing IDs.

## Socket.IO

The backend hosts Socket.IO on the same HTTP server as Express. The connection
uses the Better Auth session cookie, validates it with `auth.api.getSession()`,
and joins a private `user:<userId>` room. Events are emitted only to that
account's room:

| Event | Payload | When emitted |
|---|---|---|
| `notification:new` | Notification item | A notification is created and its category is enabled for the recipient |
| `notification:updated` | Updated notification item | One notification is marked read |
| `notifications:read-all` | `{ "modifiedCount": number }` | At least one unread item is marked read |
| `notification:deleted` | `{ "id": string }` | A notification is deleted |

Unauthorized socket handshakes are rejected. In Vite development, `/socket.io`
is proxied to `http://localhost:3000` with WebSocket support. A production
reverse proxy must forward both HTTP polling and WebSocket upgrades for this
path.

## Notification types and current producers

The model accepts `IMPORT_COMPLETED`, `IMPORT_FAILED`,
`WEEKLY_ACTIVITY_DIGEST`, `CRITICAL_LOG`, `SYSTEM_DOWN`, `SYSTEM_RECOVERED`,
`PASSWORD_CHANGED`, `TWO_FACTOR_ENABLED`, `TWO_FACTOR_DISABLED`,
`SECURITY_ALERT`, and `USER_ACTIVITY`. Severity is one of `info`, `success`,
`warning`, or `error`.

Currently wired producers create in-app notifications for:

- Successful password changes through Better Auth's `/change-password` hook.
- Successful TOTP enablement and disablement transitions.

Import, critical-log, and system-status event types are defined by the model,
but their automatic producers are not currently connected. The weekly digest
event also has no scheduled producer yet. These notifications are not emailed.
Password-reset email delivery is separate and depends on SMTP configuration;
see [Authentication](Authentication.md).
